"""Final page-text assembly — ports PaddleOcrTextExtractor.toPageText / cleanOcrText
and TextNormalizer.canonicalize (the NFKC part used by OCR).

This is what makes the sidecar return the SAME final text the Node backend built,
so the front-end buildTextMap keeps working unchanged.
"""

from __future__ import annotations

import re
import unicodedata

import rtl
import script_direction
from column_fallback import order_by_geometry
from layout import Region
from ocr import OcrItem
from reading_order import ReadingOrderBuilder

_MIN_CONFIDENCE = 0.5
_builder = ReadingOrderBuilder()

# cleanOcrText regexes (ported verbatim; \p{Lu} approximated by [A-Z] for the
# English "PAIR/GROUP WORK" case, which is the only place it applies).
_PAIR_GROUP = re.compile(r"\b((?:PAIR|GROUP) WORK)(?=[A-Z])")
_TRIPLE_DOTS = re.compile(r"\s*(?:\.\s*){3}")
_TRAILING_DOT_LETTER = re.compile(r"((?:\. ?){2,})[I|l]$")


def _clean_ocr_text(value: str) -> str:
    canon = unicodedata.normalize("NFKC", value)
    canon = _PAIR_GROUP.sub(r"\1 ", canon)
    canon = _TRIPLE_DOTS.sub(" . . .", canon)
    canon = _TRAILING_DOT_LETTER.sub(r"\1", canon)
    return canon.strip()


def _order_lines(lines: list[list[OcrItem]], regions: list[Region]) -> list[list[OcrItem]]:
    def project(items: list[OcrItem]) -> list[OcrItem]:
        return [it for it in items if it.confidence >= _MIN_CONFIDENCE]

    kept = project([it for line in lines for it in line])
    ordered = _builder.order(kept, regions)
    if ordered is not None:
        return ordered
    # Layout was unusable for this page: order by geometry so side-by-side
    # columns are still read one after the other.
    return order_by_geometry(kept)


# Positions are stored as whole ten-thousandths of the page's width and height.
BOX_SCALE = 10_000


def _utf16_length(value: str) -> int:
    """Length as JavaScript counts it, which is how the backend indexes the text."""
    return len(value.encode("utf-16-le", "surrogatepass")) // 2


def _scaled(value: float, size: float) -> int:
    if size <= 0:
        return 0
    return max(0, min(BOX_SCALE, round(value / size * BOX_SCALE)))


def to_page(
    lines: list[list[OcrItem]],
    regions: list[Region],
    model: str = "default",
    page_width: float = 0,
    page_height: float = 0,
) -> tuple[str, list[int]]:
    """The page's final text, and where each piece of it sits on the page.

    The second value is a flat list, six numbers per piece of text:
    `start, end, x, y, width, height`. `start`/`end` index the returned text in
    UTF-16 units; the rest are ten-thousandths of the page size. It is empty
    when the page size is not given.
    """
    already_logical = model == "arabic"
    out: list[str] = []
    boxes: list[int] = []
    offset = 0
    for line in _order_lines(lines, regions):
        raw = [item.text for item in line]
        if script_direction.is_right_to_left(" ".join(raw)):
            texts = raw if already_logical else [rtl.to_logical(text) for text in raw]
            oriented = list(zip(line, texts))[::-1]
        else:
            oriented = list(zip(line, raw))
        kept = [(item, text) for item, text in ((i, _clean_ocr_text(t)) for i, t in oriented) if text]
        if not kept:
            continue
        if out:
            offset += 1  # the newline that joins lines
        for index, (item, text) in enumerate(kept):
            if index:
                offset += 1  # the space that joins pieces
            length = _utf16_length(text)
            if page_width > 0 and page_height > 0:
                boxes.extend(
                    (
                        offset,
                        offset + length,
                        _scaled(item.x, page_width),
                        _scaled(item.y, page_height),
                        _scaled(item.width, page_width),
                        _scaled(item.height, page_height),
                    )
                )
            offset += length
        out.append(" ".join(text for _, text in kept))
    return "\n".join(out), boxes


def to_page_text(lines: list[list[OcrItem]], regions: list[Region], model: str = "default") -> str:
    return to_page(lines, regions, model)[0]
