import {
  CALL_RESUME_DELAY_MS,
  CONTINUE_PROMPT,
  GREETING_PROMPT,
  LESSON_TURN_GRACE_MS,
  LIVE_FAREWELL_GRACE_MS,
  LIVE_HEALTH_REPORT_LIMIT,
  LIVE_HEARING_HINT_MS,
  LIVE_PLAN_STEP_WAIT_MS,
  LIVE_PLAN_WAIT_MS,
  LIVE_RECONNECT_LIMIT,
  LIVE_RECONNECT_SETTLE_MS,
  LIVE_RESUME_PROMPT,
  LIVE_WELCOME_POLL_MS,
  LIVE_WELCOME_WAIT_MS,
  MINUTES_ENDING_PROMPT,
  PRESENCE_CHECK_AFTER_ROUNDS,
  PRESENCE_PROMPT
} from "@/lib/constants";
import { boardBlockFromTool, isBoardTool, type BoardBlock } from "@/lib/board/blocks";
import { unreadableSteps } from "@/lib/board/math";
import { pieceTexts } from "@/lib/board/pieces";
import { followPieces, followSentences } from "@/lib/board/following";
import { walkKey, type GuessedCode } from "@/lib/board/outputGuess";
import {
  BOARD_NOT_SHOWN,
  BOARD_SHOWN,
  codeShownNote,
  mathShownNote,
  walkThroughNote
} from "@/lib/board/teacherNotes";
import {
  type LessonOutline,
  BEGIN_PROMPT,
  FIRST_STEP_ARGUMENTS,
  BEGIN_WITHOUT_PLAN,
  DRAWING_NOT_READY,
  NEXT_PAGES_NOTE,
  NO_LESSON_PLAN,
  PAGES_NOT_OPENED_PROMPT,
  PLACE_NOT_FOUND_NOTE,
  PLACE_OPENING_NOTE,
  SET_ASIDE_NOTE,
  TOOL_DRAW_IDEA,
  TOOL_OPEN_CHAPTER,
  TOOL_TEACH_STEP,
  TURN_PAGES_INSTRUCTIONS,
  NOT_STARTED,
  WELCOME_PROMPT,
  afterTheHint,
  chapterDoneNote,
  deliveryInstructions,
  drawingNotes,
  greetingPrompt,
  ideaToDraw,
  noSuchStepNote,
  openPlaceInstructions,
  placeToOpen,
  planUnderWay,
  plannedBlock,
  stepNotes,
  stepNumberOf,
  stepWithoutDrawingNote,
  topicPrompt,
  whileTheQuestionWaits,
  withLessonPlan
} from "@/lib/lessonPlan";
import { LESSON_TEXT_OFFERED } from "@/lib/lessonText";
import type { LessonPlace } from "@/lib/lessonRoute";
import {
  lastWords,
  lessonSoFar,
  nextPagesPrompt,
  pagesChangedPrompt,
  placeOpenedPrompt,
  reconnectedPrompt,
  resumedPrompt,
  settingsChangedPrompt
} from "@/lib/liveRestartPrompt";
import { lessonTeacher, videoTeacherChosen } from "@/lib/teacherVideo";
import { BoardPacer } from "@/services/live/BoardPacer";
import { LessonPlanBook } from "@/services/live/LessonPlanBook";
import { lessonPlans } from "@/services/live/lessonPlans";
import { SPOKEN_REPLY_DROP_LIMIT } from "@/services/live/LiveReplyWatch";
import { fetchLessonDrawing } from "@/services/lessonPlanApi";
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
  answerCountedLesson,
  answerUncountedLesson,
  reportLiveHealth,
  reportLiveUsage,
  resolveLiveHighlight,
  type LiveHealthKind,
  type LiveUsageReport
} from "@/services/liveApi";
import { settleCodeOutput, settleOpenGuesses } from "./boardCode";
import { useBoardStore } from "./boardStore";
import { useChatStore } from "./chatStore";
import { useDocumentStore } from "./documentStore";
import {
  DISCONNECTED_MESSAGE,
  appendMessage,
  beginThinking,
  countLesson,
  dropMessage,
  failCall,
  failLessonStart,
  lessonBrain,
  markOnPage,
  patchMessage,
  showMicProblem,
  type SendOptions
} from "./lessonCall";
import { lessonClock } from "./lessonClock";
import {
  findLessonPlace,
  getLessonPlaceReady,
  nextChapterPlace,
  nextPartPlace,
  openLessonPlace,
  planNextPartAhead,
  routeOfLesson,
  type LessonRestart
} from "./lessonPlace";
import { lessonStage } from "./lessonStage";
import { useSessionStore } from "./sessionStore";
import { useSpeechStore } from "./speechStore";
import { useVoiceStore } from "./voiceStore";

