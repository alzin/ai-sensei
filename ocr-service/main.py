from __future__ import annotations

import hmac
import logging
import os
import re
import threading
import time

import functions_framework
import numpy as np

from assembly import group_into_lines
from config import Settings
from layout import LayoutEngine
from model_choice import recognize_pages
from ocr import OcrEngine
from remote_pdf import RemotePdf, forget_remote_pdf, open_remote_pdf
from render import PageRenderer
from script_detector import RecognitionSample, default_model_failed
from text_assembly import to_page
from text_layer import SAMPLE_HEIGHT, SAMPLE_WIDTH, agrees_with_image

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    force=True,
)
log = logging.getLogger("ocr-fn")

_settings = Settings()
_renderer: PageRenderer | None = None
_ocr: OcrEngine | None = None
_layout: LayoutEngine | None = None
_model_cache: dict[str, str] = {}

_engine_lock = threading.Lock()

_PROBE_PAGE_COUNT = 2
_VALID_MODELS = {"default", "arabic"}

_WARMUP_ENABLED = os.getenv("OCR_WARMUP", "true").lower() in {"1", "true", "yes", "on"}
# Accept comma, colon, semicolon or whitespace: `gcloud --set-env-vars` treats
# commas as its own separator, so a comma-delimited value cannot be passed
# without the alternate-delimiter syntax.
_WARMUP_MODELS = [
    model
    for model in re.split(r"[,:;\s]+", os.getenv("OCR_WARMUP_MODELS", "default,arabic"))
    if model in _VALID_MODELS
]
_WARMUP_WAIT_S = 90
_warmup_started = False
_warmup_lock = threading.Lock()
_warmup_done = threading.Event()

# Shared secret the backend sends as X-OCR-Token. Empty keeps the service open,
# as it was — set it (and OCR_SERVICE_TOKEN on the backend) to close it.
_AUTH_TOKEN = os.getenv("OCR_AUTH_TOKEN", "")


def _get_renderer() -> PageRenderer:
    global _renderer
    if _renderer is None:
        with _engine_lock:
            if _renderer is None:
                _renderer = PageRenderer(_settings)
    return _renderer


def _get_ocr() -> OcrEngine:
    global _ocr
    if _ocr is None:
        with _engine_lock:
            if _ocr is None:
                _ocr = OcrEngine(_settings)
    return _ocr


def _get_layout() -> LayoutEngine:
    global _layout
    if _layout is None:
        with _engine_lock:
            if _layout is None:
                started = time.time()
                _layout = LayoutEngine(_settings)
                log.info("layout engine ready in %.1fs", time.time() - started)
    return _layout


def _load_pdf(body: dict) -> RemotePdf:
    url = body.get("url")
    if not url:
        raise ValueError("request must include a 'url'")
    return open_remote_pdf(url)


def _detect_model(pdf: RemotePdf) -> str:
    renderer, ocr = _get_renderer(), _get_ocr()
    try:
        total = renderer.count(pdf)
        probe = list(range(1, min(_PROBE_PAGE_COUNT, total) + 1))
        rendered = renderer.render(pdf, probe)
        if not rendered:
            return "default"
        samples: list[RecognitionSample] = []
        for _, image in rendered:
            for item in ocr.recognize(image, "default"):
                samples.append(RecognitionSample(text=item.text, confidence=item.confidence))
        choice = "arabic" if default_model_failed(samples) else "default"
        log.info("auto-detected script → %s model (probed %d page(s))", choice, len(rendered))
        return choice
    except Exception as error:  # noqa: BLE001
        log.warning("script auto-detection failed, using default model: %s", error)
        return "default"


def _choose_model(pdf: RemotePdf) -> str:
    key = pdf.fingerprint()
    cached = _model_cache.get(key)
    if cached:
        return cached
    choice = _detect_model(pdf)
    _model_cache[key] = choice
    return choice


def _with_current_pdf(body: dict, work):
    pdf = _load_pdf(body)
    try:
        result = work(pdf)
    except Exception:
        if not pdf.stale:
            raise
        result = None
    if not pdf.stale:
        return result
    log.info("stored pdf was replaced · dropping the cached copy and reading again")
    forget_remote_pdf(pdf)
    return work(_load_pdf(body))


