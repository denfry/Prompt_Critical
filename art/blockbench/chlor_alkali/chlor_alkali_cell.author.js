// Diaphragm chlor-alkali cell (Hooker / BGK type, as DiaphragmCellRoom models it), hand-authored for Blockbench.
// Replaces the procedural placeholder from spec_mining.py (which sat in reagents/).
// Load inside Blockbench desktop, after pcart.js and plantkit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/chlor_alkali/chlor_alkali_cell.author.js', 'utf8'))
//   CELL.paint('<repo>'); CELL.build('<repo>', id); CELL.save('<repo>', id)   for chlor_alkali_cell, _running
//
// One block, facade north. The cell stands on porcelain insulators: the anode base with the DSA anodes and their
// copper bar (west), the steel cathode box carrying the asbestos diaphragm, the concrete cover. Brine drips in
// through the feeder on the cover; chlorine leaves the cover up an FRP riser to the yellow header, hydrogen leaves
// the cathode box (yellow with a red ring), and the cell liquor runs out of the swan-neck percolator on the north
// face into the collecting trough. Points used by code (CellRoomBlockEntity): percolator mouth (11.5, 3.3, 1).
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, writePng } = PCART;
  const mk = () => Object.assign(new PCART.Model(Object.assign({}, PLANT.MAT, {
    cu: { tex: 'chlor_alkali_cell/copper', P: 16 }, porc: { tex: 'chlor_alkali_cell/porcelain', P: 16 },
  }), { parts: PLANT.PARTS }), { particle: 'plant/green' });

  // Relief painting at 4 px per model unit (PCART.relief); local helpers as in the other chlor-alkali scripts:
  // scatter = sites, blobs = wobbly patches as a mask rising from 0 at the outline to 1 at the centre, runs = streaks
  // running down from a source, strongest at the top. All wrapped, so the tiles run on.
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  function scatter(n, seed, W, rmin, rmax, place) {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const b = { x: r() * W, y: r() * W, rad: rmin + r() * (rmax - rmin), p: [r() * 6.28, r() * 6.28, r() * 6.28], u: r(), v: r() };
      if (place) place(b, r, i);
      out.push(b);
    }
    return out;
  }
  function blobs(W, list) {
    const M = new Float32Array(W * W);
    for (const b of list) {
      const ex = b.sx || 1, ey = b.sy || 1, R = Math.ceil(b.rad * 1.7 * Math.max(ex, ey)) + 1, bx = Math.floor(b.x), by = Math.floor(b.y);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const dx = bx + i + 0.5 - b.x, dy = by + j + 0.5 - b.y, a = Math.atan2(dy, dx);
        const w = 1 + 0.3 * Math.sin(2 * a + b.p[0]) + 0.2 * Math.sin(3 * a + b.p[1]) + 0.12 * Math.sin(5 * a + b.p[2]);
        const d = Math.hypot(dx / ex, dy / ey) / (b.rad * w);
        if (d < 1) { const k = wrap(by + j, W) * W + wrap(bx + i, W); M[k] = Math.max(M[k], 1 - d); }
      }
    }
    return M;
  }
  function runs(W, list, seed) {
    const r = rng(seed), M = new Float32Array(W * W);
    for (const s of list) {
      let x = s.x;
      for (let t = 0; t < s.len; t++) {
        const f = (s.amt == null ? 1 : s.amt) * Math.pow(1 - t / s.len, 0.7), wd = Math.max(0.45, s.wid * (1 - 0.5 * t / s.len));
        for (let i = Math.floor(x - wd - 1); i <= Math.ceil(x + wd + 1); i++) {
          const p = Math.max(0, 1 - Math.abs(i + 0.5 - x) / (wd + 0.5));
          if (p > 0) { const k = wrap(s.y + t, W) * W + wrap(i, W); M[k] = 1 - (1 - M[k]) * (1 - f * p); }
        }
        x += (r() - 0.5) * 0.6;
      }
    }
    return M;
  }

  // Copper bus bars and flexible links, 64 px for the 1 m tile. Rolled bar darkened by the warm, chlorine-laden
  // cell room to an uneven brown oxide, rubbed back to salmon copper where clamps and spanners went, pitted dark
  // by small arcs at the contact faces, green basic copper chloride grown in crusts and weeping down from them, and
  // white specks of dried brine.
  function copper() {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(1210, W, W, [32, 12], [0.5, 0.25]), ox = fbm(1211, W, W, [48, 24], [0.1, 0.05]), fine = fbm(1212, W, W, [3, 1.5], [1, 0.6]);
    const rolled = PCART.vnoise(rng(1219), W, 8, 2);
    // rubbed salmon only where clamps and spanners went: small patches at the bolted joints
    const rub = blobs(W, scatter(4, 1213, W, 1.5, 2.8, (b) => { b.sx = 1.6; b.sy = 0.7; }));
    // arc pits along one contact face line, 4-6 of them
    const pits = blobs(W, scatter(5, 1214, W, 0.35, 0.55, (b, q, i) => { b.x = 38 + i * 4 + (q() - 0.5) * 2; b.y = 44 + (q() - 0.5) * 1.5; }));
    // copper chloride is a thin powdery bloom in the joints (flex-to-bar contact around row 45, bar top around row 40)
    const green = scatter(3, 1215, W, 1.5, 3, (b, q, i) => { b.x = 26 + q() * 12; b.y = i === 0 ? 40.5 : 45 + i * 0.6; b.sx = 1.5; b.sy = 0.8; });
    const G = blobs(W, green), gedge = fbm(1218, W, W, [6, 3], [0.5, 0.3]);
    const gm = (i, x, y) => smooth(0.2, 0.6, G[i] * 1.3 + gedge(x, y));
    const GR = runs(W, green.slice(0, 2).map((b) => ({ x: b.x, y: b.y + b.rad * 0.5, len: 4 + b.u * 4, wid: 1.0, amt: 0.3 })), 1216);
    const salt = blobs(W, scatter(6, 1217, W, 0.4, 0.8));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      const g = gm(i, x, y);
      H.set(x, y, wave(x, y) + fine(x, y) * 0.12 - pits[i] * 0.6 + g * 0.12 + salt[i] * 0.4);
    }
    return bake(H, (x, y) => {
      const i = I(x, y), o = ox(x, y);
      let c = mix([142, 92, 66], [134, 88, 63], Math.max(0, Math.min(1, 0.5 + o * 3)));
      c = shade(c, 1 + fine(x, y) * 0.05 + (rolled(0, y / 8) - 0.5) * 0.06);
      if (rub[i] > 0) c = mix(c, [214, 136, 96], Math.min(0.7, rub[i] * 1.4));
      if (pits[i] > 0) c = mix(c, shade([142, 92, 66], 0.6), Math.min(0.8, pits[i] * 2));
      if (GR[i] > 0) c = mix(c, [128, 160, 140], Math.min(0.3, GR[i] * 0.5));
      const g = gm(i, x, y);
      if (g > 0) c = mix(c, [128, 160, 140], g * 0.75);
      if (salt[i] > 0) c = mix(c, [214, 214, 206], Math.min(0.7, salt[i] * 2));
      return c;
    }, 0.6, { gloss: 0.2 });
  }
  // Glazed brown porcelain of the insulators the cell stands on: sheds every 6.4 px, phased so the 1.2-unit-high
  // insulator (rows 57-62) shows one whole shed, its gently sloped top lit, the lip catching the light and the
  // underside in shadow. The glaze runs thick and dark in the grooves and thin and pale over the lips; a couple of
  // lips are chipped to the white body; dust lies on the upper slopes and dried brine has run down the rest.
  function porcelain() {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W), P = 6.4, Y0 = 56.5;
    const r = rng(1203), drip = PCART.vnoise(r, W, 8, 2), dust = fbm(1220, W, W, [12, 5], [1, 0.5]);
    const f = (y) => { const t = ((y + 0.5 - Y0) % P + P) % P / P; return t; };
    const prof = (t) => (t < 0.6 ? Math.sin(t / 0.6 * Math.PI / 2) : Math.cos((t - 0.6) / 0.4 * Math.PI / 2)) * 1.8;
    const chips = blobs(W, [{ x: 14, y: Y0 + 0.6 * P - 0.5, rad: 1.4, sx: 1.6, sy: 0.7, p: [1, 2, 3] }, { x: 47, y: Y0 + 0.6 * P - 0.5 - 3 * P, rad: 1.1, sx: 1.5, sy: 0.7, p: [2, 3, 1] }]);
    const brine = runs(W, scatter(5, 1221, W, 0, 1).map((b) => ({ x: b.x, y: b.y, len: 6 + b.u * 10, wid: 0.6, amt: 0.5 })), 1222);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      H.set(x, y, prof(f(y)) + (drip(x, y / 8) - 0.5) * 0.15 - chips[i] * 0.8);
    }
    return bake(H, (x, y) => {
      const i = I(x, y), t = f(y), lip = Math.max(0, 1 - Math.abs(t - 0.6) / 0.18);
      let c = mix([96, 48, 28], [140, 80, 50], Math.max(0, Math.min(1, prof(t) / 1.8 * 0.6 + lip * 0.5)));
      c = shade(c, 1 + (drip(x, y / 8) - 0.5) * 0.12);
      if (t < 0.55 && dust(x, y) > 0) c = mix(c, [134, 118, 100], Math.min(0.3, dust(x, y) * 0.6));
      if (brine[i] > 0) c = mix(c, [176, 170, 160], Math.min(0.45, brine[i] * 0.6));
      if (chips[i] > 0) c = mix([206, 200, 188], [176, 170, 160], chips[i]);
      return c;
    }, 0.7, { gloss: 0.55, cavity: 0.12 });
  }

  function paint(root) {
    const dir = path.join(root, PCART.ASSETS, 'textures/block/chlor_alkali_cell');
    writePng(copper(), path.join(dir, 'copper.png'));
    writePng(porcelain(), path.join(dir, 'porcelain.png'));
    return 2;
  }

  function cell(running) {
    const m = mk();
    m.box('skid', [0.5, 0, 1], [15.5, 0.6, 15], 'frame', {});
    for (const [x, z] of [[1.5, 2.5], [12.5, 2.5], [1.5, 11.5], [12.5, 11.5]]) m.box(`insulator_${x}_${z}`, [x, 0.6, z], [x + 2, 1.8, z + 2], 'porc', { split: '' });
    m.box('anode_base', [1, 1.8, 2], [15, 4, 14], 'frame', {});
    m.box('cathode', [0.6, 4, 1.6], [15.4, 10, 14.4], 'green', {});
    for (const y of [4, 9.4]) m.box(`flange_${y}`, [0.3, y, 1.3], [15.7, y + 0.6, 14.7], 'frame', { split: '' });
    for (const x of [3, 8, 13]) m.box(`stiffener_${x}`, [x, 4.6, 1.2], [x + 0.6, 9.4, 1.6], 'frame', { split: '' });
    m.box('cover', [1, 10, 2], [15, 12.5, 14], 'conc', {});
    // anode bar west, cathode bar and its flexible links east
    m.box('anode_bar', [0, 1.8, 6], [1, 6, 10], 'cu', { split: '' });
    m.box('anode_bar_down', [0, 0, 6.5], [1, 1.8, 9.5], 'cu', { split: '' });
    m.box('cathode_bar', [15.4, 5, 5.5], [16, 8.5, 10.5], 'cu', { split: '' });
    for (const z of [6.2, 8.2]) m.box(`flex_${z}`, [15.6, 0, z], [16, 5, z + 1.4], 'cu', { split: '' });
    // brine feeder on the cover, brine from the brown header at the back
    m.box('feeder', [3, 12.5, 9], [5.5, 14.5, 11.5], 'frp', { split: '' });
    m.box('feeder_cap', [2.8, 14.5, 8.8], [5.7, 15, 11.7], 'rubber', { split: '' });
    m.box('brine_drop', [3.8, 15, 9.8], [4.7, 16, 13.4], 'p_liq', { split: '' });
    m.box('brine_header', [0, 15, 13.4], [16, 16, 14.4], 'p_liq', { split: '' });
    // chlorine: FRP riser off the cover to the yellow header
    m.box('cl2_riser', [7.4, 12.5, 7.4], [9, 15, 9], 'frp', { split: '' });
    m.box('cl2_header', [0, 14.8, 7.2], [16, 16, 8.6], 'p_gas', { split: '' });
    // hydrogen from the cathode box, yellow with a red ring
    m.box('h2_out', [12.6, 10, 12.2], [13.8, 15.6, 13.4], 'p_gas', { split: '' });
    m.box('h2_band', [12.5, 13, 12.1], [13.9, 13.6, 13.5], 'p_steam', { split: '' });
    // swan-neck percolator on the north face and the liquor trough
    m.box('perc_out', [10.9, 5, 0.6], [12.1, 6.2, 1.6], 'p_alk', { split: '' });
    m.box('perc_neck', [10.9, 3.4, 0.6], [12.1, 6.2, 1.4], 'p_alk', { split: '' });
    m.box('trough', [8, 1.8, 0], [15, 2.6, 1.4], 'rubber', { split: '' });
    m.box('trough_lip', [8, 2.6, 0], [15, 2.9, 0.3], 'rubber', { split: '' });
    // brine head gauge glass, cell voltage box and its lamp, hazard sign
    m.box('head_gauge', [5.8, 12.5, 2.2], [6.4, 15.5, 2.8], 'frp', { split: '' });
    m.box('volt_box', [1.6, 6, 1], [5.4, 8.8, 1.6], 'light', { split: '' });
    m.decal('volt_tag', [1.9, 6.3, 0.9], [4.1, 7.5, 1], 'light', 'north', 'tag', { hide: ['south'] });
    m.decal(running ? 'glow_volt_lamp' : 'volt_lamp', [4.3, 7.7, 0.9], [5.1, 8.5, 1], 'light', 'north', running ? 'lamp_green' : 'lamp_amber',
      { hide: ['south'] });
    m.decal('warning', [6.6, 10, 1.8], [9.4, 12.4, 2], 'conc', 'north', 'warning', { hide: ['south'] });
    return m;
  }

  const BUILDS = {
    chlor_alkali_cell: { model: () => cell(false) },
    chlor_alkali_cell_running: { model: () => cell(true) },
  };

  window.CELL = {
    ids: Object.keys(BUILDS),
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'chlor_alkali', id, BUILDS[id].java),
  };
  window.CELL.exportAll = (root, ids) => {
    const out = {};
    for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'chlor_alkali', id, BUILDS[id].java); }
    return out;
  };
})();
