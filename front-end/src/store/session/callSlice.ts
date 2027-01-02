import type { StateCreator } from "zustand";
import {
  CALL_RESUME_DELAY_MS,
  CONTINUE_PROMPT,
  GREETING_PROMPT,
  PRESENCE_CHECK_AFTER_ROUNDS,
  PRESENCE_PROMPT
} from "@/lib/constants";
import i18n from "@/i18n";
import { enterFullscreen } from "@/lib/fullscreen";
import { routeAround, withBookmark } from "@/lib/lessonRoute";
import { runsNaturalConversation } from "@/lib/lessonStyle";
import { outOfMinutes } from "@/lib/lessonMinutes";
import { videoTeacherChosen } from "@/lib/teacherVideo";
import { prepareLessonPages } from "@/services/documentsApi";
import { useChatStore } from "../chatStore";
import { useDocumentStore } from "../documentStore";
import { lessonEngine } from "../lessonEngine";
import { describeOpenBook } from "../lessonPlace";
import { lessonStage } from "../lessonStage";
import { useMinutesStore } from "../minutesStore";
import { liveLesson } from "../liveLesson";
import { useOutlineStore } from "../outlineStore";
import { useSpeechStore } from "../speechStore";
import { useVoiceStore } from "../voiceStore";
import { haltCall } from "./teardown";
import type { CallSlice, SessionStore } from "./types";

