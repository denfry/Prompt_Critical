// Cupola furnace, hand-authored for Blockbench (replaces the spec_visual.py placeholder), plus its panel board.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/foundry/cupola_furnace.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CUP.paint('<repo>')
//   build + save each model in turn (CUP.build / CUP.save)
//
// 1x3x1 blocks, model x 0..16, y -16..32 (the controller is the middle block), z 0..16, front to the north.
// A riveted steel shaft lined with firebrick stands on four cast columns over the drop-bottom doors, which are
// held shut by a prop. Around the lower shaft runs the wind box; the blower on the west end (driven by the
// Create shaft through the block) feeds it through the blast pipe, and the tuyeres have peep sights that glow
// when the furnace is lit. In front: the taphole with its clay plug and the refractory-lined spout (MachineFx
// flames and drips use x 8, y -4, z 0.6 and x 8, y -6, z -2.5); the slag hole at the back. Up the shaft: two
// bands and the charging door, which glows when lit; on top the spark arrester under a raised cap (sparks and
// smoke at x 8, y 32, z 8).
(function () {
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/cupola_furnace';
  const T = {};

  // ------------------------------------------------------------------ textures, 4 px per model unit
  // Relief painting (PCART.relief): a height field lit from the top left and an albedo per material, 64 px a block.
  const wd = (d, n) => d - n * Math.round(d / n);
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a soft run wid px wide that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Value noise stretched sy times along y (sy divides h), for things that flow down the tile; wraps.
  function streaksY(r, w, h, g, sy) { const n = PCART.vnoise(r, w, h / sy, g); return (x, y) => n(x, y / sy); }
  // A crack or seam line walked from (x, y) going down: marks M, cuts H.
  function crack(H, M, x, y, steps, depth, r, W) {
    for (let s = 0; s < steps; s++) {
      M[wrap(y, W) * W + wrap(x, W)] = 1; H.add(x, y, -depth); H.add(x + 1, y, -depth * 0.3);
      y += 1; if (r() < 0.4) x += r() < 0.5 ? -1 : 1;
    }
  }

  // Shell plate: riveted 10 mm steel, once painted black. The shaft is one 16-sided prism from y -7 to 29, so it
  // shows the whole height of the tile stretched 2.25 times (row 0 = the top, y 29; row 64 = the foot, y -7), and
  // every facet the same middle strip (columns 27..37); the arrester takes rows 5..12 unstretched. So the plate is
  // painted for that: two girth seams in and out (the course between rows 20 and 46 laps outside the ones above and
  // below, its edges standing proud) with snap rivets 5.3 px apart drawn squat so they come out round, rust caught
  // on the ledge of the upper seam and run down below both; the top soot-black from smoke round the charging door
  // and the stack; the melting zone (rows 36..58, just above the tuyeres) heat-tinted rust-brown with grey-blue
  // scale; dust and iron spatter at the foot below the wind box.
  const SY = 2.25;
  function fbmS(seed, cs, amps) {
    const r = rng(seed), ns = cs.map((c) => PCART.vnoise(r, 64, 64 * SY, c));
    return (x, y) => { let s = 0; for (let i = 0; i < ns.length; i++) s += (ns[i](x, y * SY) - 0.5) * amps[i]; return s; };
  }
  T.shell = () => {
    const W = 64, r = rng(1901), H = field(W, W), R = field(W, W), B = field(W, W);
    const wave = fbmS(1902, [32, 16], [1, 0.5]), scale = fbmS(1903, [8, 4], [1, 0.6]), soot = fbmS(1904, [16, 8], [1, 0.6]);
    const rustf = fbmS(1905, [16, 6], [1, 0.5]), tone = fbmS(1906, [32], [1]);
    const outer = (y) => y >= 20 && y < 46;
    for (const ry of [21.7, 44.3]) for (let k = 0; k < 12; k++) {
      const cx = 32 + 2.667 + k * 5.333, cy = ry;
      for (let y = Math.floor(cy) - 2; y <= Math.floor(cy) + 2; y++) for (let x = Math.floor(cx) - 3; x <= Math.floor(cx) + 3; x++) {
        const q = Math.hypot((x + 0.5 - cx) / 1.8, (y + 0.5 - cy) / 0.85);
        if (q < 1) { H.add(x, y, 1.3 * Math.sqrt(1 - q * q)); B.set(x, y, 1); }
      }
      if (r() < 0.55) smear(R, cx, cy + 1, 4 + r() * 9, 0.9, 0.7, r);
    }
    for (let i = 0; i < 9; i++) smear(R, r() * W, 20.5, 6 + r() * 14, 1 + r() * 0.8, 0.8, r);
    for (let i = 0; i < 7; i++) smear(R, r() * W, 46.5, 5 + r() * 10, 0.9 + r() * 0.6, 0.7, r);
    const spat = [];
    for (let i = 0; i < 16; i++) { const x = r() * W, y = 59 + r() * 5, pr = 0.5 + r() * 0.6; dab(H, x, y, pr, 0.7); spat.push([x, y, pr]); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = wave(x, y) * 0.6 + scale(x, y) * 0.2 + (outer(y) ? 0.9 : 0);
      if (y === 20 || y === 45) h -= 0.25;
      H.add(x, y, h);
    }
    const isSpat = (x, y) => spat.some(([sx, sy, pr]) => Math.hypot(wd(x + 0.5 - sx, W), wd(y + 0.5 - sy, W)) < pr);
    return bake(H, (x, y) => {
      let c = shade(mix([54, 50, 48], [64, 56, 50], tone(x, y) + 0.5), 1 + scale(x, y) * 0.1);
      const hz = smooth(30, 40, y) * smooth(62, 54, y);
      if (hz > 0) c = mix(c, smooth(0.15, 0.35, scale(x, y)) > 0.5 ? [70, 70, 78] : [88, 56, 42], hz * 0.8);
      const s = smooth(19, 5, y + soot(x, y) * 8);
      if (s > 0) c = mix(c, shade([30, 28, 27], 1 + soot(x, y) * 0.2), Math.min(0.9, s));
      if (B.at(x, y)) c = shade(c, 1.05);
      const ledge = y >= 20 && y < 22 ? smooth(-0.2, 0.3, rustf(x, y)) : 0;
      const rust = Math.min(1, R.at(x, y) * 0.8 + ledge * 0.7);
      if (rust > 0.05) c = mix(c, [104, 62, 38], Math.min(0.7, rust));
      const dust = smooth(58, 62, y) * smooth(-0.3, 0.3, rustf(x, y) + 0.1);
      if (dust > 0) c = mix(c, [94, 86, 76], dust * 0.7);
      if (isSpat(x, y)) c = [58, 56, 56];
      return c;
    }, 0.7, { gloss: 0.08, cavity: 0.15 });
  };

  // Spout lining: fireclay and sand rammed into the steel trough and trowelled, then fired by the first tap. The
  // spout's top shows columns 24..40, rows 50..64, its channel the middle columns 28..36 along the rows, which is
  // the way the iron runs: there the lining is worn into a trough and glazed dark with slag, olive and brown, with
  // beads of frozen iron, the clay either side baked brown. Elsewhere the buff, sandy face of the ramming mass with
  // the flat facets of the trowel and a ridge where each pass stopped, grit, and a few shrinkage cracks.
  T.refractory = () => {
    const W = 64, r = rng(1911), H = field(W, W), K = new Uint8Array(W * W);
    const pass = PCART.relief.cells(W, W, 16, 1912, 1, 0.7), grit = fbm(1913, W, W, [4, 2], [1, 0.6]), tone = fbm(1914, W, W, [32, 16], [1, 0.6]);
    const flow = streaksY(r, W, W, 2, 8), slagT = fbm(1915, W, W, [8, 4], [1, 0.6]);
    const off = (x) => Math.abs(wd(x + 0.5 - 32, W));
    const chan = (x) => smooth(6.5, 3.5, off(x));
    const glaze = (x, y) => chan(x) * smooth(0.36, 0.5, flow(x, y) + smooth(4.5, 1, off(x)) * 0.3);
    const beads = [];
    for (let i = 0; i < 14; i++) { const x = 32 + (r() - 0.5) * 12, y = r() * W, pr = 0.5 + r() * 0.7; dab(H, x, y, pr, 0.9); beads.push([x, y, pr]); }
    for (const [x, y, n] of [[10, 4, 14], [52, 22, 10], [18, 40, 12], [47, 52, 9], [4, 58, 8]]) crack(H, K, x, y, n, 1.3, r, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = pass(x, y);
      H.add(x, y, (p.sdx * (p.site.u - 0.5) + p.sdy * (p.site.v - 0.5)) * 0.1 + p.site.v * 0.4 + (p.gap < 1 ? 0.3 : 0) + grit(x, y) * 0.25 - chan(x) * 1.2 + glaze(x, y) * 0.3);
    }
    const isBead = (x, y) => beads.some(([bx, by, pr]) => Math.hypot(wd(x + 0.5 - bx, W), wd(y + 0.5 - by, W)) < pr);
    const alb = (x, y) => {
      if (isBead(x, y)) return [120, 118, 116];
      const g = glaze(x, y);
      if (g > 0.5) return mix([50, 42, 36], [78, 80, 62], smooth(-0.3, 0.3, slagT(x, y)));
      let c = shade(mix([200, 180, 142], [186, 162, 124], smooth(-0.3, 0.3, tone(x, y))), 1 + grit(x, y) * 0.08);
      c = mix(c, [150, 116, 86], smooth(11, 4, off(x)) * 0.6);
      if (g > 0) c = mix(c, [70, 58, 48], g * 1.4);
      if (K[wrap(y, W) * W + wrap(x, W)]) c = shade(c, 0.6);
      return c;
    };
    const matt = bake(H, alb, 0.7, { cavity: 0.15 }), glossy = bake(H, alb, 0.7, { gloss: 0.5, cavity: 0.15 }), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) put(im, x, y, PCART.get(glaze(x, y) > 0.5 || isBead(x, y) ? glossy : matt, x, y));
    return im;
  };

  // Molten iron as it runs out of the taphole and down the spout (and as the open charge glows through the
  // charging door): yellow-white where it wells up, orange in the body, drawn out along the rows (the way it flows
  // on the spout) into strands, with thin oxide films carried along it. Self-lit: painted, not lit.
  T.melt = () => {
    const W = 64, im = img(W, W), r = rng(1921);
    const flow = streaksY(r, W, W, 2, 6), film = streaksY(r, W, W, 3, 5), warp = fbm(1922, W, W, [16, 8], [1, 0.5]), hot = fbm(1923, W, W, [32, 16], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x + warp(x, y) * 7;
      let c = mix([255, 172, 60], [255, 242, 184], smooth(-0.35, 0.45, hot(x, y) + (flow(u, y) - 0.5) * 0.9));
      c = mix(c, [226, 108, 32], smooth(0.62, 0.74, film(u, y)) * 0.8);
      put(im, x, y, c);
    }
    return im;
  };

  // Clay plug (bott) in the taphole and the slag hole: fireclay worked up with coke dust, pressed in with the bott
  // stick (a round dent with a squeezed-up lip, centred on the taphole at columns 26..38, rows 12..22), smoothed by
  // the tool, dried and shrunk into a few cracks, flecked with coke and a few iron splashes.
  T.clay = () => {
    const W = 64, r = rng(1931), H = field(W, W), K = new Uint8Array(W * W);
    const lumpy = fbm(1932, W, W, [32, 16, 8], [1, 0.6, 0.3]), grit = fbm(1933, W, W, [4, 2], [1, 0.6]), tone = fbm(1934, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lumpy(x, y) * 1.2 + grit(x, y) * 0.3);
    for (let i = 0; i < 14; i++) {
      const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = 8 + r() * 10, wid = 2 + r() * 1.5;
      for (let t = 0; t < len; t++) for (let j = -3; j <= 3; j++) {
        const p = Math.max(0, 1 - (j / wid) ** 2), x = x0 + Math.cos(a) * t - Math.sin(a) * j, y = y0 + Math.sin(a) * t + Math.cos(a) * j;
        H.add(x, y, -0.5 * p * Math.sin(Math.PI * t / len) + (t > len - 2 ? 0.5 * p : 0));
      }
    }
    for (let y = 9; y <= 25; y++) for (let x = 24; x <= 40; x++) {
      const d = Math.hypot(x + 0.5 - 32, (y + 0.5 - 17) * 1.08);
      if (d < 4.4) H.add(x, y, -1.4 * (1 - (d / 4.4) ** 2)); else if (d < 6) H.add(x, y, 0.6 * Math.sin(Math.PI * (d - 4.4) / 1.6));
    }
    for (const [x, y, n] of [[8, 30, 9], [45, 2, 7], [56, 40, 10], [20, 50, 6], [34, 23, 5]]) crack(H, K, x, y, n, 1.1, r, W);
    const flecks = [];
    for (let i = 0; i < 36; i++) { const x = r() * W, y = r() * W, pr = 0.5 + r() * 0.6, iron = i < 3; flecks.push([x, y, pr, iron]); dab(H, x, y, pr, iron ? 0.8 : 0.3); }
    const fleck = (x, y) => { for (const f of flecks) if (Math.hypot(wd(x + 0.5 - f[0], W), wd(y + 0.5 - f[1], W)) < f[2]) return f; return null; };
    return bake(H, (x, y) => {
      const f = fleck(x, y);
      if (f) return f[3] ? [80, 70, 64] : [46, 43, 42];
      let c = shade(mix([124, 104, 86], [106, 92, 82], smooth(-0.3, 0.3, tone(x, y))), 1 + grit(x, y) * 0.06);
      if (K[wrap(y, W) * W + wrap(x, W)]) c = shade(c, 0.55);
      return c;
    }, 0.7, { cavity: 0.2 });
  };

  // Peep sight glass in a tuyere, cobalt blue to spare the eyes. The sights show columns 28..36, rows 3..10 of
  // the tile. Cold: the dark furnace behind the blue glass, a smudge of soot film, two fine scratches, the window
  // of the shop reflected as a soft glint in the top left. Hot: the raceway in front of the tuyere, coke lumps
  // white-yellow in the blast, orange in the gaps, the same glint faint over it. Self-lit when hot.
  const glint = (x, y) => Math.max(smooth(1, 0.25, Math.hypot(wd(x + 0.5 - 30.6, 64) / 3.2, wd(y + 0.5 - 4.9, 64) / 1.6)),
    0.5 * smooth(1, 0.3, Math.hypot(wd(x + 0.5 - 34.6, 64) / 1.3, wd(y + 0.5 - 8.4, 64) / 0.7)));
  const scratch = (x, y) => [[29, 3, 6, 0.55], [44, 40, 9, -0.3]].some(([sx, sy, len, s]) => { const t = wd(y - sy, 64); return t >= 0 && t < len && Math.abs(wd(x - sx - t * s, 64)) < 0.5; });
  T.sight = () => {
    const W = 64, im = img(W, W), depth = fbm(1941, W, W, [32, 16], [1, 0.5]), film = fbm(1942, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let c = mix([16, 22, 42], [36, 48, 76], smooth(-0.5, 0.5, depth(x, y)));
      c = mix(c, [58, 56, 54], smooth(0.1, 0.4, film(x, y)) * 0.4);
      if (scratch(x, y)) c = mix(c, [96, 110, 136], 0.5);
      put(im, x, y, mix(c, [178, 198, 228], glint(x, y) * 0.75));
    }
    return im;
  };
  T.sight_hot = () => {
    const W = 64, im = img(W, W), c = lumps(W, 22, 1951, 6, 12, 0.7), flick = fbm(1952, W, W, [8, 4], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c(x, y), crown = Math.min(1, p.h / (p.site.rad * 0.7 + 1.5));
      let col = p.crev > 0.75 ? mix([238, 136, 48], [250, 170, 70], flick(x, y) + 0.5) : mix([255, 196, 96], [255, 246, 206], smooth(0.45, 1, crown + flick(x, y) * 0.3));
      if (scratch(x, y)) col = mix(col, [255, 236, 200], 0.3);
      put(im, x, y, mix(col, [226, 236, 255], glint(x, y) * 0.35));
    }
    return im;
  };
  const MAT = {
    sh: { tex: 'cupola_furnace/shell', P: 16 }, rf: { tex: 'cupola_furnace/refractory', P: 16 },
    melt: { tex: 'cupola_furnace/melt', P: 16 }, clay: { tex: 'cupola_furnace/clay', P: 16 },
    sight: { tex: 'cupola_furnace/sight', P: 16 }, hot: { tex: 'cupola_furnace/sight_hot', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'cupola_furnace/shell' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function cupola(lit) {
    const m = mk();
    const glow = (n) => (lit ? 'glow_' + n : n);
    // columns, bottom plate, drop doors and prop
    for (const [x, z] of [[1, 1], [13, 1], [1, 13], [13, 13]]) {
      m.prismY(`column_${x}_${z}`, [x + 1, z + 1], 1.1, -16, -8, 'ci', { ends: [] });
      m.box(`column_foot_${x}_${z}`, [x - 0.2, -16, z - 0.2], [x + 2.2, -15.4, z + 2.2], 'ci', { split: '' });
    }
    m.box('bottom_plate', [0.4, -8, 0.4], [15.6, -7, 15.6], 'ci', { split: '' });
    m.box('door_w', [2.4, -9, 2.4], [7.9, -8, 13.6], 'ci', { split: '' });
    m.box('door_e', [8.1, -9, 2.4], [13.6, -8, 13.6], 'ci', { split: '' });
    m.box('door_hinge_w', [2, -9.4, 3], [2.8, -8.6, 13], 'st', { split: '' });
    m.box('door_hinge_e', [13.2, -9.4, 3], [14, -8.6, 13], 'st', { split: '' });
    m.prismY('prop', [8, 8], 0.8, -16, -9, 'st');
    m.box('prop_foot', [6.6, -16, 6.6], [9.4, -15.4, 9.4], 'st', { split: '' });
    // shaft, wind box, bands
    m.prismY('shaft', [8, 8], 6.5, -7, 29, 'sh', { seed: 3 });
    m.prismY('wind_box', [8, 8], 7.7, -4.4, 1.6, 'ci', { ends: ['up', 'down'] });
    for (const y of [11, 23]) m.prismY(`band_${y}`, [8, 8], 6.9, y, y + 1.2, 'ci', { ends: ['up', 'down'] });
    // tuyere peep sights round the wind box
    for (const [n, f, t, d] of [['n', [7, -2.6, 0], [9, -0.8, 0.4], 'north'], ['s', [7, -2.6, 15.6], [9, -0.8, 16], 'south'],
      ['e', [15.6, -2.6, 7], [16, -0.8, 9], 'east']]) {
      m.box(`${glow('sight')}_${n}`, f, t, lit ? 'hot' : 'sight', { split: '' });
    }
    // blower on the west end: volute casing, blast pipe down into the wind box; shaft boss on the east
    m.prism('blower', 'x', [8, 8], 4.4, 0, 2.8, 'ci', { split: '', ends: ['west', 'east'] });
    m.box('blower_outlet', [0.6, 1.6, 6.4], [2.4, 4.2, 9.6], 'ci', { split: '' });
    m.box('blast_pipe', [0.6, -2.4, 6.6], [2.4, 1.6, 9.4], 'st', { split: '' });
    m.box('blast_elbow', [0.6, -3.6, 6.6], [2.8, -2.4, 9.4], 'st', { split: '' });
    m.prism('bearing_e', 'x', [8, 8], 2.4, 14.4, 16, 'ci', { split: '', ends: ['east'] });
    // taphole with clay plug (glowing metal when lit), refractory-lined spout to the north
    m.box('taphole_frame', [5.8, -6.4, 0.6], [10.2, -2.2, 1.6], 'ci', { split: '' });
    m.box(glow('taphole'), [6.6, -5.6, 0.4], [9.4, -3, 0.9], lit ? 'melt' : 'clay', { split: '' });
    m.box('spout', [6, -7, -3.4], [10, -6, 1.6], 'rf', { split: '' });
    m.box('spout_lip_w', [6, -6, -3.4], [6.8, -4.8, 1.6], 'rf', { split: '' });
    m.box('spout_lip_e', [9.2, -6, -3.4], [10, -4.8, 1.6], 'rf', { split: '' });
    m.box('spout_bracket', [7, -8, -2.6], [9, -7, -1.4], 'ci', { split: '' });
    if (lit) m.box('glow_spout_metal', [6.8, -6, -3.2], [9.2, -5.7, 1.4], 'melt', { split: '' });
    // slag hole at the back
    m.box('slag_frame', [6.6, -4.2, 14.6], [9.4, -1.8, 15.6], 'ci', { split: '' });
    m.box('slag_hole', [7.2, -3.6, 15.4], [8.8, -2.4, 15.8], 'clay', { split: '' });
    // charging door: cast frame, the door panel (glowing open charge when lit), hinges
    m.box('charge_frame', [4.2, 16, 0.8], [11.8, 25, 1.8], 'ci', { split: '' });
    m.box(glow('charge_door'), [5.2, 17, 0.4], [10.8, 24, 1], lit ? 'melt' : 'ci', { split: '' });
    for (const y of [17.6, 22.6]) m.box(`charge_hinge_${y}`, [3.6, y, 0.6], [4.6, y + 1, 1.4], 'st', { split: '' });
    // spark arrester: reduced stack, raised cap on four posts
    m.prismY('arrester', [8, 8], 4.6, 29, 30.8, 'sh', { ends: ['up', 'down'] });
    for (const [dx, dz] of [[3.4, 3.4], [-3.4, 3.4], [3.4, -3.4], [-3.4, -3.4]]) {
      m.box(`cap_post_${dx}_${dz}`, [8 + dx - 0.3, 30.8, 8 + dz - 0.3], [8 + dx + 0.3, 31.4, 8 + dz + 0.3], 'st', { split: '' });
    }
    m.prismY('cap', [8, 8], 6, 31.4, 31.9, 'soot', { ends: ['up', 'down'] });
    return m;
  }



  const BUILDS = { cupola_furnace: { model: () => cupola(false) }, cupola_furnace_lit: { model: () => cupola(true) } };

  window.CUP = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'foundry', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, cupola(false).merge(cupola(true), 20, 0, 0, 'l_'), 'cupola_preview'); },
  };
})();
