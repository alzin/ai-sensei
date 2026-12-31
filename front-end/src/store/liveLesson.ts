import {
  CALL_RESUME_DELAY_MS,
  CONTINUE_PROMPT,
  GREETING_PROMPT,
  LIVE_FAREWELL_GRACE_MS,
  LIVE_HEALTH_REPORT_LIMIT,
  LIVE_HEARING_HINT_MS,
  LIVE_RECONNECT_LIMIT,
  LIVE_RECONNECT_SETTLE_MS,
  LIVE_RESUME_PROMPT,
  LIVE_TEACHER_VIDEO_LAG_MS,
  LIVE_TEACHER_VIDEO_START_MS,
  LIVE_TEACHER_VIDEO_WARM_MS,
  PRESENCE_CHECK_AFTER_ROUNDS,
  PRESENCE_PROMPT
} from "@/lib/constants";
import { boardBlockFromTool, isBoardTool } from "@/lib/board/blocks";
import { unreadableSteps } from "@/lib/board/math";
import { pieceTexts } from "@/lib/board/pieces";
import { BOARD_NOT_SHOWN, BOARD_SHOWN, codeShownNote, mathShownNote } from "@/lib/board/teacherNotes";
import { LESSON_TEXT_OFFERED } from "@/lib/lessonText";
import {
  lastWords,
  lessonSoFar,
  pagesChangedPrompt,
  reconnectedPrompt,
  settingsChangedPrompt
} from "@/lib/liveRestartPrompt";
import { lessonTeacher, videoTeacherChosen } from "@/lib/teacherVideo";
import { BoardPacer } from "@/services/live/BoardPacer";
import { LiveCaptionPacer } from "@/services/live/LiveCaptionPacer";
import {
  LiveConnection,
  type LiveAudioState,
  type LiveCloseReason,
  type LiveMicIssue,
  type LiveToolCall,
  type LiveTurn
} from "@/services/live/LiveConnection";
import { teacherVideo } from "@/services/live/TeacherVideo";
import {
  createLiveSession,
  createTeacherVideoSession,
  reportLiveHealth,
  reportLiveUsage,
  resolveLiveHighlight,
  type LiveHealthKind
} from "@/services/liveApi";
import { unlockAudioPlayback } from "@/services/speech/audioUnlock";
import { MicrophoneError, type MicFailure } from "@/services/voice/microphoneAccess";
import type { ChatMessage, MicProblem } from "@/types";
import { settleCodeOutput } from "./boardCode";
import { useBoardStore } from "./boardStore";
import { useChatStore } from "./chatStore";
import { useDocumentStore } from "./documentStore";
import { useSessionStore } from "./sessionStore";
import { useSpeechStore } from "./speechStore";
import { useVoiceStore } from "./voiceStore";

const TOOL_SHOW_ON_PAGE = "show_on_page";
const TOOL_END_LESSON = "end_lesson";
const TOOL_ACKNOWLEDGED = "shown";
const FAREWELL_INSTRUCTIONS =
  'The learner is leaving. Say exactly one short, warm goodbye sentence, like "Great work today, talk soon!", in the language you have been speaking. Say nothing else.';

const STOPPED_BY_FILTER = "content_filter";
const ERROR_DETAIL_CHARS = 240;
const ERROR_WORDS_KEPT = 18;

const DISCONNECTED_MESSAGE = "The live lesson was disconnected. Start it again to continue.";

interface SendOptions {
  hidden?: boolean;
}

function parseShowOnPage(call: LiveToolCall): { pageNumber: number; quote: string } | null {
  try {
    const parsed = JSON.parse(call.arguments) as { page?: unknown; quote?: unknown };
    const pageNumber = Number(parsed.page);
    const quote = typeof parsed.quote === "string" ? parsed.quote.trim() : "";
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || !quote) return null;
    return { pageNumber, quote };
  } catch {
    return null;
  }
}

function tooLate(): Promise<false> {
  return new Promise((resolve) => {
    window.setTimeout(() => resolve(false), LIVE_TEACHER_VIDEO_START_MS);
  });
}

