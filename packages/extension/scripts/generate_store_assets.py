from __future__ import annotations

from pathlib import Path
from typing import Iterable, Tuple

from PIL import Image, ImageDraw, ImageFont


ROOT = Path(__file__).resolve().parents[1]
ICONS_DIR = ROOT / "icons"
STORE_DIR = ROOT / "store-assets"

FONT_REGULAR = Path("C:/Windows/Fonts/segoeui.ttf")
FONT_SEMIBOLD = Path("C:/Windows/Fonts/seguisb.ttf")
FONT_BOLD = Path("C:/Windows/Fonts/segoeuib.ttf")

BLUE = (31, 111, 235)
BLUE_DARK = (14, 41, 84)
TEAL = (20, 184, 166)
GREEN = (34, 197, 94)
INK = (20, 32, 51)
MUTED = (91, 106, 126)
PANEL = (255, 255, 255)
LINE = (216, 226, 239)
SOFT = (239, 246, 255)


def font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(path), size=size)


def gradient(size: Tuple[int, int], c1: Tuple[int, int, int], c2: Tuple[int, int, int]) -> Image.Image:
    w, h = size
    img = Image.new("RGB", size)
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / max(1, w - 1)) * 0.68 + (y / max(1, h - 1)) * 0.32
            px[x, y] = tuple(int(c1[i] * (1 - t) + c2[i] * t) for i in range(3))
    return img


def paste_shadow(base: Image.Image, layer: Image.Image, xy: Tuple[int, int], blur_alpha: int = 45) -> None:
    shadow = Image.new("RGBA", layer.size, (0, 0, 0, 0))
    alpha = layer.getchannel("A").point(lambda value: int(value * blur_alpha / 255))
    shadow.putalpha(alpha)
    base.alpha_composite(shadow, (xy[0], xy[1] + 10))
    base.alpha_composite(layer, xy)


def text(draw: ImageDraw.ImageDraw, xy: Tuple[int, int], value: str, font_obj, fill=INK) -> None:
    draw.text(xy, value, font=font_obj, fill=fill)


def centered_text(draw: ImageDraw.ImageDraw, box: Tuple[int, int, int, int], value: str, font_obj, fill=INK) -> None:
    bbox = draw.textbbox((0, 0), value, font=font_obj)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    x = box[0] + (box[2] - box[0] - tw) // 2
    y = box[1] + (box[3] - box[1] - th) // 2
    draw.text((x, y), value, font=font_obj, fill=fill)


def draw_cursor(draw: ImageDraw.ImageDraw, x: int, y: int, scale: float = 1.0, fill=PANEL, outline=BLUE_DARK) -> None:
    pts = [
        (x, y),
        (x + int(13 * scale), y + int(43 * scale)),
        (x + int(23 * scale), y + int(30 * scale)),
        (x + int(37 * scale), y + int(56 * scale)),
        (x + int(47 * scale), y + int(51 * scale)),
        (x + int(33 * scale), y + int(25 * scale)),
        (x + int(50 * scale), y + int(25 * scale)),
    ]
    draw.polygon(pts, fill=fill, outline=outline)
    draw.line(pts + [pts[0]], fill=outline, width=max(1, int(2 * scale)))


def make_icon(size: int) -> Image.Image:
    scale = size / 128
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    pad = int(16 * scale)
    x0, y0, x1, y1 = pad, pad, size - pad, size - pad
    r = int(24 * scale)
    d.rounded_rectangle((x0, y0, x1, y1), radius=r, fill=BLUE)
    d.rounded_rectangle((x0 + int(7 * scale), y0 + int(7 * scale), x1 - int(7 * scale), y1 - int(7 * scale)), radius=int(17 * scale), outline=(92, 197, 255), width=max(1, int(3 * scale)))

    win = (
        x0 + int(17 * scale),
        y0 + int(25 * scale),
        x1 - int(20 * scale),
        y1 - int(24 * scale),
    )
    d.rounded_rectangle(win, radius=int(8 * scale), fill=(239, 248, 255), outline=(255, 255, 255), width=max(1, int(3 * scale)))
    d.line((win[0], win[1] + int(16 * scale), win[2], win[1] + int(16 * scale)), fill=(161, 192, 232), width=max(1, int(2 * scale)))
    for i, c in enumerate([(20, 184, 166), (34, 197, 94), (255, 255, 255)]):
        cx = win[0] + int((10 + i * 10) * scale)
        cy = win[1] + int(8 * scale)
        d.ellipse((cx - int(3 * scale), cy - int(3 * scale), cx + int(3 * scale), cy + int(3 * scale)), fill=c)

    d.rounded_rectangle(
        (win[0] + int(12 * scale), win[1] + int(28 * scale), win[2] - int(12 * scale), win[1] + int(36 * scale)),
        radius=int(4 * scale),
        fill=(191, 219, 254),
    )
    d.rounded_rectangle(
        (win[0] + int(12 * scale), win[1] + int(43 * scale), win[2] - int(27 * scale), win[1] + int(51 * scale)),
        radius=int(4 * scale),
        fill=(153, 246, 228),
    )
    draw_cursor(d, x0 + int(55 * scale), y0 + int(53 * scale), scale=scale * 0.62)
    return img


