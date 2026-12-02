"""Download Nike's "Why Do It?" (2025) campaign stills from Nike's public newsroom.

These are Nike press assets, so they are fetched locally rather than committed. The
public-domain Nike and Coca-Cola ads in frontend/public/samples ship with the repository.
Run from the repository root:  backend/.venv/bin/python scripts/fetch_samples.py
"""
from io import BytesIO
from pathlib import Path
import sys
import urllib.request

from PIL import Image, ImageOps

OUT = Path(__file__).resolve().parents[1] / "frontend" / "public" / "samples"
BASE = "https://nmp.about.nike.com/about/prod/0f691054-293d-438d-ae8d-8e59d5eaae4d/"
# Newsroom image URLs carry a signed resize parameter (640 px wide, 4:5).
ASSETS = {
    "nike-why-do-it.jpg": BASE + "nike-about-newsroom-headline-2000x2500-whydoit.jpg?m=eyJlZGl0cyI6eyJqcGVnIjp7InF1YWxpdHkiOjEwMH0sIndlYnAiOnsicXVhbGl0eSI6MTAwfSwiZXh0cmFjdCI6eyJsZWZ0IjowLCJ0b3AiOjAsIndpZHRoIjoyMDAwLCJoZWlnaHQiOjI1MDB9LCJyZXNpemUiOnsid2lkdGgiOjY0MH19fQ%3D%3D&s=b73353a601e324f086cf19a37f701faf5df4a39dea5d0c9787df5c4834b88f8e",
    "nike-alcaraz.jpg": BASE + "nike-about-newsroom-quote-2000x2500-whydoit-carlos-alcaraz.jpg?m=eyJlZGl0cyI6eyJqcGVnIjp7InF1YWxpdHkiOjEwMH0sIndlYnAiOnsicXVhbGl0eSI6MTAwfSwiZXh0cmFjdCI6eyJsZWZ0IjowLCJ0b3AiOjAsIndpZHRoIjoyMDAwLCJoZWlnaHQiOjI1MDB9LCJyZXNpemUiOnsid2lkdGgiOjY0MH19fQ%3D%3D&s=fa1a2cb578272a3028780afb89305b978222bda8c16b8a66907239c281df552c",
    "nike-clark.jpg": BASE + "nike-about-newsroom-quote-2000x2500-whydoit-caitlin-clark.jpg?m=eyJlZGl0cyI6eyJqcGVnIjp7InF1YWxpdHkiOjEwMH0sIndlYnAiOnsicXVhbGl0eSI6MTAwfSwiZXh0cmFjdCI6eyJsZWZ0IjowLCJ0b3AiOjAsIndpZHRoIjoyMDAwLCJoZWlnaHQiOjI1MDB9LCJyZXNpemUiOnsid2lkdGgiOjY0MH19fQ%3D%3D&s=f0d02ce017c74de6ad2d609aa8cc5f3b644c2f13c445cbc367612255a0066439",
}


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    failures = 0
    for name, url in ASSETS.items():
        target = OUT / name
        if target.is_file():
            print(f"exists  {name}")
            continue
        try:
            request = urllib.request.Request(url, headers={"User-Agent": "veyo-samples/2.0"})
            data = urllib.request.urlopen(request, timeout=30).read()
            image = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert("RGB")
            if image.size != (640, 800):
                raise ValueError(f"unexpected size {image.size}; annotations assume 640x800")
            image.save(target, quality=92)
            print(f"saved   {name}")
        except Exception as exc:  # Keep going; the app marks missing examples unavailable.
            failures += 1
            print(f"failed  {name}: {exc}", file=sys.stderr)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