class LiveLesson {
  private output: HTMLAudioElement | null = null;
  private connection: LiveConnection | null = null;
  private generation = 0;
  private assistantId: string | null = null;
  private spokenWords = "";
  private audioPlaying = false;
  private endAfterAudio = false;
  private farewellPending = false;
  private responseActive = false;
  private redrawAsked = false;
  private reconnects = 0;
  private connectedAt = 0;
  private lastServerError = "";
  private lastTool = "";
  private startingResponse = false;
  private discardingTurn = false;
  private resumeOnUnpause = false;
  private continueTimer: number | null = null;
  private farewellTimer: number | null = null;
  private hearingTimer: number | null = null;
  private healthReports = 0;
  private videoRun = 0;
  private videoStarting: Promise<boolean> | null = null;
  private lateAudioTimers: number[] = [];
  private warmLimit: number | null = null;
  private readonly captions = new LiveCaptionPacer((caption) =>
    useSpeechStore.setState({ caption })
  );
  private readonly boardPacer = new BoardPacer((blockId, pieces) =>
    useBoardStore.getState().reveal(blockId, pieces)
  );

  isSupported(): boolean {
    return LiveConnection.isSupported();
  }

  unlock(): void {
    unlockAudioPlayback(this.outputElement());
    if (videoTeacherChosen(useSessionStore.getState())) teacherVideo.unlock();
  }

  warmUpTeacherVideo(): void {
    if (!useDocumentStore.getState().loadedDocument) return;
    this.clearWarmLimit();
    this.warmLimit = window.setTimeout(() => this.releaseTeacherVideo(), LIVE_TEACHER_VIDEO_WARM_MS);
    void this.startTeacherVideo(videoTeacherChosen(useSessionStore.getState()));
  }

  releaseTeacherVideo(): void {
    this.clearWarmLimit();
    this.videoRun += 1;
    this.videoStarting = null;
    teacherVideo.stop();
    if (useSessionStore.getState().teacherVideo !== "off") {
      useSessionStore.setState({ teacherVideo: "off" });
    }
  }

  async start(openingPrompt: string = GREETING_PROMPT): Promise<void> {
    const loaded = useDocumentStore.getState().loadedDocument;
    if (!loaded) return;

    this.teardown();
    this.clearWarmLimit();
    const generation = this.generation;
    const session = useSessionStore.getState();
    session.setError(null);
    session.setMicProblem(null);
    if (openingPrompt === GREETING_PROMPT) {
      useBoardStore.getState().clear();
      this.reconnects = 0;
    }
    this.beginThinking();

    const connection = new LiveConnection(this.outputElement(), {
      onLearnerSpeaking: (speaking) => this.learnerSpeaking(speaking),
      onLearnerTurn: (itemId) => this.learnerTurn(itemId),
      onLearnerTranscript: (itemId, text) => this.learnerTranscript(itemId, text),
      onTeacherThinking: () => this.teacherThinking(),
      onTeacherWords: (delta) => this.teacherWords(delta),
      onTeacherAudio: (state) => this.teacherAudioSent(state),
      onTeacherVoice: () => this.showTeacherOnVideo(connection),
      onTeacherTurn: (turn) => this.teacherTurn(turn),
      onMicIssue: (issue) => this.micIssue(issue),
      onServerError: (code) => this.serverError(code),
      onClosed: (reason) => this.connectionClosed(reason)
    });

    const videoReady = this.startTeacherVideo(videoTeacherChosen(session));
    try {
      const credentials = await createLiveSession({
        documentId: loaded.document.id,
        selectedPages: session.selectedPages,
        language: session.speechLanguage,
        teacherAsks: session.teacherAsks,
        teacher: lessonTeacher(session)
      });
      if (generation !== this.generation) return;
      this.connection = connection;
      await connection.open(credentials.clientSecret);
      if (generation !== this.generation) {
        connection.close();
        return;
      }
    } catch (error) {
      connection.close();
      if (generation !== this.generation) return;
      this.connection = null;
      if (error instanceof MicrophoneError) this.failMicrophone(error.failure);
      else this.fail(error instanceof Error ? error.message : "The live lesson could not start.");
      return;
    }

    await videoReady;
    if (generation !== this.generation) return;
    this.connectedAt = performance.now();
    this.showTeacherOnVideo(connection);
    connection.setMicEnabled(!useVoiceStore.getState().micMuted);
    useVoiceStore.setState({ isListening: true, isUserSpeaking: false, isTranscribing: false });
    this.sendText(openingPrompt, { hidden: true });
  }

