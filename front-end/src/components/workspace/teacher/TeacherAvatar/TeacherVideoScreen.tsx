import { useEffect, useRef } from "react";
import { cx } from "@/lib/uiClasses";
import { teacherVideo } from "@/services/live/TeacherVideo";

interface TeacherVideoScreenProps {
  className?: string;
}

export function TeacherVideoScreen({ className }: TeacherVideoScreenProps) {
  const stage = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = stage.current;
    if (!host) return;
    teacherVideo.showIn(host);
    return () => teacherVideo.sendBackstage();
  }, []);

  return <div ref={stage} className={cx("overflow-hidden bg-night", className)} />;
}
