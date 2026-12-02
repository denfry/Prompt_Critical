"""Спрайты местного щита (GUI машин) вдвое детальнее GUI, по настоящим приборам: щитовой манометр (чёрный корпус,
хромированный обод, белая эмалевая шкала с чёрной печатью, выпуклое стекло), арматура сигнальной лампы (рифлёное
хромированное кольцо, ступенчатая линза), бакелитовая кнопка в стальной рамке, табло в хромированной рамке, штампованный
лоток слота, латунная табличка, водомерное стекло в латунных головках, крашеная рама щита и отсек инвентаря.

Каждый спрайт рисуется с 8-кратной передискретизацией и уменьшается; .mcmeta хранит логический размер (nine_slice
нормирует UV по нему), поэтому игра рисует спрайт в прежнем размере вдвое большим числом пикселей. Детерминирован.

    python art/tools/gui_panel.py <repo>
"""
import json
import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve() / "pc-mod/src/main/resources/assets/promptcritical/textures/gui/sprites/panel"
S = 2          # texture pixels per GUI pixel
K = 8          # oversampling while drawing
INK = (20, 20, 22)


def canvas(w, h):
    return Image.new("RGBA", (w * S * K, h * S * K), (0, 0, 0, 0))


def save(img, name, w, h, nine=None):
    OUT.mkdir(parents=True, exist_ok=True)
    img = img.resize((w * S, h * S), Image.LANCZOS)
    img.save(OUT / f"{name}.png")
    meta = OUT / f"{name}.png.mcmeta"
    if nine is not None:
        border = nine if isinstance(nine, int) else dict(zip(("left", "top", "right", "bottom"), nine))
        meta.write_text(json.dumps({"gui": {"scaling": {"type": "nine_slice", "width": w, "height": h, "border": border}}}, indent=2) + "\n")
    elif meta.exists():
        meta.unlink()


def P(v):
    """GUI px -> oversampled canvas px."""
    return v * S * K


def disc(d, cx, cy, r, fill):
    d.ellipse([P(cx - r), P(cy - r), P(cx + r), P(cy + r)], fill=fill)


def radial(img, cx, cy, r0, r1, c_tl, c_br, steps=48):
    """Ring from r0 to r1 shaded by direction: light top-left (c_tl) to dark bottom-right (c_br) - a turned bezel."""
    d = ImageDraw.Draw(img)
    for i in range(360):
        a = math.radians(i)
        t = (1 + math.cos(a - math.radians(225))) / 2      # 1 facing the light (top-left)
        col = tuple(int(c_br[j] + (c_tl[j] - c_br[j]) * t) for j in range(3)) + (255,)
        d.pieslice([P(cx - r1), P(cy - r1), P(cx + r1), P(cy + r1)], i - 90, i - 89 + 0.6, fill=col)
    disc(d, cx, cy, r0, (0, 0, 0, 0))


