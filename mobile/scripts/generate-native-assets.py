#!/usr/bin/env python3
"""Generate Android and iOS app icons & splash screens from ../icon-512.png."""
from pathlib import Path
from PIL import Image, ImageDraw

MOBILE_DIR = Path(__file__).resolve().parent.parent
SRC_ICON = MOBILE_DIR.parent / "icon-512.png"
BG_HEX = "#fff9e7"
BG_RGB = (255, 249, 231)
BRAND_GREEN = (40, 91, 55)
GOLD_BAR = (243, 206, 85)


def make_square_rgb(icon_rgba: Image.Image, size: int, scale: float = 0.86) -> Image.Image:
    canvas = Image.new("RGB", (size, size), BG_RGB)
    inner = int(round(size * scale))
    resized = icon_rgba.resize((inner, inner), Image.Resampling.LANCZOS)
    pos = ((size - inner) // 2, (size - inner) // 2)
    canvas.paste(resized, pos, resized)
    return canvas


def make_circle_rgba(icon_rgba: Image.Image, size: int) -> Image.Image:
    sq = make_square_rgb(icon_rgba, size, scale=0.88).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(sq, (0, 0), mask)
    return out


def make_adaptive_fg(icon_rgba: Image.Image, size: int) -> Image.Image:
    # Adaptive icon safe zone is ~66% center of 108dp canvas.
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    inner = int(round(size * 0.62))
    resized = icon_rgba.resize((inner, inner), Image.Resampling.LANCZOS)
    pos = ((size - inner) // 2, (size - inner) // 2)
    out.paste(resized, pos, resized)
    return out


def make_splash(icon_rgba: Image.Image, width: int, height: int) -> Image.Image:
    canvas = Image.new("RGB", (width, height), BG_RGB)
    draw = ImageDraw.Draw(canvas)
    bar_h = max(8, int(min(width, height) * 0.02))
    draw.rectangle((0, height - bar_h, width, height), fill=BRAND_GREEN)
    draw.rectangle((0, height - bar_h - max(4, bar_h // 2), width, height - bar_h), fill=GOLD_BAR)
    logo_size = int(min(width, height) * 0.34)
    resized = icon_rgba.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
    pos = ((width - logo_size) // 2, (height - logo_size) // 2)
    canvas.paste(resized, pos, resized)
    return canvas


def main() -> None:
    if not SRC_ICON.exists():
        raise FileNotFoundError(f"Source icon missing: {SRC_ICON}")
    icon_rgba = Image.open(SRC_ICON).convert("RGBA")

    # Android resources
    res_dir = MOBILE_DIR / "android" / "app" / "src" / "main" / "res"
    if res_dir.exists():
        mipmaps = {
            "mipmap-mdpi": (48, 108),
            "mipmap-hdpi": (72, 162),
            "mipmap-xhdpi": (96, 216),
            "mipmap-xxhdpi": (144, 324),
            "mipmap-xxxhdpi": (192, 432),
        }
        for folder, (legacy_sz, fg_sz) in mipmaps.items():
            d = res_dir / folder
            d.mkdir(parents=True, exist_ok=True)
            make_square_rgb(icon_rgba, legacy_sz, scale=0.92).save(d / "ic_launcher.png", "PNG")
            make_circle_rgba(icon_rgba, legacy_sz).save(d / "ic_launcher_round.png", "PNG")
            make_adaptive_fg(icon_rgba, fg_sz).save(d / "ic_launcher_foreground.png", "PNG")

        values_dir = res_dir / "values"
        values_dir.mkdir(parents=True, exist_ok=True)
        (values_dir / "ic_launcher_background.xml").write_text(
            f'<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">{BG_HEX}</color>\n</resources>\n',
            encoding="utf-8",
        )

        splashes = {
            "drawable": (480, 320),
            "drawable-port-mdpi": (320, 480),
            "drawable-port-hdpi": (480, 800),
            "drawable-port-xhdpi": (720, 1280),
            "drawable-port-xxhdpi": (960, 1600),
            "drawable-port-xxxhdpi": (1280, 1920),
            "drawable-land-mdpi": (480, 320),
            "drawable-land-hdpi": (800, 480),
            "drawable-land-xhdpi": (1280, 720),
            "drawable-land-xxhdpi": (1600, 960),
            "drawable-land-xxxhdpi": (1920, 1280),
        }
        for folder, (w, h) in splashes.items():
            d = res_dir / folder
            d.mkdir(parents=True, exist_ok=True)
            make_splash(icon_rgba, w, h).save(d / "splash.png", "PNG")
        print(f"[OK] Generated Android mipmaps, adaptive background, and {len(splashes)} splash PNGs")

    # iOS resources (NO alpha channel allowed in AppIcon!)
    ios_assets = MOBILE_DIR / "ios" / "App" / "App" / "Assets.xcassets"
    if ios_assets.exists():
        appicon_dir = ios_assets / "AppIcon.appiconset"
        appicon_dir.mkdir(parents=True, exist_ok=True)
        appicon = make_square_rgb(icon_rgba, 1024, scale=0.88)
        assert appicon.mode == "RGB", "iOS AppIcon must be RGB without alpha"
        appicon.save(appicon_dir / "AppIcon-512@2x.png", "PNG")

        splash_dir = ios_assets / "Splash.imageset"
        splash_dir.mkdir(parents=True, exist_ok=True)
        sp = make_splash(icon_rgba, 2732, 2732)
        for name in ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]:
            sp.save(splash_dir / name, "PNG")
        print("[OK] Generated iOS 1024x1024 RGB AppIcon and 2732x2732 Splash PNGs")


if __name__ == "__main__":
    main()
