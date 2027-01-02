import json
import sys
import uuid
from pathlib import Path

import pymupdf

PAGES_PER_BLOCK = 50
COVER_WIDTH = 400
CONTENTS_FOR_THE_TEACHER = 400
HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parent / "front-end" / "public" / "starter"


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


def prepare_pdf(source, outline, target):
    doc = pymupdf.open(source)
    doc.rewrite_images(dpi_threshold=170, dpi_target=150, quality=80)
    doc.set_toc([[level, title, page] for title, page, level in outline])
    target.parent.mkdir(parents=True, exist_ok=True)
    doc.save(
        target,
        garbage=3 if len(doc) > 1000 else 4,
        deflate=True,
        deflate_images=True,
        deflate_fonts=True,
        use_objstms=1,
    )


def is_current(prepared, source, outline):
    if not prepared.exists() or prepared.stat().st_mtime < source.stat().st_mtime:
        return False
    return pymupdf.open(prepared).get_toc() == [[level, title, page] for title, page, level in outline]


def draw_cover(source, page_number, target):
    page = pymupdf.open(source)[page_number - 1]
    zoom = COVER_WIDTH / page.rect.width
    target.parent.mkdir(parents=True, exist_ok=True)
    page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).pil_save(target, quality=80, method=6)


def page_blocks(text_files):
    blocks = {}
    for file in text_files:
        for line in file.read_text(encoding="utf-8").splitlines():
            page = json.loads(line)
            number = page["page_number"]
            kept = {"text": page["text"], **({"boxes": page["boxes"]} if page.get("boxes") else {})}
            blocks.setdefault((number - 1) // PAGES_PER_BLOCK, {})[str(number)] = kept
    return blocks


def check_every_page_is_read(slug, blocks, page_count):
    read = {int(number) for pages in blocks.values() for number in pages}
    missing = sorted(set(range(1, page_count + 1)) - read)
    if missing:
        raise SystemExit(f"{slug}: {len(missing)} pages are not read yet, the first is page {missing[0]}")


def teacher_contents(outline):
    deepest = max(level for _, _, level in outline)
    while sum(level <= deepest for _, _, level in outline) > CONTENTS_FOR_THE_TEACHER:
        deepest -= 1
    return [entry for entry in outline if entry[2] <= deepest]


def overview_file(overview, outline, page_count):
    starts = [(title, page) for title, page, level in outline if level == 1]
    lines = overview["chapterLines"]
    assert len(lines) == len(starts), (overview["title"], len(lines), len(starts))
    ends = [max(page, after - 1) for (_, page), (_, after) in zip(starts, starts[1:])] + [page_count]
    chapters = [
        {"title": title, "firstPage": page, "lastPage": end, "line": line}
        for (title, page), end, line in zip(starts, ends, lines)
    ]
    return {
        "version": 1,
        "overview": {**{key: overview[key] for key in ("title", "about", "audience")}, "chapters": chapters},
        "contents": [{"title": title, "page": page, "level": level} for title, page, level in teacher_contents(outline)],
    }


def main(pdf_folder, text_folder, out_folder):
    outlines = read_json(PUBLIC / "contents.json")
    catalogue = []
    for book in read_json(HERE / "books.json"):
        slug, outline = book["slug"], outlines[book["slug"]]
        source = Path(pdf_folder) / slug / "book.pdf"
        folder = Path(out_folder) / "starter" / slug
        prepared = folder / "book.pdf"
        if not is_current(prepared, source, outline):
            prepare_pdf(source, outline, prepared)
        page_count = len(pymupdf.open(prepared))
        if book["hasCover"]:
            draw_cover(source, book.get("coverPage", 1), PUBLIC / f"{slug}.webp")
        blocks = page_blocks(sorted(Path(text_folder).glob(f"{slug}-*.jsonl")))
        check_every_page_is_read(slug, blocks, page_count)
        for number, pages in blocks.items():
            write_json(folder / "pages" / f"{number}.json", pages)
        write_json(folder / "book.json", overview_file(book["overview"], outline, page_count))
        print(slug, page_count, "pages,", round(prepared.stat().st_size / 1048576, 1), "MB", flush=True)
        catalogue.append({
            "id": str(uuid.uuid5(uuid.NAMESPACE_URL, book["sourceUrl"])),
            "slug": slug,
            "title": book["title"],
            "pageCount": page_count,
            "fileSize": prepared.stat().st_size,
            "cover": f"/starter/{slug}.webp" if book["hasCover"] else None,
            **{key: book[key] for key in ("author", "license", "licenseUrl", "sourceUrl")},
        })
    write_json(Path(out_folder) / "starter" / "catalogue.json", {"pagesPerBlock": PAGES_PER_BLOCK, "books": catalogue})


if __name__ == "__main__":
    main(*sys.argv[1:4])
