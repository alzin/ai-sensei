import { useEffect, useState } from "react";
import { useDocumentStore } from "@/store/documentStore";

const POINT_MS = 3200;

/**
 * True for a few seconds each time the teacher focuses a new passage, so the
 * avatar can point at the document in time with the highlight.
 */
export function usePointingCue(): boolean {
  const citationKey = useDocumentStore((s) => s.activeCitationKey);
  const [pointing, setPointing] = useState(false);

  useEffect(() => {
    if (!citationKey) {
      setPointing(false);
      return;
    }
    setPointing(true);
    const timer = window.setTimeout(() => setPointing(false), POINT_MS);
    return () => window.clearTimeout(timer);
  }, [citationKey]);

  return pointing;
}
