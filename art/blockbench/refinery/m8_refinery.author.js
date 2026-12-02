// M8 refinery units not yet in the mod, hand-authored (replaces the spec_oilgas.py placeholders): air cooler and
// fan, Claus reaction furnace, column bottoms, kettle reboiler, dewaxing drum filter, FCC reactor, regenerator and
// riser, quality lab with the CFR engine flywheel, reflux drum, shell-and-tube exchanger, slide valve and stem,
// steam ejector, sulphur condenser, granulator and its drum, sulphur pit.
// Run headless: node art/tools/pcart_headless.js <repo> refinery/m8_refinery.author.js M8R --paint
//
// Front to the north. Footprints and pivots as the placeholders: air cooler fan about y through (8, 8) under the
// bundles; dewaxing drum about x through (y 12, z 16); CFR flywheel about z through (7, 15); slide valve stem
// slides along x at (y 8, z 8); granulator drum about x through (y 16, z 16). Column bottoms keep the placeholder
// centres ((9, 7) small, (6, 6) large).
(function () {
  const { rng, img, put, get, add, mix, rect, grain, vnoise } = PCART;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm8ref/', T = {};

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

  const { lumps } = PCART.relief;
  // Steel-blue machinery enamel on rolled plate, weld bead, bolt heads, a few chips with rust.
  T.sblue = () => plate(64, { seed: 35101, base: [118, 136, 150], bare: [90, 88, 84], chips: 4, seams: [24], seamsY: [50], bolts: [[10, 10], [10, 40], [44, 10], [44, 40]], wave: 0.8, brush: 0.35, gloss: 0.14 });
  // Finned tube bundle of the air cooler from the side (32 px = 8 units): four tube rows 6 cm apart, each a rounded
  // aluminium sleeve with the faint ribbing of its fins, dark where the rows meet, grime caught between the fins,
  // a patch where a few fins were flattened.
  T.finned = () => {
    const W = 32, H = field(W, W), r = rng(35111), grime = fbm(35112, W, W, [16, 8, 4], [1, 0.6, 0.4]), flat = field(W, W);
    for (let i = 0; i < 2; i++) dab(flat, r() * W, r() * W, 3 + r() * 2, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = ((y % 4) + 0.5) / 4;                                  // across one tube row
      H.set(x, y, Math.sin(v * Math.PI) * 1.4 + ((x & 1) ? 0.12 : 0) - flat.at(x, y) * 0.5 + grime(x, y) * 0.2);
    }
    return bake(H, (x, y) => {
      const v = ((y % 4) + 0.5) / 4;
      let c = shade([136, 140, 144], (0.55 + 0.45 * Math.sin(v * Math.PI)) * (1 + grime(x, y) * 0.18) * (flat.at(x, y) > 0.2 ? 1.12 : 1));
      return lerpc(c, [90, 86, 80], Math.max(0, grime(x, y)) * 0.5);
    }, 0.6, { cavity: 0.1, gloss: 0.12 });
  };
  // Firebrick lining: 230 x 65 mm bricks laid as stretchers in thin joints, each its own buff-grey with iron specks, a
  // chipped corner here and there, soot darkening the joints and the top of the tile.
  T.refr = () => {
    const W = 64, H = field(W, W), r = rng(35121), spk = fbm(35122, W, W, [8, 4, 2], [1, 0.8, 0.6]), soot = fbm(35123, W, W, [32, 16, 8], [1, 0.6, 0.4]);
    const bricks = [];
    for (let k = 0; k < 8; k++) { const row = []; for (let j = 0; j < 4; j++) row.push({ t: 1 + (r() - 0.5) * 0.14, hue: (r() - 0.5), chip: r() < 0.14 ? [r() * 15, r() * 7, 2 + r() * 2.5] : null }); bricks.push(row); }
    const at = (x, y) => { const k = Math.floor(y / 8), v = y % 8, uu = wrap(x - (k % 2) * 8, 64), j = Math.floor(uu / 16), u = uu % 16; return { b: bricks[k][j], u, v, joint: v === 7 || u === 15 }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y); let h = p.joint ? 0 : 1.6 + spk(x, y) * 0.3;
      if (!p.joint && (p.u === 0 || p.v === 0)) h -= 0.25;
      if (p.b.chip && !p.joint && Math.hypot(p.u - p.b.chip[0], (p.v - p.b.chip[1]) * 1.4) < p.b.chip[2]) h -= 0.9;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.joint) return shade([120, 112, 100], 0.8 + soot(x, y) * 0.2);
      let c = shade(lerpc([138, 134, 128], [146, 130, 112], 0.5 + p.b.hue), p.b.t * (1 + spk(x, y) * 0.08));
      if (spk(x, y) > 0.55) c = lerpc(c, [96, 74, 56], 0.5);
      return lerpc(c, [60, 56, 52], Math.max(0, smooth(0.1, 0.5, soot(x, y))) * 0.5);
    }, 0.7, { cavity: 0.15 });
  };
  // Frost on a cold line: plates of ice crystals standing out of a white rime, bluish in the hollows.
  T.frost = () => {
    const W = 64, H = field(W, W), c = cells(W, W, 34, 35131, 1, 0.55), fz = fbm(35132, W, W, [16, 8, 4, 2], [1, 0.7, 0.5, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const q = c(x, y); H.set(x, y, smooth(0, 3, q.gap) * (0.6 + q.site.v * 0.8) + fz(x, y) * 0.7); }
    return bake(H, (x, y) => { const q = c(x, y), t = smooth(0, 3, q.gap); return lerpc([168, 188, 202], [222, 232, 238], 0.35 + 0.5 * t * (0.6 + q.site.v * 0.4) + fz(x, y) * 0.2); }, 0.7, { cavity: 0.15, gloss: 0.25 });
  };
  // Prilled sulphur: little yellow-orange beads in a heap, bright on their tops, dull in the gaps.
  T.sulfur = () => {
    const W = 64, L = lumps(W, 150, 35141, 3, 4.4, 0.9), H = field(W, W), tone = fbm(35142, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, L(x, y).h);
    return bake(H, (x, y) => { const q = L(x, y); return shade(lerpc([214, 150, 40], [236, 196, 70], Math.min(1, q.site.v * 0.8 + 0.2 + tone(x, y) * 0.3)), 1 - q.crev * 0.18); }, 0.9, { cavity: 0.12, gloss: 0.3 });
  };
  // Sulphur dust: a fine powder settled in soft drifts, a few caked lumps.
  T.sulfur_dust = () => {
    const W = 64, H = field(W, W), r = rng(35151), dr = fbm(35152, W, W, [32, 16, 8, 4], [1.4, 0.8, 0.4, 0.2]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, dr(x, y));
    for (let i = 0; i < 9; i++) dab(H, r() * W, r() * W, 1.5 + r() * 1.5, 0.9);
    return bake(H, (x, y) => shade([212, 196, 90], 1 + dr(x, y) * 0.07), 0.6, { cavity: 0.1 });
  };
  // Steel-blue plate with molten sulphur dripping down it: solid yellow runs of different length, each ending in a
  // rounded bead, a dull skin over the older ones.
  T.drips = () => {
    const W = 64, H = field(W, W), D = field(W, W), r = rng(35161), wave = fbm(35162, W, W, [32, 16, 8], [1, 0.5, 0.3]);
    const runs = [];
    for (let i = 0; i < 6; i++) { const x = 5 + i * 10 + Math.floor(r() * 5), l = 12 + Math.floor(r() * 36), y0 = Math.floor(r() * 12); runs.push([x, y0, l, 1.2 + r() * 0.8]); }
    for (const [x, y0, l, w] of runs) { for (let t = 0; t < l; t++) dab(D, x, y0 + t, w, 0.9); dab(D, x, y0 + l, w * 1.5, 1.2); dab(H, x, y0 + l, w * 1.5, 0.9); for (let t = 0; t < l; t++) dab(H, x, y0 + t, w, 0.4); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, wave(x, y) * 0.6);
    return bake(H, (x, y) => D.at(x, y) > 0.35 ? shade(lerpc([190, 150, 30], [220, 184, 54], Math.min(1, D.at(x, y) - 0.2)), 1) : shade([118, 136, 150], 1 + wave(x, y) * 0.05), 0.8, { cavity: 0.15, gloss: 0.3 });
  };
  // Signal-red enamel on the cast engine block, glossy, chipped at the edges, oil weeping from the joints.
  T.cfr = () => plate(64, { seed: 35171, base: [170, 40, 34], bare: [96, 92, 88], under: [120, 70, 60], chips: 3, seams: [34], streaks: 4, wave: 0.7, brush: 0.4, gloss: 0.25, dirt: [0.9, 0.84, 0.82] });
  // Filter cloth on the dewaxing drum: a woven twill, threads 1 cm apart, dirty where wax has dried into it, the odd pulled thread.
  T.cloth = () => {
    const W = 64, H = field(W, W), r = rng(35181), wax = fbm(35182, W, W, [16, 8, 4], [1, 0.7, 0.4]), pull = field(W, W);
    for (let i = 0; i < 4; i++) { const x = r() * W, y = r() * W; for (let t = 0; t < 8; t++) dab(pull, x + t, y, 0.9, 0.8); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const up = ((x + y) % 4) < 2 ? 1 : 0;                        // twill: over two, under two, stepping each row
      H.set(x, y, up * 0.8 + wax(x, y) * 0.5 - pull.at(x, y) * 0.6);
    }
    return bake(H, (x, y) => lerpc(shade([150, 148, 136], 1 + wax(x, y) * 0.1), [210, 204, 180], Math.max(0, smooth(0.15, 0.6, wax(x, y))) * 0.35), 0.7, { cavity: 0.15 });
  };

  const MATX = {
    sb: { tex: D + 'sblue', P: 16 }, finned: { tex: D + 'finned', P: 8 }, refr: { tex: D + 'refr', P: 16 }, frost: { tex: D + 'frost', P: 16 },
    sulf: { tex: D + 'sulfur', P: 16 }, sdust: { tex: D + 'sulfur_dust', P: 16 }, drips: { tex: D + 'drips', P: 16 }, cfr: { tex: D + 'cfr', P: 16 },
    cloth: { tex: D + 'cloth', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const saddle = (m, n, x, w, y1, z0, z1) => P(m, n, [x, 0, z0], [x + w, y1, z1], 'frame');

  // ---------------------------------------------------------------- air cooler
  function airCooler() {
    const m = mk(D + 'finned');
    for (const x of [-16, 30.6]) for (const z of [-16, 30.6]) P(m, `leg_${x}_${z}`, [x, -16, z], [x + 1.4, 4, z + 1.4], 'frame', { split: 'y' });
    for (const z of [-16, 30.6]) P(m, 'beam' + z, [-16, 2.6, z], [32, 4, z + 1.4], 'frame');
    for (const x of [-16, 29]) P(m, 'header' + x, [x, 4, -15], [x + 3, 12, 31], 'sb');
    P(m, 'bundle', [-13, 5, -15], [29, 11, 31], 'finned');
    P(m, 'side_n', [-13, 4, -15.4], [29, 12, -15], 'frame'); P(m, 'side_s', [-13, 4, 31], [29, 12, 31.4], 'frame');
    P(m, 'inlet', [-15, 12, 6], [-13, 15, 10], 'p_liq'); P(m, 'outlet', [29, 12, 6], [31, 15, 10], 'p_liq');
    m.cylY('plenum', [8, 8], 12, -9, 4, 'galv');
    m.ringY('ring', [8, 8], 12.6, 0.6, -9.4, -8.6, 'galv');
    P(m, 'motor_frame', [4, -16, 4], [12, -14, 12], 'frame');
    motor(m, 'motor', 'z', [8, -11.6], 2.4, 3, 13, 'blue', { feet: false });
    P(m, 'shaft_bearing', [6.6, -9, 6.6], [9.4, -8, 9.4], 'ci');
    return m;
  }
  function acFan() {
    const m = mk('disconnector/galvanised');
    m.cylY('shaft', [8, 8], 0.8, -8, -2, 'bright', { cap: 'material/bright_steel' });
    m.cylY('hub', [8, 8], 2, -2, 0.2, 'galv', { cap: 'disconnector/galvanised', bottom: true });
    for (const a of [0, 45, -45, 90]) {
      const f = a === 90 ? [7, -1.4, -3] : [-3, -1.4, 7], t = a === 90 ? [9, -0.6, 19] : [19, -0.6, 9];
      P(m, 'blade' + a, f, t, 'galv', { rot: a && a !== 90 ? { axis: 'y', angle: a, origin: [8, 8, 8] } : undefined });
    }
    return m;
  }

  // ---------------------------------------------------------------- sulphur recovery
  function claus(lit) {
    const m = mk(D + 'refr');
    for (const x of [-12, 4, 20, 28]) saddle(m, 'saddle' + x, x, 2, 4, 9, 23);
    m.prism('furnace', 'x', [11, 16], 7, -12, 12, 'refr', { split: 'x' });
    m.prism('furnace_cap', 'x', [11, 16], 6, -13.4, -12, 'refr', { split: '', ends: ['west'] });
    m.prism('burner', 'x', [11, 16], 2.4, -15.95, -13.4, 'ci', { split: '', ends: ['west'] });
    P(m, 'air_in', [-15, 11, 7], [-13.6, 17, 9], 'p_air');
    P(m, 'gas_in', [-15, 14, 23], [-13.6, 15.4, 24.6], 'p_gas');
    P(m, 'peep_box', [-11, 17.4, 10], [-8, 19.4, 13], 'ci');
    P(m, lit ? 'glow_peep' : 'peep', [-10.4, 19.4, 10.6], [-8.6, 19.6, 12.4], lit ? 'melt' : 'vdark');
    m.prism('whb', 'x', [11, 16], 6, 12, 31.99, 'sb', { split: 'x', ends: ['east'] });
    m.ring('whb_flange', 'x', [11, 16], 7.6, 1.2, 12, 13, 'ci');
    drum(m, 'steam_drum', 'x', [20, 16], 2.6, 16, 28, 'sb');
    for (const x of [18, 26]) P(m, 'downcomer' + x, [x, 16, 15.4], [x + 1.2, 18, 16.6], 'sb');
    P(m, 'steam_out', [21.4, 22.4, 15.4], [22.6, 23, 16.6], 'p_steam');
    P(m, 'sulfur_leg', [30, 0, 15.4], [31.2, 5, 16.6], 'sulf');
    P(m, 'shell_plate', [-6, 10, 8.8], [-2, 12, 9], 'refr');
    m.decal('plate', [-6, 10, 8.75], [-2, 12, 8.85], 'refr', 'north', 'parts.plate');
    return m;
  }
  function sulfurCondenser() {
    const m = mk(D + 'drips');
    for (const x of [3, 26]) saddle(m, 'saddle' + x, x, 3, 4, 4, 12);
    m.prism('shell', 'x', [7, 8], 4.5, 2, 30, 'drips', { split: 'x' });
    for (const x of [0, 30]) m.prism('head' + x, 'x', [7, 8], 4, x === 0 ? -0.01 : 30, x === 0 ? 2 : 31.99, 'sb', { split: '', ends: [x === 0 ? 'west' : 'east'] });
    for (const x of [8, 22]) P(m, 'steam' + x, [x, 11, 7.4], [x + 1.2, 12, 8.6], 'p_steam');
    P(m, 'rundown', [28, 0, 7.4], [29.2, 3, 8.6], 'sulf');
    P(m, 'seal_pot', [26.6, 0, 3], [30.6, 2, 7], 'sb');
    return m;
  }
  function granulator() {
    const m = mk(D + 'sulfur_dust');
    for (const x of [2, 22]) {
      P(m, 'pier' + x, [x, 0, 6], [x + 5, 4, 26], 'conc');
      for (const z of [9, 23]) m.prism(`roller_${x}_${z}`, 'x', [5.6, z], 1.6, x, x + 5, 'ci', { split: '', ends: ['west', 'east'] });
    }
    P(m, 'hood', [28, 4, 4], [32, 30, 28], 'st');
    P(m, 'hood_dust', [28, 4, 3.8], [32, 10, 4], 'sdust');
    P(m, 'feed', [0, 22, 13], [4, 30, 19], 'st');
    P(m, 'feed_jacket', [1, 30, 14], [3, 32, 18], 'p_steam');
    P(m, 'exhaust', [29, 30, 13], [32, 32, 19], 'st');
    motor(m, 'motor', 'x', [3, 28], 2.2, 8, 16, 'green', { feet: false });
    P(m, 'gear_guard', [16, 0, 26], [22, 8, 30], 'yel');
    P(m, 'dust_floor', [0, 0, 2], [32, 0.2, 30], 'sdust', { hide: ['down'] });
    return m;
  }
  function granDrum() {
    const m = mk('material/steel');
    m.prism('shell', 'x', [16, 16], 9.4, 0, 28, 'st', { split: 'x', ends: ['west', 'east'] });
    for (const x of [3, 23]) m.prism('tyre' + x, 'x', [16, 16], 10, x, x + 2, 'ci', { split: '', ends: ['west', 'east'] });
    m.prism('gear', 'x', [16, 16], 10, 18, 19.6, 'ci', { split: '', ends: ['west', 'east'] });
    P(m, 'dust', [0, 6.2, 12], [28, 7, 20], 'sdust');
    return m;
  }
  function sulfurPit(level) {
    const m = mk('plant/concrete');
    P(m, 'floor', [-16, 0, -16], [32, 1, 32], 'conc');
    for (const [f, t] of [[[-16, 1, -16], [32, 16, -13]], [[-16, 1, 29], [32, 16, 32]], [[-16, 1, -13], [-13, 16, 29]], [[29, 1, -13], [32, 16, 29]]]) P(m, 'wall', f, t, 'conc');
    for (let z = -10; z < 28; z += 6) P(m, 'coil' + z, [-12, 2, z], [28, 3, z + 1], 'p_steam');
    if (level) P(m, 'sulfur', [-13, 1, -13], [29, level, 29], 'sulf', { hide: ['down'] });
    if (level) for (let x = -13; x < 29; x += 8) P(m, 'grate' + x, [x, 15.6, -13], [Math.min(29, x + 7.6), 16, 29], 'grat');
    P(m, 'pump', [20, 16, 20], [26, 22, 26], 'blue');
    P(m, 'pump_col', [22, 4, 22], [24, 16, 24], 'sulf');
    P(m, 'vent', [-10, 16, -10], [-7, 26, -7], 'st');
    m.decal('warn', [4, 12, -16.1], [8, 15.6, -16], 'conc', 'north', 'parts.warning');
    return m;
  }

  // ---------------------------------------------------------------- columns, drums, exchangers
  function columnBase(kind) {
    const m = mk(kind === 'insulated' ? 'plant/cladding' : D + 'sblue');
    const big = kind === 'large', c = big ? [6, 6] : [9, 7], r = big ? 21.4 : 6.6, mat = kind === 'insulated' ? 'clad' : 'sb';
    const y0 = big ? -16 : 0;
    m.cylY('skirt', c, r * 0.94, y0, y0 + (big ? 12 : 8), 'sb');
    m.cylY('shell', c, r, y0 + (big ? 12 : 8), 32, mat);
    P(m, 'access', big ? [c[0] - 4, y0, c[1] - r - 0.2] : [c[0] - 2, 1, c[1] - r * 0.94 - 0.2], big ? [c[0] + 4, y0 + 8, c[1] - r + 2] : [c[0] + 2, 6, c[1] - r * 0.94 + 0.6], 'vdark');
    const yb = y0 + (big ? 14 : 10);
    if (big) { m.cylY('manhole', [27.6, 6], 2.4, yb + 4, yb + 7.6, 'ci'); P(m, 'reboiler_ret', [27.4, yb + 10, 5], [28, yb + 12, 7], 'p_steam'); return m; }
    P(m, 'bottoms', [c[0] - 0.8, yb, c[1] - r - 3], [c[0] + 0.8, yb + 1.6, c[1] - r], 'p_liq');
    P(m, 'reboiler_ret', big ? [c[0] + r - 1, yb + 8, c[1] - 1] : [c[0] + r - 0.6, yb + 8, c[1] - 0.8], big ? [c[0] + r + 2, yb + 11, c[1] + 1] : [16.03, yb + 9.6, c[1] + 0.8], 'p_steam');
    m.cylY('manhole', [c[0], c[1] - r - 0.6], big ? 2.4 : 1.6, yb + 4, yb + 7.6, 'ci');
    P(m, 'lt', [c[0] - r - 0.6, yb + 2, c[1] - 0.6], [c[0] - r + 0.4, yb + 12, c[1] + 0.6], 'ci');
    ladder(m, 'ladder', c[0] + 1, c[1] - r - 1.6, y0 + 4, 32, 'x');
    return m;
  }
  function reboiler() {
    const m = mk(D + 'sblue');
    for (const x of [6, 24]) saddle(m, 'saddle' + x, x, 2.4, 4, 3, 13);
    m.prism('channel', 'x', [8, 8], 4, 0, 5, 'sb', { split: '', ends: ['west'] });
    m.ring('ch_flange', 'x', [8, 8], 4.8, 1, 4.6, 5.6, 'ci');
    m.prism('cone', 'x', [8.6, 8], 5, 5.6, 9, 'sb', { split: '' });
    m.prism('kettle', 'x', [9.4, 8], 6.4, 9, 31.99, 'sb', { split: 'x', ends: ['east'] });
    P(m, 'steam_in', [1, 12, 7.4], [2.4, 16.03, 8.6], 'p_steam');
    P(m, 'cond_out', [1, 0, 7.4], [2.4, 4, 8.6], 'p_steam');
    P(m, 'vapour_out', [20, 15.6, 6.8], [22.4, 16.03, 9.2], 'p_liq');
    P(m, 'feed', [12, 1.4, 7.2], [14, 3.2, 8.8], 'p_liq');
    P(m, 'weir_lt', [28, 4, 1.5], [30, 14, 2.5], 'ci');
    return m;
  }
  function dewax() {
    const m = mk(D + 'frost');
    P(m, 'trough', [-14, 0, 4], [30, 12, 28], 'sb', { split: 'x' });
    for (const x of [-15.95, 30]) P(m, 'bearing' + x, [x, 0, 12], [x + 1.95, 14, 20], 'ci');
    for (const s of [-1, 1]) P(m, 'hood' + s, [-14, 20, s < 0 ? 4 : 27], [30, 26, s < 0 ? 5 : 28], 'sb');
    P(m, 'hood_top', [-14, 25, 5], [30, 26, 27], 'sb');
    P(m, 'wash_header', [-14, 22, 7], [30, 23, 8], 'frost');
    P(m, 'filtrate', [-12, 0, 1], [-9, 22, 4], 'frost');
    P(m, 'feed', [28, 6, 0], [31, 9, 4], 'frost');
    P(m, 'cake_chute', [-14, 4, 0], [30, 6, 4], 'st', { rot: { axis: 'x', angle: -22.5, origin: [8, 6, 4] } });
    return m;
  }
  function dewaxDrum() {
    const m = mk(D + 'cloth');
    m.prism('drum', 'x', [12, 16], 8.6, -12, 28, 'cloth', { split: 'x' });
    for (const x of [-14, 28]) m.prism('end' + x, 'x', [12, 16], 8.6, x, x + 2, 'st', { split: '', ends: ['west', 'east'] });
    m.prism('shaft', 'x', [12, 16], 1.4, -15.95, 31.95, 'bright', { split: '', ends: ['west', 'east'] });
    return m;
  }
  function refluxDrum() {
    const m = mk(D + 'sblue');
    for (const x of [5, 24]) saddle(m, 'saddle' + x, x, 3, 4, 3, 13);
    drum(m, 'drum', 'x', [8.6, 8], 5.2, 1.2, 30.8, 'sb');
    P(m, 'boot', [20, 0.6, 6.6], [23, 3.6, 9.4], 'sb');
    P(m, 'glass', [12, 6, 2.2], [16, 11, 2.6], 'vdark');
    for (const x of [6, 26]) P(m, 'nozzle' + x, [x, 13.4, 7.4], [x + 1.2, 14, 8.6], 'p_liq');
    P(m, 'psv', [16, 13.6, 7.2], [17.6, 14, 8.8], 'red');
    return m;
  }
  function exchanger() {
    const m = mk(D + 'sblue');
    for (const x of [-8, 16]) saddle(m, 'saddle' + x, x, 3, 4, 3, 13);
    m.prism('channel', 'x', [8, 8], 5, -14, -9, 'sb', { split: '' });
    m.prism('channel_cover', 'x', [8, 8], 5.6, -15.95, -14, 'sb', { split: '', ends: ['west'] });
    for (const x of [-14.6, -9.6]) m.ring('flange' + x, 'x', [8, 8], 5.8, 1.2, x, x + 0.8, 'ci');
    m.prism('shell', 'x', [8, 8], 5, -9, 22, 'sb', { split: 'x' });
    m.prism('float_head', 'x', [8, 8], 5.4, 22, 28.07, 'sb', { split: '', ends: ['east'] });
    m.ring('fh_flange', 'x', [8, 8], 5.8, 1.2, 21.6, 22.4, 'ci');
    for (const [x, y0, y1] of [[-13, 13, 16], [-13, 0, 3], [-4, 13, 16], [17, 0, 3]]) P(m, `noz_${x}_${y0}`, [x, y0, 7], [x + 2, y1, 9], 'p_liq');
    m.decal('plate', [2, 6, 2.85], [6, 8, 2.95], 'sb', 'north', 'parts.plate');
    return m;
  }
  function slideValve(open) {
    const m = mk(D + 'refr');
    m.prism('pipe', 'z', [8, 8], 4.6, -0.07, 16.07, 'refr', { split: '' });
    P(m, 'body', [3, 3, 4], [13, 13, 12], 'refr');
    P(m, 'bonnet', [13, 5, 5.6], [22, 11, 10.4], 'st');
    P(m, 'packing', [22, 6.4, 6.6], [23.4, 9.6, 9.4], 'ci');
    P(m, 'yoke_t', [23.4, 10, 7], [26, 11, 9], 'st'); P(m, 'yoke_b', [23.4, 5, 7], [26, 6, 9], 'st');
    m.prism('cylinder', 'x', [8, 8], 2.4, 26, 32, 'yel', { split: '', ends: ['east'] });
    P(m, 'hpu', [27, 0, 4], [32, 5, 12], 'yel');
    lamp(m, 'pos', 18, 11.6, 5.6, open === 0 ? 'l_r' : open === 4 ? 'l_g' : 'l_a', true, 0.5);
    return m;
  }
  function slideStem() {
    const m = mk('electronics/ss');
    m.prism('rod', 'x', [8, 8], 0.8, 12, 24.03, 'ss', { split: '', ends: ['east'] });
    P(m, 'plate', [3, 4, 6.5], [12, 12, 9.5], 'refr');
    return m;
  }
  function ejector() {
    const m = mk('plant/pipe_steam');
    m.prism('chest', 'x', [10, 8], 3.2, -0.03, 6, 'st', { split: '', ends: ['west'] });
    m.prism('throat', 'x', [10, 8], 2, 6, 14, 'st', { split: '' });
    for (const [x0, x1, r] of [[14, 20, 2.4], [20, 26, 2.9], [26, 31.95, 3.4]]) m.prism('diff' + x0, 'x', [10, 8], r, x0, x1, 'st', { split: '', ends: x1 > 31 ? ['east'] : [] });
    P(m, 'steam', [1.4, 13.2, 7.2], [3, 16.03, 8.8], 'p_steam');
    m.prism('suction', 'z', [8, 10], 1.8, 4.5, 8, 'st', { split: '', ends: ['north'] });
    m.ring('suct_flange', 'z', [8, 10], 2.4, 0.8, 4.5, 5.3, 'ci');
    P(m, 'gauge_line', [16, 12.4, 7.6], [16.8, 14.6, 8.4], 'br');
    gauge(m, 'gauge', 16.4, 15, 7.6, 1);
    return m;
  }

  // ---------------------------------------------------------------- FCC
  function fccReactor(unformed) {
    const m = mk(D + 'refr');
    m.cylY('shell', [8, 8], 19, -16, 20, 'refr', { seed: 1 });
    m.cylY('dome', [8, 8], 15, 20, 24, 'refr', { cap: D + 'refr' });
    m.cylY('outlet', [8, 8], 4, 24, 31.93, 'refr', { cap: D + 'refr' });
    if (!unformed) {
      for (const y of [-6, 6]) m.ringY('stiff' + y, [8, 8], 19.6, 0.6, y, y + 1, 'st');
      P(m, 'platform', [-12, 20, -12], [28, 21, -10], 'grat');
      PLANT.railing(m, 'rail', -12, 28, 21, -12, 'x');
      ladder(m, 'ladder', 26, -11, -16, 21, 'x');
    } else {
      P(m, 'cut_back', [0, -6, -11.4], [16, 14, -10.4], 'vdark');
      for (const x of [3, 13]) { m.cylY('cyclone' + x, [x, -6], 2.4, 2, 12, 'st', { cap: 'material/steel' }); m.cylY('dipleg' + x, [x, -6], 0.8, -8, 2, 'st'); }
      P(m, 'scaffold', [-14, -16, -14], [-12, 20, -12], 'yel');
    }
    m.decal('plate', [4, -10, -11.1], [8, -8, -11], 'refr', 'north', 'parts.plate');
    return m;
  }
  function regenerator(top) {
    const m = mk(D + 'refr');
    if (!top) {
      m.cylY('shell', [8, 8], 21.4, -16, 32, 'refr', { seed: 2 });
      for (const y of [-8, 8, 24]) m.ringY('stiff' + y, [8, 8], 22, 0.6, y, y + 1, 'st');
      P(m, 'air_grid_in', [-14, -12, 6], [-12, -6, 10], 'p_air');
      P(m, 'spent_in', [28, -4, 6], [30, 2, 10], 'refr');
    } else {
      m.cylY('shell', [8, 8], 21.4, -16, 12, 'refr', { seed: 2 });
      m.cylY('cone', [8, 8], 16, 12, 18, 'refr', { cap: D + 'refr' });
      m.cylY('plenum', [8, 8], 8, 18, 24, 'refr', { cap: D + 'refr' });
      m.cylY('flue', [8, 8], 4, 24, 31.93, 'refr', { cap: D + 'refr' });
      P(m, 'flue_duct', [8, 26, 6], [30, 30, 10], 'refr');
      P(m, 'platform', [-14, 12, -14], [30, 13, -11], 'grat');
      PLANT.railing(m, 'rail', -14, 30, 13, -14, 'x');
    }
    return m;
  }
  function riser() {
    const m = mk(D + 'refr');
    m.cylY('pipe', [8, 8], 4.4, -0.03, 16.03, 'refr');
    m.ringY('bellows_a', [8, 8], 4.6, 0.3, 6, 7, 'st');
    m.ringY('bellows_b', [8, 8], 4.6, 0.3, 8, 9, 'st');
    for (const a of [0, 90, 180, 270]) m.postY('tie' + a, [8, 8], 4.8, a, 0.4, 4, 11, 'st');
    return m;
  }

  // ---------------------------------------------------------------- quality lab
  function lab(busy) {
    const m = mk('m6auto/white');
    for (const x of [0.6, 30.4]) P(m, 'bench_leg' + x, [x, 0, 2], [x + 1, 11, 14], 'dk');
    P(m, 'bench', [0, 11, 1.4], [32, 12, 15], 'wh');
    P(m, 'cupboard', [20, 0, 2.4], [30, 11, 14], 'wh');
    // CFR engine: crankcase, cylinder, carburettor bowls, the flywheel (partial) at its front
    P(m, 'cfr_base', [2, 12, 4], [13, 14, 14], 'cfr');
    P(m, 'cfr_case', [3, 14, 4], [11, 20, 12], 'cfr');
    P(m, 'cfr_cyl', [5, 20, 6], [9, 25, 10], 'cfr');
    for (const x of [12, 14]) P(m, 'bowl' + x, [x, 16, 6], [x + 1.4, 20, 7.4], 'glass');
    P(m, 'exhaust', [8, 23, 10], [9, 25, 14], 'st');
    // distillation: heater, flask, condenser, receiver
    P(m, 'heater', [18, 12, 6], [22, 14, 10], 'dk');
    m.cylY('flask', [20, 8], 1.6, 14, 17, 'glass', { cap: 'electronics/glass' });
    P(m, 'condenser', [20, 18, 7.6], [28, 19, 8.4], 'glass', { rot: { axis: 'z', angle: -22.5, origin: [20, 18.5, 8] } });
    m.cylY('receiver', [28, 8], 1, 12, 15, 'glass', { cap: 'electronics/glass' });
    P(m, 'shelf', [16, 20, 12], [32, 21, 15], 'wh');
    lamp(m, 'busy', 30, 13.4, 1.4, 'l_g', busy, 0.5);
    return m;
  }
  function cfrFlywheel() {
    const m = mk('material/steel');
    m.ring('rim', 'z', [7, 15], 4, 1, 2, 3.4, 'st');
    for (const a of [0, 45, -45]) P(m, 'spoke' + a, [6.6, 11.4, 2.4], [7.4, 18.6, 3], 'st', { rot: a ? { axis: 'z', angle: a, origin: [7, 15, 2.7] } : undefined });
    P(m, 'spoke_h', [3.4, 14.6, 2.4], [10.6, 15.4, 3], 'st');
    m.prism('hub', 'z', [7, 15], 0.9, 1.93, 3.57, 'red', { split: '', ends: ['north', 'south'] });
    return m;
  }

  const B = (model, java) => ({ model, cat: 'refinery', java });
  const BUILDS = {
    air_cooler: B(airCooler), 'air_cooler/fan': B(acFan, 'air_cooler/partial/fan'),
    claus_reaction_furnace: B(() => claus(false)), claus_reaction_furnace_lit: B(() => claus(true)),
    column_base: B(() => columnBase('blue')), column_base_insulated: B(() => columnBase('insulated')), column_base_large: B(() => columnBase('large')),
    column_reboiler: B(reboiler),
    dewaxing_chiller: B(dewax), 'dewaxing_chiller/drum_filter': B(dewaxDrum, 'dewaxing_chiller/partial/drum_filter'),
    fcc_reactor_vessel: B(() => fccReactor(false)), fcc_reactor_vessel_unformed: B(() => fccReactor(true)),
    fcc_regenerator: B(() => regenerator(false)), fcc_regenerator_top: B(() => regenerator(true)), fcc_riser: B(riser),
    quality_lab: B(() => lab(false)), quality_lab_busy: B(() => lab(true)), 'quality_lab/cfr_flywheel': B(cfrFlywheel, 'quality_lab/partial/cfr_flywheel'),
    reflux_drum: B(refluxDrum), shell_tube_exchanger: B(exchanger),
    slide_valve: B(() => slideValve(2)), slide_valve_open0: B(() => slideValve(0)), slide_valve_open4: B(() => slideValve(4)),
    'slide_valve/stem': B(slideStem, 'slide_valve/partial/stem'),
    steam_ejector: B(ejector), sulfur_condenser: B(sulfurCondenser),
    sulfur_granulator: B(granulator), 'sulfur_granulator/drum': B(granDrum, 'sulfur_granulator/partial/drum'),
    sulfur_pit: B(() => sulfurPit(9)), sulfur_pit_empty: B(() => sulfurPit(0)), sulfur_pit_full: B(() => sulfurPit(14)),
  };
  window.M8R = FUTK.machine(BUILDS, paint);
})();
