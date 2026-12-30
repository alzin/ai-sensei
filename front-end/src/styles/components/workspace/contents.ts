export const searchBox =
  "mx-2 mb-2 flex min-h-10 shrink-0 items-center gap-2 rounded-xl border border-line bg-paper px-3 text-muted focus-within:border-night";

export const searchInput =
  "min-w-0 flex-1 bg-transparent text-[0.88rem] text-ink outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:cursor-pointer";

export const list =
  "relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-2 scrollbar-thin";

export const row = "flex items-stretch gap-0.5 rounded-lg";

export const rowCurrent = "bg-[oklch(0.95_0.07_95)]";

export const chevron =
  "grid w-8 shrink-0 place-items-center rounded-lg text-muted hover:text-night focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

export const chevronSpacer = "w-8 shrink-0";

export const rowTitle =
  "flex min-h-10 min-w-0 flex-1 items-center gap-3 rounded-lg px-1.5 py-1.5 text-[0.86rem] leading-snug text-ink hover:bg-paper focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

export const pageNumber = "shrink-0 text-[0.76rem] font-semibold tabular-nums text-muted";

export const rowAction =
  "grid w-10 shrink-0 place-items-center rounded-lg text-[oklch(0.45_0.13_154)] hover:bg-paper hover:text-night focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

export const emptyNote = "px-3 py-6 text-center text-[0.84rem] text-muted";

export const openButton =
  "absolute top-4 z-30 inline-flex h-10 items-center rounded-xl border-2 border-night bg-paper-strong text-[0.85rem] font-bold tracking-[0.01em] text-night shadow-[0_3px_0_var(--color-night)] transition-[transform,box-shadow] duration-100 ease-out [&:active:not(:disabled)]:translate-y-[3px] [&:active:not(:disabled)]:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const scrim =
  "absolute inset-0 cursor-default bg-[oklch(0.18_0.03_277_/_0.38)] animate-modal-fade";

export const drawer =
  "absolute inset-y-0 start-0 flex w-[min(380px,90%)] flex-col border-e-2 border-night bg-paper-strong shadow-[10px_0_40px_oklch(0.18_0.03_277_/_0.28)] animate-drawer-in max-[919px]:pb-[calc(env(safe-area-inset-bottom)+136px)]";

export const drawerHead = "flex shrink-0 items-center gap-2.5 px-4 pb-3 pt-4";

export const drawerFoot =
  "flex shrink-0 items-center gap-1.5 border-t border-line px-4 py-2.5 text-[0.76rem] leading-snug text-muted";

export const tabs = "inline-flex self-start rounded-xl border-2 border-night bg-paper p-0.5";

export const tab =
  "min-h-9 rounded-[9px] px-3.5 text-[0.8rem] font-bold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const tabActive = "bg-sun text-night";

export const dialogContents =
  "flex max-h-[42vh] min-h-[160px] flex-col rounded-xl border border-line bg-paper-strong pt-2";
