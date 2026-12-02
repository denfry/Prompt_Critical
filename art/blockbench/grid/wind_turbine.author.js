// TsAGI D-30 wind power plant (Balaklava, 1931), hand-authored for Blockbench (replaces the spec_visual.py
// placeholder): the lattice tower in three segments, the nacelle and one blade.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/grid/wind_turbine.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); WTB.paint('<repo>')
//   build + save each model in turn (WTB.build / WTB.save, ids in WTB.ids)
//
// Tower: 1x9x1 in three segments of 1x3x1 (model y -16..32 each, x and z 0..16): galvanised angle legs at the
// corners, K-bracing on every face, struts each block, a ladder on the south face. The base segment stands on a
// concrete foundation with the control cabinet and the cable entry; the top segment carries the platform with
// rails and the yaw ring.
// Nacelle and blade are partials laid out round the hub at (8, 8, 8) px; WindTurbineRenderer scales the nacelle
// x1.5 and the wheel x3 and turns both to the wind, and spins the blade three times at 120 degrees about z. The
// rotor runs upwind at z 6, the nacelle trails back to z 30. A blade is 24 px from the hub, so the wheel is
// 9 blocks across in the world (the real D-30 was 30 m: the world runs at about 1 : 3).
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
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

  // Hot-dip galvanised angle iron of the D-30 lattice: zinc freezes in spangles, each crystal a slightly different
  // grey with a hairline between neighbours, and the zinc is thicker where it ran. Where rain stands the zinc turns to
  // white rust in soft patches, and a faint red streak runs from the bolt holes.
  T['wind_turbine/galvanised'] = () => {
    const W = 64, r = rng(2301), H = field(W, W), Rs = field(W, W);
    const sp = cells(W, W, 26, 2302), thick = fbm(2303, W, W, [32, 16], [1, 0.5]), wr = fbm(2304, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    for (let i = 0; i < 3; i++) { const x = r() * W, y = r() * W; dab(Rs, x, y, 1.6, 0.5); smear(Rs, x, y + 1, 7 + r() * 9, 0.8, 0.6, r); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = sp(x, y); H.set(x, y, (c.site.v - 0.5) * 0.03 - (c.gap < 0.8 ? 0.05 : 0) + thick(x, y) * 0.04); }
    return bake(H, (x, y) => {
      const c = sp(x, y);
      let col = shade([154, 158, 160], 0.95 + c.site.u * 0.1 + thick(x, y) * 0.06);
      col = mix(col, [200, 200, 192], smooth(0.2, 0.45, wr(x, y)) * 0.4);
      const rr = Math.min(1, Rs.at(x, y)); if (rr > 0.04) col = mix(col, [138, 82, 52], rr * 0.5);
      return col;
    }, 0.8, { gloss: 0.12, cavity: 0.08 });
  };
  // Cast-in-place concrete of the foundation, struck from plywood forms: a fin of grout at every board joint (each
  // board a hair off the next), the grain of the board printed into the face, the round dimples of the tie holes
  // with rust bled below them, bugholes where air stayed under the form, and a few grains of coarse aggregate.
  T['wind_turbine/concrete'] = () => {
    const W = 64, r = rng(2311), H = field(W, W), Rs = field(W, W), Bg = field(W, W);
    const fine = fbm(2312, W, W, [8, 4, 2], [1, 0.6, 0.4]), tone = fbm(2313, W, W, [32, 16, 8], [1, 0.5, 0.25]), ply = fbm(2314, 16, W, [4, 2], [1, 0.6]);
    const boardOff = [0.12, -0.1, 0.05, -0.04];
    for (const [x, y] of [[16, 24], [48, 24], [16, 56], [48, 56]]) { dab(H, x, y, 2.4, -1.3); smear(Rs, x, y + 2, 9 + r() * 6, 1, 0.8, r); }
    for (let i = 0; i < 16; i++) { const x = r() * W, y = r() * W, q = 0.8 + r() * 0.8; dab(H, x, y, q, -0.9); dab(Bg, x, y, q, 1.2); }
    for (let i = 0; i < 22; i++) dab(H, r() * W, r() * W, 1 + r() * 1.2, 0.35);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = Math.floor(y / 16), v = y % 16;
      H.add(x, y, boardOff[b] + fine(x, y) * 0.3 + ply(x / 4, y) * 0.22 + (v < 2 ? 0.5 - v * 0.2 : v === 15 ? -0.25 : 0));
    }
    return bake(H, (x, y) => {
      let c = shade([148, 146, 140], 1 + tone(x, y) * 0.16 + Math.floor(y / 16) * 0.01 - 0.015);
      const bg = Math.min(1, Bg.at(x, y)); if (bg > 0.05) c = shade(c, 1 - bg * 0.3);
      const rr = Math.min(1, Rs.at(x, y)); if (rr > 0.04) c = mix(c, [128, 86, 58], rr * 0.55);
      if (Math.hypot(wd(x + 0.5 - 16, 32), wd(y + 0.5 - 24, 32)) < 1.8) c = mix(c, [82, 72, 62], 0.5);
      return c;
    }, 0.8, { cavity: 0.14 });
  };
  // Nacelle sheeting: light grey paint over 2 mm sheet, lapped and riveted along both edges of each sheet. The laps
  // throw a shadow, rust bleeds from the rivet heads down the wall, rain leaves dirt in streaks.
  T['wind_turbine/sheet'] = () => {
    const r2 = rng(2322), Rv = [];
    for (let s = 0; s < 2; s++) for (let k = 0; k < 8; k++) Rv.push([4 + k * 8 + (s ? 0 : 0), s * 32 + 5]);
    const Rs = field(64, 64); for (const [x, y] of Rv) smear(Rs, x, y + 1, 5 + r2() * 12, 0.7, 0.55, r2);
    return enamel({ seed: 2321, base: [178, 180, 174], chips: [1, 0.7], rust: 0.3, runs: 7, chalk: 0.1, wave: 0.5, mottle: 0.05,
      hfn: (x, y) => {
        const v = y % 32; let h = v < 2 ? 0.5 - v * 0.15 : v === 31 ? -0.35 : 0;
        for (const [rx, ry] of Rv) { const q = Math.hypot(wd(x + 0.5 - rx, 64), wd(y + 0.5 - ry, 64)) / 1.5; if (q < 1) h += 0.5 * (1 - q * q); }
        return h;
      },
      cfn: (x, y, c) => { const rr = Math.min(1, Rs.at(x, y)); return rr > 0.04 ? mix(c, [128, 76, 48], rr * 0.5) : c; } });
  };
  // Blade skin: roofing steel painted aluminium-silver over wooden ribs. The ribs show as a faint swell under the skin
  // every 16 px with a row of screws along each; the sheets lap every 32 px. The leading edge (left) is sanded by dust
  // and rain: paint gone in a ragged line, primer and bare steel pitted below it.
  T['wind_turbine/blade'] = () => {
    const W = 64, jag = fbm(2332, W, W, [8, 4, 2], [1, 0.6, 0.4]), pit = fbm(2333, W, W, [4, 2], [1, 0.7]);
    const edge = (x, y) => 5 + jag(x, y) * 5;
    return enamel({ seed: 2331, base: [198, 200, 198], chips: [0.8], runs: 4, wave: 0.6, mottle: 0.04, gloss: 0.2, metal: [128, 124, 116],
      hfn: (x, y) => {
        const v = y % 32; let h = v < 2 ? 0.45 - v * 0.15 : v === 31 ? -0.3 : 0;
        const rib = Math.abs(wd(y - 8, 16)); h += rib < 3 ? (1 - rib / 3) * 0.3 : 0;
        if (rib < 1 && wd(x - 4, 8) * wd(x - 4, 8) < 1.4) h += 0.45;
        if (x < edge(x, y)) h -= 0.5 + pit(x, y) * 0.5;
        return h;
      },
      cfn: (x, y, c) => {
        const e = edge(x, y);
        if (x < e - 2) return mix([122, 120, 114], [150, 148, 142], smooth(-0.4, 0.4, pit(x, y)));
        if (x < e) return [138, 112, 96];
        return c;
      } });
  };
  // Control cabinet door in grey-green enamel with a small window over the two meters (dark glass with a glare across
  // it, cream dials, black needles), a chrome handle, a rubber gasket round the edge.
  T['wind_turbine/cabinet'] = () => {
    const W = 64, H = field(W, W), tone = fbm(2342, W, W, [32, 16, 8], [1, 0.5, 0.25]), fine = fbm(2343, W, W, [4, 2], [1, 0.6]);
    const inWin = (x, y) => x >= 12 && x < 52 && y >= 10 && y < 30, dial = (x, y) => { for (const cx of [23, 43]) if (Math.hypot(x + 0.5 - cx, y + 0.5 - 19) < 5) return cx; return 0; };
    const edgeD = (x, y) => Math.min(x, y, W - 1 - x, W - 1 - y);
    const needle = (x, y) => { const cx = dial(x, y); if (!cx) return false; const t = (x + 0.5 - cx) * 0.8 - (y + 0.5 - 19) * 0.6; return Math.abs((x + 0.5 - cx) * 0.6 + (y + 0.5 - 19) * 0.8) < 0.7 && t > -1 && t < 3.6; };
    const chipp = chips(W, [[10, 44, 1.6], [54, 52, 1.2]], 2344);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = fine(x, y) * 0.15 + (edgeD(x, y) < 3 ? -0.4 : 0);
      if (inWin(x, y)) h -= 0.6; else if (x >= 10 && x < 54 && y >= 8 && y < 32) h += 0.25;
      if (dial(x, y)) h += 0.15;
      if (x >= 48 && x < 52 && y >= 36 && y < 46) h += 0.55 - (x === 48 || x === 51 ? 0.25 : 0);
      if (chipp(x, y)) h -= 0.3;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      if (edgeD(x, y) < 3) return [48, 54, 52];
      if (x >= 48 && x < 52 && y >= 36 && y < 46) return mix([176, 176, 172], [214, 214, 208], smooth(48, 51, x));
      if (dial(x, y)) { if (needle(x, y)) return [30, 30, 30]; const cx = dial(x, y), a = Math.atan2(y + 0.5 - 19, x + 0.5 - cx), d = Math.hypot(x + 0.5 - cx, y + 0.5 - 19); return d > 4 && Math.round(a * 4) % 2 === 0 && a < 0.2 ? [60, 56, 48] : [222, 216, 198]; }
      if (inWin(x, y)) { const g = smooth(-6, 6, (x - 12) - (y - 10) * 1.1 - 18); return mix([30, 34, 34], [96, 106, 104], g * 0.25 * (1 - Math.min(1, Math.abs((x - 12) - (y - 10) * 1.1 - 12) / 7))); }
      const k = chipp(x, y); if (k === 2) return [112, 108, 100];
      let c = shade([98, 114, 106], 1 + tone(x, y) * 0.12);
      if (k === 1) c = shade(c, 0.8);
      return c;
    }, 0.8, { gloss: 0.15, cavity: 0.12 });
  };

  const MAT = {
    gal: { tex: 'wind_turbine/galvanised', P: 16 }, conc: { tex: 'wind_turbine/concrete', P: 16 },
    sh: { tex: 'wind_turbine/sheet', P: 16 }, bl: { tex: 'wind_turbine/blade', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'wind_turbine/galvanised' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // One segment of the lattice tower between y0 and y1: corner angles, K-bracing per block on each face,
  // struts at each block line, a ladder on the south face.
  function lattice(m, y0, y1, topStrut) {
    for (const [x, z] of [[0, 0], [14.4, 0], [0, 14.4], [14.4, 14.4]]) {
      m.box(`leg_${x}_${z}`, [x, y0, z], [x + 1.6, y1, z + 0.5], 'gal', { split: 'y' });
      m.box(`leg_web_${x}_${z}`, [x, y0, z + 0.5], [x + 0.5, y1, z + 1.6], 'gal', { split: 'y' });
    }
    const half = 8 * Math.SQRT2 - 1.2;
    for (let y = y0, k = 0; y < y1; y += 16, k++) {
      const c = y + 8, a = k % 2 ? -45 : 45;
      m.box(`brace_n_${k}`, [8 - half, c - 0.4, 0.3], [8 + half, c + 0.4, 0.9], 'gal', { rot: { axis: 'z', angle: a, origin: [8, c, 0.6] } });
      m.box(`brace_s_${k}`, [8 - half, c - 0.4, 15.1], [8 + half, c + 0.4, 15.7], 'gal', { rot: { axis: 'z', angle: -a, origin: [8, c, 15.4] } });
      m.box(`brace_w_${k}`, [0.3, c - 0.4, 8 - half], [0.9, c + 0.4, 8 + half], 'gal', { rot: { axis: 'x', angle: a, origin: [0.6, c, 8] } });
      m.box(`brace_e_${k}`, [15.1, c - 0.4, 8 - half], [15.7, c + 0.4, 8 + half], 'gal', { rot: { axis: 'x', angle: -a, origin: [15.4, c, 8] } });
      if (topStrut || y + 16 < y1) {
        m.box(`strut_n_${k}`, [1.6, y + 15.2, 0.2], [14.4, y + 16, 1], 'gal', { split: '' });
        m.box(`strut_s_${k}`, [1.6, y + 15.2, 15], [14.4, y + 16, 15.8], 'gal', { split: '' });
        m.box(`strut_w_${k}`, [0.2, y + 15.2, 1.6], [1, y + 16, 14.4], 'gal', { split: '' });
        m.box(`strut_e_${k}`, [15, y + 15.2, 1.6], [15.8, y + 16, 14.4], 'gal', { split: '' });
      }
      // ladder outside the south face: two stiles, rungs every 3 px
      for (const x of [6, 9.6]) m.box(`ladder_stile_${x}_${k}`, [x, y, 16.2], [x + 0.4, y + 16, 16.6], 'st', { split: '' });
      for (let ry = y + 1.5; ry < y + 16; ry += 3) m.box(`rung_${k}_${ry}`, [6.4, ry, 16.3], [9.6, ry + 0.3, 16.5], 'st', { split: '' });
    }
  }

  function towerBase() {
    const m = mk('wind_turbine/concrete');
    m.box('foundation', [-2, -16, -2], [18, -14, 18], 'conc', { split: 'xz' });
    for (const [x, z] of [[0, 0], [14.4, 0], [0, 14.4], [14.4, 14.4]]) m.box(`anchor_${x}_${z}`, [x - 0.4, -14, z - 0.4], [x + 2, -13, z + 2], 'st', { split: '' });
    lattice(m, -14, 32, true);
    m.box('cabinet', [3, -14, 1.4], [13, -3, 5], 'ci', { split: '', face: { north: { tex: 'wind_turbine/cabinet', uv: [0, 0, 16, 16] } } });
    m.box('cabinet_roof', [2.6, -3, 1], [13.4, -2.4, 5.4], 'st', { split: '' });
    m.box('cabinet_lamp', [10.4, -5.4, 1], [11.6, -4.2, 1.4], 'red', { split: '' });
    m.box('cable_entry', [6, -14, 5], [10, -12, 9], 'ci', { split: '' });
    m.box('cable_up', [7.4, -12, 7.4], [8.6, 32, 8.6], 'ci', { split: 'y' });
    return m;
  }
  function towerMiddle() { const m = mk(); lattice(m, -16, 32, true); m.box('cable_up', [7.4, -16, 7.4], [8.6, 32, 8.6], 'ci', { split: 'y' }); return m; }
  function towerTop() {
    const m = mk();
    lattice(m, -16, 28, false);
    m.box('cable_up', [7.4, -16, 7.4], [8.6, 28, 8.6], 'ci', { split: 'y' });
    m.box('platform', [-1, 28, -1], [17, 29, 17], 'chequer', { split: 'xz' });
    for (const [n, f, t] of [['n', [-1, 29, -1], [17, 31, -0.6]], ['s', [-1, 29, 16.6], [17, 31, 17]],
      ['w', [-1, 29, -0.6], [-0.6, 31, 16.6]], ['e', [16.6, 29, -0.6], [17, 31, 16.6]]]) m.box(`rail_${n}`, f, t, 'gal', { split: '' });
    m.prismY('yaw_ring', [8, 8], 6, 29, 31.6, 'ci', { ends: ['up'] });
    m.prismY('yaw_gear', [8, 8], 6.4, 29.6, 30.6, 'st', { ends: ['up', 'down'] });
    return m;
  }

  // Nacelle partial (x1.5 about the hub): bedplate on the yaw bearing, main bearing, shaft and brake, gearbox and
  // the induction generator at the back under sheet housing, the spinner over the hub, anemometer and vane on top.
  function nacelle() {
    const m = mk('wind_turbine/sheet');
    m.prismY('yaw_bearing', [8, 16], 3.2, 2.6, 3.4, 'st', { ends: ['down'] });
    m.box('bedplate', [4.4, 3.4, 6.6], [11.6, 4.8, 28], 'ci', { split: '' });
    m.box('housing', [4.6, 4.8, 9], [11.4, 11.2, 26], 'sh', { split: '' });
    m.box('housing_roof', [5.4, 11.2, 10], [10.6, 12, 25], 'sh', { split: '' });
    for (let z = 12; z < 24; z += 3) m.box(`louvre_${z}`, [4.4, 7, z], [4.6, 9, z + 1.6], 'ci', { split: '' });
    m.prism('main_bearing', 'z', [8, 8], 2.2, 6.6, 9, 'ci', { split: '', ends: ['north'] });
    m.prism('main_shaft', 'z', [8, 8], 1, 4.6, 6.6, 'bright', { split: '' });
    m.prism('generator', 'z', [8, 8], 3.4, 25, 30, 'ci', { split: '', ends: ['south'] });
    for (let z = 25.6; z < 30; z += 1.2) m.prism(`gen_fin_${z}`, 'z', [8, 8], 3.7, z, z + 0.4, 'ci', { split: '' });
    // spinner over the hub
    m.prism('spinner', 'z', [8, 8], 2.4, 3, 5, 'sh', { split: '', ends: ['north'] });
    m.prism('spinner_nose', 'z', [8, 8], 1.4, 2, 3, 'sh', { split: '', ends: ['north'] });
    // cup anemometer and wind vane on a mast at the back
    m.box('mast', [7.7, 12, 23], [8.3, 17, 23.6], 'gal', { split: '' });
    m.box('anemo_arm_x', [6, 16.6, 23], [10, 16.9, 23.6], 'gal', { split: '' });
    m.box('anemo_arm_z', [7.7, 16.6, 21.3], [8.3, 16.9, 25.3], 'gal', { split: '' });
    for (const [x, z] of [[5.6, 23], [10, 23], [7.7, 20.9], [7.7, 25.3]]) m.box(`cup_${x}_${z}`, [x, 16.2, z], [x + 0.6, 16.9, z + 0.6], 'red', { split: '' });
    m.box('vane', [7.85, 13, 24.6], [8.15, 15.4, 28], 'sh', { split: '' });
    return m;
  }

  // Blade partial (x3 about the hub, spun about z): steel root spar into the hub, the blade twisted from root to
  // tip in three panels with tapering chord, and the stabiliser (Sabinin's pitch flap) near the tip.
  function blade() {
    const m = mk('wind_turbine/blade');
    m.prismY('root_spar', [8, 6], 0.7, 9.6, 13, 'st');
    m.box('root_clamp', [7, 9.6, 5], [9, 10.6, 7], 'ci', { split: '' });
    m.box('panel_inner', [5.6, 13, 5.6], [10.4, 20, 6.4], 'bl', { split: '', rot: { axis: 'y', angle: 22.5, origin: [8, 16, 6] } });
    m.box('panel_mid', [6, 20, 5.65], [10, 26.5, 6.35], 'bl', { split: '' });
    m.box('panel_tip', [6.6, 26.5, 5.7], [9.4, 31.6, 6.3], 'bl', { split: '' });
    m.box('spar_line', [7.7, 13, 5.5], [8.3, 31.6, 5.6], 'st', { split: '' });
    m.box('stabilizer', [10, 23.4, 6.1], [11.6, 27, 6.5], 'red', { split: '' });
    m.box('stabilizer_arm', [9.6, 25, 6.2], [10, 25.6, 6.4], 'st', { split: '' });
    return m;
  }

  const BUILDS = {
    wind_turbine: { model: towerBase },
    wind_turbine_middle: { model: towerMiddle },
    wind_turbine_top: { model: towerTop },
    'wind_turbine/nacelle': { model: nacelle, java: 'wind_turbine/partial/nacelle' },
    'wind_turbine/blade': { model: blade, java: 'wind_turbine/partial/blade' },
  };

  window.WTB = {
    paint, ids: Object.keys(BUILDS),
    javaOf: (id) => BUILDS[id].java || id,
    // Synchronous export for art/tools/pcart_headless.js (where PCART.realize and PCART.save are synchronous).
    exportAll(root, ids) { const out = {}; for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'grid', id, BUILDS[id].java); } return out; },
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'grid', id, BUILDS[id].java),
    preview(root) {
      return PCART.realize(root, towerTop().merge(nacelle(), 0, 40, 0, 'n_').merge(blade(), 20, 0, 0, 'b_'), 'wind_turbine_preview');
    },
  };
})();
