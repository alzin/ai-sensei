import { AvatarFace } from "@/components/workspace/teacher/TeacherAvatar/AvatarFace";
import { VideoTeacherFace } from "@/components/workspace/teacher/TeacherAvatar/VideoTeacherFace";
import { cx } from "@/lib/uiClasses";
import { faceFrame } from "@/styles/components/plans";
import type { TeacherLook, VideoTeacher } from "@/types";

const VIDEO_FACES: VideoTeacher[] = ["video", "claire", "james"];
const DRAWN_FACES: TeacherLook[] = ["human", "classic"];

export type TeacherKind = "video" | "drawn";

interface TeacherFacesProps {
  kind: TeacherKind;
  all?: boolean;
  size: string;
}

export function TeacherFaces({ kind, all = false, size }: TeacherFacesProps) {
  const shown = all ? undefined : 1;
  return (
    <span className="flex shrink-0 gap-1.5" aria-hidden>
      {kind === "video"
        ? VIDEO_FACES.slice(0, shown).map((teacher) => (
          <span key={teacher} className={cx(faceFrame, size)}>
            <VideoTeacherFace closeUp teacher={teacher} />
          </span>
        ))
        : DRAWN_FACES.slice(0, shown).map((look) => (
          <span key={look} className={cx(faceFrame, size)}>
            <AvatarFace headAnimation="" speaking={false} thinking={false} state="ready" look={look} />
          </span>
        ))}
    </span>
  );
}