  restart(reason: "pages" | "settings"): void {
    this.reconnects = 0;
    useSpeechStore.getState().resetPaused();
    useVoiceStore.getState().setMicMuted(false);
    const pages = useSessionStore.getState().selectedPages;
    const currentPage = useDocumentStore.getState().highlight?.pageNumber ?? null;
    const prompt =
      reason === "pages" ? pagesChangedPrompt(pages) : settingsChangedPrompt(pages, currentPage);
    void this.start(prompt);
  }

  stop(): void {
    this.teardown();
    this.releaseTeacherVideo();
    useChatStore.setState({
      isStreaming: false,
      messages: useChatStore.getState().messages.filter((message) => message.content.trim())
    });
    useSpeechStore.setState({ isSpeaking: false });
    useVoiceStore.setState({ isListening: false, isUserSpeaking: false });
  }

  sendText(text: string, options: SendOptions = {}): void {
    const trimmed = text.trim();
    const connection = this.connection;
    if (!connection || !trimmed) return;

    this.clearContinueTimer();
    this.interruptTeacher(connection);
    this.closeAssistantMessage();
    this.appendMessage({
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      hidden: options.hidden
    });
    if (LESSON_TEXT_OFFERED && !options.hidden) this.captions.showLearner(trimmed);
    this.beginThinking();
    connection.sendLearnerText(trimmed);
  }

  setMicMuted(muted: boolean): void {
    this.connection?.setMicEnabled(!muted);
  }

  setPaused(paused: boolean): void {
    const connection = this.connection;
    if (!connection) return;
    if (paused) {
      this.clearContinueTimer();
      this.resumeOnUnpause = this.interruptTeacher(connection);
      useChatStore.setState({ isStreaming: false });
      return;
    }
    if (this.resumeOnUnpause) {
      this.resumeOnUnpause = false;
      this.sendText(LIVE_RESUME_PROMPT, { hidden: true });
      return;
    }
    this.teacherFinished();
  }

  private outputElement(): HTMLAudioElement {
    if (!this.output) {
      this.output = new Audio();
      this.output.autoplay = true;
    }
    return this.output;
  }

  private teardown(): void {
    this.generation += 1;
    this.clearContinueTimer();
    this.clearFarewellTimer();
    this.clearLateAudio();
    this.clearHearingTrouble();
    this.report("summary");
    this.healthReports = 0;
    this.connection?.close();
    this.connection = null;
    teacherVideo.skip();
    this.closeAssistantMessage();
    this.audioPlaying = false;
    this.endAfterAudio = false;
    this.farewellPending = false;
    this.responseActive = false;
    this.redrawAsked = false;
    this.lastServerError = "";
    this.lastTool = "";
    this.discardingTurn = false;
    this.resumeOnUnpause = false;
    this.captions.reset();
    this.boardPacer.finish();
  }

  private fail(message: string): void {
    const session = useSessionStore.getState();
    session.endCall();
    session.setError(message);
  }

  private failMicrophone(failure: MicFailure): void {
    if (failure !== "blocked") {
      this.showMicProblem(failure);
      return;
    }
    useSessionStore.getState().endCall();
    useVoiceStore.setState({ permission: "denied" });
  }

  private showMicProblem(problem: MicProblem): void {
    const session = useSessionStore.getState();
    session.endCall();
    session.setMicProblem(problem);
  }