def gauge(size, name, majors, minors_per):
    img = canvas(size, size)
    c, r = size / 2, size / 2 - 0.2
    d = ImageDraw.Draw(img)
    # shadow of the case on the panel, the black case, the chromed bezel ring
    sh = canvas(size, size)
    disc(ImageDraw.Draw(sh), c + 0.8, c + 1.0, r - 0.4, (0, 0, 0, 120))
    img = Image.alpha_composite(img, sh.filter(ImageFilter.GaussianBlur(P(0.6))))
    d = ImageDraw.Draw(img)
    disc(d, c, c, r, (16, 16, 18, 255))
    ring = canvas(size, size)
    radial(ring, c, c, r - 2.6, r - 0.5, (236, 238, 240), (70, 72, 78))
    img = Image.alpha_composite(img, ring)
    d = ImageDraw.Draw(img)
    disc(d, c, c, r - 2.6, (40, 40, 44, 255))
    face = r - 3.0
    # white enamel face, the bezel's shadow falling on its top-left edge
    disc(d, c, c, face, (244, 242, 234, 255))
    shade = canvas(size, size)
    sd = ImageDraw.Draw(shade)
    sd.ellipse([P(c - face), P(c - face), P(c + face), P(c + face)], outline=(0, 0, 0, 90), width=int(P(0.9)))
    disc(sd, c + 0.7, c + 0.7, face - 0.2, (0, 0, 0, 0))
    img = Image.alpha_composite(img, shade.filter(ImageFilter.GaussianBlur(P(0.5))))
    d = ImageDraw.Draw(img)
    # printed scale: arc, majors with minors between, over 270 degrees
    arc_r = face - 1.6
    d.arc([P(c - arc_r), P(c - arc_r), P(c + arc_r), P(c + arc_r)], 135, 405, fill=INK + (255,), width=int(P(0.32)))
    n = majors * minors_per
    for i in range(n + 1):
        a = math.radians(-135 + 270 * i / n)
        major = i % minors_per == 0
        half = (minors_per % 2 == 0) and i % (minors_per // 2) == 0 and not major
        ln = 3.2 if major else 2.2 if half else 1.5
        wd = 0.6 if major else 0.42
        x0, y0 = c + arc_r * math.sin(a), c - arc_r * math.cos(a)
        x1, y1 = c + (arc_r - ln) * math.sin(a), c - (arc_r - ln) * math.cos(a)
        d.line([P(x0), P(y0), P(x1), P(y1)], fill=INK + (255,), width=int(P(wd)))
    # accuracy class in a small circle at the bottom, as printed on Soviet gauges ("1,5")
    mx, my = c - face * 0.5, c - face * 0.08
    disc(d, mx, my, 1.5, INK + (255,))
    disc(d, mx, my, 1.15, (244, 242, 234, 255))
    d.line([P(mx - 0.5), P(my), P(mx + 0.6), P(my)], fill=INK + (255,), width=int(P(0.3)))
    # convex glass: a soft crescent of light at the top left and a thin streak at the bottom right
    gl = canvas(size, size)
    gd = ImageDraw.Draw(gl)
    gd.pieslice([P(c - face + 0.8), P(c - face + 0.8), P(c + face - 0.8), P(c + face - 0.8)], 190, 260, fill=(255, 255, 255, 60))
    disc(gd, c + 1.6, c + 1.6, face - 1.2, (0, 0, 0, 0))
    gd.arc([P(c - face + 1.2), P(c - face + 1.2), P(c + face - 1.2), P(c + face - 1.2)], 20, 70, fill=(255, 255, 255, 70), width=int(P(0.4)))
    img = Image.alpha_composite(img, gl.filter(ImageFilter.GaussianBlur(P(0.35))))
    save(img, name, size, size)


def hub():
    img = canvas(6, 6)
    d = ImageDraw.Draw(img)
    disc(d, 3, 3, 2.8, (14, 14, 16, 255))
    disc(d, 2.8, 2.8, 2.1, (46, 46, 50, 255))
    disc(d, 3, 3, 1.3, (150, 152, 156, 255))
    disc(d, 2.7, 2.7, 0.6, (230, 232, 236, 255))
    save(img, "hub", 6, 6)


LAMPS = {"green": (60, 210, 90), "red": (236, 52, 40), "amber": (250, 170, 34), "white": (246, 242, 226)}


def lamp(color, rgb, on):
    """Signal fitting: knurled chromed ring, a faceted lens (concentric steps and radial facets), lit or dark."""
    s, c = 14, 7
    img = canvas(s, s)
    if on:
        halo = canvas(s, s)
        disc(ImageDraw.Draw(halo), c, c, 6.8, rgb + (110,))
        img = Image.alpha_composite(img, halo.filter(ImageFilter.GaussianBlur(P(1.2))))
    d = ImageDraw.Draw(img)
    disc(d, c, c, 5.6, (12, 12, 14, 255))
    ring = canvas(s, s)
    radial(ring, c, c, 3.7, 5.3, (226, 228, 232), (64, 66, 72))
    rd = ImageDraw.Draw(ring)
    for i in range(0, 360, 15):                                     # knurl
        a = math.radians(i)
        rd.line([P(c + 4.0 * math.cos(a)), P(c + 4.0 * math.sin(a)), P(c + 5.2 * math.cos(a)), P(c + 5.2 * math.sin(a))],
                fill=(0, 0, 0, 70), width=int(P(0.3)))
    img = Image.alpha_composite(img, ring)
    d = ImageDraw.Draw(img)
    base = rgb if on else tuple(int(v * 0.28) for v in rgb)
    disc(d, c, c, 3.7, tuple(int(v * 0.7) for v in base) + (255,))
    for k, rr in enumerate((3.3, 2.6, 1.9, 1.2)):                   # stepped lens
        t = (k + 1) / 4
        col = tuple(min(255, int(v * (0.85 + 0.3 * t) + (60 * t if on else 0))) for v in base)
        disc(d, c - 0.15 * k, c - 0.15 * k, rr, col + (255,))
    fac = canvas(s, s)
    fd = ImageDraw.Draw(fac)
    for i in range(0, 360, 30):
        a = math.radians(i)
        fd.line([P(c), P(c), P(c + 3.6 * math.cos(a)), P(c + 3.6 * math.sin(a))], fill=(0, 0, 0, 40), width=int(P(0.25)))
    disc(fd, c - 1.3, c - 1.4, 0.9, (255, 255, 255, 190 if on else 110))
    img = Image.alpha_composite(img, fac)
    save(img, f"lamp_{color}_{'on' if on else 'off'}", s, s)


def button(name, face_top, face_bot, rim, pressed=False):
    """Bakelite push-button in a steel bezel; nine-slice border 3."""
    w = h = 20
    img = canvas(w, h)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, P(w) - 1, P(h) - 1], radius=P(1.2), fill=(14, 14, 16, 255))
    d.rounded_rectangle([P(0.5), P(0.5), P(w - 0.5), P(h - 0.5)], radius=P(1.0), fill=rim + (255,))
    d.rounded_rectangle([P(1.2), P(1.2), P(w - 1.2), P(h - 1.2)], radius=P(0.8), fill=(10, 10, 12, 255))
    off = 0.4 if pressed else 0
    for i in range(int(P(h - 3.2))):
        t = i / P(h - 3.2)
        col = tuple(int(face_top[j] + (face_bot[j] - face_top[j]) * t) for j in range(3))
        d.line([P(1.8 + off), P(1.8 + off) + i, P(w - 1.8 + off), P(1.8 + off) + i], fill=col + (255,))
    if not pressed:
        d.line([P(2), P(2), P(w - 2), P(2)], fill=(255, 255, 255, 60), width=int(P(0.4)))
    save(img, name, w, h, 3)


