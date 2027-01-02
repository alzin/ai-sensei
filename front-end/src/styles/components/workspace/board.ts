import type { CodeTone } from "@/lib/board/codeColours";

export const board =
  "absolute inset-0 z-10 overflow-y-auto overscroll-contain bg-paper-strong font-board text-night scrollbar-thin";

export const boardAway = "invisible pointer-events-none";

export const sheet =
  "mx-auto flex min-h-full w-full max-w-[1080px] flex-col gap-[clamp(36px,4.4vw,60px)] px-[clamp(18px,4vw,40px)] pb-[80vh] pt-[calc(var(--spacing-tutor)_+_26px)] min-[920px]:px-[max(40px,calc(var(--spacing-tutor)_+_36px_-_(100vw_-_min(100vw,1080px))_/_2))] min-[920px]:pt-[84px]";

export const topFade =
  "pointer-events-none sticky top-0 z-[1] -mb-[76px] h-[76px] shrink-0 bg-[linear-gradient(to_bottom,var(--color-paper-strong)_62%,transparent)]";

export const heading = "m-0 text-[clamp(1.55rem,3.1vw,2.5rem)] font-bold leading-[1.18] tracking-[-0.01em]";

export const underline = "mt-1 block h-3 w-full max-w-[min(100%,520px)] text-sun-deep";

export const lines = "m-0 mt-5 grid list-none gap-[clamp(12px,1.4vw,20px)] p-0";

export const piece = "rounded-xl transition-[background-color,box-shadow] duration-300 ease-out";

export const pieceSpoken = "bg-[oklch(0.955_0.07_95)] shadow-[0_0_0_8px_oklch(0.955_0.07_95)]";

export const line = "flex items-start gap-3.5 text-[clamp(1.2rem,2.25vw,1.8rem)] leading-[1.42]";

export const badge =
  "relative mt-[0.12em] grid h-8 w-8 shrink-0 place-items-center text-[1.05rem] font-bold text-[oklch(0.5_0.16_35)]";

export const dash = "mt-[0.58em] h-2 w-5 shrink-0 text-accent";

export const handEdge = "rounded-[255px_15px_225px_15px/15px_225px_15px_255px]";

export const diagram = "relative mx-auto mt-5 w-full";

export const diagramLabel =
  "absolute grid place-items-center px-2.5 text-center text-[0.95rem] font-semibold leading-[1.15] transition-[background-color] duration-300 ease-out [overflow-wrap:anywhere]";

export const arrowLabel =
  "absolute w-max max-w-[116px] -translate-x-1/2 -translate-y-1/2 rounded-md bg-paper-strong px-1.5 text-center text-[0.8rem] font-medium leading-[1.2] text-[oklch(0.5_0.16_35)]";

export const patternRow = "mt-5 flex flex-wrap items-end gap-x-2.5 gap-y-3";

export const patternWord = "pb-1.5 text-[clamp(1.5rem,3vw,2.3rem)] font-bold leading-none";

export const patternSlot =
  "border-2 border-dashed border-accent bg-[oklch(0.96_0.03_154)] px-3.5 pb-1.5 pt-2 text-[clamp(1.3rem,2.55vw,1.95rem)] font-bold leading-none text-accent-ink";

export const examples = "m-0 mt-5 grid list-none gap-2.5 p-0 text-[clamp(1.15rem,2vw,1.6rem)] leading-[1.42]";

export const exampleMark = "shrink-0 text-[oklch(0.5_0.16_35)]";

export const codeCard =
  "mt-1 overflow-hidden rounded-2xl border-2 border-night bg-night font-mono text-[clamp(0.92rem,1.35vw,1.12rem)] leading-[1.6] text-[oklch(0.94_0.012_86)] shadow-[0_5px_0_oklch(0.12_0.03_277)]";

export const codeHead =
  "flex items-center justify-between gap-3 border-b border-[oklch(0.32_0.05_277)] px-4 py-2 font-sans text-[0.74rem] font-bold uppercase tracking-[0.08em] text-[oklch(0.75_0.03_277)]";

export const codeBody = "m-0 overflow-x-auto px-4 py-3";

export const codeLine =
  "-mx-4 block min-h-[1.6em] whitespace-pre border-s-4 pe-4 ps-3 transition-[background-color,border-color] duration-300 ease-out";

export const codeLineLit = "border-sun bg-[oklch(0.35_0.075_277)]";

export const codeLineUnlit = "border-transparent";

