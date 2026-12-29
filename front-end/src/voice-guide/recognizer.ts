import type { GuideLanguage } from "./commands";

/** The part of the browser's speech recognition this app uses. */
interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}

type RecognitionConstructor = new () => Recognition;

const LOCALES: Record<GuideLanguage, string> = {
  en: "en-US",
  ja: "ja-JP",
  de: "de-DE",
  ar: "ar-SA"
};

function recognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

/** Whether this browser can turn speech into text on its own, at no cost to the service. */
export function recognitionSupported(): boolean {
  return recognitionConstructor() !== null;
}

export type ListenResult =
  | { status: "heard"; transcripts: string[] }
  | { status: "silence" | "denied" | "unavailable" | "aborted" };

/** Listens for one sentence and resolves with what the browser made of it. */
export function listenOnce(language: GuideLanguage, signal: AbortSignal): Promise<ListenResult> {
  const Constructor = recognitionConstructor();
  if (!Constructor) return Promise.resolve({ status: "unavailable" });
  if (signal.aborted) return Promise.resolve({ status: "aborted" });

  return new Promise<ListenResult>((resolve) => {
    const recognition = new Constructor();
    recognition.lang = LOCALES[language];
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    let result: ListenResult = { status: "silence" };
    let settled = false;
    const finish = (value: ListenResult) => {
      if (settled) return;
      settled = true;
      signal.removeEventListener("abort", onAbort);
      resolve(value);
    };
    const onAbort = () => {
      result = { status: "aborted" };
      try {
        recognition.abort();
      } catch {
        // Already stopped.
      }
      finish(result);
    };
    signal.addEventListener("abort", onAbort, { once: true });

    recognition.onresult = (event) => {
      const transcripts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const alternatives = event.results[i]!;
        for (let j = 0; j < alternatives.length; j += 1) {
          const transcript = alternatives[j]!.transcript.trim();
          if (transcript) transcripts.push(transcript);
        }
      }
      if (transcripts.length > 0) result = { status: "heard", transcripts };
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        result = { status: "denied" };
      } else if (event.error === "aborted") {
        result = { status: "aborted" };
      } else if (event.error !== "no-speech") {
        result = { status: "unavailable" };
      }
    };
    recognition.onend = () => finish(result);

    try {
      recognition.start();
    } catch {
      finish({ status: "unavailable" });
    }
  });
}
