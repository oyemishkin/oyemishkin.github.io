"""Fetch a cover for every book in data/books.json that doesn't have one yet.

Runs in GitHub Actions (see .github/workflows/fetch-covers.yml) but works locally too:
    pip install pillow && python scripts/fetch_covers.py

For each book, the cover lives at its "cover" field if set, otherwise at
covers/<title-slug>.jpg (the same rule site.js uses). Books whose cover file
already exists are left alone, so your own uploads always win.

Lookup order:
  1. If the book has an "isbn", take that exact edition's cover.
  2. Otherwise search Google Books by title and author, and take the first
     result whose title matches and whose cover is a real, sharp image.
Set a GOOGLE_BOOKS_API_KEY secret if searches start hitting Google's quota.
"""
import io
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOKS = os.path.join(ROOT, "data", "books.json")
WIDTH = 450          # saved width in px; plenty for the grid on retina screens
MIN_WIDTH = 250      # anything smaller is a thumbnail, not a usable cover
API_KEY = os.environ.get("GOOGLE_BOOKS_API_KEY", "").strip()
COVER = "https://books.google.com/books/content?{ref}&printsec=frontcover&img=1&zoom=1&fife=w600-h900"


def slugify(value):
    """Mirror of slugify() in site.js. Keep the two in step."""
    text = unicodedata.normalize("NFKD", str(value))
    text = re.sub(r"[̀-ͯ]", "", text).lower()
    text = re.sub(r"['’]", "", text)
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")


def squash(value):
    return re.sub(r"[^a-z0-9]+", " ", unicodedata.normalize("NFKD", str(value)).lower()).strip()


def fetch(url, tries=3):
    for attempt in range(tries):
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (cover fetcher)"})
            with urllib.request.urlopen(request, timeout=30) as response:
                return response.read()
        except urllib.error.HTTPError as error:
            if error.code in (429, 500, 503) and attempt < tries - 1:
                time.sleep(5 * (attempt + 1))
                continue
            raise


def usable(data):
    """Return a PIL image if the bytes are a real cover, else None."""
    try:
        image = Image.open(io.BytesIO(data)).convert("RGB")
    except Exception:
        return None
    if image.width < MIN_WIDTH:
        return None
    # Google's "no cover" placeholders are nearly flat; real covers aren't.
    if max(ImageStat.Stat(image.convert("L")).stddev) < 12:
        return None
    return image


def cover_for_isbn(isbn):
    digits = re.sub(r"[^0-9Xx]", "", isbn)
    return usable(fetch(COVER.format(ref=f"vid=ISBN{digits}"))), f"ISBN {digits}"


def cover_for_search(title, author):
    main_title = re.split(r"\s[-:–—]\s|:", title)[0].strip() or title
    query = f'intitle:"{main_title}"'
    if author:
        query += f" inauthor:{author.split()[-1]}"
    url = "https://www.googleapis.com/books/v1/volumes?" + urllib.parse.urlencode(
        {"q": query, "maxResults": 15, "printType": "books", **({"key": API_KEY} if API_KEY else {})})
    results = json.loads(fetch(url)).get("items", [])
    wanted = squash(main_title)
    for item in results:
        info = item.get("volumeInfo", {})
        if not info.get("imageLinks"):
            continue
        found = squash(f'{info.get("title", "")} {info.get("subtitle", "")}')
        if wanted not in found and squash(info.get("title", "")) not in wanted:
            continue  # wrong book that happened to match the search
        image = usable(fetch(COVER.format(ref=f"id={item['id']}")))
        if image:
            year = (info.get("publishedDate") or "")[:4]
            return image, f'Google Books "{info.get("title")}" {info.get("publisher", "")} {year}'.strip()
        time.sleep(1)
    return None, "no matching cover on Google Books"


def save(image, path):
    if image.width > WIDTH:
        image = image.resize((WIDTH, round(image.height * WIDTH / image.width)), Image.LANCZOS)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    image.save(path, "JPEG", quality=84, optimize=True, progressive=True)


def main():
    with open(BOOKS, encoding="utf-8") as handle:
        books = json.load(handle)
    added = 0
    for book in books:
        if not isinstance(book, dict) or not isinstance(book.get("title"), str):
            continue
        title = book["title"].strip()
        cover = (book.get("cover") or "").strip()
        if cover.startswith(("http://", "https://")):
            continue
        relative = cover.lstrip("/") if cover else f"covers/{slugify(title)}.jpg"
        path = os.path.join(ROOT, relative)
        if os.path.exists(path):
            continue
        if not relative.lower().endswith((".jpg", ".jpeg")):
            print(f"skip  {title}: cover path {relative} isn't a .jpg")
            continue
        try:
            isbn = str(book.get("isbn") or "").strip()
            image, source = cover_for_isbn(isbn) if isbn else (None, "")
            if image is None:  # no ISBN, or Google has no cover for that edition
                if isbn:
                    print(f"note  {title}: no cover for {source}, searching by title instead")
                image, source = cover_for_search(title, (book.get("author") or "").strip())
        except Exception as error:  # network trouble shouldn't fail the whole run
            print(f"fail  {title}: {error}")
            continue
        if image is None:
            print(f"none  {title}: {source}")
            continue
        save(image, path)
        added += 1
        print(f"added {relative}  <- {source}")
        time.sleep(1)
    print(f"done: {added} cover(s) added")


if __name__ == "__main__":
    sys.exit(main())
