// Atmospheric crude column, hand-authored for Blockbench; replaces the column_base / column_base_insulated /
// column_top placeholders. The column is built from the crude_column base (controller, 1x2x1), any number of
// column_tray_section blocks (1x2x1 each) and a column_top (1x1). Every piece keeps the same shell radius, ladder
// line and cladding seams, so the stack reads as one tower whatever its height. Load in Blockbench desktop:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/refinery/crude_column.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); COLUMN.paint('<repo>')
//   COLUMN.build('<repo>', 'crude_column'); PCART.save('<repo>', 'refinery', 'crude_column')   — one model per call
// The base: a skirt with its access opening and fireproofing, the bottom head, the bottoms outlet north (to the
// pump), the feed nozzle from the furnace transfer line on the east, a manway. A tray section: insulated shell with
// a side-draw nozzle and its block valve, a manway, a platform on the south with the caged ladder. The top: the
// head, the overhead vapour line rising to its elbow, and the relief valve on the head.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/crude_column';
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const T = {};

  // ------------------------------------------------------------ relief painters of the art restyle (4 px a model unit)
  // Height field plus albedo, lit from the top left and baked in (PCART.relief); every mark has a cause in the material.
  const { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const wd = (d, n) => d - n * Math.round(d / n);
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, oil or dirt in a soft run that narrows, wanders and fades.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 inside (bare metal), 1 on the torn rim (primer), 0 on the paint.
  function chips(W, list, seed) {
    const jag = fbm(seed, W, W, [8, 4, 2], [1, 0.6, 0.3]);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * 1.3) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  // Value noise stretched sx times along x (sx divides w): rolling and brush marks.
  const streaks = (r, w, h, g, sx) => { const n = vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); };
  const lerpc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // Painted or primed plate seen close: a faint rolled-in wave, brush marks along x, paint chipped at the edges with
  // rust round the bare metal and run down below it, butt-weld beads on o.seams (x) and o.seamsY (y), bolt heads on
  // o.bolts with a rust tear under each, soot over the paint where o.soot is set (soft, thicker in blotches).
  function plate(W, o) {
    const r = rng(o.seed), H = field(W, W), R = field(W, W), S = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [W / 2, W / 4, W / 8], [1, 0.5, 0.25]), brush = streaks(r, W, W, 2, 8), fine = streaks(r, W, W, 1, 4);
    const blot = fbm(o.seed + 2, W, W, [W / 4, W / 8, W / 16], [1, 0.6, 0.3]), flakes = [];
    for (let i = 0; i < (o.chips || 0); i++) {
      const s = 0.8 + r() * r() * 2.4, cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]); dab(R, cx, cy, s * 2, 0.5); smear(R, cx, cy + s, 4 + r() * 9, 0.5 + s * 0.35, 0.9, r);
    }
    for (let i = 0; i < (o.streaks || 0); i++) smear(S, r() * W, r() * W * 0.6, 14 + r() * 22, 1.2, 0.5, r);
    const chip = chips(W, flakes, o.seed + 3), seams = o.seams || [], seamsY = o.seamsY || [];
    for (const [bx, by] of o.bolts || []) { dab(H, bx, by, 1.7, 0.9); dab(R, bx, by + 1, 2.2, 0.35); smear(R, bx, by + 1.5, 5 + r() * 5, 0.7, 0.55, r); }
    const bead = (x, y) => {
      let b = 0;
      for (const sx of seams) b = Math.max(b, 1 - Math.abs(wd(x + 0.5 - sx, W)) / 2.3) * (0.88 + 0.12 * Math.sin(y * 1.2 + sx));
      for (const sy of seamsY) b = Math.max(b, 1 - Math.abs(wd(y + 0.5 - sy, W)) / 2.3) * (0.88 + 0.12 * Math.sin(x * 1.2 + sy));
      return Math.max(0, b);
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, H.at(x, y) + wave(x, y) * (o.wave || 0.8) + (brush(x, y) - 0.5) * (o.brush || 0.3) + (fine(x, y) - 0.5) * 0.12 + bead(x, y) * 1.1 - (k ? 0.7 : 0) - (k === 2 ? 0.3 : 0));
    }
    const dirt = o.dirt || [0.9, 0.88, 0.84];
    return bake(H, (x, y) => {
      const k = chip(x, y), b = bead(x, y);
      let c = k === 2 ? (o.bare || [86, 80, 74]) : k === 1 ? (o.under || lerpc(o.base, [118, 112, 104], 0.5)) : shade(o.base, 1 + wave(x, y) * 0.05 + (brush(x, y) - 0.5) * 0.05);
      const rust = Math.min(1, R.at(x, y) * (o.rust == null ? 1 : o.rust) + b * 0.25 * smooth(-0.1, 0.4, blot(x, y)));
      if (rust > 0.05) c = lerpc(c, o.rustc || [118, 66, 40], Math.min(0.85, rust) * (k === 2 ? 1 : 0.6));
      const d = smooth(0.12, 0.5, blot(x, y)); if (d > 0) c = [c[0] * (1 - d * (1 - dirt[0])), c[1] * (1 - d * (1 - dirt[1])), c[2] * (1 - d * (1 - dirt[2]))];
      if (o.soot) c = lerpc(c, o.soot[0], o.soot[1] * smooth(-0.25, 0.35, blot(x, y)));
      if (S.at(x, y) > 0.02) c = shade(c, 1 - Math.min(0.3, S.at(x, y) * 0.3));
      const t = o.tint && o.tint(x, y, blot(x, y)); if (t) c = lerpc(c, t[0], t[1]);
      return c;
    }, 0.8, { cavity: 0.14, gloss: o.gloss || 0 });
  }

  // Aluminium sheet jacketing over insulation: sheets lapped downwards, the upper edge of each sheet standing a little
  // proud with its screws every 25 cm (a washer boss, rust and a dirty tear below it), a faint stucco embossing, two soft
  // dents where a boot landed, dirt gathered under the laps, oxide bloom in patches.
  function cladding(W, o) {
    const r = rng(o.seed), H = field(W, W), D = field(W, W);
    const stucco = fbm(o.seed + 1, W, W, [6, 3], [0.5, 0.3]), wave = fbm(o.seed + 2, W, W, [W / 2, W / 4], [1, 0.5]), roll = streaks(r, W, W, 2, 8);
    const oxide = fbm(o.seed + 3, W, W, [W / 4, W / 8, W / 16], [1, 0.6, 0.3]), laps = o.laps;
    const below = (y) => { let u = 0; for (const l of laps) { const d = wd(y + 0.5 - l, W); if (d > 0 && d < 5) u = Math.max(u, 1 - d / 5); } return u; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let sheet = 0;                                            // the sheet step: a lap is a ridge, below it the sheet goes under
      for (const l of laps) { const d = wd(y + 0.5 - l, W); sheet += d >= 0 && d < 1.8 ? 1.1 : d < 0 && d > -0.8 ? -0.4 : 0; }
      H.set(x, y, sheet + wave(x, y) * 0.5 + stucco(x, y) * 0.5 + (roll(x, y) - 0.5) * 0.12);
    }
    for (const l of laps) for (let sx = 4; sx < W; sx += 16) {
      dab(H, sx + (r() - 0.5), l + 3, 1.6, 0.7); dab(D, sx, l + 4, 1.8, 0.3); smear(D, sx, l + 4.5, 6 + r() * 10, 0.9, 0.7, r);
    }
    for (let i = 0; i < (o.dents == null ? 2 : o.dents); i++) dab(H, r() * W, r() * W, 4 + r() * 3, -1.1);
    for (let i = 0; i < (o.drips || 0); i++) smear(D, r() * W, r() * W, 6 + r() * 12, 1.1, 0.5, r);
    return bake(H, (x, y) => {
      let c = shade(o.base, 1 + wave(x, y) * 0.04 + (roll(x, y) - 0.5) * 0.06 + stucco(x, y) * 0.04);
      const ox = smooth(0.1, 0.55, oxide(x, y)); if (ox > 0) c = lerpc(c, o.oxide || [148, 152, 154], ox * 0.55);
      const dirt = Math.min(1, D.at(x, y) + below(y) * 0.12 * smooth(-0.2, 0.3, oxide(x, y)));
      if (dirt > 0.02) c = lerpc(c, o.dirt || [112, 104, 92], dirt * 0.7);
      const t = o.tint && o.tint(x, y, oxide(x, y)); return t ? lerpc(c, t[0], t[1]) : c;
    }, 0.8, { cavity: 0.16, gloss: o.gloss == null ? 0.12 : o.gloss });
  }
  // Copies a small painted image into an atlas.
  function blit(im, sub, ox, oy) { for (let y = 0; y < sub.h; y++) for (let x = 0; x < sub.w; x++) { const i = (y * sub.w + x) * 4; im.d[((oy + y) * im.w + ox + x) * 4] = sub.d[i]; im.d[((oy + y) * im.w + ox + x) * 4 + 1] = sub.d[i + 1]; im.d[((oy + y) * im.w + ox + x) * 4 + 2] = sub.d[i + 2]; im.d[((oy + y) * im.w + ox + x) * 4 + 3] = sub.d[i + 3]; } }
  // Gunned fireproofing concrete: a rough sprayed skin, pits where rebound fell off, pebbles of aggregate, a few
  // shrinkage crazing cracks, rust and dirt washed down from the steel above.
  function gunite(W, o) {
    const r = rng(o.seed), H = field(W, W), D = field(W, W), c = cells(W, W, 6, o.seed + 1);
    const sk = fbm(o.seed + 2, W, W, [W / 4, W / 8, W / 16, 4, 2], [1.2, 0.9, 0.7, 0.5, 0.35]), tone = fbm(o.seed + 3, W, W, [W / 2, W / 4, W / 8], [1, 0.6, 0.4]);
    const crack = (x, y) => { const q = c(x, y); return q.gap < 0.55 && q.site.v < 0.7; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, sk(x, y) - (crack(x, y) ? 0.6 : 0));
    for (let i = 0; i < 40; i++) dab(H, r() * W, r() * W, 1 + r() * 0.8, 0.8);
    for (let i = 0; i < 26; i++) dab(H, r() * W, r() * W, 0.8 + r() * 1.2, -0.9);
    for (let i = 0; i < 5; i++) smear(D, r() * W, r() * W * 0.5, 12 + r() * 20, 1.4, 0.6, r);
    return bake(H, (x, y) => {
      let col = shade(o.base, 1 + tone(x, y) * 0.08 + sk(x, y) * 0.03);
      if (crack(x, y)) col = shade(col, 0.72);
      const d = Math.min(1, D.at(x, y));
      return d > 0.02 ? lerpc(col, [112, 96, 78], d * 0.55) : col;
    }, 0.7, { cavity: 0.2 });
  }
  // Bar grating: bearing bars on edge along y every 25 cm, twisted cross rods every 50 cm a little below their tops, the
  // gaps dark; galvanising dull on the bars, dirt in the roots, a few rusty spots.
  function grating(W, seed) {
    const r = rng(seed), H = field(W, W), tone = fbm(seed + 1, W, W, [W / 4, W / 8], [1, 0.6]), rustF = field(W, W);
    const bar = (x) => (x & 3) < 2, cross = (y) => (y & 7) < 2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, bar(x) ? ((x & 3) === 0 ? 1.7 : 1.5) : cross(y) ? 0.9 : 0);
    for (let i = 0; i < 7; i++) dab(rustF, r() * W, r() * W, 1.5 + r() * 1.5, 0.9);
    const gap = (x, y) => !bar(x) && !cross(y);
    return bake(H, (x, y) => {
      if (gap(x, y)) return [24, 24, 26];
      const col = shade(bar(x) ? [106, 108, 110] : [88, 90, 92], 1 + tone(x, y) * 0.1);
      const q = Math.min(1, rustF.at(x, y)); return q > 0.05 ? lerpc(col, [112, 74, 50], q * 0.7) : col;
    }, 0.8, { cavity: 0.2 });
  }
  // Stamped nameplate on a stainless plate (24 x 12 px): rolled edge, four screws, lines of lettering.
  function namePlate(seed) {
    const w = 24, h = 12, H = field(w, h), r = rng(seed), ink = new Uint8Array(w * h), edge = (x, y) => x === 0 || y === 0 || x === w - 1 || y === h - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H.set(x, y, edge(x, y) ? 0.9 : 0.4);
    for (const row of [3, 5, 7, 9]) { let x = 2; while (x < w - 3) { const len = 1 + Math.floor(r() * 3); for (let i = 0; i < len && x + i < w - 3; i++) { ink[row * w + x + i] = 1; H.add(x + i, row, -0.5); } x += len + 1; if (r() < 0.2) x += 2; } }
    for (const [bx, by] of [[1.5, 1.5], [22.5, 1.5], [1.5, 10.5], [22.5, 10.5]]) dab(H, bx, by, 0.9, 0.5);
    return bake(H, (x, y) => (ink[y * w + x] ? [48, 50, 52] : edge(x, y) ? [150, 152, 150] : [172, 174, 170]), 0.8, { cavity: 0.1, gloss: 0.1 });
  }

  // Aluminium cladding on the hot shell: sheets 2 m tall lapped downwards, screws along each lap, dirt under the laps.
  T.clad = () => cladding(64, { seed: 701, base: [186, 188, 190], laps: [0, 32], dents: 3, drips: 3 });
  // Skirt fireproofing: gunned concrete, rough.
  T.fireproof = () => gunite(64, { seed: 711, base: [140, 138, 130] });
  // Nozzles, flanges, platform steel: grey primer, bolted and welded, rust at the chips.
  T.steel = () => plate(64, { seed: 721, base: [92, 96, 98], bare: [84, 80, 74], chips: 6, seams: [20], seamsY: [44], bolts: [[8, 8], [8, 56], [56, 8], [56, 56]], wave: 0.8, brush: 0.4, gloss: 0.05 });
  // Ladder, cage and handrail: safety yellow, worn through to the steel, rust at the chips.
  T.yellow = () => plate(64, { seed: 731, base: [206, 166, 34], bare: [90, 84, 76], under: [150, 120, 40], chips: 9, rust: 0.9, wave: 0.5, brush: 0.5, gloss: 0.15, dirt: [0.9, 0.88, 0.7] });
  // Platform grating.
  T.grating = () => grating(64, 741);
  // Hot oil and product lines: brown, GOST 14202 for combustible liquids, oil weeping dark under the joints.
  T.oil = () => plate(64, { seed: 751, base: [104, 66, 42], bare: [70, 62, 54], chips: 4, seams: [34], bolts: [[12, 20], [52, 20]], streaks: 5, wave: 0.7, brush: 0.4, gloss: 0.08, dirt: [0.88, 0.86, 0.82] });
  // Atlas (64 px, 4 px per uv unit): manway cover, nameplate, relief valve tag, the top head seen from above.
  const A = { manway: [0, 0, 16, 16], plate: [16, 0, 24, 12], tag: [40, 0, 12, 6], head: [0, 32, 32, 32] };
  // Round manway cover on a flange, eight bolts with rust under them and a lifting handle; clear outside the disc.
  function manway() {
    const W = 16, H = field(W, W), R = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8); H.set(x, y, d > 7.8 ? 0 : d > 6.6 ? 1.1 : d > 6 ? 0.7 : 0.9); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, bx = 8 + 6.3 * Math.cos(a), by = 8 + 6.3 * Math.sin(a); dab(H, bx, by, 1, 0.8); dab(R, bx, by + 1, 1.6, 0.4); }
    for (let y = 6; y < 10; y++) for (let x = 11; x < 15; x++) H.set(x, y, 1.8);
    const out = bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      let c = d > 6 ? [118, 120, 120] : [100, 104, 106];
      if (x >= 11 && x < 15 && y >= 6 && y < 10) c = [70, 72, 74];
      const q = Math.min(1, R.at(x, y)); return q > 0.05 ? lerpc(c, [120, 72, 44], q * 0.7) : c;
    }, 0.8, { cavity: 0.12 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (Math.hypot(x + 0.5 - 8, y + 0.5 - 8) > 7.8) put(out, x, y, [0, 0, 0, 0]);
    return out;
  }
  // Relief valve tag: a yellow plate wired to the valve, lines of black lettering.
  function valveTag() {
    const w = 12, h = 6, H = field(w, h), ink = new Uint8Array(w * h), r = rng(763), edge = (x, y) => x === 0 || y === 0 || x === w - 1 || y === h - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H.set(x, y, edge(x, y) ? 0.8 : 0.4);
    for (const row of [2, 4]) { let x = 2; while (x < w - 2) { const len = 1 + Math.floor(r() * 2); for (let i = 0; i < len && x + i < w - 2; i++) { ink[row * w + x + i] = 1; H.add(x + i, row, -0.4); } x += len + 1; } }
    return bake(H, (x, y) => (ink[y * w + x] ? [30, 30, 28] : edge(x, y) ? [176, 140, 30] : [212, 172, 36]), 0.8, { cavity: 0.1 });
  }
  // Top head from above: cladding gores lapped round the vapour nozzle, the nozzle flange in the middle with its bolt ring.
  function topHead() {
    const W = 32, H = field(W, W), tone = fbm(765, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy) / 16, a = (Math.atan2(dy, dx) / (Math.PI * 2) * 8 + 8) % 1;
      let h = (1 - Math.min(1, d) ** 2) * 1.2 + tone(x, y) * 0.3;
      if (a < 0.06) h += 0.9; else if (a > 0.94) h -= 0.3;
      if (d < 0.26) h = 2.4 + (d > 0.2 ? 0.4 : 0);
      H.set(x, y, h);
    }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; dab(H, 16 + 3.6 * Math.cos(a), 16 + 3.6 * Math.sin(a), 0.9, 0.7); }
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 16;
      if (d < 0.26) return [112, 114, 116];
      return shade([186, 188, 190], 1 - d * 0.1 + tone(x, y) * 0.05);
    }, 0.8, { cavity: 0.14, gloss: 0.12 });
  }
  T.parts = () => {
    const im = img(64, 64);
    blit(im, manway(), 0, 0); blit(im, namePlate(761), 16, 0); blit(im, valveTag(), 40, 0); blit(im, topHead(), 0, 32);
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    clad: { tex: 'crude_column/clad', P: 16 }, fire: { tex: 'crude_column/fireproof', P: 16 }, cst: { tex: 'crude_column/steel', P: 16 },
    yellow: { tex: 'crude_column/yellow', P: 16 }, grating: { tex: 'crude_column/grating', P: 16 }, oil: { tex: 'crude_column/oil', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'crude_column/parts', size: 64, rects: A } }),
    { particle: 'crude_column/clad' });

  const TAN16 = Math.tan(Math.PI / 16);
  function cylY(m, name, c, r, y0, y1, mat, o = {}) {
    const h = r * TAN16, w = 2 * h, k = 16 / (2 * r), tex = m.mat[mat].tex, cuts = [y0];
    for (let y = Math.floor(y0 / 16) * 16 + 16; y < y1; y += 16) cuts.push(y);
    cuts.push(y1);
    let facet = o.seed || 0, n = 0;
    for (let s = 0; s + 1 < cuts.length; s++) {
      const a = cuts[s], b = cuts[s + 1], base = Math.floor(a / 16) * 16, last = s + 2 === cuts.length;
      [[true, 0], [true, 22.5], [true, 45], [true, -22.5], [true, -45], [false, 0], [false, 22.5], [false, -22.5]].forEach(([wide, ang], i) => {
        const top = b + (last && o.cap ? i * 0.01 : 0);
        const f = wide ? [c[0] - r, a, c[1] - h] : [c[0] - h, a, c[1] - r];
        const t = wide ? [c[0] + r, top, c[1] + h] : [c[0] + h, top, c[1] + r];
        const sides = wide ? ['east', 'west'] : ['north', 'south'];
        const face = {}, hide = [];
        for (const d of DIRS) {
          if (sides.includes(d)) {
            const u0 = o.wrap ? 0 : ((facet++ * 0.6180339) % 1) * (16 - w);
            face[d] = { tex, uv: [u0, 16 - (b - base), u0 + w, 16 - (a - base)] };
          } else if (d === 'up' && last && o.cap) {
            const [x0, y0, x1, y1] = o.cap.rect;
            const map = (u, v) => [x0 + u * (x1 - x0), y0 + v * (y1 - y0)];
            const p = map((f[0] - c[0] + r) / (2 * r), (f[2] - c[1] + r) / (2 * r)), q = map((t[0] - c[0] + r) / (2 * r), (t[2] - c[1] + r) / (2 * r));
            face.up = { tex: o.cap.tex, uv: [p[0], p[1], q[0], q[1]] };
          } else hide.push(d);
        }
        m.els.push({ name: `${name}_${n++}`, from: f, to: t, mat, hide, face,
          rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
      });
    }
  }

  const R = 6.5, C = [8, 8];
  // Caged ladder on the south side, x 6..10, out at z 15..16; the cage hoops every 4 units.
  function ladder(m, y0, y1, cage) {
    for (const x of [6.2, 9.4]) m.box(`ladder_rail_${x}`, [x, y0, 15.2], [x + 0.4, y1, 15.6], 'yellow');
    for (let y = y0 + 1; y < y1; y += 2) m.box(`ladder_rung_${y}`, [6.6, y, 15.25], [9.4, y + 0.3, 15.55], 'cst', { split: '' });
    if (!cage) return;
    for (let y = y0 + 2; y < y1; y += 4) {
      m.box(`cage_hoop_s_${y}`, [5.2, y, 15.8 + 2], [10.8, y + 0.3, 16 + 2], 'yellow', { split: '' });
      m.box(`cage_hoop_w_${y}`, [5.2, y, 15.6], [5.4, y + 0.3, 18], 'yellow', { split: '' });
      m.box(`cage_hoop_e_${y}`, [10.6, y, 15.6], [10.8, y + 0.3, 18], 'yellow', { split: '' });
    }
    for (const x of [5.2, 8, 10.6]) m.box(`cage_bar_${x}`, [x, y0 + 2, 17.7], [x + 0.2, y1, 17.9], 'yellow');
  }

  function base() {
    const m = mk();
    m.box('footing', [1, 0, 1], [15, 1, 15], 'fire');
    cylY(m, 'skirt', C, R - 0.4, 1, 9, 'fire', { seed: 1 });
    m.decal('skirt_opening', [5.5, 2, 1.7], [10.5, 7, 2.2], 'cst', 'north', 'p.manway', { hide: ['south'] });
    m.box('skirt_flange', [1.5, 9, 1.5], [14.5, 9.6, 14.5], 'cst', { split: '' });
    cylY(m, 'head', C, R - 1.5, 9.6, 11, 'clad', { seed: 3 });
    cylY(m, 'shell', C, R, 11, 32, 'clad', { seed: 5 });
    // bottoms outlet north to the pump, feed from the transfer line on the east, a manway west
    m.prism('bottoms', 'z', [8, 12.5], 1.3, 0, 2.2, 'oil', { ends: [] });
    m.box('bottoms_flange', [6.2, 10.7, 0.2], [9.8, 14.3, 0.8], 'cst', { split: '' });
    m.prism('feed', 'x', [22, 8], 1.6, 13.8, 16, 'oil', { ends: [] });
    m.box('feed_flange', [15.2, 19.8, 5.8], [15.8, 24.2, 10.2], 'cst', { split: '' });
    m.decal('manway', [1.2, 15, 5.5], [1.6, 19, 10.5], 'cst', 'west', 'p.manway', { hide: ['east'] });
    m.box('manway_davit', [1, 19, 7.8], [1.6, 21, 8.2], 'cst', { split: '' });
    m.decal('nameplate', [6, 26, 1.4], [10, 28, 1.6], 'cst', 'north', 'p.plate', { hide: ['south'] });
    ladder(m, 1, 32, false);
    return m;
  }

  function tray() {
    const m = mk();
    cylY(m, 'shell', C, R, 0, 32, 'clad', { seed: 7 });
    // side draw: nozzle, block valve with handwheel, the line down the east side
    m.prism('draw', 'x', [10, 8], 1.1, 14.4, 16, 'oil', { ends: [] });
    m.box('draw_valve', [14.6, 8.4, 6.6], [16, 11.6, 9.4], 'cst', { split: '' });
    m.box('draw_flange', [14.2, 8.6, 6.6], [14.6, 11.4, 9.4], 'cst', { split: '' });
    m.box('reflux_nozzle', [6.6, 26, 1.2], [9.4, 28.8, 1.6], 'cst', { split: '' });
    m.prism('reflux', 'z', [8, 27.4], 1, 0, 1.2, 'oil', { ends: [] });
    m.decal('manway', [1.2, 18, 5.5], [1.6, 22, 10.5], 'cst', 'west', 'p.manway', { hide: ['east'] });
    // south platform with handrail, at the manway level
    m.box('platform', [1, 16, 14.5], [15, 16.6, 16], 'grating', { split: 'x' });
    m.box('platform_bracket_w', [2, 14, 14.5], [2.6, 16, 15.2], 'cst', { split: '' });
    m.box('platform_bracket_e', [13.4, 14, 14.5], [14, 16, 15.2], 'cst', { split: '' });
    for (const y of [20.5, 24.5]) {
      m.box(`rail_w_${y}`, [1, y, 14.5], [1.4, y + 0.4, 16], 'yellow', { split: '' });
      m.box(`rail_e_${y}`, [14.6, y, 14.5], [15, y + 0.4, 16], 'yellow', { split: '' });
    }
    for (const x of [1, 14.6]) m.box(`post_${x}`, [x, 16.6, 15.6], [x + 0.4, 24.9, 16], 'yellow', { split: '' });
    ladder(m, 0, 32, true);
    return m;
  }

  function top() {
    const m = mk();
    cylY(m, 'shell', C, R, 0, 5, 'clad', { seed: 9 });
    cylY(m, 'head_a', C, R - 0.8, 5, 7, 'clad', { seed: 11, cap: { tex: 'crude_column/parts', rect: [0, 8, 8, 16] } });
    cylY(m, 'head_b', C, R - 2.6, 7, 8.6, 'clad', { seed: 13, cap: { tex: 'crude_column/parts', rect: [0, 8, 8, 16] } });
    // overhead vapour line up to its elbow, which turns north toward the condensers
    cylY(m, 'vapour', C, 1.8, 8.6, 14, 'oil', { wrap: true });
    m.prism('vapour_run', 'z', [8, 14.2], 1.8, -0.01, 9.8, 'oil', { ends: [] });
    m.box('vapour_elbow', [6.2, 12.4, 6.2], [9.8, 16, 9.8], 'oil', { split: '' });
    // relief valve on the head, with its discharge stub and tag
    m.box('psv_body', [11.4, 7, 6.8], [13.4, 9.6, 9.2], 'cst', { split: '' });
    m.box('psv_bonnet', [11.9, 9.6, 7.4], [12.9, 13.4, 8.6], 'cst', { split: '' });
    m.box('psv_outlet', [13.4, 7.6, 7.4], [15.4, 8.8, 8.6], 'cst', { split: '' });
    m.decal('psv_tag', [11.4, 11, 7.1], [12.9, 12, 7.4], 'yellow', 'north', 'p.tag', { hide: ['south'] });
    ladder(m, 0, 6, true);
    for (const x of [6.2, 9.4]) m.box(`ladder_hoop_${x}`, [x, 6, 15.2], [x + 0.4, 9, 15.6], 'yellow', { split: '' });
    return m;
  }

  const BUILDS = {
    crude_column: { model: base },
    column_tray_section: { model: tray },
    column_top: { model: top },
  };
  window.COLUMN = {
    paint, BUILDS,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    // A short tower for looking only: base, two tray sections, top.
    preview(root) {
      const m = base().merge(tray(), 0, 32, 0, 't1_').merge(tray(), 0, 64, 0, 't2_').merge(top(), 0, 96, 0, 'top_');
      return PCART.realize(root, m, 'crude_column_preview');
    },
  };
})();
