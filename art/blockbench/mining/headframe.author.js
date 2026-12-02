// Shaft top: steel headframe sections, the headgear sheave and the cage, hand-authored for Blockbench
// (replaces the spec_metallurgy.py placeholders).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/headframe.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); HFR.paint('<repo>')
//   await HFR.exportAll('<repo>')
//
// Headframe: 3x3x3 sections (model -16..32 on every axis, anchor in the middle) stacked 2 to 4 high. Each
// section has four built-up riveted legs, girts at the foot and at mid height, and cross bracing in two bays
// per face. The diagonals run at 22.5 degrees, the steepest a Java model allows for a bar this long, and
// their ends bury in the legs. A ladder runs up the west side. The top section stops at the sheave deck:
// chequer plate with a slot for the lower half of the sheave, the sheave girders and plummer blocks with the
// axle at y 16 (HoistRenderer pivots the sheave there), handrails, and a lifting beam over the sheave for
// changing it.
//
// Cage: 2x3x2, model x 0..32, y -16..32, z 0..32, the gate to the north. It has a chequer floor with tub
// rails, sheet sides with wire mesh above, corner channels, guide shoes on both sides, the crosshead with the
// rope capel on the roof, and a sliding gate of flat bars, raised when open.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/shaft';
  const T = {};

  // Relief painters (art restyle): 4 px per model unit, height field + albedo, lit from the top left, baked in.
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const W = 64;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Tileable rust or tar runs: a few sources, each a streak that fades downwards.
  const runs = (seed, n, l0, l1, S) => {
    const r = rng(seed), s = [];
    for (let i = 0; i < n; i++) s.push({ x: r() * S, y: r() * S, l: l0 + r() * (l1 - l0), w: 0.7 + r() * 0.9 });
    return (x, y) => {
      let m = 0;
      for (const q of s) {
        let dx = Math.abs(x - q.x); if (dx > S / 2) dx = S - dx;
        if (dx > q.w + 1) continue;
        const dy = wrap(y - q.y, S); if (dy > q.l) continue;
        m = Math.max(m, (1 - dx / (q.w + 1)) * (1 - dy / q.l));
      }
      return m;
    };
  };
  // Tileable 1-D profile along y (rolling marks, board tone).
  const prof1 = (seed, S, cell) => { const n = PCART.vnoise(rng(seed), 1, S, cell); return (y) => n(0, wrap(y, S)); };

  // Dome of a rivet head into a height field (wraps).
  const dome = (H, cx, cy, rad, hgt) => {
    for (let y = Math.floor(cy - rad); y <= Math.ceil(cy + rad); y++) for (let x = Math.floor(cx - rad); x <= Math.ceil(cx + rad); x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < rad) H.add(x, y, Math.sqrt(1 - (d / rad) * (d / rad)) * hgt);
    }
  };

  // Red-oxide primed riveted steel of the headframe legs and girders: two plates a tile with a lap seam and a double
  // row of rivets either side of it, primer chalked and blooming to rust, rust running down from every rivet head and
  // from the seam, faint rolling marks.
  T.steel = () => {
    const H = field(W, W), bloom = fbm(1802, W, W, [18, 6], [1.1, 0.5]), rows = prof1(1803, W, 2), r = rng(1801);
    const riv = [];
    for (let i = 0; i < 2; i++) for (const dx of [-5, 5]) for (let y = 3; y < W; y += 8) riv.push([31.5 + i * 32 + dx, y + 0.5]);
    const runsAt = (x, y) => { let m = 0; for (const [cx, cy] of riv) { const dy = wrap(y - cy, W), dx = Math.abs(x + 0.5 - cx); if (dy > 0 && dy < 7 && dx < 1.4) m = Math.max(m, (1 - dx / 1.4) * (1 - dy / 7)); } return m; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const xx = x % 32;
      H.set(x, y, (rows(y) - 0.5) * 0.25 + bloom(x, y) * 0.3 + (xx === 31 ? -1.2 : xx > 27 ? 0.6 : 0));
    }
    for (const [cx, cy] of riv) dome(H, cx, cy, 2.2, 0.9);
    return bake(H, (x, y) => {
      const xx = x % 32, b = bloom(x, y);
      let col = mix([132, 54, 38], [112, 48, 34], smooth(-0.3, 0.3, b));
      col = mix(col, [150, 96, 66], smooth(0.2, 0.5, b) * 0.25);
      if (b < -0.28) col = mix(col, [100, 58, 32], 0.4);
      if (xx === 31) col = [58, 28, 22];
      const rr = runsAt(x, y);
      if (rr > 0.1) col = mix(col, [124, 62, 30], rr * 0.7);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 1.0, { cavity: 0.2 });
  };

  // Woven wire mesh of the cage sides: 5 mm wire on an 8 px pitch crimped over and under at every crossing, galvanised
  // grey dulled to red where wet, holes clear.
  T.mesh = () => {
    const H = field(W, W), rust = fbm(1812, W, W, [12], [1]), r = rng(1811), P = 8, TH = 2.4;
    const cd = (v) => Math.abs((((v % P) + P) % P) - P / 2 + 0.5);
    const rod = (d) => d < TH / 2 ? Math.sqrt(Math.max(0, 1 - Math.pow(d / (TH / 2), 2))) : 0;
    const over = (x, y) => (Math.floor(x / P) + Math.floor(y / P)) % 2 === 0;
    const hAt = (x, y) => { const a = rod(cd(x)), b = rod(cd(y)); return over(x, y) ? Math.max(a * 1.6, b * 0.9) : Math.max(a * 0.9, b * 1.6); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, hAt(x, y));
    return bake(H, (x, y) => {
      let col = mix([124, 126, 124], [98, 100, 98], rust(x, y));
      if (rust(x, y) > 0.66) col = mix(col, [130, 76, 48], 0.5);
      return shade(col, 1 + (r() - 0.5) * 0.04);
    }, 1.2, { cavity: 0.05, emit: (x, y) => rod(cd(x)) <= 0 && rod(cd(y)) <= 0 ? [0, 0, 0, 0] : null });
  };

  // Cage gate: vertical flat bars on an 8 px pitch, two painted cross straps riveted over them, clear between the
  // bars; bare rolled steel on the bars, red-oxide paint worn on the straps.
  T.gate = () => {
    const H = field(W, W), r = rng(1821), wear = fbm(1822, W, W, [10], [1]), rows = prof1(1823, W, 2);
    const bar = (x) => (((x % 8) + 8) % 8) < 2, strap = (y) => (y % 32) < 4;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (strap(y)) H.set(x, y, 1.6 - (y % 32 === 3 ? 0.5 : 0)); else if (bar(x)) H.set(x, y, 1.0 + (x % 8 === 0 ? 0.2 : 0));
    }
    for (let i = 0; i < 2; i++) for (let x = 1; x < W; x += 8) dome(H, x + 0.5, i * 32 + 2, 1.3, 0.8);
    return bake(H, (x, y) => {
      const sp = strap(y);
      let col;
      if (sp) { col = mix([154, 62, 42], [118, 52, 36], smooth(-0.1, 0.3, wear(x, y))); if (wear(x, y) < -0.22) col = [96, 94, 92]; }
      else col = shade([100, 102, 104], 0.94 + rows(y) * 0.12);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 1.0, { cavity: 0.15, emit: (x, y) => !bar(x) && !strap(y) ? [0, 0, 0, 0] : null });
  };

  // Cage sheet, painted grey-green over steel plate: faint orange peel, bolt heads down both edges with rust
  // streaks under them, bright scuffs and bare steel along the lower third where tubs and boots hit it.
  T.sheet = () => {
    const H = field(W, W), peel = fbm(1832, W, W, [3, 7], [0.5, 0.4]), tone = fbm(1833, W, W, [20], [1]), r = rng(1831), scuff = [], sr = rng(1834);
    for (let i = 0; i < 9; i++) scuff.push({ x: sr() * 52, y: 40 + sr() * 20, l: 4 + sr() * 9, a: (sr() - 0.5) * 0.5 });
    const sc = (x, y) => { let m = 0; for (const q of scuff) { const t = (x - q.x) / q.l; if (t < 0 || t > 1) continue; const d = Math.abs(y - q.y - q.a * (x - q.x)); if (d < 0.9) m = Math.max(m, 1 - d / 0.9); } return m; };
    const bolts = []; for (let y = 3; y < W; y += 12) for (const x of [3, 60]) bolts.push([x + 0.5, y + 0.5]);
    const bruns = (x, y) => { let m = 0; for (const [cx, cy] of bolts) { const dy = wrap(y - cy, W), dx = Math.abs(x + 0.5 - cx); if (dy > 0 && dy < 9 && dx < 1.3) m = Math.max(m, (1 - dx / 1.3) * (1 - dy / 9)); } return m; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.22 - (sc(x, y) > 0.3 ? 0.4 : 0));
    for (const [cx, cy] of bolts) dome(H, cx, cy, 2.2, 1.2);
    return bake(H, (x, y) => {
      let col = mix([82, 98, 90], [92, 108, 100], smooth(-0.3, 0.3, tone(x, y)));
      const s = sc(x, y);
      if (s > 0.3) col = mix([150, 150, 146], [112, 96, 82], 1 - s);
      const b = bruns(x, y);
      if (b > 0.1) col = mix(col, [120, 66, 40], b * 0.75);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 1.0, { cavity: 0.15, gloss: 0.1 });
  };

  // Brightness trim against the old textures (kept within 15 percent of them).
  const GAIN = { gate: 1.18, mesh: 1.15 };
  for (const n of Object.keys(GAIN)) { const f0 = T[n]; T[n] = () => { const im = f0(); for (let i = 0; i < im.d.length; i += 4) for (let j = 0; j < 3; j++) im.d[i + j] = im.d[i + j] * GAIN[n]; return im; }; }

  const MAT = {
    hsteel: { tex: 'shaft/steel', P: 16 }, sheet: { tex: 'shaft/sheet', P: 16 }, mesh: { tex: 'shaft/mesh', P: 16 },
    gate: { tex: 'shaft/gate', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // ------------------------------------------------------------------ headframe
  const LEG = [-16, 29];                 // leg x (and z) starts, legs 3 wide
  const IN0 = -13, IN1 = 29;             // clear span between legs

  // Two crossed diagonals across a bay centred at (u, yc) on one face. Faces 'n'/'s' lie in x (rotation about z),
  // 'w'/'e' lie in z (rotation about x). The diagonals sit 1 deep just inside the face.
  function cross(m, n, face, yc) {
    const L = 46, h = 1.4, c = 7;
    for (const a of [22.5, -22.5]) {
      if (face === 'n' || face === 's') {
        const z0 = face === 'n' ? -15.5 : 30.5;
        m.box(`${n}_${a}`, [c - L / 2, yc - h / 2, z0], [c + L / 2, yc + h / 2, z0 + 1], 'hsteel',
          { split: '', rot: { axis: 'z', angle: a, origin: [c, yc, z0] } });
      } else {
        const x0 = face === 'w' ? -15.5 : 30.5;
        m.box(`${n}_${a}`, [x0, yc - h / 2, c - L / 2], [x0 + 1, yc + h / 2, c + L / 2], 'hsteel',
          { split: '', rot: { axis: 'x', angle: a, origin: [x0, yc, c] } });
      }
    }
  }

  function girts(m, n, y0, y1) {
    m.box(`${n}_n`, [IN0, y0, -16], [IN1, y1, -14], 'hsteel', { split: 'x' });
    m.box(`${n}_s`, [IN0, y0, 30], [IN1, y1, 32], 'hsteel', { split: 'x' });
    m.box(`${n}_w`, [-16, y0, IN0], [-14, y1, IN1], 'hsteel', { split: 'z' });
    m.box(`${n}_e`, [30, y0, IN0], [32, y1, IN1], 'hsteel', { split: 'z' });
  }

  function legs(m, y0, y1) {
    for (const x of LEG) for (const z of LEG) {
      m.box(`leg_${x}_${z}`, [x, y0, z], [x + 3, y1, z + 3], 'hsteel', { split: 'y' });
      m.box(`leg_${x}_${z}_flange`, [x - 0.3, y0, z + 1.2], [x + 3.3, y1, z + 1.8], 'hsteel', { split: 'y' });
    }
  }

  function ladder(m, y0, y1) {
    for (const z of [2, 6]) m.box(`ladder_stile_${z}`, [-13.6, y0, z], [-13, y1, z + 0.6], 'st', { split: 'y' });
    for (let y = y0 + 1.5; y < y1; y += 3) m.box(`ladder_rung_${y}`, [-13.5, y, 2.6], [-13.1, y + 0.4, 6], 'st', { split: '' });
  }

  function section() {
    const m = mk('shaft/steel');
    legs(m, -16, 32);
    girts(m, 'girt_foot', -16, -14);
    girts(m, 'girt_mid', 8, 10);
    for (const f of ['n', 's', 'w', 'e']) { cross(m, `brace_${f}_lo`, f, -3); cross(m, `brace_${f}_hi`, f, 21); }
    ladder(m, -16, 32);
    return m;
  }

  function top() {
    const m = mk('shaft/steel');
    const DECK = 4;
    legs(m, -16, DECK);
    girts(m, 'girt_foot', -16, -14);
    girts(m, 'girt_deck', DECK - 3, DECK);
    for (const f of ['n', 's', 'w', 'e']) cross(m, `brace_${f}_lo`, f, -6.5);
    ladder(m, -16, DECK + 0.5);
    // deck plate round the sheave slot (x 4..12, z -8..24)
    m.box('deck_w', [-16, DECK, -16], [4, DECK + 0.6, 32], 'chequer', { hide: ['down'] });
    m.box('deck_e', [12, DECK, -16], [32, DECK + 0.6, 32], 'chequer', { hide: ['down'] });
    m.box('deck_n', [4, DECK, -16], [12, DECK + 0.6, -8], 'chequer', { hide: ['down'] });
    m.box('deck_s', [4, DECK, 24], [12, DECK + 0.6, 32], 'chequer', { hide: ['down'] });
    // sheave girders along z either side of the slot, plummer blocks on them carrying the axle at y 16
    for (const [n, x0, x1] of [['w', 0.5, 3.5], ['e', 12.5, 15.5]]) {
      m.box(`sheave_girder_${n}`, [x0, DECK + 0.6, -14], [x1, 10, 30], 'hsteel', { split: 'z' });
      m.box(`plummer_${n}_sole`, [x0 - 0.5, 10, 4], [x1 + 0.5, 11, 12], 'ci', { split: '' });
      m.box(`plummer_${n}_body`, [x0, 11, 5], [x1, 15, 11], 'ci', { split: '' });
      m.box(`plummer_${n}_cap`, [x0 + 0.3, 15, 5.5], [x1 - 0.3, 17.4, 10.5], 'gm', { split: '' });
      for (const z of [5.4, 10]) m.box(`plummer_${n}_bolt_${z}`, [x0 + 1.2, 17.4, z], [x0 + 1.8, 18, z + 0.6], 'st', { split: '' });
    }
    // handrails round the deck
    for (const x of [-15.6, 31]) for (const z of [-15.6, 8, 31]) {
      m.box(`rail_post_${x}_${z}`, [x, DECK + 0.6, z], [x + 0.6, DECK + 11, z + 0.6], 'st', { split: '' });
    }
    for (const y of [DECK + 6, DECK + 10.4]) {
      m.box(`rail_w_${y}`, [-15.6, y, -15.6], [-15, y + 0.6, 31.6], 'st', { split: 'z' });
      m.box(`rail_e_${y}`, [31, y, -15.6], [31.6, y + 0.6, 31.6], 'st', { split: 'z' });
      m.box(`rail_n_${y}`, [-15.6, y, -15.6], [31.6, y + 0.6, -15], 'st', { split: 'x' });
      m.box(`rail_s_${y}`, [-15.6, y, 31], [31.6, y + 0.6, 31.6], 'st', { split: 'x' });
    }
    // lifting beam over the sheave on two A posts
    for (const x of [-12, 26]) {
      m.box(`gantry_post_${x}`, [x, DECK + 0.6, 7], [x + 2, 30, 9], 'hsteel', { split: 'y' });
      for (const a of [22.5, -22.5]) {
        // pivoted at the top so the pair splays out to the deck as an A
        m.box(`gantry_strut_${x}_${a}`, [x + 0.4, DECK - 1.2, 7.4], [x + 1.6, 26, 8.6], 'hsteel',
          { split: '', rot: { axis: 'x', angle: a, origin: [x + 1, 26, 8] } });
      }
    }
    m.box('gantry_beam', [-13, 30, 6.5], [29, 32, 9.5], 'hsteel', { split: 'x' });
    m.box('gantry_trolley', [6, 28.4, 6.8], [10, 30, 9.2], 'ci', { split: '' });
    m.box('gantry_hook', [7.6, 26.6, 7.6], [8.4, 28.4, 8.4], 'st', { split: '' });
    return m;
  }

  // Headgear sheave, turned by HoistRenderer about x through (y 16, z 8): grooved rim, eight spokes, hub, axle.
  function sheave() {
    const m = mk('material/cast_iron');
    const C = [16, 8], R = 15;
    m.ring('rim', 'x', C, R, 1.6, 6, 10, 'ci');
    m.ring('groove', 'x', C, R - 0.4, 0.6, 5.6, 6, 'bright');
    m.ring('groove_e', 'x', C, R - 0.4, 0.6, 10, 10.4, 'bright');
    for (const a of [0, 45, -45]) {
      m.box(`spoke_y_${a}`, [7.2, C[0] - R + 1.4, C[1] - 0.6], [8.8, C[0] + R - 1.4, C[1] + 0.6], 'ci',
        { split: '', rot: a ? { axis: 'x', angle: a, origin: [8, C[0], C[1]] } : undefined });
    }
    m.box('spoke_z', [7.2, C[0] - 0.6, C[1] - R + 1.4], [8.8, C[0] + 0.6, C[1] + R - 1.4], 'ci', { split: '' });
    m.prism('hub', 'x', C, 3, 4.5, 11.5, 'ci', { split: '', ends: ['east', 'west'] });
    m.prism('axle', 'x', C, 1.2, 0.5, 15.5, 'bright', { split: '', ends: ['east', 'west'] });
    return m;
  }

  // ------------------------------------------------------------------ cage
  function cage(open) {
    const m = mk('shaft/sheet');
    m.box('floor', [0, -16, 0], [32, -14.5, 32], 'chequer');
    for (const x of [9.5, 21.5]) m.box(`tub_rail_${x}`, [x, -14.5, 0.5], [x + 1, -13.8, 31.5], 'st', { split: 'z' });
    m.box('roof', [0, 28.5, 0], [32, 30, 32], 'sheet');
    for (const x of [0, 30]) for (const z of [0, 30]) m.box(`post_${x}_${z}`, [x, -14.5, z], [x + 2, 28.5, z + 2], 'hsteel', { split: 'y' });
    // sides and back: sheet to waist height, mesh above
    m.box('side_w_sheet', [0, -14.5, 2], [0.5, 2, 30], 'sheet', { split: 'yz' });
    m.box('side_e_sheet', [31.5, -14.5, 2], [32, 2, 30], 'sheet', { split: 'yz' });
    m.box('back_sheet', [2, -14.5, 31.5], [30, 2, 32], 'sheet', { split: 'xy' });
    m.box('side_w_mesh', [0.1, 2, 2], [0.4, 28.5, 30], 'mesh', { split: 'yz' });
    m.box('side_e_mesh', [31.6, 2, 2], [31.9, 28.5, 30], 'mesh', { split: 'yz' });
    m.box('back_mesh', [2, 2, 31.6], [30, 28.5, 31.9], 'mesh', { split: 'xy' });
    for (const [n, x0, x1] of [['w', 0.5, 2], ['e', 30, 31.5]]) m.box(`grab_rail_${n}`, [x0, 8, 3], [x1, 8.8, 29], 'bright', { split: 'z' });
    // guide shoes on both sides, top and bottom, running on the shaft guides
    for (const [n, x0, x1] of [['w', -1.5, 0], ['e', 32, 33.5]]) for (const y of [-14, 24]) {
      m.box(`shoe_${n}_${y}`, [x0, y, 13], [x1, y + 4, 19], 'ci', { split: '' });
      m.box(`shoe_${n}_${y}_jaw`, [x0 + (n === 'w' ? -0.5 : 1.5), y + 0.5, 13.5], [x0 + (n === 'w' ? 0 : 2), y + 3.5, 14.5], 'ci', { split: '' });
    }
    // crosshead with the capel over the centre
    m.box('crosshead', [4, 30, 14], [28, 31.4, 18], 'hsteel', { split: 'x' });
    m.box('capel', [14.5, 31.4, 14.5], [17.5, 32, 17.5], 'ci', { split: '' });
    for (const x of [4, 26]) m.box(`hanger_${x}`, [x, 28.5, 14.5], [x + 2, 30, 17.5], 'hsteel', { split: '' });
    // the gate: down across the opening, or raised into the roof frame
    const g0 = open ? 14 : -14.5, g1 = open ? 28.5 : 0;
    m.box('gate', [2, g0, 0.1], [30, g1, 0.4], 'gate', { split: 'xy' });
    for (const x of [2, 29]) m.box(`gate_runner_${x}`, [x, -14.5, 0], [x + 1, 28.5, 0.6], 'st', { split: 'y' });
    m.box('gate_handle', [14, g0 + 6, -0.6], [18, g0 + 7, 0.1], 'red', { split: '' });
    return m;
  }

  const BUILDS = {
    headframe: { model: section },
    headframe_top: { model: top },
    'headframe/sheave': { model: sheave, java: 'headframe/partial/sheave' },
    mine_cage: { model: () => cage(false) },
    mine_cage_open: { model: () => cage(true) },
  };

  window.HFR = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous through PCART.realize/save at call time: the headless runner swaps in its own
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) {
      return PCART.realize(root, top().merge(sheave(), 0, 0, 0, 'sh_'), 'headframe_preview');
    },
  };
})();
