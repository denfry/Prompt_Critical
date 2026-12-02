// Plant fittings of the decor set, hand-authored for Blockbench (replace the hq_decor.py and hq_lighting.py
// models): the ShR distribution cabinet, the steel conduit (along and up the wall), the I-beam column, the gas
// cylinder rack, the first-aid box and the NPP "plate" bulkhead light (lit and off).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/decor/plant_fittings.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLF.paint('<repo>')
//   build + save each model in turn (PLF.build / PLF.save, ids in PLF.ids)
//
// 1x1x1, front to the north; wall fittings sit against the south face (z 16) as the old models did, so the
// blocks keep their placement: cabinet z 0.5..16, conduit axis z 15, first-aid box z 14..16, lamp base z 14.5..16.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
  const { wrap, ramp, smooth, cells, LIGHT, fbm, field, blurred, bake, shade, lumps } = PCART.relief;
  const T = {};
  const ink = [28, 28, 30];
  // Relief textures at 4 px per model unit (64 px a block): height field plus albedo lit from the top left and baked
  // in (PCART.relief; reference: the bloomery in smithy/smithy.author.js). Tiled ones wrap; the door and the first-aid
  // front keep their 16 / 32 px layouts scaled up whole, so the handles and the catch still sit on their marks.
  const W = 64, I = (x, y) => wrap(y, W) * W + wrap(x, W);
  // Paint damage on steel: flakes knocked off down to the metal (irregular, the rim a little proud where the paint
  // lifted, primer showing in a ring inside it, steel or rust in the middle), and on some of them a thin rust run
  // fading downwards. inside(x, y): 0 paint, 1 lifted rim, 2 primer ring, 3 metal; run(x, y) 0..1. `where(r)` places
  // the flakes (default: anywhere); `rusty` is the share that bleeds.
  function damage(n, seed, rmin, rmax, runLen, where, rusty = 0.35) {
    const r = rng(seed), warp = fbm(seed + 1, W, W, [6, 3], [1, 0.7]), C = new Uint8Array(W * W), R = new Float32Array(W * W);
    for (let i = 0; i < n; i++) {
      const [cx, cy] = where ? where(r) : [r() * W, r() * W], rad = rmin + r() * r() * (rmax - rmin), bleed = r() < rusty, len = runLen * (0.4 + r());
      const ext = Math.ceil(rad * 1.6) + 2;
      for (let dy = -ext; dy <= ext; dy++) for (let dx = -ext; dx <= ext; dx++) {
        const x = cx + dx, y = cy + dy, d = Math.hypot(dx, dy * 1.15) / rad + warp(x, y) * 0.9, k = I(x, y);
        const v = d < 0.55 ? 3 : d < 1 ? 2 : d < 1.3 ? 1 : 0;
        if (v > C[k]) C[k] = v;
      }
      if (bleed) for (let t = 0; t < len; t++) {
        const y = cy + rad * 0.8 + t, x0 = cx + Math.sin(t * 0.3 + i) * 0.5, k = I(x0, y), v = (1 - t / len) * 0.7;
        if (v > R[k]) R[k] = v;
        const k2 = I(x0 + 1, y);
        if (v * 0.4 > R[k2]) R[k2] = v * 0.4;
      }
    }
    return { inside: (x, y) => C[I(x, y)], run: (x, y) => R[I(x, y)] };
  }
  // Grime rising from the bottom of a tile with a ragged, mottled top edge.
  const grime = (seed, y0, y1) => { const n = fbm(seed, W, W, [16, 6], [1, 0.5]); return (x, y) => smooth(y0, y1, y + n(x, y) * 10); };
  const dh = (d) => [0, 0.15, -0.3, -0.5][d];
  const chip = (d, c, primer, metal) => [c, mix(c, [255, 255, 250], 0.12), primer, metal][d];

  // Cabinet enamel: Soviet electrical grey (RAL 7032-like) stove enamel on sheet steel, 64 px a block (the cabinet's
  // side is one tile): faint orange peel, the sheet's long waves, a few knocks low down chipped to the primer and
  // steel with rust bleeding out, and floor grime rising up the bottom where mops and boots reach.
  T['plant_fittings/enamel'] = () => {
    const H = field(W, W), peel = fbm(3802, W, W, [3, 1.5], [1, 0.6]), wave = fbm(3803, W, W, [64, 32], [1, 0.4]);
    const dm = damage(4, 3804, 1, 2.6, 6, (r) => [r() * W, 34 + r() * 26], 0.25), gr = grime(3805, 50, 66), tone = fbm(3806, W, W, [32, 12], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.05 + wave(x, y) * 1.2 + dh(dm.inside(x, y)));
    return bake(H, (x, y) => {
      let c = chip(dm.inside(x, y), shade([172, 174, 162], 1 + tone(x, y) * 0.05), [134, 86, 66], [84, 78, 72]);
      c = mix(c, [134, 92, 62], dm.run(x, y) * 0.45);
      return mix(c, [112, 108, 96], gr(x, y) * 0.55);
    }, 0.7, { cavity: 0.1, gloss: 0.15 });
  };
  // Cabinet doors (the whole texture on the front, 16 units = 64 px; the 32 px layout at twice the size): two folded
  // leaves with the gap between them, pressed louvres top and bottom (a hood with the slot in its shadow), cast lock
  // escutcheons under the two handles with the triangle-key hole, the yellow "high voltage" triangle with the black
  // bolt on the left leaf, the riveted schedule plate on the right; hand grime and key scratches round the locks,
  // floor grime at the foot, a couple of knocks chipped to the primer.
  T['plant_fittings/cabinet_door'] = () => {
    const H = field(W, W), peel = fbm(3812, W, W, [3, 1.5], [0.5, 0.3]), tone = fbm(3813, W, W, [32, 12], [1, 0.5]);
    const gr = grime(3814, 54, 64), hand = fbm(3815, W, W, [8, 4], [1, 0.6]), r = rng(3816);
    const dm = damage(3, 3817, 0.9, 2, 5, (q) => [4 + q() * 56, 48 + q() * 12], 0.3);
    const leaf = (x, y) => {
      const e = Math.min(x - 1, y - 1, 62 - x, 62 - y, Math.abs(x - 30.5) - 1.5);
      return e < 0 ? -1 : Math.min(1, e / 1.5);
    };
    const louvre = (x, y) => {
      for (const [x0, y0] of [[8, 6], [40, 6], [8, 44], [40, 44]]) {
        if (x < x0 || x >= x0 + 16 || y < y0 || y >= y0 + 12) continue;
        const ex = Math.min(x - x0, x0 + 15 - x), t = (y - y0) % 4 / 4;
        if (ex < 1) return null;
        return { t, slot: t >= 0.75 && ex >= 2 };
      }
      return null;
    };
    const lock = (x, y) => (x >= 23 && x <= 28 || x >= 36 && x <= 41) && y >= 26 && y <= 44;
    const key = (x, y) => { const cx = x <= 30 ? 25.5 : 38.5; return Math.abs(x - cx) + Math.abs(y - 41) * 0.8 < 1.6; };
    const tri = (x, y) => {
      if (y < 21 || y > 35) return 0;
      const half = (y - 21) / 14 * 7.5, dx = Math.abs(x + 0.5 - 17);
      if (dx > half) return 0;
      return dx > half - 1.4 || y > 34 ? 1 : 2;
    };
    const bolt = (x, y) => {
      const pts = [[17.5, 24.5], [15.5, 29], [18.5, 28.5], [16.5, 33]];
      for (let i = 0; i < 3; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((x + 0.5 - ax) * vx + (y + 0.5 - ay) * vy) / (vx * vx + vy * vy))); if (Math.hypot(x + 0.5 - ax - vx * t, y + 0.5 - ay - vy * t) < 0.75) return true; }
      return false;
    };
    const plate = (x, y) => x >= 42 && x < 58 && y >= 26 && y < 36;
    const text = [];
    for (const yy of [29, 32]) { let x = 45; while (x < 55) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n && x + k < 55; k++) text.push(`${x + k},${yy}`); x += n + 1; } }
    const TX = new Set(text);
    const scr = [];
    for (let i = 0; i < 9; i++) { const cx = i < 5 ? 25.5 : 38.5, a = r() * Math.PI * 2, l = 2 + r() * 3; scr.push([cx, 41, a, l]); }
    const scratch = (x, y) => scr.some(([cx, cy, a, l]) => { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, t = dx * Math.cos(a) + dy * Math.sin(a); return t > 1.5 && t < 1.5 + l && Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)) < 0.45; });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const l = leaf(x, y), lv = louvre(x, y), d = dm.inside(x, y);
      let h = l < 0 ? -1.2 : 1.2 * Math.sin(l * Math.PI / 2) + peel(x, y) * 0.1;
      if (lv) h += lv.slot ? -1.4 : Math.sin(Math.PI * Math.min(1, lv.t / 0.75)) * 1.1;
      if (lock(x, y)) h += 0.7 - (key(x, y) ? 1.2 : 0);
      if (tri(x, y)) h += 0.12;
      if (plate(x, y)) h += 0.45;
      if (plate(x, y) && [[43, 27], [56, 27], [43, 34], [56, 34]].some(([a, b]) => Math.hypot(x - a, y - b) < 1)) h += 0.5;
      h += dh(d);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const lv = louvre(x, y), t = tri(x, y), d = dm.inside(x, y);
      if (leaf(x, y) < 0) return [56, 56, 52];
      if (lv && lv.slot) return [34, 34, 32];
      if (lock(x, y)) return key(x, y) ? [14, 14, 14] : scratch(x, y) ? [150, 150, 146] : shade([70, 70, 68], 1 + peel(x, y) * 0.2);
      if (plate(x, y)) return TX.has(`${x},${y}`) ? [74, 74, 72] : [224, 222, 210];
      if (t === 2) return bolt(x, y) ? ink : [222, 182, 44];
      if (t === 1) return ink;
      let c = chip(d, shade([174, 176, 164], 1 + tone(x, y) * 0.05), [134, 86, 66], [84, 78, 72]);
      if (scratch(x, y)) c = [196, 198, 192];
      c = mix(c, [132, 92, 62], dm.run(x, y) * 0.5);
      const hd = Math.max(0, 1 - Math.hypot((x - 32) / 13, (y - 35) / 11)) * (0.6 + hand(x, y));
      if (hd > 0) c = mix(c, [118, 114, 104], Math.min(0.5, hd * 0.6));
      return mix(c, [108, 104, 94], gr(x, y) * 0.5);
    }, 0.7, { cavity: 0.12, gloss: 0.12 });
  };
  // Galvanised conduit and fixings: hot-dip zinc gone dull, 64 px a block; the coating uneven (a soft mottle of
  // brighter and duller zinc), a few small lumps of dross caught in it, white rust blooming in soft clusters where
  // condensation sits, darker weathered patches.
  T['plant_fittings/zinc'] = () => {
    const H = field(W, W), mot = fbm(3822, W, W, [16, 6], [1, 0.5]), dl = lumps(W, 9, 3823, 0.7, 1.3, 0.8);
    const wr = fbm(3824, W, W, [12, 5], [1, 0.5]), dark = fbm(3825, W, W, [32, 10], [1, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, mot(x, y) * 0.4 + dl(x, y).h * 0.5);
    return bake(H, (x, y) => {
      let c = shade([154, 160, 162], 1 + mot(x, y) * 0.12);
      c = shade(c, 1 - smooth(0, 0.5, dark(x, y)) * 0.12);
      const w = wr(x, y);
      return w > 0.28 ? mix(c, [206, 208, 202], Math.min(0.5, (w - 0.28) * 1.6)) : c;
    }, 0.6, { cavity: 0.12 });
  };
  // Rolled steel of the column, 64 px a block: red-brown oxide primer brushed on over mill scale, the brush strokes
  // running down the column, low soft patches where the scale flaked off under the paint, rust blisters that lifted
  // the coat (some bleeding a thin run downwards).
  const beamPaint = (seed) => {
    const H = field(W, W), brush = fbm(seed + 1, W, W, [16, 4], [1, 0.4]), scale = fbm(seed + 2, W, W, [12, 5], [1, 0.6]);
    const tone = fbm(seed + 3, W, W, [32, 12], [1, 0.5]), dm = damage(5, seed + 4, 1.2, 3, 12, null, 0.6);
    const stroke = (x, y) => Math.sin(x * 2 * Math.PI * 21 / W + brush(x, y * 0.25) * 9) * 0.4 + Math.sin(x * 2 * Math.PI * 37 / W + brush(x * 0.5, y) * 5) * 0.35;
    const flake = (x, y) => smooth(0.02, 0.4, scale(x, y));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = dm.inside(x, y);
      H.set(x, y, stroke(x, y) * 0.09 - flake(x, y) * 0.16 + (d >= 2 ? 0.55 : d === 1 ? 0.3 : 0));
    }
    return { H, albedo: (x, y) => {
      const d = dm.inside(x, y);
      if (d >= 2) return mix([104, 56, 34], [142, 80, 42], smooth(-0.3, 0.4, tone(x, y)) * (d === 3 ? 1 : 0.5));
      const c = shade([90, 68, 58], 1 + tone(x, y) * 0.08 + stroke(x, y) * 0.03 - flake(x, y) * 0.07);
      return mix(c, [118, 64, 38], dm.run(x, y) * 0.6);
    }, dm };
  };
  T['plant_fittings/beam'] = () => { const p = beamPaint(3831); return bake(p.H, p.albedo, 0.8, { cavity: 0.12 }); };
  // The same steel with the GOST 12.4.026 hazard band brushed round the foot: yellow and black at 45 degrees, the
  // stripe edges wavering as a hand-painted band does, boots and trolleys chipping the bottom of it back to primer.
  T['plant_fittings/beam_hazard'] = () => {
    const p = beamPaint(3841), wv = fbm(3846, W, W, [8, 3], [1, 0.5]), top = fbm(3847, W, 1, [12], [1]);
    const dm = damage(8, 3848, 0.8, 2.2, 0, (r) => [r() * W, 56 + r() * 8], 0), scuff = fbm(3849, W, W, [6, 2], [1, 0.6]);
    const band = (x, y) => y >= 51 + top(x, 0) * 1.5;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (band(x, y)) p.H.set(x, y, p.H.at(x, y) * 0.5 + 0.25 + dh(dm.inside(x, y)));
    return bake(p.H, (x, y) => {
      if (!band(x, y)) return p.albedo(x, y);
      if (dm.inside(x, y) >= 2) return [92, 68, 58];
      const yel = wrap(Math.floor((x + y + wv(x, y) * 1.6) / 8), 2) === 0;
      let c = yel ? [214, 174, 46] : [34, 33, 32];
      const s = smooth(56, 64, y) * (scuff(x, y) + 0.4);
      return s > 0.35 ? mix(c, [92, 84, 76], Math.min(0.55, (s - 0.35) * 1.6)) : c;
    }, 0.8, { cavity: 0.12 });
  };
  // Gas cylinders in the GOST 949 colours (oxygen sky blue, acetylene white, propane red), enamel brushed on steel,
  // 64 px a block; the shoulder band (rows 8-16, on the shoulder ring) in the lettering colour, the paint scuffed
  // through round the girth where the rack chain rubs (rows 25-29), knocks chipped to rusty steel with rust running
  // down, grime and rust at the foot from standing on wet floors. Nothing runs up the cylinder: each facet of the
  // round body shows its own slice of the tile across, so all wear goes round it.
  for (const [n, c, band, seed] of [['oxygen', [88, 142, 190], [232, 232, 226], 3851], ['acetylene', [226, 226, 218], [176, 44, 36], 3861], ['propane', [170, 46, 38], [232, 230, 224], 3871]]) {
    T[`plant_fittings/cyl_${n}`] = () => {
      const H = field(W, W), tone = fbm(seed, W, W, [32, 8], [1, 0.4]), edge = fbm(seed + 1, W, 1, [8], [1]), rub = fbm(seed + 2, W, W, [8, 3], [1, 0.6]);
      const dm = damage(5, seed + 3, 1.4, 3.2, 6, (r) => [r() * W, 18 + r() * 44], 0.3), gr = grime(seed + 4, 54, 66), peel = fbm(seed + 5, W, W, [3], [1]);
      const inBand = (x, y) => y >= 8 + edge(x, 0) * 0.8 && y < 16.5 + edge(x + 20, 0) * 0.8;
      const chain = (x, y) => Math.max(0, 1 - Math.abs(y - 27) / 2.5) * (0.6 + rub(x, y));
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const d = dm.inside(x, y); H.set(x, y, peel(x, y) * 0.06 + dh(d) - (chain(x, y) > 0.8 ? 0.2 : 0)); }
      return bake(H, (x, y) => {
        let col = chip(dm.inside(x, y), inBand(x, y) ? band : shade(c, 1 + tone(x, y) * 0.07), [124, 120, 112], mix([72, 64, 58], [126, 70, 40], smooth(-0.2, 0.4, tone(x, y))));
        const ch = chain(x, y);
        if (ch > 0.8) col = mix(col, [112, 108, 104], Math.min(0.7, (ch - 0.8) * 2));
        col = mix(col, [128, 70, 42], dm.run(x, y) * 0.55);
        return mix(col, [84, 70, 58], gr(x, y) * 0.45);
      }, 0.7, { cavity: 0.12, gloss: 0.15 });
    };
  }
  // First-aid box, white enamel on steel with the red cross painted on (the whole texture on the front, 16 units =
  // 64 px, the 16 px layout at four times the size; the other faces tile it): the lid's folded edge, the enamel a
  // little yellowed, worn grey by fingers round the catch at the top middle, a chip at a corner.
  T['plant_fittings/first_aid'] = () => {
    const H = field(W, W), peel = fbm(3862, W, W, [3, 1.5], [1, 0.6]), tone = fbm(3863, W, W, [32, 12], [1, 0.5]), hand = fbm(3864, W, W, [6, 3], [1, 0.6]);
    const dm = damage(3, 3865, 1.4, 2.2, 5, (r) => [[3, 60, 58][Math.floor(r() * 3)], [60, 4, 59][Math.floor(r() * 3)]]);
    const cross = (x, y) => (x >= 24 && x < 40 && y >= 12 && y < 52) || (x >= 12 && x < 52 && y >= 24 && y < 40);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, 63 - x, 63 - y);
      H.set(x, y, Math.min(1, e / 3) * 1.2 + peel(x, y) * 0.05 + (cross(x, y) ? 0.1 : 0) + dh(dm.inside(x, y)));
    }
    return bake(H, (x, y) => {
      if (dm.inside(x, y) >= 2) return dm.inside(x, y) === 3 ? [92, 80, 72] : [150, 140, 128];
      let c = cross(x, y) ? shade([190, 38, 32], 1 + tone(x, y) * 0.05) : mix([234, 234, 228], [226, 220, 196], smooth(0, 0.6, tone(x, y)) * 0.6);
      const hd = Math.max(0, 1 - Math.hypot((x - 32) / 9, y / 9)) * (0.5 + hand(x, y));
      if (hd > 0) c = mix(c, [168, 164, 150], Math.min(0.5, hd * 0.7));
      return mix(c, [140, 92, 64], dm.run(x, y) * 0.4);
    }, 0.6, { cavity: 0.1, gloss: 0.2 });
  };
  // Bulkhead lamp glass seen end on (the radial texture of the face disc; the sides tile it): pressed prismatic
  // rings round a plain centre lens, each ring a sawtooth that throws the light out sideways. Off: grey-green glass,
  // dust settled in the ring grooves, a few dead insects lying at the bottom inside, the window caught on the upper
  // left. Lit: the filament's glow spread round the rings, warm and bright, the centre almost white.
  const prism = (x, y) => { const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32); return { d, f: d < 9 ? -1 : ((d - 9) / 5.5) % 1 }; };
  T['plant_fittings/glass_lit'] = () => {
    const H = field(W, W), tone = fbm(3871, W, W, [16], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = prism(x, y); H.set(x, y, p.f < 0 ? 0 : p.f * 1.2); }
    return bake(H, () => [255, 236, 170], 0.6, { emit: (x, y) => {
      const p = prism(x, y), hot = Math.max(0, 1 - p.d / 26);
      let c = mix([238, 196, 112], [255, 238, 176], 0.45 + hot * 0.55);
      if (p.f >= 0) c = mix(c, p.f > 0.75 ? [255, 250, 226] : [230, 186, 104], p.f > 0.75 ? 0.6 : (0.75 - p.f) * 0.35);
      if (p.d < 9) c = mix(c, [255, 252, 236], (1 - p.d / 9) * 0.8);
      return add(c, tone(x, y) * 10);
    } });
  };
  T['plant_fittings/glass_off'] = () => {
    const H = field(W, W), r = rng(3881), dust = fbm(3882, W, W, [8, 3], [1, 0.5]), bugs = [];
    for (let i = 0; i < 4; i++) bugs.push([12 + r() * 40, 44 + r() * 14, 0.8 + r() * 0.9]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = prism(x, y); H.set(x, y, p.f < 0 ? 0 : Math.sin(p.f * Math.PI) * 0.5); }
    return bake(H, (x, y) => {
      const p = prism(x, y), dx = x + 0.5 - 32, dy = y + 0.5 - 32;
      if (bugs.some(([bx, by, s]) => Math.hypot((x - bx) / 1.6, y - by) < s)) return [52, 48, 40];
      let c = mix([174, 182, 170], [152, 160, 148], smooth(10, 30, p.d) * 0.6);
      if (p.f >= 0) c = shade(c, 0.94 + p.f * 0.1);
      if (p.f >= 0 && p.f < 0.18) c = mix(c, [196, 194, 182], Math.max(0, 0.4 + dust(x, y)) * 0.6);
      const gl = smooth(6, 12, Math.hypot(dx + 13, dy + 13)) < 1 ? 1 - smooth(6, 12, Math.hypot(dx + 13, dy + 13)) : 0;
      return gl > 0 ? mix(c, [238, 240, 236], gl * 0.45) : c;
    }, 0.35, { gloss: 0.25, cavity: 0.1 });
  };
  // Cast lamp base: sand-cast aluminium painted black, 64 px a block; the casting's sand grain under a thin
  // semi-gloss coat, a few chips at proud spots showing silver metal, dust lying on it.
  T['plant_fittings/cast_black'] = () => {
    const H = field(W, W), sand = fbm(3891, W, W, [2, 1], [1, 0.7]), lump = fbm(3892, W, W, [16, 6], [1, 0.5]), dust = fbm(3893, W, W, [24, 8], [1, 0.5]);
    const dm = damage(3, 3894, 1.1, 1.8, 0, null, 0);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, sand(x, y) * 0.35 + lump(x, y) * 0.8 + dh(dm.inside(x, y)));
    return bake(H, (x, y) => {
      if (dm.inside(x, y) >= 2) return [104, 106, 104];
      return mix(shade([40, 40, 42], 1 + sand(x, y) * 0.2), [86, 84, 80], Math.max(0, dust(x, y) + 0.1) * 0.4);
    }, 0.8, { gloss: 0.3, cavity: 0.18 });
  };

  const MAT = {
    en: { tex: 'plant_fittings/enamel', P: 16 }, zn: { tex: 'plant_fittings/zinc', P: 16 }, bm: { tex: 'plant_fittings/beam', P: 16 },
    bmh: { tex: 'plant_fittings/beam_hazard', P: 16 }, fa: { tex: 'plant_fittings/first_aid', P: 16 }, cb: { tex: 'plant_fittings/cast_black', P: 16 },
    ox: { tex: 'plant_fittings/cyl_oxygen', P: 16 }, ac: { tex: 'plant_fittings/cyl_acetylene', P: 16 }, pr: { tex: 'plant_fittings/cyl_propane', P: 16 },
    gl1: { tex: 'plant_fittings/glass_lit', P: 16 }, gl0: { tex: 'plant_fittings/glass_off', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function cabinet() {
    const m = mk('plant_fittings/enamel');
    m.box('plinth', [0, 0, 0.5], [16, 1, 15.5], 'soot');
    m.plate('body', [0, 1, 0.5], [16, 16, 16], 'en', 'north', 'plant_fittings/cabinet_door');
    for (const y of [3, 12]) m.box(`hinge_${y}`, [15.6, y, 0.2], [16, y + 2, 0.5], 'st', { split: '' });
    m.box('handle_w', [6.2, 7.2, 0], [6.8, 9.6, 0.5], 'soot', { split: '' });
    m.box('handle_e', [9.2, 7.2, 0], [9.8, 9.6, 0.5], 'soot', { split: '' });
    m.box('gland_plate', [3, 15.6, 6], [13, 16, 12], 'ci', { split: '' });
    return m;
  }

  function conduit(vertical) {
    const m = mk('plant_fittings/zinc');
    if (vertical) {
      m.prismY('pipe', [8, 15], 0.8, 0, 16, 'zn');
      for (const y of [2, 13]) m.box(`clip_${y}`, [6.5, y, 14.5], [9.5, y + 1, 16], 'st', { split: '' });
      m.box('coupling', [7, 7.4, 14], [9, 8.6, 16], 'zn', { split: '' });
    } else {
      m.prism('pipe', 'x', [8, 15], 0.8, 0, 16, 'zn');
      for (const x of [2, 13]) m.box(`clip_${x}`, [x, 6.5, 14.5], [x + 1, 9.5, 16], 'st', { split: '' });
      m.box('coupling', [7.4, 7, 14], [8.6, 9, 16], 'zn', { split: '' });
    }
    return m;
  }

  function column() {
    const m = mk('plant_fittings/beam');
    for (const z of [3, 12]) m.box(`flange_${z}`, [3, 0, z], [13, 16, z + 1], 'bm', { face: { north: 'bmh', south: 'bmh' } });
    m.box('web', [7.5, 0, 4], [8.5, 16, 12], 'bm');
    m.box('stiffener', [4, 8, 4], [12, 8.5, 12], 'bm', { split: '' });
    m.box('base_plate', [2, 0, 2], [14, 0.6, 14], 'ci', { split: '' });
    for (const [x, z] of [[2.6, 2.6], [12.4, 2.6], [2.6, 12.4], [12.4, 12.4]]) m.box(`anchor_${x}_${z}`, [x - 0.4, 0.6, z - 0.4], [x + 0.4, 1.2, z + 0.4], 'st', { split: '' });
    return m;
  }

  function cylinders() {
    const m = mk('plant_fittings/zinc');
    m.box('back', [0, 0, 14.5], [16, 15, 16], 'zn');
    m.box('floor', [0, 0, 7], [16, 0.5, 14.5], 'zn', { split: '' });
    for (const [x, mat] of [[3, 'ox'], [8, 'ac'], [13, 'pr']]) {
      m.prismY(`cyl_${mat}`, [x, 10.5], 2, 0.5, 12, mat);
      m.prismY(`shoulder_${mat}`, [x, 10.5], 1.4, 12, 13, mat, { cap: 'plant_fittings/glass_off' });
      m.prismY(`valve_${mat}`, [x, 10.5], 0.5, 13, 14.5, 'br');
    }
    m.box('chain', [0.5, 9, 8.2], [15.5, 9.4, 8.5], 'st', { split: '' });
    return m;
  }

  function firstAid() {
    const m = mk('plant_fittings/first_aid');
    m.plate('box', [4, 5, 14], [12, 11, 16], 'en', 'north', 'plant_fittings/first_aid', { face: { up: 'fa', down: 'fa', east: 'fa', west: 'fa' } });
    m.box('catch', [7.6, 10.4, 13.8], [8.4, 11, 14], 'st', { split: '' });
    return m;
  }

  function bulkhead(lit) {
    const m = mk('plant_fittings/cast_black');
    m.prism('base', 'z', [8, 8], 3.2, 14.5, 16, 'cb', { ends: ['north'] });
    m.prism(`${lit ? 'glow_' : ''}glass`, 'z', [8, 8], 2.6, 13, 14.5, lit ? 'gl1' : 'gl0');
    m.disc(`${lit ? 'glow_' : ''}glass_face`, 'z', [8, 8], 2.6, 12.95, 13.05, lit ? 'gl1' : 'gl0', `plant_fittings/${lit ? 'glass_lit' : 'glass_off'}`, 'north');
    m.box('bar_h', [4.5, 7.6, 12.6], [11.5, 8.4, 13], 'cb', { split: '' });
    m.box('bar_v', [7.6, 4.5, 12.6], [8.4, 11.5, 13], 'cb', { split: '' });
    return m;
  }

  const BUILDS = {
    electrical_cabinet: { model: cabinet },
    conduit: { model: () => conduit(false) },
    conduit_vertical: { model: () => conduit(true) },
    column_i_beam: { model: column },
    gas_cylinders: { model: cylinders },
    first_aid_box: { model: firstAid },
    lamp_bulkhead: { model: () => bulkhead(true) },
    lamp_bulkhead_off: { model: () => bulkhead(false) },
  };

  window.PLF = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'decor', id, BUILDS[id].java),
    preview(root) {
      let m = cabinet(), x = 0;
      for (const id of Object.keys(BUILDS).slice(1)) m = m.merge(BUILDS[id].model(), (x += 18), 0, 0, id + '_');
      return PCART.realize(root, m, 'plant_fittings_preview');
    },
  };
})();
