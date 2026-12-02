// Moulding line of the I0 foundry, hand-authored for Blockbench (replaces the spec_visual.py placeholders):
// the sand mould in its flasks (empty, poured, cooling), the jolt-squeeze moulding machine and the shakeout
// grate.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/foundry/molding.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); MLD.paint('<repo>')
//   build + save each model in turn (MLD.build / MLD.save, ids in MLD.ids)
//
// Sand mould: 1x1x1. Cast-iron drag and cope with ribs, lugs with guide pins, handles, two clamps over the
// joint, a weight on the cope; on top the rammed sand with the pouring basin over the sprue (MachineFx wisp at
// x 10.5, z 10.5) and two risers (flame at x 4, z 11). Poured: metal glowing in the basin and risers; cooling:
// crusted dark metal.
// Moulding machine: 2x1x1 (x 0..32), Create shaft in from the west into the drive box. Base with the jolt
// cylinder, the table with pattern plate and flask (the table partial, which the renderer jolts), a swing
// yoke on two posts carrying the squeeze head, and the sand hopper with its gate and chute on the east.
// Shakeout grate: 2x1x2 (x 0..32, z 0..32). Base frame on four coil springs; the deck with its grate bars
// (the new deck partial, jolted by the renderer) and the unbalanced-mass vibrator on the west, driven by the
// Create shaft through the lower west cell.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, rivet, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const T = {};

  // ------------------------------------------------------------------ textures, 4 px per model unit
  // Relief painting (PCART.relief): a height field lit from the top left plus an albedo per material, 64 px a block.
  const wd = (d, n) => d - n * Math.round(d / n);
  // A round dent (v < 0) or boss with a smooth profile.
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
  // Value noise stretched sx times along x (brush and grinding marks); wraps.
  function streaks(r, w, h, g, sx) { const n = PCART.vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); }

  // Flask iron: grey cast iron straight from the sand, a sand-cast skin (fine pitting, a faint ripple where the mould
  // face was rapped), dusted with moulding sand that settles in the pits and the low places, and a few rust-brown
  // patches where damp sand lay against it.
  T['sand_mold/flask'] = () => {
    const W = 64, r = rng(2101), H = field(W, W), D = field(W, W);
    const wave = fbm(2102, W, W, [16, 8], [1, 0.6]), skin = fbm(2103, W, W, [4, 2], [1, 0.6]), tone = fbm(2104, W, W, [32, 16], [1, 0.6]);
    const dust = fbm(2105, W, W, [16, 8, 4], [1, 0.6, 0.4]), rust = fbm(2106, W, W, [16, 8], [1, 0.5]);
    for (let i = 0; i < 34; i++) { const x = r() * W, y = r() * W, pr = 0.6 + r() * 0.8; dab(H, x, y, pr, -0.8); dab(D, x, y, pr + 0.3, 0.7); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, wave(x, y) * 0.7 + skin(x, y) * 0.5);
    return bake(H, (x, y) => {
      let c = shade(mix([62, 60, 58], [52, 51, 52], smooth(-0.2, 0.2, tone(x, y))), 1 + skin(x, y) * 0.15);
      c = mix(c, [112, 78, 52], smooth(0.2, 0.34, rust(x, y)) * 0.28);
      const d = Math.min(1, D.at(x, y) + smooth(0.1, 0.45, dust(x, y) - wave(x, y) * 0.4) * 0.55);
      return mix(c, [98, 90, 76], d * 0.8);
    }, 0.7, { gloss: 0.04, cavity: 0.15 });
  };

  // Green moulding sand, rammed: bentonite-bound silica sand pressed into small clods by the rammer, darker where it
  // is damp, a few clusters of coal dust and a few pale loose silica grains where the surface was struck off.
  T['sand_mold/sand'] = () => {
    const W = 64, r = rng(2111), H = field(W, W), K = field(W, W);
    const lp = lumps(W, 120, 2112, 2.2, 4.2, 0.55), damp = fbm(2113, W, W, [16, 8], [1, 0.6]), fine = fbm(2114, W, W, [4, 2], [1, 0.6]);
    const coal = fbm(2115, W, W, [8, 4], [1, 0.6]);
    for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * W; dab(K, x, y, 0.9 + r() * 0.8, 1); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const l = lp(x, y);
      H.set(x, y, l.h * 0.5 + fine(x, y) * 0.5 - l.crev * 0.35);
    }
    return bake(H, (x, y) => {
      const l = lp(x, y);
      let c = shade(mix([108, 94, 78], [84, 72, 60], smooth(-0.2, 0.25, damp(x, y))), 0.92 + l.site.v * 0.16);
      c = mix(c, [40, 37, 36], smooth(0.12, 0.3, coal(x, y)) * 0.65 * (0.4 + l.site.u * 0.6));
      c = mix(c, [150, 132, 104], K.at(x, y) * 0.45);
      return shade(c, 1 - l.crev * 0.12);
    }, 0.8, { cavity: 0.18 });
  };

  // Poured metal glowing in the basin and risers: clear yellow-white iron under drifting orange oxide skin, torn open in
  // wrinkles where it wells up. Self-lit: painted, not lit.
  T['sand_mold/melt'] = () => {
    const W = 64, im = img(W, W), wx = fbm(2122, W, W, [16, 8], [1, 0.6]), wy = fbm(2123, W, W, [16, 8], [1, 0.6]);
    const isl = fbm(2124, W, W, [32, 16, 8], [1, 0.6, 0.3]), wr = fbm(2125, W, W, [8, 4, 2], [1, 0.6, 0.3]), tear = fbm(2126, W, W, [16, 8], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x + wx(x, y) * 12, v = y + wy(x, y) * 12, t = isl(u, v) * 1.3;
      let col = mix([255, 214, 120], [255, 240, 176], smooth(-0.3, 0.3, isl(u + 9, v - 5)));
      if (t > -0.05) {
        const ridge = 1 - Math.abs(wr(u, v)) * 2.4, crack = smooth(0.07, 0.01, Math.abs(tear(u, v)));
        let s = mix([255, 150, 52], [226, 100, 30], smooth(0.05, 0.4, t));
        s = shade(s, 0.88 + ridge * 0.22);
        col = mix(col, mix(s, [255, 210, 112], crack * 0.9), smooth(-0.05, 0.05, t));
      }
      put(im, x, y, col);
    }
    return im;
  };

  // Cooled iron skin on the sprue and risers: dark grey-blue oxide scale, wrinkled where the surface froze and shrank,
  // crazed with fine cracks that still glow dull red.
  T['sand_mold/crust'] = () => {
    const W = 64, H = field(W, W), G = field(W, W);
    const wave = fbm(2132, W, W, [16, 8, 4], [1, 0.6, 0.4]), tone = fbm(2133, W, W, [16, 8], [1, 0.6]), tear = fbm(2134, W, W, [16, 8], [1, 0.5]), fine = fbm(2135, W, W, [4, 2], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const cr = smooth(0.035, 0.005, Math.abs(tear(x, y)));
      G.set(x, y, cr);
      H.set(x, y, wave(x, y) * 1.4 + fine(x, y) * 0.3 - cr * 0.8);
    }
    return bake(H, (x, y) => {
      let c = mix([58, 54, 56], [44, 42, 46], smooth(-0.2, 0.2, tone(x, y)));
      c = mix(c, [84, 70, 62], smooth(0.1, 0.35, wave(x, y)) * 0.4);
      return mix(c, [150, 60, 24], G.at(x, y) * 0.85);
    }, 0.7, { gloss: 0.05, cavity: 0.15 });
  };

  // Machine paint: foundry green-grey enamel over cast iron, a mild orange peel, brushed marks, scuffed by flasks and
  // sand; chipped through to red-oxide primer and iron on the knocked places, rust bleeding down from the chips, and
  // sand dust lying in the low places.
  T['molding_station/paint'] = () => {
    const W = 64, r = rng(2141), H = field(W, W), P = field(W, W), R = field(W, W);
    const peel = fbm(2142, W, W, [4, 2], [1, 0.6]), wave = fbm(2143, W, W, [32, 16], [1, 0.6]), brush = streaks(r, W, W, 2, 12);
    const tone = fbm(2144, W, W, [32, 16], [1, 0.6]), dust = fbm(2145, W, W, [16, 8], [1, 0.6]), scuff = streaks(r, W, W, 3, 14);
    const flakes = [[10, 18, 1.5], [44, 40, 1.9], [24, 52, 1.1], [56, 10, 1.3]];
    for (const [cx, cy, s] of flakes) { dab(P, cx, cy, s * 1.5, 1); dab(R, cx, cy, s * 2, 0.5); smear(R, cx, cy + s, 5 + r() * 7, 0.6 + s * 0.3, 0.9, r); }
    const jag = fbm(2146, W, W, [8, 4], [1, 0.6]);
    const chip = (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of flakes) { const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W)) / s + jag(x, y) * 0.5; if (d < 1) return 2; if (d < 1.5) k = 1; }
      return k;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * 0.6 + peel(x, y) * 0.35 + (brush(x, y) - 0.5) * 0.15 - (k ? 0.45 : 0) - (k === 2 ? 0.25 : 0));
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return [96, 80, 70];
      let c = k === 1 ? [88, 62, 48] : shade(mix([70, 94, 82], [80, 100, 88], smooth(-0.2, 0.2, tone(x, y))), 1 + (brush(x, y) - 0.5) * 0.05);
      c = mix(c, [102, 118, 104], smooth(0.62, 0.85, scuff(x, y)) * 0.5);
      c = mix(c, [118, 108, 90], smooth(0.1, 0.4, dust(x, y)) * 0.35);
      const rust = Math.min(0.7, R.at(x, y));
      return rust > 0.05 ? mix(c, [112, 64, 38], rust) : c;
    }, 0.7, { gloss: 0.15, cavity: 0.12 });
  };

  // Pattern plate, 64 x 64 (the whole texture is mapped as one face, so the old 32 px layout scaled by two): a ground
  // steel plate with fine lengthwise grinding marks, and on it the wooden pattern, varnished red for cast iron, its
  // top edge catching the light and its lower edge in shade, a raised boss in the middle, a few bruised edges
  // showing bare pine, and two dowel holes in the plate.
  T['molding_station/pattern'] = () => {
    const W = 64, r = rng(2151), H = field(W, W), grind = streaks(r, W, W, 3, 20), drift = fbm(2152, W, W, [16, 8], [1, 0.6]);
    const lift = (x, y) => (x >= 12 && x < 52 && y >= 16 && y < 48 ? 2.2 : 0) + (x >= 26 && x < 38 && y >= 24 && y < 40 ? 1.2 : 0);
    const chipAt = [[14, 18], [50, 30], [24, 46], [40, 17]];
    const chip = (x, y) => chipAt.some(([cx, cy]) => Math.hypot(x - cx, (y - cy) * 1.3) < 1.3 + drift(x, y) * 1.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = (grind(x, y) - 0.5) * 0.25 + drift(x, y) * 0.2;
      const l = lift(x, y);
      if (l) { const ex = Math.min(x - 12, 51 - x), ey = Math.min(y - 16, 47 - y); h += l * (0.6 + 0.4 * smooth(0, 1.5, Math.min(ex, ey))); if (chip(x, y)) h -= 0.5; }
      H.set(x, y, h);
    }
    for (const [cx, cy] of [[5, 5], [58, 58]]) dab(H, cx, cy, 2, -1.2);
    return bake(H, (x, y) => {
      if (lift(x, y)) {
        if (chip(x, y)) return [206, 164, 112];
        const boss = x >= 26 && x < 38 && y >= 24 && y < 40;
        return shade(boss ? [188, 58, 46] : [168, 42, 36], 1 + drift(x, y) * 0.1);
      }
      if (Math.hypot(x - 5, y - 5) < 2.3 || Math.hypot(x - 58, y - 58) < 2.3) return [60, 62, 64];
      return shade(mix([146, 148, 150], [158, 160, 162], smooth(-0.2, 0.2, drift(x, y))), 1 + (grind(x, y) - 0.5) * 0.08);
    }, 0.9, { gloss: 0.1, cavity: 0.12 });
  };

  // Coil spring seen from the side: round spring-steel wire, oiled, wound as a helix, so the turns run on a slant
  // (a quarter row per column). 16 px a turn; the wire is round and lit from the top left, a dark gap between turns,
  // fine drawing marks along the wire and a few rusty freckles where oil has run off.
  T['shakeout_grate/spring'] = () => {
    const W = 64, r = rng(2161), H = field(W, W), draw = streaks(r, W, W, 3, 14), rust = fbm(2162, W, W, [8, 4], [1, 0.6]);
    const phase = (x, y) => (((y + x / 4) % 16) + 16) % 16;
    const prof = (p) => { const t = (p - 1) / 11; return t < 0 || t > 1 ? 0 : Math.sin(t * Math.PI); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, prof(phase(x, y)) * 3.4 + (draw(x, y) - 0.5) * 0.12);
    return bake(H, (x, y) => {
      const p = phase(x, y), w = prof(p);
      if (w <= 0) return [34, 34, 36];
      let c = shade(mix([122, 124, 130], [138, 140, 146], smooth(-0.2, 0.2, rust(x, y))), 1 + (draw(x, y) - 0.5) * 0.06);
      c = mix(c, [112, 76, 52], smooth(0.2, 0.4, rust(x, y) + (draw(x + 7, y) - 0.5) * 0.3) * 0.55);
      return c;
    }, 0.55, { gloss: 0.12, cavity: 0.1 });
  };

  const MAT = {
    fl: { tex: 'sand_mold/flask', P: 16 }, sand: { tex: 'sand_mold/sand', P: 16 }, melt: { tex: 'sand_mold/melt', P: 16 },
    crust: { tex: 'sand_mold/crust', P: 16 }, mp: { tex: 'molding_station/paint', P: 16 },
    pat: { tex: 'molding_station/pattern', P: 16 }, spring: { tex: 'shakeout_grate/spring', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Flask pair with sand top at y 12 between x0..x1, z0..z1 (shared by the mould and the machine's flask).
  function mold(state) {
    const m = mk('sand_mold/sand');
    m.box('drag', [1, 0, 1], [15, 6, 15], 'fl', { split: '', face: { up: 'sand' } });
    m.box('cope', [1, 6.2, 1], [15, 12, 15], 'fl', { split: '', face: { up: 'sand' } });
    for (const y of [2.6, 9]) {
      m.box(`rib_n_${y}`, [1.4, y, 0.6], [14.6, y + 0.8, 1], 'fl', { split: '' });
      m.box(`rib_s_${y}`, [1.4, y, 15], [14.6, y + 0.8, 15.4], 'fl', { split: '' });
    }
    // lugs with guide pins, handles, clamps over the joint, weight on the cope
    for (const [s, x0, x1] of [['w', 0, 1], ['e', 15, 16]]) {
      m.box(`lug_${s}`, [x0, 4.6, 6.4], [x1, 7.6, 9.6], 'fl', { split: '' });
      m.box(`pin_${s}`, [x0 + 0.3, 3.6, 7.6], [x1 - 0.3, 8.6, 8.4], 'bright', { split: '' });
    }
    for (const [s, z0, z1] of [['n', 0.2, 0.6], ['s', 15.4, 15.8]]) {
      m.box(`handle_${s}`, [6, 9.4, z0], [10, 10.2, z1], 'st', { split: '' });
      m.box(`clamp_${s}`, [11.6, 4.6, z0 - 0.2], [12.6, 7.8, z1 + 0.2], 'st', { split: '' });
    }
    m.box('weight', [1.6, 12, 1.6], [5.6, 13.6, 5.6], 'ci', { split: '' });
    // pouring basin over the sprue and two risers; their tops show the state of the metal
    m.box('basin', [8.6, 12, 8.6], [12.4, 12.8, 12.4], 'sand', { split: '' });
    const top = state === 'poured' ? 'melt' : state === 'cooling' ? 'crust' : 'sand';
    const g = state === 'poured' ? 'glow_' : '';
    m.box(`${g}sprue`, [9.4, 12.5, 9.4], [11.6, 12.9, 11.6], top, { split: '' });
    for (const [n, x, z] of [['riser_a', 3, 10], ['riser_b', 11, 3]]) {
      m.prismY(`${g}${n}`, [x + 1, z + 1], 1.1, 12, 12.4 + (state === 'empty' ? 0 : 0.2), state === 'empty' ? 'sand' : top, { ends: ['up'] });
    }
    // vent holes pricked in the cope
    for (const [x, z] of [[7, 4], [5, 7], [13, 7], [7, 13]]) m.box(`vent_${x}_${z}`, [x, 12, z], [x + 0.4, 12.05, z + 0.4], 'crust', { split: '' });
    return m;
  }

  function moldingStation() {
    const m = mk('molding_station/paint');
    m.box('base', [0.6, 0, 2], [19.4, 4.6, 14], 'mp', { split: 'x' });
    m.prismY('jolt_cylinder', [10, 8], 4.6, 4.6, 6, 'bright', { ends: ['up'] });
    m.box('drive_box', [0, 3, 4.6], [2.6, 12, 11.4], 'ci', { split: '' });
    // swing yoke: two posts, a beam, the squeeze head on its piston
    for (const [n, z0, z1] of [['n', 2, 4.4], ['s', 11.6, 14]]) m.box(`yoke_post_${n}`, [19.4, 0, z0], [22.4, 22, z1], 'mp', { split: 'y' });
    m.box('yoke_beam', [3, 19, 4.4], [22.4, 22, 11.6], 'mp', { split: 'x' });
    m.prismY('squeeze_ram', [10, 8], 1.6, 17.4, 19, 'bright');
    m.box('squeeze_head', [3.6, 15.8, 3.6], [16.4, 17.4, 12.4], 'mp', { split: '' });
    // sand hopper on legs with the gate and the chute to the flask
    for (const [x, z] of [[24, 3], [30, 3], [24, 11], [30, 11]]) m.box(`hopper_leg_${x}_${z}`, [x, 0, z], [x + 1.2, 10, z + 1.2], 'mp', { split: '' });
    m.box('hopper', [22.6, 10, 2], [32, 17.6, 14], 'mp', { split: '', face: { up: 'sand' } });
    m.box('hopper_gate', [21.6, 10.6, 5.6], [22.6, 13.6, 10.4], 'ci', { split: '' });
    m.box('chute', [16, 12.6, 6], [22.6, 13.4, 10], 'ci', { split: '', rot: { axis: 'z', angle: 22.5, origin: [22.6, 13, 8] } });
    // valve box with the jolt and squeeze levers on the front
    m.box('valve_box', [3, 5, 0.6], [9, 9, 2], 'ci', { split: '' });
    m.box('lever_jolt', [4, 9, 1], [4.8, 13, 1.6], 'red', { split: '' });
    m.box('lever_squeeze', [7, 9, 1], [7.8, 13, 1.6], 'green', { split: '' });
    m.box('air_pipe', [0.4, 1, 0.6], [3, 2, 1.6], 'st', { split: '' });
    return m;
  }

  // Table partial: T-slotted table, pattern plate and an empty flask being filled.
  function table() {
    const m = mk('molding_station/paint');
    m.box('table', [1.4, 6, 2.4], [18.6, 8, 13.6], 'mp', { split: '' });
    m.plate('pattern_plate', [3, 8, 4], [17, 8.6, 12], 'mp', 'up', 'molding_station/pattern');
    for (const [n, f, t] of [['n', [3, 8.6, 3.4], [17, 12, 4]], ['s', [3, 8.6, 12], [17, 12, 12.6]],
      ['w', [3, 8.6, 4], [3.6, 12, 12]], ['e', [16.4, 8.6, 4], [17, 12, 12]]]) m.box(`flask_${n}`, f, t, 'fl', { split: '' });
    m.box('sand_fill', [3.6, 8.6, 4], [16.4, 11.2, 12], 'sand', { split: '' });
    return m;
  }

  function shakeout() {
    const m = mk('sand_mold/flask');
    m.box('base', [0, 0, 0], [32, 1.6, 32], 'ci', { split: 'xz' });
    m.box('sand_pile', [6, 1.6, 6], [26, 2.6, 26], 'sand', { split: 'xz' });
    m.box('sand_pile_top', [10, 2.6, 10], [22, 3.2, 22], 'sand', { split: 'xz' });
    for (const [x, z] of [[1.4, 1.4], [27.6, 1.4], [1.4, 27.6], [27.6, 27.6]]) {
      m.prismY(`spring_${x}_${z}`, [x + 1.5, z + 1.5], 1.4, 1.6, 4.6, 'spring', { ends: [] });
    }
    m.box('vibrator_foot', [0, 1.6, 3], [5.4, 3.4, 13], 'ci', { split: '' });
    return m;
  }

  // Deck partial: frame on the springs, grate bars, the vibrator housing and its two guarded unbalanced masses.
  function deck() {
    const m = mk('sand_mold/flask');
    for (const [n, f, t] of [['n', [0, 4.6, 0], [32, 8, 2]], ['s', [0, 4.6, 30], [32, 8, 32]],
      ['w', [0, 4.6, 2], [2, 8, 30]], ['e', [30, 4.6, 2], [32, 8, 30]]]) m.box(`deck_${n}`, f, t, 'ci', { split: 'xz' });
    for (let i = 0; i < 7; i++) m.box(`bar_${i}`, [2, 6, 3 + i * 4], [30, 7.4, 4.6 + i * 4], 'fl', { split: 'x' });
    for (const x of [10, 21]) m.box(`cross_${x}`, [x, 5, 2], [x + 1.2, 6, 30], 'st', { split: 'z' });
    m.box('vibrator', [0.4, 3.4, 4.4], [5, 10.6, 11.6], 'ci', { split: '' });
    for (const z of [2.6, 11.6]) m.box(`unbalance_guard_${z}`, [0.6, 4.4, z], [4.8, 10, z + 1.8], 'red', { split: '' });
    return m;
  }

  const panel = (W, H, seed, plates, rings) => {
    const im = img(W, H), r = rng(seed);
    grain(im, [66, 70, 66], seed + 1, 3, 5, 12);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const d = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (d < 4) put(im, x, y, add([170, 134, 70], (d === 0 ? -50 : d === 1 ? 30 : d === 3 ? -30 : 0) + (r() - 0.5) * 8));
    }
    for (const [cx, cy, R] of rings) for (let a = 0; a < 360; a += 0.5) {
      const t = a * Math.PI / 180;
      put(im, cx + R * Math.cos(t), cy + R * Math.sin(t), [36, 40, 36]); put(im, cx + (R + 1) * Math.cos(t) + 0.5, cy + (R + 1) * Math.sin(t) + 0.5, [118, 126, 114]);
    }
    for (const [x0, y0, x1, y1] of plates) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const edge = x === x0 || y === y0 ? -22 : x === x1 - 1 || y === y1 - 1 ? 18 : 0;
      put(im, x, y, add([54, 58, 54], edge + (r() - 0.5) * 4));
    }
    return im;
  };


  const BUILDS = {
    sand_mold: { model: () => mold('empty') },
    sand_mold_poured: { model: () => mold('poured') },
    sand_mold_cooling: { model: () => mold('cooling') },
    molding_station: { model: moldingStation },
    'molding_station/table': { model: table, java: 'molding_station/partial/table' },
    shakeout_grate: { model: shakeout },
    'shakeout_grate/deck': { model: deck, java: 'shakeout_grate/partial/deck' },
  };

  window.MLD = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'foundry', id, BUILDS[id].java),
    preview(root) {
      return PCART.realize(root, mold('poured').merge(mold('empty'), 0, 0, 20, 'e_').merge(moldingStation(), 20, 0, 0, 'm_')
        .merge(table(), 20, 0, 0, 't_').merge(shakeout(), 60, 0, 0, 's_').merge(deck(), 60, 0, 0, 'd_'), 'molding_preview');
    },
  };
})();