  private serverError(code: string): void {
    this.lastServerError = code;
    const drawing = this.lastTool ? ` after ${this.lastTool}` : "";
    const said = this.spokenWords || lessonSoFar(useChatStore.getState().messages).teacherSaid;
    const saying = lastWords(said, ERROR_WORDS_KEPT);
    const detail = `${code}${drawing}${saying ? ` saying "${saying}"` : ""}`;
    this.report("error", detail.slice(0, ERROR_DETAIL_CHARS));
  }

  private connectionClosed(reason: LiveCloseReason): void {
    if (reason === "microphone") {
      this.showMicProblem("stopped");
      return;
    }
    if (!this.canReconnect()) {
      this.fail(DISCONNECTED_MESSAGE);
      return;
    }
    const cause = this.lastServerError || "connection closed";
    this.silenceTeacher();
    this.closeAssistantMessage();
    const prompt = reconnectedPrompt({
      ...lessonSoFar(useChatStore.getState().messages),
      pages: useSessionStore.getState().selectedPages,
      onBoard: useBoardStore.getState().blocks.map((block) => ("heading" in block ? block.heading : "")),
      stoppedMidAnswer: cause === STOPPED_BY_FILTER
    });
    this.reconnects += 1;
    const attempt = this.reconnects;
    void this.start(prompt).then(() =>
      this.report("reconnected", `${attempt} of ${LIVE_RECONNECT_LIMIT} after ${cause}`)
    );
  }

  private canReconnect(): boolean {
    if (this.reconnects >= LIVE_RECONNECT_LIMIT) return false;
    if (this.endAfterAudio || this.farewellPending) return false;
    if (useSpeechStore.getState().agentPaused) return false;
    return performance.now() - this.connectedAt >= LIVE_RECONNECT_SETTLE_MS;
  }

  private isTeacherAudible(): boolean {
    return this.audioPlaying || this.lateAudioTimers.length > 0;
  }

  private isTeacherBusy(): boolean {
    return this.isTeacherAudible() || this.responseActive;
  }

  private beginThinking(): void {
    const chat = useChatStore.getState();
    useChatStore.setState({ isStreaming: true, turnId: chat.turnId + 1 });
  }

  private interruptTeacher(connection: LiveConnection): boolean {
    if (!this.isTeacherBusy()) return false;
    connection.interrupt(this.responseActive);
    this.discardingTurn = this.responseActive;
    this.silenceTeacher();
    return true;
  }

  private startTeacherVideo(wanted: boolean): Promise<boolean> {
    if (!wanted) {
      this.releaseTeacherVideo();
      return Promise.resolve(false);
    }
    if (teacherVideo.isOn()) return Promise.resolve(true);
    if (this.videoStarting) return this.videoStarting;
    const starting = this.openTeacherVideo().finally(() => {
      if (this.videoStarting === starting) this.videoStarting = null;
    });
    this.videoStarting = starting;
    return starting;
  }

  private async openTeacherVideo(): Promise<boolean> {
    const run = this.videoRun;
    useSessionStore.setState({ teacherVideo: "starting" });
    const on = await Promise.race([this.connectTeacherVideo(run), tooLate()]);
    if (run !== this.videoRun) return false;
    if (!on) {
      this.releaseTeacherVideo();
      return false;
    }
    useSessionStore.setState({ teacherVideo: "on" });
    return true;
  }

  private async connectTeacherVideo(run: number): Promise<boolean> {
    try {
      const sessionToken = await createTeacherVideoSession();
      if (sessionToken === null || run !== this.videoRun) return false;
      return await teacherVideo.start(sessionToken, () => this.teacherVideoLost());
    } catch {
      return false;
    }
  }

  private clearWarmLimit(): void {
    if (this.warmLimit !== null) window.clearTimeout(this.warmLimit);
    this.warmLimit = null;
  }

  private teacherVideoLost(): void {
    this.releaseTeacherVideo();
    this.connection?.setOutputMuted(false);
  }

  private showTeacherOnVideo(connection: LiveConnection): void {
    const voice = connection.teacherVoice();
    if (!voice || !teacherVideo.isOn()) return;
    if (!teacherVideo.follow(voice)) {
      this.teacherVideoLost();
      return;
    }
    connection.setOutputMuted(true);
  }