export const codeTone: Readonly<Record<CodeTone, string>> = {
  plain: "",
  word: "text-[oklch(0.82_0.11_310)]",
  name: "text-[oklch(0.84_0.09_230)]",
  text: "text-[oklch(0.86_0.12_150)]",
  value: "text-[oklch(0.85_0.12_65)]",
  note: "text-[oklch(0.75_0.03_277)]"
};

export const codeCopy =
  "-my-1 -me-2 inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border-0 bg-transparent px-2.5 font-sans text-[0.8rem] font-bold normal-case tracking-normal text-[oklch(0.88_0.03_277)] hover:bg-[oklch(0.3_0.05_277)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sun";

export const codeNumber = "me-4 inline-block w-5 select-none text-end text-[oklch(0.72_0.03_277)]";

export const codeOutput =
  "border-t border-[oklch(0.32_0.05_277)] bg-[oklch(0.17_0.035_277)] px-4 py-3 animate-board-pop";

export const codeOutputLabel =
  "mb-1 flex items-center gap-2.5 font-sans text-[0.74rem] font-bold uppercase tracking-[0.08em] text-sun";

export const guessedRight =
  "inline-flex items-center gap-1 rounded-full bg-[oklch(0.86_0.12_150)] px-2 py-0.5 text-[0.74rem] normal-case tracking-normal text-night";

export const guessForm = "m-0 grid gap-3 border-t border-[oklch(0.32_0.05_277)] px-4 pb-4 pt-3 font-sans";

export const guessLabel = "text-[1rem] font-bold text-[oklch(0.94_0.012_86)]";

export const guessField =
  "block w-full max-w-[460px] resize-none rounded-xl border-2 border-[oklch(0.58_0.05_277)] bg-[oklch(0.17_0.035_277)] px-3 py-2 font-mono text-[1rem] leading-[1.6] text-[oklch(0.94_0.012_86)] placeholder:font-sans placeholder:text-[oklch(0.72_0.03_277)] focus-visible:border-sun focus-visible:outline-none";

export const guessHint = "m-0 text-[0.95rem] leading-[1.45] text-[oklch(0.89_0.16_95)]";

export const codeQuiet =
  "inline-flex min-h-11 cursor-pointer items-center rounded-xl border-0 bg-transparent px-3 font-sans text-[0.92rem] font-bold text-[oklch(0.88_0.03_277)] underline decoration-[oklch(0.55_0.05_277)] underline-offset-4 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-sun";

export const codeOutputText = "m-0 whitespace-pre-wrap text-[oklch(0.92_0.1_150)] [overflow-wrap:anywhere]";

export const codeFoot = "flex items-center gap-3 border-t border-[oklch(0.32_0.05_277)] px-4 py-3 font-sans";

export const questionCard =
  "border-[2.5px] border-accent bg-[oklch(0.975_0.02_154)] px-[clamp(16px,3vw,24px)] pb-5 pt-4 animate-board-pop";

export const questionMark =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-accent font-display text-[1.1rem] font-black text-white";

export const questionPrompt = "m-0 text-[clamp(1.25rem,2.3vw,1.8rem)] font-bold leading-[1.3]";

export const choices = "mt-4 grid gap-2.5 font-sans";

export const choice =
  "flex min-h-[clamp(48px,4.4vw,58px)] w-full items-center gap-3 rounded-2xl border-2 border-night bg-paper-strong px-3.5 py-2 text-start text-[clamp(1rem,1.5vw,1.2rem)] font-semibold text-night shadow-[0_4px_0_var(--color-night)] transition-[transform,box-shadow,filter] duration-100 ease-out [&:active:not(:disabled)]:translate-y-[4px] [&:active:not(:disabled)]:shadow-none [&:hover:not(:disabled)]:brightness-[1.03] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-default";

export const choiceLetter =
  "grid h-7 w-7 shrink-0 place-items-center rounded-lg border-2 border-night bg-sun font-display text-[0.85rem] font-black";

export const choicePicked = "!bg-sun";

export const choiceRight = "!border-accent-ink !bg-[oklch(0.9_0.09_154)] !shadow-[0_4px_0_var(--color-accent-ink)]";

export const choiceWrong = "!border-danger !bg-[oklch(0.93_0.05_28)] !shadow-[0_4px_0_var(--color-danger)]";

export const choiceRest = "opacity-55 !shadow-none";

export const questionHint = "m-0 mt-3 font-sans text-[clamp(0.9rem,1.2vw,1.02rem)] text-muted";

export const tools = "absolute top-3 z-30 flex items-center gap-1.5 start-[52px]";

