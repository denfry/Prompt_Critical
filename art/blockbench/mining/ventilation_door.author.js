// Ventilation door and louvre regulator, hand-authored for Blockbench (replace the spec_metallurgy.py
// placeholders).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/ventilation_door.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); VDR.paint('<repo>')
//   await VDR.exportAll('<repo>')
//
// 1x2x1 blocks, model x 0..16, y 0..32, z 0..16; the doorway sits in the middle of a partition (z 6..10).
// The door is a steel-framed leaf of planks clad in conveyor belting on the pressure side, hung on strap
// hinges, sealed with rubber flaps; open, it stands square to the partition. The regulator has the same frame
// with six louvre blades. Its four window steps (VentilationDoorBlock.WINDOW_FRACTIONS: 10, 25, 50 and 100 % of
// the doorway) each get a model: for overlapping blades the free area is 1 - cos(theta) of the doorway, so the
// blades stand at the nearest 22.5 degrees to acos(1 - f): 22.5, 45, 67.5 and 90 (edge-on). A hand quadrant on
// the post shows the setting.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, rivet, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/ventilation_door';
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
  const prof1 = (seed, S, cell) => { const n = PCART.vnoise(rng(seed), 1, S, cell); return (y) => n(0, wrap(y, S)); };

  // Door planks, vertical, tarred: four 25 cm boards a tile with the grain running down them, a knot, open joints
  // where the tar pooled dark, tar drips from the top, square-cut nail heads top and bottom with rust bleeding.
  T.planks = () => {
    const H = field(W, W), warp = fbm(1402, W, W, [16, 6], [1, 0.4]), tone = fbm(1403, W, W, [12], [1]), r = rng(1401);
    const heads = [], KY = [20, 40, 12, 46];
    for (let b = 0; b < 4; b++) for (const y of [6, 56]) heads.push([b * 16 + 8, y]);
    const drip = runs(1404, 6, 6, 18, W);
    const gr = (x, y, b) => Math.sin((x + warp(x, y) * 1.2 + (Math.hypot((x - b * 16 - 8) * 0.6, (y - KY[b]) * 0.22) < 6 ? (6 - Math.hypot((x - b * 16 - 8) * 0.6, (y - KY[b]) * 0.22)) * 1.2 : 0)) * 2 * Math.PI / 3.6);
    const hrun = (x, y) => { let m = 0; for (const [cx, cy] of heads) { const dy = wrap(y - cy, W), dx = Math.abs(x - cx); if (dy > 0 && dy < 9 && dx < 1.2) m = Math.max(m, (1 - dx / 1.2) * (1 - dy / 9)); } return m; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = Math.floor(x / 16), xx = x % 16;
      H.set(x, y, gr(x, y, b) * 0.2 + (xx === 0 || xx === 15 ? -1.2 : 0) + tone(x, y) * 0.3);
    }
    for (const [cx, cy] of heads) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) H.add(cx + i, cy + j, 0.8);
    return bake(H, (x, y) => {
      const b = Math.floor(x / 16), xx = x % 16;
      let col = mix([104, 78, 56], [86, 64, 46], smooth(-0.7, 0.9, gr(x, y, b)));
      col = shade(col, 0.88 + tone(x, y) * 0.24 + (b % 2) * 0.06);
      if (xx === 0 || xx === 15) col = [30, 24, 20];
      const kd = Math.hypot((x - b * 16 - 8) * 0.6, (y - KY[b]) * 0.22);
      if (kd < 1.8) col = mix(col, [48, 34, 26], 0.7);
      const dr = drip(x, y); if (dr > 0.2) col = shade(col, 1 - dr * 0.3);
      for (const [cx, cy] of heads) if (Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1) col = [118, 112, 106];
      const hr = hrun(x, y); if (hr > 0.1) col = mix(col, [112, 62, 34], hr * 0.7);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 0.9, { cavity: 0.25, gloss: 0.1 });
  };

  // Conveyor belting on the pressure side: black rubber, dull and slightly dished between fine ply-edge scuffs along
  // the belt, worn through at a few spots to the tan fabric ply with its woven threads showing.
  T.belting = () => {
    const H = field(W, W), wear = fbm(1412, W, W, [14, 6], [1, 0.5]), tone = fbm(1413, W, W, [20, 8], [1, 0.5]), r = rng(1411), sc = runs(1414, 8, 6, 14, W);
    const bare = (x, y) => wear(x, y) > 0.5;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const weave = ((x >> 1) + (y >> 1)) % 2 === 0 ? 0.22 : -0.1;
      H.set(x, y, bare(x, y) ? -0.9 + weave : tone(x, y) * 0.7 + (sc(x, y) > 0.3 ? 0.25 : 0));
    }
    return bake(H, (x, y) => {
      if (bare(x, y)) { const t = ((x >> 1) + (y >> 1)) % 2 === 0; return t ? [114, 100, 76] : [88, 76, 58]; }
      let col = mix([30, 30, 32], [44, 44, 46], smooth(-0.3, 0.3, tone(x, y)));
      if (wear(x, y) > 0.34) col = mix(col, [72, 66, 56], smooth(0.34, 0.5, wear(x, y)) * 0.6);
      if (sc(x, y) > 0.3) col = mix(col, [62, 62, 64], 0.5);
      return shade(col, 1 + (r() - 0.5) * 0.04);
    }, 0.8, { cavity: 0.2, gloss: 0.08 });
  };

  // Frame and blade steel, painted grey-green over rolled plate: orange peel, paint blistering round rust pits that
  // broke through, rust weeping down from them, rolling marks along the section.
  T.steel = () => {
    const H = field(W, W), peel = fbm(1422, W, W, [3, 7], [0.5, 0.4]), tone = fbm(1423, W, W, [18], [1]), r = rng(1421), rows = prof1(1424, W, 2);
    const pr = rng(1425), pits = []; for (let i = 0; i < 9; i++) pits.push({ x: pr() * W, y: pr() * W, s: 1.2 + pr() * 1.6 });
    const pit = (x, y) => { let m = 0; for (const q of pits) { let dx = Math.abs(x + 0.5 - q.x), dy = Math.abs(y + 0.5 - q.y); if (dx > W / 2) dx = W - dx; if (dy > W / 2) dy = W - dy; m = Math.max(m, 1 - Math.hypot(dx, dy) / q.s); } return m; };
    const wp = runs(1426, 5, 8, 20, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = pit(x, y);
      H.set(x, y, peel(x, y) * 0.2 + (rows(y) - 0.5) * 0.25 + (p > 0.45 ? -0.9 : p > -0.9 && p > 0 ? 0.45 * p : 0));
    }
    return bake(H, (x, y) => {
      const p = pit(x, y);
      let col = mix([82, 94, 86], [92, 104, 96], smooth(-0.3, 0.3, tone(x, y)));
      if (p > 0.45) col = mix([104, 66, 44], [70, 46, 34], p);
      else if (p > 0) col = mix(col, [104, 98, 78], p * 0.4);
      const w = wp(x, y); if (w > 0.15) col = mix(col, [118, 68, 40], w * 0.55);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 1.0, { cavity: 0.15, gloss: 0.1 });
  };

  // Door sign (32 px, fixed UV): vitreous-enamel plate, red with a white band carrying black lettering as word
  // dashes, a dark rim, two mounting holes with rust, enamel chipped at one corner down to the iron, a gloss.
  T.sign = () => {
    const S = 32, im = img(S, S), r = rng(1431), tone = fbm(1432, S, S, [8], [1]);
    const word = (x0, x1, y0) => { for (let x = x0; x <= x1; x++) { const gap = (x - x0) % 4 === 3 || ((x - x0) * 7 + y0) % 11 === 0; if (!gap) for (let y = y0; y < y0 + 3; y++) put(im, x, y, [34, 30, 28]); } };
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const edge = Math.min(x, y, S - 1 - x, S - 1 - y);
      let col = mix([174, 34, 28], [160, 30, 26], tone(x, y));
      if (edge < 1) col = [54, 52, 50]; else if (edge === 1) col = [226, 220, 208];
      if (y >= 11 && y < 21 && edge >= 2) col = mix([228, 224, 212], [214, 210, 198], tone(x, y));
      if (edge >= 2 && x + y * 0.6 > 8 && x + y * 0.6 < 12) col = mix(col, [255, 255, 255], 0.12);
      put(im, x, y, col);
    }
    word(4, 27, 12); word(4, 20, 16);
    for (const [hx, hy] of [[4, 4], [27, 4], [4, 27], [27, 27]]) {
      put(im, hx, hy, [38, 34, 32]); put(im, hx + 1, hy, [110, 80, 60]); put(im, hx, hy + 1, [96, 58, 38]);
      if (hy > 20) put(im, hx, hy + 2, [128, 70, 40]);
    }
    for (const [cx, cy] of [[1, 1], [2, 1], [1, 2], [3, 1], [1, 3], [2, 2]]) put(im, cx, cy, cx + cy > 4 ? [120, 66, 44] : [92, 88, 84]);
    return im;
  };

  // Brightness trim against the old textures (kept within 15 percent of them).
  const GAIN = {planks: 1.22, belting: 0.88, sign: 0.93};
  for (const n of Object.keys(GAIN)) { const f0 = T[n]; T[n] = () => { const im = f0(); for (let i = 0; i < im.d.length; i += 4) for (let j = 0; j < 3; j++) im.d[i + j] = im.d[i + j] * GAIN[n]; return im; }; }

  const MAT = {
    pl: { tex: 'ventilation_door/planks', P: 16 }, belt: { tex: 'ventilation_door/belting', P: 16 },
    vs: { tex: 'ventilation_door/steel', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'ventilation_door/steel' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // Steel channel frame set in the partition: posts, lintel, threshold.
  function frame(m) {
    m.box('post_w', [0, 0, 6], [2, 29, 10], 'vs', { split: 'y' });
    m.box('post_e', [14, 0, 6], [16, 29, 10], 'vs', { split: 'y' });
    m.box('lintel', [0, 29, 6], [16, 32, 10], 'vs', { split: '' });
    m.box('threshold', [2, 0, 6.4], [14, 0.5, 9.6], 'vs', { split: '' });
  }

  // Door leaf between x0..x1 along `ax` laid flat in the doorway (closed) or swung to stand along z (open).
  function leaf(m, open) {
    // closed: leaf in the plane z 7..8.6, hinge on the west post at z 8.6; open: square to it, x 2..3.6.
    const L = (a0, a1, y0, y1, d0, d1, mat, name, o) => {
      if (!open) m.box(name, [a0, y0, d0], [a1, y1, d1], mat, o);
      else m.box(name, [2 + (8.6 - d1), y0, 8.6 + (a0 - 2)], [2 + (8.6 - d0), y1, 8.6 + (a1 - 2)], mat, o);
    };
    L(2.1, 13.9, 0.6, 28.8, 7.4, 8.6, 'pl', 'leaf', {});
    L(2.1, 13.9, 0.6, 28.8, 7.1, 7.4, 'belt', 'leaf_belting', {});
    // braces and strap hinges on the planks side
    for (const y of [4, 15, 25]) L(2.1, 13.9, y, y + 1.4, 8.6, 8.9, 'vs', `ledge_${y}`, { split: '' });
    for (const y of [5, 24]) L(2.1, 8, y - 0.3, y + 0.9, 8.9, 9.1, 'st', `hinge_strap_${y}`, { split: '' });
    // rubber seal flaps proud of the leaf on the belted side, round the edges
    L(2.1, 13.9, 0.1, 0.6, 7.1, 7.3, 'belt', 'flap_bottom', { split: '' });
    L(13.5, 14.4, 0.6, 28.8, 7, 7.2, 'belt', 'flap_side', { split: '' });
    // latch handle and the warning plate
    L(11.6, 12.4, 13, 16, 8.9, 9.6, 'st', 'handle', { split: '' });
    L(11.6, 12.4, 13, 16, 6.4, 7.1, 'st', 'handle_back', { split: '' });
    if (!open) m.plate('sign', [5, 18, 6.95], [11, 22, 7.1], 'vs', 'north', 'ventilation_door/sign', { hide: ['south'] });
    else m.plate('sign', [3.65, 18, 11.6], [3.8, 22, 17.6], 'vs', 'east', 'ventilation_door/sign', { hide: ['west'] });
    // hinge knuckles stay on the post
    for (const y of [5, 24]) m.box(`knuckle_${y}`, [1.6, y - 0.4, 8.4], [2.6, y + 1.2, 9.4], 'st', { split: '' });
  }

  function door() { const m = mk('ventilation_door/planks'); frame(m); leaf(m, false); return m; }
  function doorOpen() { const m = mk('ventilation_door/planks'); frame(m); leaf(m, true); return m; }

  // Louvre regulator: six blades on spindles across the doorway, tied by a link bar to the hand quadrant.
  function regulator(theta) {
    const m = mk();
    frame(m);
    const n = 6, y0 = 1, pitch = 27.6 / n, w = pitch + 0.4;
    for (let k = 0; k < n; k++) {
      const yc = y0 + pitch * (k + 0.5);
      if (theta === 90) m.box(`blade_${k}`, [2.1, yc - 0.2, 8 - w / 2], [13.9, yc + 0.2, 8 + w / 2], 'vs', { split: '' });
      else {
        const vertical = theta <= 45, a = vertical ? theta : theta - 90;
        const f = vertical ? [2.1, yc - w / 2, 7.8] : [2.1, yc - 0.2, 8 - w / 2];
        const t = vertical ? [13.9, yc + w / 2, 8.2] : [13.9, yc + 0.2, 8 + w / 2];
        m.box(`blade_${k}`, f, t, 'vs', { split: '', rot: { axis: 'x', angle: a, origin: [8, yc, 8] } });
      }
      m.box(`spindle_${k}`, [1.6, yc - 0.3, 7.7], [14.4, yc + 0.3, 8.3], 'bright', { split: '' });
      // crank on the east end; its pin moves with the blade angle, the link bar follows the pins
      const t = theta * Math.PI / 180, py = yc + 1.2 * Math.sin(t), pz = 8 - 1.2 * Math.cos(t);
      m.box(`crank_pin_${k}`, [14, py - 0.25, pz - 0.25], [14.6, py + 0.25, pz + 0.25], 'st', { split: '' });
    }
    const t = theta * Math.PI / 180, dz = -1.2 * Math.cos(t), dy = 1.2 * Math.sin(t);
    m.box('link_bar', [14.1, y0 + pitch / 2 + dy - 0.3, 8 + dz - 0.3], [14.5, y0 + pitch * (n - 0.5) + dy + 0.3, 8 + dz + 0.3], 'st', { split: '' });
    // hand quadrant on the east post: notched arc and the lever set to this step
    m.box('quadrant', [16, 12, 7], [16.3, 18, 11], 'st', { split: '' });
    const lever = { axis: 'x', angle: [0, 22.5, 45, -45][[22.5, 45, 67.5, 90].indexOf(theta)], origin: [16.4, 13, 9] };
    m.box('lever', [16.3, 13, 8.7], [16.7, 19.5, 9.3], 'red', { split: '', rot: lever.angle ? lever : undefined });
    return m;
  }

  const STEPS = [['ventilation_door_regulator', 22.5], ['ventilation_door_regulator_25', 45],
    ['ventilation_door_regulator_50', 67.5], ['ventilation_door_regulator_100', 90]];
  const BUILDS = { ventilation_door: { model: door }, ventilation_door_open: { model: doorOpen } };
  for (const [id, th] of STEPS) BUILDS[id] = { model: () => regulator(th) };

  window.VDR = {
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
      let m = door().merge(doorOpen(), 20, 0, 0, 'o_');
      STEPS.forEach(([id, th], i) => { m = m.merge(regulator(th), 40 + i * 20, 0, 0, `r${i}_`); });
      return PCART.realize(root, m, 'ventilation_door_preview');
    },
  };
})();
