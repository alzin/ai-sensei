import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { PageJump } from "@/store/documentStore";

export function useScrollSync(
  pdf: PDFDocumentProxy | null,
  page: number,
  focusCitationKey: string | null,
  scrollRef: RefObject<HTMLDivElement | null>,
  slotRefs: RefObject<(HTMLDivElement | null)[]>,
  onVisiblePageChange?: (page: number) => void,
  jump: PageJump | null = null
): void {
  const dominantRef = useRef(page);
  const handledJumpRef = useRef(0);
  const onVisibleRef = useRef(onVisiblePageChange);
  onVisibleRef.current = onVisiblePageChange;

  useEffect(() => {
    dominantRef.current = page;
  }, [pdf]);

  useEffect(() => {
    const root = scrollRef.current;
    if (!pdf || !root) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const mid = root.scrollTop + root.clientHeight / 2;
      const slots = slotRefs.current;
      let best = 1;
      for (let i = 0; i < slots.length; i++) {
        const el = slots[i];
        if (!el) continue;
        if (el.offsetTop <= mid) best = i + 1;
        else break;
      }
      if (best !== dominantRef.current) {
        dominantRef.current = best;
        onVisibleRef.current?.(best);
      }
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    root.addEventListener("scroll", onScroll, { passive: true });
    measure();
    return () => {
      root.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [pdf, scrollRef, slotRefs]);

  useEffect(() => {
    if (!pdf || !focusCitationKey) return;
    const root = scrollRef.current;
    const el = slotRefs.current[page - 1];
    if (!root || !el) return;
    if (page === dominantRef.current) return;
    dominantRef.current = page;
    root.scrollTo({ top: el.offsetTop, behavior: "smooth" });
  }, [pdf, page, focusCitationKey, scrollRef, slotRefs]);

  useLayoutEffect(() => {
    if (!pdf || !jump || jump.token === handledJumpRef.current) return;
    const root = scrollRef.current;
    const el = slotRefs.current[jump.page - 1];
    if (!root || !el) return;
    handledJumpRef.current = jump.token;
    root.scrollTo({ top: el.offsetTop, behavior: "auto" });
  }, [pdf, jump, scrollRef, slotRefs]);
}
