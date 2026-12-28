"""Run from ocr-service/:  python -m unittest discover tests"""

import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from ocr import OcrItem  # noqa: E402
from text_assembly import to_page, to_page_text  # noqa: E402

WIDTH, HEIGHT = 1000, 2000


def item(text: str, x: float, y: float, width: float, height: float = 20) -> OcrItem:
    return OcrItem(text=text, x=x, y=y, width=width, height=height, confidence=0.99)


def pieces(text: str, boxes: list[int]) -> list[tuple[str, tuple[int, ...]]]:
    """Each box with the text its offsets select (offsets are UTF-16 units)."""
    encoded = text.encode("utf-16-le")
    out = []
    for i in range(0, len(boxes), 6):
        start, end, *rect = boxes[i : i + 6]
        out.append((encoded[start * 2 : end * 2].decode("utf-16-le"), tuple(rect)))
    return out


class PageBoxesTest(unittest.TestCase):
    def test_each_piece_of_text_keeps_its_place(self):
        lines = [
            [item("First line", 100, 200, 400)],
            [item("left cell", 100, 300, 200), item("right cell", 600, 300, 250)],
        ]
        text, boxes = to_page(lines, [], "default", WIDTH, HEIGHT)
        self.assertEqual(text, "First line\nleft cell right cell")
        self.assertEqual(
            pieces(text, boxes),
            [
                ("First line", (1000, 1000, 4000, 100)),
                ("left cell", (1000, 1500, 2000, 100)),
                ("right cell", (6000, 1500, 2500, 100)),
            ],
        )

    def test_text_is_the_same_with_or_without_positions(self):
        lines = [[item("  padded  ", 10, 10, 80)], [item("...", 10, 40, 20)], [item("end", 10, 70, 30)]]
        self.assertEqual(to_page(lines, [], "default", WIDTH, HEIGHT)[0], to_page_text(lines, []))
        self.assertEqual(to_page(lines, [], "default")[1], [])

    def test_right_to_left_pieces_are_matched_after_reordering(self):
        # Two pieces on one line; the right-hand one is read first.
        lines = [[item("ثانية", 100, 100, 200), item("اولى", 600, 100, 200)]]
        text, boxes = to_page(lines, [], "arabic", WIDTH, HEIGHT)
        self.assertEqual(text, "اولى ثانية")
        self.assertEqual(
            pieces(text, boxes),
            [("اولى", (6000, 500, 2000, 100)), ("ثانية", (1000, 500, 2000, 100))],
        )

    def test_offsets_count_characters_the_way_the_backend_does(self):
        # "𠮷" takes two UTF-16 units, so everything after it shifts by one.
        lines = [[item("𠮷野家", 100, 100, 300)], [item("next", 100, 200, 100)]]
        text, boxes = to_page(lines, [], "default", WIDTH, HEIGHT)
        self.assertEqual(boxes[0:2], [0, 4])
        self.assertEqual(boxes[6:8], [5, 9])
        self.assertEqual([piece for piece, _ in pieces(text, boxes)], ["𠮷野家", "next"])


if __name__ == "__main__":
    unittest.main()
