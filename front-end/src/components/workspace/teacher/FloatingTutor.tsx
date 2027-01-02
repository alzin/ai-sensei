import { GripVertical, Pointer } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useDraggable } from "@/hooks/useDraggable";
import { usePointingCue } from "@/hooks/usePointingCue";
import { useVideoTeacherStage } from "@/hooks/teacher/useVideoTeacherStage";
import type { AvatarState } from "@/types";
import {
  face,
  grip,
  puck,
  ring,
  ringByState,
  statusPill,
  thinkingDots
} from "@/styles/components/workspace/teacher/floatingTutor";
import { TeacherAvatar } from "./TeacherAvatar";
import { TeacherVideoScreen } from "./TeacherAvatar/TeacherVideoScreen";
import { ThinkingDots } from "./TeacherPanel/ThinkingDots";

const STORAGE_KEY = "tutorPuckPos";

interface FloatingTutorProps {
  state: AvatarState;
  thinking?: boolean;
  paused?: boolean;
}

export function FloatingTutor({ state, thinking = false, paused = false }: FloatingTutorProps) {
  const { t } = useTranslation();
  const { ref, pos, dragging, handlers } = useDraggable(STORAGE_KEY, () => ({
    x: Number.MAX_SAFE_INTEGER,
    y: 10
  }));

  const ready = pos !== null;
  const videoStage = useVideoTeacherStage();
  const pointing = usePointingCue() && state === "speaking";

  return (
    <div
      ref={ref as React.RefObject<HTMLDivElement>}
      {...handlers}
      style={{
        left: pos?.x ?? -9999,
        top: pos?.y ?? -9999,
        visibility: ready ? "visible" : "hidden"
      }}
      className={cx(puck, dragging ? "cursor-grabbing" : "cursor-grab")}
      role="img"
      aria-label={t("teacher.avatarLabel")}
      title={t("teacher.dragTitle")}
    >

      <div className={cx(ring, dragging && "scale-[1.04]", ringByState[state])}>
        <div className={face}>
          {videoStage !== "hidden" ? (
            <TeacherVideoScreen joining={videoStage === "joining"} className="h-full w-full" />
          ) : (
            <TeacherAvatar state={state} className="w-[116%]" />
          )}

          <span className={cx(grip, dragging && "opacity-70")} aria-hidden>
            <GripVertical size={14} />
          </span>
        </div>
      </div>

      <span
        className={cx(
          "pointer-events-none absolute -bottom-1 -left-1 grid h-7 w-7 place-items-center rounded-full border-2 border-night bg-sun text-night transition-[opacity,transform] duration-200",
          pointing ? "scale-100 opacity-100" : "scale-75 opacity-0"
        )}
        aria-hidden
      >
        <Pointer size={14} className="-rotate-45" />
      </span>

      {thinking ? (
        <div className={statusPill} role="status" aria-live="polite">
          {t("teacher.thinking")}
          <ThinkingDots className={thinkingDots} />
        </div>
      ) : paused ? (
        <div className={statusPill} role="status" aria-live="polite">
          {t("teacher.status.paused")}
        </div>
      ) : null}
    </div>
  );
}
