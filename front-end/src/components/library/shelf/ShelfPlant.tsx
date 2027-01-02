export function ShelfPlant({ column }: { column: number }) {
  return (
    <li
      aria-hidden
      role="presentation"
      className="row-start-1 flex h-[calc(var(--book-height)+16px)] items-end justify-center"
      style={{ gridColumn: column }}
    >
      <svg
        viewBox="0 0 150 200"
        className="h-[78%]"
        stroke="var(--color-night)"
        strokeWidth="2.5"
        strokeLinejoin="round"
      >
        <g fill="var(--color-accent)">
          <path d="M75 142C60 104 32 92 14 96c4 24 28 46 61 46z" />
          <path d="M75 142c15-38 43-50 61-46-4 24-28 46-61 46z" />
        </g>
        <path d="M75 142C48 104 52 52 75 24c23 28 27 80 0 118z" fill="oklch(0.7 0.12 150)" />
        <path d="M75 142V62" fill="none" />
        <path d="M41 142h68l-8 56H49z" fill="oklch(0.62 0.15 42)" />
        <path d="M36 136h78v17H36z" fill="oklch(0.72 0.14 45)" />
      </svg>
    </li>
  );
}
