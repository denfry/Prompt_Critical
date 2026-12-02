// EDC cracking furnace (one cell), hand-authored for Blockbench; replaces the tube_furnace_controller models it
// borrowed from the delayed coker. Dichloroethane cracks to vinyl chloride and HCl at 480-530 C in a coil hung in
// a box firebox heated by rows of radiant-wall burners (B. F. Goodrich and Hoechst furnaces fire the side walls,
// not the floor). The firebox sits on a steel frame; the convection section, where the feed preheats, is above it,
// with the stack on top. Feed and fuel come to the side faces, so the side walls carry the burner rows and their
// fuel gas manifolds; the coil outlet drops to the quench below the north-east corner. Load in Blockbench:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/chlor_alkali/edc_cracker.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); EDC.paint('<repo>')
//   EDC.build('<repo>', 'edc_cracker'); PCART.save('<repo>', 'chlor_alkali', 'edc_cracker')   — one model per call
// States: edc_cracker (cold), _lit (cracking: burner cups and peep glow), _coked (coil coked up: amber lamp).
// Points used by code (EdcCrackerBlockEntity.clientTick): stack top (8, 32, 8), peep door (8, 7, 1.4),
// burner rows x = 0.8 / 15.2, y 3..11, z 4..12.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, grain, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/edc_cracker';
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const T = {};

  // Relief painting at 4 px per model unit (PCART.relief). Local helpers, all wrapped so the tiles run on:
  // scatter = sites, blobs = wobbly patches (chips, flakes, stains) as a mask rising from 0 at the outline to 1 at the
  // centre, runs = streaks running down from a source (rust under a seam, soot down a lap), strongest at the top.
  function scatter(n, seed, W, rmin, rmax, place) {
    const r = rng(seed), out = [];
    for (let i = 0; i < n; i++) {
      const b = { x: r() * W, y: r() * W, rad: rmin + r() * (rmax - rmin), p: [r() * 6.28, r() * 6.28, r() * 6.28], u: r(), v: r() };
      if (place) place(b, r, i);
      out.push(b);
    }
    return out;
  }
  function blobs(W, list) {
    const M = new Float32Array(W * W);
    for (const b of list) {
      const ex = b.sx || 1, ey = b.sy || 1, R = Math.ceil(b.rad * 1.7 * Math.max(ex, ey)) + 1, bx = Math.floor(b.x), by = Math.floor(b.y);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const dx = bx + i + 0.5 - b.x, dy = by + j + 0.5 - b.y, a = Math.atan2(dy, dx);
        const w = 1 + 0.3 * Math.sin(2 * a + b.p[0]) + 0.2 * Math.sin(3 * a + b.p[1]) + 0.12 * Math.sin(5 * a + b.p[2]);
        const d = Math.hypot(dx / ex, dy / ey) / (b.rad * w);
        if (d < 1) { const k = wrap(by + j, W) * W + wrap(bx + i, W); M[k] = Math.max(M[k], 1 - d); }
      }
    }
    return M;
  }
  // Streaks running down from a source: they fade in over the first 3 px, widen as they fall (1.0 -> 2.5 px) and are
  // softened by a blur, so they read as stains (opacity stays below about 0.45) and not as drawn lines.
  function blur1(W, M) {
    const o = new Float32Array(W * W), K = [1, 2, 1];
    const t = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -1; i <= 1; i++) s += M[wrap(y, W) * W + wrap(x + i, W)] * K[i + 1]; t[y * W + x] = s / 4; }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let s = 0; for (let i = -1; i <= 1; i++) s += t[wrap(y + i, W) * W + x] * K[i + 1]; o[y * W + x] = s / 4; }
    return o;
  }
  function runs(W, list, seed) {
    const r = rng(seed), M = new Float32Array(W * W);
    for (const s of list) {
      let x = s.x;
      for (let t = 0; t < s.len; t++) {
        const f = 0.65 * (s.amt == null ? 1 : s.amt) * smooth(0, 3, t) * Math.pow(1 - t / s.len, 0.6), wd = Math.max(0.6, s.wid) * (1 + 1.5 * t / s.len);
        for (let i = Math.floor(x - wd - 1); i <= Math.ceil(x + wd + 1); i++) {
          const p = Math.max(0, 1 - Math.abs(i + 0.5 - x) / (wd + 0.5));
          if (p > 0) { const k = wrap(s.y + t, W) * W + wrap(i, W); M[k] = 1 - (1 - M[k]) * (1 - f * p); }
        }
        x += (r() - 0.5) * 0.6;
      }
    }
    return blur1(W, M);
  }
  // Paint chips: a shallow recess (-0.25) with a thin raised lip of paint round it; most show only primer, rust
  // shows only in the centre of the nRust largest. Sites vary in shape (sx, sy 0.6-1.8).
  function chipSites(n, seed, W, rmin, rmax, place) {
    return scatter(n, seed, W, rmin, rmax, (b, q, i) => { b.sx = 0.6 + q() * 1.2; b.sy = 0.6 + q() * 1.2; if (place) place(b, q, i); });
  }
  function chipLayers(W, list, nRust) {
    const C = blobs(W, list), big = list.slice().sort((a, b) => b.rad - a.rad).slice(0, nRust).map((b) => Object.assign({}, b, { rad: b.rad * 0.5 }));
    const core = blobs(W, big), lip = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = wrap(y, W) * W + wrap(x, W);
      if (C[k] === 0 && (C[wrap(y, W) * W + wrap(x + 1, W)] > 0 || C[wrap(y, W) * W + wrap(x - 1, W)] > 0 || C[wrap(y + 1, W) * W + wrap(x, W)] > 0 || C[wrap(y - 1, W) * W + wrap(x, W)] > 0)) lip[k] = 1;
    }
    return { C, core, lip, h: (k) => (C[k] > 0 ? -0.25 : 0) + lip[k] * 0.25 };
  }
  const chipColour = (c, L, k, primer) => {
    if (L.C[k] > 0) { c = primer; if (L.core[k] > 0) c = mix(primer, [112, 62, 38], Math.min(0.85, L.core[k] * 3)); }
    return c;
  };
  // lift the shadows of translucent materials (frost, salt) toward a pale tint
  function lift(im, lo) { for (let i = 0; i < im.d.length; i += 4) for (let c = 0; c < 3; c++) if (im.d[i + c] < lo[c]) im.d[i + c] = lo[c]; return im; }
  const near = (v, list, W) => { let best = 99; for (const s of list) { let d = v + 0.5 - s; d -= Math.round(d / W) * W; if (Math.abs(d) < Math.abs(best)) best = d; } return best; };
  function blit(im, sub, ox, oy) {
    for (let y = 0; y < sub.h; y++) for (let x = 0; x < sub.w; x++) {
      const i = (y * sub.w + x) * 4;
      put(im, ox + x, oy + y, [sub.d[i], sub.d[i + 1], sub.d[i + 2], sub.d[i + 3]]);
    }
  }

  // Firebox casing: welded steel panels in the blue-grey enamel of the chlor plant. Vertical butt welds at u 0 and
  // 32 (the firebox faces show rows 8-52, so the horizontal seam at the tile edge stays under the roof), each panel
  // drawn slightly hollow between its welds by the weld shrinkage. The casing runs warm, so the enamel has browned
  // in patches; water off the roof ledge and the chloride in the air weep rust from the top and down the welds.
  T.casing = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const VS = [0, 32], wave = fbm(602, W, W, [32, 16], [0.5, 0.25]), tone = fbm(603, W, W, [24, 8], [1, 0.5]);
    const heat = fbm(604, W, W, [28, 12], [1, 0.5]), rip = fbm(605, W, W, [3, 2], [0.8, 0.5]);
    // weeps under the roof ledge: 2-4 px wide, faded in, and a few merge into one broad weep
    const top = runs(W, scatter(9, 606, W, 0, 1, (b, q, i) => { if (i > 0 && i < 4) b.x = 20 + i * 2.2; }).map((b) => ({ x: b.x, y: 7, len: 10 + b.u * 26, wid: 1.4 + b.v * 0.8, amt: 0.55 })), 607);
    const seam = runs(W, scatter(5, 608, W, 0, 1, (b, q) => { b.x = VS[Math.floor(q() * 2)] + (q() < 0.5 ? -1.5 : 1.5); }).map((b) => ({ x: b.x, y: b.y, len: 8 + b.u * 14, wid: 0.7, amt: 0.6 })), 609);
    const chips = chipSites(3, 610, W, 1, 2.0), CL = chipLayers(W, chips, 1);
    const CR = runs(W, chips.slice(0, 1).map((b) => ({ x: b.x, y: b.y + b.rad * 0.5, len: 8 + b.u * 8, wid: 1.2, amt: 0.7 })), 611);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y), dv = near(x, VS, W), dh = near(y, [0], W);
      const px = ((x + 0.5) % 32) / 32, py = (y + 0.5) / 64;
      let h = wave(x, y) - 0.7 * Math.sin(Math.PI * px) * Math.sin(Math.PI * py);
      h += Math.max(0, 1 - (dv / 1.1) ** 2) * (0.8 + rip(4, y) * 0.6) + Math.max(0, 1 - (dh / 1.1) ** 2) * (0.8 + rip(x, 9) * 0.6);
      H.set(x, y, h + CL.h(i));
    }
    return bake(H, (x, y) => {
      const i = I(x, y), b = heat(x, y);
      let c = shade([98, 118, 130], 1 + tone(x, y) * 0.06);
      if (b > 0.15) c = mix(c, [112, 104, 96], Math.min(0.4, (b - 0.15) * 1.2));
      const R = Math.max(top[i], seam[i], CR[i]);
      if (R > 0) c = mix(c, R > 0.4 ? [116, 64, 40] : [134, 92, 66], Math.min(0.45, R * 0.9));
      return chipColour(c, CL, i, [128, 72, 52]);
    }, 0.6, { gloss: 0.1, cavity: 0.14 });
  };
  // Frame, roof, hood and stack: rolled sections in black primer. Where the primer went on thin the blue-grey mill
  // scale shows through, rust has come up in pinpoint blooms and run a little, dust lies on it, and the top rows (the
  // stack lip and the roof edge in world space) are blackened with flue soot.
  T.frame = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const streak = PCART.vnoise(rng(6120), W, 16, 4), thin = (x, y) => (streak(x, y / 4) - 0.5) * 1.3, wave = fbm(613, W, W, [32, 12], [0.5, 0.25]), dust = fbm(614, W, W, [10, 4], [1, 0.5]);
    // pinpoint rust blooms scattered one by one, each with a soft orange-brown halo; only two or three run
    const bloomSites = scatter(14, 615, W, 0.4, 0.8), B = blobs(W, bloomSites);
    const halo = blur1(W, blobs(W, bloomSites.map((b) => Object.assign({}, b, { rad: b.rad * 2.6 }))));
    const R = runs(W, bloomSites.slice(0, 3).map((b) => ({ x: b.x, y: b.y, len: 5 + b.v * 8, wid: 0.9, amt: 0.6 })), 616);
    const sootN = fbm(617, W, W, [8, 3], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      H.set(x, y, wave(x, y) + (thin(x, y) > 0.2 ? -0.15 : 0) + B[i] * 0.6 + R[i] * 0.2);
    }
    return bake(H, (x, y) => {
      const i = I(x, y), t = thin(x, y);
      let c = [46, 48, 50];
      if (t > 0.2) c = mix(c, [76, 84, 92], Math.min(0.3, (t - 0.2) * 0.9));
      if (dust(x, y) > 0.15) c = mix(c, [96, 90, 80], Math.min(0.25, (dust(x, y) - 0.15) * 0.7));
      if (halo[i] > 0.02) c = mix(c, [120, 70, 44], Math.min(0.3, halo[i] * 1.2));
      if (R[i] > 0) c = mix(c, [104, 58, 34], Math.min(0.45, R[i]));
      if (B[i] > 0) c = mix(c, B[i] > 0.4 ? [118, 62, 32] : [92, 54, 36], Math.min(1, B[i] * 2.5));
      const s = (1 - smooth(0, 9, y + sootN(x, y) * 10)) * 0.5;
      if (s > 0) c = mix(c, [22, 20, 20], s);
      return c;
    }, 0.6, { gloss: 0.1 });
  };
  // Convection section cladding: mill-finish aluminium sheets lapped over the insulation. Vertical laps at u 0 and
  // 32, the outer sheet's edge casting a thin shadow, and a horizontal lap at row 52 (world y 19) with the upper
  // sheet over the lower so rain runs off; self-tapping screws along the laps, some rusting; the sheets oil-can a
  // little between them, carry faint rolling lines and a dent or two, and soot from the stack has run down the laps.
  T.clad = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W), r = rng(621);
    const VL = [0, 32], HL = 52;
    const roll = vnoise(r, 64, 16, 2), wave = fbm(622, W, W, [32, 16], [0.9, 0.4]), tone = fbm(623, W, W, [24, 8], [1, 0.5]);
    const screws = [];
    for (const l of VL) for (let y = 3; y < W; y += 10) screws.push({ x: l - 1.6, y: y + (l ? 4 : 0), rust: r() < 0.3 });
    for (let x = 6; x < W; x += 11) screws.push({ x: x + (r() - 0.5) * 2, y: HL + 1.4, rust: r() < 0.3 });
    const SC = new Float32Array(W * W), SR = new Uint8Array(W * W), WR = new Float32Array(W * W);
    for (const s of screws) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
      const d = Math.hypot(Math.floor(s.x) + i + 0.5 - s.x, Math.floor(s.y) + j + 0.5 - s.y);
      const k = I(Math.floor(s.x) + i, Math.floor(s.y) + j);
      if (d < 0.8) { SC[k] = Math.max(SC[k], 1 - d / 0.8); SR[k] = s.rust ? 1 : 0; } else if (d < 1.6) WR[k] = 1;
    }
    const rustRuns = runs(W, screws.filter((s) => s.rust).map((s) => ({ x: s.x, y: s.y + 1, len: 5 + r() * 8, wid: 0.6, amt: 0.55 })), 624);
    const soot = runs(W, VL.map((l) => ({ x: l - 1, y: 0, len: 40, wid: 1.6, amt: 0.35 })).concat(scatter(6, 625, W, 0, 1).map((b) => ({ x: b.x, y: HL + 2, len: 10 + b.u * 18, wid: 1 + b.v * 1.5, amt: 0.3 }))), 626);
    // oil-canning: a broad soft change of the reflection, not a crisp dent
    const dents = blur1(W, blobs(W, [{ x: 18, y: 28, rad: 11, sx: 1.2, p: [1, 2, 3] }, { x: 49, y: 10, rad: 9, p: [3, 1, 2] }]));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y), dv = near(x, VL, W), dh = near(y, [HL], W);
      let h = wave(x, y) + (roll(x, y / 4) - 0.5) * 0.12 - smooth(0, 1, dents[i] * 1.5) * 0.2;
      if (dv < 0 && dv > -2) h += 0.6;
      if (dh < 0 && dh > -2.5) h += 0.5;
      H.set(x, y, h + SC[i] * 0.6);
    }
    return bake(H, (x, y) => {
      const i = I(x, y), dv = near(x, VL, W), dh = near(y, [HL], W);
      let c = shade([186, 188, 190], 1 + tone(x, y) * 0.05 + (roll(x, y / 4) - 0.5) * 0.06);
      if (dv >= 0 && dv < 1) c = shade(c, 0.72);
      if (dh >= 0 && dh < 1) c = shade(c, 0.74);
      if (soot[i] > 0) c = mix(c, [92, 90, 88], Math.min(0.4, soot[i] * 0.7));
      if (rustRuns[i] > 0) c = mix(c, [150, 104, 70], Math.min(0.5, rustRuns[i] * 0.7));
      if (WR[i] > 0 && !SC[i]) c = shade(c, 0.78);
      if (SC[i] > 0) c = SR[i] ? [132, 84, 52] : [150, 152, 150];
      return c;
    }, 0.6, { gloss: 0.25, cavity: 0.12 });
  };
  // Fuel gas manifolds by the burner rows, GOST 14202 yellow for gases. Radiant heat off the casing has browned the
  // paint and blistered it; burst blisters have flaked to the grey primer; soot from lighting-up and the odd
  // flashback has smudged it, and rust runs from the flaked spots.
  T.gas = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const tone = fbm(631, W, W, [24, 8], [1, 0.5]), wave = fbm(633, W, W, [32, 12], [0.5, 0.25]);
    // radiant heat comes from the casing side: browning is a gradient across the tile (hot at x 0), the blisters sit on that side
    const hot = (x) => 0.5 + 0.5 * Math.cos(2 * Math.PI * (x + 0.5) / W);
    const blis = scatter(10, 635, W, 0.6, 1.2, (b, q) => { b.x = (q() * 18 - 9 + W) % W; });
    const Bl = blobs(W, blis);
    const burst = chipSites(2, 637, W, 1.0, 1.6, (b, q) => { b.x = (q() * 14 - 7 + W) % W; }), CL = chipLayers(W, burst, 0);
    // soot from lighting-up: soft vertical smudges rising from below, wider at the bottom
    const smudge = blur1(W, blobs(W, scatter(5, 634, W, 2.5, 4, (b, q) => { b.y = 46 + q() * 16; b.sx = 0.55; b.sy = 2.6; })));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      H.set(x, y, wave(x, y) + Bl[i] * 0.3 + CL.h(i));
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([200, 162, 44], 1 + tone(x, y) * 0.05);
      c = mix(c, [174, 128, 52], 0.3 * hot(x));
      if (smudge[i] > 0.02) c = mix(c, [70, 62, 52], Math.min(0.2, smudge[i] * 0.6));
      if (Bl[i] > 0) c = mix(c, [188, 144, 46], 0.4 * Math.min(1, Bl[i] * 2));
      return chipColour(c, CL, i, [140, 136, 126]);
    }, 0.6, { gloss: 0.1 });
  };

  // Atlas (64 px; the rects stay in the 32 px units the model's UVs use, painted at twice the detail): burner cup
  // cold and lit, peep door cold and lit, lamps, nameplate.
  const A = { cup: [0, 0, 4, 4], cup_lit: [4, 0, 4, 4], peep: [8, 0, 6, 6], peep_lit: [14, 0, 6, 6],
    lamp_off: [20, 0, 2, 2], lamp_amber: [22, 0, 2, 2], lamp_green: [24, 0, 2, 2], plate: [0, 8, 12, 4] };
  // Burner front, 8 px: a cast square plate with four studs, the round air register, and the throat with the gas
  // tip in it. Cold the throat is black with soot; lit (glow_) it shows the flame and the hot refractory cup, white
  // at the tip, orange to red at the rim, and the register slots glow.
  function burner(lit) {
    const n = 8, H = field(n, n), r = rng(641);
    const pol = (x, y) => Math.hypot(x + 0.5 - 4, y + 0.5 - 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = pol(x, y), stud = (x === 0 || x === 7) && (y === 0 || y === 7);
      H.set(x, y, stud ? 1.2 : d < 2 ? -1 : d < 3.2 ? 0.7 : 0.2 + (r() - 0.5) * 0.2);
    }
    return bake(H, (x, y) => {
      const d = pol(x, y);
      if (d < 2) {
        if (!lit) return d < 0.8 ? [104, 100, 94] : [30, 26, 24];
        return mix([255, 240, 186], [236, 96, 30], smooth(0.3, 2, d));
      }
      if (d < 3.2) return lit ? mix([224, 120, 50], [150, 78, 44], smooth(2, 3.2, d)) : [46, 44, 42];
      // cold: plate sooted near the throat; lit: tinted orange by the glow
      return lit ? mix([120, 84, 64], [168, 100, 56], 1 - smooth(3.2, 5, d)) : mix([52, 52, 50], [38, 36, 34], 1 - smooth(3.2, 5, d));
    }, 0.6, { cavity: 0, emit: lit ? (x, y) => { const d = pol(x, y); return d < 2 ? mix([255, 240, 186], [236, 96, 30], smooth(0.3, 2, d)) : d < 3.2 ? mix([255, 190, 110], [226, 110, 44], smooth(2, 3.2, d)) : null; } : null });
  }
  // Peep door, 12 px: a cast-iron frame with its sand-cast skin, two hinge knuckles on the left, the latch on the
  // right and the round mica sight in the middle; soot has licked up the frame above the sight. Cold the mica is
  // dark with the window light in it; lit it shows the firebox glow with the radiant coil tubes dark across it.
  function peep(lit) {
    const n = 12, H = field(n, n), skin = fbm(642, n, n, [3, 1.5], [1, 0.6]);
    const d0 = (x, y) => Math.hypot(x + 0.5 - 6, y + 0.5 - 6.5);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = d0(x, y);
      let h = 0.6 + skin(x, y) * 0.3;
      if (x === 0 || y === 0 || x === n - 1 || y === n - 1) h = 0.2;
      if (d < 3.9) h = 1.1;
      if (d < 3) h = -0.6;
      if (x <= 1 && ((y >= 2 && y <= 3) || (y >= 8 && y <= 9))) h = 1.6;
      if (x >= 9 && x <= 10 && y >= 5 && y <= 7) h = 1.8;
      H.set(x, y, h);
    }
    const glow = (x, y) => {
      if (d0(x, y) >= 3) return null;
      if (x === 4 || x === 7) return [128, 40, 20];
      return mix([255, 220, 130], [246, 132, 44], smooth(0, 3, d0(x, y)));
    };
    return bake(H, (x, y) => {
      const d = d0(x, y);
      if (d < 3) return x + y === 8 && x < 6 ? [100, 96, 90] : [36, 32, 30];
      let c = d < 3.9 ? [88, 88, 84] : [70, 70, 66];
      if (x <= 1 && ((y >= 2 && y <= 3) || (y >= 8 && y <= 9))) c = [88, 86, 80];
      if (x >= 9 && x <= 10 && y >= 5 && y <= 7) c = [96, 94, 88];
      const soot = Math.max(0, 1 - Math.hypot((x + 0.5 - 6) / 2.6, (y + 0.5 - 2) / 2.6));
      if (soot > 0 && y < 4) c = mix(c, [28, 26, 24], Math.min(0.55, soot * 1.2));
      if (lit && d < 4.5) c = mix(c, [190, 90, 40], 0.25 * (1 - smooth(3, 4.5, d)));
      return c;
    }, 0.6, { cavity: 0, emit: lit ? glow : null });
  }
  function lamp(n, on, rim, mid, core) {
    const im = img(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      let c = d > 0.95 ? (on ? mix(mix(core, mid, 0.6), [40, 42, 40], 0.5) : [40, 42, 40]) : on ? (d < 0.5 ? core : mix(core, mid, smooth(0.5, 0.95, d))) : mix(mid, rim, smooth(0.2, 0.95, d));
      if (d <= 0.95 && on && d > 0.7) c = mix(c, rim, 0.6);
      if (!on && d <= 0.95 && x < n / 2 && y < n / 2 && x + y === Math.floor(n / 2) - 1) c = mix(c, [200, 196, 186], 0.5);
      put(im, x, y, c);
    }
    return im;
  }
  // Engraved nameplate: anodised aluminium, a rivet in each corner, a title row and a row of small text, black-filled,
  // the rolled edge lit at the top left, grime settled along the bottom.
  function nameplate(w, h, seed) {
    const r = rng(seed), H = field(w, h), ink = new Uint8Array(w * h);
    const glyphs = [[1, 1, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 1, 1], [1, 1, 1, 1], [1, 0, 1, 0], [1, 1, 0, 0]];
    for (let x = 4; x + 2 <= w - 4; x += 3) { if (r() < 0.12) continue; const g = glyphs[Math.floor(r() * glyphs.length)]; g.forEach((on, k) => { if (on) ink[(2 + (k >> 1)) * w + x + (k & 1)] = 1; }); }
    for (let x = 4, y = h - 3; x < w - 4;) { const n = 2 + Math.floor(r() * 4); for (let k = 0; k < n && x < w - 4; k++, x++) ink[y * w + x] = 1; x++; }
    const rv = [[1.5, 1.5], [w - 1.5, 1.5], [1.5, h - 1.5], [w - 1.5, h - 1.5]];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let v = ink[y * w + x] ? -0.5 : 0;
      for (const [cx, cy] of rv) { const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy); if (d < 1.2) v = Math.max(v, 1.2 * (1 - d / 1.2) + 0.3); }
      H.set(x, y, v);
    }
    const im = bake(H, (x, y) => (ink[y * w + x] ? [36, 38, 40] : mix([150, 152, 148], [124, 122, 114], smooth(h - 3, h, y + 0.5))), 0.8, { cavity: 0 });
    for (let x = 0; x < w; x++) { put(im, x, 0, [174, 176, 172]); put(im, x, h - 1, [92, 92, 88]); }
    for (let y = 1; y < h - 1; y++) { put(im, 0, y, [166, 168, 164]); put(im, w - 1, y, [96, 96, 92]); }
    return im;
  }
  T.parts = () => {
    const im = img(64, 64);
    blit(im, burner(false), 0, 0);
    blit(im, burner(true), 8, 0);
    blit(im, peep(false), 16, 0);
    blit(im, peep(true), 28, 0);
    blit(im, lamp(4, false, [40, 34, 28], [70, 60, 48], null), 40, 0);
    blit(im, lamp(4, true, [230, 140, 30], [255, 180, 50], [255, 236, 170]), 44, 0);
    blit(im, lamp(4, true, [60, 210, 84], [100, 240, 120], [214, 255, 214]), 48, 0);
    blit(im, nameplate(24, 8, 643), 0, 16);
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    casing: { tex: 'edc_cracker/casing', P: 16 }, frame: { tex: 'edc_cracker/frame', P: 16 },
    clad: { tex: 'edc_cracker/clad', P: 16 }, gas: { tex: 'edc_cracker/gas', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'edc_cracker/parts', size: 32, rects: A } }),
    { particle: 'edc_cracker/casing' });

  const TAN16 = Math.tan(Math.PI / 16);
  function cylY(m, name, c, r, y0, y1, mat) {
    const h = r * TAN16, w = 2 * h, tex = m.mat[mat].tex, cuts = [y0];
    for (let y = Math.floor(y0 / 16) * 16 + 16; y < y1; y += 16) cuts.push(y);
    cuts.push(y1);
    let facet = 0, n = 0;
    for (let s = 0; s + 1 < cuts.length; s++) {
      const a = cuts[s], b = cuts[s + 1], base = Math.floor(a / 16) * 16;
      [[true, 0], [true, 22.5], [true, 45], [true, -22.5], [true, -45], [false, 0], [false, 22.5], [false, -22.5]].forEach(([wide, ang]) => {
        const f = wide ? [c[0] - r, a, c[1] - h] : [c[0] - h, a, c[1] - r];
        const t = wide ? [c[0] + r, b, c[1] + h] : [c[0] + h, b, c[1] + r];
        const sides = wide ? ['east', 'west'] : ['north', 'south'];
        const face = {}, hide = [];
        for (const d of DIRS) {
          if (sides.includes(d)) {
            const u0 = ((facet++ * 0.6180339) % 1) * (16 - w);
            face[d] = { tex, uv: [u0, 16 - (b - base), u0 + w, 16 - (a - base)] };
          } else hide.push(d);
        }
        m.els.push({ name: `${name}_${n++}`, from: f, to: t, mat, hide, face,
          rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
      });
    }
  }

  function cracker(state) {
    const m = mk(), lit = state === 'lit';
    for (const [x, z] of [[1.5, 2.5], [13.5, 2.5], [1.5, 12.5], [13.5, 12.5]]) m.box(`leg_${x}_${z}`, [x - 1, 0, z - 1], [x + 1, 2, z + 1], 'frame', { split: '' });
    m.box('floor_beam', [0.5, 2, 1.5], [15.5, 3, 14.5], 'frame');
    // firebox with burner rows on both side walls and their fuel manifolds
    m.box('firebox', [1.5, 3, 2], [14.5, 14, 14], 'casing');
    for (const [s, x, dir] of [['w', 1.5, 'west'], ['e', 14.5, 'east']]) {
      const out = s === 'w' ? -0.4 : 0.4;
      for (const y of [4.5, 8.5, 12]) for (const z of [4, 8, 12]) {
        m.decal(lit ? `glow_cup_${s}_${y}_${z}` : `cup_${s}_${y}_${z}`, [Math.min(x, x + out), y - 1, z - 1], [Math.max(x, x + out), y + 1, z + 1],
          'frame', dir, lit ? 'p.cup_lit' : 'p.cup', { hide: [s === 'w' ? 'east' : 'west'] });
      }
      const mx = s === 'w' ? 0.4 : 15.6;
      m.box(`manifold_${s}`, [mx - 0.4, 3, 2.6], [mx + 0.4, 13.4, 3.4], 'gas', { split: '' });
      for (const y of [4.5, 8.5, 12]) m.box(`manifold_row_${s}_${y}`, [mx - 0.35, y + 1.1, 3.4], [mx + 0.35, y + 1.7, 13], 'gas', { split: '' });
    }
    for (const z of [2, 14]) for (const y of [3, 13.4]) m.box(`buck_${z}_${y}`, [1, y, z - 0.3], [15, y + 0.6, z + 0.3], 'frame', { split: '' });
    m.decal(lit ? 'glow_peep' : 'peep', [6.5, 5.5, 1.4], [9.5, 8.5, 2], 'frame', 'north', lit ? 'p.peep_lit' : 'p.peep', { hide: ['south'] });
    m.decal('nameplate', [3, 10.5, 1.7], [9, 12.5, 2], 'casing', 'north', 'p.plate', { hide: ['south'] });
    m.decal(state === 'coked' ? 'glow_lamp_coke' : 'lamp_coke', [11, 10.5, 1.6], [12, 11.5, 2], 'frame', 'north',
      state === 'coked' ? 'p.lamp_amber' : 'p.lamp_off', { hide: ['south'] });
    m.decal(lit ? 'glow_lamp_run' : 'lamp_run', [12.6, 10.5, 1.6], [13.6, 11.5, 2], 'frame', 'north',
      lit ? 'p.lamp_green' : 'p.lamp_off', { hide: ['south'] });
    // coil outlet to the quench, dropping past the north-east leg
    m.box('outlet', [12, 12.5, 0.6], [13.2, 13.7, 2], 'clad', { split: '' });
    m.box('outlet_drop', [12, 0, 0.6], [13.2, 12.5, 1.8], 'clad', { split: '' });
    // convection section with its feed crossover, hood and the stack
    m.box('roof', [1, 14, 1.5], [15, 15, 14.5], 'frame');
    m.box('convection', [3.5, 15, 3.5], [12.5, 22, 12.5], 'clad');
    m.box('crossover', [12.5, 17, 6.8], [14.4, 18.4, 9.2], 'clad', { split: '' });
    m.box('crossover_down', [13, 14, 7.2], [14.4, 17, 8.8], 'clad', { split: '' });
    m.box('hood', [5, 22, 5], [11, 24, 11], 'frame');
    cylY(m, 'stack', [8, 8], 1.8, 24, 32, 'frame');
    m.box('stack_lip', [6, 31.3, 6], [10, 32, 10], 'frame', { split: '' });
    m.box('damper_rod', [9.8, 26, 7.7], [11.5, 26.6, 8.3], 'frame', { split: '' });
    return m;
  }

  const BUILDS = {
    edc_cracker: { model: () => cracker('cold') },
    edc_cracker_lit: { model: () => cracker('lit') },
    edc_cracker_coked: { model: () => cracker('coked') },
  };
  window.EDC = { paint, BUILDS, ids: Object.keys(BUILDS), build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
  window.EDC.exportAll = (root, ids) => {
    const out = {};
    for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'chlor_alkali', id, BUILDS[id].java); }
    return out;
  };
})();
