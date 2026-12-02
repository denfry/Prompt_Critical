// Station storage of the I1 grid, hand-authored for Blockbench (replaces the spec_grid2.py placeholders): the
// 10 kV shunt capacitor bank (off and on) and the station control battery of open lead-acid cells (SK type) in
// five states of charge.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/grid/station_storage.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); STS.paint('<repo>')
//   build + save each model in turn (STS.build / STS.save, ids in STS.ids)
//
// Both 1x1x1, front to the north.
// Capacitor bank: a grey rack of two shelves of three cans; each can has its porcelain bushing and an expulsion
// fuse to the busbar on top; a discharge resistor and the "on" lamp on the front.
// Battery: two open cells in glass jars on a wooden rack (lead-acid stations stand on wood and glass: acid
// eats steel). The jars are clear glass (cutout): the plates are seen inside under the electrolyte line. The
// state of charge shows as the plate colour — a charged positive plate is dark chocolate lead dioxide, it pales
// toward greyish white as it sulphates on discharge — and as the float of the hydrometer standing in the east
// cell, which rides higher in denser (charged) acid.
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

  // Glazed porcelain: a hard glossy glaze, darker where it pooled as it fired, dark iron specks and pinholes in it,
  // a film of dust where rain does not wash it.
  function glaze(seed, light, dark, specks, film, filmCol) {
    const W = 64, r = rng(seed), H = field(W, W), Pk = field(W, W);
    const pool = fbm(seed + 1, W, W, [32, 16, 8], [1, 0.6, 0.25]), dust = fbm(seed + 2, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    for (let i = 0; i < specks; i++) dab(Pk, r() * W, r() * W, 0.7 + r() * 0.4, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, pool(x, y) * 1.1 - Pk.at(x, y) * 0.4);
    return bake(H, (x, y) => {
      let c = mix(light, dark, smooth(-0.4, 0.45, pool(x, y)));
      if (Pk.at(x, y) > 0.5) c = shade(c, 0.6);
      const f = smooth(0.1, 0.45, dust(x, y)) * film;
      return f > 0 ? mix(c, filmCol, f) : c;
    }, 0.9, { gloss: 0.55, cavity: 0.1 });
  }

  // Capacitor bank cubicle enamel: RAL 7035 light grey over sheet steel, hall-kept, the odd knock.
  T['capacitor_bank/enamel'] = () => enamel({ seed: 2601, base: [190, 192, 186], chips: [0.9, 0.7], rust: 0.15, smudge: 1, scuffs: 2, wave: 0.6, mottle: 0.04, metal: [118, 116, 112] });
  // Capacitor can: welded steel box in grey enamel with a paper rating label glued on (mapped whole: label at 16,20 size
  // 32x16 on the 64 px face, printed lines on it), a few knocks and a pinhead of rust at a weld.
  T['capacitor_bank/can'] = () => {
    const inL = (x, y) => x >= 16 && x < 48 && y >= 20 && y < 36;
    const txt = (x, y) => { if (x < 20 || x >= 44) return false; const row = y - 24; return row >= 0 && row < 9 && row % 4 < 2 && x < 44 - (Math.floor(row / 4) === 1 ? 10 : 0); };
    const sp = (x, y) => (Math.imul(x + 3, 73856093) ^ Math.imul(y + 7, 19349663)) & 7;
    return enamel({ seed: 2611, base: [152, 156, 158], chips: [0.8], rust: 0.3, wave: 0.7, mottle: 0.04, metal: [122, 120, 116],
      hfn: (x, y) => (inL(x, y) ? 0.35 : 0) + (txt(x, y) ? -0.12 : 0) + (inL(x, y) && (x === 16 || y === 20) ? 0.15 : 0),
      cfn: (x, y, c) => {
        if (!inL(x, y)) return c;
        if (txt(x, y)) return sp(x, y) < 1 ? [150, 146, 134] : [70, 70, 72];
        return shade([228, 224, 210], 1 - (y - 20) * 0.003 + (sp(x, y) === 3 ? -0.02 : 0));
      } });
  };
  // Brown glazed porcelain bushing: the glaze is what the potter fired, dust where rain does not wash it.
  T['capacitor_bank/porcelain'] = () => glaze(2621, [122, 64, 38], [84, 42, 26], 3, 0.18, [112, 102, 88]);
  // Jar glass (cutout): clear but for its green edge thickness, a long window glare, the meniscus of the electrolyte
  // a hand below the rim, and a faint tint where the glass is thick.
  T['station_battery/glass'] = () => {
    const W = 64, im = img(W, W), tint = fbm(2611, W, W, [16, 8], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, W - 1 - x, W - 1 - y);
      let c = [150, 186, 170], a = 0;
      if (e < 3) { a = 240 - e * 20; c = shade(c, 1.04 - e * 0.07); }
      else a = 14 + Math.max(0, tint(x, y)) * 30;
      if (x >= 7 && x < 11 && y > 6 && y < 52) { a = Math.max(a, 70 * Math.sin(Math.PI * (y - 6) / 46)); c = mix(c, [226, 240, 234], 0.7); }
      if (y >= 11 && y < 15) { const t = (y - 11) / 3; a = Math.max(a, 230); c = mix([190, 220, 210], [236, 246, 240], t < 0.5 ? t * 2 : 2 - t * 2); }
      put(im, x, y, [c[0], c[1], c[2], a]);
    }
    return im;
  };
  // Plates by state of charge, k = 0 (flat) .. 4 (full), seen edge-on between the jar walls: positive plates (pasted
  // lead dioxide in a lead grid, a faint diamond of the grid under the paste) and negative plates (grey spongy lead)
  // alternate every 8 px with a groove between; as the cell discharges the positive paste pales as lead sulphate.
  for (let k = 0; k <= 4; k++) {
    T[`station_battery/plates_${k}`] = () => {
      const W = 64, H = field(W, W), paste = fbm(2631 + k, W, W, [8, 4, 2], [1, 0.6, 0.4]), sulph = fbm(2640 + k, W, W, [16, 8, 4], [1, 0.6, 0.4]), tone = fbm(2650, W, W, [32, 16], [1, 0.5]);
      const pos = mix([196, 188, 176], [74, 40, 26], k / 4), neg = mix([150, 150, 150], [96, 98, 102], k / 4);
      const isPos = (x) => x % 16 < 8;
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const u = x % 8; let h = paste(x, y) * (isPos(x) ? 0.35 : 0.5);
        if (u === 0) h -= 0.6;
        if (u === 7) h += 0.15;
        if (isPos(x) && u > 0) h -= (Math.abs(wd(x + y, 8)) < 0.7 || Math.abs(wd(x - y, 8)) < 0.7) ? 0.18 : 0;
        H.set(x, y, h);
      }
      return bake(H, (x, y) => {
        const p = isPos(x);
        let c = shade(p ? pos : neg, 1 + tone(x, y) * 0.1 + paste(x, y) * 0.08);
        if (p) c = mix(c, [210, 206, 194], smooth(0.05, 0.3, sulph(x, y)) * (1 - k / 4) * 0.5);
        if (x % 8 === 0) c = shade(c, 0.6);
        return c;
      }, 0.8, { cavity: 0.14 });
    };
  }
  // Electrolyte surface seen from above (cutout): a thin sheet of clear acid, mostly transparent, with the soft
  // shine of the lamp on its ripples where it catches light.
  T['station_battery/acid'] = () => {
    const W = 64, rip = fbm(2661, W, W, [16, 8, 4], [1, 0.6, 0.4]), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const g = (rip(x + 1, y) - rip(x - 1, y)) * 1.3 + (rip(x, y + 1) - rip(x, y - 1)) * 1.3;
      const sh = smooth(0.1, 0.35, -g), c = mix([138, 172, 164], [214, 232, 226], sh);
      put(im, x, y, [c[0], c[1], c[2], 46 + sh * 150]);
    }
    return im;
  };
  // Battery rack timber, pine kept dry in the battery room: two boards across the tile with a hair of gap, long
  // vertical grain, the cathedral arcs of flat-sawn rings, two knots with their swirl, and the dark of old acid at the
  // bottom of the tile.
  T['station_battery/wood'] = () => {
    const W = 64, H = field(W, W);
    const gr = fbm(2642, 16, W, [4, 2], [1, 0.6]), ring = fbm(2643, W, W, [16, 8], [1, 0.5]), tone = fbm(2644, W, W, [32, 16], [1, 0.5]), acid = fbm(2645, W, W, [8, 4], [1, 0.6]);
    const knot = [[18, 24, 3.4], [46, 50, 2.4]];
    const kd = (x, y) => { let m = 9; for (const [cx, cy, s] of knot) m = Math.min(m, Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * 0.8) / s); return m; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = kd(x, y), u = x % 32;
      const wp = Math.sin(wd(x, 32) * 0.55 + ring(x, y) * 2.5);
      H.set(x, y, gr(x / 3, y) * 0.5 + wp * 0.12 + (u === 0 ? -0.7 : u === 31 ? 0.1 : 0) + (k < 1 ? -0.3 + k * 0.2 : 0));
    }
    return bake(H, (x, y) => {
      const k = kd(x, y);
      let c = shade([122, 88, 54], 1 + Math.sin(wd(x, 32) * 0.55 + ring(x, y) * 2.5) * 0.07 + tone(x, y) * 0.12 + gr(x / 3, y) * 0.1);
      if (k < 1) c = shade(c, 0.6 + k * 0.3);
      if (x % 32 === 0) c = shade(c, 0.5);
      const a = smooth(0.0, 0.3, acid(x, y)) * smooth(40, 63, y); if (a > 0) c = mix(c, [64, 46, 32], a * 0.5);
      return c;
    }, 0.7, { cavity: 0.14 });
  };
  // Lead: sheet lead of the lining and the straps between cells, soft and smooth, dented where tools touched it, a
  // film of oxide blue-grey over most of it and chalky white carbonate where damp lingers, a burned seam of lead
  // run across with its ripple.
  T['station_battery/lead'] = () => {
    const W = 64, H = field(W, W), r = rng(2651), Sc = field(W, W);
    const soft = fbm(2652, W, W, [32, 16, 8], [1, 0.6, 0.3]), film = fbm(2653, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    for (let i = 0; i < 6; i++) dab(H, r() * W, r() * W, 2 + r() * 2.5, -0.5);
    for (let i = 0; i < 9; i++) { const x = r() * W, y = r() * W, a = r() * Math.PI; for (let t = 0; t < 10 + r() * 8; t += 0.6) dab(Sc, x + Math.cos(a) * t, y + Math.sin(a) * t, 0.7, 0.4); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const seam = Math.abs(wd(y - 44, 64)), ripple = seam < 4 ? Math.sin((x + seam * 0.7) * 1.1) * 0.35 * (1 - seam / 4) : 0;
      H.add(x, y, soft(x, y) * 0.5 + ripple - Math.min(1, Sc.at(x, y)) * 0.3);
    }
    return bake(H, (x, y) => {
      let c = shade([112, 114, 120], 1 + soft(x, y) * 0.14);
      c = mix(c, [86, 92, 104], smooth(-0.1, 0.3, film(x, y)) * 0.25);
      c = mix(c, [184, 186, 180], smooth(0.25, 0.45, film(x + 21, y + 9)) * 0.2);
      const s = Math.min(1, Sc.at(x, y)); if (s > 0.05) c = mix(c, [168, 170, 176], s * 0.5);
      return c;
    }, 0.7, { gloss: 0.1, cavity: 0.1 });
  };

  const MAT = {
    cb: { tex: 'capacitor_bank/enamel', P: 16 }, can: { tex: 'capacitor_bank/can', P: 16 }, por: { tex: 'capacitor_bank/porcelain', P: 16 },
    gl: { tex: 'station_battery/glass', P: 16 }, wd: { tex: 'station_battery/wood', P: 16 }, pb: { tex: 'station_battery/lead', P: 16 }, cu: { tex: 'disconnector/copper', P: 16 }, acid: { tex: 'station_battery/acid', P: 16 },
  };
  for (let k = 0; k <= 4; k++) MAT[`pl${k}`] = { tex: `station_battery/plates_${k}`, P: 16 };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'capacitor_bank/enamel' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function capBank(on) {
    const m = mk();
    for (const x of [1, 14]) m.box(`frame_${x}`, [x, 0, 2], [x + 1, 15, 14], 'cb', { split: '' });
    m.box('busbar', [1, 15, 7.4], [15, 15.6, 8.6], 'cu', { split: '' });
    for (const [j, y] of [[0, 1], [1, 8]]) {
      m.box(`shelf_${j}`, [1, y - 1, 2], [15, y, 14], 'cb', { split: '' });
      for (let i = 0; i < 3; i++) {
        const x = 2.4 + i * 4;
        m.box(`can_${j}_${i}`, [x, y, 4], [x + 3.2, y + 5.4, 12], 'can', { split: '' });
        m.prismY(`bushing_${j}_${i}`, [x + 1.6, 8], 0.6, y + 5.4, y + 6.4, 'por', { ends: ['up'] });
        // expulsion fuse from the bushing to the busbar above (top shelf only reaches it directly)
        if (j === 1) m.box(`fuse_${i}`, [x + 1.3, y + 6.4, 7.7], [x + 1.9, 15, 8.3], 'st', { split: '' });
      }
    }
    m.box('discharge_resistor', [11, 15.6, 3], [14, 16, 6], 'ci', { split: '' });
    m.box((on ? 'glow_' : '') + 'lamp_on', [7.4, 15.2, 1.6], [8.6, 16, 2.2], on ? 'red' : 'soot', { split: '' });
    return m;
  }

  function battery(k) {
    const m = mk('station_battery/wood');
    m.box('rack_base', [0, 0, 2], [16, 2, 14], 'wd', { split: '' });
    m.box('rack_rail', [0, 2, 2], [16, 3, 3], 'wd', { split: '' });
    for (const x of [1.6, 13.4]) m.box(`insulator_${x}`, [x, 2, 6], [x + 1, 3, 10], 'por', { split: '' });
    for (const [n, x0, x1] of [['w', 1, 7.4], ['e', 8.6, 15]]) {
      // plates inside first, then the jar round them, the electrolyte surface between
      for (let p = 0; p < 4; p++) {
        const z = 4.4 + p * 2;
        m.box(`plate_${n}_${p}`, [x0 + 0.8, 3.8, z], [x1 - 0.8, 11, z + 0.5], `pl${k}`, { split: '' });
      }
      const full = { tex: 'station_battery/glass', uv: [0, 0, 16, 16] };
      m.box(`jar_${n}`, [x0, 3, 3.4], [x1, 13, 12.6], 'gl', { split: '', hide: ['up'], face: { north: full, south: full, east: full, west: full } });
      m.box(`electrolyte_${n}`, [x0 + 0.1, 11.6, 3.5], [x1 - 0.1, 11.7, 12.5], 'acid', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
      m.box(`lug_${n}`, [x0 + 2, 11, 7.4], [x1 - 2, 13.6, 8.6], 'pb', { split: '' });
    }
    m.box('strap', [4, 13.6, 7.4], [12, 14.2, 8.6], 'pb', { split: '' });
    m.box('post_w', [3.4, 13, 7], [5, 14.8, 9], 'pb', { split: '' });
    m.box('post_e', [11, 13, 7], [12.6, 14.8, 9], 'pb', { split: '' });
    // hydrometer in the east cell: the float rides higher the denser the acid
    m.box('hydrometer_tube', [13.4, 9, 10.4], [14.2, 16, 11.2], 'gl', { split: '' });
    m.box('hydrometer_bulb', [13.2, 15.6, 10.2], [14.4, 16, 11.4], 'soot', { split: '' });
    const fy = 10 + k * 0.9;
    m.box('hydrometer_float', [13.6, fy, 10.6], [14, fy + 1.4, 11], 'red', { split: '' });
    return m;
  }

  const BUILDS = {
    capacitor_bank: { model: () => capBank(false) },
    capacitor_bank_on: { model: () => capBank(true) },
    station_battery: { model: () => battery(4) },
  };
  for (let k = 0; k < 4; k++) BUILDS[`station_battery_soc${k}`] = { model: () => battery(k) };

  window.STS = {
    paint, ids: Object.keys(BUILDS),
    javaOf: (id) => BUILDS[id].java || id,
    // Synchronous export for art/tools/pcart_headless.js (where PCART.realize and PCART.save are synchronous).
    exportAll(root, ids) { const out = {}; for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'grid', id, BUILDS[id].java); } return out; },
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'grid', id, BUILDS[id].java),
    preview(root) {
      let m = capBank(true);
      for (let k = 0; k <= 4; k++) m = m.merge(battery(k), 20 + k * 20, 0, 0, `b${k}_`);
      return PCART.realize(root, m, 'station_storage_preview');
    },
  };
})();
