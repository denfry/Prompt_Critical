// Nitric acid unit (Ostwald process, single-pressure), hand-authored for Blockbench. Replaces the borrowed
// ostwald_converter model.
// Load inside Blockbench desktop, after pcart.js and plantkit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/reagents/nitric_acid_unit.author.js', 'utf8'))
//   HNO3.paint('<repo>'); HNO3.build('<repo>', id); HNO3.save('<repo>', id)
//     for nitric_acid_unit, nitric_acid_unit_running, nitric_acid_unit/impeller
//
// 3x1x1 along x, anchored at the middle block (local x -16..32, y 0..16, z 0..16). Facade north.
//   west block   the ammonia converter: platinum-rhodium gauze pack under a cone (ammonia yellow and air blue
//                mixed above it), a sight glass on the gauze that glows while it burns, the waste-heat boiler below;
//   middle block the centrifugal air compressor on the Create shaft (shaft from the back): volute, inlet bell with
//                a guard; the impeller is the partial nitric_acid_unit/partial/impeller, spun about z through x 8, y 8;
//   east block   the cooler-condenser and the stainless absorption column with its tail-gas line, acid out (orange).
// Points used by code (NitricAcidBlockEntity): tail gas top (25, 16, 10); gauze sight (-8, 10.5, 1.8).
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
  const mk = () => Object.assign(new PCART.Model(Object.assign({}, PLANT.MAT, {
    ss: { tex: 'nitric_acid_unit/stainless', P: 16 },
  }), { parts: PLANT.PARTS, own: { tex: 'nitric_acid_unit/parts', size: 64, rects: { sight: [0, 0, 16, 16], sight_lit: [16, 0, 16, 16] } } }),
  { particle: 'plant/blue' });

  function paint(root) {
    const { field, fbm, bake, shade, smooth } = PCART.relief, { streaks, mix2, wd } = RL;
    const dir = path.join(root, PCART.ASSETS, 'textures/block/nitric_acid_unit');
    // Brushed stainless sheet (nitric acid service, 08Kh18N10T): fine grain running down the sheet, a few scratches, and the
    // seam weld across it at row 31: a rippled bead with straw and blue heat tint either side.
    const W = 64, r = rng(1301), H = field(W, W), S = field(W, W);
    const g2 = (() => { const n = PCART.vnoise(r, W, W / 8, 2); return (x, y) => n(x, y / 8); })(), tone = fbm(1303, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    for (let i = 0; i < 8; i++) { const x = r() * W, y0 = r() * W, len = 8 + r() * 22; for (let t = 0; t < len; t++) S.add(x + (r() - 0.5) * 0.15, y0 + t, 1); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.abs(wd(y - 31, 64)); let h = (g2(x, y) - 0.5) * 0.22 + (tone(x, y) - 0.5) * 0.2 - S.at(x, y) * 0.1;
      if (d < 2.4) h += (1 - d / 2.4) * 0.9 + Math.sin(x * 1.25 + d * 2) * 0.04 * (1 - d / 2.4);
      H.set(x, y, h);
    }
    const ss = bake(H, (x, y) => {
      const d = Math.abs(wd(y - 31, 64));
      let c = shade([176, 180, 182], 1 + (g2(x, y) - 0.5) * 0.07 + (tone(x, y) - 0.5) * 0.08);
      if (S.at(x, y)) c = shade(c, 1.08);
      if (d < 2.4) c = shade([152, 148, 142], 1 + Math.sin(x * 1.25) * 0.02);
      else if (d < 4.4) c = mix2(c, [178, 152, 100], 0.5 * (1 - (d - 2.4) / 2));
      else if (d < 6.6) c = mix2(c, [98, 112, 158], 0.28 * (1 - (d - 4.4) / 2.2));
      return c;
    }, 0.8, { gloss: 0.45, cavity: 0.1 });
    writePng(ss, path.join(dir, 'stainless.png'));
    // 64 px atlas: sight glass on the gauze (16 px each, dark at x 0, lit at x 16), impeller (32 px at y 32).
    const pt = img(64, 64), sg = fbm(1304, 16, 16, [4, 2], [1, 0.6]);
    const bolts = (x, y) => { for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + 0.3; if (Math.hypot(x + 0.5 - 8 - Math.cos(a) * 6.6, y + 0.5 - 8 - Math.sin(a) * 6.6) < 0.9) return true; } return false; };
    for (const lit of [0, 1]) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
      let c;
      if (d > 7.4) c = [58, 60, 64];
      else if (d > 5.9) c = bolts(x, y) ? [176, 178, 182] : shade([150, 152, 156], 1 - (x + y > 16 ? 0.15 : 0) + (x + y < 14 ? 0.08 : 0));
      else if (d > 5.5) c = [88, 90, 94];
      else if (lit) {
        const gauze = (x % 2 === 0 || y % 2 === 0) ? 0 : 1;      // the platinum mesh: knots brighter than the gaps
        c = mix2(mix2([255, 240, 180], [240, 110, 30], smooth(0, 5.5, d) * 0.9), [255, 255, 235], gauze * 0.18 * (1 - d / 6));
        c = c.map((v) => v * (1 + (sg(x, y) - 0.5) * 0.12));
      } else {
        c = shade([30, 28, 26], 1 + (sg(x, y) - 0.5) * 0.3);
        if (Math.abs(x - y * 0.8 - 1) < 1.3 && d < 5.3) c = mix2(c, [120, 124, 130], 0.4);
        if (x + y > 17 && d < 5.4 && sg(x, y) > 0.55) c = mix2(c, [70, 52, 38], 0.4);
      }
      put(pt, lit * 16 + x, y, c);
    }
    // impeller face, radial: eight backward-curved blades on a hub between a dark shroud and the machined hub with its bore
    const IH = field(32, 32), geo = (x, y) => { const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy) / 16, a = Math.atan2(dy, dx) + d * 1.4; return { d, blade: d < 1 && Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) > 0.38 }; };
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const { d, blade } = geo(x, y); IH.set(x, y, (blade ? 0.8 : 0) + (d < 0.3 ? 0.6 : 0) + (d < 0.12 ? -1.2 : 0) + Math.sin(d * 70) * 0.04); }
    const imp = bake(IH, (x, y) => {
      const { d, blade } = geo(x, y);
      let c = shade([70, 74, 78], 1 + Math.sin(d * 70) * 0.04);
      if (blade) c = shade([190, 194, 198], 1 - d * 0.15);
      if (d < 0.3) c = [120, 124, 128];
      if (d < 0.12) c = [40, 40, 42];
      return c;
    }, 0.9, { gloss: 0.35, cavity: 0.1 });
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = (y * 32 + x) * 4; put(pt, x, 32 + y, [imp.d[i], imp.d[i + 1], imp.d[i + 2]]); }
    writePng(pt, path.join(dir, 'parts.png'));
    writePng(imp, path.join(dir, 'impeller.png'));
    return 3;
  }

  function unit(running) {
    const m = mk();
    m.box('plinth', [-16, 0, 1], [32, 1.5, 15], 'conc', { hide: ['down'] });

    // ---- west block: converter over the waste-heat boiler
    m.prismY('boiler', [-8, 8], 6, 1.5, 7, 'green', { ends: ['up'] });
    m.prismY('converter_flange', [-8, 8], 6.6, 7, 8, 'frame', { ends: ['up', 'down'] });
    m.prismY('converter', [-8, 8], 6, 8, 12.5, 'ss', { ends: ['up'] });
    m.prismY('cone_a', [-8, 8], 4.6, 12.5, 13.8, 'ss', { ends: ['up'] });
    m.prismY('cone_b', [-8, 8], 3, 13.8, 14.8, 'ss', { ends: ['up'] });
    m.prismY('mix_in', [-8, 8], 1.4, 14.8, 16, 'ss', { ends: ['up'] });
    m.box('mix_line', [-16, 14.6, 7.3], [-9.4, 16, 8.7], 'ss', { split: '' });
    m.box('ammonia_line', [-16, 12.4, 3], [-13, 13.6, 4.2], 'p_gas', { split: '' });
    m.box('ammonia_up', [-14.2, 13.6, 3], [-13, 15, 4.2], 'p_gas', { split: '' });
    m.box('ammonia_mix', [-14.2, 14.6, 4.2], [-13, 15.4, 7.3], 'p_gas', { split: '' });
    m.decal(running ? 'glow_gauze_sight' : 'gauze_sight', [-10, 8.6, 1.6], [-6, 12.6, 2.1], 'frame', 'north', running ? 'own.sight_lit' : 'own.sight',
      { hide: ['south'] });
    m.box('sight_hood', [-10.4, 12.6, 1.4], [-5.6, 13, 2.4], 'frame', { split: '' });
    m.decal('boiler_gauge', [-13.6, 3.4, 3], [-11.6, 5.4, 3.2], 'frame', 'north', 'gauge', { hide: ['south'] });
    m.box('boiler_steam', [-3, 4, 7.2], [0, 5.4, 8.8], 'p_steam', { split: '' });
    PLANT.ladder(m, 'ladder', -15.8, 12, 1.5, 15, 'z');

    // ---- middle block: compressor volute and inlet
    m.box('pedestal', [3, 1.5, 9], [13, 4, 15], 'frame', {});
    m.box('bearing', [5.5, 4, 11], [10.5, 10, 15.5], 'blue', { split: '' });
    m.prism('volute', 'z', [8, 8], 6, 4.5, 11, 'blue', { ends: ['north', 'south'] });
    m.box('scroll_out', [1.2, 9, 5], [5, 16, 10], 'blue', { split: '' });
    m.box('scroll_flange', [0.8, 15, 4.6], [5.4, 16, 10.4], 'frame', { split: '' });
    m.ring('inlet_bell', 'z', [8, 8], 4, 1.2, 2.4, 4.5, 'blue');
    for (const a of [0, 1]) {
      const bar = a ? [[7.7, 4.2, 2.2], [8.3, 11.8, 2.4]] : [[4.2, 7.7, 2.2], [11.8, 8.3, 2.4]];
      m.box(`guard_${a}`, bar[0], bar[1], 'frame', { split: '' });
    }
    m.box('volute_foot', [4, 1.5, 5], [12, 2.6, 10.5], 'frame', { split: '' });
    m.decal('nameplate', [1.4, 12.6, 4.8], [4.4, 14.1, 5], 'blue', 'north', 'tag', { hide: ['south'] });
    m.decal(running ? 'glow_lamp' : 'lamp', [3.6, 10.6, 4.8], [4.4, 11.4, 5], 'blue', 'north', running ? 'lamp_green' : 'lamp_amber',
      { hide: ['south'] });
    m.box('air_to_mixer', [-3, 14.6, 5.8], [1.2, 16, 7.2], 'p_air', { split: '' });
    m.box('air_to_mixer_b', [-9.4, 14.6, 5.8], [-3, 16, 7.3], 'p_air', { split: '' });

    // ---- east block: cooler-condenser and absorption column
    m.prism('cooler', 'x', [4.5, 4.5], 2.8, 15.5, 22, 'ss', { ends: ['west', 'east'] });
    for (const x of [15.8, 21.2]) m.box(`cooler_saddle_${x}`, [x, 1.5, 2.6], [x + 0.8, 2.4, 6.4], 'frame', { split: '' });
    m.box('cooler_water_in', [17, 7, 3.8], [18.2, 10, 5], 'p_water', { split: '' });
    m.box('cooler_water_out', [19.6, 1.5, 3.8], [20.8, 2, 5], 'p_water', { split: '' });
    m.prismY('column', [25, 10], 5, 1.5, 16, 'ss', { ends: ['up'] });
    for (const y of [5, 10]) m.prismY(`column_ring_${y}`, [25, 10], 5.3, y, y + 0.5, 'frame', { ends: ['up', 'down'] });
    m.box('manhole', [23, 6.5, 4.6], [27, 9, 5.2], 'ss', { split: '' });
    m.box('manhole_cover', [23.4, 6.9, 4.2], [26.6, 8.6, 4.6], 'frame', { split: '' });
    m.box('gas_to_column', [22, 3.6, 3.8], [24, 5.2, 5.4], 'ss', { split: '' });
    m.box('tail_gas', [28.6, 12, 9.2], [30, 16, 10.6], 'ss', { split: '' });
    m.box('acid_out', [29.4, 1.6, 6], [32, 2.8, 7.2], 'p_acid', { split: '' });
    m.box('acid_band', [30.4, 1.5, 5.9], [31, 2.9, 7.3], 'haz', { split: '' });
    m.decal('acid_warning', [23.6, 11, 4.85], [26.4, 13.4, 5.05], 'ss', 'north', 'warning', { hide: ['south'] });
    m.box('process_water', [20.6, 13, 12.4], [21.8, 16, 13.6], 'p_water', { split: '' });
    return m;
  }

  function impeller() {
    const m = mk();
    m.disc('wheel', 'z', [8, 8], 2.9, 3.4, 4.6, 'frame', 'nitric_acid_unit/impeller', 'north');
    m.box('nut', [7.4, 7.4, 3], [8.6, 8.6, 3.4], 'st', { split: '' });
    return m;
  }

  const BUILDS = {
    nitric_acid_unit: { model: () => unit(false) },
    nitric_acid_unit_running: { model: () => unit(true) },
    'nitric_acid_unit/impeller': { model: impeller, java: 'nitric_acid_unit/partial/impeller' },
  };

  window.HNO3 = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'reagents', id, BUILDS[id].java),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'reagents', id, BUILDS[id].java); }
      return out;
    },
  };
})();
