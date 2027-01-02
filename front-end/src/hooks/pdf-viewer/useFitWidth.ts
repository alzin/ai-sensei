import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { placeAt, scrollTopFor, type ReadingPlace } from "@/lib/readingPlace";

export function useFitWidth(
  scrollRef: RefObject<HTMLDivElement | null>,
  slotRefs: RefObject<(HTMLDivElement | null)[]>
): number {
  const [fitWidth, setFitWidth] = useState(0);
  const place = useRef<ReadingPlace | null>(null);

  useEffect(() => {
    const surface = scrollRef.current;
    if (!surface) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      place.current = placeAt(slotRefs.current, surface.scrollTop);
      setFitWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(surface);
    return () => observer.disconnect();
  }, [scrollRef, slotRefs]);

  useLayoutEffect(() => {
    const top = place.current && scrollTopFor(place.current, slotRefs.current);
    if (scrollRef.current && top !== null) scrollRef.current.scrollTop = top;
  }, [fitWidth, scrollRef, slotRefs]);

  return fitWidth;
}
