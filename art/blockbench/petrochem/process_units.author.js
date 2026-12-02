// Chemical process units of I3, hand-authored for Blockbench (replace the borrowed spec_petrochem.py /
// spec_oilgas.py / spec_mining.py models): the cracked gas separation unit, the EDC unit, the methanol converter
// and the ammonia converter.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/petrochem/process_units.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PRU.paint('<repo>')
//   build + save each model in turn (PRU.build / PRU.save, ids in PRU.ids)
//
// All front to the north.
// cracked_gas_unit 3x3x3 (x, y, z -16..32): the separation end of an ethylene plant as it stands behind the
//   furnaces. The water quench tower at the back west, the caustic wash tower at the back east, the demethaniser
//   and the C2 splitter (the tallest column) in the middle behind the cold box, and in front the cracked gas
//   compressor: three barrel casings in line on one shaft, driven from the east by the condensing steam turbine
//   on HP steam from the furnace TLEs. A pipe rack crosses at y 10. Effects: turbine gland steam at x 24, y -6,
//   z -10; quench tower vent at x -6, y 32, z 20.
// edc_unit 1x2x1 (y 0..32): the direct chlorination reactor (boiling EDC, steel, with its overhead condenser)
//   east and the fluidised-bed oxychlorinator (the taller vessel, with its cyclones at the top) west.
//   Vent at x 5, y 31, z 8.
// methanol_converter 1x2x1 (y 0..32), shaft in at the back: the Lurgi isothermal tubular converter with the
//   steam drum on its top and the recycle circulator at its foot. Circulator partial
//   (methanol_converter/partial/coupling): the coupling hub, spins about z through x 8, y 8 (the shaft line).
//   Drum safety valve at x 8, y 31, z 5.
// ammonia_converter 1x3x1 (y -16..32 about the middle block), shaft in at the back of the bottom cell: the
//   high-pressure converter, a thick forged shell with its closure head and the bolting ring, the cold-shot
//   line up the east side, and the syngas circulator at its foot. Circulator partial (ammonia_converter/partial/coupling), drawn about
//   the controller (the bottom cell, y 0..16 of its own): spins about z through x 8, y 8 (model y -8).
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
  const T = {};
  // ---- relief helpers (art restyle): painted or bare metal as a height field plus an albedo, lit from the top left.
  const { wrap, ramp, smooth, cells, fbm, field, bake, shade, lumps } = PCART.relief;
  const vn = PCART.vnoise, clamp01 = (v) => Math.max(0, Math.min(1, v));
  const wd = (d, n) => d - n * Math.round(d / n);
  // Value noise stretched sx along x and sy along y (marks of rolling, drawing, brushing); wraps on W.
  const stretch = (seed, W, sx, sy, g) => { const n = vn(rng(seed), Math.max(1, W / sx), Math.max(1, W / sy), g); return (x, y) => n(x / sx, y / sy); };
  // A round boss (v > 0) or dent (v < 0) with a smooth profile on a field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a soft run that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Weld bead along a row (y0) or a column (x0): fish-scale ripples on the crown, a dark toe on both sides.
  function weld(F, D, W, at, amp, wid, horiz, ph) {
    const rip = fbm(ph || 7, W, W, [6, 3], [1, 0.5]);
    for (let t = 0; t < W; t++) for (let j = -Math.ceil(wid * 1.8); j <= Math.ceil(wid * 1.8); j++) {
      const q = j / wid, x = horiz ? t : at + j, y = horiz ? at + j : t;
      F.add(x, y, amp * (0.78 + 0.22 * Math.sin(t * 1.15 + rip(x, y) * 5)) * Math.exp(-q * q * 1.5));
      if (D && Math.abs(Math.abs(q) - 1.4) < 0.4) D.add(x, y, 0.35);
    }
  }
  // Raised round-head bolt or rivet with rust bleeding under it.
  function bolt(F, M, cx, cy, rad, h, rust, r) { dab(F, cx, cy, rad, h); if (M && r() < rust) smear(M, cx + 0.5, cy + rad * 0.6, 7 + r() * 9, rad * 0.8, 1.1, r); }
  // Metal sheet. o: W, seed, base, bare (colour showing where paint is knocked off), rust, k (relief strength),
  // roll (rolling marks), peel (orange peel), tone (mottling of the paint), gloss, cavity, hseams/vseams [at, amp, wid],
  // bolts [x, y], laps [y, step, spacing] (an overlapped sheet edge, sawtooth), chips (count), dents (count), extra(F, M, B, D, r, W).
  function metal(o) {
    const W = o.W, r = rng(o.seed), F = field(W, W), M = field(W, W), B = field(W, W), D = field(W, W);
    const roll = stretch(o.seed + 1, W, o.sx || 12, 1, 3), toneN = fbm(o.seed + 2, W, W, [W / 2, W / 4, W / 8], [1, 0.6, 0.35]);
    const fine = fbm(o.seed + 3, W, W, [3, 1.5], [1, 0.6]), wear = fbm(o.seed + 4, W, W, [10, 5], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (roll(x, y) - 0.5) * (o.roll == null ? 0.9 : o.roll) + fine(x, y) * (o.peel == null ? 0.12 : o.peel * 0.4));
    for (const [at, amp, wid] of o.hseams || []) weld(F, D, W, at, amp, wid, true, at + 3);
    for (const [at, amp, wid] of o.vseams || []) weld(F, D, W, at, amp, wid, false, at + 5);
    for (const [at, st, L] of o.laps || []) for (let t = 0; t < L; t++) for (let x = 0; x < W; x++) F.add(x, at + t, st * (1 - t / L) * (t === 0 ? 1.3 : 1));
    for (const [x, y] of o.bolts || []) bolt(F, M, x, y, o.boltR || 2.4, 1.6, o.boltRust == null ? 0.5 : o.boltRust, r);
    for (let i = 0; i < (o.dents || 0); i++) dab(F, r() * W, r() * W, 3 + r() * 5, -(0.4 + r() * 0.5));
    const chips = [];
    for (let i = 0; i < (o.chips || 0); i++) chips.push([r() * W, r() * W, 0.9 + r() * 1.5]);
    const jag = fbm(o.seed + 5, W, W, [6, 3, 1.5], [1, 0.6, 0.3]);
    for (const [cx, cy, s] of chips) {
      for (let y = Math.floor(cy - s * 2); y <= cy + s * 2; y++) for (let x = Math.floor(cx - s * 2); x <= cx + s * 2; x++) {
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.2) / s + jag(x, y) * 0.9;
        if (d < 1) { B.set(x, y, 2); F.add(x, y, -0.2); } else if (d < 1.5 && B.at(x, y) < 1) B.set(x, y, 1);
      }
      if (o.rust !== false && r() < 0.7) smear(M, cx, cy + s * 0.5, 6 + r() * 10, s * 0.8, 1.0, r);
    }
    if (o.extra) o.extra(F, M, B, D, r, W);
    const rustC = o.rust || [122, 66, 34], bare = o.bare || shade(o.base, 0.8), ta = o.tone == null ? 0.1 : o.tone;
    return bake(F, (x, y) => {
      let c = shade(o.base, 1 + toneN(x, y) * ta * 2 + (wear(x, y) - 0.0) * 0.04);
      const d = D.at(x, y); if (d > 0) c = shade(c, 1 - Math.min(0.3, d * 0.35));
      const b = B.at(x, y); if (b >= 2) c = mix(bare, shade(bare, 0.85), clamp01(wear(x, y) + 0.5)); else if (b >= 1) c = mix(c, shade(o.base, 0.55), 0.7);
      const m = clamp01(M.at(x, y)); if (m > 0.05) c = mix(c, rustC, Math.min(0.85, m * 0.9));
      return o.colour ? o.colour(c, x, y) : c;
    }, o.k == null ? 0.7 : o.k, { gloss: o.gloss, cavity: o.cavity });
  }

  // Aluminium jacketing over insulation: sheets lapped every half metre with the lap on the downhill side, the vertical
  // lap at 2/3 of the tile, pan-head screws along the laps, soot-grey water runs under every lap, a hail dent or two.
  T['process_units/cladding'] = () => metal({
    W: 64, seed: 3401, base: [182, 186, 188], rust: [112, 108, 100], k: 0.8, roll: 0.45, peel: 0.3, tone: 0.04, dents: 3,
    laps: [[0, 1.5, 32], [32, 1.5, 32]], boltR: 1.4, boltRust: 0.9,
    bolts: [[6, 3], [22, 3], [38, 3], [54, 3], [6, 35], [22, 35], [38, 35], [54, 35]],
    extra: (F, M, B, D, r, W) => {
      for (let y = 0; y < W; y++) for (let j = 0; j < 20; j++) F.add(42 + j, y, 1.2 * (1 - j / 20) * (j === 0 ? 1.3 : 1));
      for (let y = 0; y < W; y += 16) bolt(F, M, 44, y + 8, 1.4, 1.2, 0.8, r);
      for (const x of [3, 10, 17, 30, 36, 50, 57]) { smear(D, x, 2 + (r() * 4), 14 + r() * 14, 1.5 + r() * 1.5, 0.9, r); smear(D, x + 2, 34, 10 + r() * 12, 1.4, 0.8, r); }
    },
  });
  // Cold box casing: painted steel panels, cold grey. Hat-section stiffeners every half panel (bolted through, with a
  // light flange edge and a shadow beside them), panel butt seams, a few knocks in the paint with rust bleeding.
  T['process_units/coldbox'] = () => metal({
    W: 64, seed: 3411, base: [168, 176, 184], bare: [150, 152, 154], k: 0.8, roll: 0.2, peel: 0.35, tone: 0.06, chips: 3, rust: [118, 72, 44],
    extra: (F, M, B, D, r, W) => {
      for (const x0 of [0, 32]) for (let y = 0; y < W; y++) for (let j = -2; j <= 5; j++) F.add(x0 + j, y, j < 0 ? -0.5 : j < 4 ? 1.5 : -0.2);
      for (const y0 of [0, 32]) for (let x = 0; x < W; x++) for (let j = -1; j <= 1; j++) F.add(x, y0 + j, j === 0 ? -1.1 : 0.2);
      for (const x0 of [0, 32]) for (let y = 4; y < W; y += 16) bolt(F, M, x0 + 2, y, 1.3, 1.0, 0.5, r);
    },
  });
  // Uninsulated carbon steel reactor shell in grey primer: rolled plate with mill-scale mottling, a circumferential and
  // a longitudinal seam welded and ground rough, orange rust bleeding where the primer is worn off along the welds.
  T['process_units/vessel'] = () => metal({
    W: 64, seed: 3421, base: [124, 130, 134], bare: [138, 134, 128], k: 0.75, roll: 0.55, peel: 0.3, tone: 0.07, chips: 4, rust: [132, 72, 36],
    hseams: [[30, 1.3, 2.2]], vseams: [[18, 1.2, 2]],
    extra: (F, M, B, D, r, W) => {
      for (let i = 0; i < 9; i++) { const t = r() * W; smear(M, t, 32, 8 + r() * 14, 1.4 + r(), 0.8, r); smear(M, 20, t, 3, 1, 0.5, r); }
    },
  });
  // Machine green of compressors and turbines (Soviet plant practice): enamel on cast iron, a casing joint with its stud
  // bolts, oil weeping from the joint and running down in dark streaks, the low half greasier and dirtier.
  T['process_units/machine'] = () => metal({
    W: 64, seed: 3431, base: [72, 108, 86], bare: [128, 124, 116], k: 0.75, roll: 0.15, peel: 0.55, tone: 0.07, chips: 4, gloss: 0.18, rust: [118, 74, 44], boltR: 2.6, boltRust: 0.6,
    bolts: [[6, 30], [22, 30], [38, 30], [54, 30]],
    extra: (F, M, B, D, r, W) => {
      for (const y0 of [24, 36]) for (let x = 0; x < W; x++) for (let j = -1; j <= 2; j++) F.add(x, y0 + j, j === 0 ? -1.2 : j === 1 ? 0.9 : 0);
      for (let i = 0; i < 9; i++) smear(D, 4 + r() * 56, 36 + r() * 4, 10 + r() * 20, 1 + r() * 1.6, 1.3, r);
      for (let i = 0; i < 9; i++) smear(D, 4 + r() * 56, 26 + r() * 3, 6 + r() * 8, 1 + r(), 0.9, r);
    },
  });
  // Forged high-pressure shell: dark hammer-forged steel, a blue-black scale with the dished marks of the press, bare
  // grey where the scale has flaked, a narrow-gap girth weld between two forged rings.
  T['process_units/forged'] = () => {
    const W = 64, r = rng(3441), F = field(W, W), S = field(W, W), D = field(W, W);
    const base = fbm(3442, W, W, [32, 16, 8], [1.2, 0.8, 0.4]), pit = fbm(3443, W, W, [3, 1.5], [1, 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, base(x, y) + pit(x, y) * 0.35);
    for (let i = 0; i < 26; i++) dab(F, r() * W, r() * W, 4 + r() * 6, -(0.5 + r() * 0.7));
    for (let i = 0; i < 16; i++) dab(S, r() * W, r() * W, 2 + r() * 4, 1);
    for (const at of [0, 32]) weld(F, D, W, at, 1.0, 2.6, true, at + 11);
    const sc = fbm(3444, W, W, [12, 6], [1, 0.6]);
    return bake(F, (x, y) => {
      let c = mix([62, 66, 72], [86, 90, 96], clamp01(0.5 + sc(x, y)));
      if (S.at(x, y) > 0.35) c = mix(c, [112, 114, 114], clamp01(S.at(x, y)));
      const d = D.at(x, y); if (d > 0) c = shade(c, 1 - Math.min(0.3, d * 0.35));
      return c;
    }, 0.75, { gloss: 0.12, cavity: 0.18 });
  };
  // Pipe rack pipes in GOST 14202 colours: steam red, water green, gas yellow-ochre. Smooth gloss enamel over a butt
  // weld ring, sheen across the pipe, dust runs under the weld, chips with rust bleeding.
  const rackPipe = (seed, base, bare) => () => metal({
    W: 64, seed, base, bare, k: 0.6, roll: 0.14, peel: 0.3, tone: 0.06, gloss: 0.3, chips: 3, rust: [124, 72, 40],
    hseams: [[20, 0.7, 1.8]],
    extra: (F, M, B, D, r, W) => { for (let i = 0; i < 5; i++) smear(D, r() * W, 22 + r() * 4, 10 + r() * 14, 1 + r(), 0.8, r); },
  });
  T['process_units/pipe_steam'] = rackPipe(3451, [156, 56, 42], [128, 124, 116]);
  T['process_units/pipe_water'] = rackPipe(3461, [64, 124, 74], [128, 124, 116]);
  T['process_units/pipe_gas'] = rackPipe(3471, [198, 162, 62], [128, 124, 116]);
  // Radial cap of a tower or vessel head, seen along the axis: a dished head welded to the shell at the rim, a weld
  // circle where the crown plate joins the knuckle, a flanged nozzle in the middle with its bolts.
  T['process_units/cap'] = () => {
    const W = 64, r = rng(3481), F = field(W, W), M = field(W, W), roll = stretch(3482, W, 16, 1, 3), t = fbm(3483, W, W, [16, 8], [1, 0.6]);
    const dist = (x, y) => Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = dist(x, y), q = d / 26.4;
      let h = q < 1 ? 5 * Math.sqrt(Math.max(0, 1 - q * q * 0.8)) : 0;
      if (d > 26.4 && d < 30) h += 2.2 * Math.exp(-(((d - 28) / 1.2) ** 2));
      h += Math.exp(-(((d - 19) / 1.1) ** 2)) * 0.9 + (roll(x, y) - 0.5) * 0.3;
      if (d < 8) h += 2.8;
      F.set(x, y, h);
    }
    for (let a = 0; a < 6; a++) { const th = a / 6 * Math.PI * 2 + 0.3, bx = 32 + 5.4 * Math.cos(th), by = 32 + 5.4 * Math.sin(th); bolt(F, M, bx, by, 1.2, 1.2, 0.3, r); smear(M, bx, by + 1, 5, 1, 0.8, r); }
    return bake(F, (x, y) => {
      const d = dist(x, y);
      let c = d > 29.5 ? [92, 98, 104] : d > 8 ? shade([208, 212, 216], 1 + t(x, y) * 0.1) : [100, 104, 108];
      if (d > 28.6 && d <= 29.5) c = [150, 154, 158];
      const m = clamp01(M.at(x, y)); if (m > 0.05) c = mix(c, [124, 82, 54], Math.min(0.8, m));
      return c;
    }, 0.7, { gloss: 0.15 });
  };
  // Bolted closure of the ammonia converter seen from above: twelve big stud nuts with washers on a forged ring, the
  // closure plate with its own flat inspection port in the middle, grease and scale around the nuts.
  T['process_units/closure'] = () => {
    const W = 64, r = rng(3491), F = field(W, W), M = field(W, W), n = fbm(3492, W, W, [8, 4, 2], [1, 0.7, 0.4]);
    const dist = (x, y) => Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const d = dist(x, y); F.set(x, y, n(x, y) * 0.5 + (d > 22 ? 0 : 0.8) + (d < 12 ? 0.6 : 0)); }
    for (let a = 0; a < 12; a++) {
      const th = a / 12 * Math.PI * 2 + 0.26, cx = 32 + 26.4 * Math.cos(th), cy = 32 + 26.4 * Math.sin(th);
      dab(F, cx, cy, 5.2, 0.9);
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        const px = Math.abs(x + 0.5), py = Math.abs(y + 0.5);
        if (px < 3.6 && py * 0.866 + px * 0.5 < 3.2) F.add(Math.floor(cx) + x, Math.floor(cy) + y, 2.2 - (px * px + py * py) * 0.03);
      }
      dab(F, cx, cy, 1.2, -1.4);
      smear(M, cx, cy + 3, 6 + r() * 5, 1.6, 0.7, r);
    }
    return bake(F, (x, y) => {
      const d = dist(x, y);
      let c = d > 31 ? [58, 62, 66] : d > 22 ? mix([94, 98, 104], [78, 82, 88], clamp01(n(x, y) + 0.5)) : mix([120, 124, 130], [102, 106, 112], clamp01(n(x, y) + 0.5));
      const m = clamp01(M.at(x, y)); if (m > 0.05) c = mix(c, [112, 78, 52], Math.min(0.8, m));
      return c;
    }, 0.7, { gloss: 0.2, cavity: 0.2 });
  };
  // Coupling hub with its bolts, radial: a machined face inside a dark rim, four bolt heads with grease runs, and the
  // yellow paint mark that makes the spin readable.
  T['process_units/hub'] = () => {
    const W = 64, r = rng(3501), F = field(W, W), M = field(W, W);
    const dist = (x, y) => Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = dist(x, y);
      F.set(x, y, (d > 26 ? 0 : 1.6) + (d < 26 ? Math.sin(d * 2.4) * 0.12 : 0) + Math.exp(-(((d - 25.8) / 0.9) ** 2)) * 0.6);
    }
    for (const a of [0, 90, 180, 270]) {
      const t = a * Math.PI / 180, cx = 32 + 18.4 * Math.cos(t), cy = 32 + 18.4 * Math.sin(t);
      dab(F, cx, cy, 5.4, 1.5); dab(F, cx, cy, 2, -1.1); smear(M, cx, cy + 3, 6, 1.4, 0.6, r);
    }
    return bake(F, (x, y) => {
      const d = dist(x, y);
      let c = d > 26 ? [58, 61, 64] : shade([142, 146, 150], 1 + Math.sin(d * 2.4) * 0.05);
      const m = clamp01(M.at(x, y)); if (m > 0.05) c = mix(c, [86, 70, 56], Math.min(0.7, m));
      if (x >= 8 && x < 16 && y >= 28 && y < 36) c = mix(c, [226, 196, 44], 0.92);
      return c;
    }, 0.7, { gloss: 0.3 });
  };

  const MAT = {
    clad: { tex: 'process_units/cladding', P: 16 }, cbx: { tex: 'process_units/coldbox', P: 16 }, ves: { tex: 'process_units/vessel', P: 16 },
    mach: { tex: 'process_units/machine', P: 16 }, frg: { tex: 'process_units/forged', P: 16 },
    ps: { tex: 'process_units/pipe_steam', P: 16 }, pw: { tex: 'process_units/pipe_water', P: 16 }, pg: { tex: 'process_units/pipe_gas', P: 16 },
    con: { tex: 'candu_reactor/concrete', P: 32 }, yel: { tex: 'candu_reactor/yellow', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'process_units/cladding' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Upright cylinder of any height: prismY in block-high courses, each course's side texture taken from the
  // matching rows of `tex` so the bands run on; the top course carries the radial cap.
  function tower(m, name, c, r, y0, y1, mat, tex, cap) {
    let k = 0;
    for (let b = Math.floor(y0 / 16); b * 16 < y1; b++) {
      const lo = Math.max(y0, b * 16), hi = Math.min(y1, b * 16 + 16);
      if (hi <= lo) continue;
      const n0 = m.els.length, top = hi === y1;
      m.prismY(`${name}_c${k++}`, c, r, lo, hi, mat, { tex, seed: k * 3, cap: top ? cap : undefined });
      for (const e of m.els.slice(n0)) for (const d of ['north', 'south', 'east', 'west']) {
        const f = e.face[d];
        if (f && f.uv) e.face[d] = { tex: f.tex, uv: [f.uv[0], f.uv[1] + 16 * b, f.uv[2], f.uv[3] + 16 * b] };
      }
    }
  }
  // Circular platform round a tower: a square grating with a toe board, and a ladder cage up the north side.
  function platform(m, name, c, r, y) {
    m.box(`${name}_grating`, [c[0] - r - 1.5, y, c[1] - r - 1.5], [c[0] + r + 1.5, y + 0.5, c[1] + r + 1.5], 'chequer', { split: 'xz' });
    m.box(`${name}_rail`, [c[0] - r - 1.5, y + 2.4, c[1] - r - 1.5], [c[0] + r + 1.5, y + 2.9, c[1] - r - 1], 'yel', { split: '' });
  }

  // ----------------------------------------------------------------- cracked gas unit
  function crackedGas() {
    const m = mk();
    m.box('pad', [-16, -16, -16], [32, -15, 32], 'con');
    // quench tower, back west
    tower(m, 'quench', [-6, 20], 7, -15, 31, 'clad', 'process_units/cladding', 'process_units/cap');
    platform(m, 'quench_pf1', [-6, 20], 7, 8);
    platform(m, 'quench_pf2', [-6, 20], 7, 24);
    m.box('quench_vent', [-6.6, 31, 19.4], [-5.4, 32, 20.6], 'st', { split: '' });
    // caustic wash tower, back east
    tower(m, 'caustic', [24, 22], 4.5, -15, 22, 'clad', 'process_units/cladding', 'process_units/cap');
    platform(m, 'caustic_pf', [24, 22], 4.5, 12);
    // demethaniser and C2 splitter behind the cold box
    tower(m, 'demethaniser', [6, 26], 3, -15, 26, 'clad', 'process_units/cladding', 'process_units/cap');
    tower(m, 'c2_splitter', [14, 26], 3.4, -15, 31.9, 'clad', 'process_units/cladding', 'process_units/cap');
    // cold box (plate-fin exchangers in perlite) in the middle
    m.box('cold_box', [2, -15, 6], [18, 12, 18], 'cbx');
    m.box('cold_box_roof', [1.6, 12, 5.6], [18.4, 12.6, 18.4], 'st', { split: '' });
    // compressor train in front: three barrel casings on a common bedplate, turbine at the east end
    m.box('bedplate', [-14, -15, -14], [30, -13, -4], 'ci');
    for (const [k, x0, x1, r] of [[0, -13, -4, 3.6], [1, -3, 5, 3.2], [2, 6, 13, 2.8]]) {
      m.prism(`casing_${k}`, 'x', [-9, -9], r, x0, x1, 'mach', { ends: ['east', 'west'] });
      m.box(`suction_${k}`, [(x0 + x1) / 2 - 1, -9 + r - 0.5, -10], [(x0 + x1) / 2 + 1, 11, -8], 'pg', { split: 'y' });
    }
    for (const [x0, x1] of [[-4, -3], [5, 6], [13, 15]]) m.box(`coupling_guard_${x0}`, [x0, -11, -11], [x1, -7, -7], 'yel', { split: '' });
    // condensing steam turbine
    m.box('turbine_low', [15, -13, -14], [27, -9, -4], 'mach');
    m.prism('turbine', 'x', [-7, -9], 4.2, 15, 25, 'mach', { ends: ['west', 'east'] });
    m.box('turbine_steam_chest', [17, -3, -12], [22, 0, -6], 'mach', { split: '' });
    m.box('hp_steam', [18.8, 0, -9.8], [20.2, 12, -8.2], 'ps', { split: 'y' });
    m.box('condenser', [25, -15, -14], [31, -6, -4], 'ves');
    // pipe rack across the unit at y 10..12 and its bents
    for (const x of [-15, 0, 15, 30]) for (const z of [0, 4]) m.box(`bent_${x}_${z}`, [Math.min(x, 30), -15, z], [Math.min(x, 30) + 1, 10, z + 1], 'st', { split: 'y' });
    m.box('rack_beam_n', [-16, 10, 0], [32, 11, 1], 'st', { split: 'x' });
    m.box('rack_beam_s', [-16, 10, 4], [32, 11, 5], 'st', { split: 'x' });
    for (const [k, z, mat] of [[0, 1.6, 'ps'], [1, 2.8, 'pw'], [2, 4, 'pg']]) m.prism(`rack_pipe_${k}`, 'x', [11.6, z], 0.55, -16, 32, mat);
    // the cracked gas line from the quench tower top over to the first stage
    m.box('cg_line_down', [-1.2, 11, 18], [0.6, 28, 19.8], 'pg', { split: 'y' });
    m.box('cg_line_over', [-1.2, 28, 18], [0.6, 29.8, 13], 'pg', { split: '' });
    return m;
  }

  // ----------------------------------------------------------------- EDC unit
  function edc() {
    const m = mk('process_units/vessel');
    m.box('pad', [0, 0, 0], [16, 1, 16], 'con');
    // oxychlorinator: fluid bed vessel, west, with the cyclone diplegs inside the top and the outlet on its head
    tower(m, 'oxy', [5, 9], 4.4, 1, 28, 'ves', 'process_units/vessel', 'process_units/cap');
    m.box('oxy_outlet', [4.4, 28, 8.4], [5.6, 31, 9.6], 'st', { split: '' });
    m.box('oxy_air_inlet', [4, 2, 2], [6, 4, 4.6], 'pg', { split: '' });
    platform(m, 'oxy_pf', [5, 9], 4.4, 20);
    // direct chlorination reactor, east, with its overhead condenser across the top and the reflux drop
    tower(m, 'dc', [12, 10], 3.2, 1, 18, 'ves', 'process_units/vessel', 'process_units/cap');
    m.prism('dc_condenser', 'z', [12, 22], 1.8, 4, 15, 'ves', { ends: ['north', 'south'] });
    for (const z of [5, 13]) m.box(`dc_saddle_${z}`, [10.6, 18, z], [13.4, 20.4, z + 1], 'st', { split: '' });
    m.box('dc_vapour', [11.4, 18, 9.4], [12.6, 20.4, 10.6], 'st', { split: '' });
    m.box('chlorine_inlet', [14.6, 3, 9.4], [16, 4.2, 10.6], 'pg', { split: '' });
    m.box('edc_rundown', [11.4, 1, 6], [12.6, 2.2, 7.2], 'st', { split: '' });
    // ladder up the front of the oxychlorinator
    for (let y = 2; y < 20; y += 2) m.box(`rung_${y}`, [3.4, y, 3.8], [6.6, y + 0.4, 4.2], 'st', { split: '' });
    for (const x of [3, 6.6]) m.box(`stile_${x}`, [x, 1, 3.6], [x + 0.4, 20, 4.4], 'st', { split: '' });
    return m;
  }

  // ----------------------------------------------------------------- methanol converter
  function methanol() {
    const m = mk('process_units/vessel');
    m.box('pad', [0, 0, 0], [16, 1, 16], 'con');
    // circulator casing at the foot, back, on the shaft line
    m.box('circ_base', [4, 1, 10], [12, 5.4, 16], 'ci');
    m.prism('circ_casing', 'z', [8, 8], 2.6, 10, 15.4, 'mach', { ends: ['north'] });
    m.box('circ_discharge', [9.6, 10.4, 11], [11, 13, 12.4], 'pg', { split: '' });
    // converter shell (boiling water around the catalyst tubes) and its heads
    tower(m, 'shell', [8, 6], 4.2, 2, 24, 'ves', 'process_units/vessel', 'process_units/cap');
    m.box('outlet', [7.4, 1, 1], [8.6, 3, 3], 'pg', { split: '' });
    // steam drum across the top on two risers
    for (const z of [3, 9]) m.box(`riser_${z}`, [7.2, 24, z], [8.8, 26, z + 1.6], 'ps', { split: '' });
    m.prism('steam_drum', 'z', [8, 27.6], 2.6, 0.6, 12.4, 'ves', { ends: ['north', 'south'] });
    m.box('safety_valve', [7.5, 30, 4.5], [8.5, 31.6, 5.5], 'red', { split: '' });
    m.box('level_glass', [10.4, 26, 6], [11, 29.4, 6.6], 'bright', { split: '' });
    // downcomer back to the shell bottom
    m.box('downcomer', [12, 4, 11], [13.2, 26, 12.2], 'pw', { split: 'y' });
    m.box('downcomer_top', [8.8, 25, 11], [13.2, 26.2, 12.2], 'pw', { split: '' });
    return m;
  }
  function coupling(cy) {
    const m = mk('process_units/machine');
    m.prism('shaft', 'z', [8, cy], 0.8, 13, 16, 'bright');
    m.disc('hub', 'z', [8, cy], 2.2, 15.4, 15.8, 'st', 'process_units/hub', 'south');
    return m;
  }

  // ----------------------------------------------------------------- ammonia converter
  function ammonia() {
    const m = mk('process_units/forged');
    m.box('pad', [0, -16, 0], [16, -15, 16], 'con');
    // syngas circulator at the foot, back, on the shaft line (the shaft enters the back of the bottom cell)
    m.box('circ_base', [4, -15, 11], [12, -10.6, 16], 'ci');
    m.prism('circ_casing', 'z', [8, -8], 2.6, 12.2, 15.4, 'mach', { ends: ['north'] });
    m.box('circ_out', [2.4, -8.6, 9], [5, -7.4, 12.2], 'pg', { split: '' });
    // the converter: skirt, forged shell, the bolting ring and closure head on top
    m.box('skirt', [3, -15, 2], [13, -11, 12], 'ci');
    tower(m, 'shell', [8, 7], 5, -11, 26, 'frg', 'process_units/forged');
    m.prismY('bolting_ring', [8, 7], 5.8, 26, 28, 'frg');
    m.prismY('closure', [8, 7], 4.4, 28, 30, 'frg', { cap: 'process_units/closure' });
    m.box('thermowell_nozzle', [7.4, 30, 6.4], [8.6, 32, 7.6], 'st', { split: '' });
    // gas in at the bottom front, the hot outlet to the waste heat boiler on the east, the cold-shot line
    m.box('inlet', [7.2, -13, 0], [8.8, -11.4, 2], 'pg', { split: '' });
    m.box('outlet_hot', [13, -6, 6.2], [16, -4.4, 7.8], 'ps', { split: '' });
    m.box('quench_line', [13.4, -4.4, 9.4], [14.6, 20, 10.6], 'pg', { split: 'y' });
    m.box('quench_in', [12.6, 18.8, 9.4], [13.4, 20, 10.6], 'pg', { split: '' });
    // service platform at the closure and the ladder up the front
    m.box('platform', [0, 25, 0], [16, 25.5, 16], 'chequer', { split: 'xz' });
    m.box('platform_rail', [0, 27.4, 0], [16, 27.9, 0.6], 'yel', { split: '' });
    for (let y = -10; y < 25; y += 2) m.box(`rung_${y}`, [6, y, 1.2], [10, y + 0.4, 1.6], 'st', { split: '' });
    for (const x of [5.6, 10]) m.box(`stile_${x}`, [x, -11, 1], [x + 0.4, 25, 1.8], 'st', { split: '' });
    return m;
  }

  const BUILDS = {
    cracked_gas_unit: { model: crackedGas },
    edc_unit: { model: edc },
    methanol_converter: { model: methanol },
    'methanol_converter/coupling': { model: () => coupling(8), java: 'methanol_converter/partial/coupling' },
    ammonia_converter: { model: ammonia },
    'ammonia_converter/coupling': { model: () => coupling(8), java: 'ammonia_converter/partial/coupling' },
  };
  const CAT = { cracked_gas_unit: 'petrochem', edc_unit: 'chlor_alkali', methanol_converter: 'petrochem', ammonia_converter: 'reagents' };

  window.PRU = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, CAT[id.split('/')[0]], id, BUILDS[id].java),
    preview(root, id) { return PCART.realize(root, BUILDS[id].model(), id + '_preview'); },
  };
})();
