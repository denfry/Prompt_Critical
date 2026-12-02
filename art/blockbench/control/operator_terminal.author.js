// Operator terminal of GDD 16 (R58 §16.3.4): a non-programmable operator workstation, hand-authored. A floor desk
// console in grey enamel with a putty-plastic CRT monitor on a swivel plinth, a membrane keypad and a trackball on the
// desk top and one status lamp on the monitor bezel; the cable goes out at the back. Real scale (16 units = 1 m):
// desk 0.94 x 0.75 m high, 14-inch monitor, top of the case at 1.2 m.
//   operator_terminal        unpowered: dark glass, lamp off
//   operator_terminal_on     green-phosphor screen (glow_), green lamp
//   operator_terminal_alarm  screen lit, red lamp lit (blink by alternating _on and _alarm)
// Run headless: node art/tools/pcart_headless.js <repo> control/operator_terminal.author.js OPT --paint
// Front to the north (the operator stands on the north side), no moving parts.
(function () {
  const { rng, img, put, mix } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp } = FUTK;
  const D = 'opterm/', T = {};

  // ---------------------------------------------------------------- textures (4 px per model unit)
  // Restyled 2026-12 after the bloomery pilot (smithy.author.js): the tiled case and desk are 64 px height fields
  // baked with the light from the top left (PCART.relief); the vent, keypad and screens are mapped whole on a face
  // and keep their old layout at 64 px (old coordinates x2 for the 32 px screens, x4 for the 16 px keypad and vent).
  const W = 64, I = (x, y) => wrap(y, W) * W + wrap(x, W);
  // 3x5 letters (a few 4-5 wide) for printed legends and the screen text.
  const FONT = {
    0: '111|101|101|101|111', 1: '010|110|010|010|111', 2: '111|001|111|100|111', 3: '111|001|011|001|111',
    4: '101|101|111|001|001', 5: '111|100|111|001|111', 6: '111|100|111|101|111', 7: '111|001|010|010|010',
    8: '111|101|111|101|111', 9: '111|101|111|001|111',
    'А': '010|101|111|101|101', 'Б': '111|100|110|101|110', 'В': '110|101|110|101|110', 'Г': '111|100|100|100|100',
    'Е': '111|100|110|100|111', 'З': '110|001|010|001|110', 'И': '1001|1011|1101|1001|1001', 'К': '101|101|110|101|101',
    'Л': '011|101|101|101|101', 'М': '10001|11011|10101|10001|10001', 'Н': '101|101|111|101|101', 'О': '010|101|101|101|010',
    'П': '111|101|101|101|101', 'Р': '110|101|110|100|100', 'С': '011|100|100|100|011', 'Т': '111|010|010|010|010',
    'У': '101|101|011|001|110', 'Х': '101|101|010|101|101', 'Ы': '10001|10001|11101|10101|11101', 'Э': '110|001|011|001|110',
    N: '1001|1101|1011|1001|1001', G: '011|100|101|101|011',
    '.': '0|0|0|0|1', ':': '0|1|0|1|0', '-': '000|000|111|000|000', '%': '101|001|010|100|101', '=': '000|111|000|111|000',
    '<': '001|010|100|010|001', '>': '100|010|001|010|100', '^': '010|111|010|010|010', v: '010|010|010|111|010', ' ': '00|00|00|00|00',
  };
  const glyph = (ch) => FONT[ch].split('|');
  const textW = (s, gap = 1) => [...s].reduce((w, ch) => w + glyph(ch)[0].length + gap, -gap);
  // Calls f(x, y) on every inked texel of s set from (x, y); turned = drawn half round about its own box.
  function text(s, x, y, f, gap = 1, turned = false) {
    const w = textW(s, gap);
    let cx = 0;
    for (const ch of s) {
      const g = glyph(ch);
      for (let j = 0; j < 5; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === '1') {
        const u = cx + i, v = j;
        f(turned ? x + w - 1 - u : x + u, turned ? y + 4 - v : y + v);
      }
      cx += g[0].length + gap;
    }
  }
  // Thin straight marks (scratches) into a coverage map, strongest in the middle of each.
  function marks(r, A, n, len0, len1, amp) {
    for (let i = 0; i < n; i++) {
      const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = len0 + r() * (len1 - len0), k = amp * (0.5 + r() * 0.5);
      for (let t = 0; t < len; t += 0.5) { const j = I(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t); A[j] = Math.max(A[j], k * Math.sin(Math.PI * (t + 0.5) / (len + 1))); }
    }
  }

  // Putty ABS of a 1980s VDU housing. The moulded skin is finer than a pixel, so the wall shows only its soft sink
  // over the ribs behind; it has yellowed unevenly where the window light fell, carries stress-whitened scratches,
  // and a grey film of hands and dust (no gradient down the tile: the monitor crosses the block line).
  T.case = () => {
    const r = rng(62101), H = field(W, W), S = new Float32Array(W * W);
    const sink = fbm(62102, W, W, [64], [1]), yel = fbm(62103, W, W, [64], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = Math.min(Math.abs(x + 0.5 - 16), Math.abs(x + 0.5 - 48));
      H.set(x, y, -0.12 * smooth(2, 0, dx) + sink(x, y) * 0.15);
    }
    marks(r, S, 2, 3, 6, 0.7);
    for (let i = 0; i < W * W; i++) if (S[i]) H.a[i] -= 0.12 * S[i];
    return bake(H, (x, y) => {
      const c = mix([206, 198, 176], [203, 193, 166], smooth(-0.35, 0.55, yel(x, y)));
      const s = S[I(x, y)];
      return s ? mix(c, [226, 222, 208], 0.2 * s) : c;
    }, 0.6, { gloss: 0.08 });
  };
  // Grey enamel on the sheet steel of the desk: one sprayed coat over red-brown primer that shows the sheet's slight
  // bow; chips knocked out by chair legs and trolleys (primer ring, bare steel, rust bleeding down from it), black
  // shoe scuffs low on the front, hairline scratches, dust settled lower down.
  T.desk = () => {
    const r = rng(62111), H = field(W, W), K = new Uint8Array(W * W), S = new Float32Array(W * W), Z = new Float32Array(W * W);
    const bow = fbm(62112, W, W, [64, 32, 16], [1.2, 0.6, 0.25]), film = fbm(62113, W, W, [24, 12], [1, 0.5]), dust = fbm(62114, W, W, [8, 4], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, bow(x, y));
    for (let n = 0; n < 2; n++) {
      const cx = r() * W, cy = r() * W, rad = 0.5 + r() * 0.3;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        if (Math.hypot(dx, dy) / rad < 1) { K[I(cx + dx, cy + dy)] = 1; H.add(cx + dx, cy + dy, -0.25); }
      }
    }
    {
      const x0 = r() * W, y0 = 50 + r() * 6;
      for (let t = 0; t < 14; t += 0.5) for (let w = -2; w <= 2; w += 0.5) {
        const j = I(x0 + t, y0 + w);
        S[j] = Math.max(S[j], 0.12 * Math.sin(Math.PI * (t + 0.5) / 15) * (1 - Math.abs(w) / 2.5));
      }
    }
    for (let n = 0; n < 4; n++) {
      const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 0.42, len = 3 + r() * 7, k = 0.25 * (0.5 + r() * 0.5);
      for (let t = 0; t < len; t += 0.5) { const j = I(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t); Z[j] = Math.max(Z[j], k * Math.sin(Math.PI * (t + 0.5) / (len + 1))); }
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([118, 126, 132], 1 + film(x, y) * 0.05);
      c = mix(c, [140, 140, 136], smooth(28, 63, y) * smooth(-0.2, 0.4, dust(x, y)) * 0.3);
      if (Z[i]) c = mix(c, [158, 164, 168], Z[i] / 0.25 * 0.25);
      if (S[i]) c = mix(c, [96, 98, 100], S[i] / 0.12 * 0.3);
      if (K[i] === 1) c = [126, 72, 52];
      return c;
    }, 0.6, { gloss: 0.1 });
  };
  // Stamped louvres in the desk sheet (the old slots at y 8, 20, 32, 44, 56 between x 8 and 56): each hood swells
  // out of the sheet and opens downwards, its lip shades the opening; the air drawn in leaves a dark fur of dust in
  // the openings and a grey bloom on the sheet round them.
  T.vent = () => {
    const H = field(W, W), film = fbm(62121, W, W, [24, 12], [1, 0.5]), fur = fbm(62122, W, W, [6, 3], [1, 0.7]), ROWS = [8, 20, 32, 44, 56];
    // per texel: the louvre it belongs to (y0), its end taper e, t down the hood (0 top .. 7 lip), open = in the mouth
    const hood = (x, y) => {
      const e = smooth(7, 11, x + 0.5) * smooth(57, 53, x + 0.5);
      if (e <= 0) return null;
      for (const y0 of ROWS) {
        const t = y + 0.5 - (y0 - 5);
        if (t >= 0 && t < 9) return { y0, e, t, open: t >= 7 || (t >= 6 && e > 0.7) };
      }
      return null;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const h = hood(x, y);
      H.set(x, y, h ? (h.open ? -1.4 * h.e : 2.6 * h.e * Math.pow(h.t / 7, 1.4)) : 0);
    }
    return bake(H, (x, y) => {
      const h = hood(x, y);
      if (h && h.open) return mix([42, 42, 44], [88, 84, 76], smooth(-0.1, 0.5, fur(x, y)) * 0.85 * smooth(5.5, 8.5, h.t) + 0.15 * (1 - h.e));
      let c = shade([110, 116, 122], 1 + film(x, y) * 0.07);
      let near = 9;
      for (const y0 of ROWS) near = Math.min(near, Math.abs(y + 0.5 - (y0 + 3)));
      return mix(c, [82, 82, 78], smooth(5, 1.5, near) * smooth(4, 12, x) * smooth(60, 52, x) * (0.3 + 0.35 * smooth(-0.2, 0.5, fur(x + 17, y))));
    }, 0.7, { cavity: 0.10 });
  };
  // Membrane keypad as the operator reads it: the texture lies on the up face with its top edge towards him, so the
  // print is turned half round. A dark grey polyester overlay with the key fields embossed and printed (the old
  // grid: 6 x 4 keys at x 4 + 10i, y 8 + 13.6j), the row nearest the operator green (screens 1-3) and red
  // (acknowledge, horn off, reset); digits on the left as he reads, cursor keys, erase, query and enter on the right.
  // The film is polished and the print rubbed thin on the keys pressed every shift; grime in the embossing seams.
  T.keypad = () => {
    const H = field(W, W), L = new Float32Array(W * W), grime = fbm(62131, W, W, [8, 4], [1, 0.6]), film = fbm(62132, W, W, [32, 16], [1, 0.5]);
    const LAB = [['СБ', 'ЗВ', 'КВ', 'Э3', 'Э2', 'Э1'], ['ВВ', '.', '0', '3', '2', '1'], ['>', 'v', '<', '6', '5', '4'], ['ЗП', '^', 'СТ', '9', '8', '7']];
    const WORN = { 'КВ': 0.8, 'ВВ': 0.7, 1: 0.4, 0: 0.5, 5: 0.3, v: 0.3, '^': 0.3 };
    const key = (x, y) => {
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
        const x0 = 4 + i * 10, y0 = 8 + j * 13.6, dx = Math.max(x0 + 0.6 - (x + 0.5), x + 0.5 - (x0 + 7.4), 0), dy = Math.max(y0 + 0.6 - (y + 0.5), y + 0.5 - (y0 + 9), 0);
        const d = Math.hypot(dx, dy);
        if (d < 1.6) return { i, j, d, cx: x0 + 4, cy: y0 + 4.8 };
      }
      return null;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = key(x, y); H.set(x, y, k ? 1.6 * smooth(1.6, 0.2, k.d) : 0); }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
      const s = LAB[j][i], w = textW(s);
      text(s, Math.round(4 + i * 10 + 4 - w / 2), Math.round(8 + j * 13.6 + 2.3), (x, y) => { L[I(x, y)] = 1 - (WORN[s] || 0) * 0.6; }, 1, true);
    }
    return bake(H, (x, y) => {
      const k = key(x, y), g = smooth(0.05, 0.45, grime(x, y));
      let c = shade([70, 72, 76], 1 + film(x, y) * 0.05);
      if (k && k.d < 0.9) {
        const fn = k.j === 0, red = fn && k.i < 3, s = LAB[k.j][k.i], wear = WORN[s] || 0;
        c = fn ? (red ? [178, 62, 52] : [70, 142, 84]) : [192, 192, 184];
        const rr = Math.hypot((x + 0.5 - k.cx) / 4, (y + 0.5 - k.cy) / 4.8);
        c = mix(c, fn ? shade(c, 1.12) : [210, 210, 204], wear * smooth(1, 0.2, rr) * 0.6);
        c = mix(c, shade(c, 0.78), g * 0.25);
        const l = L[I(x, y)];
        if (l) c = mix(c, fn ? [236, 232, 222] : [36, 36, 38], l);
      } else if (k) c = mix(c, [44, 44, 44], 0.35 + 0.4 * g);
      return c;
    }, 0.7, { gloss: 0.18, cavity: 0.14 });
  };
  // CRT screens: the tube face bulges, so the glass darkens to its rounded corners (the old superellipse falloff).
  const bulge = (x, y) => { const cx = Math.abs(x + 0.5 - 32) / 32, cy = Math.abs(y + 0.5 - 32) / 32; return Math.pow(cx, 4) + Math.pow(cy, 4); };
  // A window of the control room reflected in the curved glass, top left: two panes and a glazing bar, soft-edged.
  const windowGlare = (x, y) => {
    const u = (x + 0.5 - 6) / 20, v = (y + 0.5 - 4) / 16;
    if (u < 0 || u > 1 || v < 0 || v > 1) return 0;
    const edge = smooth(0, 0.15, u) * smooth(1, 0.8, u) * smooth(0, 0.15, v) * smooth(1, 0.75, v), bar = smooth(0.06, 0.02, Math.abs(u - 0.52));
    return edge * (1 - 0.7 * bar) * (0.75 + 0.25 * v);
  };
  // Dead glass: dark grey-green phosphor behind thick glass, the reflected window, a film of dust and two fingerprints
  // where the operator pointed at the screen.
  T.screen_off = () => {
    const im = img(W, W), dust = fbm(62141, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    const prints = [[40, 38, 3.2, 4.2], [47, 46, 2.8, 3.6]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = bulge(x, y);
      let c = mix([36, 42, 40], [11, 13, 13], Math.min(1, v * 1.4));
      c = mix(c, [44, 48, 48], smooth(0, 0.5, dust(x, y)) * 0.35 * (1 - Math.min(1, v)));
      for (const [px, py, rx, ry] of prints) {
        const d = Math.hypot((x + 0.5 - px) / rx, (y + 0.5 - py) / ry);
        if (d < 1) c = mix(c, [58, 62, 60], 0.45 * (1 - d) * (0.6 + 0.4 * Math.sin(d * 14)));
      }
      c = mix(c, [118, 128, 130], 0.4 * windowGlare(x, y) * (1 - Math.min(1, v * 2)));
      put(im, x, y, c);
    }
    return im;
  };
  // Lit screen (glow_): green P1 phosphor text of the unit's overview page on the dark tube, each letter haloed by
  // the light the phosphor scatters in the glass, the alarm line in amber at the bottom (old place, y 54, x 44..56),
  // the cursor after it; the reflected window is still faintly there.
  T.screen_on = () => {
    const im = img(W, W), G = new Float32Array(W * W), A = new Float32Array(W * W);
    const LINES = ['БЛОК 1   12:47', 'N  98.6 %', 'Р1  158.4', 'ТВХ  286.1', 'ТВЫХ 317.9', 'G  15120', 'СУЗ10  76 %'];
    LINES.forEach((s, k) => text(s, 6, 4 + k * 7, (x, y) => { G[I(x, y)] = 1; }));
    text('Р2 ВЫС', 31, 53, (x, y) => { A[I(x, y)] = 1; });
    for (let y = 53; y < 58; y++) for (let x = 56; x < 59; x++) G[I(x, y)] = 1;
    const halo = (M, x, y) => { let s = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) s += M[I(x + i, y + j)] * Math.exp(-(i * i + j * j) / 1.6); return Math.min(1, s / 3.2); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = Math.min(1, bulge(x, y) * 1.2), g = G[I(x, y)], a = A[I(x, y)];
      let c = mix([12, 46, 22], [4, 12, 7], v);
      c = mix(c, [50, 150, 74], halo(G, x, y) * 0.55);
      c = mix(c, [160, 120, 40], halo(A, x, y) * 0.55);
      if (g) c = mix([132, 252, 150], [60, 160, 80], v * 0.8);
      if (a) c = mix([252, 212, 96], [150, 110, 40], v * 0.8);
      c = mix(c, [90, 120, 110], 0.12 * windowGlare(x, y));
      put(im, x, y, c);
    }
    return im;
  };

  const MATX = {
    kg: { tex: 'ggs/key_grey', P: 16 }, case: { tex: D + 'case', P: 16 }, desk: { tex: D + 'desk', P: 16 }, vent: { tex: D + 'vent', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);

  function terminal(state) {
    const m = mk(D + 'desk');
    // desk: cabinet with a kick recess and a vented front, the top overhanging the front
    P(m, 'cabinet', [1, 1, 4.4], [15, 11, 15], 'desk');
    P(m, 'plinth', [1.4, 0, 5], [14.6, 1, 14.6], 'bk');
    m.box('front_vent', [3, 3, 4.3], [13, 9, 4.4], 'desk', { split: '', face: { north: { tex: D + 'vent', uv: [0, 0, 16, 16] } } });
    P(m, 'top', [0.5, 11, 1.8], [15.5, 12, 15.5], 'desk');
    P(m, 'top_edge', [0.5, 10.6, 1.8], [15.5, 11, 2.4], 'bk');
    // membrane keypad and trackball at the front of the desk
    m.box('keypad', [2.6, 12, 2.6], [9.8, 12.4, 6.2], 'bk', { split: '', face: { up: { tex: D + 'keypad', uv: [0, 0, 16, 16] } } });
    P(m, 'trackball_housing', [10.8, 12, 2.8], [13.6, 12.5, 5.8], 'case');
    P(m, 'trackball', [11.7, 12.5, 3.7], [12.7, 13.1, 4.7], 'bk');
    for (const x of [10.9, 12.5]) P(m, `trackball_key_${x}`, [x, 12.5, 5], [x + 1.1, 12.7, 5.6], 'kg');
    // CRT monitor on its swivel plinth: bezel, tapering tube housing, the screen, status lamp, cable
    P(m, 'swivel', [5.6, 12, 8.4], [10.4, 12.6, 13], 'case');
    P(m, 'bezel', [3.4, 12.6, 7.2], [12.6, 19.4, 9.2], 'case');
    P(m, 'tube', [4.2, 13.2, 9.2], [11.8, 18.8, 12.4], 'case');
    P(m, 'tube_back', [5.2, 13.8, 12.4], [10.8, 18, 14.6], 'case');
    m.box('vent_top', [5.4, 18.8, 9.6], [10.6, 18.81, 12], 'case', { split: '', face: { up: { tex: D + 'vent', uv: [0, 0, 16, 16] } } });
    const lit = state !== 'off';
    m.box(lit ? 'glow_screen' : 'screen', [4.3, 13.6, 7.05], [11.7, 18.6, 7.2], 'bk',
      { split: '', face: { north: { tex: D + (lit ? 'screen_on' : 'screen_off'), uv: [0, 0, 16, 16] } } });
    P(m, 'brand_strip', [4.6, 12.9, 7.1], [8, 13.2, 7.2], 'kg');
    lamp(m, 'status', 11.2, 13.05, 7.2, state === 'alarm' ? 'l_r' : 'l_g', lit, 0.25);
    P(m, 'power_key', [9.6, 12.85, 7.05], [10.4, 13.25, 7.2], 'kg');
    P(m, 'cable', [7.6, 12, 14.6], [8.4, 12.6, 16], 'bk');
    return m;
  }


  function paint(root) {
    const path = require('path');
    return FUTK.paintSet(root, D, T);
  }

  const B = (model) => ({ model, cat: 'control' });
  window.OPT = FUTK.machine({
    operator_terminal: B(() => terminal('off')), operator_terminal_on: B(() => terminal('on')), operator_terminal_alarm: B(() => terminal('alarm')),
  }, paint);
})();
