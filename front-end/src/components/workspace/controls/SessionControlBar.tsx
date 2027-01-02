import { useMediaQuery } from "@/hooks/useMediaQuery";
import { DESKTOP_QUERY } from "@/hooks/workspace/useWorkspaceState";
import { useSessionStore } from "@/store/sessionStore";
import { LessonDock } from "./LessonDock";
import { StartCallButton } from "./StartCallButton";

export function SessionControlBar() {
  const callMode = useSessionStore((s) => s.callMode);
  const isDesktop = useMediaQuery(DESKTOP_QUERY);

  return callMode ? <LessonDock /> : <StartCallButton large={isDesktop} />;
}
