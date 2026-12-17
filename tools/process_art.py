#!/usr/bin/env python3
"""Post-process generated 1930s cartoon sprites into centered 320x320 transparent PNG atlases, WebP backdrops & PWA icons."""
from collections import deque
from pathlib import Path
import shutil
from PIL import Image, ImageDraw

ROOT = Path("/Users/patrickchiu/games/clockwork-aces")
ARTIFACTS = Path("/Users/patrickchiu/.gemini/antigravity/brain/fc1953b3-fcf5-4338-ba50-63623d66a826")
RAW = ROOT / "art" / "raw"
ART = ROOT / "art"
ICONS = ROOT / "icons"

SOURCES = {
    "cover.jpg": ARTIFACTS / "cover_v2_1797476944869.jpg",
    "sky_bg.jpg": ARTIFACTS / "sky_bg_1797476914493.jpg",
    "pilots.jpg": ARTIFACTS / "pilots_1797476917860.jpg",
    "enemies.jpg": ARTIFACTS / "enemies_v2_1797476943348.jpg",
    "bosses.jpg": ARTIFACTS / "bosses_1797476929055.jpg",
}


def flood_clear_white(im: Image.Image, thresh=236) -> Image.Image:
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()

    def is_bg(r, g, b):
        return r >= thresh and g >= thresh and b >= thresh and abs(r - g) < 22 and abs(g - b) < 22

    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1, h // 2):
            if is_bg(*px[x, y][:3]):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))
    for y in range(h):
        for x in (0, w - 1, w // 3, (2 * w) // 3):
            if is_bg(*px[x, y][:3]):
                idx = y * w + x
                if not visited[idx]:
                    visited[idx] = 1
                    q.append((x, y))

    while q:
        x, y = q.popleft()
        px[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    if is_bg(*px[nx, ny][:3]):
                        visited[idx] = 1
                        q.append((nx, ny))

    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            if r > 218 and g > 218 and b > 218:
                if px[x - 1, y][3] == 0 or px[x + 1, y][3] == 0 or px[x, y - 1][3] == 0 or px[x, y + 1][3] == 0:
                    lum = (r + g + b) / 3.0
                    new_a = max(0, min(255, int((248 - lum) * 7)))
                    px[x, y] = (r, g, b, new_a)
    return im


def build_centered_atlas(src: Path, dst: Path, cell_sz=320, pad=18):
    im = flood_clear_white(Image.open(src))
    w, h = im.size
    cw, ch = w / 3.0, h / 2.0
    out = Image.new("RGBA", (cell_sz * 3, cell_sz * 2), (0, 0, 0, 0))
    for row in range(2):
        for col in range(3):
            x0, y0 = int(round(col * cw)), int(round(row * ch))
            x1, y1 = int(round((col + 1) * cw)), int(round((row + 1) * ch))
            cell = im.crop((x0, y0, x1, y1))
            bbox = cell.getbbox()
            if not bbox:
                continue
            sprite = cell.crop(bbox)
            sw, sh = sprite.size
            avail = cell_sz - pad * 2
            scale = min(avail / sw, avail / sh)
            nw, nh = max(1, int(round(sw * scale))), max(1, int(round(sh * scale)))
            sprite = sprite.resize((nw, nh), Image.Resampling.LANCZOS)
            dx = col * cell_sz + (cell_sz - nw) // 2
            dy = row * cell_sz + (cell_sz - nh) // 2
            out.paste(sprite, (dx, dy), sprite)
    out.save(dst, "PNG", optimize=True)
    print(f"Built centered 3x2 atlas: {dst} ({out.size[0]}x{out.size[1]})")


def convert_webp(src: Path, dst: Path, max_h=1280, quality=84):
    im = Image.open(src).convert("RGB")
    w, h = im.size
    if h > max_h:
        im = im.resize((int(w * max_h / h), max_h), Image.Resampling.LANCZOS)
    im.save(dst, "WEBP", quality=quality, method=6)
    print(f"Converted WebP: {dst} ({im.size[0]}x{im.size[1]})")


def make_icons():
    base = Image.open(RAW / "cover.jpg").convert("RGBA")
    w, h = base.size
    side = min(w, h)
    crop = base.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    for sz in (192, 512):
        ic = crop.resize((sz, sz), Image.Resampling.LANCZOS)
        d = ImageDraw.Draw(ic)
        d.rectangle([4, 4, sz - 5, sz - 5], outline="#eab43d", width=max(4, sz // 40))
        out = ICONS / f"icon-{sz}.png"
        ic.save(out, "PNG", optimize=True)
        print(f"Generated icon: {out}")


def main():
    for name, src in SOURCES.items():
        shutil.copy2(src, RAW / name)
    build_centered_atlas(RAW / "pilots.jpg", ART / "pilots.png", cell_sz=320, pad=18)
    build_centered_atlas(RAW / "enemies.jpg", ART / "enemies.png", cell_sz=320, pad=18)
    build_centered_atlas(RAW / "bosses.jpg", ART / "bosses.png", cell_sz=320, pad=16)
    convert_webp(RAW / "cover.jpg", ART / "cover.webp", max_h=1280, quality=85)
    convert_webp(RAW / "sky_bg.jpg", ART / "sky-bg.webp", max_h=1280, quality=82)
    make_icons()


if __name__ == "__main__":
    main()
