// M9 chemicals, polymers, solar and storage equipment not yet in the mod, hand-authored. Replaces the
// spec_petrochem.py / spec_grid2.py / spec_metallurgy2.py placeholders of the chlor-alkali end plate,
// chlorination reactor, HCl synthesis furnace, tar still, VFD, fermentation vat, pyrolysis quench tower, quench
// exchanger, convection section, high-pressure autoclave and agitator, hot press and platen, hypercompressor and
// its crankshaft and plunger, loop reactor and its pump impeller, polymer stripper; draws the GDD 15 set without
// placeholders (ORC evaporator, pyranometer, PV panel, combiner box, inverters, tracker drive, battery rack).
// Run headless: node art/tools/pcart_headless.js <repo> petrochem/m9_chemicals.author.js M9C --paint
//
// Front to the north. Pivots as the placeholders: autoclave agitator about y through (8, 8); hot press platen in
// y at x/z 3..13; hypercompressor crankshaft about x through (y 6, z 8), plunger along z at x 7..9, y 5..7; loop
// pump impeller about x through (y -13, z 8); PV panel about x through (y 12, z 8) on the tracker; tracker torque
// tube about x through (y 12, z 8).
(function () {
  const { rng, img, put, get, add, mix, rect, grain } = PCART;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm9chem/', T = {};
  // ---- relief helpers (art restyle): painted or bare metal as a height field plus an albedo, lit from the top left.
  const { wrap, ramp, smooth, cells, fbm, field, bake, shade, lumps } = PCART.relief;
  const vn = PCART.vnoise, clamp01 = (v) => Math.max(0, Math.min(1, v));
  const wd = (d, n) => d - n * Math.round(d / n);
  // Value noise stretched sx along x and sy along y (marks of rolling, drawing, brushing); wraps on W.
  const stretch = (seed, W, sx, sy, g) => { const n = vn(rng(seed), Math.max(1, W / sx), Math.max(1, W / sy), g); return (x, y) => n(x / sx, y / sy); };
  // A round boss (v > 0) or dent (v < 0) with a smooth profile on a field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a soft run that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Weld bead along a row (y0) or a column (x0): fish-scale ripples on the crown, a dark toe on both sides.
  function weld(F, D, W, at, amp, wid, horiz, ph) {
    const rip = fbm(ph || 7, W, W, [6, 3], [1, 0.5]);
    for (let t = 0; t < W; t++) for (let j = -Math.ceil(wid * 1.8); j <= Math.ceil(wid * 1.8); j++) {
      const q = j / wid, x = horiz ? t : at + j, y = horiz ? at + j : t;
      F.add(x, y, amp * (0.78 + 0.22 * Math.sin(t * 1.15 + rip(x, y) * 5)) * Math.exp(-q * q * 1.5));
      if (D && Math.abs(Math.abs(q) - 1.4) < 0.4) D.add(x, y, 0.35);
    }
  }
  // Raised round-head bolt or rivet with rust bleeding under it.
  function bolt(F, M, cx, cy, rad, h, rust, r) { dab(F, cx, cy, rad, h); if (M && r() < rust) smear(M, cx + 0.5, cy + rad * 0.6, 7 + r() * 9, rad * 0.8, 1.1, r); }
  // Metal sheet. o: W, seed, base, bare (colour showing where paint is knocked off), rust, k (relief strength),
  // roll (rolling marks), peel (orange peel), tone (mottling of the paint), gloss, cavity, hseams/vseams [at, amp, wid],
  // bolts [x, y], laps [y, step, spacing] (an overlapped sheet edge, sawtooth), chips (count), dents (count), extra(F, M, B, D, r, W).
  function metal(o) {
    const W = o.W, r = rng(o.seed), F = field(W, W), M = field(W, W), B = field(W, W), D = field(W, W);
    const roll = stretch(o.seed + 1, W, o.sx || 12, 1, 3), toneN = fbm(o.seed + 2, W, W, [W / 2, W / 4, W / 8], [1, 0.6, 0.35]);
    const fine = fbm(o.seed + 3, W, W, [3, 1.5], [1, 0.6]), wear = fbm(o.seed + 4, W, W, [10, 5], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (roll(x, y) - 0.5) * (o.roll == null ? 0.9 : o.roll) + fine(x, y) * (o.peel == null ? 0.12 : o.peel * 0.4));
    for (const [at, amp, wid] of o.hseams || []) weld(F, D, W, at, amp, wid, true, at + 3);
    for (const [at, amp, wid] of o.vseams || []) weld(F, D, W, at, amp, wid, false, at + 5);
    for (const [at, st, L] of o.laps || []) for (let t = 0; t < L; t++) for (let x = 0; x < W; x++) F.add(x, at + t, st * (1 - t / L) * (t === 0 ? 1.3 : 1));
    for (const [x, y] of o.bolts || []) bolt(F, M, x, y, o.boltR || 2.4, 1.6, o.boltRust == null ? 0.5 : o.boltRust, r);
    for (let i = 0; i < (o.dents || 0); i++) dab(F, r() * W, r() * W, 3 + r() * 5, -(0.4 + r() * 0.5));
    const chips = [];
    for (let i = 0; i < (o.chips || 0); i++) chips.push([r() * W, r() * W, 0.9 + r() * 1.5]);
    const jag = fbm(o.seed + 5, W, W, [6, 3, 1.5], [1, 0.6, 0.3]);
    for (const [cx, cy, s] of chips) {
      for (let y = Math.floor(cy - s * 2); y <= cy + s * 2; y++) for (let x = Math.floor(cx - s * 2); x <= cx + s * 2; x++) {
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.2) / s + jag(x, y) * 0.9;
        if (d < 1) { B.set(x, y, 2); F.add(x, y, -0.2); } else if (d < 1.5 && B.at(x, y) < 1) B.set(x, y, 1);
      }
      if (o.rust !== false && r() < 0.7) smear(M, cx, cy + s * 0.5, 6 + r() * 10, s * 0.8, 1.0, r);
    }
    if (o.extra) o.extra(F, M, B, D, r, W);
    const rustC = o.rust || [122, 66, 34], bare = o.bare || shade(o.base, 0.8), ta = o.tone == null ? 0.1 : o.tone;
    return bake(F, (x, y) => {
      let c = shade(o.base, 1 + toneN(x, y) * ta * 2 + (wear(x, y) - 0.0) * 0.04);
      const d = D.at(x, y); if (d > 0) c = shade(c, 1 - Math.min(0.3, d * 0.35));
      const b = B.at(x, y); if (b >= 2) c = mix(bare, shade(bare, 0.85), clamp01(wear(x, y) + 0.5)); else if (b >= 1) c = mix(c, shade(o.base, 0.55), 0.7);
      const m = clamp01(M.at(x, y)); if (m > 0.05) c = mix(c, rustC, Math.min(0.85, m * 0.9));
      return o.colour ? o.colour(c, x, y) : c;
    }, o.k == null ? 0.7 : o.k, { gloss: o.gloss, cavity: o.cavity });
  }

  // Nickel sheet lining (a 1 m tile): warm silver, planished with the faint dished marks of the hammer, rolling marks
  // along the sheet, a welded seam with a heat tint beside it, dull tarnish in the hollows, no paint to chip.
  T.nickel = () => metal({
    W: 64, seed: 38101, base: [192, 193, 186], k: 0.5, roll: 0.4, peel: 0.3, tone: 0.06, gloss: 0.35, dents: 8, chips: 0,
    hseams: [[40, 0.9, 2]], rust: false,
    colour: (c, x, y) => { const d = Math.abs(y - 40); return d < 5 ? mix(c, [182, 168, 140], (5 - d) / 9) : c; },
  });
  // Violet flame of hydrogen burning in chlorine: sheets of flame licking upward, a white-violet core and a deeper violet
  // edge. Emissive, kept bright.
  T.violet = () => {
    const W = 64, n = fbm(38102, W, W, [16, 8], [1, 0.6]), st = stretch(38103, W, 3, 14, 3), st2 = stretch(38104, W, 2, 7, 2);
    return bake(field(W, W), (x, y) => {
      const v = clamp01(st(x, y) * 0.8 + st2(x, y) * 0.35 + n(x, y) * 0.3 - 0.1 + 0.15);
      return mix([164, 96, 224], [238, 214, 255], v * v);
    }, 0, { emit: (x, y) => { const v = clamp01(st(x, y) * 0.8 + st2(x, y) * 0.35 + n(x, y) * 0.3 + 0.05); return mix([168, 100, 226], [240, 218, 255], v * v); } });
  };
  // Tar: viscous black-brown, a glossy skin that has sagged into slow folds and flow lines, with a few cooled crusts
  // and gas pits; the sheen sits on the folds.
  T.tar = () => {
    const W = 64, r = rng(38105), F = field(W, W), n = fbm(38106, W, W, [32, 16, 8], [1.4, 0.8, 0.4]), fl = stretch(38107, W, 10, 3, 3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, n(x, y) * 1.4 + (fl(x, y) - 0.5) * 1.2);
    for (let i = 0; i < 16; i++) dab(F, r() * W, r() * W, 1.2 + r() * 1.6, -0.8);
    return bake(F, (x, y) => mix([50, 33, 22], [78, 53, 36], clamp01(0.5 + n(x, y) * 0.8)), 0.8, { gloss: 0.7, cavity: 0.2 });
  };
  // Fermentation foam: a head of bubbles from 3 to 9 px, each a bright rim with a small highlight, the film darker and
  // more yellow in the gaps, a few big bubbles where small ones have merged.
  T.foam = () => {
    const W = 64, c = cells(W, W, 110, 38108), n = fbm(38109, W, W, [16, 8], [1, 0.6]), F = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = c(x, y); F.set(x, y, Math.min(p.gap * 0.45, 1.6) * (0.7 + p.site.v * 0.6)); }
    return bake(F, (x, y) => { const p = c(x, y); return mix([200, 182, 128], [236, 226, 188], clamp01(p.d / 5 + p.site.u * 0.3 + n(x, y) * 0.3)); }, 0.6, { gloss: 0.5, cavity: 0.1 });
  };
  // Beer wort surface: deep amber, almost glassy, with slow swells, a thin lace of fine bubbles drifting at the surface
  // and the odd lit patch where the swell catches light.
  T.beer = () => {
    const W = 64, r = rng(38110), F = field(W, W), sw = fbm(38111, W, W, [32, 16], [1, 0.6]), lace = fbm(38112, W, W, [6, 3], [1, 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, sw(x, y) * 1.1);
    for (let i = 0; i < 30; i++) dab(F, r() * W, r() * W, 0.8 + r() * 1.0, 0.8);
    return bake(F, (x, y) => mix([138, 98, 34], [166, 124, 50], clamp01(0.5 + sw(x, y) * 0.8 + lace(x, y) * 0.3)), 0.9, { gloss: 0.5 });
  };
  // Forged plate: dark steel from the press, dished hammer marks of the die, blue-black scale with bare grey where it
  // has flaked, a few folds along the flow of the metal.
  T.forging = () => {
    const W = 64, r = rng(38113), F = field(W, W), S = field(W, W), base = fbm(38114, W, W, [32, 16, 8], [1.1, 0.7, 0.4]), fine = fbm(38115, W, W, [3, 1.5], [1, 0.7]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, base(x, y) + fine(x, y) * 0.3);
    for (let i = 0; i < 22; i++) dab(F, r() * W, r() * W, 4 + r() * 7, -(0.5 + r() * 0.8));
    for (let i = 0; i < 12; i++) dab(S, r() * W, r() * W, 2 + r() * 4, 1);
    for (let i = 0; i < 5; i++) { const y0 = r() * W, x0 = r() * W, L = 10 + r() * 16; for (let t = 0; t < L; t++) { F.add(x0 + t, y0 + Math.sin(t * 0.4) * 0.8, -0.9); F.add(x0 + t, y0 + 1 + Math.sin(t * 0.4) * 0.8, 0.5); } }
    const sc = fbm(38116, W, W, [12, 6], [1, 0.6]);
    return bake(F, (x, y) => { let c = mix([64, 66, 66], [90, 92, 92], clamp01(0.5 + sc(x, y))); if (S.at(x, y) > 0.35) c = mix(c, [118, 118, 114], clamp01(S.at(x, y))); return c; }, 0.75, { gloss: 0.1, cavity: 0.18 });
  };
  // Photovoltaic module (a 1 m tile, 6 x 6 cells of 15.6 cm = 10.7 px): monocrystalline cells with chamfered corners, deep
  // blue under the anti-reflective coating with a lighter fringe, three silver busbars per cell, white backsheet in
  // the gaps, an anodised aluminium frame with a drip lip. soil dusts the glass, from the bottom edge up; snow lies
  // as drifts along the lower edge.
  const pvTex = (soil, snow, seed) => () => {
    const W = 64, N = 6, F = field(W, W), D = field(W, W), r = rng(seed), mott = fbm(seed + 1, W, W, [16, 8], [1, 0.6]), fine = fbm(seed + 2, W, W, [2, 1], [1, 0.6]);
    const cell = (x, y) => { const cw = (W - 6) / N, u = (x - 3) / cw, v = (y - 3) / cw; return { u, v, iu: Math.floor(u), iv: Math.floor(v), fu: u - Math.floor(u), fv: v - Math.floor(v) }; };
    const inFrame = (x, y) => x < 3 || y < 3 || x >= W - 3 || y >= W - 3;
    const info = (x, y) => { const c = cell(x, y), gap = c.fu < 0.05 || c.fu > 0.95 || c.fv < 0.05 || c.fv > 0.95, ch = Math.min(c.fu, 1 - c.fu) + Math.min(c.fv, 1 - c.fv) < 0.12; return { c, gap: gap || ch }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      if (inFrame(x, y)) { F.set(x, y, Math.min(x, y, W - 1 - x, W - 1 - y) === 2 ? -0.4 : 1.6 - Math.min(x, y, W - 1 - x, W - 1 - y) * 0.2); continue; }
      const { c, gap } = info(x, y); let h = -0.1 + fine(x, y) * 0.1;
      if (!gap && Math.abs(c.fu - 0.25) < 0.025 || !gap && Math.abs(c.fu - 0.5) < 0.025 || !gap && Math.abs(c.fu - 0.75) < 0.025) h += 0.35;
      F.set(x, y, h);
    }
    if (soil) for (let i = 0; i < soil * 12; i++) smear(D, 4 + r() * 56, 46 + r() * 14, 8 + r() * 16, 1.5 + r() * 2.5, 0.9, r);
    const dust = fbm(seed + 3, W, W, [8, 4], [1, 0.7]);
    return bake(F, (x, y) => {
      if (inFrame(x, y)) return mix([172, 176, 180], [196, 200, 204], clamp01(0.5 + mott(x, y)));
      const { c, gap } = info(x, y);
      let col;
      if (gap) col = [212, 214, 210];
      else {
        col = mix([22, 38, 84], [40, 62, 120], clamp01(0.5 + mott(x, y) * 0.8 + (c.iu + c.iv) % 2 * 0.1));
        if (Math.abs(c.fu - 0.25) < 0.018 || Math.abs(c.fu - 0.5) < 0.018 || Math.abs(c.fu - 0.75) < 0.018) col = [92, 106, 134];
      }
      const dd = clamp01(D.at(x, y) * 0.6 + (soil ? (0.1 + Math.max(0, dust(x, y)) * 0.1) * soil + (y > 52 ? 0.1 * soil : 0) : 0));
      if (dd > 0) col = mix(col, [140, 120, 94], Math.min(0.75, dd * (soil >= 3 ? 1.4 : 1)));
      if (snow) { const edge = 17 + Math.sin(x * 0.25) * 3 + Math.sin(x * 0.7) * 1.5 + (x === 0 ? 0 : 0); if (y > edge) { const s = 0.9 + 0.1 * Math.sin(x * 0.5 + y * 0.3); return [236 * s, 240 * s, 246 * s]; } }
      return col;
    }, 0.6, { gloss: 0.3, cavity: 0.1 });
  };
  T.pv = pvTex(0, false, 38200); T.pv_soiled = pvTex(2, false, 38210); T.pv_dirty = pvTex(3, false, 38220); T.pv_snow = pvTex(0, true, 38230);
  // Polymer housing: injection-moulded grey plastic, a satin skin with flow lines running from the gate, a sink mark over a
  // rib, a parting line and a few scuffs.
  T.plastic = () => {
    const W = 64, r = rng(38121), F = field(W, W), fl = stretch(38122, W, 14, 1, 3), n = fbm(38123, W, W, [32, 16], [1, 0.6]), fine = fbm(38124, W, W, [2, 1], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (fl(x, y) - 0.5) * 0.5 + n(x, y) * 0.4 + fine(x, y) * 0.35);
    for (let x = 0; x < W; x++) { F.add(x, 32, -0.9); F.add(x, 33, 0.35); }
    for (const [x, y] of [[16, 12], [48, 50]]) dab(F, x, y, 6, -0.6);
    for (let i = 0; i < 6; i++) { const x0 = r() * W, y0 = r() * W, a = r() * 3, L = 3 + r() * 5; for (let t = 0; t < L; t++) F.add(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, -0.5); }
    return bake(F, (x, y) => shade([170, 172, 168], 1 + n(x, y) * 0.12), 0.4, { gloss: 0.25 });
  };
  // Battery cells in a rack (a 1 m strip): four white polypropylene cell cases with moulded ribs and a dark gap, and under
  // the top band the terminal strip with bolted lugs.
  T.cells = () => {
    const W = 64, r = rng(38125), F = field(W, W), n = fbm(38126, W, W, [16, 8], [1, 0.6]), fine = fbm(38127, W, W, [2, 1], [1, 0.6]);
    const top = (y) => y < 12;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = (x % 16) / 16; let h = fine(x, y) * 0.25;
      if (top(y)) h += 0.6; else { h += 1.2 * Math.min(1, Math.min(x % 16, 15 - (x % 16)) / 2.5); if ((y - 12) % 14 < 2) h += 0.5; }
      F.set(x, y, h);
    }
    for (let c = 0; c < 4; c++) for (const dx of [4, 12]) { dab(F, c * 16 + dx, 6, 2.6, 1.0); dab(F, c * 16 + dx, 6, 1.0, -0.5); }
    return bake(F, (x, y) => {
      const gap = !top(y) && (x % 16 < 1.2 || x % 16 > 14.8);
      if (top(y)) return mix([54, 56, 60], [76, 78, 82], clamp01(0.5 + n(x, y)));
      return gap ? [32, 32, 34] : mix([204, 204, 196], [222, 222, 214], clamp01(0.5 + n(x, y)));
    }, 0.7, { gloss: 0.25 });
  };
  // Flame-pipe: gas yellow by GOST 14202, gloss enamel scorched toward the burner, a weld ring and rust runs.
  T.flame_pipe = () => metal({
    W: 64, seed: 38131, base: [220, 186, 40], bare: [128, 118, 100], k: 0.6, roll: 0.14, peel: 0.4, tone: 0.07, gloss: 0.3, chips: 3, rust: [128, 78, 40],
    hseams: [[16, 0.7, 1.8]],
    extra: (F, M, B, D, r, W) => { for (let i = 0; i < 6; i++) smear(D, r() * W, 18 + r() * 4, 8 + r() * 12, 1 + r(), 0.9, r); },
    colour: (c, x, y) => (y > 52 ? mix(c, [150, 110, 60], (y - 52) / 16) : c),
  });

  const MATX = {
    ni: { tex: D + 'nickel', P: 16 }, vio: { tex: D + 'violet', P: 16 }, tar: { tex: D + 'tar', P: 16 }, foam: { tex: D + 'foam', P: 16 },
    beer: { tex: D + 'beer', P: 16 }, forg: { tex: D + 'forging', P: 16 }, pv: { tex: D + 'pv', P: 16 }, pvs: { tex: D + 'pv_soiled', P: 16 },
    pvd: { tex: D + 'pv_dirty', P: 16 }, pvw: { tex: D + 'pv_snow', P: 16 }, pls: { tex: D + 'plastic', P: 16 }, cells: { tex: D + 'cells', P: 16 },
    ylw: { tex: D + 'flame_pipe', P: 16 }, gb: { tex: 'm8field/greyblue', P: 16 },
    riv: { tex: 'm3met/riveted', P: 16 }, finned: { tex: 'm8ref/finned', P: 8 }, refr: { tex: 'm8ref/refr', P: 16 }, gband: { tex: 'm8field/gasband', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);

  // ---------------------------------------------------------------- chlor-alkali and chemicals
  function endPlate() {
    const m = mk('material/steel');
    P(m, 'plate', [0, -16, 4], [16, 32, 12], 'st', { split: 'y' });
    for (const y of [-12, 0, 12, 24]) for (const x of [1, 13]) m.prism(`nut_${x}_${y}`, 'z', [x + 1, y + 1], 1.2, 2.6, 4, 'ci', { split: '', ends: ['north'] });
    for (const x of [3, 9]) P(m, 'lead' + x, [x, -6, 0], [x + 4, 28, 4], 'cu', { split: 'y' });
    for (const x of [3, 11]) FUTK.insulatorY(m, 'ins' + x, [x + 1, 14], 1.4, -15.4, 4, 'porc', { pitch: 1 });
    return m;
  }
  function chlorination() {
    const m = mk(D + 'nickel');
    for (const a of [45, 135, 225, 315]) m.postY('leg' + a, [8, 8], 5, a, 1.2, 0, 6, 'frame');
    vessel(m, 'shell', [8, 8], 5.6, 6, 24, 'ni', { bottom: true });
    m.box('cut', [5, 10, 2.3], [11, 20, 2.5], 'refr', { split: '' });
    P(m, 'cut_frame', [4.6, 9.6, 2.2], [11.4, 10, 2.6], 'ni'); P(m, 'cut_frame_t', [4.6, 20, 2.2], [11.4, 20.4, 2.6], 'ni');
    m.ringY('ring', [8, 8], 5.9, 0.4, 21, 22.4, 'gband');
    P(m, 'cl2_in', [12, 8, 7.4], [16, 9.2, 8.6], 'p_gas');
    P(m, 'out', [7.4, 26, 7.4], [8.6, 28.07, 8.6], 'p_acid');
    return m;
  }
  function hclFurnace(lit) {
    const m = mk('steelmaking/graphite');
    P(m, 'base', [2, -16, 2], [14, -13, 14], 'frame');
    m.cylY('body', [8, 8], 5.4, -13, 26, 'graph');
    for (const y of [-6, 6, 18]) m.ringY('band' + y, [8, 8], 5.8, 0.4, y, y + 1, 'st');
    m.cylY('top', [8, 8], 3, 26, 30, 'graph', { cap: 'steelmaking/graphite' });
    P(m, 'hcl_out', [7.4, 30, 7.4], [8.6, 31.93, 8.6], 'p_acid');
    P(m, 'peep', [6, -6, 2.2], [10, -2, 2.6], 'ci');
    P(m, lit ? 'glow_flame' : 'peep_glass', [6.6, -5.4, 2], [9.4, -2.6, 2.2], lit ? 'vio' : 'vdark');
    P(m, 'h2_in', [12, -12, 7.4], [16, -10.8, 8.6], 'p_gas'); P(m, 'cl2_in', [12, -10, 7.4], [16, -8.8, 8.6], 'gband');
    P(m, 'cw_in', [12, 0, 1.2], [13, 22, 2.2], 'p_water');
    return m;
  }
  function tarStill(running) {
    const m = mk('material/brick');
    P(m, 'furnace', [1, -16, 1], [15, -4, 15], 'brick');
    P(m, 'fire_door', [5, -14, 0.6], [11, -9, 1], 'ci');
    if (running) P(m, 'glow_fire', [6, -13, 0.4], [10, -10, 0.6], 'fglow');
    m.cylY('kettle', [8, 8], 6, -4, 4, 'st', { cap: 'material/steel' });
    m.cylY('column', [8, 8], 3.6, 4, 28, 'st', { cap: 'material/steel' });
    for (const y of [8, 14, 20]) m.ringY('tray' + y, [8, 8], 3.9, 0.3, y, y + 0.6, 'ci');
    P(m, 'vapour', [7.4, 28, 7.4], [8.6, 31.97, 8.6], 'tar'); P(m, 'vapour_run', [8.6, 30.6, 7.4], [16.03, 31.8, 8.6], 'tar');
    P(m, 'pitch_out', [13, -6, 7.4], [16.03, -4.8, 8.6], 'tar');
    P(m, 'feed', [11, 12, 7.4], [16.03, 13.2, 8.6], 'tar');
    P(m, 'chimney', [12, -4, 12], [14, 8, 14], 'brick');
    return m;
  }
  function vfd(state) {
    const m = mk('switchgear_cell/enamel');
    cabinet(m, 'cab', [1, 0, 0.4], [15, 32, 15], 'en', { plate: true });
    m.box('disp', [3, 22, 0], [9, 26, 0.2], 'en', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 10] } } });
    lamp(m, 'run', 11, 25, 0.2, 'l_g', state !== 'off', 0.6);
    lamp(m, 'fault', 13, 25, 0.2, 'l_r', state === 'fault', 0.6);
    for (const y of [3, 13]) m.box('vent' + y, [3, y, 0], [13, y + 6, 0.2], 'en', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 16, 10] } } });
    P(m, 'roof_fan', [4, 32, 4], [12, 32.01, 12], 'dk', { hide: ['down'] });
    return m;
  }
  function fermenter(fermenting) {
    const m = mk('m3met/riveted');
    m.cylY('vat', [16, 16], 15, 0, 26, 'riv');
    m.ringY('rim', [16, 16], 15.4, 0.8, 25, 26.4, 'st');
    for (const y of [6, 16]) m.ringY('hoop' + y, [16, 16], 15.3, 0.4, y, y + 1, 'st');
    m.cylY('liquid', [16, 16], 14.2, 20, 22, fermenting ? 'foam' : 'beer', { cap: fermenting ? D + 'foam' : D + 'beer' });
    P(m, 'agit_bridge', [0, 26, 14.6], [32, 27.6, 17.4], 'frame');
    P(m, 'drain', [14.8, 1, -0.4], [17.2, 3.4, 1.4], 'p_liq');
    ladder(m, 'ladder', 28, 1, 0, 26, 'x');
    return m;
  }

  // ---------------------------------------------------------------- pyrolysis and furnaces
  function quenchTower() {
    const m = mk('material/steel');
    m.cylY('shell', [8, 8], 13, -16, 28, 'st');
    m.cylY('head', [8, 8], 10, 28, 31.97, 'st', { cap: 'material/steel' });
    for (const y of [-4, 8, 20]) {
      P(m, 'spray' + y, [21, y, 6], [31.95, y + 1.6, 9], 'p_water');
      m.ringY('platform_ring' + y, [8, 8], 14, 1.2, y - 1, y - 0.4, 'grat');
    }
    P(m, 'gas_in', [-15.95, -10, 4], [-5, -4, 12], 'st');
    P(m, 'water_out', [6, -16, -10], [10, -12, -5], 'p_water');
    ladder(m, 'ladder', 6.6, -6, -16, 28, 'x');
    return m;
  }
  function quenchExchanger() {
    const m = mk('material/steel');
    m.cylY('tube', [8, 8], 4.6, -15.99, 20, 'st');
    for (const y of [-12, 0, 12]) m.ringY('flange' + y, [8, 8], 5.4, 0.8, y, y + 1, 'ci');
    drum(m, 'drum', 'x', [26, 8], 3.6, 3.4, 12.6, 'st');
    P(m, 'riser', [7.4, 20, 7.4], [8.6, 22.4, 8.6], 'p_steam');
    P(m, 'steam_out', [7.4, 29.6, 7.4], [8.6, 31.97, 8.6], 'p_steam');
    P(m, 'steam_band', [7.2, 30.6, 7.2], [8.8, 31.2, 8.8], 'red');
    P(m, 'downcomer', [12.6, 4, 7.4], [16.03, 5.2, 8.6], 'p_steam');
    P(m, 'gas_out', [12, -10, 6], [16.03, -6, 10], 'st');
    return m;
  }
  function convection() {
    const m = mk('plant/furnace_casing');
    P(m, 'casing', [-16, -16, -12], [32, 32, 28], 'casing', { split: 'xyz' });
    P(m, 'cutaway', [-12, -12, -12.2], [28, 24, -12], 'finned', { hide: ['south'] });
    for (const x of [-16, 30]) P(m, 'buckstay' + x, [x, -16, -14], [x + 2, 32, -12], 'frame');
    for (const y of [-6, 6, 18]) P(m, 'header_' + y, [28, y, -14], [32, y + 2, 26], 'p_steam');
    P(m, 'sootblower', [-16, 0, -14], [-12, 2, 26], 'st');
    return m;
  }
  function orcEvap(head) {
    const m = mk(D + 'flame_pipe');
    if (!head) {
      m.prism('shell', 'z', [8, 8], 13, -16, 32, 'ylw', { split: 'z' });
      for (const z of [-12, 24]) P(m, 'saddle' + z, [-4, -16, z], [20, -6, z + 4], 'frame');
      P(m, 'vapour_out', [5, 20, 6], [11, 32, 10], 'ylw');
      P(m, 'band', [4.8, 26, 5.8], [11.2, 27, 10.2], 'red');
      P(m, 'brine_in', [-8, -14, 10], [-4, -8, 14], 'p_water');
    } else {
      m.prism('shell', 'z', [8, 8], 13, 8, 32, 'ylw', { split: 'z' });
      m.prism('channel', 'z', [8, 8], 12, -8, 8, 'ylw', { split: 'z' });
      m.prism('cover', 'z', [8, 8], 13.6, -12, -8, 'ylw', { split: '', ends: ['north'] });
      m.ring('flange', 'z', [8, 8], 13.6, 1.4, 7, 8, 'ci');
      for (const y of [-10, 26]) P(m, 'noz' + y, [5, y < 0 ? -16 : 20, -4], [11, y < 0 ? -4 : 32, 2], 'p_water');
    }
    return m;
  }

  // ---------------------------------------------------------------- polymers
  function autoclave() {
    const m = mk(D + 'forging');
    for (const [f, t] of [[[0, -16, 13], [16, 32, 14]], [[0, -16, 0], [1, 32, 13]], [[15, -16, 0], [16, 32, 13]]]) P(m, 'bunker', f, t, 'conc', { split: 'y' });
    P(m, 'skirt', [3, -16, 3], [13, -12, 13], 'frame');
    m.cylY('body', [8, 8], 5, -12, 22, 'forg');
    m.cylY('closure', [8, 8], 5.8, 22, 25, 'forg', { cap: D + 'forging' });
    for (const a of [0, 45, 90, 135, 180, 225, 270, 315]) m.postY('stud' + a, [8, 8], 5.4, a, 0.6, 24.6, 26, 'st');
    m.cylY('mag_drive', [8, 8], 2, 25, 28, 'forg', { cap: D + 'forging' });
    motor(m, 'motor', 'z', [8, 29.2], 1.2, 4, 12, 'blue', { feet: false });
    P(m, 'burst', [12, 24, 7], [14, 26, 9], 'red');
    P(m, 'burst_vent', [13, 26, 7.4], [14, 31.93, 8.6], 'st');
    return m;
  }
  function autoclaveAgitator() {
    const m = mk('material/steel');
    m.cylY('shaft', [8, 8], 0.6, -14.03, 28.03, 'st', { cap: 'material/steel', bottom: true });
    for (const y of [-12, 4]) for (const a of [0, 45]) P(m, `blade_${y}_${a}`, [4, y, 7.4], [12, y + 1, 8.6], 'st', { rot: a ? { axis: 'y', angle: a, origin: [8, 8, 8] } : undefined });
    return m;
  }
  function hotPress(hot) {
    const m = mk('electronics/ss');
    P(m, 'bed', [1, 0, 1], [15, 8, 15], 'frame');
    for (const [x, z] of [[2, 2], [12.6, 2], [2, 12.6], [12.6, 12.6]]) m.cylY(`col_${x}_${z}`, [x + 0.7, z + 0.7], 0.8, 8, 27, 'bright');
    P(m, 'lower_platen', [3, 8, 3], [13, 13, 13], 'ss');
    if (hot) P(m, 'glow_heater', [2.8, 9, 2.8], [13.2, 11, 13.2], 'fglow', { hide: ['up', 'down'] });
    P(m, 'crown', [1, 27, 1], [15, 31, 15], 'frame');
    m.cylY('cyl', [8, 8], 3, 26, 27, 'bright');
    P(m, 'panel', [12, 2, 0], [15, 7, 1], 'dk');
    lamp(m, 'heat', 13.5, 5.5, 0, 'l_a', hot, 0.5);
    return m;
  }
  function platen() { const m = mk('electronics/ss'); P(m, 'platen', [3, 14, 3], [13, 19, 13], 'ss'); m.cylY('ram', [8, 8], 2.4, 19, 26, 'bright', { cap: 'material/bright_steel' }); return m; }
  function hyper() {
    const m = mk('m3grid/tank');
    P(m, 'frame', [-16, 0, 4], [32, 10, 16], 'forg', { split: 'x' });
    for (const x of [4, 20]) {
      P(m, 'guard' + x, [x, 2, -0.03], [x + 8, 12, 4], 'yel');
      m.prism('cyl' + x, 'z', [x + 4, 6], 2.4, -0.03, 4, 'forg', { split: '', ends: ['north'] });
    }
    P(m, 'top', [-16, 10, 4], [32, 12, 16], 'forg');
    for (const x of [-12, 26]) P(m, 'lube' + x, [x, 12, 8], [x + 3, 15, 12], 'yel');
    return m;
  }
  function hyperCrank() { const m = mk('material/steel'); m.prism('shaft', 'x', [6, 8], 1.2, -15.95, 31.95, 'bright', { split: '', ends: ['west', 'east'] }); for (const x of [6, 22]) P(m, 'web' + x, [x, 3.5, 6.5], [x + 1.6, 8.5, 9.5], 'st'); return m; }
  function plunger() { const m = mk('material/bright_steel'); P(m, 'rod', [7, 5, -0.03], [9, 7, 6.03], 'bright'); return m; }
  function loopReactor(top) {
    const m = mk(D + 'flame_pipe');
    for (const x of [-12, 24]) {
      m.cylY('leg' + x, [x + 2, 8], 3, top ? -16 : -10, top ? 26 : 32, 'ylw');
      for (let y = top ? -12 : -6; y < (top ? 24 : 32); y += 10) m.ringY(`ring_${x}_${y}`, [x + 2, 8], 3.3, 0.4, y, y + 1, 'red');
    }
    if (top) m.prism('elbow', 'x', [26, 8], 3, -12, 28, 'ylw', { split: 'x', ends: [] });
    else {
      m.prism('elbow', 'x', [-13, 8], 3, -12, 28, 'ylw', { split: 'x' });
      m.prism('pump_case', 'x', [-12.4, 8], 3.4, 2, 14, 'ylw', { split: '' });
      motor(m, 'pump_motor', 'x', [-13, 8], 2.4, -12, -4, 'blue', { feet: false });
    }
    return m;
  }
  function loopImpeller() { const m = mk('material/steel'); m.prism('shaft', 'x', [-13, 8], 0.6, 1.97, 14.03, 'st', { split: '', ends: ['west', 'east'] }); for (const a of [0, 45, -45]) P(m, 'blade' + a, [7, -16, 7.6], [9, -10, 8.4], 'st', { rot: a ? { axis: 'x', angle: a, origin: [8, -13, 8] } : undefined }); P(m, 'blade90', [7, -13.4, 5], [9, -12.6, 11], 'st'); return m; }
  function stripper() {
    const m = mk('material/steel');
    for (const a of [45, 135, 225, 315]) m.postY('leg' + a, [7.25, 8], 5.4, a, 1, 0, 10, 'frame');
    m.cylY('cone', [7.25, 8], 3, 4, 8, 'st', { bottom: true });
    m.cylY('cone2', [7.25, 8], 5, 8, 11, 'st');
    m.cylY('body', [7.25, 8], 6, 11, 27, 'st', { cap: 'material/steel' });
    P(m, 'feed', [6.6, 27, 7.4], [8, 30.07, 8.6], 'st');
    P(m, 'steam', [-0.03, 14, 7.4], [1.4, 15.2, 8.6], 'p_steam');
    P(m, 'steam_ring', [0.4, 13.8, 7.2], [1, 15.4, 8.8], 'red');
    P(m, 'outlet', [6.6, 0, 7.4], [8, 4, 8.6], 'st');
    return m;
  }

  // ---------------------------------------------------------------- solar and storage (GDD 15)
  function pyranometer() {
    const m = mk('m6auto/white');
    P(m, 'post', [7.4, 0, 7.4], [8.6, 6, 8.6], 'galv');
    m.cylY('body', [8, 8], 3, 6, 8, 'wh', { cap: 'm6auto/white' });
    m.cylY('shield', [8, 8], 4, 7, 7.6, 'wh', { cap: 'm6auto/white' });
    m.cylY('dome', [8, 8], 1.6, 8, 9.4, 'glass', { cap: 'electronics/glass' });
    P(m, 'level', [10.4, 8, 7.4], [11.4, 8.4, 8.4], 'glass');
    return m;
  }
  // Fixed-mount panel on its rack at 22.5 degrees, south facing; the soiling and snow variants change the texture.
  function panelFixed(tex) {
    const m = mk(D + 'pv');
    for (const z of [2, 13]) P(m, 'leg' + z, [1, 0, z], [2, z < 8 ? 3 : 8, z + 1], 'galv'), P(m, 'leg_e' + z, [14, 0, z], [15, z < 8 ? 3 : 8, z + 1], 'galv');
    P(m, 'panel', [0, 4, 0], [16, 5, 16], 'alu', { rot: { axis: 'x', angle: 22.5, origin: [8, 5.5, 8] }, face: { up: { tex: D + tex, uv: [0, 0, 16, 16] } } });
    return m;
  }
  function panelTrackerBase() { const m = mk(D + 'pv'); P(m, 'post', [7, 0, 7], [9, 11, 9], 'galv'); P(m, 'bearing', [6.4, 10, 6.4], [9.6, 13, 9.6], 'ci'); return m; }
  function panelModule() { const m = mk(D + 'pv'); P(m, 'module', [0, 13, 0], [16, 14, 16], 'alu', { face: { up: { tex: D + 'pv', uv: [0, 0, 16, 16] } } }); P(m, 'clamp', [6.6, 12, 0], [9.4, 13, 16], 'galv'); return m; }
  function trackerDrive() {
    const m = mk('disconnector/galvanised');
    P(m, 'post', [6, 0, 6], [10, 9, 10], 'galv');
    P(m, 'gearbox', [5, 9, 4], [11, 15, 12], 'gb');
    motor(m, 'motor', 'z', [8, 16.4], 1.2, 9, 13, 'gb', { feet: false });
    P(m, 'ctrl', [11, 4, 6.6], [13, 8, 9.4], 'pls');
    return m;
  }
  function torqueTube() { const m = mk('disconnector/galvanised'); P(m, 'tube', [0, 11, 7], [16, 13, 9], 'galv'); return m; }
  function combiner() {
    const m = mk(D + 'plastic');
    P(m, 'box', [3, 3, 11], [13, 13, 16], 'pls');
    P(m, 'lid', [3.4, 3.4, 10.6], [12.6, 12.6, 11], 'pls');
    for (const x of [4.4, 6.6, 8.8, 11]) P(m, 'gland' + x, [x - 0.5, 1.6, 13], [x + 0.5, 3, 14], 'bk');
    for (const x of [4.4, 6.6, 8.8, 11]) P(m, 'cable' + x, [x - 0.3, 0, 13.2], [x + 0.3, 1.6, 13.8], 'bk');
    m.decal('hv', [6.4, 9, 10.5], [9.6, 11.6, 10.6], 'pls', 'north', 'parts.warning');
    return m;
  }
  function inverter(state, battery) {
    const m = mk('switchgear_cell/enamel');
    cabinet(m, 'cab', [1, 0, 1], [15, 30, 15], 'en', { plate: true });
    if (battery) P(m, 'stripe', [1, 27, 0.6], [15, 28.4, 0.8], 'p_air');
    P(m, (state === 'off' ? '' : 'glow_') + 'disp', [3, 20, 0.6], [10, 24, 0.8], state === 'fault' ? 'l_r' : state === 'off' ? 'vdark' : 'l_g');
    lamp(m, 'run', 12, 22, 0.8, state === 'forming' ? 'l_a' : 'l_g', state === 'running' || state === 'forming', 0.6);
    lamp(m, 'fault', 12, 19.6, 0.8, 'l_r', state === 'fault', 0.6);
    for (const y of [3, 11]) m.box('vent' + y, [3, y, 0.6], [13, y + 5, 0.8], 'en', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 16, 8] } } });
    return m;
  }
  function batteryRack(state) {
    const m = mk('material/steel');
    for (const [x, z] of [[1, 1], [14, 1], [1, 14], [14, 14]]) P(m, `post_${x}_${z}`, [x, 0, z], [x + 1, 30, z + 1], 'frame');
    for (const y of [0, 7.4, 14.8, 22.2]) {
      P(m, 'shelf' + y, [1, y, 1], [15, y + 0.8, 15], 'frame');
      for (let x = 2; x < 14; x += 3) P(m, `cell_${y}_${x}`, [x, y + 0.8, 3], [x + 2.6, y + 6.4, 13], 'cells');
      for (let x = 3.6; x < 12; x += 3) P(m, `link_${y}_${x}`, [x, y + 6.4, 6], [x + 2, y + 6.8, 7], 'cu');
    }
    P(m, 'top', [1, 29, 1], [15, 30, 15], 'frame');
    const mat = { charging: 'l_a', discharging: 'l_g', fault: 'l_r', idle: 'l_off' }[state];
    lamp(m, 'state', 8, 29.5, 0.6, mat, state !== 'idle', 0.5);
    return m;
  }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    chlor_alkali_end_plate: B(endPlate, 'chlor_alkali'), chlorination_reactor: B(chlorination, 'chlor_alkali'),
    hcl_synthesis_furnace: B(() => hclFurnace(false), 'chlor_alkali'), hcl_synthesis_furnace_lit: B(() => hclFurnace(true), 'chlor_alkali'),
    tar_still: B(() => tarStill(false), 'coke'), tar_still_running: B(() => tarStill(true), 'coke'),
    variable_frequency_drive: B(() => vfd('off'), 'electronics'), variable_frequency_drive_on: B(() => vfd('on'), 'electronics'),
    variable_frequency_drive_fault: B(() => vfd('fault'), 'electronics'),
    fermentation_vat: B(() => fermenter(false), 'petrochem'), fermentation_vat_fermenting: B(() => fermenter(true), 'petrochem'),
    pyrolysis_quench_tower: B(quenchTower, 'petrochem'), quench_exchanger: B(quenchExchanger, 'petrochem'), tube_furnace_convection: B(convection, 'petrochem'),
    orc_evaporator: B(() => orcEvap(false), 'geothermal'), orc_evaporator_head: B(() => orcEvap(true), 'geothermal'),
    high_pressure_autoclave: B(autoclave, 'polymers'), 'high_pressure_autoclave/agitator': B(autoclaveAgitator, 'polymers', 'high_pressure_autoclave/partial/agitator'),
    hot_press: B(() => hotPress(false), 'polymers'), hot_press_hot: B(() => hotPress(true), 'polymers'), 'hot_press/platen': B(platen, 'polymers', 'hot_press/partial/platen'),
    hyper_compressor: B(hyper, 'polymers'), 'hyper_compressor/crankshaft': B(hyperCrank, 'polymers', 'hyper_compressor/partial/crankshaft'),
    'hyper_compressor/plunger': B(plunger, 'polymers', 'hyper_compressor/partial/plunger'),
    loop_reactor: B(() => loopReactor(false), 'polymers'), loop_reactor_top: B(() => loopReactor(true), 'polymers'),
    'loop_reactor/impeller': B(loopImpeller, 'polymers', 'loop_reactor/partial/impeller'),
    polymer_stripper: B(stripper, 'polymers'),
    pyranometer: B(pyranometer, 'instruments'),
    solar_panel: B(() => panelFixed('pv'), 'solar'), solar_panel_soiled: B(() => panelFixed('pv_soiled'), 'solar'),
    solar_panel_dirty: B(() => panelFixed('pv_dirty'), 'solar'), solar_panel_snow: B(() => panelFixed('pv_snow'), 'solar'),
    solar_panel_tracker: B(panelTrackerBase, 'solar'), 'solar_panel/panel': B(panelModule, 'solar', 'solar_panel/partial/panel'),
    solar_tracker_drive: B(trackerDrive, 'solar'), 'solar_tracker_drive/torque_tube': B(torqueTube, 'solar', 'solar_tracker_drive/partial/torque_tube'),
    solar_combiner_box: B(combiner, 'solar'),
    solar_inverter: B(() => inverter('off', false), 'solar'), solar_inverter_running: B(() => inverter('running', false), 'solar'),
    solar_inverter_fault: B(() => inverter('fault', false), 'solar'),
    battery_inverter: B(() => inverter('off', true), 'storage'), battery_inverter_running: B(() => inverter('running', true), 'storage'),
    battery_inverter_forming: B(() => inverter('forming', true), 'storage'),
    grid_battery_rack: B(() => batteryRack('idle'), 'storage'), grid_battery_rack_charging: B(() => batteryRack('charging'), 'storage'),
    grid_battery_rack_discharging: B(() => batteryRack('discharging'), 'storage'), grid_battery_rack_fault: B(() => batteryRack('fault'), 'storage'),
  };
  window.M9C = FUTK.machine(BUILDS, paint);
})();
