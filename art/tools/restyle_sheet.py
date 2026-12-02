"""Before/after sheet of repainted block textures: for every PNG the committed version (git HEAD, or a given ref) and
the working copy side by side, each tiled 2x2 so seams show, scaled to the same on-screen size (a 16 px texture and
its 64 px repaint both fill 256 px), with the path under textures/block as a caption.

    python art/tools/restyle_sheet.py <repo> <out.png> [--ref HEAD] [--cols 4] <png or dir> ...

Directories are walked for *.png. Animated textures (height a multiple of width) show their first frame.
"""
import io
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

CELL = 256      # on-screen size of one tile pair half (2x2 tiling inside)
CAP = 14


def first_frame(im):
    w, h = im.size
    return im.crop((0, 0, w, w)) if h > w and h % w == 0 else im


def tiled(im):
    im = first_frame(im.convert("RGBA"))
    w, h = im.size
    t = Image.new("RGBA", (w * 2, h * 2))
    for j in range(2):
        for i in range(2):
            t.paste(im, (i * w, j * h))
    return t.resize((CELL, CELL * h // w if w else CELL), Image.NEAREST)


def old_version(repo, ref, rel):
    r = subprocess.run(["git", "-C", str(repo), "show", f"{ref}:{rel}"], capture_output=True)
    if r.returncode != 0:
        return None
    return Image.open(io.BytesIO(r.stdout))


def main():
    args = sys.argv[1:]
    repo, out = Path(args[0]).resolve(), args[1]
    ref, cols, paths = "HEAD", 4, []
    i = 2
    while i < len(args):
        if args[i] == "--ref":
            ref = args[i + 1]; i += 2
        elif args[i] == "--cols":
            cols = int(args[i + 1]); i += 2
        else:
            paths.append(Path(args[i])); i += 1
    files = []
    for p in paths:
        p = p if p.is_absolute() else repo / p
        files += sorted(p.rglob("*.png")) if p.is_dir() else [p]
    if not files:
        sys.exit("no png")
    pw, ph = CELL * 2 + 6, CELL + CAP + 6
    rows = (len(files) + cols - 1) // cols
    sheet = Image.new("RGBA", (pw * cols, ph * rows), (32, 32, 34, 255))
    d = ImageDraw.Draw(sheet)
    for k, f in enumerate(files):
        rel = f.resolve().relative_to(repo).as_posix()
        x, y = (k % cols) * pw, (k // cols) * ph
        old = old_version(repo, ref, rel)
        if old is not None:
            sheet.paste(tiled(old), (x, y + CAP))
        else:
            d.text((x + 8, y + CAP + 8), "new", fill=(200, 200, 200, 255))
        sheet.paste(tiled(Image.open(f)), (x + CELL + 4, y + CAP))
        short = rel.split("textures/block/")[-1]
        size = Image.open(f).size
        d.text((x + 2, y + 1), f"{short}  {old.size[0] if old is not None else '-'} -> {size[0]} px", fill=(230, 230, 230, 255))
    sheet.convert("RGB").save(out)
    print(f"{len(files)} textures -> {out}")


if __name__ == "__main__":
    main()
