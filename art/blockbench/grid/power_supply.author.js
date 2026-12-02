// Power supply of machines on the 0.4 kV grid, hand-authored: a household socket 16 A, a three-phase industrial
// socket 32 A and a power board with its incomer. The UPS cabinet is the hand-drawn M6 model (automation).
// Run headless: node art/tools/pcart_headless.js <repo> grid/power_supply.author.js PSU --paint
//
// Front to the north. Sockets and the board hang on the wall behind them (south face, z 16), like the lighting
// board. "_off" variants show the dropped-out contactor (no lamp).
(function () {
  const { rng, mix } = PCART;
  const { smooth, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp, cabinet } = FUTK;
  const D = 'm3psu/', T = {};

  // ---------------------------------------------------------------- relief painting (art restyle, 4 px per unit)
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). A tiled texture of period 16 units is
  // 64 px; the dials and doors mapped whole keep their layout at twice the old 32 px coordinates.
  const wd = (d, n) => d - n * Math.round(d / n);
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, dirt or oil in a soft run that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 inside (bare metal), 1 on the torn rim (primer), 0 on the paint.
  function chips(W, list, seed) {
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
  // A soft straight mark (scuff, scratch) into a mask.
  function stroke(F, x0, y0, a, len, wid, v) {
    for (let t = 0; t < len; t += 0.5) dab(F, x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, wid, v * Math.sin(Math.PI * (t + 0.5) / (len + 1)));
  }
  // Enamel over sheet steel: the faint wave of the sheet under the coat, knocks chipped through the red-brown primer
  // to the steel, and what the place leaves on it: rust bled from the chips and run down (outdoors), rain dirt in
  // streaks, oil weeping in dark runs, greasy finger marks, boot and trolley scuffs, paint chalked by the sun.
  function enamel(o) {
    const W = 64, r = rng(o.seed), H = field(W, W), R = field(W, W), O = field(W, W), D = field(W, W), S = field(W, W), K = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [32, 16], [1, 0.5]), peel = fbm(o.seed + 2, W, W, [4, 2], [1, 0.6]);
    const tone = fbm(o.seed + 3, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    const flakes = [];
    for (const s of o.chips || []) {
      const cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]);
      if (o.rust) { dab(R, cx, cy, s * 1.9, 0.45 * o.rust); smear(R, cx, cy + s, (4 + r() * 10) * o.rust, 0.5 + s * 0.35, 0.9 * o.rust, r); }
    }
    const chip = chips(W, flakes, o.seed + 4);
    for (let i = 0; i < (o.runs || 0); i++) smear(D, r() * W, r() * W, 16 + r() * 34, 0.7 + r() * 1.3, 0.7, r);
    for (let i = 0; i < (o.oil || 0); i++) smear(O, r() * W, r() * W, 8 + r() * 18, 1.6 + r() * 1.6, 1.1, r);
    for (let k = 0; k < (o.smudge || 0); k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 4; i++) dab(S, cx + (r() - 0.5) * 9, cy + (r() - 0.5) * 6, 1.3 + r() * 0.9, 0.5); }
    for (let k = 0; k < (o.scuffs || 0); k++) stroke(K, r() * W, r() * W, (r() - 0.5) * 0.7 + (r() < 0.5 ? 0 : Math.PI), 5 + r() * 10, 0.8, 0.7);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * (o.wave || 0.8) + peel(x, y) * 0.12 - (k ? 0.5 : 0) - (k === 2 ? 0.3 : 0) + Math.min(1, O.at(x, y)) * 0.12);
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? (o.metal || [100, 98, 96]) : k === 1 ? [122, 64, 46] : shade(o.base, 1 + tone(x, y) * (o.mottle || 0.05));
      if (!k && o.chalk) c = mix(c, o.chalkTo || [214, 212, 204], o.chalk * smooth(-0.2, 0.5, tone(x, y)));
      const d = Math.min(1, D.at(x, y)); if (d > 0.02) c = mix(c, o.dirt || [104, 96, 82], d * 0.32);
      const s = Math.min(1, S.at(x, y)); if (s > 0.02) c = shade(c, 1 - s * 0.1);
      const kk = Math.min(1, K.at(x, y)); if (kk > 0.02) c = mix(c, o.scuffCol || [74, 72, 70], kk * 0.45);
      const oo = Math.min(1, O.at(x, y)); if (oo > 0.02) c = mix(shade(c, 1 - 0.25 * oo), [62, 52, 36], 0.2 * oo);
      const rr = Math.min(1, R.at(x, y)); if (rr > 0.04) c = mix(c, [122, 68, 40], rr * (k === 2 ? 0.85 : 0.55));
      return c;
    }, o.k || 0.8, { gloss: o.gloss == null ? 0.15 : o.gloss, cavity: 0.12 });
  }
  const box = (M, x, y, w, h, v) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) M[j * 64 + i] = v; };

  // Moulded thermoplastic housing: a smooth skin with the shallow sink marks the mould leaves over its bosses, faint
  // flow lines, yellowed or sun-faded in clouds, grey scuffs from plugs and boots, grime where hands go, dust.
  function plastic(o) {
    const W = 64, r = rng(o.seed), H = field(W, W), K = field(W, W), G = field(W, W);
    const age = fbm(o.seed + 1, W, W, [32, 16, 8], [1, 0.6, 0.3]), flow = fbm(o.seed + 2, W, W / 4, [8, 4], [1, 0.5]);
    for (let i = 0; i < 3; i++) dab(H, r() * W, r() * W, 5 + r() * 4, -0.18);
    for (let k = 0; k < (o.scuffs || 0); k++) stroke(K, r() * W, r() * W, (r() - 0.5) * 0.8 + (r() < 0.5 ? 0 : Math.PI), 4 + r() * 8, 0.7, 0.7);
    for (let k = 0; k < (o.grime || 0); k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 5; i++) dab(G, cx + (r() - 0.5) * 10, cy + (r() - 0.5) * 7, 1.5 + r(), 0.4); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, flow(x / 4, y) * 0.15 + age(x, y) * 0.2);
    return bake(H, (x, y) => {
      let c = mix(o.base, o.aged, smooth(-0.1, 0.5, age(x, y)) * o.ageK);
      c = shade(c, 1 + flow(x / 4, y) * 0.03);
      const k = Math.min(1, K.at(x, y)); if (k > 0.02) c = mix(c, o.scuffCol || [120, 118, 114], k * 0.4);
      const g = Math.min(1, G.at(x, y)); if (g > 0.02) c = mix(c, [112, 100, 84], g * 0.3);
      return c;
    }, 0.8, { gloss: o.gloss || 0.1, cavity: 0.15 });
  }
  // RAL 9010 socket box in white polystyrene, gone ivory in patches from the room's light, scuffed by plugs.
  T.white = () => plastic({ seed: 32101, base: [232, 230, 220], aged: [222, 212, 182], ageK: 0.5, scuffs: 3, grime: 1, gloss: 0.15 });
  // CEE backplate in blue polyamide (230 V), matte, faded paler where the sun reaches, dusty, scuffed.
  T.blue = () => plastic({ seed: 32102, base: [40, 90, 158], aged: [70, 108, 156], ageK: 0.45, scuffs: 4, grime: 1, scuffCol: [96, 112, 132] });
  // CEE housing in red polyamide (400 V), the red gone a little pink and chalky on the faces the light reaches.
  T.red = () => plastic({ seed: 32103, base: [174, 40, 36], aged: [178, 82, 76], ageK: 0.4, scuffs: 4, grime: 1, scuffCol: [118, 74, 70] });

  // Socket faces of the 16 A box, tiled by position: each of the two faces the box shows (rows 15-30 and 33-47, the
  // middle third across) gets its round recess with the two pin holes and the earthing clips top and bottom; the
  // recess walls take the light on their far side, dust and grime gather in it.
  T.holes = () => {
    const W = 64, r = rng(32111), H = field(W, W), G = field(W, W), M = new Uint8Array(W * W);
    const age = fbm(32112, W, W, [32, 16], [1, 0.5]);
    const faces = [[32, 22.4], [32, 40]];
    for (const [cx, cy] of faces) {
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < 6.8) { H.add(x, y, -1.6 * smooth(6.8, 5.4, d)); if (d < 6.1) M[y * W + x] = 1; }
        for (const hx of [cx - 3.6, cx + 3.6]) if (Math.hypot(x + 0.5 - hx, y + 0.5 - cy) < 1.7) { M[y * W + x] = 2; H.add(x, y, -2); }
        if (Math.abs(x + 0.5 - cx) < 2 && (Math.abs(y + 0.5 - (cy - 4.6)) < 0.8 || Math.abs(y + 0.5 - (cy + 4.6)) < 0.8)) { M[y * W + x] = 3; H.add(x, y, 0.3); }
      }
      for (let i = 0; i < 3; i++) dab(G, cx + (r() - 0.5) * 8, cy + 3 + r() * 3, 2 + r(), 0.5);
    }
    return bake(H, (x, y) => {
      const m = M[y * W + x];
      if (m === 2) return [24, 22, 22];
      if (m === 3) return [168, 170, 172];
      let c = mix([228, 226, 216], [220, 210, 180], smooth(-0.1, 0.5, age(x, y)) * 0.5);
      if (m === 1) c = shade(c, 0.95);
      const g = Math.min(1, G.at(x, y)); if (g > 0.02 && m) c = mix(c, [124, 112, 94], g * 0.35);
      return c;
    }, 0.8, { gloss: 0.12, cavity: 0.2 });
  };

  // CEE 3P+N+E socket face, tiled by position: centred on the patch the face shows (u 22-42, v 33-50), five contact
  // tubes round a circle, the earth tube larger at six o'clock, the keyway notch at the top, the red insert's rim
  // standing proud of the recess, dust in the bottom of it.
  T.cee = () => {
    const W = 64, r = rng(32121), H = field(W, W), M = new Uint8Array(W * W), G = field(W, W);
    const cx = 32, cy = 41.6, age = fbm(32122, W, W, [32, 16], [1, 0.5]);
    const pins = [];
    for (let a = 0; a < 5; a++) { const t = Math.PI / 2 + a * 2 * Math.PI / 5; pins.push([cx + 5.6 * Math.cos(t), cy + 5.6 * Math.sin(t), a ? 1.2 : 1.7]); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      let h = -1.2 * smooth(9, 8, d);
      if (d < 8 && Math.abs(x + 0.5 - cx) < 1.2 && y + 0.5 < cy - 6.5) h -= 0.6;
      for (const [px, py, pr] of pins) { const q = Math.hypot(x + 0.5 - px, y + 0.5 - py); if (q < pr + 0.9) { h += 0.5 * smooth(pr + 0.9, pr, q); M[y * W + x] = 1; } if (q < pr) { h -= 1.6; M[y * W + x] = 2; } }
      H.set(x, y, h);
    }
    for (let i = 0; i < 3; i++) dab(G, cx + (r() - 0.5) * 10, cy + 4 + r() * 3, 2, 0.5);
    return bake(H, (x, y) => {
      const m = M[y * W + x];
      if (m === 2) return [22, 20, 20];
      let c = mix([156, 36, 32], [166, 72, 66], smooth(0, 0.5, age(x, y)) * 0.4);
      if (m === 1) c = shade(c, 1.08);
      const g = Math.min(1, G.at(x, y)); if (g > 0.02) c = mix(c, [112, 96, 84], g * 0.3);
      return c;
    }, 0.8, { gloss: 0.1, cavity: 0.2 });
  };

  // DIN rail of breakers behind the board's window, tiled by position (the rail shows u 14-50, v 20-32): modules
  // 8 px wide in white and grey plastic, not all alike (single-pole breakers, a three-pole one with its tied
  // handles, an RCD with its test button), the toggles standing out of their slots, ratings printed under them, the
  // dark gaps between modules and the rail.
  T.breakers = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W);
    const mods = [[0, 8, 'b'], [8, 8, 'b'], [16, 24, 'b3'], [40, 16, 'rcd'], [56, 8, 'b']];
    const age = fbm(32131, W, W, [32, 16], [1, 0.5]);
    for (const [x0, w, kind] of mods) for (let y = 0; y < W; y++) for (let x = x0; x < x0 + w; x++) {
      const u = x - x0, v = ((y - 18) % 16 + 16) % 16, i = y * W + x;
      let h = 1, m = kind === 'rcd' ? 2 : 1;
      if (u === w - 1) { h = 0; m = 3; }
      const mod8 = u % 8;
      if (kind === 'b3' && mod8 === 7) { h = 0.6; m = 7; }
      if (v >= 6 && v <= 9 && mod8 >= 3 && mod8 <= 4) { m = 4; h = 1.9 - (v - 6) * 0.15; }
      if (kind === 'b3' && v === 7 && u >= 3 && u <= w - 4) { m = 4; h = 2.1; }
      if (kind === 'rcd' && v >= 6 && v <= 8 && u >= 10 && u <= 12) { m = 5; h = 1.5; }
      if (v === 13 && mod8 >= 2 && mod8 <= 5 && (x * 3 + v) % 4) { m = 6; }
      if (v >= 1 && v <= 3 && mod8 >= 2 && mod8 <= 5) { m = 8; h = 0.8; }
      if (v === 15) { h = 0; m = 3; }
      H.set(x, y, h); M[i] = m;
    }
    return bake(H, (x, y) => {
      const m = M[y * W + x];
      if (m === 3) return [74, 74, 76];
      if (m === 4) return [42, 42, 46];
      if (m === 5) return [210, 180, 60];
      if (m === 6) return [128, 128, 132];
      if (m === 7) return [176, 176, 172];
      if (m === 8) return [196, 202, 204];
      const c = m === 2 ? [206, 206, 200] : [228, 226, 218];
      return mix(c, [214, 206, 182], smooth(0, 0.5, age(x, y)) * 0.4);
    }, 0.8, { gloss: 0.12, cavity: 0.15 });
  };

  const MATX = {
    pw: { tex: D + 'white', P: 16 }, pb: { tex: D + 'blue', P: 16 }, pr: { tex: D + 'red', P: 16 },
    holes: { tex: D + 'holes', P: 16 }, cee: { tex: D + 'cee', P: 16 }, brk: { tex: D + 'breakers', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);

  // ---------------------------------------------------------------- 16 A socket
  // A white surface box with two sockets, the cord gland at the bottom and a small "on" lamp.
  function socket(on) {
    const m = mk(D + 'white');
    P(m, 'box', [4, 3, 14.4], [12, 13, 16], 'pw');
    for (const y of [4.2, 8.6]) {
      P(m, 'face' + y, [5, y, 14], [11, y + 3.6, 14.4], 'holes');
      P(m, 'ring' + y, [4.8, y - 0.2, 14.2], [11.2, y, 14.4], 'pw');
    }
    P(m, 'gland', [7, 2, 14.8], [9, 3, 15.8], 'rubber');
    lamp(m, 'on', 10.6, 12.2, 14.4, on ? 'l_g' : 'l_off', on, 0.35);
    return m;
  }

  // ---------------------------------------------------------------- 32 A CEE socket
  // Red three-phase socket with a hinged cover and a switch interlock on a blue backplate.
  function socket3p(on) {
    const m = mk(D + 'red');
    P(m, 'plate', [3, 2, 15.2], [13, 14, 16], 'pb');
    P(m, 'switch_box', [4, 9, 13.4], [12, 13.4, 15.2], 'pr');
    P(m, 'knob', [7, 10.4, 12.8], [9, 12.4, 13.4], 'bk');
    P(m, 'knob_bar', [6.2, 11.1, 12.6], [9.8, 11.7, 12.8], 'bk');
    m.cylZ ? m.cylZ('socket', [8, 5.6], 3, 12.6, 15.2, 'pr') : P(m, 'socket', [5, 2.8, 12.6], [11, 8.4, 15.2], 'pr');
    P(m, 'face', [5.6, 3.4, 12.4], [10.4, 7.8, 12.6], 'cee');
    P(m, 'cover', [4.8, 8, 12.2], [11.2, 8.6, 15], 'pr');
    lamp(m, 'on', 11.6, 3.4, 15.2, on ? 'l_g' : 'l_off', on, 0.35);
    return m;
  }

  // ---------------------------------------------------------------- power board
  // Wall cabinet: grey enamel, a window over the DIN rail of breakers, the incomer handle, start and stop buttons
  // and a lamp for the contactor.
  function board(on) {
    const m = mk('switchgear_cell/enamel');
    cabinet(m, 'cab', [1.5, 0.5, 12.2], [14.5, 15.5, 16], 'en', { plate: true });
    P(m, 'window', [3, 7.6, 11.8], [13, 11.4, 12], 'glass');
    P(m, 'rail', [3.4, 8, 11.7], [12.6, 11, 11.8], 'brk');
    P(m, 'incomer', [3.4, 3, 11.4], [6.4, 6.6, 12], 'bk');
    P(m, 'incomer_handle', [4.4, 4, 10.8], [5.4, 6, 11.4], 'yel');
    P(m, 'btn_start', [8, 4.4, 11.6], [9.4, 5.8, 12], 'l_g');
    P(m, 'btn_stop', [10, 4.4, 11.6], [11.4, 5.8, 12], 'l_r');
    lamp(m, 'run', 12.6, 13.6, 12, on ? 'l_g' : 'l_off', on, 0.45);
    for (const x of [4, 7, 10]) P(m, 'cable' + x, [x, 0, 13.6], [x + 1.2, 0.5, 14.8], 'cable');
    m.decal('hv', [2.6, 12.8, 11.8], [4.4, 14.6, 12], 'en', 'north', 'parts.warning');
    return m;
  }

  const B = (model) => ({ model, cat: 'grid' });
  const BUILDS = {
    power_socket: B(() => socket(true)), power_socket_off: B(() => socket(false)),
    power_socket_3p: B(() => socket3p(true)), power_socket_3p_off: B(() => socket3p(false)),
    power_board: B(() => board(true)), power_board_off: B(() => board(false)),
  };
  window.PSU = FUTK.machine(BUILDS, paint);
})();
