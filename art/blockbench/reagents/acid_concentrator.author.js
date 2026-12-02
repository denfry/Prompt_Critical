// Nitric acid concentrator (Pauling process, sulphuric acid as the water-taking agent), hand-authored for
// Blockbench. It replaces the borrowed reagents/fractionating_column, which the methanol column keeps.
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (shared yellow):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/reagents/acid_concentrator.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); ACN.paint('<repo>')
//   build + save each model in turn (ACN.build / ACN.save, ids in ACN.ids)
//
// 1x3x1 about the middle block (x, z 0..16, y -16..32), front to the north. The controller is the bottom block.
// The column is built of flanged sections of acid-resisting silicon iron (ferrosilid), dark and dull, bolted
// up from a brick-lined base. In the base the spent sulphuric acid boils off its last nitric acid over the
// steam heater, and a sight glass shows it glowing orange when lit (_lit). Weak nitric acid and oleum or
// strong sulphuric acid come in part way up (orange, acids by GOST 14202). The strong nitric vapour leaves at
// the top for the bleacher and the glass condenser coil, which hangs on the north side and drains strong acid
// back down. Steam (red) comes in to the base heater and condensate leaves it.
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
  const { rng, img, put, get, add, mix, rect, grain, writePng } = PCART;
  const T = {};
  const C = [8, 8];

  const { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const { dab, smear, streaks, enamel, mix2, wd } = RL;

  // Silicon iron castings: dark grey, brittle and granular as cast, a fine pitted skin, a few shrink pits, and the white
  // acid bloom (iron and silicon salts) that ran down from the flange joints and dried in streaks.
  T['acid_concentrator/ferrosilid'] = () => {
    const W = 64, r = rng(3601), H = field(W, W), B = field(W, W);
    const skin = fbm(3602, W, W, [32, 16, 8], [1, 0.7, 0.4]), gr = cells(W, W, 150, 3603), tone = fbm(3604, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = gr(x, y); H.set(x, y, skin(x, y) * 0.8 + Math.min(1, c.d / 3) * 0.25 - (c.gap < 0.6 ? 0.15 : 0)); }
    for (let i = 0; i < 9; i++) dab(H, r() * W, r() * W, 0.7 + r() * 0.9, -0.9);
    for (let i = 0; i < 6; i++) smear(B, r() * W, r() * W, 10 + r() * 22, 1 + r() * 1.3, 1, r);
    return bake(H, (x, y) => {
      const c = gr(x, y);
      let col = shade([70, 72, 74], 1 + tone(x, y) * 0.12 + (c.site.u - 0.5) * 0.1);
      const b = Math.min(1, B.at(x, y));
      return b > 0.05 ? mix2(col, [196, 192, 170], b * 0.5) : col;
    }, 0.8, { gloss: 0.1, cavity: 0.15 });
  };
  // Acid brick lining of the base: dense light buff bricks, 230 x 65 mm so 16 x 4 px with the joint, in stretcher bond
  // (half a brick between courses), joints of acid-proof cement struck back, every brick its own burn, a few chipped
  // arrises and a pale bloom of salts on some faces.
  T['acid_concentrator/acid_brick'] = () => {
    const W = 64, r = rng(3611), H = field(W, W), bricks = [];
    const face = fbm(3612, W, W, [16, 8, 4], [1, 0.6, 0.4]), mort = fbm(3613, W, W, [8, 4], [1, 0.7]), bloom = fbm(3614, W, W, [16, 8], [1, 0.6]);
    for (let j = 0; j < 16; j++) { const row = []; for (let k = 0; k < 4; k++) row.push({ t: 1 + (r() - 0.5) * 0.14, dark: r() < 0.12, chip: r() < 0.2 ? [r() < 0.5 ? 0 : 14, r() < 0.5 ? 0 : 2] : null }); bricks.push(row); }
    const at = (x, y) => { const j = wrap(y, 64) >> 2, u = wrap(x - (j % 2) * 8, 64), k = u >> 4; return { b: bricks[j][k], u: u & 15, v: wrap(y, 64) & 3 }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y), joint = p.v === 3 || p.u === 15;
      let h = joint ? -0.7 + mort(x, y) * 0.5 : 0.5 + face(x, y) * 0.25;
      if (!joint && p.b.chip && Math.abs(p.u - p.b.chip[0]) < 2 && Math.abs(p.v - p.b.chip[1]) < 1.5) h -= 0.6;
      if (!joint && (p.u === 0 || p.v === 0)) h += 0.15;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const p = at(x, y), joint = p.v === 3 || p.u === 15;
      if (joint) return shade([88, 82, 74], 1 + mort(x, y) * 0.25);
      let c = shade([184, 170, 142], p.b.t * (1 + face(x, y) * 0.09));
      if (p.b.dark) c = shade(mix2(c, [150, 126, 96], 0.5), 1);
      if (bloom(x, y) > 0.18) c = mix2(c, [214, 208, 190], 0.3);
      return c;
    }, 0.8, { cavity: 0.15 });
  };
  // Orange acid pipe (GOST 14202: acids): enamel over steel, a chip or two, a weep of acid-dark runs.
  T['acid_concentrator/acid_pipe'] = () => enamel(64, 3621, [196, 112, 40], { chips: 2, oil: 2, gloss: 0.25 });
  // Glass condenser coil: pale green borosilicate, the darker turns of the coil seen through it every 8 units, a window
  // reflected in soft vertical bands, a few seeds (bubbles) in the glass.
  T['acid_concentrator/glass'] = () => {
    const W = 64, r = rng(3631), H = field(W, W), wav = fbm(3632, W, W, [32, 16], [1, 0.5]);
    const dots = []; for (let i = 0; i < 7; i++) dots.push([r() * W, r() * W, 0.7 + r() * 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wav(x, y) * 0.5);
    for (const [x, y, s] of dots) dab(H, x, y, s, 0.6);
    return bake(H, (x, y) => {
      const coil = smooth(0.2, 0.9, Math.cos((y / 32) * Math.PI * 2) * 0.5 + 0.5);
      let c = mix2([190, 214, 204], [144, 182, 162], coil * 0.85);
      const refl = Math.cos(((x - 18) / 64) * Math.PI * 2 * 2); if (refl > 0.82) c = mix2(c, [236, 246, 240], (refl - 0.82) / 0.18 * 0.6);
      return shade(c, 1 + wav(x, y) * 0.05);
    }, 0.6, { gloss: 0.5, cavity: 0.05 });
  };
  // Smoked sight glass, cold: dark brown, a haze of acid fume film, a reflection of the shop light.
  T['acid_concentrator/sight'] = () => {
    const W = 64, haze = fbm(3641, W, W, [32, 16, 8], [1, 0.6, 0.4]), H = field(W, W);
    return bake(H, (x, y) => {
      let c = shade([46, 40, 34], 1 + haze(x, y) * 0.5);
      const d = Math.abs(wd(x - y * 0.8 - 14, 64)); if (d < 3) c = mix2(c, [150, 146, 136], 0.22 * (1 - d / 3));
      return c;
    }, 0.5, { gloss: 0.3 });
  };
  // Sight glass lit: the boiling acid glows orange-white, hotter in the middle, a roil of brighter foam. Stays bright.
  T['acid_concentrator/sight_hot'] = () => {
    const W = 64, roil = fbm(3651, W, W, [16, 8, 4], [1, 0.7, 0.4]);
    const im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = Math.max(0, Math.min(1, y / 63 + roil(x, y) * 0.5));
      put(im, x, y, mix2([255, 202, 96], [214, 96, 30], t));
    }
    return im;
  };

  const MAT = {
    fs: { tex: 'acid_concentrator/ferrosilid', P: 16 }, ab: { tex: 'acid_concentrator/acid_brick', P: 16 },
    ap: { tex: 'acid_concentrator/acid_pipe', P: 16 }, gl: { tex: 'acid_concentrator/glass', P: 16 },
    sg: { tex: 'acid_concentrator/sight', P: 16 }, sgH: { tex: 'acid_concentrator/sight_hot', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, {}), { particle: 'acid_concentrator/ferrosilid' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function column(lit) {
    const m = mk();
    const full = (t) => ({ tex: t, uv: [0, 0, 16, 16] });
    // brick-lined base on a plinth, sight glass, steam heater nozzles
    m.box('plinth', [0.5, -16, 0.5], [15.5, -14.6, 15.5], 'ci', { split: '' });
    m.box('base', [1.5, -14.6, 1.5], [14.5, -4, 14.5], 'ab');
    m.box('base_band_lo', [1.2, -13, 1.2], [14.8, -12.2, 14.8], 'st', { split: '' });
    m.box('base_band_hi', [1.2, -6, 1.2], [14.8, -5.2, 14.8], 'st', { split: '' });
    m.box(`${lit ? 'glow_' : ''}sight`, [6, -10.4, 1], [10, -7.6, 1.5], lit ? 'sgH' : 'sg', { split: '', face: { north: full(lit ? 'acid_concentrator/sight_hot' : 'acid_concentrator/sight') } });
    m.box('sight_frame', [5.4, -11, 1.2], [10.6, -10.4, 1.6], 'ci', { split: '' });
    m.box('steam_in', [14.5, -12, 6.6], [16, -10.4, 8.2], 'red', { split: '' });
    m.box('condensate', [14.5, -14.4, 10], [16, -13.4, 11], 'green', { split: '' });
    m.box('spent_acid', [7.2, -16, 14.5], [8.8, -13, 16], 'ap', { split: '' });
    // column sections with flanges
    const flanges = [-4, 2, 8, 14, 20, 26];
    m.cylY('column', C, 4.6, -4, 28, 'fs', { cap: 'acid_concentrator/ferrosilid' });
    for (const y of flanges) {
      m.cylY(`flange_${y}`, C, 5.8, y, y + 1.2, 'ci', { cap: 'material/cast_iron', bottom: true });
      for (let k = 0; k < 8; k++) {
        const a = (k + 0.5) * Math.PI / 4, x = 8 + 5.3 * Math.cos(a), z = 8 + 5.3 * Math.sin(a);
        m.box(`bolt_${y}_${k}`, [x - 0.3, y - 0.4, z - 0.3], [x + 0.3, y + 1.4, z + 0.3], 'st', { split: '' });
      }
    }
    // feeds: weak nitric acid and sulphuric acid part way up from the east
    m.box('feed_hno3', [12.4, 10, 7.2], [16, 11.4, 8.8], 'ap', { split: '' });
    m.box('feed_h2so4', [12.4, 16, 3.6], [16, 17.4, 5.2], 'ap', { split: '' });
    m.box('feed_h2so4_ring', [14, 15.9, 3.5], [14.6, 17.5, 5.3], 'red', { split: '' });
    // vapour off the top to the glass condenser on the north side, strong acid back down
    m.box('vapour_up', [7, 28, 7], [9, 31, 9], 'fs', { split: '' });
    m.box('vapour_over', [7, 29.4, 1], [9, 31.4, 9], 'fs', { split: '' });
    m.box('condenser_coil', [6, 14, 0.4], [10, 29.4, 3.4], 'gl', { split: 'y' });
    for (const y of [15, 21, 27]) m.box(`coil_clamp_${y}`, [5.6, y, 0.2], [10.4, y + 0.6, 3.6], 'ci', { split: '' });
    m.box('return', [7.4, 4, 1.4], [8.6, 14, 2.6], 'ap', { split: 'y' });
    m.box('return_in', [7.4, 4, 1.4], [8.6, 5.2, 3.6], 'ap', { split: '' });
    // cooling water to the condenser jacket
    m.box('cw_line', [12, 20, 1.2], [13, 32, 2.2], 'green', { split: 'y' });
    m.box('cw_branch', [10, 27, 1.2], [13, 28, 2.2], 'green', { split: '' });
    // ladder up the back
    for (const x of [6, 9.6]) m.box(`ladder_${x}`, [x, -4, 13.6], [x + 0.4, 30, 14], 'yel', { split: 'y' });
    for (let y = -2; y < 30; y += 3) m.box(`rung_${y}`, [6, y, 13.6], [10, y + 0.3, 14], 'yel', { split: '' });
    return m;
  }

  const BUILDS = {
    acid_concentrator: { model: () => column(false) },
    acid_concentrator_lit: { model: () => column(true) },
  };

  window.ACN = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'reagents', id, BUILDS[id].java),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'reagents', id, BUILDS[id].java); }
      return out;
    },
    preview(root) { return PCART.realize(root, column(false).merge(column(true), 20, 0, 0, 'l_'), 'acid_concentrator_preview'); },
  };
})();