export const createCallSlice: StateCreator<SessionStore, [], [], CallSlice> = (set, get) => {
  let liveConfigLoad: Promise<void> = Promise.resolve();

  const liveReady = (): boolean => get().liveAvailable && liveLesson.isSupported();

  const prefersLive = (): boolean =>
    (get().liveOnly || get().lessonMode !== "classic") && liveReady();

  const prefersDuplex = (): boolean => prefersLive() && runsNaturalConversation(get());

  const startBlocker = (): string | null => {
    if (!get().liveConfigKnown) return i18n.t("dialogs.pages.liveUnavailable");
    if (!get().liveOnly || liveReady()) return null;
    return liveLesson.isSupported()
      ? i18n.t("dialogs.pages.liveUnavailable")
      : i18n.t("dialogs.pages.liveUnsupported");
  };

  const warmTeacherVideoForDialog = (): void => {
    if (!get().pageDialogOpen || get().callMode) return;
    if (prefersLive() && videoTeacherChosen(get())) lessonStage.warmUpVideo();
    else lessonStage.releaseVideo();
  };

  const prewarmListening = (): void => {
    liveConfigLoad = get()
      .loadLiveAvailability()
      .then(() => {
        warmTeacherVideoForDialog();
        if (!get().pageDialogOpen || get().callMode || get().liveOnly || prefersLive()) return;
        void useVoiceStore.getState().prewarm();
      });
  };

  const openStartDialog = (draft: number[] | null): void => {
    set({ pageDialogOpen: true, pageDialogDraft: draft });
    prewarmListening();
  };

  const offerStart = async (draft: number[] | null): Promise<void> => {
    const minutes = useMinutesStore.getState();
    if (!get().callMode && outOfMinutes(minutes.account) && (await minutes.surelyOutOfMinutes())) {
      minutes.showNotice("finished");
      return;
    }
    openStartDialog(draft);
  };

  const openBookId = (): string | undefined => useDocumentStore.getState().loadedDocument?.document.id;

  const bookmarked = (page: number): Record<string, number> => {
    const documentId = openBookId();
    return documentId ? withBookmark(get().lessonBookmarks, documentId, page) : get().lessonBookmarks;
  };

  const finishedOthers = (): string[] => get().finishedBooks.filter((id) => id !== openBookId());

  const routeFor = (pages: number[]) => {
    const loaded = useDocumentStore.getState().loadedDocument;
    if (!loaded) return null;
    return routeAround(useOutlineStore.getState().entries, Math.min(...pages), loaded.document.pageCount);
  };

  const prepareAndProceed = async (): Promise<void> => {
    const documentId = useDocumentStore.getState().loadedDocument?.document.id;
    const updating = get().callMode;
    const pages = get().selectedPages;

    if (documentId) {
      set({ preparingPages: true, prepareError: null });
      try {
        await prepareLessonPages(documentId, pages);
      } catch (error) {
        if (!updating) lessonStage.releaseVideo();
        set({
          preparingPages: false,
          prepareError:
            error instanceof Error
              ? error.message
              : "Your pages could not be prepared. Please try again."
        });
        return;
      }
      set({ preparingPages: false, prepareError: null });
    }

    if (updating) {
      if (get().liveCall) lessonEngine().restart("pages");
      return;
    }

    set({ callMode: true, hasIntroduced: true, silentRounds: 0, awaitingPresence: false });
    if (get().liveCall) {
      useVoiceStore.getState().cancel();
      void lessonEngine().start();
      return;
    }
    void useVoiceStore.getState().start();
    void useChatStore.getState().sendMessage(GREETING_PROMPT, { hidden: true });
  };

  const listenForPresence = (): void => {
    setTimeout(() => {
      if (get().callMode && get().awaitingPresence && !useChatStore.getState().isStreaming) {
        void useVoiceStore.getState().start();
      }
    }, CALL_RESUME_DELAY_MS);
  };

  return {
    callMode: false,
    liveCall: false,
    duplexCall: false,
    hasIntroduced: false,
    selectedPages: [1],
    lessonRoute: null,
    lessonBookmarks: {},
    finishedBooks: [],
    lessonStart: null,
    pageDialogOpen: false,
    pageDialogDraft: null,
    preparingPages: false,
    prepareError: null,
    teacherAsks: true,
    silentRounds: 0,
    awaitingPresence: false,

    handleVoiceTranscript: (transcript, asksForHelp = false) => {
      const trimmed = transcript.trim();
      if (!trimmed) return false;

      if (get().silentRounds !== 0 || get().awaitingPresence) {
        set({ silentRounds: 0, awaitingPresence: false });
      }

      if (get().liveCall) return lessonEngine().sendText(trimmed, { asksForHelp });

      if (get().pendingQuestion) set({ pendingQuestion: null });
      if (get().callMode) {
        useChatStore.getState().abort();
        useSpeechStore.getState().stopSpeaking();
      }
      useSpeechStore.getState().showUserCaption(trimmed);
      useChatStore.getState().sendMessage(trimmed);
      return true;
    },

    maybeContinueCall: () => {
      if (!get().callMode || get().liveCall) return;

      if (get().awaitingPresence) {
        listenForPresence();
        return;
      }

      if (get().teacherAsks) {
        setTimeout(() => {
          if (get().callMode && !useChatStore.getState().isStreaming) {
            void useVoiceStore.getState().start();
          }
        }, CALL_RESUME_DELAY_MS);
        return;
      }

      const rounds = get().silentRounds + 1;
      set({ silentRounds: rounds });
      setTimeout(() => {
        if (!get().callMode || useChatStore.getState().isStreaming) return;
        if (get().teacherAsks) return;

        if (rounds >= PRESENCE_CHECK_AFTER_ROUNDS) {
          set({ awaitingPresence: true, silentRounds: 0 });
          void useChatStore.getState().sendMessage(PRESENCE_PROMPT, { hidden: true });
        } else {
          void useChatStore.getState().sendMessage(CONTINUE_PROMPT, { hidden: true });
        }
      }, CALL_RESUME_DELAY_MS);
    },

    handleMicToggle: () => {
      if (get().liveCall) return;
      const voice = useVoiceStore.getState();
      if (voice.isListening) {
        voice.stop();
      } else {
        if (get().pendingQuestion) set({ pendingQuestion: null });
        useChatStore.getState().abort();
        useSpeechStore.getState().stopSpeaking();
        useSpeechStore.getState().unlockAudio();
        voice.start();
      }
    },

    endCall: () => {
      if (!get().callMode) return;
      set({ pendingQuestion: null, silentRounds: 0, awaitingPresence: false });
      haltCall(set, get);
    },

    handleCallToggle: async () => {
      if (get().callMode) {
        set({ pendingQuestion: null, silentRounds: 0, awaitingPresence: false });
        useChatStore.getState().abort();
        haltCall(set, get);
        return;
      }

      if (!useVoiceStore.getState().isSupported) {
        set({ error: "Microphone is not supported in this browser." });
        return;
      }

      await offerStart(null);
    },

    openPageDialogFor: (pages) => {
      if (!get().callMode) {
        useChatStore.getState().abort();
        useSpeechStore.getState().stopSpeaking();
      }
      void offerStart(pages);
    },

    closePageDialog: () => {
      if (!get().pageDialogOpen) return;
      set({ pageDialogOpen: false });
      if (!get().callMode) lessonStage.releaseVideo();
    },

    warmTeacherVideoForDialog,

    showLessonPart: (pages, route) =>
      set({
        selectedPages: pages,
        lessonRoute: route,
        lessonBookmarks: bookmarked(Math.min(...pages)),
        finishedBooks: finishedOthers()
      }),

    bookmarkLesson: (page) => set({ lessonBookmarks: bookmarked(page) }),

    finishBook: () => {
      const documentId = openBookId();
      if (documentId) set({ finishedBooks: [...finishedOthers(), documentId] });
    },

    askToStart: (documentId, pages) => set({ lessonStart: { documentId, pages } }),

    openAskedStart: (documentId) => {
      const start = get().lessonStart;
      if (!start) return false;
      set({ lessonStart: null });
      if (start.documentId !== documentId || get().callMode) return false;
      const page = start.pages[0] ?? get().lessonBookmarks[documentId];
      if (page) useDocumentStore.getState().jumpToPage(page);
      if (start.pages.length > 0) get().openPageDialogFor(start.pages);
      else void get().handleCallToggle();
      return true;
    },

    submitPageSelection: async (pages, route) => {
      const cleaned = pages.length > 0 ? pages : [1];
      const updating = get().callMode;
      set({ pageDialogOpen: false, prepareError: null, micProblem: null });
      get().showLessonPart(cleaned, route ?? routeFor(cleaned));
      describeOpenBook();

      if (!updating) {
        enterFullscreen();
        useSpeechStore.getState().unlockAudio();
        lessonStage.unlock();
        const documentId = useDocumentStore.getState().loadedDocument?.document.id;
        await liveConfigLoad;
        if (useDocumentStore.getState().loadedDocument?.document.id !== documentId) return;
        const blocker = startBlocker();
        if (blocker) {
          lessonStage.releaseVideo();
          set({ error: blocker });
          return;
        }
        set({ liveCall: prefersLive(), duplexCall: prefersDuplex() });
        const granted = await useVoiceStore.getState().requestPermission();
        if (!granted) {
          lessonStage.releaseVideo();
          return;
        }
        if (get().liveCall) lessonStage.warmUpVideo();
      }

      await prepareAndProceed();
    },

    retryPreparePages: async () => {
      await prepareAndProceed();
    },

    cancelPreparePages: () => set({ preparingPages: false, prepareError: null })
  };
};
