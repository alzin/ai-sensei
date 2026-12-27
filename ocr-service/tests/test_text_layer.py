import os
import sys
import unittest

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pypdfium2 as pdfium  # noqa: E402

from ocr import OcrItem  # noqa: E402
from text_layer import (  # noqa: E402
    SAMPLE_HEIGHT,
    SAMPLE_WIDTH,
    Char,
    TextLayer,
    agrees_with_image,
    chars_to_items,
    judge_characters,
    judge_images,
    read_text_layer,
)

FIXTURES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "fixtures")
SCALE = 150 / 72


def line(text: str, left: float, top: float, size: float = 20.0) -> list[Char]:
    """Characters of one line, each `size` wide and tall, spaces without a box."""
    chars = []
    for index, ch in enumerate(text):
        x = left + index * size
        chars.append(Char(ch, x, top, x + size, top + size) if ch.strip() else Char(ch, 0, 0, 0, 0))
    return chars


def layer_of(*lines: list[Char]) -> TextLayer:
    chars = [ch for one in lines for ch in [*one, Char("\n", 0, 0, 0, 0)]]
    return TextLayer(chars_to_items(chars), "ok", tuple(chars))


class JudgeCharactersTest(unittest.TestCase):
    def test_ordinary_text_is_accepted(self):
        self.assertEqual(judge_characters("The water cycle. " * 10, 80), "ok")
        self.assertEqual(judge_characters("水は自然の中を絶えず循環しています。" * 6, 80), "ok")

    def test_a_page_with_little_text_is_not_trusted(self):
        self.assertEqual(judge_characters("Page 12", 80), "too-little-text")

    def test_characters_without_a_meaning_are_rejected(self):
        self.assertEqual(judge_characters("abc" * 40 + "\ue000\ue001\ue002\ue003", 80), "broken-characters")
        self.assertEqual(judge_characters("abc" * 40 + "\ufffd" * 5, 80), "broken-characters")

    def test_right_to_left_text_is_left_to_recognition(self):
        self.assertEqual(judge_characters("دورة الماء في الطبيعة " * 8, 80), "right-to-left")
        self.assertEqual(judge_characters("מחזור המים בטבע " * 8, 80), "right-to-left")


class JudgeImagesTest(unittest.TestCase):
    def test_small_pictures_do_not_matter(self):
        self.assertEqual(judge_images([], 0.25), "ok")
        self.assertEqual(judge_images([0.05, 0.08], 0.25), "ok")

    def test_a_scan_or_many_pictures_send_the_page_to_recognition(self):
        self.assertEqual(judge_images([0.98], 0.25), "image-heavy")
        self.assertEqual(judge_images([0.15, 0.15], 0.25), "image-heavy")


class CharsToItemsTest(unittest.TestCase):
    def test_a_line_becomes_one_item_with_its_box(self):
        items = chars_to_items(line("Hello world", 100, 50))
        self.assertEqual([item.text for item in items], ["Hello world"])
        self.assertEqual((items[0].x, items[0].y, items[0].width, items[0].height), (100, 50, 220, 20))

    def test_line_breaks_and_wide_gaps_split_items(self):
        chars = [
            *line("Month", 100, 50),
            *line("Rainfall", 400, 50),  # another table cell on the same baseline
            Char("\r", 0, 0, 0, 0),
            Char("\n", 0, 0, 0, 0),
            *line("April", 100, 90),
        ]
        self.assertEqual([item.text for item in chars_to_items(chars)], ["Month", "Rainfall", "April"])

    def test_a_jump_back_to_the_left_starts_a_new_item(self):
        chars = [*line("right column", 600, 50), *line("left column", 100, 50)]
        self.assertEqual([item.text for item in chars_to_items(chars)], ["right column", "left column"])

    def test_a_word_split_across_lines_keeps_its_hyphen(self):
        chars = [*line("evapo", 100, 50), Char("\x02", 0, 0, 0, 0), Char("\n", 0, 0, 0, 0), *line("ration", 100, 90)]
        self.assertEqual([item.text for item in chars_to_items(chars)], ["evapo-", "ration"])


