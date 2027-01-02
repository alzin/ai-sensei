export const chipRow = "flex flex-wrap items-center justify-center gap-1.5";

export const chip =
  "inline-flex min-h-[36px] shrink-0 items-center whitespace-nowrap rounded-full border-2 border-night bg-paper-strong px-3 text-[0.8rem] font-bold text-night shadow-[0_2px_0_var(--color-night)] transition-[transform,background,box-shadow,opacity] duration-140 ease-out hover:-translate-y-px hover:bg-sun active:translate-y-0.5 active:shadow-none disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun";

export const fieldRow = "flex items-center gap-1.5";

export type FieldLook = "paper" | "night";

const nightFocus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.82_0.09_95)]";

export const fieldLooks: Record<FieldLook, { field: string; send: string }> = {
  paper: {
    field:
      "min-h-[40px] min-w-0 flex-1 rounded-full border-2 border-night bg-paper-strong px-3.5 text-[0.88rem] font-medium text-night placeholder:text-[oklch(0.5_0.02_277)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun",
    send:
      "grid h-10 w-10 shrink-0 place-items-center rounded-full border-2 border-night bg-sun text-night shadow-[0_2px_0_var(--color-night)] transition-[transform,box-shadow] duration-140 ease-out active:translate-y-0.5 active:shadow-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun"
  },
  night: {
    field: `h-11 min-w-0 flex-1 rounded-full border border-[oklch(1_0_0/0.14)] bg-[oklch(0.26_0.03_277)] px-4 text-[1rem] font-medium text-[oklch(0.96_0.012_100)] placeholder:text-[oklch(0.76_0.02_277)] transition-[background,opacity] duration-150 ease-out hover:bg-[oklch(0.29_0.033_277)] disabled:pointer-events-none disabled:opacity-50 min-[640px]:text-[0.92rem] ${nightFocus}`,
    send: `grid h-11 w-11 shrink-0 place-items-center rounded-full bg-sun text-night transition-[transform,opacity] duration-150 ease-out disabled:opacity-40 [&:active:not(:disabled)]:scale-[0.97] ${nightFocus}`
  }
};

export const dock = "pointer-events-none flex w-full max-w-[620px] flex-col items-center gap-1.5";

export const dockChips =
  "pointer-events-auto flex max-w-full items-center gap-1.5 overflow-x-auto px-1 pb-1 pt-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

export const dockBar = "w-full";
