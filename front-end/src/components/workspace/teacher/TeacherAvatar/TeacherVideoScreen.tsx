import { useEffect, useRef, type CSSProperties } from "react";
import { videoTeacherCast, videoTeacherFaceHeight } from "@/lib/teacherVideo";
import { cx } from "@/lib/uiClasses";
import { teacherVideo } from "@/services/live/TeacherVideo";
import { useSessionStore } from "@/store/sessionStore";
import { VideoTeacherFace } from "./VideoTeacherFace";

interface TeacherVideoScreenProps {
  joining: boolean;
  className?: string;
}

export function TeacherVideoScreen({ joining, className }: TeacherVideoScreenProps) {
  const stage = useRef<HTMLDivElement>(null);
  const faceHeight = useSessionStore((s) => videoTeacherFaceHeight(s.videoTeacherLook, videoTeacherCast(s)));

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    teacherVideo.showIn(host);
    return () => teacherVideo.sendBackstage();
  }, []);

  return (
    <div
      className={cx("relative overflow-hidden bg-[oklch(0.3_0.04_277)]", className)}
      style={{ "--face-height": faceHeight } as CSSProperties}
    >
      <VideoTeacherFace
        className={cx(
          "absolute inset-0 transition-[filter,opacity] duration-500",
          joining && "opacity-80 blur-[2px] saturate-[0.7]"
        )}
      />
      <div ref={stage} className="absolute inset-0" />
      {joining ? (
        <span className="absolute inset-0 animate-pulse bg-[linear-gradient(115deg,transparent_30%,oklch(1_0_0/0.16)_50%,transparent_70%)] motion-reduce:animate-none" />
      ) : null}
    </div>
  );
}