  private silenceTeacher(): void {
    teacherVideo.skip();
    this.clearLateAudio();
    this.audioPlaying = false;
    this.keepLessonOpen();
    this.captions.reset();
    this.boardPacer.finish();
    useSpeechStore.setState({ isSpeaking: false });
  }

  private micIssue(issue: LiveMicIssue): void {
    this.report(issue);
    if (issue === "restored") {
      this.clearHearingTrouble();
      return;
    }
    if (issue === "silent") return;
    this.clearHearingTrouble();
    useVoiceStore.setState({ hearingTrouble: true });
    if (issue === "muted") return;
    this.hearingTimer = window.setTimeout(() => this.clearHearingTrouble(), LIVE_HEARING_HINT_MS);
  }

  private clearHearingTrouble(): void {
    if (this.hearingTimer !== null) {
      window.clearTimeout(this.hearingTimer);
      this.hearingTimer = null;
    }
    if (useVoiceStore.getState().hearingTrouble) useVoiceStore.setState({ hearingTrouble: false });
  }

  private report(kind: LiveHealthKind, detail = ""): void {
    const connection = this.connection;
    if (!connection) return;
    if (kind !== "summary") {
      if (this.healthReports >= LIVE_HEALTH_REPORT_LIMIT) return;
      this.healthReports += 1;
    }
    void reportLiveHealth({
      kind,
      detail,
      gainControl: connection.gainControl(),
      ...connection.micSummary()
    });
  }

  private learnerSpeaking(speaking: boolean): void {
    useVoiceStore.setState({ isUserSpeaking: speaking });
    if (!speaking) return;
    this.clearHearingTrouble();
    this.clearContinueTimer();
    const session = useSessionStore.getState();
    if (session.silentRounds !== 0 || session.awaitingPresence) {
      useSessionStore.setState({ silentRounds: 0, awaitingPresence: false });
    }
  }

  private learnerTurn(itemId: string): void {
    if (!itemId) return;
    this.keepLessonOpen();
    this.closeAssistantMessage();
    this.appendMessage({ id: itemId, role: "user", content: "", hidden: true });
    this.beginThinking();
  }

  private learnerTranscript(itemId: string, text: string): void {
    const transcript = text.trim();
    if (!itemId || !transcript) return;
    this.patchMessage(itemId, { content: transcript, hidden: false });
    if (LESSON_TEXT_OFFERED) this.captions.showLearner(transcript);
  }

  private teacherThinking(): void {
    this.responseActive = true;
    this.startingResponse = true;
    this.discardingTurn = false;
    this.clearContinueTimer();
    if (!useChatStore.getState().isStreaming) this.beginThinking();
    if (this.assistantId) return;
    this.assistantId = crypto.randomUUID();
    this.appendMessage({ id: this.assistantId, role: "assistant", content: "", reference: null });
  }

  private teacherWords(delta: string): void {
    if (!delta || this.discardingTurn) return;
    this.boardPacer.words(delta);
    if (LESSON_TEXT_OFFERED) this.captions.push(delta);
    const id = this.assistantId;
    if (!id) return;
    const spoken = this.spokenWords;
    const joint = this.startingResponse && spoken && !/\s$/.test(spoken) ? " " : "";
    this.startingResponse = false;
    this.spokenWords = spoken + joint + delta;
    if (LESSON_TEXT_OFFERED) this.patchMessage(id, { content: this.spokenWords });
  }

  private teacherAudioSent(state: LiveAudioState): void {
    if (state === "cleared") this.clearLateAudio();
    const heardAtOnce = !teacherVideo.isOn() && this.lateAudioTimers.length === 0;
    if (state === "cleared" || heardAtOnce) {
      this.teacherAudio(state);
      return;
    }
    const timer = window.setTimeout(() => {
      this.lateAudioTimers = this.lateAudioTimers.filter((pending) => pending !== timer);
      this.teacherAudio(state);
    }, LIVE_TEACHER_VIDEO_LAG_MS);
    this.lateAudioTimers.push(timer);
  }

