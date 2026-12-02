"""Предпросмотр экранов щитов без игры: поле машины (textures/gui/panel/<id>.png), латунная табличка, приборы, лампы,
кнопки, табло, шкалы, стекла и слоты из спрайтов textures/gui/sprites/panel, как их кладёт PanelScreen/PanelArt, и
подписи шрифтом Minecraft (английские, кириллицы в предпросмотре нет). Показания условные: стрелки на 60 %, первая
лампа горит. Для проверки фонов из art/tools/gui_fields.py пачкой, окончательная проверка — /pcgui shots в игре.

    python art/tools/gui_preview.py <repo> <out.png> [id ...]      без id — лист всех щитов
"""
import io
import json
import math
import sys
import zipfile
from pathlib import Path

from PIL import Image, ImageDraw

SC = 2
SPRITES = "pc-mod/src/main/resources/assets/promptcritical/textures/gui/sprites/panel"
FIELDS = "pc-mod/src/main/resources/assets/promptcritical/textures/gui/panel"


class Font:
    def __init__(self, root):
        jar = sorted((root / "pc-mod/build/moddev/artifacts").glob("neoforge-*-client-extra*.jar"))[0]
        with zipfile.ZipFile(jar) as z:
            self.img = Image.open(io.BytesIO(z.read("assets/minecraft/textures/font/ascii.png"))).convert("RGBA")
        self.w = {}
        for o in range(256):
            gx, gy, w = (o % 16) * 8, (o // 16) * 8, 0
            for x in range(8):
                if any(self.img.getpixel((gx + x, gy + y))[3] for y in range(8)):
                    w = x + 1
            self.w[chr(o)] = w + 1
        self.w[" "] = 4

    def width(self, s):
        return sum(self.w.get(c, 6) for c in s)

    def draw(self, im, s, x, y, col, k=1.0, room=None):
        tw = self.width(s)
        if room is not None and tw > room > 0:
            k *= room / tw
        f = SC * k
        for c in s:
            o = ord(c)
            if c != " " and o < 256:
                g = self.img.crop(((o % 16) * 8, (o // 16) * 8, (o % 16) * 8 + 8, (o // 16) * 8 + 8))
                n = max(1, round(8 * f))
                g = g.resize((n, n), Image.NEAREST)
                im.paste(Image.new("RGBA", (n, n), col + (255,)), (round(x * SC), round(y * SC)), g)
            x += self.w.get(c, 6) * k


class Sprites:
    def __init__(self, root):
        self.dir = root / SPRITES

    def get(self, name, w, h):
        im = Image.open(self.dir / f"{name}.png").convert("RGBA")
        meta = self.dir / f"{name}.png.mcmeta"
        if not meta.exists():
            return im.resize((w * SC, h * SC), Image.LANCZOS)
        sc = json.loads(meta.read_text())["gui"]["scaling"]
        b = sc["border"]
        l, t, r, bo = (b, b, b, b) if isinstance(b, int) else (b["left"], b["top"], b["right"], b["bottom"])
        f = im.width / sc["width"]
        res = Image.new("RGBA", (w * SC, h * SC))
        sx = [0, l * f, im.width - r * f, im.width]
        dx = [0, l * SC, (w - r) * SC, w * SC]
        sy = [0, t * f, im.height - bo * f, im.height]
        dy = [0, t * SC, (h - bo) * SC, h * SC]
        for i in range(3):
            for j in range(3):
                piece = im.crop((round(sx[i]), round(sy[j]), round(sx[i + 1]), round(sy[j + 1])))
                pw, ph = piece.size
                for yy in range(round(dy[j]), round(dy[j + 1]), max(1, ph)):
                    for xx in range(round(dx[i]), round(dx[i + 1]), max(1, pw)):
                        res.paste(piece.crop((0, 0, min(pw, round(dx[i + 1]) - xx), min(ph, round(dy[j + 1]) - yy))), (xx, yy))
        return res


def needle(im, cx, cy, ln, tail, deg):
    a = math.radians(deg)
    ux, uy = math.sin(a), -math.cos(a)
    px, py = -uy, ux
    for o, col in ((0.8, (0, 0, 0, 80)), (0, (28, 28, 28, 255))):
        pts = [(cx + o + ux * ln, cy + o + uy * ln), (cx + o + px, cy + o + py), (cx + o - ux * tail + px * 1.5, cy + o - uy * tail + py * 1.5),
               (cx + o - ux * tail - px * 1.5, cy + o - uy * tail - py * 1.5), (cx + o - px, cy + o - py)]
        ov = Image.new("RGBA", im.size, (0, 0, 0, 0))
        ImageDraw.Draw(ov).polygon([(x * SC, y * SC) for x, y in pts], fill=col)
        im.alpha_composite(ov)


def screen(root, ident, lay, font, sp):
    W, H = lay["w"], lay["h"]
    im = Image.new("RGBA", (W * SC, H * SC), (0, 0, 0, 255))
    field = root / FIELDS / f"{ident}.png"
    if field.exists():
        im.alpha_composite(Image.open(field).convert("RGBA").resize((W * SC, H * SC), Image.LANCZOS))
    else:
        im.alpha_composite(sp.get("background", W, H))

    def put(s, x, y):
        im.alpha_composite(s, (round(x * SC), round(y * SC)))

    def paint(s, x, y, room=None):
        font.draw(im, s, x + 1, y + 1, (0x27, 0x30, 0x2C), room=room)
        font.draw(im, s, x, y, (0xE8, 0xE3, 0xD0), room=room)

    title = ident.replace("_", " ").capitalize()
    pw = font.width(title) + 16
    put(sp.get("plate", pw, 14), W // 2 - pw // 2, 5)
    font.draw(im, title, W // 2 - font.width(title) // 2, 8, (0x2A, 0x1E, 0x08))
    lit = False
    for e in lay["elements"]:
        k, x, y, lab = e["k"], e["x"], e["y"], e.get("en", "")
        if k in ("dial", "scope"):
            s = e["size"]
            put(sp.get("dial_large" if s == 64 else "dial_medium", s, s), x, y)
            cx, cy = x + s / 2, y + s / 2
            if k == "dial":
                kk, lr = (0.75, 18) if s == 64 else (0.6, 12.5)
                for fr, t in ((0, "0"), (0.5, "50"), (1, "100")):
                    a = math.radians(-135 + 270 * fr)
                    font.draw(im, t, cx + lr * math.sin(a) - font.width(t) * kk / 2, cy - lr * math.cos(a) - 4 * kk, (0x1C,) * 3, kk)
            needle(im, cx, cy, (27.4 if s == 64 else 19.2) - 2, 7 if s == 64 else 5, -135 + 270 * 0.6)
            put(sp.get("hub", 6, 6), cx - 3, cy - 3)
            paint(lab, cx - min(font.width(lab), s + 20) / 2, y + s + 2, s + 20)
        elif k == "lamp":
            put(sp.get(f"lamp_{'green_on' if not lit else 'red_off'}", 14, 14), x, y)
            lit = True
            paint(lab, x + 16, y + 3)
        elif k == "button":
            put(sp.get("button", e["w"], 16), x, y)
            font.draw(im, lab, x + (e["w"] - min(font.width(lab), e["w"] - 4)) / 2, y + 4, (0xE8, 0xE3, 0xD0), room=e["w"] - 4)
        elif k == "readout":
            put(sp.get("window", e["w"], 13), x, y)
            font.draw(im, "0.00", x + 4, y + 3, (0xE8, 0xDF, 0xC4))
        elif k == "bar":
            paint(lab, x, y - 10, e["w"])
            put(sp.get("track", e["w"], 8), x, y)
            ImageDraw.Draw(im).rectangle([(x + 1) * SC, (y + 1) * SC, (x + 1 + (e["w"] - 2) * 0.6) * SC, (y + 7) * SC - 1], fill=(60, 160, 90))
        elif k == "glass":
            put(sp.get("glass", 12, e["h"]), x, y)
            ImageDraw.Draw(im).rectangle([(x + 3) * SC, (y + 5 + (e["h"] - 10) * 0.4) * SC, (x + 9) * SC - 1, (y + e["h"] - 5) * SC], fill=(63, 120, 184))
            paint(lab, x + 6 - font.width(lab) / 2, y + e["h"] + 2)
        elif k == "caption":
            paint(lab, x, y)
        elif k in ("plot", "trace", "indicator", "firebox", "utube", "text"):
            w, h = e.get("w", 40), e.get("h", 16)
            ImageDraw.Draw(im).rectangle([x * SC, y * SC, (x + w) * SC - 1, (y + h) * SC - 1], fill=(30, 36, 34), outline=(90, 90, 90))
    for s in lay.get("slots", []):
        put(sp.get("slot_output" if s.get("output") else "slot", 18, 18), s["x"] - 1, s["y"] - 1)
    return im


def main():
    root = Path(sys.argv[1]).resolve()
    out, ids = sys.argv[2], sys.argv[3:]
    layouts = json.loads((root / "art/gui/layouts.json").read_text(encoding="utf-8"))
    ids = ids or list(layouts)
    font, sp = Font(root), Sprites(root)
    shots = [(i, screen(root, i, layouts[i], font, sp)) for i in ids]
    if len(shots) == 1:
        shots[0][1].convert("RGB").save(out)
        return
    cols = 3 if len(shots) > 4 else 2
    cw = max(s.width for _, s in shots) + 12
    rows = [shots[i:i + cols] for i in range(0, len(shots), cols)]
    hs = [max(s.height for _, s in r) + 26 for r in rows]
    sheet = Image.new("RGB", (cw * cols, sum(hs)), (40, 40, 40))
    d = ImageDraw.Draw(sheet)
    y = 0
    for r, h in zip(rows, hs):
        for c, (i, s) in enumerate(r):
            d.text((c * cw + 4, y + 4), i, fill=(230, 230, 230))
            sheet.paste(s.convert("RGB"), (c * cw + 4, y + 20))
        y += h
    sheet.save(out)


if __name__ == "__main__":
    main()
