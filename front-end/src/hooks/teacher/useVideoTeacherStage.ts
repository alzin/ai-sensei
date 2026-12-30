import { videoTeacherStage, type VideoTeacherStage } from "@/lib/teacherVideo";
import { liveLesson } from "@/store/liveLesson";
import { useSessionStore } from "@/store/sessionStore";

export function useVideoTeacherStage(): VideoTeacherStage {
  return useSessionStore((s) => videoTeacherStage(s, liveLesson.isSupported()));
}
