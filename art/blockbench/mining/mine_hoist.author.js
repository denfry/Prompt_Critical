// Single-drum mine winder, hand-authored for Blockbench (replaces the spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/mine_hoist.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); HST.paint('<repo>'); HST.paintGui('<repo>')
//   HST.exportAll('<repo>')
//
// 3x2x3 blocks, model x -16..32, y -16..16, z -16..32, the driver's side to the north. The drum turns about x
// on the line y 0, z 8 (HoistRenderer pivots there); the Create shaft comes in at the east bearing, x 32. The
// drum is 28 units across the barrel (1.75 m; the simulated Ts-2.5 drum is 2.5 m, which does not fit two
// blocks of height), with bright brake paths at both ends gripped by timber-lined post brakes front and back.
// The posts stand on a cross shaft driven by a weight-loaded brake engine: the weight sets the brake, the
// cylinder lifts it off. On the driver's side: the vertical depth indicator with its travelling cursor (a
// partial moved by the renderer from the cage depth), the signal hammer and bell, and the driver's stand with
// the controller and brake levers and the speed indicator.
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
  const TEX_REL = PCART.ASSETS + '/textures/block/mine_hoist';
  const T = {};
  const AY = 0, AZ = 8;          // drum axis
  const RD = 14, RB = 15;        // barrel and brake-path radius
  const X0 = -10, X1 = 26;       // barrel ends; brake paths -12..-10 and 26..28
  const SCALE = [-10, 12];       // depth indicator scale, y bottom..top (the cursor travels down from the top)

  // Turned drum barrel with the rope grooves round it (constant x = constant u): a lathe-cut groove every 4 px with fine
  // tool marks along it, steel darkened by oil and grease that has collected in the grooves, a little rust bloom.
  T.drum = () => {
    const W = 64, H = field(W, W), r = rng(701), tool = streaks(r, W, W, 2, 4), oil = fbm(702, W, W, [16, 8, 4], [1, 0.7, 0.4]), rust = fbm(707, W, W, [8, 4], [1, 0.7]);
    const g = (x) => { const u = wrap(x, 4); return u === 0 ? -1.4 : u === 1 || u === 3 ? -0.5 : 0; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, g(x) + (tool(x, y) - 0.5) * 0.3);
    return bake(H, (x, y) => {
      let c = shade([140, 142, 144], 1 + (tool(x, y) - 0.5) * 0.12);
      if (g(x) < -1) c = mix(c, [44, 38, 28], 0.55 + 0.3 * oil(x, y));
      c = mix(c, [40, 34, 26], Math.max(0, Math.min(0.4, oil(x, y) * 0.7)));
      return rust(x, y) > 0.45 ? mix(c, [122, 74, 44], 0.35) : c;
    }, 0.7, { gloss: 0.15, cavity: 0.12 });
  };
  // Rope in turns on the drum: each turn 4 px wide (3 px of rope and a 1 px dark seat), six strands laid diagonally with
  // a lay every 8 px along it, galvanised wire dulled and greased.
  T.rope = () => {
    const W = 64, H = field(W, W), grease = fbm(711, W, W, [16, 8, 4], [1, 0.7, 0.4]), fine = fbm(712, W, W, [3, 2], [1, 0.6]);
    const strand = (x, y) => { const u = wrap(x, 4); if (u === 3) return -1; const ph = (wrap(y + u * 2, 8) + 0.5) / 8; return Math.sin(ph * Math.PI) * (0.7 + 0.3 * Math.sin((u + 0.5) / 3 * Math.PI)); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, strand(x, y) * 1.6 + fine(x, y) * 0.2);
    return bake(H, (x, y) => {
      const s = strand(x, y);
      if (s < 0) return [44, 40, 34];
      let c = shade([166, 164, 156], 0.8 + s * 0.3 + fine(x, y) * 0.1);
      return mix(c, [70, 56, 34], Math.max(0.12, Math.min(0.5, 0.2 + grease(x, y) * 0.8)));
    }, 0.65, { gloss: 0.25, cavity: 0.2 });
  };
  // Drum end, 64 px, painted red oxide: bright ground edge of the brake path, a ring of sixteen bolts with rust below
  // them, the boss and key.
  T.drum_end = () => {
    const W = 64, c = canvas(W, [112, 46, 32]), n = fbm(703, W, W, [16, 8, 4], [1, 0.6, 0.4]), rn = fbm(713, W, W, [8, 4], [1, 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, d = Math.hypot(dx, dy) / 32;
      c.H.add(x, y, n(x, y) * 0.5);
      let col = shade([112, 46, 32], 1 + n(x, y) * 0.1), dh = 0;
      if (d > 0.93) { col = shade([176, 178, 180], 1 + n(x, y) * 0.06); dh = 1.2; }
      else if (d > 0.88) { col = [70, 30, 22]; dh = -1.4; }
      else if (d < 0.22) { col = shade([62, 64, 66], 1 + n(x, y) * 0.1); dh = 1.2; }
      else if (d < 0.27) { col = [40, 20, 16]; dh = -1.2; }
      c.px(x, y, col, dh);
    }
    for (let k = 0; k < 16; k++) {
      const b = k * Math.PI / 8, bx = 32 + 24.4 * Math.cos(b), by = 32 + 24.4 * Math.sin(b);
      for (let t = 0; t < 7; t++) for (let j = -1; j <= 1; j++) { const i = (Math.round(by + 2 + t) * W + Math.round(bx + j)); if (i >= 0 && i < W * W && rn(bx, t) > 0.3) c.px(bx + j, by + 2 + t, mix([112, 46, 32], [120, 66, 36], 0.5 * (1 - t / 7)), 0); }
      c.disc(bx, by, 2.4, [150, 152, 150], 1.6, undefined, true);
    }
    c.rect(31, 28, 22, 8, [30, 30, 30], -1.2);                                   // keyway
    return c.bake(0.7, { gloss: 0.1 });
  };
  // Speed indicator, 64 px, 0..12 m/s on 270 degrees, red from the 10 m/s ceiling; the needle at rest. Cream enamel dial
  // in a black bezel with a glass over it that throws one soft reflection.
  T.speed_dial = () => {
    const W = 64, c = canvas(W, [226, 220, 202]), C = 32, n = fbm(704, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
      c.H.add(x, y, n(x, y) * 0.2);
      if (d > 29.2) c.px(x, y, shade([60, 62, 64], 1 + n(x, y) * 0.1), 1.5 + (d < 31 ? 0.6 : 0));
      else if (d > 27.2) c.px(x, y, [30, 30, 30], 0.5);
      else c.px(x, y, shade([228, 222, 204], 1 + n(x, y) * 0.04), 0);
    }
    const ray = (k, nn, r0, r1, col, w) => {
      const a = (225 - k * 270 / nn) * Math.PI / 180;
      c.line(C + r0 * Math.cos(a), C - r0 * Math.sin(a), C + r1 * Math.cos(a), C - r1 * Math.sin(a), w, col, 0);
    };
    for (let k = 0; k <= 24; k++) ray(k, 24, k % 2 ? 24 : 21, 25.8, [40, 38, 36], k % 2 ? 0.9 : 1.6);
    for (let k = 20; k <= 24; k += 0.5) ray(k, 24, 23, 25.8, [196, 34, 28], 1.2);
    for (let k = 0; k <= 12; k += 2) { const a = (225 - k * 270 / 12) * Math.PI / 180; c.text(Math.round(C + 16.5 * Math.cos(a)) - (k >= 10 ? 4 : 1), Math.round(C - 16.5 * Math.sin(a)) - 2, String(k), 1, [40, 38, 36], 0); }
    c.text(23, 40, 'M S', 1, [60, 58, 54], 0);
    ray(0, 24, 0, 20, [30, 28, 26], 1.6); ray(0, 24, -5, 0, [30, 28, 26], 2.4);   // needle with its counterweight tail
    c.disc(C, C, 2.6, [30, 28, 26], 1.2, undefined, true);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {                      // reflection of a window across the glass
      const t = Math.abs(x + y * 0.9 - 40) / 7;
      if (t < 1 && Math.hypot(x - C, y - C) < 27) { const i = (y * W + x) * 4; c.px(x, y, mix([c.A.d[i], c.A.d[i + 1], c.A.d[i + 2]], [255, 255, 255], 0.16 * (1 - t)), 0); }
    }
    return c.bake(0.6, { gloss: 0.1 });
  };
  // Atlas (128 px, every rect twice its old size): depth scale of the indicator (enamel, landings marked by the driver
  // in chalk), the maker's plate, and the bell.
  const A = { scale: [0, 0, 16, 88], plate: [16, 0, 40, 16], bell: [16, 16, 16, 16] };
  T.fittings = () => {
    const W = 128, c = canvas(W, [44, 72, 56]), n = fbm(706, W, W, [16, 8, 3], [1, 0.6, 0.4]), br = fbm(708, W, W, [8, 4], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) c.H.add(x, y, n(x, y) * 0.4);
    // depth scale: cream enamel strip 16 x 88 with a dark frame, graduations every 8 px (long every 40), the red travel strip
    for (let y = 0; y < 88; y++) for (let x = 0; x < 16; x++) {
      let col = shade([222, 216, 196], 1 + n(x, y) * 0.05), dh = 0;
      if (x < 2 || x > 13) { col = [60, 58, 54]; dh = 0.8; }
      else if (x >= 2 && x <= 7 && y % 8 === 2) col = [40, 38, 36];
      else if (x >= 2 && x <= 11 && y % 40 === 2) col = [40, 38, 36];
      else if (x >= 12 && x <= 13 && y > 5 && y < 82) col = [150, 40, 30];
      c.px(x, y, col, dh);
    }
    for (const y of [24, 54]) { c.rect(4, y, 10, 2, [244, 244, 240], 0.2); c.rect(5, y + 2, 5, 1, [236, 236, 232], 0.1); }   // chalk marks
    // maker's plate 40 x 16: cast brass, raised rim, rows of stamped lettering
    for (let y = 0; y < 16; y++) for (let x = 16; x < 56; x++) {
      let col = shade([178, 142, 76], 1 + br(x, y) * 0.12), dh = 0;
      if (y < 2 || x < 18) { col = [212, 176, 104]; dh = 0.9; } else if (y > 13 || x > 53) { col = [122, 94, 48]; dh = 0.9; }
      c.px(x, y, col, dh);
    }
    c.text(20, 3, 'KOPE', 1, [96, 70, 34], -0.5); c.text(36, 3, 'TS2', 1, [96, 70, 34], -0.5); c.text(20, 9, 'NO 2194', 1, [96, 70, 34], -0.5);
    for (const [x, y] of [[18, 7], [53, 7]]) c.disc(x, y, 1.1, [214, 180, 108], 0.8, undefined, true);
    // bell 16 x 16: bronze dome, lit from the top left, dark at the rim
    for (let y = 16; y < 32; y++) for (let x = 16; x < 32; x++) {
      const d = Math.hypot(x + 0.5 - 24, y + 0.5 - 24) / 8;
      if (d < 1) c.px(x, y, mix(shade([190, 150, 80], 1 + br(x, y) * 0.1), [96, 70, 36], Math.max(0, d - 0.6)), Math.sqrt(1 - d * d) * 3);
      else c.px(x, y, [58, 50, 36], 0);
    }
    return c.bake(0.7, { gloss: 0.3 });
  };

  const MAT = {
    drum: { tex: 'mine_hoist/drum', P: 16 }, rope: { tex: 'mine_hoist/rope', P: 16 },
  };
  const ATLAS = { h: { tex: 'mine_hoist/fittings', size: 128, rects: A } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, ATLAS), { particle: particle || 'material/paint_green' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // ------------------------------------------------------------------ frame
  // Cast-iron A pedestal with the main bearing on the drum axis, a gunmetal cap and an oil cup.
  function pedestal(m, n, x0, x1) {
    m.box(`${n}_sole`, [x0 - 0.5, -15, AZ - 7], [x1 + 0.5, -14, AZ + 7], 'green', { hide: ['down'] });
    m.box(`${n}_body`, [x0, -14, AZ - 6], [x1, -8, AZ + 6], 'green');
    m.box(`${n}_neck`, [x0, -8, AZ - 4.5], [x1, -3, AZ + 4.5], 'green');
    m.box(`${n}_housing`, [x0, -3, AZ - 4], [x1, 2.5, AZ + 4], 'green', { split: '' });
    m.box(`${n}_cap`, [x0 + 0.3, 2.5, AZ - 3.5], [x1 - 0.3, 3.6, AZ + 3.5], 'gm', { split: '' });
    for (const z of [AZ - 3, AZ + 2.4]) m.box(`${n}_capbolt_${z}`, [x0 + 1, 3.6, z], [x0 + 1.6, 4.2, z + 0.6], 'st', { split: '' });
    m.box(`${n}_oilcup`, [(x0 + x1) / 2 - 0.6, 3.6, AZ - 0.6], [(x0 + x1) / 2 + 0.6, 5.2, AZ + 0.6], 'br', { split: '' });
    for (const z of [AZ - 6.5, AZ + 5.9]) for (const x of [x0, x1 - 0.6]) m.box(`${n}_hd_${x}_${z}`, [x, -14, z], [x + 0.6, -13.4, z + 0.6], 'st', { split: '' });
  }

  // Post brake at one brake path: timber shoe in three segments round the path, the post behind it, front (s=-1)
  // or back (s=1).
  function postBrake(m, n, x0, x1, s) {
    const zc = AZ + s * (RB + 0.5);
    for (const a of [0, 22.5, -22.5]) {
      m.box(`${n}_shoe_${a}`, [x0, AY - 3, zc - 0.5], [x1, AY + 3, zc + 0.5], 'wood',
        { split: '', rot: a ? { axis: 'x', angle: a, origin: [8, AY, AZ] } : undefined });
    }
    const zp = AZ + s * (RB + 2.2);
    m.box(`${n}_post`, [x0, -14, zp - 1], [x1, 8, zp + 1], 'green', { split: '' });
    m.box(`${n}_holder`, [x0 + 0.2, -3, Math.min(zc, zp) - 0.2], [x1 - 0.2, 3, Math.max(zc, zp) + 0.2], 'green', { split: '' });
    m.box(`${n}_pivot`, [x0 - 0.5, -15, zp - 1.5], [x1 + 0.5, -12.5, zp + 1.5], 'ci', { split: '' });
  }

  function hoist() {
    const m = mk();
    // stone foundation; the drum sits in its pit between the pedestals
    m.box('found_w', [-16, -16, -16], [-12, -15, 32], 'ashlar', { hide: ['down'] });
    m.box('found_e', [28, -16, -16], [32, -15, 32], 'ashlar', { hide: ['down'] });
    m.box('found_n', [-12, -16, -16], [28, -15, -8], 'ashlar', { hide: ['down'] });
    m.box('found_s', [-12, -16, 24], [28, -15, 32], 'ashlar', { hide: ['down'] });
    m.box('pit', [-12, -16, -8], [28, -15.6, 24], 'soot', { hide: ['down'] });
    m.box('floor_plate', [-16, -15, -16], [32, -14.6, -10.5], 'chequer', { hide: ['down'] });
    pedestal(m, 'bearing_w', -16, -12.5);
    pedestal(m, 'bearing_e', 28.5, 32);
    // post brakes, front and back of both paths, on a cross shaft along the front
    postBrake(m, 'brake_wn', -12, -10, -1);
    postBrake(m, 'brake_ws', -12, -10, 1);
    postBrake(m, 'brake_en', 26, 28, -1);
    postBrake(m, 'brake_es', 26, 28, 1);
    // the front posts sit on the brake cross shaft, which the brake engine turns through a crank at its west end
    m.prism('brake_shaft', 'x', [-13.6, AZ - RB - 2.2], 0.8, -14.4, 29, 'st', { split: '' });
    m.box('brake_crank', [-14.2, -13.6, -9.6], [-13.4, -5, -8.8], 'st', { split: '' });
    // weight-loaded brake engine at the west of the stand: the weight on the lever sets the brake, the cylinder
    // under the lever lifts it off
    m.box('brake_cyl_foot', [-16, -14.6, -14.6], [-11.6, -13.4, -10.4], 'ci', { split: '' });
    m.prismY('brake_cyl', [-13.8, -12.5], 1.8, -13.4, -7.2, 'ci', { ends: ['up'] });
    m.box('brake_piston_rod', [-14.1, -7.2, -12.8], [-13.5, -5.4, -12.2], 'bright', { split: '' });
    m.box('brake_lever', [-14.3, -5.4, -16], [-13.3, -4.4, -8.6], 'st', { split: '' });
    m.box('brake_weight', [-15.6, -9.6, -16], [-12, -6.4, -14.2], 'ci', { split: '' });
    m.box('brake_weight_hook', [-14.1, -6.4, -15.4], [-13.5, -5.4, -14.8], 'st', { split: '' });

    // depth indicator: cast column with the enamel scale behind glass, the screw in a slot beside it
    m.box('ind_base', [-7, -14.6, -16], [1, -13, -11], 'green', { split: '' });
    m.box('ind_column', [-6, -13, -15.4], [0, 13, -11.5], 'green', { split: '' });
    m.decal('ind_scale', [-5, SCALE[0] - 0.5, -15.5], [-1, SCALE[1] + 0.5, -15.4], 'ci', 'north', 'h.scale', { hide: ['south'] });
    m.box('ind_screw', [-0.9, SCALE[0], -15.9], [-0.4, SCALE[1], -15.4], 'bright', { split: '' });
    m.box('ind_cap', [-6.6, 13, -16], [0.6, 14, -11], 'green', { split: '' });
    m.decal('nameplate', [-5.5, -12.5, -15.5], [-0.5, -10.5, -15.4], 'ci', 'north', 'h.plate', { hide: ['south'] });
    // signal hammer and bell on a bracket over the indicator: the onsetter's knocks come up the shaft as rings
    m.box('bell_bracket', [-3.4, 14, -14], [-2.6, 16, -13.2], 'st', { split: '' });
    m.prism('bell', 'z', [-3, 15.2], 1.4, -15.6, -14.2, 'br', { split: '', ends: ['north'] });
    m.box('bell_hammer_arm', [-1.6, 13.8, -15.4], [0.2, 14.3, -14.9], 'st', { split: '' });
    m.box('bell_hammer', [-1.8, 14.3, -15.5], [-1.1, 15.2, -14.8], 'ci', { split: '' });

    // driver's stand: desk with the controller lever (left) and the brake lever (right) on quadrants
    m.box('stand', [8, -14.6, -15], [24, -6, -11], 'green');
    m.box('stand_top', [7.6, -6, -15.4], [24.4, -5.2, -10.6], 'ci', { split: '' });
    m.plate('speed_dial', [13.5, -12, -15.2], [18.5, -7, -15], 'ci', 'north', 'mine_hoist/speed_dial', { hide: ['south'] });
    for (const [n, x, col] of [['controller', 10, 'red'], ['brake', 21, 'st']]) {
      m.box(`${n}_quadrant`, [x - 1.2, -5.2, -14.4], [x + 1.2, -4.4, -11.6], 'ci', { split: '' });
      m.box(`${n}_lever`, [x - 0.3, -4.4, -13.3], [x + 0.3, 4, -12.7], 'bright', { split: '' });
      m.box(`${n}_grip`, [x - 0.5, 4, -13.5], [x + 0.5, 5.6, -12.5], col, { split: '' });
    }
    m.box('stand_rail', [8, -2, -16], [24, -1.4, -15.4], 'bright', { split: '' });
    for (const x of [8, 23.4]) m.box(`stand_rail_post_${x}`, [x, -5.2, -16], [x + 0.6, -1.4, -15.4], 'bright', { split: '' });
    return m;
  }

  // The drum, turned by HoistRenderer about (y 0, z 8).
  function drum() {
    const m = mk('mine_hoist/drum');
    m.prism('barrel', 'x', [AY, AZ], RD, X0, X1, 'drum');
    m.prism('rope', 'x', [AY, AZ], RD + 0.6, X0 + 0.5, 9, 'rope');
    m.disc('end_w', 'x', [AY, AZ], RB, -12, X0, 'bright', 'mine_hoist/drum_end', 'west');
    m.disc('end_e', 'x', [AY, AZ], RB, X1, 28, 'bright', 'mine_hoist/drum_end', 'east');
    // inner faces of the flanges, seen as a ring over the barrel
    m.disc('flange_w', 'x', [AY, AZ], RB, X0 - 0.5, X0, 'bright', 'mine_hoist/drum_end', 'east');
    m.disc('flange_e', 'x', [AY, AZ], RB, X1, X1 + 0.5, 'bright', 'mine_hoist/drum_end', 'west');
    m.prism('shaft', 'x', [AY, AZ], 1.6, -16, 32, 'bright', { split: '' });
    for (const x of [-12.6, 28]) m.prism(`boss_${x}`, 'x', [AY, AZ], 2.6, x, x + 0.6, 'ci', { split: '', ends: ['east', 'west'] });
    return m;
  }

  // Indicator cursor at the top of its travel; HoistRenderer lowers it by depth / shaft depth over the scale.
  function cursor() {
    const m = mk('material/brass');
    m.box('cursor', [-5.6, SCALE[1] - 0.4, -15.9], [-0.2, SCALE[1] + 0.4, -15.55], 'br', { split: '' });
    m.box('cursor_tip', [-6.2, SCALE[1] - 0.2, -15.85], [-5.6, SCALE[1] + 0.2, -15.6], 'red', { split: '' });
    return m;
  }

  // ------------------------------------------------------------------ panel
  // Local panel background for HoistScreen: a dark green winding-engine board, brass beading, the slot of the
  // depth column at the left, a brass ring behind the speed dial. Keep in step with HoistScreen.
  const GUI = { W: 256, H: 224, colX: 10, colY: 26, colW: 26, colH: 180, dials: [[76, 58, 32], [144, 58, 24]], landX: 180 };
  function guiHoist() {
    const { W, H } = GUI, im = img(W, H), r = rng(711);
    grain(im, [38, 62, 48], 712, 3, 5, 12);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d < 4) put(im, x, y, add([170, 134, 70], (d === 0 ? -50 : d === 1 ? 30 : d === 3 ? -30 : 0) + (r() - 0.5) * 8));
    }
    // the slot of the depth column: shadow inside, light edge below and right
    const { colX, colY, colW, colH } = GUI;
    for (let y = colY - 2; y < colY + colH + 2; y++) for (let x = colX - 2; x < colX + colW + 2; x++) {
      const inside = x >= colX && x < colX + colW && y >= colY && y < colY + colH;
      if (!inside) put(im, x, y, x < colX || y < colY ? [18, 30, 22] : [70, 100, 82]);
    }
    // brass rings behind the speed indicator and the wattmeter
    for (const [cx, cy, r0] of GUI.dials) {
      const r1 = r0 + 3;
      for (let y = cy - r1 - 2; y <= cy + r1 + 2; y++) for (let x = cx - r1 - 2; x <= cx + r1 + 2; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d >= r0 && d <= r1) put(im, x, y, add([176, 140, 74], (y < cy ? 24 : -24) * (d - r0) / 3 + (r() - 0.5) * 8));
        else if (d > r1 && d <= r1 + 1.5) put(im, x + 1, y + 1, [16, 26, 20]);
      }
    }
    // a recessed board for the landing buttons, and a shelf under the control buttons
    for (let y = 22; y < H - 14; y++) for (let x = GUI.landX - 4; x < W - 4; x++) {
      put(im, x, y, add([30, 50, 38], x === GUI.landX - 4 || y === 22 ? -12 : (r() - 0.5) * 4));
    }
    for (let y = 196; y < H - 4; y++) for (let x = 40; x < GUI.landX - 6; x++) put(im, x, y, add([28, 44, 34], (y === 196 ? 20 : 0) + (r() - 0.5) * 4));
    return im;
  }

  function paintGui(root) {
    writePng(guiHoist(), path.join(root, PCART.ASSETS, 'textures/gui/panel/mine_hoist.png'));
    return 1;
  }

  const BUILDS = {
    mine_hoist: { model: hoist },
    'mine_hoist/drum': { model: drum, java: 'mine_hoist/partial/drum' },
    'mine_hoist/cursor': { model: cursor, java: 'mine_hoist/partial/cursor' },
  };

  window.HST = {
    paint,
    paintGui,
    GUI,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous so the headless runner (which swaps PCART.realize/save) can drive it
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) {
      return PCART.realize(root, hoist().merge(drum(), 0, 0, 0, 'drum_').merge(cursor(), 0, 0, 0, 'cur_'), 'mine_hoist_preview');
    },
  };
})();
