// The silicon line of 11 §11.5 and three reagent units, hand-authored for Blockbench (replaces the spec_*.py
// placeholders): submerged arc furnace, trichlorosilane fluidised-bed reactor, Siemens bell-jar reactor,
// Czochralski puller, wafer saw, cleanroom panel, window and airlock; the acid plant, the small air separator
// with its intake fan and the coke oven.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/electronics/silicon_line.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); SIL.paint('<repo>')
//   await SIL.exportAll('<repo>')
//
// Front to the north. These are single blocks; the models keep the placeholders' reach (the arc furnace spreads
// over x, z -16..32 and sinks to -16, the tall units rise to 28..32). The Czochralski puller and the wafer saw
// take a Create shaft at the back (south). air_separator is multipart with air_separator/partial/fan (static).
// cleanroom_panel is a full block (faces on the boundary cull).
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, fbm, field, blurred, bake, shade, lumps } = PCART.relief;
  const TEX = 'electronics/';
  const T = {};

  // ---------------------------------------------------------------- textures (64 px per block)
  // Painted like the bloomery pilot (smithy.author.js): 4 px per model unit, so every tile here (P 16) is 64 px, a
  // height field lit from the top left and baked into the albedo; glass and the self-lit faces are painted plain.
  // All of them tile by world position, so every mark wraps. ss and glass are shared by many machines.
  const W = 64;
  const wd = (d, n) => d - n * Math.round(d / n);           // shortest offset on a wrapped period n
  const pal = (P, t) => { t = Math.max(0, Math.min(1, t)) * (P.length - 1); const i = Math.min(P.length - 2, Math.floor(t)); return mix(P[i], P[i + 1], t - i); };
  // Value noise stretched sx times along x (sx divides W): polishing and extrusion lines.
  const stretched = (seed, sx, g) => { const n = vnoise(rng(seed), W / sx, W, g); return (x, y) => n(wrap(x, W) / sx, wrap(y, W)); };
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a stain wid px wide that narrows, wanders a little and fades over len px.
  function run(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // A fine straight scratch into the mask S.
  function scratch(S, x0, y0, a, len) { for (let t = 0; t < len; t += 0.5) S.set(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, 1); }
  // Paint knocked off in flakes [x, y, size], each outline torn by noise: 2 inside (bare steel), 1 on the rim where
  // the primer shows, 0 on the paint.
  function chips(list, seed, sy = 1.3) {
    const jag = fbm(seed, W, W, [8, 4, 2], [1, 0.6, 0.3]);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * sy) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  // What a pane reflects: a broad soft sheen of the lit hall behind the viewer, skewed along the diagonal, and the
  // soft straight band of a window frame (constant width on u = x + y, so it runs on across blocks). Both 0..1, both wrap.
  function sheen(seed) {
    const r = rng(seed), vary = fbm(seed + 1, W, W, [32, 16], [1, 0.5]);
    const c0 = r() * W, c1 = c0 + W * (0.3 + r() * 0.2);
    return (x, y) => {
      const u = x + y, v = vary(x, y);
      const broad = Math.exp(-((wd(u - c0, W) / (10 + v * 10)) ** 2)) * (0.55 + v);
      const q = Math.abs(wd(u - c1, W)), q2 = Math.abs(wd(u - c1 - 5, W));
      const edge = Math.max(0, 1 - q / 3) ** 2 + 0.3 * Math.max(0, 1 - q2 / 2) ** 2;
      return { broad: Math.max(0, broad), edge: Math.min(1, edge) };
    };
  }
  // Cloth wipes on glass: bands of concentric streaks, seen only where the pane catches the light.
  function wipes(seed, n) {
    const r = rng(seed), S = field(W, W);
    for (let i = 0; i < n; i++) {
      const cx = r() * W, cy = r() * W, rad = 12 + r() * 16, a0 = r() * Math.PI * 2, span = 0.5 + r() * 0.8;
      for (let k = 0; k < 7; k++) {
        const v = r() < 0.5 ? 0 : 0.4 + r() * 0.6, rk = rad + k;
        if (v) for (let t = 0; t < span; t += 0.5 / rk) S.set(cx + Math.cos(a0 + t) * rk, cy + Math.sin(a0 + t) * rk, v * Math.sin(Math.PI * t / span));
      }
    }
    return S;
  }

  // Stainless steel of the vessels (12Kh18N10T sheet, 2B finish): an even milky grey with a soft cloud in the
  // reflectance, one faint roll line term, the gentle oil-can waviness of rolled shell plate, handling scratches and
  // greasy finger smudges. No weld in this shared tile: it is stretched over round lids and tiles on every block.
  T.ss = () => {
    const r = rng(9101), H = field(W, W), S = field(W, W), F = field(W, W);
    const can = fbm(9102, W, W, [64, 32], [1, 0.5]), cloud = fbm(9103, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const pol1 = stretched(9104, 16, 1);
    for (let i = 0; i < 8; i++) scratch(S, r() * W, r() * W, (r() - 0.5) * 0.35, 5 + r() * 11);
    for (let i = 0; i < 2; i++) { const cx = r() * W, cy = r() * W; for (let k = 0; k < 4; k++) dab(F, cx + (r() - 0.5) * 6, cy + (r() - 0.5) * 4, 1.4 + r(), 0.6); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, can(x, y) * 0.9 - S.at(x, y) * 0.06);
    return bake(H, (x, y) => {
      let c = shade([186, 190, 194], 1 + cloud(x, y) * 0.05 + (pol1(x, y) - 0.5) * 0.03);
      if (S.at(x, y)) c = mix(c, [214, 218, 222], 0.22);
      if (F.at(x, y) > 0.05) c = mix(c, [150, 148, 140], Math.min(0.12, F.at(x, y) * 0.12));
      return c;
    }, 0.5, { gloss: 0.2, cavity: 0.1 });
  };

  // Cleanroom wall panel: a steel sandwich panel in white polyester powder coat, the slight oil-can waviness of the
  // thin skin, and the vertical joint to the next panel every metre (a 1 px sealed gap with a grey-white silicone
  // bead that holds a little dust). The coat's orange peel is below a pixel at this scale and is left out.
  T.clean = () => {
    const H = field(W, W);
    const can = fbm(9112, W, W, [64, 32], [1, 0.6]), tone = fbm(9114, W, W, [32, 16], [1, 0.5]), dust = fbm(9115, W, W, [8, 4], [1, 0.5]);
    const jd = (x) => Math.abs(wd(x, W));                 // 0 on the joint (px 0)
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = jd(x);
      H.set(x, y, d < 0.5 ? -1.2 : d < 1.5 && x % W === 1 ? 0.25 : can(x, y) * 0.7);
    }
    return bake(H, (x, y) => {
      if (jd(x) < 0.5) return shade([196, 198, 194], 1 - smooth(0, 0.5, dust(x, y)) * 0.06);
      return shade([236, 238, 236], 1 + tone(x, y) * 0.02);
    }, 0.55, { gloss: 0.12, cavity: 0.12 });
  };

  // Window and hood glass, a slightly green soda-lime pane in front of a dim interior: what lies behind shows only as
  // soft darker and lighter masses, the pane reflects the lit hall, cloth wipes show where it catches the light, and
  // a few specks of dust sit on it.
  T.glass = () => {
    const r = rng(9121), sh = sheen(9122), wp = wipes(9123, 1), deep = fbm(9124, W, W, [64], [0.3]), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const s = sh(x, y), lit = Math.min(1, s.broad + s.edge);
      let c = mix([28, 37, 43], [58, 73, 79], 0.3 + 0.4 * (1 - y / W) * 0.5 + deep(x, y) * 0.3);
      c = mix(c, [150, 168, 176], s.broad * 0.32);
      c = mix(c, [226, 236, 240], s.edge * 0.6);
      put(im, x, y, mix(c, [190, 196, 196], wp.at(x, y) * (0.01 + lit * 0.07)));
    }
    return im;
  };

  // Through a sight glass into a hot zone (the Czochralski melt, the Siemens rods): incandescent, yellow-white where
  // it is hottest, orange to red toward the cooler walls of the chamber, the shimmer of convecting gas, and the room
  // faintly reflected in the glass. Self-lit.
  T.view_glow = () => {
    const sh = sheen(9132), heat = fbm(9133, W, W, [64, 32], [1, 0.35]), conv = fbm(9134, W, W, [16, 8], [1, 0.4]), im = img(W, W);
    const HOT = [[132, 34, 10], [204, 78, 18], [240, 128, 34], [254, 182, 72], [255, 224, 148], [255, 246, 216]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      put(im, x, y, mix(pal(HOT, 0.82 + heat(x, y) * 1.1 + conv(x, y) * 0.1), [255, 255, 255], sh(x, y).edge * 0.2));
    }
    return im;
  };
  // The same sight glass cold: the chamber dark behind it, the crucible and heater only dim masses, the room
  // reflected in the glass, a cloth wipe and dust.
  T.view_dark = () => {
    const r = rng(9141), sh = sheen(9142), wp = wipes(9143, 1), deep = fbm(9144, W, W, [64], [0.3]), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const s = sh(x, y), lit = Math.min(1, s.broad + s.edge);
      let c = mix([18, 19, 22], [40, 40, 42], 0.35 + deep(x, y) * 0.3);
      c = mix(c, [96, 104, 112], s.broad * 0.16);
      c = mix(c, [200, 208, 214], s.edge * 0.6);
      put(im, x, y, mix(c, [150, 154, 156], wp.at(x, y) * (0.02 + lit * 0.1)));
    }
    return im;
  };

  // Process display, a green phosphor monitor: a page of readings in a 3 x 5 character font (labels at normal
  // intensity, values bright), the phosphor's soft bloom round the strokes, the tube darker toward its corners and the
  // room faintly reflected in its face. Other machines map the top half to two thirds of it as their display
  // (uv 0 0 16 8..12), so the page starts at the top. Self-lit.
  const FONT = {
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111', 4: '101101111001001',
    5: '111100111001111', 6: '111100111101111', 7: '111001010010010', 8: '111101111101111', 9: '111101111001111',
    A: '010101111101101', C: '011100100100011', E: '111100110100111', F: '111100110100100', I: '111010010010111',
    L: '100100100100111', M: '101111101101101', N: '110101101101101', P: '110101110100100', R: '110101110101101',
    T: '111010010010010', U: '101101101101111', V: '101101101101010', '.': '000000000000010', '/': '001001010100100',
    '%': '101001010100101', '>': '100010001010100', '#': '111111111111111',
  };
  // Text lines sit at y 2-6, 10-14, 18-22, 26-30, 34-38 (pitch 8), so the crops the machines use (uv rows 0..8 and
  // 0..10 of 16, i.e. px 0..32 and 0..40, and the Czochralski window x 8..18, y 16..25) never cut a glyph row. Value
  // digits of the third line fall at x 11-13 and 15-17. A level bar (y 40-43) fills the reactor-hall window.
  const PAGE = [
    [['LINE 2', 1], ['   RUN', 2]],
    [['F ', 1], ['18', 2], [' L/M', 1]],
    [['P ', 1], ['82', 2], [' MPA', 1]],
    [['N ', 1], ['1450', 2], [' RPM', 1]],
    [['LVL', 1], [' 61', 2], [' %', 1]],
    [['ALM', 1], [' 0', 2]],
    [['>', 2], ['#', 3]],
  ];
  T.screen = () => {
    const G = field(W, W), im = img(W, W), sh = sheen(9152), LV = [0, 0.35, 1, 0.8];
    PAGE.forEach((line, row) => {
      let col = 0;
      for (const [s, lv] of line) for (const ch of s) {
        const g = FONT[ch];
        if (g) for (let j = 0; j < 5; j++) for (let i = 0; i < 3; i++) if (g[j * 3 + i] === '1') G.set(3 + col * 4 + i, 2 + row * 8 + j, LV[lv]);
        col++;
      }
    });
    for (let x = 36; x < 52; x++) for (let y = 40; y < 44; y++) if (x === 36 || x === 51 || y === 40 || y === 43 || x < 46) G.set(x, y, x < 46 && y > 40 && y < 43 ? LV[2] : LV[1]);
    const glow = blurred(G, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = G.at(x, y), edge = smooth(0.7, 1, Math.max(Math.abs(x + 0.5 - W / 2), Math.abs(y + 0.5 - W / 2)) / (W / 2));
      let c = mix([7, 14, 10], [3, 6, 5], edge);
      c = mix(c, [26, 100, 48], Math.min(0.45, glow(x, y) * 0.5));
      if (v) c = mix([44, 160, 76], [140, 250, 164], v);
      put(im, x, y, add(c, sh(x, y).broad * 5));
    }
    return im;
  };

  // Hoar frost on the cold lines and the cold box: rime grown into rounded nodules over the pipe, thick in places and
  // so thin in others that the grey paint shows through; the crevices take the blue of the shade, and crystal facets
  // on the lit side of a nodule glint.
  T.frost = () => {
    const L = lumps(W, 420, 9162, 0.6, 1.6, 0.5), H = field(W, W), thick = fbm(9163, W, W, [64, 32], [1, 0.4]), fuzz = fbm(9164, W, W, [4, 2], [0.6, 0.4]);
    const cover = (x, y) => smooth(-0.62, -0.12, thick(x, y));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (L(x, y).h * 0.15 + fuzz(x, y) * 0.25) * cover(x, y) + thick(x, y) * 0.9);
    const glint = (x, y) => {
      const p = L(x, y);
      return cover(x, y) > 0.7 && p.site.u > 0.82 && Math.abs(p.sdx + p.site.rad * 0.4) < 0.7 && Math.abs(p.sdy + p.site.rad * 0.4) < 0.7 ? [252, 253, 255] : null;
    };
    return bake(H, (x, y) => {
      const p = L(x, y), cv = cover(x, y);
      const paint = shade([158, 168, 176], 1 + thick(x, y) * 0.06 + fuzz(x, y) * 0.04);
      const rime = mix([226, 233, 242], [244, 246, 249], 0.3 + (1 - p.crev) * 0.7 * 0.7);
      return mix(paint, rime, smooth(0.05, 0.95, cv) * 0.9 + 0.05);
    }, 0.3, { cavity: 0.1, emit: glint });
  };

  // Cold box casing of the air separator: welded carbon-steel plate stiffened by a horizontal channel every metre,
  // blue-grey enamel over red-oxide primer. A vertical butt weld down the plate, the fillet welds along the channel,
  // the faint distortion welding left in the plate, a brushed touch-up patch of a slightly different blue, chips
  // knocked off the channel edges (some rusting), and rust runs below the channel where condensate sits and runs off.
  T.coldbox = () => {
    const r = rng(9171), H = field(W, W), RU = field(W, W), R0 = 34, R1 = 39, SX = 22;
    const dist = fbm(9172, W, W, [64, 32], [1, 0.5]), peel = fbm(9173, W, W, [4, 2], [1, 0.5]), tone = fbm(9174, W, W, [32, 16], [1, 0.5]);
    const bw = fbm(9175, W, W, [8, 4], [1, 0.5]), patch = fbm(9176, W, W, [16, 8], [1, 0.5]), brush = stretched(9177, 8, 1);
    const list = [];
    for (let i = 0; i < 3; i++) list.push([r() * W, r() < 0.6 ? R0 + 0.5 : R1 - 0.5, 1 + r() * 1.5]);
    const chip = chips(list, 9178, 1.3);
    for (const [x, y, s] of list) if (s > 1.4) run(RU, x, R1 + 1, 5 + r() * 12, 0.5 + s * 0.4, 0.8, r);
    run(RU, r() * W, R1 + 1, 24, 2.6, 0.35, r);
    for (let i = 0; i < 2; i++) run(RU, r() * W, R1 + 1, 4 + r() * 12, 0.3 + r() * 1.0, 0.6, r);
    const touch = (x, y) => Math.hypot(wd(x + 0.5 - 46, W) / 11, wd(y + 0.5 - 14, W) / 7) + patch(x, y) * 0.7;
    const rib = (y) => y >= R0 && y < R1, fillet = (y) => y === R0 - 1 || y === R1;
    const butt = (x, y) => Math.abs(wd(x - SX, W)) / (0.9 + bw(x, y) * 0.4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = dist(x, y) * 0.8 + peel(x, y) * 0.06;
      if (rib(y)) h = 2.2 - (y === R0 || y === R1 - 1 ? 0.35 : 0) + peel(x, y) * 0.06;
      else if (fillet(y)) h += 0.7 + bw(x, y) * 0.4;
      else if (butt(x, y) < 1) h += 0.45 * (1 - butt(x, y) ** 2);
      const k = chip(x, y);
      H.set(x, y, h - (k === 2 ? 0.35 : k === 1 ? 0.15 : 0));
    }
    return bake(H, (x, y) => {
      let c = shade([120, 146, 170], 1 + tone(x, y) * 0.04);
      c = mix(c, shade([116, 143, 172], 1 + tone(x, y) * 0.03 + (brush(x, y) - 0.5) * 0.07), smooth(1.0, 0.9, touch(x, y) + patch(x, y) * 0.7 + (brush(x, y) - 0.5) * 0.1));
      if (!rib(y) && (fillet(y) || butt(x, y) < 1)) c = shade(c, 0.9);
      const k = chip(x, y);
      if (k === 2) return mix([86, 58, 42], [66, 62, 60], smooth(-0.2, 0.3, peel(x, y)));
      if (k === 1) return mix(c, [124, 76, 58], 0.3 + 0.5 * smooth(-0.3, 0.3, peel(x, y)));
      const ru = RU.at(x, y);
      return ru > 0.02 ? mix(c, [126, 80, 50], Math.min(0.55, ru * 0.5)) : c;
    }, 0.6, { gloss: 0.12, cavity: 0.14 });
  };

  // Acid tank lid of grey PVC sheet: smooth and faintly satin with the long lines of the extrusion, the hot-air welded
  // seam (the round filler rod in the groove, the melt squeezed out either side and gone a little brown where the gun
  // lingered), scratches gone white as PVC does, and dried drips of acid and brine in
  // little groups where a line or the agitator gland dripped.
  T.pvc = () => {
    const r = rng(9181), H = field(W, W), S = field(W, W), D = field(W, W), SX = 10;
    let gx = 0, gy = 0;
    const wave = fbm(9182, W, W, [64, 32], [1, 0.5]), ext = stretched(9183, 16, 2), tone = fbm(9184, W, W, [32, 16], [1, 0.5]);
    const fringe = fbm(9185, W, W, [4, 2], [1, 0.6]), scorch = fbm(9186, W, W, [16, 8], [1, 0.5]);
    for (let i = 0; i < 4; i++) { const x0 = r() * W, y0 = r() * W, a = 0.25 + (r() - 0.5) * 0.4, len = 6 + r() * 10; for (let t = 0; t < len; t += 0.5) if (Math.floor(t / 2.5 + i) % 3) S.set(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, 0.5 + 0.5 * Math.sin(Math.PI * t / len)); }
    for (let i = 0; i < 18; i++) {
      if (i % 6 === 0) { gx = r() * W; gy = r() * W; }
      const cx = gx + (r() - 0.5) * 12, cy = gy + (r() - 0.5) * 9, rad = 0.6 + r() * r() * 1.4;
      for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
        if (d < 1) D.add(x, y, 0.25 + 0.3 * smooth(0.5, 1, d));
      }
    }
    const dc = (x) => Math.abs(wd(x + 0.5 - SX - 1, W));   // the rod's crown lies between px SX and SX + 1
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = dc(x);
      let h = wave(x, y) * 0.6 + (ext(x, y) - 0.5) * 0.055;
      if (d < 0.5) h += 0.5;
      else if (d < 1.5) h += 0.2 + fringe(x, y) * 0.1;
      H.set(x, y, h - S.at(x, y) * 0.05);
    }
    return bake(H, (x, y) => {
      let c = shade([120, 126, 130], 1 + tone(x, y) * 0.03);
      const d = dc(x);
      if (d < 1.5) c = mix(c, [118, 108, 92], smooth(0, 0.5, scorch(x, y)) * 0.3 * (1 - d / 1.5));
      if (S.at(x, y)) c = mix(c, [164, 168, 168], 0.13 * S.at(x, y));
      const dd = D.at(x, y);
      return dd > 0 ? mix(c, [176, 174, 160], Math.min(0.55, dd * 0.6)) : c;
    }, 0.6, { gloss: 0.18, cavity: 0.12 });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    ss: { tex: TEX + 'ss', P: 16 }, clean: { tex: TEX + 'clean', P: 16 }, glass: { tex: TEX + 'glass', P: 16 },
    vglow: { tex: TEX + 'view_glow', P: 16 }, vdark: { tex: TEX + 'view_dark', P: 16 }, screen: { tex: TEX + 'screen', P: 16 },
    frost: { tex: TEX + 'frost', P: 16 }, cbox: { tex: TEX + 'coldbox', P: 16 }, pvc: { tex: TEX + 'pvc', P: 16 },
    fb: { tex: 'boilers/firebrick', P: 16 }, gph: { tex: 'steelmaking/graphite', P: 16 }, melt: { tex: 'steelmaking/melt', P: 16 },
    fglow: { tex: 'rolling/furnace_glow', P: 16 }, cu: { tex: 'disconnector/copper', P: 16 }, en: { tex: 'switchgear_cell/enamel', P: 16 },
    gal: { tex: 'disconnector/galvanised', P: 16 }, louv: { tex: 'grid_lines/louvre', P: 16 }, grat: { tex: 'steelmaking/grating', P: 8 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_r: { tex: 'grid_lines/lamp_red', P: 16 }, l_b: { tex: 'grid_lines/lamp_white', P: 16 },
    l_off: { tex: 'grid_lines/lamp_off', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }
  function lamp(m, n, x, y, z, mat, glow, r) {
    const k = r || 0.6;
    m.box(`${n}_bezel`, [x - k - 0.2, y - k - 0.2, z - 0.15], [x + k + 0.2, y + k + 0.2, z], 'rubber', { split: '' });
    m.box((glow ? 'glow_' : '') + n, [x - k, y - k, z - 0.35], [x + k, y + k, z - 0.15], mat, { split: '', hide: ['south'] });
  }
  const viewport = (m, n, x, y, z, lit) => {
    m.box(`${n}_rim`, [x - 1.4, y - 1.4, z - 0.4], [x + 1.4, y + 1.4, z], 'ss', { split: '' });
    m.box((lit ? 'glow_' : '') + n, [x - 1, y - 1, z - 0.5], [x + 1, y + 1, z - 0.4], lit ? 'vglow' : 'vdark', { split: '', hide: ['south'] });
  };

  // ---------------------------------------------------------------- silicon line
  // Submerged arc furnace: a round refractory hearth sunk below the floor in a steel shell, the low hood over it,
  // three graphite electrodes through the hood on copper contact clamps and busbars, the tap hole (glowing
  // while running) and the fume stack.
  function arcFurnace(running) {
    const m = mk('steelmaking/graphite');
    m.box('floor', [-16, -1, -16], [32, 0, 32], 'grat', { split: 'xz' });
    m.cylY('shell', [8, 8], 14, -16, 0, 'frame', { cap: 'boilers/firebrick' });
    m.cylY('hood', [8, 8], 12, 4, 8, 'frame', { cap: 'material/steel' });
    for (const [x, z] of [[-6, 10], [22, 10], [8, -6], [8, 22]]) m.box(`hood_leg_${x}_${z}`, [x - 0.6, 0, z - 0.6], [x + 0.6, 4, z + 0.6], 'frame', { split: '' });
    const el = [[2, 3], [14, 3], [8, 13.4]];
    el.forEach(([x, z], i) => {
      m.cylY(`electrode_${i}`, [x, z], 2.6, -2, 26, 'gph', { cap: 'steelmaking/graphite' });
      m.box(`clamp_${i}`, [x - 3.2, 10, z - 3.2], [x + 3.2, 12, z + 3.2], 'cu', { split: '' });
      m.box(`bus_${i}`, [x - 0.8, 12, z - 0.8], [x + 0.8, 24, z + 0.8], 'cu', { split: 'y' });
      if (running) m.box(`glow_arc_${i}`, [x - 2.8, -1.2, z - 2.8], [x + 2.8, 0.2, z + 2.8], 'melt', { split: '', hide: ['down'] });
    });
    m.box('bus_bridge', [-1, 23, 2], [17, 24.6, 14], 'cu', { split: '' });
    m.box((running ? 'glow_' : '') + 'taphole', [6.6, -6, -6.2], [9.4, -3.6, -5.8], running ? 'melt' : 'soot', { split: '' });
    m.box('runner', [6, -7, -16], [10, -6, -6], 'fb', { split: '' });
    m.cylY('stack', [8, 8], 3, 8, 14, 'frame', { cap: 'material/soot' });
    return m;
  }
  // Fluidised-bed trichlorosilane reactor: stainless column on legs, the wider disengagement section and dome on
  // top, the cyclone, the yellow HCl inlet ring and the silicon powder feed.
  function tcsReactor() {
    const m = mk(TEX + 'ss');
    for (const [x, z] of [[3, 3], [13, 3], [3, 13], [13, 13]]) m.box(`leg_${x}_${z}`, [x - 0.6, 0, z - 0.6], [x + 0.6, 4, z + 0.6], 'frame', { split: '' });
    m.cylY('bed', [8, 8], 4, 2, 18, 'ss', {});
    m.cylY('cone', [8, 8], 5.2, 18, 20, 'ss', {});
    m.cylY('freeboard', [8, 8], 6, 20, 26, 'ss', {});
    m.cylY('dome', [8, 8], 4, 26, 28, 'ss', { cap: TEX + 'ss' });
    m.ringY('hcl_ring', [8, 8], 5, 0.8, 4, 5, 'p_gas');
    m.box('hcl_in', [0, 4, 7.4], [3, 5, 8.6], 'p_gas', { split: '' });
    m.cylY('cyclone', [14.4, 8], 1.4, 14, 24, 'ss', { cap: TEX + 'ss' });
    m.box('cyclone_in', [13.6, 22.6, 7.4], [14.6, 23.6, 8.6], 'ss', { split: '' });
    m.box('feed_hopper', [-0.4, 12, 6], [3, 16, 10], 'frame', { split: '' });
    m.box('feed_line', [3, 12.6, 7.4], [4.2, 13.6, 8.6], 'frame', { split: '' });
    m.box('platform', [0, 18, 0], [16, 18.6, 3], 'grat', { split: '' });
    return m;
  }
  // Siemens reactor: stainless bell jar with a dome on a base plate, the sight glasses (rods glowing inside while
  // running), the copper electrode feedthroughs under the base, the cooling water lines and the gas inlet.
  function siemens(running) {
    const m = mk(TEX + 'ss');
    m.box('stand', [1.4, 0, 1.4], [14.6, 3, 14.6], 'frame', { split: '' });
    for (const [x, z] of [[5, 5], [11, 5], [5, 11], [11, 11]]) m.box(`feed_${x}_${z}`, [x - 0.7, 0.4, z - 0.7], [x + 0.7, 3, z + 0.7], 'cu', { split: '' });
    m.cylY('base', [8, 8], 7, 3, 5, 'ss', { cap: TEX + 'ss' });
    m.cylY('bell', [8, 8], 6, 5, 22, 'ss', {});
    m.cylY('dome', [8, 8], 4.6, 22, 25, 'ss', {});
    m.cylY('top', [8, 8], 2.6, 25, 28, 'ss', { cap: TEX + 'ss' });
    viewport(m, 'sight_lo', 8, 10, 2.2, running);
    viewport(m, 'sight_hi', 8, 17, 2.2, running);
    for (const y of [8, 20]) m.ringY(`jacket_${y}`, [8, 8], 6.4, 0.6, y, y + 0.8, 'p_water');
    m.box('water_line', [14, 3, 7.4], [15, 21, 8.6], 'p_water', { split: 'y' });
    m.box('gas_in', [1, 3.4, 7.4], [3, 4.6, 8.6], 'p_gas', { split: '' });
    return m;
  }
  // Czochralski puller: stainless double-walled growth chamber on a frame with viewports (the melt glowing while
  // pulling), the isolation valve, the narrow pull chamber, the seed lift and rotation head, the argon line and
  // the drive from the Create shaft at the back.
  function puller(pulling) {
    const m = mk(TEX + 'ss');
    m.box('frame', [1, 0, 1], [15, 2, 15], 'frame', { split: '' });
    m.cylY('chamber', [8, 8], 6.4, 2, 12, 'ss', {});
    m.cylY('chamber_lid', [8, 8], 5.4, 12, 14, 'ss', { cap: TEX + 'ss' });
    viewport(m, 'view_n', 8, 8, 1.8, pulling);
    m.box('valve', [5.6, 14, 5.6], [10.4, 16.4, 10.4], 'ss', { split: '' });
    m.box('valve_actuator', [10.4, 14.4, 6.6], [13, 16, 9.4], 'blue', { split: '' });
    m.cylY('pull_tube', [8, 8], 2.6, 16.4, 28, 'ss', {});
    m.box('head', [5, 28, 5], [11, 31.6, 11], 'en', { split: '' });
    m.box('head_motor', [6.4, 31.6, 6.4], [9.6, 32, 9.6], 'blue', { split: '' });
    m.box('argon', [12.6, 2, 3], [13.6, 28, 4], 'p_gas', { split: 'y' });
    m.box('water_jacket', [1.2, 2, 12], [2.2, 12, 13], 'p_water', { split: '' });
    m.box('drive', [5, 2, 12.6], [11, 7, 16], 'frame', { split: '' });
    m.box('panel', [12, 4, 0.4], [15, 10, 2], 'en', { split: '' });
    lamp(m, 'lamp_run', 13.5, 8.6, 0.4, pulling ? 'l_g' : 'l_off', pulling, 0.5);
    return m;
  }
  // Wafer saw: white cabinet with a glazed hood over the inner-diameter blade and the ingot holder, the slurry
  // line, the control screen; the Create shaft drives it from the back.
  function waferSaw() {
    const m = mk(TEX + 'clean');
    m.box('cabinet', [0.4, 0, 2], [15.6, 8, 15], 'clean', { split: '' });
    m.box('hood_back', [0.4, 8, 12], [15.6, 15, 15], 'clean', { split: '' });
    m.box('hood_glass', [1, 8, 2.4], [15, 14.4, 3], 'glass', { split: '' });
    m.box('hood_top', [0.4, 14.4, 2], [15.6, 15, 12], 'clean', { split: '' });
    for (const x of [0.4, 15]) m.box(`hood_side_${x}`, [x, 8, 2], [x + 0.6, 14.4, 12], 'glass', { split: '' });
    m.prism('blade', 'z', [7, 11], 3.2, 6, 6.6, 'bright', { split: '', ends: ['north', 'south'] });
    m.prism('blade_hub', 'z', [7, 11], 1.2, 6.6, 12, 'st', { split: '' });
    m.prism('ingot', 'x', [10.6, 6.2], 1.4, 9, 15, 'gph', { split: '', ends: ['west'] });
    m.box('screen_case', [11, 9.4, 2.2], [14.4, 12.4, 2.4], 'rubber', { split: '' });
    m.box('glow_screen', [11.3, 9.7, 2.1], [14.1, 12.1, 2.2], 'screen', { split: '', hide: ['south'] });
    m.box('slurry', [1, 8, 13], [2, 14, 14], 'p_water', { split: '' });
    for (let i = 0; i < 4; i++) m.box(`button_${i}`, [2 + i * 1.6, 5, 1.6], [3 + i * 1.6, 6, 2], i === 0 ? 'red' : 'green', { split: '' });
    return m;
  }
  // Cleanroom: the white sandwich panel (full block); the window panel with its dark glass; the airlock frame with
  // the air-shower nozzles, the sliding door (gone into the wall when open) and the state lamp (green open, blue
  // purging).
  function cleanPanel() {
    const m = mk(TEX + 'clean');
    m.box('panel', [0, 0, 0], [16, 16, 16], 'clean', { split: '' });
    return Object.assign(m, { cull: true });
  }
  function cleanWindow() {
    const m = mk(TEX + 'clean');
    m.box('sill', [0, 0, 6], [16, 3, 10], 'clean', { split: '' });
    m.box('head', [0, 13, 6], [16, 16, 10], 'clean', { split: '' });
    m.box('jamb_w', [0, 3, 6], [1.6, 13, 10], 'clean', { split: '' });
    m.box('jamb_e', [14.4, 3, 6], [16, 13, 10], 'clean', { split: '' });
    m.box('glass', [1.6, 3, 7.6], [14.4, 13, 8.4], 'glass', { split: '' });
    return m;
  }
  function airlock(state) {
    const m = mk(TEX + 'clean');
    m.box('jamb_w', [0, 0, 5.4], [2, 32, 10], 'clean', { split: 'y' });
    m.box('jamb_e', [14, 0, 5.4], [16, 32, 10], 'clean', { split: 'y' });
    m.box('head', [2, 28, 5.4], [14, 32, 10], 'clean', { split: '' });
    m.box('threshold', [2, 0, 5.4], [14, 0.4, 10], 'ss', { split: '' });
    for (let y = 6; y < 26; y += 5) for (const [x, x1] of [[1.6, 2], [14, 14.4]]) m.box(`nozzle_${x}_${y}`, [x, y, 7.2], [x1, y + 1, 8.2], 'ss', { split: '' });
    if (state !== 'open') {
      m.box('door', [2, 0.4, 7.4], [14, 28, 8.6], 'clean', { split: 'y' });
      m.box('door_glass', [5, 16, 7.3], [11, 25, 8.7], 'glass', { split: '' });
      m.box('door_handle', [11.6, 12, 7], [12.2, 15, 7.4], 'ss', { split: '' });
    }
    const col = { closed: 'l_off', open: 'l_g', purging: 'l_b' }[state];
    m.box((state === 'closed' ? '' : 'glow_') + 'lamp', [7, 29.4, 5], [9, 30.6, 5.4], col, { split: '' });
    m.box('sign', [4, 29.6, 5.2], [6.4, 30.4, 5.4], 'yel', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- reagent units
  // Acid plant module: acid-tiled tank with a PVC lid and agitator, orange acid lines, a dosing pump, the small
  // control panel with run (green) and alarm (red) lamps.
  function acidPlant() {
    const m = mk('plant/acid_tile');
    m.box('skid', [0, 0, 0.4], [16, 1, 16], 'frame', { split: '' });
    m.box('tank', [1, 1, 5], [11, 13, 15], 'tile', { split: '' });
    m.box('lid', [0.6, 13, 4.6], [11.4, 14, 15.4], 'pvc', { split: '' });
    m.box('agitator', [4.6, 14, 8.6], [7.4, 17.4, 11.4], 'blue', { split: '' });
    m.box('acid_in', [2, 14, 13], [3.2, 16, 14.2], 'p_acid', { split: '' });
    m.box('acid_out', [11, 2, 9], [16, 3.2, 10.2], 'p_acid', { split: '' });
    m.box('pump', [12, 1, 10.6], [15.4, 5, 14.6], 'p_acid', { split: '' });
    m.box('panel', [11.6, 1, 0.6], [15.6, 12, 4], 'en', { split: '' });
    lamp(m, 'lamp_run', 13.6, 10, 0.6, 'l_g', true, 0.5);
    lamp(m, 'lamp_alarm', 13.6, 8.4, 0.6, 'l_off', false, 0.5);
    m.box('drip_tray', [0.6, 1, 0.6], [11, 1.4, 4.6], 'tile', { split: '' });
    return m;
  }
  // Small air separator: a blue-grey cold box with frosted cold piping, the oxygen and nitrogen outlets, the
  // intake with its louvred guard (the fan is the static partial in it), the expansion turbine housing.
  function airSeparator() {
    const m = mk(TEX + 'coldbox');
    m.box('base', [1, 0, 1], [15, 1, 16], 'conc', { split: '' });
    m.box('intake', [1.6, 1, 1], [14.4, 15, 3.4], 'frame', { split: '' });
    m.box('intake_mouth', [2.6, 2.6, 0.95], [13.4, 13.4, 1], 'soot', { split: '', hide: ['south'] });
    m.box('coldbox', [3, 1, 4], [15, 17.4, 16], 'cbox', { split: 'y' });
    m.box('cold_line', [1.2, 3, 6], [3, 17, 7.6], 'frost', { split: 'y' });
    m.box('cold_line_2', [1.2, 3, 10], [3, 15, 11.6], 'frost', { split: '' });
    m.box('o2_out', [15, 12, 6], [16, 13.4, 7.4], 'p_air', { split: '' });
    m.box('n2_out', [15, 9, 10], [16, 10.4, 11.4], 'yel', { split: '' });
    m.box('turbine', [10, 17.4, 8], [14, 19.4, 12], 'ss', { split: '' });
    return m;
  }
  function separatorFan() {
    const m = mk('material/steel');
    m.box('hub', [7, 7, 1], [9, 9, 3], 'st', { split: '' });
    for (const [n, a] of [['a', 0], ['b', 45], ['c', -45]]) m.box(`blade_${n}`, [2.6, 7.6, 1.6], [13.4, 8.4, 2.4], 'gal', { split: '', rot: a ? { axis: 'z', angle: a, origin: [8, 8, 2] } : undefined });
    m.box('blade_d', [7.6, 2.6, 1.6], [8.4, 13.4, 2.4], 'gal', { split: '' });
    for (const y of [3.4, 6, 8.6, 11.2]) m.box(`guard_${y}`, [2.6, y, 0.9], [13.4, y + 0.4, 1.2], 'bright', { split: '' });
    return m;
  }
  // Coke oven (beehive-and-door type single chamber): firebrick body between steel buckstays with tie rods, the
  // cast door with its refractory plug and glowing seams, the charging hole lid and standpipe on top.
  function cokeOven() {
    const m = mk('boilers/firebrick');
    m.box('body', [0, 0, 1], [16, 16, 16], 'fb', { split: '' });
    for (const x of [0, 14.4]) m.box(`stay_${x}`, [x, 0, 0], [x + 1.6, 18, 1.4], 'frame', { split: 'y' });
    m.box('tie', [0, 17, 0.4], [16, 17.6, 1], 'st', { split: '' });
    m.box('door', [2, 1, -0.4], [14, 14.6, 1], 'ci', { split: '' });
    for (const y of [4, 8, 12]) m.box(`door_bar_${y}`, [1.6, y, -0.8], [14.4, y + 0.6, -0.4], 'st', { split: '' });
    m.box('glow_seam_w', [1.6, 1, 0.6], [2, 14.6, 1.05], 'fglow', { split: '', hide: ['south'] });
    m.box('glow_seam_e', [14, 1, 0.6], [14.4, 14.6, 1.05], 'fglow', { split: '', hide: ['south'] });
    m.box('glow_seam_t', [2, 14.6, 0.6], [14, 15, 1.05], 'fglow', { split: '', hide: ['south'] });
    m.box('charge_lid', [5, 16, 7], [11, 16.6, 13], 'ci', { split: '' });
    m.box('standpipe', [11.6, 16, 3], [14.4, 18, 5.8], 'soot', { split: '' });
    return m;
  }

  const BUILDS = {
    submerged_arc_furnace: { model: () => arcFurnace(false), cat: 'electronics' },
    submerged_arc_furnace_running: { model: () => arcFurnace(true), cat: 'electronics' },
    trichlorosilane_reactor: { model: tcsReactor, cat: 'electronics' },
    siemens_reactor: { model: () => siemens(false), cat: 'electronics' },
    siemens_reactor_running: { model: () => siemens(true), cat: 'electronics' },
    czochralski_puller: { model: () => puller(false), cat: 'electronics' },
    czochralski_puller_pulling: { model: () => puller(true), cat: 'electronics' },
    wafer_saw: { model: waferSaw, cat: 'electronics' },
    cleanroom_panel: { model: cleanPanel, cat: 'electronics' },
    cleanroom_window: { model: cleanWindow, cat: 'electronics' },
    cleanroom_airlock: { model: () => airlock('closed'), cat: 'electronics' },
    cleanroom_airlock_open: { model: () => airlock('open'), cat: 'electronics' },
    cleanroom_airlock_purging: { model: () => airlock('purging'), cat: 'electronics' },
    acid_plant: { model: acidPlant, cat: 'reagents' },
    air_separator: { model: airSeparator, cat: 'reagents' },
    'air_separator/fan': { model: separatorFan, cat: 'reagents', java: 'air_separator/partial/fan' },
    coke_oven: { model: cokeOven, cat: 'reagents' },
  };

  function cullBoundary() {
    for (const c of Cube.all) for (const [d, a, v] of [['north', 2, 0], ['south', 2, 16], ['west', 0, 0], ['east', 0, 16], ['down', 1, 0], ['up', 1, 16]]) {
      const on = (v === 0 ? c.from[a] : c.to[a]) === v && !c.rotation.some((r) => r);
      if (on && [0, 1, 2].every((i) => c.from[i] >= 0 && c.to[i] <= 16) && c.faces[d].texture !== null) c.faces[d].cullface = d;
    }
  }
  function realize(root, id) {
    const m = BUILDS[id].model();
    PCART.realize(root, m, id);
    if (m.cull) cullBoundary();
  }
  window.SIL = {
    paint, ids: Object.keys(BUILDS), build: realize,
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    async exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        realize(root, id);
        await new Promise((r) => setTimeout(r, 1200));
        out[id] = PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java);
      }
      return out;
    },
  };
})();
