import { useEffect, useState } from "react";
import { useBoardStore } from "@/store/boardStore";

export function useBoardPieces(blockId: string, total: number, stepMs: number, startMs = 0): number {
  const paced = useBoardStore((s) => s.shown[blockId]);
  const [timed, setTimed] = useState(1);

  useEffect(() => {
    if (paced !== undefined || timed >= total) return;
    const wait = timed === 1 ? startMs + stepMs : stepMs;
    const timer = window.setTimeout(() => setTimed((count) => count + 1), wait);
    return () => window.clearTimeout(timer);
  }, [paced, timed, total, stepMs, startMs]);

  return Math.min(total, paced ?? timed);
}
