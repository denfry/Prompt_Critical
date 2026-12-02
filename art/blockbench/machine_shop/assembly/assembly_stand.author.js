// Assembly stand of GDD 18 §18.8.2 at real scale (1 block = 1 m, 16 units = 1 m), 3 x 3 x 3 blocks, front north.
// A cast-iron T-slotted assembly plate 2.5 x 1.75 m with its top at 0.875 m on two box pedestals; over it a hand
// gantry of 3 m span (two portal frames, an I-beam girder along x at 2.6 m under the flange) with a chain hoist on a
// plain trolley; on the west half of the plate a run-in and balancing rig: a test motor coupled to a rotor that lies
// in two roller balancing supports, a dial indicator on a magnetic stand reading the rotor; on the east half the
// part being assembled (a volute pump casing on its feet), V-blocks, an angle plate, a tote of fasteners and a torque
// wrench; in the north-west corner the pendant post with the start and stop buttons.
// Sizes after Soviet shop practice: assembly plates to GOST 10905 (cast iron, scraped, T-slots 22 mm at 250 mm
// pitch), roller balancing supports of a static balancing stand, a 1 t hand chain hoist (TRShS type) on a push
// trolley.
//
// Run headless (no Blockbench): node art/tools/pcart_headless.js <repo> machine_shop/assembly/assembly_stand.author.js ASM --paint
//
// Contracts (model px, whole-model frame: controller cell (0, 0, 0) at the north-west bottom corner, footprint x, y,
// z 0..2):
//   whole model   models/block/assembly_stand/chunk/*.json, wholemodels/assembly_stand.json (one chunk).
//   rotor         partial assembly_stand/partial/rotor, saved unshifted. SPIN_X about (y 22, z 14): coupling, shaft,
//                 laminated core, end rings and the red balancing weight (which makes the spin readable).
//   hook          partial assembly_stand/partial/hook, saved shifted (-16, -16, 0): draw it at (+1, +1, 0) blocks.
//                 TRANSLATE -y by 0..7 px (hook lowered onto the pump casing at 7). The load chain runs up inside
//                 the girder web, so it never shows a gap at any travel in that range. Hook eye at (38, 29.5, 14).
// Effect points: rotor bearings (13.5, 22, 14) and (27.5, 22, 14); coupling (10.5, 22, 14); indicator tip (20.3, 25.8,
// 14); torque work on the pump casing flange bolts (38, 22.5, 11); hoist housing (38, 39, 14).
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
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

  const { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const { dab, smear, streaks, chips, enamel, mix2, wd } = RL;

  // Crane yellow enamel on rolled and cast steel, chipped through the grey primer to bare metal with rust bleeding out,
  // grease weeping in dark runs from the hoist and the trolley.
  T['assembly/crane_yellow'] = () => enamel(64, 5101, [214, 172, 40], { chips: 3, oil: 3, gloss: 0.25 });
  // Hazard stripes of the hook block: yellow and black at 45 degrees, 16 px bands, the black laid over the yellow so
  // each edge stands a hair proud, scuffed through to steel where the hook knocks, rust in the scuffs, grime in the paint.
  T['assembly/hazard'] = () => {
    const W = 64, r = rng(5111), H = field(W, W), R = field(W, W), G = field(W, W);
    const wave = fbm(5112, W, W, [32, 16], [1, 0.5]), dirt = fbm(5113, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const black = (x, y) => Math.floor(wrap(x + y, 64) / 16) % 2 === 1;
    const fl = []; for (let i = 0; i < 5; i++) { const cx = r() * W, cy = r() * W, s = 1 + r() * r() * 2; fl.push([cx, cy, s]); dab(R, cx, cy, s * 2, 0.5); smear(R, cx, cy + s, 5 + r() * 8, 0.8, 0.9, r); }
    const chip = chips(W, fl, 5114);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = chip(x, y); H.set(x, y, wave(x, y) * 0.6 + (black(x, y) ? 0.25 : 0) - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0)); }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return [106, 102, 98];
      if (k === 1) return [124, 120, 112];
      let c = black(x, y) ? [30, 30, 32] : [220, 178, 44];
      c = shade(c, 1 + dirt(x, y) * 0.14);
      const ru = Math.min(1, R.at(x, y));
      return ru > 0.05 ? mix2(c, [116, 62, 36], ru * 0.5) : c;
    }, 0.8, { gloss: 0.2, cavity: 0.1 });
  };
  // Rotor core: a stack of electrical steel laminations seen on their edges, each 4 px (a unit) with its dark varnish seam,
  // every sheet its own grey, a burr along the cut edge catching the light, a few sheets proud, scratches from the stacking
  // and a trace of rust at the seams (texture u = x runs across the sheets).
  T['assembly/laminations'] = () => {
    const W = 64, r = rng(5121), H = field(W, W), Ru = field(W, W);
    const tone = []; for (let i = 0; i < 16; i++) tone.push({ k: 1 + (r() - 0.5) * 0.12, h: (r() - 0.5) * 0.25 });
    const along = streaks(r, W, W, 2, 1), ton = fbm(5122, W, W, [16, 8], [1, 0.6]);
    for (let i = 0; i < 6; i++) smear(Ru, 4 * Math.floor(r() * 16), r() * W, 6 + r() * 10, 0.8, 0.8, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = wrap(x, 4), s = tone[Math.floor(wrap(x, 64) / 4)];
      H.set(x, y, q === 0 ? -0.9 : q === 3 ? -0.15 : q === 1 ? 0.15 : 0.1) ;
      H.add(x, y, s.h + (along(x, y) - 0.5) * 0.12);
    }
    for (let i = 0; i < 5; i++) { const x0 = r() * W, y = r() * W, len = 8 + r() * 20; for (let t = 0; t < len; t++) H.add(x0 + t * 0.2, y + (r() - 0.5) * 0.2, -0.2); }
    return bake(H, (x, y) => {
      const q = wrap(x, 4), s = tone[Math.floor(wrap(x, 64) / 4)];
      let c = q === 0 ? [62, 60, 62] : shade([112, 118, 124], s.k * (1 + ton(x, y) * 0.1));
      const ru = Math.min(1, Ru.at(x, y));
      return ru > 0.05 ? mix2(c, [118, 70, 44], ru * (q === 0 ? 0.8 : 0.4)) : c;
    }, 0.9, { gloss: 0.15, cavity: 0.1 });
  };
  // Motor enamel: the blue-grey of Soviet A-series induction motors over a sand-cast frame, chipped at the edges, oily.
  T['assembly/motor'] = () => enamel(64, 5131, [84, 104, 124], { chips: 3, oil: 4, sand: 0.12, gloss: 0.15 });
  // Dial indicator face (32 px, radial): white enamel dial, the ticks, the red needle at about eleven o'clock, chromed
  // bezel with a reflection, a dark rim, a faint ring of dirt under the glass.
  T['assembly/dial'] = () => {
    const W = 32, H = field(W, W), tone = fbm(5141, W, W, [8, 4], [1, 0.6]), spec = (x, y) => Math.hypot(x + 0.5 - 12, y + 0.5 - 10) < 7;
    const geo = (x, y) => { const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy) / 16, a = Math.atan2(dy, dx); return { d, a, dx, dy }; };
    const needle = (x, y) => { const { dx, dy } = geo(x, y); const ax = -0.6, ay = -0.8, t = dx * ax + dy * ay, p = Math.abs(dx * ay - dy * ax); return t > -2.5 && t < 11 && p < 0.9 - Math.max(0, t) * 0.04; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { d } = geo(x, y); let h = 0;
      if (d > 0.82 && d <= 1) h = 0.8 * (1 - Math.abs((d - 0.91) / 0.09)) * 0.8 + 0.3; else if (d > 1) h = -0.5;
      if (needle(x, y)) h += 0.5;
      H.set(x, y, h + (tone(x, y) - 0.5) * 0.1);
    }
    return bake(H, (x, y) => {
      const { d, a } = geo(x, y);
      if (d > 1) return [58, 60, 64];
      if (needle(x, y)) return [200, 40, 34];
      if (d > 0.82) return shade([204, 208, 214], 1 + (spec(x, y) ? 0.1 : 0) - Math.max(0, (x + y - 40)) * 0.006);
      const tick = d > 0.6 && d <= 0.8 && (Math.abs(Math.sin(a * 10)) < 0.16 || (d > 0.7 && Math.abs(Math.sin(a * 20)) < 0.12));
      let c = shade([236, 234, 226], 1 + (tone(x, y) - 0.5) * 0.06 - smooth(0.7, 0.82, d) * 0.06);
      if (tick) c = [30, 30, 32];
      if (d < 0.1) c = [70, 72, 76];
      return c;
    }, 0.8, { gloss: 0.45, cavity: 0.1 });
  };

  const MAT = {
    mp: { tex: 'machine_shop/paint', P: 16 }, sc: { tex: 'machine_shop/scraped', P: 16 }, ts: { tex: 'machine_shop/tslot', P: 16 },
    yel: { tex: 'assembly/crane_yellow', P: 16 }, haz: { tex: 'assembly/hazard', P: 16 }, lam: { tex: 'assembly/laminations', P: 16 },
    mot: { tex: 'assembly/motor', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, {}), { particle: 'material/cast_iron' });

  // ------------------------------------------------------------------ static stand
  function stand() {
    const m = mk();
    // assembly plate: scraped T-slotted top, cast sides with a rib band, on two box pedestals with levelling feet
    m.box('plate', [4, 10.6, 8], [44, 14, 36], 'ci', { face: { up: 'ts' } });
    m.box('plate_rib_n', [4.4, 9.6, 8.4], [43.6, 10.6, 9.2], 'ci', { split: 'x' });
    m.box('plate_rib_s', [4.4, 9.6, 34.8], [43.6, 10.6, 35.6], 'ci', { split: 'x' });
    for (const [n, x0, x1] of [['w', 6, 13], ['e', 35, 42]]) {
      m.box(`pedestal_${n}`, [x0, 1, 10], [x1, 9.6, 34], 'ci', { split: 'yz' });
      m.box(`pedestal_foot_${n}`, [x0 - 0.6, 0, 9.4], [x1 + 0.6, 1, 34.6], 'ci', { split: 'z' });
      for (const z of [12, 22, 32]) m.box(`pedestal_window_${n}_${z}`, [x0 - 0.01, 3, z - 1.6], [x0, 7.6, z + 1.6], 'soot', { split: '' });
    }
    // gantry: two portal frames at the ends, the I-beam girder along x at z 14 over the run-in rig and the casing
    for (const [n, x] of [['w', 0.6], ['e', 45.4]]) {
      for (const z of [3, 41]) {
        m.box(`col_${n}_${z}`, [x, 1, z], [x + 2, 41, z + 2], 'yel', { split: 'y' });
        m.box(`col_foot_${n}_${z}`, [x - 0.4, 0, z - 0.4], [x + 2.4, 1, z + 2.4], 'st', { split: '' });
        m.box(`col_gusset_${n}_${z}`, [x + 0.6, 36, z < 20 ? z + 2 : z - 3], [x + 1.4, 41, z < 20 ? z + 5 : z], 'yel', { split: '' });
      }
      m.box(`portal_beam_${n}`, [x, 41, 3], [x + 2, 45, 43], 'yel', { split: 'z' });
      m.box(`portal_stay_${n}`, [x + 0.7, 10, 5], [x + 1.3, 10.6, 41], 'yel', { split: 'z' });
    }
    m.box('girder_bottom', [0.6, 41, 12], [47.4, 41.6, 16], 'yel', { split: 'x' });
    m.box('girder_web', [0.6, 41.6, 13.6], [47.4, 44.4, 14.4], 'yel', { split: 'x' });
    m.box('girder_top', [0.6, 44.4, 12], [47.4, 45, 16], 'yel', { split: 'x' });
    // push trolley on the bottom flange, the chain hoist hung from it over the east half
    for (const z of [11.2, 16]) m.box(`trolley_side_${z}`, [35, 38.6, z], [41, 42.4, z + 0.8], 'yel', { split: '' });
    for (const x of [36, 40]) for (const z of [12, 15.2]) m.prism(`trolley_wheel_${x}_${z}`, 'z', [x, 41.8], 0.8, z, z + 0.8, 'st', { split: '' });
    m.box('hoist_hanger', [37.4, 38.6, 12], [38.6, 41, 16], 'st', { split: '' });
    m.box('hoist_housing', [35.6, 35, 11.4], [40.4, 38.6, 16.6], 'yel', { split: '' });
    m.disc('hoist_hand_wheel', 'x', [36.8, 14], 2.6, 40.4, 41, 'st', 'vver/flange', 'east');
    for (const z of [12, 16]) m.box(`hand_chain_${z}`, [40.9, 20, z - 0.2], [41.2, 35, z + 0.2], 'st', { split: '' });
    m.box('hoist_plate', [37, 36, 11.39], [39, 37.4, 11.4], 'br', { split: '' });
    // run-in rig: test motor on its feet, two roller balancing supports carrying the rotor (partial) at (y 22, z 14)
    m.box('motor_feet', [4.6, 14, 10.8], [9.8, 16.4, 17.2], 'mot', { split: '' });
    m.prism('motor_body', 'x', [22, 14], 3.2, 5, 9.4, 'mot', { split: '', ends: ['west'] });
    for (const x of [5.8, 6.8, 7.8, 8.8]) m.ring(`motor_fin_${x}`, 'x', [22, 14], 3.5, 0.4, x, x + 0.4, 'mot');
    m.prism('motor_endshield', 'x', [22, 14], 2.6, 9.4, 9.8, 'mot', { split: '', ends: ['east'] });
    m.box('motor_terminal_box', [6.4, 25, 12.6], [8.6, 26.4, 15.4], 'mot', { split: '' });
    m.box('motor_cable', [7.2, 14, 15.4], [7.8, 25.6, 16], 'soot', { split: 'y' });
    for (const [n, x] of [['w', 12.5], ['e', 26.5]]) {
      m.box(`support_base_${n}`, [x - 0.5, 14, 10], [x + 2.5, 15, 18], 'mp', { split: '' });
      m.box(`support_body_${n}`, [x, 15, 11], [x + 2, 19.6, 17], 'mp', { split: '' });
      for (const z of [12.8, 15.2]) {
        m.prism(`support_roller_${n}_${z}`, 'x', [20.4, z], 1, x + 0.2, x + 1.8, 'sc', { split: '', ends: ['east', 'west'] });
        m.box(`support_axle_${n}_${z}`, [x - 0.2, 20.1, z - 0.3], [x + 2.2, 20.7, z + 0.3], 'bright', { split: '' });
      }
      m.box(`support_guard_${n}`, [x + 0.6, 19.6, 10.6], [x + 1.4, 21, 11], 'mp', { split: '' });
    }
    // dial indicator on a magnetic base, the plunger on top of the rotor core
    m.box('indicator_base', [18.6, 14, 8.6], [21.4, 15.8, 11], 'st', { split: '' });
    m.box('indicator_switch', [19.6, 15.8, 8.5], [20.4, 16.4, 9.1], 'red', { split: '' });
    m.box('indicator_column', [20, 15.8, 9.6], [20.6, 29, 10.2], 'bright', { split: 'y' });
    m.box('indicator_clamp', [19.8, 28.2, 9.4], [20.8, 29.2, 10.4], 'st', { split: '' });
    m.box('indicator_arm', [20, 28.4, 10.2], [20.6, 29, 14.4], 'bright', { split: '' });
    m.disc('indicator_dial', 'z', [20.3, 27.2], 1.3, 13.4, 14, 'st', 'assembly/dial', 'north');
    m.box('indicator_plunger', [20.15, 25.8, 13.65], [20.45, 25.9, 13.95], 'bright', { split: '' });
    // part under assembly: volute pump casing on its feet, suction branch north, discharge flange up
    m.box('casing_feet', [34.4, 14, 10.4], [41.6, 15.4, 17.6], 'ci', { split: '' });
    m.prism('casing_volute', 'z', [38, 19], 3.8, 12, 17, 'ci', { split: '', ends: ['north', 'south'] });
    m.disc('casing_suction_flange', 'z', [38, 19], 2, 11, 12, 'ci', 'vver/flange', 'north');
    m.box('casing_discharge', [39.4, 21.6, 13.4], [41.8, 22.6, 15.6], 'ci', { split: '' });
    m.box('casing_discharge_flange', [39, 22.6, 13], [42.2, 23.2, 16], 'sc', { split: '' });
    for (const x of [35.6, 40.4]) m.box(`casing_bolt_${x}`, [x - 0.3, 22.4, 10.6], [x + 0.3, 23, 11.2], 'bright', { split: '' });
    // V-blocks, angle plate, fastener tote and the torque wrench laid on the plate
    for (const z of [22, 27]) {
      m.box(`vblock_${z}`, [33, 14, z], [36, 16.4, z + 2], 'sc', { split: '' });
      m.box(`vblock_vee_${z}`, [34, 15.6, z - 0.01], [35, 16.41, z + 2.01], 'soot', { split: '' });
    }
    m.box('angle_plate_base', [37, 14, 26], [43, 15, 33], 'ci', { split: '' });
    m.box('angle_plate_web', [37, 15, 31.6], [43, 21, 33], 'ci', { split: '' });
    m.box('angle_plate_rib', [39.6, 15, 27.6], [40.4, 19, 31.6], 'ci', { split: '' });
    m.box('tote', [22, 14, 28], [28, 16.6, 33], 'red', { split: '' });
    m.box('tote_inside', [22.6, 15.6, 28.6], [27.4, 16.61, 32.4], 'st', { split: '' });
    m.box('torque_wrench', [8, 14, 30.4], [19, 14.5, 31], 'bright', { split: 'x' });
    m.box('torque_wrench_grip', [16, 14, 30.2], [19, 14.7, 31.2], 'soot', { split: '' });
    m.box('torque_wrench_head', [7, 14, 30], [8.4, 14.8, 31.4], 'st', { split: '' });
    // pendant post at the north-west corner (the controller cell): start, stop and the three test lamps
    m.box('pendant_post', [1.4, 0, 1.4], [2.6, 20, 2.6], 'st', { split: 'y' });
    m.box('pendant_foot', [0.6, 0, 0.6], [3.4, 0.6, 3.4], 'st', { split: '' });
    m.box('pendant_box', [0.8, 20, 0.8], [3.8, 26, 3.4], 'mp', { split: '' });
    m.box('button_start', [1.4, 21.2, 0.4], [2.2, 22, 0.8], 'green', { split: '' });
    m.box('button_stop', [2.6, 21, 0.3], [3.4, 22.2, 0.8], 'red', { split: '' });
    for (const [i, mat] of [[0, 'green'], [1, 'br'], [2, 'red']]) m.box(`lamp_${i}`, [1.2 + i * 0.9, 24, 0.5], [1.8 + i * 0.9, 24.6, 0.8], mat, { split: '' });
    return m;
  }

  // ------------------------------------------------------------------ partials
  function rotor() {
    const m = mk();
    m.prism('coupling', 'x', [22, 14], 1.9, 9.8, 11.6, 'ci', { split: '', ends: ['east', 'west'] });
    for (const a of [0, 90, 180, 270]) {
      const t = a * Math.PI / 180, y = 22 + 1.4 * Math.sin(t), z = 14 + 1.4 * Math.cos(t);
      m.box(`coupling_bolt_${a}`, [11.6, y - 0.25, z - 0.25], [12, y + 0.25, z + 0.25], 'bright', { split: '' });
    }
    m.prism('shaft', 'x', [22, 14], 0.8, 11.6, 31, 'bright', { split: '', ends: ['east'] });
    m.prism('core', 'x', [22, 14], 3.8, 16, 24, 'lam', { split: '' });
    m.prism('end_ring_w', 'x', [22, 14], 3.4, 15.4, 16, 'bright', { split: '', ends: ['west'] });
    m.prism('end_ring_e', 'x', [22, 14], 3.4, 24, 24.6, 'bright', { split: '', ends: ['east'] });
    m.box('balance_weight', [24.6, 24.2, 13.5], [25.2, 25.2, 14.5], 'red', { split: '' });
    return m;
  }
  function hook() {
    const m = mk();
    m.box('load_chain', [37.7, 37, 13.7], [38.3, 44, 14.3], 'st', { split: '' });
    m.box('hook_block', [36.5, 33, 12.8], [39.5, 37, 15.2], 'haz', { split: '' });
    m.box('hook_sheave_pin', [37.6, 35.4, 12.6], [38.4, 36.2, 15.4], 'bright', { split: '' });
    m.box('hook_shank', [37.6, 31, 13.6], [38.4, 33, 14.4], 'bright', { split: '' });
    m.box('hook_back', [36.4, 30, 13.6], [37.2, 32, 14.4], 'st', { split: '' });
    m.box('hook_bowl', [36.4, 29, 13.6], [39.2, 30, 14.4], 'st', { split: '' });
    m.box('hook_tip', [38.4, 30, 13.6], [39.2, 31.2, 14.4], 'st', { split: '' });
    m.box('hook_latch', [37.3, 31.4, 13.85], [38.6, 31.7, 14.15], 'bright', { split: '' });
    return m;
  }
  const PARTS = { rotor: { model: rotor, shift: [0, 0, 0] }, hook: { model: hook, shift: [-16, -16, 0] } };
  function partial(p) { const s = PARTS[p].model(); const [dx, dy, dz] = PARTS[p].shift; return mk().merge(s, dx, dy, dz, ''); }

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  const DIR = 'machine_shop/assembly';
  function exportAll(root, ids) {
    const out = {};
    for (const id of ids) {
      if (id === 'assembly_stand') {
        PCART.realize(root, stand(), id);
        PCART.saveWhole(root, DIR, id);
        out[id] = 'whole';
      } else {
        const p = id.split('/')[1];
        PCART.realize(root, partial(p), id);
        out[id] = PCART.save(root, DIR + '/assembly_stand', p, 'assembly_stand/partial/' + p);
      }
    }
    return out;
  }

  window.ASM = {
    paint, exportAll, handless: true, ids: ['assembly_stand', 'assembly_stand/rotor', 'assembly_stand/hook'],
    stand, rotor, hook,
  };
})();
