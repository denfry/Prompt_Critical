// AM-1 type graphite channel power reactor of T1, hand-authored for Blockbench (replaces the plain
// core/reactor_vessel_wall cube both segments used to borrow).
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (it shares the PWR's
// concrete, cladding, paint and lettering):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/power_reactor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); AM1.paint('<repo>')
//   build + save each model in turn (AM1.build / AM1.save, ids in AM1.ids)
//
// Two 3x3x3 segments about their middle blocks (-16..32), front to the north.
// power_reactor (CORE): the graphite stack is hidden in a square concrete block with steel corner angles. Along
// the north side runs the distributing header (cold water, green band) and along the south side the
// collecting header (hot water, red band). From each header the individual channel pipes rise up the wall to
// the top, the curtain of thin pipes every channel reactor has. Radiation sign and the plant plate are on the front.
// power_reactor_drives (DRIVES): the steel top plate and the round central plug. It carries the grid of
// channel heads, with the channel pipes coming over the edge to them. Four control rod servo drives stand tall
// among the heads. The refuelling bridge spans the top on two columns, with its trolley and the cask hanging
// on the ropes.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const T = {};
  const C = [8, 8];

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). The AM-1's own marks: the steel
  // top plug drilled for the channels, the blue-grey enamel of the refuelling bridge, a sand-cast lead cask.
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

  // Central plug from above: a thick steel plate machined flat, the channel holes on a square lattice (12 px pitch),
  // each counterbored with a ring and a stamped number dot beside it, dust settled in the counterbores, the outer
  // gap round the plug dark.
  T['power_reactor/plug'] = () => {
    const W = 128, F = field(W, W), K = new Uint8Array(W * W), mill = fbm(3202, W, W, [32, 12, 4], [1, 0.5, 0.25]), dust = fbm(3203, W, W, [16, 5], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 64, y + 0.5 - 64) / 64, hx = (x % 12) - 4.5, hy = (y % 12) - 4.5, hd = Math.hypot(hx, hy);
      let h = mill(x, y) * 0.3, k = 0;
      if (d < 0.9) {
        if (hd < 1.9) { h = -3; k = 1; } else if (hd < 3.3) { h = -0.6; k = 2; }
        if (hx > 4.5 && hx < 6.5 && hy > 3.5 && hy < 5.5) { h -= 0.3; k = 3; }
      }
      if (d > 0.95) { h = -1.5 - (d - 0.95) * 20; k = 4; }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 1) return [30, 30, 32];
      if (k === 4) return [74, 76, 78];
      let c = shade([116, 120, 122], 1 + mill(x, y) * 0.08);
      if (k === 2) c = mix(shade(c, 0.9), [128, 122, 108], clamp(dust(x, y) * 2 + 0.3) * 0.5);
      if (k === 3) c = shade(c, 0.75);
      return c;
    }, 0.6, { gloss: 0.15, cavity: 0.15 });
  };
  // Blue-grey enamel of the refuelling bridge: sprayed on the box girders and columns, worn at the edges of the
  // traffic, chipped to red primer with rust, grease from the trolley wheels gathered low.
  T['power_reactor/bridge'] = () => coat(64, 64, 3211, {
    base: [86, 102, 120], primer: [122, 66, 48], chips: [11, 0.6, 3], knocks: 2, run: 14, rust: 0.5, grime: 0.45, grimeCol: [64, 66, 66],
    peel: 0.2, gloss: 0.12, touch: 1, touchCol: [92, 108, 126],
  });
  // Lead-filled refuelling cask: a heavy sand-cast steel shell painted dark grey, the casting's sand grain and a few
  // shrink pits under the paint, the two lifting bands in yellow, chipped where the slings bite.
  T['power_reactor/cask'] = () => {
    const W = 64, band = (y) => (y >= 8 && y < 12) || (y >= 52 && y < 56), sand = fbm(3222, W, W, [2, 1], [1, 0.8]), r = rng(3223);
    const pits = [];
    for (let k = 0; k < 14; k++) pits.push([r() * W, r() * W, 0.6 + r() * 1.2]);
    const inPit = (x, y) => pits.some(([px, py, pr]) => Math.hypot(wrap(x - px + 32, W) - 32, wrap(y - py + 32, W) - 32) < pr);
    return coat(W, W, 3221, {
      base: [72, 74, 76], primer: [110, 62, 46], chips: [9, 0.6, 2.6], knocks: 2, run: 10, rust: 0.5, grime: 0.3, grimeCol: [60, 58, 54],
      peel: 0.1, gloss: 0.05,
      height: (x, y) => sand(x, y) * 0.35 + (band(y) ? 0.9 : 0) - (inPit(x, y) ? 0.8 : 0),
      albedo: (c, x, y) => (band(y) && c[2] > 60 && Math.abs(c[0] - c[2]) < 20 ? shade([196, 162, 46], 1 + sand(x, y) * 0.1) : c),
    });
  };
  // Trefoil and the plant plate (painted at 128 x 64, the rects stay in the 64 px layout), lettered like the PWR's.
  const GLYPH = { 'А': ['010', '101', '111', '101', '101'], 'М': ['101', '111', '111', '101', '101'], '-': ['000', '000', '111', '000', '000'], '1': ['010', '110', '010', '010', '111'] };
  T['power_reactor/plates'] = () => {
    const im = img(128, 64), F = field(128, 64), peel = fbm(3232, 128, 64, [3, 1.5], [1, 0.6]);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      const dx = x + 0.5 - 24, dy = y + 0.5 - 24, d = Math.hypot(dx, dy) / 24, a = Math.atan2(dy, dx) * 180 / Math.PI;
      let col = [212, 178, 44];
      if (d < 0.16 || (d > 0.24 && d < 0.78 && ((((a + 90) % 120) + 120) % 120) < 60)) col = [26, 24, 22];
      const e = Math.min(x, y, 47 - x, 47 - y);
      if (e < 2) col = [26, 24, 22];
      put(im, x, y, shade(col, 1 + peel(x, y) * 0.05)); F.set(x, y, e < 1 ? 0.6 : 1);
    }
    for (let y = 0; y < 24; y++) for (let x = 52; x < 128; x++) {
      const e = Math.min(x - 52, y, 127 - x, 23 - y);
      put(im, x, y, shade([226, 222, 208], 1 + peel(x, y) * 0.06 - (e < 1 ? 0.1 : 0))); F.set(x, y, e < 1 ? 0.6 : 1);
    }
    for (const [sx, sy] of [[54, 2], [125, 2], [54, 21], [125, 21]]) { put(im, sx, sy, [150, 150, 146]); F.add(sx, sy, 0.6); }
    let x0 = 72;
    for (const ch of 'АМ-1') {
      GLYPH[ch].forEach((row, j) => [...row].forEach((b, i) => {
        if (b === '1') for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) { put(im, x0 + i * 2 + u, 6 + j * 2 + v, [30, 30, 30]); F.add(x0 + i * 2 + u, 6 + j * 2 + v, 0.15); }
      }));
      x0 += 8;
    }
    const out = bake(F, (x, y) => PCART.get(im, x, y), 0.6, { gloss: 0.3, cavity: 0.1 });
    for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) if (!((x < 48 && y < 48) || (x >= 52 && y < 24))) out.d[(y * 128 + x) * 4 + 3] = 0;
    return out;
  };

  const MAT = {
    conc: { tex: 'pwr_reactor/concrete', P: 32 }, cdk: { tex: 'pwr_reactor/concrete_dark', P: 16 },
    clad: { tex: 'pwr_reactor/clad', P: 16 }, pnt: { tex: 'pwr_reactor/paint', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
    brg: { tex: 'power_reactor/bridge', P: 16 }, cask: { tex: 'power_reactor/cask', P: 16 },
  };
  const ATLAS = { pl: { tex: 'power_reactor/plates', size: 64, rects: { sign: [0, 0, 24, 24], name: [26, 0, 38, 12] } } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, ATLAS), { particle: particle || 'pwr_reactor/concrete' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  const PIPES = [-8, -4, 0, 4, 8, 12, 16, 20, 24];

  function core() {
    const m = mk();
    m.box('plinth', [-15.5, -16, -15.5], [31.5, -13, 31.5], 'cdk');
    m.box('stack', [-13, -13, -13], [29, 22, 29], 'conc');
    for (const x of [-13.4, 28.4]) for (const z of [-13.4, 28.4]) m.box(`angle_${x}_${z}`, [x, -13, z], [x + 1, 22, z + 1], 'st', { split: 'y' });
    m.box('top_band', [-13.6, 22, -13.6], [29.6, 25, 29.6], 'pnt', { face: { up: 'st' } });
    m.box('top', [-12, 25, -12], [28, 32, 28], 'cdk');
    // headers along the north (distributing, cold) and south (collecting, hot) walls, out through the ends
    m.prism('header_cold', 'x', [17, -14.8], 1.9, -16, 29, 'clad', { split: '', ends: ['west'] });
    m.prism('header_hot', 'x', [17, 30.8], 1.9, -13, 32, 'clad', { split: '', ends: ['east'] });
    m.prism('band_cold', 'x', [17, -14.8], 2.05, -12, -11, 'green', { split: '' });
    m.prism('band_hot', 'x', [17, 30.8], 2.05, 27, 28, 'red', { split: '' });
    for (const x of [-6, 10, 26]) {
      m.box(`saddle_n_${x}`, [x, 13, -14.6], [x + 1.4, 15.2, -13], 'ci', { split: '' });
      m.box(`saddle_s_${x - 8}`, [x - 8, 13, 29], [x - 6.6, 15.2, 30.6], 'ci', { split: '' });
    }
    // individual channel pipes up the walls to the top
    for (const x of PIPES) {
      m.box(`pipe_n_${x}`, [x - 0.3, 18.6, -14.9], [x + 0.3, 32, -14.3], 'bright', { split: 'y' });
      m.box(`pipe_s_${x}`, [x - 0.3, 18.6, 30.3], [x + 0.3, 32, 30.9], 'bright', { split: 'y' });
    }
    m.decal('sign', [1, 0, -13.5], [7, 6, -13], 'conc', 'north', 'pl.sign');
    m.decal('name', [9, 2, -13.5], [18.6, 5, -13], 'conc', 'north', 'pl.name');
    m.box('hatch', [3, -15.4, -15.9], [13, -13.2, -15.4], 'pnt', { split: '' });
    return m;
  }

  function drives() {
    const m = mk('power_reactor/plug');
    m.box('top_plate', [-12, -16, -12], [28, -13, 28], 'st');
    m.cylY('plug', C, 12.4, -13, -12, 'st', { cap: 'power_reactor/plug' });
    // channel pipes coming over the edge of the top and in to the plate
    for (const x of PIPES) {
      m.box(`pipe_n_${x}`, [x - 0.3, -16, -14.9], [x + 0.3, -11.4, -14.3], 'bright', { split: '' });
      m.box(`pipe_n_run_${x}`, [x - 0.3, -12, -14.9], [x + 0.3, -11.4, -6 + Math.abs(x - 8) * 0.3], 'bright', { split: '' });
      m.box(`pipe_s_${x}`, [x - 0.3, -16, 30.3], [x + 0.3, -11.4, 30.9], 'bright', { split: '' });
      m.box(`pipe_s_run_${x}`, [x - 0.3, -12, 22 - Math.abs(x - 8) * 0.3], [x + 0.3, -11.4, 30.9], 'bright', { split: '' });
    }
    // channel heads on a lattice inside the plug, servo drives on five of them
    const rods = new Set(['-6,-6', '6,-6', '-6,6', '6,6']);
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      const dx = i * 3, dz = j * 3;
      if (Math.hypot(dx, dz) > 10.5) continue;
      const x = 8 + dx, z = 8 + dz;
      if (rods.has(`${dx},${dz}`)) {
        m.box(`servo_${i}_${j}`, [x - 1.1, -12, z - 1.1], [x + 1.1, 4, z + 1.1], 'yel', { split: 'y' });
        m.box(`servo_motor_${i}_${j}`, [x - 1.4, 4, z - 1.4], [x + 1.4, 7, z + 1.4], 'ci', { split: '' });
        m.box(`servo_cable_${i}_${j}`, [x - 0.3, 7, z - 0.3], [x + 0.3, 8.4, z + 0.3], 'soot', { split: '' });
      } else {
        m.box(`head_${i}_${j}`, [x - 0.6, -12, z - 0.6], [x + 0.6, -10.4, z + 0.6], 'bright', { split: '' });
        m.box(`cap_${i}_${j}`, [x - 0.8, -10.4, z - 0.8], [x + 0.8, -9.8, z + 0.8], (i + j) % 2 ? 'ci' : 'red', { split: '' });
      }
    }
    // refuelling bridge: two columns, the beam, the trolley, the cask on its ropes
    for (const [n, x0] of [['w', -15.6], ['e', 28.6]]) {
      m.box(`column_${n}`, [x0, -16, 5], [x0 + 3, 26, 11], 'brg', { split: 'y' });
      m.box(`column_foot_${n}`, [x0 - 0.2, -16, 3.6], [x0 + 3.2, -14.6, 12.4], 'ci', { split: '' });
    }
    m.box('beam', [-15.6, 26, 4], [31.6, 30, 12], 'brg', { split: 'x' });
    m.box('beam_rail', [-12.6, 25.4, 6.6], [28.6, 26, 9.4], 'st', { split: '' });
    m.box('trolley', [3, 21, 3], [13, 25.4, 13], 'yel', { split: '' });
    m.box('hoist_motor', [13, 21.6, 5], [16.6, 24.6, 11], 'ci', { split: '' });
    for (const x of [6.4, 9]) m.box(`rope_${x}`, [x, 13, 7.8], [x + 0.4, 21, 8.2], 'soot', { split: '' });
    m.box('hook_block', [5.4, 11.6, 6.6], [10.6, 13, 9.4], 'yel', { split: '' });
    m.cylY('cask', C, 4.2, -2, 11.6, 'cask', { cap: 'material/brass_disc' });
    m.cylY('cask_nose', C, 2.4, -5, -2, 'ci');
    return m;
  }

  const BUILDS = {
    power_reactor: { model: core },
    power_reactor_drives: { model: drives },
  };

  window.AM1 = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'core', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, core().merge(drives(), 0, 48, 0, 'd_'), 'power_reactor_preview'); },
  };
})();
