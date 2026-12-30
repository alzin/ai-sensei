import { cx } from "@/lib/uiClasses";
import {
  avatarStyleFor,
  container,
  haloLayer1,
  haloLayer2
} from "@/styles/components/workspace/teacher/teacherAvatar";
import type { AvatarState } from "@/types";
import { TeacherVideoScreen } from "./TeacherVideoScreen";

interface TeacherVideoFrameProps {
  state: AvatarState;
  joining: boolean;
}

export function TeacherVideoFrame({ state, joining }: TeacherVideoFrameProps) {
  const { haloTone, haloAnimation, activeHalo } = avatarStyleFor(state);

  return (
    <div className={cx(container, "mt-1 w-[clamp(180px,26vh,260px)]")} aria-hidden>
      <span className={cx(haloLayer1, haloTone, activeHalo && "opacity-100", activeHalo && haloAnimation)} />
      <span className={cx(haloLayer2, haloTone, activeHalo && "opacity-100", activeHalo && haloAnimation)} />
      <TeacherVideoScreen
        joining={joining}
        className="z-2 aspect-square w-[92%] rounded-[30%] border-2 border-[oklch(0.99_0.01_95/0.85)] shadow-[0_14px_26px_oklch(0.18_0.04_277/0.55)]"
      />
    </div>
  );
}
