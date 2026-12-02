// Primary coolant pump (single-stage centrifugal, end suction), hand-authored for Blockbench. Replaces the
// procedural placeholder from spec_base.py and its impeller partial.
// Load inside Blockbench desktop, after pcart.js and plantkit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mechanics/primary_pump.author.js', 'utf8'))
//   PUMP.paint('<repo>'); PUMP.build('<repo>', id); PUMP.save('<repo>', id)   for primary_pump, primary_pump/coupling
//
// One block, facade north: the suction flange faces north, the volute discharges up, the bearing frame runs back
// to the Create shaft in the south face. The shaft coupling between the bearing frame and the south face turns
// in an open guard: it is the partial primary_pump/partial/coupling, spun about z through x 8, y 7.
// Points used by code (PrimaryPumpBlockEntity): gland (8, 7, 9.4).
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
  const path = require('path');
  const { rng, img, put, add, writePng } = PCART;
  const mk = () => Object.assign(new PCART.Model(PLANT.MAT, { parts: PLANT.PARTS }), { particle: 'plant/green' });

  // coupling face (32 px), radial: a ground steel flange with turning rings, a chamfered rim, eight hex bolt heads on the
  // pitch circle, the bore with its keyway, a film of rust at the rim.
  function paint(root) {
    const { field, fbm, bake, shade } = PCART.relief, { mix2 } = RL;
    const W = 32, H = field(W, W), tone = fbm(1502, W, W, [8, 4], [1, 0.6]);
    const geo = (x, y) => { const dx = x + 0.5 - 16, dy = y + 0.5 - 16; return { d: Math.hypot(dx, dy) / 16, dx, dy }; };
    const bolt = (x, y) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2, q = Math.hypot(x + 0.5 - 16 - Math.cos(a) * 10.4, y + 0.5 - 16 - Math.sin(a) * 10.4); if (q < 1.9) return q < 0.8 ? 2 : 1; } return 0; };
    const key = (x, y) => { const { d, dx, dy } = geo(x, y); return Math.abs(dx) < 1.2 && dy < 0 && d < 0.42; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { d } = geo(x, y); let h = Math.sin(d * 50) * 0.05 + (tone(x, y) - 0.5) * 0.15;
      if (d > 0.9) h -= 0.7; else if (d > 0.84) h -= 0.25;
      if (d < 0.24 || key(x, y)) h -= 1.4;
      const b = bolt(x, y); if (b) h += 0.7;
      H.set(x, y, h);
    }
    const im = bake(H, (x, y) => {
      const { d } = geo(x, y);
      if (d > 1) return [60, 60, 62];
      if (key(x, y) || d < 0.24) return [48, 48, 50];
      const b = bolt(x, y); if (b) return b === 2 ? [150, 150, 150] : [64, 64, 66];
      let c = shade([140, 144, 148], 1 + (tone(x, y) - 0.5) * 0.12);
      if (d > 0.9) c = mix2([92, 90, 88], [112, 68, 44], 0.35);
      else if (d > 0.84) c = shade(c, 1.1);
      if (d < 0.3) c = shade(c, 1.1);
      return c;
    }, 0.9, { gloss: 0.3, cavity: 0.1 });
    PCART.writePng(im, path.join(root, PCART.ASSETS, 'textures/block/primary_pump/coupling.png'));
    return 1;
  }

  function pump() {
    const m = mk();
    m.box('baseplate', [1, 0, 1], [15, 1.4, 15], 'frame', {});
    for (const [x, z] of [[1.4, 1.4], [13.8, 1.4], [1.4, 13.8], [13.8, 13.8]]) m.box(`anchor_${x}_${z}`, [x, 1.4, z], [x + 0.8, 1.8, z + 0.8], 'st', { split: '' });
    // suction nozzle and flange on the north
    m.prism('suction', 'z', [8, 7], 2.4, 0.8, 3.4, 'green', { ends: [] });
    m.ring('suction_flange', 'z', [8, 7], 3.2, 1, 0, 0.8, 'green');
    m.disc('suction_bore', 'z', [8, 7], 2.3, 0.4, 0.6, 'frame', 'material/soot', 'north');
    // volute casing with its feet and the discharge nozzle up
    m.prism('volute', 'z', [8, 7], 5.4, 3.4, 8.6, 'green', { ends: ['north', 'south'] });
    m.box('volute_tongue', [8, 9, 3.4], [13, 12.4, 8.6], 'green', { split: '' });
    m.box('discharge', [9.6, 12.4, 4.4], [12.8, 15, 7.6], 'green', { split: '' });
    m.box('discharge_flange', [9, 15, 3.8], [13.4, 16, 8.2], 'green', { split: '' });
    for (const x of [3.6, 10.4]) m.box(`casing_foot_${x}`, [x, 1.4, 4.2], [x + 2, 3, 7.8], 'green', { split: '' });
    m.box('casing_drain', [7.4, 1.4, 5.4], [8.6, 1.8, 6.6], 'st', { split: '' });
    // stuffing box and bearing frame back to the coupling
    m.prism('stuffing_box', 'z', [8, 7], 2.2, 8.6, 10, 'st', { ends: [] });
    m.box('bearing_frame', [5, 3, 10], [11, 10.6, 13.2], 'green', {});
    m.box('bearing_foot', [4.4, 1.4, 10.4], [11.6, 3, 12.8], 'green', { split: '' });
    m.box('oil_cup', [10.6, 9.4, 11], [11.6, 11, 12], 'bright', { split: '' });
    m.box('oil_sight', [11, 6, 11.2], [11.3, 7.4, 12], 'p_air', { split: '' });
    // open coupling guard (bars), the half shaft of Create enters the south face
    for (const x of [4.4, 11]) m.box(`guard_side_${x}`, [x, 1.4, 13.2], [x + 0.6, 11, 16], 'yel', { split: '' });
    m.box('guard_top', [4.4, 10.4, 13.2], [11.6, 11, 16], 'yel', { split: '' });
    m.box('guard_mid', [4.4, 6.6, 15.4], [5, 7.4, 16], 'yel', { split: '' });
    m.decal('nameplate', [5.4, 8.6, 9.9], [7.6, 9.8, 10], 'green', 'north', 'tag', { hide: ['south'] });
    m.decal('gauge', [12.8, 13, 5.2], [14.4, 14.6, 5.4], 'frame', 'north', 'gauge', { hide: ['south'] });
    m.box('gauge_pipe', [12.8, 13.4, 5.4], [13.6, 14, 6.6], 'st', { split: '' });
    return m;
  }

  function coupling() {
    const m = mk();
    m.box('shaft', [7.4, 6.4, 13.2], [8.6, 7.6, 16], 'bright', { split: '' });
    m.disc('half_a', 'z', [8, 7], 2.4, 13.6, 14.4, 'st', 'primary_pump/coupling', 'north');
    m.disc('half_b', 'z', [8, 7], 2.4, 14.6, 15.4, 'st', 'primary_pump/coupling', 'south');
    return m;
  }

  const BUILDS = { primary_pump: { model: pump }, 'primary_pump/coupling': { model: coupling, java: 'primary_pump/partial/coupling' } };
  window.PUMP = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'mechanics', id, BUILDS[id].java),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mechanics', id, BUILDS[id].java); }
      return out;
    },
  };
})();
