// NGL fractionation train (3x3x3), hand-authored for Blockbench; replaces the borrowed column_base_large.
// Natural gas liquids are split in three columns in series, as at every gas fractionation unit (GFU): the
// deethanizer (tallest, west), the depropanizer (east) and the debutanizer (south). Each stands on a skirt with a
// kettle reboiler at its foot and an overhead line to the air coolers on the pipe rack along the north edge, which
// return the reflux to the drums under them. Product lines leave the south face. Load in Blockbench desktop:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/gas_processing/ngl_fractionator.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); NGL.paint('<repo>')
//   NGL.build('<repo>', 'ngl_fractionator'); PCART.save('<repo>', 'gas_processing', 'ngl_fractionator')
// Local -16..32 on every axis (anchor in the middle).
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/ngl_fractionator';
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const T = {};

  // ------------------------------------------------------------------ relief painting, 64 px a block
  // Height field plus albedo, lit from the top left and baked (PCART.relief). The tiled materials wrap on the 64 px
  // tile; the fan deck and the column head are mapped by fixed UV and keep their features where the old 32 px
  // textures had them, at twice the size.
  const W = 64, wd = (d) => d - W * Math.round(d / W);
  function norm(f) {                       // rescaled to 0..1 over the tile, so a threshold means a share of the area
    let lo = 1e9, hi = -1e9;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const v = f(x, y); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return (x, y) => (f(x, y) - lo) / (hi - lo || 1);
  }
  function dab(F, cx, cy, rad, v) {        // a round dent (v < 0) or boss with a smooth profile
    const R = Math.ceil(rad) + 1;
    for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++) for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What runs down a face (+y) from each source [x, y, length, width, strength]: narrows, wanders a little, fades.
  function runs(src, seed) {
    const m = new Float32Array(W * W), r = rng(seed);
    for (const [x0, y0, len, w0, k] of src) {
      let x = x0;
      for (let t = 0; t < len; t++) {
        const f = 1 - t / len, w = w0 * (0.35 + 0.65 * f);
        for (let i = -Math.ceil(w); i <= Math.ceil(w); i++) {
          const a = Math.max(0, 1 - Math.abs(i) / (w + 1)) ** 1.5 * f * k, j = wrap(y0 + t, W) * W + wrap(Math.round(x + i), W);
          m[j] = Math.max(m[j], a);
        }
        if (r() < 0.12) x += r() < 0.5 ? -0.5 : 0.5;
      }
    }
    return (x, y) => m[wrap(y, W) * W + wrap(x, W)];
  }
  // Paint knocked off in flakes [x, y, radius, squash], the outline torn by noise: 1 in the middle, 0 at the rim.
  function chips(list, seed) {
    const edge = fbm(seed, W, W, [4, 2], [1, 0.6]);
    return (x, y) => {
      for (const [cx, cy, cr, sq] of list) {
        const e = Math.hypot(wd(x + 0.5 - cx), wd(y + 0.5 - cy) * sq) + edge(x, y) * 1.2;
        if (e < cr) return 1 - e / cr;
      }
      return 0;
    };
  }
  // Value noise stretched sx times along x (sx divides 64), for brush furrows and rolling marks.
  function streaks(seed, g, sx) { const n = vnoise(rng(seed), W / sx, W, g); return (x, y) => n(x / sx, y); }

  // Cold columns: thick rolled plate left bare of cladding (it runs below ambient), so the white alkyd goes straight
  // on the steel. A girth weld crosses every block with its bead under the paint. The paint has chalked to a dry
  // matte and faded in clouds; the shell sweats in summer, so rust has come through at pinholes in the coat and at
  // the weld toe and bled down in thin brown tails, and the bead holds dust that the rain draws down in grey streaks.
  T.white = () => {
    const H = field(W, W), r = rng(1101);
    const plate = fbm(1102, W, W, [32, 16], [0.5, 0.2]), coat = fbm(1103, W, W, [4, 2], [0.08, 0.05]), chalk = norm(fbm(1104, W, W, [32, 16, 8], [1, 0.6, 0.3]));
    const seam = (x) => 38 + Math.sin(x * 2 * Math.PI / 64 + 2.1) * 0.5;
    const pins = [];
    for (let i = 0; i < 4; i++) pins.push([r() * W, r() * W, 0.4 + r() * 0.4]);
    const toe = [9, 30, 52];
    const rust = runs(pins.map(([x, y, s]) => [x, y + 0.5, 4 + r() * 9, 0.3 + s * 0.4, 0.35]).concat(toe.map((x) => [x, seam(x) + 1.8, 8 + r() * 14, 0.8, 0.4])), 1105);
    const grime = [];
    for (let i = 0; i < 10; i++) { const x = r() * W; grime.push([x, seam(x) + 2.2, 16 + r() * 30, 0.4 + r() * 1.2, 0.3 + r() * 0.5]); }
    const dirt = runs(grime, 1106);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ad = Math.abs(y + 0.5 - seam(x));
      let h = plate(x, y) + coat(x, y);
      if (ad < 1.7) h += 0.28 * Math.sqrt(1 - (ad / 1.7) ** 2) * (0.9 + coat(x * 3, y) * 0.8);
      H.set(x, y, h);
    }
    for (const [x, y, s] of pins) dab(H, x, y, s + 0.4, -0.25);
    return bake(H, (x, y) => {
      let c = shade([221, 220, 213], 0.97 + chalk(x, y) * 0.05);
      for (const [px, py, s] of pins) { const d = Math.hypot(wd(x + 0.5 - px), wd(y + 0.5 - py)); if (d < s + 0.4) c = mix(c, [132, 88, 58], smooth(s + 0.4, s * 0.3, d) * 0.7); }
      const ad = Math.abs(y + 0.5 - seam(x));
      const tr = toe.reduce((m, x0) => Math.max(m, smooth(2.6, 0, Math.abs(wd(x + 0.5 - x0)))), 0) * smooth(2.6, 1, ad);
      c = mix(c, [128, 86, 56], tr * 0.6);
      c = mix(c, [150, 104, 72], rust(x, y) * 0.65);
      return mix(c, [150, 150, 144], dirt(x, y) * 0.5);
    }, 0.7, { cavity: 0.12 });
  };
  // Deck slab and the fireproofing on the skirts: concrete floated and steel-trowelled, the trowel's overlapping
  // arcs burnished a shade darker with a faint ridge where each pass stopped; sand and cement in the skin, a few
  // pop-outs over shallow aggregate, a hairline shrinkage crack wandering across, dark patches where condensate and
  // drips of liquid hydrocarbon soaked in, and a rust stain left by a steel offcut that lay in the rain.
  T.concrete = () => {
    const H = field(W, W), r = rng(1111), A = field(W, W);
    const sand = fbm(1112, W, W, [4, 2], [0.12, 0.08]), cloud = fbm(1113, W, W, [32, 16, 8], [1, 0.6, 0.3]), soak = norm(fbm(1114, W, W, [32, 16, 8], [1, 0.6, 0.35]));
    for (let i = 0; i < 9; i++) {                         // trowel passes: arcs of radius 18..30 px swept 50..90 degrees
      const cx = r() * W, cy = r() * W, R = 18 + r() * 12, a0 = r() * Math.PI * 2, sw = 0.9 + r() * 0.7;
      for (let t = 0; t < sw; t += 0.6 / R) for (let j = -3; j <= 3; j++) {
        const rr = R + j, x = Math.floor(cx + Math.cos(a0 + t) * rr), y = Math.floor(cy + Math.sin(a0 + t) * rr);
        A.set(x, y, Math.max(A.at(x, y), 1 - Math.abs(j) / 3.5));
        if (j === 3) H.add(x, y, 0.025);
      }
    }
    const pops = [];
    for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * W, s = 0.9 + r() * 1.1; pops.push([x, y, s]); dab(H, x, y, s, -0.55); }
    const crack = new Set();
    let cx = r() * W, cy = 0, ang = Math.PI / 2 + 0.3;
    for (let t = 0; t < 72; t++) { crack.add(wrap(Math.round(cy), W) * W + wrap(Math.round(cx), W)); ang += (r() - 0.5) * 0.7; cx += Math.cos(ang) * 0.9; cy += Math.sin(ang) * 0.9; ang += (Math.PI / 2 + 0.3 - ang) * 0.15; }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, sand(x, y) + cloud(x, y) * 0.25 - (crack.has(y * W + x) ? 0.2 : 0));
    const RS = [44, 18];
    return bake(H, (x, y) => {
      let c = shade([157, 155, 147], 1 + cloud(x, y) * 0.07 + sand(x, y) * 0.3 - A.at(x, y) * 0.035);
      for (const [px, py, s] of pops) if (Math.hypot(wd(x + 0.5 - px), wd(y + 0.5 - py)) < s * 0.6) c = mix(c, [118, 114, 106], 0.6);
      if (crack.has(wrap(y, W) * W + wrap(x, W))) c = shade(c, 0.84);
      const o = smooth(0.62, 0.9, soak(x, y));
      if (o > 0) c = mix(c, [104, 100, 92], o * 0.55);
      const rs = Math.hypot(wd(x + 0.5 - RS[0]) * 0.35, wd(y + 0.5 - RS[1]) * 1.4) + cloud(x * 4, y * 4) * 3;
      if (rs < 5) c = mix(c, [146, 108, 80], smooth(5, 1, rs) * 0.4);
      return c;
    }, 0.7, { cavity: 0.14 });
  };
  // Hot-dip galvanised rack steel: the spangle of zinc crystals, each facet tilted its own way so it takes the light
  // brighter or duller, weathered to a matte grey patina; a drainage run of thicker zinc where the bath ran off as it
  // came out; white rust (zinc hydroxide) blooming where water stood; a red rust spot where a drill or a grinder cut
  // through the coat.
  T.galv = () => {
    const H = field(W, W), r = rng(1121), S = cells(W, W, 300, 1122);
    const patina = norm(fbm(1123, W, W, [32, 16, 8], [1, 0.6, 0.3])), bloom = norm(fbm(1124, W, W, [16, 8, 4], [1, 0.6, 0.3])), wave = fbm(1125, W, W, [32, 16], [0.4, 0.2]);
    const drain = runs([[20, 6, 30, 1.6, 0.9], [22, 10, 18, 0.8, 0.6], [49, 40, 22, 1.2, 0.8]], 1126);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const s = S(x, y), tx = (s.site.v - 0.5) * 0.04, ty = (s.site.u - 0.5) * 0.04;
      H.set(x, y, wave(x, y) + s.sdx * tx + s.sdy * ty + drain(x, y) * 0.5);
    }
    const RD = [38, 24];
    const red = runs([[RD[0], RD[1] + 1, 7, 0.6, 0.5]], 1127);
    return bake(H, (x, y) => {
      const s = S(x, y);
      let c = shade([152, 158, 160], 0.96 + s.site.v * 0.07);
      c = mix(c, [128, 132, 132], smooth(0.45, 0.85, patina(x, y)) * 0.55);
      c = mix(c, [196, 198, 194], smooth(0.72, 0.95, bloom(x, y)) * 0.55);
      c = mix(c, [140, 144, 144], drain(x, y) * 0.5);
      const d = Math.hypot(wd(x + 0.5 - RD[0]), wd(y + 0.5 - RD[1]));
      if (d < 1.2) c = mix([112, 74, 52], [138, 104, 82], d / 1.2);
      return mix(c, [134, 100, 78], red(x, y) * 0.45);
    }, 0.8, { cavity: 0.1, gloss: 0.15 });
  };
  // Liquid hydrocarbon lines in GOST 14202 brown: thick alkyd enamel brushed along the run over red-brown GF-021
  // primer. Brush furrows, two sags where the coat ran, the gloss gone chalky in the sun; chips knocked through to
  // the primer and the steel with rust round them and run down below, and dark weeps of condensate oil.
  T.oil = () => {
    const H = field(W, W), r = rng(1131), G = field(W, W);
    const brush = streaks(1132, 2, 8), fine = streaks(1133, 1, 4), wave = fbm(1134, W, W, [32, 16], [0.5, 0.25]), sun = norm(fbm(1135, W, W, [32, 16, 8], [1, 0.6, 0.3]));
    const flakes = [[14, 50, 2.0, 1.3], [41, 17, 1.4, 1.1], [58, 39, 0.9, 1], [29, 33, 0.7, 1.2]];
    const ch = chips(flakes, 1136);
    const rust = runs(flakes.map(([x, y, s]) => [x, y + s * 0.5, 6 + s * 7 + r() * 6, s * 0.55, 0.55]), 1137);
    const weep = runs([[33, 4, 26, 2.2, 0.6], [6, 22, 18, 1.4, 0.5]], 1138);
    for (const [sx, sy, hw, len] of [[24, 8, 1.8, 7], [52, 46, 1.4, 5]]) {
      for (let t = 0; t < len; t++) {
        const w = hw * (0.75 + 0.25 * t / len);
        for (let j = -3; j <= 3; j++) { const q = Math.abs(j) / w; if (q < 1) G.add(sx + j, sy + t, (1 - q * q) * (0.3 + 0.4 * t / len)); }
      }
      dab(G, sx + 0.5, sy + len, hw * 1.1, 0.7);
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = ch(x, y);
      H.set(x, y, wave(x, y) + (brush(x, y) - 0.5) * 0.3 + (fine(x, y) - 0.5) * 0.14 + G.at(x, y) * 0.55 - (k > 0 ? 0.4 : 0) - (k > 0.45 ? 0.2 : 0));
    }
    return bake(H, (x, y) => {
      const k = ch(x, y);
      let c = shade([124, 79, 48], 0.98 + (brush(x, y) - 0.5) * 0.06);
      c = mix(c, [140, 104, 82], smooth(0.6, 0.95, sun(x, y)) * 0.3);
      if (k > 0.45) c = mix([76, 70, 64], [98, 58, 36], 0.5); else if (k > 0) c = [138, 64, 44];
      c = mix(c, [96, 54, 30], rust(x, y) * 0.6);
      return mix(c, [62, 44, 30], weep(x, y) * 0.5);
    }, 0.8, { cavity: 0.12, gloss: 0.12 });
  };
  // Handrails and their posts, 33 mm tube in signal yellow. Hands have worn the paint thin along the rail to the
  // grey primer and in places to steel polished dark by palms; greasy glove marks, scuffs where tools were dragged
  // along it, and the odd chip with rust in it.
  T.yellow = () => {
    const H = field(W, W), r = rng(1141);
    const wear = norm(fbm(1142, W, W, [16, 8, 4], [1, 0.6, 0.3])), skin = fbm(1143, W, W, [32, 16], [0.4, 0.2]), coat = fbm(1144, W, W, [4, 2], [0.08, 0.05]);
    const grease = norm(fbm(1145, W, W, [8, 4], [1, 0.6]));
    const flakes = [[11, 21, 1.5, 1.4], [47, 52, 1.1, 1.2], [36, 7, 0.8, 1]];
    const ch = chips(flakes, 1146);
    const rust = runs(flakes.map(([x, y, s]) => [x, y + s * 0.5, 5 + s * 6, s * 0.5, 0.5]), 1147);
    const scuffs = [];
    for (let i = 0; i < 9; i++) scuffs.push([r() * W, r() * W, 4 + r() * 10, (r() - 0.5) * 0.25]);
    const scuff = (x, y) => scuffs.some(([sx, sy, len, sl]) => { const u = wd(x + 0.5 - sx); return u >= 0 && u < len && Math.abs(wd(y + 0.5 - sy - u * sl)) < 0.5; });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const w = smooth(0.68, 0.92, wear(x, y)), k = ch(x, y);
      H.set(x, y, skin(x, y) + coat(x, y) * (1 - w) - w * 0.25 - (k > 0 ? 0.35 : 0) - (scuff(x, y) ? 0.12 : 0));
    }
    return bake(H, (x, y) => {
      const w = smooth(0.68, 0.92, wear(x, y)), k = ch(x, y);
      let c = shade([214, 174, 40], 0.98 + skin(x, y) * 0.08);
      if (w > 0) c = mix(c, w > 0.7 ? [84, 84, 82] : [150, 140, 104], Math.min(1, w * 1.1));
      if (scuff(x, y)) c = mix(c, [120, 112, 92], 0.5);
      if (k > 0.45) c = [90, 62, 44]; else if (k > 0) c = [132, 126, 110];
      c = mix(c, [118, 72, 40], rust(x, y) * 0.55);
      return mix(c, [120, 98, 40], smooth(0.75, 0.95, grease(x, y)) * 0.35);
    }, 0.7, { cavity: 0.12, gloss: 0.15 });
  };
  // Top of the air cooler, under the fan stacks: rows of aluminium finned tubes run along x, their fins catching the
  // light as soft ribs with the dark gaps between the rows; a patch of fins flattened by a hose, grey-brown fouling
  // of dust and insects caught in the fins. The fan ring (as in the old 32 px texture, centred, 28 px radius) is a
  // galvanised orifice ring with its rolled lip and twelve bolts, and down inside it the four aluminium blades of an
  // axial fan on a cast hub, dust caked on their leading edges, over the shadowed tubes far below.
  T.fans = () => {
    const H = field(W, W), r = rng(1151), C = 32;
    const finN = fbm(1152, W, W, [2, 1], [1, 0.5]), foul = norm(fbm(1153, W, W, [16, 8, 4], [1, 0.6, 0.3])), flat = norm(fbm(1154, W, W, [16, 8], [1, 0.5]));
    const zinc = fbm(1155, W, W, [8, 4], [1, 0.5]);
    const BL = [0.35, 0.35 + Math.PI / 2, 0.35 + Math.PI, 0.35 + 1.5 * Math.PI];
    const polar = (x, y) => { const dx = x + 0.5 - C, dy = y + 0.5 - C; return [Math.hypot(dx, dy), Math.atan2(dy, dx)]; };
    const blade = (d, a) => {                 // signed offset across the chord of the nearest blade, scaled -1..1, or null
      if (d < 4.5 || d > 24.2) return null;
      for (const b of BL) {
        let da = a - b; da -= 2 * Math.PI * Math.round(da / (2 * Math.PI));
        const half = (3.8 + d * 0.06) / d;
        if (Math.abs(da) < half) return da / half;
      }
      return null;
    };
    const tube = (y) => { const v = wrap(y, 4) + 0.5; return Math.cos((v - 2) / 2 * Math.PI / 1.1); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const [d, a] = polar(x, y);
      let h;
      if (d >= 29) h = Math.max(0, tube(y)) * 0.7 + (finN(x, y) - 0) * 0.12 * (1 - smooth(0.72, 0.9, flat(x, y)));
      else if (d >= 25) { const q = (d - 27) / 2; h = 1.6 + 0.6 * Math.sqrt(Math.max(0, 1 - q * q)); }
      else {
        const b = blade(d, a);
        if (d < 4.5) h = 0.6 + 1.2 * Math.sqrt(1 - (d / 4.5) ** 2);
        else if (b !== null) h = 0.2 - b * 0.35;
        else h = -1.2 + Math.max(0, tube(y)) * 0.25;
      }
      H.set(x, y, h);
    }
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.1; dab(H, C + Math.cos(a) * 27.2, C + Math.sin(a) * 27.2, 0.9, 0.5); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 1.1; dab(H, C + Math.cos(a) * 2.6, C + Math.sin(a) * 2.6, 0.7, 0.35); }
    return bake(H, (x, y) => {
      const [d, a] = polar(x, y);
      if (d >= 29) {
        const v = tube(y);
        let c = v > 0 ? shade([112, 116, 118], 0.9 + v * 0.14) : [52, 56, 58];
        c = mix(c, [140, 142, 140], smooth(0.72, 0.9, flat(x, y)) * 0.4 * (v > 0 ? 1 : 0.3));
        return mix(c, [104, 94, 78], smooth(0.6, 0.9, foul(x, y)) * 0.5);
      }
      if (d >= 25) return shade([104, 108, 108], 1 + zinc(x, y) * 0.08 - smooth(26, 25, d) * 0.15);
      if (d < 4.5) return shade([90, 92, 94], 1);
      const b = blade(d, a), deep = 0.55 + 0.45 * smooth(25, 18, d);
      if (b !== null) {
        let c = shade([118, 122, 126], deep * (0.95 + (1 - Math.abs(b)) * 0.08));
        if (b < -0.55) c = mix(c, [112, 104, 90], 0.5);              // dust caked on the leading edge
        return c;
      }
      return shade(Math.max(0, tube(y)) > 0 ? [42, 46, 48] : [22, 24, 26], deep);
    }, 0.7, { cavity: 0.14 });
  };
  // Column top seen from above (fixed UV, the disc fills the square as in the old 32 px texture): a pressed
  // torispherical head in the same chalky white as the shell, the overhead nozzle flange in the middle and the girth
  // weld to the shell near the rim; rain runs off it and leaves a grey film that thickens towards the rim and a dirt
  // line where it stalls above the weld bead. The cap is cut across eight rotated strips that each turn this texture
  // their own way, so everything here depends only on the distance from the centre (lit from straight above) and the
  // chalky clouds are too faint to show a seam between strips.
  T.head = () => {
    const im = img(W, W), C = 32, R = 32, k = 0.9;
    const chalk = norm(fbm(1162, W, W, [16, 8], [1, 0.5]));
    const prof = (d) => {
      let h = d < 1 ? 7 * (1 - d * d) * (1 - 0.25 * d * d) : 0;
      if (Math.abs(d - 0.935) < 0.035) h += 0.45 * Math.sqrt(1 - ((d - 0.935) / 0.035) ** 2);
      if (d < 0.17) h += d < 0.12 ? 1.4 : 0.7;
      return h;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C) / R, e = 0.5 / R;
      const s = (prof(d + e) - prof(d - e)) * k, lit = 0.82 + 0.2 / Math.hypot(s, 1);
      let c = shade([214, 214, 208], 0.985 + chalk(x, y) * 0.03);
      if (d < 0.17) c = shade([204, 204, 198], d < 0.12 ? 1 : 0.92);
      c = mix(c, [158, 158, 150], smooth(0.45, 1.0, d) * 0.28);
      c = mix(c, [132, 130, 122], smooth(0.035, 0, Math.abs(d - 0.885)) * 0.45);
      put(im, x, y, shade(c, lit));
    }
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    white: { tex: 'ngl_fractionator/white', P: 16 }, concrete: { tex: 'ngl_fractionator/concrete', P: 16 },
    galv: { tex: 'ngl_fractionator/galv', P: 16 }, oil: { tex: 'ngl_fractionator/oil', P: 16 },
    yellow: { tex: 'ngl_fractionator/yellow', P: 16 }, fans: { tex: 'ngl_fractionator/fans', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT), { particle: 'ngl_fractionator/white' });

  const TAN16 = Math.tan(Math.PI / 16);
  function cylY(m, name, c, r, y0, y1, mat, o = {}) {
    const h = r * TAN16, w = 2 * h, k = 16 / (2 * r), tex = m.mat[mat].tex, cuts = [y0];
    for (let y = Math.floor(y0 / 16) * 16 + 16; y < y1; y += 16) cuts.push(y);
    cuts.push(y1);
    let facet = o.seed || 0, n = 0;
    for (let s = 0; s + 1 < cuts.length; s++) {
      const a = cuts[s], b = cuts[s + 1], base = Math.floor(a / 16) * 16, last = s + 2 === cuts.length;
      [[true, 0], [true, 22.5], [true, 45], [true, -22.5], [true, -45], [false, 0], [false, 22.5], [false, -22.5]].forEach(([wide, ang], i) => {
        const top = b + (last && o.cap ? i * 0.01 : 0);
        const f = wide ? [c[0] - r, a, c[1] - h] : [c[0] - h, a, c[1] - r];
        const t = wide ? [c[0] + r, top, c[1] + h] : [c[0] + h, top, c[1] + r];
        const sides = wide ? ['east', 'west'] : ['north', 'south'];
        const face = {}, hide = [];
        for (const d of DIRS) {
          if (sides.includes(d)) {
            const u0 = ((facet++ * 0.6180339) % 1) * (16 - w);
            face[d] = { tex, uv: [u0, 16 - (b - base), u0 + w, 16 - (a - base)] };
          } else if (d === 'up' && last && o.cap) {
            face.up = { tex: o.cap, uv: [(f[0] - c[0] + r) * k, (f[2] - c[1] + r) * k, (t[0] - c[0] + r) * k, (t[2] - c[1] + r) * k] };
          } else hide.push(d);
        }
        m.els.push({ name: `${name}_${n++}`, from: f, to: t, mat, hide, face,
          rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
      });
    }
  }

  // A column: skirt, shell, top head, platforms with handrails every 16 units, reboiler at the foot, overhead.
  function column(m, name, x, z, r, top, seed) {
    cylY(m, `${name}_skirt`, [x, z], r - 0.3, -15, -10, 'concrete', { seed });
    cylY(m, `${name}_shell`, [x, z], r, -10, top, 'white', { seed: seed + 1 });
    cylY(m, `${name}_head`, [x, z], r - 1.2, top, top + 1.2, 'white', { seed: seed + 2, cap: 'ngl_fractionator/head' });
    for (let y = 2; y < top - 4; y += 16) {
      m.box(`${name}_platform_${y}`, [x - r - 0.5, y, z + r - 1], [x + r + 0.5, y + 0.5, z + r + 2.4], 'galv', { split: '' });
      m.box(`${name}_rail_${y}`, [x - r - 0.5, y + 4.4, z + r + 2], [x + r + 0.5, y + 4.8, z + r + 2.4], 'yellow', { split: '' });
      for (const px of [x - r - 0.5, x + r + 0.1]) m.box(`${name}_post_${y}_${px}`, [px, y + 0.5, z + r + 2], [px + 0.4, y + 4.8, z + r + 2.4], 'yellow', { split: '' });
    }
    // kettle reboiler at the foot, toward the deck centre
    m.box(`${name}_reboiler`, [x - 2, -13, z - r - 4], [x + 2, -9, z - r + 0.5], 'white', { split: '' });
  }
  // Overhead vapour line: up from the head to height y, then north over the coolers.
  function overhead(m, name, x, z, top, y) {
    m.box(`${name}_ovh_up`, [x - 0.8, top + 1.2, z - 0.8], [x + 0.8, y + 0.8, z + 0.8], 'oil', { split: '' });
    m.box(`${name}_ovh_run`, [x - 0.8, y - 0.8, -12], [x + 0.8, y + 0.8, z - 0.8], 'oil', { split: '' });
  }

  function fractionator() {
    const m = mk();
    m.box('deck', [-16, -16, -16], [32, -15, 32], 'concrete', { hide: ['down'] });
    // the three columns: deethanizer, depropanizer, debutanizer
    column(m, 'c2', -6, 8, 5, 26, 1);
    column(m, 'c3', 13, 4, 4.4, 22, 5);
    column(m, 'c4', 12, 22, 3.8, 16, 9);
    // pipe rack along the north edge carrying the air coolers, reflux drums under it
    for (const x of [-15, 0, 15, 30]) m.box(`rack_leg_${x}`, [x, -15, -15], [x + 1.2, 20, -13.8], 'galv');
    m.box('rack_beam_lo', [-15, 4, -15], [31.2, 5, -13.8], 'galv');
    m.box('rack_beam_hi', [-15, 19, -15.8], [31.2, 20, -7], 'galv');
    m.box('cooler', [-14, 20, -15.8], [30, 22.4, -7.4], 'galv', { face: { up: 'fans' } });
    for (const x of [-12, 4, 20]) m.box(`cooler_plenum_${x}`, [x, 22.4, -15], [x + 8, 23, -8.2], 'galv', { split: '' });
    for (const [x, len] of [[-12, 9], [3, 8], [17, 7]]) {
      m.prism(`drum_${x}`, 'x', [-9, -11], 2.2, x, x + len, 'white', { ends: ['west', 'east'] });
      m.box(`drum_saddle_${x}`, [x + 1, -15, -12.6], [x + 2, -11, -9.4], 'galv', { split: '' });
      m.box(`drum_saddle2_${x}`, [x + len - 2, -15, -12.6], [x + len - 1, -11, -9.4], 'galv', { split: '' });
    }
    // overheads to the coolers
    overhead(m, 'c2', -6, 8, 26, 29.5);
    overhead(m, 'c3', 13, 4, 22, 26.5);
    overhead(m, 'c4', 12, 22, 16, 24.5);
    // product lines along the deck to the south face
    for (const [x, n] of [[-2, 'ethane'], [6, 'propane'], [26, 'butane']]) {
      m.box(`product_${n}`, [x - 0.7, -14.6, 14], [x + 0.7, -13.2, 32], 'oil', { split: 'z' });
    }
    m.box('feed', [-16, -14.6, 0], [-11, -13.2, 1.4], 'oil', { split: '' });
    return m;
  }

  const BUILDS = { ngl_fractionator: { model: fractionator } };
  window.NGL = { paint, BUILDS, build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
})();