def _extract_pages(body: dict, pdf: RemotePdf) -> dict:
    renderer, ocr, layout = _get_renderer(), _get_ocr(), _get_layout()
    pages = body.get("pages") or []

    started = time.time()
    fetched_before, requests_before = pdf.bytes_fetched, pdf.requests_made
    requested = body.get("model")
    known = requested if requested in _VALID_MODELS else None
    key = None if known else f"path:{pdf.key}"
    if key:
        known = _model_cache.get(key)
    rendered = renderer.render_pages(pdf, pages)
    rendered_at = time.time()
    from_layer: dict[int, list] = {}
    fallbacks: list[str] = []
    for page in rendered:
        layer = page.text_layer
        if layer.items is None:
            if layer.reason != "off":
                fallbacks.append(f"p{page.page_number} {layer.reason}")
            continue
        accepted, score = agrees_with_image(
            layer, page.image, ocr.recognize, _settings.text_layer_min_agreement
        )
        if accepted:
            from_layer[page.page_number] = layer.items
        else:
            fallbacks.append(f"p{page.page_number} disagrees with the image ({score:.2f})")
    to_recognize = [page for page in rendered if page.page_number not in from_layer]
    if to_recognize:
        model, detected, recognized = recognize_pages(
            ocr.recognize, [page.image for page in to_recognize], known
        )
    else:
        model, detected, recognized = known or "default", None, []
    recognized_items = {page.page_number: items for page, items in zip(to_recognize, recognized)}
    recognized_at = time.time()
    if key and detected:
        _model_cache[key] = detected
    out_pages = []
    for page in rendered:
        regions = layout.detect(page.image)
        if page.page_number in from_layer:
            items, page_model, source = from_layer[page.page_number], "default", "text-layer"
        else:
            items, page_model, source = recognized_items[page.page_number], model, "ocr"
        height, width = page.image.shape[:2]
        text, boxes = to_page(group_into_lines(items), regions, page_model, width, height)
        out_pages.append(
            {"page_number": page.page_number, "text": text, "boxes": boxes, "source": source}
        )
    log.info(
        "extracted %d page(s), %d from the text layer%s, with %s model%s in %dms"
        " (fetch+render %dms, text %dms, layout %dms)"
        " · fetched %d of %d pdf bytes in %d range request(s)",
        len(out_pages),
        len(from_layer),
        f" (recognised instead: {'; '.join(fallbacks)})" if fallbacks else "",
        model,
        " (detected from these pages)" if detected else "",
        int((time.time() - started) * 1000),
        int((rendered_at - started) * 1000),
        int((recognized_at - rendered_at) * 1000),
        int((time.time() - recognized_at) * 1000),
        pdf.bytes_fetched - fetched_before,
        pdf.size,
        pdf.requests_made - requests_before,
    )
    return {"pages": out_pages, "model": model, "detected_model": detected or (known if key else None)}


def _count_pages(body: dict) -> dict:
    return {"count": _with_current_pdf(body, _get_renderer().count)}


def _detect_model_route(body: dict) -> dict:
    return {"model": _with_current_pdf(body, _choose_model)}


def _warmup() -> None:
    started = time.time()
    try:
        _get_renderer()
        _get_layout()
        blank = np.zeros((320, 320, 3), dtype="uint8")
        for model in _WARMUP_MODELS:
            _get_ocr().recognize(blank, model)
        if _settings.text_layer and "default" in _WARMUP_MODELS:
            sample = np.full((SAMPLE_HEIGHT, SAMPLE_WIDTH, 3), 255, dtype="uint8")
            _get_ocr().recognize(sample, "default")
        log.info(
            "warmup complete in %.1fs (models=%s)", time.time() - started, ",".join(_WARMUP_MODELS)
        )
    except Exception as error:  # noqa: BLE001
        log.warning("warmup failed (engines will load on first request): %s", error)
    finally:
        _warmup_done.set()


def _warmup_route(body: dict) -> dict:
    started = time.time()
    try:
        hold_s = float(body.get("hold_ms", _WARMUP_WAIT_S * 1000)) / 1000
    except (TypeError, ValueError):
        hold_s = _WARMUP_WAIT_S
    hold_s = max(0.0, min(_WARMUP_WAIT_S, hold_s))
    if not _WARMUP_ENABLED and not _warmup_done.is_set():
        _warmup()
    ready = _warmup_done.wait(timeout=hold_s)
    return {"ready": ready, "waited_ms": int((time.time() - started) * 1000)}


def _ensure_warmup() -> None:
    global _warmup_started
    if _warmup_started or not _WARMUP_ENABLED:
        return
    with _warmup_lock:
        if _warmup_started:
            return
        _warmup_started = True
        log.info("starting warmup (models=%s)", ",".join(_WARMUP_MODELS) or "none")
        threading.Thread(target=_warmup, name="ocr-warmup", daemon=True).start()


_ensure_warmup()


@functions_framework.http
def ocr(request):
    _ensure_warmup()
    path = (request.path or "/").rstrip("/") or "/"

    if path.endswith("/health") or path == "/":
        return {"ok": True}

    if _AUTH_TOKEN and not hmac.compare_digest(
        request.headers.get("X-OCR-Token", ""), _AUTH_TOKEN
    ):
        return ({"error": "unauthorized"}, 401)

    body = request.get_json(silent=True) or {}
    try:
        if path.endswith("/count-pages"):
            return _count_pages(body)
        if path.endswith("/extract-pages"):
            return _with_current_pdf(body, lambda pdf: _extract_pages(body, pdf))
        if path.endswith("/detect-model"):
            return _detect_model_route(body)
        if path.endswith("/warmup"):
            return _warmup_route(body)
    except ValueError as error:
        return ({"error": str(error)}, 400)
    except KeyError as error:
        return ({"error": f"missing field: {error}"}, 400)

    return ({"error": f"unknown path: {path}"}, 404)
