// Main mine fan, hand-authored for Blockbench (replaces the spec_metallurgy.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/main_mine_fan.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); MFN.paint('<repo>')
//   MFN.exportAll('<repo>')
//
// 3x3x3 blocks, model -16..32 on every axis, the inlet to the north. Mine air comes up the fan drift into the
// bellmouth, through the guard and the impeller (a partial turned by MineClient about z through x 8, y 8),
// and turns up into the evase diffuser on top, which slows it and gives back pressure. Behind the casing sits
// the reduction gearbox; the Create shaft comes into it at the back, z 32, on the fan axis. A starter box with
// the run lamp stands at the east side. The fan is a small axial unit, about 1.6 m across the impeller, which
// suits the simulated curve (h0 1200 Pa, Q0 12 m3/s at 300 rpm).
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
  const TEX_REL = PCART.ASSETS + '/textures/block/main_mine_fan';
  const T = {};
  const C = [8, 8];              // fan axis (x, y)
  const R = 14;                  // casing radius

  // Fan casing: rolled sheet painted grey-green, the plates welded at the seams (a rippled bead every 32 px, rust
  // bleeding below it), chipped here and there, a dust film from the mine air.
  T.casing = () => enamel(64, 901, [98, 106, 98], { chips: 3, seams: [0, 32], dust: 6, dustCol: [70, 66, 58], dustAmt: 0.4, film: 0.05, bare: [112, 112, 108] });

  // Guard over the inlet, 128 px, seen face on: concentric rings and four spokes of round bar welded at the crossings,
  // black-painted, clear between. Each rod is a lit cylinder.
  T.guard = () => {
    const W = 128, H = field(W, W), M = new Uint8Array(W * W), rod = 2.4;
    const prof = (dd) => (Math.abs(dd) < rod ? Math.sqrt(1 - (dd / rod) ** 2) : -1);
    const wear = fbm(912, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 64, dy = y + 0.5 - 64, d = Math.hypot(dx, dy);
      if (d > 63) continue;
      let h = -1;
      if (d > 60.5) h = Math.max(h, 1 - Math.abs(d - 61.7) / 3.2);
      else for (const rr of [14, 28, 42, 56]) h = Math.max(h, prof(d - rr));
      h = Math.max(h, prof(dx), prof(dy));
      if (h > 0) { M[y * W + x] = 1; H.set(x, y, h * 2.2); }
    }
    dab(H, 64, 64, 5, 1.2);
    const im = bake(H, (x, y) => {
      let c = shade([62, 64, 66], 1 + wear(x, y) * 0.12);
      if (wear(x, y) > 0.38) c = mix(c, [118, 70, 46], 0.4);
      return c;
    }, 0.45, { gloss: 0.2, cavity: 0.05 });
    for (let i = 0; i < W * W; i++) if (!M[i] && !(Math.hypot(i % W + 0.5 - 64, ((i / W) | 0) + 0.5 - 64) < 5)) im.d[i * 4 + 3] = 0;
    return im;
  };
  // Impeller blade: cast aluminium, the sand-cast skin fine and pale, a parting line down the middle, darker toward the
  // root (bottom) where oil mist collects, the leading edge (left) a ground, bright bevel.
  T.blade = () => {
    const W = 64, H = field(W, W), tooth = fbm(922, W, W, [4, 2], [1, 0.7]), pit = rng(923), wave = fbm(924, W, W, [32, 16], [1, 0.6]), oil = fbm(925, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, tooth(x, y) * 0.5 + wave(x, y) * 0.5 + (x < 8 ? -(8 - x) * 0.12 : 0) + (Math.abs(y - 31.5) < 0.8 ? 0.35 : 0));
    for (let i = 0; i < 6; i++) dab(H, pit() * W, pit() * W, 0.9 + pit() * 0.8, -1);
    return bake(H, (x, y) => {
      let c = shade([156, 160, 162], 1 - (y / W) * 0.28 + tooth(x, y) * 0.06);
      c = mix(c, [76, 62, 46], Math.max(0, Math.min(0.5, (oil(x, y) - 0.1) * 0.8 + (y / W - 0.6) * 0.6)));
      return x < 8 ? mix(c, [214, 218, 220], (1 - x / 8) * 0.5) : c;
    }, 0.6, { gloss: 0.3, cavity: 0.12 });
  };
  // Nose cone of the hub, seen face on, 64 px: spun steel painted red lead, the turning marks faint concentric rings,
  // a domed centre screw, paint worn through at the rim.
  T.nose = () => {
    const W = 64, H = field(W, W), n = fbm(932, W, W, [16, 8, 4], [1, 0.6, 0.3]), rim = fbm(933, W, W, [8, 4], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
      H.set(x, y, Math.sqrt(Math.max(0, 1 - d * d)) * 6 + Math.sin(d * 90) * 0.1 + n(x, y) * 0.2);
    }
    dab(H, 32, 32, 3.2, 1.6);
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
      let c = shade([172, 62, 42], 1 + n(x, y) * 0.07);
      if (d > 0.9 && d < 1 && rim(x, y) > 0.1) c = mix(c, [108, 108, 106], Math.min(0.8, (d - 0.9) * 8 * (rim(x, y) + 0.4)));
      if (d < 0.1) c = [176, 178, 176];
      return c;
    }, 0.5, { gloss: 0.3, cavity: 0.05 });
  };

  // Run lamp lens: green glass in a gasket, 64 px. Lit it glows bright; dark it is deep green with a window reflected.
  const lens = (on) => () => {
    const W = 64, c = canvas(W, [30, 32, 30]), n = fbm(on ? 951 : 952, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 24, y + 0.5 - 24) / 44, e = Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
      if (e > 0.92 && e < 1) { c.px(x, y, [34, 34, 32], e > 0.97 ? 0 : -0.5, null); continue; }
      const col = on ? mix([226, 255, 206], [56, 196, 78], Math.min(1, d)) : shade(mix([30, 70, 42], [14, 34, 22], Math.min(1, d)), 1 + n(x, y) * 0.12);
      const sheen = !on && x > 14 && x < 30 && y > 12 && y < 28 && Math.abs((x - 14) - (y - 12)) < 11 ? 0.25 : 0;
      c.px(x, y, sheen ? mix(col, [190, 220, 200], sheen) : col, 0.4 * (1 - e), on ? col : null);
    }
    return c.bake(0.5);
  };
  T.lamp_on = lens(true);
  T.lamp_off = lens(false);

  const MAT = {
    casing: { tex: 'main_mine_fan/casing', P: 16 }, blade: { tex: 'main_mine_fan/blade', P: 16 },
    lampon: { tex: 'main_mine_fan/lamp_on', P: 16 }, lampoff: { tex: 'main_mine_fan/lamp_off', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'main_mine_fan/casing' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function fan(running) {
    const m = mk();
    // concrete-capped stone plinth with two saddles under the casing
    m.box('plinth', [-16, -16, -16], [32, -14, 32], 'ashlar', { hide: ['down'] });
    for (const z of [-8, 12]) m.box(`saddle_${z}`, [-4, -14, z], [20, -4, z + 3], 'ci', { split: '' });
    // casing between bolted flanges
    m.prism('casing', 'z', C, R, -12, 18, 'casing');
    for (const z of [-12, 2, 17]) m.ring(`flange_${z}`, 'z', C, R + 1, 1.6, z, z + 1, 'ci');
    // bellmouth: a flared lip in two steps, and the guard across the inlet
    m.ring('bell_a', 'z', C, R + 1.2, 1.4, -14, -12, 'casing');
    m.ring('bell_b', 'z', C, R + 2, 1.6, -16, -14, 'casing');
    m.disc('guard', 'z', C, R, -14.6, -14.4, 'ci', 'main_mine_fan/guard', 'north');
    // bend and evase diffuser over the back half of the casing, widening upward
    m.box('bend', [-6, 8, 4], [22, 18, 17], 'casing', { hide: ['down'] });
    m.box('evase_a', [-8, 18, 2], [24, 24, 19], 'casing', { hide: ['down'] });
    m.box('evase_b', [-10, 24, 0], [26, 30, 21], 'casing', { hide: ['down', 'up'] });
    m.box('evase_lip', [-11, 30, -1], [27, 31, 22], 'ci', { hide: ['up'] });
    m.box('evase_mouth', [-10, 30.9, 0], [26, 30.95, 21], 'soot', { hide: ['down'] });
    for (const x of [-9.6, 25]) m.box(`evase_stay_${x}`, [x, 18, 9.5], [x + 0.6, 30, 10.5], 'st', { split: '' });
    // back cover, gearbox on its pedestal and the coupling to the Create shaft
    m.disc('back_cover', 'z', C, R, 18, 19, 'casing', 'main_mine_fan/nose', 'south');
    m.box('gear_pedestal', [1, -14, 20], [15, 0, 30], 'ci');
    m.box('gearbox', [1, 0, 20], [15, 15, 30], 'green');
    for (let y = 2; y < 14; y += 2.5) m.box(`gear_fin_${y}`, [0.4, y, 21], [15.6, y + 0.6, 29], 'green', { split: '' });
    m.box('gear_cover', [2, 15, 21], [14, 16, 29], 'ci', { split: '' });
    m.box('gear_breather', [7.4, 16, 24], [8.6, 17.4, 25.2], 'br', { split: '' });
    m.box('gear_dipstick', [12, 16, 27], [12.4, 18, 27.4], 'bright', { split: '' });
    m.prism('coupling', 'z', C, 2.6, 30, 31, 'ci', { split: '', ends: ['north', 'south'] });
    m.prism('stub', 'z', C, 1.2, 31, 32, 'bright', { split: '', ends: ['south'] });
    m.prism('fan_shaft', 'z', C, 1.4, 19, 20, 'bright', { split: '' });
    // starter with the run lamp at the east side
    m.box('starter', [24, -14, -12], [31, 2, -4], 'green');
    m.box('starter_door', [23.6, -12, -11], [24, 0, -5], 'green', { split: '' });
    m.box('starter_handle', [23, -7, -6], [23.6, -4, -5.4], 'bright', { split: '' });
    m.box('starter_switch', [27, -2, -12.6], [28.2, 1, -12], 'red', { split: '' });
    m.box(running ? 'glow_lamp_run' : 'lamp_run', [26.6, 2, -9], [28.4, 3.6, -7.2], running ? 'lampon' : 'lampoff', { split: '' });
    m.box('lamp_guard', [26.4, 3.6, -9.2], [28.6, 4, -7], 'st', { split: '' });
    m.box('cable_conduit', [26.5, -14, -4], [28.5, -12, 20], 'st', { split: 'z' });
    return m;
  }

  // Impeller, turned by MineClient about z through (8, 8): nose cone, hub and eight blades.
  function impeller() {
    const m = mk('main_mine_fan/blade');
    m.disc('nose', 'z', C, 4, -11, -9, 'ci', 'main_mine_fan/nose', 'north');
    m.prism('hub', 'z', C, 4, -9, -2, 'ci', { split: '' });
    const L = 9, W = 3.2, z0 = -7.6, z1 = -5.6;
    // up, down, east and west blades are axis-aligned; the diagonals are the vertical ones turned 45 degrees
    m.box('blade_up', [C[0] - W / 2, C[1] + 4, z0], [C[0] + W / 2, C[1] + 4 + L, z1], 'blade', { split: '' });
    m.box('blade_down', [C[0] - W / 2, C[1] - 4 - L, z0], [C[0] + W / 2, C[1] - 4, z1], 'blade', { split: '' });
    m.box('blade_e', [C[0] + 4, C[1] - W / 2, z0], [C[0] + 4 + L, C[1] + W / 2, z1], 'blade', { split: '' });
    m.box('blade_w', [C[0] - 4 - L, C[1] - W / 2, z0], [C[0] - 4, C[1] + W / 2, z1], 'blade', { split: '' });
    for (const a of [45, -45]) {
      const rot = { axis: 'z', angle: a, origin: [C[0], C[1], z0] };
      m.box(`blade_d_up_${a}`, [C[0] - W / 2, C[1] + 4, z0], [C[0] + W / 2, C[1] + 4 + L, z1], 'blade', { split: '', rot });
      m.box(`blade_d_down_${a}`, [C[0] - W / 2, C[1] - 4 - L, z0], [C[0] + W / 2, C[1] - 4, z1], 'blade', { split: '', rot });
    }
    return m;
  }



  const BUILDS = {
    main_mine_fan: { model: () => fan(false) },
    main_mine_fan_running: { model: () => fan(true) },
    'main_mine_fan/impeller': { model: impeller, java: 'main_mine_fan/partial/impeller' },
  };

  window.MFN = {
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
      return PCART.realize(root, fan(true).merge(impeller(), 0, 0, 0, 'imp_'), 'main_mine_fan_preview');
    },
  };
})();
