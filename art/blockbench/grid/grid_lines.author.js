// The 0.4-10 kV distribution of the I1 grid, hand-authored for Blockbench (replaces the spec_grid.py and
// spec_grid2.py placeholders): wooden and concrete line poles (base, middle and top links), the LV roller
// insulator and the MV pin insulator, the outdoor busbar on its post insulator, the power cable, the LV
// distribution box (ShchRN type), the consumer substation with its village,
// and the rectifier unit (thyristor cabinets, and the mercury-arc valve of the early eras).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/grid/grid_lines.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); GRL.paint('<repo>')
//   await GRL.exportAll('<repo>')
//
// Front to the north. Contracts with the code (pc-mod grid):
//   wire_connector_lv: wall mount, hit box 6,4,5.4..10,10,16; the span hangs at the block centre, y 8.8, so the
//     groove of the roller sits there. wire_connector_mv: floor mount, hit box 5.5,0,5.5..10.5,12,10.5; the span
//     hangs at the centre, y 12, on the head of the pin insulator.
//   lv_distribution_box: hit box 2,0.5,10.4..14,14,16.
//   wooden_pole radius 2.5, concrete_pole radius 3 (PoleBlock); links base / middle / top.
//   busbar and power_cable are multipart: the core is always drawn, the side model per connected face (north,
//     turned about y; the cable also turned about x for up and down, so its side stays centred on x 8, y 8).
//   grid_consumer: 3x3x3 round the anchor (x, y, z -16..32). rectifier_unit: 2x2x1, x 0..32, y 0..32, z 0..16.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade, lumps } = PCART.relief;
  const TEX = 'grid_lines/';
  const T = {};

  // ---------------------------------------------------------------- textures (4 px per model unit)
  // Painted like the bloomery pilot (smithy/smithy.author.js) with PCART.relief: a height field lit from the top left
  // baked into an albedo, every mark from the real material. Tiled materials of period P are 4P px (P 16 -> 64,
  // P 8 -> 32); the textures mapped whole on one face (pole end, number plate, warning plate, sign, label, windows) are
  // drawn at twice their old size with every feature where it was. paint() holds each to the average brightness of
  // its old texture (MEAN), so the blocks keep their tone in game.
  const wd = (d, n) => d - n * Math.round(d / n);            // shortest offset on a wrapped period n
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask (fields wrap).
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust or grime in a run wid px wide that narrows, wanders and fades over len.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint or enamel knocked off in flakes [x, y, size], outlines torn by noise: 2 inside (bare steel), 1 on the rim
  // (primer or ground coat), 0 on the coat. Tiled materials wrap the distances, plates do not.
  function chips(W, list, seed, tile) {
    const jag = fbm(seed, W, W, [8, 4, 2], [1, 0.6, 0.3]), dd = (d) => (tile ? wd(d, W) : d);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(dd(x + 0.5 - cx), dd(y + 0.5 - cy) * 1.2) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  // Value noise stretched along x or along y (grain, drawing lines, mould streaks); wraps on w x h.
  const alongX = (seed, w, h, g, sx) => { const n = vnoise(rng(seed), w / sx, h, g); return (x, y) => n(x / sx, y); };
  const alongY = (seed, w, h, g, sy) => { const n = vnoise(rng(seed), w, h / sy, g); return (x, y) => n(x, y / sy); };
  function segDist(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(px - ax - vx * t, py - ay - vy * t);
  }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // Creosoted pine, weathered on the pole: the grain runs up it, the soft earlywood worn back so the latewood stands
  // in fine ridges, long drying checks opened along the grain, a knot with the grain bowing round it, the wood gone
  // grey-brown in the sun and the creosote bled out of it in black runs.
  T.pole_wood = () => {
    const W = 64, H = field(W, W), C = field(W, W), B = field(W, W), r = rng(3101);
    const warp = fbm(3102, W, W, [32, 16, 8], [1, 0.5, 0.25]), sun = fbm(3103, W, W, [32, 16], [1, 0.6]);
    const fib = alongY(3104, W, W, 2, 8), knot = [44, 22];
    const kd = (x, y) => Math.hypot(wd(x + 0.5 - knot[0], W) / 3, wd(y + 0.5 - knot[1], W) / 4.5);
    const phase = (x, y) => {
      const k = kd(x, y), bow = k < 3 ? Math.sign(wd(x + 0.5 - knot[0], W)) * (3 - k) * 2.2 : 0;
      return (x + warp(x, y) * 7 + bow) * 2 * Math.PI * 11 / W;
    };
    for (const [x0, y0, len, wmax] of [[9, 4, 52, 1.6], [27, 34, 40, 1.1], [53, 46, 58, 1.9], [36, 8, 22, 0.8], [18, 50, 18, 0.7]]) {
      for (let t = 0; t < len; t++) {
        const y = y0 + t, cx = x0 + warp(x0, y) * 7, w = wmax * Math.pow(Math.sin(Math.PI * (t + 0.5) / len), 0.6);
        for (let x = Math.floor(cx - w - 1); x <= cx + w + 1; x++) {
          const d = Math.abs(x + 0.5 - cx);
          if (d < w / 2 + 0.4) C.set(x, y, Math.max(C.at(x, y), 1 - d / (w / 2 + 0.4)));
        }
      }
    }
    for (let i = 0; i < 7; i++) smear(B, r() * W, r() * W, 10 + r() * 22, 1.2 + r() * 1.4, 1.1, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const s = Math.sin(phase(x, y)), k = kd(x, y);
      H.set(x, y, warp(x, y) * 0.5 + smooth(0.3, 0.9, s) * 0.55 + (fib(x, y) - 0.5) * 0.25 + (k < 1 ? 0.5 * (1 - k * k) : 0) - C.at(x, y) * 2.6);
    }
    return bake(H, (x, y) => {
      const s = Math.sin(phase(x, y)), k = kd(x, y), c = C.at(x, y);
      if (c > 0.35) return shade([22, 16, 12], 1 - c * 0.2);
      let col = k < 0.55 ? [46, 30, 20] : k < 1 ? [70, 48, 32] : mix([88, 66, 46], [58, 42, 30], smooth(0.3, 0.9, s));
      col = mix(col, [112, 104, 92], smooth(0.05, 0.45, sun(x, y)) * (s > 0.3 ? 0.5 : 0.35));
      const b = Math.min(1, B.at(x, y));
      if (b > 0.05) col = mix(col, [32, 24, 18], b * 0.85);
      return shade(col, 1 + (fib(x, y) - 0.5) * 0.12);
    }, 0.8, { cavity: 0.2 });
  };
  // Top of the pole, mapped about its centre: end grain weathered, the annual rings standing as ridges where the soft
  // wood wore back, the creosoted sapwood a dark ring round the paler heartwood, radial drying checks opening towards
  // the bark, grey-green algae on the heartwood.
  T.pole_end = () => {
    const W = 64, c = 32, H = field(W, W), wob = fbm(3112, W, W, [16, 8], [1, 0.5]), alg = fbm(3113, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const checks = [[0.35, 9, 2.6], [2.25, 15, 1.8], [3.95, 6, 3], [5.2, 19, 1.4]];
    const at = (x, y) => {
      const px = x + 0.5 - c, py = y + 0.5 - c, d = Math.hypot(px, py), dw = d + wob(x, y) * 1.4;
      let ck = 0;
      for (const [a, r0, w] of checks) {
        const al = px * Math.cos(a) + py * Math.sin(a), pe = -px * Math.sin(a) + py * Math.cos(a);
        if (al > r0 && al < 34) { const ww = w * (al - r0) / (32 - r0) / 2 + 0.25; if (Math.abs(pe) < ww) ck = Math.max(ck, 1 - Math.abs(pe) / ww); }
      }
      return { d, dw, late: Math.sin(2 * Math.PI * (dw / 3.6 + dw * dw / 1800)), ck };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, smooth(0.4, 0.95, p.late) * 0.5 + wob(x, y) * 0.4 - p.ck * 2.4 - (p.d > 30.5 ? 0.6 : 0));
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.ck > 0.3) return [20, 15, 11];
      if (p.d > 30.5) return [38, 30, 24];
      if (p.d < 1.6) return [62, 46, 32];
      let col = mix(mix([124, 100, 72], [116, 110, 98], 0.45), [58, 42, 30], smooth(20, 23, p.dw));
      if (p.late > 0.6) col = shade(col, 0.8);
      if (p.d < 21) col = mix(col, [100, 108, 86], smooth(0.2, 0.5, alg(x, y)) * 0.35);
      return col;
    }, 0.7, { cavity: 0.2 });
  };
  // Vibrated concrete of the SV poles, cast in steel moulds: a smooth cement skin mottled where the mould oil and the
  // paste lay unevenly, air bubbles opened to pits, the grout fin of the mould joint down one edge, a hairline
  // shrinkage crack round the shaft, and the through holes every half block for steps and earth leads, each with a
  // grey run of dirt washed out below it.
  T.pole_concrete = () => {
    const W = 64, H = field(W, W), D = field(W, W), P = field(W, W), r = rng(3121);
    const mott = fbm(3122, W, W, [32, 16, 8], [1, 0.6, 0.3]), skin = fbm(3123, W, W, [4, 2], [1, 0.6]);
    const holes = [[32, 16], [32, 48]];
    const hole = (x, y) => holes.some(([hx, hy]) => Math.hypot(x + 0.5 - hx, y + 0.5 - hy) < 2.3);
    const crackY = (x) => 29 + Math.sin(2 * Math.PI * x * 2 / W + 0.7) * 1.3 + Math.sin(2 * Math.PI * x * 5 / W) * 0.5;
    const crack = (x, y) => Math.abs(y + 0.5 - crackY(x + 0.5)) < 0.55 && wrap(x - 8, W) < 44;
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * W, s = 0.5 + r() * r() * 1.4; dab(H, x, y, s, -1.5); dab(P, x, y, s, 1); }
    for (const [hx, hy] of holes) smear(D, hx, hy + 2.5, 16 + r() * 6, 1.5, 1.2, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.add(x, y, mott(x, y) * 0.5 + skin(x, y) * 0.12 + (x === 0 ? 0.7 : x === 1 ? 0.35 : 0) - (crack(x, y) ? 0.7 : 0) - (hole(x, y) ? 4 : 0));
    }
    return bake(H, (x, y) => {
      if (hole(x, y)) return [44, 42, 40];
      let c = shade([154, 152, 145], 1 + mott(x, y) * 0.07 + skin(x, y) * 0.03);
      if (x <= 1) c = shade(c, 1.06);
      const p = Math.min(1, P.at(x, y));
      if (p > 0.1) c = mix(c, [108, 106, 100], p * 0.7);
      if (crack(x, y)) c = shade(c, 0.7);
      const d = Math.min(1, D.at(x, y));
      return d > 0.04 ? mix(c, [112, 108, 98], d * 0.4) : c;
    }, 0.7, { cavity: 0.15 });
  };
  // Glazed porcelain: the glaze lies in soft waves where it flowed in the kiln, a little bluish where thick, a few
  // pinholes and iron specks, a dull film of dust and soot settled over it in patches.
  T.porcelain = () => {
    const W = 64, H = field(W, W), S = field(W, W), F = field(W, W), r = rng(3131);
    const flow = fbm(3132, W, W, [32, 16, 8], [1, 0.5, 0.25]), dust = fbm(3133, W, W, [16, 8, 4], [1, 0.5, 0.3]);
    for (let i = 0; i < 16; i++) {
      const x = r() * W, y = r() * W;
      if (i % 3) { dab(H, x, y, 0.7, -0.6); dab(F, x, y, 0.9, 1); } else dab(S, x, y, 0.8, 1);
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, flow(x, y) * 0.9);
    return bake(H, (x, y) => {
      let c = mix([224, 222, 214], [204, 210, 216], smooth(0.05, 0.45, flow(x, y)) * 0.6);
      c = mix(c, [166, 162, 152], smooth(0.1, 0.55, dust(x, y)) * 0.22);
      if (S.at(x, y) > 0.4) c = [150, 112, 84];
      return F.at(x, y) > 0.3 ? shade(c, 0.86) : c;
    }, 0.6, { gloss: 0.6, cavity: 0.1 });
  };
  // Aluminium tube and fittings out in the weather: a dull oxide skin mottled light and dark with faint drawing lines,
  // clusters of pits crusted with white corrosion where water stood, grey grime, a few bright scratches from the
  // spanner and the clamp.
  T.alu = () => {
    const W = 64, H = field(W, W), Wb = field(W, W), K = field(W, W), r = rng(3141);
    const mott = fbm(3142, W, W, [32, 16, 8], [1, 0.6, 0.3]), drawn = alongX(3143, W, W, 1, 8), grime = fbm(3144, W, W, [16, 8], [1, 0.5]);
    for (let k = 0; k < 6; k++) {
      const cx = r() * W, cy = r() * W, n = 4 + Math.floor(r() * 6);
      for (let i = 0; i < n; i++) {
        const x = cx + (r() - 0.5) * 8, y = cy + (r() - 0.5) * 6, s = 0.5 + r() * 0.8;
        dab(H, x, y, s, -0.6); dab(Wb, x, y, s + 0.9, 1); dab(K, x, y, s * 0.6, 1);
      }
    }
    const scr = [];
    for (let i = 0; i < 4; i++) { const x = r() * W, y = r() * W, a = r() * Math.PI, L = 6 + r() * 9; scr.push([x, y, x + Math.cos(a) * L, y + Math.sin(a) * L]); }
    const onScr = (x, y) => scr.some(([ax, ay, bx, by]) => [0, W, -W].some((ox) => [0, W, -W].some((oy) => segDist(x + 0.5 + ox, y + 0.5 + oy, ax, ay, bx, by) < 0.45)));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, mott(x, y) * 0.6 + (drawn(x, y) - 0.5) * 0.15 - (onScr(x, y) ? 0.25 : 0));
    return bake(H, (x, y) => {
      if (onScr(x, y)) return [214, 218, 222];
      let c = shade([182, 188, 192], 1 + mott(x, y) * 0.07 + (drawn(x, y) - 0.5) * 0.05);
      c = mix(c, [128, 130, 128], smooth(0.15, 0.5, grime(x, y)) * 0.3);
      if (K.at(x, y) > 0.3) return [118, 122, 124];
      const w = Math.min(1, Wb.at(x, y));
      return w > 0.05 ? mix(c, [230, 230, 224], w * 0.6) : c;
    }, 0.6, { gloss: 0.2, cavity: 0.12 });
  };
  // Armoured cable in its outer serving: bitumen-soaked jute yarn wound in a tight helix over the steel tape, each yarn
  // twisted from fibres, the bitumen black where thick and brown where the jute shows through, the chalk that keeps
  // the coils from sticking left white in the grooves between the yarns.
  T.cable = () => {
    const W = 64, N = 10, H = field(W, W), r = rng(3151), thick = fbm(3152, W, W, [16, 8], [1, 0.5]), chalk = fbm(3153, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    const tone = [];
    for (let i = 0; i < N; i++) tone.push(r());
    const at = (x, y) => {
      const s = (x + y + 1) * N / W, k = Math.floor(s), t = s - k;
      return { k: wrap(k, N), t, tw: Math.sin(2 * Math.PI * ((x - y) * 16 / W + t * 0.9 + wrap(k, N) * 0.37)) };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, Math.pow(Math.sin(Math.PI * p.t), 0.7) * 1.7 + p.tw * 0.28 + thick(x, y) * 0.4 + (tone[p.k] - 0.5) * 0.3);
    }
    return bake(H, (x, y) => {
      const p = at(x, y), groove = p.t < 0.16 || p.t > 0.84;
      let c = mix([36, 30, 24], [80, 62, 42], smooth(-0.1, -0.45, thick(x, y)) * (groove ? 0.3 : 1) * (0.6 + tone[p.k] * 0.4));
      if (p.tw > 0.6) c = shade(c, 1.15);
      c = mix(c, [156, 150, 138], groove ? smooth(0, 0.35, chalk(x, y)) * 0.75 : smooth(0.25, 0.6, chalk(x, y)) * 0.25);
      return c;
    }, 0.8, { gloss: 0.35, cavity: 0.2 });
  };
  // Signal lamp caps: coloured glass pebbled inside so it spreads the bulb's light. Lit, every pebble glints over a
  // soft glow, brighter where the filament shows through; dark, grey-tinted glass with the pebbles catching the light.
  const lens = (base, hi, seed, lit) => () => {
    const W = 64, c = cells(W, W, 380, seed), glow = fbm(seed + 1, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    if (lit) {
      const im = img(W, W);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const p = c(x, y), peb = 1 - smooth(0.3, 2.6, p.d), side = -(p.sdx * 0.55 + p.sdy * 0.65) / 2.6;
        put(im, x, y, mix(base, hi, clamp01(0.3 + glow(x, y) * 0.8 + peb * 0.3 + side * 0.12 - (p.gap < 0.6 ? 0.12 : 0))));
      }
      return im;
    }
    const H = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.sqrt(Math.max(0, 1 - (c(x, y).d / 2.8) ** 2)) * 1.2 + glow(x, y) * 0.4);
    return bake(H, (x, y) => shade(base, 1 + glow(x, y) * 0.2), 0.8, { gloss: 0.7, cavity: 0.1 });
  };
  T.lamp_green = lens([30, 180, 70], [200, 255, 200], 3161, true);
  T.lamp_red = lens([210, 36, 26], [255, 200, 170], 3162, true);
  T.lamp_amber = lens([236, 150, 24], [255, 236, 170], 3163, true);
  T.lamp_white = lens([246, 218, 150], [255, 255, 236], 3164, true);
  T.lamp_off = lens([50, 52, 54], null, 3165, false);
  // Village windows, a white-painted cross frame (two casements and a top light) at twice the old size with the bars
  // where they were, the paint crazed with age and putty along the glass. Lit: warm light behind a tulle half-curtain,
  // red drapes drawn to the sides, the lampshade's glow up under the top. Dark: old wavy glass giving back the grey sky
  // in a broken streak, the room behind it black with the drapes just showing.
  const windowTex = (lit) => () => {
    const W = 32, H = field(W, W), crz = cells(W, W, 40, lit ? 3173 : 3174), wave = fbm(lit ? 3175 : 3176, W, W, [16, 8], [1, 0.5]);
    const frame = (x, y) => x < 2 || x > 29 || y < 2 || y > 29 || (x >= 14 && x <= 17) || y === 12 || y === 13;
    const putty = (x, y) => !frame(x, y) && (frame(x - 1, y) || frame(x, y - 1));
    const pane = (x, y) => {
      const drape = x < 6 || x > 25, fold = Math.sin((x + 0.5) * 2.1);
      if (lit) {
        if (drape) return shade([206, 86, 58], 0.8 + 0.2 * fold);
        let c = mix([255, 236, 168], [238, 168, 84], smooth(2, 30, y));
        c = mix(c, [255, 250, 214], Math.max(0, 1 - Math.hypot(x + 0.5 - 16, (y + 0.5 - 5) * 1.3) / 12) * 0.7);
        if (y > 16) c = mix(c, [255, 246, 226], 0.4 + 0.15 * Math.sin((x + 0.5) * 1.7) - (y > 26 && (x + y) % 3 === 0 ? 0.25 : 0));
        return putty(x, y) ? shade(c, 0.82) : c;
      }
      let c = drape ? shade([62, 38, 34], 0.8 + 0.2 * fold) : mix([34, 38, 48], [22, 24, 30], smooth(2, 30, y));
      c = mix(c, [128, 142, 160], smooth(14, 2, y) * 0.35);
      const s = Math.abs(x + 0.5 + (y + 0.5) * 0.9 + wave(x, y) * 5 - 20);
      if (s < 4) c = mix(c, [168, 180, 196], (1 - s / 4) * 0.6);
      return putty(x, y) ? mix(c, [150, 144, 128], 0.6) : c;
    };
    const crack = (x, y) => frame(x, y) && crz(x, y).gap < 0.55 && wave(x, y) > -0.1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, frame(x, y) ? 1 - (crack(x, y) ? 0.3 : 0) : 0);
    return bake(H, (x, y) => {
      if (!frame(x, y)) return pane(x, y);
      return crack(x, y) ? [168, 162, 150] : shade([238, 236, 228], 1 + wave(x, y) * 0.03);
    }, 0.6, { cavity: 0.1, emit: lit ? (x, y) => (frame(x, y) ? null : pane(x, y)) : null });
  };
  T.window_lit = windowTex(true);
  T.window_dark = windowTex(false);
  // Log wall of a village house: eight round logs a tile, each crowned and shadowed under its rounding, tow and moss
  // packed in the groove between, the wood gone silver-grey in the weather and brown under the curve where the rain
  // does not reach, the grain along the log, drying checks and a few knots.
  T.logs = () => {
    const W = 32, H = field(W, W), r = rng(3181), grain = alongX(3182, W, W, 1, 4), moss = fbm(3184, W, W, [8, 4], [1, 0.6]);
    const logs = [];
    for (let k = 0; k < 8; k++) {
      logs.push({ tone: r(), check: r() < 0.5 ? [Math.floor(r() * W), 6 + Math.floor(r() * 14), r() < 0.5 ? 1 : 2] : null, knot: r() < 0.35 ? r() * W : null });
    }
    const at = (x, y) => {
      const L = logs[y >> 2], row = y & 3, t = (row + 0.5) / 3;
      return {
        L, row, t, gap: row === 3,
        chk: !!L.check && row === L.check[2] && wrap(x - L.check[0], W) < L.check[1],
        kn: L.knot !== null && row < 3 && Math.hypot(wd(x + 0.5 - L.knot, W) / 1.3, row - 1) < 1,
      };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, p.gap ? 0.1 + moss(x, y) * 0.2 : Math.sqrt(Math.max(0, 1 - (2 * p.t - 1) ** 2)) * 1.6 + (grain(x, y) - 0.5) * 0.25 - (p.chk ? 0.8 : 0) + (p.kn ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.gap) return moss(x, y) > 0.1 ? [72, 86, 46] : shade([96, 82, 58], 1 + moss(x, y) * 0.2);
      if (p.chk) return [40, 32, 24];
      if (p.kn) return [64, 46, 32];
      const c = mix([132, 124, 110], [98, 74, 52], smooth(0.2, 0.95, p.t));
      return shade(c, (1 + (p.L.tone - 0.5) * 0.12) * (grain(x, y) < 0.3 ? 0.88 : 1));
    }, 0.9, { cavity: 0.2 });
  };
  // Red brick at the scale of the village houses: ten courses a tile in half bond, the lime mortar struck back so every
  // brick shades the joint under it, each brick its own firing (red, salmon where under-fired, dark where over-burnt),
  // sanded faces, a few faces spalled to the paler body.
  T.brick = () => {
    const W = 32, NC = 10, H = field(W, W), r = rng(3191), face = fbm(3192, W, W, [8, 4], [1, 0.5]), mort = fbm(3193, W, W, [4, 2], [1, 0.6]);
    const KIND = [[[178, 96, 70], 0.5], [[190, 112, 82], 0.2], [[204, 134, 100], 0.1], [[150, 80, 62], 0.15], [[124, 76, 70], 0.05]];
    const courses = [], courseOf = new Int32Array(W);
    for (let k = 0; k < NC; k++) {
      const y0 = Math.round(k * W / NC), y1 = Math.round((k + 1) * W / NC), list = [];
      for (let j = 0; j < 4; j++) {
        let q = r(), col = KIND[0][0];
        for (const [kc, p] of KIND) { if (q < p) { col = kc; break; } q -= p; }
        list.push({ col, tone: 1 + (r() - 0.5) * 0.1, spall: r() < 0.08 ? [1 + r() * 5, r()] : null });
      }
      courses.push({ y0, y1, off: (k % 2) * 4, list });
      for (let y = y0; y < y1; y++) courseOf[y] = k;
    }
    const at = (x, y) => {
      const c = courses[courseOf[wrap(y, W)]], uu = wrap(x - c.off, W), j = uu >> 3, u = uu & 7, v = wrap(y, W) - c.y0, hc = c.y1 - c.y0, b = c.list[j];
      return { b, u, v, joint: v === hc - 1 || u === 7, sp: !!b.spall && u !== 7 && Math.abs(u - b.spall[0]) < 1.6 && v < hc - 1 };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, p.joint ? 0.3 + mort(x, y) * 0.3 : 1.6 + face(x, y) * 0.3 - (p.u === 0 || p.v === 0 ? 0.2 : 0) - (p.sp ? 0.7 : 0));
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.joint) return shade([196, 188, 170], 1 + mort(x, y) * 0.1);
      const c = shade(p.b.col, p.b.tone * (1 + face(x, y) * 0.08));
      return p.sp ? mix(c, [206, 150, 116], 0.55) : c;
    }, 0.7, { cavity: 0.15 });
  };
  // Corrugated asbestos-cement sheets (shifer): ten waves a tile, the sheets lapped every half tile with the upper
  // sheet's edge shading the next, side laps a wave wide, roofing nails through the crests above each lap with rust
  // run from them, the cement weathered grey with dark mould down the troughs where the rain runs, moss at the laps and
  // orange lichen on the crests.
  T.slate = () => {
    const W = 64, NW = 10, H = field(W, W), R = field(W, W), L = field(W, W), N = field(W, W), r = rng(3201);
    const mould = alongY(3202, W, W, 2, 8), patch = fbm(3203, W, W, [16, 8, 4], [1, 0.6, 0.4]), tone = fbm(3204, W, W, [32, 16], [1, 0.5]);
    const laps = [24, 56];
    const wave = (x) => Math.sin(2 * Math.PI * NW * (x + 0.5) / W);
    const at = (x, y) => {
      const row = y < 32 ? 0 : 1, ty = y - row * 32, e = laps[row];
      return { row, ty, over: wrap(x - (e - 6.4), W) < 6.4, sheet: row * 2 + (wrap(x - e, W) < 32 ? 0 : 1) };
    };
    for (let row = 0; row < 2; row++) {
      for (const k of row ? [2, 6, 9] : [1, 4, 7]) {
        const cx = 1.6 + 6.4 * k, cy = row * 32 + 27;
        dab(H, cx, cy, 1.1, 0.7); dab(N, cx, cy, 1.1, 1);
        smear(R, cx, cy + 1, 6 + r() * 6, 0.8, 0.7, r);
      }
    }
    for (let i = 0; i < 14; i++) dab(L, 1.6 + 6.4 * Math.floor(r() * NW) + (r() - 0.5) * 2, r() * W, 1 + r() * 1.3, i % 3 ? 2 : -2);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.add(x, y, wave(x) * 1.5 + p.ty / 32 * 0.7 + (p.over ? 0.35 : 0) + patch(x, y) * 0.15);
    }
    return bake(H, (x, y) => {
      const p = at(x, y), wv = wave(x), n = N.at(x, y);
      if (n > 0.3) return n > 0.75 ? [96, 84, 70] : [168, 170, 168];
      let c = shade([152, 154, 150], (1 + tone(x, y) * 0.06) * (p.sheet % 2 ? 0.97 : 1.03));
      if (p.ty < 3) c = shade(c, 0.8 + 0.2 * p.ty / 3);
      c = mix(c, [100, 104, 98], smooth(0, -0.9, wv) * smooth(0.45, 0.75, mould(x, y)) * 0.6);
      if (wv < -0.3 && p.ty > 22 && patch(x, y) > 0) c = mix(c, [88, 104, 58], smooth(0, 0.4, patch(x, y)) * 0.6);
      const l = L.at(x, y);
      if (l > 0.3) c = mix(c, [196, 146, 64], 0.6);
      else if (l < -0.3) c = mix(c, [160, 168, 138], 0.55);
      const rr = Math.min(1, R.at(x, y));
      return rr > 0.05 ? mix(c, [128, 86, 54], rr * 0.5) : c;
    }, 0.7, { cavity: 0.15 });
  };
  // Roofing iron painted green: standing seams every quarter tile, a lying cross seam in each bay staggered bay to bay,
  // the sheet a little wavy between the seams; the paint faded and chalky on the flats, worn through to rust along
  // the folds of the standing seams, rust bleeding out of the cross seams where water sits and running down the sheet.
  T.roof_tin = () => {
    const W = 64, H = field(W, W), R = field(W, W), r = rng(3211), CROSS = [10, 42, 26, 54];
    const can = fbm(3212, W, W, [32, 16], [1, 0.5]), chalk = fbm(3213, W, W, [16, 8, 4], [1, 0.6, 0.3]), wear = fbm(3214, W, W, [8, 4, 2], [1, 0.6, 0.4]);
    const at = (x, y) => {
      const b = x >> 4, u = x & 15, seam = u <= 1;
      return { u, seam, shoulder: u === 15 || u === 2, cross: !seam && (y === CROSS[b] ? 2 : y === CROSS[b] + 1 ? 1 : 0) };
    };
    for (let b = 0; b < 4; b++) for (let i = 0; i < 4; i++) smear(R, b * 16 + 3 + r() * 11, CROSS[b] + 2, 5 + r() * 14, 0.8 + r() * 0.8, 0.9, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, p.seam ? (p.u === 0 ? 2.6 : 2.2) : (p.shoulder ? 0.5 : 0) + (p.cross === 2 ? 0.8 : p.cross === 1 ? 0.5 : 0) + can(x, y) * 0.7);
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      let c = shade([62, 106, 78], 1 + can(x, y) * 0.04);
      c = mix(c, [98, 132, 110], smooth(0, 0.5, chalk(x, y)) * 0.35);
      if (p.seam) c = mix(c, [116, 66, 38], smooth(0.15, 0.4, wear(x, y)));
      if (p.cross && wear(x, y) > 0) c = mix(c, [116, 66, 38], 0.5);
      const rr = Math.min(1, R.at(x, y));
      return rr > 0.05 ? mix(c, [112, 62, 34], Math.min(0.8, rr)) : c;
    }, 0.8, { gloss: 0.12, cavity: 0.15 });
  };
  // PO-2 concrete fence panel: the moulded rhombus cushions with sloped sides between narrow grooves, a joint between
  // panels every block, air pits and grey mottling, two corners knocked off to the rusty rebar with rust run below,
  // soil splashed and green algae grown up the bottom where rain hits the ground.
  T.fence_po2 = () => {
    const W = 64, H = field(W, W), R = field(W, W), P = field(W, W), r = rng(3221);
    const mott = fbm(3222, W, W, [32, 16, 8], [1, 0.6, 0.3]), dirt = fbm(3223, W, W, [8, 4], [1, 0.6]), alg = fbm(3224, W, W, [16, 8], [1, 0.5]);
    const spalls = [[21, 36, 2.6], [47, 12, 2]];
    const m = (x, y) => { const a = wrap(x + y + 1, 32), b = wrap(x - y, 32); return Math.min(a, 32 - a, b, 32 - b); };
    const sp = (x, y) => spalls.some(([sx, sy, s]) => Math.hypot(wd(x + 0.5 - sx, W), wd(y + 0.5 - sy, W)) < s);
    for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * W, s = 0.5 + r() * 0.9; dab(H, x, y, s, -0.8); dab(P, x, y, s, 1); }
    for (const [sx, sy, s] of spalls) smear(R, sx, sy + s, 8 + r() * 8, 1.2, 1, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.add(x, y, x <= 1 ? -0.8 : Math.min(1, Math.max(0, (m(x, y) - 1) / 5)) * 2.2 + mott(x, y) * 0.3 - (sp(x, y) ? 1.1 + dirt(x, y) * 0.4 : 0));
    }
    return bake(H, (x, y) => {
      if (x <= 1) return [96, 94, 90];
      let c = shade([160, 158, 151], (1 + mott(x, y) * 0.07) * (m(x, y) <= 1 ? 0.9 : 1));
      const p = Math.min(1, P.at(x, y));
      if (p > 0.1) c = mix(c, [112, 110, 104], p * 0.7);
      if (sp(x, y)) c = spalls.some(([sx, sy]) => Math.abs(wd(y + 0.5 - sy, W)) < 0.6 && Math.abs(wd(x + 0.5 - sx, W)) < 1.6) ? [104, 58, 34] : [138, 134, 124];
      const rr = Math.min(1, R.at(x, y));
      if (rr > 0.05) c = mix(c, [128, 84, 52], rr * 0.5);
      const low = smooth(50, 63, y);
      if (low > 0) {
        c = mix(c, [108, 100, 84], low * 0.55 * (0.6 + dirt(x, y)));
        if (alg(x, y) > 0.2 || m(x, y) <= 2) c = mix(c, [102, 118, 72], low * 0.35);
      }
      return c;
    }, 0.7, { cavity: 0.2 });
  };
  // Crushed granite of the substation yard: angular stones, each broken face lit by its own tilt, grey, pink and dark
  // stones mixed with a few of white quartz, black mica flecks in the granite, the gaps between them dark with fines.
  T.gravel = () => {
    const W = 64, c = cells(W, W, 190, 3231), H = field(W, W), r = rng(3232);
    const tilt = (s) => s.t || (s.t = [Math.cos(s.u * 40) * 0.45, Math.sin(s.v * 40) * 0.45]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c(x, y), [ax, ay] = tilt(p.site);
      H.set(x, y, 1.6 + p.site.v * 0.6 + p.sdx * ax + p.sdy * ay - (p.gap < 1.4 ? (1.4 - p.gap) * 1.6 : 0));
    }
    return bake(H, (x, y) => {
      const p = c(x, y), u = p.site.u;
      if (p.gap < 0.8) return [56, 52, 48];
      const col = u < 0.45 ? [134, 130, 124] : u < 0.7 ? [156, 128, 114] : u < 0.88 ? [86, 86, 88] : [186, 182, 174];
      return u < 0.7 && r() < 0.06 ? [64, 60, 62] : shade(col, 1 + (p.site.v - 0.5) * 0.12);
    }, 0.8, { cavity: 0.25 });
  };
  // Village grass seen from above: blades lying every way in tufts, each greener at the base and lighter to the tip,
  // some tufts dry and straw-coloured, a clover here and there, dark soil and old thatch between the tufts.
  T.grass = () => {
    const W = 64, top = new Float32Array(W * W).fill(-9), col = new Array(W * W), r = rng(3241), H = field(W, W);
    const soil = fbm(3242, W, W, [16, 8, 4], [1, 0.6, 0.4]), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const spot = (cx, cy, w, h, c) => {
      for (let j = Math.floor(cy - w); j <= cy + w; j++) for (let i = Math.floor(cx - w); i <= cx + w; i++) {
        if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) > w / 2 + 0.3) continue;
        const k = I(i, j);
        if (h > top[k]) { top[k] = h; col[k] = c; }
      }
    };
    for (let tf = 0; tf < 80; tf++) {
      const tx = r() * W, ty = r() * W, n = 7 + Math.floor(r() * 9), dry = r() < 0.15, hb = r() * 0.6;
      for (let b = 0; b < n; b++) {
        const a = r() * 2 * Math.PI, L = 4 + r() * 6, g = r(), wb = 1.5 + r() * 0.6, bend = (r() - 0.5) * 1.2;
        const c0 = dry ? [120, 110, 64] : mix([44, 78, 30], [66, 104, 40], g), c1 = dry ? [176, 164, 104] : mix([88, 128, 52], [120, 156, 66], g);
        let x = tx + (r() - 0.5) * 2, y = ty + (r() - 0.5) * 2;
        for (let t = 0; t <= L; t += 0.35) {
          const f = t / L, aa = a + bend * f;
          spot(x, y, wb * (1 - f) + 0.35, hb + Math.sin(f * Math.PI * 0.8) * 1.4, mix(c0, c1, f));
          x += Math.cos(aa) * 0.35; y += Math.sin(aa) * 0.35;
        }
      }
    }
    for (let k = 0; k < 6; k++) {
      const cx = r() * W, cy = r() * W, a0 = r() * 6.28;
      for (let j = 0; j < 3; j++) {
        const a = a0 + j * 2.094;
        spot(cx + Math.cos(a) * 1.5, cy + Math.sin(a) * 1.5, 3, 2.6, [62, 112, 54]);
        spot(cx + Math.cos(a) * 1.2, cy + Math.sin(a) * 1.2, 0.8, 2.7, [112, 146, 96]);
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = I(x, y); H.set(x, y, top[k] > -9 ? top[k] : -0.6 + soil(x, y) * 0.5); }
    return bake(H, (x, y) => {
      const k = I(x, y);
      return top[k] > -9 ? col[k] : mix([52, 44, 30], [92, 80, 52], smooth(-0.3, 0.4, soil(x, y)));
    }, 0.9, { cavity: 0.3 });
  };
  // Settlement sign: a pressed steel board painted white with a black edge band and the black name, two lines of small
  // text under it, all at twice the old size where they were. The paint has yellowed and gone chalky, the edge is
  // chipped to rust that has run down the white from the top, road grime has settled along the bottom.
  T.sign_village = () => {
    const W = 64, H = field(W, W), R = field(W, W), r = rng(3251), age = fbm(3252, W, W, [16, 8], [1, 0.5]), grime = fbm(3253, W, W, [8, 4], [1, 0.6]);
    const ink = new Uint8Array(W * W), mark = (x, y, w, h) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) ink[(y + j) * W + x + i] = 1; };
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 8;
      mark(x, 16, 6, 2); mark(x, 26, 6, 2); mark(x, 16, 2, 12);
      if (i % 2 === 0) mark(x + 4, 16, 2, 12); else mark(x, 20, 6, 2);
    }
    const GL = [[1, 1, 1, 1], [1, 0, 1, 1], [1, 1, 0, 1], [1, 0, 1, 0], [1, 1, 1, 0]];
    for (const y of [38, 46]) {
      let x = 12;
      while (x < 50) {
        const n = 2 + Math.floor(r() * 4);
        for (let k = 0; k < n && x + 2 <= 52; k++, x += 3) { const g = GL[Math.floor(r() * GL.length)]; for (let q = 0; q < 4; q++) if (g[q]) ink[(y + (q >> 1)) * W + x + (q & 1)] = 1; }
        x += 2;
      }
    }
    const border = (x, y) => x < 4 || x > 59 || y < 4 || y > 59;
    const chip = chips(W, [[2.5, 2.5, 2.4], [61, 3.5, 1.8], [61.5, 61, 2.6], [3, 50, 1.6], [34, 62, 1.5], [62, 26, 1.3]], 3254, false);
    for (const [x, y, s] of [[2.5, 2.5, 2.4], [61, 3.5, 1.8]]) smear(R, x, y + s, 14 + r() * 8, 1.2, 1, r);
    for (const x of [22, 45]) smear(R, x, 4, 10 + r() * 6, 0.9, 0.7, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, (border(x, y) ? 0.6 : 0) + age(x, y) * 0.3 + (ink[y * W + x] ? 0.1 : 0) - (chip(x, y) ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return [112, 70, 46];
      if (k === 1) return [140, 138, 130];
      let c = border(x, y) || ink[y * W + x] ? mix([26, 26, 26], [56, 56, 58], smooth(0, 0.5, age(x, y)) * 0.5)
        : mix([238, 238, 230], [230, 224, 198], smooth(-0.2, 0.4, age(x, y)) * 0.5);
      c = mix(c, [150, 146, 130], smooth(48, 60, y) * 0.35 * clamp01(0.6 + grime(x, y)));
      const rr = Math.min(1, R.at(x, y));
      return rr > 0.05 ? mix(c, [140, 88, 54], rr * 0.55) : c;
    }, 0.5, { gloss: 0.2, cavity: 0.1 });
  };
  // Warning plate "Ostorozhno, elektricheskoe napryazhenie": a yellow triangle edged black on a white enamelled sheet,
  // the black zigzag bolt ending in its arrowhead, where the old plate had them at twice the size. The enamel chipped at
  // the corners and round the two screws in little flakes down to the steel, rust run down the white below, the
  // yellow a little faded by the sun.
  T.warn = () => {
    const W = 64, H = field(W, W), R = field(W, W), r = rng(3261), fade = fbm(3262, W, W, [16, 8], [1, 0.5]);
    const cx = 33, half = (y) => (y - 6) * 0.55 + 0.5;
    const tri = (x, y) => y >= 6 && y <= 57 && Math.abs(x + 0.5 - cx) <= half(y + 0.5);
    const edge = (x, y) => tri(x, y) && (half(y + 0.5) - Math.abs(x + 0.5 - cx) < 4 || y >= 54);
    const BOLT = [[36, 21], [30, 31], [36, 33], [30.5, 45]];
    const inArrow = (px, py) => {
      const A = [27.5, 51], B = [27.8, 42.5], C = [34.2, 45.8];
      const s = (p, q, t) => (q[0] - p[0]) * (t[1] - p[1]) - (q[1] - p[1]) * (t[0] - p[0]);
      const d1 = s(A, B, [px, py]), d2 = s(B, C, [px, py]), d3 = s(C, A, [px, py]);
      return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0);
    };
    const bolt = (x, y) => {
      const px = x + 0.5, py = y + 0.5;
      for (let i = 0; i < BOLT.length - 1; i++) if (segDist(px, py, ...BOLT[i], ...BOLT[i + 1]) < 2.1) return true;
      return inArrow(px, py);
    };
    const screws = [[7, 8], [58, 8]];
    const chip = chips(W, [[2, 2, 2.2], [62, 62, 2], [3, 61, 1.8], [7, 8, 2.6], [58, 8, 2.2]], 3263, false);
    for (const [x, y] of screws) smear(R, x, y + 2, 12 + r() * 8, 1.1, 1, r);
    smear(R, 3, 63, 2, 1, 0.5, r);
    const screw = (x, y) => screws.some(([sx, sy]) => Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < 1.6);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, fade(x, y) * 0.2 + (tri(x, y) ? 0.08 : 0) - (chip(x, y) ? 0.35 : 0) + (screw(x, y) ? 0.6 : 0));
    }
    return bake(H, (x, y) => {
      if (screw(x, y)) return Math.abs(x + y - 15 - (x > 32 ? 51 : 0)) < 1 ? [40, 38, 36] : [96, 92, 86];
      const k = chip(x, y);
      if (k === 2) return [108, 66, 42];
      if (k === 1) return [44, 46, 52];
      let c;
      if (edge(x, y) || (tri(x, y) && bolt(x, y))) c = [24, 24, 26];
      else if (tri(x, y)) c = mix([244, 200, 40], [240, 210, 96], smooth(0, 0.5, fade(x, y)) * 0.5);
      else c = shade([234, 232, 224], 1 + fade(x, y) * 0.03);
      const rr = Math.min(1, R.at(x, y));
      return rr > 0.05 ? mix(c, [140, 86, 50], rr * 0.55) : c;
    }, 0.4, { gloss: 0.5, cavity: 0.1 });
  };
  // Pole number plate: a small steel plate enamelled white, rolled dark top and bottom edges, the number stencilled in
  // black with the stencil's bridges left open, two nails through it with rust run from them; twice the old size with
  // the three digits in their old places.
  T.numplate = () => {
    const W = 32, H = field(W, W), R = field(W, W), r = rng(3271), age = fbm(3272, W, W, [8, 4], [1, 0.5]);
    // Three block digits as in the old 16 px plate, every coordinate doubled: bars at y 9, 15, 23 and a stem on the right.
    const STROKES = [6, 14, 22].map((x0) => [[[x0, 9], [x0 + 6, 9]], [[x0, 15], [x0 + 6, 15]], [[x0, 23], [x0 + 6, 23]], [[x0 + 5, 9], [x0 + 5, 23]]]);
    const BRIDGE = [];
    const ink = (x, y) => {
      const px = x + 0.5, py = y + 0.5;
      if (BRIDGE.some(([bx, by]) => Math.abs(px - bx) < 1.2 && Math.abs(py - by) < 0.6)) return false;
      return STROKES.some((d) => d.some(([a, b]) => segDist(px, py, a[0], a[1], b[0], b[1]) < 1.05));
    };
    const nails = [[2.5, 16], [29.5, 16]];
    const nail = (x, y) => nails.some(([nx, ny]) => Math.hypot(x + 0.5 - nx, y + 0.5 - ny) < 1.1);
    const chip = chips(W, [[1.5, 3, 1.4], [30, 29, 1.2], [29.5, 16, 1.8]], 3273, false);
    for (const [x, y] of nails) smear(R, x, y + 1, 9 + r() * 5, 0.8, 0.9, r);
    const rim = (y) => y < 2 || y > 29;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (rim(y) ? 0.7 : 0) + age(x, y) * 0.2 - (chip(x, y) ? 0.3 : 0) + (nail(x, y) ? 0.6 : 0));
    return bake(H, (x, y) => {
      if (nail(x, y)) return [78, 72, 66];
      const k = chip(x, y);
      if (k === 2) return [110, 68, 44];
      if (k === 1) return [48, 50, 56];
      let c = rim(y) ? [64, 64, 62] : ink(x, y) ? [24, 24, 24] : mix([230, 230, 224], [222, 216, 194], smooth(0, 0.5, age(x, y)) * 0.6);
      const rr = Math.min(1, R.at(x, y));
      if (rr > 0.05) c = mix(c, [140, 86, 50], rr * 0.55);
      return c;
    }, 0.5, { gloss: 0.4, cavity: 0.1 });
  };
  // Birch bark: chalk-white outer bark with lenticels in dark dashes across the trunk, thin papery layers peeling in
  // curls along them to the peach inner bark, black rough scars under old branches, a greenish film of algae in places.
  T.birch = () => {
    const W = 64, H = field(W, W), K = new Uint8Array(W * W), r = rng(3281), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const band = alongX(3282, W, W, 2, 8), alg = fbm(3283, W, W, [16, 8, 4], [1, 0.6, 0.3]), tone = fbm(3284, W, W, [32, 16], [1, 0.5]);
    const rough = fbm(3285, W, W, [4, 2], [1, 0.7]);
    for (let i = 0; i < 44; i++) {
      const x0 = Math.floor(r() * W), y0 = Math.floor(r() * W), len = 3 + Math.floor(r() * r() * 12);
      for (let t = 0; t < len; t++) { K[I(x0 + t, y0)] = 1; H.add(x0 + t, y0, -0.5); H.add(x0 + t, y0 - 1, 0.25); H.add(x0 + t, y0 + 1, 0.25); }
    }
    for (let i = 0; i < 5; i++) {
      const x0 = Math.floor(r() * W), y0 = Math.floor(r() * W), len = 8 + Math.floor(r() * 10);
      for (let t = 0; t < len; t++) {
        const lift = Math.sin(Math.PI * (t + 0.5) / len);
        K[I(x0 + t, y0)] = 3; H.add(x0 + t, y0, 1.4 * lift);
        K[I(x0 + t, y0 + 1)] = 3; H.add(x0 + t, y0 + 1, 0.8 * lift);
        if (t > 1 && t < len - 2) for (const j of [2, 3]) { K[I(x0 + t, y0 + j)] = 2; H.add(x0 + t, y0 + j, -0.3); }
      }
    }
    for (const [cx, cy] of [[18, 40], [48, 14]]) {
      for (let dx = -8; dx <= 8; dx++) for (let j = 0; j < 3; j++) {
        const y = Math.round(cy - (8 - Math.abs(dx)) * 0.5 + j);
        K[I(cx + dx, y)] = 4; H.add(cx + dx, y, -0.4 + rough(cx + dx, y) * 0.6);
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, (band(x, y) - 0.5) * 0.3);
    return bake(H, (x, y) => {
      const k = K[I(x, y)];
      if (k === 1) return [56, 50, 44];
      if (k === 2) return [216, 164, 132];
      if (k === 3) return [244, 240, 232];
      if (k === 4) return mix([46, 42, 38], [96, 92, 86], smooth(0, 0.5, rough(x, y)));
      const c = shade([232, 230, 222], 1 + tone(x, y) * 0.04 + (band(x, y) - 0.5) * 0.05);
      return mix(c, [178, 190, 150], smooth(0.25, 0.6, alg(x, y)) * 0.4);
    }, 0.6, { cavity: 0.12 });
  };
  // Birch leaves in the crown: small leaves overlapping every way, each with its midrib, lit on the side to the light,
  // the deep gaps between them dark, some turned to show the paler underside and a few going yellow.
  T.leaves = () => {
    const W = 64, c = lumps(W, 240, 3291, 2.2, 3.8, 0.8), H = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = c(x, y); H.set(x, y, p.h - (p.crev > 0.85 ? 1 : 0)); }
    return bake(H, (x, y) => {
      const p = c(x, y), s = p.site;
      if (p.crev > 0.85) return [20, 30, 14];
      let col = s.u < 0.12 ? [120, 140, 94] : s.u > 0.94 ? [160, 150, 64] : mix([52, 90, 34], [92, 130, 50], s.v);
      const a = (s.v * 7) % Math.PI;
      if (Math.abs(p.sdx * Math.sin(a) - p.sdy * Math.cos(a)) < 0.45) col = shade(col, 1.15);
      return col;
    }, 0.8, { cavity: 0.3 });
  };
  // Cabinet door in RAL 7035 powder coat with pressed louvres: ten rows a tile, each a hood pressed out of the sheet
  // with rounded ends and a dark opening under its lip, the fine orange peel of the coating, grey dust lying on the
  // hoods and a paler streak under each opening where the fan air comes out.
  T.louvre = () => {
    const W = 64, H = field(W, W), peel = fbm(3301, W, W, [4, 2], [1, 0.5]), dust = fbm(3302, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    const rowOf = new Int8Array(W).fill(-1);
    for (let k = 0; k < 10; k++) { const y0 = Math.round(k * 6.4) + 1; for (let j = 0; j < 5; j++) rowOf[y0 + j] = j; }
    const at = (x, y) => {
      const j = rowOf[y], end = Math.min(x - 6, 57 - x);
      if (j < 0 || end < 0) return { j: -1 };
      return { j: end < 2 && j < 4 && Math.hypot(2 - end, j - 2) > 2.4 ? -1 : j };
    };
    const HOOD = [0.6, 1.4, 2.0, 2.2];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, peel(x, y) * 0.15 + (p.j >= 0 ? (p.j < 4 ? HOOD[p.j] : -1) : 0));
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.j === 4) return [38, 40, 42];
      let c = shade([196, 198, 192], 1 + peel(x, y) * 0.03);
      if (p.j === 0 || p.j === 1) c = mix(c, [150, 148, 140], smooth(0.1, 0.5, dust(x, y)) * 0.5);
      if (p.j < 0 && y > 0 && rowOf[y - 1] === 4 && x >= 6 && x <= 57) c = mix(c, [178, 178, 172], 0.3);
      return c;
    }, 0.7, { gloss: 0.1, cavity: 0.15 });
  };
  // Glass envelope of the mercury-arc valve, cold: dark glass over the black inside of the bulb, beads of mercury
  // condensed on the inner wall in every size, soft streaks of the hall's light reflected up the curve, dust outside.
  T.bulb = () => {
    const W = 64, im = img(W, W), r = rng(3311), tint = fbm(3312, W, W, [32, 16], [1, 0.5]), wav = alongY(3313, W, W, 2, 4), dust = fbm(3314, W, W, [8, 4], [1, 0.6]);
    const beads = [];
    for (let i = 0; i < 64; i++) beads.push([r() * W, r() * W, 0.5 + r() * r() * 2.2]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let c = shade([54, 62, 72], 1 + tint(x, y) * 0.15);
      for (const [rx, w, k] of [[11, 2.6, 0.55], [42, 1.4, 0.35]]) {
        const d = Math.abs(wd(x + 0.5 - rx - (wav(x, y) - 0.5) * 3, W));
        if (d < w * 2) c = mix(c, [176, 186, 200], k * Math.exp(-(d * d) / (w * w)));
      }
      c = mix(c, [112, 110, 102], smooth(0.2, 0.6, dust(x, y)) * 0.18);
      for (const [bx, by, br] of beads) {
        const dx = wd(x + 0.5 - bx, W), dy = wd(y + 0.5 - by, W), q = Math.hypot(dx, dy) / br;
        if (q >= 1) continue;
        c = q > 0.78 ? [30, 32, 36] : mix([96, 100, 108], [206, 210, 216], clamp01(0.45 - (dx * 0.6 + dy * 0.7) / br * 0.6));
        if (br > 1 && Math.hypot(dx + br * 0.35, dy + br * 0.35) < 0.6) c = [240, 242, 244];
      }
      put(im, x, y, c);
    }
    return im;
  };
  // The same bulb with the arc burning: the mercury vapour glowing blue-violet through the glass, brighter in the
  // wandering columns of the discharge and white-blue where they are densest, beads of mercury dark against it.
  T.bulb_lit = () => {
    const W = 64, im = img(W, W), r = rng(3321), warp = fbm(3322, W, W, [32, 16], [1, 0.5]), glow = fbm(3323, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const beads = [];
    for (let i = 0; i < 26; i++) beads.push([r() * W, r() * W, 0.5 + r() * 0.9]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const f = Math.sin(2 * Math.PI * (x + 0.5 + warp(x, y) * 10) * 3 / W), I = 0.42 + 0.34 * Math.max(0, f) ** 2 + glow(x, y) * 0.45;
      let c = mix([82, 88, 222], [150, 168, 255], clamp01(I));
      if (I > 0.78) c = mix(c, [228, 236, 255], clamp01((I - 0.78) * 3));
      for (const [bx, by, br] of beads) {
        const q = Math.hypot(wd(x + 0.5 - bx, W), wd(y + 0.5 - by, W)) / br;
        if (q < 1) c = q < 0.75 ? [44, 46, 110] : mix(c, [44, 46, 110], 0.5);
      }
      put(im, x, y, c);
    }
    return im;
  };
  // Label strip: white engraved laminate, the text cut through the white skin to the black core in a line along the
  // middle where the old one had it, the plastic a little yellowed, its edges bevelled, dust in the engraving.
  T.label = () => {
    const W = 32, H = field(W, W), age = fbm(3331, W, W, [8, 4], [1, 0.5]);
    const cut = (x, y) => (y === 16 || y === 17) && x >= 4 && x <= 27 && wrap(Math.floor(x / 2), 3) !== 0;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, 31 - x, 31 - y);
      H.set(x, y, (e < 1 ? -0.5 : 0) + age(x, y) * 0.15 - (cut(x, y) ? 0.6 : 0));
    }
    return bake(H, (x, y) => {
      if (cut(x, y)) return y === 16 ? [60, 58, 54] : [38, 38, 38];
      return mix([230, 228, 218], [222, 214, 190], smooth(0, 0.6, age(x, y)) * 0.5);
    }, 0.5, { gloss: 0.3, cavity: 0.1 });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    wood: { tex: TEX + 'pole_wood', P: 16 }, cpole: { tex: TEX + 'pole_concrete', P: 16 }, porw: { tex: TEX + 'porcelain', P: 16 },
    alu: { tex: TEX + 'alu', P: 16 }, cable: { tex: TEX + 'cable', P: 16 }, logs: { tex: TEX + 'logs', P: 8 },
    brk: { tex: TEX + 'brick', P: 8 }, slate: { tex: TEX + 'slate', P: 16 }, tin: { tex: TEX + 'roof_tin', P: 16 },
    po2: { tex: TEX + 'fence_po2', P: 16 }, grav: { tex: TEX + 'gravel', P: 16 }, grass: { tex: TEX + 'grass', P: 16 },
    birch: { tex: TEX + 'birch', P: 16 }, leaves: { tex: TEX + 'leaves', P: 16 }, louv: { tex: TEX + 'louvre', P: 16 },
    bulb: { tex: TEX + 'bulb', P: 16 }, bulb_lit: { tex: TEX + 'bulb_lit', P: 16 },
    l_g: { tex: TEX + 'lamp_green', P: 16 }, l_r: { tex: TEX + 'lamp_red', P: 16 }, l_a: { tex: TEX + 'lamp_amber', P: 16 },
    l_w: { tex: TEX + 'lamp_white', P: 16 }, l_off: { tex: TEX + 'lamp_off', P: 16 },
    en: { tex: 'switchgear_cell/enamel', P: 16 }, fin: { tex: 'distribution_transformer/fins', P: 16 },
    tx: { tex: 'distribution_transformer/enamel', P: 16 }, porb: { tex: 'disconnector/porcelain', P: 16 },
    cu: { tex: 'disconnector/copper', P: 16 }, gal: { tex: 'disconnector/galvanised', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  // Average brightness (luma) of the textures before the restyle, kept so the blocks do not change tone in game.
  const MEAN = {
    pole_wood: 55, pole_end: 72, pole_concrete: 148, porcelain: 213, alu: 183, cable: 38, lamp_green: 175, lamp_red: 140,
    lamp_amber: 195, lamp_white: 236, lamp_off: 77, window_lit: 197, window_dark: 129, logs: 92, brick: 146, slate: 147,
    roof_tin: 97, fence_po2: 152, gravel: 123, grass: 105, sign_village: 165, warn: 183, numplate: 172, birch: 204,
    leaves: 93, louvre: 164, bulb: 80, bulb_lit: 160, label: 219,
  };
  // Scales a texture's colours so its mean luma lands within 5 % of the old one.
  function expose(im, L) {
    const n = im.w * im.h;
    let s = 0;
    for (let i = 0; i < n; i++) s += 0.299 * im.d[i * 4] + 0.587 * im.d[i * 4 + 1] + 0.114 * im.d[i * 4 + 2];
    const m = s / n, k = m > L * 1.05 ? L * 1.05 / m : m < L * 0.95 ? L * 0.95 / m : 1;
    if (k !== 1) for (let i = 0; i < n * 4; i++) if (i % 4 !== 3) im.d[i] *= k;
    return im;
  }
  function paint(root) {
    for (const n of Object.keys(T)) writePng(expose(T[n](), MEAN[n]), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }

  // ---------------------------------------------------------------- shared parts
  // Small upright regular octagon from four boxes (a bar each way and the bar turned +-45 degrees): cheap round
  // parts. `ends` keeps the top / bottom faces; the turned bars sit a hair lower so the tops do not fight.
  function oct(m, n, x, z, r, y0, y1, mat, ends) {
    const e = ends || [], hide = ['up', 'down'].filter((d) => !e.includes(d)), h = r * Math.tan(Math.PI / 8);
    m.box(`${n}_a`, [x - r, y0, z - h], [x + r, y1, z + h], mat, { split: '', hide });
    m.box(`${n}_b`, [x - h, y0 + 0.01, z - r], [x + h, y1 - 0.01, z + r], mat, { split: '', hide });
    for (const [k, a, d] of [['c', 45, 0.02], ['d', -45, 0.03]]) {
      m.box(`${n}_${k}`, [x - r, y0 + d, z - h], [x + r, y1 - d, z + h], mat, { split: '', hide, rot: { axis: 'y', angle: a, origin: [x, 8, z] } });
    }
  }
  // Pin insulator (ShF type) with its steel pin from y0: lower skirt, body, upper skirt, the groove the line wire
  // is tied into, the crown. s scales it (1 = ShF-20 at y0 + 7.6 to the crown).
  function pinInsulator(m, n, x, z, y0, s, pinH) {
    const h = pinH === undefined ? 1.2 : pinH;
    if (h > 0) oct(m, `${n}_pin`, x, z, 0.45 * s, y0, y0 + h, 'gal');
    const b = y0 + h;
    m.prismY(`${n}_skirt`, [x, z], 2.3 * s, b + 0.4 * s, b + 1.1 * s, 'porw', { ends: ['up', 'down'] });
    oct(m, `${n}_body`, x, z, 1.45 * s, b, b + 5 * s, 'porw', ['down']);
    m.prismY(`${n}_skirt2`, [x, z], 2 * s, b + 2.8 * s, b + 3.3 * s, 'porw', { ends: ['up', 'down'] });
    oct(m, `${n}_groove`, x, z, 1.05 * s, b + 5 * s, b + 5.6 * s, 'porw');
    oct(m, `${n}_crown`, x, z, 1.35 * s, b + 5.6 * s, b + 6.2 * s, 'porw', ['up', 'down']);
  }
  // Signal lamp lens in a black bezel on a face looking north at plane z.
  function lamp(m, n, x, y, z, mat, glow, r) {
    const k = r || 0.6;
    m.box(`${n}_bezel`, [x - k - 0.2, y - k - 0.2, z - 0.15], [x + k + 0.2, y + k + 0.2, z], 'rubber', { split: '' });
    m.box((glow ? 'glow_' : '') + n, [x - k, y - k, z - 0.35], [x + k, y + k, z - 0.15], mat, { split: '', hide: ['south'] });
  }
  // Up-and-over steel brace at 45 degrees in the x-y plane on plane z0..z1, from (x0, y0) going `dir` (+1 / -1) in x.
  function brace(m, n, x0, y0, len, dir, z0, z1, mat) {
    const L = len * Math.SQRT2, cx = x0 + dir * len / 2, cy = y0 + len / 2;
    m.box(n, [cx - L / 2, cy - 0.25, z0], [cx + L / 2, cy + 0.25, z1], mat, { split: '', rot: { axis: 'z', angle: dir * 45, origin: [cx, cy, (z0 + z1) / 2] } });
  }

  // ---------------------------------------------------------------- poles
  // Wooden 0.4-10 kV pole: creosoted pine r 2.5. The base stands on a reinforced-concrete stub (pasynok) bound with
  // two wire bandages; the top carries a steel angle crossarm on braces and three pin insulators. An earth wire
  // runs down the west side of every link.
  function woodPole(part) {
    const m = mk(TEX + 'pole_wood');
    const top = part === 'top' ? 13 : 16;
    m.prismY('pole', [8, 8], 2.5, 0, top, 'wood', Object.assign({ tex: TEX + 'pole_wood', seed: part.length },
      part === 'top' ? { cap: TEX + 'pole_end' } : {}));
    m.box('earth_wire', [5.25, 0, 7.8], [5.55, top, 8.2], 'gal', { split: '' });
    for (let y = 2; y < top; y += 5) m.box(`staple_${y}`, [5.1, y, 7.6], [5.6, y + 0.3, 8.4], 'st', { split: '' });
    if (part === 'base') {
      m.box('stub', [10.4, 0, 6.6], [13.6, 12.4, 9.4], 'conc', { split: 'y' });
      m.box('stub_top', [10.6, 12.4, 6.8], [13.4, 12.8, 9.2], 'conc', { split: '' });
      for (const y of [2.6, 9.4]) {
        m.ringY(`band_${y}`, [8, 8], 2.75, 0.3, y, y + 0.7, 'gal');
        m.box(`band_n_${y}`, [8, y, 5.25], [13.8, y + 0.7, 5.55], 'gal', { split: '' });
        m.box(`band_s_${y}`, [8, y, 10.45], [13.8, y + 0.7, 10.75], 'gal', { split: '' });
        m.box(`band_e_${y}`, [13.6, y, 5.25], [13.8, y + 0.7, 10.75], 'gal', { split: '' });
      }
      m.box('collar', [3.6, 0, 3.6], [14.6, 0.5, 12.4], 'grav', { split: '' });
      m.plate('number', [6.8, 12.2, 5.1], [9.2, 14.4, 5.45], 'gal', 'north', TEX + 'numplate', { hide: ['south'] });
    }
    if (part === 'top') {
      // crossarm: steel angle across the north face, a U-bolt round the pole
      m.box('arm_h', [-6, 11.9, 4.0], [22, 12.4, 5.5], 'gal', { split: 'x' });
      m.box('arm_v', [-6, 10.4, 4.0], [22, 12.4, 4.5], 'gal', { split: 'x' });
      m.box('ubolt', [5.3, 10.8, 4.5], [10.7, 11.5, 10.8], 'st', { split: '' });
      brace(m, 'brace_w', 6, 3.6, 7, -1, 4.6, 5.2, 'gal');
      brace(m, 'brace_e', 10, 3.6, 7, 1, 4.6, 5.2, 'gal');
      m.box('brace_bolt', [6.6, 3.4, 4.2], [9.4, 4.4, 5.6], 'st', { split: '' });
      for (const [i, x] of [[0, -4], [1, 20]]) pinInsulator(m, `ins_${i}`, x, 4.75, 12.4, 0.62);
      m.box('top_hook', [7.6, 13, 7.6], [8.4, 14.4, 8.4], 'gal', { split: '' });
      pinInsulator(m, 'ins_top', 8, 8, 14.4, 0.62, 0);
    }
    return m;
  }

  // Concrete SV pole: tapered-looking rectangular section 5.6 x 4.8, through holes. The top has a steel cap, a
  // galvanised channel crossarm on clamps and braces and three pin insulators; the base a gravel collar, the
  // number plate, the warning plate and the earth outlet.
  function concretePole(part) {
    const m = mk(TEX + 'pole_concrete');
    const top = part === 'top' ? 14 : 16;
    m.box('pole', [5.2, 0, 5.6], [10.8, top, 10.4], 'cpole', { split: 'y', hide: part === 'top' ? [] : ['up', 'down'] });
    for (const [cx, cz] of [[5.2, 5.6], [10.8, 5.6], [5.2, 10.4], [10.8, 10.4]]) {
      m.box(`edge_${cx}_${cz}`, [cx - 0.15, 0, cz - 0.15], [cx + 0.15, top, cz + 0.15], 'cpole', { split: '', hide: ['up', 'down'] });
    }
    if (part === 'base') {
      m.box('collar', [3.4, 0, 3.6], [12.6, 0.6, 12.4], 'grav', { split: '' });
      m.plate('number', [6.6, 11.6, 5.25], [9.4, 13.8, 5.6], 'gal', 'north', TEX + 'numplate', { hide: ['south'] });
      m.plate('warn', [6.2, 7.4, 5.25], [9.8, 10.8, 5.6], 'gal', 'north', TEX + 'warn', { hide: ['south'] });
      m.box('earth_outlet', [10.8, 3, 7.4], [11.4, 4.4, 8.6], 'gal', { split: '' });
      m.box('earth_bolt', [11.4, 3.4, 7.7], [11.8, 4, 8.3], 'st', { split: '' });
    }
    if (part === 'top') {
      m.box('cap', [5, 14, 5.4], [11, 14.8, 10.6], 'gal', { split: '' });
      m.box('arm_web', [-6, 11.6, 4.1], [22, 13.4, 4.45], 'gal', { split: 'x' });
      m.box('arm_fl_top', [-6, 13.05, 4.45], [22, 13.4, 5.6], 'gal', { split: 'x' });
      m.box('arm_fl_bot', [-6, 11.6, 4.45], [22, 11.95, 5.6], 'gal', { split: 'x' });
      for (const y of [11.9, 12.8]) m.box(`clamp_${y}`, [5.0, y, 5.55], [11.0, y + 0.4, 10.6], 'st', { split: '' });
      brace(m, 'brace_w', 5.4, 4.2, 6.8, -1, 4.6, 5.2, 'gal');
      brace(m, 'brace_e', 10.6, 4.2, 6.8, 1, 4.6, 5.2, 'gal');
      m.box('brace_clamp', [5.0, 3.8, 5.0], [11.0, 4.6, 10.8], 'st', { split: '' });
      for (const [i, x] of [[0, -4], [1, 20]]) pinInsulator(m, `ins_${i}`, x, 4.85, 13.4, 0.66);
      m.box('top_pin_base', [7, 14.8, 7], [9, 15.2, 9], 'gal', { split: '' });
      pinInsulator(m, 'ins_top', 8, 8, 15.2, 0.66, 0.5);
    }
    return m;
  }

  // ---------------------------------------------------------------- wire connectors
  // LV roller insulator (RF type) on a wall hook: back plate, a hook arm with the yellow 0.4 kV band, the porcelain
  // roller with its groove at y 8.8, the through bolt.
  function connectorLv() {
    const m = mk(TEX + 'porcelain');
    m.box('plate', [6.4, 4.2, 15.3], [9.6, 9.8, 16], 'st', { split: '' });
    for (const y of [4.8, 9]) m.box(`screw_${y}`, [7.6, y, 15.1], [8.4, y + 0.6, 15.3], 'gal', { split: '' });
    m.box('arm', [7.6, 4.4, 8], [8.4, 5.2, 15.3], 'st', { split: '' });
    m.box('band', [7.45, 4.25, 12], [8.55, 5.35, 13.2], 'yel', { split: '' });
    m.prismY('flange_lo', [8, 8], 2, 5.2, 6.6, 'porw', { ends: ['up', 'down'] });
    m.prismY('waist', [8, 8], 1.4, 6.6, 8.2, 'porw');
    m.prismY('groove', [8, 8], 1.1, 8.2, 9.4, 'porw');
    m.prismY('flange_hi', [8, 8], 1.8, 9.4, 10, 'porw', { ends: ['up', 'down'] });
    m.prismY('bolt', [8, 8], 0.5, 10, 10.4, 'gal', { ends: ['up'] });
    return m;
  }
  // MV pin insulator (ShF-20) on its steel pin and a base plate; the crown at y 12 carries the span.
  function connectorMv() {
    const m = mk(TEX + 'porcelain');
    m.box('base', [6, 0, 6], [10, 0.4, 10], 'gal', { split: '' });
    for (const [x, z] of [[6.4, 6.4], [9, 6.4], [6.4, 9], [9, 9]]) m.box(`bolt_${x}_${z}`, [x, 0.4, z], [x + 0.6, 0.7, z + 0.6], 'st', { split: '' });
    m.prismY('collar', [8, 8], 0.9, 0.4, 1.2, 'gal', { ends: ['up'] });
    pinInsulator(m, 'ins', 8, 8, 1.2, 1.29, 3.2);
    return m;
  }

  // ---------------------------------------------------------------- busbar and cable
  // Outdoor busbar: aluminium tube on a brown porcelain post insulator on a galvanised pedestal; the clamp carries
  // a short tube and the phase colour.
  function busbar() {
    const m = mk(TEX + 'alu');
    m.box('foot', [5.5, 0, 5.5], [10.5, 0.4, 10.5], 'gal', { split: '' });
    m.box('pedestal', [6.4, 0.4, 6.4], [9.6, 2.8, 9.6], 'gal', { split: '' });
    m.prismY('flange_lo', [8, 8], 1.3, 2.8, 3.4, 'ci', { ends: ['up'] });
    m.prismY('core', [8, 8], 0.85, 3.4, 12.2, 'porb');
    for (let y = 4, i = 0; y < 11.8; y += 1.3, i++) m.prismY(`shed_${i}`, [8, 8], 1.8, y, y + 0.45, 'porb', { ends: ['up', 'down'] });
    m.prismY('flange_hi', [8, 8], 1.3, 12.2, 12.8, 'ci', { ends: ['down'] });
    m.box('clamp', [6.3, 12.8, 6.6], [9.7, 15.6, 9.4], 'alu', { split: '' });
    m.box('phase', [6.2, 15.6, 6.5], [9.8, 16, 9.5], 'yel', { split: '' });
    m.prism('tube', 'z', [8, 14.5], 1.5, 6, 10, 'alu', { split: '' });
    return m;
  }
  function busbarSide() {
    const m = mk(TEX + 'alu');
    m.prism('tube', 'z', [8, 14.5], 1.5, 0, 6.6, 'alu', { split: '' });
    return m;
  }
  // Power cable: a jointing sleeve at the node, the jute-covered cable to each neighbour with a yellow band.
  function cable() {
    const m = mk(TEX + 'cable');
    m.box('joint', [5.5, 5.5, 5.5], [10.5, 10.5, 10.5], 'cable', { split: '' });
    return m;
  }
  function cableSide() {
    const m = mk(TEX + 'cable');
    m.prism('cable', 'z', [8, 8], 2, 0, 5.7, 'cable', { split: '' });
    m.box('band', [5.95, 5.95, 2.4], [10.05, 10.05, 3], 'yel', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- wall gear
  // LV distribution box (ShchRN): grey steel box on the wall, a hinged door with a window over a row of breaker
  // toggles, lock, warning plate, label, the state lamp, cable glands below. Tripped: one toggle down, lamp red.
  function lvBox(tripped) {
    const m = mk('switchgear_cell/enamel');
    m.box('body', [2.6, 1, 11.2], [13.4, 13.4, 16], 'en', { split: '' });
    m.box('door', [3, 1.4, 10.8], [13, 13, 11.2], 'en', { split: '' });
    m.box('drip', [2.3, 13.4, 10.6], [13.7, 13.9, 16], 'en', { split: '' });
    for (const y of [2.4, 10.6]) m.box(`hinge_${y}`, [2.7, y, 10.7], [3.1, y + 1.6, 11.2], 'st', { split: '' });
    m.box('window', [4.2, 7.4, 10.7], [11.4, 10.4, 10.8], 'soot', { split: '' });
    for (let i = 0; i < 5; i++) {
      const x = 4.8 + i * 1.3, down = tripped && i === 2;
      m.box(`breaker_${i}`, [x - 0.1, 7.7, 10.6], [x + 0.9, 10.1, 10.7], 'light', { split: '' });
      m.box(`toggle_${i}`, [x + 0.15, down ? 7.9 : 8.9, 10.2], [x + 0.65, down ? 8.9 : 9.9, 10.6], down ? 'red' : 'rubber', { split: '' });
    }
    m.plate('warn', [6.2, 10.9, 10.65], [9.0, 12.7, 10.8], 'en', 'north', TEX + 'warn', { hide: ['south'] });
    m.plate('label', [4.2, 3.6, 10.65], [8.4, 5, 10.8], 'en', 'north', TEX + 'label', { hide: ['south'] });
    m.box('lock', [11.6, 5.6, 10.5], [12.4, 6.8, 10.8], 'rubber', { split: '' });
    lamp(m, 'lamp', 10.6, 4.3, 10.8, tripped ? 'l_r' : 'l_g', true, 0.5);
    for (const x of [5, 11]) {
      m.prismY(`gland_${x}`, [x, 13.6], 0.8, 0.5, 1, 'rubber', { ends: ['down'] });
      m.prismY(`cable_${x}`, [x, 13.6], 0.55, 0, 0.5, 'cable');
    }
    return m;
  }
  // ---------------------------------------------------------------- consumer substation and village
  // A diorama in the 3x3x3 block (about 1:4): the 10/0.4 kV substation yard behind a PO-2 concrete fence (an oil
  // transformer, the kiosk with its doors and warning plates, the incoming line pole), two log houses and a brick
  // house of the village with windows lit while the consumer is fed, a street lamp, a birch, the settlement sign.
  function consumer(lit) {
    const m = mk(TEX + 'brick');
    const Y = -16, G = Y + 0.5;
    m.box('ground_yard', [-16, Y, -16], [6, G, 6], 'grav', { split: 'xz' });
    m.box('ground_v1', [6, Y, -16], [32, G, 6], 'grass', { split: 'xz' });
    m.box('ground_v2', [-16, Y, 6], [32, G, 32], 'grass', { split: 'xz' });
    // fence: PO-2 panels round the yard x -15..5, z -15..5, a steel gate in the north side
    const FH = G + 6.5;
    m.box('fence_w', [-15, G, -15], [-14.5, FH, 5], 'po2', { split: 'z' });
    m.box('fence_e', [4.5, G, -15], [5, FH, 5], 'po2', { split: 'z' });
    m.box('fence_s', [-14.5, G, 4.5], [4.5, FH, 5], 'po2', { split: 'x' });
    m.box('fence_nw', [-14.5, G, -15], [-8, FH, -14.5], 'po2', { split: 'x' });
    m.box('fence_ne', [-2, G, -15], [4.5, FH, -14.5], 'po2', { split: 'x' });
    for (const x of [-15.2, -8.2, -2.2, 4.3]) m.box(`post_${x}`, [x, G, -15.2], [x + 0.9, FH + 0.4, -14.3], 'conc', { split: '' });
    m.box('gate_l', [-8, G + 0.3, -14.9], [-5.05, FH - 0.6, -14.6], 'green', { split: '' });
    m.box('gate_r', [-4.95, G + 0.3, -14.9], [-2, FH - 0.6, -14.6], 'green', { split: '' });
    m.plate('gate_warn', [-4.6, G + 3.2, -15.05], [-2.6, G + 5.2, -14.9], 'green', 'north', TEX + 'warn', { hide: ['south'] });
    // oil transformer TM-250 on its plinth: corrugated tank, cover, three HV and four LV bushings, conservator
    m.box('tx_plinth', [-13, G, -12], [-3, G + 1, -4], 'conc', { split: '' });
    m.box('tx_tank', [-12, G + 1, -11], [-4, G + 7, -5], 'fin', { split: 'x' });
    m.box('tx_cover', [-12.4, G + 7, -11.4], [-3.6, G + 7.6, -4.6], 'tx', { split: '' });
    for (const [i, x] of [[0, -10.4], [1, -8], [2, -5.6]]) m.cylY(`tx_hv_${i}`, [x, -6.2], 0.55, G + 7.6, G + 10.6, 'porb', { cap: TEX + 'porcelain' });
    for (let i = 0; i < 4; i++) m.box(`tx_lv_${i}`, [-11 + i * 1.6, G + 7.6, -10.4], [-10.4 + i * 1.6, G + 9, -9.8], 'porb', { split: '' });
    m.box('tx_conservator', [-12, G + 9.6, -6], [-4.6, G + 11, -4.6], 'tx', { split: '' });
    for (const x of [-11.4, -5.4]) m.box(`tx_cons_leg_${x}`, [x, G + 7.6, -5.6], [x + 0.5, G + 9.6, -5.1], 'tx', { split: '' });
    // kiosk (KTP): enamel cabinet with two doors, a roof, warning plates, an LV cable going out underground
    m.box('ktp', [-2, G, -12], [3.8, G + 9, -3], 'en', { split: '' });
    m.box('ktp_roof', [-2.5, G + 9, -12.5], [4.3, G + 9.6, -2.5], 'en', { split: '' });
    for (const [n, z0] of [['a', -11.6], ['b', -7.4]]) {
      m.box(`ktp_door_${n}`, [3.8, G + 0.6, z0], [4.1, G + 8.2, z0 + 3.8], 'en', { split: '' });
      m.box(`ktp_handle_${n}`, [4.1, G + 4, z0 + 3], [4.4, G + 5.2, z0 + 3.4], 'rubber', { split: '' });
      m.plate(`ktp_warn_${n}`, [4.1, G + 6, z0 + 1], [4.25, G + 7.6, z0 + 2.6], 'en', 'east', TEX + 'warn', { hide: ['west'] });
    }
    m.box('ktp_lv_out', [-1, G + 0.4, -3], [0.6, G + 2, -1], 'cable', { split: '' });
    // incoming 10 kV line: concrete pole in the yard with a crossarm, three insulators and drops to the bushings
    m.box('in_pole', [-14, G, -1.6], [-12, 30, 0.4], 'cpole', { split: 'y' });
    m.box('in_arm', [-15.6, 27, -2.4], [-6, 27.6, -1.6], 'gal', { split: '' });
    for (const [i, x] of [[0, -15], [1, -10.4], [2, -7]]) {
      m.box(`in_ins_${i}`, [x - 0.5, 27.6, -2.5], [x + 0.5, 29.2, -1.5], 'porw', { split: '' });
      m.box(`in_ins_skirt_${i}`, [x - 0.8, 28, -2.8], [x + 0.8, 28.4, -1.2], 'porw', { split: '' });
    }
    m.box('in_drop', [-10.6, G + 11, -6.6], [-10.2, 27, -6.2], 'alu', { split: '' });
    m.box('in_bus', [-10.6, 26.6, -6.6], [-10.2, 27, -2], 'alu', { split: '' });
    // log house 1 (north-east), gable along x, painted window frames
    house(m, 'h1', [9, G, -13], [23, G + 9, -3], 'logs', 'slate', lit, 'x');
    // brick house (south-east), gable along z, tin roof
    house(m, 'h2', [12, G, 10], [26, G + 10, 26], 'brk', 'tin', lit, 'z');
    // log house 2 (south-west)
    house(m, 'h3', [-13, G, 12], [1, G + 8, 25], 'logs', 'slate', lit, 'x');
    // street lamp on a wooden post
    m.box('lamp_post', [6.6, G, 6.6], [7.4, G + 14, 7.4], 'wood', { split: '' });
    m.box('lamp_arm', [6.8, G + 13.4, 5], [7.2, G + 13.8, 7.4], 'st', { split: '' });
    m.box((lit ? 'glow_' : '') + 'lamp_head', [6.4, G + 12.6, 4.4], [7.6, G + 13.4, 5.6], lit ? 'l_w' : 'l_off', { split: '' });
    // birch
    m.box('birch_trunk', [27, G, 1], [28, G + 16, 2], 'birch', { split: 'y' });
    m.box('birch_crown', [24.4, G + 11, -1.6], [30.6, G + 19, 4.6], 'leaves', { split: '' });
    m.box('birch_crown_n', [25.4, G + 13, -3], [29.4, G + 18, -1.6], 'leaves', { split: '' });
    m.box('birch_crown_e', [30.6, G + 12.6, -0.4], [31.8, G + 17, 3.4], 'leaves', { split: '' });
    m.box('birch_crown_top', [25.6, G + 19, -0.4], [29.4, G + 22.4, 3.4], 'leaves', { split: '' });
    // settlement sign at the road
    for (const x of [24.4, 30.2]) m.box(`sign_post_${x}`, [x, G, -15.4], [x + 0.6, G + 7, -14.8], 'gal', { split: '' });
    m.plate('sign', [23.6, G + 4, -15.6], [31.6, G + 7.6, -15.4], 'light', 'north', TEX + 'sign_village');
    // outgoing feeder box at the north edge: the two CONSUMER_IO terminals (x 5 and 11, y -10, z -16.1) on it
    m.box('feeder_box', [3.6, -12.6, -15.7], [12.4, -7.4, -14.6], 'en', { split: '' });
    m.box('feeder_roof', [3.4, -7.4, -16], [12.6, -7, -14.4], 'en', { split: '' });
    for (const x of [4.2, 11.2]) m.box(`feeder_post_${x}`, [x, G, -15.6], [x + 0.6, -12.6, -15], 'gal', { split: '' });
    for (const x of [5, 11]) {
      m.box(`feeder_term_${x}`, [x - 0.65, -10.65, -15.95], [x + 0.65, -9.35, -15.7], 'rubber', { split: '' });
      m.box(`feeder_screw_${x}`, [x - 0.42, -10.42, -16], [x + 0.42, -9.58, -15.95], 'cu', { split: '' });
    }
    m.box('feeder_cable', [7.4, G, -15.4], [8.6, -12.6, -14.8], 'cable', { split: '' });
    // service drop on insulators from the kiosk to the house
    m.box('drop_pole', [6.2, G, -9.4], [7, G + 11, -8.6], 'wood', { split: '' });
    m.box('drop_wire', [4, G + 10.4, -9.1], [9, G + 10.6, -8.9], 'rubber', { split: '' });
    return m;
  }
  // A small house with a pitched roof and windows on the long sides; the ridge runs along `ridge`.
  function house(m, n, f, t, wall, roof, lit, ridge) {
    m.box(`${n}_plinth`, [f[0] - 0.3, f[1], f[2] - 0.3], [t[0] + 0.3, f[1] + 0.8, t[2] + 0.3], 'conc', { split: '' });
    m.box(`${n}_walls`, [f[0], f[1] + 0.8, f[2]], t, wall, { split: '' });
    const win = lit ? TEX + 'window_lit' : TEX + 'window_dark', wy = f[1] + 3;
    if (ridge === 'x') {
      for (let x = f[0] + 2; x + 2.4 <= t[0] - 1; x += 4) {
        for (const [side, z, dir] of [['n', f[2], 'north'], ['s', t[2], 'south']]) {
          const s = side === 'n' ? -1 : 1;
          m.box(`${n}_frame_${side}_${x}`, [x - 0.3, wy - 0.4, z + s * 0.0 - (s < 0 ? 0.25 : 0)], [x + 2.7, wy + 3.4, z + (s > 0 ? 0.25 : 0)], 'light', { split: '' });
          m.plate((lit ? 'glow_' : '') + `${n}_win_${side}_${x}`, [x, wy, z - (s < 0 ? 0.35 : 0)], [x + 2.4, wy + 3, z + (s > 0 ? 0.35 : 0)], 'light', dir, win, { hide: [dir === 'north' ? 'south' : 'north'] });
        }
      }
    } else {
      for (let z = f[2] + 2; z + 2.4 <= t[2] - 1; z += 4) {
        for (const [side, x, dir] of [['w', f[0], 'west'], ['e', t[0], 'east']]) {
          const s = side === 'w' ? -1 : 1;
          m.box(`${n}_frame_${side}_${z}`, [x - (s < 0 ? 0.25 : 0), wy - 0.4, z - 0.3], [x + (s > 0 ? 0.25 : 0), wy + 3.4, z + 2.7], 'light', { split: '' });
          m.plate((lit ? 'glow_' : '') + `${n}_win_${side}_${z}`, [x - (s < 0 ? 0.35 : 0), wy, z], [x + (s > 0 ? 0.35 : 0), wy + 3, z + 2.4], 'light', dir, win, { hide: [dir === 'west' ? 'east' : 'west'] });
        }
      }
    }
    // roof: two slopes at 45 degrees from the eaves to the ridge, gable ends filled in the wall material by steps
    const along = ridge === 'x' ? 0 : 2, across = ridge === 'x' ? 2 : 0;
    const half = (t[across] - f[across]) / 2, mid = (t[across] + f[across]) / 2, H = half; // 45 degrees
    const L = half * Math.SQRT2 + 1, eave = t[1];
    for (const s of [-1, 1]) {
      const cA = mid + s * half / 2, cY = eave + H / 2;
      const a0 = f[along] - 0.8, a1 = t[along] + 0.8;
      const bf = [0, cY - 0.3, 0], bt = [0, cY + 0.3, 0];
      bf[along] = a0; bt[along] = a1; bf[across] = cA - L / 2; bt[across] = cA + L / 2;
      const axis = ridge === 'x' ? 'x' : 'z';
      const sign = ridge === 'x' ? s : -s;
      const origin = [0, cY, 0]; origin[along] = (a0 + a1) / 2; origin[across] = cA;
      m.box(`${n}_roof_${s}`, bf, bt, roof, { split: '', rot: { axis, angle: sign * 45, origin } });
    }
    for (let k = 0; k < 4; k++) {
      const w = half * (1 - (k + 1) / 4) - 0.3, y0 = eave + H * k / 4, y1 = eave + H * (k + 1) / 4;
      if (w <= 0) continue;
      const bf = [0, y0, 0], bt = [0, y1, 0];
      bf[along] = f[along]; bt[along] = t[along]; bf[across] = mid - w; bt[across] = mid + w;
      m.box(`${n}_gable_${k}`, bf, bt, wall, { split: '' });
    }
    const cf = [0, eave + H - 1, 0], ct = [0, eave + H + 1.6, 0];
    cf[along] = f[along] + 2; ct[along] = f[along] + 3.4; cf[across] = mid + 1; ct[across] = mid + 2.4;
    m.box(`${n}_chimney`, cf, ct, 'brk', { split: '' });
  }

  // ---------------------------------------------------------------- rectifier unit
  // Thyristor rectifier (VAKV type): two cabinets in RAL 7035 on a channel plinth, louvred double doors, a meter
  // panel (ammeter and voltmeter), the state lamps, the DC busbars out through the roof on insulators. The mercury
  // variant keeps the control cabinet on the right and puts the glass mercury-arc valve, lit blue in operation,
  // in an open frame on the left.
  function rectifier(state) {
    const m = mk('switchgear_cell/enamel');
    m.box('plinth', [0, 0, 1], [32, 1, 16], 'rubber', { split: 'x' });
    const mercury = state === 'mercury';
    for (const c of mercury ? [1] : [0, 1]) cabinet(m, c, state);
    if (mercury) mercuryValve(m);
    // DC outlets: two copper bars up through the roof on standoff insulators
    for (const x of [21, 26]) {
      m.cylY(`dc_ins_${x}`, [x, 9], 0.7, 30.6, 31.2, 'porb', {});
      m.box(`dc_bar_${x}`, [x - 0.6, 31.2, 4], [x + 0.6, 32, 14], 'cu', { split: '' });
    }
    m.plate('nameplate', [13, 1.6, 0.85], [19, 3.2, 1], 'en', 'north', TEX + 'label', { hide: ['south'] });
    return m;
  }
  function cabinet(m, c, state) {
    const x0 = c * 16, x1 = x0 + 16;
    m.box(`cab_${c}`, [x0 + 0.2, 1, 1.4], [x1 - 0.2, 30, 16], 'en', { split: 'y' });
    m.box(`cab_roof_${c}`, [x0, 30, 1], [x1, 30.6, 16], 'en', { split: '' });
    for (const [d, dx0, dx1] of [['l', x0 + 0.6, x0 + 7.9], ['r', x0 + 8.1, x1 - 0.6]]) {
      m.box(`door_${c}${d}`, [dx0, 1.6, 1], [dx1, 22, 1.4], 'en', { split: 'y' });
      m.box(`louvre_lo_${c}${d}`, [dx0 + 0.8, 2.6, 0.95], [dx1 - 0.8, 7.4, 1], 'louv', { split: '', hide: ['south'] });
      m.box(`louvre_hi_${c}${d}`, [dx0 + 0.8, 15.4, 0.95], [dx1 - 0.8, 20.6, 1], 'louv', { split: '', hide: ['south'] });
    }
    m.box(`handle_${c}`, [x0 + 7.3, 10, 0.6], [x0 + 7.7, 13, 1], 'rubber', { split: '' });
    m.box(`handle_r_${c}`, [x0 + 8.3, 10, 0.6], [x0 + 8.7, 13, 1], 'rubber', { split: '' });
    m.plate(`warn_${c}`, [x0 + 3, 11, 0.85], [x0 + 5.6, 13.6, 1], 'en', 'north', TEX + 'warn', { hide: ['south'] });
    // top panel: meters on the left cabinet, lamps and keys on the right one
    m.box(`panel_${c}`, [x0 + 0.6, 22.4, 1], [x1 - 0.6, 29.6, 1.4], 'en', { split: '' });
    if (c === 0) {
      for (const x of [x0 + 2, x0 + 9]) {
        m.box(`meter_case_${x}`, [x, 23.4, 0.6], [x + 5, 28.4, 1], 'rubber', { split: '' });
        m.plate(`meter_${x}`, [x + 0.4, 23.8, 0.5], [x + 4.6, 28, 0.6], 'rubber', 'north', 'material/gauge_dial', { hide: ['south'] });
      }
    } else {
      const on = state === 'on' || state === 'mercury', fault = state === 'fault';
      lamp(m, 'lamp_run', x0 + 3, 27, 1, on ? 'l_g' : 'l_off', on, 0.7);
      lamp(m, 'lamp_fault', x0 + 6.4, 27, 1, fault ? 'l_r' : 'l_off', fault, 0.7);
      lamp(m, 'lamp_warn', x0 + 9.8, 27, 1, fault ? 'l_a' : 'l_off', fault, 0.7);
      for (const x of [x0 + 3, x0 + 6.4]) {
        m.prism(`key_${x}`, 'z', [x, 24], 0.8, 0.4, 1, 'rubber', { split: '', ends: ['north'] });
      }
      m.box('key_switch', [x0 + 9.2, 23.4, 0.5], [x0 + 10.4, 24.8, 1], on || fault ? 'red' : 'rubber', { split: '' });
      m.plate('mimic', [x0 + 12, 23, 0.85], [x1 - 1, 28.6, 1], 'en', 'north', TEX + 'label', { hide: ['south'] });
    }
  }
  function mercuryValve(m) {
    // open steel frame with a mesh guard at the back, the valve on an insulating stool
    for (const [x, z] of [[0.4, 1.2], [14.8, 1.2], [0.4, 14.8], [14.8, 14.8]]) m.box(`frame_${x}_${z}`, [x, 1, z], [x + 0.8, 30, z + 0.8], 'frame', { split: 'y' });
    m.box('frame_top', [0.4, 29.4, 1.2], [15.6, 30.6, 15.6], 'frame', { split: '' });
    m.box('frame_back', [1.2, 1, 15.2], [14.8, 29.4, 15.6], 'soot', { split: 'y' });
    m.box('stool', [3, 1, 4], [13, 3, 14], 'porb', { split: '' });
    m.cylY('cathode', [8, 9], 3.6, 3, 6, 'st', {});
    m.cylY('glow_bulb', [8, 9], 5, 6, 21, 'bulb_lit', {});
    m.cylY('glow_dome', [8, 9], 3.4, 21, 25, 'bulb_lit', { cap: TEX + 'bulb_lit' });
    // six anode arms round the bulb, each with a graphite anode cap and a lead
    for (let k = 0; k < 6; k++) {
      const a = k * 60, rad = a * Math.PI / 180, x = 8 + Math.cos(rad) * 6, z = 9 - Math.sin(rad) * 6;
      m.box(`glow_arm_${k}`, [x - 0.9, 16, z - 0.9], [x + 0.9, 22, z + 0.9], 'bulb_lit', { split: '' });
      m.box(`anode_${k}`, [x - 0.6, 22, z - 0.6], [x + 0.6, 23.4, z + 0.6], 'soot', { split: '' });
      m.box(`lead_${k}`, [x - 0.2, 23.4, z - 0.2], [x + 0.2, 27.4, z + 0.2], 'cu', { split: '' });
    }
    m.box('lead_bus', [1.6, 27.4, 1.6], [14.4, 28, 2.4], 'cu', { split: '' });
    for (const x of [2, 14]) m.box(`lead_bus_side_${x}`, [x - 0.4, 27.4, 2.4], [x + 0.4, 28, 15], 'cu', { split: '' });
  }

  const BUILDS = {
    wooden_pole_bottom: { model: () => woodPole('base') },
    wooden_pole: { model: () => woodPole('middle') },
    wooden_pole_top: { model: () => woodPole('top') },
    concrete_pole_bottom: { model: () => concretePole('base') },
    concrete_pole: { model: () => concretePole('middle') },
    concrete_pole_top: { model: () => concretePole('top') },
    wire_connector_lv: { model: connectorLv },
    wire_connector_mv: { model: connectorMv },
    busbar: { model: busbar },
    busbar_side: { model: busbarSide },
    power_cable: { model: cable },
    power_cable_side: { model: cableSide },
    lv_distribution_box: { model: () => lvBox(false) },
    lv_distribution_box_tripped: { model: () => lvBox(true) },
    grid_consumer: { model: () => consumer(true) },
    grid_consumer_dark: { model: () => consumer(false) },
    rectifier_unit: { model: () => rectifier('on') },
    rectifier_unit_off: { model: () => rectifier('off') },
    rectifier_unit_fault: { model: () => rectifier('fault') },
    rectifier_unit_mercury: { model: () => rectifier('mercury') },
  };

  window.GRL = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'grid', id, BUILDS[id].java),
    // Several models side by side (x step `dx`), for looking at a family at once.
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    exportAll: (root, ids) => PCART.exportAll(root, 'grid', ids ? Object.fromEntries(ids.map((i) => [i, BUILDS[i]])) : BUILDS),
  };
})();
