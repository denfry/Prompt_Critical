// Vitrified high-level waste store (one cell), hand-authored for Blockbench; replaces the borrowed
// near_surface_vault. Modelled on the vitrified product stores at Sellafield and Mayak: a thick concrete monolith
// whose charge face carries a grid of cast steel shield plugs over the storage tubes, each tube holding a stack of
// glass canisters; forced air comes in through the inlet grilles low on the sides and leaves warm by the outlet
// stack. The block has no facing; the outlet stack stands at the north-east corner.
// Load in Blockbench desktop after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/waste/hlw_vault.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); VAULT.paint('<repo>')
//   VAULT.build('<repo>', 'hlw_vault'); PCART.save('<repo>', 'waste', 'hlw_vault')
// Point used by code (HlwVaultBlockEntity.clientTick): outlet stack top (13, 23.2, 3).
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/hlw_vault';
  const T = {};
  const W = 64;                       // 4 px per model unit; every texture here is 64 x 64
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const wd = (d, n) => d - n * Math.round(d / n);
  // Round dent (v < 0) or boss with a smooth profile on a field.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a run that narrows and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 inside (bare), 1 on the torn rim (undercoat), 0 on the paint.
  function chips(list, seed, w = W) {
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
  // Value noise stretched sx times along x (or sy times along y).
  const streakX = (r, w, h, g, sx) => { const n = vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); };
  const streakY = (r, w, h, g, sy) => { const n = vnoise(r, w, h / sy, g); return (x, y) => n(x, y / sy); };

  // Heavy concrete, 1 m a tile, cast in smooth steel formwork: a panel joint with its fin of grout, tie-rod holes at 50 cm
  // with a rust run under each, air voids against the form face, plywood grain faint along x, rain streaks. The band low
  // down is the decontaminable epoxy, pale yellow, with a masking line at its top edge, trolley chips and dust.
  T.concrete = () => {
    const r = rng(1001), H = field(W, W), R = field(W, W), V = field(W, W);
    const body = fbm(1002, W, W, [32, 16, 8, 4], [1, 0.7, 0.4, 0.25]), grain = streakX(r, W, W, 3, 8), rain = streakY(r, W, W, 4, 6);
    const peel = fbm(1003, W, W, [2, 1], [1, 0.6]), dust = fbm(1004, W, W, [16, 8], [1, 0.6]);
    const BAND = 48;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = body(x, y) * 0.55 + (grain(x, y) - 0.5) * 0.22;
      if (y >= BAND) h = peel(x, y) * 0.12 + (y === BAND ? 0.5 : 0);
      H.set(x, y, h);
    }
    // panel joints: a vertical one on the tile edge and a horizontal one at 24 px, a groove with a thin fin beside it
    for (let i = 0; i < W; i++) {
      H.add(0, i, -0.5); H.add(63, i, 0.3); H.add(1, i, 0.2);
      if (i < BAND) { H.add(i, 24, -0.45); H.add(i, 25, 0.28); }
    }
    for (let i = 0; i < 40; i++) {             // air voids: pinholes in the form face, a few larger
      const x = r() * W, y = r() * (BAND - 2), rad = 0.7 + r() * r() * 1.8;
      dab(H, x, y, rad, -1.3); dab(V, x, y, rad, 1);
    }
    for (const [tx, ty, plugged] of [[16, 12, 0], [48, 12, 1], [16, 37, 1], [48, 37, 0]]) {
      dab(H, tx, ty, 2.4, plugged ? 0.35 : -1.8); dab(V, tx, ty, 2.4, plugged ? 0 : 1);
      if (plugged) { dab(R, tx, ty, 2.8, 0.25); smear(R, tx, ty + 2, 10 + r() * 6, 1.5, 0.55, r); }
      else smear(R, tx, ty + 1.5, 14 + r() * 8, 1.6, 0.7, r);
    }
    const chip = chips([[9, 58, 2.2], [37, 54, 1.4], [52, 61, 2.6], [24, 62, 1.1]], 1005);
    return bake(H, (x, y) => {
      if (y >= BAND) {
        const k = chip(x, y);
        if (k === 2) return shade([152, 150, 142], 0.95 + body(x, y) * 0.08);
        let c = mix([196, 186, 132], [176, 164, 110], smooth(0.3, 0.8, dust(x, y) + 0.4) * 0.5);
        c = mix(c, [150, 138, 100], clamp01((y - 56) / 8) * 0.35 * clamp01(0.6 + dust(x, y)));
        if (k === 1) c = mix(c, [120, 116, 92], 0.7);
        if (y === BAND) c = shade(c, 0.8);
        return c;
      }
      let c = shade([158, 156, 148], 1 + body(x, y) * 0.11 + (rain(x, y) - 0.5) * 0.12);
      if (V.at(x, y) > 0.2) c = mix(c, [112, 110, 104], Math.min(0.5, V.at(x, y) * 0.5));
      const rust = R.at(x, y);
      if (rust > 0.04) c = mix(c, [150, 104, 70], Math.min(0.6, rust));
      return c;
    }, 0.8, { cavity: 0.2 });
  };

  // Charge face: steel floor plate between the plugs, grey enamel with its orange peel, the charge machine's wheels
  // having worn two tracks along y down to bright steel with scuff streaks and a ridge of grit at their edges.
  T.floor = () => {
    const r = rng(1011), H = field(W, W), R = field(W, W);
    const peel = fbm(1012, W, W, [2, 1], [1, 0.6]), tone = fbm(1013, W, W, [32, 16], [1, 0.5]), scuff = streakY(r, W, W, 3, 10);
    const track = (x) => Math.max(smooth(8, 11, x) * (1 - smooth(21, 24, x)), smooth(40, 43, x) * (1 - smooth(53, 56, x)));
    const wornAt = (x, y) => track(x + (tone(x, y) * 3)) * smooth(0.25, 0.7, scuff(x, y) + 0.1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.16 - wornAt(x, y) * 0.3 + (scuff(x, y) - 0.5) * 0.1 * track(x));
    for (let i = 0; i < 22; i++) { const x = (i % 2 ? 9 : 41) + r() * 14, y = r() * W; H.add(x, y, 0.6); H.add(x + 1, y, 0.3); }   // grit
    for (let i = 0; i < 4; i++) { const x = r() * W, y = r() * W; dab(H, x, y, 0.9, -0.8); dab(R, x, y, 1.6, 0.7); smear(R, x, y, 3 + r() * 4, 0.9, 0.5, r); }
    for (let i = 0; i < 14; i++) {              // scratches from tools dragged over the plate
      const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = 3 + r() * 7;
      for (let t = 0; t < len; t++) { const px = x0 + Math.cos(a) * t, py = y0 + Math.sin(a) * t; H.add(px, py, -0.25); R.add(px, py, -0.2); }
    }
    return bake(H, (x, y) => {
      const worn = wornAt(x, y);
      let c = shade([112, 118, 120], 1 + tone(x, y) * 0.08 + (peel(x, y)) * 0.03);
      c = mix(c, [156, 158, 158], Math.min(0.8, worn * 1.2));
      if (R.at(x, y) > 0.1) c = mix(c, [124, 80, 50], Math.min(0.65, R.at(x, y)));
      else if (R.at(x, y) < -0.1) c = mix(c, [168, 170, 168], 0.4);
      return c;
    }, 0.9, { cavity: 0.15, gloss: 0.08 });
  };

  // Shield plug seen from above, 4 units across: a turned steel disc (lathe marks in rings), the bolted flange ring on its
  // rim with twelve hex heads, a lifting pintle boss with its hex flats in the middle, the tube number stencilled in
  // yellow. The corners outside the disc are the dark recess it sits in.
  const GLYPH = { 0: [7, 5, 5, 5, 7], 1: [2, 6, 2, 2, 7], 2: [7, 1, 7, 4, 7], 3: [7, 1, 7, 1, 7], 4: [5, 5, 7, 1, 1], 5: [7, 4, 7, 1, 7], 6: [7, 4, 7, 5, 7], 7: [7, 1, 1, 1, 1], 8: [7, 5, 7, 5, 7], 9: [7, 5, 7, 1, 7] };
  T.plug = () => {
    const r = rng(1021), H = field(W, W), S = field(W, W), R = field(W, W);
    const warp = fbm(1022, W, W, [16, 8], [1, 0.5]), tone = fbm(1023, W, W, [16, 8], [1, 0.5]);
    const c0 = 32;
    const D = (x, y) => Math.hypot(x + 0.5 - c0, y + 0.5 - c0);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = D(x, y);
      let h = Math.sin((d + warp(x, y) * 3) * 5.2) * 0.07;
      if (d > 28.5) h = -2;
      else if (d > 24.5) h += 0.5;                 // flange ring, proud of the disc
      else if (d < 9.5) h += 0.9 + (d < 8 ? 0.3 : 0);
      H.set(x, y, h);
    }
    for (let i = 0; i < 12; i++) {                 // flange bolts: hex heads turned to the ring
      const a = i * Math.PI / 6 + 0.13, bx = c0 + Math.cos(a) * 26.7, by = c0 + Math.sin(a) * 26.7;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const px = Math.floor(bx) + x, py = Math.floor(by) + y, ox = px + 0.5 - bx, oy = py + 0.5 - by;
        const u = ox * Math.cos(a) + oy * Math.sin(a), v = -ox * Math.sin(a) + oy * Math.cos(a);
        if (Math.max(Math.abs(u), Math.abs(v) * 0.87 + Math.abs(u) * 0.5) < 2.0) { H.add(px, py, 0.55); S.set(px, py, 1); }
      }
      smear(R, bx, by + 1.6, 3 + (i % 3) * 2, 0.8, 0.5, r);
    }
    for (let k = 0; k < 6; k++) {                  // hex flats on the pintle boss
      const a = k * Math.PI / 3;
      for (let t = -3; t <= 3; t++) H.add(c0 + Math.cos(a) * 6.5 - Math.sin(a) * t, c0 + Math.sin(a) * 6.5 + Math.cos(a) * t, -0.5);
    }
    const digits = [3, 7], dm = new Uint8Array(W * W);                     // stencil: 2 digits of 3 x 5 cells, 2 px a cell
    digits.forEach((dg, i) => { for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (GLYPH[dg][gy] & (4 >> gx)) for (let sy = 0; sy < 2; sy++) for (let sx = 0; sx < 2; sx++) dm[(44 + gy * 2 + sy) * W + 25 + i * 8 + gx * 2 + sx] = 1; });
    for (let i = 0; i < 6; i++) { const x = 18 + r() * 28, y = 14 + r() * 36; dab(H, x, y, 0.7 + r() * 0.5, -0.5); dab(R, x, y, 1.3, 0.3); }
    return bake(H, (x, y) => {
      const d = D(x, y);
      if (d > 28.5) return [34, 36, 38];
      if (dm[y * W + x]) return [222, 196, 50];
      let c = shade([138, 142, 146], 1 + tone(x, y) * 0.1);
      if (d > 24.5) c = shade(c, 0.86);
      if (S.at(x, y) > 0.5) c = shade([112, 116, 120], 1 + tone(x, y) * 0.08);
      if (d < 9.5) c = shade([100, 104, 108], 1 + tone(x, y) * 0.1);
      const rust = R.at(x, y);
      if (rust > 0.05) c = mix(c, [124, 84, 56], Math.min(0.55, rust));
      return c;
    }, 0.8, { cavity: 0.18, gloss: 0.3 });
  };

  // Inlet and outlet grilles, 4 x 4 units: heavy flat bars on edge in a welded frame over a dark duct, dust drifted
  // on the bars and in the duct floor, a little rust where the frame meets the monolith.
  T.grille = () => {
    const r = rng(1031), H = field(W, W), R = field(W, W);
    const tone = fbm(1032, W, W, [16, 8], [1, 0.5]), dust = fbm(1033, W, W, [8, 4], [1, 0.6]);
    const bar = (x) => { const u = x % 8; return u < 4 ? Math.sqrt(Math.max(0, 1 - ((u - 1.5) / 2.2) ** 2)) : 0; };
    const frame = (x, y) => y < 4 || y > 59 || x < 3 || x > 60;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = frame(x, y) ? 1.6 + tone(x, y) * 0.2 : bar(x) * 1.5 - 0.6;
      if (frame(x, y) && (y === 4 || y === 59 || x === 3 || x === 60)) h -= 0.3;
      H.set(x, y, h);
    }
    for (let i = 0; i < 6; i++) { const x = 4 + r() * 56; smear(R, x, 58, 3 + r() * 2, 1, 0.6, r); }
    return bake(H, (x, y) => {
      if (frame(x, y)) return shade([96, 100, 102], 1 + tone(x, y) * 0.12);
      if (bar(x) > 0.02) {
        let c = shade([84, 88, 90], 1 + tone(x, y) * 0.12);
        if (R.at(x, y) > 0.1) c = mix(c, [120, 80, 52], Math.min(0.5, R.at(x, y)));
        return mix(c, [120, 116, 108], Math.max(0, dust(x, y)) * 0.5);
      }
      return mix([18, 18, 20], [30, 30, 32], clamp01(0.5 + dust(x, y) * 1.4) * (y > 50 ? 1 : 0.4));
    }, 0.7, { cavity: 0.1 });
  };

  // Radiation sign, GOST 17925: black trefoil on a yellow enamel plate, 4 units square (64 px), black border, four
  // screws at the corners with rust under them and chipped enamel at the edges where the plate was knocked.
  T.trefoil = () => {
    const r = rng(1041), H = field(W, W), R = field(W, W), tone = fbm(1042, W, W, [8, 4], [1, 0.6]);
    const cover = (px, py) => {
      let n = 0;
      for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
        const dx = (px + (i + 0.5) / 3) / 2 - 16, dy = (py + (j + 0.5) / 3) / 2 - 16, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) * 180 / Math.PI;
        const blade = ((a + 90 + 360) % 120) < 60;
        if (d < 3 || (d > 4.5 && d < 13 && blade)) n++;
      }
      return n / 9;
    };
    const sc = [[6, 6], [57, 6], [6, 57], [57, 57]];
    for (const [sx, sy] of sc) { dab(H, sx, sy, 2.4, 0.8); smear(R, sx, sy + 2, 6 + r() * 3, 1.2, 0.55, r); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const e = Math.min(x, y, 63 - x, 63 - y); H.add(x, y, e < 2 ? 0.5 : 0); }
    const chip = chips([[1, 40, 2.2], [62, 14, 1.8], [30, 62, 1.5]], 1043);
    return bake(H, (x, y) => {
      const e = Math.min(x, y, 63 - x, 63 - y);
      const k = chip(x, y);
      if (k === 2 && e < 6) return shade([150, 152, 152], 1 + tone(x, y) * 0.1);
      const ink = e < 2 ? 1 : cover(x, y);
      let c = mix([232, 196, 40], [20, 20, 20], ink);
      c = shade(c, 1 + (ink < 0.5 ? tone(x, y) * 0.08 : 0));
      if (sc.some(([sx, sy]) => Math.hypot(x + 0.5 - sx, y + 0.5 - sy) < 2.4)) c = [118, 120, 122];
      if (R.at(x, y) > 0.06 && ink < 0.5) c = mix(c, [150, 96, 50], Math.min(0.6, R.at(x, y)));
      if (k === 1 && ink < 0.5) c = mix(c, [190, 150, 40], 0.4);
      return c;
    }, 0.7, { cavity: 0.15, gloss: 0.12 });
  };

  // Hot-rolled steel for the pintles, caps and plate edges: an even blue-grey, faint rolling marks along x, patches of
  // thin mill scale a shade darker, a few pits with a short rust run, a scratch or two where tools were laid.
  T.steel = () => {
    const r = rng(1051), H = field(W, W), R = field(W, W);
    const roll = streakX(r, W, W, 3, 8), scale = fbm(1052, W, W, [32, 16, 8], [1, 0.7, 0.4]), tone = fbm(1053, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (roll(x, y) - 0.5) * 0.3 + scale(x, y) * 0.3);
    for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * W, pr = 0.6 + r() * 0.8; dab(H, x, y, pr, -1.1); dab(R, x, y, pr + 0.7, 0.8); if (i % 2 === 0) smear(R, x, y + pr, 3 + r() * 6, 1, 0.55, r); }
    for (let i = 0; i < 8; i++) {
      const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 0.6, len = 6 + r() * 12;
      for (let t = 0; t < len; t++) { H.add(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, -0.2); R.add(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, -0.15); }
    }
    return bake(H, (x, y) => {
      let c = shade([92, 96, 99], 1 + tone(x, y) * 0.08 + (roll(x, y) - 0.5) * 0.08);
      if (scale(x, y) > 0.1) c = mix(c, [74, 80, 90], Math.min(0.5, (scale(x, y) - 0.1) * 1.5));
      const q = R.at(x, y);
      if (q > 0.06) c = mix(c, [124, 80, 52], Math.min(0.7, q));
      else if (q < -0.08) c = mix(c, [128, 130, 130], 0.4);
      return c;
    }, 0.8, { cavity: 0.15, gloss: 0.1 });
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    concrete: { tex: 'hlw_vault/concrete', P: 16 }, floor: { tex: 'hlw_vault/floor', P: 16 },
    grille: { tex: 'hlw_vault/grille', P: 16 }, vst: { tex: 'hlw_vault/steel', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT), { particle: 'hlw_vault/concrete' });

  function vault() {
    const m = mk();
    m.box('monolith', [0, 0, 0], [16, 14, 16], 'concrete', { hide: ['up'], face: {} });
    m.box('charge_face', [0, 14, 0], [16, 14.5, 16], 'floor', { hide: ['down'] });
    // 3 x 3 shield plugs with pintles; the north-east one gives way to the outlet stack
    for (const x of [3, 8, 13]) for (const z of [3, 8, 13]) {
      if (x === 13 && z === 3) continue;
      m.plate(`plug_${x}_${z}`, [x - 2, 14.5, z - 2], [x + 2, 15, z + 2], 'vst', 'up', 'hlw_vault/plug', { hide: ['down'] });
      m.box(`pintle_${x}_${z}`, [x - 0.5, 15, z - 0.5], [x + 0.5, 15.8, z + 0.5], 'vst', { split: '' });
    }
    // inlet grilles low on the four sides
    for (const [d, f, t] of [['north', [3, 2, -0.2], [13, 6, 0]], ['south', [3, 2, 16], [13, 6, 16.2]],
      ['west', [-0.2, 2, 3], [0, 6, 13]], ['east', [16, 2, 3], [16.2, 6, 13]]]) {
      m.plate(`inlet_${d}`, f, t, 'vst', d, 'hlw_vault/grille', { hide: [{ north: 'south', south: 'north', east: 'west', west: 'east' }[d]] });
    }
    // trefoil signs above the grilles on north and south
    m.plate('sign_n', [6, 8, -0.1], [10, 12, 0], 'vst', 'north', 'hlw_vault/trefoil', { hide: ['south'] });
    m.plate('sign_s', [6, 8, 16], [10, 12, 16.1], 'vst', 'south', 'hlw_vault/trefoil', { hide: ['north'] });
    // outlet stack: concrete stub with a grille cap
    m.box('outlet', [11, 14.5, 1], [15, 22, 5], 'concrete');
    m.plate('outlet_grille_n', [11.5, 19, 0.8], [14.5, 21.5, 1], 'vst', 'north', 'hlw_vault/grille', { hide: ['south'] });
    m.plate('outlet_grille_e', [15, 19, 1.5], [15.2, 21.5, 4.5], 'vst', 'east', 'hlw_vault/grille', { hide: ['west'] });
    m.box('outlet_cap', [10.5, 22, 0.5], [15.5, 23, 5.5], 'vst', { split: '' });
    // radiation monitor head on the outlet (the stack is sampled)
    m.box('monitor', [9.4, 18, 2], [11, 20, 4], 'vst', { split: '' });
    return m;
  }

  const BUILDS = { hlw_vault: { model: vault } };
  window.VAULT = {
    paint, BUILDS, ids: Object.keys(BUILDS), build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'waste', id); }
      return out;
    },
  };
})();
