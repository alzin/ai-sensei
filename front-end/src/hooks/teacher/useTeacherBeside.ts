import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DESKTOP_QUERY } from "@/hooks/workspace/useWorkspaceState";
import { standsBeside } from "@/lib/teacherVideo";
import { useSessionStore } from "@/store/sessionStore";
import { useVideoTeacherStage } from "./useVideoTeacherStage";

export function useRoomBeside(): boolean {
  const wide = useMediaQuery(DESKTOP_QUERY);
  const stage = useVideoTeacherStage();
  const look = useSessionStore((s) => s.videoTeacherLook);
  return standsBeside(look, stage, wide);
}

export function useTeacherBeside(): boolean {
  const room = useRoomBeside();
  const small = useSessionStore((s) => s.teacherSmall);
  return room && !small;
}
