// Double-ended ranging-drum longwall shearer, hand-authored for Blockbench (replaces the spec_visual.py
// placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/longwall_shearer.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); LWS.paint('<repo>')
//   LWS.exportAll('<repo>')
//
// 3x1x1 blocks along the face, model x -16..32, y 0..16, z 0..16; north (z 0) looks at the coal, south is the
// goaf side where the operators walk along the supports. The machine rides the armoured face conveyor: guide
// shoes on the face side, trapping shoes and the haulage sprocket housings on the goaf side, where the rack
// runs. The body is three bolted sections (two haulage end sections and the centre electrical section under a
// flameproof cover). A ranging arm at each end carries its drum on an axis along x through y 16, z 8 (the drum
// partials, which ShearerRenderer spins about that axis). Each drum is a three-start helix of vanes with
// conical picks on the vane tips and a denser ring of picks on the face end ring.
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
  const TEX_REL = PCART.ASSETS + '/textures/block/longwall_shearer';
  const T = {};
  const AY = 16, AZ = 8;   // drum axis

  // Machine paint: orange enamel on rolled plate under coal dust. Dust settles on every ledge and washes down in runs,
  // a thin film dulls the whole coat, and the paint is chipped to the steel where picks and chocks hit it.
  T.paint = () => enamel(64, 1101, [196, 108, 40], { chips: 5, dust: 16, dustCol: [34, 31, 28], dustAmt: 0.6, film: 0.1, bare: [104, 104, 102] });

  // Underframe and shoes: bare steel gone black with coal and grease, polished bright along the bottom edge where it
  // slides on the pans, scored along the slide, a few pits where coal grit has been rolled in.
  T.dark = () => {
    const W = 64, r = rng(1111), H = field(W, W), roll = streaks(r, W, W, 2, 8), fine = fbm(1112, W, W, [32, 16, 6], [1, 0.6, 0.3]);
    const dirt = fbm(1113, W, W, [16, 8, 4], [1, 0.8, 0.5]), tint = vnoise(r, W, W, 16), score = [];
    for (let i = 0; i < 9; i++) score.push([r() * W, 56 + r() * 7, 8 + r() * 24]);
    for (let i = 0; i < 12; i++) dab(H, r() * W, r() * W, 0.7 + r(), -1.1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, fine(x, y) * 0.7 + (roll(x, y) - 0.5) * 0.3);
    for (const [sx, sy, len] of score) for (let t = 0; t < len; t++) H.add(sx + t, sy, -0.5);
    const wear = (y) => smooth(55, 62, y);
    return bake(H, (x, y) => {
      let c = shade(mix([46, 46, 48], [42, 44, 50], tint(x, y)), 1 + (roll(x, y) - 0.5) * 0.14);
      c = mix(c, [24, 23, 22], Math.max(0, Math.min(0.7, dirt(x, y) * 0.9 + 0.1)));
      const w = wear(y) * (0.75 + 0.5 * roll(x, y));
      return w > 0.02 ? mix(c, [112, 114, 116], Math.min(0.9, w)) : c;
    }, 0.7, { gloss: 0.1, cavity: 0.15 });
  };

  // Hazard bands on the ends: yellow and black enamel at 45 degrees, the yellow a slightly thicker coat so its edge is
  // a tiny step, scuffed to the steel and dusted.
  T.hazard = () => {
    const W = 64, r = rng(1121), H = field(W, W), R = field(W, W), D = field(W, W), wave = fbm(1122, W, W, [32, 16], [1, 0.5]);
    const peel = fbm(1123, W, W, [3, 2], [1, 0.6]), tone = fbm(1124, W, W, [16, 8], [1, 0.5]);
    const yel = (x, y) => Math.floor(wrap(x + y, W) / 8) % 2 === 0;
    const flakes = [];
    for (let i = 0; i < 6; i++) { const cx = r() * W, cy = r() * W, s = 0.9 + r() * 1.6; flakes.push([cx, cy, s]); dab(R, cx, cy, s * 2.2, 0.5); smear(R, cx, cy + s, 4 + r() * 8, 0.6 + s * 0.4, 0.9, r); }
    const chip = chips(W, flakes, 1125);
    for (let i = 0; i < 12; i++) smear(D, r() * W, r() * W, 10 + r() * 20, 1 + r() * 2, 0.8, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.3 + peel(x, y) * 0.1 + (yel(x, y) ? 0.4 : 0) - (chip(x, y) ? 0.9 : 0));
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? [110, 110, 108] : k === 1 ? [120, 96, 84] : yel(x, y) ? shade([214, 176, 34], 1 + tone(x, y) * 0.08) : shade([32, 30, 28], 1 + tone(x, y) * 0.2);
      const rust = Math.min(1, R.at(x, y)); if (rust > 0.05) c = mix(c, [124, 76, 46], rust * 0.5);
      const d = Math.min(1, D.at(x, y)) * 0.5; if (d > 0.03) c = mix(c, [58, 54, 48], d);
      return mix(c, [58, 54, 48], 0.14);
    }, 0.8, { gloss: 0.1, cavity: 0.12 });
  };

  // Drum steel: hardfacing welded on the vanes in overlapping beads (a rippled bead every 8 px, wandering a little),
  // worn bright on the crowns where it cuts, the valleys between beads packed with coal fines.
  T.drum = () => {
    const W = 64, r = rng(1131), H = field(W, W), wander = fbm(1132, W, W, [64, 32], [1.4, 0.7]), rip = vnoise(r, W, W, 4);
    const wear = fbm(1133, W, W, [16, 8], [1, 0.6]), fines = fbm(1134, W, W, [8, 4], [1, 0.7]), fine = fbm(1135, W, W, [4, 2], [1, 0.6]);
    const beadH = (x, y) => {
      const q = wd(y + 0.5 + wander(x, y) * 1.6 - 4, 8) / 3.6;
      return Math.abs(q) < 1 ? Math.sqrt(1 - q * q) * (0.8 + 0.25 * Math.sin(x * 0.9 + rip(x, y) * 5)) * 1.4 : 0;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, beadH(x, y) + fine(x, y) * 0.3);
    return bake(H, (x, y) => {
      const b = beadH(x, y) / 1.4;
      let c = mix([80, 80, 82], [98, 100, 106], b);
      c = shade(c, 1 + fine(x, y) * 0.1);
      if (b > 0.55) c = mix(c, [150, 150, 152], smooth(0.1, 0.5, wear(x, y)) * 0.8);
      if (b < 0.3) c = mix(c, [30, 29, 28], Math.max(0, Math.min(0.85, 0.35 + fines(x, y) * 0.9)));
      return c;
    }, 0.7, { gloss: 0.15, cavity: 0.16 });
  };

  // Rubber: armoured trailing cable. A black neoprene sheath with the mould seam running down it, abraded where it has
  // been dragged along the pans, dusted with coal.
  const rubber = (seed, col, dust) => {
    const W = 64, r = rng(seed), H = field(W, W), slump = fbm(seed + 1, W, W, [32, 16], [1, 0.6]), fine = fbm(seed + 2, W, W, [4, 2], [1, 0.6]);
    const dirt = fbm(seed + 3, W, W, [16, 8], [1, 0.6]), scuff = field(W, W);
    for (let i = 0; i < 7; i++) { const x = r() * W, y = r() * W, len = 5 + r() * 12; for (let t = 0; t < len; t++) { scuff.add(x, y + t, 0.5); H.add(x, y + t, -0.12); } }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const seam = Math.max(0, 1 - Math.abs(wd(x + 0.5, W)) / 1.4);
      H.add(x, y, slump(x, y) * 0.8 + fine(x, y) * 0.15 + seam * 0.5);
    }
    return { W, H, fine, dirt, scuff, bakeIt: (extra) => bake(H, (x, y) => {
      let c = shade(col, 1 + fine(x, y) * 0.12);
      c = mix(c, dust, Math.max(0, Math.min(0.5, dirt(x, y) * 0.7 - 0.05)));
      c = mix(c, [86, 86, 88], Math.min(0.5, scuff.at(x, y) * 0.5));
      return extra ? extra(x, y, c) : c;
    }, 0.7, { gloss: 0.25, cavity: 0.15 }) };
  };
  T.cable = () => rubber(1141, [30, 30, 32], [60, 58, 54]).bakeIt();
  // Spray water hose: blue rubber over a textile braid whose diamond lay shows faintly through it, lime scale caked
  // white where it weeps.
  T.hose = () => {
    const rb = rubber(1151, [38, 70, 138], [62, 66, 80]), W = 64, lime = fbm(1155, W, W, [16, 8, 3], [1, 0.8, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) rb.H.add(x, y, Math.cos((x + y) * Math.PI / 4) * Math.cos((x - y) * Math.PI / 4) * 0.18);
    return rb.bakeIt((x, y, c) => { const l = smooth(0.55, 0.8, lime(x, y)); return l > 0 ? mix(c, [188, 186, 172], l * 0.6) : c; });
  };

  // Operator's panel on the goaf side, 64 px: a grey plate with a raised rim, a text display, run and stop buttons, arm
  // raise and lower buttons, haulage direction lever and speed knob, a key switch, label plates.
  T.panel = () => {
    const W = 64, c = canvas(W, [58, 60, 62]), n = fbm(1162, W, W, [16, 8, 3], [1, 0.6, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) c.H.add(x, y, n(x, y) * 0.5);
    c.frame(0, 0, 64, 64, 2, [88, 90, 92], 1.2);
    for (const [x, y] of [[4, 4], [59, 4], [4, 59], [59, 59]]) c.disc(x, y, 1.8, [110, 112, 114], 1.6, undefined, true);
    c.rect(5, 5, 54, 19, [18, 24, 20], -1.4);                                    // display recess
    c.frame(5, 5, 54, 19, 1, [30, 32, 34], -0.6);
    ['FACE 120 M', 'ARM L18 R21', 'HAUL 4.5'].forEach((s, i) => c.text(8, 8 + i * 5, s.slice(0, 11), 1, [100, 220, 118], 0, [120, 236, 134]));
    c.rect(6, 6, 52, 1, [150, 190, 160], 0.3);                                   // glare along the top of the glass
    const button = (x, y, col, label) => {
      c.disc(x + 4, y + 4, 5.2, [28, 28, 30], -0.8);
      c.disc(x + 4, y + 4, 4, col, 2.2, undefined, true);
      c.disc(x + 3, y + 3, 1.3, mix(col, [255, 255, 255], 0.35), 0.4);
      c.rect(x - 1, y + 10, 10, 6, [196, 194, 186], 0.3); c.text(x, y + 11, label, 1, [30, 30, 30], 0);
    };
    button(7, 27, [40, 150, 56], 'RUN');
    button(21, 27, [180, 34, 28], 'STP');
    button(35, 27, [200, 196, 188], 'UP');
    button(48, 27, [200, 196, 188], 'DN');
    c.rect(7, 47, 16, 7, [24, 24, 26], -1.0); c.rect(13, 45, 4, 12, [186, 186, 182], 1.8); c.rect(13, 45, 1, 12, [226, 226, 222], 0.6);   // direction lever on its gate
    c.disc(38, 52, 6.2, [22, 22, 24], -0.8); c.disc(38, 52, 4.8, [34, 34, 38], 2.4, undefined, true); c.line(38, 52, 38, 46.5, 1.6, [226, 226, 220], 0.4);
    for (let a = 200; a <= 340; a += 18) { const t = a * Math.PI / 180; c.disc(38 + 8.4 * Math.cos(t), 52 + 8.4 * Math.sin(t), 0.6, [214, 212, 204], 0); }
    c.disc(54, 51, 5.2, [30, 30, 32], -0.8); c.disc(54, 51, 4, [172, 142, 62], 1.8, undefined, true); c.rect(53, 49, 2, 4, [40, 36, 30], -1.2);   // key switch
    return c.bake(0.7, { gloss: 0.1 });
  };
  // Headlight lens, warm white, drawn full bright (the element glows): pressed glass stepped in rings, a dark gasket round the rim.
  T.lamp = () => {
    const W = 64, c = canvas(W, [80, 78, 72]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
      if (d > 0.9) { c.px(x, y, [74, 72, 66], d > 0.96 ? 0 : -0.4, null); continue; }
      const step = Math.floor(d * 7) / 7, hot = mix([255, 252, 232], [238, 208, 146], step), ring = (d * 7) % 1;
      c.px(x, y, mix(hot, [255, 255, 245], ring < 0.15 ? 0.5 : 0), ring < 0.15 ? 0.3 : 0, hot);
    }
    return c.bake(0.4);
  };

  const MAT = {
    pt: { tex: 'longwall_shearer/paint', P: 16 }, dk: { tex: 'longwall_shearer/dark', P: 16 },
    hz: { tex: 'longwall_shearer/hazard', P: 16 }, dr: { tex: 'longwall_shearer/drum', P: 16 },
    cb: { tex: 'longwall_shearer/cable', P: 16 }, hs: { tex: 'longwall_shearer/hose', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'longwall_shearer/paint' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // A radial bar about the drum axis at angle a (degrees, a multiple of 22.5; 0 = up, 90 = toward +z), from
  // radius r0 to r1, thickness w across, x0..x1 along. Built as an axis-aligned bar in the nearest quarter and
  // turned about x by the rest, which stays inside the -45..45 Java model range.
  function radial(m, name, x0, x1, r0, r1, w, a, mat) {
    const q = Math.round(a / 90), rest = a - q * 90, dir = ((q % 4) + 4) % 4;
    let f, t;
    if (dir === 0) { f = [x0, AY + r0, AZ - w / 2]; t = [x1, AY + r1, AZ + w / 2]; }
    else if (dir === 1) { f = [x0, AY - w / 2, AZ + r0]; t = [x1, AY + w / 2, AZ + r1]; }
    else if (dir === 2) { f = [x0, AY - r1, AZ - w / 2]; t = [x1, AY - r0, AZ + w / 2]; }
    else { f = [x0, AY - w / 2, AZ - r1]; t = [x1, AY + w / 2, AZ - r0]; }
    m.box(name, f, t, mat, { split: '', rot: rest ? { axis: 'x', angle: rest, origin: [8, AY, AZ] } : undefined });
  }

  // One drum between x0 and x1; `outer` is the end facing out along the face ('west' or 'east'), which carries
  // the end ring. Three vane starts 120 degrees apart (to the nearest 22.5) wind a quarter turn over the width.
  function drum(x0, x1, outer) {
    const m = mk('longwall_shearer/drum');
    const west = outer === 'west', inner = west ? 'east' : 'west';
    const ringA = west ? x0 : x1 - 1, ringB = west ? x0 + 1 : x1;
    const plateA = west ? x1 - 0.8 : x0, plateB = west ? x1 : x0 + 0.8;
    m.prism('end_ring', 'x', [AY, AZ], 7.2, ringA, ringB, 'dr', { split: '', ends: [outer, inner] });
    m.prism('back_plate', 'x', [AY, AZ], 6.4, plateA, plateB, 'dr', { split: '', ends: [inner] });
    m.prism('barrel', 'x', [AY, AZ], 4.6, Math.min(ringB, plateB), Math.max(ringA, plateA), 'dr', { split: '' });
    const v0 = west ? ringB : plateB, v1 = west ? plateA : ringA, n = 5, step = (v1 - v0) / n;
    const hand = west ? 1 : -1;
    for (const s of [0, 112.5, 247.5]) {
      for (let k = 0; k < n; k++) {
        const xa = v0 + k * step, xb = xa + step, a = s + hand * k * 22.5;
        radial(m, `vane_${s}_${k}`, xa, xb, 4.5, 6.8, 0.9, a, 'dr');
        const xm = (xa + xb) / 2;
        radial(m, `holder_${s}_${k}`, xm - 0.45, xm + 0.45, 6.7, 7.5, 1.1, a, 'st');
        radial(m, `pick_${s}_${k}`, xm - 0.22, xm + 0.22, 7.5, 8.5, 0.5, a, 'bright');
      }
    }
    // end ring picks, eight round the ring, splayed out of the ring alternately
    for (let k = 0; k < 8; k++) {
      const a = k * 45 + 22.5, xm = (ringA + ringB) / 2;
      radial(m, `ring_holder_${k}`, xm - 0.45, xm + 0.45, 7.1, 7.8, 1.1, a, 'st');
      radial(m, `ring_pick_${k}`, xm - 0.22, xm + 0.22, 7.8, 8.6, 0.5, a, 'bright');
    }
    return m;
  }

  // Ranging arm at one end, mirrored about x 8: hub at the drum, gear case sloping down at 45 degrees to the
  // pivot on the end section, and the ranging ram that holds it.
  function arm(m, side) {
    const X = (x) => (side === 'w' ? x : 16 - x);
    const lo = (a, b) => Math.min(X(a), X(b)), hi = (a, b) => Math.max(X(a), X(b));
    m.prism(`arm_${side}_hub`, 'x', [AY, AZ], 3.6, lo(-9.1, -7), hi(-9.1, -7), 'pt', { split: '', ends: [side === 'w' ? 'west' : 'east'] });
    m.box(`arm_${side}_case`, [lo(-10.75, 0.75), 10.5, 4.6], [hi(-10.75, 0.75), 15.5, 11.4], 'pt',
      { rot: { axis: 'z', angle: side === 'w' ? -45 : 45, origin: [X(-5), 13, 8] } });
    m.box(`arm_${side}_cover`, [lo(-9, -1), 12.4, 11.4], [hi(-9, -1), 14, 11.8], 'dk',
      { rot: { axis: 'z', angle: side === 'w' ? -45 : 45, origin: [X(-5), 13, 8] } });
    m.prism(`arm_${side}_pivot`, 'z', [X(-2), 10], 2.2, 3.4, 12.6, 'st', { split: '', ends: ['north', 'south'] });
    m.box(`arm_${side}_ram`, [lo(-7.6, -6.2), 3, 3], [hi(-7.6, -6.2), 8.2, 4.4], 'st', { split: '' });
    m.box(`arm_${side}_ram_rod`, [lo(-7.3, -6.5), 8.2, 3.3], [hi(-7.3, -6.5), 11.4, 4.1], 'bright', { split: '' });
    m.box(`arm_${side}_hose`, [lo(-4.6, -3.8), 9, 11.8], [hi(-4.6, -3.8), 12.8, 12.6], 'hs', { split: '' });
  }

  function body() {
    const m = mk();
    // underframe, face side guide shoes on the pans, goaf side trapping shoes on the rack
    m.box('underframe', [-9, 0, 1], [25, 1.5, 15], 'dk', { split: 'x' });
    for (const [a, b] of [[-8, -3], [19, 24]]) {
      m.box(`guide_shoe_${a}`, [a, 0, 0.3], [b, 2.4, 2], 'dk', { split: '' });
      m.box(`trap_shoe_${a}`, [a + 1, 0, 15.6], [b - 1, 1.6, 16], 'dk', { split: '' });
    }
    // three bolted sections; the ends get hazard bands on the outer faces
    m.box('section_w', [-9, 1.5, 2], [-1, 9, 14], 'pt', { face: { west: 'hz' } });
    m.box('section_c', [-0.6, 1.5, 2], [16.6, 10, 14], 'pt');
    m.box('section_e', [17, 1.5, 2], [25, 9, 14], 'pt', { face: { east: 'hz' } });
    for (const x of [-1, 16.6]) {
      m.box(`joint_${x}`, [x, 1.5, 1.6], [x + 0.4, 9.6, 14.4], 'pt', { split: '' });
      for (const y of [3, 5.5, 8]) for (const z of [1.2, 14.4]) {
        m.box(`joint_bolt_${x}_${y}_${z}`, [x - 0.2, y, z], [x + 0.6, y + 0.8, z + 0.4], 'st', { split: '' });
      }
    }
    // haulage units: sprocket housings on the goaf side, hydraulic motor caps
    for (const [a, b] of [[-7, -1.4], [17.4, 23]]) {
      m.box(`haulage_${a}`, [a, 0.4, 14], [b, 5.6, 15.6], 'pt', { split: '' });
      m.prism(`sprocket_cap_${a}`, 'z', [(a + b) / 2, 3], 1.4, 15.6, 16, 'dk', { split: '', ends: ['south'] });
    }
    // end section top covers and the flameproof enclosure on the centre section with its bolted lid
    for (const [a, b] of [[-8.4, -1.8], [17.8, 24.4]]) m.box(`top_cover_${a}`, [a, 9, 3], [b, 9.8, 13], 'pt', { split: '' });
    m.box('ex_box', [1, 10, 3], [15, 12.4, 13], 'pt');
    m.box('ex_lid', [1.4, 12.4, 3.4], [14.6, 13, 12.6], 'pt', { split: '' });
    for (let x = 2; x <= 14; x += 2) for (const z of [3.6, 11.8]) m.box(`lid_bolt_${x}_${z}`, [x - 0.3, 13, z], [x + 0.3, 13.3, z + 0.6], 'st', { split: '' });
    for (const x of [1.6, 13.8]) for (const z of [5.5, 8, 10.5]) m.box(`lid_bolt_e_${x}_${z}`, [x, 13, z - 0.3], [x + 0.6, 13.3, z + 0.3], 'st', { split: '' });
    // machine-mounted methane monitor on the lid, its sensor head toward the face
    m.box('ch4_monitor', [11, 13, 4], [13.6, 15, 6], 'red', { split: '' });
    m.box('ch4_head', [11.6, 13.4, 3.4], [13, 14.6, 4], 'st', { split: '' });
    // operator's panel and emergency stop on the goaf side of the centre section
    m.box('panel_box', [2.6, 3, 14], [13.4, 9, 15], 'pt', { split: '' });
    m.plate('panel_face', [2.9, 3.3, 15], [13.1, 8.7, 15.05], 'pt', 'south', 'longwall_shearer/panel', { hide: ['north'] });
    m.box('estop_base', [13.8, 6, 14], [15.4, 7.6, 14.8], 'dk', { split: '' });
    m.box('estop', [14, 6.2, 14.8], [15.2, 7.4, 15.4], 'red', { split: '' });
    // trailing cable from the clamp on the goaf side down to the cable handler, water hose to both arms
    m.box('cable_clamp', [-1.4, 10, 13], [2.4, 11.4, 15.2], 'dk', { split: '' });
    m.box('cable_down', [-0.1, 1.6, 15.2], [1.3, 11.2, 16], 'cb', { split: '' });
    m.box('hose_run', [-4.6, 9.8, 12.6], [20.6, 10.6, 13.4], 'hs', { split: 'x' });
    // headlights at both ends, under the arms, looking along the face
    for (const [a, b, d] of [[-9.6, -9, 'west'], [25, 25.6, 'east']]) {
      m.box(`lamp_body_${d}`, [a, 4.6, 9.4], [b, 7.8, 12.6], 'st', { split: '', hide: [d] });
      m.plate(`glow_lamp_${d}`, [d === 'west' ? a - 0.05 : b, 5, 9.8], [d === 'west' ? a : b + 0.05, 7.4, 12.2], 'st', d,
        'longwall_shearer/lamp', { hide: DIRS_BUT(d) });
    }
    arm(m, 'w');
    arm(m, 'e');
    return m;
  }
  function DIRS_BUT(d) { return ['north', 'south', 'east', 'west', 'up', 'down'].filter((x) => x !== d); }

  const BUILDS = {
    longwall_shearer: { model: body },
    'longwall_shearer/drum_a': { model: () => drum(-15.9, -9.1, 'west'), java: 'longwall_shearer/partial/drum_a' },
    'longwall_shearer/drum_b': { model: () => drum(25.1, 31.9, 'east'), java: 'longwall_shearer/partial/drum_b' },
  };

  window.LWS = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous so the headless runner (which swaps PCART.realize/save) can drive it
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) {
      return PCART.realize(root, body().merge(drum(-15.9, -9.1, 'west'), 0, 0, 0, 'da_').merge(drum(25.1, 31.9, 'east'), 0, 0, 0, 'db_'),
        'longwall_shearer_preview');
    },
  };
})();
