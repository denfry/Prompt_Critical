// M13 environment, flue gas cleaning and late-era plant equipment not yet in the mod, hand-authored (replaces the
// spec_environment.py, spec_ops.py, spec_oilgas.py, spec_petrochem.py and spec_content2.py placeholders): soot
// blower and lance, station record board, condenser ball cleaning strainer, cable-tool rig and derrick with its
// walking beam, cementing unit and pump crank, trade depot, air quality station and anemometer, withered leaves,
// baghouse, flue duct pieces, SCR reactor, radiometric level gauge, ESP control panel, prilling tower, urea
// reactor, pipe marker, bitumen oxidizer; draws the GDD 15 trash rack cleaner and rake, CAES bulkhead and the
// flywheel store with its rotor.
// Run headless: node art/tools/pcart_headless.js <repo> environment/m13_environment.author.js M13E --paint
//
// Front to the north. Pivots as the placeholders: soot blower lance along z through (8, 8); rig walking beam about
// z through (8, 22); cementing crank about x through (y 10, z 16); anemometer about y through (13.6, 12.5) on the
// mast top; trash rake in y; flywheel rotor about y through (8, 8).
(function () {
  const { rng, img, put, get, add, mix, rect, grain } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm13env/', T = {};

  // ---------------------------------------------------------------- textures
  // Painted like the bloomery pilot (smithy/smithy.author.js) at 4 px per model unit, a tile of period 16 is 64 px:
  // each texture a height field lit from the top left and baked in, over an albedo, every mark from the real material.
  const W = 64, I = (x, y) => wrap(y, W) * W + wrap(x, W);
  const wd = (d, n) => d - n * Math.round(d / n);             // shortest offset on a wrapped period n
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a soft run wid px wide that narrows, wanders a little and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Value noise stretched along y (wood fibre) or along x (rolling marks); the stretch divides 64.
  function fibres(r, g, sy) { const n = PCART.vnoise(r, W, W / sy, g); return (x, y) => n(x, y / sy); }
  function rolled(r, g, sx) { const n = PCART.vnoise(r, W / sx, W, g); return (x, y) => n(x / sx, y); }
  // Paint knocked off in flakes, [x, y, size] each with an outline torn by noise: 2 inside (bare metal), 1 on the rim
  // where the primer shows, 0 on the paint.
  function chips(list, seed) {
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

  // Sawn pine of the cable-tool rig, its derrick, walking beam and engine house (and the record board frame), a
  // century in the weather: the grain runs up the timber (the legs, samson post and pitman stand), the soft earlywood
  // worn back between proud latewood lines, the grain swerving round two knots that stand proud with a shrinkage
  // crack round them, seasoning checks along the grain, a rusted cut nail and a nail hole each with the black
  // iron-tannin stain run down from it, crude oil from the bailer soaked in and wicked along the grain, silver-grey
  // where sun and rain bleached the surface.
  T.wood = () => {
    const r = rng(41101), H = field(W, W), C = new Uint8Array(W * W), oil = field(W, W), iron = field(W, W);
    const warp = fbm(41102, W, W, [64, 32, 16], [1, 0.5, 0.25]), fib = fibres(r, 2, 8), fine = fibres(r, 1, 4);
    const sun = fbm(41103, W, W, [32, 16, 8], [1, 0.6, 0.3]), soak = fbm(41104, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    const knots = [[19, 42, 2.6], [51, 10, 1.8]], nail = [34, 22];
    const swerve = (x, y) => {
      let s = 0;
      for (const [kx, ky, kr] of knots) {
        const dx = wd(x + 0.5 - kx, W), dy = wd(y + 0.5 - ky, W), d = Math.hypot(dx, dy / 2.6), R = kr * 4.5;
        if (d < R) s -= Math.tanh(dx / kr) * (R - d) * 0.55;
      }
      return s;
    };
    const knot = (x, y) => { for (const [kx, ky, kr] of knots) { const dx = wd(x + 0.5 - kx, W), d = Math.hypot(dx, wd(y + 0.5 - ky, W) / 1.4) / kr; if (d < 1.1) return Math.abs(dx) < 0.5 && d > 0.25 ? -d : d; } return 9; };  // < 0: the check across it
    const G = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) G[y * W + x] = Math.sin((x + warp(x, y) * 10 + swerve(x, y)) * 2 * Math.PI * 12 / W + (fib(x, y) - 0.5) * 0.8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const late = smooth(0.55, 0.92, G[y * W + x]), kd = knot(x, y);
      let h = late * 0.6 + (fine(x, y) - 0.5) * 0.3 + warp(x, y) * 0.3;
      if (kd < 0) h -= 1.2; else if (kd < 1) h += 0.5 * (1 - kd);
      H.set(x, y, h);
      const d = Math.hypot(wd(x + 0.5 - 44, W) / 4, wd(y + 0.5 - 36, W) / 11) + soak(x, y) * 0.6, e = Math.hypot(wd(x + 0.5 - 11, W) / 4, wd(y + 0.5 - 4, W) / 10) + soak(x, y) * 0.6;
      oil.set(x, y, smooth(1.15, 0.55, Math.min(d, e)));
    }
    for (const [x0, y0, len, dep] of [[8, 28, 34, 1], [38, 50, 26, 0.8], [59, 40, 18, 0.6]]) {
      let x = x0;
      for (let t = 0; t < len; t++) {
        const p = Math.pow(Math.sin(Math.PI * (t + 0.5) / len), 0.6) * dep, y = y0 + t;
        H.add(x, y, -2.4 * p); H.add(x + 1, y, -0.7 * p);
        if (p > 0.3) C[I(x, y)] = 1;
        if (r() < 0.12) x += r() < 0.5 ? -1 : 1;
      }
    }
    dab(H, nail[0], nail[1], 1.5, 0.9); smear(iron, nail[0], nail[1] + 1.4, 20, 1.3, 1.1, r);
    dab(H, 6, 55, 1, -1.6); smear(iron, 6, 56, 13, 1, 0.8, r);
    return bake(H, (x, y) => {
      if (C[I(x, y)]) return [40, 31, 24];
      const kd = knot(x, y), g = G[I(x, y)];
      if (kd < 0) return [38, 28, 22];
      if (kd < 0.75) return shade([84, 54, 34], 0.85 + 0.2 * Math.abs(Math.sin(kd * 9)));
      if (Math.hypot(wd(x + 0.5 - nail[0], W), wd(y + 0.5 - nail[1], W)) < 1.4) return [92, 58, 38];
      if (Math.hypot(wd(x + 0.5 - 6, W), wd(y + 0.5 - 55, W)) < 0.9) return [30, 26, 24];
      let c = mix([120, 90, 62], [126, 120, 111], 0.2 + smooth(-0.3, 0.3, sun(x, y)) * 0.65);
      c = shade(c, (1 - 0.26 * smooth(0.55, 0.92, g)) * (1 + (fine(x, y) - 0.5) * 0.1));
      if (kd < 1.1) c = mix(c, [100, 70, 46], 0.6);
      const o = oil.at(x, y); if (o > 0) c = mix(c, [56, 42, 30], o * 0.5);
      const fe = Math.min(1, iron.at(x, y)); if (fe > 0.03) c = mix(c, [44, 40, 38], fe * 0.8);
      return c;
    }, 0.8, { cavity: 0.15 });
  };

  // Readout of the station record board behind smoked orange filter glass: four lines of eight seven-segment digits,
  // a quarter of the texture each (the board's faces take the top quarter, so it shows the first line). Gas-discharge
  // orange segments glowing into the filter round them, dark segments faintly visible, leading zeros blanked.
  T.digits = () => {
    const w = 128, h = 32, im = img(w, h), S = new Uint8Array(w * h), haze = fbm(41105, w, h, [32, 16], [1, 0.5]);
    const MASK = { ' ': 0, 0: 0x3f, 1: 0x06, 2: 0x5b, 3: 0x4f, 4: 0x66, 5: 0x6d, 6: 0x7d, 7: 0x07, 8: 0x7f, 9: 0x6f };
    const SEG = [[1, 0, 7, 1], [6, 1, 8, 3], [6, 4, 8, 6], [1, 6, 7, 7], [0, 4, 2, 6], [0, 1, 2, 3], [1, 3, 7, 4]];  // a..g in an 8 x 7 cell
    ['   12473', '   86150', '19760412', '     317'].forEach((line, L) => {
      for (let k = 0; k < 8; k++) {
        const x0 = 10 + 14 * k, y0 = 8 * L + 1, m = MASK[line[k]];
        SEG.forEach(([a, b, c, d], s) => { for (let y = b; y < d; y++) for (let x = a; x < c; x++) S[(y0 + y) * w + x0 + x] = (m >> s) & 1 ? 2 : 1; });
      }
    });
    const lit = (x, y) => x >= 0 && y >= 0 && x < w && y < h && S[y * w + x] === 2;
    const near = (x, y, rad) => { for (let j = -rad; j <= rad; j++) for (let i = -rad; i <= rad; i++) if (Math.hypot(i, j) <= rad + 0.5 && lit(x + i, y + j)) return true; return false; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = S[y * w + x];
      if (s === 2) { put(im, x, y, [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([i, j]) => lit(x + i, y + j)).length >= 2 ? [255, 162, 64] : [246, 128, 44]); continue; }
      let c = shade(s === 1 ? [74, 48, 36] : [46, 34, 30], 1 + haze(x, y) * 0.2);
      if (near(x, y, 1)) c = mix(c, [168, 74, 30], 0.5); else if (near(x, y, 2)) c = mix(c, [130, 58, 26], 0.22);
      put(im, x, y, c);
    }
    return im;
  };

  // Withered leaves on the twigs, killed by sulphur dioxide from the stacks: oak and birch leaves curled as they dried
  // (cupped, domed, rolled into tubes), the margins necrotic dark brown, bleached tan blotches between the veins where
  // the gas burned, a few still olive along the midrib, pale dried veins, some turned to show the greyer underside;
  // each leaf casts its shadow on the ones behind, gaps between them open to the sky.
  T.leaves = () => {
    const r = rng(41111), N = W * W, id = new Int16Array(N).fill(-1), Z = new Float32Array(N), H = field(W, W);
    const inf = new Float32Array(N * 3), jag = fbm(41112, W, W, [4, 2], [1, 0.6]), burn = fbm(41113, W, W, [8, 4], [1, 0.5]);
    const PAL = [[128, 92, 46], [108, 76, 40], [144, 108, 54], [92, 62, 34], [114, 98, 52], [124, 84, 44]];
    const items = [], NL = 230;
    for (let k = 0; k < NL; k++) {
      const L = 8 + r() * 5, roll = r() < 0.15;
      items.push({ leaf: true, x: r() * W, y: r() * W, a: Math.PI / 2 + (r() - 0.5) * 2.4, L, Wm: L * (roll ? 0.28 : 0.48 + r() * 0.14), oak: r() < 0.3, curl: roll ? 2 : Math.floor(r() * 2),
        col: PAL[Math.floor(r() * PAL.length)], olive: r() < 0.2, under: r() < 0.25, bleach: r() < 0.45, hole: r() < 0.25 ? [r() * 0.5 + 0.3, (r() - 0.5) * 0.5] : null });
    }
    const twigs = [[4, 6, 0.5, 70, 1.5], [40, 30, 2.3, 60, 1.3], [20, 50, -0.3, 50, 1.1]];
    items.splice(Math.round(NL * 0.35), 0, ...twigs.map(([x, y, a, len, th]) => ({ leaf: false, x, y, a, len, th })));
    items.forEach((it, k) => {
      const z = 0.4 + k * 2.6 / items.length;
      if (!it.leaf) {
        let { x, y, a } = it;
        for (let t = 0; t < it.len; t += 0.5) {
          const th = it.th * (1 - 0.45 * t / it.len);
          for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
            const px = Math.floor(x) + i, py = Math.floor(y) + j, d = Math.hypot(px + 0.5 - x, py + 0.5 - y) / th;
            if (d < 1) { const p = I(px, py); id[p] = k; Z[p] = z; H.set(px, py, z + Math.sqrt(1 - d * d) * 0.6); inf[p * 3] = d; }
          }
          x += Math.cos(a) * 0.5; y += Math.sin(a) * 0.5; a += (r() - 0.5) * 0.1;
        }
        return;
      }
      const ca = Math.cos(it.a), sa = Math.sin(it.a), R = Math.ceil(it.L / 2 + 3);
      for (let py = Math.floor(it.y) - R; py <= it.y + R; py++) for (let px = Math.floor(it.x) - R; px <= it.x + R; px++) {
        const dx = wd(px + 0.5 - it.x, W), dy = wd(py + 0.5 - it.y, W), s = dx * ca + dy * sa, t = -dx * sa + dy * ca, sn = s / it.L + 0.5;
        const p = I(px, py);
        if (sn < 0 && sn > -0.25 && Math.abs(t) < 0.55) { id[p] = k; Z[p] = z; H.set(px, py, z + 0.2); inf[p * 3] = 0; inf[p * 3 + 1] = 0; inf[p * 3 + 2] = 1; continue; }  // stalk
        if (sn < 0 || sn > 1) continue;
        let hw = it.Wm / 2 * Math.pow(Math.sin(Math.PI * Math.pow(sn, 0.75)), 0.8);
        hw *= it.oak ? 1 + 0.3 * Math.sin(sn * Math.PI * 7 + k) : 1 - 0.12 * ((sn * it.L / 1.6) % 1);
        hw *= 1 + jag(px, py) * 0.3;
        if (hw <= 0 || Math.abs(t) > hw) continue;
        if (it.hole && Math.hypot(sn - it.hole[0], (t / hw - it.hole[1]) * 0.4) < 0.07) continue;
        const q = Math.abs(t) / hw, ls = sn * it.L;
        const vein = Math.abs(t) < 0.55 ? 1 : Math.abs(((ls - Math.abs(t) * 0.9) / 2.3) % 1 - 0.5) > 0.38 ? 0.5 : 0;
        const curl = it.curl === 0 ? 1.1 * q * q : it.curl === 1 ? 1.1 * (1 - q * q) : 1.6 * Math.sqrt(Math.max(0, 1 - q * q));
        id[p] = k; Z[p] = z; H.set(px, py, z + curl - (vein === 1 ? 0.25 : 0));
        inf[p * 3] = sn; inf[p * 3 + 1] = q; inf[p * 3 + 2] = vein;
      }
    });
    for (let p = 0; p < N; p++) if (id[p] < 0) H.a[p] = 0;
    const im = bake(H, (x, y) => {
      const p = I(x, y), k = id[p];
      if (k < 0) return [58, 42, 26];
      const it = items[k];
      if (!it.leaf) return mix([88, 76, 64], [58, 48, 40], inf[p * 3]);
      const q = inf[p * 3 + 1], vein = inf[p * 3 + 2];
      let c = it.col;
      if (it.olive && q < 0.45) c = mix(c, [100, 100, 50], 0.55 * (1 - q / 0.45));
      if (it.bleach && !vein && burn(x, y) > 0.12) c = mix(c, [164, 140, 92], 0.45 * smooth(0.12, 0.4, burn(x, y)));
      if (it.under) c = mix(c, [140, 130, 110], 0.3);
      if (vein) c = mix(c, [166, 138, 92], vein === 1 ? 0.3 : 0.16);
      c = mix(c, [62, 40, 24], smooth(0.7, 1.0, q + jag(x, y) * 0.3) * 0.75);
      return c;
    }, 0.6, { cavity: 0.2 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = I(x, y);
      if (id[p] < 0) { im.d[p * 4 + 3] = 0; continue; }
      let s = 1;
      for (const [i, j, f] of [[-1, -1, 0.72], [-2, -2, 0.8], [-3, -2, 0.88]]) { const q = I(x + i, y + j); if (id[q] >= 0 && Z[q] > Z[p] + 0.02 && id[q] !== id[p]) s = Math.min(s, f); }
      for (let c = 0; c < 3; c++) im.d[p * 4 + c] *= s;
    }
    return im;
  };

  // Flue gas duct of welded carbon steel plate in grey heat-resisting enamel, now chalked and dull: a butt weld up
  // the tile (the girth seam between duct sections) standing under the paint, thin plate drummed in shallow hollows,
  // paint blistered by the hot wall and burst to rust, rust breaking through along the weld and run down, one crack
  // in the seam weeping black flue soot down the plate, fly ash dust caught on the chalky paint.
  T.flue = () => {
    const r = rng(41121), H = field(W, W), R = field(W, W), S = field(W, W), B = field(W, W);
    const drum = fbm(41122, W, W, [64, 32], [1, 0.4]), peel = fbm(41123, W, W, [4, 2], [1, 0.7]), chalk = fbm(41124, W, W, [32, 16, 8], [1, 0.6, 0.4]);
    const ash = fbm(41125, W, W, [8, 4, 2], [1, 0.6, 0.5]), bw = fbm(41126, W, W, [8, 4], [1, 0.5]), rain = fibres(r, 2, 16), SX = 22, CY = 14;
    const bead = (x, y) => { const d = Math.abs(wd(x + 0.5 - SX - Math.sin(y * 2 * Math.PI / 32) * 0.5, W)), hw = 2 + bw(SX, y) * 1.2; return d < hw ? Math.cos(d / hw * Math.PI / 2) : 0; };
    for (let i = 0; i < 6; i++) { const y = r() * W, x = SX + (r() - 0.5) * 2; dab(R, x, y, 1.2 + r() * 1.4, 0.9); smear(R, x, y + 1, 8 + r() * 14, 1, 0.8, r); }
    for (let i = 0; i < 10; i++) { const x = r() * W, y = r() * W, s = 0.8 + r() * 0.9; dab(B, x, y, s, 1); if (r() < 0.4) { dab(R, x, y, s * 0.9, 1); smear(R, x, y + s, 4 + r() * 8, 0.7, 0.5, r); } }
    for (const [dx, len, v, spread] of [[0, 26, 0.8, 0.12], [1.8, 16, 0.45, 0.06]]) {
      for (let t = 0; t < len; t += 0.7) { const w = 1 + t * spread; dab(S, SX + dx + Math.sin(t * 0.13 + dx) * 1.1 + t * dx * 0.04, CY + 1 + t, w, v * (1 - t / len) * 0.7 / (1.33 * w)); }
    }
    dab(S, SX, CY, 1.4, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const crack = Math.abs(wd(x + 0.5 - SX, W)) < 0.6 && Math.abs(wd(y + 0.5 - CY, W)) < 2.5;
      H.set(x, y, drum(x, y) * 1.4 + peel(x, y) * 0.08 + bead(x, y) * (0.9 + bw(x * 3, y) * 0.3) + B.at(x, y) * 0.5 - (crack ? 0.8 : 0));
    }
    return bake(H, (x, y) => {
      let c = shade([90, 90, 86], 1 + chalk(x, y) * 0.2 + peel(x, y) * 0.04 - smooth(0.55, 0.85, rain(x, y)) * 0.1);
      if (bead(x, y) > 0.85 && peel(x, y) > 0.15) c = mix(c, [112, 70, 44], 0.6);
      if (B.at(x, y) > 0.2) c = shade(c, 1.06);
      const a = smooth(0.15, 0.5, ash(x, y)) * 0.22; if (a > 0) c = mix(c, [146, 142, 134], a);
      const rs = Math.min(1, R.at(x, y)); if (rs > 0.04) c = mix(c, [116, 68, 42], rs * 0.8);
      const so = Math.min(1, S.at(x, y)); if (so > 0.03) c = mix(c, mix([62, 50, 40], [26, 24, 22], smooth(0.2, 0.7, so)), Math.min(0.94, so * 1.3));
      return c;
    }, 0.8, { cavity: 0.14 });
  };

  // The cementing truck's body: sheet steel in white over a blue band (the livery line stays at row 40 as before),
  // enamel with a little orange peel, two body panels lapped and riveted at x 47 with rust run from the rivets,
  // paint chipped at the lap and on the corners through the red-brown primer to the steel, grey cement slurry
  // splashed and spattered on the lower body and run down in drips, the white yellowed and the blue chalked by the
  // sun, road dust in the film.
  T.white_blue = () => {
    const r = rng(41131), H = field(W, W), R = field(W, W), M = field(W, W);
    const wave = fbm(41132, W, W, [32, 16], [1, 0.5]), peel = fbm(41133, W, W, [4, 2], [1, 0.6]), fade = fbm(41134, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const dust = fbm(41135, W, W, [16, 8], [1, 0.6]), LY = 40, SX = 47;
    const riv = [3, 14, 25, 35.5, 47, 58].map((y) => [SX - 3, y + r() * 1.5]);
    riv.forEach(([x, y], i) => { dab(H, x, y, 1.3, 0.9); if (i % 2 === 0) smear(R, x, y + 1.2, 6 + r() * 8, 0.7, 0.7, r); });
    const chip = chips([[SX - 1, 9, 1.8], [SX - 1.5, 52, 1.3], [27, 61, 1.5]], 41136);
    // slurry flung off the mixing tub and the discharge hose: three spatter fans, big drops near the middle, a
    // thin dried film under them, the heavier drops run down
    for (const [cx, cy, n, sp] of [[14, 50, 30, 9], [53, 37, 18, 7], [33, 61, 12, 5]]) {
      for (let i = 0; i < n; i++) {
        const a = r() * 2 * Math.PI, d = Math.abs(r() + r() - 1) * sp * 1.8, x = cx + Math.cos(a) * d * 1.3, y = cy + Math.sin(a) * d * 0.8;
        const s = Math.max(0.5, 2 * (1 - d / (sp * 1.8)) * (0.4 + r() * 0.8));
        dab(M, x, y, s, 1.3);
        if (s > 0.9 && r() < 0.6) smear(M, x, y + s * 0.7, 3 + r() * 9, s * 0.45, 0.9, r);
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = wd(x + 0.5 - SX, W), lap = u < 0 && u > -9 ? smooth(-9, -6, u) * 0.5 : 0;
      H.add(x, y, wave(x, y) * 0.6 + peel(x, y) * 0.06 + lap + (y === LY ? 0.12 : 0) + Math.min(1, M.at(x, y)) * 0.35 - (chip(x, y) ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      const blue = y >= LY;
      let c = blue ? [44, 80, 136] : [220, 222, 216];
      c = blue ? mix(c, [96, 116, 144], smooth(0.05, 0.4, fade(x, y)) * 0.35) : mix(c, [210, 204, 186], smooth(0, 0.4, fade(x, y)) * 0.45);
      c = shade(c, 1 + peel(x, y) * 0.05);
      c = mix(c, [128, 116, 98], 0.06 + smooth(0, 0.5, dust(x, y)) * (blue ? 0.12 : 0.06));
      const k = chip(x, y);
      if (k === 1) c = [128, 78, 62]; else if (k === 2) c = [86, 80, 74];
      const rs = Math.min(1, R.at(x, y) + (k === 2 ? 0.25 : 0)); if (rs > 0.04) c = mix(c, [122, 68, 40], rs * 0.8);
      const m = Math.min(1, M.at(x, y) * (0.9 + peel(x, y) * 0.6)); if (m > 0.12) c = mix(c, [174, 172, 164], 0.3 + m * 0.6);
      return c;
    }, 0.8, { gloss: 0.15, cavity: 0.12 });
  };

  // Urea prills on the conveyor under the tower: a layer of white 2 mm granules, far below a pixel, so the surface is
  // the shape of the layer: furrowed along the belt by the loading chute, heaped a little, crusted into clods where
  // moist air got at it (each clod catching the light and throwing a small shadow), the odd larger agglomerate, a few
  // yellowish fused bits from the tower wall, sky-blue shade in the hollows.
  T.prill = () => {
    const r = rng(41145), H = field(W, W), heap = fbm(41141, W, W, [64, 32, 16], [1, 0.5, 0.3]), furrow = rolled(rng(41142), 4, 4);
    const grains = lumps(W, 1300, 41143, 0.9, 1.7, 0.8), clods = lumps(W, 30, 41144, 1.3, 3.4, 0.7);
    const fused = []; for (let i = 0; i < 5; i++) fused.push([r() * W, r() * W, 0.8 + r() * 0.8]);
    const isFused = (x, y) => fused.some(([fx, fy, s]) => Math.hypot(wd(x + 0.5 - fx, W), wd(y + 0.5 - fy, W)) < s);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const c = clods(x, y);
      H.set(x, y, heap(x, y) * 1.4 + (furrow(x, y) - 0.5) * 0.7 + grains(x, y).h * 0.1 + c.h * 0.3 + (isFused(x, y) ? 0.5 : 0));
    }
    return bake(H, (x, y) => {
      if (isFused(x, y)) return [226, 214, 168];
      const c = clods(x, y);
      let col = mix([244, 244, 238], [222, 226, 230], grains(x, y).crev * 0.6);
      if (c.h > 0) col = mix(col, [238, 234, 220], 0.4 * c.site.v);
      return col;
    }, 0.7, { cavity: 0.2 });
  };

  // Bitumen oxidizer shell: mineral wool lagging under aluminium cladding sheets, lapped (the sheet above over the
  // one below at row 20, the right sheet over the left at column 41) and fixed by self-tapping screws with washers,
  // rolling marks, dents from ladders and tools. Hot bitumen has crept out of the laps and screw holes and run down:
  // fresh tongues black and glossy, swelling where they paused and ending in a drop, some meeting; older runs dull
  // brown and washed wide by rain; a dark brown fume film over everything, heaviest under the lap.
  T.bitumen_streak = () => {
    const r = rng(41151), H = field(W, W), B = field(W, W), O = field(W, W), LY = 20, LX = 41;
    const roll = rolled(r, 2, 8), film = fbm(41152, W, W, [32, 16, 8], [1, 0.6, 0.35]), lip = fbm(41153, W, W, [8, 4], [1, 0.5]);
    const pulse = fbm(41154, W, W, [8, 4], [1, 0.5]);
    const screws = [5, 17, 30, 44, 56].map((y) => [LX + 1.6, y + (r() - 0.5) * 2]).concat([8, 25, 55].map((x) => [x + (r() - 0.5) * 2, LY - 1.8]));
    for (const [x, y] of [[14, 40], [56, 8], [28, 60]]) dab(H, x, y, 5, -0.5);
    const run = (F, x, y, len, wid, v) => {
      for (let t = 0; t < len; t += 0.5) {
        const w = Math.max(0.55, wid * (1 - 0.5 * t / len) * (1 + pulse(x * 2, y + t) * 0.9));
        dab(F, x, y + t, w, v);
        if (r() < 0.07) x += (r() - 0.5) * 0.9;
      }
      dab(F, x, y + len + 0.4, wid * 0.75 + 0.4, v * 1.2);
    };
    for (const [x, len, wid] of [[3, 34, 1.6], [12, 11, 1.1], [17.5, 22, 1.9], [27, 7, 1], [30, 41, 2.2], [52, 15, 1.3], [57, 27, 1.5]]) run(B, x, LY + 0.6, len, wid, 0.8);
    for (const [x, len, wid] of [[8, 30, 3], [22, 44, 3.6], [47, 24, 2.6], [61, 16, 2.4]]) run(O, x, LY + 0.6, len, wid, 0.5);
    screws.forEach(([x, y], i) => { if (i === 1 || i === 3 || i === 7) run(B, x, y + 0.8, 4 + i, 0.8, 0.8); });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = wrap(y - LY, W), u = wrap(x - LX, W);
      H.add(x, y, 0.6 * v / 63 + 0.5 * (1 - u / 63) + (v > 59 ? 0.35 : 0) + (roll(x, y) - 0.5) * 0.1 + Math.min(1.2, B.at(x, y)) * 0.45 + Math.min(1, O.at(x, y)) * 0.1 + (v < 2 && lip(x, y) > -0.05 ? 0.3 : 0));
    }
    for (const [x, y] of screws) dab(H, x, y, 1.3, 0.8);
    const screw = (x, y) => { for (const [sx, sy] of screws) { const d = Math.hypot(wd(x + 0.5 - sx, W), wd(y + 0.5 - sy, W)); if (d < 1.4) return d < 0.8 ? 2 : 1; } return 0; };
    const alb = (x, y) => {
      const v = wrap(y - LY, W), sc = screw(x, y);
      if (sc === 2) return [112, 110, 106];
      if (sc === 1) return [40, 38, 36];
      let c = shade([146, 148, 146], 1 + (roll(x, y) - 0.5) * 0.12);
      c = mix(c, [62, 53, 44], Math.min(0.9, 0.64 + film(x, y) * 0.4 + smooth(24, 0, v) * 0.2));
      if (v < 2 && lip(x, y) > -0.05) c = mix(c, [20, 17, 15], 0.85);
      const o = Math.min(1, O.at(x, y) * 0.4); if (o > 0.03) c = mix(c, [46, 38, 30], o * 0.75);
      const b = Math.min(1, B.at(x, y) * 1.4); if (b > 0.05) c = mix(c, [16, 14, 12], b * 0.96);
      return c;
    };
    // the fresh tongues are wet: take them from a glossy bake, so the shine sits on their lit flanks
    const dry = bake(H, alb, 0.8, { cavity: 0.15 }), wet = bake(H, alb, 0.8, { cavity: 0.15, gloss: 0.45 });
    for (let p = 0; p < W * W; p++) if (B.a[p] > 0.45) for (let c = 0; c < 3; c++) dry.d[p * 4 + c] = wet.d[p * 4 + c];
    return dry;
  };

  // SCR catalyst seen through the inspection ports: extruded honeycomb blocks of titania ceramic 150 mm square (seven
  // to the metre) packed in the module with fibre mat between them, each block a grid of gas channels; cream where
  // clean, a few newer blocks paler, browned by ammonium bisulphate in patches, fly ash drifted across the face in
  // grey dunes that bury the channels and the joints alike.
  T.catalyst = () => {
    const r = rng(41161), H = field(W, W), E = [0, 9, 18, 27, 37, 46, 55, 64];
    const ash = fbm(41162, W, W, [16, 8, 4], [1, 0.6, 0.35]), abs = fbm(41163, W, W, [32, 16], [1, 0.5]), fine = fbm(41164, W, W, [4, 2], [1, 0.6]);
    const el = (v) => { let k = 0; while (v >= E[k + 1]) k++; return k; };
    const blk = []; for (let i = 0; i < 49; i++) blk.push({ t: r(), dz: (r() - 0.5) * 0.45, plug: r(), fresh: r() < 0.1 });
    const at = (x, y) => {
      const ex = wrap(x, W), ey = wrap(y, W), kx = el(ex), ky = el(ey), b = blk[ky * 7 + kx], dune = smooth(0.2, 0.26, ash(x, y) + fine(x, y) * 0.12);
      if (ex === E[kx] || ey === E[ky]) return { seam: true, b, dune };
      const lx = ex - E[kx] - 1, ly = ey - E[ky] - 1, hole = lx % 2 === 1 && ly % 2 === 1;
      return { seam: false, b, hole, dune, plug: hole && (dune > 0.3 || ash(x, y) + (b.plug - 0.5) * 0.6 > 0.18) };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y), base = p.seam ? -0.7 : p.b.dz + (p.hole ? (p.plug ? -0.3 : -1.1) : 0);
      H.set(x, y, base * (1 - p.dune) + p.dune * (0.3 + (ash(x, y) - 0.2) * 3 + fine(x, y) * 0.5));
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      let c;
      if (p.seam) c = [124, 116, 100];
      else if (p.plug) c = [150, 146, 136];
      else if (p.hole) c = [92, 84, 62];
      else {
        c = p.b.fresh ? [214, 206, 166] : mix([204, 194, 148], [180, 174, 148], p.b.t);
        c = mix(c, [166, 134, 88], smooth(0.2, 0.55, abs(x, y)) * 0.5);
      }
      return mix(c, shade([158, 154, 146], 1 + fine(x, y) * 0.1), p.dune);
    }, 0.6, { cavity: 0.12 });
  };

  const MATX = {
    twood: { tex: D + 'wood', P: 16 }, leaves: { tex: D + 'leaves', P: 16 }, flue: { tex: D + 'flue', P: 16 }, wblue: { tex: D + 'white_blue', P: 16 },
    prill: { tex: D + 'prill', P: 16 }, bstreak: { tex: D + 'bitumen_streak', P: 16 }, cat: { tex: D + 'catalyst', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);

  // ---------------------------------------------------------------- boilers and plant
  function sootBlower(blowing) {
    const m = mk('material/steel');
    P(m, 'wall_plate', [3, 3, 15], [13, 13, 16], 'st');
    m.prism('sleeve', 'z', [8, 8], 2, 6, 15, 'st', { split: '' });
    P(m, 'carriage', [4, 4, 10], [12, 12, 14], 'st');
    motor(m, 'motor', 'x', [12, 12], 1.6, 0, 6, 'blue', { feet: false });
    P(m, 'steam_in', [12, 6, 11], [15, 7.4, 12.4], 'p_steam');
    P(m, 'steam_band', [13, 5.8, 10.8], [13.6, 7.6, 12.6], 'red');
    lamp(m, 'blow', 10, 13, 10, 'l_a', blowing, 0.5);
    return m;
  }
  function lance() { const m = mk('material/steel'); m.prism('lance', 'z', [8, 8], 1, -13.03, 6.03, 'bright', { split: '', ends: ['north'] }); m.prism('nozzle', 'z', [8, 8], 1.4, -13.03, -11, 'st', { split: '', ends: ['north'] }); return m; }
  function recordBoard() {
    const m = mk(D + 'wood');
    P(m, 'frame', [0, 2, 15], [32, 14, 16], 'twood');
    P(m, 'back', [1, 3, 14.6], [31, 13, 15], 'bk');
    for (const y of [4, 8.4]) m.box('digits' + y, [2, y, 14.5], [30, y + 3.6, 14.6], 'bk', { split: '', face: { north: { tex: D + 'digits', uv: [0, 0, 16, 4] } } });
    P(m, 'glass', [1, 3, 14.2], [31, 13, 14.3], 'glass', { hide: ['south', 'east', 'west', 'up', 'down'] });
    return m;
  }
  function ballStrainer() {
    const m = mk('plant/pipe_water');
    m.prism('pipe', 'x', [9, 8], 3.4, -0.07, 16.07, 'p_water', { split: '' });
    m.prism('body', 'x', [9, 8], 4.6, 3, 13, 'st', { split: '' });
    for (const x of [3, 12.4]) m.ring('flange' + x, 'x', [9, 8], 5.4, 1.2, x, x + 0.6, 'ci');
    P(m, 'glass', [6, 13, 6], [10, 15, 10], 'glass');
    P(m, 'cap', [5.6, 15, 5.6], [10.4, 16.03, 10.4], 'ci');
    P(m, 'drive', [11, 12, 3], [14, 15, 6], 'blue');
    return m;
  }

  // ---------------------------------------------------------------- drilling relics and services
  function cableRig() {
    const m = mk(D + 'wood');
    P(m, 'sill_n', [-16, -16, -16], [32, -13, -13], 'twood'); P(m, 'sill_s', [-16, -16, 29], [32, -13, 32], 'twood');
    for (const z of [-13, 26]) P(m, 'floor' + z, [-16, -13, z], [32, -12, z + 3], 'twood');
    P(m, 'samson', [6, -13, 6], [10, 22, 10], 'twood', { split: 'y' });
    P(m, 'bull_wheel', [-14, -13, 4], [-10, -2, 12], 'twood');
    m.prism('band_wheel', 'z', [24, -4], 6, 2, 4, 'twood', { split: '', ends: ['north', 'south'] });
    P(m, 'engine_house', [18, -13, 14], [32, -2, 30], 'twood');
    P(m, 'pitman', [22, -4, 4], [24, 18, 6], 'twood');
    return m;
  }
  function rigDerrick() {
    const m = mk(D + 'wood');
    for (const x of [-6, 20]) for (const z of [-6, 20]) P(m, `leg_${x}_${z}`, [x, -16, z], [x + 2, 32, z + 2], 'twood', { split: 'y' });
    for (let y = -10; y < 32; y += 10) { P(m, 'girt_n' + y, [-6, y, -6], [22, y + 1, -5], 'twood'); P(m, 'girt_s' + y, [-6, y, 21], [22, y + 1, 22], 'twood'); P(m, 'girt_w' + y, [-6, y, -6], [-5, y + 1, 22], 'twood'); P(m, 'girt_e' + y, [21, y, -6], [22, y + 1, 22], 'twood'); }
    P(m, 'crown', [-6, 30, -6], [22, 32, 22], 'twood');
    return m;
  }
  function walkingBeam() { const m = mk(D + 'wood'); P(m, 'beam', [-16, 21, 6.5], [30, 23.4, 9.5], 'twood', { split: 'x' }); P(m, 'head', [-16, 18, 6.5], [-13, 26, 9.5], 'twood'); P(m, 'rope', [-15, 0, 7.6], [-14.4, 18, 8.4], 'rope'); return m; }
  function cementing() {
    const m = mk(D + 'white_blue');
    for (const x of [-12, 8, 24]) for (const z of [1, 27]) m.prism(`wheel_${x}_${z}`, 'z', [x + 2, 3], 3, z, z + 4, 'rubber', { split: '', ends: ['north', 'south'] });
    P(m, 'chassis', [-16, 3, 4], [32, 5, 28], 'frame');
    P(m, 'cab', [22, 5, 5], [32, 18, 27], 'wblue');
    P(m, 'tub', [-14, 5, 18], [-2, 14, 27], 'wblue');
    P(m, 'pump', [-6, 5, 8], [14, 13, 18], 'blue');
    P(m, 'engine', [2, 5, 19], [16, 15, 27], 'wblue');
    P(m, 'discharge', [-16, 6, 10], [-6, 8, 12], 'rigred');
    P(m, 'manifold', [-14, 5, 5], [-8, 8, 8], 'ci');
    return m;
  }
  function pumpCrank() { const m = mk('material/steel'); m.prism('shaft', 'x', [10, 16], 1.2, -6.03, 14.03, 'bright', { split: '', ends: ['west', 'east'] }); for (const x of [-2, 4, 10]) P(m, 'throw' + x, [x, 8.5, 14.5], [x + 1.4, 13, 17.5], 'st'); return m; }
  function tradeDepot(pending) {
    const m = mk('plant/concrete');
    P(m, 'block', [0, 0, 0], [16, 16, 16], 'conc');
    P(m, 'door', [2, 0, -0.2], [14, 12, 0], 'dk');
    for (let y = 1; y < 12; y += 2) P(m, 'slat' + y, [2, y, -0.3], [14, y + 0.4, -0.2], 'st');
    P(m, 'stripe', [0, 0, -0.2], [2, 2, 0], 'haz'); P(m, 'stripe2', [14, 0, -0.2], [16, 2, 0], 'haz');
    P(m, 'nozzle', [12, 13, -1.2], [14, 15, 0], 'ci');
    lamp(m, 'pending', 4, 14, 0, 'l_a', pending, 0.6);
    return m;
  }
  function aqStation(on) {
    const m = mk('m8power/louvre_white');
    P(m, 'plinth', [1, 0, 1], [15, 1, 15], 'conc');
    P(m, 'box', [2, 1, 2], [14, 14, 14], 'lwh');
    P(m, 'roof', [1.4, 14, 1.4], [14.6, 15, 14.6], 'wh');
    P(m, 'mast', [13, 15, 12], [14.2, 29, 13.2], 'galv');
    P(m, 'inlet', [5, 15, 5], [7, 20, 7], 'ss');
    P(m, 'inlet_hat', [4, 20, 4], [8, 21, 8], 'ss');
    lamp(m, 'on', 11, 12, 2, 'l_g', on, 0.5);
    return m;
  }
  function aqAnemometer() { const m = mk('grid_lines/alu'); m.cylY('hub', [13.6, 12.5], 0.5, 28.97, 30, 'alu', { cap: 'grid_lines/alu' }); for (const [x, z] of [[11.9, 12.5], [15.3, 12.5], [13.6, 11.9], [13.6, 13.1]]) m.cylY('cup' + x + z, [x, z], 0.4, 30, 31.03, 'alu', { cap: 'grid_lines/alu', bottom: true }); return m; }
  function withered() { const m = Object.assign(mk(D + 'leaves'), { renderType: 'minecraft:cutout' }); P(m, 'leaves', [0, 0, 0], [16, 16, 16], 'leaves'); return m; }

  // ---------------------------------------------------------------- flue gas
  function baghouse(top, pulsing) {
    const m = mk('disconnector/galvanised');
    if (!top) {
      for (const x of [-16, 30]) for (const z of [-16, 30]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 2, 14, z + 2], 'frame');
      P(m, 'hopper', [-14, 8, -14], [30, 14, 30], 'galv');
      P(m, 'hopper_low', [2, 2, 2], [14, 8, 14], 'galv');
      P(m, 'rotary', [5, 0, 5], [11, 2, 11], 'ci');
      P(m, 'casing', [-16, 14, -15.4], [32, 32, 32], 'galv', { split: 'xyz' });
      for (let x = -12; x < 30; x += 10) P(m, 'stiff' + x, [x, 14, -16], [x + 1, 32, -15.4], 'frame');
      P(m, 'inlet', [-16, 18, 2], [-14, 26, 14], 'flue');
    } else {
      P(m, 'casing', [-16, 0, -15.4], [32, 10, 32], 'galv', { split: 'xyz' });
      for (let x = -14; x < 30; x += 11) P(m, 'cover' + x, [x, 10, -14], [x + 10, 11, 30], 'galv');
      P(m, 'header', [-16, 11, 4], [32, 13, 7], 'p_air');
      for (let x = -12; x < 30; x += 8) { P(m, 'valve' + x, [x, 11, 8], [x + 2, 14, 10], 'ci'); if (pulsing) P(m, 'glow_valve' + x, [x + 0.4, 14, 8.4], [x + 1.6, 14.4, 9.6], 'l_a'); }
      P(m, 'outlet', [12, 10, 28], [20, 15, 32], 'flue');
    }
    return m;
  }
  function flueDuct(shape) {
    const m = mk(D + 'flue');
    if (shape === 'straight') { P(m, 'duct', [0.5, 0.5, 0], [15.5, 15.5, 16], 'flue', { hide: ['north', 'south'] }); for (const z of [0, 15]) P(m, 'rib' + z, [0, 0, z], [16, 16, z + 1], 'flue', { hide: ['north', 'south'] }); P(m, 'band', [0.4, 12, 6], [15.6, 13, 10], 'gband'); return m; }
    P(m, 'duct_n', [1, 1, 0], [15, 15, 15], 'flue', { hide: ['north'] });
    P(m, 'duct_e', [15, 1, 1], [16, 15, 15], 'flue', { hide: ['east'] });
    if (shape === 'tee') P(m, 'duct_s', [1, 1, 15], [15, 15, 16], 'flue', { hide: ['south'] });
    return m;
  }
  function scr(top, layers) {
    const m = mk('grid_lines/alu');
    P(m, 'casing', [-16, 0, -15.2], [32, 32, 32], 'alu', { split: 'xyz' });
    for (let y = 4; y < 32; y += 10) {
      P(m, 'hatch' + y, [-4, y, -16], [4, y + 4, -15.2], 'st');
      if (layers > (y - 4) / 10) P(m, 'layer' + y, [6, y + 0.6, -15.6], [26, y + 3.4, -15.2], 'cat');
    }
    if (top) { P(m, 'grid', [-14, 30, -14], [30, 32, 30], 'grat'); P(m, 'nh3', [-16, 26, 6], [-14, 28, 10], 'gband'); }
    return m;
  }
  function radiometric() {
    const m = mk('m12iso/lead');
    P(m, 'bracket', [4, 0, 15], [12, 16, 16], 'st');
    P(m, 'source', [5, 10, 9], [11, 15, 15], 'lead');
    P(m, 'shutter', [5, 13, 8.4], [11, 14, 9], 'ycase');
    m.box('tref', [6.5, 11, 8.8], [9.5, 13, 9], 'ycase', { split: '', face: { north: { tex: 'm12iso/trefoil', uv: [0, 0, 16, 16] } } });
    P(m, 'detector', [6, 1, 10], [10, 8, 14], 'ycase');
    P(m, 'cable', [7.4, 0, 14], [8.6, 1, 15], 'bk');
    return m;
  }
  function espPanel(on) {
    const m = mk('m3grid/tank');
    cabinet(m, 'cab', [1, 0, 1.4], [15, 31, 15], 'tank', { plate: true });
    m.box('screen', [3, 20, 1], [13, 27, 1.2], 'tank', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 12] } } });
    lamp(m, 'on', 4, 17, 1.2, 'l_g', on, 0.6);
    m.decal('kv', [9, 15, 1], [12, 18, 1.2], 'tank', 'north', 'parts.gauge');
    return m;
  }

  // ---------------------------------------------------------------- fertiliser and bitumen
  function prilling() {
    const m = mk('plant/concrete');
    m.cylY('tower', [8, 8], 19.6, -16, 26, 'conc', { cap: 'plant/concrete' });
    m.cylY('head', [8, 8], 12, 26, 31.97, 'conc', { cap: 'plant/concrete' });
    for (const y of [-6, 10]) m.ringY('ring' + y, [8, 8], 20, 0.6, y, y + 1, 'conc');
    P(m, 'conveyor', [-12, -16, -12], [28, -13, -6], 'prill');
    P(m, 'fan_house', [20, 26, 2], [26, 31.97, 14], 'st');
    P(m, 'melt_in', [6, 31, -2], [10, 31.97, 8], 'p_liq');
    return m;
  }
  function ureaReactor() {
    const m = mk('m9chem/forging');
    P(m, 'skirt', [3, -15.99, 3], [13, -10, 13], 'frame');
    m.cylY('shell', [8, 8], 5.4, -10, 26, 'forg');
    m.cylY('head', [8, 8], 4.4, 26, 30, 'forg', { cap: 'm9chem/forging' });
    m.cylY('top', [8, 8], 2, 30, 31.93, 'forg', { cap: 'm9chem/forging' });
    for (let y = -6; y < 26; y += 6) m.ringY('weld' + y, [8, 8], 5.6, 0.3, y, y + 0.4, 'st');
    P(m, 'co2_in', [12, -8, 7.4], [16.03, -6.8, 8.6], 'gband');
    P(m, 'nh3_in', [-0.03, -6, 7.4], [3, -4.8, 8.6], 'gband');
    P(m, 'out', [12, 22, 7.4], [16.03, 23.2, 8.6], 'p_liq');
    return m;
  }
  function pipeMarker(color) {
    const m = mk('material/steel');
    for (const x of [2, 12]) m.ring('ring' + x, 'x', [8, 8], 3.2, 0.6, x, x + 2, color);
    P(m, 'arrow', [5, 11, 7.4], [11, 11.4, 8.6], color);
    P(m, 'arrow_h', [10, 10.6, 6.8], [12, 11.4, 9.2], color);
    return m;
  }
  function oxidizer(top) {
    const m = mk(D + 'bitumen_streak');
    m.cylY('shell', [8, 8], 5.6, -0.03, top ? 26 : 31.99, 'bstreak', { cap: top ? D + 'bitumen_streak' : undefined });
    if (top) { m.cylY('head', [8, 8], 3, 26, 30, 'bstreak', { cap: D + 'bitumen_streak' }); P(m, 'vent', [7.4, 30, 7.4], [8.6, 31.93, 8.6], 'st'); P(m, 'air_in', [12, 4, 7.4], [16, 5.2, 8.6], 'p_air'); }
    else { P(m, 'bitumen_out', [12, 2, 7.4], [16, 3.2, 8.6], 'bk'); ladder(m, 'ladder', 6.6, 1.4, 0, 32, 'x'); }
    return m;
  }

  // ---------------------------------------------------------------- GDD 15: hydro and storage
  function rackCleaner() {
    const m = mk('plant/yellow');
    for (const x of [0, 14]) P(m, 'column' + x, [x, 0, 4], [x + 2, 30, 8], 'yel', { split: 'y' });
    P(m, 'beam', [0, 28, 3], [16, 32, 9], 'yel');
    m.prism('drum', 'x', [30, 12], 2, 3, 13, 'ci', { split: '' });
    P(m, 'motor', [12, 28, 10], [16, 32, 15], 'blue');
    for (const x of [4, 11]) P(m, 'rope' + x, [x, 0, 6], [x + 0.4, 28, 6.4], 'rope');
    return m;
  }
  function rake() { const m = mk('plant/yellow'); P(m, 'head', [2, 10, 4], [14, 13, 7], 'yel'); for (let x = 2.6; x < 14; x += 1.6) P(m, 'tine' + x, [x, 8, 2], [x + 0.6, 10, 4], 'st'); P(m, 'trough', [2, 13, 5], [14, 14, 8], 'yel'); return m; }
  function caesBulkhead(state) {
    const m = mk('plant/concrete');
    P(m, 'plug', [0, 0, 4], [16, 16, 12], 'conc');
    P(m, 'door', [3, 1, 3], [13, 13, 4], 'st');
    m.wheelY('wheel', 8, 7, 2.6, 2.4, 'red');
    for (const y of [2, 12]) P(m, 'hinge' + y, [2.4, y, 3], [3.2, y + 1, 4], 'ci');
    if (state === 'leaking') P(m, 'frost_seam', [3, 1, 2.8], [13, 2, 3], 'frost');
    lamp(m, 'seal', 14, 14, 4, state === 'sealed' ? 'l_g' : 'l_r', true, 0.5);
    return m;
  }
  function flywheelStore() {
    const m = mk('material/steel');
    P(m, 'pit', [-16, 0, -16], [32, 2, 32], 'conc');
    m.cylY('housing', [8, 8], 20, 2, 26, 'st');
    m.cylY('lid', [8, 8], 20, 26, 28, 'st', { cap: 'material/steel' });
    for (let a = 0; a < 360; a += 45) m.postY('bolt' + a, [8, 8], 19, a, 1, 28, 29, 'ci');
    m.cylY('motor', [8, 8], 4, 28, 32, 'blue', { cap: 'plant/blue' });
    P(m, 'vac_pump', [22, 2, -14], [30, 8, -8], 'gb');
    P(m, 'vac_line', [24, 8, -10], [26, 16, -8], 'st');
    return m;
  }
  function flywheelRotor() { const m = mk('material/steel'); m.cylY('rotor', [8, 8], 17, 6, 20, 'bright', { cap: 'material/bright_steel', bottom: true }); m.cylY('shaft', [8, 8], 1.6, 2, 26, 'st'); return m; }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    soot_blower: B(() => sootBlower(false), 'boilers'), soot_blower_blowing: B(() => sootBlower(true), 'boilers'),
    'soot_blower/lance': B(lance, 'boilers', 'soot_blower/partial/lance'),
    station_record_board: B(recordBoard, 'control'), condenser_ball_cleaning: B(ballStrainer, 'cooling'),
    cable_tool_rig: B(cableRig, 'drilling'), cable_tool_rig_derrick: B(rigDerrick, 'drilling'),
    'cable_tool_rig/walking_beam': B(walkingBeam, 'drilling', 'cable_tool_rig/partial/walking_beam'),
    cementing_unit: B(cementing, 'drilling'), 'cementing_unit/pump_crank': B(pumpCrank, 'drilling', 'cementing_unit/partial/pump_crank'),
    trade_depot: B(() => tradeDepot(false), 'economy'), trade_depot_pending: B(() => tradeDepot(true), 'economy'),
    air_quality_station: B(() => aqStation(false), 'environment'), air_quality_station_on: B(() => aqStation(true), 'environment'),
    'air_quality_station/anemometer': B(aqAnemometer, 'environment', 'air_quality_station/partial/anemometer'),
    withered_leaves: B(withered, 'environment'),
    baghouse_filter: B(() => baghouse(false, false), 'flue_gas'), baghouse_filter_top: B(() => baghouse(true, false), 'flue_gas'),
    baghouse_filter_top_pulsing: B(() => baghouse(true, true), 'flue_gas'),
    flue_duct: B(() => flueDuct('straight'), 'flue_gas'), flue_duct_elbow: B(() => flueDuct('elbow'), 'flue_gas'), flue_duct_tee: B(() => flueDuct('tee'), 'flue_gas'),
    scr_reactor: B(() => scr(false, 3), 'flue_gas'), scr_reactor_empty: B(() => scr(false, 0), 'flue_gas'), scr_reactor_top: B(() => scr(true, 3), 'flue_gas'),
    level_gauge_radiometric: B(radiometric, 'instruments'),
    esp_control_panel: B(() => espPanel(false), 'oil_production'), esp_control_panel_on: B(() => espPanel(true), 'oil_production'),
    prilling_tower: B(prilling, 'petrochem'), urea_reactor: B(ureaReactor, 'petrochem'),
    pipe_marker: B(() => pipeMarker('gband'), 'piping'),
    bitumen_oxidizer: B(() => oxidizer(false), 'refinery'), bitumen_oxidizer_top: B(() => oxidizer(true), 'refinery'),
    trash_rack_cleaner: B(rackCleaner, 'hydro'), 'trash_rack_cleaner/rake': B(rake, 'hydro', 'trash_rack_cleaner/partial/rake'),
    caes_bulkhead: B(() => caesBulkhead('idle'), 'storage'), caes_bulkhead_sealed: B(() => caesBulkhead('sealed'), 'storage'),
    caes_bulkhead_leaking: B(() => caesBulkhead('leaking'), 'storage'),
    flywheel_storage: B(flywheelStore, 'storage'), 'flywheel_storage/rotor': B(flywheelRotor, 'storage', 'flywheel_storage/partial/rotor'),
  };
  window.M13E = FUTK.machine(BUILDS, paint);
})();
