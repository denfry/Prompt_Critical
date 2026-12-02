// Delayed coker, hand-authored for Blockbench (replaces the borrowed tube_furnace_controller): the pair of coke
// drums on their concrete table with the decoking derrick, the switch valve and the overhead vapour line.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/refinery/delayed_coker.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); DCK.paint('<repo>')
//   build + save each model in turn (DCK.build / DCK.save, ids in DCK.ids)
//
// 1x1x1, front to the north. Two drums side by side (west x 4.5, east x 11.5, both z 9, r 3.2, shell y 3.6..11.4),
// clad in aluminium over the insulation, on a concrete table with the bottom heads over the coke chute in front.
// The deck at y 9 round the drums carries the derrick over the east drum (the one off line for hydraulic decoking) and the
// overhead vapour line, which leaves through the south face to the fractionator. The feed comes up to the
// four-way switch valve between the drums at the front.
// Drill partial (delayed_coker/partial/drill): the crosshead and the drill stem over the east drum, axis x 11.5,
// z 9; CokerRenderer lowers it by up to 4 px while the coker runs (one cutting pass every 20 s).
// MachineFx points: steam vent at x 11.5, y 13.6, z 6.7 (top of the off-line drum), coke chute at x 11.5, y 1, z 2.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, grain, writePng } = PCART;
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

  const { lumps } = PCART.relief;
  // Aluminium jacketing over the drum insulation: sheets lapped downwards every 1.3 m, screws along the laps, dirt
  // under them, oxide in patches, a few dents.
  T['delayed_coker/cladding'] = () => cladding(64, { seed: 3301, base: [178, 182, 184], laps: [0, 22, 43], dents: 3, drips: 2, dirt: [96, 88, 76] });
  // Top head seen from above: cladding gores lapped round the top nozzle, coke dust settled on the dish, the nozzle flange in the middle.
  T['delayed_coker/head'] = () => {
    const W = 64, H = field(W, W), r = rng(3311), D = field(W, W), tone = fbm(3312, W, W, [32, 16, 8], [1, 0.6, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, d = Math.hypot(dx, dy) / 32, a = (Math.atan2(dy, dx) / (Math.PI * 2) * 8 + 8) % 1;
      let h = (1 - Math.min(1, d) ** 2) * 1.5 + tone(x, y) * 0.3;
      if (a < 0.04) h += 0.9; else if (a > 0.96) h -= 0.3;
      if (d < 0.3) h = 2.6 + (d > 0.24 ? 0.4 : 0);
      H.set(x, y, h);
    }
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; dab(H, 32 + 8.4 * Math.cos(a), 32 + 8.4 * Math.sin(a), 1.2, 0.8); }
    for (let i = 0; i < 6; i++) dab(D, r() * W, r() * W, 6 + r() * 6, 0.45);
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
      if (d < 0.3) return [84, 86, 88];
      let c = shade(d > 0.88 ? [150, 154, 156] : [176, 180, 182], 1 + tone(x, y) * 0.05);
      return lerpc(c, [60, 58, 54], Math.min(0.6, D.at(x, y)));
    }, 0.8, { cavity: 0.14, gloss: 0.1 });
  };
  // Structural steel of the coker structure: grey primer gone dark with coke dust, bolted, rust at the chips.
  T['delayed_coker/structure'] = () => plate(64, { seed: 3321, base: [88, 92, 96], bare: [66, 62, 58], chips: 7, seams: [28], seamsY: [50], bolts: [[10, 10], [10, 40], [46, 10], [46, 40]], soot: [[34, 33, 33], 0.5], wave: 0.8, brush: 0.4 });
  // Petroleum coke in the chute and the pit: sponge coke, black glinting lumps that lie in a heap, pores on the broken faces.
  T['delayed_coker/coke'] = () => {
    const W = 64, L = lumps(W, 38, 3331, 5, 9, 0.8), H = field(W, W), r = rng(3332), tone = fbm(3333, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, L(x, y).h * 0.9 + tone(x, y) * 0.5);
    for (let i = 0; i < 70; i++) dab(H, r() * W, r() * W, 0.9 + r() * 1.1, -0.8);
    return bake(H, (x, y) => {
      const q = L(x, y);
      return shade([34, 34, 36], (0.8 + q.site.v * 0.45) * (1 + tone(x, y) * 0.2) * (1 - q.crev * 0.35));
    }, 0.9, { cavity: 0.2, gloss: 0.45 });
  };
  // Hot oil pipework, uninsulated near the valve: brown enamel baked dull, a heat tint of straw to blue creeping over the
  // paint along the weld, oil weeping at the joint.
  T['delayed_coker/hot_pipe'] = () => plate(64, { seed: 3341, base: [96, 76, 62], bare: [60, 56, 52], chips: 5, seams: [30], seamsY: [14], streaks: 4, wave: 0.7, brush: 0.4, dirt: [0.86, 0.84, 0.8],
    tint: (x, y, b) => { const d = Math.abs(wd(x - 30, 64)) - 4 - b * 6; return d < 0 ? [[88, 84, 104], 0.3 * smooth(0, -4, d)] : null; } });

  const MAT = {
    clad: { tex: 'delayed_coker/cladding', P: 16 }, stc: { tex: 'delayed_coker/structure', P: 16 }, coke: { tex: 'delayed_coker/coke', P: 16 },
    hot: { tex: 'delayed_coker/hot_pipe', P: 16 }, con: { tex: 'candu_reactor/concrete', P: 32 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'delayed_coker/cladding' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function coker() {
    const m = mk();
    // concrete table on four legs, the chute between them in front
    for (const [x, z] of [[0, 4], [13, 4], [0, 13], [13, 13]]) m.box(`table_leg_${x}_${z}`, [x, 0, z], [x + 3, 2.4, z + 3], 'con');
    m.box('table', [0, 2.4, 4], [16, 3.4, 16], 'con');
    m.box('chute', [9, 0, 1], [14, 1.6, 4], 'stc', { split: '' });
    m.box('coke_pile', [8.6, 0, 0.4], [14.4, 0.6, 3.6], 'coke', { split: '' });
    m.box('coke_pile_top', [9.6, 0.6, 1.2], [13.4, 1.2, 3], 'coke', { split: '' });
    for (const [n, x] of [['w', 4.5], ['e', 11.5]]) {
      // bottom head and unheading valve under the table, conical bottom, the shell and the top head
      m.prismY(`bottom_valve_${n}`, [x, 9], 1.4, 1.4, 2.4, 'stc', { ends: ['down'] });
      m.prismY(`cone_${n}`, [x, 9], 2.2, 3.4, 3.6, 'clad');
      m.prismY(`drum_${n}`, [x, 9], 3.2, 3.6, 11.4, 'clad', { tex: 'delayed_coker/cladding', seed: n === 'w' ? 0 : 5 });
      m.prismY(`top_head_${n}`, [x, 9], 2.6, 11.4, 12, 'clad', { cap: 'delayed_coker/head' });
      m.prismY(`top_nozzle_${n}`, [x, 9], 0.9, 12, 13, 'stc', { ends: ['up'] });
      // vapour line from each top head to the common overhead going south
      m.box(`vapour_${n}`, [x - 0.5, 12.2, 9.8], [x + 0.5, 13, 16], 'hot', { split: '' });
    }
    // switch valve between the drums at the front, the feed line up from the heater and its two drum inlets
    m.box('feed_riser', [7.4, 0, 1.4], [8.6, 4.6, 2.6], 'hot', { split: '' });
    m.box('switch_valve', [6.8, 4.6, 0.8], [9.2, 6.6, 3.2], 'stc', { split: '' });
    m.box('switch_actuator', [7.4, 6.6, 1.4], [8.6, 8.4, 2.6], 'green', { split: '' });
    for (const [n, x0, x1] of [['w', 4.5, 7], ['e', 9, 11.5]]) m.box(`inlet_${n}`, [x0 - (n === 'w' ? 0 : 0), 5, 1.6], [x1, 5.8, 2.4], 'hot', { split: '' });
    for (const x of [4.1, 11.1]) m.box(`inlet_drop_${x}`, [x, 3.6, 1.6], [x + 0.8, 5.8, 5.9], 'hot', { split: '' });
    // structure: four columns to the deck, the deck, a handrail on the front edge
    for (const [x, z] of [[0, 4], [15, 4], [0, 15], [15, 15]]) m.box(`column_${x}_${z}`, [x, 3.4, z], [x + 1, 9, z + 1], 'stc', { split: 'y' });
    // deck at y 9 round the drums: the drums pass through it, their heads stand above
    for (const [k, f, t] of [['n', [0, 9, 4], [16, 9.5, 5.6]], ['s', [0, 9, 12.4], [16, 9.5, 16]], ['w', [0, 9, 5.6], [1.2, 9.5, 12.4]],
      ['e', [14.8, 9, 5.6], [16, 9.5, 12.4]], ['m', [7.7, 9, 5.6], [8.3, 9.5, 12.4]]]) m.box(`deck_${k}`, f, t, 'chequer', { split: '' });
    for (let x = 0; x <= 15; x += 5) m.box(`rail_post_${x}`, [Math.min(x, 15.4), 9.5, 4], [Math.min(x, 15.4) + 0.6, 11.8, 4.6], 'yel_rail', { split: '' });
    m.box('rail_top', [0, 11.2, 4], [16, 11.8, 4.6], 'yel_rail', { split: '' });
    // derrick over the east drum: four legs on the deck to the crown block, braces
    const legs = [[8.4, 4.6], [14.4, 4.6], [8.4, 12.8], [14.4, 12.8]];
    for (const [x, z] of legs) m.box(`derrick_leg_${x}_${z}`, [x, 9.5, z], [x + 0.6, 16, z + 0.6], 'stc', { split: '' });
    for (const y of [13.4, 15.4]) {
      m.box(`derrick_brace_n_${y}`, [8.4, y, 4.6], [15, y + 0.5, 5.2], 'stc', { split: '' });
      m.box(`derrick_brace_s_${y}`, [8.4, y, 12.8], [15, y + 0.5, 13.4], 'stc', { split: '' });
      m.box(`derrick_brace_w_${y}`, [8.4, y, 5.2], [9, y + 0.5, 12.8], 'stc', { split: '' });
    }
    m.box('crown_block', [10.6, 15.4, 8], [12.4, 16, 10], 'red', { split: '' });
    // west drum on line: the vapour line is lagged, the drum hot; a pressure gauge and the steam purge on the east
    m.box('purge_line', [14.8, 3.6, 8.6], [15.4, 9, 9.4], 'st', { split: '' });
    m.box('vent_stub', [11, 12, 6.2], [12, 13.6, 7.2], 'st', { split: '' });
    return m;
  }
  MAT.yel_rail = { tex: 'candu_reactor/yellow', P: 16 };

  // Drill partial: crosshead running in the derrick and the drill stem down into the top nozzle of the east drum.
  function drill() {
    const m = mk('delayed_coker/structure');
    m.box('crosshead', [9, 14.4, 8.4], [14.4, 15, 9.6], 'yel_rail', { split: '' });
    m.box('swivel', [11, 13.6, 8.5], [12, 14.4, 9.5], 'stc', { split: '' });
    m.box('stem', [11.25, 12.4, 8.75], [11.75, 13.6, 9.25], 'bright', { split: '' });
    m.box('hose', [12, 14.4, 8.8], [15.4, 14.8, 9.2], 'soot', { split: '' });
    return m;
  }

  const BUILDS = {
    delayed_coker: { model: coker },
    'delayed_coker/drill': { model: drill, java: 'delayed_coker/partial/drill' },
  };

  window.DCK = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'refinery', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, coker().merge(drill(), 0, 0, 0, 'd_'), 'delayed_coker_preview'); },
  };
})();
