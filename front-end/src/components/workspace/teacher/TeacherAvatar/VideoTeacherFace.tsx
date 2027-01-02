import { cx } from "@/lib/uiClasses";
import { VIDEO_TEACHER_CLOSE_UPS, VIDEO_TEACHER_CROPS, VIDEO_TEACHER_FACES } from "@/lib/teacherVideo";
import { useSessionStore } from "@/store/sessionStore";

interface VideoTeacherFaceProps {
  closeUp?: boolean;
  className?: string;
}

export function VideoTeacherFace({ closeUp = false, className }: VideoTeacherFaceProps) {
  const look = useSessionStore((s) => s.videoTeacherLook);

  return (
    <img
      src={VIDEO_TEACHER_FACES[look]}
      alt=""
      draggable={false}
      className={cx(
        "h-full w-full object-cover",
        VIDEO_TEACHER_CROPS[look],
        closeUp && VIDEO_TEACHER_CLOSE_UPS[look],
        className
      )}
    />
  );
}
