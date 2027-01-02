import { useTranslation } from "react-i18next";
import { useVideoTeacherStage } from "@/hooks/teacher/useVideoTeacherStage";
import { cx } from "@/lib/uiClasses";
import { besideRing, portrait, portraitStatus } from "@/styles/components/workspace/teacher/besideTutor";
import type { AvatarState } from "@/types";
import { TeacherVideoScreen } from "./TeacherAvatar/TeacherVideoScreen";
import { TeacherSizeButton } from "./TeacherSizeButton";
import { TutorStatus } from "./TutorStatus";

interface BesideTutorProps {
  state: AvatarState;
  thinking: boolean;
  paused: boolean;
}

export function BesideTutor({ state, thinking, paused }: BesideTutorProps) {
  const { t } = useTranslation();
  const stage = useVideoTeacherStage();

  return (
    <div className={cx(portrait, besideRing[state])} data-teacher-beside>
      <div role="img" aria-label={t("teacher.videoLabel")} className="h-full w-full">
        <TeacherVideoScreen joining={stage === "joining"} className="h-full w-full" />
      </div>
      <TeacherSizeButton />
      <div className={portraitStatus}>
        <TutorStatus thinking={thinking} paused={paused} />
      </div>
    </div>
  );
}
