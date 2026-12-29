import type { TeacherLook } from "@/types";
import type { GuideLanguage } from "./commands";
import { guideAudioUrl, type GuideLine } from "./lines";

export type GuidePlayback = "ended" | "blocked" | "failed" | "aborted";

let current: HTMLAudioElement | null = null;

export function stopGuideAudio(): void {
  if (!current) return;
  current.pause();
  current.src = "";
  current = null;
}

/**
 * Plays one recorded guide line. "blocked" means the browser refused to play
 * sound before the visitor has tapped the page.
 */
export function playGuideLine(
  teacher: TeacherLook,
  language: GuideLanguage,
  line: GuideLine,
  signal?: AbortSignal
): Promise<GuidePlayback> {
  stopGuideAudio();
  if (signal?.aborted) return Promise.resolve("aborted");

  const audio = new Audio(guideAudioUrl(teacher, language, line));
  current = audio;

  return new Promise<GuidePlayback>((resolve) => {
    let settled = false;
    const finish = (result: GuidePlayback) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener("abort", onAbort);
      if (current === audio) current = null;
      resolve(result);
    };
    const onAbort = () => {
      audio.pause();
      finish("aborted");
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    audio.addEventListener("ended", () => finish("ended"), { once: true });
    audio.addEventListener("error", () => finish("failed"), { once: true });
    audio.play().catch((error: unknown) => {
      const name = error instanceof DOMException ? error.name : "";
      finish(name === "NotAllowedError" ? "blocked" : name === "AbortError" ? "aborted" : "failed");
    });
  });
}
