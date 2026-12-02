// M10 operations, fire water, flare and spill response equipment not yet in the mod, hand-authored (replaces the
// spec_ops.py, spec_environment.py, spec_oilgas.py and spec_petrochem.py placeholders): caustic scrubber and fan,
// oiled gravel and sand, fire hydrant, fire water pumps and impeller, foam chamber and proportioner, flare
// ignition panel, knockout and seal drums, manway and cover, patrol checkpoint, permit board,
// portable ventilator and fan, rescue tripod and winch drum, valve test bench, hazard signs, UN
// placard, boom anchor, oil boom pieces, oil skimmer and drum.
// Run headless: node art/tools/pcart_headless.js <repo> ops/m10_safety.author.js M10S --paint
//
// Front to the north; wall pieces hang on the south face (backs at z 16). Pivots as the placeholders: scrubber fan
// about y through (8, 8) at y 28..30; pump impeller about z through (8, 6.5); manway cover on its hinge at x 1,
// about y; ventilator fan about z through (8, 8); tripod drum about x through (y 17, z 12.5); skimmer drum about x
// through (y 4, z 5).
(function () {
  const { rng, img, put, mix, vnoise } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps, cells } = PCART.relief;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm10ops/', T = {};
  const W = 64, wd = (d, n) => d - n * Math.round(d / n), clamp01 = (v) => Math.max(0, Math.min(1, v));

  // ---- local relief helpers (the painters of the shared materials are private to pcart.js)
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  function chips(list, seed, w) {
    const jag = fbm(seed, w, w, [8, 4, 2], [1, 0.6, 0.3]);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, w), wd(y + 0.5 - cy, w) * 1.3) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  const streaks = (seed, g, sx) => { const n = vnoise(rng(seed), W / sx, W, g); return (x, y) => n(x / sx, y); };
  const setA = (im, x, y, a) => { im.d[(y * im.w + x) * 4 + 3] = Math.max(0, Math.min(255, Math.round(a * 255))); };

  // Enamel brushed on rolled sheet steel (fire-engine red, safety orange): brush furrows along x, a sag where the
  // coat ran, chips knocked through the grey primer to the steel with rust round them and run down below.
  function painted(base, seed, o) {
    return () => {
      const r = rng(seed), H = field(W, W), R = field(W, W), G = field(W, W);
      const brush = streaks(seed + 1, 2, 8), fine = streaks(seed + 2, 1, 4), wave = fbm(seed + 3, W, W, [32, 16], [1, 0.5]), flakes = [];
      for (let i = 0; i < o.chips; i++) {
        const s = 0.9 + r() * 1.6, cx = r() * W, cy = r() * W;
        flakes.push([cx, cy, s]);
        dab(R, cx, cy, s * 2.2, 0.45);
        smear(R, cx, cy + s, 4 + r() * 9, 0.5 + s * 0.35, o.rust, r);
      }
      const chip = chips(flakes, seed + 5, W);
      { const sx = r() * W, sy = r() * 30, hw = 2, len = 8;
        for (let t = 0; t < len; t++) {
          const w = hw * (0.75 + 0.25 * t / len);
          for (let j = -3; j <= 3; j++) { const q = Math.abs(j + 0.5) / w; if (q < 1) G.add(sx + j, sy + t, (1 - q * q) * (0.3 + 0.4 * t / len)); }
        }
        dab(G, sx + 0.5, sy + len, hw * 1.1, 0.7); }
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const k = chip(x, y);
        H.set(x, y, wave(x, y) * 0.8 + (brush(x, y) - 0.5) * 0.35 + (fine(x, y) - 0.5) * 0.15 + G.at(x, y) * 0.6 - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0));
      }
      return bake(H, (x, y) => {
        const k = chip(x, y);
        let c = k === 2 ? [84, 80, 76] : k === 1 ? [128, 126, 118] : shade(base, (1 + wave(x, y) * 0.05) * (1 - Math.min(0.05, G.at(x, y) * 0.05)));
        if (!k && brush(x, y) < 0.3) c = mix(c, [220, 190, 170], 0.06);
        const rust = Math.min(1, R.at(x, y));
        return rust > 0.05 ? mix(c, [116, 70, 44], rust * (k === 2 ? 0.8 : 0.5)) : c;
      }, 0.8, { gloss: 0.2, cavity: 0.12 });
    };
  }
  T.fire_red = painted([186, 32, 28], 39101, { chips: 4, rust: 0.9 });
  T.orange = painted([232, 110, 30], 39102, { chips: 3, rust: 0.6 });

  // PVC sheet: extruded, so the faint draw lines run along x; satin skin, a few handling scuffs, a fade in the sun.
  T.pvc_blue = () => {
    const H = field(W, W), r = rng(39103), draw = streaks(39104, 1, 16), fade = fbm(39105, W, W, [32, 16], [1, 0.6]), sc = field(W, W);
    for (let i = 0; i < 9; i++) { const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 0.3, len = 5 + r() * 12; for (let t = 0; t < len; t++) { sc.add(x0 + t, y0 + t * a, 0.7); H.add(x0 + t, y0 + t * a, -0.2); } }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, (draw(x, y) - 0.5) * 0.3 + fade(x, y) * 0.3);
    return bake(H, (x, y) => {
      let c = shade([110, 150, 190], 1 + fade(x, y) * 0.07);
      if (sc.at(x, y) > 0.3) c = mix(c, [190, 210, 226], 0.45);
      return c;
    }, 0.6, { gloss: 0.3 });
  };

  // Oil on beach material (spill response): oil settles in the hollows between grains and stones. Fresh (age 0) it is
  // black and wet with a purple rainbow film at the edge of a slick; weathered (1) it is brown and dull; dried (2) it
  // is a tarry crust in patches. The same base for the three ages, only the slick differs.
  const oilOn = (c, m, age) => {
    const wet = smooth(0, 0.22, m), edge = smooth(0, 0.05, m) * (1 - smooth(0.05, 0.14, m));
    const col = [[22, 20, 22], [44, 36, 28], [62, 48, 34]][age], op = [0.88, 0.78, 0.6][age];
    let o = mix(c, col, wet * op);
    if (age < 2) o = mix(o, [92, 70, 118], edge * (age === 0 ? 0.45 : 0.15));
    return o;
  };
  const THR = [0.42, 0.6, 0.8];
  const oiled = (kind, age) => () => {
    const H = field(W, W), oil = fbm(39113, W, W, [32, 16, 8, 4], [1, 0.8, 0.5, 0.3]);
    if (kind === 'gravel') {
      const c = lumps(W, 100, 39111, 2.2, 4.4, 0.8), PAL = [[118, 114, 108], [142, 138, 130], [98, 96, 94], [152, 142, 124], [112, 108, 106], [132, 128, 120]];
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, c(x, y).h);
      return bake(H, (x, y) => {
        const p = c(x, y), m = oil(x, y) + p.crev * 0.5 - THR[age] + 0.3;
        return oilOn(shade(PAL[Math.floor(p.site.v * PAL.length)], 1.05 + p.site.u * 0.2), m, age);
      }, 1.0, { cavity: 0.2 });
    }
    // sand: wind ripples across a flat, a few pebbles and shell chips
    const rip = fbm(39114, W, W, [16, 8], [1, 0.6]), peb = lumps(W, 9, 39115, 1.8, 3.2, 0.8), fine = fbm(39116, W, W, [2, 1], [0.4, 0.25]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const pb = peb(x, y);
      H.set(x, y, Math.sin((y + rip(x, y) * 7) * 1.05 + x * 0.12) * 0.35 + fine(x, y) * 0.5 + (pb.h > 0 ? pb.h * 0.9 : 0));
    }
    const PP = [[168, 156, 142], [186, 170, 120], [226, 220, 204], [140, 126, 108]];
    return bake(H, (x, y) => {
      const pb = peb(x, y);
      let c = shade([206, 190, 140], 1 + rip(x, y) * 0.06 + fine(x, y) * 0.15);
      if (pb.h > 0) c = shade(PP[Math.floor(pb.site.v * PP.length)], 0.95);
      return oilOn(c, oil(x, y) - THR[age] + 0.3 + (H.at(x, y) < -0.1 ? 0.15 : 0), age);
    }, 0.8, { cavity: 0.18 });
  };
  for (let a = 0; a < 3; a++) { T['gravel' + a] = oiled('gravel', a); T['sand' + a] = oiled('sand', a); }

  // Cork board: granulated bark, every granule a small dome with its own warm tone, the dark lenticel pores of the
  // bark running vertical in it, pin holes from the permits hung on it.
  T.cork = () => {
    const c = cells(W, W, 280, 39121), H = field(W, W), A = field(W, W), r = rng(39123), sh = fbm(39124, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = c(x, y); H.set(x, y, 0.5 * smooth(0, 1.8, p.gap) + p.site.v * 0.5 - 0.3 * smooth(2.4, 0.5, p.d)); }
    for (let i = 0; i < 50; i++) { const x0 = r() * W, y0 = r() * W, len = 2 + r() * 3; for (let t = 0; t < len; t++) { H.add(x0, y0 + t, -0.6); A.add(x0, y0 + t, 1); } }
    for (let i = 0; i < 6; i++) { const x0 = r() * W, y0 = r() * W; dab(H, x0, y0, 1.2, -1.2); dab(A, x0, y0, 1.2, 1.4); }
    return bake(H, (x, y) => {
      const p = c(x, y);
      let col = mix([186, 140, 92], [150, 108, 68], p.site.u);
      col = shade(col, (0.98 + p.site.v * 0.2) * (1 + sh(x, y) * 0.06));
      return A.at(x, y) > 0.2 ? mix(col, [70, 46, 28], Math.min(0.85, A.at(x, y))) : col;
    }, 0.9, { cavity: 0.2 });
  };

  // ---- text (a 3 x 5 bitmap font smoothed into round strokes) for the plates
  const FONT = { 0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001111001111', 4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001001001001', 8: '111101111101111', 9: '111101111001111' };
  function glyphCov(cov, w, ch, gx, gy, s) {
    const bits = FONT[ch], bit = (i, j) => (i < 0 || j < 0 || i > 2 || j > 4) ? 0 : +bits[j * 3 + i];
    for (let py = Math.floor(gy - s); py < gy + 6 * s; py++) for (let px = Math.floor(gx - s); px < gx + 4 * s; px++) {
      if (px < 0 || py < 0 || px >= w) continue;
      const u = (px + 0.5 - gx) / s - 0.5, v = (py + 0.5 - gy) / s - 0.5, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j;
      const c = (bit(i, j) * (1 - fu) + bit(i + 1, j) * fu) * (1 - fv) + (bit(i, j + 1) * (1 - fu) + bit(i + 1, j + 1) * fu) * fv;
      const k = smooth(0.38, 0.62, c), idx = py * w + px;
      if (idx < cov.length && k > cov[idx]) cov[idx] = k;
    }
  }
  const text = (cov, w, str, cx, y0, s, gap) => { const tw = str.length * 3 * s + (str.length - 1) * gap; for (let i = 0; i < str.length; i++) glyphCov(cov, w, str[i], cx - tw / 2 + i * (3 * s + gap), y0, s); };

  // Permit cards pinned on the cork: two sheets of paper (transparent around), a red printed head, lines of typed
  // text in words, a round stamp over one, a pin hole at the top.
  T.permit = () => {
    const Wd = 64, H = field(Wd, Wd), ink = new Float32Array(Wd * Wd), head = new Float32Array(Wd * Wd), stamp = new Float32Array(Wd * Wd), r = rng(39122), pap = fbm(39125, Wd, Wd, [16, 8, 2], [1, 0.6, 0.3]), alpha = new Float32Array(Wd * Wd);
    for (const x0 of [4, 36]) {
      for (let y = 8; y < 56; y++) for (let x = x0; x < x0 + 24; x++) {
        alpha[y * Wd + x] = 1;
        const dedge = Math.min(x - x0, x0 + 23 - x, y - 8, 55 - y);
        H.set(x, y, 0.25 + 0.4 * smooth(0, 3, dedge) + (x0 === 4 ? 0 : 0.15 * smooth(0, 20, 55 - y)));
        if (y < 16) head[y * Wd + x] = 1;
      }
      for (let ly = 22; ly < 54; ly += 4) {
        let x = x0 + 3;
        while (x < x0 + 21) {
          const len = 3 + Math.floor(r() * 8); if (x + len > x0 + 21) break;
          for (let k = 0; k < len; k++) if (k % 3 !== 2 || r() < 0.4) for (let j = 0; j < 2; j++) ink[(ly + j) * Wd + x + k] = 0.85 + r() * 0.15;
          x += len + 2;
        }
      }
      for (let y = 11; y < 13; y++) for (let x = x0 + 3; x < x0 + 21; x++) if ((x - x0) % 5 !== 0 && r() < 0.8) head[y * Wd + x] = 0;   // title letters out of the red band
    }
    const sx = 20, sy = 46;
    for (let y = 0; y < Wd; y++) for (let x = 0; x < Wd; x++) { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (d < 7.2 && d > 5.2 && alpha[y * Wd + x]) stamp[y * Wd + x] = 0.6 * (1 - 0.4 * pap(x, y)); }
    for (const [px, py] of [[16, 11], [48, 11]]) dab(H, px, py, 1.3, -1.2);
    const im = bake(H, (x, y) => {
      let c = shade([230, 230, 220], 1 + pap(x, y) * 0.04);
      if (head[y * Wd + x]) c = mix(c, [200, 40, 34], 0.92);
      if (ink[y * Wd + x]) c = mix(c, [40, 40, 44], ink[y * Wd + x] * 0.9);
      if (stamp[y * Wd + x]) c = mix(c, [60, 80, 160], stamp[y * Wd + x]);
      return c;
    }, 0.6, { cavity: 0.05 });
    for (let y = 0; y < Wd; y++) for (let x = 0; x < Wd; x++) setA(im, x, y, alpha[y * Wd + x]);
    return im;
  };

  // Plates are printed in enamel on steel: flat colour, a black rim, chips and rust under the screws.
  const polyD = (pts) => {
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const E = pts.map((p, i) => { const q = pts[(i + 1) % pts.length], dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy); let nx = -dy / l, ny = dx / l; if ((cx - p[0]) * nx + (cy - p[1]) * ny < 0) { nx = -nx; ny = -ny; } return [p[0], p[1], nx, ny]; });
    return (x, y) => Math.min(...E.map(([px, py, nx, ny]) => (x - px) * nx + (y - py) * ny));
  };
  const aa = (d) => clamp01(0.5 + d);
  // NFPA 704 diamond on a sheet-steel plate, the cut corners of the diamond transparent.
  T.diamond = () => {
    const H = field(W, W), wear = fbm(39131, W, W, [16, 8, 4], [1, 0.6, 0.3]), r = rng(39132), R = field(W, W);
    const num = new Float32Array(W * W), nb = new Float32Array(W * W), ny = new Float32Array(W * W), alpha = new Float32Array(W * W);
    text(num, W, '3', 32, 9, 2.4, 0); text(nb, W, '2', 15, 25.5, 2.4, 0); text(ny, W, '1', 49, 25.5, 2.4, 0);
    for (let i = 0; i < 3; i++) { const cx = 14 + r() * 36, cy = 32 + (r() - 0.5) * 20; dab(R, cx, cy, 1.4, 0.5); smear(R, cx, cy + 1, 5 + r() * 5, 0.7, 0.8, r); }
    const im = bake(H, (x, y) => {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, s = Math.abs(dx) + Math.abs(dy), edge = (32 - s) / 1.414;
      alpha[y * W + x] = aa(edge);
      let c = dy < 0 && Math.abs(dx) < -dy ? [200, 34, 30] : dy > 0 && Math.abs(dx) < dy ? [240, 240, 236] : dx < 0 ? [40, 80, 190] : [236, 200, 30];
      if (Math.abs(s - 29.6) < 2.4 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 1.2 || edge < 3.4) c = [20, 20, 20];
      const k = Math.max(num[y * W + x], nb[y * W + x], ny[y * W + x]);
      if (k) c = mix(c, [20, 20, 20], k);
      c = shade(c, 1 + wear(x, y) * 0.06);
      return R.at(x, y) > 0.1 ? mix(c, [116, 70, 44], Math.min(0.7, R.at(x, y))) : c;
    }, 0.4, { gloss: 0.15 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) setA(im, x, y, alpha[y * W + x]);
    return im;
  };
  // UN number plate, orange with a black rim and bar: the hazard number over the substance number (33 over 1203,
  // gasoline).
  T.un = () => {
    const w = 64, h = 32, H = field(w, h), cov = new Float32Array(w * h), wear = fbm(39141, w, h, [16, 8], [1, 0.6]), R = field(w, h), r = rng(39142);
    text(cov, w, '33', 32, 3.5, 2.2, 2); text(cov, w, '1203', 32, 18.5, 2.2, 2);
    dab(R, 9, 8, 1.4, 0.5); smear(R, 9, 9, 6, 0.7, 0.8, r);
    return bake(H, (x, y) => {
      let c = shade([232, 120, 30], 1 + wear(x, y) * 0.05);
      if (x < 3 || x > 60 || y < 3 || y > 28 || (y >= 15 && y < 17)) c = [20, 20, 20];
      if (cov[y * w + x]) c = mix(c, [20, 20, 20], cov[y * w + x]);
      return R.at(x, y) > 0.1 ? mix(c, [116, 70, 44], Math.min(0.7, R.at(x, y))) : c;
    }, 0.4, { gloss: 0.15 });
  };

  // ISO 7010 style signs on enamelled steel plates 128 px square: white field, rolled rim, four screws at the
  // corners with rust running from them, dust gathered at the bottom.
  const sign = (kind) => () => {
    const S = 128, H = field(S, S), R = field(S, S), r = rng(39150), dust = fbm(39151, S, S, [32, 16, 8], [1, 0.7, 0.4]);
    const tri = polyD([[64, 12], [124, 112], [4, 112]]), diam = polyD([[64, 8], [120, 64], [64, 120], [8, 64]]);
    const bar = (x, y, y0, y1, w0, w1) => { if (y < y0 - 0.5 || y > y1 + 0.5) return 0; const t = clamp01((y - y0) / (y1 - y0)), hw = w0 + (w1 - w0) * t; return aa(hw - Math.abs(x + 0.5 - 64)) * aa(Math.min(y - y0, y1 - y) + 0.5); };
    const dot = (x, y, cy, rr) => aa(rr - Math.hypot(x + 0.5 - 64, y + 0.5 - cy));
    const colour = (x, y) => {
      const dx = x + 0.5 - 64, dy = y + 0.5 - 64, d = Math.hypot(dx, dy);
      let c = [244, 244, 240], print = 0;
      const lay = (col, k) => { c = mix(c, col, k); if (k > 0.5) print = 1; };
      if (kind === 'warning') {
        const t = tri(x + 0.5, y + 0.5); lay([20, 20, 20], aa(t)); lay([240, 200, 30], aa(t - 9));
        lay([20, 20, 20], Math.max(bar(x, y, 50, 84, 6.5, 3.5), dot(x, y, 98, 5.5)));
      } else if (kind === 'forbid') {
        lay([210, 30, 28], aa(52 - d) * aa(d - 40));
        lay([210, 30, 28], aa(5.5 - Math.abs(dx - dy) / 1.414) * aa(44 - d));
      } else if (kind === 'mandatory') {
        lay([30, 80, 180], aa(52 - d));
        lay([244, 244, 240], Math.max(bar(x, y, 32, 78, 8, 5), dot(x, y, 94, 7)) * aa(52 - d));
      } else {
        const t = diam(x + 0.5, y + 0.5); lay([210, 30, 28], aa(t) * aa(11 - t)); lay([244, 244, 240], aa(t - 11));
        lay([20, 20, 20], Math.max(bar(x, y, 38, 76, 6, 3.5), dot(x, y, 92, 5.5)) * aa(t - 11));
      }
      return { c, print };
    };
    for (const [sx, sy] of [[10, 10], [118, 10], [10, 118], [118, 118]]) { dab(H, sx, sy, 4, -1.4); dab(R, sx, sy, 4.5, 0.55); smear(R, sx, sy + 3, 8 + r() * 8, 1.6, 0.9, r); }
    for (let i = 0; i < 4; i++) dab(R, 20 + r() * 90, 126, 1.8, 0.8);
    const C = [];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const de = Math.min(x, y, S - 1 - x, S - 1 - y), cc = colour(x, y);
      C.push(cc.c);
      H.add(x, y, (de < 2.5 ? -0.8 : 0) + smooth(2.5, 6, de) * 0.3 + cc.print * 0.5 + dust(x, y) * 0.1);
    }
    return bake(H, (x, y) => {
      const de = Math.min(x, y, S - 1 - x, S - 1 - y);
      let c = C[y * S + x];
      c = mix(c, [186, 180, 164], clamp01((y - 70) / 58) * (0.5 + dust(x, y) * 0.8) * 0.2);
      if (de < 2.5) c = mix(c, [150, 150, 144], 0.6);
      return R.at(x, y) > 0.08 ? mix(c, [116, 70, 44], Math.min(0.75, R.at(x, y))) : c;
    }, 0.6, { gloss: 0.18, cavity: 0.1 });
  };
  T.sign_warning = sign('warning'); T.sign_forbid = sign('forbid'); T.sign_mandatory = sign('mandatory'); T.sign_ghs = sign('ghs');

  // Woven guard wire, galvanised: round wires over and under at every crossing, dark gaps, zinc spangle.
  T.mesh = () => {
    const w = 32, H = field(w, w), sp = fbm(39161, w, w, [8, 4], [1, 0.6]), solid = new Uint8Array(w * w);
    const prof = (t) => Math.max(0, 1 - (t / 1.15) ** 2);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const ph = prof(wd(y + 0.5, 4)), pv = prof(wd(x + 0.5, 4)), over = ((Math.floor(x / 4) + Math.floor(y / 4)) % 2) === 0;
      const hh = Math.sqrt(ph), vv = Math.sqrt(pv);
      H.set(x, y, (over ? Math.max(hh, vv * 0.5) : Math.max(vv, hh * 0.5)) * 2 - 1);
      solid[y * w + x] = ph > 0 || pv > 0 ? 1 : 0;
    }
    return bake(H, (x, y) => solid[y * w + x] ? shade([112, 116, 118], 1 + sp(x, y) * 0.1) : [18, 20, 22], 1.2, { cavity: 0.15 });
  };

  const MATX = {
    fred: { tex: D + 'fire_red', P: 16 }, orng: { tex: D + 'orange', P: 16 }, pvcb: { tex: D + 'pvc_blue', P: 16 }, cork: { tex: D + 'cork', P: 16 },
    mesh: { tex: D + 'mesh', P: 8 }, rope: { tex: 'oil/rope', P: 16 }, gb: { tex: 'm8field/greyblue', P: 16 }, pls: { tex: 'm9chem/plastic', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const plate = (m, n, f, t, tex, uv) => m.box(n, f, t, 'light', { split: '', face: { north: { tex: D + tex, uv: uv || [0, 0, 16, 16] } } });

  // ---------------------------------------------------------------- caustic scrubber
  function scrubber(active) {
    const m = mk(D + 'pvc_blue');
    P(m, 'sump', [1, -15.99, 1.5], [14.5, -8, 14.5], 'pvcb');
    m.cylY('tower', [7.75, 8], 5.6, -8, 24, 'pvcb');
    for (const y of [-2, 10, 22]) m.ringY('flange' + y, [7.75, 8], 6, 0.5, y, y + 0.8, 'pvcb');
    m.cylY('fan_housing', [7.75, 8], 5.6, 24, 28, 'pvcb');
    m.cylY('stack', [7.75, 8], 2, 30, 31.97, 'pvcb', { cap: D + 'pvc_blue' });
    P(m, 'gas_in', [-0.03, -6, 6], [2.4, -2, 10], 'pvcb');
    P(m, 'caustic', [12, -12, 7.4], [14.5, 20, 8.6], 'p_alk');
    P(m, 'pump', [8, -15.99, 0.6], [12, -12, 4], 'blue');
    lamp(m, 'active', 3.4, 26, 2.2, 'l_g', active, 0.5);
    return m;
  }
  function scrubFan() { const m = mk(D + 'pvc_blue'); m.cylY('hub', [8, 8], 1.2, 28.22, 29.78, 'pvcb', { cap: D + 'pvc_blue' }); for (const a of [0, 45, -45, 90]) P(m, 'blade' + a, a === 90 ? [7.4, 28.6, 3] : [3, 28.6, 7.4], a === 90 ? [8.6, 29.4, 13] : [13, 29.4, 8.6], 'pvcb', { rot: a && a !== 90 ? { axis: 'y', angle: a, origin: [8, 8, 8] } : undefined }); return m; }

  // ---------------------------------------------------------------- fire water
  function hydrant() {
    const m = mk(D + 'fire_red');
    P(m, 'flange', [5, 0, 5], [11, 1, 11], 'fred');
    m.cylY('barrel', [8, 8], 2.4, 1, 11, 'fred');
    m.cylY('bonnet', [8, 8], 2, 11, 13, 'fred', { cap: D + 'fire_red' });
    P(m, 'nut', [7.2, 13, 7.2], [8.8, 15, 8.8], 'br');
    for (const s of [-1, 1]) m.prism('outlet' + s, 'x', [8, 8], 1.2, s < 0 ? 3 : 10.4, s < 0 ? 5.6 : 13, 'fred', { split: '', ends: [s < 0 ? 'west' : 'east'] });
    m.prism('pumper', 'z', [8, 7], 1.6, 3.6, 5.6, 'fred', { split: '', ends: ['north'] });
    for (const s of [-1, 1]) P(m, 'cap' + s, [s < 0 ? 2.6 : 13, 7.2, 7.2], [s < 0 ? 3 : 13.4, 8.8, 8.8], 'br');
    return m;
  }
  function firePump(jockey) {
    const m = mk(D + 'fire_red');
    FUTK.skid(m, 'skid', [0, 2], [32, 14]);
    const r = jockey ? 2.6 : 3.6;
    m.prism('volute', 'z', [8, 6.5], r + 1, 3, 10, 'fred', { split: '' });
    P(m, 'suction', [6.4, 2, -0.03], [9.6, 5 + r, 3], 'fred');
    P(m, 'discharge', [6.6, 6.5 + r, 6], [9.4, jockey ? 9.3 : 14.5, 9], 'fred');
    P(m, 'bearing', [6, 2, 10], [10, 6, 13], 'fred');
    motor(m, 'motor', 'x', [6.5, 8], jockey ? 2.4 : 3.4, 14, jockey ? 24 : 31, 'fred', { feet: false });
    P(m, 'coupling', [12, 4, 6.6], [14, 9, 9.4], 'yel');
    if (!jockey) { gauge(m, 'p_out', 12.4, 12.4, 6, 1); P(m, 'g_stem', [10, 12, 7], [12, 12.6, 7.6], 'br'); }
    return m;
  }
  function impeller() { const m = mk('material/brass'); m.prism('shaft', 'z', [8, 6.5], 0.8, -0.03, 16.03, 'bright', { split: '', ends: ['north', 'south'] }); m.prism('wheel', 'z', [8, 6.5], 3.4, 4, 6, 'br', { split: '', ends: ['north', 'south'] }); return m; }
  function foamChamber() {
    const m = mk(D + 'fire_red');
    P(m, 'mount', [2, 4, 15], [12, 12, 16], 'fred');
    P(m, 'body', [3, 5, 9], [11, 12, 15], 'fred');
    P(m, 'glass_seal', [5, 7, 8.6], [9, 10, 9], 'glass');
    m.prism('inlet', 'x', [6, 12], 1.4, -0.03, 3, 'fred', { split: '', ends: ['west'] });
    P(m, 'deflector', [3.6, 3, 10], [10.4, 5, 14], 'fred');
    P(m, 'top', [5, 12, 10], [9, 13, 14], 'fred');
    return m;
  }
  function proportioner(six) {
    const m = mk(D + 'fire_red');
    for (const [x, z] of [[2, 2], [12, 2], [2, 12], [12, 12]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 2, 4, z + 2], 'frame');
    vessel(m, 'tank', [8, 8], 6, 4, 22, 'fred', { bottom: true });
    P(m, 'label', [5, 14, 1.8], [11, 17, 2], 'wh');
    P(m, 'ratio', [6, 14.6, 1.7], [six ? 10 : 8, 15.6, 1.8], 'bk');
    P(m, 'inductor', [13, 6, 6], [16, 9, 10], 'br');
    P(m, 'water_in', [13, 6.6, 0], [15, 8.6, 6], 'p_water');
    P(m, 'foam_out', [13, 6.6, 10], [15, 8.6, 15], 'fred');
    P(m, 'fill', [7, 26, 7], [9, 28.07, 9], 'br');
    return m;
  }

  // ---------------------------------------------------------------- flare
  function ignitionPanel(pilots) {
    const m = mk('m3grid/tank');
    cabinet(m, 'cab', [1, 0, 3.4], [15, 16, 15], 'tank', { plate: true });
    for (let i = 0; i < 3; i++) lamp(m, 'pilot' + i, 4 + i * 3, 11, 3.2, 'l_a', i < pilots, 0.7);
    m.cylY('ignite', [8, 2.4], 1.2, 5, 5.01, 'red');
    P(m, 'ignite_btn', [6.8, 5.4, 2.2], [9.2, 7.8, 3.2], 'red');
    P(m, 'gas_line', [13, 0, 12], [14, 16, 13], 'p_gas');
    return m;
  }
  function koDrum(level) {
    const m = mk('m3grid/tank');
    for (const x of [-12, 24]) P(m, 'saddle' + x, [x, 0, 3], [x + 4, 4, 13], 'frame');
    drum(m, 'drum', 'x', [8.6, 8], 5.2, -14.4, 30.4, 'tank');
    P(m, 'glass', [4, 5, 2.6], [12, 12, 2.8], 'vdark');
    if (level) P(m, 'level', [4.4, 5.4, 2.5], [11.6, 5.4 + level * 1.6, 2.6], 'p_liq');
    P(m, 'inlet', [-12, 13.6, 7], [-9, 14, 9], 'p_gas');
    P(m, 'outlet', [24, 13.6, 7], [28, 14, 9], 'p_gas');
    P(m, 'drain', [7, 0, 7], [9, 3.4, 9], 'p_liq');
    return m;
  }
  function sealDrum() {
    const m = mk('m3grid/tank');
    for (const a of [45, 135, 225, 315]) m.postY('leg' + a, [8, 8], 5.4, a, 1.2, 0, 4, 'frame');
    vessel(m, 'drum', [8, 8], 6, 4, 26, 'tank', { bottom: true });
    P(m, 'glass', [7.2, 6, 1.8], [8.8, 22, 2.1], 'vdark');
    for (const y of [6, 22]) P(m, 'cock' + y, [6.8, y - 0.6, 1.4], [9.2, y + 0.6, 2.2], 'br');
    P(m, 'inlet', [-0.03, 20, 7], [2, 22, 9], 'p_gas');
    P(m, 'outlet', [7, 28, 7], [9, 30.07, 9], 'p_gas');
    P(m, 'water', [14, 6, 7], [16.03, 7.4, 8.4], 'p_water');
    return m;
  }

  // ---------------------------------------------------------------- operations
  function manway() {
    const m = mk('material/steel');
    m.prism('neck', 'z', [8, 8], 6.4, 12, 16.07, 'st', { split: '' });
    m.ring('flange', 'z', [8, 8], 7, 1.6, 11.4, 12, 'st');
    P(m, 'hinge', [0.6, 7, 11], [2, 9, 12], 'st');
    P(m, 'davit', [0.6, 9, 11.4], [1.4, 15, 12], 'st');
    return m;
  }
  function manwayCover() {
    const m = mk('material/steel');
    m.prism('cover', 'z', [8, 8], 6.6, 10, 11.4, 'st', { split: '', ends: ['north'] });
    for (let a = 0; a < 360; a += 45) { const r = a * Math.PI / 180; P(m, 'bolt' + a, [8 + Math.cos(r) * 5.8 - 0.4, 8 + Math.sin(r) * 5.8 - 0.4, 9.5], [8 + Math.cos(r) * 5.8 + 0.4, 8 + Math.sin(r) * 5.8 + 0.4, 10], 'bright'); }
    P(m, 'handle', [6, 10.6, 9.5], [10, 11.4, 10], 'st');
    P(m, 'arm', [1, 7.4, 10.4], [4, 8.6, 11.4], 'st');
    return m;
  }
  function checkpoint() { const m = mk('m8field/yellow_post'); P(m, 'tag', [6, 6, 15], [10, 10, 16], 'ypost'); P(m, 'num', [7, 7, 14.9], [9, 9, 15], 'bk'); return m; }
  function permitBoard() {
    const m = mk(D + 'cork');
    P(m, 'frame', [0, 2, 15.2], [32, 14, 16], 'wood');
    P(m, 'cork', [0.6, 2.6, 14.8], [31.4, 13.4, 15.2], 'cork');
    for (const x of [2, 10, 18, 25]) m.box('pocket' + x, [x, 3.4, 14.6], [x + 6, 12, 14.8], 'cork', { split: '', face: { north: { tex: D + 'permit', uv: [0, 0, 16, 16] } } });
    P(m, 'title', [10, 12.4, 14.7], [22, 13.2, 14.8], 'red');
    return m;
  }
  function ventilator(on) {
    const m = mk(D + 'orange');
    m.prism('housing', 'z', [8, 8], 6.4, 2, 12, 'orng', { split: '' });
    m.ring('guard', 'z', [8, 8], 6.6, 0.6, 0.4, 2, 'orng');
    for (const a of [0, 90]) P(m, 'grid' + a, a ? [7.7, 2, 1.2] : [2, 7.7, 1.2], a ? [8.3, 14, 1.6] : [14, 8.3, 1.6], 'st');
    P(m, 'frame_l', [1.5, 0, 6], [2.5, 2, 12], 'st'); P(m, 'frame_r', [13.5, 0, 6], [14.5, 2, 12], 'st');
    m.prism('duct', 'z', [8, 8], 5, 12, 16, 'rubber', { split: '', ends: ['south'] });
    P(m, 'switch', [12, 12, 4], [14, 14, 6], 'bk');
    lamp(m, 'on', 13, 13, 3.8, 'l_g', on, 0.4);
    return m;
  }
  function ventFan() { const m = mk('material/steel'); m.prism('hub', 'z', [8, 8], 1, 3.22, 4.78, 'st', { split: '', ends: ['north', 'south'] }); for (const a of [0, 45, -45, 90]) P(m, 'blade' + a, a === 90 ? [7.4, 3, 3.6] : [3, 7.4, 3.6], a === 90 ? [8.6, 13, 4.4] : [13, 8.6, 4.4], 'st', { rot: a && a !== 90 ? { axis: 'z', angle: a, origin: [8, 8, 4] } : undefined }); return m; }
  function tripod() {
    const m = mk('grid_lines/alu');
    for (const [a, x, z] of [[22.5, 4, 5], [-22.5, 11, 5]]) P(m, 'leg' + a, [x, 0, z], [x + 1, 31, z + 1], 'alu', { rot: { axis: 'z', angle: a, origin: [x + 0.5, 31, z + 0.5] }, split: 'y' });
    P(m, 'leg_s', [7.5, 0, 13], [8.5, 31, 14], 'alu', { rot: { axis: 'x', angle: 22.5, origin: [8, 31, 8] }, split: 'y' });
    P(m, 'head', [6, 30, 6], [10, 32, 10], 'alu');
    P(m, 'pulley', [7.4, 28, 7.4], [8.6, 30, 8.6], 'st');
    P(m, 'winch_body', [5, 15, 12], [11, 19, 15.6], 'yel');
    P(m, 'cable', [7.8, 4, 7.8], [8.2, 28, 8.2], 'cable');
    P(m, 'hook', [7.4, 3, 7.4], [8.6, 4, 8.6], 'st');
    return m;
  }
  function winchDrum() { const m = mk('m6auto/black'); m.prism('drum', 'x', [17, 12.5], 2, 6, 10, 'cable', { split: '' }); for (const x of [4.97, 10]) m.prism('fl' + x, 'x', [17, 12.5], 3, x, x + 1.03, 'yel', { split: '', ends: ['west', 'east'] }); return m; }
  function testBench(occupied) {
    const m = mk('material/steel');
    for (const x of [1, 29]) P(m, 'leg' + x, [x, 0, 2], [x + 2, 12, 14], 'frame');
    P(m, 'top', [0, 12, 1], [32, 13, 15], 'st');
    P(m, 'clamp_base', [10, 13, 4], [22, 15, 12], 'blue');
    for (const x of [10, 21]) P(m, 'clamp_post' + x, [x, 15, 7], [x + 1, 21, 9], 'bright');
    P(m, 'clamp_bar', [10, 20, 6.6], [22, 21, 9.4], 'blue');
    m.decal('gauge', [24, 14, 1.4], [28, 18, 1.8], 'st', 'north', 'parts.gauge');
    P(m, 'gauge_box', [24, 13, 1.8], [28, 18, 4], 'dk');
    P(m, 'pump', [3, 13, 3], [8, 17, 9], 'red');
    P(m, 'hose', [8, 13.4, 5], [10, 14.4, 6], 'rubber');
    if (occupied) {
      P(m, 'valve_body', [13, 15, 5.6], [19, 19, 10.4], 'green');
      P(m, 'valve_bonnet', [15, 19, 7], [17, 20, 9], 'green');
      m.wheelY('valve_hw', 16, 20.6, 8, 2, 'red');
    }
    return m;
  }
  function hazardDiamond() { const m = mk(D + 'diamond'); P(m, 'diamond', [3, 3, 15.5], [13, 13, 16], 'light', { face: { north: { tex: D + 'diamond', uv: [0, 0, 16, 16] } }, hide: ['east', 'west', 'up', 'down'] }); return Object.assign(m, { renderType: 'minecraft:cutout' }); }
  function hazardSign(kind) { const m = mk(D + 'sign_' + kind); plate(m, 'sign', [1, 1, 15], [15, 15, 16], 'sign_' + kind); return m; }
  function unPlacard() { const m = mk(D + 'un'); plate(m, 'placard', [0, 4, 15], [16, 12, 16], 'un'); return m; }
  function oiledBlock(base, age) { const m = mk(D + base + age); P(m, 'block', [0, 0, 0], [16, 16, 16], 'light', { face: Object.fromEntries(['north', 'south', 'east', 'west', 'up', 'down'].map((d) => [d, { tex: D + base + age, uv: [0, 0, 16, 16] }])) }); return m; }

  // ---------------------------------------------------------------- spill response
  function boomAnchor() {
    const m = mk('plant/concrete');
    P(m, 'block', [3, 0, 3], [13, 6, 13], 'conc');
    P(m, 'eye', [7, 6, 7], [9, 8, 9], 'st');
    P(m, 'rope', [7.6, 8, 7.6], [8.4, 16, 8.4], 'rope');
    m.cylY('buoy', [8, 8], 2.4, 12, 16, 'orng', { cap: D + 'orange' });
    return m;
  }
  function boom(kind) {
    const m = mk(D + 'orange');
    if (kind === 'x') { m.prism('float', 'x', [2, 8], 3, 0, 16, 'orng', { split: '', ends: [] }); P(m, 'skirt', [0, -6, 7.6], [16, 0, 8.4], 'orng'); P(m, 'chain', [0, -6.4, 7.6], [16, -6, 8.4], 'st'); }
    else {
      m.prism('float', 'z', [8, 2], 3, 0, kind === 'corner' ? 11 : 16, 'orng', { split: '' });
      P(m, 'skirt', [7.6, -6, 0], [8.4, 0, kind === 'corner' ? 11 : 16], 'orng');
      if (kind === 'corner') { m.prism('float_e', 'x', [2, 8], 3, 8, 16, 'orng', { split: '' }); P(m, 'skirt_e', [8, -6, 7.6], [16, 0, 8.4], 'orng'); }
    }
    return m;
  }
  function skimmer(on) {
    const m = mk(D + 'orange');
    for (const x of [0, 13]) P(m, 'pontoon' + x, [x, 0, 1], [x + 3, 5, 15], 'orng');
    P(m, 'deck', [3, 4, 9], [13, 5, 15], 'orng');
    P(m, 'hopper', [3, 1, 8], [13, 4, 9], 'orng');
    P(m, 'pump', [5, 5, 10], [11, 8, 14], 'dk');
    P(m, 'hose', [11, 5.6, 11.4], [16, 6.6, 12.4], 'rubber');
    lamp(m, 'on', 4, 7, 10, 'l_g', on, 0.5);
    return m;
  }
  function skimDrum() { const m = mk('m6auto/black'); m.prism('drum', 'x', [4, 5], 2.8, 2, 14, 'bk', { split: '', ends: ['west', 'east'] }); m.prism('axle', 'x', [4, 5], 0.6, 1.97, 14.03, 'st', { split: '', ends: ['west', 'east'] }); return m; }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    caustic_scrubber: B(() => scrubber(false), 'chlor_alkali'), caustic_scrubber_active: B(() => scrubber(true), 'chlor_alkali'),
    'caustic_scrubber/fan': B(scrubFan, 'chlor_alkali', 'caustic_scrubber/partial/fan'),
    oiled_gravel: B(() => oiledBlock('gravel', 0), 'environment'), oiled_gravel_1: B(() => oiledBlock('gravel', 1), 'environment'), oiled_gravel_2: B(() => oiledBlock('gravel', 2), 'environment'),
    oiled_sand: B(() => oiledBlock('sand', 0), 'environment'), oiled_sand_1: B(() => oiledBlock('sand', 1), 'environment'), oiled_sand_2: B(() => oiledBlock('sand', 2), 'environment'),
    fire_hydrant: B(hydrant, 'fire'), fire_water_pump: B(() => firePump(false), 'fire'), fire_water_pump_jockey: B(() => firePump(true), 'fire'),
    'fire_water_pump/impeller': B(impeller, 'fire', 'fire_water_pump/partial/impeller'),
    foam_chamber: B(foamChamber, 'fire'), foam_proportioner: B(() => proportioner(false), 'fire'), foam_proportioner_6: B(() => proportioner(true), 'fire'),
    flare_ignition_panel: B(() => ignitionPanel(0), 'flare'), flare_ignition_panel_pilots1: B(() => ignitionPanel(1), 'flare'),
    flare_ignition_panel_pilots2: B(() => ignitionPanel(2), 'flare'), flare_ignition_panel_pilots3: B(() => ignitionPanel(3), 'flare'),
    flare_knockout_drum: B(() => koDrum(0), 'flare'), flare_knockout_drum_level2: B(() => koDrum(2), 'flare'), flare_knockout_drum_level4: B(() => koDrum(4), 'flare'),
    flare_seal_drum: B(sealDrum, 'flare'),
    manway: B(manway, 'ops'), 'manway/cover': B(manwayCover, 'ops', 'manway/partial/cover'),
    patrol_checkpoint: B(checkpoint, 'ops'), permit_board: B(permitBoard, 'ops'),
    portable_ventilator: B(() => ventilator(false), 'ops'), portable_ventilator_on: B(() => ventilator(true), 'ops'),
    'portable_ventilator/fan': B(ventFan, 'ops', 'portable_ventilator/partial/fan'),
    rescue_tripod: B(tripod, 'ops'), 'rescue_tripod/winch_drum': B(winchDrum, 'ops', 'rescue_tripod/partial/winch_drum'),
    valve_test_bench: B(() => testBench(false), 'ops'), valve_test_bench_occupied: B(() => testBench(true), 'ops'),
    hazard_diamond: B(hazardDiamond, 'signs'), un_placard: B(unPlacard, 'signs'),
    hazard_sign: B(() => hazardSign('warning'), 'signs'), hazard_sign_forbid: B(() => hazardSign('forbid'), 'signs'),
    hazard_sign_mandatory: B(() => hazardSign('mandatory'), 'signs'), hazard_sign_ghs: B(() => hazardSign('ghs'), 'signs'),
    boom_anchor: B(boomAnchor, 'spill'), oil_boom: B(() => boom('z'), 'spill'), oil_boom_x: B(() => boom('x'), 'spill'), oil_boom_corner: B(() => boom('corner'), 'spill'),
    oil_skimmer: B(() => skimmer(false), 'spill'), oil_skimmer_on: B(() => skimmer(true), 'spill'), 'oil_skimmer/drum': B(skimDrum, 'spill', 'oil_skimmer/partial/drum'),
  };
  window.M10S = FUTK.machine(BUILDS, paint);
})();
