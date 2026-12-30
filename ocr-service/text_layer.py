"""Reads a page's own text instead of recognising it from pixels.

Most PDFs that were typed rather than scanned already contain their text, with
the position of every character. Taking it is exact and takes milliseconds,
where recognition takes seconds. It is only safe when the text really is what
the page shows, so a page's text layer is used only if it passes two tests:

1. Structure (`read_text_layer`): the page is upright, holds a real amount of
   text, is not mostly pictures (a scan with hidden text, or figures whose
   labels are pixels), has no broken characters and is not right-to-left
   (those layers are often stored in display order).
2. Agreement (`agrees_with_image`): a strip of the rendered page is recognised
   the ordinary way and compared with the layer's text for the same strip.
   Fonts with a wrong character table produce clean-looking nonsense that only
   this comparison catches.

A page that fails either test is recognised as before. The items returned use
the same type and pixel coordinates as recognised text, so layout detection
and reading order treat both alike.
"""

from __future__ import annotations

import unicodedata
from dataclasses import dataclass
from difflib import SequenceMatcher
from typing import Callable, Sequence

import numpy as np

from assembly import group_into_lines
from ocr import OcrItem

# A soft hyphen PDFium reports where a word was split across lines.
_LINE_BREAK_HYPHEN = "\x02"
# Horizontal space, in line heights, that separates two runs on one baseline
# (table cells, side-by-side columns) rather than two words.
_RUN_GAP = 1.5
_MAX_BROKEN_RATIO = 0.02
_MAX_RIGHT_TO_LEFT_RATIO = 0.05
_LARGEST_IMAGE_LIMIT = 0.6
# The sample compared against recognition: a window of a few lines, pasted on
# a canvas of one fixed size. The inference engine prepares itself once per
# input shape, so a sample cut to each page's own size would pay that again
# and again; this way every sample reuses one shape.
SAMPLE_WIDTH = 640
SAMPLE_HEIGHT = 128
_SAMPLE_PADDING = 6
_MIN_COMPARED_CHARS = 20


@dataclass(frozen=True)
class Char:
    """One character of the text layer; the box is in image pixels, top-left origin."""

    text: str
    left: float
    top: float
    right: float
    bottom: float

    @property
    def has_box(self) -> bool:
        return self.right > self.left and self.bottom > self.top


@dataclass(frozen=True)
class TextLayer:
    """`items` is None when the layer cannot be used; `reason` says why."""

    items: list[OcrItem] | None
    reason: str
    chars: tuple[Char, ...] = ()


def _is_broken(ch: str) -> bool:
    code = ord(ch)
    return (
        ch == "\ufffd"
        or 0xE000 <= code <= 0xF8FF  # private use: a font without a character table
        or unicodedata.category(ch) in ("Cc", "Cn", "Co")
    )


def _is_right_to_left(ch: str) -> bool:
    return unicodedata.bidirectional(ch) in ("R", "AL")


def judge_characters(text: str, min_chars: int) -> str:
    """"ok", or the reason this text cannot be trusted."""
    body = [ch for ch in text if not ch.isspace() and ch != _LINE_BREAK_HYPHEN]
    if len(body) < min_chars:
        return "too-little-text"
    if sum(1 for ch in body if _is_broken(ch)) / len(body) > _MAX_BROKEN_RATIO:
        return "broken-characters"
    if sum(1 for ch in body if _is_right_to_left(ch)) / len(body) > _MAX_RIGHT_TO_LEFT_RATIO:
        return "right-to-left"
    return "ok"


def judge_images(covers: Sequence[float], max_total: float) -> str:
    """`covers` holds each picture's share of the page area."""
    if not covers:
        return "ok"
    if max(covers) >= _LARGEST_IMAGE_LIMIT or sum(covers) > max_total:
        return "image-heavy"
    return "ok"