class AgreementTest(unittest.TestCase):
    LAYER = layer_of(
        line("Water moves through the", 40, 40),
        line("environment in a cycle.", 40, 70),
        line("Heat turns it to vapour.", 40, 100),
    )
    IMAGE = np.full((400, 700, 3), 255, dtype=np.uint8)

    def reader(self, *texts: str):
        seen = []

        def recognize(image, model):
            seen.append((image.shape, model))
            return [OcrItem(text, 0.9, 10, 10 + 30 * i, 500, 20) for i, text in enumerate(texts)]

        return recognize, seen

    def test_matching_text_is_accepted_and_the_sample_has_one_fixed_shape(self):
        recognize, seen = self.reader("Water moves through the", "environment in a cycle.", "Heat turns it to vapour.")
        accepted, score = agrees_with_image(self.LAYER, self.IMAGE, recognize, 0.7)
        self.assertTrue(accepted)
        self.assertGreater(score, 0.95)
        self.assertEqual(seen, [((SAMPLE_HEIGHT, SAMPLE_WIDTH, 3), "default")])

    def test_small_recognition_mistakes_are_tolerated(self):
        recognize, _ = self.reader("Water rnoves through the", "environrnent in a cycle", "Heat turns it to vapour.")
        self.assertTrue(agrees_with_image(self.LAYER, self.IMAGE, recognize, 0.7)[0])

    def test_text_that_differs_from_the_picture_is_rejected(self):
        recognize, _ = self.reader("Hhaly tvclz aoyvbno aol", "lucpyvutlua pu h jfjsl.", "Olha abyuz pa av chwvby.")
        accepted, score = agrees_with_image(self.LAYER, self.IMAGE, recognize, 0.7)
        self.assertFalse(accepted)
        self.assertLess(score, 0.5)

    def test_nothing_recognised_is_a_rejection(self):
        recognize, _ = self.reader()
        self.assertFalse(agrees_with_image(self.LAYER, self.IMAGE, recognize, 0.7)[0])

    def test_too_little_text_to_compare_is_a_rejection_without_recognising(self):
        recognize, seen = self.reader("Page 3")
        self.assertFalse(agrees_with_image(layer_of(line("Page 3", 40, 40)), self.IMAGE, recognize, 0.7)[0])
        self.assertEqual(seen, [])


class ReadTextLayerTest(unittest.TestCase):
    def read(self, name: str) -> TextLayer:
        pdf = pdfium.PdfDocument(os.path.join(FIXTURES, name))
        try:
            return read_text_layer(pdf[0], SCALE, 80, 0.25)
        finally:
            pdf.close()

    def test_a_typed_page_yields_its_text_with_positions_in_pixels(self):
        layer = self.read("text-page.pdf")
        self.assertEqual(layer.reason, "ok")
        texts = [item.text for item in layer.items]
        self.assertEqual(texts[0], "Chapter 1: The Water Cycle")
        self.assertIn("2,450", " ".join(texts))
        # Table cells on one row stay separate items.
        self.assertIn("Month", texts)
        self.assertIn("Rainfall (mm)", texts)
        title = layer.items[0]
        self.assertAlmostEqual(title.x, 60 * SCALE, delta=4)
        self.assertAlmostEqual(title.y + title.height, 70 * SCALE, delta=12)
        self.assertTrue(all(0 <= item.x and item.x + item.width <= 1241 for item in layer.items))

    def test_a_wrong_character_table_passes_structure_and_fails_agreement(self):
        good, bad = self.read("text-page.pdf"), self.read("wrong-character-table.pdf")
        self.assertEqual(bad.reason, "ok")  # nothing looks broken
        self.assertNotEqual(bad.items[0].text, good.items[0].text)

        # What recognition would see is what the good file says.
        def recognize(image, model):
            return [OcrItem(item.text, 0.9, item.x, item.y, item.width, item.height) for item in good.items]

        image = np.full((1754, 1241, 3), 255, dtype=np.uint8)
        self.assertFalse(agrees_with_image(bad, image, recognize, 0.7)[0])


if __name__ == "__main__":
    unittest.main()
