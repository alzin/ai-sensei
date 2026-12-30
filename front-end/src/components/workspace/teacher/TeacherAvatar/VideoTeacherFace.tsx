import { cx } from "@/lib/uiClasses";
import { VIDEO_TEACHER_FACE } from "@/lib/teacherVideo";

interface VideoTeacherFaceProps {
  closeUp?: boolean;
  className?: string;
}

export function VideoTeacherFace({ closeUp = false, className }: VideoTeacherFaceProps) {
  return (
    <img
      src={VIDEO_TEACHER_FACE}
      alt=""
      draggable={false}
      className={cx(
        "h-full w-full object-cover",
        closeUp && "origin-[50%_36%] scale-[1.55]",
        className
      )}
    />
  );
}
