// Plant utilities, hand-authored for Blockbench (replaces the spec_*.py placeholders): air separation (main
// compressor and its coupling, expander and its coupling, molecular sieve adsorbers, cryogenic tank and
// vaporiser), water treatment (deaerator, sand filter, clarifier and its rake), flue gas (CEMS analyser,
// electrostatic precipitator, FGD absorber), flare stack, glycol regenerator, wet drum magnetic separator with its
// drum, cooling tower cell, surface condenser, turbine gearbox.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/water_treatment/plant_utilities.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); UTL.paint('<repo>')
//   await UTL.exportAll('<repo>')
//
// Front to the north. Contracts: magnetic_separator/partial/drum spins about x through (y 10, z 8)
// (FoundryMachineRenderer). Static multipart parts: asu_main_compressor + partial/rotor, asu_expander +
// partial/rotor, water_clarifier + partial/rake. Footprints as the placeholders: main compressor 3x2x2
// (x -16..32, z 0..32), deaerator and glycol regenerator 3x2x1, clarifier, precipitator and cooling cell 3-wide
// round the anchor, magnetic separator 2x1x1; the tall single blocks rise to 31.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, vnoise, grain, writePng } = PCART;
  const TEX = 'utilities/';
  const T = {};

  const { wrap, smooth, fbm, field, bake } = PCART.relief;
  const TAU = Math.PI * 2;
  // Coverage of a shape by 3x3 supersampling, for the printed marks of the signs and the screen.
  const cover = (inside, x, y) => { let n = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) n += inside(x + (i + 0.5) / 3, y + (j + 0.5) / 3) ? 1 : 0; return n / 9; };
  // Rain and process-water runs: starting points on a line, a streak of given length falling down (+y) and fading.
  function runs(W, seed, starts, len, wid, out) {
    const r = rng(seed);
    for (const [sx, sy] of starts) {
      const l = len[0] + r() * (len[1] - len[0]), w = wid[0] + r() * (wid[1] - wid[0]), ph = r() * TAU;
      for (let t = 0; t < l; t++) for (let j = -Math.ceil(w); j <= Math.ceil(w); j++) {
        const f = (1 - t / l) * Math.max(0, 1 - Math.abs(j) / (w + 0.5)), i = wrap(sy + t, W) * W + wrap(sx + j + Math.round(Math.sin(t * 0.3 + ph) * 0.6), W);
        out[i] = Math.max(out[i], f);
      }
    }
  }

  // White painted shell of the cryogenic tank: orange-peel gloss paint over rolled plate, courses of plate with
  // staggered butt welds (raised bead with ripples, dust in the toe), rust weeping from the beads.
  T.cryo_white = () => {
    const W = 64, H = field(W, W), r = rng(12101), peel = fbm(12102, W, W, [16, 8, 4, 2], [0.5, 0.35, 0.25, 0.18]), mott = fbm(12103, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const row = []; for (let y = 0; y < W; y++) row.push(r() - 0.5);
    const bead = new Float32Array(W * W), rust = new Float32Array(W * W), starts = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const seg = 0, dv = Math.min(Math.abs(x - seg), W - Math.abs(x - seg)), dh = Math.min(Math.min(y, W - y), Math.abs(y - 32));
      const d = Math.min(dv, dh), rip = 1 + 0.2 * mott(x, y) + 0.12 * Math.sin((dv < dh ? y : x) * 0.8 + mott(x, y) * 5);
      const b = Math.exp(-(d * d) / (2 * 1.2 * 1.2)) * rip;
      bead[y * W + x] = b;
      H.set(x, y, peel(x, y) + (row[(y + 1) % W] + row[y] + row[(y + W - 1) % W]) / 3 * 0.3 + b * 1.5);
    }
    for (let i = 0; i < 9; i++) starts.push([Math.floor(r() * W), r() < 0.5 ? 33 : 1]);
    runs(W, 12104, starts, [8, 20], [0.4, 0.9], rust);
    return bake(H, (x, y) => {
      const b = bead[y * W + x], m = mott(x, y);
      let c = [226 + m * 5, 228 + m * 4, 226 + m * 6];
      c = mix(c, [186, 188, 184], Math.min(1, b * 0.7));
      return mix(c, [188, 140, 106], Math.min(0.65, rust[y * W + x] * 0.7));
    }, 0.9, { gloss: 0.2, cavity: 0.08 });
  };

  // Corrugated PVC film fill of a cooling tower cell: the sheets seen edge on, the flutes zigzagging in chevrons,
  // dark voids between sheets, a thin film of algae in the flutes and lime scale on the sheet edges.
  T.fill = () => {
    const W = 32, H = field(W, W), alg = fbm(12112, W, W, [16, 8, 4], [1, 0.7, 0.4]), tri = (x) => Math.abs(((x % 16) + 16) % 16 - 8) / 8;
    const edge = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const yy = y - Math.round(tri(x) * 2 - 1 + alg(x, y) * 1.6), l = ((yy % 4) + 4) % 4;
      const h = l === 0 ? 1.6 : l === 1 ? 0.5 : l === 2 ? -0.8 : -1.4;
      edge[y * W + x] = l === 0 ? 1 : l === 1 ? 0.4 : 0;
      H.set(x, y, h + alg(x, y) * 0.25);
    }
    return bake(H, (x, y) => {
      const e = edge[y * W + x], g = Math.max(0, alg(x, y) + 0.1);
      const sh = 0.8 + 0.2 * Math.sin(Math.floor((y + 2) / 4) * 2.7 + alg(x, y) * 3), c = mix([84, 104, 96], [236 * sh, 232 * sh, 222 * sh], e);
      return mix(c, [60, 84, 56], Math.min(0.5, g * 0.8) * (1 - e));
    }, 0.9, { cavity: 0.2 });
  };

  // Water in the clarifier and sump: dull blue-green with a sky-grey sheen, low wind ripples running across and the
  // longer swell; the sun catches the slopes facing the light.
  T.water = () => {
    const W = 64, H = field(W, W), swell = fbm(12112, W, W, [32, 16, 8], [1, 0.7, 0.35]), rip = fbm(12113, W, W, [8, 4], [0.6, 0.45]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, swell(x, y) * 0.9 + Math.sin((x * 3 + y + rip(x, y) * 14) * TAU / 32) * 0.28 + rip(x, y) * 0.5);
    return bake(H, (x, y) => mix([72, 124, 140], [122, 170, 182], Math.max(0, Math.min(1, 0.5 + swell(x, y) * 0.55))), 0.9, { gloss: 0.55, cavity: 0.05 });
  };

  // Fibreglass (FRP) tank wall of the FGD absorber: grey-beige gelcoat, mat texture showing through as a faint
  // weave, a lap joint across the middle, white gypsum scale running down from the joints.
  T.gypsum = () => {
    const W = 64, H = field(W, W), r = rng(12121), gel = fbm(12122, W, W, [16, 8, 4, 2], [0.6, 0.45, 0.3, 0.2]), mott = fbm(12123, W, W, [32, 16], [1, 0.6]);
    const scale = new Float32Array(W * W), starts = [];
    for (let i = 0; i < 16; i++) starts.push([Math.floor(r() * W), 33 + Math.floor(r() * 3)]);
    for (let i = 0; i < 8; i++) starts.push([Math.floor(r() * W), 1 + Math.floor(r() * 3)]);
    runs(W, 12124, starts, [10, 30], [0.7, 2], scale);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dj = Math.min(Math.abs(y - 32), Math.min(y, W - y)), lap = dj < 3 ? (dj < 1.5 ? 0.6 : 0.3) * (1 - dj / 3) * (0.7 + 0.3 * mott(x, y)) : 0;
      H.set(x, y, gel(x, y) + Math.sin(x * TAU / 4) * Math.sin(y * TAU / 4) * 0.08 + lap + scale[y * W + x] * 0.35);
    }
    return bake(H, (x, y) => {
      const s = scale[y * W + x], m = mott(x, y);
      return mix([190 + m * 10, 186 + m * 9, 170 + m * 10], [230, 227, 214], Math.min(1, s * 1.3));
    }, 0.9, { gloss: 0.15, cavity: 0.1 });
  };

  // Obstruction marking bands of the flare stack: a red band over a white one, gloss alkyd paint on rolled plate with
  // a weld bead in the middle of each band, chalking on the red, dirt and rust running down from the beads.
  T.red_white = () => {
    const W = 64, H = field(W, W), r = rng(12141), peel = fbm(12142, W, W, [16, 8, 4, 2], [0.4, 0.3, 0.2, 0.15]), mott = fbm(12143, W, W, [32, 16], [1, 0.6]);
    const bead = new Float32Array(W * W), dirt = new Float32Array(W * W), starts = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dd = Math.min(Math.abs(y - 16), Math.abs(y - 48)), b = Math.exp(-(dd * dd) / (2 * 1.2 * 1.2)) * (0.85 + 0.2 * mott(x, y) + 0.1 * Math.sin(x * 0.7 + mott(x, y) * 6));
      bead[y * W + x] = b; H.set(x, y, peel(x, y) + b * 1.1);
    }
    for (let i = 0; i < 12; i++) starts.push([Math.floor(r() * W), 17 + (r() < 0.5 ? 0 : 32)]);
    for (let i = 0; i < 8; i++) starts.push([Math.floor(r() * W), 33 + Math.floor(r() * 4)]);
    runs(W, 12144, starts, [8, 22], [0.4, 1.1], dirt);
    return bake(H, (x, y) => {
      const red = y < 32, m = mott(x, y), b = bead[y * W + x], d = dirt[y * W + x];
      if (red) { let c = mix([196, 40, 32], [214, 82, 66], Math.max(0, m) * 0.5); c = mix(c, [150, 28, 24], Math.min(1, b * 0.5)); return mix(c, [120, 52, 36], d * 0.5); }
      let c = mix([232, 232, 226], [214, 214, 206], Math.max(0, m)); c = mix(c, [190, 188, 180], Math.min(1, b * 0.6));
      return mix(c, [176, 134, 100], d * 0.55);
    }, 0.9, { gloss: 0.3, cavity: 0.08 });
  };

  // 3x5 dot-matrix glyphs of the CEMS analyser readout (S O N X and the digits).
  const GLYPH = { S: '111100111001111', O: '111101101101111', N: '111101101101101', X: '101101010101101', '.': '000000000000010',
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
  // Gas analyser display behind a glass window: black-blue LCD with a lit cyan readout, cells 2 px wide and 3 high
  // (the face is 8 x 4 units and the square texture is stretched on it), a thin bezel, a faint reflection.
  T.display = () => {
    const W = 64, im = img(W, W), on = new Float32Array(W * W);
    const rows = [['SO2', '5.4'], ['NOX', '38'], ['O2', '3.1']];
    rows.forEach(([lab, val], ri) => {
      const y0 = 4 + ri * 18, put5 = (ch, cx, hi) => { const g = GLYPH[ch]; for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (g[gy * 3 + gx] === '1') for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) on[(y0 + gy * 3 + j) * W + cx + gx * 2 + i] = hi ? 1 : 0.8; };
      [...lab].forEach((c, i) => put5(c, 4 + i * 8, false));
      [...val].forEach((c, i) => put5(c, 30 + i * 8, true));
    });
    for (let x = 4; x < 60; x++) { const hgt = Math.round(3 + 2 * Math.sin(x * 0.35) + (x > 40 ? 1 : 0)); for (let j = 0; j < hgt; j++) on[(59 - j) * W + x] = 0.55; }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const edge = Math.min(x, y, W - 1 - x, W - 1 - y), refl = Math.max(0, 1 - (x + y) / 70) * 0.06;
      let c = mix([8, 16, 24], [14, 26, 38], (y / W) * 0.6);
      if (edge < 1) c = [36, 40, 42]; else if (edge < 2) c = [20, 24, 28];
      c = add(c, refl * 255 * (edge < 2 ? 0.3 : 1));
      const g = on[y * W + x];
      if (g > 0) c = mix(c, [150 + 60 * g, 225, 255], g);
      else { let nb = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) nb = Math.max(nb, on[wrap(y + j, W) * W + wrap(x + i, W)]); if (nb > 0 && edge >= 2) c = mix(c, [40, 100, 140], 0.35 * nb); }
      put(im, x, y, c);
    }
    return im;
  };

  // ISO 7010 high voltage warning on an enamelled steel plate: white ground, black-bordered yellow triangle with the
  // black lightning bolt, a raised printed edge, four screws with rust running from them, chips at the corners.
  T.hv_sign = () => {
    const W = 64, H = field(W, W), r = rng(12151), rust = new Float32Array(W * W), tri = (x, y, ins) => y > 8 + ins * 1.7 && y < 58 - ins && Math.abs(x - 32) < (y - 8) * 0.5 - ins * 1.12;
    const bolt = [[36, 24], [25, 38], [32, 38], [27, 50], [40, 33], [33, 33], [38, 24]];
    const inPoly = (x, y) => { let c = false; for (let i = 0, j = bolt.length - 1; i < bolt.length; j = i++) { const [xi, yi] = bolt[i], [xj, yj] = bolt[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const screws = [[4, 4], [59, 4], [4, 59], [59, 59]];
    runs(W, 12152, screws.map(([x, y]) => [x, y + 2]), [6, 12], [0.4, 0.8], rust);
    const peel = fbm(12153, W, W, [16, 8, 4], [0.3, 0.2, 0.12]);
    const cov = (fn) => { const a = new Float32Array(W * W); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) a[y * W + x] = cover(fn, x, y); return a; };
    const ycov = cov((x, y) => tri(x, y, 0) && !tri(x, y, 3)), inner = cov((x, y) => tri(x, y, 3)), bcov = cov(inPoly);
    const chip = []; for (const [cx, cy] of [[0, 0], [63, 0], [0, 63], [63, 63]]) chip.push([cx, cy, 2 + r() * 2]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x, e = Math.min(x, y, W - 1 - x, W - 1 - y);
      H.set(x, y, peel(x, y) + (e < 2 ? 0.6 : 0) + (ycov[k] + bcov[k]) * 0.35);
    }
    return bake(H, (x, y) => {
      const k = y * W + x;
      let c = mix([238, 238, 232], [226, 226, 218], Math.max(0, peel(x, y) + 0.2));
      c = mix(c, [244, 200, 24], inner[k]);
      c = mix(c, [18, 18, 18], Math.max(ycov[k], bcov[k]));
      for (const [sx, sy] of screws) { const d = Math.hypot(x - sx, y - sy); if (d < 2.2) c = mix(c, d < 1 ? [60, 60, 62] : [150, 150, 150], 0.9); }
      for (const [cx, cy, cr] of chip) if (Math.hypot(x - cx, y - cy) < cr) c = mix(c, [86, 70, 62], 0.8);
      return mix(c, [160, 112, 82], Math.min(0.6, rust[k] * 0.7));
    }, 0.9, { gloss: 0.25, cavity: 0.1 });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    cwhite: { tex: TEX + 'cryo_white', P: 16 }, fill: { tex: TEX + 'fill', P: 8 }, wat: { tex: TEX + 'water', P: 16 },
    gyp: { tex: TEX + 'gypsum', P: 16 }, rw: { tex: TEX + 'red_white', P: 16 },
    ss: { tex: 'electronics/ss', P: 16 }, frost: { tex: 'electronics/frost', P: 16 }, glass: { tex: 'electronics/glass', P: 16 },
    fglow: { tex: 'rolling/furnace_glow', P: 16 }, pulp: { tex: 'fuel/pulp', P: 16 }, en: { tex: 'switchgear_cell/enamel', P: 16 },
    tx: { tex: 'distribution_transformer/enamel', P: 16 }, fin: { tex: 'distribution_transformer/fins', P: 16 },
    grat: { tex: 'steelmaking/grating', P: 8 }, louv: { tex: 'grid_lines/louvre', P: 16 }, frpg: { tex: 'fuel/frp_green', P: 16 },
    porb: { tex: 'disconnector/porcelain', P: 16 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_r: { tex: 'grid_lines/lamp_red', P: 16 }, l_a: { tex: 'grid_lines/lamp_amber', P: 16 },
    l_off: { tex: 'grid_lines/lamp_off', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });
  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }
  const P = (m, n, f, t, mat) => m.box(n, f, t, mat, { split: '' });
  function lamp(m, n, x, y, z, mat, glow, r) {
    const k = r || 0.6;
    m.box(`${n}_bezel`, [x - k - 0.2, y - k - 0.2, z - 0.15], [x + k + 0.2, y + k + 0.2, z], 'rubber', { split: '' });
    m.box((glow ? 'glow_' : '') + n, [x - k, y - k, z - 0.35], [x + k, y + k, z - 0.15], mat, { split: '', hide: ['south'] });
  }
  function ladder(m, n, x, z, y0, y1) {
    for (const dx of [0, 2.2]) m.box(`${n}_rail_${dx}`, [x + dx, y0, z], [x + dx + 0.4, y1, z + 0.4], 'yel', { split: '' });
    for (let y = y0 + 1; y < y1; y += 2) m.box(`${n}_rung_${y}`, [x, y, z], [x + 2.6, y + 0.3, z + 0.4], 'yel', { split: '' });
  }

  // ---------------------------------------------------------------- air separation
  // Main air compressor package: a blue motor to the west, the integral gear casing, three volute stages,
  // two intercoolers below, the inlet filter house and the blue air lines; the rotor part is the coupling between
  // motor and gear casing.
  function mainCompressor() {
    const m = mk('plant/blue');
    m.box('skid', [-16, 0, 0], [32, 2, 32], 'frame', { split: 'xz' });
    m.box('motor', [-16, 2, 8], [-4, 22, 24], 'blue', { split: 'y' });
    m.box('motor_fan', [-16, 22, 10], [-6, 26, 22], 'blue', { split: '' });
    m.box('gear_casing', [2, 2, 8], [20, 22, 24], 'frame', { split: 'y' });
    for (const [i, x, y] of [[0, 22, 18], [1, 22, 8], [2, 10, 26]]) {
      if (i < 2) m.prism(`volute_${i}`, 'x', [y, 16], 5, x, x + 6, 'st', { split: '', ends: ['east'] });
      else m.prismY(`volute_${i}`, [x, 16], 5, 22, 28, 'st', { ends: ['up'] });
    }
    for (const z of [3, 29]) m.prism(`cooler_${z}`, 'x', [5, z], 3, 0, 30, 'p_water', { split: '', ends: ['east', 'west'] });
    m.box('filter_house', [24, 2, 0], [32, 16, 8], 'light', { split: '', face: { north: 'louv' } });
    P(m, 'air_main', [6, 28, 15], [32, 30.4, 17.4], 'p_air');
    P(m, 'air_drop', [29.6, 16, 15], [32, 28, 17.4], 'p_air');
    m.box('guard', [-4, 8, 12], [2, 17, 20], 'yel', { split: '', hide: ['up'] });
    return m;
  }
  function mainCoupling() {
    const m = mk('material/steel');
    m.prism('shaft', 'x', [12, 16], 1.2, -4, 2, 'bright', { split: '' });
    m.prism('hub', 'x', [12, 16], 2.4, -1.4, -0.6, 'st', { split: '', ends: ['east', 'west'] });
    return m;
  }
  // Turbo-expander: the frosted expander volute on its cold end, the bearing housing, the blue brake compressor;
  // the rotor part is the shaft coupling seen between them.
  function expander() {
    const m = mk('electronics/frost');
    m.box('base', [0, 0, 0.6], [16, 2, 15.4], 'frame', { split: '' });
    m.prism('cold_volute', 'z', [8, 8], 5.4, 9.6, 15, 'frost', { split: '', ends: ['south'] });
    P(m, 'cold_in', [11, 6.4, 11], [16, 9.6, 14], 'frost');
    m.box('bearing', [5, 2, 4.6], [11, 11, 9.6], 'frame', { split: '' });
    m.prism('brake', 'z', [8, 8], 5, 0, 3.2, 'blue', { split: '', ends: ['north'] });
    P(m, 'brake_out', [0, 9, 0.4], [3, 12, 3], 'p_air');
    P(m, 'oil_line', [11, 10, 6], [16, 11, 7], 'p_liq');
    return m;
  }
  function expanderCoupling() {
    const m = mk('material/steel');
    m.prism('shaft', 'z', [8, 8], 0.9, 3.2, 4.6, 'bright', { split: '' });
    m.prism('hub', 'z', [8, 8], 1.8, 3.6, 4.2, 'st', { split: '', ends: ['north', 'south'] });
    return m;
  }
  // Molecular sieve unit: two vertical adsorbers with the switching valve nest between, the regeneration heater
  // and the air lines.
  function molsieve() {
    const m = mk('plant/light');
    m.box('base', [0, 0, 1.6], [16, 1, 14.4], 'conc', { split: '' });
    for (const x of [4, 12]) {
      m.cylY(`vessel_${x}`, [x, 9], 3.4, 1, 26, 'light', {});
      m.cylY(`head_${x}`, [x, 9], 2.4, 26, 28, 'light', { cap: 'plant/light' });
    }
    for (const y of [4, 24]) P(m, `manifold_${y}`, [1, y, 3], [15, y + 1.4, 4.4], 'p_air');
    for (const [x, y] of [[4, 4], [12, 4], [4, 24], [12, 24]]) m.box(`valve_${x}_${y}`, [x - 1, y - 0.6, 2.2], [x + 1, y + 2, 3], 'blue', { split: '' });
    m.box('heater', [6.4, 1, 2], [9.6, 14, 5], 'en', { split: 'y' });
    return m;
  }
  // Cryogenic tank: a white vacuum-insulated vertical tank on legs, the frosted bottom piping and pressure
  // building coil, the gauge panel; the vaporiser variant adds the finned ambient vaporiser beside it.
  function cryoTank(vap) {
    const m = mk(TEX + 'cryo_white');
    for (const [x, z] of [[4, 3], [12, 3], [4, 13], [12, 13]]) P(m, `leg_${x}_${z}`, [x - 0.6, 0, z - 0.6], [x + 0.6, 4, z + 0.6], 'frame');
    m.cylY('tank', [8, 8], 6.2, 4, 28, 'cwhite', {});
    m.cylY('head', [8, 8], 4.4, 28, 31, 'cwhite', { cap: TEX + 'cryo_white' });
    P(m, 'coil', [3, 1, 1], [13, 3, 2.4], 'frost');
    P(m, 'riser', [11.6, 3, 1.4], [12.8, 16, 2.6], 'frost');
    m.box('gauge_panel', [5, 14, 1.4], [10, 18, 2], 'ss', { split: '' });
    m.plate('gauge', [5.6, 14.6, 1.3], [9.4, 17.4, 1.4], 'ss', 'north', 'control/pressure_dial', { hide: ['south'] });
    if (vap) for (let i = 0; i < 4; i++) {
      const x = 0.4 + i * 1.2;
      m.box(`fin_${i}`, [x, 0, 9], [x + 0.6, 26, 15.6], 'frost', { split: 'y' });
    }
    return m;
  }

  // ---------------------------------------------------------------- water treatment
  // Deaerator: the horizontal storage tank on saddles with the deaerating column standing on it, the steam
  // (red) and feed water (green) lines, the vent, the relief valve and a ladder.
  function deaerator() {
    const m = mk('plant/cladding');
    for (const x of [-10, 22]) P(m, `saddle_${x}`, [x, 0, 2], [x + 4, 6, 14], 'frame');
    m.prism('tank', 'x', [11, 8], 6.4, -14, 30, 'clad', { split: '' });
    for (const x of [-16, 30]) m.prism(`head_${x}`, 'x', [11, 8], 5, x, x + 2, 'clad', { split: '', ends: [x < 0 ? 'west' : 'east'] });
    m.cylY('column', [16, 8], 4.4, 16, 30, 'clad', {});
    m.cylY('column_top', [16, 8], 3, 30, 31.9, 'clad', { cap: 'plant/cladding' });
    P(m, 'steam_in', [-6, 16, 7], [-4, 22, 9], 'p_steam'); P(m, 'steam_run', [-6, 20, 7], [12, 22, 9], 'p_steam');
    P(m, 'feed_out', [2, 0, 7], [4, 5, 9], 'p_water'); P(m, 'water_in', [20, 26, 7], [26, 27.6, 8.6], 'p_water');
    P(m, 'vent', [15.4, 32, 7.4], [16.6, 32, 8.6], 'st');
    m.box('relief', [24, 17, 6.6], [26.4, 20, 9.4], 'red', { split: '' });
    ladder(m, 'ladder', -13, 1, 0, 18);
    return m;
  }
  // Pressure sand filter (1x2): a vertical vessel with the face piping of five valves on the north, gauges and
  // the backwash lamp (amber while backwashing).
  function sandFilter(back) {
    const m = mk('plant/green');
    for (const [x, z] of [[3, 3], [12, 3], [3, 12], [12, 12]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 1, 3, z + 1], 'frame');
    m.cylY('vessel', [8, 9], 6, 3, 27, 'green', {});
    m.cylY('dome', [8, 9], 4, 27, 30, 'green', { cap: 'plant/green' });
    P(m, 'face_run', [7.2, 4, 1], [8.8, 26, 2.6], 'p_water');
    for (const y of [6, 11, 16, 21, 25]) m.box(`valve_${y}`, [6.4, y, 0.4], [9.6, y + 1.6, 3], 'blue', { split: '' });
    P(m, 'inlet', [0, 24, 1], [7.2, 25.6, 2.6], 'p_water'); P(m, 'outlet', [8.8, 6, 1], [16, 7.6, 2.6], 'p_water');
    for (const y of [9, 19]) m.plate(`gauge_${y}`, [11, y, 2.3], [13, y + 2, 2.4], 'frame', 'north', 'control/pressure_dial', { hide: ['south'] });
    lamp(m, 'lamp_backwash', 4, 28, 3, back ? 'l_a' : 'l_off', back, 0.7);
    return m;
  }
  // Clarifier: a round concrete basin with the water surface, the bridge across it with the centre drive and the
  // peripheral launder; the rake part is the centre shaft and the rake arms under the water.
  function clarifier() {
    const m = mk('plant/concrete');
    m.cylY('basin', [8, 8], 22, 0, 16, 'conc', {});
    // water surface: a regular octagon of four slabs inside the basin wall
    const h = 20.6 * Math.tan(Math.PI / 8), only = ['down', 'north', 'south', 'east', 'west'];
    m.box('water_a', [8 - 20.6, 15, 8 - h], [8 + 20.6, 15.2, 8 + h], 'wat', { split: '', hide: only });
    m.box('water_b', [8 - h, 15.01, 8 - 20.6], [8 + h, 15.21, 8 + 20.6], 'wat', { split: '', hide: only });
    for (const [k, a, d] of [['c', 45, 0.02], ['d', -45, 0.03]]) m.box(`water_${k}`, [8 - 20.6, 15 + d, 8 - h], [8 + 20.6, 15.2 + d, 8 + h], 'wat', { split: '', hide: only, rot: { axis: 'y', angle: a, origin: [8, 8, 8] } });
    m.ringY('launder', [8, 8], 21, 1.4, 14, 16.2, 'conc');
    m.box('bridge', [-16, 18, 6], [32, 19.6, 10], 'grat', { split: 'x' });
    for (const z of [5.6, 10]) P(m, `rail_${z}`, [-16, 19.6, z], [32, 21.6, z + 0.4], 'yel');
    m.box('drive', [4, 19.6, 4], [12, 22, 12], 'blue', { split: '' });
    m.cylY('feed_well', [8, 8], 4, 10, 18, 'st', {});
    return m;
  }
  function clarifierRake() {
    const m = mk('material/steel');
    P(m, 'shaft', [7.4, 3, 7.4], [8.6, 18, 8.6], 'st');
    P(m, 'arm_w', [-14, 3, 7.4], [8, 4.4, 8.6], 'st');
    P(m, 'arm_e', [8, 3, 7.4], [30, 4.4, 8.6], 'st');
    for (const x of [-10, -4, 2, 14, 20, 26]) P(m, `blade_${x}`, [x, 2.4, 6.6], [x + 0.6, 3.6, 9.4], 'st');
    return m;
  }

  // ---------------------------------------------------------------- flue gas
  // CEMS analyser cabinet on the wall: display, sample line and the lamps (green on, red on alarm).
  function cems(state) {
    const m = mk('switchgear_cell/enamel');
    m.box('cabinet', [2, 2, 9.6], [14, 14, 16], 'en', { split: '' });
    m.box('door', [2.4, 2.4, 9.4], [13.6, 13.6, 9.6], 'en', { split: '' });
    m.box('glow_display', [4, 8, 9.2], [12, 12, 9.4], 'en', { split: '', face: { north: { tex: TEX + 'display', uv: [0, 0, 16, 16] } }, hide: ['south'] });
    lamp(m, 'lamp_on', 5, 5, 9.4, state !== 'off' ? 'l_g' : 'l_off', state !== 'off', 0.6);
    lamp(m, 'lamp_alarm', 8, 5, 9.4, state === 'alarm' ? 'l_r' : 'l_off', state === 'alarm', 0.6);
    P(m, 'sample_line', [12, 14, 12], [13, 16, 13], 'p_gas');
    return m;
  }
  // Electrostatic precipitator: a RAL 7032 casing round the anchor on columns, four pyramid hoppers below, the
  // inlet and outlet ducts, the transformer-rectifier sets on the roof with HV signs and the rapper drives; the
  // HV lamp glows red while energised.
  function esp(on) {
    const m = mk('distribution_transformer/enamel');
    for (const x of [-15, 30]) for (const z of [-15, 30]) P(m, `col_${x}_${z}`, [x, -16, z], [x + 1, -4, z + 1], 'frame');
    for (const x of [-12, 8]) for (const z of [-12, 8]) m.box(`hopper_${x}_${z}`, [x + 2, -12, z + 2], [x + 18, -4, z + 18], 'tx', { split: '' });
    m.box('casing', [-15, -4, -15], [31, 22, 31], 'tx', { split: 'xyz' });
    m.box('roof', [-15.6, 22, -15.6], [31.6, 23, 31.6], 'frame', { split: 'xz' });
    m.box('inlet', [-16, 0, -6], [-15, 18, 22], 'tx', { split: 'z' });
    m.box('outlet', [31, 0, -6], [32, 18, 22], 'tx', { split: 'z' });
    for (const x of [-8, 16]) {
      m.box(`trset_${x}`, [x, 23, -4], [x + 8, 29, 4], 'fin', { split: '' });
      m.prismY(`bushing_${x}`, [x + 4, 8], 0.8, 13, 16, 'porb', {});
      m.els.slice(-8).forEach((e) => { e.from[1] += 16; e.to[1] += 16; });
      m.plate(`hv_sign_${x}`, [x + 2, 24, -4.1], [x + 6, 28, -4], 'tx', 'north', TEX + 'hv_sign', { hide: ['south'] });
    }
    for (const x of [-10, 2, 14, 26]) P(m, `rapper_${x}`, [x, 23, 18], [x + 3, 26, 22], 'blue');
    lamp(m, 'lamp_hv', 8, 18, -15, on ? 'l_r' : 'l_off', on, 1);
    return m;
  }
  // FGD absorber base: the slurry tank of the spray tower in gypsum-streaked FRP, recirculation pumps, oxidation
  // air blower and the side-entry agitator drives.
  function fgd() {
    const m = mk(TEX + 'gypsum');
    m.box('pad', [-16, 0, -14], [30, 0.6, 30], 'conc', { split: 'xz' });
    m.cylY('tank', [7, 8], 14, 0.6, 31.9, 'gyp', { cap: 'material/steel' });
    for (const x of [-12, 24]) { P(m, `pump_${x}`, [x - 3, 0.6, -14], [x + 3, 6, -8], 'blue'); P(m, `pump_line_${x}`, [x - 1, 6, -10], [x + 1, 24, -8], 'frpg'); }
    for (const z of [2, 14]) P(m, `agitator_${z}`, [-12, 6, z], [-6.6, 11, z + 4], 'blue');
    m.box('blower', [20, 0.6, 20], [30, 8, 30], 'blue', { split: '' });
    P(m, 'air_line', [18, 4, 22], [20, 6, 24], 'p_air');
    ladder(m, 'ladder', 6, -7.6, 0.6, 31);
    return m;
  }
  // Flare stack base: concrete foundation, the red-and-white stack, the pilot gas line, the knockout drain.
  function flare() {
    const m = mk(TEX + 'red_white');
    m.box('foundation', [2, 0, 2], [14, 2, 14], 'conc', { split: '' });
    m.box('base_plate', [4, 2, 4], [12, 3, 12], 'frame', { split: '' });
    m.prismY('stack', [8, 8], 3, 3, 16, 'rw', { tex: TEX + 'red_white' });
    P(m, 'pilot', [11, 3, 7.4], [12, 16, 8.4], 'p_gas');
    P(m, 'drain', [7.4, 2, 2], [8.6, 3, 4], 'frame');
    return m;
  }
  // Glycol regenerator: the fire-tube reboiler on saddles with the still column on top, the burner front
  // (flame window glowing while running), the surge tank below, the stack.
  function glycol(running) {
    const m = mk('plant/structure');
    m.box('skid', [-16, 0, 0], [32, 1.4, 16], 'frame', { split: 'x' });
    m.prism('reboiler', 'x', [9, 8], 6, -12, 26, 'clad', { split: '' });
    m.box('burner_front', [-16, 3, 2], [-12, 15, 14], 'frame', { split: '' });
    m.box((running ? 'glow_' : '') + 'window', [-16.0, 7, 6.6], [-15.9, 10, 9.4], running ? 'fglow' : 'soot', { split: '' });
    m.cylY('still', [8, 8], 2.6, 15, 30, 'clad', { cap: 'plant/cladding' });
    m.prism('surge', 'x', [3, 8], 2.4, 0, 22, 'frame', { split: '' });
    m.cylY('stack', [22, 8], 2, 15, 32, 'frame', {});
    P(m, 'glycol_in', [10, 26, 7.4], [16, 27.4, 8.6], 'p_liq');
    P(m, 'gas_out', [7.4, 30, 7.4], [8.6, 32, 8.6], 'p_gas');
    return m;
  }

  // ---------------------------------------------------------------- separator, cooling, turbine aux
  // Wet drum magnetic separator: the tank under the drum with the pulp, the feed box on the north, concentrate
  // and tailings launders, the drive at the east end; the drum is the part that spins.
  function magSep() {
    const m = mk('plant/structure');
    m.box('tank', [0, 0, 1], [32, 7, 14], 'frame', { split: 'x' });
    m.box('pulp', [0.6, 6.8, 2], [31.4, 7, 13], 'pulp', { split: 'x', hide: ['down', 'north', 'south', 'east', 'west'] });
    m.box('feed_box', [2, 7, 0], [30, 12, 2.4], 'frame', { split: 'x' });
    m.box('conc_launder', [2, 4, 14], [30, 7, 16], 'st', { split: 'x' });
    for (const x of [0, 31]) P(m, `bearing_${x}`, [x, 7, 6], [x + 1, 12, 10], 'ci');
    m.box('drive', [26, 12, 6], [31, 16, 10], 'blue', { split: '' });
    return m;
  }
  function magDrum() {
    const m = mk('electronics/ss');
    m.prism('drum', 'x', [10, 8], 5.4, 1, 31, 'ss', { split: '', ends: ['east', 'west'] });
    m.prism('shaft', 'x', [10, 8], 0.8, 0, 32, 'bright', { split: '' });
    for (const x of [8, 16, 24]) m.ring(`band_${x}`, 'x', [10, 8], 5.6, 0.4, x, x + 0.6, 'blue');
    return m;
  }
  // Cooling tower cell: a concrete frame round the anchor with the air inlet louvres below, the fill behind them,
  // the fan deck with the FRP fan stack and the fan in it, the drift eliminators, a stair; iced: frost on the
  // louvres.
  function coolingCell(iced) {
    const m = mk('plant/concrete');
    m.box('basin', [-16, -16, -16], [32, -12, 32], 'conc', { split: 'xz' });
    for (const x of [-16, 30]) for (const z of [-16, 30]) P(m, `col_${x}_${z}`, [x, -12, z], [x + 2, 16, z + 2], 'conc');
    for (const [n, f, t] of [['n', [-14, -12, -15.6], [30, 2, -15]], ['s', [-14, -12, 31], [30, 2, 31.6]]]) m.box(`louvre_${n}`, f, t, iced ? 'frost' : 'louv', { split: 'xy' });
    m.box('fill', [-14, -12, -15], [30, 2, 31], 'fill', { split: 'xyz', hide: ['up', 'down'] });
    m.box('walls', [-16, 2, -16], [32, 16, 32], 'frpg', { split: 'xyz', hide: ['down'] });
    m.box('deck', [-16, 16, -16], [32, 17, 32], 'grat', { split: 'xz' });
    m.cylY('fan_stack', [8, 8], 12, 17, 28, 'frpg', {});
    m.box('fan_hub', [6, 21, 6], [10, 23, 10], 'frame', { split: '' });
    for (const [n, a] of [['a', 45], ['b', -45]]) m.box(`fan_${n}`, [-3, 22, 7.4], [19, 22.6, 8.6], 'frpg', { split: '', rot: { axis: 'y', angle: a, origin: [8, 8, 8] } });
    m.box('motor', [24, 17, 6], [30, 21, 10], 'blue', { split: '' });
    return m;
  }
  // Surface condenser block: shell with the steam inlet (red) from above, the water boxes at both ends (green)
  // with their inlet and outlet nozzles, the hotwell below.
  function condenser() {
    const m = mk('plant/structure');
    m.box('shell', [1, 2, 1], [15, 14, 15], 'frame', { split: '' });
    m.box('steam_in', [3, 14, 3], [13, 16, 13], 'p_steam', { split: '' });
    for (const x of [-0.5, 15]) m.box(`water_box_${x}`, [Math.max(0, x), 3, 2], [Math.max(0, x) + 1, 13, 14], 'p_water', { split: '' });
    P(m, 'cw_in', [0.4, 4, 0], [2, 7, 2], 'p_water'); P(m, 'cw_out', [14, 9, 0], [15.6, 12, 2], 'p_water');
    m.box('hotwell', [4, 0, 4], [12, 2, 12], 'frame', { split: '' });
    return m;
  }
  // Turbine reduction gearbox: split casing with the inspection cover, input and output shaft ends with their
  // couplings, the oil lines.
  function gearbox() {
    const m = mk('plant/structure');
    m.box('casing_lo', [1, 0, 1.6], [15, 8, 14.4], 'frame', { split: '' });
    m.box('casing_hi', [1.6, 8, 2.2], [14.4, 14, 13.8], 'frame', { split: '' });
    m.box('split_flange', [0.6, 7.6, 1.2], [15.4, 8.4, 14.8], 'ci', { split: '' });
    m.box('cover', [5, 14, 5], [11, 15, 11], 'ci', { split: '' });
    m.prism('shaft_in', 'x', [8, 8], 1.6, -1, 1, 'bright', { split: '', ends: ['west'] });
    m.prism('shaft_out', 'x', [8, 8], 1.4, 15, 16.6, 'bright', { split: '', ends: ['east'] });
    P(m, 'oil_in', [12, 14, 12], [13, 16, 13], 'p_liq');
    return m;
  }

  const BUILDS = {
    asu_main_compressor: { model: mainCompressor, cat: 'industrial_gases' },
    'asu_main_compressor/rotor': { model: mainCoupling, cat: 'industrial_gases', java: 'asu_main_compressor/partial/rotor' },
    asu_expander: { model: expander, cat: 'industrial_gases' },
    'asu_expander/rotor': { model: expanderCoupling, cat: 'industrial_gases', java: 'asu_expander/partial/rotor' },
    asu_molsieve: { model: molsieve, cat: 'industrial_gases' },
    cryogenic_tank: { model: () => cryoTank(false), cat: 'industrial_gases' },
    cryogenic_tank_vaporizer: { model: () => cryoTank(true), cat: 'industrial_gases' },
    deaerator: { model: deaerator, cat: 'water_treatment' },
    sand_filter: { model: () => sandFilter(false), cat: 'water_treatment' },
    sand_filter_backwash: { model: () => sandFilter(true), cat: 'water_treatment' },
    water_clarifier: { model: clarifier, cat: 'water_treatment' },
    'water_clarifier/rake': { model: clarifierRake, cat: 'water_treatment', java: 'water_clarifier/partial/rake' },
    cems_analyzer: { model: () => cems('off'), cat: 'flue_gas' }, cems_analyzer_on: { model: () => cems('on'), cat: 'flue_gas' },
    cems_analyzer_alarm: { model: () => cems('alarm'), cat: 'flue_gas' },
    electrostatic_precipitator: { model: () => esp(false), cat: 'flue_gas' },
    electrostatic_precipitator_energized: { model: () => esp(true), cat: 'flue_gas' },
    fgd_absorber: { model: fgd, cat: 'flue_gas' },
    flare_stack: { model: flare, cat: 'flare' },
    glycol_regenerator: { model: () => glycol(false), cat: 'gas_processing' },
    glycol_regenerator_running: { model: () => glycol(true), cat: 'gas_processing' },
    magnetic_separator: { model: magSep, cat: 'coal_prep' },
    'magnetic_separator/drum': { model: magDrum, cat: 'coal_prep', java: 'magnetic_separator/partial/drum' },
    cooling_tower_cell: { model: () => coolingCell(false), cat: 'cooling' },
    cooling_tower_cell_iced: { model: () => coolingCell(true), cat: 'cooling' },
    condenser: { model: condenser, cat: 'turbine' },
    turbine_gearbox: { model: gearbox, cat: 'turbine' },
  };

  window.UTL = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    async exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        PCART.realize(root, BUILDS[id].model(), id);
        out[id] = PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java);
      }
      return out;
    },
  };
})();
