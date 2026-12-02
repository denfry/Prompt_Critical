// PUREX cell face, hand-authored for Blockbench. Replaces the borrowed hot_cell model.
// Load inside Blockbench desktop, after pcart.js and plantkit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/radiochemistry/purex_cell.author.js', 'utf8'))
//   PUREX.paint('<repo>'); PUREX.build('<repo>', id); PUREX.save('<repo>', id)   for purex_cell, purex_cell_running
//
// One block of the canyon wall seen from the operating gallery, facade north: heavy concrete with a decontaminable
// enamel dado, an oil-filled lead-glass window in its steel frame, two master-slave manipulators through the wall
// above it with their arms and grips hanging on the gallery side, a stainless drip tray, the "cell occupied" lamp
// and the intercom. While the line runs the cell lights are on behind the glass and show the pulsed column.
(function () {
  // ------------------------------------------------------------ painters of the art restyle (4 px per model unit)
  // PCART.relief carries the height field and the lighting; the helpers below are the marks that machine paint and
  // sheet metal share: round dents, runs of oil and rust from a bolt or a chip, brush streaks, chipped enamel.
  const RL = (() => {
    const { rng } = PCART, { fbm, field, bake, shade } = PCART.relief;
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
    const streaks = (r, w, h, g, sx) => { const n = PCART.vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); };
    // Paint knocked off in flakes: 2 inside (bare metal), 1 on the rim (primer), 0 on the paint.
    function chips(W, list, seed) {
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
    // Enamel over cast or rolled metal: the faint wave of the filler, orange peel, a few flakes knocked through the
    // primer with rust bleeding out of the bare metal and running down, oil weeping in dark runs, brush furrows when
    // o.brush. o: chips (count), oil (runs), rust (0..1), gloss, primer, sand (casting tooth amplitude).
    function enamel(W, seed, base, o = {}) {
      const s = W / 64, r = rng(seed), H = field(W, W), R = field(W, W), G = field(W, W);
      const wave = fbm(seed + 1, W, W, [W / 2, W / 4], [1, 0.5]), peel = fbm(seed + 2, W, W, [W / 8, W / 16], [1, 0.8]);
      const tint = fbm(seed + 3, W, W, [W / 4, W / 8, W / 16], [1, 0.6, 0.3]), brush = streaks(r, W, W, 2, 8), sand = fbm(seed + 4, W, W, [W / 2], [1]);
      const fl = [], nch = o.chips == null ? 4 : o.chips;
      for (let i = 0; i < nch; i++) {
        const sz = (0.9 + r() * r() * 1.8) * s, cx = r() * W, cy = r() * W;
        fl.push([cx, cy, sz]);
        if (o.rust !== 0) { dab(R, cx, cy, sz * 2.2, 0.5); smear(R, cx, cy + sz, (5 + r() * 9) * s, 0.6 + sz * 0.4, 0.9, r); }
      }
      for (let i = 0; i < (o.oil || 0); i++) smear(G, r() * W, r() * W, (10 + r() * 18) * s, (1 + r()) * s, 1.1, r);
      const chip = chips(W, fl, seed + 5), primer = o.primer || [122, 118, 110], bare = [84, 80, 76];
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const k = chip(x, y);
        H.set(x, y, wave(x, y) * 0.8 + peel(x, y) * 0.18 + (o.brush ? (brush(x, y) - 0.5) * 0.3 : 0) + sand(x, y) * (o.sand || 0) - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0));
      }
      return bake(H, (x, y) => {
        const k = chip(x, y);
        let c = k === 2 ? bare : k === 1 ? primer : shade(base, (1 + tint(x, y) * 0.1) * (1 + wave(x, y) * 0.04));
        const rust = Math.min(1, R.at(x, y));
        if (rust > 0.05) c = mix2(c, [116, 62, 36], rust * (k === 2 ? 0.8 : 0.5));
        const g = Math.min(1, G.at(x, y));
        if (g > 0.05) c = mix2(shade(c, 1 - 0.18 * g), [60, 50, 34], 0.15 * g);
        return c;
      }, 0.8, { gloss: o.gloss == null ? 0.2 : o.gloss, cavity: 0.12 });
    }
    const mix2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    return { wd, dab, smear, streaks, chips, enamel, mix2 };
  })();
  const path = require('path');
  const { rng, img, put, add, mix, writePng } = PCART;
  const mk = () => Object.assign(new PCART.Model(PLANT.MAT, {
    parts: PLANT.PARTS, own: { tex: 'purex_cell/parts', size: 64, rects: { glass: [0, 0, 32, 24], glass_lit: [32, 0, 32, 24] } },
  }), { particle: 'plant/concrete' });

  // Lead glass of the window, 32 x 24 px a pane (64 px atlas): a thick slab of deep yellow-green glass in oil, its edges
  // greener where the glass is thickest, faint striae, the gallery lights reflected in a soft diagonal band and a bright
  // streak at the left edge. Dark when the cell is unlit with only the pulsed column showing as a shadow; lit, the warm
  // cell light with the column, the flanges of its pulse legs, the cell floor and a pipe rack in silhouette.
  function paint(root) {
    const { fbm } = PCART.relief, { mix2 } = RL, im = img(64, 64);
    const stria = fbm(1401, 32, 24, [8, 4], [1, 0.6]);
    const col = (x, y) => x >= 10 && x <= 13 && y > 2, flange = (x, y) => x >= 8 && x <= 15 && ((y >= 6 && y <= 7) || (y >= 16 && y <= 17));
    const rack = (x, y) => (x >= 21 && x <= 29 && ((y >= 12 && y <= 13) || (y >= 16 && y <= 17))) || ((x === 22 || x === 28) && y >= 12 && y <= 21);
    for (const lit of [0, 1]) for (let y = 0; y < 24; y++) for (let x = 0; x < 32; x++) {
      let c = lit ? mix2([232, 218, 140], [150, 150, 84], y / 24) : mix2([46, 58, 40], [26, 32, 24], y / 24);
      if (lit) {
        const glow = Math.max(0, 1 - Math.hypot(x - 14, y - 10) / 22); c = mix2(c, [255, 236, 150], glow * 0.35);
        if (y >= 20) c = mix2([96, 96, 80], [120, 118, 90], (y - 20) / 4);
        if (col(x, y)) c = x === 10 ? [104, 106, 92] : [64, 66, 56];
        if (flange(x, y)) c = y % 2 ? [56, 58, 48] : [92, 94, 80];
        if (rack(x, y)) c = [74, 76, 62];
      } else {
        if (col(x, y) || flange(x, y)) c = mix2(c, [14, 18, 14], 0.5);
        if (rack(x, y)) c = mix2(c, [14, 18, 14], 0.35);
      }
      const edge = Math.min(x, 31 - x, y, 23 - y); if (edge < 3) c = mix2(c, lit ? [96, 110, 50] : [18, 26, 16], (3 - edge) / 3 * 0.45);
      c = c.map((v) => v * (1 + (stria(x, y) - 0.5) * 0.08));
      const band = Math.abs(x - y * 0.9 - 8), refl = band < 2 ? 0.2 : band < 4 ? 0.09 : 0;
      c = mix2(c, lit ? [255, 250, 220] : [190, 200, 190], refl * (lit ? 0.5 : 0.7));
      if (x === 2 && y > 1 && y < 12) c = mix2(c, [230, 236, 226], lit ? 0.18 : 0.3);
      if (x === 3 && y > 1 && y < 12) c = mix2(c, [230, 236, 226], 0.08);
      PCART.put(im, lit * 32 + x, y, c);
    }
    writePng(im, path.join(root, PCART.ASSETS, 'textures/block/purex_cell/parts.png'));
    return 1;
  }

  function cell(running) {
    const m = mk();
    m.box('wall', [0, 2.5, 0], [16, 16, 16], 'conc', { hide: ['south'] });
    m.box('dado', [0, 0, -0.2], [16, 2.5, 16], 'light', { hide: ['south'] });
    m.box('frame', [2.6, 5.6, -0.8], [13.4, 12.4, 0], 'frame', {});
    m.decal(running ? 'glow_glass' : 'glass', [3.4, 6.4, -0.9], [12.6, 11.6, -0.8], 'frame', 'north', running ? 'own.glass_lit' : 'own.glass',
      { hide: ['south', 'east', 'west', 'up', 'down'] });
    for (const [x, y] of [[3, 6], [12.6, 6], [3, 11.6], [12.6, 11.6]]) m.box(`frame_bolt_${x}_${y}`, [x, y, -1], [x + 0.4, y + 0.4, -0.8], 'st', { split: '' });
    // master-slave manipulators: wall sleeves over the window, master arms, grips
    for (const x of [4.6, 10.2]) {
      m.box(`sleeve_${x}`, [x, 13, -1.2], [x + 1.6, 14.6, 0], 'frame', { split: '' });
      m.box(`through_tube_${x}`, [x + 0.3, 13.3, -3.6], [x + 1.3, 14.3, -1.2], 'bright', { split: '' });
      m.box(`elbow_${x}`, [x + 0.2, 12.6, -4.2], [x + 1.4, 14.6, -3.4], 'st', { split: '' });
      m.box(`arm_${x}`, [x + 0.45, 7.2, -4], [x + 1.15, 12.6, -3.6], 'bright', { split: '' });
      m.box(`grip_${x}`, [x + 0.2, 5.8, -4.3], [x + 1.4, 7.2, -3.3], 'rubber', { split: '' });
      m.box(`trigger_${x}`, [x + 0.5, 6.2, -4.6], [x + 1.1, 6.8, -4.3], 'p_steam', { split: '' });
    }
    m.box('drip_tray', [2, 0, -4.8], [14, 0.6, 0], 'bright', { split: '' });
    m.box('tray_lip', [2, 0.6, -4.8], [14, 1, -4.5], 'bright', { split: '' });
    // occupied lamp, intercom, the radiation sign and the cell tag
    m.box('lamp_box', [0.8, 13, -0.6], [2.4, 14.6, 0], 'light', { split: '' });
    m.decal(running ? 'glow_lamp' : 'lamp', [1.2, 13.4, -0.7], [2, 14.2, -0.6], 'light', 'north', running ? 'lamp_amber' : 'lamp_green',
      { hide: ['south'] });
    m.box('intercom', [13.8, 8.4, -0.6], [15.4, 11, 0], 'light', { split: '' });
    m.decal('intercom_grille', [14, 9.6, -0.7], [15.2, 10.8, -0.6], 'light', 'north', 'vent', { hide: ['south'] });
    m.decal('trefoil', [13.8, 12.6, -0.2], [15.6, 14.4, 0], 'conc', 'north', 'trefoil', { hide: ['south'] });
    m.decal('cell_tag', [5.6, 3.4, -0.3], [10.4, 4.8, -0.2], 'light', 'north', 'tag', { hide: ['south'] });
    return m;
  }

  const BUILDS = { purex_cell: { model: () => cell(false) }, purex_cell_running: { model: () => cell(true) } };
  window.PUREX = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'radiochemistry', id, BUILDS[id].java),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'radiochemistry', id, BUILDS[id].java); }
      return out;
    },
  };
})();
