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
