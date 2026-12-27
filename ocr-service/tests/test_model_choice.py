"""Run from ocr-service/:  python -m unittest discover tests"""

import os
import sys
import unittest
from dataclasses import dataclass

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from model_choice import recognize_pages  # noqa: E402
from script_detector import (  # noqa: E402
    RecognitionSample,
    default_model_failed,
    judge_default_model,
)


@dataclass
class Item:
    text: str
    confidence: float


def boxes(text: str, count: int, confidence: float = 0.95) -> list[Item]:
    return [Item(text=text, confidence=confidence) for _ in range(count)]


class Recorder:
    """A fake engine: `readings[model][image]` is what that model sees."""

    def __init__(self, readings: dict[str, dict[str, list[Item]]]) -> None:
        self.readings = readings
        self.calls: list[tuple[str, str]] = []

    def __call__(self, image: str, model: str) -> list[Item]:
        self.calls.append((image, model))
        return self.readings[model][image]


class JudgeTest(unittest.TestCase):
    def samples(self, items: list[Item]) -> list[RecognitionSample]:
        return [RecognitionSample(text=i.text, confidence=i.confidence) for i in items]

    def test_too_little_text_is_inconclusive(self):
        self.assertIsNone(judge_default_model(self.samples(boxes("hello world", 7))))
        self.assertIsNone(judge_default_model(self.samples(boxes("12345", 20))))

    def test_latin_and_japanese_pages_keep_the_default_model(self):
        self.assertEqual(judge_default_model(self.samples(boxes("hello world", 12))), "default")
        self.assertEqual(judge_default_model(self.samples(boxes("日本語の文章", 12))), "default")

    def test_a_page_the_default_model_cannot_read_switches_to_arabic(self):
        garbled = self.samples(boxes("l", 12))
        self.assertEqual(judge_default_model(garbled), "arabic")
        self.assertTrue(default_model_failed(garbled))
        shaky = self.samples(boxes("some words", 12, confidence=0.6))
        self.assertEqual(judge_default_model(shaky), "arabic")

    def test_the_old_boolean_still_treats_inconclusive_as_not_failed(self):
        self.assertFalse(default_model_failed(self.samples(boxes("hello", 3))))


class RecognizePagesTest(unittest.TestCase):
    def test_a_known_model_reads_each_page_once_and_detects_nothing(self):
        engine = Recorder({"arabic": {"p1": boxes("نص", 3), "p2": boxes("نص", 3)}})
        model, detected, results = recognize_pages(engine, ["p1", "p2"], "arabic")
        self.assertEqual((model, detected), ("arabic", None))
        self.assertEqual(engine.calls, [("p1", "arabic"), ("p2", "arabic")])
        self.assertEqual(len(results), 2)

    def test_a_default_document_is_read_exactly_once(self):
        engine = Recorder({"default": {"p1": boxes("hello world", 12)}})
        model, detected, results = recognize_pages(engine, ["p1"], None)
        self.assertEqual((model, detected), ("default", "default"))
        self.assertEqual(engine.calls, [("p1", "default")])
        self.assertEqual(results[0][0].text, "hello world")

    def test_an_arabic_page_is_read_again_with_the_arabic_model(self):
        engine = Recorder(
            {"default": {"p1": boxes("l", 12)}, "arabic": {"p1": boxes("مرحبا بالعالم", 12)}}
        )
        model, detected, results = recognize_pages(engine, ["p1"], None)
        self.assertEqual((model, detected), ("arabic", "arabic"))
        self.assertEqual(engine.calls, [("p1", "default"), ("p1", "arabic")])
        self.assertEqual(results[0][0].text, "مرحبا بالعالم")

    def test_a_sparse_page_keeps_the_default_reading_without_deciding(self):
        engine = Recorder({"default": {"cover": boxes("Title", 2)}})
        model, detected, _ = recognize_pages(engine, ["cover"], None)
        self.assertEqual((model, detected), ("default", None))
        self.assertEqual(engine.calls, [("cover", "default")])


if __name__ == "__main__":
    unittest.main()
