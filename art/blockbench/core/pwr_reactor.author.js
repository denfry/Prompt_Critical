// VVER pressurised-water reactor of T2a, hand-authored for Blockbench (replaces core/reactor_vessel_wall and
// mechanics/control_rod_drive, which the installation used to borrow).
// Load inside Blockbench desktop, after the shared toolkit and the round shapes:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>')
//   build + save each model in turn (PWR.build / PWR.save, ids in PWR.ids)
//
// Two 3x3x3 segments, each modelled about its middle block (-16..32 on every axis), front to the north.
// pwr_reactor (VESSEL): the vessel stands in the cylindrical dry shield (concrete, formwork marks) on a plinth.
// Above the shield's steel cornice with its hand rail come the main flange with the stud nuts round it and the
// start of the insulated head. The four loops leave the shield in pairs on the east and west sides. Each hot
// leg sits above its cold leg, as the VVER's two rows of main nozzles do. Ex-core neutron detector channels run
// up the front past the radiation sign and the plant number.
// pwr_reactor_head (HEAD): the rest of the elliptical head and the upper unit. An open frame of posts and rings
// stands round the forest of control rod drive housings (21 here, 61 on a VVER-1000), each housing with its
// electromagnet block. The cable deck with the rod position indicator tops sits above, with the lifting
// traverse over it. The drive cooling duct comes down the west side.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const T = {};
  const C = [8, 8];

  // 3x5 pixel stencil letters for plates.
  const FONT = {
    'В': ['110', '101', '110', '101', '110'], 'Э': ['110', '001', '011', '001', '110'], 'Р': ['110', '101', '110', '100', '100'],
    '-': ['000', '000', '111', '000', '000'], '1': ['010', '110', '010', '010', '111'], '0': ['111', '101', '101', '101', '111'],
    'А': ['010', '101', '111', '101', '101'], 'О': ['010', '101', '101', '101', '010'], 'М': ['101', '111', '111', '101', '101'], 'Т': ['111', '010', '010', '010', '010'],
  };
  // s = pixel size of a letter stroke; F (optional) gets the paint film raised a little under the letters.
  function stencil(im, x, y, text, col, s = 1, F = null) {
    for (const ch of text) {
      const g = FONT[ch];
      if (g) g.forEach((row, j) => [...row].forEach((b, i) => {
        if (b === '1') for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) { put(im, x + i * s + u, y + j * s + v, col); if (F) F.add(x + i * s + u, y + j * s + v, 0.15); }
      }));
      x += 4 * s;
    }
  }
  // Radiation sign (GOST 17925) n px square: black trefoil on yellow, black border; paints albedo and a raised
  // enamelled plate into F.
  function trefoil(im, F, x0, y0, n) {
    const c = n / 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c, dy = y + 0.5 - c, d = Math.hypot(dx, dy) / c, a = Math.atan2(dy, dx) * 180 / Math.PI;
      let col = [212, 178, 44];
      const sector = (((a + 90) % 120) + 120) % 120 < 60;
      if (d < 0.16 || (d > 0.24 && d < 0.78 && sector)) col = [26, 24, 22];
      const e = Math.min(x, y, n - 1 - x, n - 1 - y);
      if (e < 2) col = [26, 24, 22];
      put(im, x0 + x, y0 + y, col); F.set(x0 + x, y0 + y, e < 1 ? 0.6 : 1);
    }
  }

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). The marks come from the VVER's
  // dry shield and upper unit: shuttered concrete with rusting tie ends, aluminium cladding lapped and screwed over
  // the insulation, chequer plate worn bright by boots, stainless drive housings in their enamelled coil blocks.
  const { wrap, ramp, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  // Value noise with cells gx px along x and gy px along y (rolling grain, plank grain, reflections); wraps.
  function aniso(seed, W, H, gx, gy) {
    if (gy >= gx) { const s = gy / gx, n = vnoise(rng(seed), W * s, H, gy); return (x, y) => n(x * s, y); }
    const s = gx / gy, n = vnoise(rng(seed), W, H * s, gx);
    return (x, y) => n(x, y * s);
  }
  // Soft ragged patches (paint chips, flash rust, smudges): 1 in the middle of a patch, 0 outside; .list = sites.
  function blobs(W, H, seed, n, rmin, rmax, rag = 0.8, sy = 1) {
    const r = rng(seed), m = new Float32Array(W * H), edge = fbm(seed + 7, W, H, [6, 3], [1, 0.7]), list = [];
    for (let i = 0; i < n; i++) {
      const cx = r() * W, cy = r() * H, rad = rmin + r() * (rmax - rmin), R = Math.ceil(rad * 2.2 / Math.min(1, sy));
      list.push([cx, cy, rad]);
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const px = wrap(cx + x, W), py = wrap(cy + y, H), d = Math.hypot(x, y * sy) / rad + edge(px, py) * rag;
        if (d < 1) m[py * W + px] = Math.max(m[py * W + px], 1 - d);
      }
    }
    const f = (x, y) => m[wrap(y, H) * W + wrap(x, W)];
    f.list = list;
    return f;
  }
  // Paint flakes knocked out of a coat: angular chips, mostly specks, some gathered round a few knocks; 1 in the
  // middle, 0 outside; .list = sites.
  function flakes(W, H, seed, n, rmin, rmax, knocks = 2) {
    const r = rng(seed), m = new Float32Array(W * H), list = [], hubs = [];
    for (let i = 0; i < knocks; i++) hubs.push([r() * W, r() * H]);
    for (let i = 0; i < n; i++) {
      const hub = hubs.length && r() < 0.6 ? hubs[Math.floor(r() * hubs.length)] : null;
      const cx = hub ? hub[0] + (r() - 0.5) * W * 0.3 : r() * W, cy = hub ? hub[1] + (r() - 0.5) * H * 0.3 : r() * H;
      const rad = Math.max(1.3, rmin + (rmax - rmin) * Math.pow(r(), 2.2)), nv = 5 + Math.floor(r() * 3), a0 = r() * 6.283, vr = [];
      for (let k = 0; k < nv; k++) vr.push(0.45 + r() * 0.75);
      list.push([cx, cy, rad]);
      const R = Math.ceil(rad * 1.3) + 1;
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const px = Math.floor(cx) + x, py = Math.floor(cy) + y, dx = px + 0.5 - cx, dy = py + 0.5 - cy;
        const t = (((Math.atan2(dy, dx) - a0) / 6.283) % 1 + 1) % 1 * nv, k = Math.floor(t), f = t - k;
        const d = Math.hypot(dx, dy) / (rad * (vr[k] * (1 - f) + vr[(k + 1) % nv] * f)), i = wrap(py, H) * W + wrap(px, W);
        if (d < 1) m[i] = Math.max(m[i], 1 - d);
      }
    }
    const fn = (x, y) => m[wrap(y, H) * W + wrap(x, W)];
    fn.list = list;
    return fn;
  }
  // Trickles running down from sources [x, y, length, strength] (rust under chips and tie holes); 0..1, wraps.
  function runs(W, H, seed, src) {
    const r = rng(seed), m = new Float32Array(W * H);
    for (const [x0, y0, len, k] of src) {
      let x = x0;
      for (let t = 0; t < len; t++) {
        x += (r() - 0.5) * 0.5;
        const a = k * Math.pow(1 - t / len, 1.3) * (0.7 + r() * 0.3), wd = 0.4 + 1.1 * (1 - t / len);
        for (let dx = -2; dx <= 2; dx++) {
          const px = Math.floor(x) + dx, w = clamp(1 - Math.abs(px + 0.5 - x) / (wd + 0.3)), i = wrap(y0 + t, H) * W + wrap(px, W);
          if (w > 0) m[i] = Math.max(m[i], a * w);
        }
      }
    }
    return (x, y) => m[wrap(y, H) * W + wrap(x, W)];
  }
  // Round pit into a height field (blowholes, dings): depth at the centre, tag written into P where it bites.
  function pit(F, P, cx, cy, rad, depth, tag) {
    const R = Math.ceil(rad) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const x = Math.floor(cx) + i, y = Math.floor(cy) + j, d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (d < 1) { F.add(x, y, -depth * (1 - d * d)); if (P && tag) P[wrap(y, F.h) * F.w + wrap(x, F.w)] = tag; }
    }
  }
  const RUST = [[62, 38, 26], [92, 54, 32], [126, 70, 38], [150, 92, 50]];
  // Paint over steel: plate waviness and orange peel in the film, chips through the primer to rusting steel, rust
  // running down from the bigger chips, grime settling in broad patches, touch-up patches of fresher paint.
  // o: base, primer, bare (chips down to stainless, no rust), chips [n, rmin, rmax], knocks, run, rust, grime,
  // grimeCol, peel, brush 'x'|'y', brushAmp, touch, touchCol, gloss, k,
  // height(x, y) and albedo(c, x, y) for the marks of the one part.
  function coat(W, H, seed, o) {
    const r = rng(seed), F = field(W, H), [cn, c0, c1] = o.chips;
    const wave = fbm(seed + 1, W, H, [W / 2, W / 4], [1, 0.5]), peel = fbm(seed + 2, W, H, [3, 1.5], [1, 0.6]);
    const brush = o.brush ? (o.brush === 'x' ? aniso(seed + 3, W, H, 22, 1.2) : aniso(seed + 3, W, H, 1.2, 22)) : null;
    const chip = flakes(W, H, seed + 4, cn, c0, c1, 0), rusty = fbm(seed + 5, W, H, [6, 3], [1, 0.6]);
    const touch = o.touch ? blobs(W, H, seed + 6, o.touch, W / 9, W / 5, 0.45) : null;
    const run = runs(W, H, seed + 7, chip.list.filter((c) => c[2] > (c0 + c1) / 2)
      .map(([x, y, rad]) => [x, y + rad * 0.6, (o.run || 14) * (0.5 + r()), 0.3 + r() * 0.4]));
    const grime = fbm(seed + 8, W, H, [W / 2, W / 4, 8], [1, 0.6, 0.35]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = chip(x, y);
      let h = wave(x, y) * 0.9 + peel(x, y) * Math.min(o.peel == null ? 0.03 : o.peel, 0.03) + (brush ? (brush(x, y) - 0.5) * 0.1 : 0);
      if (c > 0.1) h -= smooth(0.1, 0.2, c) * 0.6 + smooth(0.4, 0.55, c) * 0.25;
      if (o.height) h += o.height(x, y);
      F.set(x, y, h);
    }
    return bake(F, (x, y) => {
      const c = chip(x, y);
      let col = shade(o.base, 1 + wave(x, y) * 0.05 + (brush ? (brush(x, y) - 0.5) * 0.07 * Math.min(o.brushAmp || 0.3, 0.3) : 0) + peel(x, y) * 0.012);
      if (touch && touch(x, y) > 0.12) col = mix(col, o.touchCol || shade(o.base, 1.07), 0.8);
      if (c > 0.1) col = c < 0.4 ? (o.primer || [118, 62, 44]) : o.bare ? shade(o.bare, 1 + rusty(x, y) * 0.1) : ramp(RUST, 2 + rusty(x, y) * 3);
      const ru = run(x, y);
      if (ru > 0.02) col = mix(col, RUST[2], ru * (o.rust == null ? 0.6 : o.rust));
      const g = grime(x, y) - 0.08;
      if (g > 0) col = mix(col, o.grimeCol || [62, 58, 50], clamp(g * (o.grime || 0.6) * 2));
      return o.albedo ? o.albedo(col, x, y) : col;
    }, o.k || 0.6, { gloss: o.gloss || 0, cavity: 0.1 });
  }

  // Shield concrete cast in board formwork, a 2 m tile: 25 cm boards each with its own set and plank grain, the
  // vertical joint of two shutter panels, form ties on a 0.5 m grid with the cut tie ends rusting and streaking down,
  // a lift line between pours, blowholes.
  T['pwr_reactor/concrete'] = () => {
    const W = 128, r = rng(3101), F = field(W, W), P = new Uint8Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const bd = [];
    for (let i = 0; i < 8; i++) bd.push({ set: (r() - 0.5) * 0.6, tone: (r() - 0.5) * 0.06, s: r() * W });
    const plank = aniso(3102, W, W, 36, 2), blot = fbm(3103, W, W, [64, 32, 16], [1, 0.6, 0.35]), fine = fbm(3104, W, W, [3, 1.5], [1, 0.7]);
    const seam = aniso(3105, W, W, 40, 1), lift = (x) => 47 + Math.round(Math.sin(x * 2 * Math.PI / W + 2) * 1.2);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = bd[(y >> 4) + (x >= 64 ? 3 : 0) & 7];
      let h = b.set + (plank(x + b.s, y) - 0.5) * 0.3 + fine(x, y) * 0.16 + blot(x, y) * 0.5;
      if (y % 16 === 0 && seam(x, y) > 0.3) { h -= 0.35; P[I(x, y)] = 7; }
      if (x % 64 === 63) { h -= 0.6; P[I(x, y)] = 2; }
      if (y === lift(x)) { h -= 0.5; P[I(x, y)] = 2; }
      F.set(x, y, h);
    }
    for (let k = 0, made = 0; k < 400 && made < 44; k++) {
      const x = r() * W, y = r() * W, rad = 0.5 + r() * r() * 1.3;
      if (blot(x, y) + (r() - 0.5) * 0.5 < 0.05) continue;
      pit(F, P, x, y, rad, 0.9, rad > 1 ? 3 : 8); made++;
    }
    const ties = [];
    for (let y = 8; y < W; y += 32) for (let x = 16; x < W; x += 32) {
      const tx = x + Math.round((r() - 0.5) * 2), ty = y + Math.round((r() - 0.5) * 2);
      pit(F, P, tx, ty, 1.8, 1.4, 5); P[I(tx, ty)] = 6; ties.push([tx, ty + 1.5, 8 + r() * 22, 0.35 + r() * 0.35]);
    }
    const rust = runs(W, W, 3106, ties);
    return bake(F, (x, y) => {
      const b = bd[(y >> 4) + (x >= 64 ? 3 : 0) & 7], t = P[I(x, y)];
      let c = mix([158, 156, 148], [130, 129, 124], clamp(0.5 + blot(x, y) * 1.7));
      c = shade(c, 1 + b.tone + (plank(x + b.s, y) - 0.5) * 0.03);
      if (t === 7) c = shade(c, 0.9); else if (t === 2) c = shade(c, 0.86); else if (t === 3) c = mix(c, [98, 96, 92], 0.5);
      else if (t === 8) c = shade(c, 0.9); else if (t === 5) c = [84, 82, 78]; else if (t === 6) c = [110, 64, 40];
      const ru = rust(x, y);
      return ru > 0.02 ? mix(c, [136, 94, 64], ru * 0.55) : c;
    }, 0.6, { cavity: 0.15 });
  };
  // Plinth concrete: a denser, darker pour finished with a power float, swirl marks of the float, oil stains and
  // black scuffs from the floor traffic, a fine crazing of surface cracks.
  T['pwr_reactor/concrete_dark'] = () => {
    const W = 64, r = rng(3112), F = field(W, W), P = new Uint8Array(W * W), S = new Float32Array(W * W);
    const blot = fbm(3114, W, W, [32, 16], [1, 0.5]), stain = blobs(W, W, 3115, 3, 4, 8, 0.9), crazing = cells(W, W, 5, 3113);
    // float marks: overlapping arcs of the blade sweep (radius 24-30 px), sheen in the albedo only
    for (let k = 0; k < 4; k++) {
      const cx = r() * W, cy = r() * W, rad = 24 + r() * 6, a0 = r() * 6.283, span = 1.2 + r() * 0.8;
      for (let t = 0; t < span; t += 0.5 / rad) for (const dw of [0, 1]) {
        const x = wrap(cx + Math.cos(a0 + t) * (rad + dw), W), y = wrap(cy + Math.sin(a0 + t) * (rad + dw), W);
        S[y * W + x] = (k % 2 ? 0.03 : -0.03);
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      F.set(x, y, blot(x, y) * 0.3 - (crazing(x, y).gap < 1.1 ? 0.12 : 0)); // power-floated: dense and almost flat
    }
    for (let k = 0; k < 3; k++) {
      let x = r() * W, y = r() * W, a = r() * 6.28;
      for (let t = 0; t < 8 + r() * 10; t++) { F.add(x, y, -0.2); P[wrap(y, W) * W + wrap(x, W)] = 1; a += (r() - 0.5) * 0.8; x += Math.cos(a); y += Math.sin(a); }
    }
    return bake(F, (x, y) => {
      const hsh = ((x * 73856093) ^ (y * 19349663) ^ 3112) & 255; // fines in the surface
      let c = shade([114, 112, 106], 1 + blot(x, y) * 0.12 + S[y * W + x] + (hsh / 255 - 0.5) * 0.04);
      const s = stain(x, y);
      if (s > 0) c = mix(c, [82, 78, 70], clamp(s * 1.6) * 0.35);
      if (crazing(x, y).gap < 1.1) c = shade(c, 0.9);
      return P[y * W + x] ? shade(c, 0.9) : c;
    }, 0.6, { gloss: 0.08, cavity: 0.12 });
  };
  // Aluminium cladding over the insulation of the head and the loop legs: 0.5 m sheets lapped downwards (the upper
  // sheet over the lower), a vertical lap at the tile edge, self-tapping screws with bonded washers along the laps,
  // dull oxide mottling, the dents of careless boots and a grey run of dirt washed down from each lap.
  T['pwr_reactor/clad'] = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W);
    const mott = fbm(3116, W, W, [16, 6], [1, 0.5]), roll = aniso(3117, W, W, 30, 1.4), dent = (x, y) => { const d = Math.hypot(x - 20.5, y - 40.5); return d < 4 ? 1 - d / 4 : 0; }; // one boot dent
    const dirt = runs(W, W, 3119, [[9, 1, 18, 0.35], [30, 33, 14, 0.3], [47, 1, 24, 0.4], [55, 33, 10, 0.25]]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ly = y % 32;
      let h = mott(x, y) * 0.3 + (roll(x, y) - 0.5) * 0.1 - dent(x, y) * 0.35 + (31 - ly) * 0.02;
      if (ly === 31) { h -= 0.8; K[y * W + x] = 1; } else if (ly === 0) { h += 0.5; K[y * W + x] = 2; }
      if (x === 63) { h -= 0.5; K[y * W + x] = 1; }
      F.set(x, y, h);
    }
    for (const sy of [3, 35]) for (let sx = 6; sx < W; sx += 16) for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { F.add(sx + i, sy + j, 0.9); K[(sy + j) * W + sx + i] = 3; }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 3) return [150, 152, 154];
      let c = shade([176, 179, 180], 1 + mott(x, y) * 0.08 + (roll(x, y) - 0.5) * 0.04);
      if (k === 1) c = shade(c, 0.78); else if (k === 2) c = shade(c, 1.06);
      const d = dirt(x, y);
      return d > 0.02 ? mix(c, [128, 126, 118], d * 0.6) : c;
    }, 0.6, { gloss: 0.15, cavity: 0.15 });
  };
  // Pale grey-green enamel of the upper unit steelwork: sprayed, a little orange peel, chipped at the knocks and
  // rusting in the chips, touched up by brush in a slightly different green.
  T['pwr_reactor/paint'] = () => coat(64, 64, 3121, {
    base: [136, 156, 142], primer: [124, 70, 50], chips: [10, 0.6, 3], knocks: 2, run: 12, rust: 0.5, grime: 0.35, grimeCol: [100, 106, 96],
    touch: 2, touchCol: [128, 152, 138], peel: 0.25, gloss: 0.1,
  });
  // Control rod drive housing: the stainless pressure tube with the electromagnet coil blocks clamped on it, a 10 px
  // block in blue-grey enamel every 16 px with chamfered edges and a cable gland, the bare tube between them.
  T['pwr_reactor/drive'] = () => {
    const W = 64, F = field(W, W), grain = aniso(3132, W, W, 1.2, 20), peel = fbm(3133, W, W, [3, 1.5], [1, 0.6]), chip = flakes(W, W, 3134, 6, 0.6, 2, 2);
    const band = (y) => y % 16 < 10;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ly = y % 16;
      let h = band(y) ? 1.4 + peel(x, y) * 0.15 - (ly === 0 || ly === 9 ? 0.4 : 0) - chip(x, y) * 0.4 : (grain(x, y) - 0.5) * 0.2;
      if (ly === 4 && x % 32 >= 20 && x % 32 < 24) h += 1.2;
      F.set(x, y, h);
    }
    return bake(F, (x, y) => {
      const ly = y % 16;
      if (band(y)) {
        if (ly === 4 && x % 32 >= 20 && x % 32 < 24) return [50, 50, 52];
        return chip(x, y) > 0.2 ? [140, 142, 146] : shade([64, 76, 92], 1 + peel(x, y) * 0.06 + (ly === 0 ? 0.15 : 0));
      }
      return shade([150, 154, 158], 1 + (grain(x, y) - 0.5) * 0.08 - (ly === 15 ? 0.15 : 0));
    }, 0.6, { gloss: 0.25, cavity: 0.15 });
  };
  // Safety yellow on the hand rail and the traverse: brushed along the rail, rubbed thin where hands run, chipped.
  T['pwr_reactor/yellow'] = () => {
    const rub = blobs(32, 32, 3142, 2, 3, 6, 0.6, 3);
    return coat(32, 32, 3141, {
      base: [198, 162, 48], primer: [146, 86, 58], chips: [6, 0.6, 2], knocks: 1, run: 6, rust: 0.4, grime: 0.35, grimeCol: [110, 96, 60],
      brush: 'x', brushAmp: 0.5, peel: 0.15, gloss: 0.12,
      albedo: (c, x, y) => { const v = rub(x, y); return v > 0.2 ? mix(c, [214, 190, 116], clamp((v - 0.2) * 2) * 0.35) : c; },
    });
  };
  // Main flange from above: the machined face turned in fine rings, the O-ring groove, the ring of stud holes with
  // anti-seize grease round their mouths, the chamfered outer edge; an oil film and dust.
  T['pwr_reactor/flange'] = () => {
    const W = 128, F = field(W, W), K = new Uint8Array(W * W), oil = fbm(3152, W, W, [32, 12], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 64, dy = y + 0.5 - 64, d = Math.hypot(dx, dy) / 64, a = Math.atan2(dy, dx);
      let h = Math.sin(d * 180) * 0.05, k = 0;
      if (Math.abs(d - 0.7) < 0.018) { h = -1; k = 1; }
      if (d > 0.97) { h = -(d - 0.97) * 40; k = 2; }
      const n = Math.round(a / (Math.PI / 16)), na = n * Math.PI / 16, hx = dx - Math.cos(na) * 55, hy = dy - Math.sin(na) * 55, hd = Math.hypot(hx, hy);
      if (hd < 3.4) { h = -2.5; k = 3; } else if (hd < 5) k = 4;
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 3) return [44, 44, 46];
      let c = [152, 156, 160];
      if (k === 1) c = [96, 98, 102]; else if (k === 2) c = [112, 116, 120]; else if (k === 4) c = [118, 120, 120];
      const o = oil(x, y);
      return o > 0.05 ? mix(c, [112, 110, 104], clamp(o * 3) * 0.25) : c;
    }, 0.6, { gloss: 0.3, cavity: 0.15 });
  };
  // Shield top from above: steel tread plate in four quadrants about the vessel opening, raised lentils turning
  // ninety degrees cell by cell, their tops worn bright by boots, dirt in the hollows, countersunk screws along the
  // quadrant joints, a yellow painted safety edge round the rim, worn.
  T['pwr_reactor/floor'] = () => {
    const W = 128, F = field(W, W), K = new Uint8Array(W * W), wear = fbm(3162, W, W, [32, 12], [1, 0.5]), dirt = fbm(3163, W, W, [8, 3], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 64, y + 0.5 - 64) / 64;
      const cx = Math.floor(x / 8), cy = Math.floor(y / 8), u = x % 8 - 3.5, v = y % 8 - 3.5, s = (cx + cy) % 2 ? 1 : -1;
      const a = (u + s * v) / Math.SQRT2, b = (u - s * v) / Math.SQRT2;
      let h = 0, k = 0;
      if ((a / 3.2) ** 2 + (b / 0.95) ** 2 < 1) { h = 0.9; k = 1; }
      if (x === 64 || y === 64 || x === 63 || y === 63) { h = -0.7; k = 2; }
      if ((x === 64 || y === 64) && Math.hypot(x - 64, y - 64) % 16 < 1.5 && Math.hypot(x - 64, y - 64) > 4) { h = 0.2; k = 3; }
      if (d > 0.93) { h = 0.3; k = 4; }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x], w = clamp(0.5 + wear(x, y) * 1.4);
      if (k === 4) return mix([170, 140, 46], [112, 104, 90], clamp(wear(x, y) * 2 + 0.2) * 0.6);
      if (k === 2) return [54, 54, 54];
      if (k === 3) return [130, 130, 128];
      let c = shade([98, 100, 102], 1 + wear(x, y) * 0.1);
      if (k === 1) c = mix(c, [158, 160, 160], w * 0.6);
      else if (dirt(x, y) > 0) c = mix(c, [72, 66, 56], clamp(dirt(x, y) * 2) * 0.5);
      return c;
    }, 0.6, { gloss: 0.1, cavity: 0.2 });
  };
  // Cable deck from above: painted steel grating, load bars every 8 px and cross bars every 16, and in the gaps the
  // drive cables running below, black and grey, with the dark of the deck under them.
  T['pwr_reactor/grating'] = () => {
    const W = 128, F = field(W, W), K = new Uint8Array(W * W), chip = flakes(W, W, 3172, 30, 0.5, 1.6, 4), cab = fbm(3173, W, W, [32, 8], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const bar = x % 8 < 2, cross = y % 16 < 2;
      let h, k;
      if (bar) { h = 3; k = 1; } else if (cross) { h = 2.6; k = 2; }
      else {
        const cy = y + Math.sin(x * 0.09817) * 1.5, lane = Math.floor(cy / 7), u = (cy % 7) / 7;
        h = -4 + Math.sin(u * Math.PI) * 1.2; k = lane % 3 === 0 ? 3 : lane % 3 === 1 ? 4 : 5;
        if (Math.floor(x / 24) % 2 === 0 && x % 24 === 12) { h += 0.4; k = 6; } // cable tie
      }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 3 || k === 4 || k === 5) { // rubber cable, one soft highlight stripe on the lit side, darker with depth
        const cy = y + Math.sin(x * 0.09817) * 1.5, u = (cy % 7) / 7, base = k === 3 ? 52 : k === 4 ? 46 : 42;
        const v = base + (u > 0.2 && u < 0.4 ? 14 : 0);
        return [v, v, v + 2];
      }
      if (k === 6) return [150, 152, 146];
      return chip(x, y) > 0.15 ? [104, 76, 58] : shade([144, 154, 146], k === 2 ? 0.94 : 1);
    }, 0.45, { cavity: 0.2 });
  };
  // Plates on the shield front (painted at 128 x 64, the rects stay in the 64 px layout): the radiation sign, the
  // type plate and the unit number plate, enamelled steel with screwed corners and stencilled letters.
  T['pwr_reactor/plates'] = () => {
    const im = img(128, 64), F = field(128, 64), peel = fbm(3182, 128, 64, [3, 1.5], [1, 0.6]);
    trefoil(im, F, 0, 0, 48);
    const plate = (x0, y0, w, h, col, border) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const e = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y);
        put(im, x, y, border && (y - y0 < 2 || y0 + h - 1 - y < 2) ? [40, 40, 40] : shade(col, 1 + peel(x, y) * 0.06)); F.set(x, y, e < 1 ? 0.6 : 1 + peel(x, y) * 0.05);
      }
      for (const [sx, sy] of [[x0 + 2, y0 + 2], [x0 + w - 3, y0 + 2], [x0 + 2, y0 + h - 3], [x0 + w - 3, y0 + h - 3]]) { put(im, sx, sy, [150, 150, 146]); F.add(sx, sy, 0.6); }
    };
    plate(52, 0, 76, 24, [226, 222, 208], true);
    stencil(im, 56, 6, 'ВВЭР-1000', [30, 30, 30], 2, F);
    plate(52, 28, 76, 20, [70, 74, 72], false);
    stencil(im, 60, 32, 'РО-1', [226, 222, 208], 2, F);
    const out = bake(F, (x, y) => PCART.get(im, x, y), 0.6, { gloss: 0.3, cavity: 0.1 });
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (!((x < 48 && y < 48) || (x >= 52 && y < 24) || (x >= 52 && y >= 28 && y < 48))) out.d[(y * 128 + x) * 4 + 3] = 0;
    return out;
  };

  const MAT = {
    conc: { tex: 'pwr_reactor/concrete', P: 32 }, cdk: { tex: 'pwr_reactor/concrete_dark', P: 16 },
    clad: { tex: 'pwr_reactor/clad', P: 16 }, pnt: { tex: 'pwr_reactor/paint', P: 16 }, drv: { tex: 'pwr_reactor/drive', P: 16 },
    yel: { tex: 'pwr_reactor/yellow', P: 8 },
  };
  const ATLAS = { pl: { tex: 'pwr_reactor/plates', size: 64, rects: { sign: [0, 0, 24, 24], name: [26, 0, 38, 12], number: [26, 14, 38, 10] } } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, ATLAS), { particle: particle || 'pwr_reactor/concrete' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Main loop pipe leaving the shield sideways: insulated leg, a bare flange at the block face.
  function leg(m, name, side, y, z, r) {
    const [a0, a1, f0, f1] = side > 0 ? [26, 30.6, 30.6, 32] : [-14.6, -10, -16, -14.6];
    m.prism(`${name}_pipe`, 'x', [y, z], r, a0, a1, 'clad', { split: '' });
    m.prism(`${name}_flange`, 'x', [y, z], r + 0.9, f0, f1, 'st', { split: '', ends: [side > 0 ? 'east' : 'west'] });
  }

  function vessel() {
    const m = mk();
    m.box('plinth', [-15.5, -16, -15.5], [31.5, -13, 31.5], 'cdk');
    m.cylY('shield', C, 21, -13, 19, 'conc');
    m.cylY('cornice', C, 22.6, 19, 21, 'pnt', { cap: 'pwr_reactor/floor', bottom: true });
    m.ringY('rail', C, 22.4, 0.6, 26, 26.8, 'yel');
    m.ringY('rail_mid', C, 22.4, 0.5, 23.4, 24, 'yel');
    for (let k = 0; k < 16; k++) if (k % 2 === 0) m.postY(`rail_post_${k}`, C, 22.1, k * 22.5, 0.6, 21, 26.8, 'yel', { split: '' });
    // main flange, stud nuts, the insulated head going up into the head segment
    m.cylY('flange', C, 14.4, 21, 24.6, 'st', { cap: 'pwr_reactor/flange' });
    for (let k = 0; k < 16; k++) {
      const a = (k + 0.5) * Math.PI / 8, x = 8 + 12.4 * Math.cos(a), z = 8 + 12.4 * Math.sin(a);
      m.box(`nut_${k}`, [x - 0.7, 24.6, z - 0.7], [x + 0.7, 26, z + 0.7], 'bright', { split: '' });
    }
    m.cylY('head', C, 11.6, 24.6, 32, 'clad', { seed: 3 });
    // four loops: hot legs above the cold legs, two each side
    for (const s of [1, -1]) {
      leg(m, `hot_${s}_n`, s, 15, 1.5, 2.4);
      leg(m, `cold_${s}_s`, s, 8, 14.5, 2.4);
      // colour bands by GOST 14202 at the flanges: hot water red-brown edge, cold water green
      const xb = s > 0 ? [29.4, 30.2] : [-14.2, -13.4];
      m.prism(`hot_band_${s}`, 'x', [15, 1.5], 2.55, xb[0], xb[1], 'red', { split: '' });
      m.prism(`cold_band_${s}`, 'x', [8, 14.5], 2.55, xb[0], xb[1], 'green', { split: '' });
    }
    // front: ex-core detector channels up the shield, the sign and the plant number
    for (const x of [-1, 1]) m.box(`ionch_${x}`, [x, -13, -12.4], [x + 1, 20, -11.4], 'st', { split: 'y' });
    m.box('ionch_box', [-2, 10, -13.4], [3, 14, -11.4], 'pnt', { split: '' });
    m.decal('sign', [5, 3, -13.5], [11, 9, -12.8], 'pnt', 'north', 'pl.sign');
    m.decal('name', [3.9, 11, -13.5], [12.1, 13.6, -12.8], 'pnt', 'north', 'pl.name');
    m.decal('number', [16, -15.2, -15.9], [24, -13.6, -15.4], 'cdk', 'north', 'pl.number');
    // plinth front: access hatch into the cavity under the vessel
    m.box('hatch', [3, -15.4, -15.9], [13, -13.2, -15.4], 'pnt', { split: '' });
    m.box('hatch_wheel', [7.4, -14.6, -16], [8.6, -13.8, -15.9], 'red', { split: '' });
    return m;
  }

  function head() {
    const m = mk('pwr_reactor/paint');
    // the rest of the head, stepping in like the ellipse it is
    m.cylY('dome_0', C, 11.6, -16, -12, 'clad', { seed: 3 });
    m.cylY('dome_1', C, 10, -12, -10, 'clad', { seed: 5, cap: 'pwr_reactor/flange' });
    // upper unit frame: support ring, eight posts, a middle band and the deck ring
    m.ringY('frame_ring_0', C, 14.2, 1.6, -12, -10, 'pnt');
    m.ringY('frame_ring_1', C, 14.2, 1, 4, 5.4, 'pnt');
    for (let k = 0; k < 8; k++) m.postY(`post_${k}`, C, 13.6, k * 45, 1.4, -10, 19, 'pnt');
    // drive housings with their electromagnet blocks and position indicator tops
    let n = 0;
    for (const dx of [-9, -4.5, 0, 4.5, 9]) for (const dz of [-9, -4.5, 0, 4.5, 9]) {
      if (Math.abs(dx) === 9 && Math.abs(dz) === 9) continue;
      const x = 8 + dx, z = 8 + dz, i = n++;
      m.box(`crd_${i}`, [x - 0.8, -10, z - 0.8], [x + 0.8, 24, z + 0.8], 'st', { split: 'y' });
      m.box(`crd_coil_${i}`, [x - 1.3, 4 + (i % 3), z - 1.3], [x + 1.3, 13 + (i % 3), z + 1.3], 'drv', { split: '' });
      m.box(`crd_top_${i}`, [x - 1.1, 24, z - 1.1], [x + 1.1, 26.4, z + 1.1], 'pnt', { split: '' });
      m.box(`crd_plug_${i}`, [x - 0.5, 26.4, z - 0.5], [x + 0.5, 27, z + 0.5], 'red', { split: '' });
    }
    // cable deck with its rail, cable trays round the edge
    m.cylY('deck', C, 14.6, 19, 20, 'pnt', { cap: 'pwr_reactor/grating', bottom: true });
    m.ringY('deck_rail', C, 14.6, 0.5, 23.4, 24, 'yel');
    for (let k = 0; k < 8; k++) m.postY(`deck_post_${k}`, C, 14.35, k * 45 + 22.5, 0.5, 20, 24, 'yel', { split: '' });
    m.box('tray_n', [1, 20, -4.6], [15, 21.2, -3.4], 'ci', { split: '' });
    m.box('tray_s', [1, 20, 19.4], [15, 21.2, 20.6], 'ci', { split: '' });
    // lifting traverse: three ties to a hub, the crane eye
    for (const a of [90, 225, 315]) m.postY(`tie_${a}`, C, 9, a, 1, 20, 29, 'yel', { split: '' });
    m.box('hub', [5, 28, 5], [11, 30, 11], 'yel', { split: '' });
    m.box('eye', [7, 30, 7.4], [9, 32, 8.6], 'st', { split: '' });
    // drive cooling duct down the west side, fan housing at its foot
    m.box('duct', [-14.4, -6, 4], [-10.4, 18, 12], 'pnt', { split: 'y' });
    m.box('duct_elbow', [-10.4, 14, 5], [-6, 18, 11], 'pnt', { split: '' });
    m.box('fan', [-15.4, -12, 3], [-9.4, -6, 13], 'pnt', { split: '' });
    m.box('fan_motor', [-14.4, -11, -1], [-10.4, -7, 3], 'green', { split: '' });
    return m;
  }

  const BUILDS = {
    pwr_reactor: { model: vessel },
    pwr_reactor_head: { model: head },
  };

  window.PWR = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'core', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, vessel().merge(head(), 0, 48, 0, 'h_'), 'pwr_reactor_preview'); },
  };
})();