  private clearLateAudio(): void {
    this.lateAudioTimers.forEach((timer) => window.clearTimeout(timer));
    this.lateAudioTimers = [];
  }

  private teacherAudio(state: LiveAudioState): void {
    if (state === "started") {
      if (this.discardingTurn) return;
      this.audioPlaying = true;
      useSpeechStore.setState({ isSpeaking: true });
      this.captions.audioStarted();
      this.boardPacer.audioStarted();
      return;
    }
    this.audioPlaying = false;
    useSpeechStore.setState({ isSpeaking: false });
    if (state === "cleared") {
      teacherVideo.skip();
      this.captions.reset();
      this.boardPacer.finish();
      return;
    }
    this.captions.audioFinished();
    this.boardPacer.audioFinished();
    if (this.endAfterAudio) {
      this.finishLesson();
      return;
    }
    if (!useChatStore.getState().isStreaming) this.teacherFinished();
  }

  private teacherTurn(turn: LiveTurn): void {
    const connection = this.connection;
    if (!connection) return;
    this.responseActive = false;
    if (turn.usage) void reportLiveUsage(turn.usage);
    if (this.discardingTurn) return;
    this.captions.flush();

    const completed = turn.status === "completed";
    const shown = turn.toolCalls.filter((call) => call.name === TOOL_SHOW_ON_PAGE);
    shown.forEach((call) => {
      this.showOnPage(call);
      connection.answerToolCall(call.callId, TOOL_ACKNOWLEDGED);
    });

    const ending = turn.toolCalls.find((call) => call.name === TOOL_END_LESSON);
    const spoke = turn.spokenText.trim().length > 0;
    if (completed && ending && !spoke && !this.farewellPending) {
      this.farewellPending = true;
      connection.answerToolCall(ending.callId, TOOL_ACKNOWLEDGED);
      connection.requestSpokenReply(FAREWELL_INSTRUCTIONS);
      return;
    }
    if (completed && (ending || this.farewellPending)) {
      this.endWhenSpoken(spoke);
      return;
    }
    this.lastTool = turn.toolCalls.at(-1)?.name ?? this.lastTool;
    const drawn = turn.toolCalls.filter((call) => isBoardTool(call.name));
    if (drawn.length > 0) {
      const generation = this.generation;
      void this.drawOnBoard(connection, drawn).then((allShown) => {
        if (!completed || generation !== this.generation) return;
        const redraw = !allShown && !this.redrawAsked;
        this.redrawAsked = redraw;
        if (redraw) connection.requestResponse();
        else if (!turn.spokeAfterTools) connection.requestSpeech();
      });
      if (completed) return;
    } else if (completed && !turn.spokeAfterTools && shown.length > 0) {
      connection.requestSpeech();
      return;
    }

    useChatStore.setState({ isStreaming: false });
    if (turn.status === "cancelled") return;
    if (turn.status === "incomplete" && !spoke) {
      connection.requestSpeech();
      return;
    }
    this.closeAssistantMessage();
    if (turn.status === "failed") {
      useSessionStore.getState().setError("The teacher could not respond.");
      return;
    }
    if (!this.isTeacherAudible()) this.teacherFinished();
  }

  private async drawOnBoard(connection: LiveConnection, calls: LiveToolCall[]): Promise<boolean> {
    let allShown = true;
    for (const call of calls) {
      const result = await this.boardResult(call);
      if (result.startsWith(BOARD_NOT_SHOWN)) allShown = false;
      connection.answerToolCall(call.callId, result);
    }
    return allShown;
  }