def window():
    w, h = 16, 12
    img = canvas(w, h)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, P(w), P(h)], fill=(20, 20, 22, 255))
    for i in range(int(P(1.4))):                     # chrome frame: light top/left, dark bottom/right
        t = i / P(1.4)
        d.line([i, i, P(w) - i, i], fill=(int(210 - 60 * t), int(212 - 60 * t), int(216 - 60 * t), 255))
        d.line([i, i, i, P(h) - i], fill=(int(190 - 60 * t), int(192 - 60 * t), int(196 - 60 * t), 255))
        d.line([i, P(h) - 1 - i, P(w) - i, P(h) - 1 - i], fill=(80, 82, 88, 255))
        d.line([P(w) - 1 - i, i, P(w) - 1 - i, P(h) - i], fill=(90, 92, 98, 255))
    d.rectangle([P(1.6), P(1.6), P(w - 1.6), P(h - 1.6)], fill=(8, 12, 10, 255))
    d.line([P(1.8), P(2.2), P(w - 1.8), P(2.2)], fill=(255, 255, 255, 40), width=int(P(0.5)))
    save(img, "window", w, h, 3)


def slot(name, output):
    s = 18
    img = canvas(s, s)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, P(s), P(s)], fill=(54, 58, 60, 255))
    d.rectangle([P(0.8), P(0.8), P(s - 0.8), P(s - 0.8)], fill=(30, 33, 34, 255))
    d.line([P(0.8), P(0.8), P(s - 0.8), P(0.8)], fill=(10, 11, 12, 255), width=int(P(0.7)))
    d.line([P(0.8), P(0.8), P(0.8), P(s - 0.8)], fill=(10, 11, 12, 255), width=int(P(0.7)))
    d.line([P(0.4), P(s - 0.4), P(s), P(s - 0.4)], fill=(170, 176, 178, 255), width=int(P(0.6)))
    d.line([P(s - 0.4), P(0.4), P(s - 0.4), P(s)], fill=(150, 156, 158, 255), width=int(P(0.6)))
    if output:
        for x, y in ((1.6, 1.6), (s - 1.6, 1.6), (1.6, s - 1.6), (s - 1.6, s - 1.6)):
            disc(d, x, y, 0.8, (200, 164, 84, 255))
    save(img, name, s, s)


