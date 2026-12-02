// Multistage sectional mine drainage pump (TsNS type), hand-authored for Blockbench (replaces the
// spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/mine_drainage_pump.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); MDP.paint('<repo>')
//   await MDP.exportAll('<repo>')
//
// 2x1x1 blocks, model x 0..32, y 0..16, z 0..16. The shaft runs along x at y 8, z 8; the Create shaft comes
// in from the west face through a pin coupling (in the shaft partial, which FoundryMachineRenderer spins about
// x). From the west: the drive-end bearing, the suction casing with its branch up, five stage sections drawn
// together by four tie bolts, the discharge casing with its branch up through a non-return valve and a gate
// valve to the rising main on the top face, and the balance-end bearing with its leak-off pipe. A priming
// funnel with a cock sits on the suction casing (a bucket of water primes a new pump), and a pressure gauge
// on the discharge.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/mine_drainage_pump';
  const T = {};
  const AY = 8, AZ = 8;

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

  // Pump casing: sand-cast iron under blue-grey enamel. The coat follows the sand grain of the mould, pits where gas
  // was trapped, chips at the knocks with rust under them, and mine mud splashed up from the floor.
  T.casing = () => {
    const W = 64, r = rng(1001), H = field(W, W), M = new Float32Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const sand = fbm(1002, W, W, [32, 8, 3, 2], [0.5, 0.25, 0.3, 0.3]), mud = PCART.vnoise(r, W, W, 12), mud2 = PCART.vnoise(r, W, 1, 8), tone = PCART.vnoise(r, W, W, 24);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, sand(x, y));
    for (let i = 0; i < 10; i++) {
      const cx = r() * W, cy = r() * W, pr = 0.8 + r() * 1.8;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d < pr) { H.add(cx + x, cy + y, -0.8 * (1 - d / (pr + 0.5))); } }
    }
    for (let i = 0; i < 9; i++) {
      const cx = r() * W, cy = r() * W, pr = 1 + r() * 2, rust = 3 + Math.floor(r() * 7);
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x + (r() - 0.5) * 0.5, y) < pr) { M[I(cx + x, cy + y)] = 1; H.add(cx + x, cy + y, -0.9); }
      for (let t = 1; t <= rust; t++) if (M[I(cx, cy + pr + t)] === 0) M[I(cx, cy + pr + t)] = 2 - t / (rust + 2) * 0.6;
    }
    return bake(H, (x, y) => {
      let c = mix([74, 90, 106], [66, 80, 94], tone(x, y));
      const m = M[I(x, y)];
      if (m === 1) c = [84, 62, 46]; else if (m > 1) c = mix(c, [112, 66, 38], 0.7 * (m - 1));
      const dd = smooth(28, 62, y) * (0.5 + 0.7 * mud(x, y)) * (0.55 + 0.6 * mud2(x, 0));
      return mix(c, [82, 68, 50], Math.min(0.6, dd * 0.55));
    }, 0.5);
  };
  // Discharge pressure gauge, 0..2.5 MPa, needle at rest under the static head of a typical rising main.
  T.gauge = () => dialPng({ seed: 1011, n: 10, red: 0.8, at: 0.6 });

  const MAT = { pc: { tex: 'mine_drainage_pump/casing', P: 16 } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'mine_drainage_pump/casing' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // Pedestal bearing with a split housing on the shaft line.
  function bearing(m, n, x0, x1) {
    m.box(`${n}_foot`, [x0 - 0.5, 1.5, 4], [x1 + 0.5, 2.5, 12], 'pc', { split: '' });
    m.box(`${n}_body`, [x0, 2.5, 5], [x1, 8, 11], 'pc', { split: '' });
    m.box(`${n}_cap`, [x0 + 0.2, 8, 5.4], [x1 - 0.2, 11, 10.6], 'pc', { split: '' });
    m.box(`${n}_oiler`, [(x0 + x1) / 2 - 0.5, 11, 7.5], [(x0 + x1) / 2 + 0.5, 12.4, 8.5], 'br', { split: '' });
  }

  // Branch going up from a casing to the top face, with flanges; `cap` is the top flange height.
  function branch(m, n, x, r, y0, y1) {
    m.prismY(`${n}_pipe`, [x, AZ], r, y0, y1, 'pc');
    m.prismY(`${n}_flange`, [x, AZ], r + 1, y1 - 1, y1, 'pc', { ends: ['up', 'down'] });
  }

  function pump() {
    const m = mk();
    // fabricated bedplate with drip lip
    m.box('bed', [0, 0, 1.5], [32, 1.5, 14.5], 'ci', { split: 'x' });
    m.box('bed_lip_n', [0, 1.5, 1.5], [32, 2, 2], 'ci', { split: 'x' });
    m.box('bed_lip_s', [0, 1.5, 14], [32, 2, 14.5], 'ci', { split: 'x' });
    bearing(m, 'bearing_de', 3.5, 7);
    bearing(m, 'bearing_be', 28.5, 31.5);
    // suction casing, stage sections, discharge casing
    m.prism('suction_casing', 'x', [AY, AZ], 5.8, 7.5, 11, 'pc', { ends: ['west'] });
    for (let i = 0; i < 5; i++) {
      const x0 = 11 + i * 3;
      m.prism(`stage_${i}`, 'x', [AY, AZ], 5.2, x0, x0 + 2.6, 'pc', { split: '' });
      m.prism(`stage_${i}_rim`, 'x', [AY, AZ], 5.6, x0 + 2.6, x0 + 3, 'pc', { split: '', ends: ['east', 'west'] });
    }
    m.prism('discharge_casing', 'x', [AY, AZ], 5.8, 26, 28.5, 'pc', { ends: ['east'] });
    for (const [x0, x1] of [[7.5, 11], [26, 28.5]]) {
      m.box(`casing_foot_${x0}`, [x0 + 0.3, 1.5, 3], [x1 - 0.3, 3.5, 13], 'pc', { split: '' });
    }
    // four tie bolts with nuts
    for (const [y, z] of [[13, 3], [13, 12.4], [3, 3], [3, 12.4]]) {
      m.box(`tie_${y}_${z}`, [7.2, y, z], [28.8, y + 0.6, z + 0.6], 'bright', { split: 'x' });
      for (const x of [6.6, 28.8]) m.box(`tie_nut_${y}_${z}_${x}`, [x, y - 0.2, z - 0.2], [x + 0.6, y + 0.8, z + 0.8], 'st', { split: '' });
    }
    // suction branch up, closed with a blank: the sump suction comes in under the floor [the block takes
    // water from the mine network, not from a pipe]
    branch(m, 'suction', 9.2, 2.2, 13.8, 16);
    m.prismY('suction_neck', [9.2, AZ], 2.2, 13, 13.8, 'pc');
    // priming funnel and cock on the suction casing
    m.box('prime_pipe', [10.6, 13, 11.4], [11.2, 14.4, 12], 'br', { split: '' });
    m.box('prime_cock', [10.2, 14.4, 11], [11.6, 15, 12.4], 'br', { split: '' });
    m.box('prime_funnel', [9.9, 15, 10.7], [11.9, 16, 12.7], 'br', { split: '' });
    // discharge: non-return valve body, gate valve with handwheel and the flange to the rising main on top
    m.prismY('discharge_neck', [24, AZ], 2.6, 13, 14, 'pc');
    m.box('nrv_body', [21.4, 13.6, 5.6], [26.6, 15, 10.4], 'pc', { split: '' });
    m.box('nrv_cover', [22.4, 15, 6.4], [25.6, 15.6, 9.6], 'pc', { split: '' });
    m.prismY('discharge_flange', [24, AZ], 3.4, 15.6, 16, 'pc', { ends: ['up'] });
    m.box('gate_spindle', [23.7, 13, 2.4], [24.3, 13.6, 5.6], 'bright', { split: '' });
    m.box('gate_wheel_h', [21.8, 12.6, 1.6], [26.2, 13.4, 2.4], 'red', { split: '' });
    m.box('gate_wheel_v', [23.6, 11, 1.6], [24.4, 15, 2.4], 'red', { split: '' });
    // pressure gauge on a siphon off the discharge casing
    m.box('gauge_siphon', [28.6, 12, 11], [29.2, 14.6, 11.6], 'br', { split: '' });
    m.box('gauge_case', [27.4, 14.2, 11.6], [30.4, 17.2, 12.2], 'ci', { split: '' });
    m.plate('gauge_face', [27.6, 14.4, 12.2], [30.2, 17, 12.3], 'ci', 'south', 'mine_drainage_pump/gauge', { hide: ['north'] });
    // leak-off from the balance chamber, down to the drip lip
    m.box('leakoff', [29.6, 3, 12.6], [30.2, 6, 13.2], 'br', { split: '' });
    m.box('leakoff_down', [29.6, 2, 13.2], [30.2, 3, 13.8], 'br', { split: '' });
    // coupling guard over the drive end
    m.box('guard_top', [0, 11, 3.5], [3.5, 11.5, 12.5], 'red', { split: '' });
    for (const z of [3.5, 12]) m.box(`guard_side_${z}`, [0, 2, z], [3.5, 11, z + 0.5], 'red', { split: '' });
    return m;
  }

  // Shaft partial, spun about x through (y 8, z 8): the half of the pin coupling on the pump side, the shaft
  // through the bearing and the nut at the balance end.
  function shaft() {
    const m = mk('material/bright_steel');
    m.prism('shaft_de', 'x', [AY, AZ], 1.1, 0, 7.5, 'bright', { split: '', ends: ['west'] });
    m.prism('coupling', 'x', [AY, AZ], 3.2, 1, 3, 'ci', { split: '', ends: ['east', 'west'] });
    for (const [dy, dz] of [[2.2, 0], [-2.2, 0], [0, 2.2], [0, -2.2]]) {
      m.box(`pin_${dy}_${dz}`, [0.5, AY + dy - 0.4, AZ + dz - 0.4], [1, AY + dy + 0.4, AZ + dz + 0.4], 'bright', { split: '' });
    }
    m.prism('shaft_be', 'x', [AY, AZ], 1.1, 28.5, 32, 'bright', { split: '', ends: ['east'] });
    m.prism('nut_be', 'x', [AY, AZ], 1.6, 31.2, 31.9, 'st', { split: '', ends: ['east', 'west'] });
    return m;
  }



  const BUILDS = {
    mine_drainage_pump: { model: pump },
    'mine_drainage_pump/shaft': { model: shaft, java: 'mine_drainage_pump/partial/shaft' },
  };

  window.MDP = {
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
      return PCART.realize(root, pump().merge(shaft(), 0, 0, 0, 'sh_'), 'mine_drainage_pump_preview');
    },
  };
})();
