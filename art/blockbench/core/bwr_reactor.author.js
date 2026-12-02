// Boiling water reactor T2b (3x6x3), hand-authored for Blockbench; replaces the borrowed reactor_vessel_wall and
// steam_drum models. Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/bwr_reactor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); BWR.paint('<repo>')
//   BWR.build('<repo>', 'bwr_reactor'); PCART.save('<repo>', 'core', 'bwr_reactor')   — one model per call
//   BWR.preview('<repo>')                    — the whole reactor in one project, for looking only
//
// Lower segment (controller, segment=vessel): local -16..32 on every axis, the vessel axis on (8, 8).
// The vessel stands on its support skirt over the control rod drive housings, which in a BWR enter from below;
// recirculation outlets leave east and west at mid-height, the jet pump inlets come in from the south, feedwater
// from the north. A service deck at y 18 rings the vessel; the local desk stands on the floor on the north side.
// Upper segment (segment=separators, anchor three blocks up): the steam dome, the main closure flange with its
// studs and the insulated top head; four main steam lines run south through their isolation valves, and two
// safety relief valves sit on the outer lines with tailpipes down to the suppression pool.
// Points used by code (BwrReactorBlockEntity.clientTick): relief tailpipe ends (-6, -13, 25) and (22, -13, 25),
// the safety relief valve bonnets (-6, 61, 25) and (22, 61, 25) in controller coordinates.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/bwr_reactor';
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const T = {};

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Every texture is a height field plus an albedo, lit from the top left and baked in (PCART.relief). The marks come
  // from the real parts: formwork boards and tie cones in the concrete, oil-canned stainless cassettes with lapped
  // edges and buckles, heat tint beside the girth welds of the process pipe, chips and rust runs in the paint.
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

  // Cast-in-place concrete of the floor and the pedestal, a 2 m tile: horizontal formwork boards 14-20 cm wide, each
  // set a little proud or shy of the next and with the grain of its plank printed into the face, grout fins squeezed
  // out at the board joints, the cold joint between two pours, form-tie cones on a 1 m grid (two patched with mortar,
  // two open with the cut tie rusting and streaking down), blowholes where the vibrator missed, damp patches.
  T.concrete = () => {
    const W = 128, r = rng(301), F = field(W, W), P = new Uint8Array(W * W), n = 11, ws = [], I = (x, y) => wrap(y, W) * W + wrap(x, W);
    for (let i = 0; i < n; i++) ws.push(9 + r() * 5);
    const tot = ws.reduce((a, b) => a + b, 0), edge = [0], board = new Int8Array(W), bd = [];
    for (let i = 0, acc = 0; i < n; i++) { acc += ws[i]; edge.push(Math.round(acc / tot * W)); }
    for (let i = 0; i < n; i++) {
      for (let y = edge[i]; y < edge[i + 1]; y++) board[y] = i;
      bd.push({ set: (r() - 0.5) * 0.8, tone: (r() - 0.5) * 0.07, s: r() * W });
    }
    const plank = aniso(302, W, W, 40, 2.2), knot = aniso(303, W, W, 14, 1.6), seam = aniso(309, W, W, 40, 1), blot = fbm(304, W, W, [64, 32, 16], [1, 0.6, 0.35]);
    const fine = fbm(305, W, W, [3, 1.5], [1, 0.7]), fin = aniso(306, W, W, 24, 1), damp = fbm(307, W, W, [64, 24], [1, 0.6]);
    const lift = (x) => 70 + Math.round(Math.sin(x * 2 * Math.PI / W) * 1.5 + Math.sin(x * 6 * Math.PI / W + 1) * 0.8);
    const fins = new Set(); // 3 runs of grout squeezed out of a joint, 10-30 px each
    for (let i = 0; i < 3; i++) { const row = edge[1 + Math.floor(r() * (n - 1))], x0 = Math.floor(r() * W), len = 10 + Math.floor(r() * 20); for (let t = 0; t < len; t++) fins.add(I(x0 + t, row)); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = bd[board[y]], ly = lift(x);
      let h = b.set + (plank(x + b.s, y) - 0.5) * 0.3 + (knot(x + b.s * 2, y) - 0.5) * 0.12 + fine(x, y) * 0.16 + blot(x, y) * 0.5;
      if (y === edge[board[y]]) { if (fins.has(I(x, y))) { h += 0.6; P[I(x, y)] = 1; } else { h -= 0.25; P[I(x, y)] = 7; } } // joint: continuous line
      if (y === ly) { h -= 0.7; P[I(x, y)] = 2; } else if (y > ly && y < ly + 3) h -= 0.25;
      F.set(x, y, h);
    }
    for (let k = 0, made = 0; k < 400 && made < 48; k++) {
      const x = r() * W, y = r() * W, rad = 0.5 + r() * r() * 1.3;
      if (blot(x, y) + (r() - 0.5) * 0.5 < 0.05) continue;
      pit(F, P, x, y, rad, 0.9, rad > 1 ? 3 : 8); made++;
    }
    const open = [];
    [[22, 30], [87, 29], [23, 95], [86, 94]].forEach(([x, y], i) => {
      pit(F, P, x, y, 2.8, i % 3 ? 2.6 : 1.0, i % 3 ? 5 : 4);
      if (i % 3) { P[I(x, y)] = 6; open.push([x, y + 2, 22 + r() * 16, 0.6]); }
    });
    const rust = runs(W, W, 308, open);
    return bake(F, (x, y) => {
      const b = bd[board[y]], t = P[I(x, y)];
      let c = mix([164, 162, 154], [132, 131, 126], clamp(0.5 + blot(x, y) * 1.7));
      c = shade(c, 1 + b.tone + (plank(x + b.s, y) - 0.5) * 0.03);
      const dp = damp(x, y) - 0.12;
      if (dp > 0) c = mix(c, [116, 116, 112], clamp(dp * 2.4) * 0.45);
      if (t === 1) c = shade(c, 1.06); else if (t === 7) c = shade(c, 0.9); else if (t === 2) c = shade(c, 0.86); else if (t === 3) c = mix(c, [98, 96, 92], 0.5); else if (t === 8) c = shade(c, 0.9);
      else if (t === 4) c = [170, 166, 156]; else if (t === 5) c = [70, 68, 64]; else if (t === 6) c = [106, 62, 38];
      const ru = rust(x, y);
      return ru > 0.02 ? mix(c, [134, 92, 62], ru * 0.55) : c;
    }, 0.6, { cavity: 0.15 });
  };
  // Reflective metal insulation of the vessel: a 1 m stainless cassette per tile. Its folded edge laps over the next
  // one along the top and the left, a toggle buckle closes each joint at mid-length; the thin sheet is oil-canned into
  // soft dents, the rolling grain runs down the panel, the room shows in broad reflections, and hands have left greasy
  // smudges round the buckles.
  T.rmi = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W);
    const grain = aniso(312, W, W, 1.2, 24), bandR = rng(313), bands = Array.from({ length: 8 }, () => bandR() - 0.5), env = (x, y) => bands[(x >> 3) & 7] + 0.5;
    // greasy hands only round the two toggle buckles
    const smudge = (x, y) => Math.max(0, 1 - Math.min(Math.hypot(x - 32, y - 2), Math.hypot(x - 2, y - 32)) / 9) * 0.7;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y);
      let h = Math.sin(Math.PI * x / 64) * Math.sin(Math.PI * y / 64) * 0.6 + (grain(x, y) - 0.5) * 0.12; // one oil-can dome
      if (e < 3) { h = Math.max(h, 1.1 - (e === 0 ? 0.25 : 0) - (e === 2 ? 0.35 : 0)); K[y * W + x] = 1; }
      F.set(x, y, h);
    }
    for (const [bx, by, w, hh] of [[29, 0, 7, 4], [0, 29, 4, 7]]) for (let y = by; y < by + hh; y++) for (let x = bx; x < bx + w; x++) {
      const edge = x === bx || y === by || x === bx + w - 1 || y === by + hh - 1;
      F.set(x, y, edge ? 2.4 : 2.9); K[y * W + x] = edge ? 2 : 3;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 3) return [128, 132, 136];
      if (k === 2) return [104, 108, 112];
      let c = shade([174, 178, 181], 1 + (env(x, y) - 0.5) * 0.18 + (grain(x, y) - 0.5) * 0.06);
      if (k === 1) c = shade(c, 1.03);
      const s = smudge(x, y);
      return s > 0 ? mix(c, [146, 144, 138], s * 0.35) : c;
    }, 0.7, { gloss: 0.35, cavity: 0.12 });
  };
  // Top head insulation from above: stainless cassettes in three rings round the vent boss, six gores in the inner
  // ring, twelve in the others with the outer joints staggered half a gore, each panel domed a little by its
  // stiffening, lapped seams; dust has settled on the flat top and banked against the laps.
  T.head = () => {
    const W = 128, F = field(W, W), K = new Uint8Array(W * W), dent = fbm(322, W, W, [32, 16], [1, 0.5]);
    const dust = fbm(323, W, W, [24, 8, 3], [1, 0.6, 0.4]), env = aniso(324, W, W, 48, 20);
    const RINGS = [[0.15, 0.37, 6, 0], [0.37, 0.68, 12, 0], [0.68, 0.96, 12, 0.5]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 64, dy = y + 0.5 - 64, d = Math.hypot(dx, dy) / 64, a = Math.atan2(dy, dx) / (2 * Math.PI) + 0.5;
      let h = 0, k = 0;
      if (d < 0.15) {
        h = d < 0.075 ? 3.4 : 2.6; k = d < 0.075 ? 5 : 4;
        const bolt = Math.round(a * 8 - 0.5), ba = (bolt + 0.5) / 8 * 2 * Math.PI - Math.PI;
        if (Math.hypot(dx - Math.cos(ba) * 7.4, dy - Math.sin(ba) * 7.4) < 1.6) { h = 3.3; k = 6; }
      } else if (d < 0.96) {
        const [lo, hi, n, off] = RINGS.find((q) => d < q[1]), u = (d - lo) / (hi - lo), g = (a * n + off) % 1;
        const arc = Math.min(g, 1 - g) / n * 2 * Math.PI * d * 64;
        h = Math.sin(Math.PI * u) * Math.sin(Math.PI * g) * 0.6 + dent(x, y) * 0.5;
        if (arc < 0.8 || (d - lo) * 64 < 1) { h = 1.1; k = 1; }
        else if ((hi - d) * 64 < 1.2) { h = 0.1; k = 2; }
      } else { h = 1 - (d - 0.96) * 30; k = 3; }
      F.set(x, y, h);
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x], dx = x + 0.5 - 64, dy = y + 0.5 - 64;
      if (k === 4) return [92, 96, 100];
      if (k === 5) return [110, 114, 118];
      if (k === 6) return [150, 152, 154];
      let c = shade([172, 176, 179], 1 + (env(x, y) - 0.5) * 0.16 - Math.hypot(dx, dy) / 64 * 0.08);
      if (k === 3) c = shade(c, 0.8);
      const ds = dust(x, y) + (k === 2 ? 0.25 : 0);
      return ds > 0 ? mix(c, [150, 145, 134], clamp(ds * 1.4) * 0.4) : c;
    }, 0.7, { gloss: 0.3, cavity: 0.2 });
  };
  // Galvanised pressure-locked floor grating: load bars on a 4 px pitch (25 mm) with serrated 2 px tops, twisted
  // cross rods pressed in flush every 16 px, the dark pit under the deck between them. Spangle in the zinc, white
  // rust in a few spots, the bar tops polished by boots along a walking line, dirt packed in the corners at the rods.
  T.grating = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W), r = rng(331);
    const span = cells(W, W, 48, 332), walk = fbm(333, W, W, [32, 16], [1, 0.5]), dirt = fbm(334, W, W, [8, 3], [1, 0.6]);
    const below = fbm(335, W, W, [16, 6], [1, 0.6]), white = blobs(W, W, 336, 5, 1, 3, 0.9);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const bx = x % 4, ry = y % 16, bar = bx === 1 || bx === 2, rod = ry === 0 || ry === 1;
      let h = -5 + below(x, y), k = 0;
      if (bar) { h = 2.4 - ((y + (x >> 2) * 2) % 3 === 0 ? 0.6 : 0); k = 1; }
      else if (rod) { h = 2.2 + (((x + (ry ? 1 : 0)) % 3) === 0 ? -0.5 : 0.1); k = 2; }
      else if ((ry === 2 || ry === 15) && dirt(x, y) > -0.05) { h = -1.5; k = 3; }
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 0) return shade([30, 30, 30], 1 + below(x, y) * 0.5);
      if (k === 3) return shade([74, 66, 54], 1 + dirt(x, y) * 0.3);
      let c = shade([116, 119, 119], 1 + (span(x, y).site.v - 0.5) * 0.12);
      if (k === 1) c = shade(c, 1 + clamp(walk(x, y) * 1.5) * 0.18);
      if (white(x, y) > 0.2) c = mix(c, [176, 178, 172], 0.5);
      return dirt(x, y) > 0.3 ? mix(c, [80, 72, 60], 0.4) : c;
    }, 0.5, { cavity: 0.2 });
  };
  // Safety yellow on hand rails and toe boards (GOST 12.4.026): alkyd enamel brushed on along the rail over red
  // oxide primer, chipped where tools and boots strike, worn thin to grey steel in long rubs where hands slide, and
  // dulled by grime.
  T.yellow = () => {
    const W = 64, rub = blobs(W, W, 342, 4, 5, 12, 0.6, 3);
    return coat(W, W, 341, {
      base: [200, 162, 54], primer: [150, 92, 62], chips: [6, 0.7, 2.2], knocks: 0, run: 10, rust: 0.35, grime: 0.4, grimeCol: [112, 96, 62],
      brush: 'x', brushAmp: 0.3, peel: 0.02, gloss: 0.12,
      albedo: (c, x, y) => { const v = rub(x, y); return v > 0.2 ? mix(c, [218, 192, 118], clamp((v - 0.2) * 2) * 0.35) : c; },
    });
  };
  // Painted steel of the support skirt, deck frame and columns: Soviet machinery grey-green sprayed over red oxide,
  // the mill scale showing through the thin coat as faint blotches, chips with rust running down, a couple of
  // brushed touch-up patches in a fresher green, dust settled on it.
  T.frame = () => {
    const W = 64, scale = fbm(352, W, W, [12, 5], [1, 0.6]);
    return coat(W, W, 351, {
      base: [88, 100, 93], primer: [116, 62, 46], chips: [8, 0.7, 3.6], knocks: 1, run: 16, grime: 0.45, grimeCol: [92, 88, 76],
      touch: 2, touchCol: [92, 108, 96], peel: 0.2,
      height: (x, y) => scale(x, y) * 0.25,
      albedo: (c, x, y) => shade(c, 1 + scale(x, y) * 0.06),
    });
  };
  // Stainless process pipe: the rolling grain lengthwise, broad reflections, a girth weld at the top of the tile
  // (TIG bead with its ripples) and the heat tint either side of it, straw to bronze to blue, fading into the steel.
  T.pipe = () => {
    const W = 64, F = field(W, W), grain = aniso(361, W, W, 1.2, 26), env = aniso(362, W, W, 32, 64), wob = fbm(363, W, W, [16, 6], [1, 0.6]);
    const dist = (x, y) => { const d = Math.abs(wrap(y + 32, W) - 32.5); return d + wob(x, y) * 2.5; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const yd = Math.abs(wrap(y + 32, W) - 32.5);
      let h = (grain(x, y) - 0.5) * 0.15 + (env(x, y) - 0.5) * 0.4;
      if (yd < 1.6) h += 1.3 * (1 - (yd / 1.6) ** 2) + Math.sin(x * Math.PI) * 0.15;
      F.set(x, y, h);
    }
    const TINT = [[0, [128, 122, 114]], [1.6, [196, 172, 112]], [3, [164, 116, 72]], [4.4, [112, 98, 136]], [6, [146, 154, 170]], [8.5, null]];
    return bake(F, (x, y) => {
      let c = shade([150, 154, 158], 1 + (env(x, y) - 0.5) * 0.2 + (grain(x, y) - 0.5) * 0.07);
      const d = dist(x, y);
      for (let i = 0; i + 1 < TINT.length; i++) if (d < TINT[i + 1][0]) {
        const t = clamp((d - TINT[i][0]) / (TINT[i + 1][0] - TINT[i][0])), nx = TINT[i + 1][1] || c;
        c = mix(c, mix(TINT[i][1], nx, t), i === 0 ? 1 : 0.55);
        break;
      }
      return c;
    }, 0.7, { gloss: 0.3 });
  };
  // Forged and machined steel of the closure flange, studs and nuts: broad chatter bands left by the tool, an oil
  // film gone dark and tacky in patches, flash rust blooming where it was wiped off, a few dings with raised lips.
  T.forging = () => {
    const W = 64, r = rng(371), F = field(W, W), P = new Uint8Array(W * W), R = new Uint8Array(W * W), D = new Uint8Array(W * W);
    const oil = fbm(373, W, W, [32, 12], [1, 0.6]), chat = [9, 31, 50];
    const band = (y) => chat.reduce((a, c) => a + Math.exp(-(((y - c) / 3.5) ** 2)), 0);
    // turning: fine feed ridges every 3 px along the tool path, three broader chatter bands
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (y % 3 === 0 ? 0.12 : 0) + band(y) * 0.22 + oil(x, y) * 0.2);
    for (const [cx, cy] of [[18, 22], [47, 44]]) { // two dings: a pit with a raised lip
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
        const d = Math.hypot(i, j); if (d < 2.1) F.add(cx + i, cy + j, -0.6 * (1 - d / 2.1)); else if (d < 3.1) F.add(cx + i, cy + j, 0.3 * (1 - (d - 2.1)));
      }
    }
    // flash rust: clusters of 1 px specks that thin out with distance, and a wipe arc where the oil was rubbed off
    for (const [cx, cy] of [[10, 40], [38, 12], [54, 56]]) for (let k = 0; k < 16; k++) {
      const a = r() * 6.283, d = Math.abs(r() + r() - 1) * 6;
      R[wrap(cy + Math.sin(a) * d, W) * W + wrap(cx + Math.cos(a) * d, W)] = 1;
    }
    for (let t = 0; t < 60; t++) { const a = 0.2 + t * 0.025; D[wrap(30 + Math.sin(a) * 20, W) * W + wrap(8 + Math.cos(a) * 20 + t * 0.2, W)] = 1; }
    return bake(F, (x, y) => {
      let c = shade([106, 109, 114], 1 + (band(y) - 0.3) * 0.06 + (y % 3 === 0 ? 0.03 : 0));
      const o = oil(x, y) - 0.05;
      if (o > 0) c = mix(c, [72, 72, 74], clamp(o * 2.5) * 0.45);
      if (D[y * W + x]) c = shade(c, 1.12);
      return R[y * W + x] ? [140, 82, 48] : c;
    }, 0.7, { gloss: 0.25, cavity: 0.15 });
  };

  // Atlas of one-off parts (painted at 128 px, 8 px per uv unit; the rects below stay in the 64 px layout the
  // model's uv were made from): desk face, its lamps, the vessel nameplate, pipe bands, the scram button, a valve tag.
  const A = {
    desk: [0, 0, 40, 16], lamps_off: [0, 16, 40, 4], lamps_on: [0, 20, 40, 4], nameplate: [40, 0, 16, 8],
    band_steam: [40, 8, 8, 4], band_water: [48, 8, 8, 4], scram: [56, 0, 8, 8], valve_tag: [40, 12, 8, 4],
  };
  // 3x5 stencil letters for the plates.
  const FONT = {
    'В': ['110', '101', '110', '101', '110'], 'К': ['101', '110', '100', '110', '101'], 'П': ['111', '101', '101', '101', '101'],
    '-': ['000', '000', '111', '000', '000'], '5': ['111', '100', '110', '001', '110'], '0': ['111', '101', '101', '101', '111'],
    '1': ['010', '110', '010', '010', '111'],
  };
  T.parts = () => {
    const W = 128, Al = img(W, W), F = field(W, W), E = new Map(), used = new Uint8Array(W * W), r = rng(381);
    const enamel = fbm(382, W, W, [3, 1.5], [1, 0.6]), wear = fbm(383, W, W, [16, 6], [1, 0.5]);
    const px = (x, y, c, h) => { put(Al, x, y, c); F.set(x, y, h); used[y * W + x] = 1; };
    const recol = (x, y, c, dh) => { x = Math.round(x); y = Math.round(y); put(Al, x, y, c); F.add(x, y, dh || 0); };
    const text = (x0, y0, s, f) => { for (const ch of s) { FONT[ch].forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') f(x0 + i, y0 + j); })); x0 += 4; } };
    // desk face 80 x 32: grey enamel in a pressed rim, the mimic in applied strips, four meters, six switches
    for (let y = 0; y < 32; y++) for (let x = 0; x < 80; x++) {
      const e = Math.min(x, y, 79 - x, 31 - y);
      px(x, y, shade([150, 156, 150], 1 + wear(x, y) * 0.06), (e < 2 ? 1 : 0) + enamel(x, y) * 0.1);
    }
    const strip = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) recol(x, y, c, 0.35); };
    for (let y = 6; y < 24; y++) for (let x = 8; x < 18; x++) if (!((y === 6 || y === 23) && (x === 8 || x === 17))) recol(x, y, [60, 66, 72], 0.6);
    for (let y = 8; y < 16; y++) for (let x = 10; x < 16; x++) recol(x, y, [190, 116, 44]);
    const RED = [176, 44, 36], GRN = [44, 132, 70];
    strip(18, 8, 33, 9, RED); strip(32, 3, 33, 9, RED);
    strip(18, 20, 29, 21, GRN); strip(28, 20, 29, 27, GRN); strip(4, 26, 29, 27, GRN); strip(4, 18, 5, 27, GRN); strip(4, 18, 8, 19, GRN);
    for (let k = 0; k < 4; k++) {
      const x0 = 38 + k * 10;
      for (let y = 3; y < 15; y++) for (let x = x0; x < x0 + 8; x++) recol(x, y, [26, 26, 24], 1.3);
      for (let y = 4; y < 12; y++) for (let x = x0 + 1; x < x0 + 7; x++) recol(x, y, [222, 216, 192], -0.8);
      for (const [i, j] of [[1, 7], [2, 6], [3, 5], [4, 5], [5, 6]]) recol(x0 + i, j, [92, 88, 78]);
      recol(x0 + 6, 7, [184, 46, 34]);
      const [ex, ey] = [[2, 7], [3, 6], [5, 6], [4, 6]][k];
      for (let t = 0; t <= 1; t += 0.25) recol(x0 + 4 + (ex - 4) * t, 10 + (ey - 10) * t, [22, 22, 22]);
      recol(x0 + 1, 4, [250, 250, 244]); recol(x0 + 2, 4, [240, 238, 228]); recol(x0 + 4, 13, [150, 150, 146], 0.3);
    }
    for (let k = 0; k < 6; k++) {
      const x0 = Math.round(37 + k * 6.8);
      for (let y = 19; y < 27; y++) for (let x = x0; x < x0 + 6; x++) recol(x, y, [176, 178, 172], 0.3);
      for (let y = 20; y < 26; y++) for (let x = x0 + 1; x < x0 + 5; x++) {
        const edge = (y === 20 || y === 25) && (x === x0 + 1 || x === x0 + 4);
        if (!edge) recol(x, y, x === x0 + 2 + (k % 2) && y < 23 ? [214, 214, 206] : [40, 42, 44], 1.8);
      }
    }
    // lamp strips, dark and lit: green, green, amber, red, white lenses in chrome bezels
    const LC = [[60, 220, 90], [60, 220, 90], [255, 176, 40], [255, 60, 40], [240, 240, 220]];
    for (const [oy, on] of [[32, false], [40, true]]) {
      for (let y = oy; y < oy + 8; y++) for (let x = 0; x < 80; x++) px(x, y, shade([132, 138, 132], 1 + wear(x, y) * 0.05), enamel(x, y) * 0.1 + (y === oy ? 0.6 : 0));
      LC.forEach((c, k) => {
        const cx = 11 + k * 14, cy = oy + 4;
        for (let y = oy; y < oy + 8; y++) for (let x = cx - 4; x < cx + 4; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d < 2.4) {
            F.set(x, y, 1.2 + Math.sqrt(1 - (d / 2.4) ** 2) * 0.8);
            if (on) { put(Al, x, y, c); E.set(y * W + x, mix(c, [255, 255, 240], clamp(1 - d / 2.4) * 0.6)); } else put(Al, x, y, mix(c, [28, 30, 28], 0.72));
          } else if (d < 3.5) { F.set(x, y, 1.6); put(Al, x, y, [150, 152, 156]); }
        }
      });
    }
    // cast aluminium nameplate 32 x 16: dark painted ground, raised rim, four screws, the type raised and bare
    for (let y = 0; y < 16; y++) for (let x = 80; x < 112; x++) {
      const e = Math.min(x - 80, y, 111 - x, 15 - y);
      px(x, y, e < 1 ? [172, 174, 176] : shade([62, 64, 70], 1 + enamel(x, y) * 0.1), e < 1 ? 1.2 : 0);
    }
    for (const [sx, sy] of [[82, 2], [109, 2], [82, 13], [109, 13]]) { recol(sx, sy, [190, 190, 186], 0.9); recol(sx + 1, sy, [150, 150, 148], 0.5); }
    text(86, 3, 'ВК-50', (x, y) => recol(x, y, [200, 202, 204], 1.1));
    for (const yy of [10, 12]) for (let x = 85; x < 107; x++) if ((x * 7 + yy) % 5 !== 0 && r() < 0.8) recol(x, yy, [176, 178, 180], 0.7);
    // identification bands (GOST 14202): steam red, water green, each with the white stencilled flow arrow
    for (const [x0, base] of [[80, [168, 38, 32]], [96, [42, 124, 64]]]) {
      for (let y = 16; y < 24; y++) for (let x = x0; x < x0 + 16; x++) {
        const ax = x - x0, ay = y + 0.5 - 20, arrow = (ax >= 3 && ax < 10 && Math.abs(ay) < 1) || (ax >= 10 && ax < 14 && Math.abs(ay) < (14 - ax) * 0.8);
        px(x, y, arrow ? [234, 232, 224] : shade(base, 1 + enamel(x, y) * 0.08 + wear(x, y) * 0.05), enamel(x, y) * 0.15 + (arrow ? 0.2 : 0));
      }
    }
    // mushroom scram button on its yellow collar, 16 x 16
    for (let y = 0; y < 16; y++) for (let x = 112; x < 128; x++) {
      const d = Math.hypot(x + 0.5 - 120, y + 0.5 - 8);
      if (d < 5.2) px(x, y, [192, 34, 28], 1.2 + Math.sqrt(1 - (d / 5.2) ** 2) * 3);
      else if (d < 7.6) px(x, y, [208, 168, 44], 1 - (d - 5.2) * 0.2);
      else px(x, y, [132, 138, 132], 0);
    }
    // valve tag 16 x 8: yellow plate on a wire, the number stencilled black, rust from the wire hole
    for (let y = 24; y < 32; y++) for (let x = 80; x < 96; x++) {
      const e = Math.min(x - 80, y - 24, 95 - x, 31 - y);
      px(x, y, shade([206, 168, 50], 1 + enamel(x, y) * 0.1 - (e < 1 ? 0.12 : 0)), e < 1 ? 0.4 : 0.6);
    }
    for (const [x, y] of [[81, 27], [82, 27], [81, 28], [82, 28]]) recol(x, y, [40, 36, 30], -1);
    for (let y = 29; y < 32; y++) recol(82, y, mix([206, 168, 50], [130, 80, 44], 0.6 - (y - 29) * 0.15));
    text(84, 25, 'ПК1', (x, y) => recol(x, y, [32, 30, 28]));
    const im = bake(F, (x, y) => PCART.get(Al, x, y), 0.6, { gloss: 0.3, cavity: 0.1, emit: (x, y) => E.get(y * W + x) });
    for (let i = 0; i < W * W; i++) if (!used[i]) im.d[i * 4 + 3] = 0;
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    concrete: { tex: 'bwr_reactor/concrete', P: 32 }, rmi: { tex: 'bwr_reactor/rmi', P: 16 }, grating: { tex: 'bwr_reactor/grating', P: 16 },
    yellow: { tex: 'bwr_reactor/yellow', P: 16 }, frame: { tex: 'bwr_reactor/frame', P: 16 }, pipe: { tex: 'bwr_reactor/pipe', P: 16 },
    forging: { tex: 'bwr_reactor/forging', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'bwr_reactor/parts', size: 64, rects: A } }),
    { particle: 'bwr_reactor/rmi' });

  // Upright 16-gon of any height: like Model.prismY, but cut at every block line so the texture tiles per block
  // (P = 16) and each facet takes its own slice. o.cap = radial texture on the top, o.bottom keeps the underside.
  const TAN16 = Math.tan(Math.PI / 16);
  function cylY(m, name, c, r, y0, y1, mat, o = {}) {
    const h = r * TAN16, w = 2 * h, k = 16 / (2 * r), tex = m.mat[mat].tex;
    const cuts = [y0];
    for (let y = Math.floor(y0 / 16) * 16 + 16; y < y1; y += 16) cuts.push(y);
    cuts.push(y1);
    let facet = o.seed || 0, n = 0;
    for (let s = 0; s + 1 < cuts.length; s++) {
      const a = cuts[s], b = cuts[s + 1], base = Math.floor(a / 16) * 16, last = s + 2 === cuts.length;
      const boxes = [];
      for (const ang of [0, 22.5, 45, -22.5, -45]) boxes.push([true, ang]);
      for (const ang of [0, 22.5, -22.5]) boxes.push([false, ang]);
      boxes.forEach(([wide, ang], i) => {
        const top = b + (last && o.cap ? i * 0.01 : 0);
        const f = wide ? [c[0] - r, a, c[1] - h] : [c[0] - h, a, c[1] - r];
        const t = wide ? [c[0] + r, top, c[1] + h] : [c[0] + h, top, c[1] + r];
        const sides = wide ? ['east', 'west'] : ['north', 'south'];
        const face = {}, hide = [];
        for (const d of DIRS) {
          if (sides.includes(d)) {
            const u0 = ((facet++ * 0.6180339) % 1) * (16 - w);
            face[d] = { tex, uv: [u0, 16 - (b - base), u0 + w, 16 - (a - base)] };
          } else if (d === 'up' && last && o.cap) {
            face.up = { tex: o.cap, uv: [(f[0] - c[0] + r) * k, (f[2] - c[1] + r) * k, (t[0] - c[0] + r) * k, (t[2] - c[1] + r) * k] };
          } else if (d === 'down' && s === 0 && o.bottom) {
            face.down = { tex, uv: [0, 0, w, w] };
          } else hide.push(d);
        }
        m.els.push({ name: `${name}_${n++}`, from: f, to: t, mat, hide, face,
          rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
      });
    }
  }
  // Ring of n small boxes round the vertical axis (studs, nuts, bolts on a flange).
  function boltCircle(m, name, c, R, n, y0, y1, s, mat) {
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5) / n * Math.PI * 2, x = c[0] + R * Math.cos(a), z = c[1] + R * Math.sin(a);
      m.box(`${name}_${i}`, [x - s / 2, y0, z - s / 2], [x + s / 2, y1, z + s / 2], mat, { split: '' });
    }
  }
  // Square deck with a hole for the vessel: grating on a frame, toe boards and a two-rail handrail on the outside.
  function deck(m, name, y, hole, rail) {
    const [h0, h1] = hole;
    const G = (n, f, t) => m.box(`${name}_${n}`, f, t, 'grating', { split: 'xz' });
    G('n', [-16, y, -16], [32, y + 0.6, h0]);
    G('s', [-16, y, h1], [32, y + 0.6, 32]);
    G('w', [-16, y, h0], [h0, y + 0.6, h1]);
    G('e', [h1, y, h0], [32, y + 0.6, h1]);
    m.box(`${name}_beam_n`, [-16, y - 1.4, -16], [32, y, -15], 'frame');
    m.box(`${name}_beam_s`, [-16, y - 1.4, 31], [32, y, 32], 'frame');
    m.box(`${name}_beam_w`, [-16, y - 1.4, -15], [-15, y, 31], 'frame');
    m.box(`${name}_beam_e`, [31, y - 1.4, -15], [32, y, 31], 'frame');
    if (!rail) return;
    for (const side of rail) {
      const [f, t, axis] = {
        n: [[-16, 0, -16], [32, 0, -15.5], 'x'], s: [[-16, 0, 31.5], [32, 0, 32], 'x'],
        w: [[-16, 0, -16], [-15.5, 0, 32], 'z'], e: [[31.5, 0, -16], [32, 0, 32], 'z'],
      }[side];
      m.box(`${name}_toe_${side}`, [f[0], y + 0.6, f[2]], [t[0], y + 1.6, t[2]], 'yellow');
      for (const ry of [y + 5, y + 9.5]) m.box(`${name}_rail_${side}_${ry}`, [f[0], ry, f[2]], [t[0], ry + 0.6, t[2]], 'yellow');
      for (let p = -16; p <= 31.5; p += 12) {
        const px = axis === 'x' ? Math.min(p, 31.5) : f[0], pz = axis === 'z' ? Math.min(p, 31.5) : f[2];
        m.box(`${name}_post_${side}_${p}`, [px, y + 0.6, pz], [px + 0.5, y + 10.1, pz + 0.5], 'yellow', { split: '' });
      }
    }
  }
  // Pipe along x or z: prism with a weld band at each end.
  function pipeH(m, name, axis, c, r, a0, a1, mat) {
    m.prism(name, axis, c, r, a0, a1, mat || 'pipe', { ends: [] });
  }
  function pipeV(m, name, x, z, r, y0, y1, mat) {
    cylY(m, name, [x, z], r, y0, y1, mat || 'pipe');
  }

  // ------------------------------------------------------------------ lower segment: vessel, skirt, drives
  const VX = 8, VZ = 8, VR = 13;
  function vessel(lit) {
    const m = mk();
    m.box('floor', [-16, -16, -16], [32, -13, 32], 'concrete', { hide: ['down'] });
    // pedestal under the skirt with an access opening to the north, control rod drive housings inside
    m.box('pedestal_w', [-4, -13, -4], [0, -6, 20], 'concrete', { hide: ['down'] });
    m.box('pedestal_e', [16, -13, -4], [20, -6, 20], 'concrete', { hide: ['down'] });
    m.box('pedestal_s', [0, -13, 16], [16, -6, 20], 'concrete', { hide: ['down'] });
    m.box('pedestal_lintel', [0, -8, -4], [16, -6, 0], 'concrete');
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
      const x = 2.5 + i * 2.75, z = 2.5 + j * 2.75;
      m.box(`crd_${i}_${j}`, [x - 0.5, -13, z - 0.5], [x + 0.5, -2, z + 0.5], 'pipe', { split: '' });
      m.box(`crd_flange_${i}_${j}`, [x - 0.8, -11.5, z - 0.8], [x + 0.8, -10.8, z + 0.8], 'forging', { split: '' });
    }
    // hydraulic control unit lines: insert and withdraw headers running out to the north
    m.box('hcu_header_a', [1, -12.6, -2], [15, -12, -1.4], 'red', { split: '' });
    m.box('hcu_header_b', [1, -12.6, -3.2], [15, -12, -2.6], 'pipe', { split: '' });
    cylY(m, 'skirt', [VX, VZ], 11, -6, 2, 'frame');
    m.box('skirt_ring', [-3.5, -6.5, -3.5], [19.5, -6, 19.5], 'forging', { split: '' });
    // bottom head in three steps, then the cylindrical shell under its insulation
    cylY(m, 'bottom_head_a', [VX, VZ], 9, 0, 1.5, 'rmi', { bottom: true });
    cylY(m, 'bottom_head_b', [VX, VZ], 11.2, 1.5, 3, 'rmi', { bottom: true, seed: 3 });
    cylY(m, 'bottom_head_c', [VX, VZ], 12.6, 3, 5, 'rmi', { bottom: true, seed: 5 });
    cylY(m, 'shell', [VX, VZ], VR, 5, 32, 'rmi', { seed: 7 });
    cylY(m, 'band_a', [VX, VZ], VR + 0.3, 12, 12.8, 'forging');
    cylY(m, 'band_b', [VX, VZ], VR + 0.3, 26, 26.8, 'forging');
    m.decal('nameplate', [5, 20, -5.3], [11, 23, -4.8], 'forging', 'north', 'p.nameplate', { hide: ['south'] });

    // recirculation outlet nozzles east and west, elbowing down through the floor to the pumps
    for (const [s, x0, x1, vx] of [['e', 20.5, 28, 26], ['w', -12, -4.5, -10]]) {
      m.box(`recirc_nozzle_${s}`, s === 'e' ? [20, 4.5, 4.5] : [-6, 4.5, 4.5], s === 'e' ? [22, 11.5, 11.5] : [-4, 11.5, 11.5], 'forging', { split: '' });
      pipeH(m, `recirc_out_${s}`, 'x', [8, 8], 2.4, x0, x1);
      pipeV(m, `recirc_down_${s}`, vx, 8, 2.4, -13, 10.4);
      m.box(`recirc_elbow_${s}`, [vx - 2.4, 5.6, 5.6], [vx + 2.4, 10.4, 10.4], 'pipe', { split: '' });
      m.decal(`recirc_band_${s}`, [vx - 2.6, 0, 5.4], [vx + 2.6, 2, 10.6], 'pipe', s === 'e' ? 'east' : 'west', 'p.band_water');
      m.box(`recirc_hanger_${s}`, [vx - 0.4, 10.4, 7.6], [vx + 0.4, 17.4, 8.4], 'frame', { split: '' });
    }
    // jet pump inlet risers from the south: two, each from the floor into a nozzle
    for (const x of [3, 13]) {
      m.box(`jp_nozzle_${x}`, [x - 1.6, 14.4, 19], [x + 1.6, 17.6, 22.4], 'forging', { split: '' });
      pipeH(m, `jp_in_${x}`, 'z', [x, 16], 1.5, 21.5, 27);
      pipeV(m, `jp_up_${x}`, x, 26, 1.5, -13, 17.5);
      m.box(`jp_elbow_${x}`, [x - 1.5, 14.5, 24.5], [x + 1.5, 17.5, 27.5], 'pipe', { split: '' });
    }
    // feedwater from the north into two nozzles under the steam dome
    for (const x of [1, 15]) {
      const zs = 8 - Math.sqrt(VR * VR - (x - VX) ** 2);
      m.box(`fw_nozzle_${x}`, [x - 1.8, 26.2, zs - 1.5], [x + 1.8, 29.8, zs + 1], 'forging', { split: '' });
      pipeH(m, `fw_${x}`, 'z', [x, 28], 1.6, -16, zs - 1.5);
      m.decal(`fw_band_${x}`, [x - 1.8, 26.2, -12], [x + 1.8, 29.8, -9], 'pipe', 'up', 'p.band_water', { hide: ['down'] });
    }
    // relief tailpipes from the safety relief valves above, down through the deck into the suppression pool
    for (const x of [-6, 22]) {
      pipeV(m, `srv_tail_${x}`, x, 25, 1.2, -13, 32);
      m.box(`srv_quencher_${x}`, [x - 2, -13, 23], [x + 2, -12, 27], 'pipe', { split: '' });
    }
    // corner columns and the service deck at y 18
    for (const [x, z] of [[-16, -16], [30, -16], [-16, 30], [30, 30]]) m.box(`column_${x}_${z}`, [x, -13, z], [x + 2, 16.6, z + 2], 'frame');
    deck(m, 'deck', 18, [-6.5, 22.5], ['n', 'e', 'w']);
    // ladder up the west side
    for (const z of [10, 13]) m.box(`ladder_rail_${z}`, [-15.6, -13, z], [-15, 18, z + 0.5], 'yellow');
    for (let y = -11; y < 18; y += 2.5) m.box(`ladder_rung_${y}`, [-15.5, y, 10.2], [-15.1, y + 0.4, 13.3], 'frame', { split: '' });

    // local desk on the north side: sloped face with the mimic, lamp strip and the scram button
    m.box('desk_body', [-2, -13, -15], [18, -5, -9], 'frame', { hide: ['down'] });
    m.decal('desk_face', [-2, -5, -14], [18, -4, -9], 'frame', 'up', 'p.desk', { hide: ['down'], rot: { axis: 'x', angle: -22.5, origin: [8, -5, -14] } });
    m.decal(lit ? 'glow_desk_lamps' : 'desk_lamps', [-2, -9, -15.2], [18, -7, -15], 'frame', 'north', lit ? 'p.lamps_on' : 'p.lamps_off', { hide: ['south'] });
    m.decal('desk_scram', [14, -12, -15.6], [16, -10, -15], 'red', 'north', 'p.scram', { hide: ['south'] });
    return m;
  }

  // ------------------------------------------------------------------ upper segment: dome, head, steam lines
  function separators() {
    const m = mk();
    cylY(m, 'shell', [VX, VZ], VR, -16, 10, 'rmi', { seed: 11 });
    cylY(m, 'band', [VX, VZ], VR + 0.3, -6, -5.2, 'forging');
    // main closure: vessel flange, head flange, 24 studs with their nuts
    cylY(m, 'flange_v', [VX, VZ], 15, 10, 12, 'forging', { bottom: true });
    cylY(m, 'flange_h', [VX, VZ], 15, 12, 14, 'forging');
    boltCircle(m, 'stud', [VX, VZ], 14.1, 24, 14, 15.6, 0.9, 'forging');
    boltCircle(m, 'nut', [VX, VZ], 14.1, 24, 14, 14.9, 1.5, 'forging');
    // insulated top head in steps, lifting lugs, the head vent
    cylY(m, 'head_a', [VX, VZ], 13.4, 14, 17, 'rmi', { cap: 'bwr_reactor/head', seed: 13 });
    cylY(m, 'head_b', [VX, VZ], 11.6, 17, 20, 'rmi', { cap: 'bwr_reactor/head', seed: 17 });
    cylY(m, 'head_c', [VX, VZ], 9, 20, 22.5, 'rmi', { cap: 'bwr_reactor/head', seed: 19 });
    cylY(m, 'head_d', [VX, VZ], 5.6, 22.5, 24.2, 'rmi', { cap: 'bwr_reactor/head', seed: 23 });
    for (const [x, z] of [[0, 8], [16, 8], [8, 0], [8, 16]]) {
      const ax = x === 8 ? 'x' : 'z';
      m.box(`lug_${x}_${z}`, ax === 'z' ? [x - 0.6, 20, z - 2] : [x - 2, 20, z - 0.6], ax === 'z' ? [x + 0.6, 24, z + 2] : [x + 2, 24, z + 0.6], 'forging', { split: '' });
    }
    pipeV(m, 'vent', 8, 8, 1.1, 24.2, 28);
    pipeH(m, 'vent_run', 'x', [27, 8], 0.9, 8, 26);
    pipeV(m, 'vent_down', 26, 8, 0.9, 10, 27.9);
    m.box('vent_valve', [24.6, 18, 6.6], [27.4, 21, 9.4], 'gm', { split: '' });
    m.wheelY('vent_wheel', 26, 22.2, 8, 1.6, 'red');

    // four main steam lines leaving south, each with its isolation valve and air operator
    for (const x of [-1, 4, 12, 17]) {
      const zs = 8 + Math.sqrt(VR * VR - (x - VX) ** 2) - 0.6;
      m.box(`msl_nozzle_${x}`, [x - 2.2, -0.2, zs - 1], [x + 2.2, 4.2, zs + 1.6], 'forging', { split: '' });
      pipeH(m, `msl_${x}`, 'z', [x, 2], 1.8, zs + 1.6, 32);
      m.box(`msiv_body_${x}`, [x - 2.3, -0.3, 26], [x + 2.3, 4.3, 29.5], 'ci', { split: '' });
      m.box(`msiv_bonnet_${x}`, [x - 1.3, 4.3, 26.7], [x + 1.3, 6.5, 28.8], 'ci', { split: '' });
      m.box(`msiv_yoke_${x}`, [x - 0.3, 6.5, 27.4], [x + 0.3, 9, 28.1], 'bright', { split: '' });
      m.box(`msiv_actuator_${x}`, [x - 1.6, 9, 26.1], [x + 1.6, 12.6, 29.4], 'frame', { split: '' });
      m.decal(`msl_band_${x}`, [x - 1.9, 0.1, 30], [x + 1.9, 3.9, 31.5], 'pipe', 'up', 'p.band_steam', { hide: ['down'] });
    }
    // safety relief valves on the outer lines: body on a riser, spring bonnet, tailpipe down to the pool
    for (const [x, line] of [[-6, -1], [22, 17]]) {
      pipeH(m, `srv_branch_${x}`, 'x', [2, 25], 1.1, Math.min(x, line), Math.max(x, line));
      m.box(`srv_body_${x}`, [x - 1.8, 0, 23.2], [x + 1.8, 4, 26.8], 'gm', { split: '' });
      m.box(`srv_bonnet_${x}`, [x - 1, 4, 24], [x + 1, 11, 26], 'gm', { split: '' });
      m.box(`srv_cap_${x}`, [x - 0.6, 11, 24.4], [x + 0.6, 12.4, 25.6], 'bright', { split: '' });
      m.box(`srv_solenoid_${x}`, [x + 1, 6, 24.2], [x + 2.6, 8.4, 25.8], 'frame', { split: '' });
      m.decal(`srv_tag_${x}`, [x - 1, 8.6, 23.6], [x + 1, 9.6, 24], 'gm', 'north', 'p.valve_tag', { hide: ['south'] });
      pipeV(m, `srv_tail_${x}`, x, 25, 1.2, -16, 0);
    }
    // corner columns from the deck below, the stud tensioning platform at the flange
    for (const [x, z] of [[-16, -16], [30, -16], [-16, 30], [30, 30]]) m.box(`column_${x}_${z}`, [x, -16, z], [x + 2, 8.6, z + 2], 'frame');
    deck(m, 'platform', 10, [-7.5, 23.5], ['n', 'w', 'e']);
    return m;
  }

  const BUILDS = {
    bwr_reactor: { model: () => vessel(false) },
    bwr_reactor_lit: { model: () => vessel(true) },
    bwr_reactor_separators: { model: () => separators() },
  };

  window.BWR = {
    paint,
    BUILDS,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    // Whole reactor for inspection only (never exported): separators three blocks up.
    preview(root) {
      return PCART.realize(root, vessel(true).merge(separators(), 0, 48, 0, 'top_'), 'bwr_reactor_preview');
    },
  };
})();
