// Hand-painted relief surfaces at 64 px (4 px per model unit, PCART.relief) for the full-block decor, the
// ores and the oil-field strata (replaces the tex_decor.py, tex_zdecor.py, tex_metallurgy*.py, tex_oilgas.py and
// tex_fuelcycle.py placeholders of the same names). Models stay as they were: decor and strata are full cubes,
// metal ores are the host stone with an overlay (alpha) of the mineral.
// Load inside Blockbench desktop (or any Electron/Node with a canvas), after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/decor/surfaces.author.js', 'utf8'))
//   SURF.paint('<repo>')
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, vnoise, grain, writePng } = PCART;
  const { wrap, ramp, smooth, cells, LIGHT, fbm, field, blurred, bake, shade, lumps } = PCART.relief;
  const T = {};
  // 64 px a block (4 px per model unit), every texture a height field plus an albedo lit from the top left and baked
  // in (PCART.relief; reference: the bloomery in smithy/smithy.author.js). All of them tile by world position, so
  // every mark wraps round the tile edges.
  const W = 64, I = (x, y) => wrap(y, W) * W + wrap(x, W);
  const near = (d, n) => { d = ((d % n) + n) % n; return d > n / 2 ? d - n : d; };

  // ---------------------------------------------------------------- shared marks
  // Value noise stretched kx times along x and ky times along y (streaks, laminae), still wrapping at 64 px.
  function aniso(seed, cs, amps, kx, ky) {
    const r = rng(seed), ns = cs.map((c) => vnoise(r, W / kx, W / ky, c));
    return (x, y) => { let s = 0; for (let i = 0; i < ns.length; i++) s += (ns[i](x / kx, y / ky) - 0.5) * amps[i]; return s; };
  }
  // Round pits (air bugholes, pinholes, dents): depth 0..1 and whether the pit is open (not bridged by paint).
  function pits(n, seed, rmin, rmax, openShare = 0.4) {
    const r = rng(seed), D = new Float32Array(W * W), O = new Uint8Array(W * W);
    for (let i = 0; i < n; i++) {
      const cx = r() * W, cy = r() * W, pr = rmin + r() * r() * (rmax - rmin), open = r() < openShare;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const px = Math.floor(cx) + dx, py = Math.floor(cy) + dy, d = Math.hypot(px + 0.5 - cx, py + 0.5 - cy);
        if (d < pr) { const k = I(px, py), v = 1 - d / pr; if (v > D[k]) { D[k] = v; O[k] = open ? 1 : 0; } }
      }
    }
    return { d: (x, y) => D[I(x, y)], open: (x, y) => O[I(x, y)] === 1 && D[I(x, y)] > 0.25 };
  }
  // Paint knocked off in irregular flakes: 0 paint, 1 the lifted rim, 2 the bare ground under it.
  function flakes(n, seed, rmin, rmax, where) {
    const r = rng(seed), warp = fbm(seed + 1, W, W, [6, 3], [1, 0.7]), C = new Uint8Array(W * W);
    for (let i = 0; i < n; i++) {
      const [cx, cy] = where ? where(r) : [r() * W, r() * W], rad = rmin + r() * r() * (rmax - rmin), e = Math.ceil(rad * 1.6) + 2;
      for (let dy = -e; dy <= e; dy++) for (let dx = -e; dx <= e; dx++) {
        const d = Math.hypot(dx, dy) / rad + warp(cx + dx, cy + dy) * 0.9, k = I(cx + dx, cy + dy), v = d < 1 ? 2 : d < 1.3 ? 1 : 0;
        if (v > C[k]) C[k] = v;
      }
    }
    return (x, y) => C[I(x, y)];
  }
  // Short curved rubber marks (heels, trolley wheels): 0..1.
  function scuffs(n, seed) {
    const r = rng(seed), S = new Float32Array(W * W);
    for (let i = 0; i < n; i++) {
      const cx = r() * W, cy = r() * W, R = 5 + r() * 10, a0 = r() * 6.28, span = 0.3 + r() * 0.5, wd = 0.4 + r() * 0.5;
      for (let t = 0; t <= 1; t += 0.02) {
        const a = a0 + span * t, x = cx + Math.cos(a) * R, y = cy + Math.sin(a) * R, v = Math.sin(Math.PI * t);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const d = Math.hypot(Math.round(x) + dx - x, Math.round(y) + dy - y), k = I(Math.round(x) + dx, Math.round(y) + dy);
          if (d <= wd + 0.6) S[k] = Math.max(S[k], v * (d <= wd ? 1 : 0.4));
        }
      }
    }
    return (x, y) => S[I(x, y)];
  }
  const withAlpha = (im, A) => { for (let i = 0; i < W * W; i++) im.d[i * 4 + 3] = A(i % W, Math.floor(i / W)); return im; };
  // Bake twice and take the glossy bake where `shiny` says so (metallic grains in dull rock, vitrain in coal).
  function bake2(H, albedo, k, o, gloss, shiny) {
    const a = bake(H, albedo, k, o), b = bake(H, albedo, k, Object.assign({}, o, { gloss }));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (shiny(x, y)) for (let c = 0; c < 4; c++) a.d[(y * W + x) * 4 + c] = b.d[(y * W + x) * 4 + c];
    return a;
  }

  // ---------------------------------------------------------------- room finishes
  // Painted concrete: concrete cast against horizontal formwork boards (six boards 10-12 px, 16-19 cm, each a little
  // proud or sunk of the next, the wood grain printed into its face, a thin fin where grout ran into the board joint),
  // air bugholes the paint bridged or left open, roller stipple, knocks chipped back to grey concrete, and on floors
  // the black marks of heels and trolley wheels.
  const paintedConcrete = (base, seed, nChips, nScuffs) => () => {
    const H = field(W, W), r = rng(seed), widths = [10, 11, 10, 12, 10, 11], B = [], lev = [];
    let y0 = 0;
    for (const b of widths) { B.push(y0); lev.push((r() - 0.5) * 0.14); y0 += b; }
    B.push(W);
    const board = (y) => { let i = 0; while (y >= B[i + 1]) i++; return i; };
    const wood = aniso(seed + 1, [8, 3], [1, 0.6], 8, 1), stip = fbm(seed + 2, W, W, [2], [1]), tone = fbm(seed + 3, W, W, [32, 12], [1, 0.5]);
    const pit = pits(18, seed + 4, 0.7, 1.6, 0.35), fl = flakes(nChips, seed + 5, 1.2, 3.4), sc = scuffs(nScuffs, seed + 6), fin = fbm(seed + 7, W, 1, [6], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = board(y), f = fl(x, y);
      let h = lev[b] + wood(x, y) * 0.12 + stip(x, y) * 0.05 - pit.d(x, y) * 0.9;
      if (y === B[b] && fin(x, 0) > 0.05) h += 0.14;
      H.set(x, y, h + (f === 2 ? -0.35 : f === 1 ? 0.1 : 0));
    }
    return bake(H, (x, y) => {
      const f = fl(x, y);
      if (f === 2) return shade([150, 148, 142], 1 + stip(x, y) * 0.3);
      let c = shade(base, 1 + tone(x, y) * 0.06);
      if (pit.open(x, y)) c = shade(c, 0.62);
      const s = sc(x, y);
      return s > 0 ? mix(c, [58, 56, 54], s * 0.35) : c;
    }, 0.7, { cavity: 0.15 });
  };
  T['decor/painted_concrete'] = paintedConcrete([170, 172, 166], 16101, 4, 0);
  T['decor/painted_concrete_red'] = paintedConcrete([150, 58, 46], 16102, 7, 2);
  T['decor/painted_concrete_yellow'] = paintedConcrete([206, 170, 60], 16103, 9, 4);
  // Two-tone wall of Soviet plant rooms on lime plaster (trowel waves, the sand in it): lime whitewash above, matte and
  // chalky with the crossing strokes of the wide brush; gloss oil paint dado below, the brush drawn along the wall;
  // the dark dividing line painted by hand, wavering; scuffs and chips on the dado showing white plaster.
  const twoTone = (dado, seed) => () => {
    const H = field(W, W), trow = fbm(seed, W, W, [32, 16], [1, 0.5]), sand = fbm(seed + 1, W, W, [2, 1], [1, 0.6]);
    const limeA = aniso(seed + 2, [8, 4], [1, 0.5], 4, 1), limeB = aniso(seed + 3, [8, 4], [1, 0.5], 1, 4);
    const brush = aniso(seed + 4, [6, 2], [1, 0.5], 8, 1), edge = fbm(seed + 5, W, 1, [8], [1]), tone = fbm(seed + 6, W, W, [24], [1]);
    const fl = flakes(4, seed + 7, 1.6, 3, (q) => [q() * W, 40 + q() * 22]), sc = scuffs(3, seed + 8);
    const top = (x) => 34 + edge(x, 0) * 0.9;
    const zone = (x, y) => y < top(x) ? 0 : y < top(x) + 2 ? 1 : 2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const z = zone(x, y);
      H.set(x, y, trow(x, y) * 0.6 + (z === 0 ? sand(x, y) * 0.08 + limeA(x, y) * 0.05 : sand(x, y) * 0.04 + brush(x, y) * 0.06 + 0.12) - (z === 2 && fl(x, y) === 2 ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      const z = zone(x, y);
      if (z === 0) return shade([224, 223, 214], 1 + (limeA(x, y) + limeB(x, y)) * 0.05);
      if (z === 1) return [40, 42, 44];
      if (fl(x, y) === 2) return [214, 212, 204];
      const c = shade(dado, 1 + brush(x, y) * 0.05 + tone(x, y) * 0.04), s = y > 44 ? sc(x, y) : 0;
      return s > 0 ? mix(c, [50, 48, 46], s * 0.35) : c;
    }, 0.6, { cavity: 0.1, gloss: 0.1 });
  };
  T['decor/painted_concrete_two_tone'] = twoTone([62, 110, 84], 16111);
  T['decor/painted_concrete_two_tone_beige'] = twoTone([196, 172, 128], 16112);
  T['decor/painted_concrete_two_tone_blue'] = twoTone([70, 108, 150], 16113);
  // Glazed ceramic wall tiles, 16 px (25 cm), recessed cement grout: each tile set a hair out of plane so it takes
  // the light its own way, the glaze rolling over the rounded edges and catching a highlight there, soft reflections
  // drifting across the wall, a little batch-to-batch tone, crazing in the glaze of a few old tiles, one corner
  // chipped to the buff biscuit.
  const glazed = (base, grout, seed, crazed) => () => {
    const H = field(W, W), r = rng(seed), wav = fbm(seed + 1, W, W, [16, 6], [1, 0.5]), refl = fbm(seed + 2, W, W, [48, 24], [1, 0.4]);
    const gt = fbm(seed + 3, W, W, [8, 3], [1, 0.5]), cr = cells(W, W, 70, seed + 4), tl = [];
    for (let i = 0; i < 16; i++) tl.push({ ax: (r() - 0.5) * 0.05, ay: (r() - 0.5) * 0.05, t: (r() - 0.5) * 0.05 });
    const chipped = Math.floor(r() * 16);
    const at = (x, y) => { const u = wrap(x, W) % 16, v = wrap(y, W) % 16; return { u, v, id: (wrap(x, W) >> 4) + 4 * (wrap(y, W) >> 4), grout: u === 15 || v === 15, e: Math.min(u + 0.5, 14.5 - u, v + 0.5, 14.5 - v) }; };
    const chip = (p) => p.id === chipped && p.u + p.v < 3.5;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y), t = tl[p.id];
      H.set(x, y, p.grout ? -0.5 + gt(x, y) * 0.1 : Math.min(1, p.e / 1.2) * 0.55 + t.ax * (p.u - 7) + t.ay * (p.v - 7) + wav(x, y) * 0.12 - (chip(p) ? 0.6 : 0));
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.grout) return shade(grout, 1 + gt(x, y) * 0.12);
      if (chip(p)) return [204, 180, 150];
      let c = shade(base, 1 + tl[p.id].t);
      if (crazed.includes(p.id) && cr(x, y).gap < 0.45) c = shade(c, 0.86);
      return mix(c, [252, 252, 250], smooth(0.1, 0.4, refl(x, y)) * 0.3);
    }, 0.7, { gloss: 0.55, cavity: 0.15 });
  };
  T['decor/tile_white'] = glazed([224, 226, 222], [168, 168, 162], 16121, [5, 14]);
  T['decor/tile_blue'] = glazed([126, 162, 196], [168, 172, 172], 16122, [9]);
  T['decor/tile_green'] = glazed([130, 178, 146], [168, 172, 168], 16123, [2, 11]);
  // Porcelain stoneware floor tiles, 32 px (50 cm), unglazed and through-body coloured: a soft cloud in the body,
  // the salt-and-pepper flecks of the mix (sparse, of several sizes), slight lippage between tiles, eased edges,
  // dark grout, a polish worn in by feet.
  const porcelain = (base, grout, seed) => () => {
    const H = field(W, W), r = rng(seed), sp = cells(W, W, 1100, seed + 1), cloud = fbm(seed + 2, W, W, [32, 12], [1, 0.5]);
    const pol = fbm(seed + 3, W, W, [24, 8], [1, 0.4]), gd = fbm(seed + 4, W, W, [6, 2], [1, 0.5]), lev = [0, 0.35, 0.1, 0.25].map((v) => v * (0.5 + r()));
    const at = (x, y) => { const u = wrap(x, W) % 32, v = wrap(y, W) % 32; return { u, v, id: (wrap(x, W) >> 5) + 2 * (wrap(y, W) >> 5), grout: u >= 30 || v >= 30, e: Math.min(u + 0.5, 29.5 - u, v + 0.5, 29.5 - v) }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = at(x, y); H.set(x, y, p.grout ? -0.8 + gd(x, y) * 0.1 : lev[p.id] + Math.min(1, p.e / 1.2) * 0.5); }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.grout) return shade(grout, 1 + gd(x, y) * 0.15);
      const q = sp(x, y);
      let c = shade(base, 1 + cloud(x, y) * 0.07);
      if (q.site.v < 0.1) c = shade(c, 0.78 + q.site.u * 0.1);
      else if (q.site.v < 0.17) c = shade(c, 1.08);
      return mix(c, [236, 234, 228], smooth(0.1, 0.45, pol(x, y)) * 0.12);
    }, 0.6, { cavity: 0.12, gloss: 0.1 });
  };
  T['decor/porcelain_tile'] = porcelain([150, 152, 150], [92, 94, 92], 16124);
  T['decor/porcelain_tile_beige'] = porcelain([196, 180, 150], [126, 116, 98], 16125);
  // Sheet linoleum: the marbled mix drawn out in streaks along the calender, the heat-welded seam at the sheet edge,
  // dents from chair feet, black heel scuffs, wax sheen.
  const linoleum = (base, vein, seed) => () => {
    const H = field(W, W), m1 = aniso(seed, [16, 8, 4], [1, 0.6, 0.35], 1, 5), m2 = aniso(seed + 1, [4, 2], [1, 0.6], 1, 2), sheen = fbm(seed + 2, W, W, [32, 16], [1, 0.4]);
    const dents = pits(4, seed + 3, 1, 1.6, 0), sc = scuffs(5, seed + 4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (x === 0 ? 0.3 : 0) - dents.d(x, y) * 0.5 + m2(x, y) * 0.03);
    return bake(H, (x, y) => {
      const v = m1(x, y) + m2(x, y) * 0.4;
      let c = mix(base, vein, smooth(-0.05, 0.35, v) * 0.6);
      if (v < -0.32) c = shade(c, 0.9);
      if (x === 0) c = shade(mix(base, vein, 0.5), 0.92);
      const s = sc(x, y);
      if (s > 0) c = mix(c, [52, 50, 48], s * 0.4);
      return mix(c, [240, 240, 236], smooth(0.1, 0.4, sheen(x, y)) * 0.08);
    }, 0.5, { cavity: 0.1, gloss: 0.25 });
  };
  T['decor/linoleum_control'] = linoleum([120, 128, 120], [160, 168, 160], 16131);
  T['decor/linoleum_control_beige'] = linoleum([194, 174, 138], [222, 206, 172], 16132);
  // Oak herringbone parquet, staves 8 x 32 px (12.5 x 50 cm) laid in the classic zigzag: each stave its own tone and
  // figure running along it, a few silver ray flecks, thin dark joints, a lacquer sheen.
  T['decor/linoleum_control_parquet'] = () => {
    const H = field(W, W), r = rng(16133), warp = fbm(16134, W, W, [16, 6], [1, 0.5]), fine = fbm(16135, W, W, [3], [1]), st = [];
    for (let i = 0; i < 16; i++) st.push([r(), r(), r() * 8, r() < 0.3]);
    const plank = (x, y) => {
      x = wrap(x, W); y = wrap(y, W);
      const cx = x >> 3, cy = y >> 3, t = wrap(cx - cy, 8);
      if (t < 4) return { id: cy, along: t * 8 + (x & 7), across: y & 7 };
      return { id: 8 + wrap(cy + t - 4, 8), along: (7 - t) * 8 + (y & 7), across: x & 7 };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = plank(x, y); H.set(x, y, (p.across === 0 || p.along === 0 ? -0.6 : 0) + fine(x, y) * 0.04); }
    return bake(H, (x, y) => {
      const p = plank(x, y), s = st[p.id];
      if (p.across === 0 || p.along === 0) return [58, 40, 26];
      const fig = Math.sin((p.across + warp(x, y) * 2.2 + s[2] + Math.sin(p.along * 0.15 + s[2]) * 1.5) * 1.9);
      let c = mix([158, 110, 68], [190, 140, 90], s[0]);
      c = shade(c, 0.92 + s[1] * 0.1 + fig * 0.05);
      if (s[3] && Math.sin(p.along * 1.3 + p.across * 2.7 + s[2] * 3) > 0.97) c = mix(c, [200, 166, 118], 0.3);
      return c;
    }, 0.5, { cavity: 0.1, gloss: 0.2 });
  };
  // Mineral-fibre ceiling tile in its T-bar grid: off-white, the worm-like fissures and pinholes of the fibre board,
  // the white painted flange of the T-bar along two edges (it hangs lowest) with the tile's reveal in its shadow.
  T['decor/ceiling_tile'] = () => {
    const H = field(W, W), r = rng(16141), F = new Uint8Array(W * W), base = fbm(16142, W, W, [16, 6], [1, 0.5]), fine = fbm(16143, W, W, [2], [1]);
    for (let i = 0; i < 34; i++) {
      let x = r() * W, y = r() * W, a = r() * 6.28;
      const len = 2 + Math.floor(r() * 5);
      for (let s = 0; s < len; s++) { F[I(x, y)] = 1; a += (r() - 0.5) * 1.2; x += Math.cos(a); y += Math.sin(a); }
    }
    const pin = pits(60, 16144, 0.5, 1.1, 1), bar = (x, y) => wrap(x, W) < 2 || wrap(y, W) < 2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, bar(x, y) ? 1.2 : base(x, y) * 0.25 + fine(x, y) * 0.05 - F[I(x, y)] * 0.35 - pin.d(x, y) * 0.5 - (wrap(x, W) === 2 || wrap(y, W) === 2 ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      if (bar(x, y)) return [226, 228, 228];
      if (F[I(x, y)]) return [214, 210, 200];
      if (pin.d(x, y) > 0.3) return [194, 192, 184];
      return shade([234, 232, 224], 1 + base(x, y) * 0.04);
    }, 0.6, { cavity: 0.15 });
  };
  // Trapezoidal profiled sheet, 16 px pitch (25 cm), ribs upright: flat crest, sloping webs, the trough with its small
  // stiffening rib; self-drilling screws with sealing washers in the troughs on two girt lines, rust running down from
  // each, rain streaks washed down the troughs, a dent. Galvanised: faint spangle and white rust; painted: the colour
  // chalked paler on the sunny crests, a few scratches through to the zinc.
  const corrugated = (base, seed, zinc) => () => {
    const H = field(W, W), r = rng(seed), rain = aniso(seed + 1, [8, 3], [1, 0.6], 1, 8), tone = fbm(seed + 2, W, W, [32, 12], [1, 0.5]);
    const sp = zinc ? cells(W, W, 120, seed + 3) : null, wr = fbm(seed + 4, W, W, [10, 4], [1, 0.6]), dent = [r() * W, r() * W];
    const pf = (x) => wrap(x, 16) + 0.5;
    const prof = (x) => { const p = pf(x); return p < 5 ? 2.4 : p < 8 ? 2.4 * (8 - p) / 3 : p < 13 ? (Math.abs(p - 10.5) < 0.8 ? 0.35 : 0) : 2.4 * (p - 13) / 3; };
    const screws = [];
    for (let k = 0; k < 4; k++) for (const y of [6, 57]) screws.push([k * 16 + 10.5, y + 0.5]);
    const scr = (x, y) => { for (const [sx, sy] of screws) { const d = Math.hypot(near(x + 0.5 - sx, W), near(y + 0.5 - sy, W)); if (d < 1.9) return d; } return -1; };
    const run = (x, y) => { let v = 0; for (const [sx, sy] of screws) { const dx = Math.abs(near(x + 0.5 - sx, W)), dy = near(y + 0.5 - sy, W); if (dy > 1.5 && dy < 22 && dx < 1.3) v = Math.max(v, (1 - dy / 22) * (1 - dx / 1.5)); } return v; };
    const sc = [];
    for (let i = 0; i < 3; i++) sc.push([r() * W, r() * W, 4 + r() * 8, r() < 0.5 ? 1 : -1]);
    const scratch = (x, y) => !zinc && sc.some(([sx, sy, l, s]) => { const t = near(x - sx, W); return t >= 0 && t < l && Math.abs(near(y - sy - s * t * 0.4, W)) < 0.5; });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = scr(x, y), dd = near(x - dent[0], W) ** 2 + near(y - dent[1], W) ** 2;
      H.set(x, y, prof(x) - 0.8 * Math.exp(-dd / 18) + (d >= 0 ? (d < 1 ? 0.9 : 0.5) : 0));
    }
    return bake(H, (x, y) => {
      const d = scr(x, y);
      if (d >= 0) return d < 1 ? [158, 160, 158] : zinc ? [96, 98, 98] : [36, 36, 38];
      if (scratch(x, y)) return [176, 180, 180];
      let c = shade(base, 1 + tone(x, y) * 0.05);
      if (zinc) c = shade(c, 0.97 + sp(x, y).site.v * 0.06);
      const p = pf(x);
      if (p < 5) c = zinc ? shade(c, 0.97) : mix(c, [206, 206, 200], 0.12);
      const rn = rain(x, y) + (prof(x) < 0.5 ? 0.15 : 0);
      if (rn > 0.1) c = shade(c, 1 - Math.min(0.14, (rn - 0.1) * 0.5));
      c = mix(c, [128, 72, 40], run(x, y) * 0.5);
      if (zinc && wr(x, y) > 0.3) c = mix(c, [210, 210, 202], Math.min(0.5, (wr(x, y) - 0.3) * 2));
      return c;
    }, 0.6, { cavity: 0.12, gloss: zinc ? 0.15 : 0.1 });
  };
  T['decor/corrugated_steel'] = corrugated([166, 172, 174], 16151, true);
  T['decor/corrugated_steel_blue'] = corrugated([72, 108, 154], 16152, false);
  T['decor/corrugated_steel_green'] = corrugated([82, 132, 100], 16153, false);
  T['decor/corrugated_steel_red'] = corrugated([158, 64, 52], 16154, false);
  T['decor/corrugated_steel_white'] = corrugated([236, 238, 234], 16155, false);
  // Glass blocks, four to a block (32 px each) in white cement mortar: the thick pressed side walls round the edge,
  // the wavy flutes pressed into the inner faces bending the light into bright and dark streaks, a glint on the
  // rounded rims; clear glass lets the light through (alpha 120 in the middle), frosted is acid-etched milky.
  const glassBlock = (frosted, seed) => () => {
    const H = field(W, W), wv = fbm(seed + 1, W, W, [16, 8], [1, 0.5]), sand = fbm(seed + 2, W, W, [2], [1]), dirt = fbm(seed + 3, W, W, [12, 4], [1, 0.5]);
    const at = (x, y) => { const u = wrap(x, W) % 32, v = wrap(y, W) % 32; return { mortar: u < 2 || v < 2 || u > 29 || v > 29, edge: u < 6 || v < 6 || u > 25 || v > 25, e: Math.min(u - 1.5, v - 1.5, 30.5 - u, 30.5 - v) }; };
    const rib = (x, y) => Math.sin((wrap(x, W) % 32 + wv(x, y) * 3) * 2 * Math.PI / 5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      H.set(x, y, p.mortar ? -1 + sand(x, y) * 0.2 : Math.min(1, p.e / 3) * 1.5 + rib(x, y) * (frosted ? 0.1 : 0.25));
    }
    const im = bake(H, (x, y) => {
      const p = at(x, y);
      if (p.mortar) return shade([182, 180, 172], 1 + sand(x, y) * 0.12 - Math.max(0, dirt(x, y)) * 0.15);
      if (frosted) return shade([236, 242, 244], 1 + rib(x, y) * 0.02 - (p.edge ? 0.05 : 0));
      return shade([194, 222, 230], 1 + rib(x, y) * 0.06 - (p.edge ? 0.08 : 0));
    }, 0.6, { cavity: 0.1, gloss: 0.4 });
    return withAlpha(im, (x, y) => { const p = at(x, y); return p.mortar ? 255 : frosted ? (p.edge ? 236 : 214) : (p.edge ? 200 : Math.round(120 + rib(x, y) * 14)); });
  };
  T['decor/glass_block'] = glassBlock(false, 16161);
  T['decor/glass_block_frosted'] = glassBlock(true, 16162);

  // ---------------------------------------------------------------- rock and ore
  // Host rock, 64 px a block: a rough broken face of fine-grained grey granodiorite (a few broad fracture facets
  // tilted their own ways, softened), the grain of feldspar, quartz and dark mica 2-4 px across, a hairline joint.
  // The deepslate host is a dark schist instead: irregular foliation planes along the bedding with mica glinting.
  function rock(base, seed, deep) {
    const H = field(W, W), rough = fbm(seed + 1, W, W, [32, 16, 8, 4, 2], [1.2, 0.8, 0.5, 0.28, 0.14]), gr = cells(W, W, 380, seed + 2);
    const fac = cells(W, W, 7, seed + 3), FH = field(W, W), fol = aniso(seed + 4, [16, 8, 4], [1, 0.6, 0.35], 6, 1);
    const jw = fbm(seed + 5, W, 1, [16, 6], [1, 0.5]), j0 = 10 + (seed % 37);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const f = fac(x, y); FH.set(x, y, (f.site.v - 0.5) * 0.08 * f.sdx + (f.site.u - 0.5) * 0.08 * f.sdy); }
    const fs = blurred(FH, 2);
    const jx = (seed * 7) % W, joint = (x, y) => wrap(x - jx, W) < 26 && Math.abs(near(y - j0 - Math.sin(2 * Math.PI * x / W + seed) * 3 - jw(x, 0) * 3, W)) < 0.5;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = deep ? rough(x, y) * 0.5 + fol(x, y) * 1.6 + fs(x, y) * 0.5 : rough(x, y) + fs(x, y);
      if (joint(x, y)) h -= 0.45;
      H.set(x, y, h);
    }
    const col = (x, y) => {
      if (joint(x, y)) return shade(base, 0.74);
      const q = gr(x, y), v = q.site.v;
      if (deep) {
        const c = shade(base, 1 + fol(x, y) * 0.14 + (q.site.u - 0.5) * 0.06);
        return v < 0.04 ? mix(c, [150, 150, 160], 0.35) : c;
      }
      if (v < 0.09) return shade(base, 0.66 + q.site.u * 0.1);
      if (v < 0.3) return mix(shade(base, 1.08), [196, 186, 172], 0.1);
      return shade(base, 0.96 + q.site.u * 0.08 + rough(x, y) * 0.05);
    };
    return { H, col };
  }
  // Mineral crystals in clusters. Each spec: { seed, n, clusters (or centres), spread, size: [min, max], shape: cube
  // (a square face, galena, pyrite, fluorite), blade (barite, specularite), hex (molybdenite), blob (rounded grains,
  // botryoidal masses), pal: [dark, mid, light], gloss, paint(g, u, v, e) optional }. Every crystal gets its own tilt,
  // so neighbouring faces catch the light differently.
  function crystals(specs) {
    const M = new Int32Array(W * W).fill(-1), MH = new Float32Array(W * W), RIM = new Uint8Array(W * W);
    const U = new Float32Array(W * W), V = new Float32Array(W * W), E = new Float32Array(W * W), info = [];
    for (const s of specs) {
      const r = rng(s.seed), cl = s.centres || [];
      if (!s.centres) for (let i = 0; i < s.clusters; i++) cl.push([r() * W, r() * W]);
      for (let i = 0; i < s.n; i++) {
        const c = cl[i % cl.length], cx = c[0] + (r() + r() - 1) * s.spread, cy = c[1] + (r() + r() - 1) * s.spread;
        const size = s.size[0] + r() * r() * (s.size[1] - s.size[0]), ang = s.radial ? Math.atan2(cy - c[1], cx - c[0]) + (r() - 0.5) * 0.5 : r() * Math.PI, ca = Math.cos(ang), sa = Math.sin(ang);
        const g = { s, tone: r(), tx: (r() - 0.5) * 0.5, ty: (r() - 0.5) * 0.5, size }, k = info.length, ext = Math.ceil(size * 1.7) + 2;
        info.push(g);
        for (let dy = -ext; dy <= ext; dy++) for (let dx = -ext; dx <= ext; dx++) {
          const px = Math.floor(cx) + dx, py = Math.floor(cy) + dy, ox = px + 0.5 - cx, oy = py + 0.5 - cy;
          const u = ox * ca + oy * sa, v = -ox * sa + oy * ca, a = Math.abs(u), b = Math.abs(v);
          let e;
          if (s.shape === 'cube') e = Math.min(size / 2 - a, size / 2 - b);
          else if (s.shape === 'blade') e = Math.min(size * 1.5 - a, size * (s.wd || 0.32) - b);
          else if (s.shape === 'hex') e = Math.min(size / 2 - b, size / 2 - (a * 0.866 + b * 0.5));
          else e = size / 2 - Math.hypot(u, v * 1.2) * (1 + 0.22 * Math.sin(Math.atan2(v, u) * 3 + g.tone * 9));
          const idx = I(px, py);
          if (e > 0) {
            const h = 1 + Math.min(e, 1.2) * 0.8 + g.tx * u + g.ty * v + (s.shape === 'blob' ? Math.sqrt(e) * 0.6 : 0);
            if (M[idx] < 0 || h > MH[idx]) { M[idx] = k; MH[idx] = h; U[idx] = u; V[idx] = v; E[idx] = e; }
          } else if (e > -1.3) RIM[idx] = 1;
        }
      }
    }
    const at = (x, y) => { const k = M[I(x, y)]; return k < 0 ? null : info[k]; };
    const col = (x, y) => {
      const k = I(x, y), g = info[M[k]], s = g.s, u = U[k], v = V[k], e = E[k];
      if (s.paint) return s.paint(g, u, v, e, x, y);
      const c = mix(s.pal[1], s.pal[2], g.tone * 0.6);
      return e < 0.9 ? mix(c, s.pal[0], (0.9 - e) * 0.6) : c;
    };
    return { at, col, h: (x, y) => MH[I(x, y)], rim: (x, y) => RIM[I(x, y)] === 1 && M[I(x, y)] < 0 };
  }
  // A full ore block: host rock with the crystals set in it (a dark reaction rim round each grain), metallic and
  // glassy grains baked glossy.
  function ore(host, seed, deep, specs, k = 0.7) {
    const R = rock(host, seed, deep), X = crystals(specs), H = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, X.at(x, y) ? R.H.at(x, y) * 0.3 + X.h(x, y) : R.H.at(x, y) - (X.rim(x, y) ? 0.3 : 0));
    return bake2(H, (x, y) => X.at(x, y) ? X.col(x, y) : X.rim(x, y) ? shade(R.col(x, y), 0.8) : R.col(x, y), k, { cavity: 0.15 }, 0.55, (x, y) => { const g = X.at(x, y); return g && g.s.gloss; });
  }
  // An ore overlay (alpha), laid over the host stone by the ore models: the crystals only, a faint shadow rim round
  // each.
  function overlay(specs) {
    const X = crystals(specs), H = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, X.at(x, y) ? X.h(x, y) : 0);
    const im = bake2(H, (x, y) => X.at(x, y) ? X.col(x, y) : [24, 22, 20], 0.7, { cavity: 0.15 }, 0.55, (x, y) => { const g = X.at(x, y); return g && g.s.gloss; });
    return withAlpha(im, (x, y) => X.at(x, y) ? 255 : X.rim(x, y) ? 96 : 0);
  }
  const STONE = [128, 128, 126], DEEP = [76, 76, 82];
  // Galena: lead-grey cubes, bright metallic, the stepped cleavage showing as fine lines across the faces.
  const galena = (seed, pal) => ({ seed, n: 26, clusters: 4, spread: 8, size: [3, 8], shape: 'cube', pal, gloss: true,
    paint: (g, u, v, e) => { let c = mix(pal[1], pal[2], g.tone * 0.6); if (Math.abs(near(u + v * 0.3 + g.tone * 5, 3)) < 0.35) c = shade(c, 0.82); return e < 0.8 ? mix(c, pal[0], (0.8 - e) * 0.6) : c; } });
  T.galena_ore = () => ore(STONE, 16201, false, [galena(16191, [[70, 74, 82], [150, 156, 166], [210, 216, 224]])]);
  T.deepslate_galena_ore = () => ore(DEEP, 16202, true, [galena(16192, [[60, 64, 72], [140, 146, 156], [204, 210, 220]])]);
  // Pyrite: brassy cubes with the fine striations of the cube faces running across one way.
  const pyrite = (seed, pal) => ({ seed, n: 30, clusters: 5, spread: 7, size: [2.6, 7], shape: 'cube', pal, gloss: true,
    paint: (g, u, v, e) => { let c = mix(pal[1], pal[2], g.tone * 0.6); if (Math.sin(u * 3.2 + g.tone * 7) > 0.75) c = shade(c, 0.86); return e < 0.7 ? mix(c, pal[0], (0.7 - e) * 0.7) : c; } });
  T.pyrite_ore = () => ore(STONE, 16203, false, [pyrite(16193, [[120, 96, 34], [196, 166, 70], [236, 216, 124]])]);
  T.deepslate_pyrite_ore = () => ore(DEEP, 16204, true, [pyrite(16194, [[110, 88, 30], [190, 160, 64], [232, 210, 118]])]);
  // Uraninite: pitchblende, black botryoidal masses with a pitchy lustre, rimmed by flakes of yellow-green autunite.
  const urSpecs = (seed) => {
    const r = rng(seed), cen = [];
    for (let i = 0; i < 4; i++) cen.push([r() * W, r() * W]);
    return [
      { seed: seed + 1, n: 24, centres: cen, spread: 7, size: [3, 8], shape: 'blob', pal: [[14, 14, 16], [38, 38, 42], [64, 66, 70]], gloss: true },
      { seed: seed + 2, n: 30, centres: cen, spread: 12, size: [2, 4], shape: 'cube', pal: [[120, 136, 36], [176, 196, 62], [214, 230, 110]] },
    ];
  };
  T.uraninite_ore = () => ore(STONE, 16205, false, urSpecs(16206));
  T.deepslate_uraninite_ore = () => ore(DEEP, 16208, true, urSpecs(16209));
  // Fluorite: glassy cubes, purple with the darker colour zones along the crystal edges and a cleavage glint inside;
  // a few green ones.
  const fluo = (pal) => (g, u, v, e) => { let c = mix(pal[1], pal[2], g.tone * 0.5); if (e < 1.4) c = mix(c, pal[0], (1.4 - e) * 0.45); if (Math.abs(near(u + v + g.tone * 4, 4)) < 0.3) c = mix(c, [236, 232, 240], 0.35); return c; };
  T.fluorite_ore = () => ore(STONE, 16211, false, [
    { seed: 16212, n: 18, clusters: 4, spread: 8, size: [4, 9], shape: 'cube', pal: [[64, 36, 92], [128, 82, 164], [180, 146, 214]], gloss: true, paint: fluo([[64, 36, 92], [128, 82, 164], [180, 146, 214]]) },
    { seed: 16213, n: 7, clusters: 2, spread: 6, size: [3.5, 7], shape: 'cube', pal: [[36, 84, 64], [76, 144, 112], [146, 204, 172]], gloss: true, paint: fluo([[36, 84, 64], [76, 144, 112], [146, 204, 172]]) },
  ]);
  // Barite: white tabular blades radiating in rosettes (cockscomb barite) on a pale limestone host.
  T.barite_ore = () => ore([158, 154, 146], 16214, false, [{ seed: 16215, n: 24, clusters: 3, spread: 6, size: [3, 6], shape: 'blade', wd: 0.45, radial: true, pal: [[178, 174, 166], [222, 220, 212], [242, 240, 234]], gloss: true }]);
  // Bauxite: earthy red-brown clay rock full of pisoliths, round concretions 3-6 px with concentric shells, some
  // ochre, some dark, a few broken open to their rings.
  T.bauxite_ore = () => {
    const H = field(W, W), mat = fbm(16216, W, W, [16, 6, 2], [1, 0.6, 0.35]), pis = lumps(W, 46, 16217, 1.4, 3.2, 0.9);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = pis(x, y); H.set(x, y, mat(x, y) * 0.6 + (p.h > 0 ? 0.3 + p.h * (p.site.u > 0.8 ? 0.2 : 0.8) : 0)); }
    return bake(H, (x, y) => {
      const p = pis(x, y);
      if (p.h <= 0) return mix([142, 72, 40], [184, 110, 64], Math.max(0, Math.min(1, 0.5 + mat(x, y))));
      const d = Math.hypot(p.sdx, p.sdy) / p.site.rad;
      let c = p.site.v > 0.65 ? [198, 136, 78] : p.site.v > 0.3 ? [150, 74, 42] : [112, 52, 32];
      if (Math.sin(d * (p.site.u > 0.8 ? 14 : 8)) > 0.55) c = shade(c, 0.82);
      return c;
    }, 0.7, { cavity: 0.18 });
  };
  // Fireclay: pale grey-buff refractory clay in a cut face: smooth and dense with shallow conchoidal breaks, polygonal
  // shrinkage cracks, rusty iron mottling along the cracks, the brown traces of old roots.
  T.fireclay = () => {
    const H = field(W, W), r = rng(16218), cr = cells(W, W, 6, 16219), brk = fbm(16222, W, W, [16, 6], [1, 0.5]), sm = fbm(16220, W, W, [32, 12, 4], [1, 0.5, 0.2]), st = fbm(16221, W, W, [10, 4], [1, 0.6]);
    const RT = new Uint8Array(W * W);
    for (let i = 0; i < 5; i++) { let x = r() * W, y = r() * W, a = Math.PI / 2 + (r() - 0.5); for (let s = 0; s < 14 + r() * 10; s++) { RT[I(x, y)] = 1; a += (r() - 0.5) * 0.6; x += Math.cos(a); y += Math.sin(a); } }
    const crack = (x, y) => cr(x, y).gap < 0.6 && brk(x, y) > 0.2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const c = cr(x, y); H.set(x, y, sm(x, y) * 0.6 - Math.sqrt(Math.min(c.d, 14)) * 0.06 - (crack(x, y) ? 1 : 0) - RT[I(x, y)] * 0.2); }
    return bake(H, (x, y) => {
      const c = cr(x, y);
      if (crack(x, y)) return [164, 156, 138];
      let col = mix([206, 200, 182], [224, 218, 200], Math.max(0, Math.min(1, 0.5 + sm(x, y))));
      if (c.gap < 3 && brk(x, y) > 0 && st(x, y) > 0.15) col = mix(col, [196, 150, 92], 0.3);
      if (RT[I(x, y)]) col = mix(col, [150, 120, 86], 0.5);
      return col;
    }, 0.6, { cavity: 0.15 });
  };
  // Vein quartz: a milky quartz vein 20-26 px wide wandering down through the grey host, comb crystals grown in from
  // both walls, rusty iron-stained selvages, a seam of vugs down the middle with clear crystal points.
  T.vein_quartz = () => {
    const R = rock(STONE, 16222, false), H = field(W, W), comb = cells(W, W, 70, 16223, 0.35, 1), vug = fbm(16224, W, W, [8, 3], [1, 0.5]);
    const cw = fbm(16225, 1, W, [16, 8], [1, 0.5]), c = (y) => 28 + 5 * Math.sin(2 * Math.PI * y / W) + cw(0, y) * 6, hw = (y) => 11 + 2 * Math.sin(2 * Math.PI * 2 * y / W + 2);
    const pos = (x, y) => { const d = near(x + 0.5 - c(y), W); return { d, w: hw(y) - Math.abs(d) }; };
    const isVug = (x, y) => { const p = pos(x, y); return Math.abs(p.d) < 2 && vug(x, y) > 0.22; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = pos(x, y), q = comb(x, y);
      H.set(x, y, p.w < 0 ? R.H.at(x, y) : isVug(x, y) ? -1.2 + (q.gap > 1.5 ? 0.8 : 0) : 1 + (q.site.v - 0.5) * 0.3 * q.sdy + (q.gap < 0.6 ? -0.25 : 0));
    }
    return bake(H, (x, y) => {
      const p = pos(x, y), q = comb(x, y);
      if (p.w < 0) return p.w > -2.5 && vug(x, y + 20) > -0.1 ? mix(R.col(x, y), [150, 112, 76], 0.25) : R.col(x, y);
      if (isVug(x, y)) return q.gap > 1.5 ? [214, 218, 222] : [92, 88, 84];
      if (p.w < 1.4 && vug(x + 20, y) > -0.15) return mix([226, 224, 216], [196, 148, 96], 0.45);
      return shade(mix([232, 232, 226], [196, 198, 196], q.site.u > 0.75 ? 0.6 : 0), 0.93 + q.site.v * 0.1);
    }, 0.7, { cavity: 0.15, gloss: 0.3 });
  };
  T['common/metal_host_stone'] = () => { const R = rock(STONE, 16226, false); return bake(R.H, R.col, 0.7, { cavity: 0.15 }); };
  // Cap rock shale: dark grey, fissile, laminae 2-6 px each a step proud or sunk of the next where it split, a few
  // paler silty bands, partings dark.
  T.cap_rock_shale = () => {
    const H = field(W, W), r = rng(16231), warp = fbm(16232, W, W, [32, 12], [1, 0.5]), B = [0], lev = [], tone = [];
    while (B[B.length - 1] < W) { B.push(B[B.length - 1] + 2 + Math.floor(r() * 5)); lev.push(r() * 0.8); tone.push(r()); }
    B[B.length - 1] = W;
    const layer = (x, y) => { const yy = wrap(y + warp(x, y) * 3 + Math.sin(2 * Math.PI * x / W) * 1.5, W); let i = 0; while (yy >= B[i + 1]) i++; return { i, t: (yy - B[i]) / (B[i + 1] - B[i]) }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const l = layer(x, y); H.set(x, y, lev[l.i] + l.t * 0.3 - (l.t < 0.12 ? 0.6 : 0)); }
    return bake(H, (x, y) => {
      const l = layer(x, y);
      if (l.t < 0.12) return [42, 42, 46];
      return tone[l.i] > 0.82 ? [98, 96, 94] : shade([72, 72, 76], 0.9 + tone[l.i] * 0.2);
    }, 0.7, { cavity: 0.15 });
  };
  // Reservoir sandstone: medium sand (quartz grains with white and dark lithic flecks) in two cross-bedded sets, the
  // laminae dipping 11 and 17 degrees, coarser laminae standing out and taking the stain: crude oil in the oil-bearing
  // rock, nothing in the dry gas sand (paler, bleached), grey-blue and wet in the water leg.
  const sandstone = (base, stain, seed, wet) => () => {
    const H = field(W, W), gr = cells(W, W, 560, seed + 1), warp = fbm(seed + 2, W, W, [32, 12], [1, 0.5]), st = fbm(seed + 3, W, W, [16, 6], [1, 0.5]);
    const setB = (x) => 30 + 3 * Math.sin(2 * Math.PI * x / W + seed);
    const lam = (x, y) => y >= setB(x) ? Math.sin(2 * Math.PI * (10 * y / W + 3 * x / W) + warp(x, y) * 2) : Math.sin(2 * Math.PI * (10 * y / W - 2 * x / W) + warp(x, y) * 2);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lam(x, y) * 0.1 - (gr(x, y).gap < 0.4 ? 0.1 : 0) - (Math.abs(y - setB(x)) < 0.7 ? 0.35 : 0));
    return bake(H, (x, y) => {
      const q = gr(x, y), v = q.site.v, l = lam(x, y);
      let c = v < 0.07 ? shade(base, 0.6) : v < 0.15 ? mix(base, [236, 230, 214], 0.5) : shade(base, 0.96 + q.site.u * 0.1 + l * 0.02);
      if (stain) c = mix(c, stain, (l > 0.3 ? 0.5 : 0.32) * smooth(-0.3, 0.25, st(x, y)));
      return c;
    }, 0.7, { cavity: 0.12, gloss: wet ? 0.25 : 0 });
  };
  T.reservoir_sandstone = sandstone([150, 118, 80], [58, 44, 32], 16241, false);
  T.reservoir_sandstone_gas = sandstone([184, 160, 120], null, 16242, false);
  T.reservoir_sandstone_water = sandstone([132, 132, 126], [96, 114, 126], 16243, true);
  // Overlays for the metal ores (alpha): the mineral grains only, laid over metal_host_stone by the ore models.
  // Hematite: steel-grey specularite blades with a halo of red earthy hematite.
  T.hematite_ore_overlay = () => {
    const r = rng(16301), cen = [];
    for (let i = 0; i < 5; i++) cen.push([r() * W, r() * W]);
    return overlay([
      { seed: 16302, n: 34, centres: cen, spread: 10, size: [3, 7], shape: 'blob', pal: [[84, 30, 26], [140, 52, 40], [172, 82, 62]] },
      { seed: 16303, n: 20, centres: cen, spread: 8, size: [2.6, 5], shape: 'blade', wd: 0.4, pal: [[44, 44, 50], [104, 104, 112], [168, 168, 178]], gloss: true },
    ]);
  };
  // Magnetite: black octahedra, sub-metallic, seen as diamonds and triangles.
  T.magnetite_ore_overlay = () => overlay([{ seed: 16304, n: 40, clusters: 6, spread: 9, size: [3, 7.5], shape: 'cube', pal: [[12, 12, 14], [40, 40, 44], [88, 90, 96]], gloss: true }]);
  // Chalcopyrite: brassy grains, some tarnished to a peacock iridescence of purple and blue.
  T.chalcopyrite_ore_overlay = () => overlay([{ seed: 16305, n: 30, clusters: 5, spread: 8, size: [3, 7], shape: 'blob', pal: [[120, 92, 30], [194, 160, 60], [234, 208, 112]], gloss: true,
    paint: (g, u, v, e) => {
      let c = mix([194, 160, 60], [234, 208, 112], g.tone * 0.6);
      if (g.tone > 0.6) { const ph = (u * 0.8 + v * 0.5 + g.tone * 6) % 6.28; c = mix(c, [110 + 50 * Math.cos(ph), 70 + 40 * Math.cos(ph + 2), 150 + 60 * Math.cos(ph + 4)], 0.55); }
      return e < 0.8 ? mix(c, [120, 92, 30], (0.8 - e) * 0.6) : c;
    } }]);
  // Chromite: black grains packed in dense podiform clusters, a faint green cast.
  T.chromite_ore_overlay = () => overlay([{ seed: 16306, n: 60, clusters: 4, spread: 10, size: [2.6, 5.6], shape: 'blob', pal: [[16, 18, 18], [36, 44, 40], [70, 90, 78]], gloss: true }]);
  // Cassiterite: brown-black prisms with an adamantine glint.
  T.cassiterite_ore_overlay = () => overlay([{ seed: 16307, n: 28, clusters: 5, spread: 8, size: [2.6, 6], shape: 'cube', pal: [[30, 20, 14], [70, 46, 30], [124, 92, 62]], gloss: true }]);
  // Coal seam crossing the block (rows 20-46, wavy, ragged edges): bright glassy vitrain bands between dull durain,
  // a sooty fusain lens, the cleat (two sets of joints at right angles) breaking it into blocks.
  T.coal_seam_overlay = () => {
    const H = field(W, W), r = rng(16308), eT = fbm(16309, W, 1, [6], [1]), eB = fbm(16310, W, 1, [6], [1]), dull = fbm(16311, W, W, [4, 2], [1, 0.6]);
    const top = (x) => 20 + 2.2 * Math.sin(2 * Math.PI * 2 * x / W + 0.7) + eT(x, 0) * 2.5, bot = (x) => 46 + 1.8 * Math.sin(2 * Math.PI * 3 * x / W + 2) + eB(x, 0) * 2.5;
    const bands = [];
    for (let i = 0; i < 7; i++) bands.push([r(), 0.02 + r() * 0.04]);
    const cleat = [];
    for (let x = 0; x < W - 4; x += 5 + Math.floor(r() * 8)) { const a = r() * 0.6, b = a + 0.3 + r() * 0.5; cleat.push([x, a, b, (r() - 0.5) * 0.15]); }
    const kind = (x, y) => {
      const t = (y + 0.5 - top(x)) / (bot(x) - top(x));
      if (t < 0 || t > 1) return null;
      if (cleat.some(([c, a, b, sl]) => t >= a && t <= b && wrap(Math.round(x - c - sl * y), W) === 0)) return 'cleat';
      if (bands.some(([b, w]) => Math.abs(t - b) < w)) return 'vitrain';
      if (Math.abs(t - 0.62) < 0.05 && Math.sin(2 * Math.PI * x / W * 2) > 0.2) return 'fusain';
      return 'durain';
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = kind(x, y); H.set(x, y, k === null ? 0 : k === 'cleat' ? 0.2 : k === 'vitrain' ? 1.4 : 1 + dull(x, y) * 0.3); }
    const im = bake2(H, (x, y) => {
      const k = kind(x, y);
      return k === 'cleat' ? [10, 10, 12] : k === 'vitrain' ? [36, 36, 42] : k === 'fusain' ? [46, 44, 42] : shade([24, 24, 26], 1 + dull(x, y) * 0.4);
    }, 0.7, { cavity: 0.15 }, 0.7, (x, y) => kind(x, y) === 'vitrain');
    return withAlpha(im, (x, y) => kind(x, y) ? 255 : 0);
  };
  // Molybdenite: soft lead-grey hexagonal flakes with a blue cast, platy and metallic, a few bent into blades.
  T.molybdenite_ore_overlay = () => overlay([
    { seed: 16312, n: 18, clusters: 4, spread: 8, size: [4, 8], shape: 'hex', pal: [[60, 64, 72], [120, 126, 138], [176, 184, 198]], gloss: true },
    { seed: 16313, n: 6, clusters: 3, spread: 6, size: [2.4, 4], shape: 'blade', wd: 0.3, pal: [[60, 64, 72], [120, 126, 138], [176, 184, 198]], gloss: true },
  ]);
  // Pentlandite in pyrrhotite: bronze-brown pyrrhotite masses with the paler, brassier pentlandite grains in them.
  T.pentlandite_ore_overlay = () => {
    const r = rng(16314), cen = [];
    for (let i = 0; i < 4; i++) cen.push([r() * W, r() * W]);
    return overlay([
      { seed: 16315, n: 14, centres: cen, spread: 7, size: [4, 8], shape: 'blob', pal: [[92, 70, 42], [138, 108, 66], [168, 136, 88]], gloss: true },
      { seed: 16316, n: 20, centres: cen, spread: 8, size: [2.4, 5], shape: 'blob', pal: [[120, 100, 50], [184, 160, 90], [222, 204, 136]], gloss: true },
    ]);
  };
  // Pyrolusite: black manganese-oxide dendrites growing like moss along the joints, branching and thinning out.
  T.pyrolusite_ore_overlay = () => {
    const D = new Float32Array(W * W), r = rng(16317);
    const stamp = (x, y, w) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const px = Math.round(x) + dx, py = Math.round(y) + dy, d = Math.hypot(px - x, py - y); if (d <= w + 0.5) { const k = I(px, py), v = d <= w ? 1 : 0.5; if (v > D[k]) D[k] = v; } } };
    const grow = (x, y, a, len, w, depth) => {
      for (let s = 0; s < len; s++) {
        stamp(x, y, w);
        x += Math.cos(a) * 0.8; y += Math.sin(a) * 0.8; a += (r() - 0.5) * 0.5; w = Math.max(0.3, w * 0.97);
        if (depth < 4 && r() < 0.14) grow(x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.5), len * 0.45, w * 0.8, depth + 1);
      }
    };
    for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * W; for (let k = 0; k < 3; k++) grow(x, y, -Math.PI / 2 + (r() - 0.5) * 1.6, 9 + r() * 8, 1, 0); }
    const H = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, D[I(x, y)] * 0.6);
    const im = bake(H, (x, y) => D[I(x, y)] >= 1 ? [22, 22, 24] : [48, 42, 36], 0.6, { cavity: 0.1 });
    return withAlpha(im, (x, y) => { const d = D[I(x, y)]; return d >= 1 ? 255 : d > 0 ? 140 : 0; });
  };
  // Sperrylite: tiny tin-white cubes of platinum arsenide, scattered and sparkling.
  T.sperrylite_ore_overlay = () => overlay([{ seed: 16318, n: 36, clusters: 6, spread: 10, size: [2, 4], shape: 'cube', pal: [[116, 120, 126], [196, 200, 206], [238, 240, 244]], gloss: true }]);
  // Sphalerite: resinous brown "blackjack" grains, honey-coloured light caught inside towards the upper left.
  T.sphalerite_ore_overlay = () => overlay([{ seed: 16319, n: 28, clusters: 5, spread: 8, size: [3, 7.5], shape: 'blob', pal: [[64, 38, 18], [130, 84, 38], [196, 146, 68]], gloss: true,
    paint: (g, u, v, e) => {
      let c = mix([110, 70, 32], [150, 100, 46], g.tone);
      const glow = Math.max(0, 1 - Math.hypot(u + g.size * 0.15, v + g.size * 0.15) / (g.size * 0.35));
      c = mix(c, [214, 164, 80], glow * 0.6);
      return e < 0.8 ? mix(c, [64, 38, 18], (0.8 - e) * 0.6) : c;
    } }]);

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }
  window.SURF = { paint, names: Object.keys(T) };
})();
