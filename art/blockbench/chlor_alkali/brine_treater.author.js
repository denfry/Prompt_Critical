// Brine purification unit (3x2x3), hand-authored for Blockbench; replaces the borrowed water_clarifier model and
// its rake. Raw brine from the salt saturator takes caustic soda (Mg(OH)2) and soda ash, here made in place by
// flue-gas CO2 (CaCO3), and the precipitate settles in a round clarifier; the scraper rake turns slowly and pushes
// the mud to the centre cone, clear brine overflows the peripheral launder. It is a peripheral-drive clarifier: the half bridge turns
// with the rake under it, carried on the centre pier and driven by a wheeled carriage running on the wall top. Corners: the salt saturator with its
// hopper (north-west), the caustic dosing tank (north-east), the flue gas carbonation sparger line (south-west) and
// the clear brine pump (south-east). Load in Blockbench desktop after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/chlor_alkali/brine_treater.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); BRINE.paint('<repo>')
//   BRINE.build('<repo>', 'brine_treater'); PCART.save('<repo>', 'chlor_alkali', 'brine_treater')
//   BRINE.build('<repo>', 'rake'); PCART.save('<repo>', 'chlor_alkali', 'brine_treater/rake', 'brine_treater/partial/rake')
// Local x, z -16..32 (anchor in the middle), y 0..32. The rake partial (half bridge, carriage, skimmer, rake) turns
// about the vertical axis through (8, 8) (FoundryMachineRenderer SWEEP_Y in ChlorClient). Points used by code (BrineTreaterBlockEntity.clientTick):
// the launder lip at radius 14.6, y 16.6; bubbles over the carbonation sparger (0, 16.7, 19).
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, grain, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/brine_treater';
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const T = {};

  // Relief painting at 4 px per model unit (PCART.relief). Local helpers, all wrapped so the tiles run on:
  // scatter = sites, blobs = wobbly patches (chips, stains, crust) as a mask rising from 0 at the outline to 1 at the
  // centre, runs = streaks running down from a source (rust under a chip, salt under the lip), strongest at the top.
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
  const look = (M, W) => (x, y) => M[wrap(y, W) * W + wrap(x, W)];
  function blit(im, sub, ox, oy) {
    for (let y = 0; y < sub.h; y++) for (let x = 0; x < sub.w; x++) {
      const i = (y * sub.w + x) * 4;
      put(im, ox + x, oy + y, [sub.d[i], sub.d[i + 1], sub.d[i + 2], sub.d[i + 3]]);
    }
  }

  // A dribble of dried crust or run of soda: starts thin, widens and thickens as it falls and ends in a lumpy blob.
  function dribble(W, M, x, y, len, w0, w1, seed) {
    const r = rng(seed); let cx = x;
    for (let t = 0; t < len; t++) {
      const f = t / len, w = w0 + (w1 - w0) * f;
      for (let i = Math.floor(cx - w - 1); i <= Math.ceil(cx + w + 1); i++) {
        const p = Math.max(0, 1 - Math.abs(i + 0.5 - cx) / (w + 0.5)), k = wrap(y + t, W) * W + wrap(i, W);
        M[k] = Math.max(M[k], p * (0.5 + 0.5 * f));
      }
      cx += (r() - 0.5) * 0.5;
    }
    const ey = y + len, er = w1 * 1.0 + 0.3;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const dx = Math.floor(cx) + i + 0.5 - cx, dy = Math.floor(ey) + j + 0.5 - ey, d = Math.hypot(dx, dy * 1.1) / (er * (1 + 0.25 * Math.sin(3 * Math.atan2(dy, dx) + seed)));
      if (d < 1) { const k = wrap(Math.floor(ey) + j, W) * W + wrap(Math.floor(cx) + i, W); M[k] = Math.max(M[k], 1 - d * 0.6); }
    }
  }

  // Clarifier wall, 64 px for the 1 m tile: steel shell, rubber-lined inside, painted chlor-plant grey-blue outside.
  // Row 0 is world y 16 just under the launder lip (the lip itself takes rows 58-64), row 32 the girth weld between
  // the two plate courses, whose vertical butt welds are staggered and draw the plate in a little on both sides.
  // Brine splashing over the lip dries to a crust along it and to flat white streaks below; chloride gets in where
  // the paint cracked at the weld toe and at knocks low down, and rust runs from there; splash from the apron grimes
  // the foot.
  T.wall = () => {
    const W = 64, H = field(W, W), r = rng(801), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(802, W, W, [32, 16], [0.8, 0.35]), tone = fbm(803, W, W, [32, 12], [1, 0.5]), rip = fbm(804, W, W, [3, 2], [0.8, 0.5]);
    const VS = [21, 52];
    const dv = (x, y) => { let d = x + 0.5 - VS[y < 32 ? 0 : 1]; d -= Math.round(d / W) * W; return d; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dg = y + 0.5 - 32, v = dv(x, y);
      let h = wave(x, y) - 0.5 * Math.exp(-dg * dg / 30) - 0.35 * Math.exp(-v * v / 20);
      h += Math.max(0, 1 - (dg / 1.1) ** 2) * (0.7 + rip(x, 3) * 0.6);
      if (Math.abs(dg) > 1.1) h += Math.max(0, 1 - (v / 1) ** 2) * (0.6 + rip(9, y) * 0.6);
      H.set(x, y, h);
    }
    for (let i = 0; i < 12; i++) { const g = r() < 0.6; H.add(g ? r() * W : VS[0] + (r() - 0.5) * 7, g ? 32 + (r() - 0.5) * 8 : r() * 30, 0.5); }
    const chips = chipSites(4, 805, W, 1.1, 2.4, (b, q, i) => { b.y = i < 1 ? 8 + q() * 18 : 37 + q() * 17; });
    const toes = chipSites(2, 806, W, 0.7, 1.2, (b, q) => { b.y = 33.6 + q(); });
    const CL = chipLayers(W, chips.concat(toes), 2);
    for (let i = 0; i < W * W; i++) H.a[i] += CL.h(i);
    const R = runs(W, chips.slice(0, 2).map((b) => ({ x: b.x, y: b.y + b.rad * 0.6, len: 8 + b.u * 12, wid: 1.2, amt: 0.7 }))
      .concat(toes.map((b) => ({ x: b.x, y: 34.5, len: 10 + b.u * 14, wid: 1.4, amt: 0.8 }))), 807);
    const edge = fbm(808, W, W, [16, 6, 3], [4, 2, 1]), lumpy = fbm(809, W, W, [3, 1.5], [1, 0.6]);
    const B = new Float32Array(W * W);
    for (let x = 0; x < W; x++) {
      const e = 2.5 + edge(x, 0);
      for (let y = -4; y < e; y++) B[I(x, y)] = y < 0 ? 0.9 + (y + 4) * 0.02 : Math.min(1, 0.3 + (e - y) / 4);
    }
    const D = runs(W, scatter(17, 810, W, 0.4, 1.8).map((b) => ({ x: b.x, y: 1, len: 4 + Math.pow(b.u, 1.5) * 28, wid: b.rad, amt: 0.45 + b.v * 0.35 })), 811);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const i = I(x, y); H.add(x, y, B[i] * (0.9 + lumpy(x, y) * 0.9) + D[i] * 0.3); }
    const foot = fbm(812, W, W, [8, 4], [1, 0.6]);
    const low = (b, q) => { b.y = 58 - Math.pow(q(), 1.8) * 13; };
    // a few larger, faint splash marks with a ragged top edge instead of speckle
    const splash = blobs(W, scatter(4, 813, W, 3, 5, (b, q) => { b.y = 52 + q() * 6; b.sx = 1.8; b.sy = 0.7; }));
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([106, 122, 130], 1 + tone(x, y) * 0.07);
      if (R[i] > 0) c = mix(c, R[i] > 0.4 ? [112, 58, 34] : [138, 84, 50], Math.min(0.45, R[i] * 0.9));
      c = chipColour(c, CL, i, [124, 128, 128]);
      const g = smooth(44, 57, y) * (1 - smooth(57.5, 59, y));
      if (g > 0) c = mix(c, [82, 80, 72], g * Math.max(0, Math.min(0.55, 0.3 + foot(x, y) * 0.5)));
      if (splash[i] > 0) c = mix(c, [150, 148, 138], Math.min(0.2, splash[i] * 0.6));
      if (D[i] > 0) c = mix(c, [212, 214, 208], Math.min(0.75, D[i] * 0.9));
      const s = B[i];
      if (s > 0) {
        const crust = s > 0.55 ? mix([200, 202, 196], [230, 230, 224], smooth(0.55, 1, s)) : mix([160, 168, 170], [200, 202, 196], s / 0.55);
        c = mix(c, foot(x, y + 20) > 0.45 && s > 0.4 ? [204, 190, 160] : crust, Math.min(1, s * 1.6));
      }
      return c;
    }, 0.6, { cavity: 0.15 });
  };


  // Brine in the clarifier seen from above (fixed UV, 128 px across the circle). The disc is drawn by eight boxes
  // turned in 22.5 degree steps, each showing the texture turned with it, so everything large here depends on the
  // radius only: clear brine over the black rubber lining is dark teal at the rim, milky with Mg(OH)2 and CaCO3 floc
  // round the feed well, and scum and foam ride out to the launder and lie along the rim. The wind ripple and the
  // floc are fine enough not to show the turns.
  T.brine = () => {
    const W = 128, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const chop = fbm(814, W, W, [8, 4, 2], [0.5, 0.3, 0.14]), floc = fbm(816, W, W, [4, 2], [1, 0.7]), patch = fbm(817, W, W, [6, 3], [1, 0.6]);
    const foam = lumps(W, 900, 818, 0.9, 2.6, 0.8), along = vnoise(rng(815), 512, 1, 9);
    const dd = (x, y) => Math.hypot(x + 0.5 - 64, y + 0.5 - 64) / 64;
    const F = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = dd(x, y), f = d > 1 ? 1 : Math.max(0, Math.min(1, smooth(0.83, 0.96, d) * (0.7 + patch(x, y) * 0.9)));
      F[I(x, y)] = f > 0.3 ? f : 0;
      H.set(x, y, chop(x, y) * 0.8 + (F[I(x, y)] > 0 ? foam(x, y).h * 0.25 * F[I(x, y)] : 0));
    }
    return bake(H, (x, y) => {
      const d = dd(x, y), i = I(x, y);
      const t = Math.max(0, Math.min(1, 1.15 - d * 1.35 + (along(d * 256, 0) - 0.5) * 0.03 + (patch(x, y) - 0.0) * 0.1));
      let c = mix([66, 106, 118], [156, 152, 128], t * t * (3 - 2 * t));
      if (t > 0.25 && floc(x, y) > 0.25) c = mix(c, [178, 172, 148], Math.min(0.5, (floc(x, y) - 0.25) * 1.4) * t);
      if (F[i] > 0) {
        const p = foam(x, y), w = p.crev > 0.75 ? [150, 150, 138] : mix([196, 190, 170], [220, 216, 204], p.site.v);
        // drifting patches with open water between them
        c = mix(c, p.site.u < 0.12 ? [190, 176, 146] : w, Math.min(1, F[i] * 1.3) * smooth(0.15, 0.45, patch(x + 40, y + 17) + 0.3));
      }
      return c;
    }, 0.5, { gloss: 0.55, cavity: 0.1 });
  };


  // Concrete apron and plinths: a floated slab. The paste is worn off in the walkways and the aggregate shows, the
  // odd air pit, short shrinkage cracks that brine has wicked along and left a white fringe of salt, the broken tide
  // marks of spilt brine dried on the surface, and a faint rust stain where something steel stood.
  T.concrete = () => {
    const W = 64, H = field(W, W), r = rng(821), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const float = fbm(822, W, W, [32, 16, 8], [0.6, 0.4, 0.22]), sand = fbm(823, W, W, [3, 1.5], [0.25, 0.18]);
    const wear = fbm(824, W, W, [24, 12], [1, 0.5]), tone = fbm(825, W, W, [20, 7], [1, 0.5]), broken = fbm(829, W, W, [6, 3], [1, 0.5]);
    const stones = scatter(130, 826, W, 0.7, 1.7), ST = new Int16Array(W * W).fill(-1);
    stones.forEach((s, n) => {
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        const dx = Math.floor(s.x) + i + 0.5 - s.x, dy = Math.floor(s.y) + j + 0.5 - s.y;
        if (Math.hypot(dx, dy * (0.8 + s.v * 0.4)) < s.rad) ST[I(Math.floor(s.x) + i, Math.floor(s.y) + j)] = n;
      }
    });
    const pits = blobs(W, scatter(16, 827, W, 0.3, 0.6));
    const crack = new Float32Array(W * W);
    const walk = (x, y, a, len, depth) => {
      for (let t = 0; t < len; t++) {
        crack[I(x, y)] = Math.max(crack[I(x, y)], 1 - t / (len * 1.8));
        a += (r() - 0.5) * 0.45; x += Math.cos(a); y += Math.sin(a);
        if (depth < 1 && r() < 0.06) walk(x, y, a + (r() < 0.5 ? 0.9 : -0.9), len * 0.4, depth + 1);
      }
    };
    walk(38, 46, 2.2, 12, 0); walk(10, 14, 0.3, 6, 0);
    const tide = blobs(W, [{ x: 18, y: 46, rad: 9, sx: 1.3, p: [1, 2, 3] }, { x: 47, y: 24, rad: 6, p: [2, 0.5, 4] }]);
    const damp = blurOf(crack, W, 2), rust = blobs(W, [{ x: 55, y: 55, rad: 3.5, p: [1, 2, 3] }]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      let h = float(x, y) + sand(x, y);
      if (ST[i] >= 0) h += smooth(0.05, 0.3, wear(x, y)) * (0.5 + stones[ST[i]].u * 0.3);
      if (pits[i] > 0) h -= 0.4 * Math.min(1, pits[i] * 2);
      H.set(x, y, h - crack[i] * 0.3);
    }
    const STONE = [[132, 130, 126], [166, 156, 138], [104, 104, 106], [184, 182, 174], [144, 132, 122]];
    return bake(H, (x, y) => {
      const i = I(x, y), worn = wear(x, y) > 0.1;
      let c = shade([152, 150, 142], 1 + tone(x, y) * 0.07 + sand(x, y) * 0.12);
      if (ST[i] >= 0 && worn) c = mix(c, shade(STONE[Math.floor(stones[ST[i]].v * STONE.length)], 1 + (stones[ST[i]].u - 0.5) * 0.15), 0.8);
      if (rust[i] > 0) c = mix(c, [150, 108, 76], Math.min(0.35, rust[i] * 0.6));
      const s = tide[i];
      if (s > 0) c = s < 0.13 && broken(x, y) > -0.08 ? mix(c, [206, 206, 198], 0.3) : shade(c, 0.97);
      if (pits[i] > 0) c = shade(c, 0.75);
      if (crack[i] > 0.3) c = shade(c, 0.82 + (1 - crack[i]) * 0.1);
      else if (damp[i] > 0.1) c = mix(shade(c, 0.97), [206, 206, 198], smooth(0.1, 0.25, damp[i]) * 0.15);
      return c;
    }, 0.6, { cavity: 0.16 });
  };
  function blurOf(M, W, rad) {
    const f = field(W, W); f.a.set(M);
    const b = PCART.relief.blurred(f, rad);
    return Float32Array.from({ length: W * W }, (_, i) => b(i % W, Math.floor(i / W)));
  }


  // Bridge, drive, rake and motor steel: black epoxy over zinc primer. The epoxy has chalked grey in the sun, the
  // rake and tools have scratched it, knocks show the grey primer and rusting steel, and brine spray has dried on it
  // in white rings and a few short runs.
  T.steel = () => {
    const W = 64, H = field(W, W), r = rng(831), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(832, W, W, [32, 16], [0.6, 0.3]), chalk = fbm(833, W, W, [48, 24], [1, 0.5]);
    // zinc-primed black epoxy: three chips at most per tile, the primer showing, rust only in the biggest
    const chips = chipSites(3, 834, W, 1.0, 2.0), CL = chipLayers(W, chips, 1);
    const R = runs(W, chips.slice(0, 1).map((b) => ({ x: b.x, y: b.y + b.rad * 0.5, len: 8 + b.u * 8, wid: 1.2, amt: 0.7 })), 835);
    // brine spray dried to soft droplets, no outline
    const spray = blobs(W, scatter(9, 836, W, 0.6, 1.2));
    // scratches: short arcs from the rake's travel, all in about one direction, antialiased, primer grey at low opacity
    const S = new Float32Array(W * W);
    for (let k = 0; k < 6; k++) {
      let x = r() * W, y = r() * W, a = 0.35 + (r() - 0.5) * 0.3; const len = 4 + r() * 4, bend = (r() - 0.5) * 0.12;
      for (let t = 0; t < len; t++) {
        const fx = x - Math.floor(x), fy = y - Math.floor(y);
        for (const [dx, dy, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) S[I(x + dx, y + dy)] = Math.max(S[I(x + dx, y + dy)], w);
        a += bend; x += Math.cos(a); y += Math.sin(a);
      }
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      H.set(x, y, wave(x, y) + CL.h(i) - S[i] * 0.15);
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = mix([52, 55, 56], [68, 70, 70], Math.max(0, Math.min(0.18, 0.1 + chalk(x, y) * 0.5)));
      if (S[i] > 0) c = mix(c, [120, 122, 118], 0.4 * S[i]);
      if (R[i] > 0) c = mix(c, [104, 62, 38], Math.min(0.45, R[i]));
      const s = spray[i];
      if (s > 0) c = mix(c, [150, 150, 144], Math.min(0.3, s * 0.5));
      return chipColour(c, CL, i, [120, 122, 118]);
    }, 0.6, { gloss: 0.2 });
  };


  // Saturator and dosing tanks: filament-wound FRP with a satin gel coat. The hoop tapes about 2 units wide lie round
  // the tank and their overlaps show only as faint lines; the glass shows through as pale flecks of the chopped-strand
  // surfacing mat, and the resin lies richer (darker, more amber) in some places than others. It is translucent, so
  // the tank is darker and warmer below the liquid level (world y 11, row 20) with the meniscus as a line; above it
  // the resin has bloomed white where the weather got at it. Rain has run dirt down from the top, and caustic
  // weeping from a top fitting dried white.
  T.frp = () => {
    const W = 64, H = field(W, W), r = rng(841), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const LAPS = [0, 7, 15, 24, 31, 39, 48, 56];
    const fib = vnoise(r, 16, 64, 2), rich = fbm(842, W, W, [48, 24], [0.3, 0.2]), BAND = LAPS.map((_, k) => rng(9000 + k)());
    const bloom = fbm(843, W, W, [16, 6], [1, 0.6]), wave = fbm(844, W, W, [32, 16], [0.5, 0.25]);
    const F = new Float32Array(W * W);
    for (let k = 0; k < 45; k++) {
      let x = r() * W, y = r() * W; const a = r() * Math.PI, len = 3 + r() * 4, v = 0.5 + r() * 0.5;
      for (let t = 0; t < len; t++) { F[I(x, y)] = v; x += Math.cos(a); y += Math.sin(a); }
    }
    const dirt = runs(W, scatter(8, 845, W, 0, 1).map((b) => ({ x: b.x, y: 0, len: 14 + b.u * 30, wid: 1.5 + b.v * 1.5, amt: 0.25 })), 846);
    const crust = new Float32Array(W * W); dribble(W, crust, 41, 0, 9, 1.0, 1.4, 848);
    const lapIdx = (y) => { let best = 99, bi = 0; LAPS.forEach((l, k) => { let d = y + 0.5 - l; d -= Math.round(d / W) * W; if (d >= -0.5 && Math.abs(d) < Math.abs(best)) { best = d; bi = k; } }); return bi; };
    const lap = (y) => { let best = 99; for (const l of LAPS) { let d = y + 0.5 - l; d -= Math.round(d / W) * W; if (Math.abs(d) < Math.abs(best)) best = d; } return best; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = lap(y);
      // +-55 degree helical winding as a faint crosshatch
      const hx = x * 0.574 + y * 0.819, hy = x * 0.574 - y * 0.819, hel = Math.max(0, Math.cos(hx * 1.1)) + Math.max(0, Math.cos(hy * 1.1));
      H.set(x, y, wave(x, y) * 0.6 + hel * 0.02 + (fib(x / 4, y) - 0.5) * 0.06 + (d >= 0 && d < 2 ? 0.1 * (1 - d / 2) : 0) + crust[I(x, y)] * 0.4);
    }
    return bake(H, (x, y) => {
      const i = I(x, y), liquid = smooth(19.4, 21.5, y) * (1 - smooth(55.2, 56, y)), d = lap(y);
      let c = mix([200, 188, 150], [176, 156, 106], Math.max(0, Math.min(0.15, 0.04 + BAND[lapIdx(y)] * 0.1 + rich(x, y) * 0.3)));
      c = shade(c, 1 + (fib(x / 4, y) - 0.5) * 0.035 + (d >= -0.5 && d < 0.5 ? -0.03 : 0));
      if (F[i]) c = mix(c, [226, 220, 200], 0.28 * F[i]);
      const b = bloom(x, y);
      if (b > 0.15 && y < 19) c = mix(c, [222, 220, 208], Math.min(0.35, (b - 0.15) * 1.1));
      c = mix(c, [150, 132, 92], 0.32 * liquid);
      if (y === 19) c = shade(c, 0.88);
      if (y === 18) c = shade(c, 1.04);
      if (dirt[i] > 0) c = mix(c, [128, 118, 94], Math.min(0.15, dirt[i] * 0.4));
      if (crust[i] > 0) c = mix(c, [226, 226, 218], Math.min(0.8, crust[i] * 1.1));
      return c;
    }, 0.5, { cavity: 0.1, gloss: 0.15 });
  };


  // Process piping, GOST 14202: alkalis and salt solutions violet. Brushed enamel with a couple of sags where it went
  // on thick, chipped to the red-brown primer and rust at knocks; where caustic weeps out at a joint it has softened
  // the paint to a pinkish halo and dried to a lumpy white crust of soda that runs down.
  T.alkali = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const tone = fbm(851, W, W, [24, 8], [1, 0.5]), wave = fbm(852, W, W, [32, 12], [0.5, 0.25]), grime = fbm(853, W, W, [16, 5], [1, 0.5]);
    // one brushed-on sag per tile: a curtain, a horizontal lip 8 px wide with a lit rounded lower edge, thinner paint above
    const SAGX = 22, SAGY = 46, SAGW = 8;
    const chips = chipSites(3, 856, W, 0.9, 1.8), CL = chipLayers(W, chips, 1);
    const R = runs(W, chips.slice(0, 1).map((b) => ({ x: b.x, y: b.y + b.rad * 0.5, len: 8 + b.u * 8, wid: 1.2, amt: 0.7 })), 857);
    const leaks = [{ x: 18, y: 10, rad: 1.4 }, { x: 49, y: 40, rad: 1.1 }];
    // softened paint round a leak: a dull teardrop running down, blurred
    const halo0 = blobs(W, leaks.map((l, n) => ({ x: l.x, y: l.y + l.rad * 3, rad: l.rad * 2.6, sx: 0.7, sy: 1.8, p: [n, n + 2, n + 4], u: 0, v: 0 })));
    const haloB = blur1(W, halo0);
    const crust = new Float32Array(W * W);
    leaks.forEach((l, n) => { dribble(W, crust, l.x, l.y, 9 + n * 7, 0.9, 1.3, 858 + n); });
    const knob = fbm(859, W, W, [2, 1.5], [1, 0.8]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y), k = crust[i];
      let h = wave(x, y) + CL.h(i) + (k > 0 ? k * (0.5 + knob(x, y) * 0.9) : 0);
      const sx = x + 0.5 - SAGX;
      if (sx > 0 && sx < SAGW) {
        const prof = Math.sin(Math.PI * sx / SAGW), dy = y + 0.5 - SAGY;
        if (dy <= 0 && dy > -3) h += 0.15 * prof;
        if (dy > 0 && dy < 1.5) h += 0.5 * prof * (1 - dy / 1.5);
      }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([106, 68, 122], 1 + tone(x, y) * 0.06);
      if (haloB[i] > 0.02) c = mix(c, [112, 90, 112], Math.min(0.28, haloB[i] * 0.9));
      const g = grime(x, y);
      if (g > 0.12) c = mix(c, [70, 64, 60], Math.min(0.3, (g - 0.12) * 0.8));
      if (R[i] > 0) c = mix(c, [118, 64, 40], Math.min(0.45, R[i]));
      c = chipColour(c, CL, i, [128, 72, 52]);
      const k = crust[i];
      if (k > 0) c = mix(c, knob(x, y) > 0.1 ? [214, 212, 204] : [192, 190, 182], Math.min(0.9, k * 1.2));
      return c;
    }, 0.6, { gloss: 0.15 });
  };


  // Flue gas line from the boiler house to the carbonation sparger, GOST 14202 yellow for gases. The pipe runs warm,
  // so the alkyd has baked browner in patches and chalked paler in others; acid condensate weeps from pinholes and
  // runs broad rust stains down; dust has settled in a film.
  T.gas = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const tone = fbm(861, W, W, [32, 12, 5], [1, 0.5, 0.2]), heat = fbm(862, W, W, [64, 32], [0.5, 0.3]), wave = fbm(863, W, W, [32, 12], [0.5, 0.25]);
    // pinholes: two close together so their runs merge into one broad faint acid stain; runs vary in width and length
    const pinX0 = 30, pinY0 = 12;
    const pin = scatter(3, 864, W, 0.5, 0.9, (b, q, i) => { if (i === 0) { b.x = pinX0; b.y = pinY0; } if (i === 1) { b.x = pinX0 + 2; b.y = pinY0 + 3; } });
    const P = blobs(W, pin);
    const R = runs(W, pin.map((b, n) => ({ x: b.x, y: b.y, len: 10 + b.u * 18, wid: 1 + n * 0.8, amt: 0.6 })), 865);
    const CL = chipLayers(W, chipSites(3, 866, W, 0.9, 1.6), 0);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y);
      H.set(x, y, wave(x, y) + CL.h(i) - P[i] * 0.3 + R[i] * 0.08);
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([202, 164, 48], 1 + tone(x, y) * 0.05);
      c = mix(c, [176, 134, 56], 0.12 * Math.max(0, Math.min(1, 0.5 + heat(x, y))));
      // dust lies on the upper side of the pipe: a smooth gradient down the tile
      c = mix(c, [150, 136, 104], 0.2 * (0.5 + 0.5 * Math.cos(2 * Math.PI * (y + 0.5) / W)));
      if (R[i] > 0) c = mix(c, [150, 90, 44], Math.min(0.45, R[i]));
      if (P[i] > 0.3) c = mix(c, [96, 58, 34], 0.8);
      // hot and dry: the flaked patches show grey primer, almost no rust
      return chipColour(c, CL, i, [128, 126, 118]);
    }, 0.6, { gloss: 0.1 });
  };


  // Safety-yellow handrails and the caustic warning plate: hands have worn the paint along the rails, thin first,
  // then through to the grey primer and in the middle to bright steel, with grey grime round the worn patches;
  // boots and tools left scuffs, and the last repaint left drips.
  T.yellow = () => {
    const W = 64, H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const tone = fbm(871, W, W, [24, 8], [1, 0.5]), wave = fbm(872, W, W, [32, 12], [0.4, 0.2]), smear = fbm(873, W, W, [12, 4], [1, 0.5]);
    // hands slide along the rails: a continuous band across the full tile at the rail rows (side faces about row 30,
    // tops about row 37), its width driven by 1D noise along x; the warning plate rows 22-28 stays clean
    const n1 = vnoise(rng(878), W, 1, 8), n2 = vnoise(rng(879), W, 1, 8), BANDS = [{ c: 30.2, n: n1 }, { c: 37.4, n: n2 }];
    const depth = (x, y) => { let best = -9; for (const b of BANDS) { const hw = 1 + 2 * b.n(x, 0), t = 1 - Math.abs(y + 0.5 - b.c) / hw; best = Math.max(best, t); } return best; };
    const fringe = (x, y) => { let best = 0; for (const b of BANDS) { const hw = 1 + 2 * b.n(x, 0), d = Math.abs(y + 0.5 - b.c) - hw; if (d > 0 && d < 2) best = Math.max(best, 1 - d / 2); } return best; };
    const drips = runs(W, scatter(2, 875, W, 0, 1).map((b) => ({ x: b.x, y: b.y, len: 4 + b.u * 4, wid: 0.8, amt: 0.6 })), 876);
    const sc = new Float32Array(W * W), r = rng(877);
    for (let k = 0; k < 2; k++) { const x = r() * W, y = 40 + r() * 20, len = 3 + r() * 3; for (let t = 0; t < len; t++) sc[I(x + t, y + t * 0.5)] = 1; }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = I(x, y), t = depth(x, y);
      H.set(x, y, wave(x, y) - Math.max(0, t) * 0.15 + drips[i] * 0.3);
    }
    return bake(H, (x, y) => {
      const i = I(x, y), t = depth(x, y);
      let c = shade([212, 172, 38], 1 + tone(x, y) * 0.05);
      const f = fringe(x, y);
      if (f > 0) c = mix(c, [120, 108, 80], 0.15 * f * (0.6 + smear(x, y)));
      if (drips[i] > 0) c = shade(c, 0.94);
      if (sc[i]) c = mix(c, [110, 100, 76], 0.2);
      if (t > 0) {
        c = mix(c, [190, 160, 70], 0.3 * smooth(0, 0.4, t));
        c = mix(c, [140, 138, 128], 0.85 * smooth(0.35, 0.6, t));
        c = mix(c, [176, 176, 172], smooth(0.7, 0.85, t));
      }
      return c;
    }, 0.6, { gloss: 0.1 });
  };


  // Rock salt heaped in the saturator hopper: cubic crystals and cleavage fragments with flat faces, most white and
  // opaque, some wet and grey-translucent, a few pink or clay-stained; wet salt fills the gaps between them.
  T.salt = () => {
    const W = 64, L = lumps(W, 170, 881, 2.2, 5.5, 0.8), H = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = L(x, y), a = p.site.u * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      const al = p.sdx * ca + p.sdy * sa, ac = -p.sdx * sa + p.sdy * ca;
      const facet = p.site.rad - Math.max(Math.abs(al) * (0.8 + p.site.v * 0.4), Math.abs(ac)) * 0.9;
      // cleaved cubes: the facet is cut flat across the top, with a bevel round it
      H.set(x, y, p.crev > 0.9 ? p.h * 0.4 : Math.max(p.h * 0.35, Math.min(facet * 0.5, p.site.rad * 0.3) + p.site.v * 0.4));
    }
    const im = bake(H, (x, y) => {
      const p = L(x, y), q = p.site.v, u = p.site.u;
      const c = q < 0.05 ? [214, 198, 188] : q < 0.08 ? [198, 186, 168] : q < 0.24 ? [190, 196, 196] : [216, 216, 212];
      if (p.crev > 0.9) return mix(shade(c, 0.85), [196, 198, 198], 0.5);
      return shade(c, 0.98 + u * 0.06);
    }, 0.3, { gloss: 0.3, cavity: 0.06 });
    // translucent salt: the shaded sides glow pale blue-grey instead of going dark
    return lift(im, [150, 156, 162]);
  };

  // Atlas (64 px; the rects stay in the 32 px units the model's UVs use, painted at twice the detail): drive
  // nameplate, running lamp off/on, pump motor fan cover.
  const A = { plate: [0, 0, 10, 4], lamp_off: [10, 0, 2, 2], lamp_on: [12, 0, 2, 2], fan: [16, 0, 8, 8] };
  // Engraved aluminium nameplate w x h px: a rivet in each corner, a title row of capitals and a row of small text,
  // black-filled, the rolled edge lit at the top left, grime settled along the bottom.
  function nameplate(w, h, seed) {
    const r = rng(seed), H = field(w, h), ink = new Uint8Array(w * h);
    const glyphs = [[1, 1, 1, 0], [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 1, 1], [1, 1, 1, 1], [1, 0, 1, 0], [1, 1, 0, 0]];
    for (let x = 4; x + 2 <= w - 4; x += 3) { const g = glyphs[Math.floor(r() * glyphs.length)]; g.forEach((on, k) => { if (on) ink[(2 + (k >> 1)) * w + x + (k & 1)] = 1; }); }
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
  // Signal lamp lens n px: a ribbed glass dome in a black bezel; off it shows dark with the window reflected in it,
  // on it glows from the centre.
  function lamp(n, on, rim, mid, core) {
    const im = img(n, n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const d = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / (n / 2);
      let c = d > 0.95 ? (on ? mix(mix(core, mid, 0.6), [40, 42, 40], 0.5) : [40, 42, 40]) : on ? (d < 0.5 ? core : mix(core, mid, smooth(0.5, 0.95, d))) : mix(mid, rim, smooth(0.2, 0.95, d));
      if (d <= 0.95 && on && d > 0.7) c = mix(c, rim, 0.6);
      if (!on && d <= 0.95 && x < n / 2 && y < n / 2 && x + y === Math.floor(n / 2) - 1) c = mix(c, [190, 210, 190], 0.6);
      put(im, x, y, c);
    }
    return im;
  }
  // Pump motor fan cowl from behind: pressed steel painted motor grey-green, a rolled rim, two rings of slots held by
  // four spokes, the cooling fan dark behind the slots with a blade catching the light, the end bell round it.
  function fanCowl(n, seed) {
    const H = field(n, n), S = new Uint8Array(n * n), c0 = n / 2, k = n / 16, r = rng(seed);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const dx = x + 0.5 - c0, dy = y + 0.5 - c0, d = Math.hypot(dx, dy) / k, a = Math.atan2(dy, dx);
      let h = 0;
      if (d > 7.7) h = -0.6;
      else if (d > 6.7) h = 1.3 - (d - 6.7) * 0.6;
      else if (d < 1.9) h = 1 - d * 0.25;
      else {
        const spoke = Math.abs(Math.sin(2 * (a + 0.3))) < 0.2;
        if (!spoke && d > 3.2 && d < 5.4) { S[y * n + x] = 1; h = -1.4; } else h = 0.5;
      }
      H.set(x, y, h);
    }
    const chip = r() * 6.28;
    return bake(H, (x, y) => {
      const dx = x + 0.5 - c0, dy = y + 0.5 - c0, d = Math.hypot(dx, dy) / k, a = Math.atan2(dy, dx);
      if (S[y * n + x]) return Math.cos(3 * a + 1) > 0.75 ? [96, 100, 96] : [44, 50, 48];
      if (d > 7.7) return shade([72, 102, 84], 0.8);
      if (d > 6.7 && Math.abs(a - chip) < 0.3) return [120, 76, 50];
      return shade([72, 102, 84], 1 - Math.max(0, d - 5) * 0.03);
    }, 0.7, { cavity: 0 });
  }
  T.parts = () => {
    const im = img(64, 64);
    blit(im, nameplate(20, 8, 891), 0, 0);
    blit(im, lamp(4, false, [20, 40, 24], [44, 84, 52], null), 20, 0);
    blit(im, lamp(4, true, [60, 210, 84], [110, 250, 130], [214, 255, 214]), 24, 0);
    blit(im, fanCowl(16, 892), 32, 0);
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    wall: { tex: 'brine_treater/wall', P: 16 }, concrete: { tex: 'brine_treater/concrete', P: 16 }, bst: { tex: 'brine_treater/steel', P: 16 },
    frp: { tex: 'brine_treater/frp', P: 16 }, alkali: { tex: 'brine_treater/alkali', P: 16 }, gas: { tex: 'brine_treater/gas', P: 16 },
    yellow: { tex: 'brine_treater/yellow', P: 16 }, salt: { tex: 'brine_treater/salt', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'brine_treater/parts', size: 32, rects: A } }),
    { particle: 'brine_treater/wall' });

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
          } else if (d === 'up' && last && o.topMat) {
            face.up = { tex, uv: [0, 0, w, w] };
          } else hide.push(d);
        }
        m.els.push({ name: `${name}_${n++}`, from: f, to: t, mat, hide, face,
          rot: ang ? { axis: 'y', angle: ang, origin: [c[0], 8, c[1]] } : undefined });
      });
    }
  }

  const C = [8, 8], R = 15;
  function treater(running) {
    const m = mk();
    m.box('apron', [-16, 0, -16], [32, 1, 32], 'concrete', { hide: ['down'] });
    // clarifier: wall, brine to just under the launder lip, the launder outlet box, the feed well and bridge
    cylY(m, 'wall', C, R, 1, 17.4, 'wall', { seed: 1 });
    cylY(m, 'brine', C, R - 0.6, 1, 16.6, 'wall', { cap: 'brine_treater/brine', seed: 3 });
    m.box('launder_box', [21.6, 10, 5.5], [24.4, 17, 10.5], 'wall', { split: '' });
    m.box('overflow_pipe', [24.4, 11, 7], [27, 13, 9], 'alkali', { split: '' });
    m.box('overflow_drop', [25, 1, 7], [27, 11, 9], 'alkali', { split: '' });
    cylY(m, 'centre_pier', C, 2.2, 16.6, 19, 'bst', { seed: 5 });
    cylY(m, 'feed_well', C, 3.4, 15.4, 17.4, 'bst', { seed: 6 });
    m.box('pier_bearing', [6, 19, 6], [10, 20, 10], 'bst', { split: '' });
    m.decal('pier_plate', [6.5, 17.6, 5.4], [9.5, 18.8, 5.6], 'bst', 'north', 'p.plate', { hide: ['south'] });
    // local control post by the pump, with the drive running lamp
    m.box('control_post', [19, 1, 29.5], [20, 12, 30.5], 'bst', { split: '' });
    m.box('control_box', [18, 10, 28.6], [21, 14, 29.5], 'bst', { split: '' });
    m.decal(running ? 'glow_lamp' : 'lamp', [19, 12.4, 28.3], [20, 13.4, 28.6], 'bst', 'north', running ? 'p.lamp_on' : 'p.lamp_off', { hide: ['south'] });
    // raw brine comes in along the apron and up through the centre pier into the feed well
    m.box('feed', [-16, 1, 7.1], [-6.8, 2.8, 8.9], 'alkali', { split: '' });
    // north-west: salt saturator with its hopper of salt
    m.box('saturator_plinth', [-15, 1, -15], [-5, 2, -5], 'concrete');
    cylY(m, 'saturator', [-10, -10], 4.6, 2, 18, 'frp', { seed: 7, cap: 'brine_treater/brine' });
    m.box('hopper', [-14, 18, -14], [-6, 22, -6], 'bst', { hide: ['up'] });
    m.box('hopper_salt', [-13.4, 18, -13.4], [-6.6, 21.4, -6.6], 'salt', { split: '' });
    m.box('saturator_out', [-6, 4, -11], [-1.5, 5.6, -9.4], 'alkali', { split: '' });
    // north-east: caustic dosing tank, dosing pump, line to the feed
    m.box('caustic_bund', [22, 1, -15], [31, 2.2, -6], 'concrete');
    cylY(m, 'caustic', [26.5, -10.5], 3.6, 2.2, 14, 'frp', { seed: 9, topMat: true });
    m.box('caustic_label', [25, 9, -14.3], [28, 10.5, -14.1], 'yellow', { split: '' });
    m.box('dosing_pump', [22.4, 2.2, -8.4], [25, 4.4, -6.4], 'alkali', { split: '' });
    m.box('dosing_line', [23.2, 4.4, -6.8], [23.8, 6, -6.2], 'alkali', { split: '' });
    m.box('dosing_run', [11.5, 5.4, -6.8], [23.8, 6, -6.2], 'alkali', { split: '' });
    // south-west: flue gas carbonation line through the wall to the sparger in the brine
    m.box('flue_riser', [-12, 1, 18], [-10, 8, 20], 'gas', { split: '' });
    m.box('flue_run', [-10, 6, 18], [-2, 8, 20], 'gas', { split: '' });
    m.box('flue_valve', [-12.6, 2.5, 17.4], [-9.4, 5.5, 20.6], 'bst', { split: '' });
    // south-east: clear brine pump on its plinth, motor fan cover facing east
    m.box('pump_plinth', [21, 1, 22], [31, 2.4, 29], 'concrete');
    m.box('pump_casing', [22, 2.4, 23.5], [25.4, 6.4, 27.5], 'alkali', { split: '' });
    m.box('pump_motor', [25.4, 2.8, 23.8], [30.4, 6, 27.2], 'bst', { split: '' });
    m.decal('pump_fan', [30.4, 3, 24], [30.8, 5.8, 27], 'bst', 'east', 'p.fan', { hide: ['west'] });
    m.box('pump_suction', [22.8, 6.4, 24.8], [24.6, 8, 26.2], 'alkali', { split: '' });
    return m;
  }

  // Turning part: half bridge from the centre pier to the wall with handrails, the drive carriage on the wall top,
  // the scum skimmer on the surface and, under the brine, the rake arm with blades set to push mud to the centre.
  function rake() {
    const m = mk();
    m.box('turntable', [5.6, 20, 5.6], [10.4, 21, 10.4], 'bst', { split: '' });
    m.box('bridge', [8, 20, 6.4], [24, 21.4, 9.6], 'bst', { split: '' });
    for (const z of [6.4, 9]) {
      m.box(`rail_${z}`, [9, 24.4, z], [23.4, 24.9, z + 0.6], 'yellow', { split: '' });
      for (const x of [9, 16, 23]) m.box(`post_${z}_${x}`, [x - 0.3, 21.4, z], [x + 0.3, 24.9, z + 0.6], 'yellow', { split: '' });
    }
    // carriage on the wall: frame, wheel, gear motor
    m.box('carriage', [21, 17.4, 5.4], [25, 20, 10.6], 'bst', { split: '' });
    m.box('carriage_wheel', [22.2, 16.6, 6.4], [23.8, 18.6, 9.6], 'bst', { split: '' });
    m.box('carriage_motor', [24, 20, 6.6], [27, 22.6, 9.4], 'alkali', { split: '' });
    // skimmer arm floating on the surface, hung from the bridge
    for (const x of [12, 19]) m.box(`skimmer_hanger_${x}`, [x - 0.2, 16.6, 9.2], [x + 0.2, 20, 9.6], 'bst', { split: '' });
    m.box('skimmer', [10, 16.4, 9.2], [21, 17.2, 10.2], 'bst', { split: '', rot: { axis: 'y', angle: -22.5, origin: [15.5, 16.8, 9.7] } });
    // the rake itself, under the brine (seen when the clarifier is drained or the surface is clipped)
    m.box('rake_drop', [21.4, 2.6, 7.6], [22.2, 16.6, 8.4], 'bst', { split: '' });
    m.box('rake_arm', [9, 2.6, 7.4], [22.2, 3.4, 8.6], 'bst', { split: '' });
    for (let k = 1; k <= 4; k++) {
      const x = 8 + k * 3;
      m.box(`blade_${k}`, [x - 1.4, 1.4, 7.6], [x + 1.4, 2.6, 8.4], 'bst', { split: '', rot: { axis: 'y', angle: 22.5, origin: [x, 2, 8] } });
    }
    return m;
  }

  const BUILDS = {
    brine_treater: { model: () => treater(false) },
    brine_treater_running: { model: () => treater(true) },
    rake: { model: rake, java: 'brine_treater/partial/rake' },
  };
  window.BRINE = { paint, BUILDS, ids: Object.keys(BUILDS), build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
  window.BRINE.exportAll = (root, ids) => {
    const out = {};
    for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'chlor_alkali', id === 'rake' ? 'brine_treater/rake' : id, BUILDS[id].java); }
    return out;
  };
})();
