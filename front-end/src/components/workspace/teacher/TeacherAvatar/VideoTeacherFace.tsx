import { cx } from "@/lib/uiClasses";
import {
  VIDEO_TEACHER_CLOSE_UPS,
  videoTeacherCast,
  videoTeacherFace,
  videoTeacherFaceHeight
} from "@/lib/teacherVideo";
import { useSessionStore } from "@/store/sessionStore";
import type { VideoTeacher } from "@/types";

interface VideoTeacherFaceProps {
  teacher?: VideoTeacher;
  closeUp?: boolean;
  className?: string;
}

export function VideoTeacherFace({ teacher, closeUp = false, className }: VideoTeacherFaceProps) {
  const look = useSessionStore((s) => s.videoTeacherLook);
  const picked = useSessionStore(videoTeacherCast);
  const shown = teacher ?? picked;

  return (
    <img
      src={videoTeacherFace(look, shown)}
      alt=""
      draggable={false}
      style={{ objectPosition: `50% ${videoTeacherFaceHeight(look, shown)}` }}
      className={cx(
        "h-full w-full object-cover",
        closeUp && VIDEO_TEACHER_CLOSE_UPS[look],
        className
      )}
    />
  );
}
