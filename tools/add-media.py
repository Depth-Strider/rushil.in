#!/usr/bin/env python3
"""
Prepare a file for an entry in one step, and print the lines to paste into the entry.

  python3 tools/add-media.py <entry-slug> <file> [more files...]

  - An image (png, jpg, heic, webp): resized to fit 1400 x 1600 px, location and camera data
    removed, black phone bars trimmed, saved as WebP in sites/main/public/files/<entry-slug>/.
    Prints the Markdown image line (fill in the alt text).
  - A PDF: copied to sites/main/public/files/<entry-slug>.pdf, every page rendered for the
    on-page reader, and prints the `paper:` frontmatter block.

Needs Python 3 with Pillow (pip install pillow) and, for PDFs, pdftoppm (poppler-utils).
"""
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
FILES = ROOT / "sites/main/public/files"
MAX_W, MAX_H = 1400, 1600  # big enough for any screen, small enough to load fast


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "image"


def trim_black_bars(im: Image.Image) -> Image.Image:
    """Cut the black bands a phone screenshot of a photo leaves above and below it."""
    grey = im.convert("L")
    w, h = grey.size
    column = grey.resize((1, h), Image.Resampling.BOX)  # each pixel = the mean of its row
    rows = [column.getpixel((0, y)) for y in range(h)]
    lit = [y for y, v in enumerate(rows) if v > 12]
    if not lit or (lit[0] < 4 and lit[-1] > h - 5):
        return im
    return im.crop((0, lit[0] + 2, w, lit[-1] - 2))


def add_image(slug: str, src: Path) -> None:
    out_dir = FILES / slug
    out_dir.mkdir(parents=True, exist_ok=True)
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    im = trim_black_bars(im)
    im.thumbnail((MAX_W, MAX_H))
    out = out_dir / f"{slugify(src.stem)}.webp"
    im.save(out, "WEBP", quality=80, method=6)  # no exif passed: location data is dropped
    href = "/" + out.relative_to(ROOT / "sites/main/public").as_posix()
    print(f"![Describe what the picture shows]({href})")


def add_pdf(slug: str, src: Path) -> None:
    if not shutil.which("pdftoppm"):
        sys.exit("pdftoppm not found: install poppler-utils (apt) or poppler (brew).")
    FILES.mkdir(parents=True, exist_ok=True)
    pdf = FILES / f"{slug}.pdf"
    shutil.copyfile(src, pdf)
    pages_dir = FILES / slug
    pages_dir.mkdir(parents=True, exist_ok=True)
    for old in pages_dir.glob("page-*.webp"):
        old.unlink()
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["pdftoppm", "-r", "144", "-png", str(pdf), f"{tmp}/p"], check=True)
        pages = sorted(Path(tmp).glob("p-*.png"))
        for i, page in enumerate(pages, 1):
            Image.open(page).convert("RGB").save(pages_dir / f"page-{i:02d}.webp", "WEBP", quality=78, method=6)
    print(f"paper:\n  pdf: /files/{slug}.pdf\n  pages: {len(pages)}")


def main() -> None:
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    slug = slugify(sys.argv[1])
    for name in sys.argv[2:]:
        src = Path(name)
        if not src.is_file():
            sys.exit(f"Not a file: {src}")
        (add_pdf if src.suffix.lower() == ".pdf" else add_image)(slug, src)


if __name__ == "__main__":
    main()
