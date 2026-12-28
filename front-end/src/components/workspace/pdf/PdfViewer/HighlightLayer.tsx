import type { MutableRefObject } from "react";
import type { DocumentCitation } from "@/types";
import { citationKey } from "@/store/documentStore";
import type { PlacedTextItem } from "@/lib/pdfTextMap";
import { collectHighlightBoxes, type HighlightBox } from "@/lib/highlightBoxes";

interface HighlightLayerProps {
  placed: PlacedTextItem[];
  pageText: string;
  highlights: DocumentCitation[];
  focusRef: MutableRefObject<HTMLDivElement | null>;
  focusCitationKey: string | null;
}

function position(box: HighlightBox) {
  if (box.unit === "px") {
    return { left: box.x, top: box.y, width: box.width, height: box.height };
  }
  return {
    left: `${box.x * 100}%`,
    top: `${box.y * 100}%`,
    width: `${box.width * 100}%`,
    height: `${box.height * 100}%`
  };
}

export function HighlightLayer({
  placed,
  pageText,
  highlights,
  focusRef,
  focusCitationKey
}: HighlightLayerProps) {
  const focused = highlights.find((c) => citationKey(c) === focusCitationKey);
  const boxes = focused ? collectHighlightBoxes(placed, pageText, focused) : [];
  if (!boxes.length) return null;

  return (
    <div className="pointer-events-none absolute inset-0">
      {boxes.map((box, index) => (
        <div
          key={box.key}
          ref={index === 0 ? focusRef : undefined}
          className="absolute rounded-[3px] transition-colors duration-200"
          style={{
            ...position(box),
            background: "oklch(0.88 0.16 95 / 0.55)",
            boxShadow: "0 0 0 1px oklch(0.78 0.18 80 / 0.55)",
            mixBlendMode: "multiply"
          }}
        />
      ))}
    </div>
  );
}
