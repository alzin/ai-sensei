export const iconOverride =
  "h-8! w-8! border-[oklch(0.82_0.07_95)]! bg-[oklch(0.95_0.04_95)]! text-[oklch(0.45_0.13_154)]!";

export const counter =
  "flex items-center justify-between text-[0.78rem] font-semibold text-[oklch(0.42_0.02_277)]";

export const scrollBody =
  "-mx-2 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-2 pb-1.5 scrollbar-thin [&>*]:shrink-0";

export const grid =
  "grid max-h-[42vh] grid-cols-[repeat(auto-fill,minmax(42px,1fr))] gap-1.5 overflow-y-auto overscroll-contain rounded-xl border border-line bg-paper p-2.5 pr-2 [scrollbar-color:oklch(0.7_0.03_86)_transparent] scrollbar-thin [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-[oklch(0.7_0.03_86/0.6)] [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar]:w-1.5";

export const pageButtonBase =
  "relative grid aspect-square min-h-[38px] place-items-center rounded-lg border text-[0.8rem] font-bold transition-[transform,background,border-color,box-shadow] duration-140 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-40";

export const pageButtonActive =
  "border-2 border-night! bg-sun text-night shadow-[0_3px_0_var(--color-night)]";

export const pageButtonIdle =
  "border-line bg-paper-strong text-ink [&:hover:not(:disabled)]:-translate-y-px [&:hover:not(:disabled)]:border-night";

export const fade =
  "pointer-events-none absolute inset-x-2 bottom-px h-7 rounded-b-xl bg-linear-to-t from-paper to-transparent";

export const pageButtonUnread =
  "border-dashed border-line bg-paper text-ink [&:hover:not(:disabled)]:-translate-y-px [&:hover:not(:disabled)]:border-night";

export const pageButtonExtracting =
  "border-accent/60 bg-paper-strong text-accent opacity-90!";

export const pageButtonFailed =
  "border-[oklch(0.75_0.12_25)] bg-[oklch(0.96_0.03_25)] text-[oklch(0.5_0.15_25)] [&:hover:not(:disabled)]:-translate-y-px";

export const readyRow =
  "flex items-center gap-2 text-[0.74rem] font-semibold text-muted";

export const teacherCard =
  "relative flex min-h-[56px] items-center gap-2 rounded-2xl border-2 p-1.5 pe-6 transition-[transform,background,border-color,box-shadow] duration-140 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const teacherCardActive =
  "border-night bg-sun text-night shadow-[0_3px_0_var(--color-night)]";

export const teacherCardIdle =
  "border-line bg-paper-strong text-ink hover:-translate-y-px hover:border-night";
