// Distribution gear of the I1 grid, hand-authored for Blockbench (replaces the spec_grid.py placeholders): the
// 6-10 kV withdrawable switchgear cell (K-104 type) in four states, the 0.4 kV switchboard (ShchO-70 type) in
// three, the outdoor disconnector with its blade, and the oil distribution transformer (TMG-1000/10 type).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/grid/switchgear.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); SWG.paint('<repo>')
//   build + save each model in turn (SWG.build / SWG.save, ids in SWG.ids)
//
// Front to the north. Contracts:
//   switchgear cell 1x2x1: PosterRenderer hangs the work permit poster at x 5, y 20 on the plane z 0, so the
//     door face stays flat there. Signal lamps in Soviet practice: red = breaker closed, green = open.
//   disconnector 3x1x1 (x -16..32): DisconnectorRenderer turns the blade partial about z through x -10, y 18;
//     the poster hangs at x 5, y 3 on the plane z 0 — a tag board on a bracket is there to carry it.
(function () {
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const T = {};

  // ---------------------------------------------------------------- relief painting (art restyle, 4 px per unit)
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). A tiled texture of period 16 units is
  // 64 px; the dials and doors mapped whole keep their layout at twice the old 32 px coordinates.
  const wd = (d, n) => d - n * Math.round(d / n);
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, dirt or oil in a soft run that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 inside (bare metal), 1 on the torn rim (primer), 0 on the paint.
  function chips(W, list, seed) {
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
  // A soft straight mark (scuff, scratch) into a mask.
  function stroke(F, x0, y0, a, len, wid, v) {
    for (let t = 0; t < len; t += 0.5) dab(F, x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, wid, v * Math.sin(Math.PI * (t + 0.5) / (len + 1)));
  }
  // Enamel over sheet steel: the faint wave of the sheet under the coat, knocks chipped through the red-brown primer
  // to the steel, and what the place leaves on it: rust bled from the chips and run down (outdoors), rain dirt in
  // streaks, oil weeping in dark runs, greasy finger marks, boot and trolley scuffs, paint chalked by the sun.
  function enamel(o) {
    const W = 64, r = rng(o.seed), H = field(W, W), R = field(W, W), O = field(W, W), D = field(W, W), S = field(W, W), K = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [32, 16], [1, 0.5]), peel = fbm(o.seed + 2, W, W, [4, 2], [1, 0.6]);
    const tone = fbm(o.seed + 3, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    const flakes = [];
    for (const s of o.chips || []) {
      const cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]);
      if (o.rust) { dab(R, cx, cy, s * 1.9, 0.45 * o.rust); smear(R, cx, cy + s, (4 + r() * 10) * o.rust, 0.5 + s * 0.35, 0.9 * o.rust, r); }
    }
    const chip = chips(W, flakes, o.seed + 4);
    for (let i = 0; i < (o.runs || 0); i++) smear(D, r() * W, r() * W, 16 + r() * 34, 0.7 + r() * 1.3, 0.7, r);
    for (let i = 0; i < (o.oil || 0); i++) smear(O, r() * W, r() * W, 8 + r() * 18, 1.6 + r() * 1.6, 1.1, r);
    for (let k = 0; k < (o.smudge || 0); k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 4; i++) dab(S, cx + (r() - 0.5) * 9, cy + (r() - 0.5) * 6, 1.3 + r() * 0.9, 0.5); }
    for (let k = 0; k < (o.scuffs || 0); k++) stroke(K, r() * W, r() * W, (r() - 0.5) * 0.7 + (r() < 0.5 ? 0 : Math.PI), 5 + r() * 10, 0.8, 0.7);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * (o.wave || 0.8) + peel(x, y) * 0.12 - (k ? 0.5 : 0) - (k === 2 ? 0.3 : 0) + Math.min(1, O.at(x, y)) * 0.12);
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? (o.metal || [100, 98, 96]) : k === 1 ? [122, 64, 46] : shade(o.base, 1 + tone(x, y) * (o.mottle || 0.05));
      if (!k && o.chalk) c = mix(c, o.chalkTo || [214, 212, 204], o.chalk * smooth(-0.2, 0.5, tone(x, y)));
      const d = Math.min(1, D.at(x, y)); if (d > 0.02) c = mix(c, o.dirt || [104, 96, 82], d * 0.32);
      const s = Math.min(1, S.at(x, y)); if (s > 0.02) c = shade(c, 1 - s * 0.1);
      const kk = Math.min(1, K.at(x, y)); if (kk > 0.02) c = mix(c, o.scuffCol || [74, 72, 70], kk * 0.45);
      const oo = Math.min(1, O.at(x, y)); if (oo > 0.02) c = mix(shade(c, 1 - 0.25 * oo), [62, 52, 36], 0.2 * oo);
      const rr = Math.min(1, R.at(x, y)); if (rr > 0.04) c = mix(c, [122, 68, 40], rr * (k === 2 ? 0.85 : 0.55));
      return c;
    }, o.k || 0.8, { gloss: o.gloss == null ? 0.15 : o.gloss, cavity: 0.12 });
  }
  const box = (M, x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) M[j * 64 + i] = v; };

  // Cabinet enamel, RAL 7035 light grey, sprayed on 2 mm sheet indoors: faint sheet wave, a knock or two through the
  // primer at the edges where trolleys pass, a greasy hand mark and a couple of boot scuffs.
  T['switchgear_cell/enamel'] = () => enamel({ seed: 25010, base: [201, 203, 197], chips: [1.3, 0.9], rust: 0.25, smudge: 1, scuffs: 2, metal: [112, 110, 106] });

  // Cell door, the whole door face (layout of the old 32 px door at twice the size): a pressed panel standing proud
  // of its frame, so its top and left edges catch the light; the mimic of the cell in applied strips (busbar green =
  // 6 kV, the drop, disconnector and cable end in black, the breaker in red); the inspection window, a rubber-set
  // wired glass over the dim cell, with the room's light on it. Grease round the handle (left, the hinges are on
  // the right), boot scuffs along the bottom, the paint knocked off one corner.
  T['switchgear_cell/door'] = () => {
    const W = 64, r = rng(25110), H = field(W, W), S = field(W, W), K = field(W, W), M = new Uint8Array(W * W);
    const wave = fbm(25111, W, W, [32, 16], [1, 0.5]), tone = fbm(25112, W, W, [32, 16, 8], [1, 0.5, 0.25]), wear = fbm(25113, W, W, [4, 2], [1, 0.6]);
    box(M, 8, 8, 48, 2, 1); box(M, 30, 8, 2, 44, 2); box(M, 26, 18, 10, 2, 2); box(M, 24, 26, 14, 12, 2); box(M, 26, 28, 10, 8, 3);
    box(M, 28, 50, 6, 2, 2); box(M, 26, 52, 10, 2, 2);
    box(M, 8, 42, 12, 14, 4); box(M, 10, 44, 8, 10, 5);
    for (let i = 0; i < 4; i++) dab(S, 7 + r() * 5, 28 + r() * 12, 1.6 + r(), 0.6);
    for (let i = 0; i < 4; i++) stroke(K, 6 + r() * 50, 57 + r() * 4, (r() - 0.5) * 0.4, 4 + r() * 8, 0.8, 0.8);
    const chip = chips(W, [[2.5, 30, 1.3], [61.5, 3, 1]], 25114);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, W - 1 - x, W - 1 - y), m = M[y * W + x], k = chip(x, y);
      let h = smooth(0, 3.5, e) * 1.4 + wave(x, y) * 0.5;
      if (m && m < 4) h += 0.3;
      if (m === 4) h += 0.5; if (m === 5) h -= 0.2;
      if (k) h -= 0.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const e = Math.min(x, y, W - 1 - x, W - 1 - y), m = M[y * W + x], k = chip(x, y);
      if (e === 0) return [118, 120, 116];
      if (m === 5) {
        // dark cell behind the glass; the window's light falls in a broad slant band, the wire mesh just shows
        const band = smooth(5, 2, Math.abs((x - 10) + (y - 44) * 0.7 - 6));
        const wire = (x + y) % 4 === 0 || (x - y + 64) % 4 === 0;
        return mix(wire ? [52, 58, 62] : [66, 78, 84], [150, 166, 172], band * 0.6);
      }
      if (m === 4) return shade([34, 34, 36], 1 + wear(x, y) * 0.2);
      let c;
      if (m === 1) c = [44, 116, 62];
      else if (m === 2) c = [32, 32, 34];
      else if (m === 3) c = [184, 52, 42];
      else c = shade([200, 202, 196], 1 + tone(x, y) * 0.05);
      if (m && wear(x, y) > 0.42) c = mix(c, [190, 190, 184], 0.35);
      if (k === 2) c = [104, 102, 98]; else if (k === 1) c = [122, 64, 46];
      const s = Math.min(1, S.at(x, y)); if (s > 0.02) c = mix(shade(c, 1 - s * 0.14), [120, 110, 94], s * 0.1);
      const kk = Math.min(1, K.at(x, y)); if (kk > 0.02) c = mix(c, [76, 74, 72], kk * 0.45);
      return c;
    }, 0.8, { gloss: 0.15, cavity: 0.12 });
  };

  // Relay compartment front in dark grey enamel: the coat shows fingerprints and fine scratches from screwdrivers
  // and test leads more than any light paint would, and dust dulls it in soft clouds.
  T['switchgear_cell/relay'] = () => enamel({ seed: 25210, base: [71, 75, 79], chips: [0.9], rust: 0.15, smudge: 2, scuffs: 5, scuffCol: [118, 120, 120], chalk: 0.12, chalkTo: [104, 106, 106], gloss: 0.25, metal: [126, 126, 124] });

  // Switchboard upper panel, the whole face: three square E-365 ammeters in black bakelite bezels, cream dials with
  // the scale arc and its ticks, black needles, a red line at the rated current and the glass catching the light;
  // engraved white labels under each and the panel's own designation plate on two screws.
  T['lv_switchboard/meters'] = () => {
    const W = 64, r = rng(25310), H = field(W, W), M = new Uint8Array(W * W), S = field(W, W);
    const wave = fbm(25311, W, W, [32, 16], [1, 0.5]), tone = fbm(25312, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    const meters = [4, 24, 44], ink = new Uint8Array(W * W);
    for (const x of meters) {
      box(M, x, 12, 16, 16, 1); box(M, x + 2, 14, 12, 12, 2);
      // pivot hidden under the bottom of the window, so the scale is a shallow arc high on the dial
      const px = x + 8, py = 29, at = (a, d) => Math.round(py + Math.sin(a) * d) * W + Math.round(px + Math.cos(a) * d), inDial = (a, d) => py + Math.sin(a) * d < 25.5;
      for (let a = -2.2; a <= -0.94; a += 0.015) ink[at(a, 11)] = 1;
      for (let i = 0; i <= 6; i++) { const a = -2.2 + i * 0.21; ink[at(a, 12)] = 1; if (i % 3 === 0) ink[at(a, 13)] = 1; }
      for (const d of [11, 12, 13]) ink[at(-1.08, d)] = 2;
      const na = -2.05 + r() * 0.75;
      for (let t = 4; t < 12.5; t += 0.4) if (inDial(na, t)) ink[at(na, t)] = 3;
      box(M, x + 2, 34, 12, 4, 3);
      for (let i = x + 4; i < x + 12; i++) if ((i * 7) % 5 < 3) ink[35 * W + i] = 4;
    }
    box(M, 4, 48, 56, 6, 3);
    for (let i = 10; i < 54; i++) if ((i * 5 + (i >> 3)) % 7 < 4) { ink[50 * W + i] = 4; ink[51 * W + i] = (i * 3) % 4 ? 4 : 0; }
    for (const x of [6.5, 57.5]) dab(H, x, 51, 1.3, 0.6);
    for (let i = 0; i < 3; i++) dab(S, 10 + r() * 44, 40 + r() * 6, 1.5 + r(), 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const m = M[y * W + x];
      let h = wave(x, y) * 0.5;
      if (m === 1) { const e = Math.min((x - 4) % 20, y - 12, 15 - (x - 4) % 20, 27 - y); h += 0.6 + smooth(0, 2, e) * 0.8; }
      if (m === 2) h += 0.5;
      if (m === 3) h += 0.3;
      H.add(x, y, h);
    }
    return bake(H, (x, y) => {
      const m = M[y * W + x], i = ink[y * W + x];
      if (m === 2) {
        const mx = (x - 4) % 20 - 2, glare = smooth(3, 0, Math.abs(mx + (y - 14) * 0.9 - 2.5)) * 0.35;
        let c = i === 1 ? [40, 38, 36] : i === 2 ? [190, 40, 32] : i === 3 ? [26, 26, 28] : [232, 228, 212];
        return mix(c, [250, 250, 246], glare);
      }
      if (m === 1) return [34, 34, 36];
      if (m === 3) return i === 4 ? [36, 36, 38] : [236, 234, 222];
      let c = shade([200, 202, 196], 1 + tone(x, y) * 0.05);
      const s = Math.min(1, S.at(x, y)); if (s > 0.02) c = shade(c, 1 - s * 0.1);
      return c;
    }, 0.8, { gloss: 0.15, cavity: 0.12 });
  };

  // Corrugated wall of the TMG tank (and the radiator panels drawn the same way): folds 6 to 7 px apart (about 10 cm),
  // deep enough that the left flank of each takes the light and the right one falls into shade; RAL 7032 pebble grey
  // outdoors, so rain dirt gathers down the valleys, the paint is knocked off a few crests with rust run down along
  // them, and an oil weep darkens one fold.
  T['distribution_transformer/fins'] = () => {
    const W = 64, r = rng(25410), H = field(W, W), R = field(W, W), D = field(W, W), O = field(W, W);
    const widths = [6, 7, 6, 6, 7, 6, 6, 7, 6, 7], prof = new Float32Array(W);
    for (let i = 0, x0 = 0; i < widths.length; x0 += widths[i++]) for (let j = 0; j < widths[i]; j++) prof[x0 + j] = 0.5 - 0.5 * Math.cos(2 * Math.PI * (j + 0.5) / widths[i]);
    const wave = fbm(25411, W, W, [32, 16], [1, 0.5]), tone = fbm(25412, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    const flakes = [];
    for (let i = 0; i < 4; i++) {
      let x = Math.floor(r() * W); while (prof[x] < 0.8) x = (x + 1) % W;
      const y = r() * W, s = 0.8 + r() * 0.7;
      flakes.push([x + 0.5, y, s]); dab(R, x + 0.5, y, s * 1.6, 0.4); smear(R, x + 0.5, y + s, 6 + r() * 14, 0.6, 0.8, r);
    }
    const chip = chips(W, flakes, 25413);
    for (let i = 0; i < 9; i++) { let x = Math.floor(r() * W); while (prof[x] > 0.15) x = (x + 1) % W; smear(D, x + 0.5, r() * W, 20 + r() * 30, 1, 0.8, r); }
    smear(O, 20, r() * W, 26, 2.2, 1.2, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, prof[x] * 2.6 + wave(x, y) * 0.4 - (chip(x, y) ? 0.3 : 0));
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? [102, 98, 92] : k === 1 ? [122, 64, 46] : shade([202, 198, 179], 1 + tone(x, y) * 0.05);
      c = mix(c, [128, 122, 104], (1 - prof[x]) * 0.14);
      const d = Math.min(1, D.at(x, y)); if (d > 0.02) c = mix(c, [100, 92, 76], d * 0.4);
      const o = Math.min(1, O.at(x, y)); if (o > 0.02) c = mix(shade(c, 1 - 0.25 * o), [62, 52, 36], 0.2 * o);
      const rr = Math.min(1, R.at(x, y)); if (rr > 0.04) c = mix(c, [122, 68, 40], rr * (k === 2 ? 0.85 : 0.55));
      return c;
    }, 0.8, { gloss: 0.1, cavity: 0.1 });
  };
  // Tank, cover and conservator of the TMG, RAL 7032 outdoors: chalked in clouds by the sun, rain dirt in streaks,
  // rust bled from knocks, an oil weep.
  T['distribution_transformer/enamel'] = () => enamel({ seed: 25510, base: [182, 178, 162], chips: [1.6, 1.1, 0.8], rust: 1, runs: 6, oil: 1, chalk: 0.18, mottle: 0.06 });

  // Brown glazed porcelain of the post insulators and bushings, outdoors: a hard glossy glaze, thicker and darker where
  // it pooled as it fired, with a few dark iron specks and pinholes in it; a grey film of smoke and road dust where
  // rain has not washed it; a chip knocked out to the pale body.
  T['disconnector/porcelain'] = () => {
    const W = 64, r = rng(25610), H = field(W, W), P = field(W, W);
    const pool = fbm(25611, W, W, [32, 16, 8], [1, 0.6, 0.25]), film = fbm(25613, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const chip = chips(W, [[r() * W, r() * W, 1.2]], 25614);
    for (let i = 0; i < 9; i++) dab(P, r() * W, r() * W, 0.7 + r() * 0.4, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, pool(x, y) * 1.1 - (chip(x, y) ? 0.6 : 0) - P.at(x, y) * 0.4);
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return [188, 178, 160];
      if (k === 1) return [140, 104, 80];
      let c = mix([134, 72, 44], [96, 48, 30], smooth(-0.4, 0.45, pool(x, y)));
      if (P.at(x, y) > 0.5) c = shade(c, 0.6);
      const f = smooth(0.1, 0.45, film(x, y));
      return f > 0 ? mix(c, [124, 114, 100], f * 0.25) : c;
    }, 0.9, { gloss: 0.5, cavity: 0.1 });
  };

  // Hard-drawn copper of the contacts, blades and leads: smooth bar, tarnished brown in clouds where rain has been and
  // in oval fingerprints where hands took hold, pink and bright where the contacts wipe, a few arc pits with a burnt
  // halo and a speck of green in the deepest.
  T['disconnector/copper'] = () => {
    const W = 64, r = rng(25710), H = field(W, W), A = field(W, W), V = field(W, W), F = field(W, W);
    const tarn = fbm(25712, W, W, [32, 16, 8], [1.2, 0.7, 0.3]), wave = fbm(25713, W, W, [32, 16], [1, 0.4]);
    for (let i = 0; i < 3; i++) { const x = r() * W, y = r() * W, pr = 0.5 + r() * 0.5; dab(H, x, y, pr, -0.8); dab(A, x, y, pr * 2.4, 0.5); if (!i) dab(V, x, y, pr, 1); }
    for (let k = 0; k < 2; k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 3; i++) { const fx = cx + i * 3.2 + (r() - 0.5), fy = cy + Math.abs(i - 1) * 1.6; for (let j = -1; j <= 1; j++) dab(F, fx, fy + j * 1.2, 1.5, 0.35); } }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, wave(x, y) * 0.6);
    return bake(H, (x, y) => {
      const t = smooth(-0.3, 0.45, tarn(x, y));
      let c = mix([208, 132, 80], [142, 80, 50], t);
      const f = Math.min(1, F.at(x, y)); if (f > 0.05) c = mix(c, [120, 66, 42], f * 0.45);
      const a = Math.min(1, A.at(x, y)); if (a > 0.05) c = mix(c, [70, 44, 36], a * 0.55);
      if (V.at(x, y) > 0.4) c = mix(c, [92, 132, 104], 0.6);
      return c;
    }, 0.7, { gloss: 0.3, cavity: 0.12 });
  };

  // Hot-dip galvanised steel of the frames and posts after years outdoors: dull mottled zinc, darker where the
  // iron-zinc alloy layer has grown through, faint spangle facets on the brighter patches, zinc runs left from the
  // dipping as smooth ridges ending in a drop, white rust bloomed where water stood, a pin of brown rust.
  T['disconnector/galvanised'] = () => galvanised(25810, 1);
  function galvanised(seed, age) {
    const W = 64, r = rng(seed), H = field(W, W), Z = field(W, W), Wr = field(W, W), R = field(W, W);
    const tone = fbm(seed + 1, W, W, [32, 16, 8], [1, 0.6, 0.3]), sp = cells(W, W, 70, seed + 2), wave = fbm(seed + 3, W, W, [16, 8], [1, 0.5]);
    // zinc that drained off as the piece came out of the bath: low broad ridges, thickening a little to the foot
    for (let i = 0; i < 2; i++) {
      let x = r() * W; const y0 = r() * W, len = 10 + r() * 14;
      for (let t = 0; t < len; t += 0.5) { dab(Z, x, y0 + t, 1.8 + t / len, 0.03); if (r() < 0.1) x += (r() - 0.5); }
    }
    for (let k = 0; k < 3; k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 5; i++) dab(Wr, cx + (r() - 0.5) * 7, cy + (r() - 0.5) * 4, 1 + r() * 1.4, 0.6 * age); }
    for (let i = 0; i < 2; i++) { const x = r() * W, y = r() * W; dab(R, x, y, 0.9, 1 * age); smear(R, x, y + 0.5, 4 + r() * 6, 0.5, 0.7 * age, r); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.5 + Math.min(1.2, Z.at(x, y)) + (sp(x, y).site.v - 0.5) * 0.08);
    return bake(H, (x, y) => {
      const t = tone(x, y), alloy = smooth(-0.2, -0.5, t) * age;
      let c = mix([160, 164, 164], [126, 128, 126], alloy * 0.7);
      c = shade(c, 1 + t * 0.06 + (1 - alloy) * (sp(x, y).site.v - 0.5) * 0.07);
      const w = Math.min(1, Wr.at(x, y)); if (w > 0.05) c = mix(c, [214, 214, 206], w * 0.55);
      const rr = Math.min(1, R.at(x, y)); if (rr > 0.05) c = mix(c, [128, 78, 46], rr * 0.6);
      return c;
    }, 0.8, { gloss: 0.08, cavity: 0.12 });
  }

  const MAT = {
    en: { tex: 'switchgear_cell/enamel', P: 16 }, rel: { tex: 'switchgear_cell/relay', P: 16 },
    fin: { tex: 'distribution_transformer/fins', P: 16 }, tx: { tex: 'distribution_transformer/enamel', P: 16 },
    por: { tex: 'disconnector/porcelain', P: 16 }, cu: { tex: 'disconnector/copper', P: 16 }, gal: { tex: 'disconnector/galvanised', P: 16 },
    grate: { tex: 'vver/grating', P: 16 }, haz: { tex: 'plant/hazard', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'switchgear_cell/enamel' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Signal lamp on the front: lens in a bezel; a lit lamp glows.
  function lamp(m, n, x, y, col, lit) {
    m.box(`${n}_bezel`, [x - 0.9, y - 0.9, 0.2], [x + 0.9, y + 0.9, 0.6], 'st', { split: '' });
    m.box((lit ? 'glow_' : '') + n, [x - 0.6, y - 0.6, 0], [x + 0.6, y + 0.6, 0.2], lit ? col : 'soot', { split: '' });
  }

  // Post insulator: core and sheds, steel cap.
  function insulator(m, n, x, z, y0, h, r) {
    m.prismY(`${n}_core`, [x, z], r * 0.55, y0, y0 + h, 'por');
    for (let y = y0 + 1, i = 0; y < y0 + h - 0.8; y += 1.8, i++) m.prismY(`${n}_shed_${i}`, [x, z], r, y, y + 0.6, 'por', { ends: ['up', 'down'] });
    m.prismY(`${n}_cap`, [x, z], r * 0.75, y0 + h, y0 + h + 1, 'st', { ends: ['up'] });
  }

  // ---------------------------------------------------------------- switchgear cell
  function cellLower(state) {
    const m = mk();
    m.box('body', [0, 0, 1], [16, 31.6, 16], 'en', { split: 'y' });
    m.box('relay_panel', [0.5, 24, 0.6], [15.5, 31.4, 1], 'rel', { split: '' });
    m.box('bushing_box', [3, 31.6, 5], [13, 32, 13], 'en', { split: '' });
    const lampCol = { closed: 'red', open: 'green', racked_out: 'green', alarm: 'br' }[state];
    lamp(m, 'lamp_state', 3.4, 28.4, lampCol, true);
    lamp(m, 'lamp_spare', 6.6, 28.4, 'green', false);
    m.plate('ammeter', [10, 26.4, 0.4], [14, 30.4, 0.6], 'rel', 'north', 'material/gauge_dial', { hide: ['south'] });
    m.box('key_switch', [7.8, 25, 0.2], [9, 26.2, 0.6], 'st', { split: '' });
    if (state === 'racked_out') {
      // door open on its hinges, the withdrawable truck rolled out with the breaker's three poles
      m.box('door_open', [-0.4, 1, -14], [0, 23, 0.6], 'en', { split: '' });
      m.box('cell_inside', [0.6, 1, 0.9], [15.4, 23, 1], 'rel', { split: '' });
      m.box('truck', [2, 0.6, -10], [14, 9, 0.4], 'en', { split: '' });
      for (const x of [3.6, 12.4]) for (const z of [-8.6, -1]) m.box(`wheel_${x}_${z}`, [x - 0.6, 0, z - 1], [x + 0.6, 1.6, z + 1], 'soot', { split: '' });
      for (const x of [4.6, 8, 11.4]) {
        m.prismY(`pole_${x}`, [x, -4.6], 1.3, 9, 18, 'en', { ends: ['up'] });
        m.box(`contact_${x}`, [x - 0.5, 15, -3.4], [x + 0.5, 16, 0.2], 'cu', { split: '' });
        m.box(`contact_lo_${x}`, [x - 0.5, 11, -3.4], [x + 0.5, 12, 0.2], 'cu', { split: '' });
      }
      m.box('truck_handle', [5, 6, -10.6], [11, 7, -10], 'bright', { split: '' });
    } else {
      m.plate('door', [0.5, 1, 0.5], [15.5, 23.4, 0.6], 'en', 'north', 'switchgear_cell/door', { hide: ['south'] });
      m.box('handle', [12.8, 9, -0.4], [13.8, 14, 0.5], 'bright', { split: '' });
      for (const y of [3, 19]) m.box(`hinge_${y}`, [0, y, 0.2], [0.6, y + 1.6, 0.8], 'st', { split: '' });
      if (state === 'alarm') m.box('glow_alarm_flag', [10.4, 24.4, 0.2], [14, 25.4, 0.6], 'br', { split: '' });
    }
    return m;
  }

  // KSO-type cell at real size, 1 x 3 x 1 with the controller in the middle cell (y -16..32): the breaker and relay
  // compartments (the old 2-block cell) below, and on top the busbar compartment behind a mesh front: the bus
  // disconnector's operating lever, three busbars running through both side walls to the next cell, a danger
  // sign and the bushing box.
  function cell(state) {
    const m = mk().merge(cellLower(state), 0, -16, 0, '');
    m.box('bus_body', [0, 15.6, 1], [16, 31.6, 16], 'en', { split: '' });
    m.box('bus_frame', [0, 15.6, 0.4], [16, 16.6, 1], 'en', { split: '' });
    m.box('bus_frame_top', [0, 30.6, 0.4], [16, 31.6, 1], 'en', { split: '' });
    for (const x of [0, 15]) m.box(`bus_frame_${x}`, [x, 16.6, 0.4], [x + 1, 30.6, 1], 'en', { split: '' });
    m.box('mesh', [1, 16.6, 0.7], [15, 30.6, 0.9], 'grate', { split: '' });
    for (const x of [4, 8, 12]) m.box(`busbar_${x}`, [-0.01, 27, x], [16.01, 28.4, x + 0.6], 'cu', { split: '' });
    m.box('lever_shaft', [14, 22, 0], [15, 23, 1], 'st', { split: '' });
    m.box('lever', [14.1, 18, -0.6], [14.9, 23, 0], 'red', { split: '' });
    m.box('danger_sign', [5, 24, 0.3], [11, 28, 0.4], 'haz', { split: '' });
    m.box('bushing_box', [3, 31.6, 5], [13, 32, 13], 'en', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- 0.4 kV switchboard
  function lvBoard(state) {
    const m = mk();
    m.box('body', [0, 0, 2], [16, 31.6, 16], 'en', { split: 'y' });
    m.plate('panel_high', [0.5, 15.6, 1.6], [15.5, 31, 2], 'en', 'north', 'lv_switchboard/meters', { hide: ['south'] });
    m.box('panel_low', [0.5, 1, 1.6], [15.5, 15, 2], 'en', { split: '' });
    m.box('cable_duct', [2, 31.6, 4], [14, 32, 14], 'en', { split: '' });
    // three knife switches: handle up = on
    for (let i = 0; i < 3; i++) {
      const x = 3.4 + i * 4.6, on = state !== 'off';
      m.box(`switch_base_${i}`, [x - 1.4, 5, 1.2], [x + 1.4, 11, 1.6], 'soot', { split: '' });
      m.box(`switch_handle_${i}`, [x - 0.4, on ? 8 : 4.6, 0], [x + 0.4, on ? 12 : 8.6, 1.2], 'red', { split: '' });
      lamp(m, `lamp_${i}`, x, 13.4, state === 'overload' ? 'red' : 'green', state !== 'off');
    }
    for (const y of [2, 26]) m.box(`hinge_${y}`, [0, y, 1.2], [0.5, y + 1.4, 1.8], 'st', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- disconnector
  function disconnector(earthed) {
    const m = mk('disconnector/galvanised');
    m.box('frame', [-15, 0, 6], [31, 2, 10], 'gal', { split: 'x' });
    m.box('frame_lip', [-15, 2, 6], [31, 2.4, 6.6], 'gal', { split: 'x' });
    for (const x of [-10, 26]) {
      m.box(`post_base_${x}`, [x - 2, 2, 6], [x + 2, 3, 10], 'gal', { split: '' });
      insulator(m, `post_${x}`, x, 8, 3, 13, 2);
      m.box(`contact_${x}`, [x - 2, 17, 6.6], [x + 2, 19, 9.4], 'cu', { split: '' });
      m.box(`terminal_${x}`, [x + (x < 0 ? -4 : 2), 18.6, 7.4], [x + (x < 0 ? -2 : 4), 19.4, 8.6], 'cu', { split: '' });
    }
    // manual lever drive below the hinge post, drive rod up to it
    m.box('drive', [-14, 0, 0.6], [-9, 7, 4], 'gal', { split: '' });
    m.box('drive_lever', [-12, 7, 1.6], [-11, 11, 2.6], 'red', { split: '' });
    m.box('drive_rod', [-11, 2, 10.4], [-10, 14, 11.4], 'gal', { split: '' });
    // earthing blade at the fixed contact: down along the frame when off, up against the contact when earthed
    if (earthed) m.box('earth_blade', [24.6, 3, 10.4], [25.6, 18, 11.2], 'red', { split: '' });
    else m.box('earth_blade', [25.6, 2.4, 10.4], [31, 3.2, 11.2], 'red', { split: '' });
    m.box('earth_lead', [28, 0, 10.4], [28.8, 2.4, 11.2], 'cu', { split: '' });
    // tag board on a bracket, where the permit poster hangs
    m.box('tag_bracket', [7.6, 2, 0.8], [8.4, 3, 6], 'gal', { split: '' });
    m.box('tag_board', [4.6, 2.4, 0.2], [11.4, 7.6, 0.8], 'gal', { split: '' });
    return m;
  }

  // Blade partial: copper twin blade from the hinge contact on the left post to the fixed contact on the right.
  function blade() {
    const m = mk('disconnector/copper');
    m.box('hinge', [-12, 17, 6.6], [-8, 19.6, 9.4], 'cu', { split: '' });
    for (const z of [7.1, 8.3]) m.box(`blade_${z}`, [-10, 17.6, z], [26.4, 18.6, z + 0.6], 'cu', { split: 'x' });
    m.box('blade_tie', [12, 17.4, 7.1], [13, 18.8, 8.9], 'st', { split: '' });
    m.box('blade_tip', [25, 17.4, 7], [27, 18.8, 9], 'cu', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- distribution transformer
  function transformer() {
    // TM-630/6 at real size, 2 x 2 x 1 (x 0..32, y 0..32, z 0..16): tank 1.5 x 1.2 x 0.5 m on wheeled skids,
    // tubular radiators on both long sides, cover with three HV bushings (top cell) and four LV bushings, the
    // conservator on brackets with its oil gauge and the Buchholz pipe, off-circuit tap changer handle.
    const m = mk('distribution_transformer/enamel');
    for (const z of [2, 12]) m.box(`skid_${z}`, [3, 1.4, z], [29, 3, z + 2], 'ci', { split: 'x' });
    for (const x of [5, 27]) for (const z of [2, 12]) m.box(`wheel_${x}_${z}`, [x - 1.4, 0, z + 0.2], [x + 1.4, 2.8, z + 1.8], 'soot', { split: '' });
    m.box('tank', [4, 3, 4], [28, 20, 12], 'tx', { split: 'x' });
    for (const [n, z0, z1] of [['n', 0.6, 4], ['s', 12, 15.4]]) {
      m.box(`header_top_${n}`, [5, 17, z0 + 0.6], [27, 18.4, z1 - 0.6], 'tx', { split: 'x' });
      m.box(`header_bot_${n}`, [5, 4.6, z0 + 0.6], [27, 6, z1 - 0.6], 'tx', { split: 'x' });
      for (let x = 5.6; x < 27; x += 2.2) m.box(`tube_${n}_${x.toFixed(1)}`, [x, 6, z0], [x + 1.2, 17, z1], 'fin', { split: '' });
    }
    m.box('cover', [3.4, 20, 3.4], [28.6, 21, 12.6], 'tx', { split: 'x' });
    for (const [i, x] of [[0, 9], [1, 16], [2, 23]]) insulator(m, `hv_${i}`, x, 7, 21, 8, 1.4);
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 5;
      m.prismY(`lv_${i}`, [x, 10.6], 0.8, 21, 25, 'por');
      m.box(`lv_stud_${i}`, [x - 0.3, 25, 10.3], [x + 0.3, 26.2, 10.9], 'cu', { split: '' });
    }
    // conservator on two brackets over the east end, Buchholz pipe down to the cover, oil gauge on its end
    for (const x of [22, 28]) m.box(`cons_bracket_${x}`, [x, 21, 13], [x + 0.8, 26, 14], 'tx', { split: '' });
    m.prism('conservator', 'x', [27.6, 13.4], 2.4, 20, 31, 'tx', { split: '', ends: ['east', 'west'] });
    m.box('buchholz_pipe', [21, 21, 12.6], [22.4, 26, 14], 'tx', { split: '' });
    m.box('buchholz', [20.6, 23, 12.2], [22.8, 25, 14.4], 'ci', { split: '' });
    m.plate('oil_gauge', [31, 26.4, 12.4], [31.2, 28.6, 14.4], 'tx', 'east', 'material/gauge_dial', { hide: ['west'] });
    m.box('tap_handle', [5, 21, 9], [6.4, 23, 10.4], 'red', { split: '' });
    for (const x of [3.4, 27.6]) m.box(`lug_${x}`, [x, 19.6, 7.4], [x + 1, 22, 8.6], 'st', { split: '' });
    m.box('nameplate', [6, 12, 3.6], [11, 15.4, 4], 'br', { split: '' });
    m.box('drain_valve', [26, 3.4, 3.4], [27.4, 4.8, 4], 'ci', { split: '' });
    m.box('earth_bolt', [4.6, 3.4, 3.4], [5.6, 4.4, 4], 'cu', { split: '' });
    m.plate('thermometer', [12, 21, 10.6], [13.4, 22.6, 10.8], 'tx', 'north', 'material/gauge_dial', { hide: ['south'] });
    return m;
  }

  const BUILDS = {
    switchgear_cell: { model: () => cell('closed') },
    switchgear_cell_open: { model: () => cell('open') },
    switchgear_cell_racked_out: { model: () => cell('racked_out') },
    switchgear_cell_alarm: { model: () => cell('alarm') },
    lv_switchboard: { model: () => lvBoard('on') },
    lv_switchboard_off: { model: () => lvBoard('off') },
    lv_switchboard_overload: { model: () => lvBoard('overload') },
    disconnector: { model: () => disconnector(false) },
    disconnector_earthed: { model: () => disconnector(true) },
    'disconnector/blade': { model: blade, java: 'disconnector/partial/blade' },
    distribution_transformer: { model: transformer },
  };

  window.SWG = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'grid', id, BUILDS[id].java),
    preview(root) {
      return PCART.realize(root, cell('closed').merge(cell('racked_out'), 20, 0, 0, 'k_').merge(lvBoard('overload'), 40, 0, 0, 'l_')
        .merge(transformer(), 60, 0, 0, 't_').merge(disconnector(false), 20, 0, 40, 'd_').merge(blade(), 20, 0, 40, 'b_'), 'switchgear_preview');
    },
  };
})();
