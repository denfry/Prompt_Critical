// M5 water and hydro equipment not yet in the mod, hand-authored. Replaces the spec_grid2.py placeholders of the
// cooling tower (basin, fill, shell profiles), spray pond nozzle, water intake, battery charger, fuel day tank and
// the 07 penstock pipe; draws from nothing the GDD 15 hydro set (clay core, dam concrete, dam control board,
// umbrella hydro generator with its rotor, governors and flyballs, intake gate and leaf, staff gauge, large
// penstock sections, Tainter spillway gate and leaf, surge tank, trash rack) and the M5 weather instruments
// (anemometer and cups, wind vane, reservoir level gauge).
// Run headless: node art/tools/pcart_headless.js <repo> hydro/m5_water.author.js M5W --paint
//
// Front to the north. Sizes over one block follow the README: size 2 runs 0..32 from the anchor, size 3 is
// centred on the middle block (-16..32). Pivots: generator rotor about y through (8, 8); flyballs about y through
// (8, 8); anemometer cups and wind vane about y through (8, 8); intake gate leaf moves in y; spillway leaf turns
// about x through the trunnion (y 26, z 14).
(function () {
  const { rng, img, put, get, mix, vnoise } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm5water/', T = {};

  // ------------------------------------------------------------ relief painting at 4 px per model unit
  // Restyled like the bloomery pilot (smithy/smithy.author.js): a tile of period P units is 4P px, each texture a
  // height field lit from the top left plus an albedo, every mark the real material's own. Fixed-UV textures (the
  // level dial, the brass plate) are drawn at twice their old size, so every UV region keeps its place.
  const wd = (d, n) => d - n * Math.round(d / n);
  const cl = (v) => Math.max(0, Math.min(1, v));
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, lime, dirt or oil in a run that narrows, wanders and fades out.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Coat knocked off in flakes [x, y, size]: 2 inside (bare substrate), 1 on the rim (undercoat), 0 on the coat.
  function chips(W, list, seed, Hh) {
    const h = Hh || W, jag = fbm(seed, W, h, [8, 4, 2], [1, 0.6, 0.3]);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, h) * 1.3) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  // Value noise stretched along y (runs of rain, silt, dirt) or along x (brush, roller, board grain); tileable.
  function vstreaks(r, w, h, g, sy) { const n = vnoise(r, w, h / sy, g); return (x, y) => n(x, y / sy); }
  function hstreaks(r, w, h, g, sx) { const n = vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); }
  // A crack walked downwards from (x, y) into the mask C, widest in the middle and closing at both ends, with a
  // short branch now and then; the points it passed go to pts (lime leaches out there).
  function crack(C, x, y, len, w, r, pts, branch) {
    let dx = (r() - 0.5) * 0.8;
    for (let t = 0; t < len; t += 0.5) {
      const ww = w * Math.pow(Math.sin(Math.PI * Math.min(1, (t + 1) / (len + 1))), 0.7);
      dab(C, x, y, 0.6 + ww, 0.55);
      dx = Math.max(-0.9, Math.min(0.9, dx + (r() - 0.5) * 0.35));
      x += dx * 0.5; y += 0.5;
      if (pts && t % 3 === 0) pts.push([x, y, ww]);
      if (branch && r() < 0.012) crack(C, x, y, (len - t) * 0.45, w * 0.55, r, pts, false);
    }
  }
  // 3 x 5 figures for print and engraving, 4 px a character; f(x, y) for every inked pixel.
  const GLYPH = {
    0: '111101101101111', 1: '010110010010111', 5: '111100111001111',
    'П': '111101101101101', 'У': '101101111001110', '-': '000000111000000', 'м': '000101111101101',
  };
  function letters(text, x0, y0, f) {
    [...text].forEach((ch, i) => { const g = GLYPH[ch]; if (g) for (let k = 0; k < 15; k++) if (g[k] === '1') f(x0 + i * 4 + (k % 3), y0 + Math.floor(k / 3)); });
  }

  // Compacted clay of the dam's impervious core, 64 px a 1 m tile, as the face trimmed by the excavator shows it:
  // four rolled lifts of about 25 cm with a smeared darker plane between them and each lift its own moisture, sets
  // of grooves combed by the bucket teeth with clay squeezed up along them, gravel and a few pebbles standing out,
  // rust and grey-blue gley mottles where the clay lay wet for long, a net of shrinkage cracks where the face dried.
  T.clay = () => {
    const W = 64, r = rng(34101), H = field(W, W), S = new Float32Array(W * W), K = new Uint8Array(W * W), LI = new Uint8Array(W * W), NE = new Float32Array(W * W), ST = [];
    const lump = fbm(34102, W, W, [32, 16, 8], [1, 0.6, 0.3]), fine = fbm(34103, W, W, [4, 2], [1, 0.7]);
    const wob = fbm(34104, W, W, [32, 16], [1, 0.5]), mott = fbm(34105, W, W, [16, 8], [1, 0.5]);
    const damp = vnoise(r, W, W, 21), dry = vnoise(r, W, W, 16), net = cells(W, W, 46, 34106);
    const LIFT = [0, 17, 32, 49], TONE = [1, 0.92, 1.06, 0.97];
    const GROOVE = [];
    for (let s = 0; s < 4; s++) {
      const a = (90 + (r() - 0.5) * 44) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), x0 = r() * W, y0 = r() * W;
      const n = 3 + (r() < 0.5 ? 1 : 0), len = 16 + r() * 13, gap = 4.6 + r() * 1.4, d = 0.7 + r() * 0.5;
      for (let k = 0; k < n; k++) GROOVE.push({ x: x0 - sn * k * gap, y: y0 + c * k * gap + (r() - 0.5) * 3, c, s: sn, len: len - r() * 4, d: d * (0.7 + r() * 0.5) });
    }
    const STONE = [];
    for (let i = 0; i < 18; i++) STONE.push({ x: r() * W, y: r() * W, rad: i < 3 ? 2.2 + r() * 1.3 : 0.7 + r() * 1, k: Math.floor(r() * 3), u: r() });
    const SC = [[132, 128, 120], [156, 132, 98], [88, 86, 84]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      let li = 0, bd = 1e9, near = 1e9;
      for (let j = 0; j < 4; j++) { const dd = wd(y + 0.5 - LIFT[j] - wob(x, j * 16) * 5, W); near = Math.min(near, Math.abs(dd)); if (dd >= 0 && dd < bd) { bd = dd; li = j; } }
      let g = 0, s = 0;
      for (const q of GROOVE) {
        const dx = wd(x + 0.5 - q.x, W), dy = wd(y + 0.5 - q.y, W), along = dx * q.c + dy * q.s, p = Math.abs(-dx * q.s + dy * q.c);
        if (along < 0 || along > q.len || p > 2.6) continue;
        const fade = Math.min(1, along / 4, (q.len - along) / 3);
        g += fade * (p < 1.1 ? -q.d * (1 - (p / 1.1) ** 2) : 0.35 * q.d * Math.max(0, 1 - Math.abs(p - 1.8) / 0.8));
        s = Math.max(s, fade * cl(1.4 - p / 2.2));
      }
      let h = (lump(x, y) * 1.1 + fine(x, y) * 0.3) * (1 - 0.55 * s) + g - 0.9 * Math.exp(-near * near / 0.9) + (li % 2 ? 0.2 : -0.1);
      const cc = net(x, y);
      if (cc.gap < 0.8 && dry(x, y) > 0.6) { K[i] = 1; h -= 1.4; }
      for (let j = 0; j < STONE.length; j++) {
        const q = STONE[j], dd = Math.hypot(wd(x + 0.5 - q.x, W), wd(y + 0.5 - q.y, W) * 1.25) / (q.rad * (1 + fine(x, y) * 0.3));
        if (dd < 1) { h += 1.5 * Math.sqrt(1 - dd * dd) * Math.min(1, q.rad / 1.5); ST[i] = q; K[i] = 0; break; }
      }
      H.set(x, y, h); S[i] = s; LI[i] = li; NE[i] = near;
    }
    return bake(H, (x, y) => {
      const i = y * W + x, q = ST[i];
      if (q) return shade(SC[q.k], 0.88 + q.u * 0.22);
      if (K[i]) return [62, 52, 44];
      let c = shade([116, 102, 86], TONE[LI[i]] * (1 + lump(x, y) * 0.05));
      const m = mott(x, y);
      if (m > 0.25) c = mix(c, [148, 102, 60], Math.min(0.45, (m - 0.25) * 1.3));
      else if (m < -0.3) c = mix(c, [104, 108, 108], Math.min(0.4, (-m - 0.3) * 1.3));
      c = mix(c, [86, 76, 64], smooth(0.5, 0.85, damp(x, y)) * 0.5);
      if (NE[i] < 1) c = shade(c, 0.9);
      return S[i] ? shade(c, 1 - 0.07 * S[i]) : c;
    }, 0.7, { cavity: 0.15, gloss: 0.06 });
  };

  // Mass concrete of the dam, 64 px a 1 m tile, cast against horizontal sawn boards: six boards of 150 to 170 mm, each
  // with its own grain and tone, small steps and grout fins at their joints and here and there a butt joint; a lift
  // joint with laitance on its lip and lime leached below it; four form-tie holes plugged with mortar, two bleeding
  // rust from the cut ties; air pits under the top of the lift, sand and pebbles where the skin wore off, rain streaks
  // down the face. The cracked stages walk hairline and then open cracks through the same concrete, with lime crust
  // under their lips, and the worst adds a spall over a rusting bar and wet green seepage below the cracks.
  const damConc = (cracks) => () => {
    const W = 64, r = rng(34111), H = field(W, W), R = field(W, W), L = field(W, W), C = field(W, W), WT = field(W, W), G = field(W, W);
    const BOARD = [0, 11, 21, 32, 42, 53, 64], LIFT = 42;
    const tone = BOARD.map(() => r()), step = BOARD.map(() => (r() - 0.5) * 0.5), butt = BOARD.map(() => (r() < 0.45 ? r() * W : -1));
    const grainN = hstreaks(r, W, W, 1.5, 8), wave = fbm(34113, W, W, [32, 16], [1, 0.5]), grit = fbm(34114, W, W, [2, 1], [1, 0.8]);
    const worn = vnoise(r, W, W, 16), fin = vnoise(r, W, W, 4), rain = vstreaks(r, W, W, 3, 8), rainMod = vnoise(r, W, W, 32);
    const board = (y) => { let b = 0; while (y >= BOARD[b + 1]) b++; return b; };
    const jy = (x) => LIFT + wave(x, 7) * 1.4;
    const TIES = [[11, 26.5, 1], [43, 26, 0], [12.5, 58.5, 0], [44.5, 58, 1]];
    for (let i = 0; i < 26; i++) dab(H, r() * W, 26 + r() * 16, 0.6 + r() * 0.7, -1.3);
    for (let i = 0; i < 8; i++) dab(H, r() * W, r() * W, 0.6 + r() * 0.5, -1.1);
    for (const [tx, ty, rust] of TIES) if (rust) smear(R, tx, ty + 1.5, 10 + r() * 6, 1, 0.8, r);
    for (let x = r() * 6; x < W; x += 3 + r() * 5) smear(L, x, jy(x) + 0.5, 4 + r() * 10, 0.9 + r() * 0.7, 0.5 + r() * 0.3, r);
    // cracks: the same four walks in both stages (one rng each), the first two as hairlines, then all four opened up
    const crackPts = [];
    if (cracks) {
      const rc = rng(34116), SPEC = [];
      for (let k = 0; k < 4; k++) SPEC.push([rc() * W, rc() * W, 26 + rc() * 18, 34117 + k]);
      SPEC.forEach(([x, y, len, seed], k) => {
        if (cracks === 1 && k > 1) return;
        crack(C, x, y, len, cracks === 1 ? 0.15 : 0.75, rng(seed), crackPts, cracks === 2);
      });
      const rl = rng(34121);
      for (const [x, y, w] of crackPts) if (rl() < (cracks === 1 ? 0.25 : 0.6)) smear(L, x + 0.6, y + 0.5, 2 + rl() * (cracks === 1 ? 4 : 8), 0.7 + w, 0.5, rl);
      if (cracks === 2) {
        for (const [x, y] of crackPts.filter((p, i) => i % 4 === 0)) dab(WT, x, y + 3, 4, 0.35);
        for (let i = 0; i < crackPts.length; i += 6) { const [x, y] = crackPts[i]; smear(G, x, y + 1, 6 + rl() * 10, 1.6, 0.7, rl); }
      }
    }
    // the spall: cover burst off over a bar 3 cm deep, the bar's rust running down under it
    const SP = { x: 40, y: 12, rx: 8, ry: 5, bar: 13.5 }, spJag = fbm(34122, W, W, [6, 3], [1, 0.6]), agg = cells(W, W, 150, 34123);
    const inSpall = (x, y) => cracks === 2 && ((x + 0.5 - SP.x) / SP.rx) ** 2 + ((y + 0.5 - SP.y) / SP.ry) ** 2 + spJag(x, y) * 0.5 < 1;
    if (cracks === 2) for (let x = SP.x - 6; x < SP.x + 6; x += 2) smear(R, x, SP.y + 4, 8 + r() * 12, 1, 0.9, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = board(y), ly = y - BOARD[b];
      let h = wave(x, y) * 0.5 + step[b] + (grainN(x, y + b * 7) - 0.5) * 0.35 + grit(x, y) * 0.12;
      if (ly === 0) h += fin(x, y) > 0.45 ? 0.45 : -0.25;
      if (butt[b] >= 0 && Math.abs(wd(x + 0.5 - butt[b], W)) < 0.6) h -= 0.3;
      const j = y + 0.5 - jy(x);
      if (Math.abs(j) < 0.8) h -= 0.6; else if (j < 0 && j > -12) h -= 0.25;
      for (const [tx, ty] of TIES) { const d = Math.hypot(wd(x + 0.5 - tx, W), wd(y + 0.5 - ty, W)); if (d < 1.8) h = -0.6 + grit(x, y) * 0.1; else if (d < 2.3) h -= 0.35; }
      h -= cl(C.at(x, y)) * 2.6;
      if (inSpall(x, y)) {
        const a = agg(x, y), db = Math.abs(y + 0.5 - SP.bar);
        h = -2.2 + Math.sqrt(Math.min(a.gap, 4)) * 0.45 + (db < 1.3 ? 1.6 * Math.sqrt(1 - (db / 1.3) ** 2) + (wrap(x, 3) === 0 ? 0.2 : 0) : 0);
      }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const b = board(y);
      if (inSpall(x, y)) {
        if (Math.abs(y + 0.5 - SP.bar) < 1.3) return shade([122, 70, 40], 0.85 + (wrap(x, 3) === 0 ? 0.2 : 0));
        const a = agg(x, y);
        return a.gap < 0.8 ? [110, 106, 98] : shade([[150, 144, 132], [120, 116, 110], [168, 156, 136], [98, 96, 94]][Math.floor(a.site.v * 4)], 0.9 + a.site.u * 0.2);
      }
      let c = shade([152, 150, 140], 1 + (tone[b] - 0.5) * 0.08 + (grainN(x, y + b * 7) - 0.5) * 0.06 + wave(x, y) * 0.03);
      if (worn(x, y) > 0.62) { const g = grit(x, y); c = shade(c, g > 0.3 ? 0.84 : g < -0.4 ? 1.08 : 1 + g * 0.08); }
      const j = y + 0.5 - jy(x);
      if (j < 0 && j > -2.5) c = mix(c, [170, 168, 160], 0.35);
      for (const [tx, ty] of TIES) { const d = Math.hypot(wd(x + 0.5 - tx, W), wd(y + 0.5 - ty, W)); if (d < 1.8) c = shade([168, 166, 156], 1 + grit(x, y) * 0.05); else if (d < 2.3) c = shade(c, 0.85); }
      const s = smooth(0.55, 0.85, rain(x, y)) * (0.5 + 0.5 * rainMod(x, y)) * (0.32 + 0.1 * cracks);
      c = mix(c, [100, 100, 92], s);
      c = mix(c, [214, 212, 202], Math.min(0.75, L.at(x, y) * 0.8));
      c = mix(c, [132, 82, 50], Math.min(0.65, R.at(x, y) * 0.7));
      if (cracks === 2) { c = shade(c, 1 - Math.min(0.28, WT.at(x, y) * 0.4)); c = mix(c, [72, 92, 56], Math.min(0.6, G.at(x, y) * 0.7)); }
      return mix(c, [44, 42, 40], cl(C.at(x, y) * 1.6));
    }, 0.7, { cavity: 0.15 });
  };
  T.dam = damConc(0); T.dam_crack1 = damConc(1); T.dam_crack2 = damConc(2);

  // Staff gauge plate: white vitreous enamel fired on a pressed steel plate a metre long, one plate a tile with a dark
  // gap at the joint to the next. The board shows u 5..11 (px 20..44): there the plate's folded edges and the E marks,
  // alternating sides every quarter metre, red on the upper half metre and black on the lower; two galvanised bolts
  // in the free half with the enamel crazed and chipped round them to the black steel, rust run down from the chips,
  // chips on the folded edges, silt film streaked down the face.
  T.staff = () => {
    const W = 64, H = field(W, W), R = field(W, W), r = rng(34181), ink = new Uint8Array(W * W);
    const wave = fbm(34182, W, W, [32, 16], [1, 0.5]), film = vstreaks(r, W, W, 3, 8), blot = vnoise(r, W, W, 12);
    const E = (x0, y0, dir, red) => {
      for (let j = 0; j < 10; j++) for (let i = 0; i < 9; i++) if (i < 2 || j < 2 || (j >= 4 && j < 6) || j >= 8) ink[(y0 + j) * W + x0 + dir * i] = red ? 1 : 2;
    };
    for (const [y0, left] of [[4, true], [20, false], [36, true], [52, false]]) E(left ? 23 : 40, y0, left ? 1 : -1, y0 < 32);
    const BOLT = [[36.5, 8.5], [27.5, 56.5]], CH = [[21, 18, 1.3], [42.4, 41, 1.1], [36.5, 8.5, 2.5], [27.5, 56.5, 2.3], [31, 62.2, 1.2], [21, 47, 0.9]];
    const chip = chips(W, CH, 34183);
    for (const [cx, cy, s] of CH) smear(R, cx, cy + s * 0.6, 6 + s * 4 + r() * 5, 0.7 + s * 0.25, 0.8, r);
    const fold = (x) => (x < 20 || x > 43 ? 0 : x === 20 || x === 43 ? -1.3 : x === 21 || x === 42 ? -0.4 : 0);
    const bolt = (x, y) => { for (const [bx, by] of BOLT) { const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by); if (d < 1.5) return d; } return -1; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y), bd = bolt(x, y);
      let h = wave(x, y) * 0.4 + fold(x) + (y === 63 ? -2.2 : y === 62 || y === 0 ? -0.5 : 0) - (k ? 0.5 : 0);
      if (bd >= 0) h = 0.8 + 0.9 * Math.sqrt(1 - (bd / 1.5) ** 2);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      if (y === 63) return [38, 38, 38];
      if (bolt(x, y) >= 0) return [150, 150, 144];
      const k = chip(x, y);
      let c = k === 2 ? [52, 52, 56] : k === 1 ? [74, 78, 92] : ink[y * W + x] === 1 ? [194, 42, 34] : ink[y * W + x] === 2 ? [36, 36, 38] : shade([230, 230, 222], 1 + wave(x, y) * 0.02);
      c = mix(c, [168, 160, 124], smooth(0.55, 0.85, film(x, y)) * (0.2 + 0.15 * blot(x, y)));
      return mix(c, [128, 72, 40], Math.min(0.7, R.at(x, y) * (k === 2 ? 0.9 : 0.6)));
    }, 0.6, { gloss: 0.35, cavity: 0.1 });
  };

  // Oxide red enamel of the generator casing and upper bracket, indoors in the machine hall: a sprayed coat with a fine
  // orange peel over the waviness of the welded plate, two brush touch-ups of a fresher red over mended chips, a few
  // chips knocked to the primer and steel with a little rust, oil weeping from the bearing joints in dark runs, boot
  // and hand scuffs rubbed lighter, machine-hall dust settled in the peel.
  T.gen_red = () => {
    const W = 64, r = rng(34124), H = field(W, W), O = field(W, W), R = field(W, W), U = field(W, W);
    const wave = fbm(34125, W, W, [32, 16], [1, 0.5]), peel = fbm(34126, W, W, [3, 1.5], [1, 0.6]), dust = vnoise(r, W, W, 10);
    const brush = hstreaks(r, W, W, 1.5, 6), ragged = fbm(34127, W, W, [6, 3], [1, 0.5]);
    const TOUCH = [[14, 40, 7, 4], [47, 14, 5, 3.5]];
    const inTouch = (x, y) => TOUCH.some(([cx, cy, rx, ry]) => (wd(x + 0.5 - cx, W) / rx) ** 2 + (wd(y + 0.5 - cy, W) / ry) ** 2 + ragged(x, y) * 0.7 < 1);
    const FL = [[30, 52, 1.5], [55, 33, 1], [8, 9, 0.8]], chip = chips(W, FL, 34128);
    for (const [cx, cy, s] of FL) smear(R, cx, cy + s, 4 + r() * 5, 0.6 + s * 0.3, 0.7, r);
    for (const [x, y] of [[22, 4], [52, 44]]) smear(O, x, y, 22 + r() * 10, 1.4 + r() * 0.6, 1.2, r);
    const SCUFF = [];
    for (let i = 0; i < 5; i++) SCUFF.push([r() * W, r() * W, 5 + r() * 8, (r() - 0.5) * 0.3]);
    for (const [x0, y0, len, sl] of SCUFF) for (let t = 0; t < len; t += 0.5) dab(U, x0 + t, y0 + t * sl, 0.7, 0.4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y), tu = inTouch(x, y);
      H.set(x, y, wave(x, y) * 0.9 + (tu ? 0.3 + (brush(x, y) - 0.5) * 0.5 : peel(x, y) * 0.22) - (k ? 0.6 : 0) - (k === 2 ? 0.2 : 0) - Math.min(0.2, U.at(x, y) * 0.2));
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return mix([84, 80, 76], [118, 62, 36], Math.min(0.8, R.at(x, y)));
      if (k === 1) return [150, 92, 70];
      let c = inTouch(x, y) ? shade([138, 58, 44], 1 + (brush(x, y) - 0.5) * 0.06) : shade([128, 58, 45], 1 + wave(x, y) * 0.04);
      c = mix(c, [118, 62, 36], Math.min(0.6, R.at(x, y) * 0.6));
      c = mix(c, [150, 96, 80], Math.min(0.4, U.at(x, y) * 0.5));
      if (peel(x, y) < -0.1) c = mix(c, [124, 106, 96], 0.12 * smooth(0.4, 0.9, dust(x, y)) + 0.04);
      const o = Math.min(1, O.at(x, y));
      return o > 0.05 ? mix(c, [52, 30, 24], o * 0.55) : c;
    }, 0.8, { gloss: 0.25, cavity: 0.12 });
  };

  // RAL 6005 moss green on the gate leaves, the spillway leaf and the hoist: a thick coat on hydraulic steel that lives
  // wet. Roller stipple over the plate waviness, rust blisters lifting the coat (closed domes, and burst ones open to
  // orange rust with a brown run below), the green chalked paler in blotches, brown silt film left in streaks by the
  // falling water, a few dark algae spots.
  T.ral6005 = () => {
    const W = 64, r = rng(34128), H = field(W, W), R = field(W, W), B = field(W, W);
    const wave = fbm(34129, W, W, [32, 16], [1, 0.5]), stip = fbm(34130, W, W, [4, 2], [1, 0.6]), chalk = fbm(34131, W, W, [24, 12], [1, 0.6]);
    const silt = vstreaks(r, W, W, 2.5, 8), siltMod = vnoise(r, W, W, 24), alg = vnoise(r, W, W, 5);
    const BL = [];
    for (let i = 0; i < 12; i++) BL.push([r() * W, r() * W, 0.9 + r() * 1.5, i < 5]);
    for (const [x, y, s, burst] of BL) {
      dab(B, x, y, s, 1);
      if (burst) { dab(R, x, y, s * 1.4, 0.9); smear(R, x, y + s, 8 + r() * 14, 0.7 + s * 0.3, 0.9, r); }
    }
    const open = (x, y) => BL.some(([bx, by, s, burst]) => burst && Math.hypot(wd(x + 0.5 - bx, W), wd(y + 0.5 - by, W)) < s * 0.55);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.9 + stip(x, y) * 0.25 + B.at(x, y) * 0.9 - (open(x, y) ? 1.1 : 0));
    return bake(H, (x, y) => {
      if (open(x, y)) return shade([132, 72, 36], 0.9 + stip(x, y) * 0.3);
      let c = shade([40, 74, 56], 1 + wave(x, y) * 0.05 + stip(x, y) * 0.04);
      c = mix(c, [76, 100, 86], smooth(0.15, 0.6, chalk(x, y)) * 0.45);
      c = mix(c, [86, 80, 58], smooth(0.5, 0.85, silt(x, y)) * (0.25 + 0.3 * siltMod(x, y)));
      if (alg(x, y) > 0.78) c = mix(c, [24, 38, 28], 0.5);
      return mix(c, [124, 70, 38], Math.min(0.75, R.at(x, y) * 0.7));
    }, 0.8, { gloss: 0.15, cavity: 0.14 });
  };

  // Debris washed onto the trash rack: wet fallen leaves of willow, alder and poplar lying over each other, a few still
  // olive, most yellow-brown to dark brown, each with its midrib, side veins and a curled blade, some with fungus
  // spots; twigs and dead grass stems caught across them. Transparent between, so the bars show through.
  T.leaves = () => {
    const W = 64, r = rng(34132), H = field(W, W), CO = new Float32Array(W * W * 3), on = new Uint8Array(W * W);
    const COL = [[[104, 110, 46], 0.12], [[160, 124, 48], 0.22], [[132, 88, 42], 0.28], [[92, 64, 38], 0.25], [[56, 46, 34], 0.13]];
    const pick = () => { let q = r(); for (const [c, p] of COL) if ((q -= p) < 0) return c; return COL[2][0]; };
    let z = 0;
    const stamp = (cx, cy, reach, fn) => {
      for (let y = Math.floor(cy - reach); y <= cy + reach; y++) for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
        const p = fn(x + 0.5 - cx, y + 0.5 - cy);
        if (!p) continue;
        const i = wrap(y, W) * W + wrap(x, W);
        H.a[i] = z + p.h; on[i] = 1; CO[i * 3] = p.c[0]; CO[i * 3 + 1] = p.c[1]; CO[i * 3 + 2] = p.c[2];
      }
      z += 0.45;
    };
    const leaf = (cx, cy, a, len, wid, shape, col) => {
      const ca = Math.cos(a), sa = Math.sin(a), tip = mix(col, [70, 50, 32], 0.5 * r()), spots = [];
      if (r() < 0.3) for (let k = 0; k < 4; k++) spots.push([(r() - 0.5) * len * 1.4, (r() - 0.5) * wid, 0.6 + r() * 0.6]);
      stamp(cx, cy, len + 4, (dx, dy) => {
        const u = dx * ca + dy * sa, v = -dx * sa + dy * ca, t = u / len;
        if (t < -1) return t > -1 - 3 / len && Math.abs(v) < 0.6 ? { h: 0.3, c: shade(col, 0.7) } : null;
        if (t > 1) return null;
        const half = wid * Math.pow(1 - t * t, shape);
        if (Math.abs(v) > half) return null;
        const q = v / half, rib = Math.abs(v) < 0.55, vein = !rib && Math.abs(wd(u - Math.abs(v) * 0.8, 2.8)) < 0.4;
        let h = 0.9 * (1 - q * q) - (rib ? 0.35 : 0) - (vein ? 0.15 : 0) + t * t * 0.4;
        let c = mix(col, tip, cl(Math.abs(t)) * 0.6);
        if (rib) c = shade(c, t < 0 ? 1.12 : 0.92);
        for (const [su, sv, sr] of spots) if (Math.hypot(u - su, v - sv) < sr) { c = [52, 40, 28]; h -= 0.1; }
        return { h, c };
      });
    };
    const capsule = (pts, th, col, lit) => {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      stamp(cx, cy, Math.max(x1 - x0, y1 - y0) / 2 + th + 1, (dx, dy) => {
        const px = cx + dx, py = cy + dy;
        let best = 1e9, along = 0;
        for (let k = 0; k + 1 < pts.length; k++) {
          const [ax, ay] = pts[k], [bx, by] = pts[k + 1], ex = bx - ax, ey = by - ay, l2 = ex * ex + ey * ey;
          const t = Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l2)), d = Math.hypot(px - ax - ex * t, py - ay - ey * t);
          if (d < best) { best = d; along = k + t; }
        }
        if (best > th) return null;
        return { h: 1.1 * Math.sqrt(1 - (best / th) ** 2), c: shade(col, 1 + lit * Math.sin(along * 2.3) * 0.08) };
      });
    };
    const path = (x, y, a, len, bend) => { const p = [[x, y]]; for (let t = 0; t < len; t += 4) { a += (r() - 0.5) * bend; x += Math.cos(a) * 4; y += Math.sin(a) * 4; p.push([x, y]); } return p; };
    for (let i = 0; i < 4; i++) capsule(path(r() * W, r() * W, r() * Math.PI * 2, 22 + r() * 16, 0.5), 0.6, i % 2 ? [176, 156, 100] : [104, 94, 60], 0);
    for (let i = 0; i < 70; i++) {
      const kind = r(), a = r() * Math.PI * 2;
      if (kind < 0.4) leaf(r() * W, r() * W, a, 6 + r() * 3, 1.6 + r() * 0.8, 0.9, pick());
      else if (kind < 0.7) leaf(r() * W, r() * W, a, 4 + r() * 1.5, 3.3 + r() * 1, 0.5, pick());
      else leaf(r() * W, r() * W, a, 4.5 + r() * 1.5, 3 + r() * 1, 0.8, pick());
      if (i === 30 || i === 55) capsule(path(r() * W, r() * W, r() * Math.PI * 2, 26 + r() * 10, 0.4), 1.3, [96, 80, 62], 1);
    }
    capsule(path(r() * W, r() * W, r() * Math.PI * 2, 30, 0.3), 1.6, [84, 70, 56], 1);
    for (let i = 0; i < W * W; i++) if (!on[i]) H.a[i] = -1;
    const im = bake(H, (x, y) => { const i = y * W + x; return on[i] ? [CO[i * 3], CO[i * 3 + 1], CO[i * 3 + 2]] : [0, 0, 0]; }, 0.8, { cavity: 0.2, gloss: 0.12 });
    for (let i = 0; i < W * W; i++) if (!on[i]) im.d[i * 4 + 3] = 0;
    return im;
  };

  // Shell concrete of the natural draught cooling tower, 64 px a 1 m tile: cast in climbing steel forms, so smooth and
  // close-grained with small air pits; one lift joint a tile with a thin grout lip, the anchor cones of the climbing
  // form plugged with mortar under it, a faint vertical form-panel joint; the shell lives in the drift of its own
  // plume, so grey-green biofilm and dirt streaks run down from the lip and the cones, with paler leached runs.
  function towerShell(seed) {
    const W = 64, r = rng(seed), H = field(W, W), DR = field(W, W), LE = field(W, W);
    const wave = fbm(seed + 1, W, W, [32, 16], [1, 0.5]), grit = fbm(seed + 2, W, W, [2, 1], [1, 0.7]), patch = fbm(seed + 3, W, W, [24, 12], [1, 0.5]);
    const rain = vstreaks(r, W, W, 2.5, 8), rain2 = vstreaks(r, W, W, 5, 4), mod = vnoise(r, W, W, 32), lip = vnoise(r, W, W, 4);
    const JOINT = 20, PANEL = 47.5, CONES = [[14.5, 25.5], [38.5, 25.5]];
    const jy = (x) => JOINT + wave(x, 3) * 1.2;
    for (let i = 0; i < 34; i++) dab(H, r() * W, r() * W, 0.5 + r() * 0.6, -1.1);
    for (const [cx, cy] of CONES) smear(DR, cx, cy + 2, 18 + r() * 10, 1.3, 0.9, r);
    for (let k = 0; k < 9; k++) { const x = r() * W; smear(DR, x, jy(x) + 1, 6 + r() * 12, 0.8 + r() * 0.6, 0.6, r); }
    for (let k = 0; k < 4; k++) smear(LE, r() * W, r() * W, 12 + r() * 14, 1.2, 0.5, r);
    const cone = (x, y) => { for (const [cx, cy] of CONES) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < 2.5) return d; } return -1; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const j = y + 0.5 - jy(x), d = cone(x, y);
      let h = wave(x, y) * 0.45 + grit(x, y) * 0.1 + (j < 0 ? -0.2 : 0);
      if (Math.abs(j) < 0.7) h += lip(x, y) > 0.5 ? 0.4 : -0.35;
      if (Math.abs(x + 0.5 - PANEL) < 0.6 && lip(x, y * 2) > 0.35) h -= 0.2;
      if (d >= 0) h = d < 2 ? -0.6 + grit(x, y) * 0.1 : h - 0.3;
      H.set(x, y, h);
    }
    const dirt = (x, y) => Math.min(0.6, smooth(0.5, 0.85, rain(x, y)) * (0.4 + 0.6 * mod(x, y)) * 0.35 + cl(DR.at(x, y)) * 0.45);
    const alb = (x, y) => {
      const d = cone(x, y);
      if (d >= 0 && d < 2) return shade([184, 180, 168], 1 + grit(x, y) * 0.05);
      let c = shade([172, 170, 162], 1 + patch(x, y) * 0.05 + grit(x, y) * 0.03 + (y + 0.5 < jy(x) ? 0.02 : 0));
      c = mix(c, [112, 116, 106], dirt(x, y));
      return mix(c, [192, 190, 182], smooth(0.6, 0.9, rain2(x, y)) * 0.25 + cl(LE.at(x, y)) * 0.3);
    };
    return { H, alb, dirt, jy, W };
  }
  T.tower = () => { const s = towerShell(34141); return bake(s.H, s.alb, 0.7, { cavity: 0.12 }); };
  // The top course of the shell painted in the aviation marking: signal red over the upper half metre, white below,
  // the paint line set by hand along a rope so it wanders and oversprays a little; the red chalked pink in the sun
  // and its pigment washed down in pink runs over the white, the plume's dirt streaking both, flakes of paint peeled
  // off the concrete at the lift joint and in a few patches.
  T.tower_band = () => {
    const s = towerShell(34141), W = 64, r = rng(34146), Hb = field(W, W), PK = field(W, W);
    const edge = fbm(34147, W, W, [16, 8, 4], [1, 0.5, 0.3]), chalk = fbm(34148, W, W, [16, 8], [1, 0.6]);
    const line = (x) => 32 + edge(x, 0) * 2.4;
    const FL = [];
    for (let i = 0; i < 4; i++) { const x = r() * W; FL.push([x, s.jy(x) + 0.5, 1 + r() * 1.2]); }
    for (let i = 0; i < 4; i++) FL.push([r() * W, r() * W, 0.8 + r() * 1.4]);
    const chip = chips(W, FL, 34149);
    for (let x = r() * 4; x < W; x += 2 + r() * 5) smear(PK, x, line(x) + 1, 4 + r() * 12, 0.9 + r() * 0.8, 0.6 + r() * 0.3, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) Hb.set(x, y, s.H.at(x, y) * 0.8 + (chip(x, y) === 2 ? 0 : 0.35));
    return bake(Hb, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return s.alb(x, y);
      const d = y + 0.5 - line(x), dirt = s.dirt(x, y);
      let red = mix([180, 50, 40], [184, 96, 84], smooth(0.1, 0.6, chalk(x, y)) * 0.6);
      red = mix(red, [112, 44, 38], dirt * 0.7);
      let white = mix([228, 226, 218], [152, 148, 140], dirt * 0.8);
      white = mix(white, [206, 150, 140], Math.min(0.5, PK.at(x, y) * 0.5));
      const c = mix(red, white, smooth(-0.8, 0.8, d));
      return k === 1 ? shade(c, 0.85) : c;
    }, 0.7, { cavity: 0.12, gloss: 0.08 });
  };

  // Fill of the cooling tower seen on edge, 32 px a half metre: polypropylene grid blocks with a rhombic 50 mm mesh,
  // the webs grey-green and sagging a little, the cells dark with the next block showing behind offset by half a cell;
  // hard-water scale crusted white on the lower edges of the webs where the drops hang, brown biofilm in the corners,
  // a few webs broken and some cells choked with slime.
  T.fill = () => {
    const W = 32, H = field(W, W), r = rng(34151), warp = fbm(34152, W, W, [16, 8], [1, 0.5]), scale = vnoise(r, W, W, 6);
    const brk = [], choke = [];
    for (let i = 0; i < 32; i++) brk.push(r() < 0.08);
    for (let i = 0; i < 16; i++) choke.push(r() < 0.1);
    const web = (x, y, ox) => {
      const u = x + 0.5 + y + 0.5 + ox + warp(x, y) * 0.9, v = x + 0.5 - y - 0.5 + ox + warp(y, x) * 0.9;
      const da = Math.abs(wd(u, 8)) / Math.SQRT2, db = Math.abs(wd(v, 8)) / Math.SQRT2;
      const ia = wrap(Math.round(u / 8), 4) * 4 + wrap(Math.floor(v / 8), 4), ib = 16 + wrap(Math.round(v / 8), 4) * 4 + wrap(Math.floor(u / 8), 4);
      const a = !ox && brk[ia] ? 9 : da, b = !ox && brk[ib] ? 9 : db;
      return { d: Math.min(a, b), node: da < 1.2 && db < 1.2, cell: wrap(Math.floor(u / 8), 4) * 4 + wrap(Math.floor(v / 8), 4) };
    };
    const kind = (x, y) => { const f = web(x, y, 0); if (f.d < 0.85) return [0, f]; if (choke[f.cell]) return [3, f]; const b = web(x, y, 4); return b.d < 0.85 ? [1, b] : [2, f]; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const [k, f] = kind(x, y);
      H.set(x, y, k === 0 ? 1.5 * (1 - (f.d / 0.9) ** 2) : k === 1 ? -2 + 0.6 * (1 - (f.d / 0.9) ** 2) : k === 3 ? -1 + warp(x, y) * 0.3 : -3.5);
    }
    return bake(H, (x, y) => {
      const [k, f] = kind(x, y);
      if (k === 2) return [22, 28, 28];
      if (k === 1) return [58, 66, 62];
      if (k === 3) return [62, 64, 44];
      let c = shade([108, 122, 112], 1 + warp(x, y) * 0.06);
      if (kind(x, y + 1)[0] !== 0) c = mix(c, [178, 180, 170], 0.25 + 0.45 * scale(x, y));
      return f.node ? mix(c, [96, 82, 52], 0.45) : c;
    }, 0.7, { cavity: 0.2 });
  };

  // Basin water under the rain zone of the cooling tower: green with algae and dissolved salts, the surface broken by
  // the falling rain into ring ripples round each drop and splash craters, wind chop under them, drifts of foam and a
  // few bubbles, the sky caught on the slopes facing it.
  T.green_water = () => {
    const W = 64, r = rng(34156), H = field(W, W), chop = fbm(34157, W, W, [16, 8, 4], [0.6, 0.4, 0.2]), tint = fbm(34158, W, W, [32, 16], [1, 0.5]);
    const lane = hstreaks(r, W, W, 3, 4), foamN = fbm(34159, W, W, [6, 3], [1, 0.6]), DROP = [], BUB = [];
    for (let i = 0; i < 38; i++) DROP.push([r() * W, r() * W, 4 + r() * 6, 2.4 + r() * 1.2, r()]);
    for (let i = 0; i < 14; i++) BUB.push([r() * W, r() * W, 0.7 + r() * 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = chop(x, y);
      for (const [cx, cy, R, lam, ph] of DROP) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W));
        if (d < R) h += Math.sin(2 * Math.PI * (d / lam + ph)) * 0.5 * (1 - d / R) - (d < 1 ? 0.6 * (1 - d) : 0);
      }
      for (const [bx, by, br] of BUB) { const d = Math.hypot(wd(x + 0.5 - bx, W), wd(y + 0.5 - by, W)); if (d < br) h += 0.8 * Math.sqrt(1 - (d / br) ** 2); }
      H.set(x, y, h);
    }
    const foam = (x, y) => smooth(0.62, 0.8, lane(x, y)) * smooth(0, 0.35, foamN(x, y));
    return bake(H, (x, y) => {
      for (const [bx, by, br] of BUB) if (Math.hypot(wd(x + 0.5 - bx, W), wd(y + 0.5 - by, W)) < br) return [150, 172, 156];
      const c = mix([38, 86, 72], [52, 106, 86], cl(0.5 + tint(x, y)));
      return mix(c, [150, 170, 150], foam(x, y) * 0.65);
    }, 0.9, { gloss: 0.3, cavity: 0.05 });
  };

  // Reservoir level indicator, an edgewise instrument behind its cover glass: ivory card yellowed at the margins and
  // foxed in spots, a black printed scale 0 to 10 m (metre and half-metre ticks, figures every 5 m, the unit), the
  // red high-level setpoint, the blue float column in its glass tube at the level, the black case lip round the card
  // and the window reflected across the glass. Drawn at 64 px, every old feature at twice its old position.
  T.dial = () => {
    const W = 64, H = field(W, W), r = rng(34161), ink = new Uint8Array(W * W);
    const fox = vnoise(r, W, W, 6), age = fbm(34162, W, W, [16, 8], [1, 0.5]), wav = fbm(34163, W, W, [16], [1]);
    const card = (x, y) => x >= 8 && x < 56 && y >= 6 && y < 58;
    const ZERO = 52, LEVEL = 19;
    const mark = (x, y, v) => { ink[y * W + x] = v || 1; };
    for (let k = 0; k <= 20; k++) { const len = k % 10 === 0 ? 9 : k % 2 === 0 ? 6 : 3; for (let i = 0; i < len; i++) mark(28 - i, ZERO - k * 2); }
    for (let y = ZERO - 40; y <= ZERO; y++) mark(28, y);
    letters('0', 14, ZERO - 2, mark); letters('5', 14, ZERO - 22, mark); letters('10', 10, ZERO - 42, mark); letters('м', 38, 8, mark);
    for (let j = -2; j <= 2; j++) for (let i = 35 + Math.abs(j); i <= 38; i++) mark(i, 16 + j, 2);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = card(x, y) ? wav(x, y) * 0.15 : 2.2;
      if (card(x, y) && x >= 30 && x < 34 && y >= 9 && y < 56) h = 0.4 + (x === 30 || x === 33 ? 0.2 : 0.5);
      H.set(x, y, h);
    }
    const im = bake(H, (x, y) => {
      if (!card(x, y)) return shade([30, 30, 32], 1 + age(x, y) * 0.1);
      if (x >= 30 && x < 34 && y >= 9 && y < 56) {
        if (x === 30 || x === 33) return [96, 104, 108];
        if (y >= LEVEL) return y === LEVEL ? [140, 180, 220] : x === 32 ? [44, 90, 150] : [62, 120, 186];
        return x === 31 ? [236, 240, 236] : [196, 204, 198];
      }
      const e = Math.min(x - 8, 55 - x, y - 6, 57 - y);
      let c = mix([228, 222, 202], [210, 194, 156], 0.55 * (1 - smooth(0, 7, e)) + Math.max(0, age(x, y)) * 0.2);
      if (fox(x, y) > 0.82) c = mix(c, [198, 176, 138], 0.35);
      const k = ink[y * W + x];
      return k === 2 ? [186, 46, 36] : k ? [36, 34, 32] : c;
    }, 0.6, { cavity: 0.2 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = x + y - 46, g = 0.1 * (1 - smooth(4, 11, Math.abs(b))) + (Math.abs(b + 14) < 1 ? 0.12 : 0);
      if (g > 0) put(im, x, y, mix(get(im, x, y), [250, 250, 244], g));
    }
    return im;
  };

  // Engraved brass plates on the dam control board, 32 x 16 px: the upper half (the part the board shows) the
  // nameplate "ПУ-1" between two slotted screws, the lower half the data plate with two lines of small engraving;
  // the letters cut in and filled with black wax, the brass rubbed bright in the middle by hands and tarnished brown
  // at the edges and round the screws, with a trace of green verdigris at the screw heads.
  T.brass_plate = () => {
    const W = 32, HH = 16, H = field(W, HH), r = rng(34171), ink = new Uint8Array(W * HH), tarn = fbm(34172, W, HH, [8, 4], [1, 0.5]);
    letters('ПУ-1', 8, 1, (x, y) => { ink[y * W + x] = 1; });
    for (const [row, x0, x1] of [[10, 6, 26], [12, 6, 21]]) for (let x = x0; x < x1; ) { const n = 2 + Math.floor(r() * 4); for (let i = 0; i < n && x < x1; i++, x++) ink[row * W + x] = 1; x++; }
    const SCR = [[2.5, 3.5, 0], [29.5, 3.5, 1], [2.5, 11.5, 1], [29.5, 11.5, 0]];
    const screw = (x, y) => { for (const [cx, cy, a] of SCR) { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy); if (d < 1.7) return { d, slot: a ? Math.abs(dx - dy) < 0.8 : Math.abs(dy) < 0.5 }; } return null; };
    const edge = (x, y) => Math.min(x, W - 1 - x, y % 8, 7 - (y % 8));
    for (let y = 0; y < HH; y++) for (let x = 0; x < W; x++) {
      const s = screw(x, y);
      H.set(x, y, s ? 1 + 0.8 * Math.sqrt(1 - (s.d / 1.7) ** 2) - (s.slot ? 0.8 : 0) : (edge(x, y) === 0 ? 0.3 : 1) - (ink[y * W + x] ? 0.7 : 0));
    }
    return bake(H, (x, y) => {
      const s = screw(x, y);
      if (s) return s.slot ? [70, 60, 44] : mix([168, 136, 76], [100, 128, 96], s.d > 1.2 ? 0.35 : 0.1);
      if (ink[y * W + x]) return [48, 36, 24];
      const e = edge(x, y), mid = 1 - Math.abs(x + 0.5 - W / 2) / (W / 2);
      let c = mix([206, 168, 92], [228, 192, 116], mid * 0.6);
      c = mix(c, [128, 96, 50], (1 - smooth(0, 3, e)) * 0.5 + Math.max(0, tarn(x, y)) * 0.3);
      for (const [cx, cy] of SCR) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < 2.6) c = mix(c, [112, 96, 60], 0.3); }
      return c;
    }, 0.6, { gloss: 0.35, cavity: 0.1 });
  };

  const MATX = {
    clay: { tex: D + 'clay', P: 16 }, dam: { tex: D + 'dam', P: 16 }, dam1: { tex: D + 'dam_crack1', P: 16 }, dam2: { tex: D + 'dam_crack2', P: 16 },
    staff: { tex: D + 'staff', P: 16 }, gred: { tex: D + 'gen_red', P: 16 }, r6005: { tex: D + 'ral6005', P: 16 }, leaves: { tex: D + 'leaves', P: 16 },
    tower: { tex: D + 'tower', P: 16 }, band: { tex: D + 'tower_band', P: 16 }, fillm: { tex: D + 'fill', P: 8 }, gwat: { tex: D + 'green_water', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const cube = (tex, mat) => () => { const m = mk(tex); P(m, 'block', [0, 0, 0], [16, 16, 16], mat, { split: 'xyz' }); return m; };

  // ---------------------------------------------------------------- cooling
  function basin(level) {
    const m = mk('plant/concrete');
    P(m, 'floor', [0, 0, 0], [16, 2, 16], 'conc');
    P(m, 'rim', [0, 2, 14], [16, 16, 16], 'conc');
    if (level) P(m, 'water', [0, 2, 0], [16, level, 14], 'gwat', { hide: ['down'] });
    P(m, 'curb', [0, 15.4, 13.6], [16, 16, 14], 'conc');
    return m;
  }
  function fill() {
    const m = mk(D + 'fill');
    P(m, 'pack', [0, 2, 0], [16, 14, 16], 'fillm');
    for (const x of [1, 14]) P(m, 'beam' + x, [x, 0, 0], [x + 1, 2, 16], 'conc');
    for (const z of [1, 14]) P(m, 'hanger' + z, [0, 14, z], [16, 16, z + 1], 'conc');
    return m;
  }
  // Shell panel: wall 4 thick at the south (outer) face, tilted inwards (in) or outwards (out) by 22.5 degrees,
  // steep variants by 45; the top course carries the red and white band.
  function shell(tilt, top) {
    const m = mk(D + 'tower');
    const a = { none: 0, in: -22.5, out: 22.5, in_steep: -45, out_steep: 45 }[tilt];
    const rot = a ? { axis: 'x', angle: a, origin: [8, 8, 14] } : undefined;
    P(m, 'wall', [0, 0, 12], [16, 16, 16], top ? 'band' : 'tower', { rot, split: '' });
    if (!top) P(m, 'rib', [7.4, 0, 11.4], [8.6, 16, 12], 'tower', { rot, split: '' });
    return m;
  }
  function sprayNozzle() {
    const m = mk('plant/concrete');
    P(m, 'pad', [4, 0, 4], [12, 1, 12], 'conc');
    m.cylY('riser', [8, 8], 1, 1, 10, 'p_water');
    m.cylY('flange', [8, 8], 1.6, 9, 9.6, 'ci', { cap: 'material/cast_iron' });
    m.cylY('nozzle', [8, 8], 1.4, 9.6, 12, 'br');
    m.cylY('tip', [8, 8], 0.6, 12, 13.4, 'br', { cap: 'material/brass' });
    for (const a of [0, 90]) m.postY('tang' + a, [8, 8], 2, a, 0.6, 11.4, 12, 'br', { split: '' });
    return m;
  }
  function intake(fouled) {
    const m = mk('plant/concrete');
    P(m, 'base', [0, 0, 0], [16, 4, 16], 'conc');
    for (const x of [0, 13]) P(m, 'pier' + x, [x, 4, 0], [x + 3, 32, 16], 'conc');
    for (let x = 3.6; x < 13; x += 1.2) P(m, 'bar' + x, [x, 4, 1.6], [x + 0.4, 22, 2.2], 'st');
    P(m, 'rack_beam', [3, 21, 1.2], [13, 22.6, 2.6], 'st');
    if (fouled) P(m, 'debris', [3, 4, 1.2], [13, 14, 1.6], 'leaves', { hide: ['up', 'down', 'east', 'west', 'south'] });
    P(m, 'deck', [3, 28, 0], [13, 29, 16], 'grat');
    P(m, 'pipe', [6, 6, 8], [10, 10, 16], 'p_water');
    P(m, 'pipe_band', [5.6, 7.4, 13], [10.4, 8.6, 13.6], 'p_water');
    P(m, 'screen_motor', [5, 29, 10], [11, 32, 14], 'green');
    P(m, 'marker', [3.4, 24, 0.9], [12.6, 25.4, 1], 'p_water');
    return m;
  }

  // ---------------------------------------------------------------- station supplies
  function charger(state) {
    const m = mk('switchgear_cell/enamel');
    cabinet(m, 'cab', [1, 0, 2.4], [15, 16, 15], 'en', { plate: true });
    m.decal('ammeter', [3, 9, 2.05], [7, 13, 2.2], 'en', 'north', 'parts.gauge');
    m.decal('voltmeter', [8, 9, 2.05], [12, 13, 2.2], 'en', 'north', 'parts.gauge');
    lamp(m, 'charge', 4, 6.6, 2.2, state === 'charging' ? 'l_a' : 'l_off', state === 'charging', 0.6);
    lamp(m, 'float', 6.4, 6.6, 2.2, state === 'float' ? 'l_g' : 'l_off', state === 'float', 0.6);
    P(m, 'switch', [9, 5.6, 1.6], [11, 7.6, 2.2], 'ci');
    P(m, 'switch_h', [9.6, 6.4, 1], [10.4, 8.8, 1.6], 'bk');
    m.box('vent', [3, 1.6, 2.1], [12, 4.4, 2.2], 'en', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 16, 6] } } });
    return m;
  }
  function dayTank() {
    const m = mk('plant/pipe_liquid');
    for (const [x, z] of [[2.4, 2.4], [12.4, 2.4], [2.4, 12.4], [12.4, 12.4]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 1.2, 4, z + 1.2], 'frame');
    P(m, 'tray', [1.6, 0, 1.6], [14.4, 1, 14.4], 'st');
    vessel(m, 'tank', [8, 8], 6.2, 4, 28, 'st', { bottom: true });
    m.ringY('band', [8, 8], 6.6, 0.4, 20, 21.4, 'p_liq');
    P(m, 'gauge_glass', [7.4, 6, 1.4], [8.6, 26, 1.8], 'glass');
    for (const y of [6, 26]) P(m, 'gauge_cock' + y, [7.2, y - 0.6, 1.4], [8.8, y + 0.6, 2.2], 'br');
    P(m, 'vent', [10, 29.6, 7.6], [10.8, 32, 8.4], 'st');
    P(m, 'vent_cap', [9.6, 31.4, 7.2], [11.2, 31.95, 8.8], 'st');
    P(m, 'fill', [4, 29, 4], [5.6, 31, 5.6], 'p_liq');
    P(m, 'outlet', [13.4, 5, 7.4], [16, 6.2, 8.6], 'p_liq');
    P(m, 'valve', [14, 4.4, 6.8], [15.2, 6.8, 9.2], 'red');
    return m;
  }
  // 07 penstock pipe node along z and its side stub (connections like a pipe).
  function penstockNode() { const m = mk('plant/pipe_water'); m.prism('pipe', 'z', [8, 8], 6, 0, 16, 'p_water', { split: '', ends: [] }); for (const z of [0, 15]) m.ring('flange' + z, 'z', [8, 8], 6.6, 1.2, z, z + 1, 'p_water'); return m; }
  function penstockSide() { const m = mk('plant/pipe_water'); m.prism('pipe', 'x', [8, 8], 5, 0, 8, 'p_water', { split: '', ends: ['west'] }); return m; }

  // ---------------------------------------------------------------- dam
  function damBlock(cracks) { return cube(D + 'dam', ['dam', 'dam1', 'dam2'][cracks])(); }
  function damCore(state) {
    const m = mk(D + 'dam');
    P(m, 'plinth', [1, 0, 6], [15, 2, 15], 'dam');
    cabinet(m, 'board', [1.6, 2, 7], [14.4, 16, 14.6], 'en', { plate: false });
    m.box('plate', [4, 12, 6.7], [12, 14, 6.8], 'br', { split: '', face: { north: { tex: D + 'brass_plate', uv: [0, 0, 16, 8] } } });
    const mat = { survey: 'l_w', ok: 'l_g', warning: 'l_a', breach: 'l_r' }[state];
    lamp(m, 'state', 8, 9, 6.8, mat, true, 1);
    m.decal('level', [4, 4, 6.7], [7, 7, 6.8], 'en', 'north', 'parts.gauge');
    m.decal('flow', [9, 4, 6.7], [12, 7, 6.8], 'en', 'north', 'parts.gauge');
    return m;
  }
  function staffGauge() {
    const m = mk(D + 'staff');
    P(m, 'post', [7, -16, 10], [9, 32, 12], 'st', { split: 'y' });
    P(m, 'board', [5, -14, 9], [11, 30, 10], 'staff', { split: 'y', face: { south: 'st', east: 'st', west: 'st', up: 'st', down: 'st' } });
    P(m, 'cap', [6.6, 31, 9.6], [9.4, 32, 12.4], 'st');
    return m;
  }
  // Intake gate frame: two guide piers with steel guides, the hoist on the bridge; the leaf is the partial.
  function intakeGate() {
    const m = mk('plant/concrete');
    for (const x of [0, 13]) { P(m, 'pier' + x, [x, 0, 2], [x + 3, 32, 14], 'conc'); P(m, 'guide' + x, [x === 0 ? 3 : 12.4, 0, 6.6], [x === 0 ? 3.6 : 13, 28, 9.4], 'st'); }
    P(m, 'sill', [3, 0, 6], [13, 1, 10], 'st');
    P(m, 'bridge', [0, 28, 2], [16, 30, 14], 'conc');
    P(m, 'hoist', [4, 30, 4], [12, 32, 12], 'r6005');
    P(m, 'drum', [5, 30.4, 3.4], [11, 31.6, 4], 'ci');
    lamp(m, 'pos', 13.4, 31, 2, 'l_g', true, 0.5);
    return m;
  }
  function gateLeaf() {
    const m = mk(D + 'ral6005');
    P(m, 'skin', [3.6, 1, 7.4], [12.4, 15, 8.6], 'r6005');
    for (const y of [3, 8, 13]) P(m, 'girder' + y, [3.6, y, 8.6], [12.4, y + 1, 10], 'r6005');
    P(m, 'seal_bottom', [3.6, 0, 7.4], [12.4, 1, 8.6], 'rubber');
    for (const x of [3.6, 12]) P(m, 'seal' + x, [x, 1, 7], [x + 0.4, 15, 7.4], 'rubber');
    P(m, 'lug', [7, 15, 7.6], [9, 16.6, 8.4], 'st');
    return m;
  }
  // Tainter gate segment 3x2x1: two piers with the trunnion seats; the leaf (skin plate on radial arms) turns
  // about x through the trunnions at (y 26, z 14).
  function spillway() {
    const m = mk(D + 'dam');
    for (const x of [-16, 28]) P(m, 'pier' + x, [x, 0, 0], [x + 4, 32, 16], 'dam', { split: 'y' });
    P(m, 'ogee', [-12, 0, 0], [28, 3, 16], 'dam');
    P(m, 'ogee_lip', [-12, 3, 0], [28, 4, 6], 'dam');
    for (const x of [-12.6, 28]) m.prism('seat' + x, 'x', [26, 14], 1.6, x, x + 0.6, 'ci', { split: '', ends: ['west', 'east'] });
    P(m, 'bridge', [-16, 30, 0], [32, 32, 6], 'dam');
    return m;
  }
  function spillwayLeaf() {
    const m = mk(D + 'ral6005');
    const o = [8, 26, 14];
    for (const [a, y0, y1] of [[0, 2, 10], [22.5, 10, 18]]) P(m, 'skin' + a, [-12, y0, 1.6], [28, y1, 2.6], 'r6005', { split: 'x', rot: a ? { axis: 'x', angle: a, origin: [8, 10, 2] } : undefined });
    for (const x of [-11, 26]) for (const a of [-22.5, 0]) P(m, `arm_${x}_${a}`, [x, a ? 24.6 : 4, 2.6], [x + 1.6, a ? 25.6 : 25, a ? 14 : 3.6], 'r6005', { rot: a ? { axis: 'x', angle: a, origin: o } : undefined });
    for (const x of [-11, 26]) P(m, 'strut' + x, [x, 6, 2.6], [x + 1.6, 7, 13], 'r6005', { rot: { axis: 'x', angle: 45, origin: [x, 6.5, 2.6] } });
    for (const x of [-12, 26.4]) m.prism('trunnion' + x, 'x', [26, 14], 1.2, x, x + 1.6, 'bright', { split: '', ends: ['west', 'east'] });
    P(m, 'seal', [-12, 1, 1.6], [28, 2, 2.6], 'rubber');
    return m;
  }
  function surge(top) {
    const m = mk(D + 'dam');
    if (!top) {
      m.cylY('shaft', [8, 8], 22, -16, 32, 'dam');
      for (const y of [-12, 4, 20]) m.ringY('ring' + y, [8, 8], 22.6, 0.8, y, y + 1.2, 'st');
      ladder(m, 'ladder', 6.6, -14.4, -16, 32, 'x');
    } else {
      m.cylY('shaft', [8, 8], 22, -16, 16, 'dam');
      m.cylY('roof', [8, 8], 22, 16, 18, 'dam', { cap: D + 'dam' });
      m.cylY('vent', [8, 8], 4, 18, 24, 'st', { cap: 'material/steel' });
      m.cylY('vent_hat', [8, 8], 6, 24, 25, 'st', { cap: 'material/steel' });
      P(m, 'gauge_glass', [7, -10, -14.4], [9, 14, -14], 'glass');
      P(m, 'glow_level', [7.4, -10, -14.6], [8.6, 2, -14.4], 'l_b');
      for (const y of [-10.6, 14]) P(m, 'gauge_cock' + y, [6.6, y, -14.6], [9.4, y + 0.6, -13.6], 'br');
      ladder(m, 'ladder', 0, -14.4, -16, 18, 'x');
    }
    return m;
  }
  function trashRack(clog) {
    const m = mk('material/steel');
    for (let x = 0.6; x < 16; x += 1.6) P(m, 'bar' + x, [x, 0, 7.4], [x + 0.5, 16, 9], 'st');
    for (const y of [2, 14]) P(m, 'tie' + y, [0, y, 9], [16, y + 1, 9.6], 'st');
    if (clog) P(m, 'leaves', [0, 0, 6.8], [16, [0, 5, 10, 16][clog], 7.4], 'leaves', { hide: ['up', 'down', 'east', 'west'] });
    if (clog >= 2) P(m, 'mat', [0, 0, 6.2], [16, clog === 3 ? 12 : 6, 6.8], 'leaves', { hide: ['up', 'down', 'east', 'west', 'south'] });
    return m;
  }

  // ---------------------------------------------------------------- hydro generator
  // Umbrella hydro generator, 5x3x5: the core 3x1x3 carries the upper bracket (spider) with its arms, the thrust
  // bearing housing and the exciter; the stator casing pieces stand round it; the rotor is the partial.
  function genCore() {
    const m = mk(D + 'gen_red');
    m.cylY('cover', [8, 8], 12, 10, 12, 'gred', { cap: D + 'gen_red' });
    for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) m.postY('arm' + a, [8, 8], 17, a, 3, 10, 13, 'gred', { split: '' });
    m.cylY('bearing', [8, 8], 5, 12, 15, 'gred', { cap: D + 'gen_red' });
    m.cylY('exciter', [8, 8], 3, 15, 16, 'ci', { cap: 'material/cast_iron' });
    m.decal('plate', [5, 11, -4.1], [11, 12.6, -4], 'gred', 'north', 'parts.plate');
    return m;
  }
  function genStator() {
    const m = mk(D + 'gen_red');
    P(m, 'casing', [0, 0, 8], [16, 16, 16], 'gred');
    for (const x of [0, 7.4, 14.8]) P(m, 'rib' + x, [x, 0, 7.4], [x + 1.2, 16, 8], 'gred');
    m.box('vent', [2, 4, 7.9], [6, 12, 8], 'gred', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 8, 16] } } });
    m.box('vent2', [9, 4, 7.9], [13, 12, 8], 'gred', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 8, 16] } } });
    P(m, 'cooler_pipe', [0, 13, 7], [16, 14, 7.6], 'p_water');
    return m;
  }
  function genRotor() {
    const m = mk('material/steel');
    m.cylY('shaft', [8, 8], 2.4, 0, 16, 'bright', { cap: 'material/bright_steel' });
    m.ringY('rim', [8, 8], 21, 3, 1, 9, 'st');
    for (let a = 0; a < 360; a += 45) m.postY('spider' + a, [8, 8], 10, a, 1.6, 3, 7, 'st', { split: '' });
    for (let a = 0; a < 360; a += 22.5) m.postY('pole' + a, [8, 8], 22.4, a, 1.8, 2, 8, 'cu', { split: '' });
    return m;
  }
  // Governors: the mechanical flyball governor column (flyballs are the partial) and the electro-hydraulic cabinet.
  function governor(kind) {
    const m = mk('material/cast_iron');
    if (kind === 'mechanical') {
      P(m, 'base', [2, 0, 2], [14, 3, 14], 'ci');
      P(m, 'column', [4, 3, 4], [12, 20, 12], 'ci', { split: 'y' });
      P(m, 'servo', [3, 8, 2.6], [8, 13, 4], 'br');
      m.wheelY('hand', 8, 21, 8, 3, 'red');
      P(m, 'head', [6, 20, 6], [10, 22, 10], 'br');
      P(m, 'oil_pipe', [12, 4, 7.4], [16, 5.2, 8.6], 'p_liq');
      m.decal('gauge', [9, 14, 3.4], [11.4, 16.4, 4], 'ci', 'north', 'parts.gauge');
    } else {
      cabinet(m, 'cab', [1, 0, 1], [15, 30, 15], 'en', { plate: true });
      m.box('screen', [3, 20, 0.6], [10, 25, 0.8], 'en', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 12] } } });
      for (let i = 0; i < 3; i++) lamp(m, 'lamp' + i, 4 + i * 2.4, 17, 0.8, ['l_g', 'l_a', 'l_off'][i], i < 1, 0.5);
      P(m, 'acc', [11.6, 0, 3], [14.4, 12, 6], 'r6005');
    }
    return m;
  }
  function flyballs() {
    const m = mk('material/brass');
    m.cylY('spindle', [8, 8], 0.5, 22, 30, 'bright', { cap: 'material/bright_steel' });
    for (const s of [-1, 1]) {
      P(m, 'arm' + s, [8 + s * 0.3 - 0.3, 25, 7.7], [8 + s * 3.4 + 0.3 * -s, 29, 8.3], 'bright', { rot: { axis: 'z', angle: s * 22.5, origin: [8, 29, 8] } });
      m.cylY('ball' + s, [8 + s * 3.6, 8], 1.3, 24.4, 26.8, 'br', { cap: 'material/brass', bottom: true });
    }
    P(m, 'collar', [7, 23.6, 7], [9, 24.4, 9], 'br');
    return m;
  }

  // ---------------------------------------------------------------- penstock sections (GDD 15)
  function bigPenstock(n) {
    const m = mk('plant/pipe_water');
    const c = n === 2 ? 16 : 8, r = n === 2 ? 15 : 23;
    m.prism('shell', 'z', [c, c], r, 0, 16, 'p_water', { split: 'z' });
    m.ring('joint', 'z', [c, c], r + 0.6, 1.2, 0, 1, 'st');
    for (const s of [-1, 1]) P(m, 'saddle' + s, [c + s * r * 0.5 - 1, n === 2 ? 0 : -16, 6], [c + s * r * 0.5 + 1, c - r * 0.8, 10], 'conc');
    return m;
  }

  // ---------------------------------------------------------------- weather instruments
  function mastTop(m) {
    m.cylY('mast', [8, 8], 0.8, 0, 10, 'galv', { cap: 'disconnector/galvanised' });
    P(m, 'bracket', [6.6, 0, 6.6], [9.4, 1, 9.4], 'galv');
  }
  function anemometer() { const m = mk('disconnector/galvanised'); mastTop(m); m.cylY('body', [8, 8], 1.4, 10, 13, 'light', { cap: 'plant/light' }); return m; }
  function cups() {
    const m = mk('grid_lines/alu');
    m.cylY('hub', [8, 8], 0.8, 13, 14.4, 'alu', { cap: 'grid_lines/alu' });
    for (const a of [0, 90, 180, 270]) {
      m.postY('arm' + a, [8, 8], 2.2, a, 0.3, 13.6, 13.9, 'alu', { split: '' });
      const rad = a * Math.PI / 180, x = 8 + Math.cos(rad) * 4.4, z = 8 - Math.sin(rad) * 4.4;
      m.cylY('cup' + a, [x, z], 1, 13, 14.6, 'alu', { cap: 'grid_lines/alu', bottom: true });
    }
    return m;
  }
  function windVane() { const m = mk('disconnector/galvanised'); mastTop(m); for (const [d, x, z] of [[0, 8, 3.6], [1, 12.4, 8], [2, 8, 12.4], [3, 3.6, 8]]) P(m, 'dir' + d, [x - 0.2, 9, z - 0.2], [x + 0.2, 9.4, z + 0.2], 'bk'); for (const a of [0, 90]) m.postY('cross' + a, [8, 8], 2.2, a, 0.3, 9, 9.3, 'galv', { split: '' }); return m; }
  function vane() {
    const m = mk('material/paint_red');
    m.cylY('pivot', [8, 8], 0.5, 10, 12, 'bright', { cap: 'material/bright_steel' });
    P(m, 'rod', [7.8, 11.4, 2], [8.2, 11.8, 14], 'st');
    P(m, 'tail', [7.9, 10.4, 10.4], [8.1, 14, 14.6], 'red');
    P(m, 'weight', [7.4, 11, 1.4], [8.6, 12.2, 2.6], 'ci');
    return m;
  }
  function reservoirGauge() {
    const m = mk('material/soot');
    P(m, 'case', [1, 1, 13], [15, 15, 16], 'bk');
    m.box('dial', [2, 2, 12.6], [14, 14, 13], 'bk', { split: '', face: { north: { tex: D + 'dial', uv: [0, 0, 16, 16] } } });
    P(m, 'bezel_t', [1, 14, 12.4], [15, 15, 13], 'bk'); P(m, 'bezel_b', [1, 1, 12.4], [15, 2, 13], 'bk');
    P(m, 'conduit', [7.4, 0, 13.6], [8.6, 1, 14.8], 'st');
    return m;
  }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    cooling_tower_basin: B(() => basin(13), 'cooling'), cooling_tower_basin_low: B(() => basin(6), 'cooling'), cooling_tower_basin_empty: B(() => basin(0), 'cooling'),
    cooling_tower_fill: B(fill, 'cooling'),
    cooling_tower_shell: B(() => shell('none', false), 'cooling'), cooling_tower_shell_top: B(() => shell('none', true), 'cooling'),
    cooling_tower_shell_in: B(() => shell('in', false), 'cooling'), cooling_tower_shell_in_top: B(() => shell('in', true), 'cooling'),
    cooling_tower_shell_out: B(() => shell('out', false), 'cooling'), cooling_tower_shell_out_top: B(() => shell('out', true), 'cooling'),
    cooling_tower_shell_in_steep: B(() => shell('in_steep', false), 'cooling'), cooling_tower_shell_in_steep_top: B(() => shell('in_steep', true), 'cooling'),
    cooling_tower_shell_out_steep: B(() => shell('out_steep', false), 'cooling'), cooling_tower_shell_out_steep_top: B(() => shell('out_steep', true), 'cooling'),
    spray_pond_nozzle: B(sprayNozzle, 'cooling'), water_intake: B(() => intake(false), 'cooling'), water_intake_fouled: B(() => intake(true), 'cooling'),
    battery_charger: B(() => charger('off'), 'grid'), battery_charger_charging: B(() => charger('charging'), 'grid'), battery_charger_float: B(() => charger('float'), 'grid'),
    fuel_day_tank: B(dayTank, 'grid'),
    penstock: B(penstockNode, 'hydro'), penstock_side: B(penstockSide, 'hydro'),
    penstock_2x2: B(() => bigPenstock(2), 'hydro'), penstock_3x3: B(() => bigPenstock(3), 'hydro'),
    dam_clay_core: B(cube(D + 'clay', 'clay'), 'hydro'),
    dam_concrete_block: B(() => damBlock(0), 'hydro'), dam_concrete_block_cracked1: B(() => damBlock(1), 'hydro'), dam_concrete_block_cracked2: B(() => damBlock(2), 'hydro'),
    dam_core: B(() => damCore('survey'), 'hydro'), dam_core_ok: B(() => damCore('ok'), 'hydro'), dam_core_warning: B(() => damCore('warning'), 'hydro'), dam_core_breach: B(() => damCore('breach'), 'hydro'),
    level_gauge_staff: B(staffGauge, 'hydro'),
    intake_gate: B(intakeGate, 'hydro'), 'intake_gate/leaf': B(gateLeaf, 'hydro', 'intake_gate/partial/leaf'),
    spillway_gate: B(spillway, 'hydro'), 'spillway_gate/leaf': B(spillwayLeaf, 'hydro', 'spillway_gate/partial/leaf'),
    surge_tank: B(() => surge(false), 'hydro'), surge_tank_top: B(() => surge(true), 'hydro'),
    trash_rack: B(() => trashRack(0), 'hydro'), trash_rack_clogged1: B(() => trashRack(1), 'hydro'), trash_rack_clogged2: B(() => trashRack(2), 'hydro'), trash_rack_clogged3: B(() => trashRack(3), 'hydro'),
    hydro_generator: B(genCore, 'hydro'), hydro_generator_stator: B(genStator, 'hydro'), 'hydro_generator/rotor': B(genRotor, 'hydro', 'hydro_generator/partial/rotor'),
    hydro_governor: B(() => governor('mechanical'), 'hydro'), hydro_governor_electrohydraulic: B(() => governor('electrohydraulic'), 'hydro'),
    'hydro_governor/flyballs': B(flyballs, 'hydro', 'hydro_governor/partial/flyballs'),
    anemometer: B(anemometer, 'instruments'), 'anemometer/cups': B(cups, 'instruments', 'anemometer/partial/cups'),
    wind_vane: B(windVane, 'instruments'), 'wind_vane/vane': B(vane, 'instruments', 'wind_vane/partial/vane'),
    instrument_reservoir_level: B(reservoirGauge, 'instruments'),
  };
  window.M5W = FUTK.machine(BUILDS, paint);
})();
