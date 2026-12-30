import { useEffect, useRef, useState } from "react";
import { cx } from "@/lib/uiClasses";
import { teacherVideo } from "@/services/live/TeacherVideo";

interface TeacherVideoScreenProps {
  joining: boolean;
  className?: string;
}

export function TeacherVideoScreen({ joining, className }: TeacherVideoScreenProps) {
  const stage = useRef<HTMLDivElement>(null);
  const [rememberedFace] = useState(() => teacherVideo.rememberedFace());

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    teacherVideo.showIn(host);
    return () => teacherVideo.sendBackstage();
  }, []);

  return (
    <div className={cx("relative overflow-hidden bg-[oklch(0.3_0.04_277)]", className)}>
      {rememberedFace ? (
        <img
          src={rememberedFace}
          alt=""
          className={cx(
            "absolute inset-0 h-full w-full object-cover transition-[filter,opacity] duration-500",
            joining ? "opacity-80 blur-[2px] saturate-[0.7]" : "opacity-100"
          )}
        />
      ) : null}
      <div ref={stage} className="absolute inset-0" />
      {joining ? (
        <span className="absolute inset-0 animate-pulse bg-[linear-gradient(115deg,transparent_30%,oklch(1_0_0/0.16)_50%,transparent_70%)] motion-reduce:animate-none" />
      ) : null}
    </div>
  );
}
