// Machine shop, hand-authored for Blockbench (replaces the spec_visual.py and spec_metallurgy.py placeholders):
// screw-cutting lathe, column drill press, horizontal knee milling machine (6R82 type), crank shaper (7305
// type) and surface grinder (3G71 type).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/machine_shop/machine_tools.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); MTL.paint('<repo>')
//   build + save each model in turn (MTL.build / MTL.save, ids in MTL.ids)
//
// Front to the north everywhere. Partial contracts (FoundryClient):
//   lathe 2x1x1, spindle SPIN_X about y 14, z 8; tool tip at x 17, y 14.5, z 9.6 (MachineFx chips).
//   drill press 1x2x1, spindle SPIN_Y about x 8, z 7; drill point at y 11..12 over the table.
//   milling machine 1x2x1, arbor SPIN_Z about x 8, y 18 (horizontal mill); the disc cutter's lowest point at
//     x 8, y 14.5, z 4.8 (chips).
//   shaper 2x1x1, ram SLIDE_X +-4 px; tool point at y 13.2 over the work at x 23..27.
//   surface grinder 2x1x1, wheel SPIN_Z about x 13, y 14, radius 4: its face at y 10 on the work (sparks).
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
  const { dab, smear, streaks, enamel, mix2, wd } = RL;

  // Machine tool enamel: the grey-green of Soviet shop machines over cast iron, with a few chips knocked through the
  // primer and rust bleeding from them, and cutting oil weeping in dark runs.
  T['machine_shop/paint'] = () => enamel(64, 2201, [104, 122, 114], { chips: 3, oil: 5, sand: 0.1 });
  // Scraped ways and machined faces: bright steel with the crescent flaking of hand scraping, which runs at 45 degrees
  // one way in a patch and the other way in the next, oil caught in some of the hollows, a few scratches.
  T['machine_shop/scraped'] = () => {
    const W = 64, r = rng(2211), H = field(W, W), O = field(W, W), S = field(W, W);
    const patch = fbm(2212, W, W, [32, 16], [1, 0.6]), tone = fbm(2213, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    for (let i = 0; i < 110; i++) {
      const cx = r() * W, cy = r() * W, a = (patch(cx, cy) > 0 ? 1 : -1) * Math.PI / 4 + (r() - 0.5) * 0.3, len = 2.2 + r() * 1.6, curve = 0.6 + r() * 0.5;
      const oily = r() < 0.3;
      for (let t = -1; t <= 1.001; t += 0.25) {
        const x = cx + Math.cos(a) * t * len - Math.sin(a) * t * t * curve, y = cy + Math.sin(a) * t * len + Math.cos(a) * t * t * curve;
        dab(H, x, y, 0.95, -0.22 * (1 - 0.5 * Math.abs(t)));
        if (oily) dab(O, x, y, 1.2, 0.5);
      }
    }
    for (let i = 0; i < 7; i++) { const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = 8 + r() * 16; for (let t = 0; t < len; t++) S.set(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, 1); }
    return bake(H, (x, y) => {
      let c = shade([176, 180, 184], 1 + tone(x, y) * 0.1);
      if (S.at(x, y)) c = shade(c, 1.1);
      const o = Math.min(1, O.at(x, y));
      return o > 0.05 ? mix2(shade(c, 1 - 0.16 * o), [120, 112, 92], 0.18 * o) : c;
    }, 0.7, { gloss: 0.3, cavity: 0.08 });
  };
  // T-slotted table top: ground cast iron with a slot every 250 mm (4 units, 16 px) running along x, each with its
  // chamfered lips, fine grinding marks along the slots, oil in the low corners, rust at the lips, a few scratches.
  T['machine_shop/tslot'] = () => {
    const W = 64, r = rng(2221), H = field(W, W), O = field(W, W), Ru = field(W, W);
    const grind = streaks(r, W, W, 2, 8), tone = fbm(2222, W, W, [32, 16, 8], [1, 0.6, 0.3]), slot = new Int8Array(W);
    for (let y = 0; y < W; y++) { const q = wrap(y - 7, 16); slot[y] = q < 1 ? 1 : q < 3 ? 2 : q < 4 ? 3 : q === 15 ? 3 : 0; }
    const profile = [0, -2.6, -2.6, -2.6, -0.5, -0.5, -0.5, -0.5];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = wrap(y - 7, 16);
      let h = (grind(x, y) - 0.5) * 0.18 + tone(x, y) * 0.3;
      if (q < 2) h += -2.6; else if (q === 2 || q === 15) h += -0.3;
      H.set(x, y, h);
    }
    for (let i = 0; i < 6; i++) { const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 0.5, len = 8 + r() * 16; for (let t = 0; t < len; t++) H.add(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, -0.08); }
    for (let i = 0; i < 4; i++) smear(O, r() * W, 7 + 16 * Math.floor(r() * 4) + 2, 10 + r() * 10, 1.4, 0.9, r);
    for (let i = 0; i < 5; i++) dab(Ru, r() * W, 7 + 16 * Math.floor(r() * 4) + (r() < 0.5 ? -1 : 3), 1.6, 0.6);
    return bake(H, (x, y) => {
      const q = wrap(y - 7, 16);
      let c = q < 2 ? [34, 36, 38] : shade([150, 154, 158], 1 + tone(x, y) * 0.1 + (grind(x, y) - 0.5) * 0.06);
      if (q === 2 || q === 15) c = shade(c, 1.05);
      const o = Math.min(1, O.at(x, y)), ru = Math.min(1, Ru.at(x, y));
      if (o > 0.05) c = shade(c, 1 - 0.2 * o);
      return ru > 0.1 ? mix2(c, [112, 66, 40], Math.min(0.6, ru * 0.6)) : c;
    }, 0.7, { gloss: 0.25, cavity: 0.08 });
  };
  // Vitrified grinding wheel, dressed: aluminium oxide grit bonded in a glassy matrix, a faint helix left by the
  // diamond dresser along x, small pores, dark glaze where the work rubs, iron dust in the pores.
  T['machine_shop/wheel'] = () => {
    const W = 64, r = rng(2231), H = field(W, W), D = field(W, W);
    const grit = cells(W, W, 380, 2232), dress = streaks(r, W, W, 2, 16), tone = fbm(2233, W, W, [32, 16, 8], [1, 0.6, 0.3]), glaze = fbm(2234, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = grit(x, y); H.set(x, y, Math.min(1, c.d / 2.2) * 0.35 * (0.7 + c.site.v * 0.3) + (dress(x, y) - 0.5) * 0.12 - (c.gap < 0.5 ? 0.12 : 0)); }
    for (let i = 0; i < 38; i++) { const x = r() * W, y = r() * W, p = 0.8 + r() * 0.8; dab(H, x, y, p, -1); if (r() < 0.4) dab(D, x, y, p, 0.8); }
    return bake(H, (x, y) => {
      const c = grit(x, y);
      let col = shade([176, 172, 164], 1 + tone(x, y) * 0.12 + (c.site.u - 0.5) * 0.08);
      col = shade(col, 1 - 0.12 * smooth(0.05, 0.4, glaze(x, y)));
      return D.at(x, y) > 0.1 ? mix2(col, [96, 74, 60], Math.min(0.6, D.at(x, y))) : col;
    }, 0.5, { cavity: 0.08 });
  };
  // Side and face cutter seen end on (32 px, radial): the ground face with its turning rings, twelve teeth round the rim
  // with the straw heat tint of the sharpening along their edges, the bore with its keyway.
  T['machine_shop/cutter'] = () => {
    const W = 32, H = field(W, W), r = rng(2241), tone = fbm(2242, W, W, [8, 4], [1, 0.6]);
    const geo = (x, y) => { const dx = x + 0.5 - 16, dy = y + 0.5 - 16, d = Math.hypot(dx, dy) / 16, a = Math.atan2(dy, dx); return { d, a, ph: ((a * 12 / (2 * Math.PI)) % 1 + 1) % 1, key: Math.abs(dx) < 1.2 && dy < 0 && d < 0.42 }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { d, ph, key } = geo(x, y);
      let h = Math.sin(d * 60) * 0.06 + (tone(x, y) - 0.5) * 0.2;
      if (d > 0.74 && d <= 1) h += ph < 0.55 ? -0.2 * (1 - ph / 0.55) - 0.3 : -1.6 * (ph - 0.55) / 0.45 + 0.1;
      if (d < 0.3 || key) h -= 1.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const { d, ph, key } = geo(x, y);
      if (d > 1) return [60, 60, 62];
      if (key) return [44, 46, 50];
      if (d < 0.3) return d > 0.26 ? [118, 120, 124] : [44, 46, 50];
      let c = shade([160, 164, 168], 1 + (tone(x, y) - 0.5) * 0.14);
      if (d > 0.74) { c = ph < 0.55 ? shade(c, 0.78) : c; if (ph < 0.12 || (ph > 0.5 && ph < 0.62)) c = mix2(c, [176, 150, 90], 0.55); }
      if (d > 0.7 && d < 0.74) c = shade(c, 0.7);
      return c;
    }, 0.9, { gloss: 0.4, cavity: 0.1 });
  };

  const MAT = {
    mp: { tex: 'machine_shop/paint', P: 16 }, sc: { tex: 'machine_shop/scraped', P: 16 }, ts: { tex: 'machine_shop/tslot', P: 16 },
    wh: { tex: 'machine_shop/wheel', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'machine_shop/paint' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Handwheel about x or z: rim from four bars, two spokes, a knob.
  function wheel(m, n, axis, c, r, a0, a1) {
    const w = 0.5;
    if (axis === 'x') {
      m.box(`${n}_rim_t`, [a0, c[0] + r - w, c[1] - r], [a1, c[0] + r, c[1] + r], 'ci', { split: '' });
      m.box(`${n}_rim_b`, [a0, c[0] - r, c[1] - r], [a1, c[0] - r + w, c[1] + r], 'ci', { split: '' });
      m.box(`${n}_rim_n`, [a0, c[0] - r, c[1] - r], [a1, c[0] + r, c[1] - r + w], 'ci', { split: '' });
      m.box(`${n}_rim_s`, [a0, c[0] - r, c[1] + r - w], [a1, c[0] + r, c[1] + r], 'ci', { split: '' });
      m.box(`${n}_spoke`, [a0, c[0] - 0.25, c[1] - r], [a1, c[0] + 0.25, c[1] + r], 'st', { split: '' });
      m.box(`${n}_knob`, [a1, c[0] + r - 0.6, c[1] - 0.3], [a1 + 1, c[0] + r, c[1] + 0.3], 'red', { split: '' });
    } else {
      m.box(`${n}_rim_t`, [c[0] - r, c[1] + r - w, a0], [c[0] + r, c[1] + r, a1], 'ci', { split: '' });
      m.box(`${n}_rim_b`, [c[0] - r, c[1] - r, a0], [c[0] + r, c[1] - r + w, a1], 'ci', { split: '' });
      m.box(`${n}_rim_w`, [c[0] - r, c[1] - r, a0], [c[0] - r + w, c[1] + r, a1], 'ci', { split: '' });
      m.box(`${n}_rim_e`, [c[0] + r - w, c[1] - r, a0], [c[0] + r, c[1] + r, a1], 'ci', { split: '' });
      m.box(`${n}_spoke`, [c[0] - r, c[1] - 0.25, a0], [c[0] + r, c[1] + 0.25, a1], 'st', { split: '' });
      m.box(`${n}_knob`, [c[0] + r - 0.6, c[1] - 0.3, a0 - 1], [c[0] + r, c[1] + 0.3, a0], 'red', { split: '' });
    }
  }

  // ---------------------------------------------------------------- lathe
  function lathe() {
    const m = mk();
    m.box('pedestal_w', [0.4, 0, 3], [9, 7, 13], 'mp', { split: '' });
    m.box('pedestal_e', [24, 0, 3], [31.6, 7, 13], 'mp', { split: '' });
    m.box('chip_pan', [0, 7, 1.4], [32, 7.6, 14.6], 'st', { split: 'x' });
    m.box('bed', [0, 7.6, 4], [32, 10, 12], 'mp', { split: 'x' });
    m.box('way_n', [8, 10, 4.6], [31.4, 10.8, 6.6], 'sc', { split: 'x' });
    m.box('way_s', [8, 10, 9.4], [31.4, 10.8, 11.4], 'sc', { split: 'x' });
    // headstock with the gear cover over the Create drive end and change levers
    m.box('headstock', [0.4, 10, 3], [8, 19, 13], 'mp', { split: '' });
    m.box('gear_cover', [0, 10.4, 3.4], [0.6, 18.6, 12.6], 'mp', { split: '' });
    m.prism('drive_boss', 'x', [8, 8], 2.4, 0, 0.6, 'ci', { split: '', ends: ['west'] });
    m.box('lever_a', [3, 19, 6], [3.8, 22, 6.8], 'red', { split: '' });
    m.box('lever_b', [5.2, 19, 9.2], [6, 21.2, 10], 'red', { split: '' });
    m.box('spindle_nose', [8, 12, 6], [8.6, 16, 10], 'sc', { split: '' });
    // quick-change gearbox, lead screw and feed rod along the front
    m.box('feed_box', [0.6, 7.6, 2.2], [8, 10.6, 4], 'mp', { split: '' });
    m.box('lead_screw', [8, 8.6, 1.6], [31.4, 9.2, 2.2], 'bright', { split: 'x' });
    m.box('feed_rod', [8, 7.8, 2.4], [31.4, 8.3, 2.9], 'bright', { split: 'x' });
    // carriage: saddle, apron with handwheel, cross slide, compound, four-way tool post
    m.box('saddle', [14, 10.8, 2.4], [20, 12.4, 13.6], 'mp', { split: '' });
    m.box('apron', [14, 6, 1.4], [20, 10.8, 2.6], 'mp', { split: '' });
    wheel(m, 'apron_wheel', 'z', [16, 8], 1.8, 0.6, 1.4);
    m.box('cross_slide', [15, 12.4, 4], [19, 13.4, 12], 'sc', { split: '' });
    m.box('compound', [15.4, 13.4, 6.6], [18.6, 14, 10.6], 'sc', { split: '' });
    m.box('tool_post', [15.6, 14, 7.2], [18.4, 16.2, 10], 'st', { split: '' });
    m.box('tool_bit', [16.6, 14.2, 9.6], [17.4, 14.8, 10.8], 'bright', { split: '' });
    // tailstock with quill and handwheel
    m.box('tailstock', [25, 10.8, 5], [31, 17, 11], 'mp', { split: '' });
    m.prism('tail_quill', 'x', [14, 8], 0.8, 22, 25, 'sc', { split: '', ends: ['west'] });
    wheel(m, 'tail_wheel', 'x', [14, 8], 2, 31, 31.6);
    return m;
  }

  function latheSpindle() {
    const m = mk('material/bright_steel');
    m.prism('chuck', 'x', [14, 8], 3.4, 8.6, 10.6, 'st', { split: '', ends: ['east'] });
    for (const [dy, dz] of [[2.2, 0], [-1.1, 1.9], [-1.1, -1.9]]) m.box(`jaw_${dy}_${dz}`, [10.6, 14 + dy - 0.6, 8 + dz - 0.6], [11.6, 14 + dy + 0.6, 8 + dz + 0.6], 'st', { split: '' });
    m.prism('work', 'x', [14, 8], 1.5, 10.6, 17.4, 'ci', { split: '', ends: ['east'] });
    m.prism('work_turned', 'x', [14, 8], 1.2, 17.4, 22, 'bright', { split: '', ends: ['east'] });
    return m;
  }

  // ---------------------------------------------------------------- drill press
  function drillPress() {
    const m = mk();
    m.box('base', [1, 0, 1], [15, 2.4, 15], 'mp', { split: '', face: { up: 'ts' } });
    m.prismY('column', [8, 13], 2, 2.4, 27, 'sc');
    m.box('drive_box', [5.4, 4.6, 13], [10.6, 11, 16], 'ci', { split: '' });
    m.box('table_arm', [6, 8.6, 9], [10, 11, 13], 'mp', { split: '' });
    m.box('table', [2.6, 9.6, 1.6], [13.4, 11, 11.4], 'mp', { split: '', face: { up: 'ts' } });
    m.box('work', [5.4, 11, 4.4], [10.6, 11.6, 9.6], 'ci', { split: '' });
    m.box('head', [4, 18.6, 3], [12, 27.6, 15], 'mp', { split: '' });
    m.box('quill_housing', [6, 15.4, 4.6], [10, 18.6, 9.4], 'mp', { split: '' });
    m.box('belt_guard', [3, 27.6, 3], [13, 30.2, 11], 'mp', { split: '' });
    m.box('motor', [5, 27.6, 11], [11, 32, 15.6], 'ci', { split: '' });
    for (let k = 0; k < 4; k++) m.box(`motor_fin_${k}`, [4.6, 28.2 + k, 11.4], [11.4, 28.6 + k, 15.2], 'ci', { split: '' });
    // three-star feed handle on the right
    m.box('feed_hub', [12, 21.4, 6.4], [13.4, 23.6, 8.6], 'st', { split: '' });
    for (const [n, f, t] of [['a', [13.4, 22.2, 7.2], [16, 22.8, 7.8]], ['b', [12.4, 23.6, 7.2], [13, 26.4, 7.8]], ['c', [12.4, 18.6, 7.2], [13, 21.4, 7.8]]]) {
      m.box(`feed_arm_${n}`, f, t, 'bright', { split: '' });
    }
    m.box('feed_knob', [15.6, 21.9, 7], [16, 23.1, 8], 'red', { split: '' });
    m.box('depth_stop', [10, 16, 3.6], [10.6, 22, 4.2], 'bright', { split: '' });
    return m;
  }

  function drillSpindle() {
    const m = mk('material/bright_steel');
    m.prismY('spindle', [8, 7], 0.9, 13.6, 15.4, 'sc');
    m.prismY('chuck', [8, 7], 1.4, 12.6, 13.6, 'st', { ends: ['down'] });
    m.prismY('drill', [8, 7], 0.4, 11.4, 12.6, 'bright');
    return m;
  }

  // ---------------------------------------------------------------- horizontal mill
  function mill() {
    const m = mk();
    m.box('base', [1, 0, 1], [15, 2, 16], 'mp', { split: '' });
    m.box('column', [3, 2, 9], [13, 30, 16], 'mp', { split: 'y' });
    m.box('column_ways', [3.6, 2, 8.6], [12.4, 26, 9], 'sc', { split: 'y' });
    m.prism('drive_boss', 'x', [8, 12.6], 2.2, 2.4, 3, 'ci', { split: '', ends: ['west'] });
    // knee on the column ways with the elevating screw, saddle, table with T-slots overhanging both sides
    m.box('knee', [3.4, 4, 2.6], [12.6, 10, 8.6], 'mp', { split: '' });
    m.box('elevating_screw', [7.6, 2, 4.6], [8.4, 4, 5.4], 'bright', { split: '' });
    m.box('saddle', [3.4, 10, 3], [12.6, 11.6, 8.6], 'mp', { split: '' });
    m.box('table', [-6, 11.6, 3.4], [22, 13, 8.2], 'mp', { split: 'x', face: { up: 'ts' } });
    wheel(m, 'table_wheel_w', 'x', [12.3, 5.8], 1.6, -7, -6);
    wheel(m, 'knee_crank', 'z', [6, 7], 1.4, 1.6, 2.4);
    m.box('feed_lever', [11, 8, 2.2], [11.6, 10.6, 2.6], 'red', { split: '' });
    // machine vise with the work under the cutter
    m.box('vise_body', [4.6, 13, 3.8], [11.4, 13.6, 7.8], 'mp', { split: '' });
    m.box('vise_jaw_fixed', [4.6, 13.6, 6.8], [11.4, 14.6, 7.8], 'sc', { split: '' });
    m.box('vise_jaw_moving', [4.6, 13.6, 3.8], [11.4, 14.6, 4.4], 'sc', { split: '' });
    m.box('work', [5.4, 13.6, 4.4], [10.6, 14.4, 6.8], 'ci', { split: '' });
    // overarm on top, arbor support hanging at the front, spindle nose on the column face
    m.box('overarm', [5.2, 26.4, 0.6], [10.8, 29.4, 16], 'sc', { split: 'z' });
    m.box('arbor_support', [6, 19.6, 0.8], [10, 26.4, 2.8], 'mp', { split: '' });
    m.box('arbor_bearing', [6.6, 16.6, 0.8], [9.4, 19.6, 2.8], 'mp', { split: '' });
    m.prism('spindle_nose', 'z', [8, 18], 2, 8.6, 9, 'sc', { split: '', ends: ['north'] });
    // motor at the back of the column
    m.box('motor', [4, 4, 16], [12, 12, 16.6], 'ci', { split: '' });
    return m;
  }

  // Arbor partial, spun about z through (8, 18): the arbor, spacer collars and the side-and-face disc cutter.
  function millArbor() {
    const m = mk('material/bright_steel');
    m.prism('arbor', 'z', [8, 18], 0.7, 1.4, 8.6, 'bright', { split: '' });
    for (const [a, b] of [[2.8, 4], [5.6, 8.6]]) m.prism(`collar_${a}`, 'z', [8, 18], 1.2, a, b, 'sc', { split: '' });
    m.disc('cutter', 'z', [8, 18], 3.5, 4, 5.6, 'st', 'machine_shop/cutter', 'north');
    return m;
  }

  // ---------------------------------------------------------------- shaper
  function shaper() {
    const m = mk();
    m.box('base', [0, 0, 2], [32, 2, 14], 'mp', { split: 'x' });
    m.box('body', [0.4, 2, 3], [18, 14, 13], 'mp', { split: '' });
    m.prism('drive_boss', 'x', [8, 8], 2.4, 0, 0.4, 'ci', { split: '', ends: ['west'] });
    m.box('motor', [2, 3, 13], [10, 10, 16], 'ci', { split: '' });
    for (let k = 0; k < 4; k++) m.box(`motor_fin_${k}`, [2.4 + k * 2, 3, 15.6], [3 + k * 2, 10, 16.2], 'ci', { split: '' });
    m.box('ram_ways', [2, 14, 4.4], [18, 14.6, 11.6], 'sc', { split: '' });
    m.box('stroke_lever', [8, 14, 2.2], [8.8, 17, 3], 'red', { split: '' });
    wheel(m, 'stroke_wheel', 'z', [12, 8], 1.6, 2.2, 3);
    // cross rail on the front of the body, the table on it with a vise and the work
    m.box('cross_rail', [18, 6, 1], [19.6, 11, 15], 'sc', { split: '' });
    m.box('table', [19.6, 4, 3], [30, 11.6, 13], 'mp', { split: '', face: { up: 'ts' } });
    m.box('table_support', [22, 2, 5], [28, 4, 11], 'ci', { split: '' });
    m.box('vise', [21.6, 11.6, 5], [28.4, 12.6, 11], 'ci', { split: '' });
    m.box('work', [22.6, 12.6, 6], [27.4, 13.2, 10], 'ci', { split: '' });
    m.box('feed_screw', [20, 9, 0.4], [30, 9.6, 1], 'bright', { split: '' });
    return m;
  }

  // Ram partial, slid along x: ram on its ways, the tool head with clapper box and the tool.
  function shaperRam() {
    const m = mk();
    m.box('ram', [4, 14.6, 5], [22, 18, 11], 'sc', { split: '' });
    m.box('ram_top', [4, 18, 5.6], [22, 18.4, 10.4], 'mp', { split: '' });
    m.box('head', [20, 14, 6], [24, 18, 10], 'mp', { split: '' });
    m.box('clapper', [21, 13.6, 6.6], [23, 14, 9.4], 'st', { split: '' });
    m.box('tool', [21.6, 13.2, 7.6], [22.4, 13.6, 8.4], 'bright', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- surface grinder
  function grinder() {
    const m = mk();
    m.box('base', [0, 0, 2], [32, 7.6, 14], 'mp', { split: 'x' });
    m.box('saddle_ways', [1, 7.6, 3.4], [26, 8.2, 12.6], 'sc', { split: 'x' });
    m.box('table', [1.6, 8.2, 3], [26, 9.2, 13], 'mp', { split: 'x' });
    m.box('chuck', [5, 9.2, 4], [21, 9.6, 12], 'sc', { split: '' });
    m.box('work', [10, 9.6, 6], [16, 10, 10], 'ci', { split: '' });
    for (const x of [3, 23.6]) m.box(`table_dog_${x}`, [x, 9.2, 3.2], [x + 0.6, 10.4, 3.8], 'red', { split: '' });
    wheel(m, 'table_wheel', 'z', [8, 4.6], 1.8, 1.2, 2);
    // column at the east end, wheel head on its ways reaching over the table, guard over the wheel
    m.box('column', [26, 0, 4], [32, 23, 12], 'mp', { split: 'y' });
    m.box('wheel_head', [15, 16, 5], [26, 22, 11], 'mp', { split: '' });
    m.box('head_motor', [18, 22, 5.6], [24, 25, 10.4], 'ci', { split: '' });
    m.box('guard_top', [8.4, 18.4, 4.4], [17.6, 19, 11.6], 'mp', { split: '' });
    m.box('guard_back', [8.4, 12, 11], [17.6, 18.4, 11.6], 'mp', { split: '' });
    m.box('guard_east', [17, 12, 4.4], [17.6, 18.4, 11], 'mp', { split: '' });
    m.box('coolant_nozzle', [8.6, 11, 7.6], [9.6, 12, 8.4], 'br', { split: '' });
    wheel(m, 'downfeed_wheel', 'z', [28, 17], 1.6, 3.2, 4);
    return m;
  }

  // Wheel partial, spun about z through (13, 14): the wheel between flanges.
  function grinderWheel() {
    const m = mk('machine_shop/wheel');
    m.prism('wheel', 'z', [13, 14], 4, 5.4, 10.6, 'wh', { split: '', ends: ['north', 'south'] });
    m.prism('flange', 'z', [13, 14], 2, 5, 11, 'st', { split: '', ends: ['north', 'south'] });
    return m;
  }



  const BUILDS = {
    machine_lathe: { model: lathe },
    'machine_lathe/spindle': { model: latheSpindle, java: 'machine_lathe/partial/spindle' },
    drill_press: { model: drillPress },
    'drill_press/spindle': { model: drillSpindle, java: 'drill_press/partial/spindle' },
    milling_machine: { model: mill },
    'milling_machine/spindle': { model: millArbor, java: 'milling_machine/partial/spindle' },
    shaping_machine: { model: shaper },
    'shaping_machine/ram': { model: shaperRam, java: 'shaping_machine/partial/ram' },
    surface_grinder: { model: grinder },
    'surface_grinder/wheel': { model: grinderWheel, java: 'surface_grinder/partial/wheel' },
  };

  window.MTL = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'machine_shop', id, BUILDS[id].java),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'machine_shop', id, BUILDS[id].java); }
      return out;
    },
    preview(root) {
      return PCART.realize(root, lathe().merge(latheSpindle(), 0, 0, 0, 'ls_').merge(drillPress(), 40, 0, 0, 'd_').merge(drillSpindle(), 40, 0, 0, 'ds_')
        .merge(mill(), 60, 0, 0, 'm_').merge(millArbor(), 60, 0, 0, 'ma_').merge(shaper(), 0, 0, 30, 's_').merge(shaperRam(), 0, 0, 30, 'sr_')
        .merge(grinder(), 40, 0, 30, 'g_').merge(grinderWheel(), 40, 0, 30, 'gw_'), 'machine_tools_preview');
    },
  };
})();
