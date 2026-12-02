// Plant public address (GDD 13 §13.3.4, ГГС), hand-authored, replacing the M10 drafts of m10_safety.author.js:
//   intercom_station[_talking|_fault]  wall station in a light-grey IP54 steel box (RAL 7035): round speaker grille,
//                                      power / talk / fault lamps, six zone keys, the channel selector, four
//                                      pre-recorded message keys (evacuation, fire, gas, all clear), the hand
//                                      microphone with its press-to-talk bar on a hook at the side with a coiled cord,
//                                      conduit down the wall from the cable gland.
//   intercom_station_desk              desk console: sloped key field, gooseneck microphone, lamps, message keys.
//   plant_loudspeaker[_active|_pole|_ceiling]  pressure-chamber horn (25 W, 10GRD class): flared bell of grey
//                                      enamel with a rolled lip, the dark phase plug seen in the throat, the driver
//                                      unit behind, a U yoke on pivot bolts and the wall plate, pole clamp or ceiling
//                                      rod. Active: the green LED on the driver.
// Real scale (16 units = 1 m): station 0.45 x 0.56 m, horn bell 0.62 m across.
// Run headless: node art/tools/pcart_headless.js <repo> ops/ggs.author.js GGS --paint
// Front to the north; wall pieces hang on the south face (backs at z 16), as the drafts they replace.
(function () {
  const { rng, img, put, mix, vnoise } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp } = FUTK;
  const D = 'ggs/', T = {};
  const W = 64, wd = (d, n) => d - n * Math.round(d / n);

  // ---- local relief helpers: a round dent or boss, what water carries down from it, torn paint chips, brush marks.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  function chips(list, seed) {
    const jag = fbm(seed, W, W, [8, 4, 2], [1, 0.6, 0.3]);
    return (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of list) {
        const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * 1.3) / s + jag(x, y) * 0.6;
        if (d < 1) return 2;
        if (d < 1.45) k = 1;
      }
      return k;
    };
  }
  const streaks = (seed, g, sx) => { const n = vnoise(rng(seed), W / sx, W, g); return (x, y) => n(x / sx, y); };

  // Enamel brushed on rolled sheet steel: brush furrows along x, a long swell from the sheet, a few chips knocked
  // through to the grey primer and the steel with rust round the bare metal and run down below it.
  function painted(base, seed, o) {
    return () => {
      const r = rng(seed), H = field(W, W), R = field(W, W);
      const brush = streaks(seed + 1, 2, 8), fine = streaks(seed + 2, 1, 4), wave = fbm(seed + 3, W, W, [32, 16], [1, 0.5]), flakes = [];
      for (let i = 0; i < o.chips; i++) {
        const s = 0.9 + r() * 1.5, cx = r() * W, cy = r() * W;
        flakes.push([cx, cy, s]);
        dab(R, cx, cy, s * 2.2, 0.45);
        smear(R, cx, cy + s, 4 + r() * 9, 0.5 + s * 0.35, o.rust, r);
      }
      const chip = chips(flakes, seed + 5);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const k = chip(x, y);
        H.set(x, y, wave(x, y) * 0.8 + (brush(x, y) - 0.5) * 0.35 + (fine(x, y) - 0.5) * 0.15 - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0));
      }
      return bake(H, (x, y) => {
        const k = chip(x, y);
        let c = k === 2 ? [84, 80, 76] : k === 1 ? [128, 126, 118] : shade(base, 1 + wave(x, y) * 0.05);
        if (!k && brush(x, y) < 0.3) c = mix(c, [190, 188, 178], 0.07);
        const rust = Math.min(1, R.at(x, y));
        return rust > 0.05 ? mix(c, [116, 70, 44], rust * (k === 2 ? 0.8 : 0.5)) : c;
      }, 0.8, { gloss: o.gloss, cavity: 0.12 });
    };
  }
  // IP54 box in light grey RAL 7035: powder-coated, a satin skin, a couple of chips from the wall bracket.
  T.body = painted([192, 194, 188], 61101, { chips: 1, rust: 0.5, gloss: 0.12 });
  // Pressure-chamber horn of grey enamel on cast aluminium: a bit more weathered, weeping rust where the coat is off.
  T.horn = painted([148, 152, 150], 61102, { chips: 2, rust: 0.6, gloss: 0.16 });

  // Perforated speaker grille, 16 x 16 units of fixed UV: a round plate of pressed steel, a rolled rim, punched
  // holes on concentric rings (as the punch die has them) over the dark cloth behind.
  T.grille = () => {
    const S = 64, H = field(S, S), hole = new Uint8Array(S * S), r = rng(61103), bl = fbm(61104, S, S, [16, 8], [1, 0.5]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
      H.set(x, y, d > 28 ? 0 : d > 25.2 ? 0.7 + 0.6 * Math.sin(Math.PI * (d - 25.2) / 2.8) : 0.1);
    }
    for (let rad = 4, k = 0; rad < 23; rad += 3.7, k++) {
      const n = Math.floor(2 * Math.PI * rad / 4.1), off = r() * 6.28;
      for (let i = 0; i < n; i++) {
        const a = off + i * 2 * Math.PI / n, cx = 32 + Math.cos(a) * rad, cy = 32 + Math.sin(a) * rad;
        for (let y = Math.floor(cy) - 2; y <= cy + 2; y++) for (let x = Math.floor(cx) - 2; x <= cx + 2; x++) {
          const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (q < 1.35) { hole[y * S + x] = 1; H.set(x, y, -1.2); } else if (q < 1.9) H.add(x, y, -0.25);
        }
      }
    }
    // the centre of the dish is a plain boss where the ring pattern runs out
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
      if (hole[y * S + x]) return [44, 46, 48];
      if (d > 28) return shade([150, 152, 148], 1 + bl(x, y) * 0.05);
      if (d > 25.2) return [220, 222, 216];
      return shade([196, 198, 192], 1 + bl(x, y) * 0.04);
    }, 0.9, { cavity: 0.1 });
  };

  // Key caps (tiled by world position over the little caps): ABS with a fine moulded stipple, polished where
  // fingers have worn it.
  const cap = (base, seed) => () => {
    const H = field(W, W), st = fbm(seed, W, W, [2, 1], [0.5, 0.3]), wear = fbm(seed + 1, W, W, [32, 16], [1, 0.6]), sw = streaks(seed + 2, 2, 8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, st(x, y) * (0.5 + 0.5 * smooth(-0.1, 0.3, -wear(x, y))) + (sw(x, y) - 0.5) * 0.1);
    return bake(H, (x, y) => mix(shade(base, 1 + wear(x, y) * 0.04), [min255(base[0] + 22), min255(base[1] + 22), min255(base[2] + 22)], smooth(0.1, 0.5, wear(x, y)) * 0.3), 0.6, { gloss: 0.15 });
  };
  const min255 = (v) => Math.min(255, v);
  T.key_grey = cap([70, 74, 78], 61111);
  T.key_white = cap([214, 214, 206], 61112);

  // Hand microphone: bakelite, near black with brown swirls from the moulding powder, the grip ribs moulded across it,
  // a polished sheen where the hand holds it, a couple of scuffs.
  T.bakelite = () => {
    const H = field(W, W), r = rng(61121), sw = fbm(61122, W, W, [32, 16, 8], [1, 0.8, 0.5]), wear = fbm(61123, W, W, [16, 8], [1, 0.5]), sc = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = wd(y - 6, 12);
      H.set(x, y, Math.max(0, 1 - (t / 3.4) ** 2) * 1.1 + sw(x, y) * 0.15);
    }
    for (let i = 0; i < 5; i++) { const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 0.5, len = 6 + r() * 10; for (let t = 0; t < len; t++) { sc.add(x0 + t, y0 + t * a, 0.6); H.add(x0 + t, y0 + t * a, -0.15); } }
    return bake(H, (x, y) => {
      const s = smooth(0.1, 0.6, sw(x, y));
      let c = mix([40, 39, 41], [60, 48, 42], s * 0.35);
      if (sc.at(x, y) > 0.3) c = mix(c, [86, 80, 76], 0.5);
      return mix(c, [74, 72, 74], smooth(0.2, 0.7, wear(x, y)) * 0.4);
    }, 0.8, { gloss: 0.3, cavity: 0.2 });
  };

  const MATX = {
    body: { tex: D + 'body', P: 16 }, horn: { tex: D + 'horn', P: 16 }, kg: { tex: D + 'key_grey', P: 16 }, kw: { tex: D + 'key_white', P: 16 },
    bak: { tex: D + 'bakelite', P: 16 }, orng: { tex: 'm10ops/orange', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  // Channel colours, EVAC .. CHEM_RAD, as tabs over the six channel keys.
  const CH = [[200, 40, 34], [232, 110, 30], [230, 230, 222], [60, 110, 180], [220, 180, 40], [130, 70, 150]];
  function paint(root) {
    return FUTK.paintSet(root, D, T);
  }
  const MSG = [['red', 'evac'], ['orng', 'fire'], ['yel', 'gas'], ['green', 'clear']];

  // ---------------------------------------------------------------- wall station
  function station(state) {
    const m = mk(D + 'body');
    P(m, 'box', [4.4, 5, 13.4], [11.6, 14, 16], 'body');
    P(m, 'lid_seam', [4.3, 13.4, 13.3], [11.7, 13.6, 16], 'body');
    m.disc('grille', 'z', [8, 11.5], 1.7, 13.2, 13.4, 'body', D + 'grille', 'north');
    // lamps: power (white), talk (green), fault (red)
    lamp(m, 'power', 6, 9.2, 13.4, 'l_w', state !== 'fault', 0.3);
    lamp(m, 'talk', 8, 9.2, 13.4, 'l_g', state === 'talking', 0.3);
    lamp(m, 'fault', 10, 9.2, 13.4, 'l_r', state === 'fault', 0.3);
    // six zone keys in two rows, the channel selector beside them
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) {
      const x = 5.2 + i * 1.1, y = 7.4 - j * 1.1;
      P(m, `zone_${i}_${j}`, [x, y, 13.15], [x + 0.8, y + 0.8, 13.4], 'kw');
    }
    m.prism('selector', 'z', [10.2, 7.2], 0.7, 12.9, 13.4, 'bk', { split: '', ends: ['north'] });
    P(m, 'selector_pointer', [10.1, 7.2, 12.85], [10.3, 7.8, 12.9], 'wh');
    // pre-recorded message keys along the bottom
    MSG.forEach(([mat, n], i) => P(m, `msg_${n}`, [5.1 + i * 1.5, 5.5, 13.1], [6.1 + i * 1.5, 6.1, 13.4], mat));
    // hand microphone on its hook at the east side, coiled cord to the bottom
    P(m, 'mic_hook', [11.6, 11, 14.2], [12.2, 11.6, 15.2], 'st');
    P(m, 'mic', [11.7, 8.2, 13.6], [12.9, 11.2, 14.8], 'bak');
    P(m, 'mic_head', [11.6, 10.6, 13.5], [13, 11.6, 14.9], 'bak');
    P(m, 'mic_ptt', [11.9, 9, 13.4], [12.7, 10.2, 13.6], state === 'talking' ? 'red' : 'kg');
    for (let k = 0; k < 5; k++) P(m, `cord_${k}`, [12 + (k % 2) * 0.2, 7.4 - k * 0.6, 14], [12.6 + (k % 2) * 0.2, 7.8 - k * 0.6, 14.6], 'bk');
    P(m, 'cord_in', [11.6, 4.8, 14.1], [12.2, 5.2, 14.5], 'bk');
    // cable gland and the conduit down the wall
    P(m, 'gland', [7.4, 4.4, 14.4], [8.6, 5, 15.6], 'st');
    P(m, 'conduit', [7.6, 0, 14.6], [8.4, 4.4, 15.4], 'galv');
    P(m, 'conduit_saddle', [7.2, 2, 15.4], [8.8, 2.6, 16], 'galv');
    return m;
  }

  // ---------------------------------------------------------------- desk console
  function desk() {
    const m = mk(D + 'body');
    // base, the key field sloping up 22.5 degrees from the front edge, the raised back with lamps, grille and mic
    P(m, 'base', [3, 0, 4], [13, 1.8, 12.5], 'body');
    P(m, 'back', [3, 1.8, 10.2], [13, 4.4, 12.5], 'body');
    const s = { rot: { axis: 'x', angle: -22.5, origin: [8, 1.8, 4.2] } };
    P(m, 'slope', [3, 1.4, 4.2], [13, 1.8, 10.6], 'body', s);
    for (let i = 0; i < 6; i++) P(m, `zone_${i}`, [3.8 + i * 1.3, 1.8, 8.2], [4.7 + i * 1.3, 2.05, 9.1], 'kw', s);
    MSG.forEach(([mat, n], i) => P(m, `msg_${n}`, [3.8 + i * 1.6, 1.8, 6.4], [5 + i * 1.6, 2.05, 7.2], mat, s));
    P(m, 'ptt', [10.6, 1.8, 4.8], [12.2, 2.1, 5.8], 'red', s);
    lamp(m, 'power', 4.4, 4.4, 11.4, 'l_w', true, 0.3, 'up');
    lamp(m, 'talk', 5.6, 4.4, 11.4, 'l_g', false, 0.3, 'up');
    lamp(m, 'fault', 6.8, 4.4, 11.4, 'l_r', false, 0.3, 'up');
    m.box('grille', [8, 4.4, 10.8], [10.4, 4.5, 12.1], 'body', { split: '', face: { up: { tex: D + 'grille', uv: [2, 2, 14, 14] } } });
    // gooseneck microphone from the back right
    P(m, 'neck_base', [11.4, 4.4, 10.8], [12.6, 4.8, 12], 'bk');
    for (let k = 0; k < 6; k++) P(m, `neck_${k}`, [11.7, 4.8 + k * 0.6, 11.1 - k * 0.5], [12.3, 5.5 + k * 0.6, 11.7 - k * 0.5], 'bk');
    P(m, 'mic_capsule', [11.5, 8.2, 7.6], [12.5, 9, 9], 'bak');
    return m;
  }

  // ---------------------------------------------------------------- horn loudspeaker
  function horn(m) {
    m.ring('lip', 'z', [8, 8], 5, 0.5, 2.8, 3.3, 'horn');
    for (const [n, r, z0, z1] of [['bell_0', 4.6, 3.3, 4.4], ['bell_1', 3.8, 4.4, 5.6], ['bell_2', 3, 5.6, 6.8], ['bell_3', 2.2, 6.8, 8], ['throat', 1.6, 8, 9.4]])
      m.prism(n, 'z', [8, 8], r, z0, z1, 'horn', { split: '', ends: ['south'] });  // back faces only: the inside stays open
    m.prism('phase_plug', 'z', [8, 8], 2.8, 6, 6.2, 'dk', { split: '', ends: ['north'] });
    m.prism('driver', 'z', [8, 8], 2.1, 9.4, 11.8, 'dk', { split: '', ends: ['north'] });
    m.prism('driver_cap', 'z', [8, 8], 1.6, 11.8, 12.2, 'dk', { split: '', ends: ['south'] });
    P(m, 'gland', [7.5, 5.4, 10.4], [8.5, 5.9, 11.4], 'st');
  }
  function yoke(m, z1) {
    for (const [n, x0] of [['w', 5.3], ['e', 10.2]]) {
      P(m, `yoke_${n}`, [x0, 7.4, 9.8], [x0 + 0.5, 8.6, z1], 'horn');
      P(m, `pivot_${n}`, [n === 'w' ? 5 : 10.7, 7.6, 10.4], [n === 'w' ? 5.3 : 11, 8.4, 11.2], 'bright');
    }
    P(m, 'yoke_bar', [5.3, 7.4, z1 - 0.6], [10.7, 8.6, z1], 'horn');
  }
  function loudspeaker(mount, active) {
    const m = mk(D + 'horn');
    horn(m);
    if (mount === 'wall') {
      yoke(m, 13.8);
      P(m, 'stem', [7.4, 7.4, 13.8], [8.6, 8.6, 15.2], 'horn');
      P(m, 'wall_plate', [6, 6, 15.2], [10, 10, 16], 'horn');
      for (const [x, y] of [[6.5, 6.5], [9, 6.5], [6.5, 9], [9, 9]]) P(m, `bolt_${x}_${y}`, [x, y, 15], [x + 0.5, y + 0.5, 15.2], 'bright');
    }
    if (mount === 'pole') {
      yoke(m, 12.6);
      P(m, 'pole', [6.6, -0.03, 12.6], [9.4, 16.03, 15.4], 'galv', { split: 'y' });
      for (const y of [6.6, 8.6]) P(m, `clamp_${y}`, [6.3, y, 12.4], [9.7, y + 0.8, 15.6], 'horn');
    }
    if (mount === 'ceiling') {
      for (const [n, x0] of [['w', 5.3], ['e', 10.2]]) {
        P(m, `stirrup_${n}`, [x0, 8, 10.2], [x0 + 0.5, 10.8, 11.2], 'horn');
        P(m, `pivot_${n}`, [n === 'w' ? 5 : 10.7, 7.6, 10.3], [n === 'w' ? 5.3 : 11, 8.4, 11.1], 'bright');
      }
      P(m, 'stirrup_bar', [5.3, 10.8, 10.2], [10.7, 11.4, 11.2], 'horn');
      P(m, 'rod', [7.6, 11.4, 10.3], [8.4, 15.4, 11.1], 'galv');
      P(m, 'ceiling_rose', [6.4, 15.4, 9.2], [9.6, 16, 12.2], 'horn');
    }
    lamp(m, 'active', 8, 10.1, 11, 'l_g', active, 0.3, 'up');
    return m;
  }

  const B = (model, java) => ({ model, cat: 'ops', java });
  const BUILDS = {
    intercom_station: B(() => station('idle')), intercom_station_talking: B(() => station('talking')),
    intercom_station_fault: B(() => station('fault')), intercom_station_desk: B(desk),
    plant_loudspeaker: B(() => loudspeaker('wall', false)), plant_loudspeaker_active: B(() => loudspeaker('wall', true)),
    plant_loudspeaker_pole: B(() => loudspeaker('pole', false)), plant_loudspeaker_ceiling: B(() => loudspeaker('ceiling', false)),
  };
  window.GGS = FUTK.machine(BUILDS, paint);
})();