export const quietTool =
  "inline-flex h-8 shrink-0 items-center justify-center rounded-full bg-[oklch(0.2_0.02_277/0.62)] text-[0.8rem] font-bold tracking-[0.01em] text-white backdrop-blur-sm transition-[background-color,transform] duration-150 ease-out hover:bg-[oklch(0.2_0.02_277/0.82)] active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent before:absolute before:-inset-1.5 before:content-['']";

export const quietToolCalling = "bg-sun! text-night!";

export const highlighted =
  "rounded-[0.3em_0.15em_0.35em_0.1em] bg-[oklch(0.9_0.14_95_/_0.78)] px-[0.18em] text-inherit [box-decoration-break:clone] [-webkit-box-decoration-break:clone]";

export const reading = "select-none font-sans text-[0.5em] font-semibold text-muted";

export const lineBig = "flex items-start gap-3.5 text-[clamp(1.45rem,2.9vw,2.3rem)] font-semibold leading-[1.3]";

export const marked = "mt-1 border-[2.5px] px-[clamp(14px,2.6vw,20px)] pb-4 pt-3";

export const markLabel =
  "m-0 mb-1.5 flex items-center gap-1.5 font-sans text-[clamp(0.74rem,1vw,0.86rem)] font-bold uppercase tracking-[0.08em]";

export const markTones = {
  important: {
    box: "border-sun-deep bg-[oklch(0.97_0.05_95)]",
    label: "text-[oklch(0.42_0.09_75)]"
  },
  warning: {
    box: "border-danger bg-[oklch(0.965_0.025_28)]",
    label: "text-[oklch(0.45_0.16_28)]"
  },
  tip: {
    box: "border-accent bg-[oklch(0.975_0.02_154)]",
    label: "text-accent-ink"
  }
} as const;

export const diagramMarked = "bg-[oklch(0.93_0.1_95)] animate-board-appear";

export const diagramSpoken = "bg-[oklch(0.955_0.07_95)]";

export const tableWrap = "mt-4 overflow-x-auto";

export const table =
  "w-full table-fixed border-collapse text-start text-[clamp(1.02rem,1.9vw,1.5rem)] leading-[1.4]";

export const tableHead = "px-2.5 pb-1 pt-1 text-start align-bottom font-bold";

export const tableRule = "block text-sun-deep";

export const tableCell = "border-t border-line px-2.5 py-2 align-top";

export const tableRow = "transition-colors duration-300 ease-out";

export const tableRowMarked = "bg-[oklch(0.93_0.1_95_/_0.62)]";

export const tableRowSpoken = "bg-[oklch(0.955_0.07_95)]";

export const mathSteps = "m-0 mt-5 grid list-none gap-4 p-0";

export const mathStep = "flex flex-wrap items-baseline gap-x-5 gap-y-1";

export const mathInk =
  "max-w-full overflow-x-auto overflow-y-hidden font-sans text-[clamp(1.2rem,2.3vw,1.8rem)] text-night [&_.katex-display]:m-0! [&_.katex-display]:text-start! [&_.katex-display>.katex]:text-start!";

export const mathPlain = "font-mono text-[clamp(1.05rem,1.9vw,1.5rem)]";

export const mathNote = "text-[clamp(1rem,1.75vw,1.35rem)] text-muted";

export const graph = "relative mt-4 w-full";

export const graphTick = "fill-muted font-sans text-[11.5px]";

export const graphName = "fill-night font-board text-[13px] font-semibold";

export const graphValue =
  "fill-night stroke-paper-strong stroke-[4px] font-sans text-[12.5px] font-bold [paint-order:stroke] [stroke-linejoin:round] animate-board-appear";

export const graphFormula = "m-0 mt-3 text-[clamp(1.15rem,2vw,1.6rem)] font-bold text-accent-ink";

export const graphAxisName = "fill-muted font-sans text-[12px] font-semibold";

export const graphBar = "text-[oklch(0.82_0.075_154)]";

export const graphBarMarked = "text-sun";

export const graphInk = "text-accent";

export const sketchArea = "relative mx-auto mt-4 w-full";

export const sketchLabel =
  "absolute w-max max-w-[46%] -translate-x-1/2 -translate-y-1/2 text-center text-[clamp(0.9rem,2.1vw,1rem)] font-semibold leading-[1.12]";

export const sketchTones = {
  normal: "text-night",
  important: "text-[oklch(0.5_0.16_35)]",
  faint: "text-muted"
} as const;
