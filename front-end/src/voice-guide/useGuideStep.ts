import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useGuideStore } from "@/store/guideStore";
import { useSessionStore } from "@/store/sessionStore";
import { toGuideLanguage } from "./commands";
import { playGuideLine, stopGuideAudio } from "./guideAudio";
import type { GuideLine } from "./lines";
import { listenOnce, recognitionSupported } from "./recognizer";

/** What the teacher does after understanding the learner. */
export interface GuideReply {
  /** A line to say before acting. */
  say?: GuideLine;
  /** The action itself: open a document, start the lesson. */
  then?: () => void;
  /** Keep listening afterwards instead of ending the step. */
  keepListening?: boolean;
}

interface GuideStepOptions {
  /** The step runs only while this is true and the learner has the guide on. */
  active: boolean;
  /** What the teacher says when the step begins. */
  line: GuideLine;
  /** Returns what to do with what was heard, or null when it made no sense. */
  onHeard: (transcripts: string[]) => GuideReply | null;
}

const MAX_MISSES = 2;
// A short gap, so the microphone does not pick up the end of the teacher's line.
const AFTER_SPEECH_MS = 250;

function untilFirstTap(signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener("pointerdown", done);
      window.removeEventListener("keydown", done);
      signal.removeEventListener("abort", done);
      resolve();
    };
    window.addEventListener("pointerdown", done, { once: true });
    window.addEventListener("keydown", done, { once: true });
    signal.addEventListener("abort", done, { once: true });
  });
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(done, ms);
    function done() {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done, { once: true });
  });
}

/**
 * One step of the voice guide: the teacher says a line, listens for one
 * answer, and acts on it. It is a layer on top of the screen: every button
 * keeps working, and the step ends quietly when the learner says nothing.
 */
export function useGuideStep({ active, line, onHeard }: GuideStepOptions): void {
  const { i18n } = useTranslation();
  const enabled = useGuideStore((s) => s.enabled);
  const teacher = useSessionStore((s) => s.teacherLook);
  const language = toGuideLanguage(i18n.resolvedLanguage ?? i18n.language);

  const handler = useRef(onHeard);
  useEffect(() => {
    handler.current = onHeard;
  });

  useEffect(() => {
    if (!active || !enabled) return;

    const controller = new AbortController();
    const { signal } = controller;
    const store = useGuideStore;

    const say = async (next: GuideLine): Promise<void> => {
      store.setState({ line: next, phase: "speaking" });
      const outcome = await playGuideLine(teacher, language, next, signal);
      if (outcome === "blocked") {
        store.setState({ phase: "blocked" });
        await untilFirstTap(signal);
        if (signal.aborted) return;
        store.setState({ phase: "speaking" });
        await playGuideLine(teacher, language, next, signal);
      }
    };

    const listen = async (): Promise<void> => {
      let misses = 0;
      while (!signal.aborted) {
        if (!recognitionSupported()) {
          store.setState({ phase: "unsupported" });
          return;
        }
        await pause(AFTER_SPEECH_MS, signal);
        if (signal.aborted) return;
        store.setState({ phase: "listening" });
        const result = await listenOnce(language, signal);
        if (signal.aborted || result.status === "aborted") return;
        if (result.status !== "heard") {
          // Silence is not a mistake: stop asking and leave the buttons.
          store.setState({ phase: result.status === "silence" ? "idle" : "unsupported" });
          return;
        }

        store.setState({ heard: result.transcripts[0] ?? null });
        const reply = handler.current(result.transcripts);
        if (reply) {
          if (reply.say) await say(reply.say);
          if (signal.aborted) return;
          reply.then?.();
          if (!reply.keepListening) {
            store.setState({ phase: "idle" });
            return;
          }
          misses = 0;
          continue;
        }

        misses += 1;
        if (misses >= MAX_MISSES) {
          await say("useButtons");
          if (!signal.aborted) store.setState({ phase: "idle" });
          return;
        }
        await say("noMatch");
      }
    };

    store.setState({
      heard: null,
      listenAgain: () => {
        if (signal.aborted) return;
        stopGuideAudio();
        void listen();
      }
    });

    void (async () => {
      await say(line);
      if (!signal.aborted) await listen();
    })();

    return () => {
      controller.abort();
      stopGuideAudio();
      store.setState({ line: null, heard: null, phase: "idle", listenAgain: null });
    };
  }, [active, enabled, line, language, teacher]);
}
