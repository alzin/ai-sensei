import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { BookUpload } from "@/types";
import { ReadingBar } from "../ReadingBar";

const RING_RADIUS = 36;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export function WaitingBook({ upload }: { upload: BookUpload }) {
  const { t } = useTranslation();
  const arrived = upload.percent >= 100;
  const arrival = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    arrival.current?.scrollIntoView({ block: "nearest" });
  }, []);

  return (
    <li
      ref={arrival}
      className="relative grid min-w-0 animate-board-pop grid-rows-[calc(var(--book-height)+16px)_auto] justify-items-center"
    >
      <div className="relative flex h-(--book-height) w-(--book-width) flex-col self-end rounded-e-[11px] rounded-s-[5px] border-2 border-dashed border-night bg-panel px-3 pb-4 pt-3.5">
        <b dir="auto" className="[text-align:match-parent] line-clamp-2 font-display text-[0.98rem] font-black leading-tight text-night [overflow-wrap:anywhere]">
          {upload.title}
        </b>
        <svg viewBox="0 0 92 92" className={`m-auto w-[58%] ${arrived ? "animate-pulse" : ""}`} aria-hidden>
          <circle cx="46" cy="46" r={RING_RADIUS} fill="none" stroke="var(--color-line)" strokeWidth="10" />
          <circle
            cx="46"
            cy="46"
            r={RING_RADIUS}
            fill="none"
            stroke="var(--color-accent)"
            strokeWidth="10"
            strokeLinecap="round"
            strokeDasharray={`${(upload.percent / 100) * RING_LENGTH} ${RING_LENGTH}`}
            transform="rotate(-90 46 46)"
            className="transition-[stroke-dasharray] duration-200"
          />
          <text x="46" y="53" textAnchor="middle" className="fill-night font-display text-[21px] font-black">
            {upload.percent}%
          </text>
        </svg>
      </div>
      <div
        role="status"
        className="relative mt-[11px] grid w-[min(216px,calc(100%-12px))] gap-0.5 rounded-[13px] border-2 border-night bg-paper-strong p-3 ps-3.5"
      >
        <b dir="auto" className="truncate [text-align:match-parent] font-display text-[1rem] font-extrabold text-night">
          {upload.title}
        </b>
        <span className="truncate text-[0.82rem] text-muted">{t(arrived ? "shelf.preparing" : "shelf.sending")}</span>
        <ReadingBar progress={upload.percent / 100} className="mt-1" />
      </div>
    </li>
  );
}
