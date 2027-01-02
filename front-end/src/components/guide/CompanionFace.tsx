import { AvatarFace } from "@/components/workspace/teacher/TeacherAvatar/AvatarFace";
import { VideoTeacherFace } from "@/components/workspace/teacher/TeacherAvatar/VideoTeacherFace";
import type { TeacherLook, VideoTeacher } from "@/types";

interface CompanionFaceProps {
  onVideo: boolean;
  videoTeacher?: VideoTeacher;
  look: TeacherLook;
  speaking: boolean;
  listening?: boolean;
  closeUp?: boolean;
}

export function CompanionFace({ onVideo, videoTeacher, look, speaking, listening = false, closeUp }: CompanionFaceProps) {
  if (onVideo) return <VideoTeacherFace closeUp={closeUp} teacher={videoTeacher} />;
  return (
    <AvatarFace
      headAnimation={speaking ? "animate-head-talk" : "animate-head-tilt"}
      speaking={speaking}
      thinking={false}
      state={listening ? "listening" : "ready"}
      look={look}
    />
  );
}
