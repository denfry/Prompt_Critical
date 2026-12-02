// M8 engines, wind, geothermal and analysers not yet in the mod, hand-authored. Replaces the spec_grid2.py,
// spec_oilgas.py and spec_metallurgy2.py placeholders of the diesel and gas engine gensets and their flywheels, the
// gasoline engine and its crankshaft, fired heater casing pieces, process chromatograph, quality analyser and its
// CFR flywheel, PGM refinery hood; draws the GDD 15 wind turbine (tower sections, nacelle, hub, blade segments,
// controller), the geothermal wellhead and its stem, flash separator and NCG ejector, and the weather station.
// Run headless: node art/tools/pcart_headless.js <repo> grid/m8_power.author.js M8P --paint
//
// Front to the north. Pivots: engine flywheels about z through (8, -2) on the front face (z -16); gasoline
// crankshaft about z through (8, 8); analyser flywheel about x through (y 6, z 6); wellhead stem about y through
// (8, 8); the nacelle turns about y through (8, 8) (yaw), the hub about z through (8, 8), blades about their own
// axis (z through (8, 8)). Big turbines exceed 3 blocks, so the tower and nacelle come in 3x3x3 segments.
(function () {
  const { rng, img, put, get, add, mix, rect, grain } = PCART;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm8power/';
  const { smooth, cells, fbm, field, blurred, bake, shade } = PCART.relief;
  const T = {};

  // ---------------------------------------------------------------- relief painting (art restyle, 4 px per unit)
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). A tiled texture of period 16 units is
  // 64 px; the dials and doors mapped whole keep their layout at twice the old 32 px coordinates.
  const wd = (d, n) => d - n * Math.round(d / n);
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, dirt or oil in a soft run that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 inside (bare metal), 1 on the torn rim (primer), 0 on the paint.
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
  // A soft straight mark (scuff, scratch) into a mask.
  function stroke(F, x0, y0, a, len, wid, v) {
    for (let t = 0; t < len; t += 0.5) dab(F, x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, wid, v * Math.sin(Math.PI * (t + 0.5) / (len + 1)));
  }
  // Enamel over sheet steel: the faint wave of the sheet under the coat, knocks chipped through the red-brown primer
  // to the steel, and what the place leaves on it: rust bled from the chips and run down (outdoors), rain dirt in
  // streaks, oil weeping in dark runs, greasy finger marks, boot and trolley scuffs, paint chalked by the sun.
  function enamel(o) {
    const W = o.W || 64, r = rng(o.seed), H = field(W, W), R = field(W, W), O = field(W, W), D = field(W, W), S = field(W, W), K = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [32, 16], [1, 0.5]), peel = fbm(o.seed + 2, W, W, [4, 2], [1, 0.6]);
    const tone = fbm(o.seed + 3, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    const flakes = [];
    for (const s of o.chips || []) {
      const cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]);
      if (o.rust) { dab(R, cx, cy, s * 1.9, 0.45 * o.rust); smear(R, cx, cy + s, (4 + r() * 10) * o.rust, 0.5 + s * 0.35, 0.9 * o.rust, r); }
    }
    const chip = chips(W, flakes, o.seed + 4);
    for (let i = 0; i < (o.runs || 0); i++) smear(D, r() * W, r() * W, 16 + r() * 34, 0.7 + r() * 1.3, 0.7, r);
    for (let i = 0; i < (o.oil || 0); i++) smear(O, r() * W, r() * W, 8 + r() * 18, 1.6 + r() * 1.6, 1.1, r);
    for (let k = 0; k < (o.smudge || 0); k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 4; i++) dab(S, cx + (r() - 0.5) * 9, cy + (r() - 0.5) * 6, 1.3 + r() * 0.9, 0.5); }
    for (let k = 0; k < (o.scuffs || 0); k++) stroke(K, r() * W, r() * W, (r() - 0.5) * 0.7 + (r() < 0.5 ? 0 : Math.PI), 5 + r() * 10, 0.8, 0.7);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * (o.wave || 0.8) + peel(x, y) * 0.12 - (k ? 0.5 : 0) - (k === 2 ? 0.3 : 0) + Math.min(1, O.at(x, y)) * 0.12 + (o.hfn ? o.hfn(x, y, k) : 0));
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? (o.metal || [100, 98, 96]) : k === 1 ? [122, 64, 46] : shade(o.base, 1 + tone(x, y) * (o.mottle || 0.05));
      if (!k && o.chalk) c = mix(c, o.chalkTo || [214, 212, 204], o.chalk * smooth(-0.2, 0.5, tone(x, y)));
      const d = Math.min(1, D.at(x, y)); if (d > 0.02) c = mix(c, o.dirt || [104, 96, 82], d * 0.32);
      const s = Math.min(1, S.at(x, y)); if (s > 0.02) c = shade(c, 1 - s * 0.1);
      const kk = Math.min(1, K.at(x, y)); if (kk > 0.02) c = mix(c, o.scuffCol || [74, 72, 70], kk * 0.45);
      const oo = Math.min(1, O.at(x, y)); if (oo > 0.02) c = mix(shade(c, 1 - 0.25 * oo), [62, 52, 36], 0.2 * oo);
      const rr = Math.min(1, R.at(x, y)); if (rr > 0.04) c = mix(c, [122, 68, 40], rr * (k === 2 ? 0.85 : 0.55));
      if (o.cfn) c = o.cfn(x, y, c, k);
      return c;
    }, o.k || 0.8, { gloss: o.gloss == null ? 0.15 : o.gloss, cavity: 0.12 });
  }

  // Nacelle and spinner cover in white glass-fibre: a glossy gelcoat with the faint orange peel of the spray, a few
  // dirt runs from the vents and bolts, a drip of gearbox oil, and the chalking of years of sun.
  T.fibre = () => enamel({ seed: 37101, base: [232, 234, 232], chips: [0.6], runs: 5, oil: 1, chalk: 0.06, chalkTo: [242, 242, 238], wave: 0.45, mottle: 0.025, gloss: 0.35, dirt: [150, 144, 128], k: 0.7 });
  // Glaze ice on the blades and cover: clear ice in a hard skin, bluer where thick and whiter where trapped air
  // clouds it, hairline cracks where it has flexed with the blade, feathery rime pointing upwind.
  T.ice = () => {
    const W = 64, H = field(W, W), thick = fbm(37102, W, W, [32, 16, 8], [1, 0.6, 0.3]), air = fbm(37103, W, W, [16, 8, 4], [1, 0.6, 0.4]), rime = fbm(37104, 16, W, [8, 4, 2], [1, 0.6, 0.4]);
    const cr = cells(W, W, 9, 37105, 1, 1.4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, thick(x, y) * 0.9 + air(x, y) * 0.2 + rime(x / 4, y) * 0.25 * smooth(0.1, 0.4, air(x, y)) - (cr(x, y).gap < 0.3 ? 0.2 : 0));
    return bake(H, (x, y) => {
      let c = mix([182, 212, 230], [222, 238, 247], smooth(-0.4, 0.4, -thick(x, y) + air(x, y) * 0.5));
      c = mix(c, [236, 244, 250], smooth(0.12, 0.4, air(x, y)) * 0.6);
      if (cr(x, y).gap < 0.3) c = mix(c, [244, 248, 252], 0.35);
      return c;
    }, 0.8, { gloss: 0.7, cavity: 0.06 });
  };
  // Diesel set enamel, RAL 6011 reseda green on cast iron and sheet: the filler's faint wave, oil weeping down from
  // joints, dust, a few knocks bleeding rust.
  T.ral6011 = () => enamel({ seed: 37103, base: [90, 110, 82], chips: [1.3, 1, 0.8], rust: 0.6, runs: 3, oil: 3, smudge: 1, scuffs: 2, wave: 0.9, mottle: 0.05, metal: [108, 104, 98] });
  // Tubular tower section in white-grey enamel with the welded girth seam at the foot of each tile: a raised bead 2 px
  // high, its heat-affected zone straw and brown on both sides, rust bleeding down from it, chalk on the paint.
  T.tower = () => enamel({ seed: 37104, base: [214, 218, 218], chips: [0.8], rust: 0.9, runs: 6, chalk: 0.1, chalkTo: [236, 236, 230], wave: 0.5, mottle: 0.03, metal: [118, 116, 112],
    hfn: (x, y) => (y >= 61 ? 0.7 + Math.sin(x * 0.9) * 0.15 : y >= 59 ? 0.15 : 0),
    cfn: (x, y, c) => (y >= 61 ? [158, 154, 148] : y >= 58 ? mix(c, [150, 122, 84], 0.45) : y < 3 ? mix(c, [150, 122, 84], 0.25) : c) });
  // White louvre box of the weather station, ASA-painted wood slats in Stevenson pattern: sloped slats 8 px apart, the
  // lower edge of each a lip, the gap under it deep in shadow; dust on the upper face.
  T.louvre_white = () => {
    const W = 64, H = field(W, W), tone = fbm(37106, W, W, [16, 8], [1, 0.5]), dust = fbm(37107, W, W, [8, 4], [1, 0.6]), fine = fbm(37108, W, W, [8, 4, 2], [1, 0.5, 0.3]);
    const slope = (y) => { const v = y % 8; return v < 5 ? v / 5 : v === 5 ? 1.05 : -1.2; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, slope(y) * 0.6 + fine(x, y) * 0.12);
    return bake(H, (x, y) => {
      const v = y % 8; let c = shade([238, 238, 232], 1 + tone(x, y) * 0.04);
      if (v >= 6) c = shade(c, 0.68);
      return mix(c, [196, 192, 178], smooth(0.1, 0.4, dust(x, y)) * 0.25 * (v < 5 ? 1 : 0.3));
    }, 0.7, { gloss: 0.15, cavity: 0.1 });
  };
  // Heating coil running red-hot: resistance wire wound in turns every 16 px, bright yellow-orange along the crest of
  // each turn and dull red between, hotter in the middle of the element and speckled with dark oxide. Self-lit.
  T.coil_hot = () => {
    const W = 64, heat = fbm(37109, W, W, [32, 16], [1, 0.5]), ox = fbm(37110, W, W, [4, 2], [1, 0.7]), img1 = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = Math.cos(((x % 16) - 8 + 0.5) / 16 * Math.PI * 2) * 0.5 + 0.5, h = 0.5 + heat(x, y) * 0.8;
      let c = mix([150, 52, 28], [244, 126, 52], Math.min(1, Math.max(0, t * 0.85 + (h - 0.5) * 0.7)));
      c = mix(c, [96, 38, 26], smooth(0.2, 0.45, ox(x, y)) * 0.35);
      put(img1, x, y, c);
    }
    return img1;
  };
  // Steel blade skin of the wind rotor: painted grey steel plate, a faint wave from the forming, scuffs, a dust and
  // oil film, small knocks bleeding rust.
  T.steel_blade = () => enamel({ seed: 37106, base: [150, 154, 156], chips: [1.2, 0.9, 0.7], rust: 0.5, runs: 3, oil: 1, scuffs: 4, wave: 0.7, mottle: 0.05, gloss: 0.25, metal: [118, 116, 112] });

  const MATX = {
    fibre: { tex: D + 'fibre', P: 16 }, ice: { tex: D + 'ice', P: 16 }, g6011: { tex: D + 'ral6011', P: 16 }, twr: { tex: D + 'tower', P: 16 },
    lwh: { tex: D + 'louvre_white', P: 16 }, chot: { tex: D + 'coil_hot', P: 16 }, sblade: { tex: D + 'steel_blade', P: 16 },
    refr: { tex: 'm8ref/refr', P: 16 }, sb: { tex: 'm8ref/sblue', P: 16 }, frost: { tex: 'm8ref/frost', P: 16 },
    gband: { tex: 'm8field/gasband', P: 16 }, ypost: { tex: 'm8field/yellow_post', P: 16 }, gb: { tex: 'm8field/greyblue', P: 16 }, cfr: { tex: 'm8ref/cfr', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);

  // ---------------------------------------------------------------- engines
  // Genset 3x3x3: base frame, V engine block with heads and rocker covers, turbocharger and exhaust manifold,
  // radiator at the back, the flywheel housing at the front face (the flywheel is the partial).
  function genset(gas) {
    const m = mk(gas ? 'switchgear_cell/enamel' : D + 'ral6011');
    const body = gas ? 'en' : 'g6011';
    P(m, 'base', [-14, -16, -12], [30, -13, 28], 'frame');
    P(m, 'block', [-4, -13, -12], [20, 2, 20], body, { split: 'xyz' });
    for (const s of [-1, 1]) {
      P(m, 'bank' + s, [s < 0 ? -6 : 12, 2, -12], [s < 0 ? 4 : 22, 8, 20], body, { rot: { axis: 'z', angle: s * 22.5, origin: [s < 0 ? -1 : 17, 2, 4] } });
      P(m, 'cover' + s, [s < 0 ? -5 : 13, 8, -11], [s < 0 ? 3 : 21, 10, 19], body, { rot: { axis: 'z', angle: s * 22.5, origin: [s < 0 ? -1 : 17, 2, 4] } });
      P(m, 'manifold' + s, [s < 0 ? -9 : 23, -2, -10], [s < 0 ? -6 : 26, 1, 18], 'soot');
    }
    m.prism('turbo', 'x', [12, 22], 3, 2, 10, 'st', { split: '' });
    P(m, 'turbo_out', [4, 14, 20], [7, 24, 23], 'soot');
    P(m, 'radiator', [-12, -13, 22], [28, 8, 28], 'fin');
    P(m, 'rad_frame', [-12.6, 8, 21.4], [28.6, 9, 28.6], body);
    m.prism('fw_housing', 'z', [8, -2], 9.6, -12, -14, body, { split: '', ends: ['north'] });
    if (gas) {
      P(m, 'enclosure_roof', [-12, 18, -12], [28, 18.6, 22], 'en');
      for (const x of [-12, 27.4]) P(m, 'enc_post' + x, [x, -13, -12], [x + 0.6, 18, -11.4], 'en');
      P(m, 'gas_train', [24, -10, -8], [30, -8, 20], 'gband');
      P(m, 'gas_valve', [25, -8, 0], [29, -4, 4], 'ypost');
    } else {
      P(m, 'filter', [10, 8, 10], [16, 14, 16], 'g6011');
      P(m, 'fuel_filter', [-12, -12, 0], [-9, -6, 3], 'p_liq');
    }
    cabinet(m, 'ctrl', [-14, -13, -10], [-9, -2, -4], body, { plate: false, inset: 0.4 });
    m.decal('plate', [4, -10, -12.1], [8, -8, -12], body, 'north', 'parts.plate');
    return m;
  }
  function engineFlywheel() {
    const m = mk('material/steel');
    m.ring('rim', 'z', [8, -2], 9, 1.6, -15.99, -13.43, 'st');
    for (const a of [0, 45, -45]) P(m, 'spoke' + a, [7.2, -10, -15.4], [8.8, 6, -14], 'st', { rot: a ? { axis: 'z', angle: a, origin: [8, -2, -14.7] } : undefined });
    P(m, 'spoke_h', [0, -2.8, -15.4], [16, -1.2, -14], 'st');
    m.prism('hub', 'z', [8, -2], 2, -15.99, -13.43, 'ci', { split: '', ends: ['north', 'south'] });
    return m;
  }
  function gasoline() {
    const m = mk('material/cast_iron');
    P(m, 'pan', [3, 0, 2], [13, 3, 14], 'ci');
    P(m, 'block', [3, 3, 2], [13, 11, 14], 'ci');
    P(m, 'head', [4, 11, 2.6], [12, 13, 13.4], 'ci');
    P(m, 'rocker', [4.6, 13, 3], [11.4, 14, 13], 'red');
    P(m, 'tank', [13, 6, 4], [16, 12, 12], 'red');
    P(m, 'tank_cap', [14, 12, 7], [15, 13, 9], 'st');
    P(m, 'carb', [1, 8, 6], [3, 11, 9], 'br');
    P(m, 'air_filter', [0, 10, 5], [3, 12, 10], 'blue');
    P(m, 'exhaust', [1.6, 4, 10], [3, 6, 14], 'soot');
    P(m, 'muffler', [0, 1, 11], [2, 5, 15], 'soot');
    P(m, 'starter', [9, 2, 0.4], [12, 6, 2], 'st');
    return m;
  }
  function gasolineCrank() {
    const m = mk('material/steel');
    m.prism('shaft', 'z', [8, 8], 1.2, -0.04, 16.04, 'bright', { split: '', ends: ['north', 'south'] });
    m.prism('pulley', 'z', [8, 8], 2.8, 0.2, 1.6, 'st', { split: '', ends: ['north', 'south'] });
    return m;
  }

  // ---------------------------------------------------------------- fired heater casing pieces
  function heaterWall(coil, lit) {
    const m = mk('m8ref/refr');
    P(m, 'casing', [0, 0, 15], [16, 16, 16], 'casing');
    P(m, 'lining', [0, 0, 10.4], [16, 16, 15], 'refr');
    if (coil) {
      for (const x of [2, 6, 10, 14]) m.cylY('tube' + x, [x, 7.6], 1.2, 0, 16, lit ? 'chot' : 'st');
      if (lit) P(m, 'glow_flame', [3, 0, 4], [13, 3, 8], 'fglow', { hide: ['down'] });
    } else {
      P(m, 'peep', [6, 6, 10.2], [10, 10, 10.4], 'ci');
      P(m, lit ? 'glow_peep' : 'peep_glass', [6.8, 6.8, 10], [9.2, 9.2, 10.2], lit ? 'fglow' : 'vdark');
    }
    return m;
  }
  function heaterRoof() { const m = mk('m8ref/refr'); P(m, 'lining', [0, 9, 0], [16, 15, 16], 'refr'); P(m, 'casing', [0, 15, 0], [16, 16, 16], 'casing'); return m; }

  // ---------------------------------------------------------------- analysers
  function chromatograph(state) {
    const m = mk('switchgear_cell/enamel');
    cabinet(m, 'cab', [0, 0, 1], [16, 31.5, 16], 'en', { plate: true });
    m.box('disp', [3, 22, 0.6], [11, 27, 0.8], 'en', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 10] } } });
    lamp(m, 'cycle', 13, 25, 0.8, { measuring: 'l_g', calibrating: 'l_a', fault: 'l_r' }[state], true, 0.6);
    P(m, 'oven_window', [3, 10, 0.6], [13, 18, 0.8], 'glass');
    m.cylY('carrier', [17.4, 8], 1.5, 0, 22, 'gb', { cap: 'm8field/greyblue' });
    m.cylY('carrier_valve', [17.4, 8], 0.6, 22, 24, 'br');
    P(m, 'reg', [16, 20, 4], [18.6, 22, 7], 'br');
    P(m, 'tube', [16, 21, 5], [16.4, 22, 9], 'br');
    return m;
  }
  function analyzer(kind) {
    const m = mk('m6auto/white');
    cabinet(m, 'cab', [0, 0, 1], [16, 31.5, 16], 'wh', { plate: true });
    P(m, 'window', [3, 16, 0.6], [13, 26, 0.8], 'glass');
    lamp(m, 'state', 13, 28, 0.8, kind === 'fault' ? 'l_r' : 'l_g', true, 0.6);
    if (kind === 'octane') {
      P(m, 'engine_bay', [2, 2, 0.6], [16, 12, 1], 'vdark');
      P(m, 'cfr', [3, 2, 1], [9, 10, 8], 'cfr');
      P(m, 'cfr_cyl', [4.4, 10, 3], [7.6, 13, 6], 'cfr');
    } else m.box('vent', [3, 3, 0.6], [13, 8, 0.8], 'wh', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 16, 8] } } });
    return m;
  }
  function analyzerFly() {
    const m = mk('material/steel');
    m.prism('wheel', 'x', [6, 6], 3, 10, 12, 'st', { split: '', ends: ['west', 'east'] });
    m.prism('shaft', 'x', [6, 6], 0.6, 9.97, 14.03, 'bright', { split: '', ends: ['east'] });
    return m;
  }
  function pgm(running) {
    const m = mk('m6auto/white');
    P(m, 'base', [0, 0, 2], [32, 12, 16], 'wh');
    P(m, 'top', [0, 12, 1.5], [32, 13, 16], 'ss');
    for (const x of [0, 31]) P(m, 'side' + x, [x, 13, 2], [x + 1, 30, 16], 'wh');
    P(m, 'back', [1, 13, 15], [31, 30, 16], 'wh');
    P(m, 'canopy', [0, 30, 1.5], [32, 31, 16], 'wh');
    P(m, 'sash', [1, 20, 2.4], [31, 29, 2.8], 'glass');
    P(m, 'duct', [12, 31, 8], [20, 31.01, 14], 'ss', { hide: ['down'] });
    for (const [x, r] of [[5, 2], [11, 1.6], [17, 2], [24, 1.4]]) {
      P(m, 'plate' + x, [x - 2.4, 13, 6], [x + 2.4, 14, 11], running ? 'chot' : 'ss');
      m.cylY('vessel' + x, [x, 8.5], r, 14, 17, 'wh', { cap: 'm6auto/white' });
    }
    if (running) P(m, 'glow_plate', [2.6, 14, 6.4], [7.4, 14.05, 10.6], 'fglow', { hide: ['down'] });
    return m;
  }
  function weatherStation() {
    const m = mk(D + 'louvre_white');
    for (const [x, z] of [[3, 3], [12, 3], [3, 12], [12, 12]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 1, 10, z + 1], 'wh');
    P(m, 'box', [2, 10, 2], [14, 20, 14], 'lwh');
    P(m, 'roof', [1.4, 20, 1.4], [14.6, 21, 14.6], 'wh');
    P(m, 'roof2', [2.4, 21, 2.4], [13.6, 21.6, 13.6], 'wh');
    P(m, 'mast', [7.4, 21.6, 7.4], [8.6, 32, 8.6], 'galv');
    P(m, 'arm', [3, 30, 7.6], [13, 30.6, 8.4], 'galv');
    m.cylY('rain', [3.6, 8], 1, 30.6, 32, 'ss', { cap: 'electronics/ss' });
    P(m, 'solar', [9.6, 27, 4], [14, 27.4, 8], 'vdark', { rot: { axis: 'x', angle: -22.5, origin: [12, 27, 6] } });
    return m;
  }

  // ---------------------------------------------------------------- geothermal
  function wellhead(state) {
    const m = mk('plant/green');
    P(m, 'cellar', [1, 0, 1], [15, 1, 15], 'conc');
    m.cylY('casing', [8, 8], 3.4, 1, 5, 'st', { cap: 'material/steel' });
    for (const y of [5, 13, 21]) m.cylY('flange' + y, [8, 8], 4.2, y, y + 1, 'ci', { cap: 'material/cast_iron' });
    P(m, 'master', [4, 6, 4], [12, 13, 12], 'green');
    P(m, 'cross', [3, 14, 5.6], [13, 20, 10.4], 'green');
    P(m, 'wing', [13, 15, 6.4], [16, 19, 9.6], 'p_steam');
    P(m, 'swab', [5, 22, 5], [11, 26, 11], 'green');
    gauge(m, 'gauge', 8, 29, 6.4, 1.4);
    P(m, 'gauge_stem', [7.6, 26, 7.6], [8.4, 27.6, 8.4], 'br');
    lamp(m, 'state', 12, 24, 4.9, state === 'flowing' ? 'l_g' : state === 'shut' ? 'l_r' : 'l_off', state !== 'idle', 0.5);
    return m;
  }
  function wellStem() { const m = mk('material/bright_steel'); m.cylY('stem', [8, 8], 0.5, 6, 9.6, 'bright', { cap: 'material/bright_steel' }); m.wheelY('hw', 8, 9.6, 8, 3, 'red'); return m; }
  function flashSep(top) {
    const m = mk('plant/cladding');
    if (!top) {
      for (const a of [45, 135, 225, 315]) m.postY('leg' + a, [8, 8], 12, a, 2, -16, -6, 'frame');
      m.cylY('cone', [8, 8], 8, -10, -4, 'clad', { bottom: true });
      m.cylY('shell', [8, 8], 13, -4, 32, 'clad');
      P(m, 'inlet', [21, 18, 6], [32, 22, 10], 'p_steam');
      P(m, 'brine', [6, -16, 6], [10, -10, 10], 'p_water');
      ladder(m, 'ladder', 6.6, -5.6, -6, 32, 'x');
    } else {
      m.cylY('shell', [8, 8], 13, -16, 4, 'clad');
      m.cylY('head', [8, 8], 10.6, 4, 8, 'clad', { cap: 'plant/cladding' });
      m.cylY('outlet', [8, 8], 3, 8, 16, 'p_steam', { cap: 'plant/pipe_steam' });
      P(m, 'outlet_run', [5, 13, 8], [32, 16, 11], 'p_steam');
      for (const x of [-2, 18]) { P(m, 'psv' + x, [x, 4, 6], [x + 2, 8, 8], 'red'); }
      P(m, 'platform', [-6, 4, -6], [22, 5, -3], 'grat');
      PLANT.railing(m, 'rail', -6, 22, 5, -6, 'x');
    }
    return m;
  }
  function ncgEjector() {
    const m = mk('electronics/ss');
    for (const z of [3, 24]) P(m, 'support' + z, [5, 0, z], [11, 4, z + 3], 'frame');
    m.prism('chest', 'z', [8, 8], 3, 0, 6, 'ss', { split: '', ends: ['north'] });
    m.prism('throat', 'z', [8, 8], 2, 6, 14, 'ss', { split: '' });
    for (const [z0, z1, r] of [[14, 20, 2.6], [20, 26, 3.2], [26, 32, 3.8]]) m.prism('diff' + z0, 'z', [8, 8], r, z0, z1, 'ss', { split: '', ends: z1 === 32 ? ['south'] : [] });
    P(m, 'steam', [7.2, 11, 2], [8.8, 16, 3.6], 'p_steam');
    m.prism('suction', 'x', [8, 10], 1.8, 10, 16, 'ss', { split: '', ends: ['east'] });
    return m;
  }

  // ---------------------------------------------------------------- wind turbine (GDD 15)
  function towerSection(top) {
    const m = mk(D + 'tower');
    m.cylY('shell', [8, 8], top ? 9 : 10, -16, top ? 28 : 32, 'twr', { cap: top ? D + 'tower' : undefined });
    m.ringY('flange', [8, 8], top ? 9.8 : 10.8, 0.8, -16, -15, 'twr');
    if (top) { m.ringY('yaw_ring', [8, 8], 9.4, 1.2, 28, 30, 'ci'); m.cylY('yaw_deck', [8, 8], 8, 28, 29, 'ci', { cap: 'material/cast_iron' }); }
    else P(m, 'door', [5, -15, -2.2], [11, -5, -1.6], 'twr');
    return m;
  }
  // Nacelle front segment: main bearing housing at the front (north), gearbox, the white fibreglass cover.
  function nacelle(iced) {
    const m = mk(D + 'fibre');
    const cov = iced ? 'ice' : 'fibre';
    P(m, 'bedplate', [-4, -4, -16], [20, 0, 32], 'ci', { split: 'z' });
    P(m, 'cover', [-6, 0, -12], [22, 18, 32], cov, { split: 'xyz' });
    P(m, 'nose_ring', [-4, 2, -16], [20, 16, -12], cov);
    m.prism('main_shaft', 'z', [8, 8], 2.4, -16, -12, 'bright', { split: '', ends: ['north'] });
    P(m, 'hatch', [4, 18, 20], [12, 18.4, 28], cov);
    P(m, 'met_mast', [6, 18, 28], [7, 26, 29], 'galv');
    lamp(m, 'aviation', 6.5, 26.4, 28.5, 'l_r', true, 0.6, 'up');
    return m;
  }
  function nacelleRear() {
    const m = mk(D + 'fibre');
    P(m, 'cover', [-6, 0, -16], [22, 18, 12], 'fibre', { split: 'xyz' });
    P(m, 'cooler', [-4, 2, 12], [20, 16, 16], 'fin');
    P(m, 'tail', [-4, 0, 16], [20, 2, 20], 'fibre');
    lamp(m, 'aviation_r', 2, 18.4, 0, 'l_r', true, 0.6, 'up');
    lamp(m, 'aviation_l', 14, 18.4, 0, 'l_r', true, 0.6, 'up');
    return m;
  }
  // Hub: spinner nose and three blade root flanges (at 0 and +-135 degrees, the nearest the 22.5-degree steps get
  // to 120), about z through (8, 8).
  function hub() {
    const m = mk(D + 'fibre');
    m.prism('spinner', 'z', [8, 8], 8, -16, 8, 'fibre', { split: 'z', ends: ['south'] });
    m.prism('nose', 'z', [8, 8], 5, -16, -12, 'fibre', { split: '', ends: ['north'] });
    m.prism('nose_tip', 'z', [8, 8], 2.4, -16, -14, 'fibre', { split: '', ends: ['north'] });
    P(m, 'root_up', [3, 15, -6], [13, 24, 4], 'ci');
    for (const a of [45, -45]) P(m, 'root' + a, [3, -8, -6], [13, 1, 4], 'ci', { rot: { axis: 'z', angle: a, origin: [8, 8, -1] } });
    return m;
  }
  // Blade segment along z (the blade's own axis) at (8, 8): an airfoil from a thick spar and a thin trailing edge.
  function blade(kind) {
    const m = mk(D + 'fibre');
    const mat = kind === 'steel' ? 'sblade' : kind === 'iced' ? 'ice' : 'fibre';
    P(m, 'spar', [4, 6.4, 0], [10, 9.6, 16], mat);
    P(m, 'lead', [2.6, 7, 0], [4, 9, 16], mat);
    P(m, 'trail', [10, 7.4, 0], [14, 8.6, 16], mat);
    P(m, 'te', [14, 7.8, 0], [15, 8.2, 16], mat);
    return m;
  }
  function windController(state) {
    const m = mk('switchgear_cell/enamel');
    cabinet(m, 'cab', [1, 0, 1], [15, 30, 15], 'en', { plate: true });
    m.box('disp', [3, 20, 0.6], [10, 25, 0.8], 'en', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 12] } } });
    lamp(m, 'run', 11.6, 24, 0.8, 'l_g', state === 'running', 0.6);
    lamp(m, 'storm', 11.6, 21.6, 0.8, 'l_a', state === 'storm', 0.6);
    P(m, 'estop', [5.4, 14, 0], [7.4, 16, 0.8], 'red');
    m.box('vent', [3, 2, 0.6], [13, 7, 0.8], 'en', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 16, 8] } } });
    return m;
  }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    diesel_engine: B(() => genset(false), 'grid'), 'diesel_engine/flywheel': B(engineFlywheel, 'grid', 'diesel_engine/partial/flywheel'),
    gas_engine: B(() => genset(true), 'grid'), 'gas_engine/flywheel': B(engineFlywheel, 'grid', 'gas_engine/partial/flywheel'),
    gasoline_engine: B(gasoline, 'grid'), 'gasoline_engine/crankshaft': B(gasolineCrank, 'grid', 'gasoline_engine/partial/crankshaft'),
    fired_heater_casing: B(() => heaterWall(false, false), 'boilers'), fired_heater_casing_lit: B(() => heaterWall(false, true), 'boilers'),
    fired_heater_casing_coil: B(() => heaterWall(true, false), 'boilers'), fired_heater_casing_coil_lit: B(() => heaterWall(true, true), 'boilers'),
    fired_heater_casing_roof: B(heaterRoof, 'boilers'),
    process_chromatograph: B(() => chromatograph('measuring'), 'instruments'), process_chromatograph_calibrating: B(() => chromatograph('calibrating'), 'instruments'),
    process_chromatograph_fault: B(() => chromatograph('fault'), 'instruments'),
    quality_analyzer: B(() => analyzer('nir'), 'instruments'), quality_analyzer_fault: B(() => analyzer('fault'), 'instruments'),
    quality_analyzer_octane_engine: B(() => analyzer('octane'), 'instruments'), 'quality_analyzer/flywheel': B(analyzerFly, 'instruments', 'quality_analyzer/partial/flywheel'),
    weather_station: B(weatherStation, 'instruments'),
    pgm_refinery: B(() => pgm(false), 'nonferrous'), pgm_refinery_running: B(() => pgm(true), 'nonferrous'),
    geothermal_wellhead: B(() => wellhead('idle'), 'geothermal'), geothermal_wellhead_flowing: B(() => wellhead('flowing'), 'geothermal'),
    geothermal_wellhead_shut: B(() => wellhead('shut'), 'geothermal'), 'geothermal_wellhead/stem': B(wellStem, 'geothermal', 'geothermal_wellhead/partial/stem'),
    flash_separator: B(() => flashSep(false), 'geothermal'), flash_separator_top: B(() => flashSep(true), 'geothermal'),
    ncg_ejector: B(ncgEjector, 'geothermal'),
    wind_tower_section: B(() => towerSection(false), 'wind'), wind_tower_section_top: B(() => towerSection(true), 'wind'),
    wind_nacelle: B(() => nacelle(false), 'wind'), wind_nacelle_iced: B(() => nacelle(true), 'wind'), wind_nacelle_rear: B(nacelleRear, 'wind'),
    wind_rotor_hub: B(hub, 'wind'),
    wind_blade: B(() => blade('glass'), 'wind'), wind_blade_steel: B(() => blade('steel'), 'wind'), wind_blade_iced: B(() => blade('iced'), 'wind'),
    wind_controller: B(() => windController('idle'), 'wind'), wind_controller_running: B(() => windController('running'), 'wind'),
    wind_controller_storm: B(() => windController('storm'), 'wind'),
  };
  window.M8P = FUTK.machine(BUILDS, paint);
})();
