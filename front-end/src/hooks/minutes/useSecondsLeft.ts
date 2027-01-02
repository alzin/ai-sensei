import { useEffect, useState } from "react";
import { secondsLeftAt } from "@/lib/lessonMinutes";
import { useMinutesStore } from "@/store/minutesStore";

const TICK_MS = 1000;

export function useSecondsLeft(): number | null {
  const running = useMinutesStore((s) => s.running);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const ticking = window.setInterval(() => setNow(Date.now()), TICK_MS);
    return () => window.clearInterval(ticking);
  }, [running]);

  return running ? secondsLeftAt(running, now) : null;
}
