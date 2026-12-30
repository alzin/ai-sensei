export interface LayoutRegion {
  label: string;
  score: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface PositionedOcrItem {
  text: string;
  confidence: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