def draw_browser(draw: ImageDraw.ImageDraw, box: Tuple[int, int, int, int], title: str = "Open Browser Operator") -> None:
    x0, y0, x1, y1 = box
    draw.rounded_rectangle(box, radius=18, fill=PANEL, outline=LINE, width=2)
    draw.rectangle((x0, y0 + 62, x1, y0 + 64), fill=LINE)
    for i, c in enumerate([(255, 95, 87), (255, 189, 46), (40, 201, 64)]):
        draw.ellipse((x0 + 24 + i * 24, y0 + 24, x0 + 38 + i * 24, y0 + 38), fill=c)
    draw.rounded_rectangle((x0 + 120, y0 + 20, x1 - 24, y0 + 42), radius=10, fill=(244, 248, 252))
    draw.text((x0 + 138, y0 + 18), title, font=font(FONT_SEMIBOLD, 18), fill=MUTED)


def draw_terminal(draw: ImageDraw.ImageDraw, box: Tuple[int, int, int, int]) -> None:
    x0, y0, x1, y1 = box
    draw.rounded_rectangle(box, radius=16, fill=(14, 24, 42), outline=(37, 62, 92), width=2)
    draw.text((x0 + 28, y0 + 26), "$ npx @agenthand/obo", font=font(FONT_SEMIBOLD, 26), fill=(212, 255, 236))
    draw.text((x0 + 28, y0 + 70), "[OBO] Server listening on 127.0.0.1:3333", font=font(FONT_REGULAR, 20), fill=(160, 180, 205))
    draw.text((x0 + 28, y0 + 108), "$ obo new https://example.com --group Research", font=font(FONT_REGULAR, 20), fill=(160, 220, 255))


def draw_popup(draw: ImageDraw.ImageDraw, box: Tuple[int, int, int, int]) -> None:
    x0, y0, x1, y1 = box
    draw.rounded_rectangle(box, radius=14, fill=PANEL, outline=LINE, width=2)
    draw.text((x0 + 22, y0 + 20), "Open Browser Operator", font=font(FONT_SEMIBOLD, 21), fill=INK)
    draw.ellipse((x1 - 76, y0 + 27, x1 - 60, y0 + 43), fill=GREEN)
    draw.text((x1 - 54, y0 + 20), "Connected", font=font(FONT_REGULAR, 18), fill=MUTED)
    draw.line((x0 + 20, y0 + 64, x1 - 20, y0 + 64), fill=LINE, width=2)
    draw.text((x0 + 22, y0 + 88), "Ready", font=font(FONT_SEMIBOLD, 24), fill=BLUE)
    draw.text((x0 + 22, y0 + 126), "AI agents can now control your browser.", font=font(FONT_REGULAR, 18), fill=MUTED)
    draw.rounded_rectangle((x0 + 22, y1 - 70, x0 + 104, y1 - 32), radius=8, fill=(244, 248, 252), outline=LINE)
    draw.text((x0 + 42, y1 - 63), "Pause", font=font(FONT_REGULAR, 17), fill=INK)
    draw.rounded_rectangle((x0 + 118, y1 - 70, x0 + 225, y1 - 32), radius=8, fill=(244, 248, 252), outline=LINE)
    draw.text((x0 + 139, y1 - 63), "Reconnect", font=font(FONT_REGULAR, 17), fill=INK)


def draw_group_card(draw: ImageDraw.ImageDraw, box: Tuple[int, int, int, int], title: str) -> None:
    x0, y0, x1, y1 = box
    draw.rounded_rectangle(box, radius=18, fill=PANEL, outline=LINE, width=2)
    draw.rounded_rectangle((x0 + 24, y0 + 24, x1 - 24, y0 + 74), radius=16, fill=(219, 234, 254))
    draw.text((x0 + 44, y0 + 34), title, font=font(FONT_SEMIBOLD, 24), fill=BLUE_DARK)
    for i, label in enumerate(["Research", "Docs", "Dashboard"]):
        yy = y0 + 100 + i * 58
        draw.rounded_rectangle((x0 + 30, yy, x1 - 30, yy + 38), radius=10, fill=(248, 251, 255), outline=LINE)
        draw.text((x0 + 50, yy + 8), label, font=font(FONT_REGULAR, 18), fill=MUTED)


