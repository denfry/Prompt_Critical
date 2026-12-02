// Horizontal steam generator (one cell), hand-authored for Blockbench; replaces the spec_plant.py placeholder.
// The VVER type (PGV-440/1000): a horizontal shell full of U-tube bundles; primary coolant enters and leaves
// through the hot and cold collectors, two vertical cylinders through the shell with flanged covers on top; the
// steam collects in the upper part of the shell and leaves through the steam header (red band, GOST 14202), the
// feedwater comes in on the north side. The shell sits on two saddle supports with snubbers.
// Load in Blockbench desktop after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/steam_generator.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); STEAMGEN.paint('<repo>')
//   STEAMGEN.build('<repo>', 'steam_generator'); PCART.save('<repo>', 'core', 'steam_generator')
// Point used by code (SteamGeneratorBlockEntity.clientTick): blowdown cock (8, 1.2, 12.5).
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/steam_generator';
  const T = {};

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). The marks are the steam generator's
  // own: stainless insulation cassettes lapped round the hot shell, a forged collector cover with its stud nuts,
  // enamel bands over stainless pipe that chip back to bright metal, never to rust.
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
    if (brush) { // a few bristle drags: thin raised lines along the brush direction, not tonal bands
      const rb = rng(seed + 9);
      for (let i = 0; i < 3; i++) {
        const bx = Math.floor(rb() * W), by = Math.floor(rb() * H), L = 10 + Math.floor(rb() * 10);
        for (let t = 0; t < L; t++) F.add(wrap(o.brush === 'x' ? bx + t : bx, W), wrap(o.brush === 'x' ? by : by + t, H), 0.25);
      }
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

  // Shell under reflective metal insulation: stainless cassettes 0.5 m long round the horizontal shell (two per tile
  // along x), each lapping over the next at its left edge, the longitudinal lap along the top, buckles staggered on
  // the joints; oil-canned sheet, rolling grain along the shell, a straw tint from years at 270 C over the hot
  // collector side, and the stains of an old leak dried down the sheet.
  T.rmi = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W);
    const dent = fbm(1202, W, W, [16, 8], [1, 0.4]), grain = aniso(1203, W, W, 26, 1.2), bandR = rng(1204), bands = Array.from({ length: 8 }, () => bandR() - 0.5), env = (x, y) => bands[(y >> 3) & 7] + 0.5;
    const tint = fbm(1205, W, W, [32, 16], [1, 0.5]), stain = blobs(W, W, 1206, 2, 3, 6, 0.8, 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ex = x % 32, e = Math.min(ex, y);
      let h = Math.sin(Math.PI * ex / 32) * Math.sin(Math.PI * y / 64) * 0.6 + (grain(x, y) - 0.5) * 0.12; // one oil-can dome per cassette
      if (e < 3) { h = Math.max(h, 1.1 - (e === 0 ? 0.25 : 0) - (e === 2 ? 0.35 : 0)); K[y * W + x] = 1; }
      F.set(x, y, h);
    }
    for (const [bx, by, w, hh] of [[0, 17, 4, 7], [32, 43, 4, 7]]) for (let y = by; y < by + hh; y++) for (let x = bx; x < bx + w; x++) {
      const edge = x === bx || y === by || x === bx + w - 1 || y === by + hh - 1;
      F.set(x, y, edge ? 2.3 : 2.8); K[y * W + x] = edge ? 2 : 3;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 3) return [126, 130, 134];
      if (k === 2) return [102, 106, 110];
      let c = shade([170, 174, 177], 1 + (env(x, y) - 0.5) * 0.18 + (grain(x, y) - 0.5) * 0.05);
      const t = tint(x, y);
      if (t > 0.1) c = mix(c, [182, 168, 132], clamp((t - 0.1) * 2) * 0.3);
      const st = stain(x, y);
      return st > 0 ? mix(c, [146, 140, 128], clamp(st * 2) * 0.16) : c;
    }, 0.7, { gloss: 0.35, cavity: 0.12 });
  };
  // Dished end under insulation, seen end on: eight stainless gores lapped over each other round a riveted centre
  // cap, a rolled rim where they meet the shell cassettes; the lower gores dulled by dust and old drips.
  T.end = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W), dent = fbm(1212, W, W, [16, 8], [1, 0.5]), dust = fbm(1213, W, W, [16, 6], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, d = Math.hypot(dx, dy) / 32, a = Math.atan2(dy, dx) / (2 * Math.PI) + 0.5;
      const g = (a * 8) % 1, arc = Math.min(g, 1 - g) / 8 * 2 * Math.PI * d * 32;
      let h = (1 - d) * 2 + Math.sin(Math.PI * g) * 0.5 * d + dent(x, y) * 0.5, k = 0;
      if (d < 0.2) { h = 2.6 + (1 - d / 0.2) * 0.6; k = 1; if (Math.abs(d - 0.15) < 0.03 && Math.sin(a * 6 * 2 * Math.PI) > 0.85) { h += 0.6; k = 2; } }
      else if (arc < 0.9) { h += 0.7; k = 3; }
      if (d > 0.92) { h = 1.2 - (d - 0.92) * 14; k = 4; }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      let c = shade([170, 174, 177], 1 + dent(x, y) * 0.08);
      if (k === 2) return [210, 212, 214];
      if (k === 1) c = shade(c, 0.95);
      if (k === 4) c = shade(c, 0.86);
      const ds = dust(x, y) + (y - 32) / 64;
      return ds > 0.1 ? mix(c, [146, 140, 128], clamp(ds - 0.1) * 0.5) : c;
    }, 0.75, { gloss: 0.3, cavity: 0.15 });
  };
  // Primary collector cover from above: a forged cover on the collector flange, the machined face turned in fine
  // rings, sixteen studs with hex nuts round it (each nut lit on its top left, the stud end proud of it), the central
  // plug over the inspection opening, an oil film and a bloom of rust in the stud holes.
  T.cover = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W), oil = fbm(1222, W, W, [16, 6], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, d = Math.hypot(dx, dy) / 32;
      let h = Math.sin(d * 70) * 0.06, k = 0;
      if (d < 0.4) { h = 1.2 + Math.sin(d * 90) * 0.05; k = 1; if (d < 0.12) { h = 1.8; k = 2; } }
      if (d > 0.92) { h = -0.8; k = 3; }
      for (let n = 0; n < 16; n++) {
        const a = (n + 0.5) / 16 * Math.PI * 2, nx = dx - Math.cos(a) * 23, ny = dy - Math.sin(a) * 23;
        const hex = Math.max(Math.abs(nx), Math.abs(nx) * 0.5 + Math.abs(ny) * 0.866), rr = Math.hypot(nx, ny);
        if (rr < 1.4) { h = 3.6; k = 5; } else if (hex < 3) { h = 2.4; k = 4; }
      }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      let c = [104, 106, 110];
      if (k === 1) c = [128, 132, 136]; else if (k === 2) c = [96, 98, 102]; else if (k === 3) c = [70, 72, 74];
      else if (k === 4) c = [84, 86, 90]; else if (k === 5) c = [150, 152, 154];
      const o = oil(x, y);
      return o > 0.05 && k < 4 ? mix(c, [64, 62, 58], clamp(o * 3) * 0.4) : c;
    }, 0.7, { gloss: 0.3, cavity: 0.15 });
  };
  // Saddles and snubber: grey-green machinery paint brushed on heavy plate, scuffed and dirtied low down where the
  // floor is mopped, a few chips rusting.
  T.steel = () => coat(64, 64, 1231, {
    base: [88, 100, 94], primer: [118, 64, 46], chips: [6, 0.7, 2.2], knocks: 0, run: 12, grime: 0.55, grimeCol: [84, 80, 70],
    brush: 'y', brushAmp: 0.3, peel: 0.02,
  });
  // Steam band, GOST 14202 red, brushed over the stainless steam header: chips go to bright stainless (no rust), the
  // enamel faded and dulled by the heat of the pipe under it.
  T.steam = () => {
    const fade = fbm(1242, 64, 64, [32, 12], [1, 0.5]);
    return coat(64, 64, 1241, {
      base: [160, 40, 34], primer: [128, 112, 104], bare: [158, 160, 162], chips: [5, 0.7, 2], knocks: 0, rust: 0, grime: 0.3,
      grimeCol: [92, 60, 52], brush: 'x', brushAmp: 0.3, gloss: 0.15,
      albedo: (c, x, y) => mix(c, [150, 92, 84], clamp(fade(x, y) * 1.5) * 0.3),
    });
  };
  // Feedwater band, GOST 14202 green, over stainless: cooler pipe, so the enamel keeps its gloss; chips to bare steel.
  T.water = () => coat(64, 64, 1251, {
    base: [46, 128, 68], primer: [124, 118, 108], bare: [158, 160, 162], chips: [5, 0.7, 2], knocks: 0, rust: 0, grime: 0.3,
    grimeCol: [60, 72, 58], brush: 'x', brushAmp: 0.3, gloss: 0.2,
  });
  // Stainless primary and steam pipework: rolling grain lengthwise, broad reflections of the hall, handling
  // scratches across it and dried water spots under the drips from the insulation.
  T.pipe = () => {
    const W = 64, r = rng(1261), F = field(W, W), A = new Float32Array(W * W);
    const grain = aniso(1262, W, W, 1.2, 26), env = aniso(1263, W, W, 24, 64), spot = blobs(W, W, 1264, 3, 2, 3.4, 0.6);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (grain(x, y) - 0.5) * 0.15 + (env(x, y) - 0.5) * 0.4);
    // handling scratches: albedo only, long, faint, curved a little, mostly one direction
    for (let k = 0; k < 4; k++) {
      const x = r() * W, y = r() * W, a = 0.15 + (r() - 0.5) * 0.25, len = 15 + r() * 25, bend = (r() - 0.5) * 0.012;
      for (let t = 0; t < len; t++) { const an = a + bend * t; A[wrap(y + Math.sin(an) * t, W) * W + wrap(x + Math.cos(an) * t, W)] = 1; }
    }
    return bake(F, (x, y) => {
      let c = shade([150, 154, 158], 1 + (env(x, y) - 0.5) * 0.2 + (grain(x, y) - 0.5) * 0.07);
      if (A[y * W + x]) c = shade(c, 1.05);
      const s = spot(x, y); // dried water spots are rings: darker edge, lighter centre
      return s > 0 ? mix(c, s < 0.25 ? [128, 128, 124] : [158, 158, 154], s < 0.25 ? 0.25 : 0.1) : c;
    }, 0.7, { gloss: 0.3 });
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    rmi: { tex: 'steam_generator/rmi', P: 16 }, sgst: { tex: 'steam_generator/steel', P: 16 },
    steam: { tex: 'steam_generator/steam', P: 16 }, water: { tex: 'steam_generator/water', P: 16 },
    pipe: { tex: 'steam_generator/pipe', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT), { particle: 'steam_generator/rmi' });

  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const TAN16 = Math.tan(Math.PI / 16);
  // Upright 16-gon within one block with an optional radial top.
  function cylY(m, name, c, r, y0, y1, mat, cap) {
    const h = r * TAN16, w = 2 * h, k = 16 / (2 * r), tex = m.mat[mat].tex;
    [[true, 0], [true, 22.5], [true, 45], [true, -22.5], [true, -45], [false, 0], [false, 22.5], [false, -22.5]].forEach(([wide, ang], i) => {
      const top = y1 + (cap ? i * 0.01 : 0);
      const f = wide ? [c[0] - r, y0, c[1] - h] : [c[0] - h, y0, c[1] - r];
      const t = wide ? [c[0] + r, top, c[1] + h] : [c[0] + h, top, c[1] + r];
      const sides = wide ? ['east', 'west'] : ['north', 'south'];
      const face = {}, hide = [];
      for (const d of DIRS) {
        if (sides.includes(d)) {
          const u0 = ((i * 0.6180339) % 1) * (16 - w);
          face[d] = { tex, uv: [u0, 16 - y1, u0 + w, 16 - y0] };
        } else if (d === 'up' && cap) {
          face.up = { tex: cap, uv: [(f[0] - c[0] + r) * k, (f[2] - c[1] + r) * k, (t[0] - c[0] + r) * k, (t[2] - c[1] + r) * k] };
        } else hide.push(d);
      }
      m.els.push({ name: `${name}_${i}`, from: f, to: t, mat, hide, face,
        rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
    });
  }

  function sg() {
    const m = mk();
    // saddles with their snubber struts
    for (const x of [2.5, 12]) {
      m.box(`saddle_${x}`, [x, 0, 2], [x + 1.6, 3.2, 14], 'sgst', { split: '' });
      m.box(`saddle_base_${x}`, [x - 0.4, 0, 1.4], [x + 2, 0.6, 14.6], 'sgst', { split: '' });
    }
    m.box('snubber', [7.2, 0, 13.6], [8.8, 3.6, 14.4], 'sgst', { split: '' });
    // shell along x with dished ends
    m.prism('shell', 'x', [8, 8], 6, 0.8, 15.2, 'rmi');
    m.disc('end_w', 'x', [8, 8], 6, 0, 0.8, 'rmi', 'steam_generator/end', 'west');
    m.disc('end_e', 'x', [8, 8], 6, 15.2, 16, 'rmi', 'steam_generator/end', 'east');
    // hot and cold primary collectors through the top, with their covers
    cylY(m, 'collector_hot', [5, 8], 2.4, 12, 15.6, 'pipe', 'steam_generator/cover');
    cylY(m, 'collector_cold', [11, 8], 2.4, 12, 15.6, 'pipe', 'steam_generator/cover');
    // primary nozzles low on the south side (to the loop)
    for (const x of [5, 11]) {
      m.prism(`primary_${x}`, 'z', [x, 5], 1.6, 13.8, 16, 'pipe', { ends: [] });
    }
    // steam header on top, outlet to the east with a red band
    m.prism('steam_header', 'x', [15.2, 3], 0.9, 2, 16, 'pipe', { ends: ['west'] });
    for (const x of [4, 8, 12]) m.box(`steam_riser_${x}`, [x - 0.4, 11, 2.6], [x + 0.4, 14.4, 3.4], 'pipe', { split: '' });
    m.box('steam_band', [14, 14.2, 2], [15, 16.2, 4], 'steam', { split: '' });
    // feedwater on the north side with a green band
    m.prism('feed', 'z', [8, 11], 1, 0, 3, 'pipe', { ends: ['north'] });
    m.box('feed_band', [6.8, 9.8, 0.4], [9.2, 12.2, 1], 'water', { split: '' });
    // blowdown under the shell with its cock
    m.box('blowdown', [7.6, 1, 11.6], [8.4, 3.6, 12.4], 'pipe', { split: '' });
    m.box('blowdown_cock', [7.1, 0.8, 12.1], [8.9, 1.6, 12.9], 'sgst', { split: '' });
    return m;
  }

  const BUILDS = { steam_generator: { model: sg } };
  window.STEAMGEN = { paint, BUILDS, build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
})();
