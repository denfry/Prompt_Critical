// Mine gas protection and dispatch cabinet (AGZ "Metan" type), hand-authored for Blockbench (replaces the
// spec_metallurgy.py placeholder), plus its dispatcher panel board.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/mine_dispatch_cabinet.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); MDC.paint('<repo>')
//   MDC.exportAll('<repo>')
//
// 1x2x1 blocks, model x 0..16, y 0..32, z 0..16, front to the north. A floor-standing steel cabinet on a
// plinth: the upper door carries the gas board behind glass (methane, carbon monoxide and oxygen read-outs
// over a mimic of the workings), the lower door is louvred for the power supply. The alarm beacon sits on the
// roof and the horn on the side; in the alarm model the beacon glows and the board shows the methane trip.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, grain, rivet, writePng, vnoise } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const wd = (d, n) => d - n * Math.round(d / n);
  // A round dent (v < 0) or boss with a smooth profile on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, oil or dust in a soft run that narrows and fades out.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 = bare metal, 1 = rim where the primer shows, 0 = paint.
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
  const streaks = (r, w, h, g, sx) => { const n = vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); };
  // Enamel or powder coat on rolled sheet: orange peel, faint brush or roll marks, flakes chipped to the steel with
  // rust bleeding from them, dust or coal washed down in runs, optional weld seams (a rippled bead, rust under it).
  function enamel(W, seed, base, o = {}) {
    const r = rng(seed), H = field(W, W), R = field(W, W), D = field(W, W), B = field(W, W);
    const wave = fbm(seed + 1, W, W, [32, 16], [1, 0.5]), peel = fbm(seed + 2, W, W, [3, 2], [1, 0.6]);
    const brush = streaks(r, W, W, 2, 8), tone = fbm(seed + 3, W, W, [32, 12], [1, 0.5]), rip = vnoise(r, W, W, 6);
    const flakes = [];
    for (let i = 0; i < (o.chips == null ? 4 : o.chips); i++) {
      const cx = r() * W, cy = r() * W, s = 0.9 + r() * 2;
      flakes.push([cx, cy, s]); dab(R, cx, cy, s * 2.2, 0.5); smear(R, cx, cy + s, 5 + r() * 10, 0.6 + s * 0.4, 0.9, r);
    }
    const chip = chips(W, flakes, seed + 4);
    for (let i = 0; i < (o.dust || 0); i++) smear(D, r() * W, r() * W, 10 + r() * 22, 1 + r() * 2.5, 0.8, r);
    for (const s of o.seams || []) for (let x = 0; x < W; x++) {
      for (let j = -3; j <= 3; j++) { const q = 1 - (j / 3.2) ** 2; if (q > 0) B.add(x, s + j, q * (0.75 + 0.5 * Math.sin(x * 1.1 + rip(x, 0) * 6))); }
      for (let j = 3; j < 11; j++) R.add(x, s + j, (1 - (j - 3) / 8) * Math.max(0, rip(x, 3) - 0.45) * 1.4);
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * 0.35 + peel(x, y) * 0.12 + (brush(x, y) - 0.5) * 0.08 + B.at(x, y) * 0.9 - (k ? 0.45 : 0) - (k === 2 ? 0.15 : 0));
    }
    const dcol = o.dustCol || [60, 56, 50];
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? shade(o.bare || [116, 117, 116], 1 + (brush(x, y) - 0.5) * 0.2) : k === 1 ? (o.prime || [118, 92, 82])
        : shade(base, (1 + tone(x, y) * 0.07) * (1 + peel(x, y) * 0.05));
      if (B.at(x, y) > 0.3 && !k) c = shade(c, 0.9);
      const rust = Math.min(1, R.at(x, y));
      if (rust > 0.05) c = mix(c, [124, 76, 46], rust * (k === 2 ? 0.8 : 0.5));
      const d = Math.min(1, D.at(x, y)) * (o.dustAmt == null ? 0.55 : o.dustAmt);
      if (d > 0.03) c = mix(c, dcol, d);
      return o.film ? mix(c, dcol, o.film) : c;
    }, 0.8, { gloss: o.gloss == null ? 0.12 : o.gloss, cavity: 0.12 });
  }
  // A painted canvas for fixed-UV plates: height field H, albedo A and a self-lit layer E, drawn with rects, discs,
  // rings, lines and a 3x5 font, then baked with the top-left light.
  const FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111',
    6: '111100111101111', 7: '111001001010010', 8: '111101111101111', 9: '111101111001111', A: '010101111101101', H: '101101111101101',
    M: '101111111101101', R: '110101110101101', L: '100100100100111', P: '110101110100100', E: '111100110100111', T: '111010010010010',
    N: '101111111111101', C: '111100100100111', D: '110101101101110', U: '101101101101111', F: '111100110100100', I: '111010010010111',
    S: '111100111001111', O: '111101101101111', B: '110101110101110', K: '101101110101101', G: '111100101101111', ' ': '000000000000000', '.': '000000000000010' };
  function canvas(W, base) {
    const H = field(W, W), A = img(W, W), E = new Array(W * W).fill(null);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) put(A, x, y, base);
    const c = {
      W, H, A, E,
      px(x, y, col, h, em) {
        x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= W) return;
        if (col) put(A, x, y, col); if (h) H.add(x, y, h); if (em !== undefined) E[y * W + x] = em;
      },
      rect(x, y, w, h, col, dh, em) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) c.px(x + i, y + j, col, dh, em); },
      // a raised (dh > 0) or sunken frame of thickness t whose top and left edges catch the light
      frame(x, y, w, h, t, col, dh) { c.rect(x, y, w, t, col, dh); c.rect(x, y + h - t, w, t, col, dh); c.rect(x, y, t, h, col, dh); c.rect(x + w - t, y, t, h, col, dh); },
      disc(cx, cy, r, col, dh, em, dome) {
        for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
          const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / r;
          if (q < 1) c.px(x, y, col, dome ? dh * Math.sqrt(1 - q * q) : dh, em);
        }
      },
      ring(cx, cy, r0, r1, col, dh, em) {
        for (let y = Math.floor(cy - r1 - 1); y <= cy + r1 + 1; y++) for (let x = Math.floor(cx - r1 - 1); x <= cx + r1 + 1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d >= r0 && d < r1) c.px(x, y, col, dh, em);
        }
      },
      line(x0, y0, x1, y1, wid, col, dh, em) {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
        for (let i = 0; i <= n; i++) { const t = i / n; c.disc(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, wid / 2, col, dh, em, false); }
      },
      text(x, y, str, s, col, dh, em) {
        let cx = x;
        for (const ch of str) {
          const g = FONT[ch] || FONT[' '];
          for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') c.rect(cx + i * s, y + j * s, s, s, col, dh, em);
          cx += 4 * s;
        }
      },
      bake(k, o) { return bake(H, (x, y) => get(A, x, y), k, Object.assign({ emit: (x, y) => E[wrap(y, W) * W + wrap(x, W)] }, o)); },
    };
    return c;
  }
  const TEX_REL = PCART.ASSETS + '/textures/block/mine_dispatch_cabinet';
  const T = {};

  // Cabinet enamel, light grey-blue as control gear is painted: powder coat with fine orange peel, hand-scuffed in the
  // odd place, a few chips to the steel with rust in them.
  T.enamel = () => enamel(64, 1701, [152, 162, 168], { chips: 3, dust: 4, dustCol: [96, 96, 90], dustAmt: 0.3, bare: [120, 122, 122], gloss: 0.2 });
  // Seven-segment digit, each segment a bevelled bar: at (x, y), width 6 px.
  const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abdeg', 3: 'abcdg', 4: 'bcfg', 5: 'acdfg', 6: 'acdefg', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
  function digit(c, x, y, d, on, off) {
    const s = SEG[d], seg = (k, rx, ry, w, h) => c.rect(x + rx, y + ry, w, h, s.includes(k) ? on : off, 0, s.includes(k) ? on : null);
    seg('a', 1, 0, 4, 1); seg('d', 1, 8, 4, 1); seg('g', 1, 4, 4, 1); seg('f', 0, 1, 1, 3); seg('b', 5, 1, 1, 3); seg('e', 0, 5, 1, 3); seg('c', 5, 5, 1, 3);
  }
  // Gas board 64x64 behind the glass: three read-outs (CH4 %, CO ppm, O2 %) with lamps and label plates, over a mimic of
  // a mine (shaft, roadways, faces) with sensor points. `alarm` puts the methane over the trip, lights the red lamp and
  // the sensor in the face. A soft diagonal sheen crosses the glass.
  function board(alarm) {
    const c = canvas(64, [36, 40, 44]), n = fbm(alarm ? 1712 : 1711, 64, 64, [16, 8], [1, 0.6]);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) c.H.add(x, y, n(x, y) * 0.3);
    const rows = [[alarm ? [1, 3, 2] : [0, 6, 4], [255, 70, 50]], [[0, 0, 7], [255, 170, 40]], [[2, 0, 9], [110, 240, 120]]];
    rows.forEach(([digits, col], k) => {
      const y = 4 + k * 14;
      c.rect(4, y - 2, 30, 14, [14, 12, 12], -1.2);
      digits.forEach((d, i) => digit(c, 6 + i * 8, y, d, col, mix(col, [14, 12, 12], 0.93)));
      c.rect(14, y + 8, 2, 2, col, 0, col);                                                   // decimal point
      c.disc(41, y + 5, 3, k === 0 && alarm ? [255, 60, 40] : [74, 32, 30], 1.4, k === 0 && alarm ? [255, 80, 60] : null, true);   // lamp
      c.rect(48, y + 2, 12, 6, [182, 180, 172], 0.5);                                         // label plate
      c.rect(50, y + 4, 8, 1, [60, 58, 54], 0); c.rect(50, y + 6, 5, 1, [60, 58, 54], 0);
    });
    const ln = [204, 200, 190];
    c.rect(6, 44, 2, 16, ln, 0.4); c.rect(6, 58, 52, 2, ln, 0.4); c.rect(6, 48, 44, 2, ln, 0.4);
    c.rect(48, 48, 2, 12, [220, 180, 60], 0.4); c.rect(28, 48, 2, 12, [220, 180, 60], 0.4);
    for (const [x, y] of [[16, 49], [38, 59], [49, 53]]) c.disc(x, y, 2, [110, 240, 120], 1, [110, 240, 120], true);
    c.disc(29, 55, 2, alarm ? [255, 60, 40] : [110, 240, 120], 1, alarm ? [255, 70, 50] : [110, 240, 120], true);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const t = Math.abs(x + y - 52) / 12;                                                     // glass sheen
      if (t < 1 && c.E[y * 64 + x] === null) { const i = (y * 64 + x) * 4; c.px(x, y, add([c.A.d[i], c.A.d[i + 1], c.A.d[i + 2]], 22 * (1 - t)), 0); }
    }
    return c.bake(0.6);
  }
  T.board = () => board(false);
  T.board_alarm = () => board(true);
  // Louvres of the power supply door: pressed slats at an angle, each lit on its upper face and shadowed under the lip
  // above it, over the same enamel with a little dust lying on the upper faces.
  T.louvre = () => {
    const W = 64, H = field(W, W), n = fbm(1722, W, W, [8, 4], [1, 0.6]), fine = fbm(1723, W, W, [3, 2], [1, 0.6]);
    const slat = (y) => { const v = wrap(y - 4, 8); return v; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const inside = x >= 6 && x < 58 && y >= 4;
      const v = slat(y);
      H.set(x, y, inside ? (v < 2 ? -2.6 : v < 7 ? 0.5 * (v - 2) : 0.2) + fine(x, y) * 0.1 : 0.5 + fine(x, y) * 0.1);
    }
    return bake(H, (x, y) => {
      const inside = x >= 6 && x < 58 && y >= 4, v = slat(y);
      if (inside && v < 2) return [58, 62, 64];
      const c = shade([152, 162, 168], 1 + n(x, y) * 0.06);
      return inside && v >= 5 ? mix(c, [120, 116, 104], 0.15 + 0.2 * Math.max(0, n(x, y))) : c;
    }, 0.8, { gloss: 0.15, cavity: 0.1 });
  };
  // Beacon lens, red moulded glass with vertical flutes; dark when quiet, bright when the alarm is on (drawn bright:
  // the alarm element glows). Eight flutes round the tile, each a lit cylinder.
  const flute = (on) => () => {
    const W = 64, H = field(W, W), n = fbm(on ? 1731 : 1741, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.sin((wrap(x, 8) + 0.5) / 8 * Math.PI) * 1.8 + n(x, y) * 0.1);
    return bake(H, (x, y) => on ? shade(mix([214, 44, 30], [255, 110, 84], n(x, y) + 0.5), 1) : shade([98, 28, 24], 1 + n(x, y) * 0.1),
      on ? 0.35 : 0.5, { gloss: on ? 0.4 : 0.35, cavity: 0.04, emit: on ? (x, y) => { const f = Math.sin((wrap(x, 8) + 0.5) / 8 * Math.PI); return mix([200, 40, 28], [255, 130, 100], f * f); } : undefined });
  };
  T.lens = flute(true);
  T.lens_off = flute(false);

  const MAT = {
    en: { tex: 'mine_dispatch_cabinet/enamel', P: 16 }, lv: { tex: 'mine_dispatch_cabinet/louvre', P: 16 },
    lens: { tex: 'mine_dispatch_cabinet/lens', P: 16 }, loff: { tex: 'mine_dispatch_cabinet/lens_off', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'mine_dispatch_cabinet/enamel' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function cabinet(alarm) {
    const m = mk();
    m.box('plinth', [0.4, 0, 2.4], [15.6, 1.2, 15.6], 'ci', { split: '' });
    m.box('body', [0, 1.2, 2], [16, 30, 16], 'en');
    m.box('roof', [-0.3, 30, 1.7], [16.3, 30.6, 16.3], 'en', { split: '' });
    // upper door with the gas board behind glass, hinges and the cylinder lock
    m.box('door_upper', [0.6, 15, 1.4], [15.4, 29.4, 2], 'en', { split: '' });
    m.plate('board', [2, 16.4, 1.3], [14, 28.4, 1.4], 'en', 'north', alarm ? 'mine_dispatch_cabinet/board_alarm' : 'mine_dispatch_cabinet/board', { hide: ['south'] });
    for (const [n, a, b, c, d] of [['t', 1.6, 28.4, 14.4, 28.8], ['b', 1.6, 16, 14.4, 16.4]]) m.box(`bezel_${n}`, [a, b, 1.1], [c, d, 1.4], 'ci', { split: '' });
    for (const [n, a, c] of [['l', 1.6, 2], ['r', 14, 14.4]]) m.box(`bezel_${n}`, [a, 16.4, 1.1], [c, 28.4, 1.4], 'ci', { split: '' });
    // lower door, louvred, with a handle and a lock
    m.box('door_lower', [0.6, 1.8, 1.4], [15.4, 14.4, 2], 'lv', { split: '', face: { north: { tex: 'mine_dispatch_cabinet/louvre', uv: [0, 0, 16, 16] } } });
    m.box('handle', [13, 6, 0.6], [13.8, 10.4, 1.4], 'bright', { split: '' });
    m.box('lock_upper', [13, 21.6, 0.9], [13.8, 22.4, 1.4], 'br', { split: '' });
    for (const y of [3, 12, 17, 27]) m.box(`hinge_${y}`, [0.2, y, 1.2], [0.8, y + 1.4, 2], 'st', { split: '' });
    // cable glands along the bottom of the east side
    for (const z of [5, 8, 11]) m.prism(`gland_${z}`, 'x', [3.4, z], 0.8, 16, 16.8, 'br', { split: '', ends: ['east'] });
    // horn on the west side, a short trumpet facing front
    m.box('horn_body', [-1.6, 24, 6], [0, 26.4, 9], 'en', { split: '' });
    m.prism('horn_bell', 'z', [-0.8, 25.2], 1.6, 3.6, 6, 'en', { split: '', ends: ['north'] });
    // beacon on the roof: base, red lens in a guard
    m.prismY('beacon_base', [8, 9], 1.8, 30.6, 31.2, 'st', { ends: ['up'] });
    m.prismY(alarm ? 'glow_beacon' : 'beacon', [8, 9], 1.4, 31.2, 33.6, alarm ? 'lens' : 'loff', { ends: ['up'] });
    for (const [dx, dz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]]) {
      m.box(`beacon_guard_${dx}_${dz}`, [8 + dx - 0.15, 31.2, 9 + dz - 0.15], [8 + dx + 0.15, 33.8, 9 + dz + 0.15], 'st', { split: '' });
    }
    return m;
  }



  const BUILDS = {
    mine_dispatch_cabinet: { model: () => cabinet(false) },
    mine_dispatch_cabinet_alarm: { model: () => cabinet(true) },
  };

  window.MDC = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous so the headless runner (which swaps PCART.realize/save) can drive it
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) { return PCART.realize(root, cabinet(false).merge(cabinet(true), 20, 0, 0, 'a_'), 'mine_dispatch_cabinet_preview'); },
  };
})();
