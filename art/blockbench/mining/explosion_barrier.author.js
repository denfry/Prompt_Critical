// Explosion barriers, hand-authored for Blockbench (replace the spec_metallurgy.py placeholders): a stone
// dust barrier and a water trough barrier, both hung under the roof of a roadway.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/explosion_barrier.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); EXB.paint('<repo>')
//   await EXB.exportAll('<repo>')
//
// 1x1x1, model x 0..16, y 0..16 (the roof is y 16), z 0..16; the roadway runs along z. Both barriers work by
// being knocked down by the pressure wave that runs ahead of the flame: the stone dust barrier's boards lie
// loose on their bearers, unnailed, so the wave throws the inert dust into the roadway; the water troughs
// hang on open hooks and tip. Shelves and troughs run across the roadway on bearers from roof hangers.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/explosion_barrier';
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

  // Inert limestone dust heaped on the boards: off-white powder lying in soft drifts, a few clods where it caked,
  // a thin grey film of settled coal dust in patches.
  T.dust = () => {
    const H = field(W, W), drift = fbm(1502, W, W, [20, 8, 4], [1.2, 0.6, 0.3]), cl = cells(W, W, 14, 1503), coal = fbm(1504, W, W, [14, 6], [1, 0.5]), r = rng(1501);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const c = cl(x, y);
      H.set(x, y, drift(x, y) * 1.4 + (c.site.v > 0.8 ? Math.max(0, 1 - c.d / 3.2) * 0.45 : 0));
    }
    return bake(H, (x, y) => {
      let col = mix([214, 210, 200], [196, 192, 182], smooth(-0.3, 0.3, drift(x, y)));
      col = mix(col, [128, 124, 118], smooth(0.12, 0.45, coal(x, y)) * 0.55);
      return shade(col, 1 + (r() - 0.5) * 0.025);
    }, 0.7, { cavity: 0.1 });
  };

  // Loose shelf boards, rough sawn spruce: grain along the board, circular-saw ripples, one knot, limestone dust
  // packed into the open grain and the joint. Two boards a tile.
  T.board = () => {
    const H = field(W, W), warp = fbm(1512, W, W, [16, 6], [1, 0.4]), dust = fbm(1513, W, W, [8], [1]), r = rng(1511);
    const KX = 40, KY = 14;
    const gr = (x, y) => {
      const kd = Math.hypot((y - KY) * 0.7, (x - KX) * 0.25);
      return Math.sin((y + warp(x, y) * 1.1 + (kd < 8 ? (8 - kd) * 1.4 * Math.sign(y - KY + 0.01) : 0)) * 2 * Math.PI / 3.8);
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const xx = x % 32;
      H.set(x, y, gr(x, y) * 0.2 + Math.sin((x + warp(x, y)) * 2 * Math.PI / 8.5) * 0.08 + (xx === 0 || xx === 31 ? -1.6 : 0));
    }
    return bake(H, (x, y) => {
      const xx = x % 32, joint = xx === 0 || xx === 31;
      const kd = Math.hypot((y - KY) * 0.7, (x - KX) * 0.25);
      let col = mix([150, 126, 92], [124, 100, 72], smooth(-0.6, 0.9, gr(x, y)));
      if (kd < 2.0 && x >= 32) col = mix(col, [70, 50, 34], 0.7);
      col = mix(col, [200, 196, 184], clamp(0.12 + dust(x, y) * 0.5 + (joint ? 0.4 : 0), 0, 0.6) * (gr(x, y) < -0.3 ? 1.3 : 0.7));
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 0.9, { cavity: 0.2 });
  };

  // PVC trough: smooth injection-moulded plastic in blue-grey, a bead at the rim and a moulding parting line, soft
  // sink marks, fine scratches where it was handled, a dust film. Two faces a tile (side and rim).
  T.trough = () => {
    const H = field(W, W), sink = fbm(1522, W, W, [24, 10], [1, 0.4]), scr = runs(1524, 3, 3, 6, W), dust = fbm(1523, W, W, [10], [1]), r = rng(1521);
    const rim = (y) => y % 32;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ry = rim(y);
      H.set(x, y, sink(x, y) * 0.5 + (ry < 3 ? 1.2 - ry * 0.3 : 0) + (ry === 3 ? -0.6 : 0) + (ry === 16 ? -0.4 : 0) - (scr(x, y) > 0.3 ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      const ry = rim(y);
      let col = mix([98, 132, 152], [88, 120, 140], smooth(-0.2, 0.2, sink(x, y)));
      if (ry < 3) col = shade(col, 0.82);
      if (scr(x, y) > 0.3) col = mix(col, [150, 172, 184], 0.5);
      col = mix(col, [132, 130, 120], clamp(dust(x, y) - 0.45, 0, 1) * 0.3);
      return shade(col, 1 + (r() - 0.5) * 0.02);
    }, 0.7, { cavity: 0.1, gloss: 0.35 });
  };

  // Water in the trough: dark with a film of settled dust, crossing ripples from a draught along the roadway, a
  // patchy grey-brown film broken by them, bright glints on the crests facing the lamp.
  T.water = () => {
    const H = field(W, W), film = fbm(1532, W, W, [14, 6], [1, 0.5]), r = rng(1531);
    const ph = fbm(1533, W, W, [12, 5], [4, 2]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, Math.sin((x * 2 + y * 1 + ph(x, y) * 2.2) * 2 * Math.PI / W) * 0.16 + Math.sin((x * 1 - y * 2 + ph(y, x) * 2.2) * 2 * Math.PI / W * 2) * 0.1);
    }
    return bake(H, (x, y) => {
      let col = mix([42, 68, 84], [48, 74, 90], smooth(-0.3, 0.3, film(x, y)));
      col = mix(col, [104, 98, 88], smooth(0.15, 0.5, film(x, y)) * 0.3);
      return shade(col, 1 + (r() - 0.5) * 0.02);
    }, 1.4, { cavity: 0, gloss: 0.25 });
  };

  const MAT = {
    dust: { tex: 'explosion_barrier/dust', P: 16 }, board: { tex: 'explosion_barrier/board', P: 16 },
    tr: { tex: 'explosion_barrier/trough', P: 16 }, wat: { tex: 'explosion_barrier/water', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'explosion_barrier/board' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // Roof hangers and the cross bearers a shelf or rail sits on.
  function hangers(m, y) {
    for (const [s, x] of [['w', 1], ['e', 14]]) {
      m.box(`hanger_${s}`, [x, y, 7.4], [x + 1, 16, 8.6], 'st', { split: '' });
      m.box(`hanger_plate_${s}`, [x - 0.8, 15.6, 6.6], [x + 1.8, 16, 9.4], 'st', { split: '' });
    }
  }

  // Stone dust barrier: two tiers of loose boards on bearers, each with a heap of dust.
  function stone() {
    const m = mk();
    hangers(m, 7.6);
    for (const [k, y] of [[0, 8], [1, 11.4]]) {
      m.box(`bearer_${k}_n`, [0.4, y - 0.6, 3.6], [15.6, y, 4.4], 'st', { split: '' });
      m.box(`bearer_${k}_s`, [0.4, y - 0.6, 11.6], [15.6, y, 12.4], 'st', { split: '' });
      // boards along the roadway, lying loose side by side with a gap
      for (let b = 0; b < 4; b++) m.box(`board_${k}_${b}`, [1.6 + b * 3.25, y, 2.4], [4.6 + b * 3.25, y + 0.5, 13.6], 'board', { split: '' });
      // dust heaped highest along the middle
      m.box(`dust_${k}_a`, [2, y + 0.5, 3], [14, y + 1.2, 13], 'dust', { split: '' });
      m.box(`dust_${k}_b`, [3.4, y + 1.2, 4], [12.6, y + 1.8, 12], 'dust', { split: '' });
      m.box(`dust_${k}_c`, [5.2, y + 1.8, 5.4], [10.8, y + 2.2, 10.6], 'dust', { split: '' });
    }
    return m;
  }

  // Water barrier: an I-section rail under the roof, three troughs on open hooks.
  function water() {
    const m = mk('explosion_barrier/trough');
    hangers(m, 13.6);
    m.box('rail_web', [0, 13.6, 7.7], [16, 14.8, 8.3], 'st', { split: 'x' });
    m.box('rail_flange_lo', [0, 13.2, 7], [16, 13.6, 9], 'st', { split: 'x' });
    m.box('rail_flange_hi', [0, 14.8, 7], [16, 15.2, 9], 'st', { split: 'x' });
    for (const [i, x] of [[0, 0.6], [1, 5.6], [2, 10.6]]) {
      // trough body narrower at the bottom; rim lips; water a little below the rim
      m.box(`trough_${i}_bottom`, [x + 0.8, 7.6, 3.6], [x + 4, 8.2, 12.4], 'tr', { split: '' });
      m.box(`trough_${i}_body`, [x + 0.4, 8.2, 3.2], [x + 4.4, 11.6, 12.8], 'tr', { split: '', hide: ['up'] });
      m.box(`trough_${i}_rim_n`, [x, 11.6, 2.8], [x + 4.8, 12, 3.6], 'tr', { split: '' });
      m.box(`trough_${i}_rim_s`, [x, 11.6, 12.4], [x + 4.8, 12, 13.2], 'tr', { split: '' });
      m.box(`trough_${i}_water`, [x + 0.5, 11.1, 3.6], [x + 4.3, 11.2, 12.4], 'wat', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
      for (const z of [5, 11]) {
        m.box(`hook_${i}_${z}`, [x + 2.2, 12, z - 0.2], [x + 2.6, 13.4, z + 0.2], 'bright', { split: '' });
        m.box(`hook_${i}_${z}_bar`, [x + 2.2, 13.2, Math.min(z, 8)], [x + 2.6, 13.4, Math.max(z, 8)], 'bright', { split: '' });
      }
    }
    return m;
  }

  const BUILDS = { explosion_barrier: { model: stone }, explosion_barrier_water: { model: water } };

  window.EXB = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous through PCART.realize/save at call time: the headless runner swaps in its own
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) { return PCART.realize(root, stone().merge(water(), 20, 0, 0, 'w_'), 'explosion_barrier_preview'); },
  };
})();
