#!/usr/bin/env python3
"""Generate distinct placeholder product/hero images for the RSC variant."""

from __future__ import annotations

import argparse
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Iterable, Tuple


def write_ppm(path: Path, width: int, height: int, pixels: Iterable[Tuple[int, int, int]]) -> None:
    header = f"P6\n{width} {height}\n255\n".encode("ascii")
    with path.open("wb") as handle:
        handle.write(header)
        for r, g, b in pixels:
            handle.write(bytes((r, g, b)))


def generate_pixels(width: int, height: int, rng: random.Random) -> Iterable[Tuple[int, int, int]]:
    base = [rng.randint(30, 220) for _ in range(3)]
    accent = [rng.randint(30, 220) for _ in range(3)]
    for y in range(height):
        for x in range(width):
            t = (x / max(1, width - 1))
            s = (y / max(1, height - 1))
            wave = 0.5 + 0.5 * math.sin((x + y) * 0.08)
            r = int(base[0] * (1 - t) + accent[0] * t * wave)
            g = int(base[1] * (1 - s) + accent[1] * s * wave)
            b = int(base[2] * (0.6 + 0.4 * wave))
            yield max(0, min(255, r)), max(0, min(255, g)), max(0, min(255, b))


def find_converter() -> list[str] | None:
    for candidate in ("magick", "convert"):
        if shutil.which(candidate):
            return [candidate]
    return None


def convert_to_jpg(ppm_path: Path, jpg_path: Path) -> None:
    converter = find_converter()
    if not converter:
        raise RuntimeError("ImageMagick not found (need magick or convert).")

    if converter[0] == "magick":
        cmd = converter + ["convert", str(ppm_path), str(jpg_path)]
    else:
        cmd = converter + [str(ppm_path), str(jpg_path)]

    subprocess.run(cmd, check=True)


def generate_image(target: Path, size: tuple[int, int], rng: random.Random) -> None:
    width, height = size
    pixels = generate_pixels(width, height, rng)
    with tempfile.TemporaryDirectory() as tmp_dir:
        ppm_path = Path(tmp_dir) / (target.stem + ".ppm")
        write_ppm(ppm_path, width, height, pixels)
        convert_to_jpg(ppm_path, target)


def parse_size(value: str) -> tuple[int, int]:
    parts = value.lower().replace("x", ":").split(":")
    if len(parts) != 2:
        raise argparse.ArgumentTypeError("Size must be WIDTHxHEIGHT")
    return int(parts[0]), int(parts[1])


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate placeholder JPG images.")
    parser.add_argument("--out-dir", default="public/assets", help="Output base directory")
    parser.add_argument("--count", type=int, default=20, help="Number of product images")
    parser.add_argument("--size", type=parse_size, default=(400, 400), help="Product size WxH")
    parser.add_argument("--hero-size", type=parse_size, default=(1200, 400), help="Hero size WxH")
    parser.add_argument("--seed", type=int, default=42, help="Random seed")
    args = parser.parse_args()

    base_dir = Path(args.out_dir)
    products_dir = base_dir / "products"
    products_dir.mkdir(parents=True, exist_ok=True)

    rng = random.Random(args.seed)

    hero_path = base_dir / "hero.jpg"
    generate_image(hero_path, args.hero_size, rng)

    for index in range(1, args.count + 1):
        target = products_dir / f"product-{index}.jpg"
        generate_image(target, args.size, rng)

    return 0


if __name__ == "__main__":
    sys.exit(main())
