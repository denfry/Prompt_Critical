// Two-leg shield powered roof support (one section of a longwall face), hand-authored for Blockbench
// (replaces the spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/powered_roof_support.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PRS.paint('<repo>')
//   await PRS.exportAll('<repo>')
//
// 1x3x2 blocks, model x 0..16, y -16..32, z -4..32 (controller in the middle block). North looks at the face:
// the canopy tip reaches out over the travelling way toward the shearer, the caving shield closes the back
// against the goaf. Two base pontoons stand on the floor, joined at the back where the lemniscate links
// guide the shield; between them the relay bar and advancing ram run forward to the face conveyor. Two
// hydraulic legs (the legs partial, which SupportRenderer lowers by LEG_TRAVEL_PX when the section is
// released) press the canopy to the roof. The control valve bank with its levers and leg pressure gauge hangs
// between the legs facing the travelling way.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/powered_roof_support';
  const T = {};
  const LX = [3.75, 12.25], LZ = 9;   // leg centres

  // ---- relief painters of the art restyle (4 px per model unit, lit from the top left, see PCART.relief)
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const dialPng = (opt) => {
    // Round gauge on a 64 px UV square: pressed-steel bezel, matt white dial, black ticks, red zone, tapered needle.
    const W = 64, C = 32, im = img(W, W), r = rng(opt.seed), pitting = PCART.vnoise(r, W, W, 5);
    const vig = (x, y) => Math.max(0, Math.hypot(x + 0.5 - C, y + 0.5 - C) / 27);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy);
      let c;
      if (d > 29.2) c = [58, 61, 63];
      else if (d > 27.2) { const k = 0.8 + 0.4 * Math.max(-1, Math.min(1, (-dx - dy) / 40)); c = shade([74, 76, 78], k); if (d > 28.4) c = shade(c, 0.6); }
      else if (d > 26.2) c = [24, 24, 24];
      else {
        // paper dial, slightly yellowed toward the rim, a little stain under the hub from the bearing oil
        c = mix([232, 227, 210], [208, 198, 172], Math.pow(vig(x, y), 3) * 0.7);
        c = add(c, (pitting(x, y) - 0.5) * 7);
      }
      put(im, x, y, c);
    }
    const ray = (f, r0, r1, col, wide) => {
      const a = (225 - f * 270) * Math.PI / 180;
      for (let s = r0; s <= r1; s += 0.2) {
        const px = C - 0.5 + s * Math.cos(a), py = C - 0.5 - s * Math.sin(a);
        for (let j = 0; j < wide; j++) put(im, px + (j - (wide - 1) / 2) * -Math.sin(a), py + (j - (wide - 1) / 2) * -Math.cos(a), col);
      }
    };
    // red zone as a printed arc band
    for (let f = opt.red; f <= 1.0001; f += 0.004) for (let rr = 21.6; rr <= 24; rr += 0.3) ray(f, rr, rr + 0.3, [182, 40, 34], 1);
    for (let k = 0; k <= opt.n; k++) ray(k / opt.n, k % 2 ? 20.5 : 18.5, 24.2, [34, 32, 30], k % 2 ? 1 : 2);
    for (let k = 0; k < opt.n * 4; k++) if (k % 4) ray(k / (opt.n * 4), 22.6, 24.2, [58, 54, 50], 1);
    // needle: shadow first (offset down-right), then the tapered blade with its counterweight tail
    const needle = (col, ox, oy) => {
      const a = (225 - opt.at * 270) * Math.PI / 180;
      for (let s = -6; s <= 21; s += 0.2) {
        const wd = s < 0 ? 1.8 : 1.6 * (1 - s / 24);
        for (let j = -wd; j <= wd; j += 0.4) put(im, C - 0.5 + ox + s * Math.cos(a) - j * Math.sin(a), C - 0.5 + oy - s * Math.sin(a) - j * Math.cos(a), col);
      }
    };
    needle([150, 142, 126], 1.2, 1.4); needle([28, 26, 24], 0, 0);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
      if (d < 3.4) put(im, x, y, d > 2.6 ? [30, 30, 30] : shade([150, 148, 142], 1.1 - d * 0.1));
    }
    // glass: soft white reflection in the upper left, a faint scratch
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy);
      if (d >= 26.2) continue;
      const g = smooth(0.15, 0.55, (-dx - dy) / 36 - d / 90) * 0.1;
      if (g > 0) { const i = (y * W + x) * 4; put(im, x, y, mix([im.d[i], im.d[i + 1], im.d[i + 2]], [255, 255, 255], g)); }
    }
    return im;
  };

  // Shield paint: yellow enamel over rolled plate, orange peel in the coat, chips at the knocks with bare steel and a
  // rust bleed running down from each, coal dust that settles in the lower half and streaks down.
  T.paint = () => {
    const W = 64, r = rng(1201), H = field(W, W), M = new Float32Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const peel = fbm(1202, W, W, [32, 16, 8, 4], [0.5, 0.4, 0.3, 0.22]), rolled = PCART.vnoise(r, W, 1, 6), dust = PCART.vnoise(r, W, W, 16), dust2 = PCART.vnoise(r, W, 1, 9);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y));
    for (let i = 0; i < 12; i++) {
      const cx = r() * W, cy = r() * W, pr = 1 + r() * 2.2, rust = 3 + Math.floor(r() * 9);
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        const d = Math.hypot(x + (r() - 0.5) * 0.6, y); if (d > pr) continue;
        M[I(cx + x, cy + y)] = 1; H.add(cx + x, cy + y, -0.45 + d * 0.15);
      }
      for (let t = 1; t <= rust; t++) if (M[I(cx, cy + pr + t)] === 0) M[I(cx + (t > 4 ? Math.round(Math.sin(i) * 0.7) : 0), cy + pr + t)] = 2 - t / (rust + 2) * 0.6;
    }
    const fine = fbm(1203, W, W, [3, 2], [0.06, 0.05]);
    return bake(H, (x, y) => {
      let c = mix([212, 170, 42], [198, 150, 34], Math.max(0, Math.min(1, 0.5 + peel(x, y))));
      c = shade(c, 1 + fine(x, y));
      const m = M[I(x, y)];
      if (m === 1) c = mix([150, 146, 138], [122, 118, 112], rolled(x, 0));
      else if (m > 1) c = mix(c, [128, 70, 34], 0.78 * (m - 1));
      const dd = smooth(26, 62, y) * (0.5 + 0.7 * dust(x, y)) * (0.55 + 0.6 * dust2(x, 0));
      return mix(c, [58, 52, 44], Math.min(0.62, 0.14 + dd * 0.5));
    }, 0.5);
  };
  // Hydraulic hose: black rubber with a faint mould seam, a worn yellow lay line, scuffs and dust.
  T.hose = () => {
    const W = 64, r = rng(1211), H = field(W, W), L = new Uint8Array(W * W);
    const skin = fbm(1212, W, W, [16, 6, 2], [0.5, 0.3, 0.2]), wear = PCART.vnoise(r, W, W, 7), scuff = PCART.vnoise(r, W, W, 3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, skin(x, y));
    for (let y = 8; y < W; y += 16) for (let x = 0; x < W; x++) {
      if (wear(x, y) > 0.72) continue;
      for (let j = 0; j < 2; j++) { L[wrap(y + j, W) * W + x] = 1; H.add(x, y + j, 0.35); }
    }
    for (let x = 0; x < W; x++) { H.add(x, 0, 0.5); H.add(x, 1, 0.2); }
    return bake(H, (x, y) => {
      let c = mix([34, 33, 34], [48, 46, 46], smooth(0.55, 0.9, scuff(x, y)));
      if (L[wrap(y, W) * W + x]) c = mix([176, 146, 42], [120, 100, 36], wear(x, y));
      return mix(c, [78, 72, 62], 0.12 * smooth(0.4, 0.8, wear(x + 20, y + 9)));
    }, 0.5);
  };
  // Leg pressure gauge, 0..60 MPa; red sector from the yield setting, needle at a set load.
  T.gauge = () => dialPng({ seed: 1221, n: 12, red: 0.72, at: 0.55 });

  const MAT = {
    yp: { tex: 'powered_roof_support/paint', P: 16 }, hs: { tex: 'powered_roof_support/hose', P: 16 },
    hz: { tex: 'longwall_shearer/hazard', P: 16 }, dk: { tex: 'longwall_shearer/dark', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'powered_roof_support/paint' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function section() {
    const m = mk();
    // base: two pontoons with their toes chamfered toward the face, the rear bridge and leg sockets
    for (const [n, a, b] of [['w', 1, 6.5], ['e', 9.5, 15]]) {
      m.box(`pontoon_${n}`, [a, -16, 1.5], [b, -11, 30], 'yp');
      m.box(`pontoon_${n}_toe`, [a, -16, -0.2], [b, -13, 3], 'hz', { rot: { axis: 'x', angle: -22.5, origin: [8, -16, 1.5] } });
      m.box(`pontoon_${n}_rib`, [a + 0.6, -11, 4], [b - 0.6, -10.4, 28], 'yp', { split: 'z' });
    }
    m.box('base_bridge', [6.5, -15.6, 20], [9.5, -11.6, 30], 'yp', { split: '' });
    for (const x of LX) {
      m.prismY(`leg_socket_${x}`, [x, LZ], 2.9, -11, -9.6, 'dk', { ends: ['up'] });
    }
    // relay bar and advancing ram between the pontoons, forward to the conveyor connector
    m.box('relay_bar', [6.9, -15.8, -3.6], [9.1, -13.4, 18], 'dk', { split: 'z' });
    m.box('relay_head', [6.2, -16, -4], [9.8, -12.6, -2.4], 'dk', { split: '' });
    m.prism('push_ram', 'z', [8, -12.6], 1.1, 0, 17, 'yp', { split: '', ends: ['north'] });
    m.prism('push_rod', 'z', [8, -12.6], 0.6, -2.4, 0, 'bright', { split: '' });
    // canopy: roof bar with side shields, a tapered tip over the travelling way and the hinge to the shield
    m.box('canopy', [0, 28, -1.5], [16, 31.4, 24.4], 'yp');
    m.box('canopy_tip', [0.6, 28.6, -4], [15.4, 31, -1.5], 'yp', { split: '' });
    m.box('canopy_tip_band', [0.6, 28.4, -4.1], [15.4, 28.6, -1.5], 'hz', { split: '' });
    for (const [n, a, b] of [['w', 0, 0.6], ['e', 15.4, 16]]) {
      m.box(`side_shield_${n}`, [a, 25.4, 0], [b, 28, 22], 'yp', { split: 'z' });
    }
    m.box('canopy_web_w', [2, 26.6, 0], [3, 28, 21.4], 'yp', { split: 'z' });
    m.box('canopy_web_e', [13, 26.6, 0], [14, 28, 21.4], 'yp', { split: 'z' });
    for (const x of LX) m.prismY(`leg_cap_${x}`, [x, LZ], 2.4, 26, 28, 'dk', { ends: ['down'] });
    m.prism('hinge', 'x', [27.4, 23], 1.6, 1, 15, 'dk', { split: '', ends: ['east', 'west'] });
    // nozzle bar for dust suppression under the canopy tip
    m.box('spray_bar', [2, 27.6, -1.2], [14, 28.2, -0.6], 'bright', { split: '' });
    for (let x = 3; x <= 13; x += 2.5) m.box(`spray_${x}`, [x - 0.25, 27.1, -1.15], [x + 0.25, 27.6, -0.65], 'br', { split: '' });
    // caving shield, sloping down and back from the hinge, with stiffening ribs on its goaf face
    const tilt = { axis: 'x', angle: -22.5, origin: [8, 27.4, 23] };
    m.box('shield', [0.6, 6, 21.6], [15.4, 27.4, 24.4], 'yp', { rot: tilt, split: '' });
    for (const x of [2.4, 7.4, 12.4]) m.box(`shield_rib_${x}`, [x, 7, 24.4], [x + 1.2, 26, 25.4], 'yp', { rot: tilt, split: '' });
    // lemniscate links from the shield foot down to the base bridge: two long outer links and a short inner pair
    const link = { axis: 'x', angle: 22.5, origin: [8, -1, 27] };
    m.box('link_w', [2, -10, 25.6], [4.6, 8, 28.4], 'dk', { rot: link, split: '' });
    m.box('link_e', [11.4, -10, 25.6], [14, 8, 28.4], 'dk', { rot: link, split: '' });
    m.box('link_inner', [6, -11, 26.6], [10, -3, 29.4], 'dk', { rot: link, split: '' });
    for (const [y, z] of [[7.4, 30.6], [-9.4, 23.4]]) {
      m.prism(`pin_${y}`, 'x', [y, z], 0.9, 1.6, 14.4, 'bright', { split: '', ends: ['east', 'west'] });
    }
    // control valve bank between the legs facing the travelling way: four levers and the leg pressure gauge
    m.box('valve_bank', [5, -6, 4.2], [11, -2, 7.2], 'dk', { split: '' });
    const levers = [['red', 6], ['bright', 7.4], ['bright', 8.8], ['green', 10.2]];
    for (const [mat, x] of levers) {
      m.box(`lever_${x}`, [x - 0.3, -5, 3.2], [x + 0.3, -2.6, 4.2], mat, { split: '' });
      m.box(`lever_knob_${x}`, [x - 0.45, -2.6, 3.05], [x + 0.45, -1.8, 3.95], 'dk', { split: '' });
    }
    m.box('gauge_stem', [7.7, -2, 4.7], [8.3, -0.8, 5.1], 'br', { split: '' });
    m.box('gauge_case', [6.6, -0.8, 4.6], [9.4, 2, 5.2], 'ci', { split: '' });
    m.plate('gauge_face', [6.8, -0.6, 4.5], [9.2, 1.8, 4.6], 'ci', 'north', 'powered_roof_support/gauge', { hide: ['south'] });
    // hoses from the valve bank to both legs and down to the pressure and return mains along the face
    for (const x of LX) {
      const a = Math.min(x, 8), b = Math.max(x, 8);
      m.box(`hose_leg_${x}`, [a, -4.2, 6.2], [b, -3.6, 6.8], 'hs', { split: '' });
    }
    m.box('hose_main_p', [0, -15.2, 14], [16, -14.4, 14.8], 'hs', { split: 'x' });
    m.box('hose_main_r', [0, -15.2, 15.2], [16, -14.4, 16], 'hs', { split: 'x' });
    m.box('hose_drop', [9.6, -14.4, 6.4], [10.2, -6, 7], 'hs', { split: '' });
    return m;
  }

  // Legs partial, lowered by the renderer when the section is released: cylinder, collar and chromed rod.
  function legs() {
    const m = mk();
    for (const x of LX) {
      m.prismY(`cyl_${x}`, [x, LZ], 2.2, -10.6, 9, 'yp', { seed: x });
      m.prismY(`collar_${x}`, [x, LZ], 2.6, 9, 10.4, 'dk', { ends: ['up', 'down'] });
      m.prismY(`rod_${x}`, [x, LZ], 1.4, 10.4, 26, 'bright');
      m.box(`port_${x}`, [x - 0.5, -6, LZ - 2.8], [x + 0.5, -5, LZ - 2.1], 'br', { split: '' });
    }
    return m;
  }

  const BUILDS = {
    powered_roof_support: { model: section },
    'powered_roof_support/legs': { model: legs, java: 'powered_roof_support/partial/legs' },
  };

  window.PRS = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // synchronous so the headless runner (which swaps PCART.realize/save) can drive it
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'mining', id, BUILDS[id].java); }
      return out;
    },
    preview(root) {
      return PCART.realize(root, section().merge(legs(), 0, 0, 0, 'lg_'), 'powered_roof_support_preview');
    },
  };
})();
