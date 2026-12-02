// Reactor island and fuel cycle pieces, hand-authored for Blockbench (replace the spec_plant.py,
// spec_fuelcycle.py and spec_oilgas.py placeholders): the PWR pressurizer (heaters off and on), the gas centrifuge
// and the low-temperature separation unit of the gas plant (warm and cold).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/reactor_island.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); RIS.paint('<repo>')
//   build + save each model in turn (RIS.build / RIS.save, ids in RIS.ids)
//
// Front to the north.
// pressurizer 1x1x1: the vessel in reflective metal insulation on its skirt, the spray line in at the head, the
//   three pilot-operated relief valves with the discharge line to the relief tank going east, the heater terminal
//   box at the foot with its contactor lamps (lit = heaters on, glow_ in pressurizer_lit). Relief steam leaves at
//   the head (PressurizerBlockEntity sends it at y 1.2 above the centre).
// gas_centrifuge 1x1x2 (y 0..32): the rotor casing of an aluminium-alloy tube on its motor housing and the
//   damper base, the top flange with the three UF6 lines (feed, product, tails) to the cascade headers.
// low_temperature_separator 3x3x3 (x, y, z -16..32): the gas/gas exchanger, the choke valve, the propane chiller
//   (kettle) and the three-phase low-temperature separator with its glycol boot, the inlet scrubber, on a skid
//   with the methanol injection pump. In the cold model the cold side (chiller, separator, cold piping) is under frost. Frost
//   particles at the chiller x 10, y -4, z -8; separator top at x -6, y 22, z 18.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const T = {};

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). Each material is the real part's:
  // stainless insulation cassettes on the hot pressurizer, an anodised alloy centrifuge tube, lagged UF6 lines in
  // yellow jackets, painted gas plant skid steel and vessels, and the hoarfrost that grows on the cold side.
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

  // Reflective metal insulation of the pressurizer: stainless cassettes 0.5 m by 0.25 m (two by four a tile), each
  // lapping over the one below and the one to its right, buckles on the horizontal joints staggered course by course,
  // oil-canned sheet, a straw heat tint from 345 C under the insulation coming through at the laps.
  T['reactor_island/rmi'] = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W);
    const dent = fbm(3602, W, W, [16, 8], [1, 0.4]), grain = aniso(3603, W, W, 1.2, 22), bandR = rng(3604), bands = Array.from({ length: 8 }, () => bandR() - 0.5), env = (x, y) => bands[(y >> 3) & 7] + 0.5, tint = fbm(3605, W, W, [32, 12], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ex = x % 32, ey = y % 16, e = Math.min(ex, ey);
      let h = Math.sin(Math.PI * ex / 32) * Math.sin(Math.PI * (y % 32) / 32) * 0.6 + (grain(x, y) - 0.5) * 0.12 + (15 - ey) * 0.03; // oil-can dome
      if (e < 3) { h = Math.max(h, 1 - (e === 0 ? 0.25 : 0) - (e === 2 ? 0.3 : 0)); K[y * W + x] = 1; }
      F.set(x, y, h);
    }
    for (let row = 0; row < 4; row++) {
      const bx = (row % 2 ? 46 : 14), by = row * 16;
      for (let y = by; y < by + 4; y++) for (let x = bx; x < bx + 5; x++) {
        const edge = x === bx || y === by || x === bx + 4 || y === by + 3;
        F.set(x, y, edge ? 2 : 2.5); K[y * W + x] = edge ? 2 : 3;
      }
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 3) return [130, 134, 138];
      if (k === 2) return [104, 108, 112];
      let c = shade([180, 184, 188], 1 + (env(x, y) - 0.5) * 0.16 + (grain(x, y) - 0.5) * 0.05);
      const t = tint(x, y) + (k === 1 ? 0.15 : 0);
      return t > 0.12 ? mix(c, [190, 172, 128], clamp((t - 0.12) * 2) * 0.3) : c;
    }, 0.7, { gloss: 0.35, cavity: 0.12 });
  };
  // Pressurizer head insulation from above: eight stainless gores lapped round a ring joint, domed a little each.
  T['reactor_island/rmi_top'] = () => {
    const W = 32, F = field(W, W), S = new Float32Array(W * W), K = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) / (2 * Math.PI) + 0.5, g = (a * 8) % 1;
      let h = (1 - d / 16) * 1.5 + Math.sin(Math.PI * g) * 0.4, s = 0;
      if (d > 9) s = clamp(1 - Math.min(g, 1 - g) / 8 * 2 * Math.PI * d / 1.5); // seam, anti-aliased over 1.5 px
      if (Math.abs(d - 9) < 1.3) s = Math.max(s, clamp(1 - (Math.abs(d - 9) - 0.3)));
      h += s * 0.6;
      if (d < 3) { h = 2.4; K[y * W + x] = 1; }
      F.set(x, y, h); S[y * W + x] = s;
    }
    return bake(F, (x, y) => K[y * W + x] ? [120, 124, 128] : shade([180, 184, 188], 1 + S[y * W + x] * 0.06), 0.8, { gloss: 0.3, cavity: 0.15 });
  };
  // Heater terminal box: a pressed steel enclosure in grey enamel, the door on its gasket with the hinge on the left,
  // an engraved label plate across the top, two rows of four contactor lamp sockets (dark here, the lit lenses are
  // separate elements), a cable gland at the foot; scuffed round the door handle.
  T['reactor_island/terminal'] = () => {
    const W = 64, F = field(W, W), Al = img(W, W), peel = fbm(3622, W, W, [3, 1.5], [1, 0.6]), scuff = blobs(W, W, 3623, 3, 2, 5, 0.9);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, 63 - x, 63 - y);
      let h = peel(x, y) * 0.02 + (e < 2 ? -0.6 : e < 3 ? 0.4 : 0.2), c = shade([150, 156, 150], 1 + peel(x, y) * 0.05);
      if (x >= 4 && x < 60 && y >= 4 && y < 16) { h = 0.8; c = [226, 222, 200]; if (x >= 8 && x < 48 && y >= 8 && y < 12 && (x % 5) !== 4) c = [60, 60, 58]; }
      for (const ly of [28, 44]) for (let k = 0; k < 4; k++) {
        const d = Math.hypot(x + 0.5 - (12 + k * 12), y + 0.5 - (ly + 4));
        if (d < 3.4) { h = 1.2 + Math.sqrt(1 - (d / 3.4) ** 2) * 0.6; c = d < 2.4 ? [42, 40, 40] : [120, 122, 124]; }
      }
      if (x >= 56 && x < 60 && y >= 28 && y < 40) { h = 1.6; c = [70, 72, 74]; }
      if (x === 2 && (y % 20 < 6)) { h = 1; c = [110, 112, 110]; }
      const s = scuff(x - 2, y + 4);
      if (s > 0.2 && x > 46) c = mix(c, [96, 96, 92], 0.4);
      F.set(x, y, h); put(Al, x, y, c);
    }
    return bake(F, (x, y) => PCART.get(Al, x, y), 0.6, { gloss: 0.15, cavity: 0.12 });
  };
  // Centrifuge casing: a drawn aluminium-alloy tube with a hard anodised finish, satin and a little warm, the
  // drawing lines running up the tube, fingerprints from assembly, a faint scratch.
  T['reactor_island/casing'] = () => {
    const W = 64, r = rng(3632), F = field(W, W), P = new Uint8Array(W * W);
    const draw = aniso(3633, W, W, 1.1, 40), env = aniso(3634, W, W, 10, 64), prints = blobs(W, W, 3635, 4, 1.5, 2.6, 0.7);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (draw(x, y) - 0.5) * 0.25 + (env(x, y) - 0.5) * 0.4);
    for (let k = 0; k < 3; k++) { // handling scratches: albedo only, long, faint, one direction
      const x = r() * W, y = r() * W, a = 1.35 + (r() - 0.5) * 0.2, len = 15 + r() * 25, bend = (r() - 0.5) * 0.01;
      for (let t = 0; t < len; t++) { const an = a + bend * t; P[wrap(y + Math.sin(an) * t, W) * W + wrap(x + Math.cos(an) * t, W)] = 1; }
    }
    return bake(F, (x, y) => {
      let c = shade([172, 175, 178], 1 + (env(x, y) - 0.5) * 0.14 + (draw(x, y) - 0.5) * 0.05);
      if (P[y * W + x]) c = shade(c, 1.05);
      const p = prints(x, y);
      return p > 0.1 ? mix(c, [150, 148, 142], 0.25) : c;
    }, 0.6, { gloss: 0.2 });
  };
  // UF6 process lines: traced and lagged, in yellow aluminium jackets (GOST 14202 gases) with overlapping
  // longitudinal seams and their screws, the paint dulled and dusty.
  T['reactor_island/uf6'] = () => {
    const W = 64, seams = [0, 22, 43], near = (x) => seams.find((s) => wrap(x - s, W) < 3);
    return coat(W, W, 3641, {
      base: [204, 170, 66], primer: [180, 182, 184], bare: [176, 178, 180], chips: [6, 0.6, 2], knocks: 1, rust: 0, grime: 0.4,
      grimeCol: [130, 118, 80], peel: 0.12,
      height: (x, y) => { const s = near(x); if (s == null) return 0; const e = wrap(x - s, W); return (e === 0 ? 0.3 : 0.8) + (e === 1 && y % 16 === 5 ? 0.7 : 0); },
      albedo: (c, x, y) => { const s = near(x); if (s == null) return c; const e = wrap(x - s, W); return e === 1 && y % 16 === 5 ? [150, 150, 146] : e === 0 ? shade(c, 0.8) : c; },
    });
  };
  // Skid steel painted light grey-green, gas plant practice: chips to rust, oily dirt and condensate drips.
  T['reactor_island/skid'] = () => coat(64, 64, 3651, {
    base: [124, 138, 128], primer: [120, 66, 48], chips: [12, 0.6, 3.4], knocks: 2, run: 16, rust: 0.55, grime: 0.5, grimeCol: [84, 82, 70],
    peel: 0.2, touch: 1, touchCol: [130, 146, 134],
  });
  // Vessel paint, grey enamel over plate: the girth weld across the middle shows under the paint as a low bead,
  // rust weeping from pinholes along it, the plate's waviness, a few chips.
  T['reactor_island/vessel'] = () => {
    const W = 64, bead = (y) => Math.abs(y - 30.5) < 1.6;
    const pin = runs(W, W, 3662, [[9, 32, 10, 0.4], [40, 32, 16, 0.5], [55, 32, 8, 0.3]]);
    return coat(W, W, 3661, {
      base: [150, 154, 156], primer: [120, 70, 52], chips: [7, 0.6, 2.6], knocks: 1, run: 12, rust: 0.5, grime: 0.3, grimeCol: [108, 106, 98],
      peel: 0.22, gloss: 0.08,
      height: (x, y) => (bead(y) ? 0.9 * (1 - ((y - 30.5) / 1.6) ** 2) + Math.sin(x * 1.6) * 0.1 : 0),
      albedo: (c, x, y) => { const p = pin(x, y); return p > 0.02 ? mix(c, [138, 82, 48], p * 0.6) : c; },
    });
  };
  // Hoarfrost on the cold side: a velvety crust of rime over the paint, thicker in drifts where the air flowed past
  // and built up in small nodules, needle crystals glinting on the nodules, thin and grey where the paint shows.
  function frost(W, seed, n, thick) {
    const L = PCART.relief.lumps(W, n, seed, 1.5, 3.2, 0.5), F = field(W, W), r = rng(seed + 1), spark = new Uint8Array(W * W);
    const drift = fbm(seed + 2, W, W, [W / 2, W / 4], [1, 0.6]), fur = fbm(seed + 3, W, W, [3, 1.5], [1, 0.7]);
    for (let k = 0; k < W * W / 40; k++) spark[Math.floor(r() * W) * W + Math.floor(r() * W)] = 1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, drift(x, y) * 1.2 + L(x, y).h * 0.25 + fur(x, y) * 0.3 + (thick ? thick(x, y) : 0));
    return bake(F, (x, y) => {
      const d = drift(x, y) + (thick ? thick(x, y) * 0.3 : 0), p = L(x, y);
      let c = mix([204, 212, 220], [240, 244, 248], clamp(0.55 + d * 1.6 + fur(x, y) * 0.3));
      if (d < -0.25) c = mix(c, [166, 172, 178], clamp((-0.25 - d) * 3) * 0.6);
      return spark[y * W + x] && p.crev < 0.4 && d > -0.1 ? [255, 255, 255] : c;
    }, 0.4, { cavity: 0.15 });
  }
  T['reactor_island/frost'] = () => frost(64, 3671, 110);
  // Hoarfrost on a dome top, from above: thickest on the crown where it is coldest and the air calm.
  T['reactor_island/frost_top'] = () => frost(32, 3681, 30, (x, y) => (1 - Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 16) * 0.6);
  // Vessel head from above: grey enamel over the dished plate, the knuckle weld ring, dust settled on the crown,
  // a couple of chips.
  T['reactor_island/vessel_top'] = () => {
    const W = 32, F = field(W, W), K = new Uint8Array(W * W), dust = fbm(3692, W, W, [8, 3], [1, 0.5]), chip = flakes(W, W, 3693, 3, 0.6, 1.4, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 16, y + 0.5 - 16) / 2;
      let h = (8 - d) * 0.3 - chip(x, y) * 0.4, k = 0;
      if (Math.abs(d - 6.6) < 0.5) { h += 0.5; k = 1; }
      if (d > 7) k = 2;
      F.set(x, y, h); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (chip(x, y) > 0.2) return [120, 74, 52];
      let c = k === 2 ? [126, 130, 132] : k === 1 ? [140, 144, 146] : [154, 158, 160];
      const ds = dust(x, y);
      return ds > 0 && k === 0 ? mix(c, [150, 144, 132], clamp(ds * 2) * 0.4) : c;
    }, 0.6, { gloss: 0.08, cavity: 0.15 });
  };

  const MAT = {
    rmi: { tex: 'reactor_island/rmi', P: 16 }, term: { tex: 'reactor_island/terminal', P: 16 }, cas: { tex: 'reactor_island/casing', P: 16 },
    uf6: { tex: 'reactor_island/uf6', P: 16 }, skid: { tex: 'reactor_island/skid', P: 16 }, ves: { tex: 'reactor_island/vessel', P: 16 },
    frost: { tex: 'reactor_island/frost', P: 16 }, con: { tex: 'candu_reactor/concrete', P: 32 }, yel: { tex: 'candu_reactor/yellow', P: 16 },
    ps: { tex: 'process_units/pipe_steam', P: 16 }, pg: { tex: 'process_units/pipe_gas', P: 16 },
  };
  const ATL = { pz: { tex: 'reactor_island/terminal', size: 16, rects: { box: [0, 0, 16, 16] } } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, ATL), { particle: particle || 'reactor_island/rmi' });

  // Upright cylinder over several blocks: prismY per block-high course, side texture rows matched to the course.
  function tower(m, name, c, r, y0, y1, mat, tex, cap) {
    let k = 0;
    for (let b = Math.floor(y0 / 16); b * 16 < y1; b++) {
      const lo = Math.max(y0, b * 16), hi = Math.min(y1, b * 16 + 16);
      if (hi <= lo) continue;
      const n0 = m.els.length;
      m.prismY(`${name}_c${k++}`, c, r, lo, hi, mat, { tex, seed: k * 3, cap: hi === y1 ? cap : undefined });
      for (const e of m.els.slice(n0)) for (const d of ['north', 'south', 'east', 'west']) {
        const f = e.face[d];
        if (f && f.uv) e.face[d] = { tex: f.tex, uv: [f.uv[0], f.uv[1] + 16 * b, f.uv[2], f.uv[3] + 16 * b] };
      }
    }
  }

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // ----------------------------------------------------------------- pressurizer
  function pressurizer(lit) {
    const m = mk();
    m.prismY('skirt', [8, 8], 4.6, 0, 2, 'ci');
    m.prismY('shell', [8, 8], 6, 2, 12, 'rmi', { tex: 'reactor_island/rmi' });
    m.prismY('head', [8, 8], 4.8, 12, 13.4, 'rmi', { cap: 'reactor_island/rmi_top' });
    m.prismY('spray_nozzle', [8, 8], 1.2, 13.4, 14.4, 'st');
    // spray line from the cold leg, down the west side
    m.box('spray_line', [0.6, 4, 7.4], [1.6, 15, 8.6], 'bright', { split: '' });
    m.box('spray_line_top', [1.6, 14, 7.4], [7, 15, 8.6], 'bright', { split: '' });
    m.box('spray_valve', [0, 9, 6.8], [2.2, 11, 9.2], 'green', { split: '' });
    // three relief valves on the head and their discharge header to the east
    for (const [k, z] of [[0, 5.4], [1, 8], [2, 10.6]]) {
      m.box(`relief_valve_${k}`, [10.6, 13.4, z - 0.8], [12.2, 15.4, z + 0.8], 'red', { split: '' });
      m.box(`relief_pilot_${k}`, [10.9, 15.4, z - 0.4], [11.9, 16, z + 0.4], 'st', { split: '' });
    }
    m.box('discharge', [12.2, 14, 4.6], [16, 15, 11.4], 'ps', { split: '' });
    // level instrument lines on the north side
    m.box('level_line_top', [11.4, 3, 1.4], [12, 12, 2], 'st', { split: '' });
    m.box('level_pot', [11, 6, 1], [12.4, 8.4, 2.4], 'st', { split: '' });
    // heater terminal box at the foot with its contactor lamps
    m.decal('heater_box', [3, 0, 0.6], [13, 3.4, 2.6], 'ci', 'north', 'pz.box', { split: '' });
    for (let k = 0; k < 4; k++) {
      const x = 4.5 + k * 2.2;
      m.box((lit ? 'glow_' : '') + `heater_lamp_${k}`, [x, 1, 0.3], [x + 0.9, 1.9, 0.6], lit ? 'red' : 'soot', { split: '' });
    }
    m.box('surge_line', [7.2, 0, 13.4], [8.8, 1.4, 16], 'bright', { split: '' });
    return m;
  }

  // ----------------------------------------------------------------- gas centrifuge
  function centrifuge() {
    const m = mk('reactor_island/casing');
    m.box('base', [2, 0, 2], [14, 1.4, 14], 'ci');
    for (const [x, z] of [[2.4, 2.4], [12, 2.4], [2.4, 12], [12, 12]]) m.box(`damper_${x}_${z}`, [x, 1.4, z], [x + 1.6, 2.4, z + 1.6], 'soot', { split: '' });
    m.prismY('motor', [8, 8], 4.6, 1.4, 5.4, 'green');
    m.prismY('casing_lo', [8, 8], 3.6, 5.4, 16, 'cas', { tex: 'reactor_island/casing' });
    tower(m, 'casing_hi', [8, 8], 3.6, 16, 29, 'cas', 'reactor_island/casing');
    for (const y of [5.4, 15.4, 28.4]) m.prismY(`band_${y}`, [8, 8], 3.9, y, y + 0.6, 'st');
    m.prismY('top_flange', [8, 8], 4.4, 29, 30, 'st');
    m.prismY('cap', [8, 8], 1.8, 30, 31.4, 'st', { cap: 'reactor_island/vessel_top' });
    // feed, product, tails lines from the top to the header pipes along the edges
    m.box('feed', [7.5, 30.4, 1], [8.5, 31.4, 6.2], 'uf6', { split: '' });
    m.box('product', [1, 30.4, 7.5], [6.2, 31.4, 8.5], 'uf6', { split: '' });
    m.box('tails', [9.8, 30.4, 7.5], [15, 31.4, 8.5], 'uf6', { split: '' });
    m.box('label', [6.4, 20, 4.3], [9.6, 22, 4.45], 'yel', { split: '' });
    return m;
  }

  // ----------------------------------------------------------------- low-temperature separation
  function lts(cold) {
    const m = mk('reactor_island/skid');
    const c = (warm) => cold ? 'frost' : warm;
    m.box('skid', [-16, -16, -16], [32, -14.6, 32], 'skid');
    m.box('skid_plate', [-16, -14.6, -16], [32, -14.4, 32], 'chequer', { split: 'xz' });
    // gas/gas exchanger: horizontal shell along x on two saddles, front
    m.prism('exchanger', 'x', [-9, -9], 3.4, -14, 8, 'ves', { ends: ['east', 'west'] });
    for (const x of [-11, 4]) m.box(`ex_saddle_${x}`, [x, -14.4, -12], [x + 2, -11, -6], 'skid', { split: '' });
    // choke (Joule-Thomson) valve with its diaphragm actuator on the cold line out of the exchanger
    m.box('choke_line', [8, -10, -10], [12, -8, -8], c('ves'), { split: '' });
    m.box('choke_body', [12, -11, -11], [15, -7, -7], c('ves'), { split: '' });
    m.box('choke_yoke', [13, -7, -9.6], [14, -4, -8.4], 'st', { split: '' });
    m.prismY('choke_actuator', [13.5, -9], 2.2, -4, -2.4, 'green');
    // propane chiller (kettle) east of the choke
    m.prism('chiller', 'x', [-6, -8], 4.2, 16, 30, c('ves'), { ends: ['east', 'west'] });
    m.prismY('chiller_dome', [23, -8], 2.2, -1.8, 1, c('ves'), { cap: cold ? 'reactor_island/frost_top' : 'reactor_island/vessel_top' });
    for (const x of [17, 27]) m.box(`ch_saddle_${x}`, [x, -14.4, -11], [x + 2, -10, -5], 'skid', { split: '' });
    // cold gas across to the separator
    m.box('cold_line_up', [27, -6, 0], [29, 6, 2], c('ves'), { split: 'y' });
    m.box('cold_line_over', [-6, 6, 0], [29, 8, 2], c('ves'), { split: 'x' });
    // three-phase low-temperature separator, back west, with its glycol boot and level glasses
    m.prismY('sep_skirt', [-6, 18], 4, -14.4, -10, 'skid');
    tower(m, 'separator', [-6, 18], 6, -10, 16, c('ves'), cold ? 'reactor_island/frost' : 'reactor_island/vessel');
    m.prismY('separator_head', [-6, 18], 4.6, 16, 18, c('ves'), { cap: cold ? 'reactor_island/frost_top' : 'reactor_island/vessel_top' });
    m.prismY('gas_outlet', [-6, 18], 1.2, 18, 22, 'st');
    m.box('inlet_nozzle', [-6.8, 5, 8], [-5.2, 8, 12.4], c('ves'), { split: '' });
    m.box('inlet_drop', [-6.8, 6, 2], [-5.2, 8, 8], c('ves'), { split: '' });
    m.box('level_glass', [0, -6, 17.2], [0.8, 6, 18.8], 'bright', { split: 'y' });
    m.box('glycol_boot', [-8, -14.4, 10], [-4, -10, 12], c('ves'), { split: '' });
    // methanol injection pump and its day tank, back east
    m.prismY('methanol_tank', [22, 20], 4, -14.4, 2, 'red', { cap: 'reactor_island/vessel_top' });
    m.box('injection_pump', [12, -14.4, 18], [17, -11, 23], 'green', { split: '' });
    m.box('injection_line', [13.6, -11, 13], [14.6, 6, 14], 'st', { split: 'y' });
    // inlet scrubber (free water and slugs out before the exchanger), east, and its line to the exchanger
    tower(m, 'scrubber', [22, 6], 3.6, -14.4, 18, 'ves', 'reactor_island/vessel', 'reactor_island/vessel_top');
    m.prismY('scrubber_outlet', [22, 6], 1, 18, 21, 'st');
    m.box('scrubber_line', [8, 19, 5.4], [22, 20.4, 6.6], 'pg', { split: 'x' });
    m.box('scrubber_drop', [8, -9, 5.4], [9.4, 20.4, 6.6], 'pg', { split: 'y' });
    m.box('scrubber_in', [8, -9.6, -8], [9.4, -8.4, 6.6], 'pg', { split: 'z' });
    // stair-ladder to the separator platform
    m.box('platform', [-14, 14, 8], [2, 14.5, 12], 'chequer', { split: 'x' });
    for (let y = -12; y < 14; y += 2) m.box(`rung_${y}`, [-14, y, 8], [-13.6, y + 0.4, 12], 'st', { split: '' });
    return m;
  }

  const BUILDS = {
    pressurizer: { model: () => pressurizer(false) },
    pressurizer_lit: { model: () => pressurizer(true) },
    gas_centrifuge: { model: centrifuge },
    low_temperature_separator: { model: () => lts(false) },
    low_temperature_separator_cold: { model: () => lts(true) },
  };
  const CAT = { pressurizer: 'core', pressurizer_lit: 'core', gas_centrifuge: 'enrichment', low_temperature_separator: 'gas_processing', low_temperature_separator_cold: 'gas_processing' };

  window.RIS = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, CAT[id], id, BUILDS[id].java),
    preview(root, id) { return PCART.realize(root, BUILDS[id].model(), id + '_preview'); },
  };
})();