def plate():
    """Engraved brass nameplate: brushed along its length, chamfered edge, two countersunk screws."""
    w, h = 24, 16
    img = canvas(w, h)
    d = ImageDraw.Draw(img)
    rnd = random.Random(3)
    d.rectangle([0, 0, P(w), P(h)], fill=(70, 50, 18, 255))
    for y in range(int(P(0.6)), int(P(h - 0.6))):
        t = y / P(h)
        v = 1 + (rnd.random() - 0.5) * 0.06
        col = (int((214 - 50 * t) * v), int((178 - 46 * t) * v), int((96 - 30 * t) * v), 255)
        d.line([P(0.6), y, P(w - 0.6), y], fill=col)
    d.line([P(0.6), P(0.8), P(w - 0.6), P(0.8)], fill=(250, 226, 150, 255), width=int(P(0.4)))
    for x in (2.6, w - 2.6):
        disc(d, x, h / 2, 1.3, (120, 92, 40, 255))
        disc(d, x - 0.2, h / 2 - 0.2, 1.0, (210, 176, 96, 255))
        d.line([P(x - 0.9), P(h / 2), P(x + 0.9), P(h / 2)], fill=(80, 58, 22, 255), width=int(P(0.35)))
    save(img, "plate", w, h, (6, 3, 6, 3))


def track():
    w, h = 16, 8
    img = canvas(w, h)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, P(w), P(h)], fill=(12, 14, 14, 255))
    d.line([0, P(0.4), P(w), P(0.4)], fill=(4, 4, 5, 255), width=int(P(0.8)))
    d.line([0, P(h - 0.4), P(w), P(h - 0.4)], fill=(170, 174, 176, 255), width=int(P(0.8)))
    save(img, "track", w, h, 2)


def tileable(w, h, period, seed, amp):
    """Smooth noise repeating every `period` GUI px (the tiled centre of a nine-slice must not show seams)."""
    rnd = random.Random(seed)
    waves = [(rnd.randint(1, 4), rnd.randint(1, 4), rnd.uniform(0, 6.3), rnd.uniform(0.3, 1)) for _ in range(9)]
    def f(x, y):
        return amp * sum(a * math.sin(2 * math.pi * (i * x + j * y) / period + p) for i, j, p, a in waves) / 4
    return f


def background():
    """Panel frame: pebble-grey stove enamel on steel with a fine orange peel, a folded edge lit from the top left and
    four slotted screws in the corners. 32 GUI px, nine-slice border 7; the centre (18 px) tiles seamlessly."""
    s, b = 32, 7
    img = Image.new("RGBA", (s * S, s * S))
    px = img.load()
    rnd = random.Random(7)
    peel = tileable(s, s, s - 2 * b, 7, 2.6)
    base = (150, 148, 136)
    for y in range(s * S):
        for x in range(s * S):
            gx, gy = (x / S - b) % (s - 2 * b), (y / S - b) % (s - 2 * b)
            v = peel(gx, gy) + rnd.uniform(-1.4, 1.4)
            px[x, y] = tuple(max(0, min(255, int(c + v))) for c in base) + (255,)
    d = ImageDraw.Draw(img)
    W = s * S - 1
    d.rectangle([0, 0, W, W], outline=(26, 26, 24, 255), width=S)
    d.line([S, S, W - S, S], fill=(206, 204, 192, 255), width=S)
    d.line([S, S, S, W - S], fill=(194, 192, 180, 255), width=S)
    d.line([S, W - S, W - S, W - S], fill=(88, 86, 78, 255), width=S)
    d.line([W - S, S, W - S, W - S], fill=(96, 94, 86, 255), width=S)
    d.line([2 * S, 3 * S, W - 2 * S, 3 * S], fill=(132, 130, 120, 255), width=1)
    small = canvas(s, s)
    sd = ImageDraw.Draw(small)
    for x, y in ((3.6, 3.6), (s - 3.6, 3.6), (3.6, s - 3.6), (s - 3.6, s - 3.6)):
        disc(sd, x + 0.3, y + 0.4, 1.6, (0, 0, 0, 90))
        disc(sd, x, y, 1.5, (96, 98, 100, 255))
        disc(sd, x - 0.15, y - 0.15, 1.2, (196, 198, 200, 255))
        a = rnd.uniform(0, math.pi)
        sd.line([P(x - 1.1 * math.cos(a)), P(y - 1.1 * math.sin(a)), P(x + 1.1 * math.cos(a)), P(y + 1.1 * math.sin(a))],
                fill=(52, 54, 56, 255), width=int(P(0.4)))
    img = Image.alpha_composite(img, small.resize((s * S, s * S), Image.LANCZOS))
    img.save(OUT / "background.png")
    (OUT / "background.png.mcmeta").write_text(json.dumps({"gui": {"scaling": {"type": "nine_slice", "width": s, "height": s, "border": b}}}, indent=2) + "\n")


