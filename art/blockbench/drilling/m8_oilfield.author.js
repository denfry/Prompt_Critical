// M8 oil and gas field equipment not yet in the mod, hand-authored (replaces the spec_oilgas.py placeholders):
// BOP accumulator and its levers, capping stack, crown block and sheaves, drill floor tile, kill manifold, mud
// degasser and mud-gas separator, shale shaker and its screen deck, cold box, turboexpander and rotor, core
// analysis bench, logging truck and cable drum, seismic vibrator and its eccentric rotor, desalter, pumpjack frame
// and the samson post and horse head segments, centrifugal and reciprocating compressors with their partials,
// cathodic protection rectifier and test post, gas bullet, odorizer, tank radar gauge with the floating roof, tank
// roof and shell pieces, and the natural blocks (oil slick, rock salt, gas seep, natural bitumen, hot spring vent).
// Run headless: node art/tools/pcart_headless.js <repo> drilling/m8_oilfield.author.js M8F --paint
//
// Front to the north. Partial pivots as the placeholders: accumulator levers on the panel at z 0..1; crown sheaves
// about x through (y 8, z 8); shaker deck x 3..25 at y 8; turboexpander shaft about x through (8, 8); logging drum
// about x through (y 15, z 16); vibrator rotor about x through (y 9.9, z 16); centrifugal compressor coupling about
// x through (y 12, z 16) at x -16..-10; reciprocating crankshaft about x through (y 8, z 16), pistons along z at
// x 13..15, y 10..12; floating roof moves in y.
(function () {
  const { rng, img, put, mix, vnoise } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm8field/', T = {};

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

  // Aluminium paint on a storage tank shell (the leafing flake in the binder gives the dull metal sheen, sun and rain
  // chalk it grey): one horizontal girth weld a course with its rippled bead standing proud, the coat failing first
  // along the bead so rust bleeds out of it and runs down, grime caught on the bead and washed down in streaks.
  T.tank_silver = () => {
    const fleck = fbm(36106, 64, 64, [4, 2], [1, 0.6]);
    return coat({
      seed: 36101, base: [178, 182, 184], primer: [150, 146, 140], bare: [96, 92, 88], rustC: [142, 92, 58], oilC: [60, 56, 50], dirtC: [124, 122, 116],
      wave: 0.6, scale: 0.2, brushAmp: 0, tone: 0.05, chips: 3, chip: [0.6, 1.4], runs: 0.8, gloss: 0.15,
      tint: (c, x, y, k) => (k ? c : shade(c, 1 + fleck(x, y) * 0.05)),
      marks: ({ r, H, R, D }) => {
        for (let x = 0; x < 64; x++) for (let j = -2; j <= 2; j++) H.add(x, 60 + j, (1 - (j / 2.6) ** 2) * (0.9 + 0.25 * Math.sin(x * 1.7)));
        for (let i = 0; i < 4; i++) { const x = r() * 64; dab(R, x, 61, 1.3, 0.6); smear(R, x, 62, 6 + r() * 10, 0.8, 0.8, r); }
        for (let i = 0; i < 7; i++) smear(D, r() * 64, 62, 10 + r() * 22, 1 + r() * 1.5, 0.35, r);
      },
    });
  };
  // White on the LPG bullet, so the sun heats the gas less: a smooth sprayed coat, pinpoints of rust bleeding through
  // from weld spatter under it, grey grime drawn down in faint streaks by rain.
  T.white = () => {
    const r0 = rng(36107), rain = vnoise(r0, 64, 8, 2);
    return coat({
      seed: 36102, base: [230, 230, 224], primer: [190, 186, 176], bare: [110, 104, 98], rustC: [170, 112, 72], oilC: [90, 86, 80], dirtC: [176, 172, 160],
      wave: 0.5, scale: 0, brushAmp: 0, tone: 0.025, chips: 2, chip: [0.5, 1.1], runs: 0.9, gloss: 0.15,
      marks: ({ r, R, D }) => {
        for (let i = 0; i < 6; i++) { const x = r() * 64, y = r() * 64; dab(R, x, y, 0.7, 0.8); smear(R, x, y + 0.5, 3 + r() * 6, 0.5, 0.45, r); }
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) D.add(x, y, smooth(0.55, 0.85, rain(x, y / 8)) * 0.22);
      },
    });
  };
  // GOST 14202 marking on gas pipework: yellow enamel brushed round the pipe, and the red warning ring of a flammable
  // gas painted over it between masking lines (rows 24..40, where the old ring was), its edges a little ragged where
  // the tape lifted; chips through the red to the yellow and through both to the steel, rust, grime.
  T.gasband = () => {
    const r0 = rng(36108), e1 = vnoise(r0, 64, 1, 3), e2 = vnoise(r0, 64, 1, 3);
    const band = (x, y) => y + 0.5 > 24 + (e1(x, 0) - 0.5) * 1.2 && y + 0.5 < 40 + (e2(x, 0) - 0.5) * 1.2;
    return coat({
      seed: 36109, base: [222, 184, 42], primer: [222, 184, 42], bare: [90, 86, 80], rustC: [130, 72, 38], oilC: [60, 50, 36], dirtC: [120, 108, 88],
      wave: 0.5, scale: 0.15, brushAmp: 0.18, brushLen: 16, brushTone: 0.04, tone: 0.05, chips: 5, chip: [0.6, 1.6], runs: 0.6, gloss: 0.12,
      tint: (c, x, y, k) => (band(x, y) && k === 0 ? shade([194, 40, 34], c[0] / 222) : k === 1 && !band(x, y) ? [132, 126, 116] : c),
      marks: ({ H, D, r }) => {
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (band(x, y)) H.add(x, y, 0.18);
        for (let i = 0; i < 8; i++) dab(D, r() * 64, 44 + r() * 20, 1.5 + r() * 2.5, 0.22);
      },
    });
  };
  // Yellow vehicle enamel on the vibrator truck and the test posts: glossy where it is clean, but they live in the
  // field, so fine dust is sprayed up over the lower part, a few mud splashes, chips with rust.
  T.yellow_post = () => coat({
    seed: 36103, base: [228, 190, 44], primer: [140, 136, 126], bare: [90, 86, 80], rustC: [136, 78, 40], oilC: [60, 50, 36], dirtC: [166, 148, 114],
    wave: 0.5, scale: 0.1, brushAmp: 0, tone: 0.04, chips: 4, chip: [0.6, 1.8], runs: 0.6, gloss: 0.22,
    marks: ({ r, H, D }) => {
      for (let i = 0; i < 90; i++) { const y = 64 * (1 - Math.pow(r(), 1.6)); dab(D, r() * 64, y, 0.4 + r() * 0.7, 0.55); }
      for (let i = 0; i < 5; i++) { const x = r() * 64, y = 40 + r() * 24, s = 1 + r() * 1.6; for (let k = 0; k < 3; k++) { dab(D, x + (r() - 0.5) * s, y + (r() - 0.5) * s, s, 1.1); dab(H, x, y, s, 0.2); } }
    },
  });
  // Grey-green machinery enamel on the reciprocating compressor, sprayed over plate: compressors are oily, so a thin
  // film of lube oil darkens it in patches, weeps run down from the joints and packing, and dust sticks to the oil.
  T.greygreen = () => {
    const film = fbm(36113, 64, 64, [24, 10], [1, 0.5]);
    return coat({
      seed: 36104, base: [102, 120, 106], primer: [130, 126, 118], bare: [84, 80, 76], rustC: [112, 70, 44], oilC: [44, 40, 30], dirtC: [96, 92, 80],
      wave: 0.7, scale: 0.3, brushAmp: 0, tone: 0.05, chips: 3, chip: [0.6, 1.6], runs: 0.4, gloss: 0.12,
      marks: ({ r, H, O, D }) => {
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const f = c01((film(x, y) - 0.1) * 1.6) * 0.3; O.add(x, y, f); D.add(x, y, f * 0.5); }
        for (let i = 0; i < 3; i++) { const x = r() * 64, y = r() * 40; dab(O, x, y, 1.6, 0.8); smear(O, x, y, 14 + r() * 18, 0.9 + r() * 0.6, 1.2, r); smear(H, x, y, 12, 0.6, 0.2, r); }
      },
    });
  };
  // Grey-blue enamel on the cast casings of the turboexpander and the centrifugal compressor: the sand skin of the
  // casting under the coat, white tide marks where condensate from the cold end dried and left its salts, a lube oil
  // drip.
  T.greyblue = () => {
    const sand = fbm(36114, 64, 64, [3, 1.5], [1, 0.7]), tide = fbm(36115, 64, 64, [32, 16, 8], [1, 0.5, 0.25]);
    return coat({
      seed: 36105, base: [112, 130, 146], primer: [130, 126, 118], bare: [78, 76, 74], rustC: [110, 72, 48], oilC: [56, 46, 30], dirtC: [200, 202, 196],
      wave: 0.6, scale: 0, brushAmp: 0, tone: 0.05, chips: 3, chip: [0.6, 1.6], runs: 0.4, gloss: 0.12,
      marks: ({ r, H, O, D }) => {
        for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
          H.add(x, y, sand(x, y) * 0.3);
          const t = tide(x, y);
          D.add(x, y, (smooth(0.05, 0.0, Math.abs(t - 0.12)) * 0.4 + smooth(0.04, 0.0, Math.abs(t + 0.18)) * 0.3) * smooth(-0.2, 0.3, t + 0.3));
        }
        const x = r() * 64, y = r() * 32; dab(O, x, y, 1.4, 0.9); smear(O, x, y, 22, 1, 1.2, r);
      },
    });
  };

  // Travertine round the hot spring: calcite laid down film by film from the cooling water, so it is banded in wavy
  // laminae of cream and buff, some iron-stained ochre; elongated pores lie along the layers where gas bubbles were
  // trapped. The top of the tile is the rim of the pool: wet there, with a green film of algae.
  T.travertine = () => {
    const W = 64, H = field(W, W), r = rng(36111), warp = fbm(36116, W, W, [32, 16], [1, 0.5]), grit = fbm(36117, W, W, [4, 2], [1, 0.6]), alg = fbm(36118, W, W, [12, 4], [1, 0.5]);
    const yy = (x, y) => y + warp(x, y) * 7;
    const lam = (x, y) => { const v = yy(x, y) / W * 2 * Math.PI; return Math.sin(v * 5 + 0.7) * 0.5 + Math.sin(v * 11 + 2.1) * 0.3 + Math.sin(v * 3) * 0.2; };
    const pores = [];
    for (let i = 0; i < 34; i++) pores.push([r() * W, r() * W, 1.2 + r() * 3, 0.5 + r() * 0.7]);
    const PM = new Float32Array(W * W), py = pores.map(([cx, cy]) => yy(cx | 0, cy | 0));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) pores.forEach(([cx, , rx, ry], i) => {
      const q = Math.hypot(wd(x + 0.5 - cx, W) / rx, wd(yy(x, y) - py[i], W) / ry);
      if (q < 1) PM[y * W + x] = Math.max(PM[y * W + x], 1 - q);
    });
    const pore = (x, y) => PM[y * W + x];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const l = lam(x, y);
      H.set(x, y, l * 0.6 - smooth(0.05, 0, Math.abs(l)) * 0.4 + grit(x, y) * 0.25 - pore(x, y) * 2);
    }
    return bake(H, (x, y) => {
      const l = lam(x, y), p = pore(x, y);
      let c = mix([212, 198, 168], [224, 214, 190], c01(l * 0.8 + 0.5));
      if (Math.sin(yy(x, y) / W * 2 * Math.PI * 7 + 1) > 0.75) c = mix(c, [196, 150, 96], 0.35);
      if (Math.abs(l) < 0.05) c = shade(c, 0.9);
      if (p > 0) c = mix(c, [132, 116, 92], Math.min(1, p * 2));
      const wet = smooth(10, 0, y) * c01(0.5 + alg(x, y) * 1.5);
      return wet > 0 ? mix(c, [150, 158, 112], wet * 0.45) : c;
    }, 0.7, { cavity: 0.2 });
  };
  // The hot spring pool from above: clear water over a pale bottom, deep blue over the vent in the middle where the
  // conduit drops away, turquoise in the shallows; gas and steam bubble up over the vent and send rings of ripples
  // out across the pool, a light wind wrinkle over all.
  T.spring_water = () => {
    const W = 64, H = field(W, W), r = rng(36119), wind = fbm(36120, W, W, [8, 4], [1, 0.5]), bub = [];
    for (let i = 0; i < 14; i++) { const a = r() * 6.283, q = Math.pow(r(), 0.6) * 5; bub.push([32 + Math.cos(a) * q, 32 + Math.sin(a) * q, 0.6 + r() * 0.9]); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(wd(x + 0.5 - 32, W), wd(y + 0.5 - 32, W));
      let h = Math.sin(d * 0.85) * 0.7 * Math.exp(-d / 18) * smooth(2, 6, d) + wind(x, y) * 0.35;
      for (const [bx, by, s] of bub) { const q = Math.hypot(x + 0.5 - bx, y + 0.5 - by) / s; if (q < 1) h += Math.sqrt(1 - q * q) * 1.2; }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const d = Math.hypot(wd(x + 0.5 - 32, W), wd(y + 0.5 - 32, W));
      let c = mix([30, 118, 172], [84, 206, 204], smooth(4, 22, d));
      for (const [bx, by, s] of bub) if (Math.hypot(x + 0.5 - bx, y + 0.5 - by) < s) c = mix(c, [214, 240, 240], 0.55);
      return c;
    }, 0.55, { gloss: 0.5, cavity: 0.05 });
  };

  // Ground over a gas seep: grey clay soil bleached where the gas kills the plants and reduces the iron, dried and
  // shrunk into polygons with curled rims and open cracks, the soil round the cracks darkened by condensate, a few
  // pebbles in the crust. The burning seep keeps the same cracks with the gas alight in them, the soil round them
  // baked red and sooted.
  function seepGround(hot) {
    const W = 64, H = field(W, W), r = rng(36121), poly = cells(W, W, 22, 36122), mott = fbm(36123, W, W, [16, 6], [1, 0.5]), fine = fbm(36124, W, W, [3, 1.5], [1, 0.6]);
    const peb = [];
    for (let i = 0; i < 9; i++) peb.push([r() * W, r() * W, 0.8 + r() * 1.2, r()]);
    const pebAt = (x, y) => peb.find(([px, py, s]) => Math.hypot(wd(x + 0.5 - px, W), wd(y + 0.5 - py, W)) < s);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const g = poly(x, y).gap, p = pebAt(x, y);
      H.set(x, y, (g < 1.3 ? -1.6 : g < 3 ? 0.45 * (3 - g) / 1.7 : 0) + mott(x, y) * 0.5 + fine(x, y) * 0.15 + (p ? 0.8 : 0));
    }
    return bake(H, (x, y) => {
      const g = poly(x, y).gap, p = pebAt(x, y);
      if (g < 1.3) return [40, 36, 32];
      let c = mix([124, 118, 110], [142, 130, 112], c01(mott(x, y) * 1.5 + 0.5));
      if (g < 2.6) c = mix(c, hot ? [120, 62, 40] : [92, 84, 74], (2.6 - g) / 1.3 * (hot ? 0.7 : 0.45));
      if (hot && g < 4) c = mix(c, [40, 34, 30], (4 - g) / 2.7 * 0.35);
      if (p) c = mix([110, 104, 98], [156, 146, 128], p[3]);
      return c;
    }, 0.7, {
      cavity: 0.2,
      emit: hot ? (x, y) => { const g = poly(x, y).gap; return g < 1.3 ? mix([236, 112, 30], [255, 232, 150], c01((1.3 - g) / 1.0)) : null; } : null,
    });
  }
  T.cracked = () => seepGround(false);
  T.cracked_hot = () => seepGround(true);
  // Natural bitumen oozing out at the surface: black and glossy where fresh, wrinkled into ropy folds as the skin
  // cools and creeps, dulled grey-brown where the sun has oxidised it, sand and grit stuck in it, a gas bubble.
  T.bitumen = () => {
    const W = 64, H = field(W, W), r = rng(36131), warp = fbm(36132, W, W, [32, 16], [1, 0.5]), lump = fbm(36133, W, W, [32, 12], [1, 0.4]), ox = fbm(36134, W, W, [16, 6], [1, 0.5]);
    const fold = (x, y) => Math.abs(Math.sin(2 * Math.PI * (4 * y + x) / W + warp(x, y) * 6));
    const grit = new Map();
    for (let i = 0; i < 30; i++) grit.set(Math.floor(r() * W) + W * Math.floor(r() * W), r());
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lump(x, y) * 2.2 + fold(x, y) * 0.6 + (grit.has(x + W * y) ? 0.6 : 0));
    const bx = r() * W, by = r() * W;
    dab(H, bx, by, 3.2, 2.4);
    return bake(H, (x, y) => {
      const g = grit.get(x + W * y);
      if (g !== undefined) return g < 0.5 ? [118, 106, 86] : [84, 78, 70];
      const o = c01((ox(x, y) - 0.12) * 3);
      return mix([16, 14, 13], [46, 42, 38], o * 0.8);
    }, 0.8, { gloss: 0.55, cavity: 0.2 });
  };
  // Rock salt from the dome: coarse halite crystals interlocked, each its own grain cleaved in steps along its cube
  // faces so the facets catch the light, milky white to pink where iron oxide stains it, the boundaries between
  // grains fine and dark, a band of grey anhydrite clay running through the bed with dark specks.
  T.salt = () => {
    const W = 64, H = field(W, W), grain = cells(W, W, 30, 36141), warp = fbm(36142, W, W, [32, 16], [1, 0.5]), r = rng(36143);
    const clay = (x, y) => { const v = y + warp(x, y) * 6; return Math.abs(wd(v - 40, W)) < 3.2 + warp(x, y) * 2; };
    const specks = new Set();
    for (let i = 0; i < 40; i++) specks.add(Math.floor(r() * W) + W * Math.floor(r() * W));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = grain(x, y), a = p.site.u * Math.PI / 2, step = 2.5 + p.site.v * 2.5;
      const along = p.sdx * Math.cos(a) + p.sdy * Math.sin(a);
      H.set(x, y, Math.floor(along / step) * 0.45 + (along / step - Math.floor(along / step)) * 0.12 - (p.gap < 0.8 ? 0.8 : 0));
    }
    return bake(H, (x, y) => {
      const p = grain(x, y), v = p.site.v;
      if (p.gap < 0.8) return [150, 132, 128];
      let c = v < 0.45 ? [238, 232, 228] : v < 0.75 ? [228, 196, 190] : [214, 212, 214];
      c = shade(c, 1 + smooth(6, 0, p.d) * 0.04);
      if (clay(x, y)) c = specks.has(x + W * y) ? [70, 66, 62] : mix(c, [164, 158, 150], 0.65);
      return c;
    }, 0.6, { gloss: 0.15, cavity: 0.15 });
  };
  // Crude oil spreading on water (translucent): where the film is thickest it is dark brown, then as it thins the
  // interference colours of a thin film in their order (bronze, purple, blue, green-gold, silver), drawn out by wind
  // and current into swirls. Each age thinner: the fresh slick mostly brown with rainbow fringes, the old one a
  // silvery sheen with a few coloured threads. Thicker film is more opaque.
  const SHEEN = [[0, [176, 180, 184]], [0.12, [196, 196, 194]], [0.22, [150, 156, 96]], [0.31, [72, 104, 168]], [0.4, [130, 82, 132]], [0.5, [156, 108, 62]], [0.62, [92, 62, 38]], [1, [58, 40, 26]]];
  const slick = (age, alpha) => () => {
    const W = 64, im = img(W, W), warp = fbm(36151, W, W, [32, 16], [1, 0.6]), base = fbm(36152, W, W, [32, 16, 8], [1, 0.5, 0.25]), streak = fbm(36153, W, W, [8, 4], [1, 0.5]);
    const th = new Float32Array(W * W);
    let sa = 0;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const s = Math.sin(2 * Math.PI * (x + 2 * y) / W + warp(x, y) * 8) * 0.12;
      th[y * W + x] = c01(0.52 + base(x, y) * 0.9 + s + streak(x, y) * 0.08 - age * 0.17);
      sa += 0.55 + th[y * W + x] * 0.9;
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = th[y * W + x];
      let c = SHEEN[SHEEN.length - 1][1];
      for (let i = 1; i < SHEEN.length; i++) if (t <= SHEEN[i][0]) { c = mix(SHEEN[i - 1][1], SHEEN[i][1], smooth(SHEEN[i - 1][0], SHEEN[i][0], t)); break; }
      put(im, x, y, [c[0], c[1], c[2], Math.round(Math.min(255, alpha * (0.55 + t * 0.9) * W * W / sa))]);
    }
    return im;
  };
  T.slick0 = slick(0, 170); T.slick1 = slick(1, 130); T.slick2 = slick(2, 90); T.slick3 = slick(3, 50);
  // The capping stack after it stood in a well fire: the rig red cooked brown and blistered, blisters burst to the
  // grey primer, sheets of paint burnt off to blue-black heat-scaled steel, and over everything a dry velvet soot,
  // thickest in the hollows, wiped off in streaks where the crews have handled it since.
  T.soot_red = () => {
    const W = 64, H = field(W, W), r = rng(36161), peel = fbm(36162, W, W, [24, 12, 6], [1, 0.6, 0.3]), soot = fbm(36163, W, W, [16, 6, 3], [1, 0.6, 0.3]), temper = fbm(36164, W, W, [12, 5], [1, 0.5]);
    const B = field(W, W), burst = field(W, W), wipe = field(W, W);
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * W, s = 0.8 + Math.pow(r(), 2) * 2.2; dab(B, x, y, s, 1.2); if (r() < 0.35) dab(burst, x, y, s * 0.6, 1); }
    for (let i = 0; i < 2; i++) { const y = r() * W, x0 = r() * W; for (let t = 0; t < 26; t++) dab(wipe, x0 + t, y + Math.sin(t * 0.2) * 1.5, 2.2, 0.35); }
    const bare = (x, y) => peel(x, y) > 0.22;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, bare(x, y) ? -0.6 : c01(B.at(x, y)) * 1.1 - c01(burst.at(x, y)) * 1.2);
    return bake(H, (x, y) => {
      let c;
      if (bare(x, y)) c = mix([44, 44, 52], [62, 68, 92], c01(temper(x, y) + 0.5));
      else if (burst.at(x, y) > 0.4) c = [92, 88, 84];
      else c = mix([96, 38, 30], [70, 34, 28], c01(B.at(x, y)));
      const s = c01(0.55 + soot(x, y) * 1.4) * (1 - c01(wipe.at(x, y)) * 0.6);
      return mix(c, [20, 19, 19], Math.min(0.85, s * 0.8));
    }, 0.6, { cavity: 0.25 });
  };
  // Cryogenic warning plate on the cold box (the 16 px drawing scaled 4x, the snowflake about the same centre): blue
  // stove enamel on a steel plate with a white six-armed snowflake, a rolled rim, four rivets in the corners; rime
  // from the cold round the rim, a chip with rust at one corner.
  T.cryo = () => {
    const W = 64, H = field(W, W), r = rng(36171), rime = fbm(36172, W, W, [8, 3], [1, 0.6]), C = 34, RA = 22;
    const seg = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, t = c01(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)); return Math.hypot(px - ax - vx * t, py - ay - vy * t); };
    const segs = [];
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + k * Math.PI / 3, ex = C + Math.cos(a) * RA, ey = C + Math.sin(a) * RA;
      segs.push([C, C, ex, ey, 1.3]);
      for (const [f, l] of [[0.5, 7], [0.75, 5]]) for (const s of [-1, 1]) {
        const bx = C + Math.cos(a) * RA * f, by = C + Math.sin(a) * RA * f, b = a + s * Math.PI / 4;
        segs.push([bx, by, bx + Math.cos(b) * l, by + Math.sin(b) * l, 1]);
      }
    }
    const flake = (x, y) => segs.some(([ax, ay, bx, by, w]) => seg(x + 0.5, y + 0.5, ax, ay, bx, by) < w) || Math.hypot(x + 0.5 - C, y + 0.5 - C) < 3;
    const RIV = [[5, 5], [59, 5], [5, 59], [59, 59]], edge = (x, y) => Math.min(x + 0.5, y + 0.5, W - x - 0.5, W - y - 0.5);
    const chipAt = (x, y) => Math.hypot(x + 0.5 - 61, y + 0.5 - 61) + (rime(x, y) * 3) < 4;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = edge(x, y);
      let h = e < 2.5 ? 0.8 * Math.sin(Math.PI * e / 2.5) + 0.2 : 0;
      for (const [rx, ry] of RIV) { const q = Math.hypot(x + 0.5 - rx, y + 0.5 - ry) / 1.8; if (q < 1) h = 1 + Math.sqrt(1 - q * q); }
      if (flake(x, y)) h += 0.12;
      if (chipAt(x, y)) h -= 0.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      if (chipAt(x, y)) return mix([96, 90, 84], [124, 70, 40], 0.6);
      for (const [rx, ry] of RIV) if (Math.hypot(x + 0.5 - rx, y + 0.5 - ry) < 1.8) return [150, 152, 156];
      let c = flake(x, y) ? [238, 240, 240] : shade([40, 90, 170], 1 + rime(x, y) * 0.05);
      const fr = smooth(8, 1, edge(x, y)) * c01(0.4 + rime(x, y) * 1.6);
      return fr > 0 ? mix(c, [222, 232, 240], fr * 0.5) : c;
    }, 0.6, { gloss: 0.2, cavity: 0.15 });
  };
  // Brown enamel of a helium cylinder (the GOST 949 colour), thick and hard, but cylinders are rolled about on their
  // foot rings and knocked against racks: scrapes round the circumference through to the grey primer and the steel,
  // rust in the older ones, chips, dust settled on the shoulder.
  T.he = () => coat({
    seed: 36175, base: [150, 120, 80], primer: [128, 124, 116], bare: [88, 84, 80], rustC: [120, 66, 36], oilC: [50, 42, 32], dirtC: [170, 160, 140],
    wave: 0.5, scale: 0.15, brushAmp: 0, tone: 0.05, chips: 5, chip: [0.6, 1.6], runs: 0.5, gloss: 0.15,
    marks: ({ r, H, R, S, D }) => {
      for (let i = 0; i < 6; i++) {
        const x = r() * 64, y = r() * 64, len = 12 + r() * 20, a = (r() - 0.5) * 0.14;
        scrape(H, S, x, y, len, a, 0.35);
        if (r() < 0.5) for (let t = 2; t < len - 2; t += 2) dab(R, x + Math.cos(a) * t, y + Math.sin(a) * t, 0.8, 0.35);
      }
      const dust = fbm(36176, 64, 64, [16, 6], [1, 0.5]);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) D.add(x, y, c01(dust(x, y) * 2) * 0.15);
    },
  });

  const MATX = {
    silver: { tex: D + 'tank_silver', P: 16 }, wbul: { tex: D + 'white', P: 16 }, gband: { tex: D + 'gasband', P: 16 }, ypost: { tex: D + 'yellow_post', P: 16 },
    gg: { tex: D + 'greygreen', P: 16 }, gb: { tex: D + 'greyblue', P: 16 }, trav: { tex: D + 'travertine', P: 16 }, swat: { tex: D + 'spring_water', P: 16 },
    crack: { tex: D + 'cracked', P: 16 }, crackhot: { tex: D + 'cracked_hot', P: 16 }, bitu: { tex: D + 'bitumen', P: 16 }, salt: { tex: D + 'salt', P: 16 },
    soot_red: { tex: D + 'soot_red', P: 16 }, he: { tex: D + 'he', P: 16 },
    rigred: { tex: 'oil/rig_red', P: 16 }, pump: { tex: 'oil/pump_paint', P: 16 }, rope: { tex: 'oil/rope', P: 16 }, mud: { tex: 'oil/mud', P: 16 },
    frost: { tex: 'm8ref/frost', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const wheel = (m, n, x, y, z, r, w) => m.prism(n, 'z', [x, y], r, z, z + w, 'rubber', { split: '', ends: ['north', 'south'] });

  // ---------------------------------------------------------------- drilling
  function accumulator(charged) {
    const m = mk('oil/rig_red');
    FUTK.skid(m, 'skid', [0, 1], [32, 15]);
    for (let i = 0; i < 6; i++) for (const z of [9.6, 12.8]) m.cylY(`bottle_${i}_${z}`, [2.4 + i * 2.8, z], 1.3, 1.4, 13, 'rigred', { cap: 'oil/rig_red' });
    P(m, 'manifold', [1, 13, 8.6], [18, 14, 14], 'st');
    motor(m, 'pump', 'x', [4, 4.6], 2.2, 1, 10, 'blue', { feet: false });
    cabinet(m, 'panel', [18, 1.4, 1], [31, 15, 6], 'rigred', { plate: false, inset: 0.6 });
    for (const x of [20.6, 23.6, 26.6]) m.decal('g' + x, [x - 1.2, 10, 0.6], [x + 1.2, 12.4, 0.8], 'rigred', 'north', 'parts.gauge');
    lamp(m, 'charged', 29.4, 11, 0.8, 'l_g', charged, 0.5);
    for (const x of [20.5, 22.7, 24.9, 27.1]) P(m, 'lever_base' + x, [x - 0.6, 4.4, 0.6], [x + 0.6, 5.6, 1], 'ci');
    return m;
  }
  function levers() {
    const m = mk('material/bright_steel');
    for (const x of [20.5, 22.7, 24.9, 27.1]) { P(m, 'arm' + x, [x - 0.3, 5, 0.2], [x + 0.3, 8, 0.8], 'bright'); P(m, 'knob' + x, [x - 0.6, 7.4, 0], [x + 0.6, 8, 1], 'red'); }
    return m;
  }
  function capping(state) {
    const m = mk(state === 'sooty' ? D + 'soot_red' : 'oil/rig_red');
    const mat = state === 'sooty' ? 'soot_red' : 'rigred', w = state === 'closed' ? 1 : 2;
    m.cylY('connector', [8, 8], 5, -0.03, 6, mat, { cap: 'oil/rig_red' });
    for (const [y, n] of [[6, 'lower'], [14, 'upper']]) {
      P(m, 'ram_' + n, [3, y, 3], [13, y + 7, 13], mat);
      for (const s of [-1, 1]) m.prism(`bonnet_${n}_${s}`, 'x', [y + 3.5, 8], 2.8, s < 0 ? -w : 13, s < 0 ? 3 : 16 + w, mat, { split: '', ends: [s < 0 ? 'west' : 'east'] });
      P(m, 'flange_' + n, [2.4, y - 0.6, 2.4], [13.6, y, 13.6], 'ci');
    }
    m.cylY('mandrel', [8, 8], 3.6, 21, 28, mat, { cap: 'oil/rig_red' });
    for (const s of [-1, 1]) P(m, 'choke' + s, [s < 0 ? 0 : 12, 18, 7], [s < 0 ? 4 : 16, 20, 9], 'ci');
    for (const x of [3, 12]) P(m, 'lug' + x, [x, 28, 7], [x + 1, 31, 9], 'yel');
    P(m, 'lug_bar', [3, 30, 7.4], [13, 31, 8.6], 'yel');
    return m;
  }
  function crown() {
    const m = mk('plant/yellow');
    for (const z of [0, 13]) P(m, 'main' + z, [-16, 0, z], [32, 4, z + 3], 'yel');
    for (const x of [-16, 29]) P(m, 'cross' + x, [x, 0, -16], [x + 3, 4, 24], 'yel');
    P(m, 'deck_n', [-13, 3, -16], [29, 3.6, 0], 'chequer'); P(m, 'deck_s', [-13, 3, 16], [29, 3.6, 24], 'chequer');
    for (const x of [-12.6, 27.4]) P(m, 'bearing' + x, [x, 4, 5], [x + 1.2, 11, 11], 'ci');
    P(m, 'gin_pole', [6, 4, 22], [8, 32, 24], 'yel', { split: 'y' });
    P(m, 'gin_top', [6, 30, 10], [8, 32, 24], 'yel');
    PLANT.railing(m, 'rail_n', -16, 32, 4, -16, 'x');
    return m;
  }
  function sheaves() {
    const m = mk('material/steel');
    m.prism('shaft', 'x', [8, 8], 1, -12.03, 28.03, 'bright', { split: '', ends: ['west', 'east'] });
    for (let x = -11, i = 0; x < 27; x += 6.4, i++) {
      m.prism('sheave' + i, 'x', [8, 8], 5, x, x + 2.6, 'st', { split: '', ends: ['west', 'east'] });
      m.prism('rope' + i, 'x', [8, 8], 4.4, x + 0.8, x + 1.8, 'rope', { split: '' });
    }
    return m;
  }
  function floorTile(formed) {
    const m = mk('material/chequer');
    P(m, 'deck', [0, 15, 0], [16, 16, 16], 'chequer');
    for (const z of [1, 13]) P(m, 'beam' + z, [0, 12, z], [16, 15, z + 2], 'yel');
    if (formed) {
      for (const [x, z] of [[1, 1], [13, 1], [1, 13], [13, 13]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 2, 12, z + 2], 'yel');
      P(m, 'toe', [0, 16, 0], [16, 17, 0.6], 'yel');
    }
    return m;
  }
  function killManifold() {
    const m = mk('material/steel');
    FUTK.skid(m, 'skid', [0, 1], [16, 15]);
    m.prism('header', 'x', [6, 8], 1.6, -0.07, 16.07, 'st', { split: '' });
    for (const x of [3.4, 8, 12.6]) {
      P(m, 'valve' + x, [x - 1.4, 4, 6.6], [x + 1.4, 8, 9.4], 'rigred');
      m.wheelY('hw' + x, x, 10.4, 8, 1.6, 'ci');
      P(m, 'stem' + x, [x - 0.2, 8, 7.8], [x + 0.2, 10.4, 8.2], 'bright');
    }
    P(m, 'check', [5.2, 4.4, 9.4], [7, 7.6, 13], 'rigred');
    P(m, 'gauge_t', [10.4, 7.6, 3], [11.2, 10, 3.8], 'br');
    gauge(m, 'gauge', 10.8, 11.4, 3, 1.2);
    return m;
  }
  function degasser() {
    const m = mk('m3grid/tank');
    FUTK.skid(m, 'skid', [2, 1], [16, 14]);
    vessel(m, 'tank', [9, 8], 5, 2, 20, 'tank', { bottom: false });
    motor(m, 'vac', 'z', [4.4, 4.4], 1.8, 2, 8, 'blue', { feet: false });
    P(m, 'vent', [8.4, 22, 7.4], [9.6, 28.07, 8.6], 'p_gas');
    P(m, 'vent_ring', [8.2, 25, 7.2], [9.8, 25.6, 8.8], 'red');
    P(m, 'inlet', [13, 15, 7.4], [16.03, 16.2, 8.6], 'mud');
    P(m, 'outlet', [13, 3, 7.4], [16.03, 4.2, 8.6], 'mud');
    gauge(m, 'vac_g', 9, 13, 2.8, 1);
    return m;
  }
  function mudGasSep() {
    const m = mk('material/steel');
    for (const [x, z] of [[4, 2], [11, 2], [4, 10], [11, 10]]) P(m, `leg_${x}_${z}`, [x, -15.95, z], [x + 1, -10, z + 1], 'frame');
    vessel(m, 'shell', [8, 6.5], 4.6, -10, 18, 'st', { bottom: true });
    P(m, 'vent', [7.4, 20, 5.9], [8.6, 31.93, 7.1], 'gband');
    P(m, 'inlet', [12, 8, 5.9], [13, 9.2, 7.1], 'mud');
    P(m, 'u_tube', [7.4, -15, 0], [8.6, -13.8, 2], 'mud');
    P(m, 'u_leg', [7.4, -15, -0.03], [8.6, -9, 1.2], 'mud');
    ladder(m, 'ladder', 11.6, 10.6, -15.95, 22, 'z');
    return m;
  }
  function shaker() {
    const m = mk('plant/blue');
    for (const x of [1, 27]) for (const z of [1, 12]) { P(m, `foot_${x}_${z}`, [x, 0, z], [x + 3, 3, z + 2], 'frame'); P(m, `spring_${x}_${z}`, [x + 0.6, 3, z + 0.4], [x + 2.4, 6, z + 1.6], 'bright'); }
    for (const z of [0.6, 13.4]) P(m, 'basket' + z, [3, 6, z], [26, 12, z + 1], 'blue');
    P(m, 'basket_floor', [3, 6, 1.6], [26, 6.6, 13.4], 'blue');
    P(m, 'feeder', [0, 6, 1], [3, 16, 15], 'blue');
    P(m, 'flowline', [0, 13, 6], [1, 16, 10], 'mud');
    P(m, 'chute', [26, 3, 2], [32, 6, 14], 'st', { rot: { axis: 'z', angle: -22.5, origin: [26, 6, 8] } });
    for (const z of [0, 13]) motor(m, 'vib' + z, 'x', [14, z + 1], 1.6, 12, 18, 'blue', { feet: false });
    P(m, 'tank_lip', [0, 0, 0], [32, 1, 15], 'st');
    return m;
  }
  function screenDeck() { const m = mk('plant/blue'); P(m, 'screen', [3, 8, 2], [25, 9, 14], 'grat'); P(m, 'mud_on', [3, 9, 3], [14, 9.2, 13], 'mud', { hide: ['down'] }); return m; }

  // ---------------------------------------------------------------- gas processing
  function coldBox(cold) {
    const m = mk('material/steel');
    P(m, 'box', [-14, -16, -14], [30, 30, 30], 'st', { split: 'xyz' });
    for (let x = -14; x < 30; x += 11) for (const z of [-14.6, 30]) P(m, `stiff_${x}_${z}`, [x, -16, z], [x + 1, 30, z + 0.6], 'frame');
    P(m, 'roof', [-15, 30, -15], [31, 32, 31], 'st');
    for (const [y, i] of [[-8, 0], [4, 1], [16, 2]]) {
      P(m, 'nozzle' + i, [-16, y, 4], [-14, y + 3, 7], cold ? 'frost' : 'st');
      P(m, 'nozzle_e' + i, [30, y + 2, 9], [32, y + 5, 12], cold ? 'frost' : 'st');
    }
    m.box('cryo', [2, 6, -14.7], [8, 12, -14.6], 'st', { split: '', face: { north: { tex: D + 'cryo', uv: [0, 0, 16, 16] } } });
    m.decal('plate', [10, 8, -14.7], [14, 10, -14.6], 'st', 'north', 'parts.plate');
    ladder(m, 'ladder', 24, -15.4, -16, 30, 'x');
    return m;
  }
  function turboexpander() {
    const m = mk('m8field/greyblue');
    P(m, 'base', [0, 0, 1], [32, 2, 15], 'frame');
    m.prism('volute', 'x', [8, 8], 6, 0.6, 7, 'silver', { split: '' });
    P(m, 'inlet', [2, 13, 6], [6, 16.03, 10], 'frost');
    m.prism('outlet', 'x', [8, 8], 3, -0.03, 0.6, 'frost', { split: '', ends: ['west'] });
    P(m, 'bearing', [7, 2, 4], [14, 12, 12], 'gb');
    m.prism('comp', 'x', [8, 8], 5, 14, 22, 'gb', { split: '' });
    P(m, 'comp_out', [17, 12, 6.6], [19, 16, 9.4], 'p_gas');
    P(m, 'lube', [22, 2, 2], [30, 8, 14], 'gb');
    P(m, 'lube_line', [14, 12, 2], [22, 13, 3], 'p_liq');
    return m;
  }
  function turboRotor() { const m = mk('material/bright_steel'); m.prism('shaft', 'x', [8, 8], 1, -0.04, 28.03, 'bright', { split: '', ends: ['west', 'east'] }); return m; }

  // ---------------------------------------------------------------- exploration
  function coreBench(busy) {
    const m = mk('m6auto/white');
    for (const x of [0.6, 30.4]) P(m, 'leg' + x, [x, 0, 2], [x + 1, 11, 15], 'dk');
    P(m, 'top', [0, 11, 2], [32, 12, 15], 'wh');
    P(m, 'porosimeter', [2, 12, 4], [10, 18, 12], 'ss');
    m.decal('poro_g', [4.6, 14, 3.4], [7.4, 16.8, 4], 'ss', 'north', 'parts.gauge');
    P(m, 'permeameter', [12, 12, 5], [20, 15, 11], 'ss');
    m.prism('holder', 'x', [17, 8], 1.4, 13, 19, 'bright', { split: '' });
    m.cylY('core', [23, 6], 1, 12, 16, 'mud', { cap: 'oil/mud' });
    m.cylY('he', [28, 11], 1.8, 0, 24, 'he', { cap: D + 'he' });
    m.cylY('he_valve', [28, 11], 0.7, 24, 26.03, 'br');
    P(m, 'he_line', [21, 24.6, 10.6], [28, 25.2, 11.2], 'br');
    lamp(m, 'busy', 30, 13.4, 2, 'l_g', busy, 0.5);
    return m;
  }
  function loggingTruck() {
    const m = mk('plant/blue');
    for (const x of [-12, 4, 24]) for (const z of [1.5, 26]) wheel(m, `wheel_${x}_${z}`, x + 2, 3, z, 3, 4.4);
    P(m, 'chassis', [-16, 3, 4], [32, 5, 28], 'frame');
    P(m, 'cab', [20, 5, 5], [32, 22, 27], 'blue');
    P(m, 'windscreen', [31.8, 13, 7], [32, 20, 25], 'glass');
    for (const [f, t] of [[[-14, 5, 3.5], [20, 28, 5]], [[-14, 5, 27], [20, 28, 28.5]], [[-14, 26, 5], [20, 28, 27]], [[12, 5, 5], [20, 26, 27]]]) P(m, 'van', f, t, 'blue');
    P(m, 'floor', [-16, 5, 5], [12, 6, 27], 'chequer');
    for (const x of [-12.6, 6]) P(m, 'drum_stand' + x, [x, 6, 13], [x + 1.6, 16, 19], 'frame');
    P(m, 'console', [8, 6, 20], [12, 14, 26], 'dk');
    m.box('counter', [8.6, 11, 19.8], [11.4, 13, 20], 'dk', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 8] } } });
    P(m, 'boom', [-16, 6, 15], [-14, 22, 17], 'yel');
    m.prism('depth_wheel', 'z', [-14, 22], 1.8, 14, 18, 'st', { split: '' });
    return m;
  }
  function cableDrum() {
    const m = mk('m6auto/black');
    m.prism('drum', 'x', [15, 16], 5.6, -10, 6, 'cable', { split: 'x' });
    for (const x of [-12, 6]) m.prism('flange' + x, 'x', [15, 16], 7.2, x, x + 2, 'st', { split: '', ends: ['west', 'east'] });
    return m;
  }
  function vibrator() {
    const m = mk(D + 'yellow_post');
    for (const x of [2, 26]) for (const z of [0, 27]) wheel(m, `wheel_${x}_${z}`, x + 2, 4, z, 4, 5);
    P(m, 'frame', [0, 5, 5], [32, 8, 27], 'ypost');
    P(m, 'cab', [24, 8, 6], [32, 16, 26], 'ypost');
    P(m, 'glass', [31.8, 10, 8], [32, 15, 24], 'glass');
    P(m, 'plate', [6, 0, 8], [22, 1.4, 24], 'st');
    for (const x of [7, 19]) P(m, 'lift' + x, [x, 1.4, 14], [x + 2, 12, 18], 'bright');
    P(m, 'mass', [4, 2.4, 12], [24, 6.4, 20], 'br');
    P(m, 'engine', [0, 8, 8], [8, 14, 24], 'ypost');
    P(m, 'exhaust', [2, 14, 20], [3, 16, 21], 'st');
    return m;
  }
  function eccRotor() {
    const m = mk('material/steel');
    m.prism('shaft', 'x', [9.9, 16], 0.8, -0.03, 31.95, 'bright', { split: '', ends: ['west', 'east'] });
    for (const x of [8, 18]) P(m, 'ecc' + x, [x, 9.9, 13], [x + 4, 13, 19], 'st');
    return m;
  }

  // ---------------------------------------------------------------- production and treating
  function desalter(powered) {
    const m = mk('m3grid/tank');
    for (const x of [-12, 20]) P(m, 'saddle' + x, [x, 0, 9], [x + 4, 5, 23], 'frame');
    drum(m, 'vessel', 'x', [12, 16], 8, -13, 29, 'tank');
    P(m, 'tx', [6, 20, 10], [14, 27, 22], 'tank');
    for (const z of [12, 20]) FUTK.insulatorY(m, 'bush' + z, [10, z], 1.2, 27.4, 3.6, 'porc', { pitch: 1 });
    m.decal('hv', [7, 23, 9.8], [10, 26, 10], 'tank', 'north', 'parts.warning');
    lamp(m, 'pwr', 12, 25, 10, 'l_r', powered, 0.5);
    for (const x of [-8, 24]) P(m, 'noz' + x, [x, 20, 15], [x + 1.6, 23, 17], 'p_liq');
    P(m, 'water_out', [6, 0, 15], [8, 4, 17], 'p_water');
    ladder(m, 'ladder', 26, 5, 0, 24, 'x');
    return m;
  }
  function pjFrame(formed) {
    const m = mk('oil/pump_paint');
    if (!formed) { for (const z of [2, 11]) P(m, 'channel' + z, [0, 0, z], [16, 4, z + 3], 'pump'); return m; }
    for (const z of [0, 13]) P(m, 'rail' + z, [0, 0, z], [16, 5, z + 3], 'pump');
    P(m, 'cross', [6, 0, 3], [10, 4, 13], 'pump');
    P(m, 'pad', [0, 0, 0], [16, 0.01, 16], 'conc', { hide: ['down'] });
    return m;
  }
  function pjSamson() {
    const m = mk('oil/pump_paint');
    for (const z of [-10, 22]) P(m, 'leg' + z, [2, -16, z], [6, 22, z + 4], 'pump', { split: 'y', rot: { axis: 'x', angle: z < 0 ? -22.5 : 22.5, origin: [4, -16, z + 2] } });
    P(m, 'saddle', [2, 24, 4], [10, 28, 12], 'pump');
    m.prism('pin', 'z', [6, 28], 1.2, 2, 14, 'bright', { split: '', ends: ['north', 'south'] });
    ladder(m, 'ladder', 8, 6, -16, 22, 'z');
    return m;
  }
  function pjHead() {
    const m = mk('oil/pump_paint');
    for (const [y0, y1, x0] of [[-16, -8, -16], [-8, 8, -14], [8, 16, -12]]) P(m, 'arc' + y0, [x0, y0, 3], [x0 + 3, y1, 13], 'pump');
    P(m, 'web', [-13, -12, 6], [-6, 14, 10], 'pump');
    P(m, 'bridle', [-16.5 + 0.5, -16, 7], [-15, 12, 9], 'rope');
    return m;
  }
  function centrifugal() {
    const m = mk(D + 'greyblue');
    P(m, 'base', [-16, 0, 4], [32, 3, 28], 'frame');
    m.prism('casing', 'x', [12, 16], 8, -6, 20, 'gb', { split: 'x' });
    P(m, 'split_flange', [-6, 11.6, 7.4], [20, 12.4, 24.6], 'gb');
    for (const x of [-10, 20]) m.prism('bearing' + x, 'x', [12, 16], 4, x, x + 4, 'gb', { split: '', ends: x < 0 ? ['west'] : ['east'] });
    P(m, 'guard', [-16, 8, 12], [-10, 16, 20], 'yel');
    for (const [x, n] of [[-2, 'suction'], [12, 'discharge']]) {
      P(m, n, [x, 19, 13], [x + 6, 31.93, 19], 'gband');
      P(m, n + '_fl', [x - 0.6, 26, 12.4], [x + 6.6, 27, 19.6], 'ci');
    }
    P(m, 'lube', [22, 3, 6], [32, 10, 26], 'gb');
    m.decal('plate', [4, 6, 7.8], [8, 8, 7.9], 'gb', 'north', 'parts.plate');
    return m;
  }
  function centRotor() { const m = mk('material/steel'); m.prism('shaft', 'x', [12, 16], 1, -15.95, -9.97, 'bright', { split: '', ends: ['west', 'east'] }); m.prism('hub', 'x', [12, 16], 2.4, -14, -12, 'st', { split: '', ends: ['west', 'east'] }); return m; }
  function reciprocating() {
    const m = mk(D + 'greygreen');
    P(m, 'skid', [0, 0, 0], [32, 2, 32], 'frame');
    P(m, 'crankcase', [2, 2, 10], [30, 14, 22], 'gg');
    for (const s of [-1, 1]) {
      const z0 = s < 0 ? 0 : 22, z1 = s < 0 ? 10 : 32;
      P(m, 'distance' + s, [12, 8, s < 0 ? 6 : 22], [16, 14, s < 0 ? 10 : 26], 'gg');
      m.prism('cyl' + s, 'z', [14, 11], 4, s < 0 ? 0 : 26, s < 0 ? 6 : 32, 'gg', { split: '', ends: [s < 0 ? 'north' : 'south'] });
      vessel(m, 'bottle' + s, [14, s < 0 ? 3 : 29], 2.6, 16, 27, 'gg');
      P(m, 'bottle_leg' + s, [13.4, 14, s < 0 ? 2.4 : 28.4], [14.6, 16, s < 0 ? 3.6 : 29.6], 'gg');
      P(m, 'valve_cover' + s, [9.4, 13, z0 + (s < 0 ? 1 : 2)], [10.6, 15, z0 + (s < 0 ? 4 : 5)], 'ci');
    }
    motor(m, 'motor', 'x', [8, 16], 5, 20, 30, 'gg', { feet: false });
    return m;
  }
  function crankshaft() {
    const m = mk('material/cast_iron');
    m.prism('shaft', 'x', [8, 16], 1.2, -0.07, 31.95, 'bright', { split: '', ends: ['west', 'east'] });
    for (const x of [11, 15.4]) P(m, 'web' + x, [x, 2, 13], [x + 1.6, 14, 19], 'ci');
    m.prism('flywheel', 'x', [8, 16], 6, 2, 4, 'ci', { split: '', ends: ['west', 'east'] });
    return m;
  }
  function pistons() { const m = mk('material/bright_steel'); P(m, 'rod_n', [13, 10, 3.97], [15, 12, 13], 'bright'); P(m, 'rod_s', [13, 10, 19], [15, 12, 28.03], 'bright'); return m; }

  // ---------------------------------------------------------------- transport and storage
  function cpRectifier(on) {
    const m = mk('m3grid/tank');
    for (const x of [2, 13]) P(m, 'leg' + x, [x, 0, 6], [x + 1, 12, 8], 'galv');
    cabinet(m, 'cab', [1, 12, 2.4], [15, 30, 15], 'tank', { plate: true });
    m.decal('meter', [3, 22, 2.05], [7, 26, 2.2], 'tank', 'north', 'parts.gauge');
    lamp(m, 'on', 11, 24, 2.2, 'l_g', on, 0.6);
    P(m, 'cable', [7.4, 0, 9], [8.6, 12, 10.2], 'bk');
    return m;
  }
  function testPost() {
    const m = mk(D + 'yellow_post');
    P(m, 'post', [6, 0, 6], [10, 12, 10], 'ypost');
    P(m, 'cap', [5.5, 12, 5.5], [10.5, 13, 10.5], 'ypost');
    P(m, 'plate', [6.4, 8, 5.8], [9.6, 10.6, 6], 'wh');
    P(m, 'digit', [7.4, 8.6, 5.7], [8.6, 10, 5.8], 'bk');
    return m;
  }
  function bullet() {
    const m = mk(D + 'white');
    for (const x of [-12, 22]) P(m, 'saddle' + x, [x, 0, 9], [x + 4, 7, 23], 'conc');
    drum(m, 'shell', 'x', [14, 16], 8, -13, 29, 'wbul');
    m.ring('band', 'x', [14, 16], 8.3, 0.5, 6, 9, 'gband');
    for (const x of [-2, 18]) { P(m, 'psv' + x, [x, 22, 15], [x + 2, 25, 17], 'red'); P(m, 'psv_out' + x, [x + 0.4, 25, 15.4], [x + 1.6, 26.03, 16.6], 'st'); }
    P(m, 'platform', [-6, 22, 7], [22, 23, 11], 'grat');
    ladder(m, 'ladder', 24, 7.6, 0, 23, 'x');
    return m;
  }
  function odorizer(running) {
    const m = mk('m3grid/tank');
    cabinet(m, 'cab', [1, 0, 0.2], [9, 14, 15], 'tank', { plate: false });
    m.cylY('tank', [12, 8], 2.6, 0, 11, 'tank', { cap: 'm3grid/tank' });
    m.ringY('ring', [12, 8], 2.8, 0.4, 7, 8, 'gband');
    P(m, 'pump_line', [9, 3, 7.4], [10, 4, 8.6], 'br');
    P(m, 'gas_line', [9, 12, 2], [15, 13, 3.2], 'p_gas');
    lamp(m, 'run', 7, 12, 0.2, 'l_g', running, 0.5);
    m.decal('tox', [2, 8, -0.05], [5, 10.6, 0], 'tank', 'north', 'parts.warning');
    return m;
  }
  function tankGauge() {
    const m = mk('m6auto/dark');
    m.cylY('nozzle', [8.5, 8], 1.6, 0, 2, 'silver');
    m.cylY('flange', [8.5, 8], 2.2, 2, 2.6, 'ci', { cap: 'material/cast_iron' });
    P(m, 'head', [6, 2.6, 5.6], [11, 6, 10.4], 'dk');
    P(m, 'cover', [6.4, 6, 6], [10.6, 7, 10], 'dk');
    P(m, 'cable', [11, 3, 7.4], [12, 4, 8.6], 'bk');
    return m;
  }
  function floatingRoof() {
    const m = mk(D + 'tank_silver');
    P(m, 'deck', [0, 0.6, 0], [16, 1.6, 16], 'grat');
    P(m, 'pontoon', [0, 0, 0], [16, 2.5, 3], 'silver');
    P(m, 'seal', [0, 1.4, -0.01], [16, 2.5, 0.6], 'rubber');
    return m;
  }
  function tankRoof(kind) {
    const m = mk(D + 'tank_silver');
    P(m, 'plate', [0, 0, 0], [16, kind === 'formed' ? 1 : 2, 16], 'silver');
    if (kind === 'formed') for (const x of [3, 11]) P(m, 'rafter' + x, [x, 1, 0], [x + 1, 3, 16], 'silver');
    if (kind === 'vent') {
      m.cylY('neck', [8, 8], 1.6, 2, 4, 'silver');
      P(m, 'valve', [5.6, 4, 5.6], [10.4, 6.4, 10.4], 'gb');
      P(m, 'hood', [5, 6.4, 5], [11, 7.5, 11], 'gb');
    }
    return m;
  }
  function tankShell(kind) {
    const m = mk(D + 'tank_silver');
    P(m, 'wall', [0, 0, kind === 'formed' ? 12 : 10], [16, 16, 16], 'silver');
    if (kind === 'edge') P(m, 'curb', [0, 14.6, 8.6], [16, 16, 10], 'silver');
    if (kind === 'ladder') {
      for (let i = 0; i < 4; i++) P(m, 'tread' + i, [i * 4, i * 4, 6.6], [i * 4 + 4, i * 4 + 0.6, 10], 'grat');
      P(m, 'stringer', [0, 0, 6.4], [16, 1, 6.8], 'yel', { rot: { axis: 'z', angle: 45, origin: [0, 0, 6.6] } });
      for (let x = 2; x < 16; x += 6) P(m, 'post' + x, [x, x, 6.4], [x + 0.6, x + 6, 6.8], 'yel');
    }
    return m;
  }

  // ---------------------------------------------------------------- natural blocks
  const block = (mat, tex) => () => { const m = mk(tex); P(m, 'block', [0, 0, 0], [16, 16, 16], mat); return m; };
  function slickModel(age) { const m = Object.assign(mk(D + 'slick' + age), { renderType: 'minecraft:translucent' }); m.mat.sl = { tex: D + 'slick' + age, P: 16 }; P(m, 'film', [0, 0, 0], [16, 0.5, 16], 'sl', { hide: ['down', 'north', 'south', 'east', 'west'] }); return m; }
  function seep(burning) { const m = mk(D + 'cracked'); P(m, 'block', [0, 0, 0], [16, 16, 16], 'crack', { face: burning ? { up: 'crackhot' } : {} }); if (burning) P(m, 'glow_vent', [6, 16, 6], [10, 16.1, 10], 'fglow', { hide: ['down'] }); return m; }
  function hotSpring() {
    const m = mk(D + 'travertine');
    P(m, 'base', [0, 0, 0], [16, 12, 16], 'trav');
    for (const [f, t] of [[[0, 12, 0], [16, 16, 2]], [[0, 12, 14], [16, 16, 16]], [[0, 12, 2], [2, 16, 14]], [[14, 12, 2], [16, 16, 14]]]) P(m, 'rim', f, t, 'trav');
    P(m, 'pool', [2, 12, 2], [14, 15, 14], 'swat', { hide: ['down', 'north', 'south', 'east', 'west'] });
    return m;
  }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    bop_accumulator: B(() => accumulator(false), 'drilling'), bop_accumulator_charged: B(() => accumulator(true), 'drilling'),
    'bop_accumulator/levers': B(levers, 'drilling', 'bop_accumulator/partial/levers'),
    capping_stack: B(() => capping('open'), 'drilling'), capping_stack_closed: B(() => capping('closed'), 'drilling'), capping_stack_sooty: B(() => capping('sooty'), 'drilling'),
    crown_block: B(crown, 'drilling'), 'crown_block/sheaves': B(sheaves, 'drilling', 'crown_block/partial/sheaves'),
    drill_floor: B(() => floorTile(false), 'drilling'), drill_floor_formed: B(() => floorTile(true), 'drilling'),
    kill_manifold: B(killManifold, 'drilling'), mud_degasser: B(degasser, 'drilling'), mud_gas_separator: B(mudGasSep, 'drilling'),
    shale_shaker: B(shaker, 'drilling'), 'shale_shaker/screen_deck': B(screenDeck, 'drilling', 'shale_shaker/partial/screen_deck'),
    cold_box: B(() => coldBox(false), 'gas_processing'), cold_box_cold: B(() => coldBox(true), 'gas_processing'),
    turboexpander: B(turboexpander, 'gas_processing'), 'turboexpander/rotor': B(turboRotor, 'gas_processing', 'turboexpander/partial/rotor'),
    core_analysis_station: B(() => coreBench(false), 'oil_exploration'), core_analysis_station_busy: B(() => coreBench(true), 'oil_exploration'),
    logging_unit: B(loggingTruck, 'oil_exploration'), 'logging_unit/cable_drum': B(cableDrum, 'oil_exploration', 'logging_unit/partial/cable_drum'),
    seismic_vibrator: B(vibrator, 'oil_exploration'), 'seismic_vibrator/eccentric_rotor': B(eccRotor, 'oil_exploration', 'seismic_vibrator/partial/eccentric_rotor'),
    electrostatic_desalter: B(() => desalter(false), 'oil_production'), electrostatic_desalter_powered: B(() => desalter(true), 'oil_production'),
    pumpjack_frame: B(() => pjFrame(false), 'oil_production'), pumpjack_frame_formed: B(() => pjFrame(true), 'oil_production'),
    pumpjack_gearbox_samson: B(pjSamson, 'oil_production'), pumpjack_gearbox_head: B(pjHead, 'oil_production'),
    centrifugal_compressor: B(centrifugal, 'oil_transport'), 'centrifugal_compressor/rotor': B(centRotor, 'oil_transport', 'centrifugal_compressor/partial/rotor'),
    reciprocating_compressor: B(reciprocating, 'oil_transport'), 'reciprocating_compressor/crankshaft': B(crankshaft, 'oil_transport', 'reciprocating_compressor/partial/crankshaft'),
    'reciprocating_compressor/pistons': B(pistons, 'oil_transport', 'reciprocating_compressor/partial/pistons'),
    cp_rectifier: B(() => cpRectifier(false), 'oil_transport'), cp_rectifier_on: B(() => cpRectifier(true), 'oil_transport'),
    cp_test_post: B(testPost, 'oil_transport'), gas_storage_bullet: B(bullet, 'oil_transport'),
    odorizer: B(() => odorizer(false), 'oil_transport'), odorizer_running: B(() => odorizer(true), 'oil_transport'),
    tank_gauge: B(tankGauge, 'oil_transport'), 'tank_gauge/floating_roof': B(floatingRoof, 'oil_transport', 'tank_gauge/partial/floating_roof'),
    tank_roof: B(() => tankRoof('plain'), 'oil_transport'), tank_roof_formed: B(() => tankRoof('formed'), 'oil_transport'), tank_roof_vent: B(() => tankRoof('vent'), 'oil_transport'),
    tank_shell: B(() => tankShell('plain'), 'oil_transport'), tank_shell_edge: B(() => tankShell('edge'), 'oil_transport'),
    tank_shell_formed: B(() => tankShell('formed'), 'oil_transport'), tank_shell_ladder: B(() => tankShell('ladder'), 'oil_transport'),
    oil_slick: B(() => slickModel(0), 'oil_geology'), oil_slick_age1: B(() => slickModel(1), 'oil_geology'),
    oil_slick_age2: B(() => slickModel(2), 'oil_geology'), oil_slick_age3: B(() => slickModel(3), 'oil_geology'),
    rock_salt: B(block('salt', D + 'salt'), 'oil_geology'),
    gas_seep_vent: B(() => seep(false), 'world'), gas_seep_vent_burning: B(() => seep(true), 'world'),
    natural_bitumen: B(block('bitu', D + 'bitumen'), 'world'), hot_spring_vent: B(hotSpring, 'world'),
  };
  window.M8F = FUTK.machine(BUILDS, paint);
})();
