// CANDU-6 type pressurised heavy-water reactor (T3), hand-authored for Blockbench (replaces the borrowed
// reactor_vessel_wall / refueling_machine models): the calandria vault with its end-shield face and the
// fuelling machine, and above it the feeder cabinet, the headers and the reactivity mechanism deck.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/candu_reactor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CANDU.paint('<repo>')
//   build + save each model in turn (CANDU.build / CANDU.save, ids in CANDU.ids)
//
// 3x6x3: two 3x3x3 segments, each model x -16..32, y -16..32, z -16..32 about its middle block, front to the
// north. The calandria axis runs north-south (horizontal, as in every CANDU); the reactor face is the north
// end shield at z -6, a lattice of 97 end fittings at a 3-unit pitch round x 8, y 9 (i*i + j*j <= 30, the same
// rule as CanduRenderer.CHANNELS; channel order: rows from the top, west to east). The feeders run up between
// the fitting columns into the feeder cabinet above and over to the inlet and outlet headers.
// In front of the face, z -16..-9, stands the fuelling machine bridge on two columns. Partials, moved by
// CanduRenderer: bridge (the cross girder, moves up and down) and head (the fuelling machine on its carriage,
// moves with the bridge and across it; snout on the axis x 8, y 9 at rest, face of the snout at z -9.5).
// Above: the reactivity mechanism deck over the calandria with the shut-off rod drives (red), the adjuster
// and control absorber drives (grey) and the liquid zone control columns.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const T = {};
  const PITCH = 3, CX = 8, CY = 9, R2 = 30;
  const LATTICE = [];
  for (let j = 6; j >= -6; j--) for (let i = -6; i <= 6; i++) if (i * i + j * j <= R2) LATTICE.push([i, j]);

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). The marks are the reactor
  // building's own: board-formed vault concrete with damp and lime seeping from a crack, the glossy decontaminable
  // epoxy of the end shield, crane yellow with grease at the moving parts, carbon steel feeders packed side by side.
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

  // Cast-in-place concrete of the vault, a 2 m tile: vertical formwork boards 11-16 cm wide with the plank grain
  // and a step at each joint, tie cones on a 0.75 m grid (plugged with mortar), blowholes, a shrinkage crack with
  // white lime leached out below it, damp patches darkening the wall with an efflorescence rim.
  T['candu_reactor/concrete'] = () => {
    const W = 128, r = rng(3101), F = field(W, W), P = new Uint8Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const n = 13, ws = [];
    for (let i = 0; i < n; i++) ws.push(7 + r() * 4);
    const tot = ws.reduce((a, b) => a + b, 0), edge = [0], board = new Int8Array(W), bd = [];
    for (let i = 0, acc = 0; i < n; i++) { acc += ws[i]; edge.push(Math.round(acc / tot * W)); }
    for (let i = 0; i < n; i++) {
      for (let x = edge[i]; x < edge[i + 1]; x++) board[x] = i;
      bd.push({ set: (r() - 0.5) * 0.7, tone: (r() - 0.5) * 0.06, s: r() * W });
    }
    const plank = aniso(3102, W, W, 2, 40), blot = fbm(3103, W, W, [64, 32, 16], [1, 0.6, 0.35]), fine = fbm(3104, W, W, [3, 1.5], [1, 0.7]);
    const damp = fbm(3105, W, W, [48, 20], [1, 0.5]), joint = aniso(3106, W, W, 1, 30);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = bd[board[x]];
      let h = b.set + (plank(x, y + b.s) - 0.5) * 0.3 + fine(x, y) * 0.16 + blot(x, y) * 0.5;
      if (x === edge[board[x]] && joint(x, y) > 0.35) { h -= 0.4; P[I(x, y)] = 7; }
      F.set(x, y, h);
    }
    for (let k = 0, made = 0; k < 400 && made < 40; k++) {
      const x = r() * W, y = r() * W, rad = 0.5 + r() * r() * 1.2;
      if (blot(x, y) + (r() - 0.5) * 0.5 < 0.05) continue;
      pit(F, P, x, y, rad, 0.9, rad > 1 ? 3 : 8); made++;
    }
    for (const [x, y] of [[20, 14], [68, 14], [116, 14], [20, 62], [68, 62], [116, 62], [44, 110], [92, 110]]) pit(F, P, x, y, 2.6, 1.1, 4);
    const crack = []; // shrinkage crack: smoothly turning, 2 px wide mid-way and tapering to 1 px, one short branch
    const stamp = (cx, cy, wd) => {
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const px = Math.floor(cx) + i, py = Math.floor(cy) + j, dd = clamp(1 - Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / wd);
        if (dd > 0.05) { F.add(px, py, -0.4 * dd); if (dd > 0.4) P[I(px, py)] = 5; }
      }
    };
    for (let t = 0, x = 82, y = 30, an = 1.57; t < 60; t++) {
      crack.push([x, y]);
      stamp(x, y, 0.7 + 0.6 * Math.sin(Math.PI * t / 60));
      an += (r() - 0.5) * 0.35 + (1.57 - an) * 0.1; x += Math.cos(an); y += Math.sin(an);
      if (t === 26) for (let u = 0, bx = x, by = y, ba = 1.57 + 0.7; u < 10; u++) { stamp(bx, by, 0.6); ba += (r() - 0.5) * 0.3; bx += Math.cos(ba); by += Math.sin(ba); }
    }
    const lime = runs(W, W, 3107, crack.filter((_, i) => i % 6 === 3).map(([x, y]) => [x, y + 1, 10 + r() * 12, 0.5]));
    return bake(F, (x, y) => {
      const b = bd[board[x]], t = P[I(x, y)];
      let c = mix([160, 158, 150], [132, 131, 126], clamp(0.5 + blot(x, y) * 1.7));
      c = shade(c, 1 + b.tone + (plank(x, y + b.s) - 0.5) * 0.03);
      const dp = damp(x, y);
      if (dp > 0.12) c = mix(c, [112, 112, 108], clamp((dp - 0.12) * 3) * 0.5);
      else if (dp > 0.06) c = mix(c, [184, 184, 178], (dp - 0.06) * 3);
      if (t === 7) c = shade(c, 0.9); else if (t === 3) c = mix(c, [98, 96, 92], 0.5); else if (t === 8) c = shade(c, 0.9);
      else if (t === 4) c = [168, 164, 154]; else if (t === 5) c = shade(c, 0.7);
      const l = lime(x, y);
      return l > 0.02 ? mix(c, [214, 212, 204], l * 0.55) : c;
    }, 0.6, { cavity: 0.15 });
  };
  // Decontaminable epoxy on the steel of the end shield and cabinet: a pale green self-levelling coat with a soft
  // gloss, faint waviness of the plate under it, black rubber scuffs where carts and hoses rubbed, a few chips to
  // grey steel, and brushed patches of fresher epoxy over repairs.
  T['candu_reactor/epoxy'] = () => {
    const sr = rng(3112), streaks = new Uint8Array(64 * 64); // black rubber scuffs: short horizontal streaks near the floor line
    for (let i = 0; i < 3; i++) { const x0 = Math.floor(sr() * 64), y0 = 52 + Math.floor(sr() * 10), len = 8 + Math.floor(sr() * 14); for (let t = 0; t < len; t++) streaks[wrap(y0, 64) * 64 + wrap(x0 + t, 64)] = 1; }
    return coat(64, 64, 3111, {
      base: [160, 184, 165], primer: [150, 152, 148], bare: [122, 124, 126], chips: [5, 0.7, 2.2], knocks: 0, rust: 0, grime: 0.1,
      grimeCol: [120, 128, 116], touch: 2, touchCol: [166, 190, 170], peel: 0.08, gloss: 0.3,
      albedo: (c, x, y) => { const lo = mix(c, [120, 128, 116], clamp((y - 32) / 32) * 0.15); return streaks[y * 64 + x] ? mix(lo, [60, 62, 60], 0.45) : lo; },
    });
  };
  // Crane yellow of the fuelling machine bridge and carriage: thick enamel sprayed on the steel, in good order, but
  // with grease smeared from the rails and the hoist, dust in the grease, a few knocks chipped to red primer.
  T['candu_reactor/yellow'] = () => {
    const grease = blobs(64, 64, 3122, 3, 2.5, 5, 1, 2.2);
    return coat(64, 64, 3121, {
      base: [206, 168, 56], primer: [146, 84, 58], chips: [8, 0.7, 2.8], knocks: 2, run: 10, rust: 0.4, grime: 0.3, grimeCol: [130, 112, 70],
      peel: 0.2, gloss: 0.15,
      height: (x, y) => grease(x, y) * 0.4,
      albedo: (c, x, y) => { const g = grease(x, y); return g > 0.1 ? mix(c, [70, 56, 36], clamp((g - 0.1) * 2.5) * 0.6) : c; },
    });
  };
  // Hazard stripes on the buffers and girder ends: black over yellow at 45 degrees, painted with masking tape so the
  // edges are crisp but not ruled, battered by every knock the buffers take: chips to primer and rusty steel.
  T['candu_reactor/hazard'] = () => {
    const W = 32, jag = fbm(3132, W, W, [4, 2], [1, 0.5]);
    return coat(W, W, 3131, {
      base: [214, 172, 48], primer: [140, 82, 56], chips: [7, 0.6, 1.5], knocks: 0, run: 8, rust: 0.5, grime: 0.08, grimeCol: [70, 62, 50],
      peel: 0.15,
      height: (x, y) => (wrap(x + y + jag(x, y) * 2, W) < 16 ? 0.15 : 0),
      albedo: (c, x, y) => { const d = mix(c, [70, 62, 50], clamp((y - 12) / 20) * 0.12); return wrap(x + y + jag(x, y) * 2, W) < 16 && c[1] > 105 && c[0] > c[2] + 60 ? mix([30, 30, 30], d, 0.08) : d; },
    });
  };
  // Feeder pipes, carbon steel and bare, packed side by side up the face: each pipe its own bore (5-7 px), round in
  // section and lit on its left, dark gaps between; mill scale, a light bloom of rust, a girth weld on each pipe at
  // its own height, dust on the tops of the bends.
  T['candu_reactor/feeders'] = () => {
    const W = 64, r = rng(3141), F = field(W, W), K = new Uint8Array(W * W), pipes = [];
    for (let x = 0; x < W;) { const w = Math.min(W - x, 5 + Math.floor(r() * 3)); pipes.push([x, w < 4 ? w + pipes.pop()[1] : w, r() * W, r()]); x += w; }
    let x0 = 0;
    for (const p of pipes) { p[0] = x0; x0 += p[1]; }
    const scale = fbm(3142, W, W, [8, 3], [1, 0.6]), bloom = fbm(3143, W, W, [12, 4], [1, 0.5]), of = new Int8Array(W);
    pipes.forEach((p, i) => { for (let x = p[0]; x < p[0] + p[1]; x++) of[x] = i; });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const [px, w, wy] = pipes[of[x]], u = (x + 0.5 - px) / w * 2 - 1, gap = x === px + w - 1;
      let h = Math.sqrt(Math.max(0, 1 - u * u)) * w * 0.45 + scale(x, y) * 0.2;
      const dy = Math.abs(wrap(y - wy + 32, W) - 32);
      if (dy < 1.2) { h += 0.7; K[y * W + x] = 1; }
      if (gap) { h = -1; K[y * W + x] = 2; }
      F.set(x, y, h);
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x], p = pipes[of[x]];
      if (k === 2) return [30, 28, 26];
      let c = shade([110, 106, 100], 1 + (p[3] - 0.5) * 0.12 + scale(x, y) * 0.1);
      const b = bloom(x, y) + (p[3] - 0.5) * 0.3;
      if (b > 0.05) c = mix(c, [120, 76, 48], clamp(b * 2) * 0.5);
      return k === 1 ? mix(c, [70, 64, 60], 0.4) : c;
    }, 0.6, { gloss: 0.15, cavity: 0.2 });
  };
  // Closure plug of an end fitting, end on (16 px over the 2-unit fitting face, painted at 32): the stainless
  // fitting ring, the groove of the closure, the plug face machined in rings with its hex drive socket recessed, and
  // the channel number tab at the top.
  T['candu_reactor/closure'] = () => {
    const W = 32, F = field(W, W), K = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy) / 2, hex = Math.max(Math.abs(dx), Math.abs(dx) * 0.5 + Math.abs(dy) * 0.866) / 2;
      let h, k;
      if (d > 7) { h = 0; k = 0; } else if (d > 5.4) { h = 1.4 + Math.sin(d * 9) * 0.05; k = 1; } else if (d > 4.6) { h = 0.2; k = 2; }
      else if (hex < 2.2) { h = 0.4; k = 4; } else { h = 1.8 + Math.sin(d * 12) * 0.06; k = 3; }
      if (y < 4 && x >= 12 && x < 20) { h = 2.2; k = 5; }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x], rr = Math.floor(Math.hypot(x + 0.5 - 16, y + 0.5 - 16));
      if (k === 3) return shade([166, 170, 174], rr % 2 ? 1.03 : 0.97); // fine lathe rings
      return [[124, 126, 130], [184, 188, 192], [108, 111, 115], [166, 170, 174], [118, 121, 125], [196, 194, 178]][k];
    }, 0.6, { gloss: 0.35, cavity: 0.1 });
  };
  // Stainless of the end fittings and the fuelling machine snout: ground and polished along the fitting, broad
  // reflections, a faint straw tint near the hot end and the grey smear of handling.
  T['candu_reactor/stainless'] = () => {
    const W = 64, F = field(W, W), grain = aniso(3162, W, W, 26, 1.2), bandR = rng(3163), bands = Array.from({ length: 8 }, () => bandR() - 0.5), env = (x, y) => bands[(y >> 3) & 7] + 0.5, tint = fbm(3164, W, W, [32, 16], [1, 0.5]);
    const smear = blobs(W, W, 3165, 2, 2, 3, 0.7, 0.6);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (grain(x, y) - 0.5) * 0.15 + (env(x, y) - 0.5) * 0.25);
    return bake(F, (x, y) => {
      let c = shade([168, 172, 176], 1 + (env(x, y) - 0.5) * 0.18 + (grain(x, y) - 0.5) * 0.06);
      const t = tint(x, y);
      if (t > 0.15) c = mix(c, [184, 170, 134], clamp((t - 0.15) * 2) * 0.25);
      const s = smear(x, y);
      return s > 0 ? mix(c, [138, 138, 136], s * 0.35) : c;
    }, 0.7, { gloss: 0.3 });
  };
  // Shut-off rod drive housing: red, as the safety system is coded, enamel over steel tube in three flanged sections
  // a tile, each flange a raised ring with its bolt heads; chips at the flange edges, rust weeping from the bolts.
  T['candu_reactor/sor'] = () => {
    const W = 64, fl = (y) => [0, 21, 42].some((f) => Math.abs(wrap(y - f + 32, W) - 32 - 1) < 2.5);
    const bolt = (x, y) => [0, 21, 42].some((f) => Math.abs(wrap(y - f + 32, W) - 32 - 1) < 1.2 && x % 8 === 3);
    return coat(W, W, 3171, {
      base: [164, 44, 36], primer: [110, 60, 46], chips: [10, 0.6, 2.4], knocks: 3, run: 10, rust: 0.5, grime: 0.35, grimeCol: [76, 44, 36],
      peel: 0.15, gloss: 0.15,
      height: (x, y) => (fl(y) ? 1.2 : 0) + (bolt(x, y) ? 0.9 : 0),
      albedo: (c, x, y) => (bolt(x, y) ? [96, 92, 88] : fl(y) ? shade(c, 0.88) : c),
    });
  };
  // Adjuster and absorber drive housing: machine grey enamel on the tube, a clamp ring across it, oil weeping from
  // under the ring and down the tube.
  T['candu_reactor/drive'] = () => {
    const W = 64, ring = (y) => y >= 12 && y < 20, weep = runs(W, W, 3182, [[10, 20, 22, 0.5], [37, 20, 30, 0.6], [52, 20, 14, 0.4]]);
    return coat(W, W, 3181, {
      base: [124, 130, 134], primer: [140, 140, 136], bare: [100, 100, 102], chips: [6, 0.6, 2.2], knocks: 1, rust: 0, grime: 0.3,
      grimeCol: [90, 90, 86], peel: 0.18, gloss: 0.1,
      height: (x, y) => (ring(y) ? 1.3 - (y === 19 ? 0.4 : 0) : 0),
      albedo: (c, x, y) => { if (ring(y)) return shade([74, 80, 84], 1 + (y === 12 ? 0.15 : 0)); const w = weep(x, y); return w > 0.02 ? mix(c, [70, 64, 52], w * 0.6) : c; },
    });
  };
  // Drive cap from above: the grey housing rim, the cap turned with a chamfer, the dark connector socket in the
  // middle with its key.
  T['candu_reactor/cap'] = () => {
    const W = 32, F = field(W, W), K = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 2;
      let h = 0, k = 0;
      if (d > 6.5) { h = 0.6 - (d - 6.5); k = 0; } else if (d > 5.8) { h = 1.6 - (d - 5.8) * 1.4; k = 1; } else if (d > 3) { h = 1.6 + Math.sin(d * 8) * 0.05; k = 1; }
      else { h = 0.3; k = 2; if (d < 1.2 || (x >= 15 && x <= 16 && y < 12)) { h = 0.9; k = 3; } }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => [[92, 96, 100], [142, 148, 152], [54, 56, 60], [120, 112, 70]][K[y * W + x]], 0.6, { gloss: 0.25, cavity: 0.2 });
  };
  // Atlas of the end shield face (4 px per unit, painted at 256; the rect below stays in the 128 px layout the
  // model's uv were made from): the face plate x -12..28, y -14..32 in epoxy, the calandria outline (the tube sheet
  // edge, r 18.5) as a raised lip, a groove round the shield plug of every fitting, the lattice position plate with
  // the column numbers at the top, the face number plate "1" and a radiation plate low on one side.
  const DIGIT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['110', '001', '010', '100', '111'],
    '3': ['110', '001', '010', '001', '110'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '110', '001', '110'],
    '6': ['011', '100', '110', '101', '010'], '7': ['111', '001', '010', '010', '010'], '8': ['010', '101', '010', '101', '010'],
    '9': ['010', '101', '011', '001', '110'],
  };
  T['candu_reactor/face'] = () => {
    const W = 256, F = field(W, W), Al = img(W, W), r = rng(3201);
    const px = (x) => (x + 12) * 4, py = (y) => (32 - y) * 4;
    const wave = fbm(3202, W, W, [64, 32], [1, 0.5]), peel = fbm(3203, W, W, [3, 1.5], [1, 0.6]), grime = fbm(3204, W, W, [64, 24, 8], [1, 0.6, 0.3]);
    const sr = rng(3205), streak = [0, 1, 2].map(() => [Math.floor(sr() * 200), 228 + Math.floor(sr() * 20), 14 + Math.floor(sr() * 24)]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      F.set(x, y, wave(x, y) * 0.8 + peel(x, y) * 0.02);
      let c = shade([160, 184, 165], 1 + wave(x, y) * 0.05);
      const g = clamp((y - 150) / 106) * 0.3 + grime(x, y) * 0.1; // dirt gathers low down
      if (g > 0) c = mix(c, [124, 134, 120], clamp(g) * 0.4);
      for (const [sx, sy, sl] of streak) if (x >= sx && x < sx + sl && (y === sy || (y === sy + 1 && (x + sx) % 3))) c = mix(c, [60, 64, 60], 0.5);
      put(Al, x, y, c);
    }
    const rec = (x, y, c, dh) => { x = Math.round(x); y = Math.round(y); if (c) put(Al, x, y, c); if (dh) F.add(x, y, dh); };
    for (let a = 0; a < 360; a += 0.15) {
      const t = a * Math.PI / 180;
      rec(px(CX + 18.6 * Math.cos(t)), py(CY + 18.6 * Math.sin(t)), [108, 124, 112], -0.5);
      for (const rr of [18.9, 19.15]) rec(px(CX + rr * Math.cos(t)), py(CY + rr * Math.sin(t)), [178, 198, 182], 0.6);
    }
    for (const [i, j] of LATTICE) {
      const x = px(CX + i * PITCH), y = py(CY + j * PITCH);
      for (let a = 0; a < 360; a += 4) { const t = a * Math.PI / 180; rec(x + 5.4 * Math.cos(t), y + 5.4 * Math.sin(t), [118, 138, 124], -0.6); }
      for (let a = 0; a < 360; a += 2) { const t = a * Math.PI / 180; rec(x + 7.2 * Math.cos(t), y + 7.2 * Math.sin(t), [146, 166, 146]); } // ring of handling dirt
    }
    const plate = (x0, y0, w, h, col) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
        const e = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y);
        put(Al, x, y, shade(col, 1 + peel(x, y) * 0.08 - (e < 1 ? 0.1 : 0))); F.set(x, y, 1.2 + (e < 1 ? -0.3 : 0) + peel(x, y) * 0.05);
      }
    };
    const glyph = (x0, y0, ch, s, col) => DIGIT[ch].forEach((row, j) => [...row].forEach((b, i) => {
      if (b === '1') for (let v = 0; v < s; v++) for (let u = 0; u < s; u++) rec(x0 + i * s + u, y0 + j * s + v, col, 0.1);
    }));
    plate(px(-4), py(31), 96, 10, [226, 222, 200]);
    for (let k = 0; k < 13; k++) {
      const n = k + 1, cx = px(-4) + 3.6 + k * 7.2, y0 = py(31) + 2;
      if (n < 10) glyph(cx - 1.5, y0, String(n), 1, [36, 36, 34]);
      else { for (let j = 0; j < 5; j++) rec(cx - 2.5, y0 + j, [36, 36, 34], 0.1); glyph(cx - 0.5, y0, String(n % 10), 1, [36, 36, 34]); }
    }
    plate(px(22), py(30), 20, 20, [226, 222, 200]);
    glyph(px(22) + 5, py(30) + 3, '1', 3, [30, 30, 30]);
    for (const [sx, sy] of [[1, 1], [18, 1], [1, 18], [18, 18]]) rec(px(22) + sx, py(30) + sy, [150, 150, 146], 0.4);
    plate(px(-10), py(-6), 20, 20, [222, 192, 54]);
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      const dx = x + 0.5 - 10, dy = y + 0.5 - 10, d = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) * 180 / Math.PI + 360 + 30) % 120;
      if (d < 1.6 || (d > 2.6 && d < 8.2 && a < 60)) rec(px(-10) + x, py(-6) + y, [134, 40, 116], 0.1);
    }
    return bake(F, (x, y) => PCART.get(Al, x, y), 0.6, { gloss: 0.3, cavity: 0.12 });
  };
  // Fuelling machine magazine housing in crane yellow: rolled sheet with standing seams every 0.25 m, the
  // inspection hatch standing proud on its gasket with the hinge knuckles on the left, grease run down below it.
  T['candu_reactor/head'] = () => {
    const W = 64, seam = (x) => x % 16 === 0, hatch = (x, y) => x >= 20 && x < 44 && y >= 16 && y < 36;
    const grease = runs(W, W, 3212, [[26, 36, 14, 0.5], [38, 36, 20, 0.6]]);
    return coat(W, W, 3211, {
      base: [208, 168, 54], primer: [146, 84, 58], chips: [7, 0.6, 2.4], knocks: 1, run: 8, rust: 0.4, grime: 0.3, grimeCol: [130, 112, 70],
      peel: 0.2, gloss: 0.15,
      height: (x, y) => (seam(x) ? 0.8 : 0) + (hatch(x, y) ? (x === 20 || x === 43 || y === 16 || y === 35 ? -0.4 : 0.7) : 0),
      albedo: (c, x, y) => {
        if (hatch(x, y) && (x === 20 || x === 43 || y === 16 || y === 35)) return shade(c, 0.7);
        if (hatch(x, y) && x === 21 && y % 6 < 3) return [120, 116, 108];
        const g = grease(x, y);
        return g > 0.02 ? mix(c, [62, 50, 34], g * 0.7) : c;
      },
    });
  };

  const MAT = {
    con: { tex: 'candu_reactor/concrete', P: 32 }, epx: { tex: 'candu_reactor/epoxy', P: 16 }, yel: { tex: 'candu_reactor/yellow', P: 16 },
    haz: { tex: 'candu_reactor/hazard', P: 8 }, fdr: { tex: 'candu_reactor/feeders', P: 16 }, ss: { tex: 'candu_reactor/stainless', P: 16 },
    sor: { tex: 'candu_reactor/sor', P: 16 }, drv: { tex: 'candu_reactor/drive', P: 16 }, head: { tex: 'candu_reactor/head', P: 16 },
  };
  const ATL = { face: { tex: 'candu_reactor/face', size: 128, rects: { shield: [0, 0, 80, 92] } } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, ATL), { particle: particle || 'candu_reactor/concrete' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Vault walls on the west, east and south and the floor; y0..y1 of the walls.
  function vault(m, y0, y1, floor) {
    if (floor) {
      m.box('plinth', [-16, -16, -6], [32, -14, 32], 'con');
      m.box('vault_floor', [-16, -16, -16], [32, -15, -6], 'chequer');
    }
    m.box('wall_w', [-16, y0, -6], [-12, y1, 32], 'con');
    m.box('wall_e', [28, y0, -6], [32, y1, 32], 'con');
    m.box('wall_s', [-12, y0, 28], [28, y1, 32], 'con');
  }

  // Bridge columns with their rails, z -15..-11 at the west and east edges.
  function columns(m, y0, y1) {
    for (const [n, x] of [['w', -15], ['e', 28]]) {
      m.box(`column_${n}`, [x, y0, -15], [x + 3, y1, -11], 'yel');
      m.box(`rail_${n}`, [n === 'w' ? x + 3 : x - 0.6, y0, -13.8], [n === 'w' ? x + 3.6 : x, y1, -12.2], 'bright', { split: 'y' });
    }
  }

  function calandria() {
    const m = mk();
    vault(m, -14, 32, true);
    // end shield face plate, the atlas decal on its north side
    m.decal('end_shield', [-12, -14, -6], [28, 32, -4], 'epx', 'north', 'face.shield', { hide: ['south', 'up', 'down'] });
    // feeder banks between the fitting columns, from below the lattice up into the feeder cabinet
    for (let i = -6; i <= 5; i++) {
      const x = CX + (i + 0.5) * PITCH;
      const half = Math.sqrt(Math.max(0, R2 - (i + 0.5) * (i + 0.5))) * PITCH;
      m.box(`feeders_${i + 6}`, [x - 0.6, CY - half, -6.9], [x + 0.6, 32, -6], 'fdr', { hide: ['south', 'down'] });
    }
    // end fittings with their closure plugs
    LATTICE.forEach(([i, j], k) => {
      const x = CX + i * PITCH, y = CY + j * PITCH;
      m.box(`fitting_${k}`, [x - 1, y - 1, -9], [x + 1, y + 1, -6], 'ss',
        { split: '', hide: ['south'], face: { north: { tex: 'candu_reactor/closure', uv: [0, 0, 16, 16] } } });
    });
    columns(m, -15, 32);
    // the bridge at its lowest parking position rests on these buffers
    for (const x of [-12, 26]) m.box(`buffer_${x}`, [x, -15, -15], [x + 2, -12, -11], 'haz', { split: '' });
    // walkway grating along the front of the face and its ladder on the east column
    m.box('walkway', [-12, -15, -9], [28, -14.4, -6], 'chequer', { split: '' });
    for (let y = -12; y < 32; y += 3) m.box(`rung_${y}`, [31, y, -15], [31.6, y + 0.5, -11], 'st', { split: '' });
    return m;
  }

  function cabinet() {
    const m = mk();
    vault(m, -16, 16, false);
    // feeder cabinet: the feeder banks rise, then turn back over the calandria into the headers
    for (let i = -6; i <= 5; i++) {
      const x = CX + (i + 0.5) * PITCH;
      m.box(`feeders_${i + 6}`, [x - 0.6, -16, -6.9], [x + 0.6, 2, -6], 'fdr', { hide: ['south'] });
      m.box(`feeders_top_${i + 6}`, [x - 0.6, 2, -6.9], [x + 0.6, 3.2, 6], 'fdr', { hide: ['down'] });
    }
    m.box('cabinet_wall', [-12, -16, -6], [28, 2, -4], 'epx', { hide: ['north'] });
    // inlet and outlet headers of the two heat transport loops, along x over the face
    for (const [k, z, y] of [[0, 0, 5.4], [1, 5, 5.4], [2, 10, 5.4], [3, 15, 5.4]]) {
      m.prism(`header_${k}`, 'x', [y, z], 2.2, -12, 28, 'ci');
    }
    // deck slab over the calandria, the reactivity mechanism deck on it
    m.box('deck_slab', [-12, 8, -4], [28, 16, 28], 'con');
    m.box('deck_plate', [-12, 16, -4], [28, 16.6, 28], 'chequer', { split: 'xz' });
    m.box('deck_edge', [-12, 8, -6], [28, 16.6, -4], 'epx');
    // vertical reactivity mechanisms: rows of drive housings
    const drives = [];
    for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) drives.push([-4 + col * 6 + (row % 2) * 3, 4 + row * 8, row === 1 ? 'sor' : 'drv']);
    drives.forEach(([x, z, mat], k) => {
      const h = mat === 'sor' ? 11 : 8;
      m.prismY(`drive_${k}`, [x, z], 1.4, 16.6, 16.6 + h, mat, { cap: 'candu_reactor/cap' });
      m.box(`drive_flange_${k}`, [x - 1.8, 16.6, z - 1.8], [x + 1.8, 17.4, z + 1.8], 'st', { split: '' });
    });
    // liquid zone control: two tall columns of the zone compartments at the back corners
    for (const [n, x] of [['w', -9], ['e', 25]]) {
      m.prismY(`lzc_${n}`, [x, 24], 1.8, 16.6, 30, 'ss', { cap: 'candu_reactor/cap' });
    }
    // handrail along the front edge of the deck
    for (let x = -12; x <= 28; x += 8) m.box(`post_${x}`, [Math.min(x, 27.4), 16.6, -5], [Math.min(x, 27.4) + 0.6, 23, -4.4], 'yel', { split: '' });
    m.box('rail_top', [-12, 22.4, -5], [28, 23, -4.4], 'yel', { split: '' });
    m.box('rail_mid', [-12, 19.6, -5], [28, 20.2, -4.4], 'yel', { split: '' });
    // bridge columns, the top girder with the hoist drive and the cable trolley
    columns(m, -16, 14);
    m.box('top_girder', [-15, 14, -15], [31, 18, -11], 'yel');
    m.box('hoist_drive', [-14, 18, -15], [-6, 23, -11], 'drv');
    m.box('hoist_motor', [-6, 18.6, -14.4], [-1, 22.4, -11.6], 'green');
    m.box('cable_tray', [-12, 18, -11], [28, 18.8, -9], 'st', { split: '' });
    return m;
  }

  // Bridge partial: the cross girder between the columns at the height of the lattice centre.
  function bridge() {
    const m = mk('candu_reactor/yellow');
    m.box('girder', [-12, CY - 2, -15], [28, CY + 2, -11], 'yel');
    for (const [n, x] of [['w', -12], ['e', 26]]) m.box(`girder_end_${n}`, [x, CY - 2.2, -15.2], [x + 2, CY + 2.2, -10.8], 'haz', { split: '' });
    m.box('rack', [-12, CY + 2, -13.4], [28, CY + 2.6, -12.6], 'bright', { split: '' });
    return m;
  }

  // Head partial: carriage on the girder, the fuelling machine head (magazine drum along z) and its snout.
  function head() {
    const m = mk('candu_reactor/yellow');
    m.box('carriage', [CX - 4, CY + 2, -15.4], [CX + 4, CY + 5, -10.6], 'yel');
    m.box('carriage_low', [CX - 4, CY - 5, -15.4], [CX + 4, CY - 2, -10.6], 'yel');
    m.prism('magazine', 'z', [CX, CY], 3.6, -15.8, -11.8, 'head');
    m.disc('magazine_end', 'z', [CX, CY], 3.6, -15.9, -15.8, 'head', 'candu_reactor/cap', 'north');
    m.prism('ram_housing', 'z', [CX, CY], 2.4, -11.8, -10.4, 'drv');
    m.prism('snout', 'z', [CX, CY], 1.3, -10.4, -9.5, 'ss', { ends: ['south'] });
    m.box('hose_reel', [CX + 3.6, CY - 1.5, -15], [CX + 5, CY + 1.5, -12], 'soot', { split: '' });
    m.box('glow_status_lamp', [CX - 0.5, CY + 5, -13.5], [CX + 0.5, CY + 5.8, -12.5], 'red', { split: '' });
    return m;
  }



  const BUILDS = {
    candu_reactor: { model: calandria },
    candu_reactor_fuelling: { model: cabinet },
    'candu_reactor/bridge': { model: bridge, java: 'candu_reactor/partial/bridge' },
    'candu_reactor/head': { model: head, java: 'candu_reactor/partial/head' },
  };

  window.CANDU = {
    paint, ids: Object.keys(BUILDS), LATTICE,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'core', id, BUILDS[id].java),
    preview(root) {
      const m = calandria().merge(bridge(), 0, 0, 0, 'b_').merge(head(), 0, 0, 0, 'h_').merge(cabinet(), 0, 48, 0, 'u_');
      return PCART.realize(root, m, 'candu_preview');
    },
  };
})();
