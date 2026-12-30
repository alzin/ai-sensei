"""PDF page rendering via PyPDFium2 — the same PDFium engine the backend's
@hyzyla/pdfium binding wraps.

Mirrors PdfiumPageRenderer: renders at a fixed DPI in grayscale, then replicates
the gray channel across RGB (the backend encodes gray-as-RGB before OCR), so the
pixels handed to the OCR/layout models match what the Node pipeline produced.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pypdfium2 as pdfium

from config import Settings
from text_layer import TextLayer, read_text_layer


@dataclass
class RenderedPage:
    page_number: int
    image: np.ndarray
    # The page's own text, when it passed the structural test (text_layer.py).
    text_layer: TextLayer


def _as_input(source):
    """PDF bytes pass straight through; a RemotePdf yields a fresh stream."""
    return source.open() if hasattr(source, "open") else source


class PageRenderer:
    def __init__(self, settings: Settings) -> None:
        self._dpi = settings.dpi
        self._text_layer = settings.text_layer
        self._text_layer_min_chars = settings.text_layer_min_chars
        self._text_layer_max_image_cover = settings.text_layer_max_image_cover

    def count(self, source) -> int:
        pdf = pdfium.PdfDocument(_as_input(source))
        try:
            return len(pdf)
        finally:
            pdf.close()

    def render(self, source, page_numbers: list[int]) -> list[tuple[int, np.ndarray]]:
        """Returns (page_number, HxWx3 uint8 gray-as-RGB) for each valid page,
        de-duplicated and in ascending page order (matches PdfiumPageRenderer).

        `source` is PDF bytes or a RemotePdf; for the latter PDFium reads through
        a seekable stream, so only the requested pages' bytes are fetched."""
        return [(page.page_number, page.image) for page in self.render_pages(source, page_numbers, False)]

    def render_pages(
        self, source, page_numbers: list[int], with_text_layer: bool = True
    ) -> list[RenderedPage]:
        """Like `render`, and also reads each page's own text while the page is open."""
        pdf = pdfium.PdfDocument(_as_input(source))
        try:
            total = len(pdf)
            scale = self._dpi / 72.0
            wanted = sorted({p for p in page_numbers if 1 <= p <= total})
            out: list[RenderedPage] = []
            for page_number in wanted:
                page = pdf[page_number - 1]
                bitmap = page.render(scale=scale, grayscale=True)
                arr = bitmap.to_numpy()
                gray = arr[..., 0] if arr.ndim == 3 else arr
                rgb = np.repeat(gray[:, :, np.newaxis], 3, axis=2).astype(np.uint8)
                if with_text_layer and self._text_layer:
                    try:
                        layer = read_text_layer(
                            page, scale, self._text_layer_min_chars, self._text_layer_max_image_cover
                        )
                    except Exception:  # noqa: BLE001
                        layer = TextLayer(None, "text layer could not be read")
                else:
                    layer = TextLayer(None, "off")
                out.append(RenderedPage(page_number, rgb, layer))
            return out
        finally:
            pdf.close()
