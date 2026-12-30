const INTERRUPTIONS = ["wheel", "touchstart", "pointerdown", "keydown"] as const;

function easeInOut(progress: number): number {
  return progress < 0.5 ? 2 * progress * progress : 1 - (-2 * progress + 2) ** 2 / 2;
}

export function slideTo(container: HTMLElement, top: number, durationMs: number): () => void {
  const from = container.scrollTop;
  const distance = Math.max(0, top) - from;
  if (Math.abs(distance) < 1) return () => undefined;

  const startedAt = performance.now();
  let frame = 0;
  const stop = () => {
    cancelAnimationFrame(frame);
    INTERRUPTIONS.forEach((kind) => container.removeEventListener(kind, stop));
  };
  const step = (now: number) => {
    const progress = Math.min(1, (now - startedAt) / durationMs);
    container.scrollTop = from + distance * easeInOut(progress);
    if (progress < 1) frame = requestAnimationFrame(step);
    else stop();
  };
  INTERRUPTIONS.forEach((kind) => container.addEventListener(kind, stop, { passive: true }));
  frame = requestAnimationFrame(step);
  return stop;
}
