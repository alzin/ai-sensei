# Starter books

Ten free textbooks that stand on every learner's shelf. Each book is prepared once and shared: nobody uploads it, reads its text again, or pays for its overview.

| What | Where |
| --- | --- |
| Titles, authors, licences and overviews | `books.json` |
| Chapter lists and covers | `front-end/public/starter/` |
| PDFs, page text and the catalogue | file storage, under `starter/` |

The PDFs and their text are not in this repository. Without `starter/catalogue.json` in the file storage, no starter book is shown.

## Prepare the books

Put each original at `pdf/<slug>/book.pdf`, then read its text on your own computer. A stopped run carries on where it was, and the next step stops if any page is missing. To share a long book between runs, add the first page, last page and step, and give each run its own file, such as `text/d2l-2.jsonl`.

```sh
python starter-books/read_text.py pdf/grammar/book.pdf text/grammar-1.jsonl
```

This needs the packages in `ocr-service/requirements.txt`. The next step needs `pymupdf` and `pillow`. It makes the pictures smaller, adds the chapter links, draws the covers and writes everything to `out/starter/`.

```sh
python starter-books/prepare.py pdf text out
```

## Put them online

The catalogue goes last, so a book is never shown before its files are there.

```sh
aws s3 sync out/starter "s3://$S3_BUCKET/starter" --exclude catalogue.json &&
  aws s3 cp out/starter/catalogue.json "s3://$S3_BUCKET/starter/catalogue.json"
```

The back end notices a new catalogue within ten minutes. A book's id comes from its `sourceUrl`; changing that address makes it a new book and loses the learner's place in it.

## Licences

Every book allows sharing and changes, also commercially, when the authors are named. The shelf shows the author, the licence, a link to the original and that the copy was adapted. The prepared PDFs and text stay under each book's own licence.
