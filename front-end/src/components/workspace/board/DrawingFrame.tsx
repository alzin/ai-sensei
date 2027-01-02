import type { ReactNode } from "react";

interface DrawingFrameProps {
  width: number;
  height: number;
  scale: number;
  children: ReactNode;
}

export function DrawingFrame({ width, height, scale, children }: DrawingFrameProps) {
  return (
    <div className="relative mx-auto" style={{ width: width * scale, height: height * scale }}>
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{ width, height, transform: scale === 1 ? undefined : `scale(${scale})` }}
      >
        {children}
      </div>
    </div>
  );
}
