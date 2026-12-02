// Chlorine liquefier of the chlor-alkali plant, hand-authored for Blockbench (replaces the borrowed
// automation/air_dryer, an instrument-air dryer that stood in for it).
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (shared yellow):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/chlor_alkali/chlorine_liquefier.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); CLQ.paint('<repo>')
//   build + save each model in turn (CLQ.build / CLQ.save, ids in CLQ.ids)
//
// 1x2x1 (x, z 0..16, y 0..32), front to the north. Dry chlorine is liquefied by cold, not by much pressure.
// The upper half is a horizontal shell-and-tube condenser on a steel frame, with chlorine in the shell and
// brine (or freon) in the tubes through the channel heads at both ends. Liquid chlorine drains from the
// bottom of the shell into the receiver below. The receiver is a horizontal tank on saddles with its level
// gauge and the liquid chlorine take-off. Tail gas (the uncondensed hydrogen and air with some chlorine) goes
// off at the top to the absorber. Pipes follow GOST 14202: chlorine yellow with a red ring for toxic, brine
// brown. While it runs (_running) the condenser shell, the drain leg and the receiver are white with frost
// at about -30 C.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, grain, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const T = {};

  // Relief painting at 4 px per model unit (PCART.relief). Local helpers, all wrapped so the tiles run on:
  // scatter = sites, blobs = wobbly patches (chips, blisters, stains) as a mask rising from 0 at the outline to 1 at
  // the centre, runs = streaks running down from a source, strongest at the top.
  function scatter(n, seed, W, rmin, rmax, place) {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const b = { x: r() * W, y: r() * W, rad: rmin + r() * (rmax - rmin), p: [r() * 6.28, r() * 6.28, r() * 6.28], u: r(), v: r() };
      if (place) place(b, r, i);
      out.push(b);
    }
    return out;
  }
  function blobs(W, list) {
    const M = new Float32Array(W * W);
    for (const b of list) {
      const ex = b.sx || 1, ey = b.sy || 1, R = Math.ceil(b.rad * 1.7 * Math.max(ex, ey)) + 1, bx = Math.floor(b.x), by = Math.floor(b.y);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const dx = bx + i + 0.5 - b.x, dy = by + j + 0.5 - b.y, a = Math.atan2(dy, dx);
        const w = 1 + 0.3 * Math.sin(2 * a + b.p[0]) + 0.2 * Math.sin(3 * a + b.p[1]) + 0.12 * Math.sin(5 * a + b.p[2]);
        const d = Math.hypot(dx / ex, dy / ey) / (b.rad * w);
        if (d < 1) { const k = wrap(by + j, W) * W + wrap(bx + i, W); M[k] = Math.max(M[k], 1 - d); }
      }
    }
    return M;
  }
  // Streaks running down from a source: they fade in over the first 3 px, widen as they fall (1.0 -> 2.5 px) and are
  // softened by a blur, so they read as stains (opacity stays below about 0.45) and not as drawn lines.
  function blur1(W, M) {
    const o = new Float32Array(W * W), K = [1, 2, 1];
    const t = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -1; i <= 1; i++) s += M[wrap(y, W) * W + wrap(x + i, W)] * K[i + 1]; t[y * W + x] = s / 4; }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -1; i <= 1; i++) s += t[wrap(y + i, W) * W + x] * K[i + 1]; o[y * W + x] = s / 4; }
    return o;
  }
  function runs(W, list, seed) {
    const r = rng(seed), M = new Float32Array(W * W);
    for (const s of list) {
      let x = s.x;
      for (let t = 0; t < s.len; t++) {
        const f = 0.65 * (s.amt == null ? 1 : s.amt) * smooth(0, 3, t) * Math.pow(1 - t / s.len, 0.6), wd = Math.max(0.6, s.wid) * (1 + 1.5 * t / s.len);
        for (let i = Math.floor(x - wd - 1); i <= Math.ceil(x + wd + 1); i++) {
          const p = Math.max(0, 1 - Math.abs(i + 0.5 - x) / (wd + 0.5));
          if (p > 0) { const k = wrap(s.y + t, W) * W + wrap(i, W); M[k] = 1 - (1 - M[k]) * (1 - f * p); }
        }
        x += (r() - 0.5) * 0.6;
      }
    }
    return blur1(W, M);
  }
  // Paint chips: a shallow recess (-0.25) with a thin raised lip of paint round it; most show only primer, rust
  // shows only in the centre of the nRust largest. Sites vary in shape (sx, sy 0.6-1.8).
  function chipSites(n, seed, W, rmin, rmax, place) {
    return scatter(n, seed, W, rmin, rmax, (b, q, i) => { b.sx = 0.6 + q() * 1.2; b.sy = 0.6 + q() * 1.2; if (place) place(b, q, i); });
  }
  function chipLayers(W, list, nRust) {
    const C = blobs(W, list), big = list.slice().sort((a, b) => b.rad - a.rad).slice(0, nRust).map((b) => Object.assign({}, b, { rad: b.rad * 0.5 }));
    const core = blobs(W, big), lip = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = wrap(y, W) * W + wrap(x, W);
      if (C[k] === 0 && (C[wrap(y, W) * W + wrap(x + 1, W)] > 0 || C[wrap(y, W) * W + wrap(x - 1, W)] > 0 || C[wrap(y + 1, W) * W + wrap(x, W)] > 0 || C[wrap(y - 1, W) * W + wrap(x, W)] > 0)) lip[k] = 1;
    }
    return { C, core, lip, h: (k) => (C[k] > 0 ? -0.25 : 0) + lip[k] * 0.25 };
  }
  const chipColour = (c, L, k, primer) => {
    if (L.C[k] > 0) { c = primer; if (L.core[k] > 0) c = mix(primer, [112, 62, 38], Math.min(0.85, L.core[k] * 3)); }
    return c;
  };
  // lift the shadows of translucent materials (frost, salt) toward a pale tint
  function lift(im, lo) { for (let i = 0; i < im.d.length; i += 4) for (let c = 0; c < 3; c++) if (im.d[i + c] < lo[c]) im.d[i + c] = lo[c]; return im; }
  // Girth welds of the shells run round the vessel, so on the faces they stand as columns every 8 units (u 16, 48).
  const SEAMS = [16, 48];
  const seamDist = (x, W) => { let best = 99; for (const s of SEAMS) { let d = x + 0.5 - s; d -= Math.round(d / W) * W; if (Math.abs(d) < Math.abs(best)) best = d; } return best; };

  // Condenser and receiver shell: green-grey enamel over rolled plate, the girth welds standing proud. The shell runs
  // cold, so it sweats when it is stopped: the enamel has blistered in places over rust coming up from under it (some
  // blisters burst), rust runs down from those and from the weld toes, and condensate has left pale tide streaks.
  T['chlorine_liquefier/shell'] = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(3502, W, W, [32, 16], [0.7, 0.3]), tone = fbm(3503, W, W, [24, 8], [1, 0.5]), rip = fbm(3504, W, W, [3, 2], [0.8, 0.5]);
    // blisters are low domes, strung along the bottom third (where condensate sits) and along the weld toes
    const blist = scatter(26, 3505, W, 0.5, 1.2, (b, q, i) => {
      if (i % 2) { b.x = SEAMS[Math.floor(q() * 2)] + (q() < 0.5 ? -1 : 1) * (1.5 + q() * 2); b.y = q() * W; } else b.y = 42 + q() * 20;
    });
    const B = blobs(W, blist);
    const burstSites = blist.filter((b) => b.rad > 0.85).slice(0, 3).map((b) => Object.assign({}, b, { rad: b.rad * 1.2 }));
    const BL = chipLayers(W, burstSites, 1);
    const toes = scatter(2, 3506, W, 0, 1, (b, q, i) => { b.x = SEAMS[i] + (i ? -1.6 : 1.6); });
    const R = runs(W, burstSites.map((b) => ({ x: b.x, y: b.y + b.rad * 0.3, len: 8 + b.v * 12, wid: 1, amt: 0.8 }))
      .concat(toes.map((b) => ({ x: b.x, y: b.y, len: 10 + b.u * 14, wid: 1, amt: 0.6 }))), 3507);
    const tide = runs(W, scatter(9, 3508, W, 0, 1).map((b) => ({ x: b.x, y: b.y, len: 10 + b.u * 24, wid: 1.2 + b.v * 1.4, amt: 0.6 })), 3509);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y), d = seamDist(x, W);
      let h = wave(x, y) - 0.4 * Math.exp(-d * d / 16) + Math.max(0, 1 - (d / 1.2) ** 2) * (0.9 + rip(4, y) * 0.7);
      h += B[i] * 0.25 + BL.h(i);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([98, 120, 106], 1 + tone(x, y) * 0.07);
      if (tide[i] > 0) c = mix(c, [140, 152, 140], Math.min(0.3, tide[i] * 0.5));
      if (R[i] > 0) c = mix(c, R[i] > 0.3 ? [116, 62, 36] : [138, 92, 58], Math.min(0.45, R[i] * 0.9));
      if (B[i] > 0) c = shade(mix(c, [124, 96, 66], 0.1), 1 + Math.min(0.06, B[i] * 0.1));
      return chipColour(c, BL, i, [120, 122, 118]);
    }, 0.6, { gloss: 0.12, cavity: 0.14 });
  };
  // Hoar frost over the shell at about -30 C (the _running state): a fur of white crystals, thick and feathery in
  // drifts, thin where the enamel shows grey-green through, built up into ridges along the girth welds (u 16, 48),
  // with tiny facets glinting.
  T['chlorine_liquefier/frost'] = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W), r = rng(3511);
    const L = lumps(W, 420, 3512, 0.9, 2.6, 0.9), drift = fbm(3513, W, W, [24, 10, 5], [1, 0.6, 0.3]);
    const wa = fbm(3514, W, W, [16, 8], [1, 0.5]), wb = fbm(3515, W, W, [16, 8], [1, 0.5]);
    const N = new Float32Array(W * W);
    for (let k = 0; k < 260; k++) {
      let x = r() * W, y = r() * W; const a = r() * Math.PI * 2, len = 1.5 + r() * 2.5;
      for (let t = 0; t < len; t++) { N[I(x, y)] = 1; x += Math.cos(a); y += Math.sin(a); }
    }
    // icicle drips hang from the girth weld ridges
    const ice = runs(W, SEAMS.map((s, i) => ({ x: s + (i ? 1 : -1) * 0.5, y: 8 + i * 26, len: 6, wid: 0.9, amt: 1 })).concat(SEAMS.map((s, i) => ({ x: s + 1.2, y: 38 + i * 12, len: 5, wid: 0.8, amt: 1 }))), 3516);
    // thicker at the top of the tile (condensation, gravity); the enamel shows only low down and in the gaps between drifts
    const thick = (x, y) => {
      const dw = drift(x + wa(x, y) * 8, y + wb(x, y) * 8);
      return Math.max(0, Math.min(1, 0.78 + dw * 0.5 + (1 - y / W) * 0.18 - (y > 54 ? (y - 54) * 0.04 : 0) + Math.exp(-(seamDist(x, W) ** 2) / 6) * 0.3));
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y), t = thick(x, y), p = L(x, y);
      H.set(x, y, t * 2.2 + p.h * 0.3 * t + ice[i] * 0.5);
    }
    return lift(bake(H, (x, y) => {
      const i = I(x, y), t = thick(x, y), p = L(x, y);
      let c = mix([212, 220, 226], [228, 234, 240], p.site.v);
      if (p.crev > 0.8) c = [212, 220, 228];
      if (N[i]) c = mix(c, [236, 242, 246], 0.7);
      if (ice[i] > 0.15) c = mix(c, [238, 244, 248], 0.6);
      return mix([150, 168, 160], c, smooth(0.05, 0.3, t));
    }, 0.25, { gloss: 0.1, cavity: 0.06 }), [196, 206, 216]);
  };
  // Bolted cover of a channel head (fixed UV, 64 px across the disc). The disc is drawn by eight boxes turned in 22.5
  // degree steps, each showing the texture turned with it, so it is laid out about the centre with sixteen studs and
  // nuts (one every 22.5 degrees) and nothing hangs on the downhill side: the flange ring with the nut faces, the
  // shallow dish inside it with the vent plug, rust bloomed round every nut where the enamel cracked.
  T['chlorine_liquefier/cover'] = () => {
    const W = 64, c0 = 32, H = field(W, W), RN = 27.4, ring = fbm(3522, W, W, [4, 2], [1, 0.6]);
    // rust only on some nuts, each with its own ring size and strength; two nut faces are rust-brown
    const rq = rng(3523), NR = [];
    for (let i = 0; i < 16; i++) NR.push({ on: false, rad: 2.6 + rq() * 1.2, amt: 0.3 + rq() * 0.5, brown: false });
    const order = Array.from({ length: 16 }, (_, i) => i).sort(() => rq() - 0.5);
    order.slice(0, 7).forEach((k, j) => { NR[k].on = true; NR[k].brown = j < 2; });
    const pol = (x, y) => { const dx = x + 0.5 - c0, dy = y + 0.5 - c0; return [Math.hypot(dx, dy) / c0, Math.atan2(dy, dx)]; };
    const nut = (x, y) => {
      const [d, a] = pol(x, y), k = Math.round(a / (Math.PI / 8)), an = k * Math.PI / 8;
      const nx = c0 + Math.cos(an) * RN, ny = c0 + Math.sin(an) * RN, dx = x + 0.5 - nx, dy = y + 0.5 - ny;
      const rr = Math.hypot(dx, dy), aa = Math.atan2(dy, dx) - an;
      const hex = rr * Math.cos(((aa % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6) / Math.cos(Math.PI / 6);
      return { rr, hex, k: ((k % 16) + 16) % 16 };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const [d] = pol(x, y), n = nut(x, y);
      let h;
      if (d > 0.78) h = 0.6 + (d > 0.95 ? -(d - 0.95) * 20 : 0);
      else h = 0.3 + Math.sqrt(Math.max(0, 1 - (d / 0.78) ** 2)) * 0.4;
      if (d > 0.74 && d < 0.8) h -= 0.5 * (1 - Math.abs(d - 0.77) / 0.03);
      if (n.hex < 2.1) h = 1.6 + (n.rr < 0.9 ? 0.5 : 0);
      else if (n.rr < 2.9) h = Math.max(h, 0.9);
      if (d < 0.07) h = 2.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const [d] = pol(x, y), n = nut(x, y);
      if (d > 0.98) return shade([98, 120, 106], 0.82);
      const q = NR[n.k];
      if (n.hex < 2.1) return n.rr < 0.9 ? [150, 146, 136] : (q.brown ? [112, 70, 46] : [78, 80, 76]);
      if (q.on && n.rr < q.rad) return mix([98, 120, 106], [126, 72, 40], q.amt * (1 - smooth(2.2, q.rad, n.rr + ring(x, y) * 0.8)));
      if (d < 0.07) return [84, 86, 82];
      return shade([98, 120, 106], 1 - Math.max(0, d - 0.8) * 0.4 + ring(x, y) * 0.04);
    }, 0.6, { gloss: 0.12, cavity: 0.1 });
  };
  // Brine pipe, GOST 14202 brown for other liquids. The brine comes in at -20 C, so the pipe sweats: condensate runs
  // down it in dark wet tracks with pale mineral edges, the enamel is chipped where it was knocked, and rust has
  // bled down from the chips.
  T['chlorine_liquefier/brine'] = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const tone = fbm(3531, W, W, [24, 8], [1, 0.5]), wave = fbm(3532, W, W, [32, 12], [0.5, 0.25]);
    const wet = runs(W, scatter(7, 3533, W, 0, 1).map((b) => ({ x: b.x, y: b.y, len: 16 + b.u * 30, wid: 1.4 + b.v * 1.6, amt: 0.6 })), 3534);
    // rust follows the water: chips sit on the wet tracks, mostly low on the tile
    const chips = chipSites(5, 3535, W, 0.9, 2.0, (b, q) => { for (let t = 0; t < 40; t++) { b.x = q() * W; b.y = 20 + q() * 44; if (wet[I(b.x, b.y)] > 0.3) break; } });
    const CL = chipLayers(W, chips, 2);
    const R = runs(W, chips.map((b) => ({ x: b.x, y: b.y + b.rad * 0.5, len: 8 + b.u * 12, wid: 1, amt: 0.8 })), 3536);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      H.set(x, y, wave(x, y) + CL.h(i) + wet[i] * 0.15);
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([116, 80, 54], 1 + tone(x, y) * 0.06);
      const w = wet[i];
      if (w > 0) c = w < 0.1 ? mix(c, [146, 124, 102], 0.15) : shade(c, 1 - Math.min(0.2, w * 0.28));
      if (R[i] > 0) c = mix(c, [126, 66, 34], Math.min(0.45, R[i]));
      return chipColour(c, CL, i, [128, 72, 52]);
    }, 0.6, { gloss: 0.15 });
  };

  const MAT = {
    sh: { tex: 'chlorine_liquefier/shell', P: 16 }, fr: { tex: 'chlorine_liquefier/frost', P: 16 },
    brn: { tex: 'chlorine_liquefier/brine', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, {}), { particle: 'chlorine_liquefier/shell' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function liquefier(running) {
    const m = mk(), cold = running ? 'fr' : 'sh';
    const cover = (n, x0, x1, end) => {
      m.prism(n, 'x', [22, 8], 5.4, x0, x1, 'sh', { split: '', ends: ['east', 'west'] });
      m.disc(`${n}_cover`, 'x', [22, 8], 5.4, end === 'east' ? x1 - 0.4 : x0, end === 'east' ? x1 : x0 + 0.4, 'sh', 'chlorine_liquefier/cover', end);
    };
    // frame: four posts, cross beams under the condenser
    for (const x of [1, 14]) for (const z of [1, 14]) m.box(`post_${x}_${z}`, [x, 0, z], [x + 1, 17, z + 1], 'ci', { split: 'y' });
    for (const x of [1, 14]) m.box(`beam_${x}`, [x, 16, 1], [x + 1, 17, 15], 'ci', { split: '' });
    // condenser: shell along x, channel heads at both ends
    m.prism('condenser', 'x', [22, 8], 4.8, 2.4, 13.6, cold, { split: '' });
    cover('head_w', 0.4, 2.4, 'west');
    cover('head_e', 13.6, 15.6, 'east');
    for (const x of [3, 13]) m.box(`saddle_${x}`, [x, 17, 4.6], [x + 1, 18.6, 11.4], 'ci', { split: '' });
    // brine in at the west head bottom, out at the east head top
    m.box('brine_in', [0.8, 13, 7.2], [2, 17.2, 8.8], 'brn', { split: '' });
    m.box('brine_in_run', [0, 13, 7.2], [2, 14.2, 8.8], 'brn', { split: '' });
    m.box('brine_out', [14, 27, 7.2], [15.2, 32, 8.8], 'brn', { split: '' });
    // chlorine gas in on top from the north, tail gas off at the top of the far end
    m.box('cl2_in', [5, 26.6, 0], [6.6, 28.2, 9], 'yel', { split: '' });
    m.box('cl2_in_drop', [5, 26.6, 7.4], [6.6, 28.2, 9], 'yel', { split: '' });
    m.box('cl2_ring', [4.9, 26.5, 1.6], [6.7, 28.3, 2.2], 'red', { split: '' });
    m.box('tail_gas', [9.6, 26.6, 9.4], [10.8, 32, 10.6], 'yel', { split: 'y' });
    m.box('tail_valve', [9, 29, 9], [11.4, 30.2, 11], 'red', { split: '' });
    // drain leg down to the receiver
    m.box('drain', [7.4, 7, 7.4], [8.6, 17.4, 8.6], cold, { split: '' });
    // receiver on saddles with level gauge and take-off
    m.prism('receiver', 'x', [5, 8], 4, 1.6, 14.4, cold, { split: '', ends: ['east', 'west'] });
    for (const x of [3, 12]) m.box(`rsaddle_${x}`, [x, 0, 4], [x + 1, 2.4, 12], 'ci', { split: '' });
    m.box('gauge_glass', [10.4, 2, 3.2], [11, 8, 3.8], running ? 'fr' : 'st', { split: '' });
    m.box('gauge_cock_top', [10.2, 8, 3.4], [11.2, 8.6, 4.4], 'red', { split: '' });
    m.box('takeoff', [2, 0, 1], [3.2, 4, 2.2], 'yel', { split: '' });
    m.box('takeoff_run', [2, 1, 0], [3.2, 2.2, 4.4], 'yel', { split: '' });
    m.box('takeoff_ring', [1.9, 0.9, 0.6], [3.3, 2.3, 1.1], 'red', { split: '' });
    m.box('safety_valve', [12, 9, 7], [13.4, 11, 9], 'red', { split: '' });
    return m;
  }

  const BUILDS = {
    chlorine_liquefier: { model: () => liquefier(false) },
    chlorine_liquefier_running: { model: () => liquefier(true) },
  };

  window.CLQ = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'chlor_alkali', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, liquefier(false).merge(liquefier(true), 20, 0, 0, 'r_'), 'chlorine_liquefier_preview'); },
  };
  window.CLQ.exportAll = (root, ids) => {
    const out = {};
    for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'chlor_alkali', id, BUILDS[id].java); }
    return out;
  };
})();
