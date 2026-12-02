// M12 isotope and irradiation equipment not yet in the mod, hand-authored (replaces the spec_isotopes.py
// placeholders): reflector irradiation port, transient rod drive and rod, tritium lamp signs, gamma irradiator
// cell wall, door and pool with their partials, NTD silicon rig and ingot, pneumatic rabbit terminal, hatch and
// tube pieces, Stirling RTG and shaft, type A and type B source containers.
// Run headless: node art/tools/pcart_headless.js <repo> isotopes/m12_isotopes.author.js M12I --paint
//
// Front to the north; wall signs hang on the south face. Pivots as the placeholders: transient rod in y about
// (8, 8) below the drive; irradiator door slides in x; source rack in y; NTD ingot about y through (8, 8); rabbit
// hatch about x at its top edge (y 14, z 2.4..9); RTG shaft about z through (8, 8) at the north end; type A lid
// about x at its back edge.
(function () {
  const { rng, img, put, get, add, mix, rect, grain } = PCART;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm12iso/', T = {};

  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const { vnoise } = PCART;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // A round dent (v < 0) or boss on a height field.
  const dab = (F, cx, cy, rad, v) => {
    const R = Math.ceil(rad) + 1;
    for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++) for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  };
  // Rust or damp running down from (x, y): a soft mask (0..1) that narrows and fades over len px.
  const run = (M, x, y, len, wid, v, r) => {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len), a = v * (1 - t / len);
      for (let j = -Math.ceil(w); j <= Math.ceil(w); j++) { const q = 1 - Math.abs(j) / (w + 0.5); if (q > 0) M.add(x + j, y + t, a * q); }
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  };

  // Heavy (baryte / magnetite) concrete of the cell walls, 64 px a metre: poured against plywood forms, so one form
  // joint with a grout fin runs across the tile and the board grain is printed on the face, two tie-rod holes with
  // rust running from them, bug holes, and sparse coarse aggregate showing through the skin (baryte pale, magnetite dark).
  T.heavy = () => {
    const W = 64, H = field(W, W), r = rng(40101), R = field(W, W), AG = field(W, W);
    const skin = fbm(40102, W, W, [32, 16, 8, 4], [1.4, 0.9, 0.5, 0.25]), blot = fbm(40103, W, W, [32, 16], [1, 0.6]);
    const gr = vnoise(rng(40104), W / 8, W, 4), sand = vnoise(r, W, W, 2);
    const ag = cells(W, W, 26, 40105);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const c = ag(x, y), rad = 1.6 + c.site.u * 2.4;
      let h = skin(x, y) * 1.2 + (gr(x / 8, y) - 0.5) * 0.7 + (sand(x, y) - 0.5) * 0.35;
      if (c.site.v < 0.4 && c.d < rad - 0.4 + skin(x * 2, y * 2) * 0.5) { AG.set(x, y, c.site.u > 0.45 ? 1 : -1); h += 0.5 + c.site.u * 0.4; }
      const d = Math.min(y, W - 1 - y); if (d < 2) h += (2 - d) * 0.55;
      if (y === 22) h -= 0.8;
      H.set(x, y, h);
    }
    for (const [cx, cy] of [[15.5, 37.5], [47.5, 37.5]]) { dab(H, cx, cy, 3.4, -2.6); run(R, Math.floor(cx), Math.floor(cy) + 2, 20, 2.6, 0.9, r); }
    for (let i = 0; i < 12; i++) dab(H, r() * W, r() * W, 0.7 + r() * r() * 1.4, -1.0);
    return bake(H, (x, y) => {
      let c = mix([116, 114, 108], [130, 128, 120], clamp01(blot(x, y) * 0.6 + 0.5));
      const a = AG.at(x, y); if (a > 0) c = mix(c, [152, 148, 138], 0.7); else if (a < 0) c = mix(c, [74, 72, 72], 0.7);
      return mix(c, [98, 86, 76], clamp01(R.at(x, y)) * 0.7);
    }, 0.7, { cavity: 0.25 });
  };

  // The radiation sign: a trefoil in magenta on yellow, 4x4 samples a pixel so the edges are clean.
  const trefoil = (S) => {
    const im = img(S, S), k = S / 16;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      let m = 0;
      for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const dx = x + (sx + 0.5) / 4 - S / 2, dy = y + (sy + 0.5) / 4 - S / 2, d = Math.hypot(dx, dy) / k, a = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 120;
        if (d < 1.4 || (d > 2.2 && d < 6.2 && a > 30 && a < 90)) m++;
      }
      const edge = Math.min(x, y, S - 1 - x, S - 1 - y) < k * 0.5 ? 0.85 : 1;
      put(im, x, y, shade(mix([240, 210, 40], [150, 40, 140], m / 16), edge));
    }
    return im;
  };
  T.trefoil = () => trefoil(64);
  // Cell wall with the sign screwed on: concrete round a pressed steel plate, a screw in each corner, rust under them.
  T.heavy_sign = () => {
    const im = T.heavy(), s = trefoil(32), r = rng(40106);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const i = (y * 32 + x) * 4; put(im, 16 + x, 16 + y, [s.d[i], s.d[i + 1], s.d[i + 2]]); }
    for (const [x, y] of [[18, 18], [45, 18], [18, 45], [45, 45]]) { put(im, x, y, [96, 92, 84]); put(im, x + 1, y + 1, [70, 66, 60]); for (let t = 2; t < 4 + Math.floor(r() * 3); t++) put(im, x, y + t, [166, 112, 52]); }
    return im;
  };

  // Stainless pool liner: 1 m sheets of 2 mm plate, a welded seam (rippled bead, heat-tint haze either side) at the
  // tile edges, brushed along x from the mill, a few dents from tools and the faint bloom of dried pool water.
  T.liner = () => {
    const W = 64, H = field(W, W), r = rng(40111), brush = vnoise(r, W / 16, W, 1), fine = vnoise(r, W / 16, W, 3), bloom = fbm(40112, W, W, [16, 8], [1, 0.7]);
    const tint = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = (brush(x / 16, y) - 0.5) * 0.45 + (fine(x / 16, y) - 0.5) * 0.3;
      const dx = wrap(x + 2, W) - 2, dy = wrap(y + 2, W) - 2;
      for (const [d, along] of [[dx, y], [dy, x]]) {
        const a = Math.abs(d);
        if (a < 2.2) h += (1 - a / 2.2) * 1.8 * (0.85 + 0.15 * Math.sin(along * 1.9));
        if (a < 5) tint.add(x, y, (1 - a / 5) * 0.5);
      }
      H.set(x, y, h);
    }
    for (let i = 0; i < 5; i++) dab(H, r() * W, r() * W, 1.5 + r() * 2, -1.1);
    return bake(H, (x, y) => {
      let c = mix([156, 162, 164], [178, 184, 186], clamp01(bloom(x, y) * 0.8 + 0.5));
      c = mix(c, [150, 148, 158], clamp01(tint.at(x, y)) * 0.5);
      return mix(c, [190, 192, 188], clamp01(bloom(x * 2, y) - 0.25) * 0.25);
    }, 0.9, { gloss: 0.25, cavity: 0.1 });
  };

  // Water lit from inside: caustic-like folds from two warped ridged fields; base is the bright tone.
  const water = (seed, base, deep, amp, ridge) => () => {
    const W = 64, a = fbm(seed, W, W, [32, 16, 8], [1.2, 0.7, 0.35]), b = fbm(seed + 1, W, W, [32, 16, 8], [1.2, 0.7, 0.35]), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = Math.abs(Math.sin((a(x, y) * 3 + x / W * Math.PI * 2) * 2)), v = Math.abs(Math.sin((b(x, y) * 3 + y / W * Math.PI * 2) * 2));
      const t = clamp01(Math.pow(1 - Math.min(u, v), ridge) * amp + (a(x, y) + 0.5) * 0.25);
      put(im, x, y, mix(deep, base, t));
    }
    return im;
  };
  T.cherenkov = water(40113, [86, 170, 255], [30, 100, 245], 1.0, 3);
  T.pool_water = water(40115, [58, 112, 150], [28, 74, 112], 0.8, 4);

  // Tritium sign: a glass plate coated with phosphor, lit by the decay itself. The letters are the brightest, the
  // glow spills a little onto the plate, white steel edge bars carry the frame. 64 x 32 px.
  const strokes = { E: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.5, 0.8, 0.5], [0, 1, 1, 1]], X: [[0, 0, 1, 1], [1, 0, 0, 1]], I: [[0.5, 0, 0.5, 1]], T: [[0, 0, 1, 0], [0.5, 0, 0.5, 1]] };
  const dseg = (px, py, x0, y0, x1, y1) => { const dx = x1 - x0, dy = y1 - y0, t = clamp01(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy)); return Math.hypot(px - x0 - t * dx, py - y0 - t * dy); };
  const tritium = (kind, on) => () => {
    const W = 64, Hh = 32, im = img(W, Hh), segs = [];
    if (kind === 'exit') [['E', 6], ['X', 19], ['I', 33], ['T', 41]].forEach(([ch, x0]) => { const w = ch === 'I' ? 3 : 11; for (const [a, b, c, d] of strokes[ch]) segs.push([x0 + a * w, 8 + b * 16, x0 + c * w, 8 + d * 16]); });
    if (kind === 'arrow') segs.push([12, 16, 50, 16], [50, 16, 38, 6], [50, 16, 38, 26]);
    const wob = vnoise(rng(40116), W, Hh, 8), phos = vnoise(rng(40117), W, Hh, 4), ph2 = vnoise(rng(40118), W, Hh, 2);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      let d = 99; for (const s of segs) d = Math.min(d, dseg(x + 0.5, y + 0.5, ...s));
      const core = 1 - smooth(1.2, 2.0, d), halo = Math.exp(-d / 3.5);
      const vig = 1 - 0.25 * (Math.pow(Math.abs(x - 31.5) / 32, 3) + Math.pow(Math.abs(y - 15.5) / 16, 3));
      let c;
      if (on) { c = mix([30, 120, 50], [48, 150, 70], halo * 0.6); c = mix(c, [130, 255, 150], core); c = shade(c, vig * (0.9 + (wob(x, y) - 0.5) * 0.3 + (phos(x, y) - 0.5) * 0.16 + (ph2(x, y) - 0.5) * 0.08)); }
      else { c = mix([26, 50, 30], [34, 64, 38], halo * 0.5); c = mix(c, [64, 114, 74], core); c = shade(c, vig * (0.95 + (wob(x, y) - 0.5) * 0.1)); }
      const bar = y < 4 ? y : y > 27 ? 31 - y : 9;
      if (bar < 4) c = shade([204, 206, 202], (bar === 0 ? 1.08 : bar === 3 ? 0.78 : 1) * (0.95 + (wob(x * 2, y) - 0.5) * 0.12));
      put(im, x, y, c.map((v) => Math.max(0, Math.min(255, Math.round(v)))));
    }
    return im;
  };
  T.tritium_exit = tritium('exit', true); T.tritium_arrow = tritium('arrow', true); T.tritium_blank = tritium('blank', true); T.tritium_dim = tritium('exit', false);

  // Float-zone silicon ingot, ground to a cylinder: dull blue-grey with fine grinding bands round the circumference,
  // a soft reflection on the lit side, a few chips where the saw left the edge. 64 px.
  T.silicon = () => {
    const W = 64, H = field(W, W), r = rng(40121), band = vnoise(r, W / 16, W, 1.5), slow = fbm(40122, W, W, [32, 16], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (band(x / 16, y) - 0.5) * 0.6 + slow(x, y) * 0.5);
    for (let i = 0; i < 4; i++) dab(H, r() * W, r() * W, 0.8 + r() * 1.2, -1.4);
    return bake(H, (x, y) => mix([98, 106, 118], [128, 134, 146], clamp01(slow(x, y) * 0.9 + 0.5)), 0.8, { gloss: 0.3, cavity: 0.1 });
  };

  // Heat-sink fins of the RTG, 32 px = 8 units: eight cast aluminium ribs with rounded crowns lit from the left,
  // shadowed gaps between, a drift of heat tint, pale oxide in the gaps. Rib pitch one unit.
  T.rtg_fins = () => {
    const W = 32, H = field(W, W), r = rng(40125), heat = fbm(40126, W, W, [16, 8], [1, 0.6]), ox = vnoise(r, W, W, 4);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.sin(Math.PI * ((x % 4 + 0.5) / 4)) * 2.2 + heat(x, y) * 0.3);
    return bake(H, (x, y) => {
      const hot = clamp01(0.15 + heat(x, y) * 0.5), g = x % 4 === 0 || x % 4 === 3;
      return mix(mix([206, 210, 214], [178, 178, 178], hot), [214, 216, 212], g ? ox(x, y) * 0.3 : 0);
    }, 1.0, { cavity: 0.35 });
  };

  // Painted steel transport case (type A source container): industrial yellow alkyd over primer, brushed sheen,
  // scuffs where it was dragged, chips that show primer and bare steel with rust bleeding from them, dirt running
  // down from the lid seam. 64 px.
  T.yellow_case = () => {
    const W = 64, H = field(W, W), r = rng(40131), peel = fbm(40132, W, W, [32, 16, 8], [1, 0.6, 0.3]), brush = vnoise(r, W / 8, W, 2);
    const S = field(W, W), RU = field(W, W), DI = field(W, W), chip = [];
    for (let i = 0; i < 4; i++) chip.push([r() * W, r() * W, 0.8 + r() * 1.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (brush(x / 8, y) - 0.5) * 0.25 + peel(x, y) * 0.5);
    for (const [cx, cy, s] of chip) {
      for (let y = Math.floor(cy - s * 2); y < cy + s * 2; y++) for (let x = Math.floor(cx - s * 2); x < cx + s * 2; x++) {
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.2) / s + peel(x, y) * 0.8;
        if (d < 1) { S.set(x, y, 2); H.add(x, y, -1.1); } else if (d < 1.4 && S.at(x, y) < 1) { S.set(x, y, 1); H.add(x, y, -0.5); }
      }
      run(RU, Math.floor(cx), Math.floor(cy) + 1, 7 + r() * 9, 1.3, 0.8, r);
    }
    for (let i = 0; i < 4; i++) { const x = r() * W, y = r() * W, l = 6 + r() * 10; for (let t = 0; t < l; t++) S.set(x + t, y + t * 0.15, Math.max(S.at(x + t, y + t * 0.15), 0.5)); }
    run(DI, 6, 4, 22, 2.4, 0.5, r); run(DI, 36, 2, 18, 2.2, 0.45, r);
    return bake(H, (x, y) => {
      const s = S.at(x, y);
      if (s >= 2) return mix([150, 150, 148], [120, 120, 118], peel(x, y) + 0.5);
      if (s >= 1) return mix([170, 158, 124], [140, 108, 70], clamp01(RU.at(x, y)));
      let c = mix([228, 190, 36], [238, 200, 48], clamp01(peel(x, y) + 0.5));
      if (s > 0) c = mix(c, [214, 178, 46], 0.5);
      c = mix(c, [150, 80, 40], clamp01(RU.at(x, y)) * 0.6);
      return mix(c, [150, 126, 62], clamp01(DI.at(x, y)) * 0.55);
    }, 0.8, { gloss: 0.25, cavity: 0.15 });
  };

  // Lead shield of the type B container: cast and turned, soft and dull grey, patches of pale oxide bloom, hammer
  // dents and tool scratches. 64 px.
  T.lead = () => {
    const W = 64, H = field(W, W), r = rng(40132), ox = fbm(40133, W, W, [32, 16, 8], [1.3, 0.8, 0.4]), cast = fbm(40134, W, W, [16, 8, 4], [1, 0.6, 0.3]), turn = vnoise(r, W / 16, W, 2);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, cast(x, y) * 0.9 + (turn(x / 16, y) - 0.5) * 0.3);
    for (let i = 0; i < 4; i++) dab(H, r() * W, r() * W, 2 + r() * 3, -1.0);
    for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * W, a = r() * Math.PI, l = 6 + r() * 14; for (let t = 0; t < l; t++) H.add(x + Math.cos(a) * t, y + Math.sin(a) * t, -0.55); }
    return bake(H, (x, y) => mix(mix([84, 88, 98], [108, 112, 120], clamp01(cast(x, y) * 0.8 + 0.5)), [136, 140, 140], clamp01(ox(x, y) * 1.2 - 0.2) * 0.6), 0.8, { cavity: 0.35 });
  };

  const MATX = {
    heavy: { tex: D + 'heavy', P: 16 }, hsign: { tex: D + 'heavy_sign', P: 16 }, liner: { tex: D + 'liner', P: 16 }, cher: { tex: D + 'cherenkov', P: 16 },
    pwat: { tex: D + 'pool_water', P: 16 }, si: { tex: D + 'silicon', P: 16 }, rfin: { tex: D + 'rtg_fins', P: 8 }, ycase: { tex: D + 'yellow_case', P: 16 },
    lead: { tex: D + 'lead', P: 16 }, tref: { tex: D + 'trefoil', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const sign = (m, n, f, t, dir) => m.box(n, f, t, 'ycase', { split: '', face: { [dir || 'north']: { tex: D + 'trefoil', uv: [0, 0, 16, 16] } } });

  function reflectorPort(loaded) {
    const m = mk('steelmaking/graphite');
    P(m, 'block', [0, 0, 0], [16, 16, 16], 'graph', { split: 'xyz' });
    m.cylY('sleeve', [8, 8], 3, 15.99, 16.5, 'alu', { cap: 'grid_lines/alu' });
    m.ringY('rim', [8, 8], 3.6, 0.6, 15.99, 16.4, 'ycase');
    if (loaded) m.cylY('plug', [8, 8], 1.8, 16.5, 17.5, 'ss', { cap: 'electronics/ss' });
    return m;
  }
  function transientDrive(state) {
    const m = mk('electronics/ss');
    P(m, 'flange', [2, 0, 2], [14, 2, 14], 'ss');
    m.cylY('cylinder', [8, 8], 4, 2, 22, 'ss', { cap: 'electronics/ss' });
    for (const y of [6, 18]) m.ringY('band' + y, [8, 8], 4.3, 0.4, y, y + 1, 'red');
    P(m, 'accumulator', [11, 4, 2], [14, 18, 5], 'ss');
    P(m, 'valve', [11, 18, 2], [14, 22, 5], 'ci');
    P(m, 'tag', [6, 12, 3.6], [10, 15, 3.8], 'red');
    m.cylY('top', [8, 8], 2, 22, 29, 'ss', { cap: 'electronics/ss' });
    lamp(m, 'state', 8, 24, 5.8, state === 'fired' ? 'l_r' : state === 'armed' ? 'l_a' : 'l_off', state !== 'safe', 0.6);
    return m;
  }
  function transientRod() { const m = mk('steelmaking/graphite'); m.cylY('rod', [8, 8], 1.5, -15.95, 3.03, 'bright', { cap: 'material/bright_steel', bottom: true }); m.cylY('absorber', [8, 8], 1.4, -15.95, -6, 'graph'); return m; }
  function tritiumLamp(kind) { const m = mk(D + 'tritium_' + kind); m.box(kind === 'dim' ? 'plate' : 'glow_plate', [3, 5, 15.5], [13, 11, 16], 'alu', { split: '', face: { north: { tex: D + 'tritium_' + kind, uv: [0, 0, 16, 8] } } }); return m; }
  function cellWall(signed) { const m = mk(D + (signed ? 'heavy_sign' : 'heavy')); P(m, 'block', [0, 0, 0], [16, 16, 16], 'heavy', { face: signed ? { north: { tex: D + 'heavy_sign', uv: [0, 0, 16, 16] } } : {} }); return m; }
  function irrDoor(state) {
    const m = mk(D + 'heavy');
    for (const x of [0, 14.5]) P(m, 'jamb' + x, [x, 0, 9.4], [x + 1.5, 32, 16], 'heavy', { split: 'y' });
    P(m, 'lintel', [1.5, 28, 9.4], [14.5, 32, 16], 'heavy');
    P(m, 'track', [0, 28, 9.8], [16, 28.6, 10.4], 'st');
    for (const x of [0, 14.5]) P(m, 'stripe' + x, [x, 0, 9.2], [x + 1.5, 28, 9.4], 'haz');
    lamp(m, 'state', 8, 30, 9.4, state === 'open' ? 'l_r' : state === 'interlocked' ? 'l_g' : 'l_a', true, 0.7);
    return m;
  }
  function irrDoorLeaf() { const m = mk(D + 'heavy'); P(m, 'leaf', [1.5, 0, 10.5], [14.5, 28, 15.5], 'heavy', { split: 'y' }); P(m, 'edge', [1.5, 0, 10.3], [2.1, 28, 10.5], 'haz'); P(m, 'handle', [11, 12, 10], [12, 16, 10.5], 'st'); return m; }
  function pool(raised) {
    const m = mk(D + 'liner');
    P(m, 'floor', [-16, -16, -16], [32, -14, 32], 'liner');
    for (const [f, t] of [[[-16, -14, -16], [32, 28, -14]], [[-16, -14, 30], [32, 28, 32]], [[-16, -14, -14], [-14, 28, 30]], [[30, -14, -14], [32, 28, 30]]]) P(m, 'wall', f, t, 'liner', { split: 'y' });
    P(m, raised ? 'water' : 'glow_water', [-14, 26, -14], [30, 26.4, 30], raised ? 'pwat' : 'cher', { hide: ['down', 'north', 'south', 'east', 'west'] });
    P(m, 'coping', [-16, 28, -16], [32, 30, -14], 'heavy');
    PLANT.railing(m, 'rail_n', -16, 32, 22, -15.4, 'x');
    for (const x of [-4, 20]) P(m, 'guide' + x, [x, -14, 6], [x + 1, 26, 10], 'ss');
    return m;
  }
  function sourceRack() { const m = mk('electronics/ss'); P(m, 'frame', [2, -12, 6], [14, 4, 10], 'ss'); for (let x = 3.4; x < 13; x += 2.2) P(m, 'pencil' + x, [x, -11, 7.4], [x + 1, 2, 8.6], 'bright'); return m; }
  function ntdRig() {
    const m = mk('grid_lines/alu');
    P(m, 'base', [2, 0, 2], [14, 3, 14], 'alu');
    for (const [x, z] of [[2.4, 2.4], [12.6, 2.4], [2.4, 12.6], [12.6, 12.6]]) P(m, `rod_${x}_${z}`, [x, 3, z], [x + 1, 28, z + 1], 'alu');
    P(m, 'top', [2, 28, 2], [14, 30, 14], 'alu');
    P(m, 'drive', [5, 30, 5], [11, 32, 11], 'alu');
    return m;
  }
  function ingot() { const m = mk(D + 'silicon'); m.cylY('ingot', [8, 8], 2.8, 5, 26, 'si', { cap: D + 'silicon', bottom: true }); m.cylY('chuck', [8, 8], 2, 26, 27.03, 'alu'); m.cylY('foot', [8, 8], 2, 3.97, 5, 'alu'); return m; }
  function rabbitTerminal(state) {
    const m = mk('electronics/ss');
    P(m, 'body', [2, 0, 3.4], [14, 12, 14], 'ss');
    P(m, 'head', [3, 12, 9], [13, 16, 14], 'ss');
    P(m, 'window', [5, 6, 3.2], [11, 10, 3.4], 'vdark');
    P(m, 'tube_out', [6, 16, 10], [10, 16.01, 13], 'alu', { hide: ['down'] });
    lamp(m, 'state', 4, 13, 9, { idle: 'l_off', sending: 'l_a', returned: 'l_g' }[state], state !== 'idle', 0.5);
    sign(m, 'sign', [10.6, 2, 3.2], [13, 4.4, 3.4]);
    return m;
  }
  function rabbitHatch() { const m = mk('electronics/ss'); P(m, 'hatch', [4, 12, 2.4], [12, 14, 9], 'ss'); P(m, 'grip', [7, 12.4, 2], [9, 13.4, 2.4], 'bk'); return m; }
  function tube(kind) {
    const m = mk('grid_lines/alu');
    if (kind === 'straight') { m.prism('tube', 'z', [8, 8], 2, -0.03, 16.03, 'alu', { split: '' }); return m; }
    m.prism('run_n', 'z', [8, 8], 2, -0.03, 8, 'alu', { split: '' });
    P(m, 'elbow', [5.5, 5.5, 5.5], [10.5, 10.5, 10.5], 'alu');
    m.prism('run_e', 'x', [8, 8], 2, 8, 16.03, 'alu', { split: '' });
    if (kind === 'tee') m.prism('run_s', 'z', [8, 8], 2, 8, 16.03, 'alu', { split: '' });
    return m;
  }
  function rtg(running) {
    const m = mk(D + 'rtg_fins');
    P(m, 'base', [2, 0, 1], [14, 2, 31], 'frame');
    m.cylY('heat', [8, 16], 5.6, 2, 14, 'rfin', { cap: 'material/steel' });
    for (const z of [5, 27]) { m.prism('stirling' + z, 'z', [8, 8], 3, z - 3, z + 3, 'ss', { split: '' }); P(m, 'fins' + z, [4, 3.4, z - 3], [12, 12.6, z + 3], 'rfin'); }
    P(m, 'alternator', [5, 4, 1], [11, 12, 3], 'ss');
    sign(m, 'tref', [6, 9, 10.2], [10, 13, 10.4]);
    lamp(m, 'state', 12.4, 13, 10.6, running ? 'l_g' : 'l_off', running, 0.5);
    return m;
  }
  function rtgShaft() { const m = mk('material/steel'); m.prism('shaft', 'z', [8, 8], 1, -0.04, 3.03, 'bright', { split: '', ends: ['north', 'south'] }); m.prism('coupling', 'z', [8, 8], 2, -0.04, 1, 'st', { split: '', ends: ['north', 'south'] }); return m; }
  function typeA() {
    const m = mk(D + 'yellow_case');
    P(m, 'case', [2, 0, 3], [14, 9, 13], 'ycase');
    for (const x of [3, 12]) P(m, 'latch' + x, [x, 6, 2.6], [x + 1, 8.6, 3], 'st');
    P(m, 'handle', [6, 4, 2.4], [10, 5, 3], 'bk');
    sign(m, 'tref', [9.6, 1, 2.8], [12.6, 4, 3]);
    P(m, 'label', [3.4, 1.4, 2.8], [8, 3, 3], 'wh');
    return m;
  }
  function typeALid() { const m = mk(D + 'yellow_case'); P(m, 'lid', [2, 9, 2.5], [14, 11, 13], 'ycase'); P(m, 'grip', [6, 11, 4], [10, 11.6, 5], 'bk'); return m; }
  function typeB() {
    const m = mk(D + 'lead');
    m.cylY('body', [8, 8], 6, 1, 13, 'lead');
    m.cylY('foot', [8, 8], 6.6, -0.07, 1, 'st', { bottom: true });
    m.cylY('lid', [8, 8], 6.6, 13, 15.07, 'st', { cap: 'material/steel' });
    for (const y of [4, 10]) m.ringY('rib' + y, [8, 8], 6.4, 0.6, y, y + 1, 'st');
    for (const a of [0, 180]) m.postY('lug' + a, [8, 8], 6.8, a, 1, 13, 15, 'st');
    sign(m, 'tref', [6, 6, 1.6], [10, 10, 1.8]);
    P(m, 'tag', [10.6, 6.4, 1.9], [13, 8.6, 2.1], 'ycase');
    return m;
  }

  const B = (model, java) => ({ model, cat: 'isotopes', java });
  const BUILDS = {
    reflector_irradiation_port: { model: () => reflectorPort(false), cat: 'core' }, reflector_irradiation_port_loaded: { model: () => reflectorPort(true), cat: 'core' },
    transient_rod_drive: { model: () => transientDrive('safe'), cat: 'core' }, transient_rod_drive_armed: { model: () => transientDrive('armed'), cat: 'core' },
    transient_rod_drive_fired: { model: () => transientDrive('fired'), cat: 'core' },
    'transient_rod_drive/rod': { model: transientRod, cat: 'core', java: 'transient_rod_drive/partial/rod' },
    tritium_lamp: { model: () => tritiumLamp('exit'), cat: 'decor' }, tritium_lamp_arrow: { model: () => tritiumLamp('arrow'), cat: 'decor' },
    tritium_lamp_blank: { model: () => tritiumLamp('blank'), cat: 'decor' }, tritium_lamp_dim: { model: () => tritiumLamp('dim'), cat: 'decor' },
    gamma_irradiator_cell_wall: B(() => cellWall(false)), gamma_irradiator_cell_wall_sign: B(() => cellWall(true)),
    gamma_irradiator_door: B(() => irrDoor('closed')), gamma_irradiator_door_open: B(() => irrDoor('open')),
    gamma_irradiator_door_interlocked: B(() => irrDoor('interlocked')), 'gamma_irradiator_door/door': B(irrDoorLeaf, 'gamma_irradiator_door/partial/door'),
    gamma_irradiator_pool: B(() => pool(false)), gamma_irradiator_pool_raised: B(() => pool(true)),
    'gamma_irradiator_pool/source_rack': B(sourceRack, 'gamma_irradiator_pool/partial/source_rack'),
    ntd_silicon_rig: B(ntdRig), 'ntd_silicon_rig/ingot': B(ingot, 'ntd_silicon_rig/partial/ingot'),
    pneumatic_rabbit_terminal: B(() => rabbitTerminal('idle')), pneumatic_rabbit_terminal_sending: B(() => rabbitTerminal('sending')),
    pneumatic_rabbit_terminal_returned: B(() => rabbitTerminal('returned')), 'pneumatic_rabbit_terminal/hatch': B(rabbitHatch, 'pneumatic_rabbit_terminal/partial/hatch'),
    pneumatic_tube: B(() => tube('straight')), pneumatic_tube_corner: B(() => tube('corner')), pneumatic_tube_tee: B(() => tube('tee')),
    rtg_stirling: B(() => rtg(true)), rtg_stirling_stalled: B(() => rtg(false)), 'rtg_stirling/shaft': B(rtgShaft, 'rtg_stirling/partial/shaft'),
    source_container_type_a: B(typeA), 'source_container_type_a/lid': B(typeALid, 'source_container_type_a/partial/lid'), source_container_type_b: B(typeB),
  };
  window.M12I = FUTK.machine(BUILDS, paint);
})();
