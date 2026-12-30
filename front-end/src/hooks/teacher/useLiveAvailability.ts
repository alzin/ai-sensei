import { useEffect } from "react";
import { useSessionStore } from "@/store/sessionStore";

export function useLiveAvailability(): void {
  const load = useSessionStore((s) => s.loadLiveAvailability);
  useEffect(() => {
    void load();
  }, [load]);
}
