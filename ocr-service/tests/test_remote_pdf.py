import http.server
import os
import sys
import threading
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

os.environ["OCR_WARMUP"] = "false"

import remote_pdf  # noqa: E402
from main import _with_current_pdf  # noqa: E402


class _Store:
    body = b""
    etag = ""
    requests = 0


class _Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        _Store.requests += 1
        start, stop = self.headers["Range"].split("=")[1].split("-")
        start, stop = int(start), int(stop)
        total = len(_Store.body)
        if start >= total:
            self.send_response(416)
            self.end_headers()
            return
        piece = _Store.body[start : stop + 1]
        self.send_response(206)
        self.send_header("Content-Range", f"bytes {start}-{start + len(piece) - 1}/{total}")
        self.send_header("Content-Length", str(len(piece)))
        self.send_header("ETag", _Store.etag)
        self.end_headers()
        self.wfile.write(piece)


class ReplacedPdfTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
        threading.Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.url = f"http://127.0.0.1:{cls.server.server_address[1]}/doc.pdf"

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()

    def setUp(self):
        remote_pdf._cache.clear()
        _Store.body, _Store.etag, _Store.requests = b"A" * 400_000, '"old"', 0

    def _swap(self, size: int) -> None:
        _Store.body, _Store.etag = b"B" * size, '"new"'

    def test_a_smaller_replacement_marks_the_copy_stale_and_stops_asking(self):
        pdf = remote_pdf.open_remote_pdf(self.url)
        pdf.read_at(0, 10)
        self._swap(100_000)
        with self.assertRaises(ValueError):
            pdf.read_at(300_000, 10)
        self.assertTrue(pdf.stale)
        before = _Store.requests
        with self.assertRaises(ValueError):
            pdf.read_at(200_000, 10)
        self.assertEqual(_Store.requests, before)

    def test_a_same_size_replacement_is_noticed_by_its_etag(self):
        pdf = remote_pdf.open_remote_pdf(self.url)
        pdf.read_at(0, 10)
        self._swap(400_000)
        with self.assertRaises(ValueError):
            pdf.read_at(300_000, 10)
        self.assertTrue(pdf.stale)

    def test_the_request_is_served_again_from_the_new_file(self):
        remote_pdf.open_remote_pdf(self.url).read_at(0, 10)
        self._swap(100_000)
        result = _with_current_pdf({"url": self.url}, lambda pdf: pdf.read_at(90_000, 4))
        self.assertEqual(result, b"BBBB")
        self.assertFalse(remote_pdf.open_remote_pdf(self.url).stale)

    def test_an_unchanged_file_keeps_its_cached_copy(self):
        first = remote_pdf.open_remote_pdf(self.url)
        first.read_at(0, 10)
        result = _with_current_pdf({"url": self.url}, lambda pdf: pdf.read_at(300_000, 4))
        self.assertEqual(result, b"AAAA")
        self.assertIs(remote_pdf.open_remote_pdf(self.url), first)


if __name__ == "__main__":
    unittest.main()
