export const roomBeside = "[--spacing-tutor:0px]";

export const lessonBeside = "me-[calc(var(--spacing-teacher)+24px)]";

export const controlsBeside = "end-[calc(var(--spacing-teacher)+24px)]";

export const portrait =
  "absolute end-3 top-1/2 z-30 aspect-[448/768] w-teacher -translate-y-1/2 select-none overflow-hidden rounded-[28px] border-[3px] bg-night transition-[border-color] duration-200 ease-out";

export const portraitStatus = "absolute inset-x-0 bottom-4 flex justify-center";

export const shrinkButton = "absolute end-3 top-3 z-10 gap-1.5 px-3";

export const growButton = "absolute -start-1 top-0 z-10 w-8 cursor-pointer bg-night!";

export const besideRing = {
  speaking: "border-sun",
  listening: "border-accent",
  thinking: "border-[oklch(0.74_0.12_230)]",
  "idle-call": "border-night",
  idle: "border-night"
} as const;
