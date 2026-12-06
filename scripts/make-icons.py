# /// script
# dependencies = ["pillow"]
# ///
"""Draws the app icons: the widget's battery glyph on the page's background.

Usage: uv run scripts/make-icons.py <JetBrainsMonoNerdFont-Regular.ttf> <out dir>
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BACKGROUND = "#1a1b26"   # --background in style.css
GLYPH = "#7aa2f7"        # --border in style.css
ICON_BATTERY = "\U000F1901"  # md-home_battery, Model.ICON_BATTERY

MASTER = 1024


def draw(glyph_fraction, background=BACKGROUND):
    """A square, opaque icon (iOS fills transparency with black) with the
    glyph scaled to glyph_fraction of the width and centred on its ink."""
    img = Image.new("RGBA" if background is None else "RGB", (MASTER, MASTER), background or (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    size = 100
    font = ImageFont.truetype(font_path, size)
    l, t, r, b = d.textbbox((0, 0), ICON_BATTERY, font=font)
    size = int(size * glyph_fraction * MASTER / max(r - l, b - t))
    font = ImageFont.truetype(font_path, size)
    l, t, r, b = d.textbbox((0, 0), ICON_BATTERY, font=font)
    d.text(((MASTER - (r - l)) / 2 - l, (MASTER - (b - t)) / 2 - t), ICON_BATTERY, font=font, fill=GLYPH)
    return img


font_path, out = sys.argv[1], Path(sys.argv[2])
out.mkdir(parents=True, exist_ok=True)
regular = draw(0.58)
# Android crops maskable icons to a circle: keep the glyph inside the safe zone.
maskable = draw(0.46)
for name, img, px in [
    ("apple-touch-icon.png", regular, 180),
    ("icon-192.png", regular, 192),
    ("icon-512.png", regular, 512),
    ("icon-maskable-512.png", maskable, 512),
    # Browser tabs: no background square, just the glyph.
    ("favicon-32.png", draw(0.9, background=None), 32),
]:
    img.resize((px, px), Image.LANCZOS).save(out / name, optimize=True)
    print(out / name)
