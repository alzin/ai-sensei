import type { TeacherLook } from "@/types";
import type { GuideLanguage } from "./commands";

/** The teacher's fixed guide sentences. Each has a recording per language and teacher. */
export const GUIDE_LINES = [
  "welcome",
  "libraryEmpty",
  "libraryReturning",
  "tapUpload",
  "pickPages",
  "starting",
  "noMatch",
  "useButtons"
] as const;

export type GuideLine = (typeof GUIDE_LINES)[number];

/** Lines whose wording differs for the woman teacher in languages that mark gender. */
export const HUMAN_ONLY_LINES: readonly GuideLine[] = ["welcome"];

export function guideAudioUrl(teacher: TeacherLook, language: GuideLanguage, line: GuideLine): string {
  return `/guide/${teacher}/${language}/${line}.mp3`;
}
