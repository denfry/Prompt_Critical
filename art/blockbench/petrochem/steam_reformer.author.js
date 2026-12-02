// Primary steam reformer of an ammonia train (3x3x3), hand-authored for Blockbench; replaces the borrowed
// tube_furnace_radiant_catalyst models. A top-fired box furnace in the manner of the AM-1360 reformers: catalyst
// tubes hang through the roof between rows of downward-firing burners, take mixed feed from inlet headers through
// pigtails, and give up reformed gas to a collector under the floor. Flue gas turns into the convection section on
// the east side and leaves by the stack stub. Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/petrochem/steam_reformer.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); REFORMER.paint('<repo>')
//   REFORMER.build('<repo>', 'steam_reformer'); PCART.save('<repo>', 'petrochem', 'steam_reformer')   — one per call
//
// Local -16..32 on every axis (anchor in the middle). Points used by code (SteamReformerBlockEntity.clientTick):
// peep doors (0 | 8 | 16, 1, -12.6) on the north wall, stack top (26.5, 32, 8), burner air registers on the roof.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, vnoise, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/steam_reformer';
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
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

  // Furnace casing: heat-resistant aluminium paint over welded plate, 1 m panels joined by a lapped, bolted seam, a scorch
  // bloom with soot runs near the top where the hot gas washes the wall.
  T.casing = () => metal({
    W: 64, seed: 401, base: [164, 166, 162], bare: [140, 138, 132], k: 0.75, roll: 0.3, peel: 0.5, tone: 0.07, chips: 3, rust: [120, 84, 56],
    extra: (F, M, B, D, r, W) => {
      for (let y = 0; y < W; y++) for (let j = -1; j <= 4; j++) F.add(j, y, j < 0 ? -1.0 : j < 3 ? 1.2 : 0);
      for (let y = 4; y < W; y += 16) bolt(F, M, 1.5, y, 1.3, 1.0, 0.4, r);
      for (let i = 0; i < 8; i++) smear(D, r() * W, 12 + r() * 4, 10 + r() * 16, 1.5 + r(), 1.2, r);
    },
    colour: (c, x, y) => (y < 12 ? mix(c, [124, 106, 84], (12 - y) / 28) : c),
  });
  // Buckstays and platform steel: rolled sections in dark primer, mill scale showing, rust bleeding from the bolt holes.
  T.steel = () => metal({
    W: 64, seed: 411, base: [66, 68, 66], bare: [110, 106, 98], k: 0.75, roll: 0.8, peel: 0.4, tone: 0.1, chips: 3, rust: [112, 66, 38],
    bolts: [[8, 8], [8, 40], [40, 24], [56, 56]], boltR: 2.2, boltRust: 0.9,
  });
  // Centrifugally cast HK-40 catalyst tube above the roof: dark oxide scale with the drawn marks of the casting along the
  // tube, flaking in patches, and temper colours (bronze, then blue) toward the roof end.
  T.tube = () => {
    const W = 64, r = rng(421), F = field(W, W), S = field(W, W), L = stretch(422, W, 1, 5, 2), n = fbm(423, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (L(x, y) - 0.5) * 0.9 + n(x, y) * 0.3);
    for (let i = 0; i < 14; i++) dab(S, r() * W, r() * W, 2 + r() * 4, 1);
    return bake(F, (x, y) => {
      let c = mix([70, 64, 58], [92, 84, 76], clamp01(0.5 + n(x, y)));
      if (S.at(x, y) > 0.4) c = mix(c, [104, 98, 92], clamp01(S.at(x, y)));
      if (y > 50) c = mix(c, y > 58 ? [78, 84, 112] : [118, 80, 60], (y - 50) / 12);
      return c;
    }, 0.7, { gloss: 0.1 });
  };
  // Mineral wool lagging under aluminium sheet on the hot headers: sheets lapped on the vertical (every 32 px), a
  // stainless strap with screws between, scorching and dirt runs, a dent where someone stood on it.
  T.cladding = () => metal({
    W: 64, seed: 431, base: [190, 192, 194], rust: [110, 104, 96], k: 0.8, roll: 0.35, peel: 0.4, tone: 0.05, dents: 4, boltR: 1.4, boltRust: 0.9,
    bolts: [[16, 6], [16, 22], [16, 38], [16, 54], [48, 6], [48, 22], [48, 38], [48, 54]],
    extra: (F, M, B, D, r, W) => {
      for (const x0 of [0, 32]) for (let y = 0; y < W; y++) for (let j = 0; j < 14; j++) F.add(x0 + j, y, 1.3 * (1 - j / 14) * (j === 0 ? 1.3 : 1));
      for (const x0 of [16, 48]) for (let y = 0; y < W; y++) for (let j = -2; j <= 2; j++) F.add(x0 + j, y, 1.0 * (1 - Math.abs(j) / 3));
      for (let i = 0; i < 7; i++) smear(D, r() * W, r() * W * 0.6, 12 + r() * 14, 1.5, 0.9, r);
    },
  });
  // Fuel gas pipe, yellow by GOST 14202 for combustible gas: gloss enamel, a butt weld ring, dust and rust runs.
  T.gas = () => metal({
    W: 64, seed: 441, base: [198, 162, 44], bare: [128, 118, 100], k: 0.6, roll: 0.14, peel: 0.4, tone: 0.07, gloss: 0.3, chips: 3, rust: [128, 78, 40],
    hseams: [[44, 0.7, 1.8]],
    extra: (F, M, B, D, r, W) => { for (let i = 0; i < 7; i++) smear(D, r() * W, 44 + r() * 4, 8 + r() * 12, 1 + r(), 0.9, r); },
  });
  // Cast-in-place concrete plinth: board-marked formwork (boards 20 cm, joints with a little grout fin), tie holes,
  // aggregate showing in the skin, air holes, one rust stain bleeding from a tie and a damp stain at the foot.
  T.concrete = () => {
    const W = 64, r = rng(451), F = field(W, W), D = field(W, W), M = field(W, W);
    const n = fbm(452, W, W, [32, 16, 8], [1, 0.6, 0.4]), g = stretch(453, W, 6, 1, 2), fine = fbm(454, W, W, [2, 1], [1, 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, n(x, y) * 0.5 + (g(x, y) - 0.5) * 0.5 + fine(x, y) * 0.35);
    for (let b = 0; b < 4; b++) { const y0 = b * 16; for (let x = 0; x < W; x++) { F.add(x, y0, 0.7 + (r() - 0.5) * 0.3); F.add(x, y0 + 1, -0.5); F.add(x, y0 + 2 + b % 2, (b % 2 ? 0.25 : -0.15)); } }
    for (let i = 0; i < 55; i++) dab(F, r() * W, r() * W, 0.9 + r() * 1.2, -0.7);
    for (let i = 0; i < 30; i++) dab(F, r() * W, r() * W, 1 + r() * 1.5, 0.45);
    for (const [x, y] of [[16, 8], [48, 8], [16, 40], [48, 40]]) { dab(F, x, y, 2.4, -1.6); smear(M, x, y + 2, 14 + r() * 10, 1.6, 0.8, r); }
    for (let i = 0; i < 5; i++) smear(D, r() * W, 40 + r() * 8, 14 + r() * 8, 3, 0.7, r);
    return bake(F, (x, y) => {
      let c = shade([166, 164, 156], 1 + n(x, y) * 0.35 + (fine(x, y) - 0) * 0.1);
      const d = D.at(x, y); if (d > 0) c = shade(c, 1 - Math.min(0.2, d * 0.2));
      const m = clamp01(M.at(x, y)); if (m > 0.05) c = mix(c, [150, 98, 62], Math.min(0.6, m));
      return c;
    }, 0.65, { cavity: 0.2 });
  };
  // Atlas (128 px, 8 px per uv unit of the old sheet): peep doors cold and lit, the burner register, the local gauge
  // board, its lamps, the maker's plate. Each region is its own little relief, bevelled at the edge so no light leaks.
  T.parts = () => {
    const out = img(128, 128), r = rng(461), S = 2;
    const blit = (im, ox, oy) => { for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) { const i = (y * im.w + x) * 4; put(out, ox + x, oy + y, [im.d[i], im.d[i + 1], im.d[i + 2]]); } };
    const rim = (w, h, x, y, v) => Math.min(x, y, w - 1 - x, h - 1 - y) < 1.5 ? v : 0;
    // peep door: cast frame with a hinged cover, a mica window; lit, the window shows the tubes against the fire
    const peep = (lit) => {
      const N = 16, F = field(N, N), M = field(N, N), n = fbm(462 + (lit ? 1 : 0), N, N, [4, 2], [1, 0.6]);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
        F.set(x, y, 1.4 + n(x, y) * 0.6 - rim(N, N, x, y, 1.2) + (d < 4.8 ? -1.0 : 0) + Math.exp(-(((d - 5.4) / 0.8) ** 2)) * 0.6);
      }
      dab(F, 13, 7, 1.6, 1.2); dab(F, 13, 9, 1.0, 0.8);
      return bake(F, (x, y) => {
        const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
        if (d < 4.8) {
          if (!lit) return mix([30, 28, 28], [58, 54, 50], clamp01(0.5 - (x + y - 16) * 0.04));
          const col = (x >= 6 && x <= 7) || (x >= 10 && x <= 11);
          return col ? [150, 50, 22] : mix([255, 222, 130], [255, 118, 30], d / 4.8);
        }
        return mix([58, 58, 56], [78, 76, 72], clamp01(0.5 + n(x, y)));
      }, 0.7, { emit: lit ? (x, y) => (Math.hypot(x + 0.5 - 8, y + 0.5 - 8) < 4.6 ? ((x >= 6 && x <= 7) || (x >= 10 && x <= 11) ? [160, 56, 24] : mix([255, 226, 140], [255, 124, 34], Math.hypot(x + 0.5 - 8, y + 0.5 - 8) / 4.6)) : null) : null });
    };
    blit(peep(false), 0, 0); blit(peep(true), 16, 0);
    // burner air register: a slotted ring seen from above, the louvre vanes stepped
    {
      const N = 16, F = field(N, N), n = fbm(471, N, N, [4, 2], [1, 0.6]);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const dx = x + 0.5 - 8, dy = y + 0.5 - 8, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx), v = ((a / (Math.PI * 2) * 12) % 1 + 1) % 1;
        F.set(x, y, 1.2 + n(x, y) * 0.4 - rim(N, N, x, y, 0.8) + (d > 7.2 ? 0 : d > 2.8 ? (v < 0.62 ? 0.6 : -1.2) : 0.8));
      }
      blit(bake(F, (x, y) => { const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8), a = Math.atan2(y + 0.5 - 8, x + 0.5 - 8), v = ((a / (Math.PI * 2) * 12) % 1 + 1) % 1; return d > 7.2 ? [62, 64, 62] : d > 2.8 ? (v < 0.62 ? [96, 98, 94] : [24, 22, 20]) : [118, 120, 116]; }, 0.7, { gloss: 0.1 }), 32, 0);
    }
    // gauge board: enamel panel, three round gauges with ticks and a red limit mark, a tag strip scratched with a stylus
    {
      const w = 48, h = 24, F = field(w, h), n = fbm(481, w, h, [8, 4], [1, 0.6]), g = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) F.set(x, y, 0.8 + n(x, y) * 0.4 - rim(w, h, x, y, 1.0));
      for (let k = 0; k < 3; k++) { const cx = 8 + k * 16, cy = 10; g.push([cx, cy]); for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const d = Math.hypot(x, y); if (d < 7) F.add(cx + x, cy + y, d > 6 ? 0.9 : d > 5 ? 0.3 : -0.5); } }
      const im = bake(F, (x, y) => {
        let c = mix([62, 94, 112], [72, 104, 122], clamp01(0.5 + n(x, y)));
        for (const [cx, cy] of g) {
          const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy);
          if (d < 7) {
            c = d > 6 ? [150, 152, 150] : d > 5 ? [36, 36, 38] : [232, 228, 212];
            if (d <= 5) {
              const a = Math.atan2(dy, dx), ang = a * 180 / Math.PI;
              if (d > 3.6 && ang > -225 && ang < 45) { const t = ((ang + 225) / 30); if (Math.abs(t - Math.round(t)) < 0.12) c = [40, 40, 40]; }
              if (ang > 20 && ang < 45 && d > 2.8) c = [190, 36, 30];
              const na = (-135 + (cx * 37 % 200) / 200 * 160 + (cx > 20 ? 30 : 0)) * Math.PI / 180;
              const px = dx * Math.sin(na) - dy * Math.cos(na), pr = dx * Math.cos(na) + dy * Math.sin(na);
              if (Math.abs(px) < 0.5 && pr > -1.5 && pr < 4.4) c = [26, 26, 26];
              if (d < 1) c = [60, 60, 60];
            }
          }
        }
        if (y >= 20 && y < 22 && x > 4 && x < 44) c = (x * 7) % 11 < 6 ? [226, 226, 214] : mix(c, [200, 200, 190], 0.6);
        return c;
      }, 0.6, { gloss: 0.1 });
      blit(im, 48, 0);
    }
    // lamps: a glass dome in a bezel, dark when off, a hot filament and bloom when on
    for (const on of [false, true]) {
      const N = 8, F = field(N, N);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4); F.set(x, y, d < 3.6 ? 2.0 * Math.sqrt(Math.max(0, 1 - (d / 3.6) ** 2)) : 0); }
      blit(bake(F, (x, y) => { const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4); return d > 3.6 ? [40, 40, 38] : on ? mix([255, 240, 190], [255, 140, 50], d / 3.6) : mix([84, 46, 34], [60, 34, 28], d / 3.6); }, 0.8, { gloss: on ? 0 : 0.5, emit: on ? (x, y) => { const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4); return d < 3.4 ? mix([255, 244, 200], [255, 140, 50], d / 3.4) : null; } : null }), 96 + (on ? 8 : 0), 0);
    }
    // maker's plate: stamped aluminium plate with a raised rim, rivets in the corners and lines of stamped lettering
    {
      const w = 32, h = 12, F = field(w, h), n = fbm(491, w, h, [8, 4], [1, 0.6]), tx = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) F.set(x, y, 0.6 + n(x, y) * 0.25 + ((x < 2 || y < 2 || x > w - 3 || y > h - 3) ? 0.8 : 0));
      for (const [rx, ry] of [[3, 3], [28, 3], [3, 8], [28, 8]]) dab(F, rx, ry, 1.5, 0.9);
      for (let line = 0; line < 3; line++) { let x = 6 + (line === 2 ? 4 : 0); const end = 26 - (line === 1 ? 3 : 0) - (line === 2 ? 5 : 0); while (x < end) { const gw = 1 + Math.floor(r() * 2); for (let j = 0; j < gw; j++) for (let t = 0; t < 2; t++) { F.add(x + j, 3 + line * 2 + t * 0, -0.5); tx.push((3 + line * 2) * w + x + j); } x += gw + 1; } }
      const set = new Set(tx);
      blit(bake(F, (x, y) => (set.has(y * w + x) ? [48, 50, 52] : mix([176, 178, 174], [190, 192, 188], clamp01(0.5 + n(x, y)))), 0.8, { gloss: 0.25 }), 0, 16);
    }
    return out;
  };

  const A = {
    peep: [0, 0, 16, 16], peep_lit: [16, 0, 16, 16], register: [32, 0, 16, 16], board: [48, 0, 48, 24],
    lamp_off: [96, 0, 8, 8], lamp_on: [104, 0, 8, 8], plate: [0, 16, 32, 12],
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    casing: { tex: 'steam_reformer/casing', P: 16 }, rsteel: { tex: 'steam_reformer/steel', P: 16 },
    tube: { tex: 'steam_reformer/tube', P: 16 }, clad: { tex: 'steam_reformer/cladding', P: 16 },
    gas: { tex: 'steam_reformer/gas', P: 16 }, concrete: { tex: 'steam_reformer/concrete', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'steam_reformer/parts', size: 128, rects: A } }),
    { particle: 'steam_reformer/casing' });

  // Upright 16-gon cut at block lines so a P = 16 texture tiles; the same helper as the BWR's.
  const TAN16 = Math.tan(Math.PI / 16);
  function cylY(m, name, c, r, y0, y1, mat, o = {}) {
    const h = r * TAN16, w = 2 * h, tex = m.mat[mat].tex, cuts = [y0];
    for (let y = Math.floor(y0 / 16) * 16 + 16; y < y1; y += 16) cuts.push(y);
    cuts.push(y1);
    let facet = o.seed || 0, n = 0;
    for (let s = 0; s + 1 < cuts.length; s++) {
      const a = cuts[s], b = cuts[s + 1], base = Math.floor(a / 16) * 16, last = s + 2 === cuts.length;
      const boxes = [[true, 0], [true, 22.5], [true, 45], [true, -22.5], [true, -45], [false, 0], [false, 22.5], [false, -22.5]];
      boxes.forEach(([wide, ang]) => {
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

  const TUBE_X = [-10, -4, 2, 8, 14], TUBE_Z = [-4, 8, 20], BURNER_Z = [2, 14], BURNER_X = [-7, 5, 17];
  function reformer(lit) {
    const m = mk();
    m.box('plinth', [-16, -16, -16], [32, -14, 32], 'concrete', { hide: ['down'] });
    // furnace legs and the reformed gas collector under the floor
    for (const x of [-14, 6, 20]) for (const z of [-12, 26]) m.box(`leg_${x}_${z}`, [x, -14, z], [x + 2, -10, z + 2], 'rsteel');
    m.prism('collector', 'x', [-12.4, 8], 1.8, -14, 22, 'clad', { ends: ['west'] });
    for (const x of TUBE_X) m.box(`outlet_${x}`, [x - 0.5, -11, 7.5], [x + 0.5, -10, 8.5], 'tube', { split: '' });
    m.prism('transfer_line', 'z', [20, -12.4], 1.8, 9.8, 32, 'clad');
    m.box('transfer_elbow', [18.2, -14.2, 6.2], [21.8, -10.6, 9.8], 'clad', { split: '' });
    // radiant box: casing with buckstays, the roof, peep doors on the north wall
    m.box('box', [-14, -10, -12], [22, 16, 28], 'casing');
    for (const x of [-14.6, -2, 10, 21.4]) {
      m.box(`buck_n_${x}`, [x - 0.6, -10, -12.8], [x + 0.6, 16, -12], 'rsteel', { hide: ['south'] });
      m.box(`buck_s_${x}`, [x - 0.6, -10, 28], [x + 0.6, 16, 28.8], 'rsteel', { hide: ['north'] });
    }
    for (const y of [-2, 9]) {
      m.box(`wale_w_${y}`, [-14.8, y, -12], [-14, y + 1, 28], 'rsteel', { hide: ['east'] });
    }
    m.box('roof', [-14.6, 16, -12.6], [22.6, 17, 28.6], 'rsteel');
    [0, 8, 16].forEach((x, i) => {
      m.decal(lit ? `glow_peep_${i}` : `peep_${i}`, [x - 2, -1, -12.6], [x + 2, 3, -12], 'rsteel', 'north', lit ? 'p.peep_lit' : 'p.peep', { hide: ['south'] });
    });
    m.decal('nameplate', [-10, 6, -12.3], [-2, 9, -12], 'casing', 'north', 'p.plate', { hide: ['south'] });
    // catalyst tubes through the roof, pigtails up to the inlet headers
    for (const z of TUBE_Z) {
      for (const x of TUBE_X) {
        m.box(`tube_${x}_${z}`, [x - 0.9, 17, z - 0.9], [x + 0.9, 24, z + 0.9], 'tube', { split: '' });
        m.box(`tube_flange_${x}_${z}`, [x - 1.2, 24, z - 1.2], [x + 1.2, 25, z + 1.2], 'rsteel', { split: '' });
        m.box(`pigtail_${x}_${z}`, [x - 0.3, 25, z - 0.3], [x + 0.3, 27.4, z + 0.3], 'tube', { split: '' });
        m.box(`pigtail_bend_${x}_${z}`, [x - 0.3, 27.1, z - 0.3], [x + 0.3, 27.7, z + 1.4], 'tube', { split: '' });
      }
      m.prism(`header_${z}`, 'x', [28.8, z + 2.2], 1.3, -13, 17, 'clad', { ends: ['west', 'east'] });
    }
    // mixed feed riser to the headers along the east end
    m.prism('feed_main', 'z', [28.8, 17.8], 1.4, -4, 24, 'clad');
    m.box('feed_drop', [16.4, 17, 22.6], [19.2, 28.8, 25.4], 'clad', { split: '' });
    // top-fired burners between the tube rows, fed from yellow fuel gas headers
    for (const z of BURNER_Z) {
      m.prism(`fuel_${z}`, 'x', [21, z + 2.6], 0.7, -12, 22, 'gas', { ends: ['west'] });
      for (const x of BURNER_X) {
        m.box(`burner_${x}_${z}`, [x - 1.6, 17, z - 1.6], [x + 1.6, 19.6, z + 1.6], 'rsteel', { split: '' });
        m.decal(`register_${x}_${z}`, [x - 1.6, 19.6, z - 1.6], [x + 1.6, 20, z + 1.6], 'rsteel', 'up', 'p.register', { hide: ['down'] });
        m.box(`burner_feed_${x}_${z}`, [x - 0.3, 20, z + 0.3], [x + 0.3, 21, z + 2.9], 'gas', { split: '' });
      }
    }
    // convection section and the stack stub on the east
    m.box('convection', [22, -10, -6], [31, 22, 22], 'casing');
    for (const y of [2, 14]) m.box(`conv_band_${y}`, [31, y, -6], [31.6, y + 1, 22], 'rsteel', { hide: ['west'] });
    m.box('conv_hood', [23, 22, 2], [30, 24, 14], 'rsteel');
    cylY(m, 'stack', [26.5, 8], 3.4, 24, 32, 'rsteel', { top: false });
    m.box('stack_lip', [22.8, 31, 4.3], [30.2, 32, 11.7], 'rsteel', { split: '' });
    // local gauge board and the firing lamp on the north side
    m.box('board_post', [-13, -14, -15], [-12, 0, -14], 'rsteel', { split: '' });
    m.decal('board', [-14, -6, -15.5], [-8, -3, -15], 'rsteel', 'north', 'p.board', { hide: ['south'] });
    m.decal(lit ? 'glow_lamp' : 'lamp', [-9.6, -2.6, -15.6], [-8.6, -1.6, -15], 'rsteel', 'north', lit ? 'p.lamp_on' : 'p.lamp_off', { hide: ['south'] });
    // stair up to the roof on the west end
    for (let k = 0; k < 9; k++) m.box(`stair_${k}`, [-16, -14 + k * 3.4, 20 - k * 3], [-14, -13.4 + k * 3.4, 23 - k * 3], 'rsteel', { split: '' });
    return m;
  }

  const BUILDS = {
    steam_reformer: { model: () => reformer(false) },
    steam_reformer_lit: { model: () => reformer(true) },
  };
  window.REFORMER = { paint, BUILDS, build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
})();
