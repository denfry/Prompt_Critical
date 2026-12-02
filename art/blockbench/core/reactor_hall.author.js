// Reactor hall, radiation protection and radwaste, hand-authored for Blockbench (replaces the spec_*.py
// placeholders): graphite moderator block, fuel channel, control rod channel, irradiation channel (empty and
// loaded), startup source, control rod drive, zip rod winch, ECCS accumulator, spent fuel rack, RTG (active and
// depleted); decontamination shower, hand-and-foot monitor, lead block, ultrasonic bath; bitumeniser, cementation
// mixer, drum compactor; oxalate precipitator, shearing machine; HEPA filter housing.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/reactor_hall.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); RXH.paint('<repo>')
//   await RXH.exportAll('<repo>')
//
// Front to the north; all single blocks. The graphite stack blocks (moderator, fuel, control rod and
// irradiation channels) and the lead block are full cubes: faces on the block boundary cull against solid
// neighbours, and the channel heads stand on the top face, as on the top plate of a channel-type reactor.
(function () {
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const TEX = 'reactor/';
  const T = {};

  // ---------------------------------------------------------------- relief helpers (4 px per model unit)
  const idx = (W) => (x, y) => wrap(y, W) * W + wrap(x, W);
  // Value noise with its own cell size along x and y (brushing, streaks), tileable on a W x W tile.
  function vn2(seed, W, gx, gy) {
    const r = rng(seed), nx = Math.max(1, Math.round(W / gx)), ny = Math.max(1, Math.round(W / gy)), v = [];
    for (let i = 0; i < nx * ny; i++) v.push(r());
    const at = (i, j) => v[wrap(j, ny) * nx + wrap(i, nx)];
    return (x, y) => {
      const fx = x / W * nx, fy = y / W * ny, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
      return a + (b - a) * sy - 0.5;
    };
  }
  // Ragged blob (a dent, a stain, a scrape): fn(x, y, t) for every pixel inside, t = 1 at the centre, 0 at the rim.
  function blob(W, cx, cy, rad, r, fn, sx = 1) {
    const hs = [[2, 0.5], [3, 0.34], [4, 0.24], [5, 0.18], [7, 0.12]].map(([k, a]) => [k, (r() - 0.5) * a, r() * 6.28]);
    const t = sx === 1 ? r() * Math.PI : 0, ct = Math.cos(t), st = Math.sin(t), R = Math.ceil(rad * 1.7 * Math.max(sx, 1)) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = i * ct + j * st, v = -i * st + j * ct, a = Math.atan2(v, u), d = Math.hypot(u / sx, v);
      let rr = rad; for (const [k, am, ph] of hs) rr += rad * am * Math.sin(k * a + ph);
      if (d < rr) fn(wrap(cx + i, W), wrap(cy + j, W), 1 - d / rr);
    }
  }
  // A run (rust, grime) from (x, y) down the face, meandering, thinning and fading over len px.
  function run(W, x, y, len, wid, r, fn) {
    for (let t = 0; t < len; t++) {
      if (r() < 0.22) x += r() < 0.5 ? -0.5 : 0.5;
      const f = 1 - t / len, w = wid * (0.45 + 0.55 * f), n = Math.ceil(w);
      for (let i = -n; i <= n; i++) { const e = 1 - Math.abs(i) / (w + 0.5); if (e > 0) fn(wrap(x + i, W), wrap(y + t, W), e * f); }
    }
  }
  // Supersampled coverage of a shape (trefoils): the share of 4x4 sub-pixels inside.
  const cover = (x, y, inside) => { let n = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (inside(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) n++; return n / 16; };
  // Radiation trefoil (GOST 17925 proportions) of outer radius R about (cx, cy).
  const trefoil = (cx, cy, R) => (px, py) => {
    const dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy) / R, a = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 120;
    return d < 0.24 || (d > 0.36 && d < 1 && a > 30 && a < 90);
  };
  const FONT = {
    'Л': ['.11', '1.1', '1.1', '1.1', '1.1'], 'П': ['111', '1.1', '1.1', '1.1', '1.1'], 'Р': ['11.', '1.1', '11.', '1..', '1..'],
    'З': ['11.', '..1', '.1.', '..1', '11.'], 'Б': ['111', '1..', '11.', '1.1', '11.'], '0': ['111', '1.1', '1.1', '1.1', '111'],
    '1': ['.1.', '11.', '.1.', '.1.', '111'], '2': ['11.', '..1', '.1.', '1..', '111'], '4': ['1.1', '1.1', '111', '..1', '..1'],
    '-': ['...', '...', '111', '...', '...'], '.': ['...', '...', '...', '...', '.1.'], ' ': ['...', '...', '...', '...', '...'],
  };
  function letters(s, x0, y0, fn) {
    [...s].forEach((ch, k) => (FONT[ch] || FONT[' ']).forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') fn(x0 + k * 4 + i, y0 + j); })));
  }

  // Reactor graphite (GR-280 type), four machined blocks a face: each with its own tone, a small chamfer on every edge,
  // the arcs of the face mill, black graphite dust rubbed in where hands and slings held it, one corner chipped.
  // With bore = true the top face of a channel column: the bore through the middle, lined by the steel channel tube.
  function graphite(bore) {
    const W = 64, I = idx(W), r = rng(13101), H = field(W, W), tone = [], mill = [], D = new Float32Array(W * W);
    for (let k = 0; k < 4; k++) { tone.push(0.93 + r() * 0.12); mill.push([r() * 6.28, 30 + r() * 30, r() < 0.5]); }
    const fine = fbm(13102, W, W, [8, 3], [0.18, 0.1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const lx = (x + 16) % 32, ly = (y + 16) % 32, k = (((y + 16) % 64) >> 5) * 2 + (((x + 16) % 64) >> 5), [ph, R, vert] = mill[k];
      const e = Math.min(lx, 30 - lx, ly, 30 - ly);
      let h = Math.min(Math.max(e, -0.5), 1) * 0.5 + fine(x, y);
      const cx = vert ? 16 : -R + 16, cy = vert ? -R + 16 : 16;
      h += Math.sin(Math.hypot(lx - cx, ly - cy) * 2.6 + ph) * 0.07;
      if (lx === 31 || ly === 31) h = -1.6;
      H.set(x, y, h);
    }
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5 - y; x++) H.add(14 - x, 14 - y + 32, -0.8);
    for (let n = 0; n < 5; n++) blob(W, r() * W, r() * W, 2.5 + r() * 3, r, (x, y, t) => { const i = I(x, y); D[i] = Math.max(D[i], t); }, 0.6 + r());
    const c = 32;
    if (bore) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
      if (d < 11) H.set(x, y, -4 - (11 - d) * 0.1); else if (d < 14) H.set(x, y, 0.6 + (d < 12 ? 0.4 : 0));
    }
    return bake(H, (x, y) => {
      const i = I(x, y), lx = (x + 16) % 32, ly = (y + 16) % 32, k = (((y + 16) % 64) >> 5) * 2 + (((x + 16) % 64) >> 5);
      if (bore) { const d = Math.hypot(x + 0.5 - c, y + 0.5 - c); if (d < 11) return [22, 22, 24]; if (d < 14) return shade([148, 148, 144], 1 - (d - 11) * 0.03); }
      if (lx === 31 || ly === 31) return [26, 26, 28];
      let col = shade([62, 64, 68], tone[k]);
      if (D[i] > 0) col = mix(col, [36, 36, 38], D[i] * 0.45);
      return col;
    }, 0.5, { cavity: 0.16, gloss: 0.08 });
  }
  T.graphite = () => graphite(false);
  T.graphite_bore = () => graphite(true);
  // Lead shielding bricks (chevron-edged, 25 x 12.5 cm on the face) stacked dry in running bond: dull soft lead with hairline
  // joints and a 1 px battered edge, two bright scratches from handling, white carbonate bloom as a powdery tint along the
  // lower brick edges and the joints.
  T.lead = () => {
    const W = 64, I = idx(W), r = rng(13111), H = field(W, W), S = new Uint8Array(W * W);
    const cast = fbm(13112, W, W, [6, 3], [0.25, 0.12]), btone = Array.from({ length: 32 }, () => 0.93 + r() * 0.12), powder = fbm(13113, W, W, [3, 1.5], [1, 0.6]);
    const brick = (x, y) => { const k = y >> 3, off = (k & 1) * 8; return { lx: wrap(x + off, 16), ly: y & 7, id: k * 4 + (wrap(x + off, W) >> 4) }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = brick(x, y), e = Math.min(b.lx, 14 - b.lx, b.ly, 6 - b.ly);
      H.set(x, y, b.lx === 15 || b.ly === 7 ? -0.8 : Math.min(Math.max(e, 0), 1) * 0.3 + cast(x, y));
    }
    for (let n = 0; n < 9; n++) blob(W, r() * W, r() * W, 0.8 + r() * 1.4, r, (x, y, t) => H.add(x, y, -0.7 * t));
    for (let n = 0; n < 2; n++) {
      const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 1.2, len = 4 + r() * 9;
      for (let t = 0; t < len; t++) { const x = x0 + t * Math.cos(a), y = y0 + t * Math.sin(a); S[I(x, y)] = 1; H.add(x, y, -0.3); }
    }
    return bake(H, (x, y) => {
      const i = I(x, y), b = brick(x, y);
      if (b.lx === 15 || b.ly === 7) return [92, 94, 98];
      let c = shade([112, 114, 118], btone[b.id]);
      const edge = (b.ly >= 5 ? 0.12 : 0) + (b.ly === 6 ? 0.1 : 0) + (b.lx >= 13 ? 0.08 : 0);
      if (edge > 0) c = mix(c, [158, 160, 158], Math.min(0.3, edge * (0.6 + powder(x, y) * 0.8)));
      if (S[i]) c = mix(c, [168, 172, 178], 0.35);
      return c;
    }, 0.5, { cavity: 0.18 });
  };
  // Hand-and-foot monitor front (fixed UV, 64 px): cream enamel panel, the two hand slots with their dark detector
  // pockets and the grime of hands round them, the count display, the steel kick plate scuffed by boots, a trefoil
  // sticker.
  T.hfm = () => {
    const W = 64, I = idx(W), r = rng(13121), H = field(W, W), K = new Uint8Array(W * W), G = new Float32Array(W * W), emit = new Array(W * W).fill(null);
    const peel = fbm(13122, W, W, [3, 1.5], [0.12, 0.08]), tone = fbm(13123, W, W, [24, 8], [0.03, 0.015]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = peel(x, y);
      if (x < 2 || y < 2 || x > 61 || y > 61) h += 0.8;
      H.set(x, y, h);
    }
    for (const sx of [8, 40]) {
      for (let y = 12; y < 20; y++) for (let x = sx; x < sx + 16; x++) { H.set(x, y, -3); K[I(x, y)] = 1; }
      for (let y = 9; y < 24; y++) for (let x = sx - 4; x < sx + 20; x++) {
        const dx = Math.max(sx - x, 0, x - sx - 15), dy = Math.max(12 - y, 0, y - 19), d = Math.hypot(dx, dy);
        if (d > 0 && d < 4) G[I(x, y)] = Math.max(G[I(x, y)], (1 - d / 4) * (0.5 + 0.5 * (y > 16 ? 1 : 0.5)));
      }
    }
    letters('Л', 14, 22, (x, y) => { K[I(x, y)] = 5; });
    letters('П', 46, 22, (x, y) => { K[I(x, y)] = 5; });
    for (let y = 27; y < 39; y++) for (let x = 19; x < 45; x++) {
      const rim = y === 27 || y === 38 || x === 19 || x === 44;
      H.set(x, y, rim ? 0.6 : -0.8); K[I(x, y)] = rim ? 2 : 3;
    }
    letters('0.12', 24, 30, (x, y) => { K[I(x, y)] = 4; emit[I(x, y)] = [120, 240, 140]; });
    for (let y = 48; y < 58; y++) for (let x = 8; x < 56; x++) { H.set(x, y, 0.5 + (y === 48 || y === 57 || x === 8 || x === 55 ? 0.3 : 0)); K[I(x, y)] = 6; }
    for (const [x, y] of [[10, 50], [53, 50], [10, 55], [53, 55]]) { H.add(x, y, 0.8); K[I(x, y)] = 7; }
    const scuff = []; for (let n = 0; n < 6; n++) scuff.push([10 + r() * 44, 49 + r() * 7, 2 + r() * 5]);
    for (let y = 6; y < 14; y++) for (let x = 28; x < 36; x++) {
      const k = cover(x, y, trefoil(32, 10, 3.4)), edge = x === 28 || y === 6 || x === 35 || y === 13;
      K[I(x, y)] = 8; G[I(x, y)] = edge ? 1 : k;
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([212, 211, 202], 1 + tone(x, y));
      switch (K[i]) {
        case 1: return [34, 34, 38];
        case 2: return [70, 72, 70];
        case 3: return [18, 30, 22];
        case 4: return [120, 240, 140];
        case 5: return [70, 70, 70];
        case 6: {
          let k = shade([92, 92, 96], 1 + tone(x, y) * 2);
          for (const [sx, sy, L] of scuff) { const dx = x - sx, dy = y - sy; if (dx > 0 && dx < L && Math.abs(dy) < 0.8) k = mix(k, [40, 40, 42], 0.5 * Math.sin(Math.PI * dx / L)); }
          return k;
        }
        case 7: return [150, 150, 146];
        case 8: return mix([226, 188, 36], [30, 30, 28], G[i]);
        default: break;
      }
      if (G[i] > 0) c = mix(c, [150, 146, 134], G[i] * 0.45);
      if (y > 58) c = mix(c, [168, 164, 150], (y - 58) / 6 * 0.5);
      return c;
    }, 0.5, { cavity: 0.14, emit: (x, y) => emit[I(x, y)] });
  };
  // RTG radiator fins: smooth steel plate with faint rolling streaks along the fin, the radial heat gradient of the source
  // in the middle, a fine oxide mottle and a few small flake edges.
  const finRelief = (seed, W, flakes) => {
    const H = field(W, W), I = idx(W), streak = vn2(seed, W, 20, 48), r = rng(seed + 5), F = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, streak(x, y) * 0.2);
    for (let n = 0; n < flakes; n++) blob(W, r() * W, r() * W, 0.9 + r() * 0.7, r, (x, y, t) => { H.add(x, y, t < 0.35 ? 0.15 : -0.1); F[I(x, y)] = t < 0.35 ? 1 : 0; });
    return { H, I, F };
  };
  T.rtg_hot = () => {
    const W = 64, { H, I, F } = finRelief(13132, W, 8), mott = fbm(13134, W, W, [4, 3], [0.08, 0.06]), flick = fbm(13135, W, W, [16, 6], [1, 0.5]);
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32, heat = Math.max(0, Math.min(1, 1.05 - d * 0.75 + flick(x, y) * 0.35));
      let col = shade(mix([84, 26, 16], [198, 80, 34], heat), 1 + mott(x, y));
      if (F[I(x, y)]) col = shade(col, 1.12);
      return col;
    }, 0.3, { cavity: 0.1 });
  };
  // The same fins on a spent source, cold: grey steel, soft concentric temper bands (straw, brown, purple, blue towards the
  // middle) left by years of heat, rust bleeding down, dust.
  T.rtg_cold = () => {
    const W = 64, { H, I, F } = finRelief(13142, W, 6), r = rng(13141), R = new Float32Array(W * W), dust = fbm(13143, W, W, [16, 6], [1, 0.5]);
    for (let n = 0; n < 5; n++) run(W, r() * W, r() * W, 8 + r() * 16, 0.6 + r() * 0.6, r, (x, y, e) => { const i = I(x, y); R[i] = Math.max(R[i], e); });
    const stops = [[0.8, [84, 86, 90]], [0.6, [150, 128, 84]], [0.46, [120, 84, 56]], [0.32, [96, 76, 110]], [0.16, [74, 92, 130]]];
    const temper = (d) => {
      if (d >= stops[0][0]) return stops[0][1];
      for (let k = 1; k < stops.length; k++) if (d >= stops[k][0]) return mix(stops[k][1], stops[k - 1][1], (d - stops[k][0]) / (stops[k - 1][0] - stops[k][0]));
      return stops[stops.length - 1][1];
    };
    return bake(H, (x, y) => {
      const i = I(x, y), d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
      let col = mix([84, 86, 90], temper(d), 0.5);
      if (F[i]) col = shade(col, 1.08);
      if (R[i] > 0) col = mix(col, [118, 72, 44], R[i] * 0.5);
      return mix(col, [120, 116, 106], smooth(0.2, 0.6, dust(x, y)) * 0.25);
    }, 0.5, { cavity: 0.16 });
  };
  // Bitumen compound set in the drum: glossy black skin with one or two broad flow folds where it cooled, gas bubbles burst
  // to craters, irregular grains of the radwaste salts caught pale in it.
  T.bitumen = () => {
    const W = 64, I = idx(W), r = rng(13151), H = field(W, W), wr = vn2(13152, W, 24, 24), wr2 = fbm(13153, W, W, [16, 6], [1, 0.5]), S = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.pow(Math.max(0, 1 - Math.abs(wr(x + wr2(x, y) * 3, y + wr2(y, x) * 3) * 2)), 2) * 1.0 + wr2(x, y) * 0.6);
    for (let n = 0; n < 6; n++) {
      const cx = r() * W, cy = r() * W, rad = 1 + r() * 1.6;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const d = Math.hypot(i, j); if (d < rad + 1) H.add(cx + i, cy + j, d < rad ? -0.9 * (1 - d / rad) - 0.3 : 0.5); }
    }
    for (let n = 0; n < 10; n++) S.push({ x: r() * W, y: r() * W, rx: 0.7 + r() * 1.1, ry: 0.5 + r() * 0.7, a: r() * Math.PI });
    const G = new Float32Array(W * W);
    for (const g of S) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const px = Math.floor(g.x) + i, py = Math.floor(g.y) + j, ca = Math.cos(g.a), sa = Math.sin(g.a);
      const cv = cover(px, py, (u, v) => { const dx = u - g.x, dy = v - g.y, p = dx * ca + dy * sa, q = -dx * sa + dy * ca; return (p / g.rx) ** 2 + (q / g.ry) ** 2 < 1; });
      if (cv > 0) { const ii = I(px, py); G[ii] = Math.max(G[ii], cv); H.add(px, py, 0.1 * cv); }
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = [24, 22, 20];
      if (G[i] > 0) c = mix(c, [128, 124, 114], G[i] * 0.5);
      return c;
    }, 0.6, { cavity: 0.1, gloss: 0.35 });
  };
  // Radwaste drum, 200 l, in yellow: two rolling hoops swaged into the sheet, the trefoil sprayed through a stencil,
  // scrapes along the hoops from rolling it, rust in the scrapes, a dent, grime run down from the lid.
  T.drum = () => {
    const W = 64, I = idx(W), r = rng(13161), H = field(W, W), K = new Float32Array(W * W), Rr = new Float32Array(W * W), G = new Float32Array(W * W);
    const wave = fbm(13162, W, W, [32, 16], [0.6, 0.3]), mott = fbm(13163, W, W, [24, 8], [0.05, 0.025]);
    const hoop = (y) => { for (const c of [12.5, 50.5]) { const d = Math.abs(y + 0.5 - c - 0.5); if (d < 2.5) return Math.cos(Math.PI * d / 5) * 1.6; } return 0; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) + hoop(y));
    for (let n = 0; n < 5; n++) {
      const cx = r() * W, cy = [12, 51, r() * W][n % 3] + (r() - 0.5) * 3;
      blob(W, cx, cy, 1 + r() * 1.4, r, (x, y, t) => { const i = I(x, y); K[i] = Math.max(K[i], t); H.add(x, y, -0.3); }, 3 + r() * 2);
      if (r() < 0.7) run(W, cx, cy + 1.5, 5 + r() * 12, 0.6, r, (x, y, e) => { const i = I(x, y); Rr[i] = Math.max(Rr[i], e); });
    }
    for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const d = Math.hypot(i, j); if (d < 5) H.add(46 + i, 32 + j, -(1 + Math.cos(Math.PI * d / 5)) * 0.4); }
    for (let n = 0; n < 4; n++) run(W, r() * W, 0, 10 + r() * 14, 1 + r(), r, (x, y, e) => { const i = I(x, y); G[i] = Math.max(G[i], e); });
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([212, 178, 42], 1 + mott(x, y));
      if (G[i] > 0) c = mix(c, [150, 128, 70], G[i] * 0.35);
      const tf = cover(x, y, trefoil(32, 32, 8.6));
      if (tf > 0) c = mix(c, [30, 28, 24], tf * 0.94);
      if (K[i] > 0.25) c = mix(c, [112, 108, 100], Math.min(1, (K[i] - 0.25) * 2));
      if (Rr[i] > 0) c = mix(c, [122, 74, 40], Rr[i] * 0.5);
      return c;
    }, 0.5, { cavity: 0.14 });
  };
  // Lead glass of a hot-cell window, half a metre thick: yellow-brown and deepening downwards, a hall light fitting caught
  // as a soft horizontal rectangle near the top with the faint edge of its frame, a dust film and finger smudges on it.
  T.lead_glass = () => {
    const W = 64, im = img(W, W), smudge = fbm(13171, W, W, [12, 5], [1, 0.5]), dust = fbm(13172, W, W, [6, 3], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = 0.5 - 0.5 * Math.cos(2 * Math.PI * (y - 8) / W);
      let c = mix([156, 146, 74], [64, 60, 28], t);
      const inX = smooth(9, 12, x) * (1 - smooth(52, 55, x)), inY = smooth(7, 9, y) * (1 - smooth(14, 16, y));
      c = mix(c, [236, 232, 200], inX * inY * 0.18);
      if ((y === 7 || y === 16) && x > 9 && x < 55) c = mix(c, [236, 232, 200], 0.06);
      c = mix(c, [170, 164, 140], smooth(0.2, 0.5, smudge(x, y)) * 0.18 + smooth(0.3, 0.6, dust(x, y)) * 0.08);
      put(im, x, y, c);
    }
    return im;
  };
  // Mini-pleat HEPA pack (P = 8, 32 px): white glass-fibre paper folded in fine V pleats (2 px, the finest the grid
  // allows), faint threads of hot-melt glue across them, grey dust drawn in where the air went through fastest.
  T.hepa = () => {
    const W = 32, I = idx(W), H = field(W, W), dust = fbm(13181, W, W, [16, 8], [1, 0.5]), wob = vn2(13182, W, 32, 8);
    const bead = (x, y) => { const v = y - Math.sin(2 * Math.PI * x / W) * 0.6, P = W / 5; return ((v % P) + P) % P < 1 ? 1 : 0; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const xx = x + wob(x, y) * 0.15, p = Math.abs((((xx % 2) + 2) % 2) - 1);
      H.set(x, y, p * 0.32 + bead(x, y) * 0.1);
    }
    return bake(H, (x, y) => {
      let c = [244, 242, 234];
      if (bead(x, y)) c = mix(c, [214, 206, 176], 0.12);
      return mix(c, [150, 148, 140], smooth(0.05, 0.5, dust(x, y)) * 0.18);
    }, 0.45, { cavity: 0.14 });
  };
  // Spent-fuel rack cell walls (P = 8, 32 px): brushed stainless wrappers spot-welded over the borated-aluminium
  // absorber sheets, one pocket per 25 cm cell, a faint straw heat tint round each weld, a faint crud film.
  T.rack = () => {
    const W = 32, I = idx(W), H = field(W, W), brush = vn2(13191, W, 1, 16), crud = fbm(13192, W, W, [16, 6], [1, 0.5]), welds = [];
    for (const x of [1, 14, 17, 30]) for (let k = 0; k < 6; k++) welds.push([x + 0.5, Math.round(k * W / 6 + 2) + 0.5]);
    const pocket = (x) => (x >= 3 && x <= 12) || (x >= 19 && x <= 28);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, brush(x, y) * 0.25 + (pocket(x) ? 0.8 : (x === 2 || x === 13 || x === 18 || x === 29) ? 0.4 : 0));
    for (const [wx, wy] of welds) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const d = Math.hypot(i, j); if (d < 1) H.add(wx - 0.5 + i, wy - 0.5 + j, -0.3); }
    return bake(H, (x, y) => {
      let c = shade([160, 164, 168], 1 + brush(x, y) * 0.12);
      for (const [wx, wy] of welds) {
        const d = Math.hypot(x + 0.5 - wx, wrap(y + 0.5 - wy + 16, W) - 16);
        if (d < 1.2) { c = shade(c, 0.9); break; }
        if (d < 2.2) { c = mix(c, [190, 170, 120], 0.12); break; }
      }
      return mix(c, [150, 132, 104], smooth(0.2, 0.6, crud(x, y)) * 0.18);
    }, 0.5, { cavity: 0.14 });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    gph: { tex: TEX + 'graphite', P: 16 }, bore: { tex: TEX + 'graphite_bore', P: 16 }, lead: { tex: TEX + 'lead', P: 16 },
    rtgh: { tex: TEX + 'rtg_hot', P: 16 }, rtgc: { tex: TEX + 'rtg_cold', P: 16 }, bit: { tex: TEX + 'bitumen', P: 16 },
    drum: { tex: TEX + 'drum', P: 16 }, lglass: { tex: TEX + 'lead_glass', P: 16 }, hepa: { tex: TEX + 'hepa', P: 8 },
    rack: { tex: TEX + 'rack', P: 8 },
    ss: { tex: 'electronics/ss', P: 16 }, glass: { tex: 'electronics/glass', P: 16 }, en: { tex: 'switchgear_cell/enamel', P: 16 },
    gal: { tex: 'disconnector/galvanised', P: 16 }, rope: { tex: 'oil/rope', P: 8 }, mon: { tex: 'fuel/monel', P: 16 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_a: { tex: 'grid_lines/lamp_amber', P: 16 }, l_r: { tex: 'grid_lines/lamp_red', P: 16 },
    l_off: { tex: 'grid_lines/lamp_off', P: 16 }, scr: { tex: 'electronics/screen', P: 16 }, grat: { tex: 'steelmaking/grating', P: 8 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });
  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }
  const B = (m, n, f, t, mat, o) => m.box(n, f, t, mat, Object.assign({ split: '' }, o || {}));
  const oct = (m, n, x, z, r, y0, y1, mat) => {
    const h = r * Math.tan(Math.PI / 8);
    B(m, `${n}_a`, [x - r, y0, z - h], [x + r, y1, z + h], mat);
    B(m, `${n}_b`, [x - h, y0 + 0.01, z - r], [x + h, y1 - 0.01, z + r], mat);
    for (const [k, a, d] of [['c', 45, 0.02], ['d', -45, 0.03]]) B(m, `${n}_${k}`, [x - r, y0 + d, z - h], [x + r, y1 - d, z + h], mat, { rot: { axis: 'y', angle: a, origin: [x, 8, z] } });
  };

  // ---------------------------------------------------------------- graphite stack
  function moderator() {
    const m = mk(TEX + 'graphite');
    B(m, 'block', [0, 0, 0], [16, 16, 16], 'gph');
    return Object.assign(m, { cull: true });
  }
  // A channel block: graphite with the bore on top under the channel head (plug in the colour of the channel kind).
  function channel(kind, loaded) {
    const m = mk(TEX + 'graphite');
    B(m, 'block', [0, 0, 0], [16, 16, 16], 'gph', { face: { up: 'bore' } });
    if (kind === 'fuel') {
      oct(m, 'head', 8, 8, 3, 16, 16.5, 'st');
      oct(m, 'plug', 8, 8, 2, 16.5, 16.8, 'gal');
      B(m, 'tag', [7, 16.8, 7.6], [9, 16.9, 8.4], 'green');
    } else if (kind === 'rod') {
      oct(m, 'head', 8, 8, 3, 16, 16.6, 'st');
      oct(m, 'servo', 8, 8, 1.8, 16.6, 17.6, 'yel');
      B(m, 'band', [6.2, 17, 6.2], [9.8, 17.3, 9.8], 'haz');
    } else {
      oct(m, 'head', 8, 8, 3, 16, 16.6, 'ss');
      oct(m, 'capsule_cap', 8, 8, 2, 16.6, 17.2, 'yel');
      B(m, (loaded ? 'glow_' : '') + 'lamp', [10.4, 16, 10.4], [11.6, 17, 11.6], loaded ? 'l_a' : 'l_off');
      if (loaded) oct(m, 'capsule', 8, 8, 1.2, 17.2, 18, 'ss');
    }
    return Object.assign(m, { cull: true });
  }
  // Startup source: a stainless rod assembly in its holder with a hazard band and a lifting eye.
  function startupSource() {
    const m = mk('electronics/ss');
    oct(m, 'holder', 8, 8, 4.4, 0, 2, 'st');
    oct(m, 'rod', 8, 8, 2, 2, 14, 'ss');
    B(m, 'band', [5.9, 9, 5.9], [10.1, 10.6, 10.1], 'haz');
    B(m, 'eye', [7.4, 14, 6.6], [8.6, 16, 9.4], 'st');
    return m;
  }
  // Control rod drive: the servo housing in machine grey on its flange, the motor and gear head, the position
  // indicator column, the cable gland.
  function rodDrive() {
    const m = mk('plant/structure');
    oct(m, 'flange', 8, 8, 6, 0, 1.6, 'st');
    oct(m, 'housing', 8, 8, 4.4, 1.6, 11, 'frame');
    B(m, 'gear_head', [3.6, 11, 3.6], [12.4, 13, 12.4], 'ci');
    B(m, 'motor', [5, 13, 5], [11, 16, 11], 'blue');
    B(m, 'indicator', [12.4, 3, 6.6], [14, 11, 9.4], 'en');
    for (let i = 0; i < 4; i++) B(m, `led_${i}`, [14, 4 + i * 1.8, 7.4], [14.2, 5 + i * 1.8, 8.6], i === 0 ? 'l_g' : 'l_off');
    B(m, 'band', [3.4, 9, 3.4], [12.6, 9.6, 12.6], 'haz');
    B(m, 'gland', [7.2, 14, 1.6], [8.8, 15.4, 5], 'rubber');
    return m;
  }
  // Zip rod winch: a base frame with the cable drum, the brake and the release solenoid, the rope going down.
  function zipWinch() {
    const m = mk('plant/structure');
    B(m, 'base', [0, 0, 1], [16, 1.6, 15], 'frame');
    for (const x of [1, 13]) B(m, `cheek_${x}`, [x, 1.6, 3], [x + 2, 12, 13], 'frame');
    m.prism('drum', 'x', [7.4, 8], 3.6, 3, 13, 'rope', { split: '', ends: [] });
    m.prism('brake', 'x', [7.4, 8], 4.2, 13, 14, 'ci', { split: '', ends: ['east'] });
    B(m, 'solenoid', [14, 4, 2], [16.4, 9, 6], 'yel');
    B(m, 'haz_bar', [1, 12, 2.6], [15, 13, 3.4], 'haz');
    B(m, 'rope_down', [7.6, 0, 3.8], [8.4, 3.8, 4.6], 'st');
    return m;
  }
  // ECCS hydro-accumulator: a tall vessel on a skirt, the nitrogen line on top, the check valve and the
  // discharge line, the level gauge.
  function accumulator() {
    const m = mk('plant/light');
    oct(m, 'skirt', 8, 8, 5, 0, 2, 'frame');
    m.prismY('vessel', [8, 8], 6, 2, 14, 'light', {});
    m.prismY('head', [8, 8], 4, 14, 16, 'light', { ends: ['up'] });
    B(m, 'n2_line', [7.4, 15.4, 2], [8.6, 16, 7.4], 'yel');
    B(m, 'discharge', [12.6, 2, 7], [16, 3.6, 9], 'st');
    B(m, 'check_valve', [13.4, 1.4, 6.2], [15, 4.4, 9.8], 'red');
    B(m, 'level', [2, 4, 1.6], [3, 13, 2.2], 'glass');
    return m;
  }
  // Spent fuel pool rack, open top: a lattice of square stainless cells on feet.
  function fuelRack() {
    const m = mk(TEX + 'rack');
    B(m, 'base_plate', [0, 0, 0], [16, 1, 16], 'ss');
    for (const v of [0, 4, 8, 12]) {
      B(m, `wall_x_${v}`, [0, 1, v], [16, 16, v + 0.4], 'rack', { split: '' });
      B(m, `wall_z_${v}`, [v, 1, 0.4], [v + 0.4, 16, 16], 'rack', { split: '' });
    }
    B(m, 'wall_x_16', [0, 1, 15.6], [16, 16, 16], 'rack');
    B(m, 'wall_z_16', [15.6, 1, 0.4], [16, 16, 15.6], 'rack');
    return m;
  }
  // RTG: a finned cylindrical radiator round the heat source (fins glowing dull red when fresh), the converter
  // caps and the trefoil band, the mounting base.
  function rtg(hot) {
    const m = mk('plant/structure');
    B(m, 'base', [1, 0, 1], [15, 1.6, 15], 'frame');
    oct(m, 'body', 8, 8, 3.6, 1.6, 13.4, 'frame');
    for (const [n, a] of [['x', 0], ['z', 90], ['d1', 45], ['d2', -45]]) {
      const rot = a === 0 || a === 90 ? undefined : { axis: 'y', angle: a, origin: [8, 8, 8] };
      if (a === 90) B(m, `fin_${n}`, [7.6, 2.6, 1.4], [8.4, 12.4, 14.6], hot ? 'rtgh' : 'rtgc');
      else B(m, `fin_${n}`, [1.4, 2.6, 7.6], [14.6, 12.4, 8.4], hot ? 'rtgh' : 'rtgc', { rot });
    }
    oct(m, 'cap', 8, 8, 2.6, 13.4, 15, 'frame');
    B(m, 'band', [4.2, 7, 4.2], [11.8, 8, 11.8], 'yel');
    if (hot) B(m, 'glow_core', [6.6, 15, 6.6], [9.4, 15.1, 9.4], 'rtgh');
    return m;
  }

  // ---------------------------------------------------------------- radiation protection
  function deconShower() {
    const m = mk('plant/acid_tile');
    B(m, 'panel', [0, 0, 14], [16, 16, 16], 'tile');
    B(m, 'pipe', [7.4, 4, 13], [8.6, 15, 14], 'st');
    B(m, 'arm', [7.4, 14, 9], [8.6, 15, 14], 'st');
    oct(m, 'head', 8, 10, 1.8, 13, 14, 'st');
    B(m, 'eyewash', [5, 8, 12], [11, 9, 14], 'green');
    B(m, 'pull_rod', [10, 9, 10.6], [10.4, 14, 11], 'st');
    B(m, 'pull_handle', [9.4, 8.4, 10], [11, 9, 11.6], 'red');
    B(m, 'drain', [3, 0, 7], [13, 0.2, 14], 'grat');
    B(m, 'sign', [2, 12, 13.9], [5, 15, 14], 'green');
    return m;
  }
  function handFoot() {
    const m = mk('switchgear_cell/enamel');
    B(m, 'base', [1, 0, 2], [15, 2, 16], 'en');
    B(m, 'foot_plate', [3, 2, 3], [13, 2.4, 11], 'ss');
    B(m, 'column', [2, 2, 11], [14, 16, 16], 'en', { face: { north: { tex: TEX + 'hfm', uv: [0, 0, 16, 16] } } });
    for (const x of [3, 10]) B(m, `hand_${x}`, [x, 11, 8], [x + 3, 13, 11], 'en');
    B(m, 'glow_ready', [7, 15, 10.8], [9, 15.6, 11], 'l_g');
    return m;
  }
  function leadBlock() {
    const m = mk(TEX + 'lead');
    B(m, 'block', [0, 0, 0], [16, 16, 16], 'lead');
    return Object.assign(m, { cull: true });
  }
  function ultrasonic() {
    const m = mk('electronics/ss');
    B(m, 'cabinet', [0.6, 0, 1], [15.4, 10, 15.4], 'ss');
    B(m, 'tank_rim', [1.6, 10, 3], [14.4, 10.6, 14.4], 'ss');
    B(m, 'liquid', [2.4, 10.1, 3.8], [13.6, 10.3, 13.6], 'glass');
    B(m, 'basket', [4, 10.3, 5.6], [12, 12, 12], 'gal', { hide: ['up'] });
    B(m, 'panel', [2, 2, 0.6], [14, 8, 1], 'en');
    B(m, 'glow_display', [3, 5, 0.4], [7, 7, 0.6], 'scr');
    B(m, 'knob', [9, 4, 0.2], [10.4, 5.4, 0.6], 'rubber');
    B(m, 'lid', [1.6, 10.6, 14], [14.4, 14, 14.6], 'ss');
    return m;
  }

  // ---------------------------------------------------------------- radwaste and radiochemistry
  function bitumeniser() {
    const m = mk('electronics/ss');
    B(m, 'stand', [0.4, 0, 2.6], [15.6, 2, 13.4], 'frame');
    m.prism('evaporator', 'x', [9, 8], 4, 1, 13, 'ss', { split: '', ends: ['west'] });
    B(m, 'jacket', [3, 4.6, 3.6], [11, 13.4, 12.4], 'p_steam');
    B(m, 'motor', [13, 5, 4.6], [16, 13, 11.4], 'blue');
    B(m, 'drum', [1, 0, 3], [6, 6, 8], 'drum');
    B(m, 'drum_fill', [1.4, 6, 3.4], [5.6, 6.1, 7.6], 'bit');
    B(m, 'chute', [2.6, 6, 4.6], [4.4, 9, 6.4], 'st');
    B(m, 'vapour', [7.4, 13, 7.4], [8.6, 14, 8.6], 'p_steam');
    return m;
  }
  function cementer() {
    const m = mk('plant/concrete');
    B(m, 'frame', [0, 0, 0], [16, 1, 16], 'frame');
    for (const [x, z] of [[0.6, 0.6], [14.4, 0.6], [0.6, 14.4], [14.4, 14.4]]) B(m, `post_${x}_${z}`, [x, 1, z], [x + 1, 16, z + 1], 'frame');
    B(m, 'drum', [4, 1, 4], [12, 11, 12], 'drum');
    B(m, 'mixer_head', [5, 11, 5], [11, 13, 11], 'ci');
    B(m, 'motor', [6.4, 13, 6.4], [9.6, 16, 9.6], 'blue');
    B(m, 'hopper', [11, 12, 1.6], [15, 16, 5.6], 'conc');
    B(m, 'cement_chute', [10, 11, 3], [11.4, 12.6, 4.4], 'st');
    B(m, 'waste_line', [1.6, 12, 7.4], [5, 13.2, 8.6], 'p_liq');
    return m;
  }
  function compactor() {
    const m = mk('plant/yellow');
    B(m, 'base', [0, 0, 0], [16, 2, 16], 'yel');
    for (const x of [0.6, 13.4]) B(m, `column_${x}`, [x, 2, 4], [x + 2, 16, 12], 'yel');
    B(m, 'crown', [0.6, 14, 3], [15.4, 17.4, 13], 'yel');
    B(m, 'cylinder', [6, 10, 6], [10, 14, 10], 'bright');
    B(m, 'platen', [3.6, 8.6, 3.6], [12.4, 10, 12.4], 'st');
    B(m, 'drum', [4, 2, 4], [12, 8, 12], 'drum');
    B(m, 'guard', [2.6, 2, 3.4], [13.4, 13, 3.8], 'gal', { hide: [] });
    B(m, 'power_pack', [13.4, 2, 12.4], [16, 7, 16], 'blue');
    return m;
  }
  function oxalate() {
    const m = mk('electronics/ss');
    for (const [x, z] of [[3, 2], [12, 2], [3, 12], [12, 12]]) B(m, `leg_${x}_${z}`, [x, 0, z], [x + 1, 4, z + 1], 'frame');
    m.prismY('vessel', [8, 7.5], 5, 4, 14, 'ss', {});
    m.prismY('cover', [8, 7.5], 5.4, 14, 14.6, 'ss', { ends: ['up', 'down'] });
    B(m, 'motor', [6.4, 14.6, 5.9], [9.6, 17.4, 9.1], 'blue');
    B(m, 'filter', [2, 0, 1], [6, 4, 4.6], 'ss');
    B(m, 'acid_in', [12.6, 12, 7], [14, 15, 8.2], 'p_acid');
    B(m, 'slurry_out', [7.4, 2, 7], [8.6, 4, 8.2], 'st');
    return m;
  }
  function shear() {
    const m = mk(TEX + 'lead');
    B(m, 'cell', [0, 0, 1], [16, 15, 16], 'lead');
    B(m, 'window_frame', [3, 5, 0.6], [13, 13, 1], 'st');
    B(m, 'window', [4, 6, 0.4], [12, 12, 0.6], 'lglass');
    for (const x of [3.4, 11.4]) {
      oct(m, `manip_${x}`, x + 1.2, 1, 1, 13, 17.5, 'ss');
    }
    B(m, 'roof', [0, 15, 1], [16, 16, 16], 'st');
    B(m, 'feed_port', [12.6, 1, 0.6], [15.4, 4, 1], 'ci');
    B(m, 'sign', [6.4, 13.2, 0.9], [9.6, 14.6, 1], 'haz');
    return m;
  }
  function hepa() {
    const m = mk('electronics/ss');
    B(m, 'housing', [0, 1, 0.6], [16, 15, 16], 'ss');
    B(m, 'door', [1, 2, 0], [15, 14, 0.6], 'ss');
    B(m, 'pleats', [3, 4, -0.1], [13, 12, 0], 'hepa');
    for (const [x, y] of [[1.6, 7], [14, 7]]) B(m, `clamp_${x}`, [x, y, -0.4], [x + 0.6, y + 2, 0], 'st');
    B(m, 'gauge', [12, 13, -0.2], [14, 15, 0], 'en', { face: { north: { tex: 'control/pressure_dial', uv: [0, 0, 16, 16] } } });
    B(m, 'duct_in', [4, 15, 4], [12, 16.75, 12], 'gal');
    B(m, 'feet', [1, 0, 2], [15, 1, 14], 'frame');
    return m;
  }

  const BUILDS = {
    moderator_block_graphite: { model: moderator, cat: 'core' },
    fuel_channel: { model: () => channel('fuel'), cat: 'core' },
    control_rod_channel: { model: () => channel('rod'), cat: 'core' },
    irradiation_channel: { model: () => channel('irr', false), cat: 'core' },
    irradiation_channel_loaded: { model: () => channel('irr', true), cat: 'core' },
    startup_source: { model: startupSource, cat: 'core' },
    control_rod_drive: { model: rodDrive, cat: 'mechanics' }, zip_rod_winch: { model: zipWinch, cat: 'mechanics' },
    eccs_accumulator: { model: accumulator, cat: 'safety' }, fuel_pool_rack_open: { model: fuelRack, cat: 'spent_fuel' },
    rtg_thermoelectric: { model: () => rtg(true), cat: 'isotopes' }, rtg_thermoelectric_depleted: { model: () => rtg(false), cat: 'isotopes' },
    decon_shower: { model: deconShower, cat: 'radiation' }, hand_foot_monitor: { model: handFoot, cat: 'radiation' },
    lead_block: { model: leadBlock, cat: 'radiation' }, ultrasonic_bath: { model: ultrasonic, cat: 'radiation' },
    bitumenizer: { model: bitumeniser, cat: 'waste' }, cementation_mixer: { model: cementer, cat: 'waste' },
    waste_compactor: { model: compactor, cat: 'waste' },
    oxalate_precipitator: { model: oxalate, cat: 'radiochemistry' }, shearing_machine: { model: shear, cat: 'radiochemistry' },
    hepa_filter: { model: hepa, cat: 'ventilation' },
  };

  function cullBoundary() {
    for (const c of Cube.all) for (const [d, a, v] of [['north', 2, 0], ['south', 2, 16], ['west', 0, 0], ['east', 0, 16], ['down', 1, 0], ['up', 1, 16]]) {
      const on = (v === 0 ? c.from[a] : c.to[a]) === v && !c.rotation.some((r) => r);
      if (on && [0, 1, 2].every((i) => c.from[i] >= 0 && c.to[i] <= 16) && c.faces[d].texture !== null) c.faces[d].cullface = d;
    }
  }
  function realize(root, id) {
    const m = BUILDS[id].model();
    PCART.realize(root, m, id);
    if (m.cull) cullBoundary();
  }
  window.RXH = {
    paint, ids: Object.keys(BUILDS), build: realize,
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    // Synchronous: Blockbench freezes timers while its window is minimised.
    exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        realize(root, id);
        out[id] = PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java);
        while (Dialog.open) Dialog.open.close();
      }
      return out;
    },
  };
})();