def chars_to_items(chars: Sequence[Char]) -> list[OcrItem]:
    """Groups characters, in the layer's own order, into runs of text.

    A run ends at a line break, or where the next character starts far to the
    right or jumps back to the left — another table cell or column.
    """
    items: list[OcrItem] = []
    text: list[str] = []
    box: list[float] | None = None
    last: Char | None = None

    def flush() -> None:
        nonlocal text, box, last
        value = "".join(text).strip()
        if value and box is not None:
            items.append(
                OcrItem(
                    text=value,
                    confidence=1.0,
                    x=box[0],
                    y=box[1],
                    width=box[2] - box[0],
                    height=box[3] - box[1],
                )
            )
        text, box, last = [], None, None

    for ch in chars:
        if ch.text in ("\r", "\n"):
            flush()
            continue
        if ch.text == _LINE_BREAK_HYPHEN:
            text.append("-")
            continue
        if not ch.has_box:
            # Spaces PDFium inserts between words carry no box.
            if text and not ch.text.strip():
                text.append(" ")
            continue
        if last is not None:
            height = max(1.0, last.bottom - last.top)
            same_line = abs((ch.top + ch.bottom) / 2 - (last.top + last.bottom) / 2) <= height * 0.6
            gap = ch.left - last.right
            if not same_line or gap > height * _RUN_GAP or gap < -height * _RUN_GAP:
                flush()
        text.append(ch.text)
        if ch.text.strip():
            if box is None:
                box = [ch.left, ch.top, ch.right, ch.bottom]
            else:
                box = [min(box[0], ch.left), min(box[1], ch.top), max(box[2], ch.right), max(box[3], ch.bottom)]
            last = ch
    flush()
    return items


def _page_chars(page, scale: float) -> list[Char]:
    import pypdfium2.raw as pdfium_c

    left, bottom, right, top = _page_box(page)
    textpage = page.get_textpage()
    try:
        chars: list[Char] = []
        count = textpage.count_chars()
        skip_next = False
        for index in range(count):
            if skip_next:
                skip_next = False
                continue
            code = pdfium_c.FPDFText_GetUnicode(textpage.raw, index)
            if code in (0, 0xFFFE, 0xFFFF):
                continue
            if _is_high_surrogate(code):
                low = pdfium_c.FPDFText_GetUnicode(textpage.raw, index + 1) if index + 1 < count else 0
                if not _is_low_surrogate(low):
                    continue
                code = 0x10000 + ((code - 0xD800) << 10) + (low - 0xDC00)
                skip_next = True
            elif _is_low_surrogate(code):
                continue
            # Loose boxes span the font's full height, so a comma or a dash is
            # as tall as its neighbours and sits on the same line as them.
            c_left, c_bottom, c_right, c_top = textpage.get_charbox(index, loose=True)
            chars.append(
                Char(
                    text=chr(code),
                    left=(c_left - left) * scale,
                    top=(top - c_top) * scale,
                    right=(c_right - left) * scale,
                    bottom=(top - c_bottom) * scale,
                )
            )
        return chars
    finally:
        textpage.close()


def _is_high_surrogate(code: int) -> bool:
    return 0xD800 <= code <= 0xDBFF


def _is_low_surrogate(code: int) -> bool:
    return 0xDC00 <= code <= 0xDFFF


def _page_box(page) -> tuple[float, float, float, float]:
    """The rectangle PDFium renders: (left, bottom, right, top) in PDF points."""
    if hasattr(page, "get_bbox"):
        return tuple(page.get_bbox())
    for name in ("get_cropbox", "get_mediabox"):
        box = getattr(page, name)()
        if box:
            return tuple(box)
    width, height = page.get_size()
    return (0.0, 0.0, width, height)


def _image_covers(page) -> list[float]:
    import pypdfium2.raw as pdfium_c

    left, bottom, right, top = _page_box(page)
    area = max(1.0, (right - left) * (top - bottom))
    covers: list[float] = []
    for obj in page.get_objects(filter=[pdfium_c.FPDF_PAGEOBJ_IMAGE], max_depth=3):
        bounds = obj.get_bounds() if hasattr(obj, "get_bounds") else obj.get_pos()
        o_left, o_bottom, o_right, o_top = bounds
        width = max(0.0, min(o_right, right) - max(o_left, left))
        height = max(0.0, min(o_top, top) - max(o_bottom, bottom))
        covers.append(width * height / area)
    return covers


