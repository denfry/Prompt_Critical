// HLW vitrification melter and the uranium ion-exchange column, hand-authored for Blockbench (replace the
// spec_fuelcycle.py placeholder and the borrowed hydrometallurgy/ion_exchange_column).
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (shared yellow,
// plates):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/waste/vitrification_melter.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); VIT.paint('<repo>')
//   build + save each model in turn (VIT.build / VIT.save, ids in VIT.ids)
//
// Both 1x1x1, front to the north.
// vitrification_melter: a joule-heated ceramic melter of the EP-500 kind at Mayak. A water-cooled steel box,
// lined with refractory, stands on legs. Three electrode bus bars come down through the lid with their
// clamps, and the liquid waste feed and the off-gas duct leave at the back. The front has a view port onto
// the glowing melt. Molten glass runs from the pour spout into the stainless canister standing between
// the legs.
// uranium_ion_exchange: a rubber-lined column of the uranium mill, where resin in the column takes uranium
// out of the leach liquor. It stands on its ring and legs, with flanged dished ends. A sight glass shows the
// resin bed, with the yellow band of uranium-loaded resin moving down it. Liquor (orange, acid) comes in at
// the top and the barren solution leaves at the bottom. The eluent line has its valve.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const T = {};
  const C = [8, 8];
  const W = 64;                       // 4 px per model unit: every texture here is 64 x 64
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const wd = (d, n) => d - n * Math.round(d / n);
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  function chips(list, seed) {
    const jag = fbm(seed, W, W, [8, 4, 2], [1, 0.6, 0.3]);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * 1.3) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  const streakX = (r, g, sx) => { const n = vnoise(r, W / sx, W, g); return (x, y) => n(x / sx, y); };

  // Melter casing: the water jacket of the EP-500 kind, blue-grey enamel over welded steel plate with the orange peel of
  // sprayed paint. Two jacket panels a side (8 units, 32 px) joined by a welded seam, the bead rippled and ground to a
  // flat on one side, the enamel burnt a straw-brown just beside it; flange bolts at the panel corners with a rust run
  // under each; chipped edges, a film of dust and condensate staining low down.
  T['vitrification_melter/casing'] = () => {
    const r = rng(4001), H = field(W, W), R = field(W, W), Hs = field(W, W);
    const peel = fbm(4002, W, W, [2, 1], [1, 0.6]), tone = fbm(4003, W, W, [32, 16, 8], [1, 0.6, 0.3]), brush = streakX(r, 2, 8);
    const seamD = (x, y) => Math.min(Math.abs(wd(x - 0.5, 32)), Math.abs(wd(y - 0.5, 32)));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = seamD(x, y), ripple = Math.sin((x + y) * 1.9 + tone(x, y) * 3) * 0.12;
      let h = peel(x, y) * 0.18 + (brush(x, y) - 0.5) * 0.08;
      if (d < 2.2) h += (1 - d / 2.2) * (0.9 + ripple);
      H.set(x, y, h);
    }
    for (const bx of [4, 28, 36, 60]) for (const by of [4, 28, 36, 60]) {
      dab(H, bx, by, 2.2, 0.9); dab(Hs, bx, by, 2.2, 1);
      smear(R, bx, by + 1.8, 4 + ((bx * 7 + by * 3) % 5), 0.9, 0.5, r);
    }
    for (let i = 0; i < 24; i++) { const x = r() * W, y = r() * W; dab(H, x, y, 0.8, -0.4); }
    const chip = chips([[2, 20, 1.8], [44, 3, 1.4], [20, 52, 1.1], [58, 44, 1.6]], 4004);
    return bake(H, (x, y) => {
      const d = seamD(x, y);
      let c = shade([96, 108, 118], 1 + tone(x, y) * 0.09 + (peel(x, y)) * 0.025);
      if (d < 4.5) c = mix(c, [128, 108, 80], (1 - d / 4.5) * 0.4 * smooth(-0.2, 0.3, tone(x, y) + 0.1));
      if (d < 1.4) c = mix(c, [92, 94, 96], 0.7);           // bare weld metal under the seam's thin paint
      if (Hs.at(x, y) > 0.3) c = mix(c, [78, 82, 86], 0.6);
      const k = chip(x, y);
      if (k === 2) c = [132, 134, 136]; else if (k === 1) c = mix(c, [170, 174, 176], 0.5);
      const rust = R.at(x, y);
      if (rust > 0.04) c = mix(c, [128, 82, 54], Math.min(0.6, rust));
      c = mix(c, [86, 94, 100], clamp01((y - 48) / 16) * 0.3 * clamp01(0.6 + tone(x, y)));
      return c;
    }, 0.8, { cavity: 0.15, gloss: 0.06 });
  };

  // Molten borosilicate glass through the port, self-lit: convection cells with a hotter yellow-white core, orange-red
  // where each cell sinks along its edge, and dark red-brown crust rafts drifting on the surface, cracked open along
  // the cell seams so the bright glass shows through. Wraps; the lighting is its own, so no baked shading.
  T['vitrification_melter/melt'] = () => {
    const cl = cells(W, W, 16, 4011, 1, 1), warp = fbm(4012, W, W, [16, 8], [1, 0.5]), crust = fbm(4013, W, W, [32, 16, 8], [1, 0.8, 0.4]), fine = fbm(4014, W, W, [4, 2], [1, 0.6]);
    const im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const c = cl(x + warp(x, y) * 3, y + warp(y, x) * 3);
      const core = 1 - smooth(0, 16, c.d), seam = 1 - smooth(0, 2.2, c.gap);
      let col = mix([236, 118, 40], [255, 226, 140], clamp01(core * 0.9 + fine(x, y) * 0.3 + 0.1));
      col = mix(col, [255, 160, 60], seam * 0.5);
      const raft = smooth(0.1, 0.5, crust(x, y) + c.site.v * 0.3 - 0.12);
      if (raft > 0) col = mix(col, [118, 46, 24], raft * (1 - seam * 0.85) * 0.85);
      put(im, x, y, col);
    }
    return im;
  };

  // Rubber-lined steel of the ion exchange column: near-black green enamel on a rolled shell. A weld seam round the
  // shell courses on the tile edge (1 m), dull brush marks along x, the enamel chipped to primer and steel, and the
  // yellow-brown stain of acid liquor weeping from the seam and running down.
  T['uranium_ion_exchange/shell'] = () => {
    const r = rng(4021), H = field(W, W), R = field(W, W), A = field(W, W);
    const peel = fbm(4022, W, W, [2, 1], [1, 0.6]), tone = fbm(4023, W, W, [32, 16, 8], [1, 0.6, 0.3]), brush = streakX(r, 2, 8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs(wd(y + 0.5, 64)), ripple = Math.sin(x * 1.7 + tone(x, y) * 3) * 0.15;
      H.set(x, y, peel(x, y) * 0.15 + (brush(x, y) - 0.5) * 0.12 + (d < 2.4 ? (1 - d / 2.4) * (0.9 + ripple) : 0));
    }
    for (const x of [8, 21, 37, 52]) smear(A, x + r() * 4, 3, 16 + r() * 12, 1.4, 0.55, r);
    for (let i = 0; i < 4; i++) { const x = r() * W, y = 10 + r() * 50; dab(H, x, y, 0.8, -0.8); dab(R, x, y, 1.4, 0.7); smear(R, x, y, 3 + r() * 5, 0.9, 0.5, r); }
    const chip = chips([[14, 30, 1.8], [50, 18, 1.3], [33, 48, 1.1]], 4024);
    return bake(H, (x, y) => {
      let c = shade([52, 66, 58], 1 + tone(x, y) * 0.1 + peel(x, y) * 0.03);
      const k = chip(x, y);
      if (k === 2) c = [96, 98, 96]; else if (k === 1) c = mix(c, [110, 90, 80], 0.5);
      if (R.at(x, y) > 0.05) c = mix(c, [124, 80, 50], Math.min(0.6, R.at(x, y)));
      if (A.at(x, y) > 0.04) c = mix(c, [122, 104, 50], Math.min(0.55, A.at(x, y) * 1.1));
      return c;
    }, 0.8, { cavity: 0.15, gloss: 0.1 });
  };

  // Resin bed seen through the sight glass (the face is stretched, so the beads are drawn large): packed amber spheres in
  // a staggered pack with a little jitter, each a lit ball with a glint; the liquor above, a clear pale blue, then the
  // yellow band of uranium-loaded beads and the barren brown resin below, the band edges wavering rather than ruled.
  // Light glints on the glass down the left.
  T['uranium_ion_exchange/resin'] = () => {
    const r = rng(4031), H = field(W, W), wob = fbm(4032, W, W, [32, 16, 8], [1, 0.6, 0.3]), fine = fbm(4033, W, W, [8, 4], [1, 0.6]);
    const B = new Float32Array(W * W), PR = 5;      // PR px pitch
    const owner = (x, y) => B[wrap(y, W) * W + wrap(x, W)];
    for (let row = 0, y = 0; y < W + PR; row++, y += PR * 0.88) {
      for (let x = (row % 2) * PR / 2; x < W + PR; x += PR) {
        const cx = x + (r() - 0.5) * 1.2, cy = y + (r() - 0.5) * 1.2, rad = PR * 0.55;
        for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
          const px = Math.floor(cx) + i, py = Math.floor(cy) + j, d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / rad;
          if (d < 1) { const h = Math.sqrt(1 - d * d) * 1.8 + r() * 0.0; if (py >= 0 && py < W && px >= 0 && px < W && h > B[py * W + px]) B[py * W + px] = h; }
        }
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, B[y * W + x]);
    const edge = (y, x) => y + wob(x, y) * 7;
    return bake(H, (x, y) => {
      const e = edge(y, x), liquid = e < 10;
      let base = liquid ? [150, 186, 200] : e < 32 ? [214, 186, 40] : [150, 92, 40];
      if (!liquid && e > 28 && e < 36) base = mix([214, 186, 40], [150, 92, 40], smooth(28, 36, e));
      if (!liquid && e < 14) base = mix([150, 186, 200], base, smooth(10, 14, e));
      let c = shade(base, 1 + fine(x, y) * 0.1);
      if (!liquid && B[y * W + x] === 0) c = shade(c, 0.5);      // gap between beads
      if (x > 3 && x < 7) c = mix(c, [236, 240, 238], 0.14);        // reflection on the glass
      return c;
    }, 0.9, { cavity: 0.25, gloss: 0.5 });
  };

  // Acid liquor line: the pipework is GOST 14202 orange (acids) enamel brushed on steel, brush furrows along x, a sag where
  // the coat ran, chips to the grey primer with rust and a stain run below them, a dusty film settled in the furrows.
  T['uranium_ion_exchange/acid'] = () => {
    const r = rng(4041), H = field(W, W), R = field(W, W);
    const brush = streakX(r, 2, 8), fine = streakX(r, 1, 4), wave = fbm(4042, W, W, [32, 16], [1, 0.5]), tone = fbm(4043, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (brush(x, y) - 0.5) * 0.45 + (fine(x, y) - 0.5) * 0.2 + wave(x, y) * 0.3);
    const sag = [[20, 18, 1.5, 9], [49, 40, 1.1, 7]];
    for (const [sx, sy, hw, len] of sag) for (let t = 0; t < len; t++) { const w = hw * (0.75 + 0.25 * t / len); for (let j = -3; j <= 3; j++) { const q = Math.abs(j + 0.5) / w; if (q < 1) H.add(sx + j, sy + t, (1 - q * q) * (0.4 + 0.5 * t / len)); } dab(H, sx, sy + len, hw * 1.1, 0.7); }
    const fl = [[44, 10, 2.2], [9, 44, 1.5], [30, 56, 1]];
    for (const [cx, cy, s] of fl) { dab(R, cx, cy, s * 2.2, 0.5); smear(R, cx, cy + s, 5 + r() * 8, 0.6 + s * 0.4, 0.8, r); }
    const chip = chips(fl, 4044);
    return bake(H, (x, y) => {
      let c = shade([196, 112, 40], 1 + tone(x, y) * 0.1 + (brush(x, y) - 0.5) * 0.06);
      const k = chip(x, y);
      if (k === 2) c = mix([128, 130, 132], [138, 140, 140], tone(x, y) + 0.5); else if (k === 1) c = mix(c, [120, 90, 70], 0.55);
      const rust = R.at(x, y);
      if (rust > 0.05 && k !== 2) c = mix(c, [128, 70, 36], Math.min(0.6, rust));
      return c;
    }, 0.8, { cavity: 0.15, gloss: 0.12 });
  };

  const MAT = {
    vc: { tex: 'vitrification_melter/casing', P: 16 }, melt: { tex: 'vitrification_melter/melt', P: 16 },
    ix: { tex: 'uranium_ion_exchange/shell', P: 16 }, rs: { tex: 'uranium_ion_exchange/resin', P: 16 },
    ac: { tex: 'uranium_ion_exchange/acid', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
  };
  const mk = (p) => Object.assign(new PCART.Model(MAT, {}), { particle: p });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function melter() {
    const m = mk('vitrification_melter/casing');
    const full = (t) => ({ tex: t, uv: [0, 0, 16, 16] });
    for (const x of [1, 13.6]) for (const z of [1.6, 13]) m.box(`leg_${x}_${z}`, [x, 0, z], [x + 1.4, 5, z + 1.4], 'ci', { split: '' });
    m.box('casing', [1, 5, 1.6], [15, 13.4, 14.4], 'vc');
    m.box('lid', [0.6, 13.4, 1.2], [15.4, 14.4, 14.8], 'ci', { split: '' });
    // electrodes down through the lid, bus bars and clamps
    for (const x of [3.6, 7.4, 11.2]) {
      m.box(`electrode_${x}`, [x, 14.4, 6.4], [x + 1.2, 15.2, 9.6], 'st', { split: '' });
      m.box(`busbar_${x}`, [x + 0.2, 15.2, 7.4], [x + 1, 16, 15.4], 'br', { split: '' });
    }
    // feed and off-gas at the back
    m.box('feed', [11.6, 14.4, 11.6], [13, 16, 13], 'ac', { split: '' });
    m.box('offgas', [2, 14.4, 11.2], [6, 16, 16], 'st', { split: '' });
    // cooling water to the jacket panels (green)
    m.box('cw_e', [15, 6, 4], [15.8, 12.6, 4.8], 'green', { split: '' });
    m.box('cw_w', [0.2, 6, 11], [1, 12.6, 11.8], 'green', { split: '' });
    // view port onto the melt, its shutter hinged above
    m.box('glow_view', [5.6, 8.6, 1.2], [10.4, 11, 1.6], 'melt', { split: '', face: { north: full('vitrification_melter/melt') } });
    m.box('port_frame', [5, 8, 1.3], [11, 8.6, 1.6], 'ci', { split: '' });
    m.box('shutter', [5, 11, 1], [11, 12.4, 1.6], 'ci', { split: '' });
    // pour spout and the glass running into the canister between the legs
    m.box('spout', [7, 4, 1.2], [9, 5.4, 6], 'ci', { split: '' });
    m.box('glow_stream', [7.7, 3.2, 4.6], [8.3, 4, 5.2], 'melt', { split: '' });
    m.cylY('canister', [8, 6], 3, 0, 3.2, 'st', { cap: 'vitrification_melter/melt' });
    m.box('canister_hoop', [4.8, 2.4, 2.8], [11.2, 2.8, 9.2], 'ci', { split: '' });
    return m;
  }

  function ionExchange() {
    const m = mk('uranium_ion_exchange/shell');
    const full = (t) => ({ tex: t, uv: [0, 0, 16, 16] });
    for (const [x, z] of [[2.4, 2.4], [12.6, 2.4], [2.4, 12.6], [12.6, 12.6]]) m.box(`leg_${x}_${z}`, [x, 0, z], [x + 1, 3, z + 1], 'ci', { split: '' });
    m.ringY('support_ring', C, 6.4, 1, 2.4, 3.2, 'ci');
    m.cylY('bottom', C, 4.6, 2.4, 3.4, 'ix', { bottom: true });
    m.cylY('shell', C, 5.6, 3.4, 13.4, 'ix');
    m.cylY('flange_lo', C, 6.2, 3.4, 4.2, 'ci', { bottom: true, cap: 'material/cast_iron' });
    m.cylY('flange_hi', C, 6.2, 12.6, 13.4, 'ci', { bottom: true, cap: 'material/cast_iron' });
    m.cylY('top', C, 4.6, 13.4, 14.4, 'ix', { cap: 'material/cast_iron' });
    m.box('sight_glass', [6.2, 5, 2.2], [9.8, 11.6, 2.6], 'rs', { split: '', face: { north: full('uranium_ion_exchange/resin') } });
    m.box('sight_frame_l', [5.6, 4.6, 2.3], [6.2, 12, 2.8], 'st', { split: '' });
    m.box('sight_frame_r', [9.8, 4.6, 2.3], [10.4, 12, 2.8], 'st', { split: '' });
    // liquor in at the top from the east, barren solution out at the bottom to the west, eluent line
    m.box('inlet', [9, 14.4, 7.2], [16, 15.8, 8.6], 'ac', { split: '' });
    m.box('inlet_down', [9, 13.4, 7.2], [10.4, 15.8, 8.6], 'ac', { split: '' });
    m.box('inlet_valve', [12.6, 14, 6.6], [14.2, 16, 9.2], 'red', { split: '' });
    m.box('outlet', [0, 1, 7.2], [7, 2.4, 8.6], 'ac', { split: '' });
    m.box('eluent', [13.4, 3, 11], [14.6, 12, 12.2], 'yel', { split: '' });
    m.box('eluent_valve', [13, 6, 10.6], [15, 7.6, 12.6], 'red', { split: '' });
    m.box('vent', [7.4, 14.4, 4], [8.6, 16, 5.2], 'st', { split: '' });
    return m;
  }

  const BUILDS = {
    vitrification_melter: { model: melter, cat: 'waste' },
    uranium_ion_exchange: { model: ionExchange, cat: 'hydrometallurgy' },
  };

  window.VIT = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java),
    exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java); }
      return out;
    },
    preview(root) { return PCART.realize(root, melter().merge(ionExchange(), 20, 0, 0, 'i_'), 'vit_preview'); },
  };
})();