def save_icon_set() -> None:
    ICONS_DIR.mkdir(parents=True, exist_ok=True)
    for size in (16, 48, 128):
        make_icon(size).save(ICONS_DIR / f"icon{size}.png")


def make_small_promo() -> None:
    w, h = 440, 280
    img = gradient((w, h), (21, 95, 190), (20, 184, 166)).convert("RGBA")
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 34, 412, 246), radius=28, fill=(255, 255, 255, 230), outline=(255, 255, 255, 110), width=2)
    icon = make_icon(112)
    img.alpha_composite(icon, (56, 84))
    d.text((190, 78), "Open Browser", font=font(FONT_BOLD, 28), fill=INK)
    d.text((190, 114), "Operator", font=font(FONT_BOLD, 38), fill=BLUE_DARK)
    d.text((192, 169), "Your real browser,", font=font(FONT_SEMIBOLD, 17), fill=MUTED)
    d.text((192, 193), "agent-ready.", font=font(FONT_SEMIBOLD, 17), fill=MUTED)
    d.rounded_rectangle((192, 221, 336, 244), radius=11, fill=(219, 234, 254))
    d.text((209, 224), "local by default", font=font(FONT_SEMIBOLD, 13), fill=BLUE_DARK)
    img.convert("RGB").save(STORE_DIR / "promo-small-440x280.png")


def make_marquee() -> None:
    w, h = 1400, 560
    img = gradient((w, h), (239, 246, 255), (209, 250, 244)).convert("RGBA")
    d = ImageDraw.Draw(img)
    d.ellipse((1010, -130, 1530, 390), fill=(20, 184, 166, 48))
    d.ellipse((-160, 310, 360, 830), fill=(31, 111, 235, 42))
    d.text((88, 94), "Open Browser Operator", font=font(FONT_BOLD, 58), fill=INK)
    d.text((92, 176), "Let AI use the browser you already use.", font=font(FONT_SEMIBOLD, 34), fill=BLUE_DARK)
    d.text((94, 236), "No special browser. No cookie copying.", font=font(FONT_REGULAR, 26), fill=MUTED)
    d.text((94, 275), "Just your real Chrome session.", font=font(FONT_REGULAR, 26), fill=MUTED)
    draw_terminal(d, (92, 340, 690, 510))

    draw_browser(d, (775, 70, 1290, 430), "https://example.com")
    d.rounded_rectangle((820, 165, 1200, 206), radius=12, fill=(219, 234, 254))
    d.rounded_rectangle((820, 230, 1130, 272), radius=12, fill=(204, 251, 241))
    d.rounded_rectangle((820, 296, 1245, 338), radius=12, fill=(238, 242, 255))
    draw_cursor(d, 1165, 320, scale=1.25)
    d.rounded_rectangle((850, 454, 1212, 510), radius=20, fill=(255, 255, 255, 180), outline=LINE)
    d.text((882, 468), "OBO: Market Research", font=font(FONT_SEMIBOLD, 24), fill=BLUE_DARK)
    img.convert("RGB").save(STORE_DIR / "promo-marquee-1400x560.png")


def make_screenshot() -> None:
    w, h = 1280, 800
    img = gradient((w, h), (248, 251, 255), (236, 253, 245)).convert("RGBA")
    d = ImageDraw.Draw(img)
    d.text((72, 54), "Control your real browser from the command line", font=font(FONT_BOLD, 46), fill=INK)
    d.text((76, 118), "Logged-in sessions, extensions, and local workflows stay exactly where they are.", font=font(FONT_REGULAR, 25), fill=MUTED)

    draw_browser(d, (70, 190, 770, 680), "https://mail.google.com")
    d.rounded_rectangle((118, 300, 642, 344), radius=12, fill=(219, 234, 254))
    d.rounded_rectangle((118, 376, 570, 420), radius=12, fill=(204, 251, 241))
    d.rounded_rectangle((118, 452, 688, 496), radius=12, fill=(238, 242, 255))
    d.rounded_rectangle((118, 528, 520, 572), radius=12, fill=(239, 246, 255))
    draw_cursor(d, 632, 500, scale=1.25)

    draw_popup(d, (830, 190, 1192, 420))
    draw_group_card(d, (830, 460, 1192, 680), "OBO: Inbox Review")
    draw_terminal(d, (130, 610, 800, 760))
    img.convert("RGB").save(STORE_DIR / "screenshot-main-1280x800.png")


def main() -> None:
    STORE_DIR.mkdir(parents=True, exist_ok=True)
    save_icon_set()
    make_small_promo()
    make_marquee()
    make_screenshot()


if __name__ == "__main__":
    main()