def read_text_layer(page, scale: float, min_chars: int, max_image_cover: float) -> TextLayer:
    """Structural test. `page` is a pypdfium2 page; `scale` is pixels per point."""
    try:
        if page.get_rotation() != 0:
            return TextLayer(None, "rotated")
        chars = _page_chars(page, scale)
        reason = judge_characters("".join(ch.text for ch in chars), min_chars)
        if reason != "ok":
            return TextLayer(None, reason)
        reason = judge_images(_image_covers(page), max_image_cover)
        if reason != "ok":
            return TextLayer(None, reason)
        items = chars_to_items(chars)
        if not items:
            return TextLayer(None, "too-little-text")
        return TextLayer(items, "ok", tuple(chars))
    except Exception as error:  # noqa: BLE001 — any doubt means recognise the page instead
        return TextLayer(None, f"unreadable ({type(error).__name__})")


def _comparable(items: Sequence[OcrItem]) -> str:
    joined = "".join(item.text for line in group_into_lines(list(items)) for item in line)
    folded = unicodedata.normalize("NFKC", joined).casefold()
    return "".join(ch for ch in folded if unicodedata.category(ch)[0] in ("L", "N"))


def _sample_window(chars: Sequence[Char], anchors: Sequence[OcrItem]) -> list[Char] | None:
    """The characters of the fullest window, each lying wholly inside it."""
    inked = [ch for ch in chars if ch.has_box and ch.text.strip()]
    width = SAMPLE_WIDTH - 2 * _SAMPLE_PADDING
    height = SAMPLE_HEIGHT - 2 * _SAMPLE_PADDING
    best: list[Char] | None = None
    for anchor in anchors:
        left, top = anchor.x, anchor.y
        inside = [
            ch
            for ch in inked
            if ch.left >= left and ch.right <= left + width and ch.top >= top and ch.bottom <= top + height
        ]
        if best is None or len(inside) > len(best):
            best = inside
    return best or None


def agrees_with_image(
    layer: TextLayer,
    image: np.ndarray,
    recognize: Callable[[np.ndarray, str], list[OcrItem]],
    min_agreement: float,
) -> tuple[bool, float]:
    """Agreement test: (accepted, similarity between layer and recognised text)."""
    window = _sample_window(layer.chars, layer.items or [])
    if window is None:
        return False, 0.0
    # Keep the layer's own order and spacing for the characters in the window.
    chosen = {id(ch) for ch in window}
    kept = [ch for ch in layer.chars if id(ch) in chosen or not ch.has_box or ch.text in ("\r", "\n")]
    expected = _comparable(chars_to_items(kept))
    if len(expected) < _MIN_COMPARED_CHARS:
        return False, 0.0

    # Copy exactly the box around those characters, so glyphs cut by the
    # window's edge are left out of the picture as well as out of the text.
    page_height, page_width = int(image.shape[0]), int(image.shape[1])
    left = max(0, int(min(ch.left for ch in window)) - _SAMPLE_PADDING)
    top = max(0, int(min(ch.top for ch in window)) - _SAMPLE_PADDING)
    right = min(page_width, int(max(ch.right for ch in window)) + _SAMPLE_PADDING + 1, left + SAMPLE_WIDTH)
    bottom = min(page_height, int(max(ch.bottom for ch in window)) + _SAMPLE_PADDING + 1, top + SAMPLE_HEIGHT)
    canvas = np.full((SAMPLE_HEIGHT, SAMPLE_WIDTH, 3), 255, dtype=np.uint8)
    canvas[: bottom - top, : right - left] = image[top:bottom, left:right]

    seen = _comparable(recognize(canvas, "default"))
    score = SequenceMatcher(None, expected, seen, autojunk=False).ratio()
    return score >= min_agreement, score
