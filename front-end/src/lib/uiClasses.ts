type ClassValue = string | false | null | undefined;

export function cx(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}

const focusAccent = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const controlBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-night bg-paper-strong font-display text-night shadow-[0_3px_0_var(--color-night)] transition-[transform,box-shadow,filter] duration-100 ease-out [&:active:not(:disabled)]:translate-y-[3px] [&:active:not(:disabled)]:shadow-none [&:hover:not(:disabled)]:brightness-[1.03]";

// Game-style "pressable" buttons: a solid edge under the button that it sinks into when pressed.
const gameBase = cx(
  "inline-flex min-h-12 select-none items-center justify-center gap-2 rounded-2xl border-2 px-5 font-display text-[1rem] font-extrabold leading-none",
  "transition-[transform,box-shadow,filter] duration-100 ease-out active:translate-y-[5px] active:shadow-none disabled:translate-y-0",
  "[&:hover:not(:disabled)]:brightness-105",
  focusAccent
);

export const ui = {
  focusAccent,
  gameSun: cx(gameBase, "border-night bg-sun text-night shadow-[0_5px_0_var(--color-night)]"),
  gameSunOnDark: cx(gameBase, "border-sun-deep bg-sun text-night shadow-[0_5px_0_var(--color-sun-deep)]"),
  gameGo: cx(gameBase, "border-accent-ink bg-accent text-white shadow-[0_5px_0_var(--color-accent-ink)]"),
  gameGhost: cx(gameBase, "border-night bg-paper-strong text-night shadow-[0_5px_0_var(--color-night)]"),
  gameCard: "rounded-3xl border-2 border-night bg-paper-strong shadow-[0_6px_0_var(--color-night)]",
  spin: "animate-spin-fast",
  surface: "rounded-lg border border-line bg-paper-strong shadow-app",
  pill:
    "inline-flex min-h-[30px] items-center gap-[7px] whitespace-nowrap rounded-full border border-line bg-paper-strong px-[9px] py-[5px] text-[0.8rem] text-muted",
  button: cx(controlBase, focusAccent, "px-4 py-[9px] font-extrabold"),
  buttonPrimary: "!bg-sun",
  buttonDanger: cx(
    controlBase,
    focusAccent,
    "!bg-danger !px-3 !py-2 font-bold !text-[oklch(0.99_0.005_100)] [&:hover:not(:disabled)]:brightness-110"
  ),
  iconButton: cx(controlBase, focusAccent, "w-10 p-0"),
  buttonRow: "flex flex-wrap items-center justify-center gap-2.5",
  introTitle: "mb-2 mt-2.5 text-[clamp(1.55rem,4vw,2.5rem)] leading-[1.04]",
  introCopy: "mx-auto my-0 max-w-[58ch] text-muted leading-[1.55]",
  errorText: "font-[680] text-danger",
  modalBackdrop:
    "fixed inset-0 z-[90] grid place-items-center bg-[oklch(0.18_0.03_277_/_0.55)] p-5 backdrop-blur-[6px] [-webkit-backdrop-filter:blur(6px)] animate-modal-fade",
  modalCard:
    "grid w-[min(440px,100%)] gap-3.5 rounded-3xl border-2 border-night bg-paper-strong px-[22px] pb-[22px] pt-[22px] shadow-[0_6px_0_var(--color-night),0_28px_70px_oklch(0.18_0.03_277_/_0.35)] animate-modal-pop",
  modalHead: "flex items-start gap-3",
  modalIcon:
    "grid h-[38px] w-[38px] flex-none place-items-center rounded-[10px] border border-[oklch(0.86_0.06_35)] bg-[oklch(0.96_0.04_35)] text-[oklch(0.55_0.16_35)]",
  modalTitle: "m-0 font-display text-[1.15rem] font-extrabold tracking-normal text-night",
  modalBody: "mb-0 mt-1 text-[0.94rem] leading-normal text-[oklch(0.42_0.02_277)]",
  modalActions: "mt-1 flex justify-end gap-2",
  micSteps:
    "m-0 flex flex-col gap-2 pl-[1.15rem] text-[0.9rem] leading-normal text-ink marker:font-bold marker:text-accent",
  micNote:
    "m-0 rounded-[10px] border border-[oklch(0.88_0.05_150)] bg-[oklch(0.96_0.02_150)] px-3 py-2.5 text-[0.84rem] leading-normal text-[oklch(0.4_0.05_150)]"
};
