export const callBar =
  "pointer-events-auto relative z-40 flex items-center gap-2 rounded-full border border-[oklch(1_0_0/0.12)] bg-[oklch(0.14_0.022_277/0.9)] shadow-[0_18px_48px_oklch(0.05_0.02_277/0.55)] backdrop-blur-[14px] p-1.5";

export const circleBase =
  "relative grid h-11 w-11 place-items-center rounded-full border text-[oklch(0.95_0.012_100)] transition-[transform,background,border-color] duration-150 ease-out disabled:cursor-not-allowed disabled:opacity-45 [&:active:not(:disabled)]:scale-[0.97] [&:hover:not(:disabled)]:-translate-y-px focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[oklch(0.82_0.09_95)]";

export const circleIdle =
  "border-[oklch(1_0_0/0.14)] bg-[oklch(0.26_0.03_277)] [&:hover:not(:disabled)]:bg-[oklch(0.31_0.035_277)]";

export const circleDanger =
  "border-[oklch(0.6_0.16_27/0.6)] bg-[oklch(0.4_0.12_27)] text-[oklch(0.95_0.04_27)] [&:hover:not(:disabled)]:bg-[oklch(0.46_0.14_27)]";

export const circleActive =
  "animate-speak-pulse border-[oklch(0.7_0.13_154)] bg-[linear-gradient(140deg,oklch(0.66_0.14_154),oklch(0.5_0.13_154))] text-[oklch(0.99_0.008_138)]";

export const circlePaused =
  "border-[oklch(0.78_0.13_75/0.6)] bg-[oklch(0.45_0.1_75)] text-[oklch(0.97_0.04_75)] [&:hover:not(:disabled)]:bg-[oklch(0.5_0.11_75)]";
