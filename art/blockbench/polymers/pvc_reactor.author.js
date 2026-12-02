// Suspension PVC polymerisation reactor, hand-authored for Blockbench (replaces the borrowed
// polymers/high_pressure_autoclave and its agitator partial).
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (it shares the PWR's
// yellow and cladding):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/polymers/pvc_reactor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); PVC.paint('<repo>')
//   build + save each model in turn (PVC.build / PVC.save, ids in PVC.ids)
//
// 1x3x1 about the middle block (x, z 0..16, y -16..32), front to the north. A jacketed stainless autoclave of
// the kind used for suspension PVC. It stands on four legs over the bottom discharge valve, which takes the
// slurry out to the north. The cooling-water jacket is fed low and drained high (green, GOST 14202), with
// the jacket's weld bands round the shell. On the top head are the manway, the vinyl chloride charge nozzle
// (yellow, gas, red ring for toxic) and the rupture disc with its vent stack. The agitator drive stands on a
// lantern: the gearbox with the motor alongside, and in the open lantern the shaft and the flanged coupling.
// The coupling is the agitator partial (pvc_reactor/agitator), which the renderer turns about y through
// x 8, z 8 while the reactor runs.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, grain, writePng } = PCART;
  const T = {};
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
      const chip = chips(W, fl, seed + 5), primer = o.primer || [122, 118, 110], bare = [106, 102, 98];
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const k = chip(x, y);
        H.set(x, y, wave(x, y) * 0.8 + peel(x, y) * 0.18 + (o.brush ? (brush(x, y) - 0.5) * 0.3 : 0) + sand(x, y) * (o.sand || 0) - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0));
      }
      return bake(H, (x, y) => {
        const k = chip(x, y);
        let c = k === 2 ? bare : k === 1 ? primer : shade(base, (1 + tint(x, y) * 0.1) * (1 + wave(x, y) * 0.04));
        const rust = Math.min(1, R.at(x, y));
        if (rust > 0.05) c = mix2(c, [116, 62, 36], rust * (k === 2 ? 0.6 : 0.4));
        const g = Math.min(1, G.at(x, y));
        if (g > 0.05) c = mix2(shade(c, 1 - 0.18 * g), [60, 50, 34], 0.15 * g);
        return c;
      }, 0.8, { gloss: o.gloss == null ? 0.2 : o.gloss, cavity: 0.12 });
    }
    const mix2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    return { wd, dab, smear, streaks, chips, enamel, mix2 };
  })();
  const C = [8, 8];

  const { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const { dab, smear, streaks, enamel, mix2, wd } = RL;

  // Jacket: brushed stainless with the weld bands every half block (rows 0 and 32): a rippled bead, the heat tint of
  // straw and blue to either side of it, brushing along x, a few scratches, a faint blue tint low down.
  T['pvc_reactor/jacket'] = () => {
    const W = 64, r = rng(3401), H = field(W, W), S = field(W, W);
    const brush = streaks(r, W, W, 2, 8), fine = streaks(r, W, W, 1, 4), wave = fbm(3402, W, W, [32, 16], [1, 0.5]), tone = fbm(3403, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const bd = (y) => Math.abs(wd(y - 0.5, 32));          // distance of a row from the nearest weld
    for (let i = 0; i < 9; i++) { const x0 = r() * W, y0 = r() * W, len = 8 + r() * 20; for (let t = 0; t < len; t++) S.add(x0 + t, y0 + t * (r() - 0.5) * 0.05, 1); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = bd(y); let h = wave(x, y) * 0.3 + (brush(x, y) - 0.5) * 0.2 + (fine(x, y) - 0.5) * 0.1 + S.at(x, y) * -0.12;
      if (d < 2.2) h += (1 - d / 2.2) * 0.9 + Math.sin(x * 1.3 + d * 2) * 0.04 * (1 - d / 2.2);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const d = bd(y);
      let c = shade([168, 172, 176], 1 + (brush(x, y) - 0.5) * 0.07 + tone(x, y) * 0.05);
      if (S.at(x, y)) c = shade(c, 1.08);
      if (d < 2.2) c = shade([150, 146, 140], 1 + Math.sin(x * 1.3 + d * 2) * 0.03);
      else if (d < 4.2) c = mix2(c, [176, 150, 98], 0.5 * (1 - (d - 2.2) / 2));
      else if (d < 6.5) c = mix2(c, [96, 110, 156], 0.3 * (1 - (d - 4.2) / 2.3));
      return c;
    }, 0.8, { gloss: 0.45, cavity: 0.1 });
  };
  // Top head from above (radial): a dished and spun stainless end with faint concentric spinning rings, the circumferential
  // weld round the knuckle at 0.8 with its heat tint, the sheen falling off towards the rim.
  T['pvc_reactor/head'] = () => {
    const W = 64, r = rng(3411), H = field(W, W), S = field(W, W), tone = fbm(3412, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const geo = (x, y) => { const dx = x + 0.5 - 32, dy = y + 0.5 - 32; return { d: Math.hypot(dx, dy) / 32, a: Math.atan2(dy, dx) }; };
    for (let i = 0; i < 8; i++) { const a = r() * 6.28, d0 = 0.15 + r() * 0.6, len = 0.15 + r() * 0.4; for (let t = 0; t < len; t += 0.01) S.set(32 + Math.cos(a + t) * 32 * d0, 32 + Math.sin(a + t) * 32 * d0, 1); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { d } = geo(x, y); const wd2 = Math.abs(d - 0.8) * 32;
      let h = Math.sin(d * 120) * 0.05 + (tone(x, y) - 0.5) * 0.2 - S.at(x, y) * 0.1;
      if (wd2 < 2.2) h += (1 - wd2 / 2.2) * 0.8 + Math.sin(geo(x, y).a * 60 + wd2 * 2) * 0.1 * (1 - wd2 / 2.2);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const { d } = geo(x, y), wd2 = Math.abs(d - 0.8) * 32;
      if (d > 1.02) return [96, 100, 104];
      let c = shade([178, 182, 186], 1 - d * 0.14 + (tone(x, y) - 0.5) * 0.06);
      if (S.at(x, y)) c = shade(c, 1.07);
      if (wd2 < 2.2) c = shade([150, 146, 140], 1 + Math.sin(geo(x, y).a * 60) * 0.06);
      else if (wd2 < 4.2) c = mix2(c, [176, 150, 98], 0.45 * (1 - (wd2 - 2.2) / 2));
      return c;
    }, 0.8, { gloss: 0.45, cavity: 0.1 });
  };
  // Drive: grey-blue enamel of the gearbox and motor, over sand-cast iron, oil weeping from the seals.
  T['pvc_reactor/drive'] = () => enamel(64, 3421, [74, 92, 112], { chips: 3, oil: 5, sand: 0.14, gloss: 0.15 });

  const MAT = {
    jk: { tex: 'pvc_reactor/jacket', P: 16 }, drv: { tex: 'pvc_reactor/drive', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
    clad: { tex: 'pwr_reactor/clad', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'pvc_reactor/jacket' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function reactor() {
    const m = mk();
    // legs and their pads, bottom head and the discharge valve out to the north
    for (const x of [1.4, 13.4]) for (const z of [1.4, 13.4]) {
      m.box(`leg_${x}_${z}`, [x, -16, z], [x + 1.2, -4, z + 1.2], 'ci', { split: '' });
      m.box(`pad_${x}_${z}`, [x - 0.4, -16, z - 0.4], [x + 1.6, -15.4, z + 1.6], 'ci', { split: '' });
    }
    // leg brackets welded to the shell, a ring girder joining them
    for (const [x, z] of [[2, 2], [14, 2], [2, 14], [14, 14]]) {
      const ix = x < 8 ? x + 0.6 : x - 2.4, iz = z < 8 ? z + 0.6 : z - 2.4;
      m.box(`bracket_${x}_${z}`, [Math.min(x - 0.6, ix), -5.4, Math.min(z - 0.6, iz)], [Math.max(x + 0.6, ix + 1.8), -4, Math.max(z + 0.6, iz + 1.8)], 'ci', { split: '' });
    }
    m.ringY('girder', [8, 8], 6.9, 0.6, -5.4, -4, 'ci');
    m.cylY('bottom_0', C, 5.4, -9, -6, 'jk', { bottom: true });
    m.cylY('bottom_1', C, 3.6, -10.4, -9, 'jk', { bottom: true });
    m.box('valve_body', [6.4, -13.6, 6.4], [9.6, -10.4, 9.6], 'st', { split: '' });
    m.box('valve_actuator', [6.8, -13, 9.6], [9.2, -11, 13], 'yel', { split: '' });
    m.prism('slurry_out', 'z', [8, -12.6], 1.1, 0, 6.4, 'st', { split: '', ends: ['north'] });
    m.box('slurry_flange', [6.2, -14.4, 0], [9.8, -10.8, 0.6], 'st', { split: '' });
    // shell (the jacket) with lugs, cooling water in low and out high
    m.cylY('shell', C, 6.6, -6, 22, 'jk', { bottom: true });
    m.prism('cw_in', 'x', [-4, 4], 0.9, 13.6, 16, 'green', { split: '', ends: ['east'] });
    m.prism('cw_out', 'x', [19, 12], 0.9, 13.6, 16, 'green', { split: '', ends: ['east'] });
    // instrument pocket and a pressure gauge on the shell front
    m.box('gauge_stem', [11, 16, 1.2], [11.8, 16.8, 2.2], 'st', { split: '' });
    m.plate('gauge', [9.9, 15.4, 0.6], [12.9, 18.4, 1.2], 'br', 'north', 'material/gauge_dial');
    // top head and its nozzles
    m.cylY('head_0', C, 6, 22, 23.4, 'jk', { cap: 'pvc_reactor/head' });
    m.cylY('head_1', C, 4.4, 23.4, 24.4, 'jk', { cap: 'pvc_reactor/head' });
    m.box('manway', [1.6, 23, 5], [4.6, 25.4, 11], 'st', { split: '' });
    m.box('manway_cover', [1.2, 25.4, 4.6], [5, 26, 11.4], 'st', { split: '' });
    m.box('vcm_nozzle', [11, 23, 2.6], [12.6, 26, 4.2], 'yel', { split: '' });
    m.box('vcm_ring', [10.9, 24.4, 2.5], [12.7, 25, 4.3], 'red', { split: '' });
    m.box('vcm_line', [11, 26, 0], [12.6, 27.6, 4.2], 'yel', { split: '' });
    m.box('rupture_disc', [11, 23, 11], [13.4, 25, 13.4], 'red', { split: '' });
    m.box('vent_stack', [11.6, 25, 11.6], [12.8, 32, 12.8], 'st', { split: 'y' });
    // agitator drive on its lantern: seal housing, four lantern posts, gearbox, motor alongside
    m.cylY('seal', C, 2, 24.4, 25.4, 'st');
    for (const [x, z] of [[5.2, 5.2], [10, 5.2], [5.2, 10], [10, 10]]) m.box(`lantern_${x}_${z}`, [x, 25.4, z], [x + 0.8, 28.6, z + 0.8], 'drv', { split: '' });
    m.box('gearbox', [4.4, 28.6, 4.4], [11.6, 31.4, 11.6], 'drv', { split: '' });
    m.box('motor', [11.6, 28.8, 5.4], [15.8, 31.2, 10.6], 'drv', { split: '' });
    m.box('motor_fan_cover', [15.8, 29.2, 5.8], [16, 30.8, 10.2], 'st', { split: '' });
    m.box('terminal_box', [12.6, 31.2, 6.4], [14.6, 32, 9.6], 'drv', { split: '' });
    return m;
  }

  // Agitator partial: the shaft in the lantern and the flanged coupling with its bolts (turned about y, x 8, z 8).
  function agitator() {
    const m = mk('material/bright_steel');
    m.cylY('shaft', C, 0.7, 25.4, 28.6, 'bright');
    m.cylY('coupling_lo', C, 1.9, 26.4, 27, 'st');
    m.cylY('coupling_hi', C, 1.9, 27, 27.6, 'st');
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + Math.PI / 4, x = 8 + 1.4 * Math.cos(a), z = 8 + 1.4 * Math.sin(a);
      m.box(`bolt_${k}`, [x - 0.25, 26.1, z - 0.25], [x + 0.25, 27.9, z + 0.25], 'ci', { split: '' });
    }
    m.box('key_mark', [8.6, 25.6, 7.7], [9.4, 26.4, 8.3], 'red', { split: '' });
    return m;
  }

  const BUILDS = {
    pvc_reactor: { model: reactor },
    'pvc_reactor/agitator': { model: agitator, java: 'pvc_reactor/partial/agitator' },
  };

  window.PVC = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'polymers', id, BUILDS[id].java),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'polymers', id, BUILDS[id].java); }
      return out;
    },
    preview(root) { return PCART.realize(root, reactor().merge(agitator(), 0, 0, 0, 'a_'), 'pvc_reactor_preview'); },
  };
})();
