import { GripVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cx } from "@/lib/uiClasses";
import { useDraggable } from "@/hooks/useDraggable";
import { useRoomBeside } from "@/hooks/teacher/useTeacherBeside";
import { useVideoTeacherStage } from "@/hooks/teacher/useVideoTeacherStage";
import type { AvatarState } from "@/types";
import {
  face,
  grip,
  puck,
  ring,
  ringByState
} from "@/styles/components/workspace/teacher/floatingTutor";
import { TeacherAvatar } from "./TeacherAvatar";
import { TeacherVideoScreen } from "./TeacherAvatar/TeacherVideoScreen";
import { TeacherSizeButton } from "./TeacherSizeButton";
import { TutorStatus } from "./TutorStatus";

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
  const canGrow = useRoomBeside();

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
      title={t("teacher.dragTitle")}
    >
      <div
        role="img"
        aria-label={t("teacher.avatarLabel")}
        className={cx(ring, dragging && "scale-[1.04]", ringByState[state])}
      >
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

      {canGrow ? <TeacherSizeButton /> : null}

      <TutorStatus thinking={thinking} paused={paused} />
    </div>
  );
}