def inset():
    """Recessed tray of the inventory: dark grey steel, the step lit on its lower and right lips. Nine-slice 3."""
    s = 16
    img = canvas(s, s)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, P(s), P(s)], fill=(38, 40, 40, 255))
    d.rectangle([P(0.6), P(0.6), P(s), P(s)], fill=(60, 62, 62, 255))
    d.rectangle([P(1.2), P(1.2), P(s - 0.7), P(s - 0.7)], fill=(50, 52, 52, 255))
    d.line([0, P(s - 0.4), P(s), P(s - 0.4)], fill=(196, 194, 182, 255), width=int(P(0.8)))
    d.line([P(s - 0.4), 0, P(s - 0.4), P(s)], fill=(180, 178, 168, 255), width=int(P(0.8)))
    save(img, "inset", s, s, 3)


def glass():
    """Water gauge glass: a reflex glass between two brass heads (gland nuts), the column behind it dark."""
    w, h = 12, 32
    img = canvas(w, h)
    d = ImageDraw.Draw(img)
    d.rectangle([P(1), P(4), P(w - 1), P(h - 4)], fill=(14, 16, 18, 255))
    d.rectangle([P(2), P(4), P(w - 2), P(h - 4)], fill=(150, 152, 150, 255))
    d.rectangle([P(3), P(4), P(w - 3), P(h - 4)], fill=(26, 32, 36, 255))
    for top in (True, False):
        y0 = 0 if top else h - 5
        for i in range(int(P(5))):
            t = i / P(5)
            k = 0.75 + 0.35 * math.sin(math.pi * t)
            d.line([P(0.3), P(y0) + i, P(w - 0.3), P(y0) + i], fill=(int(206 * k), int(166 * k), int(84 * k), 255))
        d.rectangle([P(0.3), P(y0), P(w - 0.3), P(y0 + 5) - 1], outline=(72, 50, 16, 255), width=int(P(0.4)))
        for x in (3, 6, 9):
            d.line([P(x), P(y0 + 0.6), P(x), P(y0 + 4.4)], fill=(120, 90, 36, 255), width=int(P(0.3)))
    save(img, "glass", w, h, (3, 5, 3, 5))


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    background()
    inset()
    glass()
    gauge(64, "dial_large", 4, 5)       # code prints 0, 1/4, 1/2, 3/4, 1 on the majors
    gauge(48, "dial_medium", 2, 10)     # code prints 0, 1/2, 1 on the majors
    hub()
    for color, rgb in LAMPS.items():
        lamp(color, rgb, False)
        lamp(color, rgb, True)
    button("button", (58, 58, 62), (22, 22, 24), (150, 152, 156))
    button("button_hover", (74, 74, 80), (30, 30, 32), (210, 212, 216))
    button("button_pressed", (24, 24, 26), (40, 40, 44), (130, 132, 136), pressed=True)
    button("button_disabled", (60, 60, 60), (48, 48, 48), (110, 110, 110))
    window()
    slot("slot", False)
    slot("slot_output", True)
    plate()
    track()
    print("ok")
