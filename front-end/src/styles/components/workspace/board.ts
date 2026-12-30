export const board =
  "absolute inset-0 z-10 overflow-y-auto overscroll-contain bg-paper-strong font-hand text-night scrollbar-thin [background-image:radial-gradient(oklch(0.82_0.018_88_/_0.75)_1.1px,transparent_1.2px)] [background-size:22px_22px]";

export const sheet =
  "mx-auto flex min-h-full w-full max-w-[760px] flex-col gap-9 px-[clamp(18px,4vw,40px)] pb-[80vh] pt-[84px]";

export const topFade =
  "pointer-events-none sticky top-0 z-[1] -mb-[76px] h-[76px] shrink-0 bg-[linear-gradient(to_bottom,var(--color-paper-strong)_62%,transparent)]";

export const block = "scroll-mt-[84px]";

export const heading = "m-0 text-[clamp(1.5rem,3.4vw,1.95rem)] font-bold leading-tight";

export const underline = "mt-0.5 block h-3 w-full max-w-[420px] text-sun-deep";

export const lines = "m-0 mt-4 grid list-none gap-3 p-0";

export const line = "flex items-start gap-3 text-[clamp(1.2rem,2.6vw,1.42rem)] leading-snug";

export const badge =
  "relative mt-0.5 grid h-8 w-8 shrink-0 place-items-center text-[1.05rem] font-bold text-[oklch(0.5_0.16_35)]";

export const dash = "mt-[0.55em] h-2 w-5 shrink-0 text-accent";

export const handEdge = "rounded-[255px_15px_225px_15px/15px_225px_15px_255px]";

export const diagram = "relative mx-auto mt-5 w-full";

export const diagramLabel =
  "absolute grid place-items-center px-2.5 text-center text-[1.08rem] font-bold leading-[1.15] [overflow-wrap:anywhere]";

export const arrowLabel =
  "absolute w-max max-w-[116px] -translate-x-1/2 -translate-y-1/2 rounded-md bg-paper-strong px-1.5 text-center text-[0.92rem] leading-[1.15] text-[oklch(0.5_0.16_35)]";

export const patternRow = "mt-5 flex flex-wrap items-end gap-x-2.5 gap-y-3";

export const patternWord = "pb-1.5 text-[clamp(1.5rem,3.6vw,1.9rem)] font-bold leading-none";

export const patternSlot =
  "border-2 border-dashed border-accent bg-[oklch(0.96_0.03_154)] px-3.5 pb-1.5 pt-2 text-[clamp(1.25rem,3vw,1.55rem)] font-bold leading-none text-accent-ink";

export const examples = "m-0 mt-5 grid list-none gap-2 p-0 text-[clamp(1.15rem,2.5vw,1.35rem)] leading-snug";

export const exampleMark = "shrink-0 text-[oklch(0.5_0.16_35)]";

export const codeCard =
  "mt-1 overflow-hidden rounded-2xl border-2 border-night bg-night font-mono text-[0.92rem] leading-[1.6] text-[oklch(0.94_0.012_86)] shadow-[0_5px_0_oklch(0.12_0.03_277)]";

export const codeHead =
  "flex items-center justify-between gap-3 border-b border-[oklch(0.32_0.05_277)] px-4 py-2 font-sans text-[0.74rem] font-bold uppercase tracking-[0.08em] text-[oklch(0.75_0.03_277)]";

export const codeBody = "m-0 overflow-x-auto px-4 py-3";

export const codeLine = "block min-h-[1.6em] whitespace-pre";

export const codeNumber = "me-4 inline-block w-5 select-none text-end text-[oklch(0.55_0.03_277)]";

export const codeOutput =
  "border-t border-[oklch(0.32_0.05_277)] bg-[oklch(0.17_0.035_277)] px-4 py-3 animate-board-pop";

export const codeOutputLabel =
  "mb-1 block font-sans text-[0.7rem] font-bold uppercase tracking-[0.08em] text-sun";

export const codeOutputText = "m-0 whitespace-pre-wrap text-[oklch(0.92_0.1_150)] [overflow-wrap:anywhere]";

export const codeFoot = "flex items-center gap-3 border-t border-[oklch(0.32_0.05_277)] px-4 py-3 font-sans";

export const questionCard =
  "border-[2.5px] border-accent bg-[oklch(0.975_0.02_154)] px-[clamp(16px,3vw,24px)] pb-5 pt-4 animate-board-pop";

export const questionMark =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent font-display text-[1.1rem] font-black text-white";

export const questionPrompt = "m-0 text-[clamp(1.25rem,2.8vw,1.5rem)] font-bold leading-snug";

export const choices = "mt-4 grid gap-2.5 font-sans";

export const choice =
  "flex min-h-12 w-full items-center gap-3 rounded-2xl border-2 border-night bg-paper-strong px-3.5 py-2 text-start text-[1rem] font-semibold text-night shadow-[0_4px_0_var(--color-night)] transition-[transform,box-shadow,filter] duration-100 ease-out [&:active:not(:disabled)]:translate-y-[4px] [&:active:not(:disabled)]:shadow-none [&:hover:not(:disabled)]:brightness-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default";

export const choiceLetter =
  "grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-night bg-sun font-display text-[0.85rem] font-black";

export const choicePicked = "!bg-sun";

export const choiceRight = "!border-accent-ink !bg-[oklch(0.9_0.09_154)] !shadow-[0_4px_0_var(--color-accent-ink)]";

export const choiceWrong = "!border-danger !bg-[oklch(0.93_0.05_28)] !shadow-[0_4px_0_var(--color-danger)]";

export const choiceRest = "opacity-55 !shadow-none";

export const questionHint = "m-0 mt-3 font-sans text-[0.9rem] text-muted";

export const tools = "absolute top-4 z-30 flex items-center gap-2 start-[76px] max-[919px]:start-[64px]";

export const toolButton =
  "inline-flex h-10 items-center rounded-xl border-2 border-night bg-paper-strong text-[0.85rem] font-bold tracking-[0.01em] text-night shadow-[0_3px_0_var(--color-night)] transition-[transform,box-shadow] duration-100 ease-out [&:active:not(:disabled)]:translate-y-[3px] [&:active:not(:disabled)]:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
