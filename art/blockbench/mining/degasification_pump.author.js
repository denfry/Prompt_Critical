// Liquid-ring vacuum pump for methane drainage (VVN type) and the drainage borehole head, hand-authored for
// Blockbench (replace the spec_visual.py and spec_metallurgy.py placeholders), plus the pump's panel board.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/mining/degasification_pump.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); DGP.paint('<repo>')
//   await DGP.exportAll('<repo>')
//
// Pump: 1x1x1, model x 0..16, y 0..16, z 0..16, front to the north, the Create shaft in from the south face
// (the rotor partial, which FoundryMachineRenderer spins about z through x 8, y 8). The casing is a cylinder
// on a base frame with end covers carrying the ports and bearing housings. Gas comes down from the top face
// through a flame arrester (required on every drainage suction line) past a vacuum gauge; the pump throws the
// gas-water mix into the separator on the east side, gas leaves its top through the east face, the ring water
// returns through the make-up line with a regulating cock.
// Borehole: 1x1x1, a concrete collar, casing head, master gate valve with handwheel, a sampling tee with a cock
// and a vacuum gauge, and the yellow gas pipe turning east to the drainage main.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/degasification_pump';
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

  // Machine enamel on the cast iron casing: dark green with a faint orange peel, a few chips down to red-oxide
  // primer and iron with rust bleeding below them, oil-dirty water stains running down from the joints.
  T.casing = () => {
    const H = field(W, W), peel = fbm(1602, W, W, [3, 6], [0.5, 0.4]), stain = fbm(1603, W, W, [24], [1]), chips = cells(W, W, 7, 1604), r = rng(1601);
    const bleed = runs(1605, 5, 8, 20, W), cs = [];
    const cr = rng(1606); for (let i = 0; i < 4; i++) cs.push({ x: cr() * W, y: cr() * W, s: 1.6 + cr() * 1.4 });
    const chip = (x, y) => { let m = 0; for (const q of cs) { let dx = Math.abs(x - q.x), dy = Math.abs(y - q.y); if (dx > W / 2) dx = W - dx; if (dy > W / 2) dy = W - dy; const d = Math.hypot(dx, dy * 1.3) + (chips(x, y).d - 4) * 0.12; m = Math.max(m, 1 - d / q.s); } return m; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.22 - (chip(x, y) > 0 ? 0.9 : 0));
    return bake(H, (x, y) => {
      const ch = chip(x, y);
      let col = mix([54, 82, 62], [66, 94, 72], stain(x, y));
      if (ch > 0.45) col = mix([112, 62, 46], [92, 90, 86], smooth(0.45, 0.9, ch));
      else if (ch > 0) col = shade(col, 0.8);
      const b = bleed(x, y);
      if (b > 0.12) col = mix(col, [128, 70, 38], b * 0.6);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 1.0, { cavity: 0.15, gloss: 0.12 });
  };

  // Gas pipework, yellow as gas lines are marked (GOST 14202): enamel dulled by dust, scuffed at the supports down to
  // primer, a rust bloom where the paint was knocked off.
  T.gas = () => {
    const H = field(W, W), peel = fbm(1612, W, W, [3, 6], [0.5, 0.4]), dust = fbm(1613, W, W, [14], [1]), r = rng(1611);
    const sc = runs(1615, 6, 3, 9, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.2 - (sc(x, y) > 0.35 ? 0.7 : 0));
    return bake(H, (x, y) => {
      let col = mix([206, 170, 46], [172, 144, 52], clamp(dust(x, y) * 1.2, 0, 1));
      const s = sc(x, y);
      if (s > 0.35) col = mix([118, 76, 52], [138, 84, 44], s);
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 1.0, { cavity: 0.12, gloss: 0.1 });
  };

  // Concrete of the borehole collar: cast against 25 cm boards (a fin at each joint), a cone tie hole, blowholes
  // where air was trapped, fine sand and the odd aggregate stone at the surface.
  T.concrete = () => {
    const H = field(W, W), tone = fbm(1622, W, W, [16, 5], [1, 0.5]), agg = cells(W, W, 26, 1623), pores = cells(W, W, 38, 1624), r = rng(1621);
    const grainF = fbm(1625, W, W, [3], [1]);
    const bt = (y) => ((y % 16) + 16) % 16;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const a = agg(x, y), p = pores(x, y);
      let h = (bt(y) === 0 ? 0.3 : bt(y) === 15 ? -0.2 : 0) + tone(x, y) * 0.5;
      if (a.site.v > 0.75 && a.d < 2.2) h += 0.9 * (1 - a.d / 2.2);
      if (p.site.u > 0.88 && p.d < 1.4) h -= 1.0;
      if (Math.hypot(x - 16, y - 32) < 3.2) h -= 2.2;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const a = agg(x, y), tx = Math.hypot(x - 16, y - 32);
      let col = mix([148, 146, 140], [128, 126, 120], smooth(-0.3, 0.3, tone(x, y)));
      col = shade(col, 0.97 + grainF(x, y) * 0.06);
      if (a.site.v > 0.75 && a.d < 2.2) col = mix(col, [150, 134, 116], 0.5);
      if (tx < 3.2) col = [50, 49, 47];
      return shade(col, 1 + (r() - 0.5) * 0.03);
    }, 0.9, { cavity: 0.35 });
  };

  // Separator sight glass (32 px, fixed UV): thick glass in a bezel, water to two thirds with a meniscus, gas above,
  // a vertical reflection, a few bubbles and droplets on the inside of the glass.
  T.sight = () => {
    const S = 32, im = img(S, S), wv = fbm(1642, S, S, [6], [1]);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const edge = Math.min(x, y, S - 1 - x, S - 1 - y);
      let col;
      if (edge < 2) col = edge === 0 ? [40, 42, 42] : [88, 92, 90];
      else if (y < 10) col = mix([176, 192, 194], [150, 168, 172], y / 10);
      else if (y < 12) col = y === 10 ? [236, 244, 244] : [124, 164, 178];
      else col = mix([76, 118, 138], [38, 66, 86], (y - 12) / 20);
      if (edge >= 2) col = add(col, (wv(x, y) - 0.5) * 8);
      if (edge >= 2 && x >= 5 && x <= 7) col = mix(col, [240, 246, 246], 0.22 * (1 - Math.abs(x - 6) / 2.5));
      put(im, x, y, col);
    }
    for (const [bx, by] of [[14, 18], [20, 24], [11, 27], [23, 15]]) { put(im, bx, by, [150, 196, 214]); put(im, bx + 1, by + 1, [30, 56, 72]); }
    for (const [bx, by] of [[18, 4], [10, 7]]) { put(im, bx, by, [226, 238, 240]); put(im, bx, by + 1, [110, 128, 134]); }
    return im;
  };

  // Vacuum gauge, -0.1..0 MPa (64 px, fixed UV): chromed bezel, paper dial with ticks and a red sector below
  // -0.08, a tapered needle with a counterweight tail and its shadow, a glare on the glass.
  T.vacuum = () => {
    const S = 64, im = img(S, S), C = 32, paper = fbm(1632, S, S, [8], [1]);
    const segD = (px, py, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy), 0, 1); return Math.hypot(px - ax - t * dx, py - ay - t * dy); };
    const ang = (f) => (225 - f * 270) * Math.PI / 180;
    const na = ang(0.45), tipX = C + 20 * Math.cos(na), tipY = C - 20 * Math.sin(na), tailX = C - 6 * Math.cos(na), tailY = C + 6 * Math.sin(na);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = x + 0.5, py = y + 0.5, d = Math.hypot(px - C, py - C), a = Math.atan2(C - py, px - C);
      let col;
      if (d > 30.5) col = [50, 52, 54];
      else if (d > 27.4) { const t = (d - 27.4) / 3.1, lit = Math.max(0, -Math.cos(a - 2.4)) * 0.5; col = mix(mix([188, 190, 188], [92, 94, 96], t), [236, 238, 236], lit * (1 - t)); }
      else if (d > 26.6) col = [30, 30, 30];
      else {
        col = add([232, 226, 208], (paper(x, y) - 0.5) * 8);
        const deg = ((a * 180 / Math.PI) + 360) % 360;
        const f = (((225 - deg) % 360) + 360) % 360 / 270;
        if (f <= 1.0) {
          if (f <= 0.2 && d > 21 && d < 24.6) col = [200, 38, 30];
          if (Math.abs(d - 24.6) < 0.55) col = [34, 32, 30];
          for (let k = 0; k <= 20; k++) {
            const major = k % 2 === 0, dd = Math.abs(f - k / 20) * Math.PI * 1.5 * d;
            if (d > (major ? 19.6 : 21.8) && d < 24.6 && dd < (major ? 0.8 : 0.55)) col = [36, 34, 32];
          }
        }
        if (segD(px - 0.9, py - 1.1, tailX, tailY, tipX, tipY) < 1.0) col = mix(col, [120, 114, 100], 0.55);
        const tt = clamp(((px - tailX) * (tipX - tailX) + (py - tailY) * (tipY - tailY)) / (Math.pow(tipX - tailX, 2) + Math.pow(tipY - tailY, 2)), 0, 1);
        if (segD(px, py, tailX, tailY, tipX, tipY) < 1.5 - tt * 1.1) col = [28, 26, 24];
        if (d < 3) col = d < 1.2 ? [150, 150, 146] : [52, 52, 54];
        const gl = Math.hypot(px - 18, py - 16);
        if (gl < 12 && d > 6) col = mix(col, [255, 255, 255], 0.10 * (1 - gl / 12));
      }
      put(im, x, y, col);
    }
    return im;
  };

  const MAT = {
    cs: { tex: 'degasification_pump/casing', P: 16 }, gas: { tex: 'degasification_pump/gas', P: 16 },
    conc: { tex: 'degasification_pump/concrete', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'degasification_pump/casing' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function flange(m, n, c, r, y0, y1) { m.prismY(n, c, r, y0, y1, 'st', { ends: ['up', 'down'] }); }

  function pump() {
    const m = mk();
    // base frame and casing feet
    m.box('frame_w', [0.5, 0, 0.5], [2, 1.6, 15.5], 'ci', { split: '' });
    m.box('frame_e', [14, 0, 0.5], [15.5, 1.6, 15.5], 'ci', { split: '' });
    for (const z of [0.5, 14]) m.box(`frame_x_${z}`, [2, 0, z], [14, 1.6, z + 1.5], 'ci', { split: '' });
    for (const z of [4, 10]) m.box(`foot_${z}`, [3, 1.6, z], [13, 3.6, z + 2], 'cs', { split: '' });
    // casing and end covers with bearing housings
    m.prism('casing', 'z', [8, 8], 5, 3, 12.6, 'cs', { split: '' });
    m.prism('cover_front', 'z', [8, 8], 5.6, 1.9, 3, 'cs', { split: '', ends: ['north'] });
    m.prism('cover_rear', 'z', [8, 8], 5.6, 12.6, 13.7, 'cs', { split: '', ends: ['south'] });
    m.prism('bearing_front', 'z', [8, 8], 2.2, 0.8, 1.9, 'ci', { split: '', ends: ['north'] });
    m.prism('bearing_rear', 'z', [8, 8], 2.4, 13.7, 14.4, 'ci', { split: '', ends: ['south'] });
    for (const [dx, dy] of [[4.4, 0], [-4.4, 0], [0, 4.4], [0, -4.4], [3.1, 3.1], [-3.1, 3.1], [3.1, -3.1], [-3.1, -3.1]]) {
      m.box(`cover_bolt_${dx}_${dy}`, [8 + dx - 0.3, 8 + dy - 0.3, 1.6], [8 + dx + 0.3, 8 + dy + 0.3, 1.9], 'st', { split: '' });
    }
    // suction: down from the top face through the flame arrester to the front cover port
    flange(m, 'suction_flange', [6, 4], 2, 15.4, 16);
    m.prismY('suction_pipe_a', [6, 4], 1.3, 14.2, 15.4, 'gas');
    m.prismY('arrester', [6, 4], 2.3, 11.6, 14.2, 'st', { ends: ['up', 'down'] });
    for (const y of [12, 13.8]) m.box(`arrester_band_${y}`, [3.6, y, 1.6], [8.4, y + 0.3, 6.4], 'red', { split: '' });
    m.prismY('suction_pipe_b', [6, 4], 1.3, 10.4, 11.6, 'gas');
    m.box('suction_elbow', [4.7, 9.4, 2.4], [7.3, 10.6, 5.6], 'gas', { split: '' });
    // vacuum gauge on a cock off the suction pipe, facing front
    m.box('gauge_cock', [8.2, 12.6, 3.4], [9.2, 13.4, 4.4], 'br', { split: '' });
    m.box('gauge_pipe', [8.5, 12.7, 1.6], [9.1, 13.3, 3.4], 'br', { split: '' });
    m.box('gauge_case', [8, 11.6, 1], [11, 14.6, 1.6], 'ci', { split: '' });
    m.plate('gauge_face', [8.2, 11.8, 0.9], [10.8, 14.4, 1], 'ci', 'north', 'degasification_pump/vacuum', { hide: ['south'] });
    // discharge to the separator, the separator with its sight glass, gas out east, ring water back
    m.box('discharge', [12.4, 9.6, 7], [13.4, 11, 9], 'cs', { split: '' });
    m.prismY('separator', [13.4, 11.6], 2.4, 1.6, 13, 'cs', { ends: ['down'] });
    m.prismY('separator_head', [13.4, 11.6], 2.6, 13, 13.8, 'cs', { ends: ['up', 'down'] });
    m.plate('sight', [15.75, 4, 10.6], [15.85, 10, 12.6], 'cs', 'east', 'degasification_pump/sight', { hide: ['west'] });
    m.box('sight_guard_t', [15.6, 10, 10.4], [16, 10.4, 12.8], 'st', { split: '' });
    m.box('sight_guard_b', [15.6, 3.6, 10.4], [16, 4, 12.8], 'st', { split: '' });
    m.box('gas_out', [13.4, 12.6, 10.9], [16, 13.8, 12.3], 'gas', { split: '' });
    m.box('gas_out_flange', [15.6, 12, 10.3], [16, 14.4, 12.9], 'st', { split: '' });
    m.box('makeup_down', [11.2, 2.6, 13.8], [11.8, 6, 14.4], 'br', { split: '' });
    m.box('makeup_run', [8.4, 2.6, 13.8], [11.2, 3.2, 14.4], 'br', { split: '' });
    m.box('makeup_cock', [9.2, 3.2, 13.6], [10.2, 4.2, 14.6], 'red', { split: '' });
    // coupling guard over the shaft end at the back
    m.box('guard_top', [4.4, 11.2, 14.4], [11.6, 11.7, 16], 'red', { split: '' });
    for (const x of [4.4, 11.1]) m.box(`guard_side_${x}`, [x, 3.6, 14.4], [x + 0.5, 11.2, 16], 'red', { split: '' });
    return m;
  }

  // Rotor partial, spun about z through (8, 8): shaft end through the rear bearing and the pin coupling half.
  function rotor() {
    const m = mk('material/bright_steel');
    m.prism('shaft', 'z', [8, 8], 0.9, 14.4, 16, 'bright', { split: '', ends: ['south'] });
    m.prism('coupling', 'z', [8, 8], 2.6, 14.8, 15.8, 'ci', { split: '', ends: ['north', 'south'] });
    for (const [dx, dy] of [[1.8, 0], [-1.8, 0], [0, 1.8], [0, -1.8]]) {
      m.box(`pin_${dx}_${dy}`, [8 + dx - 0.35, 8 + dy - 0.35, 15.8], [8 + dx + 0.35, 8 + dy + 0.35, 16], 'bright', { split: '' });
    }
    m.box('key', [7.7, 8.8, 14.4], [8.3, 9.3, 14.8], 'st', { split: '' });
    return m;
  }

  function borehole() {
    const m = mk('degasification_pump/concrete');
    m.box('collar', [2, 0, 2], [14, 1.6, 14], 'conc', { split: '' });
    m.prismY('casing_head', [8, 8], 2.6, 1.6, 3.6, 'st', { ends: ['up'] });
    flange(m, 'head_flange', [8, 8], 3.2, 3.6, 4.2);
    // master gate valve: body, bonnet, rising stem and handwheel
    m.box('valve_body', [5.6, 4.2, 5.6], [10.4, 7.4, 10.4], 'ci', { split: '' });
    flange(m, 'valve_flange', [8, 8], 3, 7.4, 8);
    m.box('bonnet', [4.4, 5.2, 7], [5.6, 6.6, 9], 'ci', { split: '' });
    m.box('stem', [2.4, 5.6, 7.7], [4.4, 6.2, 8.3], 'bright', { split: '' });
    m.box('handwheel_v', [2, 3.6, 7.6], [2.6, 8.2, 8.4], 'red', { split: '' });
    m.box('handwheel_h', [2, 5.5, 5.6], [2.6, 6.3, 10.4], 'red', { split: '' });
    // tee with sampling cock and gauge, then the gas pipe up and east
    m.prismY('riser', [8, 8], 1.6, 8, 12.6, 'gas');
    m.box('tee', [6.2, 9.2, 6.2], [9.8, 10.8, 9.8], 'gas', { split: '' });
    m.box('sample_cock', [8, 9.6, 9.8], [8.8, 10.4, 11.2], 'br', { split: '' });
    m.box('sample_tap', [8.1, 10.4, 10.8], [8.7, 11.2, 11.4], 'red', { split: '' });
    m.box('gauge_stem', [9.8, 9.6, 7.7], [11, 10.2, 8.3], 'br', { split: '' });
    m.box('gauge_case', [11, 8.6, 6.6], [11.6, 11.4, 9.4], 'ci', { split: '' });
    m.plate('gauge_face', [11.6, 8.8, 6.8], [11.7, 11.2, 9.2], 'ci', 'east', 'degasification_pump/vacuum', { hide: ['west'] });
    m.box('elbow', [6.4, 12.6, 6.4], [9.6, 15.4, 9.6], 'gas', { split: '' });
    m.box('to_main', [9.6, 13.2, 7], [16, 14.8, 9], 'gas', { split: '' });
    m.box('main_flange', [15.6, 12.6, 6.4], [16, 15.4, 9.6], 'st', { split: '' });
    // borehole number tag on the collar
    m.box('tag', [6, 1.6, 2.2], [10, 2.8, 2.4], 'br', { split: '' });
    return m;
  }



  const BUILDS = {
    degasification_pump: { model: pump },
    'degasification_pump/rotor': { model: rotor, java: 'degasification_pump/partial/rotor' },
    degasification_borehole: { model: borehole },
  };

  window.DGP = {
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
      return PCART.realize(root, pump().merge(rotor(), 0, 0, 0, 'r_').merge(borehole(), 20, 0, 0, 'b_'), 'degasification_preview');
    },
  };
})();
