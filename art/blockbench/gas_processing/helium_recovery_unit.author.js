// Helium recovery unit: cryogenic cold box for crude helium and a pressure-swing adsorption pair for the final
// purification, hand-authored for Blockbench. Replaces the borrowed helium_purifier model.
// Load inside Blockbench desktop, after pcart.js and plantkit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/gas_processing/helium_recovery_unit.author.js', 'utf8'))
//   HELIUM.paint('<repo>'); HELIUM.build('<repo>', id); HELIUM.save('<repo>', id)   for helium_recovery_unit, _running
//
// 2x2x1 (local x 0..32, y 0..32, z 0..16), controller at the lower west cell, facade north.
//   west: the cold box, a tall perlite-filled sheet casing on a plinth with its stiffeners, manhole, purge vent on
//         the roof and the frosted warm-end pipe stubs (frost only while running);
//   east: two adsorbers on skirts over the switching-valve skid, the vent silencer stack between them.
// Points used by code (HeliumRecoveryBlockEntity): cold box vent (8, 32, 8); PSA silencer top (25, 30, 4).
(function () {
  const path = require('path');
  const { rng, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const mk = () => Object.assign(new PCART.Model(Object.assign({}, PLANT.MAT, {
    box: { tex: 'helium_recovery_unit/cold_box', P: 16 }, frost: { tex: 'helium_recovery_unit/frost', P: 16 },
  }), { parts: PLANT.PARTS }), { particle: 'helium_recovery_unit/cold_box' });

  // ------------------------------------------------------------------ relief painting, 64 px a block
  // Height field plus albedo, lit from the top left and baked (PCART.relief); every helper wraps on the 64 px tile.
  const W = 64, wd = (d) => d - W * Math.round(d / W);
  function norm(f) {                       // rescaled to 0..1 over the tile, so a threshold means a share of the area
    let lo = 1e9, hi = -1e9;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const v = f(x, y); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return (x, y) => (f(x, y) - lo) / (hi - lo || 1);
  }
  // What runs down a face (+y) from each source [x, y, length, width, strength]: narrows, wanders a little, fades.
  function runs(src, seed) {
    const m = new Float32Array(W * W), r = rng(seed);
    for (const [x0, y0, len, w0, k] of src) {
      let x = x0;
      for (let t = 0; t < len; t++) {
        const f = 1 - t / len, w = w0 * (0.35 + 0.65 * f);
        for (let i = -Math.ceil(w); i <= Math.ceil(w); i++) {
          const a = Math.max(0, 1 - Math.abs(i) / (w + 1)) ** 1.5 * f * k, j = wrap(y0 + t, W) * W + wrap(Math.round(x + i), W);
          m[j] = Math.max(m[j], a);
        }
        if (r() < 0.12) x += r() < 0.5 ? -0.5 : 0.5;
      }
    }
    return (x, y) => m[wrap(y, W) * W + wrap(x, W)];
  }

  // Cold box casing: 5 mm sheet welded to a frame of stiffeners, painted pale blue-grey. The thin sheet has pulled
  // into shallow pillows between the stiffeners and takes the light unevenly; a horizontal butt weld crosses every
  // block, its rippled bead under the paint with a shrinkage groove either side. The casing sweats where the perlite
  // has settled: rust has started at the weld toe and in two scrapes left by scaffold tubes, and bled down, and condensate has carried grey
  // grime down from the bead, which catches the dirt, in long thin streaks.
  function coldBox() {
    const H = field(W, W), r = rng(1601);
    const dish = fbm(1602, W, W, [32, 16], [1.1, 0.45]), peel = fbm(1603, W, W, [4, 2], [0.1, 0.06]), fade = norm(fbm(1604, W, W, [32, 16, 8], [1, 0.5, 0.3]));
    const seam = (x) => 30 + Math.sin(x * 2 * Math.PI / 64 + 0.4) * 0.6;
    const knocks = [[12, 47, 2.0], [51, 9, 1.3]], edge = fbm(1605, W, W, [4, 2], [1, 0.6]);
    const knock = (x, y) => { for (const [cx, cy, s] of knocks) { const e = Math.hypot(wd(x + 0.5 - cx) * 0.45, wd(y + 0.5 - cy) * 1.6) + edge(x, y) * 1.0; if (e < s) return 1 - e / s; } return 0; };
    const toe = [23, 44];
    const rust = runs(knocks.map(([x, y, s]) => [x, y + 0.6, 8 + s * 5, s * 0.5, 0.5]).concat(toe.map((x) => [x, seam(x) + 2, 14 + r() * 10, 1.2, 0.5])), 1606);
    const grime = [];
    for (let i = 0; i < 9; i++) { const x = r() * W; grime.push([x, seam(x) + 2.5, 14 + r() * 26, 0.5 + r() * 1.1, 0.35 + r() * 0.45]); }
    const dirt = runs(grime, 1607);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ad = Math.abs(y + 0.5 - seam(x));
      let h = dish(x, y) + peel(x, y);
      if (ad < 1.9) h += 0.5 * Math.sqrt(1 - (ad / 1.9) ** 2) * (0.93 + 0.07 * Math.sin(x * 2 * Math.PI * 22 / 64));
      else if (ad < 5) h -= 0.2 * (1 - (ad - 1.9) / 3.1);
      if (knock(x, y) > 0) h -= 0.22;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const ad = Math.abs(y + 0.5 - seam(x)), k = knock(x, y);
      let c = shade([201, 208, 212], 0.97 + fade(x, y) * 0.06);
      if (ad < 1.9) c = shade(c, 0.98);
      if (k > 0.55) c = [112, 76, 54]; else if (k > 0) c = [150, 96, 74];
      const tr = toe.reduce((m, x0) => Math.max(m, smooth(3, 0, Math.abs(wd(x + 0.5 - x0)))), 0) * smooth(3, 1.4, ad) * (y + 0.5 > seam(x) ? 1 : 0.4);
      c = mix(c, [132, 90, 62], tr * 0.55);
      c = mix(c, [140, 98, 70], rust(x, y) * 0.6);
      return mix(c, [120, 124, 124], dirt(x, y) * 0.45);
    }, 0.7, { cavity: 0.14, gloss: 0.12 });
  }
  // Hoar frost on the warm-end stubs while cold helium flows: rime grown out of the humid air in a crust of nodules
  // heaped like a pile, blue shadow down in the crevices between them, feathery needles on the crests that catch the
  // light, and a few thin places where the frost is only a glaze and the grey-blue metal shows through.
  function frost() {
    const H = field(W, W), r = rng(1611), L = lumps(W, 420, 1612, 1.0, 2.6, 0.8);
    const drift = fbm(1615, W, W, [16, 8], [0.5, 0.3]), fine = fbm(1613, W, W, [4, 2], [0.2, 0.12]), thin = norm(fbm(1614, W, W, [16, 8, 4], [1, 0.6, 0.3])), N = field(W, W);
    for (let i = 0; i < 320; i++) {                        // needles: short straight crystals leaning up and outwards
      const x0 = r() * W, y0 = r() * W, a = -Math.PI / 2 + (r() - 0.5) * 2.2, len = 1.5 + r() * 2.5;
      for (let t = 0; t <= len; t += 0.5) N.set(Math.floor(x0 + Math.cos(a) * t), Math.floor(y0 + Math.sin(a) * t), 1);
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const l = L(x, y), g = smooth(0.04, 0.2, thin(x, y));
      H.set(x, y, (drift(x, y) + l.h * 0.22 + fine(x, y) + N.at(x, y) * 0.3 * (1 - l.crev)) * g);
    }
    return bake(H, (x, y) => {
      const l = L(x, y), g = smooth(0.04, 0.2, thin(x, y));
      let c = mix([234, 241, 246], [194, 211, 225], Math.min(1, l.crev * 0.8));
      c = shade(c, 0.98 + l.site.v * 0.04);
      if (N.at(x, y) && l.crev < 0.3) c = mix(c, [250, 252, 255], 0.5);
      return mix([156, 172, 186], c, 0.35 + 0.65 * g);
    }, 0.5, { cavity: 0.1 });
  }

  function paint(root) {
    const dir = path.join(root, PCART.ASSETS, 'textures/block/helium_recovery_unit');
    writePng(coldBox(), path.join(dir, 'cold_box.png'));
    writePng(frost(), path.join(dir, 'frost.png'));
    return 2;
  }

  function unit(running) {
    const m = mk();
    m.box('plinth', [0, 0, 0.5], [32, 1.5, 15.5], 'conc', { hide: ['down'] });
    // ---- cold box
    m.box('cold_box', [1, 1.5, 2], [15, 31, 14], 'box', {});
    for (const x of [1, 7.7, 14.4]) m.box(`stiffener_${x}`, [x - 0.3, 1.5, 1.6], [x + 0.3, 31, 2], 'frame', { split: 'y' });
    for (const y of [10, 20]) m.box(`girt_${y}`, [0.7, y, 1.6], [15.3, y + 0.6, 2], 'frame', { split: '' });
    m.box('roof_edge', [0.6, 31, 1.6], [15.4, 31.6, 14.4], 'frame', { split: '' });
    m.box('purge_vent', [7.2, 31.6, 7.2], [8.8, 32, 8.8], 'st', { split: '' });
    m.box('manhole', [3, 4, 1.4], [6.6, 8, 2], 'frame', { split: '' });
    for (const y of [4.4, 7.2]) m.box(`manhole_dog_${y}`, [2.6, y, 1.2], [7, y + 0.4, 1.4], 'st', { split: '' });
    m.decal('nameplate', [9, 22, 1.8], [13, 24, 2], 'box', 'north', 'plate', { hide: ['south'] });
    m.decal('gauge', [9.2, 12, 1.8], [11.2, 14, 2], 'box', 'north', 'gauge', { hide: ['south'] });
    m.decal(running ? 'glow_lamp' : 'lamp', [12, 12.6, 1.8], [12.8, 13.4, 2], 'box', 'north', running ? 'lamp_green' : 'lamp_amber',
      { hide: ['south'] });
    // warm-end stubs out of the east wall, frosted while cold helium flows; crude helium on to the adsorbers
    for (const [y, mat] of [[6, running ? 'frost' : 'clad'], [13, running ? 'frost' : 'clad'], [24, 'p_gas']]) {
      m.box(`stub_${y}`, [15, y, 6.6], [18.4, y + 1.6, 8.2], mat, { split: '' });
      m.box(`stub_flange_${y}`, [15, y - 0.3, 6.3], [15.6, y + 1.9, 8.5], 'frame', { split: '' });
    }
    m.box('crude_he', [18.4, 24, 6.6], [28.6, 25.6, 8.2], 'p_gas', { split: 'x' });
    // ---- PSA skid: valve manifold and two adsorbers
    m.box('skid', [16.4, 1.5, 1.4], [31.6, 2.4, 14.6], 'frame', {});
    m.box('manifold', [17, 3.4, 2.6], [31, 4.6, 3.8], 'p_gas', { split: 'x' });
    for (const x of [18.4, 21.4, 25.2, 28.2]) {
      m.box(`valve_${x}`, [x, 2.4, 2.2], [x + 1.8, 5, 4.2], 'green', { split: '' });
      m.box(`actuator_${x}`, [x + 0.1, 5, 2.3], [x + 1.7, 6.6, 4.1], 'blue', { split: '' });
    }
    for (const cx of [21, 28.2]) {
      m.prismY(`skirt_${cx}`, [cx, 9.4], 2.8, 2.4, 4.4, 'frame', { ends: ['up'] });
      m.prismY(`adsorber_${cx}_a`, [cx, 9.4], 3.2, 4.4, 16, 'light');
      m.prismY(`adsorber_${cx}_b`, [cx, 9.4], 3.2, 16, 25.6, 'light');
      m.prismY(`adsorber_${cx}_head`, [cx, 9.4], 2.2, 25.6, 26.8, 'light', { ends: ['up'] });
      m.prismY(`adsorber_${cx}_nozzle`, [cx, 9.4], 0.8, 26.8, 28.6, 'st', { ends: ['up'] });
      m.box(`adsorber_${cx}_tag`, [cx - 1.2, 18, 6.1], [cx + 1.2, 19.4, 6.3], 'light', { split: '' });
    }
    m.box('top_header', [20.2, 28, 9], [29, 29.2, 10.2], 'p_gas', { split: '' });
    m.box('product_he', [29, 28, 9], [32, 29.2, 10.2], 'p_gas', { split: '' });
    m.box('product_band', [30.4, 27.9, 8.9], [31, 29.3, 10.3], 'blue', { split: '' });
    // vent silencer between the adsorbers, on the front
    m.prismY('silencer', [24.6, 4.2], 1.3, 6.6, 16, 'frame');
    m.prismY('silencer_b', [24.6, 4.2], 1.3, 16, 29, 'frame');
    m.prismY('silencer_top', [24.6, 4.2], 1.6, 29, 30, 'st', { ends: ['up'] });
    m.decal('warning', [22.4, 10, 2.6], [24.8, 12.2, 2.8], 'frame', 'north', 'warning', { hide: ['south'] });
    return m;
  }

  const BUILDS = { helium_recovery_unit: { model: () => unit(false) }, helium_recovery_unit_running: { model: () => unit(true) } };
  window.HELIUM = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'gas_processing', id, BUILDS[id].java),
  };
})();
