const LARGEST = 1.5;

export function drawingScale(drawnWidth: number, roomWidth: number): number {
  if (drawnWidth <= 0) return 1;
  return Math.min(LARGEST, Math.max(1, roomWidth / drawnWidth));
}
