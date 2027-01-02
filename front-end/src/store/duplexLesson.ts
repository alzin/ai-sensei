import {
  DUPLEX_GREETING_WAIT_MS,
  DUPLEX_LEARNER_QUIET_MS,
  DUPLEX_LECTURE_PAUSE_MS,
  DUPLEX_LINES_FOR_THE_DIRECTOR,
  DUPLEX_TEACHER_QUIET_MS,
  DUPLEX_THINKING_LIMIT_MS,
  DUPLEX_TYPED_MOVE_MS,
  DUPLEX_USAGE_REPORT_SECONDS,
  GUESSED_OUTPUT_SEEN_MS,
  LESSON_TURN_GRACE_MS,
  LIVE_FAREWELL_GRACE_MS,
  LIVE_HEALTH_REPORT_LIMIT,
  LIVE_HEARING_HINT_MS,
  LIVE_PLAN_STEP_WAIT_MS,
  LIVE_PLAN_WAIT_MS,
  LIVE_RECONNECT_LIMIT,
  LIVE_RECONNECT_SETTLE_MS,
  LIVE_WELCOME_POLL_MS,
  PRESENCE_CHECK_AFTER_ROUNDS
} from "@/lib/constants";
import type { BoardBlock } from "@/lib/board/blocks";
import { followPieces, followSentences } from "@/lib/board/following";
import { unreadableSteps } from "@/lib/board/math";
import { openGuessOn, walkKey, type GuessedCode } from "@/lib/board/outputGuess";
import { pieceTexts } from "@/lib/board/pieces";
import { BOARD_SHOWN, codeShownNote, mathShownNote } from "@/lib/board/teacherNotes";
import {
  ANSWER_NOW,
  ANSWER_TYPED_NOW,
  BEGIN_WITHOUT_PLAN_NOW,
  DRAWING_FAILED_CONTEXT,
  GOODBYE_WORDS,
  MINUTES_ENDING_CONTEXT,
  NEXT_PAGES_WORDS,
  NOTHING_NEW_CONTEXT,
  NO_PLAN_CONTEXT,
  PAGES_NOT_OPENED_CONTEXT,
  PAUSE_NOW,
  PLACE_NOT_FOUND_CONTEXT,
  PRESENCE_NOW,
  REACT_TO_BOARD_NOW,
  RESUME_NOW,
  TEACH_WITHOUT_DRAWING_NOW,
  WALK_THROUGH_CONTEXT,
  WRAP_UP_NOW,
  chapterDoneWords,
  drawingContext,
  drawingWords,
  joinedSpeech,
  mostlySaid,
  openingPlaceWords,
  partTopicWords,
  stepContext,
  stepScript,
  stepWithoutDrawing,
  stepWords,
  topicWords,
  typedByLearner,
  withinAppendBudget,
  wordsInParts
} from "@/lib/duplexLesson";
import { plannedBlock } from "@/lib/lessonPlan";
import type { LessonPlace } from "@/lib/lessonRoute";
import { lessonTeacher, videoTeacherChosen } from "@/lib/teacherVideo";
import { DuplexConnection } from "@/services/live/DuplexConnection";
import { LessonPlanBook } from "@/services/live/LessonPlanBook";
import { lessonPlans } from "@/services/live/lessonPlans";
import type { LiveCloseReason, LiveMicIssue } from "@/services/live/LiveConnection";
import { SpeakingWatch } from "@/services/live/SpeakingWatch";
import { SpokenBoardPacer } from "@/services/live/SpokenBoardPacer";
import { teacherVideo } from "@/services/live/TeacherVideo";
import { fetchLessonDrawing } from "@/services/lessonPlanApi";
import {
  chooseLessonMove,
  answerDuplexLesson,
  reportDuplexUsage,
  reportLiveHealth,
  type DuplexOpening,
  type LessonMove,
  type LiveHealthKind,
  type SpokenLine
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

const NEXT_STEP: LessonMove = { kind: "next", step: null, idea: "", show: "" };
const JUST_REPLY: LessonMove = { kind: "reply", step: null, idea: "", show: "" };
const LINE_CHARS_KEPT = 1200;
const ERROR_DETAIL_CHARS = 240;
const DELIVERY_PAUSES_THAT_END_IT = 2;
const OPENS_NEW_PAGES: ReadonlySet<DuplexOpening> = new Set<DuplexOpening>(["pages", "onward", "jump"]);
const MOVES_THROUGH_THE_BOOK: ReadonlySet<DuplexOpening> = new Set<DuplexOpening>(["onward", "jump"]);
const PICKS_UP_THE_STEP: ReadonlySet<DuplexOpening> = new Set<DuplexOpening>(["settings", "reconnect", "resume"]);

type Timer = number | null;

interface Leaving {
  place: LessonPlace;
  opening: DuplexOpening;
  moving: boolean;
  callDropped: boolean;
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function stopTimer(timer: Timer): null {
  if (timer !== null) window.clearTimeout(timer);
  return null;
}

class DuplexLesson {
  private connection: DuplexConnection | null = null;
  private generation = 0;
  private onBoard = 0;
  private delivering = 0;
  private deliveryScript = "";
  private deliverySaid = "";
  private deliveryPauses = 0;
  private pagesDoneSaid = false;
  private ending = false;
  private wrappingUp = false;
  private paused = false;
  private learnerSpokeLast = false;
  private lines: SpokenLine[] = [];
  private learnerSaid = "";
  private learnerMessage: string | null = null;
  private typedAt: number | null = null;
  private teacherSaid = "";
  private working = 0;
  private reconnects = 0;
  private connectedAt = 0;
  private sessionStartedAt: number | null = null;
  private lastServerError = "";
  private healthReports = 0;
  private secondsUsed = 0;
  private secondsReported = 0;
  private advanceTimer: Timer = null;
  private learnerQuietTimer: Timer = null;
  private thinkingTimer: Timer = null;
  private farewellTimer: Timer = null;
  private leaving: Leaving | null = null;
  private leaveTimer: Timer = null;
  private asleep = false;
  private heldLeaving: Leaving | null = null;
  private hearingTimer: Timer = null;
  private lateWords: number[] = [];
  private readonly pacer = new SpokenBoardPacer((blockId, pieces) =>
    useBoardStore.getState().reveal(blockId, pieces)
  );
  private readonly plan = new LessonPlanBook(lessonPlans);
  private readonly teacherWatch = new SpeakingWatch(DUPLEX_TEACHER_QUIET_MS, (speaking) =>
    this.teacherSpeaking(speaking)
  );

  async start(opening: DuplexOpening = "greeting"): Promise<void> {
    const loaded = useDocumentStore.getState().loadedDocument;
    if (!loaded) return;

    this.teardown();
    lessonStage.keepVideo();
    const generation = this.generation;
    const session = useSessionStore.getState();
    session.setError(null);
    session.setMicProblem(null);
    const fromTheStart = opening === "greeting";
    if (fromTheStart) {
      useBoardStore.getState().clear();
      this.reconnects = 0;
    }
    if (fromTheStart || OPENS_NEW_PAGES.has(opening)) this.onBoard = 0;
    this.think();
    const lesson = {
      documentId: loaded.document.id,
      selectedPages: session.selectedPages,
      language: session.speechLanguage,
      teacherAsks: session.teacherAsks
    };
    this.plan.open({ ...lesson, brain: lessonBrain() }, fromTheStart);

    const connection = new DuplexConnection(lessonStage.speaker(), {
      onLearnerWords: (delta) => this.learnerWords(delta),
      onTeacherWords: (delta) => this.teacherWordsSent(delta),
      onDelegation: (delegationId) => void this.delegated(delegationId),
      onUsage: (seconds) => this.usage(seconds),
      onTeacherVoice: () => lessonStage.showOnVideo(connection),
      onMicIssue: (issue) => this.micIssue(issue),
      onServerError: (code) => this.serverError(code),
      onClosed: (reason) => this.connectionClosed(reason)
    });
    const videoReady = lessonStage.startVideo(videoTeacherChosen(session));
    this.connection = connection;
    try {
      await connection.open(async (sdp) => {
        const answer = await answerDuplexLesson(
          { ...lesson, teacher: lessonTeacher(session), opening },
          { sdp, continues: lessonClock.lesson() }
        );
        countLesson(answer, generation === this.generation, () => this.minutesRunningOut());
        return answer.sdp;
      });
    } catch (error) {
      if (generation !== this.generation) return;
      this.connection = null;
      failLessonStart(error);
      return;
    }
    if (generation !== this.generation) {
      connection.close();
      return;
    }

    await videoReady;
    if (generation !== this.generation) return;
    this.connectedAt = performance.now();
    this.sessionStartedAt = this.connectedAt;
    lessonStage.showOnVideo(connection);
    connection.setMicEnabled(!useVoiceStore.getState().micMuted);
    useVoiceStore.setState({ isListening: true, isUserSpeaking: false, isTranscribing: false });
    await this.busyWith(() => this.open(connection, opening, generation));
  }

  restart(reason: LessonRestart): void {
    this.reconnects = 0;
    useSpeechStore.getState().resetPaused();
    useVoiceStore.getState().setMicMuted(false);
    void this.start(reason);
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

    this.advanceTimer = stopTimer(this.advanceTimer);
    this.keepLessonOpen();
    appendMessage({ id: crypto.randomUUID(), role: "user", content: trimmed, hidden: options.hidden });
    this.think();
    this.typedAt = performance.now();
    if (options.hidden) {
      connection.think(withinAppendBudget(trimmed));
      connection.instruct(REACT_TO_BOARD_NOW);
      return true;
    }
    this.heard("learner", trimmed);
    this.learnerSpokeLast = true;
    connection.think(typedByLearner(trimmed));
    void this.busyWith(() => this.typed(connection));
    return true;
  }

  guessedOnBoard(note: string, settled: boolean): void {
    if (settled) this.plan.ask(null);
    else this.plan.hintGiven();
    this.sendText(note, { hidden: true });
  }

  walkThrough(block: GuessedCode, delegationId: string | null = null): boolean {
    const connection = this.connection;
    if (!connection || this.paused || this.leaving) return false;
    this.advanceTimer = stopTimer(this.advanceTimer);
    this.keepLessonOpen();
    this.plan.ask(null);
    this.typedAt = performance.now();
    this.think();
    const sentences = block.guess.walk.map(({ said }) => said);
    const script = sentences.join(" ");
    useBoardStore.getState().walkThrough(block.id);
    this.pacer.follow(walkKey(block.id), sentences, script, followSentences(sentences));
    this.delivering = 0;
    this.deliver(connection, script, WALK_THROUGH_CONTEXT, wordsInParts(sentences), delegationId);
    return true;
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
    if (!connection || paused === this.paused) return;
    this.paused = paused;
    if (paused) {
      this.advanceTimer = stopTimer(this.advanceTimer);
      this.leaveTimer = stopTimer(this.leaveTimer);
      connection.setMicEnabled(false);
      connection.setOutputMuted(true);
      connection.instruct(PAUSE_NOW);
      teacherVideo.skip();
      useChatStore.setState({ isStreaming: false });
      return;
    }
    connection.setMicEnabled(!useVoiceStore.getState().micMuted);
    connection.setOutputMuted(teacherVideo.isOn());
    if (this.leaving) {
      this.moveOn();
      return;
    }
    connection.instruct(RESUME_NOW);
    this.think();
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
    void this.start("resume");
  }

  private minutesRunningOut(): void {
    const connection = this.connection;
    if (!connection || this.paused) return;
    this.wrappingUp = true;
    this.advanceTimer = stopTimer(this.advanceTimer);
    connection.think(MINUTES_ENDING_CONTEXT);
    connection.instruct(WRAP_UP_NOW);
  }

  private async busyWith(work: () => Promise<void>): Promise<void> {
    const generation = this.generation;
    this.working += 1;
    try {
      await work();
    } finally {
      if (generation === this.generation) this.working -= 1;
    }
  }

  private async open(connection: DuplexConnection, opening: DuplexOpening, generation: number): Promise<void> {
    const current = () => generation === this.generation;
    const outline = await this.plan.outlineWithin(LIVE_PLAN_WAIT_MS);
    await this.teacherTurnAfter(0, generation);
    if (!current()) return;
    if (!outline) {
      connection.think(NO_PLAN_CONTEXT);
      connection.instruct(BEGIN_WITHOUT_PLAN_NOW);
      return;
    }
    const resuming = PICKS_UP_THE_STEP.has(opening);
    if (!resuming) {
      const turnsBefore = this.teacherWatch.turnsFinished();
      connection.say(MOVES_THROUGH_THE_BOOK.has(opening) ? partTopicWords(outline.topic) : topicWords(outline.topic));
      await Promise.all([
        this.plan.stepWithin(1, LIVE_PLAN_STEP_WAIT_MS),
        this.teacherTurnAfter(turnsBefore, generation)
      ]);
      if (!current()) return;
    }
    await this.teachStep(resuming ? Math.max(1, this.onBoard) : 1, null);
  }

  private teacherTurnAfter(turnsBefore: number, generation: number): Promise<void> {
    const startedAt = performance.now();
    return new Promise((resolve) => {
      const check = () => {
        const said = this.teacherWatch.turnsFinished() > turnsBefore && !this.teacherWatch.isSpeaking();
        const waitedEnough = performance.now() - startedAt >= DUPLEX_GREETING_WAIT_MS;
        if (said || waitedEnough || generation !== this.generation) resolve();
        else window.setTimeout(check, LIVE_WELCOME_POLL_MS);
      };
      check();
    });
  }

  private delegated(delegationId: string): Promise<void> {
    const generation = this.generation;
    if (!this.connection || !delegationId || this.paused || this.leaving) return Promise.resolve();
    if (this.working > 0 || this.actingOnTypedWords()) return Promise.resolve();
    this.advanceTimer = stopTimer(this.advanceTimer);
    this.think();
    return this.busyWith(async () => {
      const move = await this.nextMove(NEXT_STEP);
      if (generation === this.generation) await this.act(move, delegationId);
    });
  }

  private actingOnTypedWords(): boolean {
    return this.typedAt !== null && performance.now() - this.typedAt < DUPLEX_TYPED_MOVE_MS;
  }

  private async typed(connection: DuplexConnection): Promise<void> {
    const generation = this.generation;
    const move = await this.nextMove(JUST_REPLY);
    if (generation !== this.generation) return;
    if (move.kind === "reply") connection.instruct(ANSWER_TYPED_NOW);
    else await this.act(move, null);
  }

  private async nextMove(whenUndecided: LessonMove): Promise<LessonMove> {
    const outline = this.plan.givenOutline();
    if (!outline) return JUST_REPLY;
    const asked = this.plan.stillAsked();
    const move = await chooseLessonMove({
      language: useSessionStore.getState().speechLanguage,
      planLanguage: outline.language,
      topic: outline.topic,
      steps: outline.steps.map((step) => step.title),
      onBoard: this.onBoard,
      asked: asked && { question: asked.question, answer: asked.answer },
      walkReady: asked !== null && openGuessOn(useBoardStore.getState().blocks) !== null,
      spoken: this.lines.slice(-DUPLEX_LINES_FOR_THE_DIRECTOR),
      brain: lessonBrain()
    });
    return move ?? whenUndecided;
  }

  private async act(move: LessonMove, delegationId: string | null): Promise<void> {
    const connection = this.connection;
    if (!connection) return;
    if (move.kind === "next") return this.teachStep(this.onBoard + 1, delegationId);
    if (move.kind === "step") return this.teachStep(move.step ?? this.onBoard + 1, delegationId);
    if (move.kind === "draw") return this.drawIdea(move, delegationId);
    if (move.kind === "go") return this.goTo(move.idea, delegationId);
    const toWalk = move.kind === "walk" ? openGuessOn(useBoardStore.getState().blocks) : null;
    if (toWalk && this.walkThrough(toWalk, delegationId)) return;
    if (move.kind === "end") {
      this.sayGoodbye(connection, delegationId);
      return;
    }
    connection.think(NOTHING_NEW_CONTEXT, delegationId);
    connection.instruct(ANSWER_NOW);
  }

  private async teachStep(number: number, delegationId: string | null): Promise<void> {
    const connection = this.connection;
    const outline = this.plan.givenOutline();
    const generation = this.generation;
    if (!connection || !outline) return;
    const outlined = outline.steps[number - 1];
    if (!outlined) {
      this.pagesFinished(connection, delegationId);
      return;
    }
    this.think();
    this.plan.start(number);
    if (number >= outline.steps.length - 1) planNextPartAhead();
    const teacherAsks = useSessionStore.getState().teacherAsks;
    const feedbackOwed = this.learnerSpokeLast ? this.plan.stillAsked() : null;
    const outputJustShown = settleOpenGuesses();
    const [step] = await Promise.all([
      this.plan.stepWithin(number, LIVE_PLAN_STEP_WAIT_MS),
      outputJustShown ? pause(GUESSED_OUTPUT_SEEN_MS) : undefined
    ]);
    if (generation !== this.generation) return;
    const block = step ? plannedBlock(step, crypto.randomUUID(), teacherAsks && step.check !== null).block : undefined;
    this.onBoard = number;
    this.pagesDoneSaid = false;
    if (!step || !block) {
      this.plan.ask(null);
      connection.think(stepWithoutDrawing(outlined.title, outlined.page, outlined.idea), delegationId);
      connection.instruct(TEACH_WITHOUT_DRAWING_NOW);
      return;
    }

    const drawnBefore = this.plan.drawingOf(number);
    if (drawnBefore) useBoardStore.getState().remove(drawnBefore);
    this.plan.drew(number, block.id);
    const script = stepScript(step);
    const shown = await this.showBlock(block, script);
    if (generation !== this.generation) return;
    if (step.quote) markOnPage(outlined.page, step.quote, () => generation === this.generation);
    const context = stepContext({ number, outline, step, block, teacherAsks, feedbackOwed });
    this.plan.ask(teacherAsks ? step.check : null);
    this.delivering = number;
    this.deliver(connection, script, this.withShownNote(context, shown), stepWords(step, teacherAsks), delegationId);
  }

  private async drawIdea(wanted: LessonMove, delegationId: string | null): Promise<void> {
    const connection = this.connection;
    const loaded = useDocumentStore.getState().loadedDocument;
    const generation = this.generation;
    if (!connection || !loaded) return;
    const session = useSessionStore.getState();
    const unanswered = this.plan.stillAsked();
    const step = await fetchLessonDrawing({
      documentId: loaded.document.id,
      selectedPages: session.selectedPages,
      language: session.speechLanguage,
      planLanguage: this.plan.givenOutline()?.language ?? "",
      unanswered: unanswered && { question: unanswered.question, answer: unanswered.answer },
      idea: wanted.idea,
      show: wanted.show,
      brain: lessonBrain()
    });
    if (generation !== this.generation) return;
    const block = step ? plannedBlock(step, crypto.randomUUID(), false).block : undefined;
    if (!step || !block) {
      connection.think(DRAWING_FAILED_CONTEXT, delegationId);
      connection.instruct(ANSWER_NOW);
      return;
    }
    const script = stepScript(step);
    const shown = await this.showBlock(block, script);
    if (generation !== this.generation) return;
    const context = drawingContext(block, unanswered);
    this.delivering = 0;
    this.deliver(connection, script, this.withShownNote(context, shown), drawingWords(step, unanswered), delegationId);
  }

  private deliver(
    connection: DuplexConnection,
    script: string,
    context: string,
    words: string[],
    delegationId: string | null
  ): void {
    this.deliveryScript = script;
    this.deliverySaid = "";
    this.deliveryPauses = 0;
    this.learnerSpokeLast = false;
    connection.think(context, delegationId);
    words.forEach((part) => connection.say(part, delegationId));
  }

  private withShownNote(context: string, shown: string): string {
    return withinAppendBudget(shown === BOARD_SHOWN ? context : `${context}\n${shown}`);
  }

  private async showBlock(block: BoardBlock, script: string): Promise<string> {
    const pieces = pieceTexts(block);
    const paced = pieces !== null && pieces.length > 1;
    useBoardStore.getState().add(block, paced);
    if (paced) {
      this.pacer.follow(block.id, pieces, script, block.kind === "code" ? followSentences(pieces) : followPieces(pieces));
    }
    if (block.kind === "math") return mathShownNote(await unreadableSteps(block.steps));
    if (block.kind !== "code") return BOARD_SHOWN;
    if (block.guess) return BOARD_SHOWN;
    if (block.predict) return codeShownNote(block, "", "none", false);
    const outcome = await settleCodeOutput(block);
    return codeShownNote(block, outcome.output, outcome.problem, outcome.ran);
  }

  private pagesFinished(connection: DuplexConnection, delegationId: string | null): void {
    settleOpenGuesses();
    const onward = nextPartPlace();
    if (onward) {
      this.leave(connection, onward, "onward", NEXT_PAGES_WORDS, delegationId);
      return;
    }
    const beyond = nextChapterPlace();
    if (this.pagesDoneSaid && beyond) {
      this.leave(connection, beyond, "onward", openingPlaceWords(beyond.route.title, beyond.page), delegationId);
      return;
    }
    if (this.pagesDoneSaid) {
      connection.think(NOTHING_NEW_CONTEXT, delegationId);
      connection.instruct(ANSWER_NOW);
      return;
    }
    this.pagesDoneSaid = true;
    this.plan.ask(null);
    if (beyond) useSessionStore.getState().bookmarkLesson(beyond.page);
    else useSessionStore.getState().finishBook();
    connection.say(chapterDoneWords(routeOfLesson()?.title ?? "", beyond ? beyond.route.title : null), delegationId);
  }

  private async goTo(wanted: string, delegationId: string | null): Promise<void> {
    const connection = this.connection;
    const generation = this.generation;
    if (!connection) return;
    const place = await findLessonPlace(wanted);
    if (generation !== this.generation) return;
    if (!place) {
      connection.think(PLACE_NOT_FOUND_CONTEXT, delegationId);
      connection.instruct(ANSWER_NOW);
      return;
    }
    this.leave(connection, place, "jump", openingPlaceWords(place.route.title, place.page), delegationId);
  }

  private leave(
    connection: DuplexConnection,
    place: LessonPlace,
    opening: DuplexOpening,
    words: string,
    delegationId: string | null
  ): void {
    this.leaving = { place, opening, moving: false, callDropped: false };
    this.plan.ask(null);
    this.advanceTimer = stopTimer(this.advanceTimer);
    getLessonPlaceReady(place);
    connection.say(words, delegationId);
    this.leaveTimer = stopTimer(this.leaveTimer);
    this.leaveTimer = window.setTimeout(() => this.moveOn(), LESSON_TURN_GRACE_MS);
  }

  private moveOn(): void {
    const leaving = this.leaving;
    if (!leaving || leaving.moving || this.paused) return;
    leaving.moving = true;
    this.leaveTimer = stopTimer(this.leaveTimer);
    const generation = this.generation;
    this.think();
    void openLessonPlace(leaving.place).then((opened) => {
      if (generation !== this.generation) return;
      this.leaving = null;
      if (opened) {
        void this.start(leaving.opening);
        return;
      }
      if (leaving.callDropped) {
        failCall(DISCONNECTED_MESSAGE);
        return;
      }
      this.connection?.think(PAGES_NOT_OPENED_CONTEXT);
      this.connection?.instruct(ANSWER_NOW);
    });
  }

  private sayGoodbye(connection: DuplexConnection, delegationId: string | null): void {
    this.ending = true;
    connection.say(GOODBYE_WORDS, delegationId);
    this.farewellTimer = stopTimer(this.farewellTimer);
    this.farewellTimer = window.setTimeout(() => this.finishLesson(), LIVE_FAREWELL_GRACE_MS);
  }

  private keepLessonOpen(): void {
    this.ending = false;
    this.farewellTimer = stopTimer(this.farewellTimer);
  }

  private finishLesson(): void {
    this.farewellTimer = stopTimer(this.farewellTimer);
    this.ending = false;
    useSessionStore.getState().endCall();
  }

  private think(): void {
    if (this.teacherWatch.isSpeaking()) return;
    beginThinking();
    this.thinkingTimer = stopTimer(this.thinkingTimer);
    this.thinkingTimer = window.setTimeout(() => {
      this.thinkingTimer = null;
      useChatStore.setState({ isStreaming: false });
    }, DUPLEX_THINKING_LIMIT_MS);
  }

  private heard(speaker: SpokenLine["speaker"], words: string): void {
    const last = this.lines.at(-1);
    const text = joinedSpeech(last?.speaker === speaker ? last.text : "", words);
    const line = { speaker, text: text.slice(-LINE_CHARS_KEPT) };
    this.lines = [...(last?.speaker === speaker ? this.lines.slice(0, -1) : this.lines), line].slice(
      -DUPLEX_LINES_FOR_THE_DIRECTOR
    );
  }

  private learnerWords(delta: string): void {
    if (!delta.trim() || this.paused) return;
    this.advanceTimer = stopTimer(this.advanceTimer);
    this.keepLessonOpen();
    this.clearHearingTrouble();
    this.heard("learner", delta);
    this.learnerSaid = joinedSpeech(this.learnerSaid, delta);
    this.learnerSpokeLast = true;
    this.typedAt = null;
    this.plan.learnerSpoke();
    useVoiceStore.setState({ isUserSpeaking: true });
    const session = useSessionStore.getState();
    if (session.silentRounds !== 0 || session.awaitingPresence) {
      useSessionStore.setState({ silentRounds: 0, awaitingPresence: false });
    }
    this.learnerQuietTimer = stopTimer(this.learnerQuietTimer);
    this.learnerQuietTimer = window.setTimeout(() => this.learnerQuiet(), DUPLEX_LEARNER_QUIET_MS);
  }

  private learnerTurnOver(): void {
    this.learnerSaid = "";
    this.learnerMessage = null;
  }

  private learnerQuiet(): void {
    this.learnerQuietTimer = null;
    useVoiceStore.setState({ isUserSpeaking: false });
    const said = this.learnerSaid.trim();
    if (said && this.learnerMessage) patchMessage(this.learnerMessage, { content: said });
    else if (said) {
      this.learnerMessage = crypto.randomUUID();
      appendMessage({ id: this.learnerMessage, role: "user", content: said });
    }
    this.think();
  }

  private teacherWordsSent(delta: string): void {
    if (!delta) return;
    if (!teacherVideo.isOn()) {
      this.teacherWords(delta);
      return;
    }
    const generation = this.generation;
    const timer = window.setTimeout(() => {
      this.lateWords = this.lateWords.filter((pending) => pending !== timer);
      if (generation === this.generation) this.teacherWords(delta);
    }, teacherVideo.lagMs());
    this.lateWords.push(timer);
  }

  private teacherWords(delta: string): void {
    if (this.paused) return;
    this.heard("teacher", delta);
    this.learnerSpokeLast = false;
    this.deliverySaid = joinedSpeech(this.deliverySaid, delta);
    this.teacherSaid = joinedSpeech(this.teacherSaid, delta);
    if (this.learnerQuietTimer === null) this.learnerTurnOver();
    this.pacer.words(delta);
    this.teacherWatch.heard();
  }

  private teacherSpeaking(speaking: boolean): void {
    useSpeechStore.setState({ isSpeaking: speaking });
    if (speaking) {
      this.thinkingTimer = stopTimer(this.thinkingTimer);
      useChatStore.setState({ isStreaming: false });
      return;
    }
    const said = this.teacherSaid.trim();
    this.teacherSaid = "";
    if (said) appendMessage({ id: crypto.randomUUID(), role: "assistant", content: said, reference: null });
    this.plan.teacherSpoke();
    if (this.ending) {
      this.finishLesson();
      return;
    }
    if (this.leaving) {
      this.moveOn();
      return;
    }
    if (!this.stepDelivered()) return;
    this.continueLecture();
  }

  private stepDelivered(): boolean {
    if (!this.deliveryScript) return true;
    this.deliveryPauses += 1;
    const delivered =
      mostlySaid(this.deliverySaid, this.deliveryScript) || this.deliveryPauses >= DELIVERY_PAUSES_THAT_END_IT;
    if (!delivered) return false;
    if (this.delivering > 0) this.plan.finish(this.delivering);
    this.delivering = 0;
    this.deliveryScript = "";
    return true;
  }

  private continueLecture(): void {
    const session = useSessionStore.getState();
    if (!session.callMode || session.teacherAsks || session.awaitingPresence) return;
    if (this.wrappingUp || this.paused || this.pagesDoneSaid || this.leaving || this.working > 0 || !this.plan.givenOutline()) return;

    const rounds = session.silentRounds + 1;
    useSessionStore.setState({ silentRounds: rounds });
    this.advanceTimer = stopTimer(this.advanceTimer);
    this.advanceTimer = window.setTimeout(() => {
      this.advanceTimer = null;
      const connection = this.connection;
      if (!connection || this.working > 0) return;
      if (this.teacherWatch.isSpeaking() || useVoiceStore.getState().isUserSpeaking) return;
      if (rounds >= PRESENCE_CHECK_AFTER_ROUNDS) {
        useSessionStore.setState({ awaitingPresence: true, silentRounds: 0 });
        connection.instruct(PRESENCE_NOW);
        return;
      }
      void this.busyWith(() => this.teachStep(this.onBoard + 1, null));
    }, DUPLEX_LECTURE_PAUSE_MS);
  }

  private usage(seconds: number): void {
    this.secondsUsed = Math.max(this.secondsUsed, seconds);
    if (this.secondsUsed - this.secondsReported >= DUPLEX_USAGE_REPORT_SECONDS) this.reportUsage();
  }

  private reportSessionTime(): void {
    if (this.sessionStartedAt === null) return;
    const elapsed = (performance.now() - this.sessionStartedAt) / 1000;
    this.secondsUsed = Math.max(this.secondsUsed, elapsed);
    this.sessionStartedAt = null;
    this.reportUsage();
  }

  private reportUsage(): void {
    const unreported = Math.round(this.secondsUsed - this.secondsReported);
    if (unreported < 1) return;
    this.secondsReported += unreported;
    void reportDuplexUsage(unreported);
  }

  private teardown(): void {
    this.generation += 1;
    this.asleep = false;
    this.heldLeaving = null;
    this.advanceTimer = stopTimer(this.advanceTimer);
    this.learnerQuietTimer = stopTimer(this.learnerQuietTimer);
    this.thinkingTimer = stopTimer(this.thinkingTimer);
    this.farewellTimer = stopTimer(this.farewellTimer);
    this.leaveTimer = stopTimer(this.leaveTimer);
    this.leaving = null;
    this.lateWords.forEach((timer) => window.clearTimeout(timer));
    this.lateWords = [];
    this.clearHearingTrouble();
    this.report("summary");
    this.healthReports = 0;
    this.connection?.close();
    this.connection = null;
    this.reportSessionTime();
    this.secondsUsed = 0;
    this.secondsReported = 0;
    this.working = 0;
    teacherVideo.skip();
    this.teacherWatch.reset();
    this.pacer.finish();
    this.delivering = 0;
    this.deliveryScript = "";
    this.deliverySaid = "";
    this.ending = false;
    this.wrappingUp = false;
    this.paused = false;
    this.pagesDoneSaid = false;
    this.learnerSpokeLast = false;
    this.learnerSaid = "";
    this.learnerMessage = null;
    this.typedAt = null;
    this.teacherSaid = "";
    this.lastServerError = "";
  }

  private serverError(code: string): void {
    this.lastServerError = code;
    this.report("error", code.slice(0, ERROR_DETAIL_CHARS));
  }

  private connectionClosed(reason: LiveCloseReason): void {
    if (reason === "microphone") {
      showMicProblem("stopped");
      return;
    }
    if (this.paused) {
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
    this.reconnects += 1;
    const attempt = this.reconnects;
    void this.start("reconnect").then(() =>
      this.report("reconnected", `${attempt} of ${LIVE_RECONNECT_LIMIT} after ${cause}`)
    );
  }

  private canReconnect(): boolean {
    if (this.reconnects >= LIVE_RECONNECT_LIMIT) return false;
    if (this.ending || this.paused) return false;
    return performance.now() - this.connectedAt >= LIVE_RECONNECT_SETTLE_MS;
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
    this.hearingTimer = stopTimer(this.hearingTimer);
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
}

export const duplexLesson = new DuplexLesson();
