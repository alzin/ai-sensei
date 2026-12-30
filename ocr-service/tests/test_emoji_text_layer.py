import os
import sys
import unittest
from unittest import mock

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import pypdfium2.raw as pdfium_c  # noqa: E402

from text_assembly import _utf16_length  # noqa: E402
from text_layer import _page_chars  # noqa: E402


class _TextPage:
    def __init__(self, codes):
        self.raw = codes

    def count_chars(self):
        return len(self.raw)

    def get_charbox(self, index, loose=True):
        return (index * 10.0, 0.0, index * 10.0 + 10.0, 10.0)

    def close(self):
        pass


class _Page:
    def __init__(self, codes):
        self._codes = codes

    def get_bbox(self):
        return (0.0, 0.0, 100.0, 100.0)

    def get_textpage(self):
        return _TextPage(self._codes)


def chars_of(codes):
    with mock.patch.object(pdfium_c, "FPDFText_GetUnicode", lambda raw, index: raw[index]):
        return [ch.text for ch in _page_chars(_Page(codes), 1.0)]


class EmojiTextLayerTest(unittest.TestCase):
    def test_a_surrogate_pair_becomes_one_character(self):
        self.assertEqual(chars_of([ord("a"), 0xD83D, 0xDE00, ord("b")]), ["a", "\U0001F600", "b"])

    def test_a_lone_surrogate_is_dropped(self):
        self.assertEqual(chars_of([ord("a"), 0xD83D, ord("b"), 0xDE00]), ["a", "b"])
        self.assertEqual(chars_of([ord("a"), 0xD83D]), ["a"])

    def test_length_counts_as_javascript_does(self):
        self.assertEqual(_utf16_length("a\U0001F600"), 3)
        self.assertEqual(_utf16_length("\ud83d"), 1)


if __name__ == "__main__":
    unittest.main()
