import type { CSSProperties, ReactNode } from "react";

interface PlankProps {
  columns: number;
  children: ReactNode;
}

export function Plank({ columns, children }: PlankProps) {
  const layout: CSSProperties = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  return (
    <div className="relative mb-7">
      <span
        aria-hidden
        className="absolute -inset-x-3 top-[calc(var(--book-height)+16px)] h-5 rounded-[7px] border-2 border-night bg-[linear-gradient(var(--color-wood)_55%,var(--color-wood-deep)_55%)] max-sm:-inset-x-2"
      />
      <ul className="relative m-0 grid list-none p-0" style={layout}>
        {children}
      </ul>
    </div>
  );
}
