// Drift supports, hand-authored for Blockbench (replace the spec_visual.py and spec_metallurgy.py
// placeholders): a timber door set, the same set crushed by roof pressure, and a yielding steel arch of
// trough section (SVP type) with mesh lagging.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/mine_support.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); MSP.paint('<repo>')
//   await MSP.exportAll('<repo>')
//
// 1x3x1 blocks, model x 0..16, y -16..32, z 0..16 (the anchor is the middle block; the floor is y -16, the
// roof y 32). The drift runs along z: sets stand one per block and the lagging, laid along z, closes the gap
// to the next set.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/mine_support';
  const T = {};

  // Relief painters (art restyle): 4 px per model unit, height field + albedo, lit from the top left, baked in.
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const W = 64;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // Tileable rust or tar runs: a few sources, each a streak that fades downwards.
  const runs = (seed, n, l0, l1, S) => {
    const r = rng(seed), s = [];
    for (let i = 0; i < n; i++) s.push({ x: r() * S, y: r() * S, l: l0 + r() * (l1 - l0), w: 0.7 + r() * 0.9 });
    return (x, y) => {
      let m = 0;
      for (const q of s) {
        let dx = Math.abs(x - q.x); if (dx > S / 2) dx = S - dx;
        if (dx > q.w + 1) continue;
        const dy = wrap(y - q.y, S); if (dy > q.l) continue;
        m = Math.max(m, (1 - dx / (q.w + 1)) * (1 - dy / q.l));
      }
      return m;
    };
  };
  // Tileable 1-D profile along y (rolling marks, board tone).
  const prof1 = (seed, S, cell) => { const n = vnoise(rng(seed), 1, S, cell); return (y) => n(0, wrap(y, S)); };

  // Pine bark on round props: broad scaly plates cut by deep furrows, dry and lichen-free, resin weeping in the
  // furrows, grey mine dust settled in the hollows.
  T.bark = () => {
    const c = cells(W, W, 11, 1301, 1, 0.34), H = field(W, W), fib = fbm(1302, W, W, [16, 5], [1, 0.5]);
    const dust = fbm(1304, W, W, [10], [1]), r = rng(1303), resin = runs(1305, 3, 8, 18, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c(x, y);
      H.set(x, y, Math.sqrt(Math.min(p.gap, 7)) * 1.4 - p.d * 0.03 + fib(x, y) * 0.5 + Math.sin(x * 2 * Math.PI * 12 / W + fib(x, y) * 4) * 0.16);
    }
    return bake(H, (x, y) => {
      const p = c(x, y);
      if (p.gap < 1.5) return [34, 25, 20];
      let col = mix([116, 78, 54], [88, 60, 44], p.site.v);
      col = mix(col, [104, 96, 86], clamp(0.18 + dust(x, y) * 0.4, 0, 0.35));
      const rs = resin(x, y);
      if (rs > 0.15 && p.gap < 3.2) col = mix(col, [190, 140, 58], rs);
      return shade(col, 1 + (r() - 0.5) * 0.06);
    }, 0.8, { cavity: 0.2 });
  };

  // Sawn end grain of a mine prop (32 px for the 22 cm disc): growth rings with a dark late-wood line, wavy where
  // the stem was not round, a drying check running out from the pith, saw kerf marks, bark rim.
  T.endgrain = () => {
    const S = 32, C = 16, H = field(S, S), wob = fbm(1312, S, S, [8, 4], [1.4, 0.7]), r = rng(1311), kerf = fbm(1313, S, S, [6], [1]);
    const at = (x, y) => {
      const dx = x + 0.5 - C - 0.6, dy = y + 0.5 - C + 0.4, d = Math.hypot(dx, dy) + wob(x, y) * 0.5;
      return { d, ph: d / 2.5, ang: Math.atan2(dy, dx) };
    };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const q = at(x, y), f = q.ph - Math.floor(q.ph);
      let h = q.d > 13.4 ? 1.2 + Math.sin(q.ang * 9 + wob(x, y)) * 0.4 : f > 0.68 ? 0.35 : 0;
      if (q.d < 13.4 && Math.abs(q.ang + Math.PI / 2 - 0.1) < 0.045 * (13 / Math.max(q.d, 3)) && q.d > 1.2) h -= 0.9;
      H.set(x, y, h + (kerf(x, y) - 0.5) * 0.25);
    }
    return bake(H, (x, y) => {
      const q = at(x, y), f = q.ph - Math.floor(q.ph);
      if (q.d > 13.4) return [74, 52, 36];
      if (q.d < 1.1) return [112, 80, 52];
      const late = smooth(0.62, 0.8, f) * (1 - smooth(0.92, 1, f));
      const base = mix([200, 164, 114], [160, 120, 76], late * 0.9);
      return shade(base, 0.96 + kerf(x, y) * 0.1 + (r() - 0.5) * 0.02);
    }, 1.0, { cavity: 0.25 });
  };

  // Rough-sawn lagging plank and wedges: grain along the plank bending round a knot, circular-saw ripples across,
  // grey with age and coal dust lying in the hollows. Two boards a tile, an open joint between them.
  T.plank = () => {
    const H = field(W, W), warp = fbm(1322, W, W, [16, 6], [1.2, 0.5]), dust = fbm(1323, W, W, [8], [1]), r = rng(1321);
    const KX = 20, KY = 14;
    const gr = (x, y) => {
      const kd = Math.hypot((x - KX) * 0.7, (y - KY) * 0.25);
      return Math.sin((x + warp(x, y) * 1.1 + (kd < 9 ? (9 - kd) * 1.6 * Math.sign(x - KX + 0.01) : 0)) * 2 * Math.PI / 3.4);
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const yy = y % 32, seam = yy === 0 || yy === 31 ? -1.8 : 0;
      H.set(x, y, gr(x, y) * 0.22 + Math.sin((y + warp(x, y)) * 2 * Math.PI / 9.5) * 0.08 + seam);
    }
    return bake(H, (x, y) => {
      const yy = y % 32;
      if (yy === 0 || yy === 31) return [38, 30, 24];
      const kd = Math.hypot((x - KX) * 0.7, (yy - KY) * 0.25);
      let col = mix([138, 112, 82], [112, 90, 66], smooth(-0.6, 0.9, gr(x, y)));
      if (kd < 2.2 && y < 32) col = mix(col, [62, 44, 30], 0.7);
      col = mix(col, [66, 62, 58], clamp(0.2 + dust(x, y) * 0.5, 0, 0.45));
      return shade(col, 1 + (r() - 0.5) * 0.04);
    }, 0.9, { cavity: 0.3 });
  };

  // Trough-section arch steel: red-oxide primer gone dull, worn through along the flange to rust, blue-grey mill
  // scale where the paint never took, rolling marks along the section, rust running down from the wear.
  T.arch = () => {
    const H = field(W, W), wear = fbm(1332, W, W, [20, 7, 3], [0.9, 0.5, 0.25]), pit = cells(W, W, 40, 1333), r = rng(1331);
    const run = runs(1335, 7, 10, 26, W), rows = prof1(1336, W, 2);
    const worn = (x, y) => wear(x, y) + run(x, y) * 0.35;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const w = worn(x, y), p = pit(x, y);
      H.set(x, y, (w > 0.3 ? -0.6 - Math.max(0, 0.5 - p.d / 2.2) * 0.6 : 0) + (rows(y) - 0.5) * 0.3);
    }
    return bake(H, (x, y) => {
      const w = worn(x, y), rs = rows(y);
      let col = mix([98, 64, 48], [82, 56, 44], rs);
      if (w > 0.3) col = mix([122, 70, 40], [88, 52, 34], smooth(0.3, 0.6, w));
      else if (w < -0.45) col = mix(col, [64, 66, 70], 0.55);
      if (run(x, y) > 0.2) col = mix(col, [146, 80, 40], run(x, y) * 0.55);
      return shade(col, 1 + (r() - 0.5) * 0.04);
    }, 0.9, { cavity: 0.2 });
  };

  // Welded wire mesh lagging: rod on an 8 px (12 cm) pitch, the longitudinal rods on top and each cross rod welded
  // under them, galvanised grey with red rust at the welds, holes clear.
  T.mesh = () => {
    const H = field(W, W), r = rng(1341), rust = fbm(1342, W, W, [12], [1]), P = 8, TH = 2.4;
    const cd = (v) => Math.abs((((v % P) + P) % P) - P / 2 + 0.5);
    const rod = (d) => d < TH / 2 ? Math.sqrt(Math.max(0, 1 - Math.pow(d / (TH / 2), 2))) : 0;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.max(rod(cd(x)) * 1.6, rod(cd(y)) * 1.1));
    return bake(H, (x, y) => {
      const a = rod(cd(x)), b = rod(cd(y));
      let col = mix([128, 130, 128], [102, 104, 102], rust(x, y));
      if (a > 0 && b > 0) col = mix(col, [120, 70, 44], 0.55);
      else if (rust(x, y) > 0.68) col = mix(col, [128, 74, 46], 0.5);
      return shade(col, 1 + (r() - 0.5) * 0.05);
    }, 1.2, { cavity: 0.05, emit: (x, y) => rod(cd(x)) <= 0 && rod(cd(y)) <= 0 ? [0, 0, 0, 0] : null });
  };

  // Broken shale from the roof: thin beds in dark grey-brown, fractured into slabs with stepped faces along the
  // bedding, a lighter siltstone band now and then.
  T.rock = () => {
    const H = field(W, W), c = cells(W, W, 9, 1351, 0.4, 1), warp = fbm(1352, W, W, [16, 6], [1.5, 0.6]), r = rng(1353);
    const bedAt = (x, y) => (y + warp(x, y) * 2) / 5.2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c(x, y);
      H.set(x, y, p.site.v * 1.2 + Math.sqrt(Math.min(p.gap, 5)) * 0.6 + Math.sin(bedAt(x, y) * 2 * Math.PI) * 0.28 + Math.floor(bedAt(x, y)) * 0.12 * (p.site.u - 0.5));
    }
    return bake(H, (x, y) => {
      const p = c(x, y), b = Math.floor(bedAt(x, y));
      let col = mix([86, 84, 82], [64, 62, 62], Math.sin(b * 12.9) * 0.5 + 0.5);
      if (((b % 7) + 7) % 7 === 3) col = mix(col, [118, 112, 100], 0.6);
      if (p.gap < 1.1) col = shade(col, 0.5);
      col = mix(col, [76, 72, 70], p.site.v * 0.3);
      return shade(col, 1 + (r() - 0.5) * 0.05);
    }, 0.7, { cavity: 0.25 });
  };

  // Brightness trim against the old textures (kept within 15 percent of them).
  const GAIN = {bark: 1.18, endgrain: 1.18, plank: 1.15, rock: 1.17, mesh: 0.9};
  for (const n of Object.keys(GAIN)) { const f0 = T[n]; T[n] = () => { const im = f0(); for (let i = 0; i < im.d.length; i += 4) for (let j = 0; j < 3; j++) im.d[i + j] = im.d[i + j] * GAIN[n]; return im; }; }

  const MAT = {
    bark: { tex: 'mine_support/bark', P: 16 }, plank: { tex: 'mine_support/plank', P: 16 },
    arch: { tex: 'mine_support/arch', P: 16 }, mesh: { tex: 'mine_support/mesh', P: 16 },
    rock: { tex: 'mine_support/rock', P: 16 },
  };
  const END = 'mine_support/endgrain';
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'mine_support/bark' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const POST_R = 1.8, CAP_R = 1.9, CAP_Y = 29.6, PX = [2.4, 13.6];

  // Lagging boards over the cap and behind the posts, laid along the drift.
  function lagging(m, broken) {
    for (let i = 0; i < 4; i++) {
      if (broken && i === 2) continue;
      m.box(`roof_board_${i}`, [i * 4 + 0.2, 31.5, 0], [i * 4 + 3.8, 32, 16], 'plank', { split: '' });
    }
    for (const [s, x0, x1] of [['w', 0, 0.5], ['e', 15.5, 16]]) {
      for (let k = 0; k < 8; k++) {
        if (broken && s === 'e' && k === 6) continue;
        const y0 = -14 + k * 5.2;
        m.box(`wall_board_${s}_${k}`, [x0, y0, 0], [x1, y0 + 3.2, 16], 'plank', { split: '' });
      }
    }
  }

  function post(m, s, x, y0, y1) {
    m.prismY(`post_${s}`, [x, 8], POST_R, y0, y1, 'bark', { seed: x * 3, cap: END });
    m.box(`post_${s}_sill`, [x - 2.4, -16, 5], [x + 2.4, -15.4, 11], 'plank', { split: '' });
  }

  // Timber door set: two props with a cap notched over them, wedged tight to the roof.
  function timber() {
    const m = mk();
    for (const [s, x] of [['w', PX[0]], ['e', PX[1]]]) post(m, s, x, -15.4, CAP_Y - CAP_R + 0.4);
    m.prism('cap', 'x', [CAP_Y, 8], CAP_R, 0.3, 15.7, 'bark', { split: '' });
    m.disc('cap_end_w', 'x', [CAP_Y, 8], CAP_R, 0.2, 0.3, 'bark', END, 'west');
    m.disc('cap_end_e', 'x', [CAP_Y, 8], CAP_R, 15.7, 15.8, 'bark', END, 'east');
    for (const x of PX) m.box(`wedge_${x}`, [x - 1.6, CAP_Y + CAP_R - 0.2, 6.6], [x + 1.6, 31.5, 9.4], 'plank', { split: '' });
    lagging(m, false);
    return m;
  }

  // The same set after a roof weighting: the cap snapped in the middle and sagged, splinters at the break,
  // one board fallen and the rock that came through lying on the floor.
  function damaged() {
    const m = mk();
    for (const [s, x] of [['w', PX[0]], ['e', PX[1]]]) post(m, s, x, -15.4, CAP_Y - CAP_R + 0.4);
    m.box('cap_w', [0.3, CAP_Y - CAP_R, 6.1], [8.2, CAP_Y + CAP_R, 9.9], 'bark', { rot: { axis: 'z', angle: 22.5, origin: [2.4, CAP_Y, 8] }, face: { west: { tex: END, uv: [0, 0, 16, 16] } } });
    m.box('cap_e', [7.8, CAP_Y - CAP_R, 6.1], [15.7, CAP_Y + CAP_R, 9.9], 'bark', { rot: { axis: 'z', angle: -22.5, origin: [13.6, CAP_Y, 8] }, face: { east: { tex: END, uv: [0, 0, 16, 16] } } });
    for (const [k, x, dy, dz] of [[0, 7.2, -0.6, 6.8], [1, 8, -1.2, 7.8], [2, 8.6, -0.4, 8.6]]) {
      m.box(`splinter_${k}`, [x, CAP_Y - 3.4 + dy, dz], [x + 0.4, CAP_Y - 0.8 + dy, dz + 0.5], 'plank', { split: '' });
    }
    m.box('wedge_w', [0.8, CAP_Y + CAP_R - 0.2, 6.6], [4, 31.5, 9.4], 'plank', { split: '' });
    lagging(m, true);
    m.box('fallen_board', [3, -16, 2], [6.6, -15.5, 14], 'plank', { split: '', rot: { axis: 'y', angle: 22.5, origin: [5, -16, 8] } });
    const r = rng(1361);
    for (let k = 0; k < 7; k++) {
      const x = 4 + r() * 8, z = 1 + r() * 13, s = 0.8 + r() * 1.6, h = 0.6 + r() * 1.2;
      m.box(`rock_${k}`, [x, -16, z], [x + s, -16 + h, z + s * (0.7 + r() * 0.6)], 'rock', { split: '' });
    }
    return m;
  }

  // Yielding steel arch: two legs and a crown piece of trough section, overlapping at the joints and held
  // by two clamps each, so the arch slides under load instead of buckling. Crown approximated by tangent bars
  // at 22.5 degree steps; mesh lagging rides on the outside; tie rods to the next set along the drift.
  function arch() {
    const m = mk('mine_support/arch');
    const CX = 8, CY = 21, R = 7, W = 1.8, L = 2 * R * Math.tan(Math.PI / 16) + 0.3, Z0 = 7.1, Z1 = 8.9;
    m.box('leg_w', [CX - R - W / 2, -16, Z0], [CX - R + W / 2, CY + 0.6, Z1], 'arch', { split: '' });
    m.box('leg_e', [CX + R - W / 2, -16, Z0], [CX + R + W / 2, CY + 0.6, Z1], 'arch', { split: '' });
    const tangent = (name, th, rad, w, l, z0, z1, mat) => {
      const t = th * Math.PI / 180, px = CX - rad * Math.cos(t), py = CY + rad * Math.sin(t);
      const vertical = th <= 45 || th >= 135;
      const rot = th <= 45 ? -th : th >= 135 ? 180 - th : 90 - th;
      const f = vertical ? [px - w / 2, py - l / 2, z0] : [px - l / 2, py - w / 2, z0];
      const to = vertical ? [px + w / 2, py + l / 2, z1] : [px + l / 2, py + w / 2, z1];
      m.box(name, f, to, mat, { split: '', rot: rot ? { axis: 'z', angle: rot, origin: [px, py, 8] } : undefined });
    };
    for (let k = 1; k < 8; k++) tangent(`crown_${k}`, k * 22.5, R, W, L, Z0, Z1, 'arch');
    // overlaps and clamps at the yielding joints, just above the springing
    for (const [s, x] of [['w', CX - R], ['e', CX + R]]) {
      m.box(`overlap_${s}`, [x - W / 2 - 0.4, CY - 4, Z0 - 0.3], [x + W / 2 + 0.4, CY + 1.4, Z1 + 0.3], 'arch', { split: '' });
      for (const y of [CY - 3.4, CY - 0.6]) {
        m.box(`clamp_${s}_${y}`, [x - W / 2 - 0.8, y, Z0 - 0.6], [x + W / 2 + 0.8, y + 0.9, Z1 + 0.6], 'st', { split: '' });
        for (const z of [Z0 - 0.9, Z1 + 0.6]) m.box(`clamp_nut_${s}_${y}_${z}`, [x - 0.5, y + 0.1, z], [x + 0.5, y + 0.8, z + 0.3], 'bright', { split: '' });
      }
      m.box(`foot_${s}`, [x - 1.6, -16, Z0 - 0.8], [x + 1.6, -15.4, Z1 + 0.8], 'arch', { split: '' });
    }
    // mesh on the outside of the crown and behind the legs, the full length of the block along the drift
    for (let k = 1; k < 8; k++) tangent(`mesh_${k}`, k * 22.5, R + W / 2 + 0.15, 0.1, L + 0.2, 0, 16, 'mesh');
    for (const [s, x] of [['w', CX - R - W / 2 - 0.2], ['e', CX + R + W / 2 + 0.1]]) {
      m.box(`mesh_wall_${s}`, [x, -14, 0], [x + 0.1, CY, 16], 'mesh', { split: 'yz' });
    }
    // tie rods to the next arch along the drift
    for (const [n, x, y] of [['w', CX - R, 4], ['e', CX + R, 4], ['c', CX, CY + R - 0.4]]) {
      m.box(`tie_${n}`, [x - 0.2, y - 0.2, 0], [x + 0.2, y + 0.2, 16], 'st', { split: '' });
    }
    return m;
  }

  const BUILDS = {
    mine_support: { model: timber },
    mine_support_damaged: { model: damaged },
    mine_support_arch: { model: arch },
  };

  window.MSP = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous through PCART.realize/save at call time: the headless runner swaps in its own
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) {
      return PCART.realize(root, timber().merge(damaged(), 0, 0, 20, 'd_').merge(arch(), 0, 0, 40, 'a_'), 'mine_support_preview');
    },
  };
})();
