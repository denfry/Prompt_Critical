// Baum-type air-pulsated coal jig, hand-authored for Blockbench (replaces the spec_visual.py and
// spec_metallurgy.py placeholders), plus its panel board.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/coal_prep/coal_jig.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); JIG.paint('<repo>')
//   await JIG.exportAll('<repo>')
//
// 2x2x1 blocks, model x 0..32, y 0..32, z 0..16, front to the north. A riveted tank on legs over a hutch.
// Lengthwise it is split into the closed air chamber (north half) and the jigging compartment (south half,
// open), where the bed lies on the screen plate under the pulsating water: refuse at the bottom, middlings,
// washed coal on top, which is what the jig is for. Rotary air valves sit on the air chamber along the
// pulsator shaft (the pulsator partial, spun about x through y 27, z 8). The Create shaft comes into the
// lower west cell at y 8, z 8 and drives the pulsator through a chain in the casing on the west end. Raw coal
// comes down the feed chute at the west end, washed coal overflows the east lip with the water, middlings and
// refuse leave through gates (east and front). Low-pressure air comes along the top, back water down the
// north side into the hutch.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, rivet, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/coal_jig';
  const T = {};
  const AY = 27, AZ = 8;

  // Relief painters (art restyle): height field + albedo, lit from the top left, 4 px per model unit (64 px a tile).
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const W = 64;
  const stretch = (seed, w, h, g, sx, sy) => { const n = PCART.vnoise(rng(seed), w / sx, h / sy, g); return (x, y) => n(x / sx, y / sy); };
  // A round rivet head (dome) on the height field, with the rust that weeps from under it in the albedo mask.
  const dome = (F, cx, cy, rad, v) => {
    for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * Math.sqrt(1 - q * q));
    }
  };

  // Tank plate: rolled steel painted grey-blue, a lap seam along the top edge of the tile and a butt strap down the
  // left edge, both riveted (rust weeps under every head), mill scale flecks, paint chipped at the seams, wet and
  // coal-black low down where the slurry splashes and runs.
  T.tank = () => {
    const r = rng(1801), H = field(W, W), R = field(W, W), K = field(W, W);
    const roll = stretch(1802, W, W, 16, 8, 1), fine = fbm(1803, W, W, [16, 8, 4], [0.5, 0.35, 0.2]), runs = stretch(1804, W, W, 8, 1, 6);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (roll(x, y) - 0.5) * 0.5 + fine(x, y));
    // lap seam: the upper plate's edge stands 1 px proud for rows 3..4, the shadow line below it
    for (let x = 0; x < W; x++) { H.add(x, 2, 0.5); H.add(x, 3, 1.1); H.add(x, 4, 1.1); H.add(x, 5, -0.5); for (let y = 0; y < 3; y++) H.add(x, y, 0.5); }
    // butt strap on the left edge: a raised bar 6 px wide with its own edge shadow
    for (let y = 0; y < W; y++) { for (let x = 1; x <= 6; x++) H.add(x, y, 0.9); H.add(0, y, -0.4); H.add(7, y, -0.5); }
    const heads = [];
    for (let x = 4; x < W; x += 8) heads.push([x + (r() - 0.5) * 0.6, 0.9]);
    for (let y = 8; y < W; y += 8) heads.push([3.5, y + (r() - 0.5) * 0.6]);
    for (let x = 12; x < W; x += 8) heads.push([x + (r() - 0.5) * 0.6, 7.5]);
    for (const [hx, hy] of heads) {
      dome(H, hx, hy, 2.2, 1.3);
      // rust weeps from under the head and runs down
      if (r() < 0.45) continue;
      const len = 3 + r() * 7;
      for (let t = 0; t < len; t += 0.6) for (let j = -1; j <= 1; j++) R.add(hx + j + Math.round((r() - 0.5) * 0.4), hy + 2 + t, (1 - t / len) * (j === 0 ? 0.32 : 0.1));
    }
    // paint chips along the seam edges, bare steel in the middle and a rust rim
    for (let i = 0; i < 14; i++) {
      const cx = r() < 0.5 ? 2 + r() * 6 : r() * W, cy = r() < 0.5 ? r() * 8 : r() * W, s = 1 + r() * 1.8;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const d = Math.hypot(x, y * 1.3) / s + (r() - 0.5) * 0.5;
        if (d < 1) { K.set(cx + x, cy + y, 2); H.add(cx + x, cy + y, -0.45); } else if (d < 1.5 && !K.at(cx + x, cy + y)) K.set(cx + x, cy + y, 1);
      }
    }
    const scale = fbm(1805, W, W, [6, 3], [1, 0.6]);
    return bake(H, (x, y) => {
      let c = shade([84, 94, 102], 1 + fine(x, y) * 0.12);
      const wet = smooth(22, 62, y) * (0.35 + 0.65 * runs(x, y)) * 0.62;
      c = PCART.mix(c, [30, 32, 34], Math.min(0.62, wet));
      if (scale(x, y) > 0.55) c = shade(c, 0.9);
      const rust = Math.min(0.85, R.at(x, y) * 1.2);
      if (rust > 0.04) c = PCART.mix(c, [118, 64, 36], rust);
      const k = K.at(x, y);
      if (k === 2) c = [92, 84, 80]; else if (k === 1) c = PCART.mix(c, [118, 64, 36], 0.6);
      return c;
    }, 0.5);
  };
  // Bed strata seen at the open compartment, by depth inside a block: washed coal (black, glossy), middlings
  // (grey-brown), refuse shale (grey); used as a side texture with UV picking the band. Broken lumps 2 to 8 cm
  // across, each a facet of its own; the water makes everything darker and the coal shiny.
  T.bed = () => {
    const cC = cells(W, W, 230, 1811), cM = cells(W, W, 150, 1812, 1, 1.2), cR = cells(W, W, 90, 1813, 1, 1.7);
    const edge = stretch(1814, W, W, 8, 1, 1), H = field(W, W), A = [];
    const band = (x, y) => { const e = (edge(x, y) - 0.5) * 7; return y + e < 22 ? 0 : y + e < 42 ? 1 : 2; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = band(x, y), c = (b === 0 ? cC : b === 1 ? cM : cR)(x, y);
      let h = 1.6 - c.d * (b === 2 ? 0.16 : 0.22) + c.site.v * 0.9;
      if (c.gap < (b === 0 ? 1.1 : 1.4)) h -= 1.8;           // dark crevice between two lumps
      if (b === 2) h += Math.sin((x * 0.5 + c.site.u * 6)) * 0.12; // shale splits into leaves
      H.set(x, y, h);
      let col;
      if (b === 0) col = shade([34, 33, 34], 0.85 + c.site.v * 0.55);
      else if (b === 1) col = c.site.u < 0.55 ? shade([32, 30, 30], 0.8 + c.site.v * 0.5) : shade([118, 104, 90], 0.85 + c.site.v * 0.4);
      else col = c.site.u < 0.25 ? shade([116, 102, 82], 0.85 + c.site.v * 0.3) : shade([124, 122, 118], 0.85 + c.site.v * 0.4);
      A.push(col);
    }
    return bake(H, (x, y) => A[wrap(y, W) * W + wrap(x, W)], 0.6, { gloss: 0.3, cavity: 0.2 });
  };
  // Washed coal under the water surface: pulsating water standing in crossed ripples a hand's width across, a dark
  // slurry colour, the sky reflected as soft glints on the ripple crests and a thin scum of coal slime in the troughs.
  T.water = () => {
    const H = field(W, W), n = fbm(1821, W, W, [32, 16, 8], [1.6, 1.0, 0.5]), scum = fbm(1822, W, W, [16, 8], [1, 0.6]);
    const waves = [[4, 1, 0.35, 0.4], [-1, 3, 0.3, 2.1]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = n(x, y);
      for (const [a, b, amp, ph] of waves) h += Math.sin((a * x + b * y) / W * Math.PI * 2 + ph + n(x, y) * 2.2) * amp;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const trough = smooth(0.2, -0.9, H.at(x, y)), s = Math.max(0, scum(x, y) - 0.15);
      let c = PCART.mix([34, 46, 52], [24, 32, 36], trough);
      return PCART.mix(c, [62, 60, 52], Math.min(0.5, s * 0.9 * trough));
    }, 0.7, { gloss: 0.4, cavity: 0.08 });
  };

  const MAT = {
    tank: { tex: 'coal_jig/tank', P: 16 }, bed: { tex: 'coal_jig/bed', P: 16 }, wat: { tex: 'coal_jig/water', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'coal_jig/tank' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function jig() {
    const m = mk();
    // legs and the hutch narrowing to the refuse gate
    for (const x of [1, 28]) for (const z of [1, 12.5]) m.box(`leg_${x}_${z}`, [x, 0, z], [x + 3, 9, z + 2.5], 'ci', { split: '' });
    m.box('hutch', [3, 9, 1.5], [29, 14, 14.5], 'tank', { split: 'x' });
    m.box('hutch_low', [8, 5, 3.5], [24, 9, 12.5], 'tank', { split: 'x' });
    m.box('refuse_gate', [13, 4, 0.4], [19, 7.4, 3.5], 'ci', { split: '' });
    m.box('refuse_gate_wheel', [15.6, 7.4, 0.2], [16.4, 9.4, 1], 'red', { split: '' });
    // tank walls; the air chamber (north) is closed by its roof, the compartment (south) is open
    m.box('wall_n', [0, 14, 0], [32, 26, 1], 'tank', { split: 'x' });
    m.box('wall_s', [0, 14, 15], [32, 26, 16], 'tank', { split: 'x' });
    m.box('wall_w', [0, 14, 1], [1, 26, 15], 'tank', { split: '' });
    m.box('wall_e', [31, 14, 1], [32, 23, 15], 'tank', { split: '' });
    m.box('divider', [1, 16, 7.6], [31, 26, 8.4], 'tank', { split: 'x' });
    m.box('air_roof', [1, 25.4, 1], [31, 26, 7.6], 'tank', { split: 'x' });
    m.box('rim', [0, 26, 0], [32, 26.6, 1], 'ci', { split: 'x' });
    m.box('rim_s', [0, 26, 15], [32, 26.6, 16], 'ci', { split: 'x' });
    // the bed in its strata on the screen plate, water over it
    m.box('screen_plate', [1, 17.6, 8.4], [31, 18, 15], 'st', { split: 'x' });
    m.box('bed_refuse', [1, 18, 8.4], [31, 19.2, 15], 'bed', { split: 'x', face: { up: 'bed' } });
    m.box('bed_middlings', [1, 19.2, 8.4], [31, 20.2, 15], 'bed', { split: 'x' });
    m.box('bed_clean', [1, 20.2, 8.4], [31, 21.6, 15], 'bed', { split: 'x' });
    m.box('water', [1, 22.8, 8.4], [31, 23, 15], 'wat', { split: 'x', hide: ['down', 'north', 'south', 'east', 'west'] });
    // three rotary air valves on the air chamber along the pulsator shaft, bearings at the ends
    for (const x of [6, 14, 22]) {
      m.box(`valve_${x}`, [x, 26, 4.6], [x + 4, 29.6, 10.4], 'ci', { split: '' });
      m.box(`valve_port_${x}`, [x + 1, 26, 2], [x + 3, 28, 4.6], 'ci', { split: '' });
    }
    for (const x of [2.6, 28.4]) m.box(`bearing_${x}`, [x, 26, 6], [x + 1.6, 28.6, 10], 'ci', { split: '' });
    // chain casing on the west end from the input shaft up to the pulsator shaft, input bearing
    m.box('chain_case', [0.2, 4.6, 5], [2.4, 30.4, 11], 'red', { split: '' });
    m.prism('input_bearing', 'x', [8, 8], 2.2, 2.4, 4.4, 'ci', { split: '', ends: ['east'] });
    // low-pressure air main along the top with drops to the valves; back water down the north side
    m.box('air_main', [4, 30.6, 1.8], [30, 32, 3.2], 'st', { split: 'x' });
    for (const x of [7.4, 15.4, 23.4]) m.box(`air_drop_${x}`, [x, 28, 2], [x + 1.2, 30.6, 3], 'st', { split: '' });
    m.box('water_main', [26, 9, -0.6], [27.4, 32, 0.8], 'st', { split: 'y' });
    m.box('water_valve', [25.4, 16, -1.4], [28, 17.4, -0.6], 'red', { split: '' });
    // feed chute at the west end, washed coal overflow lip and middlings gate at the east end
    m.box('feed_chute', [1, 24.6, 9], [9, 25.4, 15], 'ci', { split: '', rot: { axis: 'z', angle: -22.5, origin: [9, 25, 12] } });
    m.box('feed_chute_n', [1, 25.4, 8.6], [9, 27.4, 9], 'ci', { split: '', rot: { axis: 'z', angle: -22.5, origin: [9, 25, 12] } });
    m.box('feed_chute_s', [1, 25.4, 15], [9, 27.4, 15.4], 'ci', { split: '', rot: { axis: 'z', angle: -22.5, origin: [9, 25, 12] } });
    m.box('overflow_lip', [31, 21.6, 8.6], [32, 22.4, 15], 'ci', { split: '' });
    m.box('overflow_spout', [32, 20.6, 8.6], [34, 21.6, 15], 'ci', { split: '', rot: { axis: 'z', angle: -22.5, origin: [32, 21.6, 12] } });
    m.box('middlings_gate', [32, 14.4, 9.6], [33.2, 17.6, 14], 'ci', { split: '' });
    return m;
  }

  // Pulsator partial: shaft along x through (27, 8), the upper chain sprocket at the west end, and a cam disc
  // between valves showing the turn.
  function pulsator() {
    const m = mk('material/bright_steel');
    m.prism('shaft', 'x', [AY, AZ], 0.8, 0.6, 30, 'bright', { split: '', ends: ['east'] });
    m.prism('sprocket', 'x', [AY, AZ], 2.4, 0.6, 1.8, 'st', { split: '', ends: ['east', 'west'] });
    for (const x of [11, 19]) {
      m.prism(`cam_${x}`, 'x', [AY, AZ], 1.8, x, x + 1, 'st', { split: '', ends: ['east', 'west'] });
      m.box(`cam_lobe_${x}`, [x, AY + 1.4, AZ - 0.6], [x + 1, AY + 2.6, AZ + 0.6], 'st', { split: '' });
    }
    return m;
  }



  const BUILDS = {
    coal_jig: { model: jig },
    'coal_jig/pulsator': { model: pulsator, java: 'coal_jig/partial/pulsator' },
  };

  window.JIG = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'coal_prep', id, BUILDS[id].java),
    exportAll: (root) => PCART.exportAll(root, 'coal_prep', BUILDS),
    preview(root) { return PCART.realize(root, jig().merge(pulsator(), 0, 0, 0, 'p_'), 'coal_jig_preview'); },
  };
})();
