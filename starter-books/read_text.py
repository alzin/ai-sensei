import json
import os
import sys
from pathlib import Path

os.environ.setdefault("OCR_WARMUP", "false")
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "ocr-service"))

import main as ocr

PAGES_AT_ONCE = 4


class LocalPdf:
    stale = False
    bytes_fetched = requests_made = 0

    def __init__(self, path):
        self.key = str(path)
        self.size = os.path.getsize(path)

    def open(self):
        return self.key

    def fingerprint(self):
        return self.key


def pages_already_read(path):
    if not path.exists():
        return set()
    kept = path.read_bytes()
    complete = kept[: kept.rfind(b"\n") + 1]
    if len(complete) < len(kept):
        path.write_bytes(complete)
    return {json.loads(line)["page_number"] for line in complete.splitlines()}


def read(pdf_path, out_path, first=1, last=None, step=1):
    pdf, out_path = LocalPdf(pdf_path), Path(out_path)
    last = min(last or sys.maxsize, ocr._get_renderer().count(pdf))
    done = pages_already_read(out_path)
    wanted = [page for page in range(first, last + 1, step) if page not in done]
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with out_path.open("a", encoding="utf-8") as out:
        for start in range(0, len(wanted), PAGES_AT_ONCE):
            batch = wanted[start : start + PAGES_AT_ONCE]
            for page in ocr._extract_pages({"pages": batch}, pdf)["pages"]:
                out.write(json.dumps(page, ensure_ascii=False) + "\n")
            out.flush()
            print(f"{start + len(batch)} of {len(wanted)} pages", flush=True)


if __name__ == "__main__":
    read(sys.argv[1], sys.argv[2], *map(int, sys.argv[3:6]))