const TOOL_SHOW_ON_PAGE = "show_on_page";
const TOOL_END_LESSON = "end_lesson";
const TOOL_ACKNOWLEDGED = "shown";
const PREPARED_TOOLS: ReadonlySet<string> = new Set([TOOL_TEACH_STEP, TOOL_DRAW_IDEA]);
const FAREWELL_INSTRUCTIONS =
  'The learner is leaving. Say exactly one short, warm goodbye sentence, like "Great work today, talk soon!", in the language you have been speaking. Say nothing else.';

const STOPPED_BY_FILTER = "content_filter";
const REPLY_ASKED_AGAIN = "reply opened with filler, asked again";
const ERROR_DETAIL_CHARS = 240;
const ERROR_WORDS_KEPT = 18;

interface Opening {
  prompt: string;
  firstStepNotes?: string;
}

interface Leaving {
  place: LessonPlace;
  reason: LessonRestart;
  announcement: string;
  moving: boolean;
  callDropped: boolean;
}

function drawnOnBoard(): string[] {
  return useBoardStore.getState().blocks.map((block) => ("heading" in block ? block.heading : ""));
}

function lastTaughtStep(calls: LiveToolCall[]): number {
  const taught = calls.filter((call) => call.name === TOOL_TEACH_STEP).at(-1);
  return taught ? stepNumberOf(taught.arguments) : 0;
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

class LiveLesson {
  private connection: LiveConnection | null = null;
  private generation = 0;
  private assistantId: string | null = null;
  private spokenWords = "";
  private audioPlaying = false;
  private endAfterAudio = false;
  private farewellPending = false;
  private leaving: Leaving | null = null;
  private leaveAfterAudio = false;
  private chapterDoneSaid = false;
  private responseActive = false;
  private redrawAsked = false;
  private reconnects = 0;
  private connectedAt = 0;
  private lastServerError = "";
  private lastTool = "";
  private startingResponse = false;
  private welcoming = false;
  private deliveringStep = 0;
  private turnsHeard = 0;
  private discardingTurn = false;
  private resumeOnUnpause = false;
  private continueTimer: number | null = null;
  private farewellTimer: number | null = null;
  private leaveTimer: number | null = null;
  private hearingTimer: number | null = null;
  private healthReports = 0;
  private asleep = false;
  private heldLeaving: Leaving | null = null;
  private lateAudioTimers: number[] = [];
  private readonly captions = new LiveCaptionPacer((caption) =>
    useSpeechStore.setState({ caption })
  );
  private readonly boardPacer = new BoardPacer((blockId, pieces) =>
    useBoardStore.getState().reveal(blockId, pieces)
  );
  private readonly plan = new LessonPlanBook(lessonPlans);

  isSupported(): boolean {
    return LiveConnection.isSupported();
  }

  async start(openingPrompt: string = GREETING_PROMPT): Promise<void> {
    const loaded = useDocumentStore.getState().loadedDocument;
    if (!loaded) return;

    this.teardown();
    lessonStage.keepVideo();
    const generation = this.generation;
    const session = useSessionStore.getState();
    session.setError(null);
    session.setMicProblem(null);
    if (openingPrompt === GREETING_PROMPT) {
      useBoardStore.getState().clear();
      this.reconnects = 0;
    }
    beginThinking();
    this.plan.open(
      {
        documentId: loaded.document.id,
        selectedPages: session.selectedPages,
        language: session.speechLanguage,
        teacherAsks: session.teacherAsks,
        brain: lessonBrain()
      },
      openingPrompt === GREETING_PROMPT
    );

    const connection = new LiveConnection(lessonStage.speaker(), {
      onLearnerSpeaking: (speaking) => this.learnerSpeaking(speaking),
      onLearnerTurn: (itemId) => this.learnerTurn(itemId),
      onLearnerTranscript: (itemId, text) => this.learnerTranscript(itemId, text),
      onTeacherThinking: () => this.teacherThinking(),
      onTeacherWords: (delta) => this.teacherWords(delta),
      onTeacherAudio: (state) => this.teacherAudioSent(state),
      onTeacherVoice: () => lessonStage.showOnVideo(connection),
      onTeacherTurn: (turn) => this.teacherTurn(turn),
      onReplyAskedAgain: (attempt, usage) => this.replyAskedAgain(attempt, usage),
      onMicIssue: (issue) => this.micIssue(issue),
      onServerError: (code) => this.serverError(code),
      onClosed: (reason) => this.connectionClosed(reason)
    });

    const videoReady = lessonStage.startVideo(videoTeacherChosen(session));
    const lesson = {
      documentId: loaded.document.id,
      selectedPages: session.selectedPages,
      language: session.speechLanguage,
      teacherAsks: session.teacherAsks,
      teacher: lessonTeacher(session)
    };
    this.connection = connection;
    try {
      await connection.open(async (sdp) => {
        const answer = session.minutesCounted
          ? await answerCountedLesson(lesson, { sdp, continues: lessonClock.lesson() })
          : await answerUncountedLesson(lesson, sdp);
        countLesson(answer, generation === this.generation, () => this.minutesRunningOut());
        return answer.sdp;
      });
      if (generation !== this.generation) {
        connection.close();
        return;
      }
    } catch (error) {
      connection.close();
      if (generation !== this.generation) return;
      this.connection = null;
      failLessonStart(error);
      return;
    }

    await videoReady;
    if (generation !== this.generation) return;
    this.connectedAt = performance.now();
    lessonStage.showOnVideo(connection);
    const opened = await this.opening(openingPrompt, generation);
    if (opened === null) return;
    connection.setMicEnabled(!useVoiceStore.getState().micMuted);
    useVoiceStore.setState({ isListening: true, isUserSpeaking: false, isTranscribing: false });
    if (opened.firstStepNotes) this.teachFirstStep(connection, opened.prompt, opened.firstStepNotes);
    else this.sendText(opened.prompt, { hidden: true });
  }

  private teachFirstStep(connection: LiveConnection, plan: string, notes: string): void {
    this.clearContinueTimer();
    this.closeAssistantMessage();
    appendMessage({ id: crypto.randomUUID(), role: "user", content: plan, hidden: true });
    beginThinking();
    connection.addLearnerText(plan);
    connection.addAnsweredToolCall(TOOL_TEACH_STEP, FIRST_STEP_ARGUMENTS, notes);
    this.deliveringStep = 1;
    connection.requestSpokenReply(deliveryInstructions([notes]));
  }

  private async opening(prompt: string, generation: number): Promise<Opening | null> {
    const current = () => generation === this.generation;
    if (prompt !== GREETING_PROMPT) {
      const outline = await this.plan.outlineWithin(LIVE_PLAN_WAIT_MS);
      if (!current()) return null;
      this.plan.askAgain();
      return { prompt: withLessonPlan(prompt, outline, this.plan.progress(), "teaching") };
    }
    const ready = this.plan.outlineIfReady();
    if (ready) {
      await this.spoken(greetingPrompt(ready.topic), generation);
      return this.firstStep(ready, generation);
    }
    const welcomed = this.spoken(WELCOME_PROMPT, generation);
    const outline = await this.plan.outlineWithin(LIVE_PLAN_WAIT_MS);
    await welcomed;
    if (!current()) return null;
    if (!outline) return { prompt: BEGIN_WITHOUT_PLAN };
    await this.spoken(topicPrompt(outline.topic), generation);
    return this.firstStep(outline, generation);
  }

  private async firstStep(outline: LessonOutline, generation: number): Promise<Opening | null> {
    if (generation !== this.generation) return null;
    const notes = await this.stepOnBoard(outline, 1, crypto.randomUUID(), generation);
    if (generation !== this.generation) return null;
    if (!notes) return { prompt: withLessonPlan(BEGIN_PROMPT, outline, NOT_STARTED, "begin") };
    return { prompt: planUnderWay(outline), firstStepNotes: notes };
  }

  private async spoken(prompt: string, generation: number): Promise<void> {
    if (generation !== this.generation) return;
    this.welcoming = true;
    const turnsBefore = this.turnsHeard;
    const startedAt = performance.now();
    this.sendText(prompt, { hidden: true, spokenOnly: true });
    await new Promise<void>((resolve) => {
      const check = () => {
        const said = this.turnsHeard > turnsBefore && !this.isTeacherBusy();
        const waitedEnough = performance.now() - startedAt >= LIVE_WELCOME_WAIT_MS;
        if (said || waitedEnough || generation !== this.generation) resolve();
        else window.setTimeout(check, LIVE_WELCOME_POLL_MS);
      };
      check();
    });
    if (generation === this.generation) this.welcoming = false;
  }

  restart(reason: LessonRestart): void {
    this.reconnects = 0;
    useSpeechStore.getState().resetPaused();
    useVoiceStore.getState().setMicMuted(false);
    void this.start(this.restartPrompt(reason));
  }

  private restartPrompt(reason: LessonRestart): string {
    const pages = useSessionStore.getState().selectedPages;
    if (reason === "pages") return pagesChangedPrompt(pages);
    if (reason === "onward") return nextPagesPrompt(pages);
    if (reason === "jump") return placeOpenedPrompt(pages, routeOfLesson()?.title ?? "");
    return settingsChangedPrompt(pages, useDocumentStore.getState().highlight?.pageNumber ?? null);
  }

  stop(): void {
    this.teardown();
    lessonClock.finish();
    lessonStage.releaseVideo();
    useChatStore.setState({
      isStreaming: false,
      messages: useChatStore.getState().messages.filter((message) => message.content.trim())
    });
    useSpeechStore.setState({ isSpeaking: false });
    useVoiceStore.setState({ isListening: false, isUserSpeaking: false });
  }

  sendText(text: string, options: SendOptions = {}): boolean {
    const trimmed = text.trim();
    const connection = this.connection;
    if (!connection || !trimmed) return false;

    this.clearContinueTimer();
    this.interruptTeacher(connection);
    this.closeAssistantMessage();
    appendMessage({
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
      hidden: options.hidden
    });
    if (LESSON_TEXT_OFFERED && !options.hidden) this.captions.showLearner(trimmed);
    if (!options.hidden) this.plan.learnerSpoke();
    beginThinking();
    const waiting = options.asksForHelp ? this.plan.stillAsked() : null;
    if (waiting) connection.addLearnerText(whileTheQuestionWaits(waiting));
    connection.sendLearnerText(trimmed, options.spokenOnly);
    return true;
  }

  guessedOnBoard(note: string, settled: boolean): void {
    if (settled) this.plan.ask(null);
    else this.plan.hintGiven();
    this.sendText(note, { hidden: true });
  }

  walkThrough(block: GuessedCode): boolean {
    if (!this.sendText(walkThroughNote(block), { hidden: true })) return false;
    this.plan.ask(null);
    const sentences = block.guess.walk.map(({ said }) => said);
    useBoardStore.getState().walkThrough(block.id);
    this.boardPacer.follow(walkKey(block.id), sentences, followSentences(sentences));
    return true;
  }

  private minutesRunningOut(): void {
    if (useSpeechStore.getState().agentPaused) return;
    this.sendText(MINUTES_ENDING_PROMPT, { hidden: true, spokenOnly: true });
  }

  setMicMuted(muted: boolean): void {
    this.connection?.setMicEnabled(!muted);
  }

  setPaused(paused: boolean): void {
    if (!paused && this.asleep) {
      this.wake();
      return;
    }
    const connection = this.connection;
    if (!connection) return;
    if (paused) {
      this.clearContinueTimer();
      this.resumeOnUnpause = this.interruptTeacher(connection);
      useChatStore.setState({ isStreaming: false });
      return;
    }
    if (this.leaving) {
      this.resumeOnUnpause = false;
      this.moveOn();
      return;
    }
    if (this.resumeOnUnpause) {
      this.resumeOnUnpause = false;
      this.sendText(LIVE_RESUME_PROMPT, { hidden: true });
      return;
    }
    this.teacherFinished();
  }

  rest(): void {
    if (!this.connection) return;
    const held = this.leaving;
    this.teardown();
    lessonClock.finish();
    this.asleep = true;
    this.heldLeaving = held;
    lessonStage.releaseVideo();
    useChatStore.setState({ isStreaming: false });
    useVoiceStore.setState({ isListening: false, isUserSpeaking: false });
  }

  private wake(): void {
    const held = this.heldLeaving;
    this.asleep = false;
    this.heldLeaving = null;
    if (held) {
      this.leaving = { ...held, moving: false, callDropped: true };
      this.moveOn();
      return;
    }
    void this.start(
      resumedPrompt({
        ...lessonSoFar(useChatStore.getState().messages),
        pages: useSessionStore.getState().selectedPages,
        onBoard: drawnOnBoard()
      })
    );
  }

  private teardown(): void {
    this.generation += 1;
    this.asleep = false;
    this.heldLeaving = null;
    this.clearContinueTimer();
    this.clearFarewellTimer();
    this.clearLeaveTimer();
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
    this.leaving = null;
    this.leaveAfterAudio = false;
    this.chapterDoneSaid = false;
    this.responseActive = false;
    this.redrawAsked = false;
    this.lastServerError = "";
    this.lastTool = "";
    this.discardingTurn = false;
    this.resumeOnUnpause = false;
    this.welcoming = false;
    this.deliveringStep = 0;
    this.captions.reset();
    this.boardPacer.finish();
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
      showMicProblem("stopped");
      return;
    }
    if (useSpeechStore.getState().agentPaused) {
      this.rest();
      return;
    }
    if (this.leaving) {
      this.leaving.callDropped = true;
      this.moveOn();
      return;
    }
    if (!this.canReconnect()) {
      failCall(DISCONNECTED_MESSAGE);
      return;
    }
    const cause = this.lastServerError || "connection closed";
    this.silenceTeacher();
    this.closeAssistantMessage();
    const prompt = reconnectedPrompt({
      ...lessonSoFar(useChatStore.getState().messages),
      pages: useSessionStore.getState().selectedPages,
      onBoard: drawnOnBoard(),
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

  private interruptTeacher(connection: LiveConnection): boolean {
    if (!this.isTeacherBusy()) return false;
    connection.interrupt(this.responseActive);
    this.discardingTurn = this.responseActive;
    this.silenceTeacher();
    return true;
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
    this.plan.learnerSpoke();
    this.keepLessonOpen();
    this.closeAssistantMessage();
    appendMessage({ id: itemId, role: "user", content: "", hidden: true });
    beginThinking();
  }

  private learnerTranscript(itemId: string, text: string): void {
    const transcript = text.trim();
    if (!itemId || !transcript) return;
    patchMessage(itemId, { content: transcript, hidden: false });
    if (LESSON_TEXT_OFFERED) this.captions.showLearner(transcript);
  }

  private teacherThinking(): void {
    this.responseActive = true;
    this.startingResponse = true;
    this.discardingTurn = false;
    this.clearContinueTimer();
    if (!useChatStore.getState().isStreaming) beginThinking();
    if (this.assistantId) return;
    this.assistantId = crypto.randomUUID();
    appendMessage({ id: this.assistantId, role: "assistant", content: "", reference: null });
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
    if (LESSON_TEXT_OFFERED) patchMessage(id, { content: this.spokenWords });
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
    }, teacherVideo.lagMs());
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
    if (this.leaveAfterAudio) {
      this.moveOn();
      return;
    }
    if (!useChatStore.getState().isStreaming) this.teacherFinished();
  }

  private teacherTurn(turn: LiveTurn): void {
    const connection = this.connection;
    if (!connection) return;
    this.responseActive = false;
    this.turnsHeard += 1;
    if (turn.usage) void reportLiveUsage(turn.usage);
    if (this.discardingTurn) return;
    this.captions.flush();

    const completed = turn.status === "completed";
    const spoke = turn.spokenText.trim().length > 0;
    const drew = turn.toolCalls.some((call) => isBoardTool(call.name) || PREPARED_TOOLS.has(call.name));
    const hinted = completed && spoke && !drew ? this.plan.hintJustSaid(turn.spokenText) : null;
    if (spoke) this.plan.teacherSpoke();
    if (hinted) connection.addLearnerText(afterTheHint(hinted));
    this.stepDelivered(completed && spoke);
    const shown = turn.toolCalls.filter((call) => call.name === TOOL_SHOW_ON_PAGE);
    shown.forEach((call) => {
      this.showOnPage(call);
      connection.answerToolCall(call.callId, TOOL_ACKNOWLEDGED);
    });

    const ending = turn.toolCalls.find((call) => call.name === TOOL_END_LESSON);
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
    if (completed && this.leaving) {
      this.leaveWhenSpoken();
      return;
    }
    const wanted = turn.toolCalls.find((call) => call.name === TOOL_OPEN_CHAPTER);
    if (completed && wanted) {
      turn.toolCalls
        .filter((call) => call !== wanted && !shown.includes(call))
        .forEach((call) => connection.answerToolCall(call.callId, SET_ASIDE_NOTE));
      void this.openChapter(connection, wanted);
      return;
    }
    this.lastTool = turn.toolCalls.at(-1)?.name ?? this.lastTool;
    const drawn = turn.toolCalls.filter((call) => isBoardTool(call.name) || PREPARED_TOOLS.has(call.name));
    if (drawn.length > 0) {
      const generation = this.generation;
      void this.drawOnBoard(connection, drawn).then((results) => {
        if (!completed || generation !== this.generation) return;
        if (this.leaving) {
          if (turn.spokeAfterTools) this.leaveWhenSpoken();
          else connection.requestSpokenReply(this.leaving.announcement);
          return;
        }
        const allShown = results.every((result) => !result.startsWith(BOARD_NOT_SHOWN));
        const redraw = !allShown && !this.redrawAsked;
        this.redrawAsked = redraw;
        if (redraw) connection.requestResponse();
        else if (turn.spokeAfterTools) return;
        else if (allShown && drawn.every((call) => PREPARED_TOOLS.has(call.name))) {
          this.deliveringStep = lastTaughtStep(drawn);
          connection.requestSpokenReply(deliveryInstructions(results));
        } else connection.requestSpeech();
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

  private replyAskedAgain(attempt: number, usage: LiveUsageReport | null): void {
    if (usage) void reportLiveUsage(usage);
    this.report("error", `${REPLY_ASKED_AGAIN} ${attempt} of ${SPOKEN_REPLY_DROP_LIMIT}`);
  }

  private async drawOnBoard(connection: LiveConnection, calls: LiveToolCall[]): Promise<string[]> {
    const generation = this.generation;
    const results: string[] = [];
    for (const call of calls) {
      const result = await this.drawingResult(call, generation);
      if (generation !== this.generation) return results;
      results.push(result);
      connection.answerToolCall(call.callId, result);
    }
    return results;
  }

  private stepDelivered(said: boolean): void {
    const step = this.deliveringStep;
    this.deliveringStep = 0;
    if (step > 0 && said) this.plan.finish(step);
  }

  private drawingResult(call: LiveToolCall, generation: number): Promise<string> {
    if (call.name === TOOL_TEACH_STEP) return this.teachStep(call, generation);
    if (call.name === TOOL_DRAW_IDEA) return this.drawIdea(call, generation);
    return this.boardResult(call);
  }

  private async boardResult(call: LiveToolCall): Promise<string> {
    const draft = boardBlockFromTool(call.name, call.arguments, call.callId);
    if (!draft.block) return `${BOARD_NOT_SHOWN} ${draft.problem} Call the tool again with this fixed.`;
    return this.showBlock(draft.block);
  }

  private async showBlock(block: BoardBlock): Promise<string> {
    const pieces = pieceTexts(block);
    const paced = pieces !== null && pieces.length > 1;
    useBoardStore.getState().add(block, paced);
    if (paced) {
      this.boardPacer.follow(block.id, pieces, block.kind === "code" ? followSentences(pieces) : followPieces(pieces));
    }
    if (block.kind === "math") return mathShownNote(await unreadableSteps(block.steps));
    if (block.kind !== "code") return BOARD_SHOWN;
    if (block.guess) return BOARD_SHOWN;
    if (block.predict) return codeShownNote(block, "", "none", false);
    const outcome = await settleCodeOutput(block);
    return codeShownNote(block, outcome.output, outcome.problem, outcome.ran);
  }

  private async teachStep(call: LiveToolCall, generation: number): Promise<string> {
    const outline = this.plan.givenOutline();
    if (!outline) return NO_LESSON_PLAN;
    const number = stepNumberOf(call.arguments);
    const outlined = outline.steps[number - 1];
    if (!outlined && number > outline.steps.length) return this.pagesFinished(outline.steps.length);
    if (!outlined) return noSuchStepNote(number, outline);
    const notes = await this.stepOnBoard(outline, number, call.callId, generation);
    return notes ?? stepWithoutDrawingNote(number, outlined);
  }

  private pagesFinished(steps: number): string {
    const onward = nextPartPlace();
    if (onward) return this.leaveFor(onward, "onward", TURN_PAGES_INSTRUCTIONS, NEXT_PAGES_NOTE);
    const beyond = nextChapterPlace();
    if (this.chapterDoneSaid && beyond) {
      const announcement = openPlaceInstructions(beyond.route.title, beyond.page);
      return this.leaveFor(beyond, "onward", announcement, PLACE_OPENING_NOTE);
    }
    this.chapterDoneSaid = true;
    this.plan.ask(null);
    if (beyond) useSessionStore.getState().bookmarkLesson(beyond.page);
    else useSessionStore.getState().finishBook();
    return chapterDoneNote(steps, routeOfLesson()?.title ?? "", beyond ? beyond.route.title : null);
  }

  private leaveFor(place: LessonPlace, reason: LessonRestart, announcement: string, note: string): string {
    this.leaving = { place, reason, announcement, moving: false, callDropped: false };
    this.plan.ask(null);
    this.clearContinueTimer();
    getLessonPlaceReady(place);
    this.clearLeaveTimer();
    this.leaveTimer = window.setTimeout(() => this.moveOn(), LESSON_TURN_GRACE_MS);
    return note;
  }

  private async openChapter(connection: LiveConnection, call: LiveToolCall): Promise<void> {
    const generation = this.generation;
    beginThinking();
    const place = await findLessonPlace(placeToOpen(call.arguments));
    if (generation !== this.generation) return;
    if (!place) {
      connection.answerToolCall(call.callId, PLACE_NOT_FOUND_NOTE);
      connection.requestResponse();
      return;
    }
    const announcement = openPlaceInstructions(place.route.title, place.page);
    connection.answerToolCall(call.callId, this.leaveFor(place, "jump", announcement, PLACE_OPENING_NOTE));
    connection.requestSpokenReply(announcement);
  }

  private leaveWhenSpoken(): void {
    useChatStore.setState({ isStreaming: false });
    if (this.isTeacherAudible()) this.leaveAfterAudio = true;
    else this.moveOn();
  }

  private moveOn(): void {
    const leaving = this.leaving;
    if (!leaving || leaving.moving || useSpeechStore.getState().agentPaused) return;
    leaving.moving = true;
    this.leaveAfterAudio = false;
    this.clearLeaveTimer();
    const generation = this.generation;
    beginThinking();
    void openLessonPlace(leaving.place).then((opened) => {
      if (generation !== this.generation) return;
      this.leaving = null;
      if (opened) {
        void this.start(this.restartPrompt(leaving.reason));
        return;
      }
      if (leaving.callDropped) {
        failCall(DISCONNECTED_MESSAGE);
        return;
      }
      this.sendText(PAGES_NOT_OPENED_PROMPT, { hidden: true });
    });
  }

  private async stepOnBoard(
    outline: LessonOutline,
    number: number,
    blockId: string,
    generation: number
  ): Promise<string | null> {
    this.plan.start(number);
    this.chapterDoneSaid = false;
    if (number >= outline.steps.length - 1) planNextPartAhead();
    const teacherAsks = useSessionStore.getState().teacherAsks;
    const asked = this.plan.feedbackOwedOn();
    settleOpenGuesses();
    const step = await this.plan.stepWithin(number, LIVE_PLAN_STEP_WAIT_MS);
    if (generation !== this.generation) return "";
    const block = step ? plannedBlock(step, blockId, teacherAsks && step.check !== null).block : undefined;
    if (!step || !block) return null;

    const drawnBefore = this.plan.drawingOf(number);
    if (drawnBefore) useBoardStore.getState().remove(drawnBefore);
    this.plan.drew(number, block.id);
    const shown = await this.showBlock(block);
    if (step.quote) {
      markOnPage(outline.steps[number - 1]!.page, step.quote, () => generation === this.generation);
    }
    const notes = stepNotes({ number, outline, step, block, teacherAsks, asked });
    this.plan.ask(teacherAsks ? step.check : null);
    return shown === BOARD_SHOWN ? notes : `${notes}\n${shown}`;
  }

  private async drawIdea(call: LiveToolCall, generation: number): Promise<string> {
    const wanted = ideaToDraw(call.arguments);
    const loaded = useDocumentStore.getState().loadedDocument;
    if (!wanted || !loaded) return DRAWING_NOT_READY;
    const session = useSessionStore.getState();
    const unanswered = this.plan.stillAsked();
    const step = await fetchLessonDrawing({
      documentId: loaded.document.id,
      selectedPages: session.selectedPages,
      language: session.speechLanguage,
      planLanguage: this.plan.givenOutline()?.language ?? "",
      unanswered: unanswered && { question: unanswered.question, answer: unanswered.answer },
      brain: lessonBrain(),
      ...wanted
    });
    if (generation !== this.generation) return "";
    const block = step ? plannedBlock(step, call.callId, false).block : undefined;
    if (!step || !block) return DRAWING_NOT_READY;
    const shown = await this.showBlock(block);
    const notes = drawingNotes(step, block, unanswered);
    return shown === BOARD_SHOWN ? notes : `${notes}\n${shown}`;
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
      if (assistantId) patchMessage(assistantId, { reference });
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
    if (this.welcoming) return;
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

  private closeAssistantMessage(): void {
    const id = this.assistantId;
    const spoken = this.spokenWords;
    this.assistantId = null;
    this.spokenWords = "";
    if (!id) return;
    if (spoken.trim()) {
      patchMessage(id, { content: spoken });
      return;
    }
    dropMessage(id);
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

  private clearLeaveTimer(): void {
    if (this.leaveTimer === null) return;
    window.clearTimeout(this.leaveTimer);
    this.leaveTimer = null;
  }
}

export const liveLesson = new LiveLesson();
