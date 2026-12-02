// Rig and field pieces of I2, hand-authored for Blockbench (replace the spec_oilgas.py and spec_ops.py
// placeholders): the mud tank in three levels, the driller's console (off and on), the seismic recorder (off and
// on) and the flare tip (cold and lit).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/drilling/rig_floor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); RIG.paint('<repo>')
//   build + save each model in turn (RIG.build / RIG.save, ids in RIG.ids)
//
// Front to the north.
// mud_tank 1x1x1: an open-top steel tank with outside stiffeners in rig red, an expanded-metal grating on top
//   (cutout: the mud shows through), the agitator gearbox and motor on the grating, a mud gun, the suction
//   at the foot. Mud surface y = 1 + 1.8 * level (empty 0, normal 4, full 7).
// drillers_console 1x2x1 (y 0..32): the pressurised cabinet of the driller's station on a pedestal, the
//   instrument face with the weight indicator (Martin-Decker dial), the pump stroke counters and the torque
//   gauge, a row of lamps (lit in _on), the drawworks brake lever and the throttles on the desk, a sun hood.
// seismic_recorder 1x1x1: a field recorder in a hard case with the lid open, the screen and the paper
//   monitor, the keypad, the power lamp (lit in _on), the cable reel of the spread on the side.
// flare_tip 1x1x1: the tip barrel in heat-tinted stainless with the flame retention ring, the steam ring
//   with its injection nozzles, three pilots with their flame-front ignition lines; in _lit the pilot flames glow.
(function () {
  const path = require('path');
  const { rng, img, put, get, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const T = {};

  // ---------------------------------------------------------------- relief painting (art restyle 2026-12)
  // 4 px per model unit: a tile of period P units is 4P px, a face mapped by fixed UV is the old drawing scaled up
  // as a whole. Each texture is a height field lit from the top left plus an albedo, every mark with a cause.
  const wd = (d, n) => d - n * Math.round(d / n);
  const c01 = (v) => Math.max(0, Math.min(1, v));
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a run that narrows, wanders a little and fades out over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Flakes knocked off a coat, [x, y, size] each with a torn outline: 2 bare metal, 1 primer rim, 0 paint.
  function chipMap(W, list, seed) {
    const jag = fbm(seed, W, W, [8, 4, 2], [1, 0.6, 0.3]), C = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * 1.3) / s + jag(x, y) * 0.6;
        if (d < 1) { k = 2; break; }
        if (d < 1.45) k = 1;
      }
      C[y * W + x] = k;
    }
    return (x, y) => C[wrap(y, W) * W + wrap(x, W)];
  }
  // A scrape len px long at angle a: a shallow groove, M marks where the coat is gone.
  function scrape(H, M, x, y, len, a, depth) {
    for (let t = 0; t < len; t += 0.5) {
      const px = x + Math.cos(a) * t, py = y + Math.sin(a) * t, w = Math.sin(Math.PI * t / len);
      H.add(px, py, -depth * w);
      if (M && w > 0.25) M.set(px, py, Math.max(M.at(px, py), w));
    }
  }
  // Paint over steel: the coat follows the plate under it (slow wave, mill scale), carries its brush furrows and is
  // knocked through in chips with primer round the rim, bare steel inside, rust round the spot and run down below.
  // o.marks adds the texture's own marks to the height field and masks; R rust, O oil, D dirt, S scraped.
  function coat(o) {
    const W = 64, r = rng(o.seed), H = field(W, W), R = field(W, W), O = field(W, W), D = field(W, W), S = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [32, 16], [1, 0.5]), tone = fbm(o.seed + 2, W, W, [24, 10], [1, 0.5]);
    const scale = fbm(o.seed + 3, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const sx = o.brushLen || 8, bn = o.brush === 'y' ? vnoise(r, W, W / sx, 2) : vnoise(r, W / sx, W, 2);
    const brush = o.brush === 'y' ? (x, y) => bn(x, y / sx) : (x, y) => bn(x / sx, y);
    const list = [];
    for (let i = 0; i < o.chips; i++) list.push([r() * W, r() * W, o.chip[0] + r() * (o.chip[1] - o.chip[0])]);
    const chip = chipMap(W, list, o.seed + 4);
    if (!o.noRust) for (const [cx, cy, s] of list) {
      dab(R, cx, cy, s * 1.9, 0.4);
      if (r() < o.runs) smear(R, cx + (r() - 0.5) * s, cy + s, 6 + r() * 12, 0.5 + s * 0.3, 0.8, r);
    }
    const ctx = { W, r, H, R, O, D, S, chip, wave, tone };
    if (o.marks) o.marks(ctx);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.add(x, y, wave(x, y) * o.wave + scale(x, y) * (o.scale || 0) + (brush(x, y) - 0.5) * (o.brushAmp || 0) - (k ? 0.7 : 0) - (k === 2 ? 0.3 : 0) - S.at(x, y) * 0.3);
    }
    return bake(H, (x, y) => {
      const k = chip(x, y), s = c01(S.at(x, y));
      let c = k === 2 ? o.bare : k === 1 ? o.primer : shade(o.base, 1 + tone(x, y) * o.tone + (brush(x, y) - 0.5) * (o.brushTone || 0));
      if (o.tint) c = o.tint(c, x, y, k, ctx);
      if (s > 0.2 && !k) c = mix(c, s > 0.6 ? o.bare : o.primer, 0.75);
      const rust = c01(R.at(x, y)), oil = c01(O.at(x, y)), dirt = c01(D.at(x, y));
      if (rust > 0.03) c = mix(c, o.rustC, Math.min(0.85, rust * (k === 2 || s > 0.6 ? 1 : 0.55)));
      if (oil > 0.03) c = mix(c, o.oilC, oil * 0.75);
      if (dirt > 0.03) c = mix(c, o.dirtC, Math.min(0.9, dirt));
      return o.post ? o.post(c, x, y, k, ctx) : c;
    }, o.k || 0.8, { gloss: o.gloss || 0, cavity: o.cavity });
  }
  // Dried drilling mud thrown up on a face: drops of grey-brown bentonite with a raised crust, the big ones with a
  // drip run down under them; denser toward the foot of the tile, where the tank or skid meets the floor.
  function mudSpatter(ctx, n, seed) {
    const { W, H, D } = ctx, r = rng(seed);
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = W * (1 - Math.pow(r(), 1.8)), s = 0.5 + Math.pow(r(), 2.5) * 2.6, thin = r() < 0.35;
      for (let k = 0; k < 3; k++) {             // a drop lands as a blot, not a disc
        const ox = (r() - 0.5) * s, oy = (r() - 0.5) * s * 0.7, q = s * (0.55 + r() * 0.45);
        dab(D, x + ox, y + oy, q + 0.4, thin ? 0.7 : 1.3); if (!thin) dab(H, x + ox, y + oy, q + 0.3, 0.25);
      }
      if (s > 1.6 && r() < 0.7) { smear(D, x, y + s * 0.6, 4 + r() * 7, s * 0.5, 1.1, r); smear(H, x, y + s * 0.6, 4 + r() * 6, s * 0.45, 0.4, r); }
      if (s > 1.2) for (let k = 0; k < 4; k++) { const a = r() * 6.283, q = s + 1 + r() * 3; dab(D, x + Math.cos(a) * q, y + Math.sin(a) * q, 0.5 + r() * 0.4, 1.2); }
    }
  }
  // 3 x 5 px letters for the engraved labels and the screen header.
  const GLYPH = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
    A: '010101111101101', D: '110101101101110', E: '111100110100111', F: '111100110100100', H: '101101111101101',
    I: '111010010010111', K: '101101110101101', L: '100100100100111', M: '101111111101101', O: '010101101101010',
    P: '110101110100100', S: '011100010001110', T: '111010010010010', U: '101101101101111', R: '110101110101101',
  };
  function text(s, x, y, f, pitch = 4) {
    for (const ch of s) {
      const g = GLYPH[ch];
      if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') f(x + i, y + j);
      x += pitch;
    }
  }

  // Rig red, the drilling contractor's colour, brushed on in the yard over the old coat: brush furrows across, chips
  // and scrapes from pipe and hoses through the grey primer with rust round them, and drilling mud thrown up and
  // dried in grey-brown spatter, thicker toward the foot of the tank walls and the console desk.
  T['rig_floor/rig_red'] = () => coat({
    seed: 3901, base: [150, 45, 35], primer: [124, 118, 108], bare: [86, 80, 74], rustC: [112, 56, 32], oilC: [44, 32, 28], dirtC: [118, 104, 88],
    wave: 0.9, scale: 0.25, brushAmp: 0.22, brushLen: 16, brushTone: 0.06, tone: 0.06, chips: 6, chip: [0.9, 2.4], runs: 0.6, gloss: 0.08,
    marks: (ctx) => {
      const { r, H, S } = ctx;
      for (let i = 0; i < 4; i++) scrape(H, S, r() * 64, r() * 64, 8 + r() * 14, (r() - 0.5) * 0.3, 0.4);
      mudSpatter(ctx, 22, 3902);
    },
  });

  // Expanded-metal grating, hot-dip galvanised (cutout): a sheet slit and stretched into diamonds 4 x 2 units, the
  // strands twisted by the stretch so their faces all tilt one way and catch the light, the bonds where strands
  // meet double thick. Zinc gone dull grey with white bloom, the tops worn bright by boots, drilling mud dried on the
  // strands and caked in a few openings.
  T['rig_floor/grating'] = () => {
    const W = 64, H = field(W, W), M = field(W, W), r = rng(3911), tone = fbm(3912, W, W, [16, 6], [1, 0.5]), bloom = fbm(3913, W, W, [8, 4], [1, 0.6]);
    const near = (x, y) => {
      const X = x + 0.5, Y = y + 0.5;
      const a = { dx: wd(X, 16), dy: wd(Y, 8) }, b = { dx: wd(X - 8, 16), dy: wd(Y - 4, 8) };
      a.d = Math.abs(a.dx) / 8 + Math.abs(a.dy) / 4; b.d = Math.abs(b.dx) / 8 + Math.abs(b.dy) / 4;
      return a.d < b.d ? [a, b] : [b, a];
    };
    const hole = (n) => n.d < 0.74 && Math.abs(n.dx) < 5.4;
    for (let i = 0; i < 5; i++) {               // mud caked in a few openings, round the centres of holes
      const cx = 16 * Math.floor(r() * 4) + (i % 2 ? 8 : 0), cy = 8 * Math.floor(r() * 8) + (i % 2 ? 4 : 0);
      dab(M, cx + (r() - 0.5) * 3, cy + (r() - 0.5), 2.2 + r() * 2.2, 2.2);
    }
    for (let i = 0; i < 18; i++) dab(M, r() * W, r() * W, 0.8 + r() * 1.6, 1.4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const [n, o] = near(x, y);
      const tilt = n.dy > 0 ? n.d - o.d : o.d - n.d, bond = smooth(1.6, 0.4, Math.abs(n.dy)) * smooth(0.55, 0.8, Math.abs(n.dx) / 8);
      H.set(x, y, tilt * 2.4 * (1 - bond) + bond * 0.5 - smooth(0.9, 0.74, n.d) * 0.5 + c01(M.at(x, y)) * 0.6);
    }
    const im = bake(H, (x, y) => {
      const m = c01(M.at(x, y)), [n] = near(x, y);
      let c = shade([150, 154, 156], 1 + tone(x, y) * 0.1);
      if (bloom(x, y) > 0.32) c = mix(c, [198, 200, 196], c01((bloom(x, y) - 0.32) * 3) * 0.6);
      if (H.at(x, y) > 0.55 && tone(x, y) > -0.1) c = mix(c, [190, 194, 196], 0.45);
      if (hole(n) && m > 0.5) return shade([112, 98, 82], 0.9 + (m - 0.5) * 0.2);
      return m > 0.25 ? mix(c, [124, 110, 92], Math.min(0.95, m * 1.1)) : c;
    }, 0.7, { cavity: 0.2 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (hole(near(x, y)[0]) && c01(M.at(x, y)) <= 0.5) im.d[(y * W + x) * 4 + 3] = 0;
    return im;
  };

  // Water-based bentonite mud in an agitated tank: a thick grey-brown liquid that never settles flat, dragged by the
  // agitator into slow swirls with finer, paler solids drawn out along them, bubbles come up from the mud gun and a
  // skin of foam where they gather, sand-size cuttings dark in the swirls. Wet, so it shines.
  T['rig_floor/mud'] = () => {
    const W = 64, H = field(W, W), F = field(W, W), r = rng(3921);
    const warp = fbm(3922, W, W, [32, 16], [1, 0.6]), warp2 = fbm(3923, W, W, [16, 8], [1, 0.5]), fine = fbm(3924, W, W, [6, 3], [1, 0.5]);
    const swirl = (x, y) => Math.sin(2 * Math.PI * (2 * y + x) / W + warp(x, y) * 7 + warp2(x, y) * 3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, swirl(x, y) * 0.3 + warp(x, y) * 1.2 + fine(x, y) * 0.12);
    const fx = r() * W, fy = r() * W;
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.pow(r(), 0.7) * 9; const x = fx + Math.cos(a) * q * 1.4, y = fy + Math.sin(a) * q, s = 0.6 + r() * 0.9; dab(H, x, y, s, s * 0.9); dab(F, x, y, s + 0.6, 1); }
    for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * W, s = 1.2 + r() * 1.3; dab(H, x, y, s, s * 1.1); dab(F, x, y, s * 0.7, 0.5); }
    const cut = new Map();
    for (let i = 0; i < 26; i++) cut.set(Math.floor(r() * W) + W * Math.floor(r() * W), r());
    return bake(H, (x, y) => {
      let c = mix([104, 94, 81], [132, 122, 107], c01(swirl(x, y) * 0.5 + 0.5) * 0.4 + c01(warp(x, y) + 0.2) * 0.25);
      const f = c01(F.at(x, y)), v = cut.get(x + W * y);
      if (f > 0.15) c = mix(c, [168, 160, 146], Math.min(0.8, f));
      if (v !== undefined) c = v < 0.6 ? [70, 64, 58] : [150, 136, 110];
      return c;
    }, 0.6, { gloss: 0.4, cavity: 0.15 });
  };

  // The driller's instrument face, 16 units square on the cabinet (the 32 px drawing scaled 2x, each instrument where
  // it was): dark grey enamel on steel held by four screws; the weight indicator left, Martin-Decker style, a cream
  // dial with the red load pointer and the black drag pointer in a brass bezel under glass; the torque gauge top right;
  // two mechanical pump stroke counters; an engraved label strip. Glove grime along the foot and round the counters.
  T['rig_floor/console_face'] = () => {
    const W = 64, H = field(W, W), G = field(W, W), r = rng(3931), wave = fbm(3932, W, W, [32, 12], [1, 0.4]), tone = fbm(3933, W, W, [16, 6], [1, 0.5]);
    const DIALS = [{ cx: 19, cy: 21, R: 15, a: -0.6, b: -0.25 }, { cx: 51, cy: 17, R: 9, a: 2.2, b: null }];
    const COUNT = [[38, 32, '247'], [52, 32, '198']], SCREWS = [[3.5, 3.5], [60.5, 3.5], [3.5, 60.5], [60.5, 60.5]];
    const inDial = (x, y) => { for (const D of DIALS) { const d = Math.hypot(x + 0.5 - D.cx, y + 0.5 - D.cy); if (d < D.R) return { D, d, t: Math.atan2(y + 0.5 - D.cy, x + 0.5 - D.cx) }; } return null; };
    const inCount = (x, y) => COUNT.find(([cx, cy]) => x >= cx && x < cx + 12 && y >= cy && y < cy + 8);
    const strip = (x, y) => x >= 6 && x < 58 && y >= 43 && y < 51;
    const ink = new Uint8Array(W * W);
    text('HOOK LOAD', 8, 45, (x, y) => { ink[y * W + x] = 1; });
    text('SPM', 46, 45, (x, y) => { ink[y * W + x] = 1; });
    for (const [cx, cy, s] of COUNT) text(s, cx + 1, cy + 1, (x, y) => { ink[y * W + x] = 2; });
    for (let i = 0; i < 5; i++) scrape(H, null, r() * W, r() * W, 5 + r() * 9, r() * 6.283, 0.25);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      G.add(x, y, smooth(50, 63, y) * 0.45);
      let h = wave(x, y) * 0.35 + H.at(x, y);
      const p = inDial(x, y), c = inCount(x, y);
      if (p) { const e = p.D.R - p.d; h = e < 2.6 ? 1.1 + Math.sin(Math.PI * e / 2.6) * 0.9 : 0.5; }
      else if (c) h = -0.9 - (y === c[1] || y === c[1] + 7 ? 0.3 : 0);
      else if (strip(x, y)) h = 0.5 - (ink[y * W + x] ? 0.35 : 0);
      for (const [sx, sy] of SCREWS) { const q = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (q < 1.8) h = 0.9 * Math.sqrt(1 - (q / 1.8) ** 2) - (Math.abs(x + 0.5 - sx - (y + 0.5 - sy) * 0.6) < 0.5 ? 0.4 : 0); }
      H.set(x, y, h);
    }
    for (const [cx, cy] of COUNT) dab(G, cx + 6, cy + 9, 7, 0.4);
    const im = bake(H, (x, y) => {
      const p = inDial(x, y), c = inCount(x, y), g = c01(G.at(x, y));
      if (p) {
        const { D, d, t } = p, e = D.R - d;
        if (e < 2.6) return shade([176, 144, 80], 1 + Math.cos(t + 2.3) * 0.12);
        if (d < 1.7) return [26, 24, 24];
        const tick = (n, w) => Math.abs(wd(t * n / (2 * Math.PI), 1)) * 2 * Math.PI / n * d < w;
        const needle = (a, len, w) => { const al = Math.cos(t - a) * d, ac = Math.abs(Math.sin(t - a) * d); return al > -2.5 && al < len && ac < w * (1 - 0.6 * Math.max(0, al) / len) + 0.25; };
        if (needle(D.a, D.R - 4.2, 1.1)) return [192, 30, 26];
        if (D.b != null && needle(D.b, D.R - 5.5, 0.6)) return [28, 26, 26];
        if (d > D.R - (D.R > 12 ? 6 : 4.6) && d < D.R - 3.3 && tick(12, D.R > 12 ? 0.55 : 0.3)) return [34, 32, 30];
        if (D.R > 12 && d > D.R - 4.6 && d < D.R - 3.3 && tick(60, 0.35)) return [60, 58, 54];
        return mix([234, 228, 208], [214, 204, 178], c01(d / D.R - 0.4));
      }
      if (c) return ink[y * W + x] === 2 ? [226, 220, 202] : y === c[1] || y === c[1] + 7 ? [12, 12, 12] : [28, 26, 24];
      if (strip(x, y)) return ink[y * W + x] ? [34, 32, 30] : mix([226, 222, 202], [196, 188, 166], g * 0.6);
      for (const [sx, sy] of SCREWS) if (Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < 1.8) return [120, 118, 112];
      return mix(shade([62, 66, 68], 1 + tone(x, y) * 0.08), [40, 36, 32], g);
    }, 0.7, { cavity: 0.18 });
    for (const D of DIALS) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - D.cx, dy = y + 0.5 - D.cy, d = Math.hypot(dx, dy);
      if (d > D.R - 2.6) continue;
      const crescent = smooth(0.55, 0.9, -(dx + dy) / Math.SQRT2 / (D.R - 2.6)) * smooth(D.R - 2.6, D.R - 4, d);
      const spot = Math.max(0, 1 - Math.hypot(dx + D.R * 0.3, dy + D.R * 0.42) / (D.R * 0.14));
      const k = Math.min(0.6, crescent * 0.4 + spot * 0.7);
      if (k > 0) put(im, x, y, mix(get(im, x, y), [255, 255, 250], k));
    }
    return im;
  };

  // The recorder's screen in the lid (the 16 px drawing scaled 4x): a black rubber bezel round a transflective LCD
  // that reads in sunlight, grey-green; on it the last shot record as the crew sees it, a header line and twelve
  // wiggle traces with their positive lobes filled black, the first breaks stepping out with offset and the slow
  // ground roll behind them. Dust on the glass and the sky reflected across it.
  T['rig_floor/recorder_screen'] = () => {
    const W = 64, H = field(W, W), r = rng(3941), ink = new Uint8Array(W * W), I = (x, y) => y * W + x;
    const bez = (x, y) => Math.min(x + 0.5, y + 0.5, W - x - 0.5, W - y - 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const b = bez(x, y); H.set(x, y, b < 4 ? 1.2 * Math.sin(Math.PI * Math.min(1, b / 4) * 0.5 + 0.6) : 0); }
    text('FFID 1047', 6, 6, (x, y) => { ink[I(x, y)] = 1; });
    text('210', 47, 6, (x, y) => { ink[I(x, y)] = 1; });
    for (let x = 6; x < 58; x++) ink[I(x, 12)] = 1;
    for (let i = 0; i < 12; i++) {
      const x0 = 9 + i * 4, tb = 16 + Math.sqrt(9 + (i * 1.6) ** 2) * 1.9, tr = tb + 10 + i * 1.7;
      for (let y = 14; y < 58; y++) {
        let a = 0;
        if (y > tb) a += 3.2 * Math.exp(-(y - tb) / 12) * Math.sin((y - tb) * 0.95 + i * 0.25);
        if (y > tr) a += 1.6 * Math.exp(-(y - tr) / 30) * Math.sin((y - tr) * 0.32);
        ink[I(Math.max(5, Math.min(58, Math.round(x0 + a))), y)] = 1;
        if (a > 0) for (let x = x0; x <= x0 + a && x < 59; x++) ink[I(x, y)] = 1;
      }
    }
    const dust = new Set();
    for (let i = 0; i < 14; i++) dust.add(I(4 + Math.floor(r() * 56), 4 + Math.floor(r() * 56)));
    return bake(H, (x, y) => {
      const b = bez(x, y);
      if (b < 4) return shade([32, 32, 32], b < 1 ? 0.9 : 1);
      let c = mix([206, 212, 196], [186, 194, 178], c01(Math.hypot(x - 32, y - 32) / 40));
      if (ink[I(x, y)]) c = [44, 50, 52];
      const g = smooth(0.4, 0.15, Math.abs((x - y * 0.7 + 4) / 64 - 0.25)) * 0.22;
      c = mix(c, [246, 250, 252], g + smooth(30, 4, y) * 0.06);
      if (dust.has(I(x, y))) c = mix(c, [236, 232, 222], 0.6);
      return c;
    }, 0.6, { cavity: 0.15 });
  };

  // Olive drab on the recorder's aluminium case: a dead-matt military coat over yellow chromate primer, scuffed and
  // scratched through to bright aluminium where it was slid into trucks and dropped on gravel (aluminium does not
  // rust, the scars stay silver), two dents, field dust settled in the paint grain and caked in the scratches.
  T['rig_floor/olive'] = () => coat({
    seed: 3951, base: [90, 95, 61], primer: [150, 150, 96], bare: [170, 172, 168], rustC: [0, 0, 0], oilC: [40, 40, 32], dirtC: [150, 138, 108],
    wave: 0.5, scale: 0.12, brushAmp: 0, tone: 0.07, chips: 4, chip: [0.8, 1.6], runs: 0, noRust: true, k: 0.7,
    marks: ({ r, H, D, S }) => {
      for (let g = 0; g < 3; g++) {             // sets of parallel scrapes where the case slid on a truck bed
        const x = r() * 64, y = r() * 64, a = (r() - 0.5) * 0.5 + (g === 1 ? 1.4 : 0), n = 2 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) scrape(H, S, x + i * 1.6 * -Math.sin(a) + r(), y + i * 1.6 * Math.cos(a), 10 + r() * 16, a + (r() - 0.5) * 0.06, 0.25);
      }
      for (let i = 0; i < 2; i++) scrape(H, S, r() * 64, r() * 64, 3 + r() * 3, r() * 6.283, 0.5);
      for (let i = 0; i < 2; i++) { const x = r() * 64, y = r() * 64, s = 3 + r() * 3; dab(H, x, y, s, -1.1); dab(H, x, y, s * 1.4, 0.3); }
      const dust = fbm(3952, 64, 64, [16, 4], [1, 0.6]);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) D.add(x, y, c01((dust(x, y) - 0.15) * 1.6) * 0.45 + c01(S.at(x, y)) * 0.25);
    },
  });

  // The flare tip barrel, 310 stainless after years in the flame (the sides take the texture's top as the top of the
  // tip): rolled plate with a slow wave, bright where it stays cool at the foot, then straw, brown, the purple and
  // blue bands of thicker oxide and at the top a dark scale cracked into plates, some flaked off; the fronts between
  // the colours ragged where the flame licked lower, soot over the scale and washed down in streaks by rain.
  T['rig_floor/flare_steel'] = () => {
    const W = 64, H = field(W, W), r = rng(3961), warp = fbm(3962, W, W, [32, 16, 8, 4], [1, 0.7, 0.45, 0.2]);
    const l1 = vnoise(r, W, 1, 16), l2 = vnoise(r, W, 1, 6), l3 = vnoise(r, W, 1, 3), lick = (x) => l1(x, 0) * 0.3 + l2(x, 0) * 0.4 + l3(x, 0) * 0.3;
    const grain = vnoise(r, W / 16, W, 1), mott = fbm(3965, W, W, [8, 3], [1, 0.6]);
    const rain = vnoise(r, W, W / 8, 2), plates = cells(W, W, 40, 3963, 1, 1.4), roll = fbm(3964, W, W, [32, 8], [1, 0.3]);
    const STOPS = [[0, [150, 147, 142]], [0.34, [152, 146, 136]], [0.44, [170, 150, 106]], [0.54, [140, 106, 76]], [0.63, [106, 88, 110]], [0.73, [86, 96, 124]], [0.83, [58, 56, 62]], [1, [40, 38, 42]]];
    const heat = (x, y) => 1 - (y + 0.5) / W + warp(x, y) * 0.16 + (lick(x) - 0.5) * 0.14;
    const pal = (t) => { for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) return mix(STOPS[i - 1][1], STOPS[i][1], smooth(STOPS[i - 1][0], STOPS[i][0], t)); return STOPS[STOPS.length - 1][1]; };
    const pit = field(W, W);
    for (let i = 0; i < 16; i++) { const x = r() * W, y = r() * 26; dab(pit, x, y, 0.6 + r() * 0.7, 1); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = heat(x, y), p = plates(x, y), sc = smooth(0.8, 0.88, t);
      H.set(x, y, roll(x, y) * 0.6 + sc * ((p.gap < 1.1 ? -0.8 : 0.35) + (p.site.v < 0.25 ? -0.5 : 0)) - c01(pit.at(x, y)) * 0.8);
    }
    return bake(H, (x, y) => {
      const t = heat(x, y), p = plates(x, y), sc = smooth(0.8, 0.88, t);
      let c = shade(pal(t + mott(x, y) * 0.04), 1 + (grain(x / 16, y) - 0.5) * 0.06 * (1 - sc));
      const wash = smooth(0.62, 0.85, rain(x, y / 8)) * smooth(0.3, 0.6, t) * (1 - smooth(0.75, 0.9, t));
      if (wash > 0) c = mix(c, [70, 64, 60], wash * 0.35);
      if (sc > 0.3 && p.site.v < 0.25) c = mix(c, [76, 84, 104], 0.7);
      if (sc > 0.3 && p.gap < 1.1) c = shade(c, 0.6);
      const soot = smooth(0.7, 0.95, t) * c01(0.4 + warp(x, y) * 1.5) + smooth(0.62, 0.95, t) * smooth(0.55, 0.75, rain(x, y / 8)) * 0.5;
      if (soot > 0.03) c = mix(c, [26, 24, 24], Math.min(0.75, soot));
      if (pit.at(x, y) > 0.3) c = shade(c, 0.75);
      return c;
    }, 0.7, { gloss: 0.12, cavity: 0.15 });
  };
  // The top of the retention ring seen from above (the 16 px drawing scaled 4x about the same centre): the rim of the
  // barrel wall in black heat scale crazed by cracks, the ring of twelve retention tabs bent in over the bore with
  // the dark showing between them, and the bore going black, its far wall catching the light and the near one in
  // shadow, soot over all of it.
  T['rig_floor/flare_top'] = () => {
    const W = 64, H = field(W, W), crack = cells(W, W, 30, 3972), soot = fbm(3973, W, W, [16, 6], [1, 0.5]);
    const at = (x, y) => { const dx = x + 0.5 - 32, dy = y + 0.5 - 32; return { q: Math.hypot(dx, dy) / 4, t: Math.atan2(dy, dx) }; };
    const tab = (t) => Math.abs(wd(t * 12 / (2 * Math.PI) + 0.25, 1)) < 0.3;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { q, t } = at(x, y);
      H.set(x, y, q > 6.4 ? 1.4 - (crack(x, y).gap < 0.9 ? 0.5 : 0) : q > 5 ? (tab(t) ? 0.9 + (q - 5) * 0.2 : -0.4) : -1.2 - (5 - q) * 0.1);
    }
    return bake(H, (x, y) => {
      const { q, t } = at(x, y), s = c01(0.35 + soot(x, y)), k = crack(x, y);
      if (q > 6.4) return mix(k.gap < 0.9 ? [36, 32, 34] : mix([64, 60, 64], [74, 66, 60], k.site.v), [30, 28, 28], s * 0.5);
      if (q > 5) return tab(t) ? mix([72, 66, 66], [34, 32, 32], s * 0.6) : [26, 24, 24];
      const lit = c01(Math.cos(t - Math.PI / 4)) * smooth(3, 5, q);
      return mix([14, 12, 12], [52, 46, 44], lit * 0.8);
    }, 0.6, { cavity: 0.15 });
  };
  // Pilot flames, self-lit: tongues of burning gas rising and tearing at their tips, white-yellow where the mixture
  // burns hottest, yellow through the body, orange and red at the ragged edges.
  T['rig_floor/pilot_flame'] = () => {
    const W = 64, im = img(W, W), r = rng(3981);
    const a = vnoise(r, W, W / 4, 4), b = vnoise(r, W, W / 3, 2), sway = fbm(3982, W, W, [32, 16], [1, 0.5]);
    const RAMP = [[0, [196, 66, 22]], [0.3, [238, 124, 34]], [0.55, [255, 188, 66]], [0.78, [255, 230, 128]], [1, [255, 250, 212]]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const xs = x + sway(x, y) * 10, v = c01(0.62 * a(xs, y / 4) + 0.38 * b(xs, y / 3) + 0.08);
      let c = RAMP[0][1];
      for (let i = 1; i < RAMP.length; i++) if (v >= RAMP[i - 1][0]) c = mix(RAMP[i - 1][1], RAMP[i][1], c01((v - RAMP[i - 1][0]) / (RAMP[i][0] - RAMP[i - 1][0])));
      put(im, x, y, c);
    }
    return im;
  };
  const MAT = {
    rr: { tex: 'rig_floor/rig_red', P: 16 }, grat: { tex: 'rig_floor/grating', P: 16 }, mud: { tex: 'rig_floor/mud', P: 16 },
    olv: { tex: 'rig_floor/olive', P: 16 }, fs: { tex: 'rig_floor/flare_steel', P: 16 }, pf: { tex: 'rig_floor/pilot_flame', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function mudTank(level) {
    const m = mk('rig_floor/rig_red');
    m.box('floor', [0, 0, 0], [16, 1, 16], 'rr');
    m.box('wall_n', [0, 1, 0.4], [16, 14, 0.9], 'rr', { split: '' });
    m.box('wall_s', [0, 1, 15.1], [16, 14, 15.6], 'rr', { split: '' });
    m.box('wall_w', [0, 1, 0.9], [0.6, 14, 15.1], 'rr', { split: '' });
    m.box('wall_e', [15.4, 1, 0.9], [16, 14, 15.1], 'rr', { split: '' });
    // outside stiffeners and the top angle
    for (const x of [4, 11.4]) {
      m.box(`stiff_n_${x}`, [x, 1, 0], [x + 0.6, 14, 0.4], 'rr', { split: '' });
      m.box(`stiff_s_${x}`, [x, 1, 15.6], [x + 0.6, 14, 16], 'rr', { split: '' });
    }
    if (level > 0) m.box('mud', [0.6, 1, 0.9], [15.4, 1 + level * 1.8, 15.1], 'mud', { split: '', hide: ['north', 'south', 'east', 'west', 'down'] });
    m.box('grating', [0, 14, 0], [16, 14.4, 16], 'grat', { split: '' });
    // agitator: gearbox and motor on the grating over the middle
    m.box('gearbox', [6, 14.4, 6], [10, 16, 10], 'green', { split: '' });
    m.box('motor', [10, 14.6, 6.8], [14, 16, 9.2], 'green', { split: '' });
    m.box('agitator_shaft', [7.6, 3, 7.6], [8.4, 14, 8.4], 'st', { split: '' });
    // mud gun on its swivel at the east end, the suction at the foot of the north wall
    m.box('mud_gun', [13, 14.4, 12], [14, 16, 13], 'st', { split: '' });
    m.box('suction', [3, 1.4, 0], [5.4, 3.8, 0.4], 'st', { split: '' });
    m.box('level_board', [8.6, 9, 0.1], [11, 13.6, 0.4], 'yel_cnd', { split: '' });
    return m;
  }
  MAT.yel_cnd = { tex: 'candu_reactor/yellow', P: 16 };

  function console(on) {
    const m = mk('rig_floor/rig_red');
    m.box('pedestal', [4, 0, 6], [12, 8, 13], 'ci');
    m.box('desk', [0, 8, 2], [16, 13, 15], 'rr');
    m.box('desk_top', [0, 13, 1], [16, 13.6, 13], 'ci', { split: '' });
    m.plate('cabinet', [0, 13.6, 9], [16, 29.6, 15], 'rr', 'north', 'rig_floor/console_face');
    m.box('hood', [0, 29.6, 6], [16, 32, 15], 'rr');
    m.box('hood_lip', [0, 31.2, 4], [16, 32, 6], 'rr', { split: '' });
    // the brake lever on the west and the two throttles on the desk
    m.box('brake_lever_base', [0.6, 13.6, 4], [2.4, 15, 6], 'ci', { split: '' });
    m.box('brake_lever', [1.1, 15, 4.6], [1.9, 22, 5.4], 'bright', { split: '', rot: { axis: 'x', angle: -22.5, origin: [1.5, 15, 5] } });
    m.box('brake_knob', [0.8, 21.4, 2.2], [2.2, 22.8, 3.6], 'soot', { split: '' });
    for (const x of [10, 12.4]) m.box(`throttle_${x}`, [x, 13.6, 5], [x + 1, 16, 6], 'soot', { split: '' });
    // lamps over the face: green power, yellow alarm, red trip, white horn
    ['green', 'yel_cnd', 'red', 'bright'].forEach((mat, i) => {
      const x = 3 + i * 3.3;
      m.box((on ? 'glow_' : '') + `lamp_${i}`, [x, 27.4, 8.6], [x + 1.2, 28.6, 9], on ? mat : 'soot', { split: '' });
    });
    return m;
  }

  function recorder(on) {
    const m = mk('rig_floor/olive');
    m.box('case', [1, 0, 2], [15, 7, 15], 'olv');
    m.box('case_rim', [0.8, 6.4, 1.8], [15.2, 7, 15.2], 'soot', { split: '' });
    m.box('keypad', [3, 7, 4], [13, 7.3, 9], 'soot', { split: '' });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) m.box(`key_${i}_${j}`, [3.6 + i * 2.4, 7.3, 4.6 + j * 2.2], [5.2 + i * 2.4, 7.6, 6.2 + j * 2.2], 'bright', { split: '' });
    m.plate('lid', [1, 7, 13], [15, 19, 14.4], 'olv', 'north', 'rig_floor/recorder_screen', { rot: { axis: 'x', angle: -22.5, origin: [8, 7, 14] } });
    m.box('paper_slot', [10, 7, 10], [14, 7.4, 12.4], 'bright', { split: '' });
    m.box((on ? 'glow_' : '') + 'lamp_power', [13.2, 7, 3], [14.2, 7.6, 4], on ? 'green' : 'soot', { split: '' });
    // cable reel of the spread on the east side
    m.prism('reel', 'x', [6, 8], 3.8, 15, 16, 'ci', { ends: ['east'] });
    m.box('cable', [15.2, 2.4, 4.6], [16, 9.6, 11.4], 'soot', { split: '' });
    return m;
  }

  function flareTip(lit) {
    const m = mk('rig_floor/flare_steel');
    m.prismY('flange', [8, 8], 4.6, 0, 1, 'ci');
    m.prismY('barrel', [8, 8], 3.6, 1, 12, 'fs', { tex: 'rig_floor/flare_steel' });
    m.prismY('retention_ring', [8, 8], 4.1, 12, 13, 'fs', { cap: 'rig_floor/flare_top' });
    m.prismY('steam_ring', [8, 8], 5.2, 9.6, 10.6, 'st');
    for (const [x, z] of [[8, 2.4], [8, 13.6], [2.4, 8], [13.6, 8]]) m.box(`steam_nozzle_${x}_${z}`, [x - 0.4, 10.6, z - 0.4], [x + 0.4, 12.6, z + 0.4], 'st', { split: '' });
    m.box('steam_riser', [12.6, 0, 12.6], [13.6, 10, 13.6], 'st', { split: '' });
    for (const [k, x, z] of [[0, 2.4, 3.4], [1, 13.6, 3.4], [2, 2.4, 12.6]]) {
      m.box(`pilot_${k}`, [x - 0.5, 1, z - 0.5], [x + 0.5, 13, z + 0.5], 'st', { split: '' });
      m.box(`pilot_head_${k}`, [x - 0.8, 13, z - 0.8], [x + 0.8, 14, z + 0.8], 'ci', { split: '' });
      m.box((lit ? 'glow_' : '') + `pilot_flame_${k}`, [x - 0.6, 14, z - 0.6], [x + 0.6, 15.6, z + 0.6], lit ? 'pf' : 'soot', { split: '' });
    }
    return m;
  }

  const BUILDS = {
    mud_tank: { model: () => mudTank(4) },
    mud_tank_empty: { model: () => mudTank(0) },
    mud_tank_full: { model: () => mudTank(7) },
    drillers_console: { model: () => console(false) },
    drillers_console_on: { model: () => console(true) },
    seismic_recorder: { model: () => recorder(false) },
    seismic_recorder_on: { model: () => recorder(true) },
    flare_tip: { model: () => flareTip(false) },
    flare_tip_lit: { model: () => flareTip(true) },
  };
  const CAT = { mud: 'drilling', dri: 'drilling', sei: 'oil_exploration', fla: 'flare' };

  window.RIG = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, CAT[id.slice(0, 3)], id, BUILDS[id].java),
    preview(root) {
      let m = mudTank(4), x = 0;
      for (const id of ['mud_tank_full', 'drillers_console_on', 'seismic_recorder_on', 'flare_tip_lit']) m = m.merge(BUILDS[id].model(), (x += 20), 0, 0, id + '_');
      return PCART.realize(root, m, 'rig_floor_preview');
    },
  };
})();
