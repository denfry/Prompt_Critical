// Claus sulphur recovery unit on a one-block skid, hand-authored for Blockbench; replaces the borrowed
// claus_reaction_furnace models, which spilled two blocks past the cell. The machine touches the hydrotreaters on
// its sides, so the model keeps to its own cell and only rises above it. Along the north half lie the reaction
// furnace (refractory-lined, burner and peep sight on the west end) and the waste heat boiler; along the south half
// stand the three catalytic converters on the sulphur condenser header, with the sulphur rundown into a seal pit,
// and the tail gas incinerator stack rises in the south-east corner. Load inside Blockbench desktop:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/refinery/claus_unit.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CLAUS.paint('<repo>')
//   CLAUS.build('<repo>', 'claus_unit'); PCART.save('<repo>', 'refinery', 'claus_unit')   — one model per call
// Points used by code (ClausUnitBlockEntity.clientTick): stack top (13.5, 32, 13.5), peep sight (-0.4, 9.6, 8.6),
// sulphur rundown (6, 1.5, 15.2).
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/claus_unit';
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

  // Reaction furnace shell: red-brown heat-resistant paint on rolled plate, a butt weld down the plate edge, rain
  // streaks, a hot band where the paint has burnt to grey over the refractory hot spot, a few chips with rust.
  T.furnace = () => plate(64, {
    seed: 501, base: [116, 58, 44], chips: 5, seams: [2], seamsY: [34], streaks: 6, wave: 0.7, rust: 0.8, dirt: [0.94, 0.9, 0.88],
    tint: (x, y, b) => { const d = Math.abs(x - 46) - 5 - b * 5; return d < 0 ? [[98, 92, 88], 0.55 * smooth(0, -3, d) + 0.1] : null; },
  });
  // Converters, condenser and boiler: aluminium-clad insulation, sheets lapped downwards, sulphur bloom where the jacket weeps.
  T.clad = () => cladding(64, {
    seed: 511, base: [184, 186, 186], laps: [0, 32], dents: 2, drips: 2,
    tint: (x, y) => { const d = smooth(40, 58, y) * smooth(0.5, 1, Math.sin(x * 0.19 + 1.3) * 0.5 + 0.5); return d > 0.05 ? [[204, 186, 84], d * 0.5] : null; },
  });
  // Skid and saddles: dark primer steel, bolted, rust at the chips.
  T.steel = () => plate(64, { seed: 521, base: [58, 60, 58], bare: [76, 72, 66], chips: 4, seams: [30], bolts: [[10, 12], [10, 52], [50, 12], [50, 52]], wave: 0.8, brush: 0.4, gloss: 0.06 });
  // Seal pit: sulphur frozen into a glossy crust of slabs with hair cracks between them, ripples where it ran, brown
  // where it picked up scale.
  T.sulfur = () => {
    const W = 64, H = field(W, W), c = cells(W, W, 5, 531), rip = fbm(532, W, W, [16, 8, 4], [1, 0.6, 0.3]), tone = fbm(533, W, W, [32, 16, 8], [1, 0.6, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = c(x, y), e = smooth(0, 6, q.gap);
      H.set(x, y, e * (0.3 + q.site.v * 0.3) + rip(x, y) * 0.7 - (q.gap < 0.5 ? 0.4 : 0));
    }
    return bake(H, (x, y) => {
      const q = c(x, y), t = tone(x, y) + (q.site.u - 0.5) * 0.3;
      let col = lerpc([222, 196, 60], [170, 130, 40], smooth(-0.35, 0.45, t));
      if (q.gap < 0.7) col = shade(col, 0.7);
      return col;
    }, 0.8, { cavity: 0.14, gloss: 0.3 });
  };
  // Atlas (64 px, 4 px per uv unit): peep sight cold/lit, a nameplate, the furnace end with its burner register.
  const A = { peep: [0, 0, 12, 12], peep_lit: [12, 0, 12, 12], plate: [24, 0, 24, 12], end: [0, 16, 32, 32] };
  // Sight glass in a square cast plate: a gland ring, four bolts, the glass dark with a window reflection, or lit
  // from the flame behind (hot yellow centre, orange edge).
  function peepSight(lit, seed) {
    const W = 12, H = field(W, W), r = rng(seed), I = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
      H.set(x, y, d > 5.2 ? 0.3 : d > 3.6 ? 0.9 : d > 2.9 ? 0.55 : 0.3);
    }
    for (const [bx, by] of [[1.6, 1.6], [10.4, 1.6], [1.6, 10.4], [10.4, 10.4]]) dab(H, bx, by, 1.1, 0.5);
    const out = bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
      if (d > 5.2) return [66, 66, 64];
      if (d > 3.6) return [128, 126, 120];
      if (d > 2.9) return [60, 60, 58];
      return [30, 34, 40];
    }, 0.8, { cavity: 0.12, emit: (x, y) => {
      const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6);
      if (d >= 2.9) return null;
      if (lit) return lerpc([255, 232, 150], [255, 120, 40], d / 2.9);
      const refl = (x - 4.2) + (y - 4.2) * 0.9;
      return Math.abs(refl) < 0.8 && d < 2.5 ? [74, 82, 94] : [30, 34, 40];
    } });
    return out;
  }
  // Furnace head seen end-on: dished, painted like the shell, the weld ring of the knuckle, a burner register in the
  // middle with its bolted flange, soot on the dish above the register.
  function furnaceEnd() {
    const W = 32, H = field(W, W), r = rng(542), blot = fbm(543, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16);
      let h = (1 - Math.min(1, d / 16) ** 2) * 1.4 + blot(x, y) * 0.3;
      if (d < 6) h = 2.2; else if (d < 9) h = 1.6 + (d - 6) * 0.05;
      if (Math.abs(d - 13.2) < 1.3) h += 0.9 * (1 - Math.abs(d - 13.2) / 1.3);
      H.set(x, y, h);
    }
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; dab(H, 16 + 7.6 * Math.cos(a), 16 + 7.6 * Math.sin(a), 1, 0.7); }
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16);
      if (d < 6) return [64, 66, 66];
      if (d < 9) return [118, 116, 110];
      let c = shade([110, 54, 42], 1 - d / 16 * 0.14 + blot(x, y) * 0.05);
      if (y < 16 && Math.abs(x - 16) < 6 + (16 - y) * 0.2 && d > 9) c = lerpc(c, [40, 36, 34], 0.35 * smooth(-0.3, 0.3, blot(x, y)) + 0.1);
      return c;
    }, 0.8, { cavity: 0.14 });
  }
  T.parts = () => {
    const im = img(64, 64);
    blit(im, peepSight(false), 0, 0); blit(im, peepSight(true), 12, 0); blit(im, namePlate(541), 24, 0); blit(im, furnaceEnd(), 0, 16);
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    furnace: { tex: 'claus_unit/furnace', P: 16 }, clad: { tex: 'claus_unit/clad', P: 16 },
    cstl: { tex: 'claus_unit/steel', P: 16 }, sulfur: { tex: 'claus_unit/sulfur', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'claus_unit/parts', size: 64, rects: A } }),
    { particle: 'claus_unit/furnace' });

  const TAN16 = Math.tan(Math.PI / 16);
  // Upright 16-gon cut at block lines (P = 16 texture), as in the BWR script.
  function cylY(m, name, c, r, y0, y1, mat, o = {}) {
    const h = r * TAN16, w = 2 * h, tex = m.mat[mat].tex, cuts = [y0];
    for (let y = Math.floor(y0 / 16) * 16 + 16; y < y1; y += 16) cuts.push(y);
    cuts.push(y1);
    let facet = o.seed || 0, n = 0;
    for (let s = 0; s + 1 < cuts.length; s++) {
      const a = cuts[s], b = cuts[s + 1], base = Math.floor(a / 16) * 16, last = s + 2 === cuts.length;
      [[true, 0], [true, 22.5], [true, 45], [true, -22.5], [true, -45], [false, 0], [false, 22.5], [false, -22.5]].forEach(([wide, ang]) => {
        const f = wide ? [c[0] - r, a, c[1] - h] : [c[0] - h, a, c[1] - r];
        const t = wide ? [c[0] + r, b, c[1] + h] : [c[0] + h, b, c[1] + r];
        const sides = wide ? ['east', 'west'] : ['north', 'south'];
        const face = {}, hide = [];
        for (const d of DIRS) {
          if (sides.includes(d)) {
            const u0 = ((facet++ * 0.6180339) % 1) * (16 - w);
            face[d] = { tex, uv: [u0, 16 - (b - base), u0 + w, 16 - (a - base)] };
          } else if (!(d === 'up' && last && o.top)) hide.push(d);
        }
        m.els.push({ name: `${name}_${n++}`, from: f, to: t, mat, hide, face,
          rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
      });
    }
  }

  function claus(running) {
    const m = mk();
    m.box('skid', [0, 0, 0], [16, 1, 16], 'cstl');
    // reaction furnace and waste heat boiler along x, on two saddles
    for (const x of [2, 12]) m.box(`saddle_${x}`, [x, 1, 2.5], [x + 1.4, 3.4, 9.5], 'cstl', { split: '' });
    m.prism('furnace', 'x', [7.4, 6], 4, 1, 9.5, 'furnace');
    m.prism('whb', 'x', [7.4, 6], 3.4, 9.5, 15.6, 'clad', { ends: ['east'] });
    m.prism('whb_flange', 'x', [7.4, 6], 4.2, 9.2, 10, 'cstl');
    m.disc('furnace_end', 'x', [7.4, 6], 4, 0.4, 1, 'furnace', 'claus_unit/parts', 'west');
    // the disc maps the whole atlas; give it the end rectangle instead
    m.els.slice(-8).forEach((e) => {
      const u = e.face.west.uv, k = 0.5;
      e.face.west = { tex: 'claus_unit/parts', uv: [u[0] * k, 4 + u[1] * k, u[2] * k, 4 + u[3] * k] };
    });
    m.prism('burner', 'x', [7.4, 6], 1.4, -1, 0.4, 'cstl', { ends: ['west'] });
    m.box('air_inlet', [-0.6, 7.6, 5.2], [0.4, 12.5, 6.8], 'cstl', { split: '' });
    m.box('acid_gas_inlet', [-0.4, 2, 5.4], [0.4, 6.4, 6.6], 'clad', { split: '' });
    m.decal(running ? 'glow_peep' : 'peep', [-0.2, 8.6, 7.6], [0.4, 10.6, 9.6], 'cstl', 'west', running ? 'p.peep_lit' : 'p.peep', { hide: ['east'] });
    m.decal('nameplate', [4, 4.8, 1.7], [10, 7.6, 2], 'cstl', 'north', 'p.plate', { hide: ['south'] });
    m.box('steam_drum_riser', [12, 11, 5.4], [13.2, 14.2, 6.6], 'clad', { split: '' });
    m.prism('steam_drum', 'x', [15.2, 6], 1.3, 10, 15.6, 'clad', { ends: ['west', 'east'] });
    // three catalytic converters on the condenser header along the south half
    m.prism('condenser', 'x', [3, 13], 1.8, 0.5, 15.5, 'clad', { ends: ['west', 'east'] });
    [2.6, 6.8, 11].forEach((x, i) => {
      cylY(m, `converter_${i}`, [x, 13], 1.9, 4.8, 12 - i, 'clad', { top: true, seed: i * 3 });
      m.box(`converter_nozzle_${i}`, [x - 0.5, 12 - i, 12.5], [x + 0.5, 13.4 - i, 13.5], 'cstl', { split: '' });
      m.box(`reheater_${i}`, [x - 0.4, 3.6, 10.6], [x + 0.4, 4.8, 11.4], 'cstl', { split: '' });
    });
    m.box('converter_link', [2, 13.4, 12.6], [12, 14, 13.4], 'clad', { split: '' });
    // sulphur rundown into the seal pit at the south edge
    m.box('rundown', [5.6, 1, 13.4], [6.4, 3, 15.2], 'cstl', { split: '' });
    m.box('seal_pit', [4, 1, 14.2], [8, 1.6, 16], 'cstl', { split: '', face: { up: 'sulfur' } });
    // tail gas incinerator and its stack in the south-east corner
    cylY(m, 'incinerator', [13.5, 13.5], 2.3, 1, 9, 'furnace', { seed: 9 });
    cylY(m, 'stack', [13.5, 13.5], 1.4, 9, 32, 'cstl', { seed: 2 });
    m.box('stack_lip', [12, 31.2, 12], [15, 32, 15], 'cstl', { split: '' });
    for (const y of [16, 24]) m.box(`stack_guy_${y}`, [12.3, y, 12.3], [14.7, y + 0.6, 14.7], 'cstl', { split: '' });
    return m;
  }

  const BUILDS = {
    claus_unit: { model: () => claus(false) },
    claus_unit_running: { model: () => claus(true) },
  };
  window.CLAUS = { paint, BUILDS, build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
})();