  private async boardResult(call: LiveToolCall): Promise<string> {
    const draft = boardBlockFromTool(call.name, call.arguments, call.callId);
    if (!draft.block) return `${BOARD_NOT_SHOWN} ${draft.problem} Call the tool again with this fixed.`;
    const pieces = pieceTexts(draft.block);
    const paced = pieces !== null && pieces.length > 1;
    useBoardStore.getState().add(draft.block, paced);
    if (paced) this.boardPacer.follow(draft.block.id, pieces);
    if (draft.block.kind === "math") return mathShownNote(await unreadableSteps(draft.block.steps));
    if (draft.block.kind !== "code") return BOARD_SHOWN;
    if (draft.block.predict) return codeShownNote(draft.block, "", "none", false);
    const outcome = await settleCodeOutput(draft.block);
    return codeShownNote(draft.block, outcome.output, outcome.problem, outcome.ran);
  }

  private showOnPage(call: LiveToolCall): void {
    const target = parseShowOnPage(call);
    const loaded = useDocumentStore.getState().loadedDocument;
    if (!target || !loaded) return;
    useBoardStore.getState().show("page");
    const generation = this.generation;
    const assistantId = this.assistantId;
    void resolveLiveHighlight({
      documentId: loaded.document.id,
      selectedPages: useSessionStore.getState().selectedPages,
      ...target
    }).then((reference) => {
      if (generation !== this.generation || !reference) return;
      useDocumentStore.getState().applyReference(reference);
      if (assistantId) this.patchMessage(assistantId, { reference });
    });
  }

  private endWhenSpoken(spoke: boolean): void {
    useChatStore.setState({ isStreaming: false });
    if (!spoke && !this.isTeacherAudible()) {
      this.finishLesson();
      return;
    }
    this.endAfterAudio = true;
    this.clearFarewellTimer();
    this.farewellTimer = window.setTimeout(() => this.finishLesson(), LIVE_FAREWELL_GRACE_MS);
  }

  private keepLessonOpen(): void {
    this.endAfterAudio = false;
    this.farewellPending = false;
    this.clearFarewellTimer();
  }

  private finishLesson(): void {
    this.clearFarewellTimer();
    this.endAfterAudio = false;
    useSessionStore.getState().endCall();
  }

  private teacherFinished(): void {
    const session = useSessionStore.getState();
    if (!session.callMode || session.teacherAsks || session.awaitingPresence) return;
    if (useSpeechStore.getState().agentPaused) return;

    const rounds = session.silentRounds + 1;
    useSessionStore.setState({ silentRounds: rounds });
    this.clearContinueTimer();
    this.continueTimer = window.setTimeout(() => {
      this.continueTimer = null;
      if (!this.connection || this.isTeacherBusy()) return;
      if (useChatStore.getState().isStreaming) return;
      if (useVoiceStore.getState().isUserSpeaking) return;
      if (rounds >= PRESENCE_CHECK_AFTER_ROUNDS) {
        useSessionStore.setState({ awaitingPresence: true, silentRounds: 0 });
        this.sendText(PRESENCE_PROMPT, { hidden: true });
      } else {
        this.sendText(CONTINUE_PROMPT, { hidden: true });
      }
    }, CALL_RESUME_DELAY_MS);
  }

  private appendMessage(message: ChatMessage): void {
    useChatStore.setState({ messages: [...useChatStore.getState().messages, message] });
  }

  private patchMessage(id: string, patch: Partial<ChatMessage>): void {
    useChatStore.setState({
      messages: useChatStore
        .getState()
        .messages.map((message) => (message.id === id ? { ...message, ...patch } : message))
    });
  }

  private closeAssistantMessage(): void {
    const id = this.assistantId;
    const spoken = this.spokenWords;
    this.assistantId = null;
    this.spokenWords = "";
    if (!id) return;
    if (spoken.trim()) {
      this.patchMessage(id, { content: spoken });
      return;
    }
    const messages = useChatStore.getState().messages;
    useChatStore.setState({ messages: messages.filter((candidate) => candidate.id !== id) });
  }

  private clearContinueTimer(): void {
    if (this.continueTimer === null) return;
    window.clearTimeout(this.continueTimer);
    this.continueTimer = null;
  }

  private clearFarewellTimer(): void {
    if (this.farewellTimer === null) return;
    window.clearTimeout(this.farewellTimer);
    this.farewellTimer = null;
  }
}

export const liveLesson = new LiveLesson();
