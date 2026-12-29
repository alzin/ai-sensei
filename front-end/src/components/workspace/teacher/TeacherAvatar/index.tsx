import { memo } from "react";
import { cx } from "@/lib/uiClasses";
import { useSessionStore } from "@/store/sessionStore";
import type { AvatarState, TeacherLook } from "@/types";
import {
  avatarStyleFor,
  container,
  haloLayer1,
  haloLayer2
} from "@/styles/components/workspace/teacher/teacherAvatar";
import { AvatarFace } from "./AvatarFace";
import { WaveBars } from "./WaveBars";

interface TeacherAvatarProps {
  state: AvatarState;
  className?: string;
  /** Show hands that gesture while speaking. */
  hands?: boolean;
  /** Stretch a hand toward the document (needs `hands`). */
  pointing?: boolean;
  /** Which teacher to draw. Defaults to the learner's saved choice. */
  look?: TeacherLook;
}

function TeacherAvatarComponent({
  state,
  className,
  hands = false,
  pointing = false,
  look
}: TeacherAvatarProps) {
  const savedLook = useSessionStore((s) => s.teacherLook);
  const { haloTone, haloAnimation, headAnimation, activeHalo, listening, speaking, thinking } =
    avatarStyleFor(state);

  return (
    <div
      className={cx(container, className ?? "mt-1 w-[clamp(180px,26vh,260px)]")}
      aria-hidden
    >
      <span
        className={cx(
          haloLayer1,
          haloTone,
          activeHalo && "opacity-100",
          activeHalo && haloAnimation,
          thinking && "opacity-[0.7] animate-halo-spin"
        )}
      />
      <span
        className={cx(
          haloLayer2,
          haloTone,
          activeHalo && "opacity-100",
          activeHalo && haloAnimation,
          listening && "[animation-delay:0.5s]",
          speaking && "[animation-delay:0.2s]"
        )}
      />
      <AvatarFace
        headAnimation={headAnimation}
        speaking={speaking}
        thinking={thinking}
        state={state}
        hands={hands}
        look={look ?? savedLook}
        pointing={pointing && state === "speaking"}
      />
      <WaveBars visible={speaking} listening={false} />
    </div>
  );
}

export const TeacherAvatar = memo(TeacherAvatarComponent);
