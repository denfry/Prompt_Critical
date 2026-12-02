// The rolling and pipe shop of 08, hand-authored for Blockbench (replaces the spec_metallurgy*.py placeholders):
// the two-high mill stand (duo 500) with its rolls, the roller table and the cooling bed, the piercing mill
// with its barrel rolls, the ERW pipe welder with its forming rolls, the hydrotest bench, the heat-treatment
// furnace, the quench tank and the pusher reheating furnace.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/rolling/rolling_mill.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); ROL.paint('<repo>')
//   await ROL.exportAll('<repo>')
//
// Front to the north. The rolls are static multipart parts (PcBlockStateProvider): rolling_mill_stand +
// partial/roll_top + partial/roll_bottom, roller_table + partial/rollers, piercing_mill + partial/roll_l +
// partial/roll_r, pipe_welder + partial/forming_rolls. Footprints as the placeholders: mill stand 3x3x1
// (x -16..32, y -16..32, z 0..16), piercing mill and pipe welder 3x2x1 (x -16..32), hydrotest bench 3x1x1,
// heat-treatment furnace 2x2x2 and quench tank 2x1x2 (0..32), reheating furnace 3x2x3 (x, z -16..32).
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, vnoise, grain, writePng } = PCART;
  const TEX = 'rolling/';
  const T = {};

  // ---------------------------------------------------------------- textures (4 px per model unit: a tile of P 16 is 64 px)
  // Painted like the bloomery pilot: a height field lit from the top left plus an albedo, every mark with a cause in the
  // steel, paint, scale or water of the real mill (duo 500 stand, notched cooling bed, mineral wool clad furnace).
  const { wrap, smooth, cells, fbm, field, bake } = PCART.relief;
  const W = 64;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const shade2 = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  // Scale a finished texture so its mean colour matches the one it replaces (the 15% rule).
  const fit = (im, target) => {
    let s = 0;
    for (let i = 0; i < im.w * im.h; i++) s += im.d[i * 4] + im.d[i * 4 + 1] + im.d[i * 4 + 2];
    const g = (target[0] + target[1] + target[2]) / (s / (im.w * im.h));
    for (let i = 0; i < im.w * im.h; i++) for (let k = 0; k < 3; k++) im.d[i * 4 + k] = Math.max(0, Math.min(255, im.d[i * 4 + k] * g));
    return im;
  };
  // Noise stretched sx times along x (marks left by rolling and turning) or sy times along y (flame tongues).
  const streak = (seed, sx, sy, g) => { const n = PCART.vnoise(rng(seed), W / sx, W / sy, g); return (x, y) => n(x / sx, y / sy); };
  // What water carries down from (x, y): a soft run of length len, mask value up to v, wandering a little.
  const run = (F, r, x, y, len, v) => {
    for (let t = 0; t < len; t++) { F.add(x, y + t, v * (1 - t / len)); if (r() < 0.2) x += r() < 0.5 ? -1 : 1; }
  };

  // Machine blue of the mill housings: enamel over cast steel with a little orange peel, knocked off in flakes at the
  // edges where fitters set down tools and chocks (bare steel, then a rust run under each flake), oil weeping from the
  // roll chocks into dark runs at the foot.
  T.mill_blue = () => {
    const r = rng(7101), H = field(W, W), R = field(W, W), O = field(W, W);
    const peel = fbm(7102, W, W, [8, 4, 2], [0.45, 0.3, 0.2]), tone = fbm(7103, W, W, [32, 16], [0.2, 0.12]), jag = fbm(7104, W, W, [6, 3, 1.5], [1, 0.6, 0.3]);
    const soot = PCART.vnoise(r, W, W, 10);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y));
    const list = [];
    for (let i = 0; i < 7; i++) list.push([r() * W, i < 5 ? (r() < 0.5 ? 1 + r() * 5 : 58 + r() * 5) : r() * W, 0.8 + r() * 1.4]);
    const chip = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      for (const [cx, cy, s] of list) {
        let dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        dx -= W * Math.round(dx / W); dy -= W * Math.round(dy / W);
        const d = Math.hypot(dx, dy * 1.2) / s + jag(x, y) * 0.7;
        if (d < 1) { chip[y * W + x] = 2; break; }
        if (d < 1.5) chip[y * W + x] = Math.max(chip[y * W + x], 1);
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = chip[y * W + x]; if (c === 2) H.add(x, y, -1.4); else if (c === 1) H.add(x, y, -0.7); }
    for (const [cx, cy, s] of list) run(R, r, Math.round(cx), Math.round(cy + s), 6 + Math.floor(r() * 9), 0.9);
    for (const x0 of [9, 26, 41, 55]) run(O, r, x0 + Math.floor(r() * 4), 40 + Math.floor(r() * 10), 8 + Math.floor(r() * 8), 0.6);
    const im = bake(H, (x, y) => {
      const c = chip[y * W + x];
      let a = mix([62, 94, 142], [52, 80, 126], clamp01(0.5 + tone(x, y) * 2));
      if (c === 2) a = mix([138, 136, 130], [108, 104, 98], clamp01(jag(x, y) + 0.5));
      else if (c === 1) a = mix(a, [96, 70, 62], 0.7);
      const rs = R.at(x, y); if (rs > 0.05) a = mix(a, [128, 70, 34], Math.min(0.75, rs));
      const g = smooth(44, 63, y) * (0.15 + 0.3 * soot(x, y)) + O.at(x, y) * 0.5;
      return mix(a, [22, 26, 34], Math.min(0.7, g));
    }, 0.5, { cavity: 0.1 });
    return fit(im, [52, 80, 122]);
  };

  // Polished roll barrel: ground steel with fine turning marks, a soft bright band where it reflects the shop, oil film
  // that did not wipe off and a few hairline scratches from the strip it carries.
  T.roll = () => {
    const r = rng(7111), H = field(W, W), fine = streak(7112, 8, 1, 2), mid = streak(7113, 8, 1, 4), film = streak(7114, 4, 1, 8), tint = fbm(7115, W, W, [32, 16], [0.15, 0.1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (fine(x, y) - 0.5) * 0.5 + (mid(x, y) - 0.5) * 0.35);
    const S = new Uint8Array(W * W);
    for (let i = 0; i < 5; i++) {
      const x0 = r() * W, y0 = Math.floor(r() * W), len = 6 + r() * 14;
      for (let t = 0; t < len; t++) { S[wrap(y0, W) * W + wrap(x0 + t, W)] = 1; H.add(x0 + t, y0, -0.6); }
    }
    const im = bake(H, (x, y) => {
      const band = 1 + 0.1 * Math.cos((y - 20) / W * Math.PI * 2);
      let a = mix([158, 162, 166], [184, 188, 190], clamp01(0.5 + tint(x, y) * 3));
      a = shade2(a, band);
      const f = smooth(0.55, 0.85, film(x, y)) * smooth(36, 44, y) * smooth(60, 52, y);
      if (f > 0) a = mix(a, [128, 116, 98], f * 0.3);
      if (S[y * W + x]) a = mix(a, [214, 216, 214], 0.5);
      return a;
    }, 0.6, { gloss: 0.12, cavity: 0.04 });
    return fit(im, [172, 176, 178]);
  };

  // Hot steel: a bar at rolling heat. Orange to yellow-white glow in broad patches, with thin plates of scale riding
  // on the surface (dull red, they lose heat faster than the metal under them) and the glow showing through the gaps.
  T.hot = () => {
    const temp = fbm(7122, W, W, [32, 16, 8], [0.9, 0.5, 0.25]), cl = cells(W, W, 22, 7123), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = cl(x, y), t = clamp01(0.62 + temp(x, y) * 1.1);
      let c = mix([255, 112, 26], [255, 232, 140], t);
      const plate = q.site.v < 0.25 ? smooth(0.8, 3.5, q.gap) * smooth(8, 3, q.d) : 0;
      if (plate > 0) c = mix(c, mix([196, 66, 24], [150, 48, 22], q.site.u), plate * 0.4);
      put(im, x, y, c);
    }
    return fit(im, [251, 164, 70]);
  };

  // Furnace interior glow seen through a window: flame tongues rising along y, hot yellow cores in orange, darker where
  // the gas thins out, and now and then a lump of dark scale dropping through.
  T.furnace_glow = () => {
    const im = img(W, W), a = streak(7132, 1, 3, 6), b = streak(7133, 1, 2, 4), cl = cells(W, W, 7, 7134);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = clamp01((a(x, y) * 0.65 + b(x, y) * 0.35) * (0.8 + 0.2 * Math.cos(y / W * Math.PI * 2)) * 1.15);
      let c = mix([218, 78, 18], [255, 214, 100], v);
      const q = cl(x, y);
      if (q.site.v < 0.3 && q.d < 2.2) c = mix(c, [112, 40, 16], 0.5 * (1 - q.d / 2.2));
      put(im, x, y, c);
    }
    return fit(im, [238, 128, 42]);
  };

  // Quench media. Water of the tank: green-grey from dissolved scale, a slow swell with small ripples crossing it and
  // a few bright glints where the top light catches a wave face; oil: dark brown, a heavier swell, amber sheen where
  // it thins and long smooth highlights.
  const liquid = (seed, deep, hi, swell, ripple, gloss, target) => () => {
    const H = field(W, W), sw = fbm(seed, W, W, [32, 16, 8], swell), rp = fbm(seed + 1, W, W, [8, 4], ripple), tone = fbm(seed + 2, W, W, [32, 16], [0.7, 0.35]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, sw(x, y) + rp(x, y));
    const im = bake(H, (x, y) => mix(deep, hi, clamp01(0.4 + tone(x, y))), 1.6, { gloss, cavity: 0.2 });
    return fit(im, target);
  };
  T.water = liquid(7141, [38, 80, 74], [92, 142, 130], [3, 1.6, 0.8], [0.8, 0.4], 0.5, [64, 111, 102]);
  T.oil = liquid(7151, [44, 28, 14], [112, 78, 38], [2.4, 1.4, 0.8], [0.5, 0.3], 0.35, [79, 56, 31]);

  // Cooling bed rack: flat skid bars with rake notches cut in their top edge, on a floor of dark scale. The bars are
  // hot rolled (dull blue-black scale, the contact faces of the notches rubbed bright by the bars that slide on them);
  // between them mill scale and rust fines that fell from the rolled sections.
  T.rack = () => {
    const r = rng(7161), H = field(W, W), sc = fbm(7162, W, W, [16, 8, 4], [1, 0.6, 0.4]), fl = fbm(7163, W, W, [32, 8], [1, 0.5]);
    const BAR = new Uint8Array(W * W), WORN = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const bx = wrap(x - 5, 16);                                       // bar 6 px wide every 16 px
      const ty = wrap(y, 16);                                           // one rake notch per 16 px along the bar
      const notch = ty < 7 ? (ty < 4 ? -ty * 0.7 : -(7 - ty) * 0.93) : 0;
      if (bx < 6) {
        BAR[y * W + x] = 1;
        const edge = Math.min(bx, 5 - bx);
        H.set(x, y, 2.2 + notch * 0.9 - (edge === 0 ? 0.7 : 0) + sc(x, y) * 0.3);
        if (ty >= 4 && ty < 7) WORN[y * W + x] = 1;
      } else H.set(x, y, sc(x, y) * 0.5 + fl(x, y) * 0.3);
    }
    for (let i = 0; i < 40; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * W); if (!BAR[y * W + x]) H.add(x, y, 0.8); }
    const im = bake(H, (x, y) => {
      const i = y * W + x;
      if (BAR[i]) {
        let c = mix([118, 122, 130], [92, 96, 106], clamp01(0.5 + sc(x, y) * 0.5));
        if (WORN[i]) c = mix(c, [168, 170, 172], 0.55);
        return c;
      }
      let c = mix([40, 40, 42], [56, 52, 48], clamp01(0.5 + fl(x, y) * 0.7));
      if (sc(x, y) > 0.35) c = mix(c, [96, 66, 48], 0.3);
      return c;
    }, 0.6, { cavity: 0.2 });
    return fit(im, [59, 59, 61]);
  };

  // Mineral wool cladding of the heat-treatment furnace: pale sheet steel (dull zinc under a little dust) in panels half
  // a block high and wide; each panel is lapped under the next, so the seam is a raised lip with a shadow under it,
  // fixed with self-tapping screws and washers every 4 model units that weep a rust streak. A few oil-canned dents.
  T.htf_casing = () => {
    const r = rng(7171), H = field(W, W), R = field(W, W), dent = fbm(7172, W, W, [16, 8], [0.7, 0.4]), dust = fbm(7173, W, W, [32, 16, 4], [1, 0.6, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, dent(x, y));
      const ly = wrap(y - 1, 32);                                       // horizontal lap: lip 3 px, shadow edge below
      if (ly < 3) H.add(x, y, 0.8 - ly * 0.2); else if (ly === 3) H.add(x, y, -0.35);
      const lx = wrap(x - 1, 32);                                       // vertical butt strap
      if (lx < 2) H.add(x, y, 0.5); else if (lx === 2) H.add(x, y, -0.25);
    }
    for (const sy of [2.5, 34.5]) for (let k = 0; k < 4; k++) {
      const cx = 8 + k * 16 + 0.5, cy = sy;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const d = Math.hypot(x, y); if (d <= 1.8) H.add(cx + x, cy + y, 1.2 * (1 - d / 2.4)); }
      run(R, r, Math.round(cx), Math.round(cy) + 2, 7 + Math.floor(r() * 9), 0.9);
    }
    const im = bake(H, (x, y) => {
      let a = mix([180, 178, 168], [166, 162, 150], clamp01(0.5 + dust(x, y) * 1.4));
      const g = R.at(x, y); if (g > 0.05) a = mix(a, [132, 92, 58], Math.min(0.7, g));
      if (wrap(y - 1, 32) === 3) a = shade2(a, 0.85);
      return a;
    }, 0.55, { cavity: 0.1 });
    return fit(im, [174, 170, 158]);
  };

  // Mill scale on the floor plates of the line: hot-rolled plate with blue-black scale, rolling marks along x, the scale
  // flaked off in patches where wheels and boots cross to show rust-brown steel, oil stains and a few pits with rust.
  T.bed = () => {
    const r = rng(7181), H = field(W, W), roll = streak(7182, 8, 1, 3), body = fbm(7183, W, W, [32, 16, 8], [1, 0.6, 0.4]), stain = fbm(7184, W, W, [24, 12], [1, 0.6]);
    const cl = cells(W, W, 12, 7185), FL = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const q = cl(x, y);
      if (q.site.v < 0.3 && q.d < 4 + q.site.u * 6 + body(x, y) * 4) FL[y * W + x] = 1;
      H.set(x, y, (roll(x, y) - 0.5) * 0.6 + body(x, y) * 0.4 - FL[y * W + x] * 0.9);
    }
    const P = new Uint8Array(W * W);
    for (let i = 0; i < 18; i++) { const cx = r() * W, cy = r() * W; for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) if (Math.hypot(x, y) < 1.5) { H.add(cx + x, cy + y, -1.1); P[wrap(cy + y, W) * W + wrap(cx + x, W)] = 1; } }
    const im = bake(H, (x, y) => {
      const i = y * W + x;
      let a = mix([58, 60, 66], [72, 72, 74], clamp01(0.5 + body(x, y) * 1.2));
      a = shade2(a, 0.94 + (roll(x, y) - 0.5) * 0.2);
      if (FL[i]) a = mix(a, [104, 78, 60], 0.65);
      if (P[i]) a = mix(a, [110, 70, 40], 0.6);
      a = mix(a, [30, 30, 32], 0.4 * smooth(0.2, 0.5, stain(x, y)));
      return a;
    }, 0.6, { cavity: 0.15 });
    return fit(im, [66, 66, 67]);
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    mblue: { tex: TEX + 'mill_blue', P: 16 }, roll: { tex: TEX + 'roll', P: 16 }, hot: { tex: TEX + 'hot', P: 16 },
    fglow: { tex: TEX + 'furnace_glow', P: 16 }, water: { tex: TEX + 'water', P: 16 }, oil: { tex: TEX + 'oil', P: 16 },
    rack: { tex: TEX + 'rack', P: 16 }, htf: { tex: TEX + 'htf_casing', P: 16 }, bed: { tex: TEX + 'bed', P: 16 },
    fb: { tex: 'boilers/firebrick', P: 16 }, en: { tex: 'switchgear_cell/enamel', P: 16 }, cu: { tex: 'disconnector/copper', P: 16 },
    gal: { tex: 'disconnector/galvanised', P: 16 }, louv: { tex: 'grid_lines/louvre', P: 16 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_a: { tex: 'grid_lines/lamp_amber', P: 16 }, l_off: { tex: 'grid_lines/lamp_off', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }

  // ---------------------------------------------------------------- mill stand
  // Two-high stand (duo 500, rolls 0.6 m) at real scale, the drive on the west where the Create port is (cell
  // (-1, 0, 0)): a pinion stand x -16..-8 takes the Create shaft on its west face at (y 8, z 8) and splits it to
  // the two rolls; short spindles with wobbler couplings x -8..-4; the closed-top housings in machine blue at
  // x -4..4 and 24..32 on soleplates bolted to the foundation, chocks round the roll necks with the balance springs
  // between them, the hand screwdown (screws, brass nuts, a worm shaft across both caps with its hand wheel), entry
  // and exit guides at the pass line (y 8), and cooling water sprays along the barrels. Rolls (partials roll_top at
  // y 14, roll_bottom at y 2, axis along x at z 8): barrel x 4..24.
  const HOUS = [[-4, 4], [24, 32]];
  function millStand() {
    const m = mk(TEX + 'mill_blue');
    m.box('foundation', [-16, -16, 0], [32, -13, 16], 'conc', { split: 'x' });
    for (let x = -14; x <= 30; x += 4) for (const z of [0.6, 14.6]) m.box(`hd_bolt_${x}_${z}`, [x - 0.4, -13, z], [x + 0.4, -12.2, z + 0.8], 'bright', { split: '' });
    HOUS.forEach(([x0, x1], k) => {
      const n = k ? 'e' : 'w';
      m.box(`sole_${n}`, [x0 - 0.6, -13, 0], [x1 + (k ? 0 : 0.6), -12, 16], 'ci', { split: '' });
      m.box(`post_${n}_n`, [x0, -12, 0], [x1, 26, 3], 'mblue', { split: 'y' });
      m.box(`post_${n}_s`, [x0, -12, 13], [x1, 26, 16], 'mblue', { split: 'y' });
      m.box(`cap_${n}`, [x0, 22, 3], [x1, 27, 13], 'mblue', { split: '' });
      m.box(`sill_${n}`, [x0, -12, 3], [x1, -8, 13], 'mblue', { split: '' });
      for (const [z0, z1] of [[-0.3, 0], [16, 16.3]]) for (const y of [-8, 0, 16, 24]) m.box(`post_bolt_${n}_${y}_${z0}`, [x0 + 1, y, z0], [x0 + 2, y + 1, z1], 'bright', { split: '' });
      // chocks: bottom on the sill, top hung from the screw, balance springs between them
      m.box(`chock_lo_${n}`, [x0 + 0.4, -8, 3.2], [x1 - 0.4, 6.4, 12.8], 'ci', { split: 'y' });
      m.box(`chock_hi_${n}`, [x0 + 0.4, 9.6, 3.2], [x1 - 0.4, 20, 12.8], 'ci', { split: 'y' });
      for (const z of [4, 11]) m.box(`spring_${n}_${z}`, [x0 + 1.4, 6.4, z], [x0 + 2.6, 9.6, z + 1], 'st', { split: '' });
      m.box(`screw_${n}`, [x0 + 2.8, 20, 6.8], [x1 - 2.8, 30, 9.2], 'bright', { split: '' });
      m.box(`nut_${n}`, [x0 + 1, 27, 5], [x1 - 1, 29, 11], 'br', { split: '' });
      m.box(`worm_case_${n}`, [x0 + 0.6, 29, 4.6], [x1 - 0.6, 31.6, 11.4], 'mblue', { split: '' });
    });
    // worm shaft across both caps, hand wheel on the east end
    m.prism('worm_shaft', 'x', [30.3, 8], 0.9, -3, 31, 'bright', { split: '', ends: ['east', 'west'] });
    m.disc('hand_wheel', 'x', [30.3, 8], 1.6, 31, 31.6, 'ci', 'material/cast_iron', 'east');
    // pinion stand on the drive side: housing with the bearing caps of the two pinions and the input boss
    m.box('pinion_stand', [-15.4, -12, 1], [-8, 20, 15], 'mblue', { split: 'y' });
    m.box('pinion_sole', [-16, -13, 0], [-7.4, -12, 16], 'ci', { split: '' });
    m.box('pinion_parting', [-15.6, 7.6, 0.6], [-7.8, 8.4, 15.4], 'ci', { split: '' });
    for (const y of [2, 14]) m.disc(`pinion_cap_${y}`, 'x', [y, 8], 3.6, -8, -7.2, 'ci', 'material/cast_iron', 'east');
    m.disc('input_boss', 'x', [8, 8], 3, -15.9, -15.4, 'ci', 'material/cast_iron', 'west');
    // entry and exit guides at the pass line, with their tables
    for (const [n, z0, z1] of [['entry', 0, 3], ['exit', 13, 16]]) {
      m.box(`guide_${n}`, [4, 6.2, z0], [24, 7.2, z1], 'st', { split: '' });
      m.box(`guide_${n}_top`, [4, 8.8, z0], [24, 9.6, z1], 'st', { split: '' });
      for (const x of [6, 21]) m.box(`guide_${n}_cheek_${x}`, [x, 7.2, z0], [x + 1, 8.8, z1], 'st', { split: '' });
    }
    // cooling water: a header along each side of the barrels, GOST 14202 water green
    m.prism('spray_n', 'x', [19.5, 3.6], 0.6, 4, 24, 'p_water', { split: '', ends: ['east', 'west'] });
    m.prism('spray_s', 'x', [19.5, 12.4], 0.6, 4, 24, 'p_water', { split: '', ends: ['east', 'west'] });
    m.box('pass_mark', [4, -12, 7.4], [24, -11.8, 8.6], 'yel', { split: '' });
    return m;
  }
  // A roll: barrel between the housings, necks into the chocks, a wobbler and a short spindle west to the pinion
  // stand. About x through (y cy, z 8).
  function roll(cy) {
    const m = mk(TEX + 'roll');
    m.prism('barrel', 'x', [cy, 8], 5, 4, 24, 'roll', { split: '', ends: ['east', 'west'] });
    m.prism('neck_w', 'x', [cy, 8], 3, -4, 4, 'bright', { split: '' });
    m.prism('neck_e', 'x', [cy, 8], 3, 24, 31.4, 'bright', { split: '', ends: ['east'] });
    m.box('wobbler', [-6, cy - 2.6, 5.4], [-4, cy + 2.6, 10.6], 'st', { split: '' });
    m.box('wobbler_b', [-6, cy - 1.2, 4], [-4, cy + 1.2, 12], 'st', { split: '' });
    m.box('spindle', [-8, cy - 1.4, 6.6], [-6, cy + 1.4, 9.4], 'bright', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- roller table and cooling bed
  // Roller table: channel side frames, cross bearers, bevel boxes on the Create shaft line, roller bearings; the
  // cooling bed carries notched skids over the frame instead of rollers.
  function rollerTable(bed) {
    const m = mk('material/steel');
    for (const [n, x0] of [['w', 0], ['e', 14.4]]) {
      m.box(`side_${n}`, [x0, 0, 0], [x0 + 1.6, 6.4, 16], 'frame', { split: 'z' });
      m.box(`flange_${n}`, [x0 - 0.2, 6.4, 0], [x0 + 1.8, 7, 16], 'frame', { split: 'z' });
    }
    for (const z of [1, 14.6]) m.box(`bearer_${z}`, [1.6, 0, z], [14.4, 1.4, z + 0.4], 'frame', { split: '' });
    if (bed) {
      // skids clear of the Create shaft that the renderer runs through the centre (x 8, y 8, along z)
      for (const x of [1.8, 3.9, 11.3, 13.4]) m.box(`skid_${x}`, [x, 6, 0], [x + 0.8, 9, 16], 'st', { split: 'z', face: { up: 'rack' } });
      m.box('rack_beam_n', [1.6, 4.6, 3], [14.4, 6, 4], 'frame', { split: '' });
      m.box('rack_beam_s', [1.6, 4.6, 12], [14.4, 6, 13], 'frame', { split: '' });
      for (const z of [0.4, 15]) m.box(`shaft_bearing_${z}`, [6.6, 6.2, z], [9.4, 9.8, z + 0.6], 'ci', { split: '' });
    } else {
      // bevel boxes where the rollers meet the Create shaft (the renderer's shaft runs along z through x 8, y 8)
      for (const z of [4, 12]) {
        m.box(`bevel_${z}`, [6, 5.6, z - 1.8], [10, 8.8, z + 1.8], 'ci', { split: '' });
        m.box(`bearing_w_${z}`, [0.2, 6, z - 1], [1.4, 8.8, z + 1], 'ci', { split: '' });
        m.box(`bearing_e_${z}`, [14.6, 6, z - 1], [15.8, 8.8, z + 1], 'ci', { split: '' });
      }
    }
    m.box('scale_pan', [1.6, 0, 1.4], [14.4, 0.4, 14.6], 'bed', { split: '' });
    return m;
  }
  // Two rollers across the table, each in two halves either side of its bevel box; tops at y 9 under the piece
  // the renderer lays at y 9.5.
  function tableRollers() {
    const m = mk(TEX + 'roll');
    for (const z of [4, 12]) for (const [n, x0, x1] of [['w', 1.6, 6], ['e', 10, 14.4]]) {
      m.prism(`roller_${z}_${n}`, 'x', [7.4, z], 1.6, x0, x1, 'roll', { split: '', ends: ['east', 'west'] });
      m.prism(`journal_${z}_${n}`, 'x', [7.4, z], 0.6, n === 'w' ? 0.4 : 14.4, n === 'w' ? 1.6 : 15.6, 'bright', { split: '' });
    }
    return m;
  }

  // ---------------------------------------------------------------- piercing mill
  // Cross-roll piercing mill: grey housings round the two barrel rolls, the entry trough to the west, the
  // mandrel bar and its thrust block to the east, the roll drive covers.
  function piercing() {
    const m = mk('plant/structure');
    m.box('bed', [-16, 0, 0], [32, 2, 16], 'bed', { split: 'x' });
    for (const [n, x0, x1] of [['w', -14, -5], ['e', 21, 30]]) {
      m.box(`housing_${n}`, [x0, 2, 0], [x1, 18, 16], 'frame', { split: 'y' });
      m.box(`housing_${n}_top`, [x0 - 0.4, 18, -0.4], [x1 + 0.4, 20, 16.4], 'frame', { split: '' });
      m.box(`window_${n}`, [x0 - 0.05, 6, 2], [x1 + 0.05, 13, 14], 'soot', { split: '' });
    }
    m.box('top_cover', [-5, 16, 1], [21, 18, 15], 'frame', { split: 'x' });
    m.box('cover_ribs', [-5, 18, 7], [21, 19, 9], 'frame', { split: '' });
    m.box('trough', [-16, 6.4, 6.2], [-14, 8, 9.8], 'st', { split: '' });
    m.box('trough_side_n', [-16, 8, 5.8], [-14, 10.6, 6.2], 'st', { split: '' });
    m.box('trough_side_s', [-16, 8, 9.8], [-14, 10.6, 10.2], 'st', { split: '' });
    m.box('plug', [6.6, 7.6, 6.6], [9.4, 10.4, 9.4], 'hot', { split: '' });
    m.prism('mandrel', 'x', [9, 8], 0.9, 9.4, 32, 'bright', { split: '' });
    m.box('thrust_block', [30, 2, 4], [32, 16, 12], 'ci', { split: '' });
    m.box('drive_cover', [21, 18, 2], [30, 26, 14], 'blue', { split: '' });
    return m;
  }
  // Barrel roll: thickest in the middle, stepping down to both ends.
  function barrelRoll(z) {
    const m = mk(TEX + 'roll');
    for (const [n, r, x0, x1] of [['mid', 3, 4, 12], ['w', 2.6, -1, 4], ['e', 2.6, 12, 17], ['ww', 2.2, -4, -1], ['ee', 2.2, 17, 20]]) {
      m.prism(`barrel_${n}`, 'x', [9, z], r, x0, x1, 'roll', { split: '', ends: ['east', 'west'] });
    }
    return m;
  }

  // ---------------------------------------------------------------- pipe welder
  // ERW line on a long bed: the forming section (rolls are the partial) to the west, the HF induction coil and
  // the squeeze rolls in the middle (the seam glows while welding), the welded pipe running out east under the
  // scarfing tool, the HF generator cabinet on the south side and the cut-off carriage at the east end.
  function welder(welding) {
    const m = mk('switchgear_cell/enamel');
    m.box('bed', [-16, 0, 2], [32, 4, 14], 'bed', { split: 'x' });
    for (let i = 0; i < 4; i++) {
      const x = -13 + i * 4.4;
      m.box(`stand_${i}_n`, [x, 4, 2.4], [x + 1.6, 16, 4], 'mblue', { split: '' });
      m.box(`stand_${i}_s`, [x, 4, 12], [x + 1.6, 16, 13.6], 'mblue', { split: '' });
      m.box(`stand_${i}_top`, [x, 16, 2.4], [x + 1.6, 17, 13.6], 'mblue', { split: '' });
    }
    m.prism('strip', 'x', [11, 8], 2.4, -16, 4, 'st', { split: '' });
    m.ring('coil', 'x', [11, 8], 3.4, 0.7, 5, 7, 'cu');
    m.box('coil_leads', [5.4, 14, 10], [6.6, 20, 11], 'cu', { split: '' });
    for (const z of [3.6, 12.4]) m.prism(`squeeze_${z}`, 'z', [9, 11], 1.6, z - 1, z + 1, 'roll', { split: '', ends: ['north', 'south'] });
    m.box((welding ? 'glow_' : '') + 'seam', [5, 13.3, 7.6], [11, 13.7, 8.4], welding ? 'hot' : 'st', { split: '' });
    m.prism('pipe', 'x', [11, 8], 2.4, 7, 32, 'st', { split: '' });
    m.box('scarf_tool', [13.4, 13.4, 7.2], [14.6, 16, 8.8], 'ci', { split: '' });
    m.box('hf_cabinet', [10, 4, 12], [26, 27, 14], 'en', { split: 'y' });
    m.box('hf_vents', [11, 20, 11.95], [25, 25, 12], 'louv', { split: '', hide: ['south'] });
    for (const x of [13, 17, 21]) m.box(`hf_meter_${x}`, [x, 14, 11.6], [x + 3, 17, 12], 'rubber', { split: '' });
    m.box('carriage', [26, 4, 2.4], [32, 18, 11], 'mblue', { split: '' });
    m.box('saw_guard', [27, 14, 3], [31, 20, 10.4], 'yel', { split: '' });
    return m;
  }
  // Forming rolls partial: four pairs of upper and lower rolls on the stands, the edge rolls between.
  function formingRolls() {
    const m = mk(TEX + 'roll');
    for (let i = 0; i < 4; i++) {
      const x = -12.2 + i * 4.4;
      m.box(`lower_${i}`, [x - 1.4, 8, 3], [x + 1.4, 9.6, 13], 'roll', { split: '' });
      m.box(`upper_${i}`, [x - 1.2, 12.6, 4], [x + 1.2, 14, 12], 'roll', { split: '' });
      m.box(`shaft_lo_${i}`, [x - 0.4, 8.4, 2.4], [x + 0.4, 9.2, 13.6], 'bright', { split: '' });
    }
    for (const z of [3.4, 12.6]) m.prism(`edge_${z}`, 'z', [-4.4, 11], 1.2, z - 1, z + 1, 'roll', { split: '', ends: ['north', 'south'] });
    return m;
  }

  // ---------------------------------------------------------------- hydrotest bench
  // Hydrostatic test bench: a long bed, the fixed head with the pressure gauge and the water line (west), the
  // moving head on rails (east), the pipe under test between them; burst: the pipe split open, water on the bed.
  function hydrotest(burst) {
    const m = mk(TEX + 'bed');
    m.box('bed', [-16, 0, 2], [32, 3, 14], 'bed', { split: 'x' });
    for (const z of [3, 12]) m.box(`rail_${z}`, [-6, 3, z], [32, 3.6, z + 1], 'bright', { split: 'x' });
    m.box('head_fixed', [-15, 3, 2.4], [-9, 16, 13.6], 'mblue', { split: '' });
    m.prism('gauge_case', 'z', [-12, 13], 2.2, 1.6, 2.4, 'rubber', { split: '', ends: ['north'] });
    m.disc('gauge', 'z', [-12, 13], 1.9, 1.5, 1.6, 'rubber', 'control/pressure_dial', 'north');
    m.box('water_line', [-16, 4, 5], [-15, 14, 6.4], 'p_water', { split: '' });
    m.box('pump', [-16, 3, 8], [-15, 8, 13], 'blue', { split: '' });
    m.box('head_moving', [24, 3.6, 2.4], [30, 15, 13.6], 'mblue', { split: '' });
    m.box('cylinder', [30, 6, 5], [32, 12, 11], 'bright', { split: '' });
    m.box('plug_w', [-9, 6.4, 5.4], [-8, 11.6, 10.6], 'st', { split: '' });
    m.box('plug_e', [23, 6.4, 5.4], [24, 11.6, 10.6], 'st', { split: '' });
    // tie bars carrying the end thrust between the heads, pipe cradles, the ram of the moving head, the recorder
    for (const z of [2.6, 12.4]) {
      m.box(`tie_${z}`, [-9, 14, z], [24, 15, z + 1], 'bright', { split: 'x' });
      for (const x of [-9.6, 23.4]) m.box(`tie_nut_${z}_${x}`, [x, 13.4, z - 0.4], [x + 1.2, 15.6, z + 1.4], 'st', { split: '' });
    }
    for (const x of [-2, 8, 18]) {
      m.box(`cradle_${x}`, [x - 1, 3, 4], [x + 1, 6, 12], 'mblue', { split: '' });
      m.box(`cradle_pad_${x}`, [x - 1.2, 6, 5.4], [x + 1.2, 6.6, 10.6], 'rubber', { split: '' });
    }
    m.box('ram', [30, 8.2, 7.2], [31, 9.8, 8.8], 'bright', { split: '' });
    for (const z of [4, 11.6]) m.box(`cyl_tie_${z}`, [29.6, 5, z], [32, 6, z + 0.6], 'st', { split: '' });
    m.prism('recorder', 'z', [-12, 7.6], 2.2, 1.6, 2.4, 'mblue', { split: '', ends: ['north'] });
    m.disc('recorder_chart', 'z', [-12, 7.6], 1.9, 1.5, 1.6, 'mblue', 'material/gauge_dial', 'north');
    m.box('hp_hose', [-15, 12, 6.4], [-14, 13, 8], 'rubber', { split: '' });
    m.box('drain_trough', [-8, 3, 7], [23, 3.2, 9], 'water', { split: 'x' });
    if (!burst) m.prism('pipe', 'x', [9, 8], 2.4, -8, 23, 'st', { split: '' });
    else {
      m.prism('pipe_w', 'x', [9, 8], 2.4, -8, 6, 'st', { split: '' });
      m.prism('pipe_e', 'x', [9, 8], 2.4, 10, 23, 'st', { split: '' });
      m.box('flap_n', [6, 8, 4.6], [10, 12, 5.2], 'st', { split: '', rot: { axis: 'x', angle: 22.5, origin: [8, 9, 5.6] } });
      m.box('flap_s', [6, 6, 10.8], [10, 10, 11.4], 'st', { split: '', rot: { axis: 'x', angle: -22.5, origin: [8, 9, 10.4] } });
      m.box('pipe_lip_lo', [6, 6.6, 6.4], [10, 7, 9.6], 'st', { split: '' });
      m.box('puddle', [-4, 3, 3.6], [20, 3.15, 12.4], 'water', { split: '' });
    }
    return m;
  }

  // ---------------------------------------------------------------- heat-treatment furnace and quench tank
  // Box furnace 2x2x2: clad casing on legs, the vertical-lift door on the north face with its counterweight,
  // chains and the peephole (glowing while lit); open: the door raised, the glowing chamber and a hot charge.
  function htFurnace(state) {
    const m = mk(TEX + 'htf_casing');
    for (const [x, z] of [[1, 1], [29, 1], [1, 29], [29, 29]]) m.box(`leg_${x}_${z}`, [x, 0, z], [x + 2, 3, z + 2], 'frame', { split: '' });
    m.box('casing', [0.5, 3, 1], [31.5, 26, 31.5], 'htf', { split: 'xyz' });
    m.box('roof', [0, 26, 0.5], [32, 27, 32], 'frame', { split: 'xz' });
    m.box('door_frame', [4, 3, 0.2], [28, 22, 1], 'frame', { split: 'x' });
    const open = state === 'open', lit = state !== 'off';
    const dy = open ? 9 : 0;
    m.box('door', [6, 4 + dy, -1], [26, 20 + dy, 0.2], 'fb', { split: 'x', face: { north: 'htf' } });
    m.box('door_rim', [5.6, 3.6 + dy, -1.4], [26.4, 4.2 + dy, 0.2], 'frame', { split: '' });
    if (!open) {
      m.box((lit ? 'glow_' : '') + 'peephole', [15, 13, -1.3], [17, 15, -1], lit ? 'fglow' : 'soot', { split: '', hide: ['south'] });
    } else {
      m.box('glow_chamber', [6.4, 4, 0.6], [25.6, 13, 0.8], 'fglow', { split: '', hide: ['south'] });
      m.box('glow_charge', [9, 4, 0.4], [23, 6, 0.6], 'hot', { split: '' });
    }
    for (const x of [6.4, 25]) m.box(`guide_${x}`, [x - 1, 3, -1.6], [x, 30, -0.6], 'st', { split: 'y' });
    m.box('beam', [4, 29, -2], [28, 31, 2], 'frame', { split: 'x' });
    for (const x of [9, 23]) m.box(`chain_${x}`, [x - 0.3, 20 + dy, -0.6], [x + 0.3, 29, -0.2], 'st', { split: '' });
    m.box('counterweight', [28, 14 - dy, -1], [31, 22 - dy, 3], 'ci', { split: '' });
    m.box('panel', [27.6, 8, -0.6], [31.6, 14, 1], 'en', { split: '' });
    m.box((lit ? 'glow_' : '') + 'lamp', [29, 12, -0.8], [30.2, 13.2, -0.6], lit ? 'l_a' : 'l_off', { split: '' });
    m.box('flue', [14, 27, 14], [18, 32, 18], 'st', { split: '' });
    return m;
  }
  // Quench tank 2x1x2: riveted steel tank with a rim and walkway grating, the medium (water green, oil brown),
  // the basket rail over it, the agitator motor and the overflow.
  function quenchTank(oil) {
    const m = mk('plant/structure');
    m.box('tank_n', [0, 0, 0], [32, 13, 1.2], 'frame', { split: 'x' });
    m.box('tank_s', [0, 0, 30.8], [32, 13, 32], 'frame', { split: 'x' });
    m.box('tank_w', [0, 0, 1.2], [1.2, 13, 30.8], 'frame', { split: 'z' });
    m.box('tank_e', [30.8, 0, 1.2], [32, 13, 30.8], 'frame', { split: 'z' });
    m.box('floor', [1.2, 0, 1.2], [30.8, 1, 30.8], 'frame', { split: 'xz' });
    m.box('medium', [1.2, 1, 1.2], [30.8, 11.6, 30.8], oil ? 'oil' : 'water', { split: 'xz', hide: ['north', 'south', 'east', 'west', 'down'] });
    for (const [n, f, t] of [['n', [0, 13, 0], [32, 14, 1.6]], ['s', [0, 13, 30.4], [32, 14, 32]],
      ['w', [0, 13, 1.6], [1.6, 14, 30.4]], ['e', [30.4, 13, 1.6], [32, 14, 30.4]]]) m.box(`rim_${n}`, f, t, 'yel', { split: '' });
    for (const x of [4, 28]) m.box(`rail_post_${x}`, [x, 14, 14], [x + 1, 15, 18], 'frame', { split: '' });
    m.box('rail', [4, 14.2, 15.6], [29, 15, 16.4], 'bright', { split: 'x' });
    m.box('basket', [10, 6, 10], [22, 11, 22], 'gal', { split: '', hide: ['up'] });
    m.box('agitator_motor', [26, 14, 26], [30, 15, 30], 'blue', { split: '' });
    m.box('overflow_pipe', [30.8, 9, 14.6], [32, 10.6, 16.2], oil ? 'p_liq' : 'p_water', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- reheating furnace
  // Pusher reheating furnace 3x2x3: brick body in a frame of steel buckstays and tie rods, the charging door at
  // the north end and the discharge door at the south, side burners with air (blue) and gas (yellow) lines,
  // peepholes and door windows that glow while lit, the flue up from the charging end.
  function reheating(lit) {
    const m = mk('material/brick');
    m.box('hearth', [-14, 0, -16], [30, 2, 32], 'conc', { split: 'xz' });
    m.box('body', [-12, 2, -14], [28, 20, 30], 'brick', { split: 'xyz' });
    m.box('roof', [-13, 20, -15], [29, 22, 31], 'fb', { split: 'xz' });
    m.box('roof_crown', [-8, 22, -14], [24, 23.4, 30], 'fb', { split: 'xz' });
    for (const z of [-14.6, -4, 6, 16, 29.4]) {
      m.box(`stay_w_${z}`, [-13, 2, z - 0.6], [-12, 22.6, z + 0.6], 'frame', { split: 'y' });
      m.box(`stay_e_${z}`, [28, 2, z - 0.6], [29, 22.6, z + 0.6], 'frame', { split: 'y' });
      m.box(`tie_${z}`, [-13, 22.6, z - 0.3], [29, 23.2, z + 0.3], 'st', { split: 'x' });
    }
    for (const [n, z0, z1] of [['charge', -15, -14], ['discharge', 30, 31]]) {
      m.box(`${n}_frame`, [-6, 2, z0], [22, 14, z1], 'ci', { split: 'x' });
      m.box((lit ? 'glow_' : '') + `${n}_window`, [4, 8, n === 'charge' ? z0 - 0.1 : z1], [12, 11, n === 'charge' ? z0 : z1 + 0.1], lit ? 'fglow' : 'soot', { split: '' });
    }
    for (const side of [-1, 1]) {
      const x = side < 0 ? -12 : 28, xo = x + side * 2.4;
      for (const z of [1, 11, 21]) {
        m.box(`burner_${side}_${z}`, [Math.min(x, xo), 8, z - 1.6], [Math.max(x, xo), 12, z + 1.6], 'ci', { split: '' });
        m.box((lit ? 'glow_' : '') + `peep_${side}_${z}`, [Math.min(x, x + side * 0.2), 14, z - 0.6], [Math.max(x, x + side * 0.2), 15.2, z + 0.6], lit ? 'fglow' : 'soot', { split: '' });
      }
      const xa = side < 0 ? -15.6 : 31.6;
      m.box(`air_main_${side}`, [Math.min(xa, xa - side * 1.6), 12.4, -12], [Math.max(xa, xa - side * 1.6), 14, 28], 'p_air', { split: 'z' });
      m.box(`gas_main_${side}`, [Math.min(xo, xo + side * 0.8), 6, -12], [Math.max(xo, xo + side * 0.8), 7, 28], 'p_gas', { split: 'z' });
      for (const z of [1, 11, 21]) m.box(`air_drop_${side}_${z}`, [Math.min(xo, xa), 11.2, z - 0.5], [Math.max(xo, xa), 12.4, z + 0.5], 'p_air', { split: '' });
    }
    m.box('flue', [0, 22, -12], [8, 32, -4], 'brick', { split: 'y' });
    m.box('flue_band', [-0.4, 28, -12.4], [8.4, 29, -3.6], 'frame', { split: '' });
    m.box('pusher', [2, 2, -16], [14, 6, -15], 'mblue', { split: '' });
    return m;
  }

  const BUILDS = {
    rolling_mill_stand: { model: millStand },
    'rolling_mill_stand/roll_top': { model: () => roll(14), java: 'rolling_mill_stand/partial/roll_top' },
    'rolling_mill_stand/roll_bottom': { model: () => roll(2), java: 'rolling_mill_stand/partial/roll_bottom' },
    roller_table: { model: () => rollerTable(false) }, roller_table_cooling_bed: { model: () => rollerTable(true) },
    'roller_table/rollers': { model: tableRollers, java: 'roller_table/partial/rollers' },
    piercing_mill: { model: piercing },
    'piercing_mill/roll_l': { model: () => barrelRoll(4), java: 'piercing_mill/partial/roll_l' },
    'piercing_mill/roll_r': { model: () => barrelRoll(12), java: 'piercing_mill/partial/roll_r' },
    pipe_welder: { model: () => welder(false) }, pipe_welder_welding: { model: () => welder(true) },
    'pipe_welder/forming_rolls': { model: formingRolls, java: 'pipe_welder/partial/forming_rolls' },
    hydrotest_bench: { model: () => hydrotest(false) }, hydrotest_bench_burst: { model: () => hydrotest(true) },
    heat_treatment_furnace: { model: () => htFurnace('off') }, heat_treatment_furnace_lit: { model: () => htFurnace('lit') },
    heat_treatment_furnace_open: { model: () => htFurnace('open') },
    quench_tank: { model: () => quenchTank(false) }, quench_tank_oil: { model: () => quenchTank(true) },
    reheating_furnace: { model: () => reheating(false) }, reheating_furnace_lit: { model: () => reheating(true) },
  };

  window.ROL = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    javaOf: (id) => BUILDS[id] && (BUILDS[id].java || id),
    // synchronous through PCART.realize/save at call time: the headless runner (art/tools/pcart_headless.js) swaps them for its own
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'rolling', id, BUILDS[id].java); }
      return out;
    },
  };
})();
