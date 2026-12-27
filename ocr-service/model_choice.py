"""Chooses the recognition model from the pages a request actually asks for.

The service used to probe a document's first two pages with the default model
before extracting anything, then read those pages again for real. Here the
default-model pass over the requested pages is both the evidence and, when the
default model is the right one, the result — so detection costs nothing extra.
"""

from __future__ import annotations

from typing import Callable, Sequence, TypeVar

from script_detector import RecognitionSample, judge_default_model

Image = TypeVar("Image")
Item = TypeVar("Item")


def recognize_pages(
    recognize: Callable[[Image, str], list[Item]],
    images: Sequence[Image],
    known_model: str | None,
) -> tuple[str, str | None, list[list[Item]]]:
    """Returns (model used, model detected or None, items per image).

    With `known_model` the pages are read once with it and nothing is detected.
    Otherwise they are read with the default model; only if that reading looks
    like a script the default model cannot handle are they read again with the
    Arabic model. `detected` is None when the pages held too little text to
    judge, in which case the default reading is kept.
    """
    if known_model:
        return known_model, None, [recognize(image, known_model) for image in images]

    results = [recognize(image, "default") for image in images]
    samples = [
        RecognitionSample(text=item.text, confidence=item.confidence)
        for items in results
        for item in items
    ]
    detected = judge_default_model(samples)
    if detected == "arabic":
        return "arabic", detected, [recognize(image, "arabic") for image in images]
    return "default", detected, results
