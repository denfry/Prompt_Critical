// Control room and plant instruments, hand-authored for Blockbench (replaces the spec_*.py placeholders):
// panel pushbutton, selector switch with its knob, key switch with its key, indicator lamp, the SCRAM button
// under its flip guard, the gas detector, the pressure gauge, the synchroscope, the energy meter, the recording
// gauge with its chart, the vibration transmitter, the neutron detector, the document lectern, the reactor
// controller and the protection relay cabinet.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/control/panel_devices.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); PNL.paint('<repo>')
//   await PNL.exportAll('<repo>')
//
// Front to the north. Contracts with the code:
//   Panel devices are wall blocks whose terminals (TerminalLayout) sit on the front plane: pushbutton z 10.87,
//     corners 2.5..13.5; selector switch z 12.4, corners; key switch z 12.4, bottom row y 2; indicator lamp z 10.4,
//     bottom row y 2; gas detector z 7.9, three rows x 5..11.5, y 3.5..13.5.
//   selector_switch/partial/knob turns about z through (8, 8, 8); key_switch/partial/key through (8, 8.5, 8).
//   Needles drawn by renderers on the plane z 10.85: pressure gauge about (8, 8.5), synchroscope about (8, 8); the
//     dial faces sit at z 10.9 and carry no needle.
//   recording_gauge is multipart: the base (with or without the pen) and recording_gauge/partial/drum, the chart.
(function () {
  const fs = require('fs');
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const TEX = 'control/';
  const T = {};

  const TERM = {
    pushbutton: [10.87, 2.5, 2.5, 13.5, 13.5, 2, 4], selector_switch: [12.4, 2.5, 2.5, 13.5, 13.5, 2, 4],
    key_switch: [12.4, 2.5, 2, 13.5, 2, 3, 3], indicator_lamp: [10.4, 3, 2, 13, 2, 2, 2],
    gas_detector: [7.9, 5, 3.5, 11.5, 13.5, 3, 7],
  };
  function termPoints(k) {
    const [z, x0, y0, x1, y1, cols, n] = TERM[k], rows = Math.ceil(n / cols), out = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      out.push([16 - (cols === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * c / (cols - 1)), rows === 1 ? y1 : y1 - (y1 - y0) * r / (rows - 1), z]);
    }
    return out;
  }
  function terminals(m, k, back) {
    termPoints(k).forEach(([x, y, z], i) => {
      m.box(`term_${i}`, [x - 0.65, y - 0.65, z + 0.15], [x + 0.65, y + 0.65, back], 'tblk', { split: '' });
      m.box(`screw_${i}`, [x - 0.42, y - 0.42, z + 0.02], [x + 0.42, y + 0.42, z + 0.15], 'br', { split: '' });
    });
  }

  // ---------------------------------------------------------------- textures (4 px per model unit)
  // Restyled 2026-12 after the bloomery pilot (smithy.author.js). The tiled materials (panel sheet, Ex yellow, the
  // sensor guard, terminal blocks, the blinking lens) are height fields baked with the light from the top left
  // (PCART.relief), 4 px per model unit; dials, plates and fronts mapped whole on a face are drawn at 64 px with the
  // old features where they were (old coordinates x2 for the 32 px ones, x4 for the 16 px ones), lettered in 3x5.
  const { wrap, smooth, fbm, field, bake, shade, LIGHT } = PCART.relief;
  const W = 64, C = 32, deg = Math.PI / 180, I = (x, y) => wrap(y, W) * W + wrap(x, W);
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const cover = (d, w) => clamp(w / 2 + 0.5 - d);            // how much of a pixel a line w wide covers at distance d
  function segd(px, py, x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, t = clamp(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1));
    return Math.hypot(px - x0 - dx * t, py - y0 - dy * t);
  }
  const pol = (a, r) => [C + Math.cos(a) * r, C - Math.sin(a) * r];   // a anticlockwise from east, about the centre
  const put1 = (A, i, v) => { if (v > A[i]) A[i] = v; };
  function line(A, x0, y0, x1, y1, w, k = 1) {
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - w)); y <= Math.min(W - 1, Math.ceil(Math.max(y0, y1) + w)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - w)); x <= Math.min(W - 1, Math.ceil(Math.max(x0, x1) + w)); x++)
        put1(A, y * W + x, cover(segd(x + 0.5, y + 0.5, x0, y0, x1, y1), w) * k);
  }
  // Arc of radius r, w wide, about the centre from a0 to a1 degrees.
  function ring(A, r, w, a0, a1, k = 1) {
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - C, py = C - y - 0.5;
      let a = Math.atan2(py, px) / deg;
      while (a < a0) a += 360;
      if (a <= a1) put1(A, y * W + x, cover(Math.abs(Math.hypot(px, py) - r), w) * k);
    }
  }
  // 3x5 letters (a few 4-5 wide) for engraved and printed legends.
  const FONT = {
    0: '111|101|101|101|111', 1: '010|110|010|010|111', 2: '111|001|111|100|111', 3: '111|001|011|001|111',
    4: '101|101|111|001|001', 5: '111|100|111|001|111', 6: '111|100|111|101|111', 7: '111|001|010|010|010',
    8: '111|101|111|101|111', 9: '111|101|111|001|111',
    'А': '010|101|111|101|101', 'Б': '111|100|110|101|110', 'В': '110|101|110|101|110', 'Г': '111|100|100|100|100',
    'Д': '01110|01010|01010|11111|10001', 'Е': '111|100|110|100|111', 'З': '110|001|010|001|110',
    'И': '1001|1011|1101|1001|1001', 'К': '101|101|110|101|101', 'Л': '011|101|101|101|101',
    'М': '10001|11011|10101|10001|10001', 'Н': '101|101|111|101|101', 'О': '010|101|101|101|010', 'П': '111|101|101|101|101',
    'Р': '110|101|110|100|100', 'С': '011|100|100|100|011', 'Т': '111|010|010|010|010', 'У': '101|101|011|001|110',
    'Ч': '101|101|011|001|001', 'Ы': '10001|10001|11101|10101|11101', 'Э': '110|001|011|001|110', S: '011|100|010|001|110', N: '1001|1101|1011|1001|1001',
    '.': '0|0|0|0|1', ',': '0|0|0|1|1', '-': '000|000|111|000|000', '/': '001|001|010|100|100', ' ': '00|00|00|00|00',
  };
  const glyph = (ch) => FONT[ch].split('|');
  const textW = (s, gap = 1) => [...s].reduce((w, ch) => w + glyph(ch)[0].length + gap, -gap);
  // Calls f(x, y) on every texel inked by s set from (x, y), each letter pixel sx by sy texels.
  function text(s, x, y, f, o = {}) {
    const gap = o.gap == null ? 1 : o.gap, sx = o.sx || 1, sy = o.sy || 1;
    let cx = 0;
    for (const ch of s) {
      const g = glyph(ch);
      for (let j = 0; j < 5; j++) for (let i = 0; i < g[j].length; i++) if (g[j][i] === '1')
        for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) f(x + (cx + i) * sx + a, y + j * sy + b);
      cx += g[0].length + gap;
    }
  }
  const ink = (A, k = 1) => (x, y) => put1(A, I(x, y), k);
  // s centred on (cx, cy).
  const label = (A, s, cx, cy, o = {}) => text(s, Math.round(cx - textW(s, o.gap == null ? 1 : o.gap) * (o.sx || 1) / 2), Math.round(cy - 2.5 * (o.sy || 1)), o.f || ink(A, o.k || 1), o);
  // How much a point at (px, py) from a centre faces the light (top left), 0..1.
  const toLight = (px, py) => clamp((px * LIGHT[0] + py * LIGHT[1]) / (Math.hypot(px, py) * Math.hypot(LIGHT[0], LIGHT[1]) || 1));
  // Slotted screw head into a height field and a mask: dome r, slot across at angle a.
  function screw(H, S, x0, y0, r, a) {
    for (let y = Math.floor(y0 - r); y <= y0 + r; y++) for (let x = Math.floor(x0 - r); x <= x0 + r; x++) {
      const px = x + 0.5 - x0, py = y + 0.5 - y0, d = Math.hypot(px, py);
      if (d >= r) continue;
      const slot = Math.abs(px * Math.sin(a) - py * Math.cos(a)) < 0.55 && d < r - 0.6;
      H.set(x, y, 1 + 0.9 * Math.sqrt(1 - (d / r) ** 2) - (slot ? 0.6 : 0));
      S[I(x, y)] = slot ? 2 : 1;
    }
  }

  // Control panel sheet: 2 mm steel sprayed in the light grey-green of Soviet control rooms. At 1.6 cm a texel the
  // orange peel is gone; what shows is the sheet's slight bow under the coat, the film thicker and thinner, a grey
  // film of fingers round the middle where the device is worked, hairline scratches from keys and screwdrivers, and
  // dust caught in the wet paint as tiny pimples.
  T.panel = () => {
    const r = rng(6101), H = field(W, W), S = new Float32Array(W * W);
    const bow = fbm(6102, W, W, [64, 32, 16], [1.2, 0.6, 0.25]), film = fbm(6103, W, W, [32, 16, 8], [1, 0.5, 0.25]), hand = fbm(6104, W, W, [32], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, bow(x, y));
    for (let i = 0; i < 4; i++) {
      const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 1.4 + (r() < 0.5 ? 0 : Math.PI / 2), len = 4 + r() * 9;
      for (let t = 0; t < len; t += 0.5) put1(S, I(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t), 0.5 + 0.5 * Math.sin(Math.PI * t / len));
    }
    return bake(H, (x, y) => {
      let c = shade([178, 186, 174], 1 + film(x, y) * 0.05);
      c = mix(c, [148, 154, 144], smooth(0, 0.45, hand(x, y)) * 0.12);
      const s = S[I(x, y)];
      return s ? mix(c, [204, 208, 200], 0.15 * s) : c;
    }, 0.6, { gloss: 0.1 });
  };
  // Engraved legend plate (traffolyte): black laminate over a white core, the equipment tag engraved through the black
  // (the old lettering row, centred), the edges bevelled; the plate is squeezed about 4:1 on the panel, so the
  // letters here are 1 texel strokes 4 rows tall (0.3 x 0.5 units on the plate). Dirt in the engraving.
  T.legend = () => {
    const H = field(W, W), L = new Float32Array(W * W), sheen = fbm(6112, W, W, [32, 16], [1, 0.5]), dirt = fbm(6113, W, W, [4, 2], [1, 0.6]);
    label(L, 'ТН12 S01', 32, 32, { gap: 2, sy: 3 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++)
      H.set(x, y, 1.2 * smooth(0, 1.6, Math.min(x + 0.5, W - x - 0.5)) * smooth(0, 5, Math.min(y + 0.5, W - y - 0.5)) - 0.8 * L[y * W + x]);
    return bake(H, (x, y) => L[I(x, y)] ? mix([226, 224, 214], [170, 166, 154], smooth(0, 0.6, dirt(x, y)) * 0.6) : shade([28, 28, 30], 1 + sheen(x, y) * 0.15), 0.5, { gloss: 0.12 });
  };
  // Selector switch escutcheon: black anodised aluminium, spun, so the light lies across it in a bow-tie along the
  // diagonal towards the lamp; the position lines engraved and filled white at 90, 45, 0 and -45 degrees (the old
  // marks, radius 22..28.5 round the knob) numbered 0-3; two nickel screws at opposite corners; bevelled edges.
  T.selector_plate = () => {
    const H = field(W, W), E = new Float32Array(W * W), S = new Uint8Array(W * W), r = rng(6121);
    for (const a of [90, 45, 0, -45]) line(E, ...pol(a * deg, 22), ...pol(a * deg, 28.5), 1.6);
    [['0', 90], ['1', 45], ['2', 0], ['3', -45]].forEach(([d, a]) => { const [x, y] = pol((a + 17) * deg, 25.5); label(E, d, x, y); });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++)
      H.set(x, y, 1.5 * smooth(0, 2.5, Math.min(x + 0.5, W - x - 0.5, y + 0.5, W - y - 0.5)) - 0.6 * E[y * W + x]);
    screw(H, S, 5.5, 5.5, 2.4, 0);
    screw(H, S, 58.5, 58.5, 2.4, Math.PI / 4);
    return bake(H, (x, y) => {
      const s = S[I(x, y)];
      if (s) return s === 2 ? [40, 40, 42] : [168, 170, 172];
      const a = Math.atan2(y + 0.5 - C, x + 0.5 - C), spin = Math.pow(Math.abs(Math.cos(a + 3 * Math.PI / 4)), 6);
      return mix(shade([26, 26, 29], 1 + 0.32 * spin), [232, 232, 224], E[I(x, y)]);
    }, 0.6, { gloss: 0.1 });
  };
  // Dials behind glass: the bezel shades the inside edge on the side towards the light (top left), the glass throws a
  // soft crescent of light there, beyond r the case is black.
  function dialGlass(c, px, py, d, r) {
    const t = toLight(px, py);
    c = shade(c, 1 - 0.32 * smooth(r - 4.5, r, d) * (0.25 + 0.75 * t));
    return mix(c, [255, 255, 250], 0.22 * Math.exp(-((d - r * 0.66) ** 2) / 10) * Math.pow(t, 3));
  }
  // Pressure gauge dial (MP-100, 0-16 kgf/cm2): white enamelled dial, the 270-degree scale of the old ticks (40
  // divisions every 6.75 degrees from 225), numbered every 2, the red line over the last fifth past the working
  // limit, the unit and the accuracy class under the hub. No needle: the renderer draws it.
  T.pressure_dial = () => {
    const im = img(W, W), K = new Float32Array(W * W), RED = new Float32Array(W * W), age = fbm(6131, W, W, [32, 16], [1, 0.5]);
    for (let k = 0; k <= 40; k++) { const a = (225 - k * 6.75) * deg, M = k % 5 === 0; line(K, ...pol(a, M ? 22.4 : 24.8), ...pol(a, 27.4), M ? 1.3 : 0.8); }
    ring(K, 27.4, 0.8, -45, 225);
    ring(RED, 28.9, 1.8, -45, 225 - 32 * 6.75);
    for (let k = 0; k <= 8; k++) { const [x, y] = pol((225 - k * 33.75) * deg, 17.6); label(K, String(2 * k), x, y); }
    label(K, 'КГС', C, 42.5);
    line(K, 26.5, 46.5, 37.5, 46.5, 0.9);
    label(K, 'СМ2', C, 50.5);
    label(K, '1,5', C, 57.5, { k: 0.8 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - C, py = y + 0.5 - C, d = Math.hypot(px, py), i = y * W + x;
      if (d > 31.2) { put(im, x, y, [26, 26, 28]); continue; }
      let c = mix([242, 240, 232], [226, 220, 200], clamp(smooth(16, 31, d) * 0.6 + age(x, y) * 0.15));
      c = mix(mix(c, [200, 36, 28], RED[i]), [22, 22, 24], K[i]);
      put(im, x, y, dialGlass(c, px, py, d, 31.2));
    }
    return im;
  };
  // Synchroscope dial (E-327): white dial with a printed circle and marks every 15 degrees (longer every 45), the red
  // synchronising sector at the top (old place x 30..34, y 2..12), the rotation arrows either side of it: anticlockwise
  // SLOW on the left, clockwise FAST on the right, and the type under the hub.
  T.synchro_dial = () => {
    const im = img(W, W), K = new Float32Array(W * W), RED = new Float32Array(W * W), age = fbm(6136, W, W, [32, 16], [1, 0.5]);
    ring(K, 24, 0.8, -180, 180);
    for (let k = 0; k < 24; k++) { const a = k * 15 * deg, M = k % 3 === 0; line(K, ...pol(a, M ? 21.5 : 24), ...pol(a, 27.5), M ? 1.3 : 0.9); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - C, py = C - y - 0.5, a = Math.atan2(py, px) / deg, d = Math.hypot(px, py);
      if (Math.abs(a - 90) < 7 && d > 19.5 && d < 29.5) RED[y * W + x] = clamp(Math.min(7 - Math.abs(a - 90), d - 19.5, 29.5 - d) * 1.5);
    }
    const arrow = (a0, a1) => {
      ring(K, 18.5, 1, Math.min(a0, a1), Math.max(a0, a1));
      const s = Math.sign(a1 - a0), [hx, hy] = pol(a1 * deg, 18.5), t = (a1 + s * 90) * deg;
      for (const side of [-1, 1]) { const b = t + Math.PI + side * 0.5; line(K, hx, hy, hx + Math.cos(b) * 3.6, hy - Math.sin(b) * 3.6, 1.1); }
    };
    arrow(112, 148);
    arrow(68, 32);
    label(K, 'МЕДЛ', 20, 27);
    label(K, 'БЫСТ', 44, 27);
    label(K, 'Э327', C, 44, { k: 0.85 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - C, py = y + 0.5 - C, d = Math.hypot(px, py), i = y * W + x;
      if (d > 31.2) { put(im, x, y, [24, 24, 26]); continue; }
      let c = mix([238, 236, 226], [224, 218, 198], clamp(smooth(16, 31, d) * 0.6 + age(x, y) * 0.15));
      c = mix(mix(c, [200, 34, 26], RED[i]), [22, 22, 24], K[i]);
      put(im, x, y, dialGlass(c, px, py, d, 31.2));
    }
    return im;
  };
  // Energy meter face (SAZU type) behind its glass: a cream printed aluminium plate held by two screws; the cyclometer
  // counter in its recessed black window (old place x 8..56, y 8..24), five white drums and the red tenths drum
  // caught rolling from 3 to 4, "kWh" under it; the window over the rim of the aluminium disc with its red mark
  // (y 30..42); the type and the meter constant printed below; a soft streak of light off the glass.
  T.meter_face = () => {
    const H = field(W, W), P = new Float32Array(W * W), S = new Uint8Array(W * W), plate = fbm(6141, W, W, [32, 16], [1, 0.5]), r = rng(6142);
    const inCounter = (x, y) => x >= 8 && x < 56 && y >= 8 && y < 24, inDisc = (x, y) => x >= 8 && x < 56 && y >= 30 && y < 42;
    const drum = (x) => (x >= 10 && x < 56 && (x - 10) % 8 < 6 ? Math.floor((x - 10) / 8) : -1);
    const D = new Float32Array(W * W), digit = (s, i, cy) => text(s, 11 + 8 * i, Math.round(cy - 5), (x, y) => { if (y >= 9 && y < 23) D[I(x, y)] = 1; }, { sy: 2 });
    '04817'.split('').forEach((s, i) => digit(s, i, 16));
    digit('3', 5, 16 - 12 * 0.45);
    digit('4', 5, 16 + 12 * 0.55);
    text('КВТ.Ч', 56 - textW('КВТ.Ч'), 25, ink(P));
    label(P, 'САЗУ-И670М', C, 48.5);
    label(P, '600 ОБ/КВТ.Ч', C, 56.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = 0;
      if (inCounter(x, y)) h = drum(x) >= 0 && y >= 9 && y < 23 ? -1.6 + Math.sqrt(1 - ((y + 0.5 - 16) / 7.5) ** 2) * 1.2 : -2.6;
      else if (inDisc(x, y)) h = y >= 34 && y < 38 && x >= 10 && x < 54 ? -1.5 : -2.6;
      H.set(x, y, h);
    }
    screw(H, S, 4.5, 4.5, 2.2, Math.PI / 2);
    screw(H, S, 59.5, 4.5, 2.2, -Math.PI / 4);
    return bake(H, (x, y) => {
      const i = I(x, y), s = S[i];
      if (s) return s === 2 ? [50, 50, 52] : [176, 176, 172];
      let c;
      if (inCounter(x, y)) {
        const k = drum(x);
        if (k < 0 || y < 9 || y >= 23) c = [20, 20, 22];
        else {
          const v = (y + 0.5 - 16) / 7.5;
          c = shade(k === 5 ? [192, 44, 34] : [238, 236, 230], 0.5 + 0.5 * Math.sqrt(Math.max(0, 1 - v * v)));
          if (D[i]) c = k === 5 ? mix(c, [240, 236, 228], 0.9) : shade([24, 24, 26], 1);
        }
      } else if (inDisc(x, y)) {
        if (y >= 34 && y < 38 && x >= 10 && x < 54) c = x >= 28 && x < 34 ? [184, 40, 30] : mix([206, 210, 214], [148, 152, 156], (y - 34) / 4);
        else c = mix([60, 64, 70], [36, 38, 42], (y - 30) / 12);
      } else {
        c = shade([216, 212, 198], 1 + plate(x, y) * 0.05);
        if (P[i]) c = mix(c, [30, 30, 34], P[i]);
      }
      const g = Math.abs(x + y - 70);
      return mix(c, [255, 255, 255], 0.1 * smooth(7, 2, g));
    }, 0.6);
  };
  // Circular chart paper of the recording gauge (24 h): cream paper, the value circles printed red-brown (every fifth
  // heavier) and the hour lines as the arcs the pen swings along, so they curve; the 6-hour lines numbered at the rim.
  // A violet ink trace: a steady day with its slow swing, then the fall of a unit going down, ending at the pen at the
  // top (the pen tip lies 10.7 px above the centre). Fibres of the paper; the drum shows black round the chart.
  T.chart = () => {
    const im = img(W, W), G = new Float32Array(W * W), K = new Float32Array(W * W), N = new Float32Array(W * W);
    const fib = fbm(6151, W, W, [4, 2], [1, 0.7]), tone = fbm(6152, W, W, [32, 16], [1, 0.5]);
    const R0 = 6, R1 = 29.5, swing = (r) => 0.5 * Math.pow(clamp((r - R0) / (R1 - R0)), 1.3);
    for (let k = 0; k <= 5; k++) ring(G, R0 + (R1 - R0) * k / 5, 0.7, -180, 180, k % 5 === 0 ? 0.9 : 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - C, py = C - y - 0.5, d = Math.hypot(px, py);
      if (d < R0 || d > R1) continue;
      const hr = ((Math.atan2(py, px) - swing(d)) / (2 * Math.PI) * 12 + 24) % 12, n = Math.round(hr) % 12;
      const dist = Math.abs(hr - Math.round(hr)) * 2 * Math.PI * d / 12;
      put1(G, y * W + x, cover(dist, n % 3 === 0 ? 0.8 : 0.55) * (n % 3 === 0 ? 0.9 : 0.5));
    }
    [['24', 0], ['6', 6], ['12', 12], ['18', 18]].forEach(([s, h]) => { const a = h / 24 * 2 * Math.PI + swing(26.8) + 0.14; label(K, s, ...pol(a, 26.8)); });
    const pen = 90 * deg - swing(10.7), at = (s) => {
      const base = 19.5 + 0.9 * Math.sin(s * 6.3 + 1) + 0.35 * Math.sin(s * 23) + 0.2 * Math.sin(s * 71 + 2);
      const rr = 10.7 + (base - 10.7) * smooth(0.015, 0.09, s);
      return pol(pen - s * 300 * deg + swing(rr), rr);
    };
    let [qx, qy] = at(0);
    for (let k = 1; k <= 1500; k++) { const [x, y] = at(k / 1500); line(N, qx, qy, x, y, 1.05); qx = x; qy = y; }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - C, py = y + 0.5 - C, d = Math.hypot(px, py), i = y * W + x;
      if (d > 30.6) { put(im, x, y, [32, 32, 34]); continue; }
      let c = shade(mix([244, 240, 226], [236, 228, 206], clamp(0.5 + tone(x, y))), 1 + fib(x, y) * 0.04);
      c = mix(c, [206, 132, 108], G[i] * 0.6);
      c = mix(c, [150, 70, 58], K[i]);
      c = mix(c, [78, 58, 156], N[i]);
      put(im, x, y, dialGlass(c, px, py, d, 30.6));
    }
    return im;
  };
  // Explosion-proof housing of the gas detector: an aluminium casting under a yellow powder coat. The coat follows the
  // casting's sand skin as a soft unevenness, has chalked paler where the light falls, gathered grey grime that
  // condensation has run down in streaks, and lost a few flakes at knocks where bare aluminium shows (dull grey with
  // white oxide at the edge, no rust: it is not steel). No gradient down the tile: housings cross the block line.
  T.ex_yellow = () => {
    const r = rng(6181), H = field(W, W), K = new Uint8Array(W * W), R = new Float32Array(W * W);
    const skin = fbm(6182, W, W, [32, 16, 8], [0.8, 0.5, 0.2]), chalk = fbm(6183, W, W, [32, 16], [1, 0.5]), grime = fbm(6184, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, skin(x, y) * 0.6);
    // condensation runs: each starts where a drop gathered and fades downwards, a texel or two wide, wandering a little
    for (let n = 0; n < 3; n++) {
      let x = r() * W;
      const y0 = r() * W, len = 6 + r() * 10, k = 0.08 + r() * 0.07, wid = 0.8;
      for (let t = 0; t < len; t += 0.5) {
        x += (r() - 0.5) * 0.3;
        const f = k * smooth(0, 3, t) * (1 - t / len);
        for (let w = -wid; w <= wid; w += 0.5) put1(R, I(x + w, y0 + t), f * (1 - Math.abs(w) / (wid + 0.5)));
      }
    }
    for (let n = 0; n < 2; n++) {
      const cx = r() * W, cy = r() * W, rad = 0.5 + r() * 0.4, p = r() * 6;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
        const a = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / (rad * (1 + 0.2 * Math.sin(3 * a + p)));
        if (d < 1) { K[I(cx + dx, cy + dy)] = d < 0.6 ? 2 : 1; H.add(cx + dx, cy + dy, -0.15); }
      }
    }
    return bake(H, (x, y) => {
      const k = K[I(x, y)];
      if (k === 2) return [152, 152, 148];
      if (k === 1) return [180, 146, 40];
      let c = mix([216, 178, 42], [226, 200, 104], smooth(0.1, 0.7, chalk(x, y)) * 0.35);
      c = mix(c, [150, 128, 64], 0.16 * smooth(0, 0.5, grime(x, y)));
      c = mix(c, [128, 108, 56], R[I(x, y)]);
      return c;
    }, 0.5, { gloss: 0.06 });
  };
  // Sensor head guard: a perforated stainless splash guard over the sintered flame arrestor (its 1 mm wire mesh would be
  // finer than a texel), round holes on a staggered 8 px pitch, the dark bronze sinter behind them, dust packed into
  // the bottom of a few, grime dulling the steel round the hole edges. 32 px: the tile is half a block.
  T.mesh = () => {
    const M = 32, H = field(M, M), r = rng(6191), dust = fbm(6192, M, M, [16, 8], [1, 0.5]), grime = fbm(6193, M, M, [8, 4], [1, 0.6]), clog = [];
    for (let k = 0; k < 64; k++) clog.push(r() < 0.25 ? 0.35 + r() * 0.65 : 0);
    const hole = (x, y) => {
      const j = Math.round((y + 0.5 - 2) / 4), off = (((j % 2) + 2) % 2) * 2, i = Math.round((x + 0.5 - 2 - off) / 4);
      const dy = y + 0.5 - 2 - 4 * j, d = Math.hypot(x + 0.5 - 2 - off - 4 * i, dy);
      return { d, dy, c: clamp(1.6 - d), n: (((j % 8) + 8) % 8) * 8 + (((i % 8) + 8) % 8) };
    };
    for (let y = 0; y < M; y++) for (let x = 0; x < M; x++) { const h = hole(x, y); H.set(x, y, -1.0 * h.c * (1 - 0.6 * clog[h.n]) + 0.12 * dust(x, y)); }
    return bake(H, (x, y) => {
      const h = hole(x, y);
      let steel = mix(shade([148, 150, 148], 1 + dust(x, y) * 0.07), [116, 112, 104], smooth(-0.1, 0.5, grime(x, y)) * 0.35);
      steel = mix(steel, [120, 118, 112], smooth(2.0, 1.2, h.d) * 0.4);
      const pit = mix(mix([72, 62, 50], [58, 50, 40], clamp((1.6 - h.d) / 1.6)), [126, 120, 106], clog[h.n] * smooth(-0.8, 0.8, h.dy));
      return mix(steel, pit, h.c);
    }, 0.6, { cavity: 0.2 });
  };
  // Alarm lamp lens, blinking (two 64 px frames stacked, .mcmeta frametime 8): moulded red glass with a field of small
  // prisms that spread the lamp's light. Lit, the red is hot and swells towards the lamp in the middle of the lens,
  // each prism a little brighter at its heart; dark, the glass is deep red and only the prism faces turned to the room
  // light catch a little.
  T.blink_red = () => {
    const im = img(W, 2 * W), glow = fbm(6195, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      // prisms are below a texel: only a faint glint on a 2 px pitch, and one soft highlight where the lens is sampled
      const gx = (x & 1), gy = (y & 1), face = (gx + gy) / 2 - 0.5, spec = Math.exp(-(((x + 0.5 - 30) ** 2) / 90 + ((y + 0.5 - 5) ** 2) / 14));
      let lit = mix([242, 56, 36], [255, 110, 78], clamp(0.45 + glow(x, y) * 0.5));
      lit = mix(lit, [255, 170, 130], spec * 0.45);
      put(im, x, y, shade(lit, 1 + 0.08 * face));
      put(im, x, y + W, shade(mix([84, 18, 14], [118, 36, 28], clamp(0.5 + glow(x, y) * 0.5)), 1 + 0.12 * face));
    }
    return im;
  };
  // Protection relay front (round case): black bakelite flange in the corners with two nickel fixing screws, the
  // moulded bezel ring (radius 25.6..30.4) with its light top left, behind the glass the white scale plate: the setting
  // scale arched over the middle (the old line at y 24, x 16..48) numbered 2-4-6, the black setting pointer, the target
  // window below (old flag place x 24..40, y 36..44): black when normal, the red flag dropped in when the relay has
  // tripped; the type under it. The bezel shades the plate on the top left and the glass catches the light there.
  const relayRound = (flag) => () => {
    const H = field(W, W), K = new Float32Array(W * W), S = new Uint8Array(W * W), sheen = fbm(6161, W, W, [16, 8], [1, 0.5]), r = rng(6162);
    const ox = C, oy = 46, arc = (a, rr) => [ox + Math.cos(a * deg) * rr, oy - Math.sin(a * deg) * rr];
    for (let a = 50; a <= 130; a += 10) line(K, ...arc(a, a % 40 === 10 ? 18.5 : 19.8), ...arc(a, 22), a % 40 === 10 ? 1.2 : 0.9);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5 - ox, py = oy - y - 0.5, a = Math.atan2(py, px) / deg;
      if (a >= 50 && a <= 130) put1(K, y * W + x, cover(Math.abs(Math.hypot(px, py) - 22), 0.8));
    }
    [['2', 130], ['4', 90], ['6', 50]].forEach(([s, a]) => label(K, s, ...arc(a, 26.4)));
    line(K, ...arc(102, 15.5), ...arc(102, 21.6), 1.4);
    label(K, 'РТ-40', C, 50.5, { k: 0.9 });
    const win = (x, y) => x >= 24 && x < 40 && y >= 36 && y < 44;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
      H.set(x, y, d > 30.4 ? 0.3 : d > 25.6 ? 0.6 + 1.5 * Math.sin(Math.PI * (d - 25.6) / 4.8) : win(x, y) ? -1.4 : 0);
    }
    screw(H, S, 5.5, 5.5, 2.6, Math.PI / 4);
    screw(H, S, 58.5, 58.5, 2.6, 0);
    return bake(H, (x, y) => {
      const i = I(x, y), s = S[i], px = x + 0.5 - C, py = y + 0.5 - C, d = Math.hypot(px, py);
      if (s) return s === 2 ? [44, 44, 46] : [160, 160, 156];
      if (d > 30.4) return shade([34, 34, 37], 1 + sheen(x, y) * 0.2);
      if (d > 25.6) return [40, 40, 42];
      let c;
      if (win(x, y)) {
        const edge = x === 24 || x === 39 || y === 36 || y === 43;
        c = edge ? [18, 18, 20] : flag ? shade([222, 46, 32], 0.8 + 0.2 * Math.sin(Math.PI * (y - 36.5) / 7)) : [34, 34, 36];
      } else c = mix([218, 218, 210], [22, 22, 24], K[i]);
      return dialGlass(c, px, py, d, 25.6);
    }, 0.6, { gloss: 0.25 });
  };
  T.relay_round = relayRound(false);
  T.relay_round_flag = relayRound(true);
  // Reactor controller front (glow_, drawn full-bright): the core cartogram on a dark console face. 37 backlit rod
  // tiles in the old 7 x 7 grid (x 8 + 6i, y 6 + 6j) cut to the round core, its outline stepped round them in white;
  // the rod groups lie symmetric: shim rods withdrawn (green), the regulating group in travel (amber), two banks
  // inserted (dark), the central channel white; rows numbered on the left; an edgewise power meter at the right; the
  // annunciator tiles in the old bottom row (x 10 + 8i, y 52), two lit.
  T.rc_front = () => {
    const im = img(W, W), mott = fbm(6171, W, W, [16, 8], [1, 0.5]), E = new Float32Array(W * W), cells = [];
    const STATE = { '0,0': 'w', '0,1': 'a', '1,1': 'o', '0,2': 'o', '1,2': 'g', '2,2': 'g', '0,3': 'g', '1,3': 'o' };
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j <= 10.3) {
      const a = Math.abs(i), b = Math.abs(j);
      cells.push({ x: 8 + (i + 3) * 6, y: 6 + (j + 3) * 6, s: STATE[`${Math.min(a, b)},${Math.max(a, b)}`] });
    }
    const cellAt = (x, y) => cells.find((c) => x >= c.x && x < c.x + 4 && y >= c.y && y < c.y + 5);
    const core = (x, y) => cells.some((c) => x >= c.x - 1 && x < c.x + 5 && y >= c.y - 1 && y < c.y + 6);
    for (let j = 0; j < 7; j++) text(String(j + 1), 1, 6 + 6 * j, ink(E, 0.6));
    text('N', 55, 0, ink(E, 0.6));
    const LIT = { g: [[70, 196, 100], [196, 255, 196]], a: [[228, 146, 36], [255, 228, 150]], w: [[196, 206, 200], [255, 255, 248]] };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let c = shade([32, 36, 40], 1 + mott(x, y) * 0.08);
      const cl = cellAt(x, y);
      if (cl) {
        if (cl.s === 'o') c = x === cl.x || y === cl.y ? [74, 86, 84] : [44, 56, 54];
        else { const v = Math.hypot((x + 0.5 - cl.x - 2) / 2, (y + 0.5 - cl.y - 2.5) / 2.5); c = mix(LIT[cl.s][1], LIT[cl.s][0], clamp(v * v)); }
      } else if (!core(x, y) && (core(x - 1, y) || core(x + 1, y) || core(x, y - 1) || core(x, y + 1)) && x > 4 && x < 51) c = [150, 160, 152];
      if (x >= 52 && x < 62 && y >= 6 && y < 47) {
        const inner = x >= 53 && x < 61 && y >= 7 && y < 46;
        c = inner ? [178, 174, 156] : [16, 18, 20];
        if (inner) {
          const k = (y - 9) / 3.6;
          if (y >= 9 && y <= 45 && Math.abs(k - Math.round(k)) < 0.15 && x < (Math.round(k) % 5 === 0 ? 57 : 55)) c = [34, 34, 36];
          if (y === 15 || y === 16) c = [208, 40, 30];
        }
      }
      for (let i = 0; i < 6; i++) {
        const tx = 9 + 8 * i;
        if (x >= tx && x < tx + 6 && y >= 51 && y < 59) {
          const lit = i === 1 || i === 4, inner = x > tx && x < tx + 5 && y > 51 && y < 58;
          c = !inner ? [16, 18, 20] : lit ? mix([255, 214, 120], [226, 150, 40], clamp(Math.hypot((x + 0.5 - tx - 3) / 2, (y + 0.5 - 55) / 3))) : (x === tx + 1 || y === 52 ? [96, 78, 44] : [66, 50, 26]);
        }
      }
      if (E[y * W + x]) c = mix(c, [150, 160, 152], E[y * W + x]);
      put(im, x, y, c);
    }
    return im;
  };
  // Procedure folder on the lectern, closed, as the operator reads it (up face, top edge towards him, so everything is
  // laid out turned half round): blue leatherette over board, the board's slight warp, edges and corners rubbed through
  // to grey board, the spine fold on his left, white cotton ties at the open edge, the typed paper label at the old
  // place (x 12..52, y 16..28) with its glue showing, a ring left by a mug.
  T.folder = () => {
    const H = field(W, W), T2 = new Float32Array(W * W), warp = fbm(6201, W, W, [32, 16], [1, 0.4]), rub = fbm(6202, W, W, [8, 4], [1, 0.6]), tone = fbm(6203, W, W, [16, 8], [1, 0.5]);
    const turn = (A, k) => (x, y) => put1(A, I(W - 1 - x, W - 1 - y), k);
    // in reading space: label x 11..51, y 35..47; spine at the left (x 0..6), ties at the right edge (y 30..33)
    text('РЕГЛАМЕНТ', 31 - Math.round(textW('РЕГЛАМЕНТ') / 2), 36, turn(T2, 1));
    text('ТОМ 2', 13, 42, turn(T2, 1));
    const lab = (x, y) => x >= 12 && x < 52 && y >= 16 && y < 28, spine = (x) => Math.abs(x + 0.5 - 57);
    const tie = (x, y) => {
      const u = W - x - 0.5, v = W - y - 0.5;
      if (u >= 58 && (Math.abs(v - 31 - (u - 58) * 0.3) < 0.9 || Math.abs(v - 33 + (u - 58) * 0.2) < 0.9)) return true;
      const l1 = Math.hypot((u - 55) / 3, (v - 30) / 1.6), l2 = Math.hypot((u - 55) / 3, (v - 34) / 1.6);
      return Math.abs(l1 - 1) < 0.35 || Math.abs(l2 - 1) < 0.35 || Math.hypot(u - 58, v - 32) < 1.3;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x + 0.5, W - x - 0.5, y + 0.5, W - y - 0.5);
      H.set(x, y, warp(x, y) * 1.2 + smooth(0, 2.5, e) * 0.8 - 0.9 * smooth(1.2, 0, spine(x)) + (lab(x, y) ? 0.25 : 0) + (tie(x, y) ? 0.9 : 0));
    }
    return bake(H, (x, y) => {
      const i = I(x, y), e = Math.min(x + 0.5, W - x - 0.5, y + 0.5, W - y - 0.5), corner = Math.min(Math.hypot(x + 0.5, y + 0.5), Math.hypot(W - x - 0.5, y + 0.5), Math.hypot(x + 0.5, W - y - 0.5), Math.hypot(W - x - 0.5, W - y - 0.5));
      if (tie(x, y)) return [226, 222, 208];
      if (lab(x, y)) {
        let c = mix([234, 228, 206], [214, 202, 168], clamp(0.4 + tone(x, y)));
        if (x === 12 || x === 51 || y === 16 || y === 27) c = shade(c, 0.9);
        return mix(c, [52, 50, 72], T2[i]);
      }
      let c = shade([70, 96, 140], 1 + tone(x, y) * 0.06);
      c = mix(c, [128, 136, 140], smooth(2.2, 0.5, e) * smooth(-0.1, 0.4, rub(x, y)) * 0.7 + smooth(5, 1, corner) * 0.6);
      c = mix(c, shade(c, 0.8), smooth(2, 0, spine(x)) * 0.5);
      const m = Math.abs(Math.hypot(x + 0.5 - 40, y + 0.5 - 46) - 7.5);
      return mix(c, [58, 62, 80], smooth(1.1, 0.2, m) * 0.35 * smooth(-0.3, 0.3, tone(x + 9, y)));
    }, 0.6, { gloss: 0.1 });
  };
  // Terminal blocks: grey polyamide mouldings, matte; at this size only the soft flow marks of the moulding, a pale
  // bloom of dust and a few dark screwdriver scuffs show.
  T.tblock = () => {
    const r = rng(6211), H = field(W, W), S = new Float32Array(W * W), flow = fbm(6212, W, W, [8, 4], [1, 0.6]), dust = fbm(6213, W, W, [8, 4], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, flow(x, y) * 0.25);
    for (let n = 0; n < 1; n++) {
      const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = 2 + r() * 4;
      for (let t = 0; t < len; t += 0.5) put1(S, I(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t), 0.2);
    }
    return bake(H, (x, y) => {
      let c = shade([130, 132, 128], 1 + flow(x, y) * 0.02);
      c = mix(c, [160, 158, 150], smooth(0, 0.5, dust(x, y)) * 0.2);
      return mix(c, [62, 62, 64], S[I(x, y)]);
    }, 0.6);
  };
  const MAT = Object.assign({}, PLANT.MAT, {
    pan: { tex: TEX + 'panel', P: 16 }, exy: { tex: TEX + 'ex_yellow', P: 16 }, mesh: { tex: TEX + 'mesh', P: 8 },
    tblk: { tex: TEX + 'tblock', P: 16 }, bak: { tex: 'automation/bakelite', P: 16 }, blk: { tex: 'automation/crinkle', P: 16 },
    cap: { tex: 'automation/cap', P: 16 }, en: { tex: 'switchgear_cell/enamel', P: 16 }, gal: { tex: 'disconnector/galvanised', P: 16 },
    knob: { tex: 'common/auto_knob', P: 16 }, blink: { tex: TEX + 'blink_red', P: 16 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_r: { tex: 'grid_lines/lamp_red', P: 16 }, l_a: { tex: 'grid_lines/lamp_amber', P: 16 },
    l_w: { tex: 'grid_lines/lamp_white', P: 16 }, l_off: { tex: 'grid_lines/lamp_off', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    const dir = path.join(root, PCART.ASSETS, 'textures/block', TEX);
    for (const n of Object.keys(T)) writePng(T[n](), path.join(dir, n + '.png'));
    fs.writeFileSync(path.join(dir, 'blink_red.png.mcmeta'), JSON.stringify({ animation: { frametime: 8 } }, null, '\t') + '\n');
    return Object.keys(T).length;
  }
  // Regular octagon about z from four boxes (a bar each way and the bar turned +-45 degrees).
  const oct = (m, n, x, y, r, z0, z1, mat) => {
    const h = r * Math.tan(Math.PI / 8);
    m.box(`${n}_a`, [x - r, y - h, z0], [x + r, y + h, z1], mat, { split: '' });
    m.box(`${n}_b`, [x - h, y - r, z0 + 0.01], [x + h, y + r, z1 - 0.01], mat, { split: '' });
    for (const [k, a] of [['c', 45], ['d', -45]]) {
      m.box(`${n}_${k}`, [x - r, y - h, z0 + (a > 0 ? 0.02 : 0.03)], [x + r, y + h, z1 - (a > 0 ? 0.02 : 0.03)], mat, { split: '', rot: { axis: 'z', angle: a, origin: [x, y, 8] } });
    }
  };
  // A panel section: the sheet from z0 to the wall.
  const panelSheet = (m, z0) => m.box('panel', [0, 0, z0], [16, 16, 16], 'pan', { split: '' });

  // ---------------------------------------------------------------- panel devices
  // Pushbutton (KE type): chrome bezel, green flush button with a lamp in it (lit), legend plate above.
  function pushbutton(lit) {
    const m = mk(TEX + 'panel');
    panelSheet(m, 11.4);
    terminals(m, 'pushbutton', 11.4);
    oct(m, 'bezel', 8, 7.4, 3, 10.9, 11.4, 'bright');
    oct(m, (lit ? 'glow_' : '') + 'button', 8, 7.4, 2.2, 10.2, 10.9, lit ? 'l_g' : 'green');
    m.plate('legend', [5, 11.6, 11.3], [11, 13.2, 11.4], 'pan', 'north', TEX + 'legend', { hide: ['south'] });
    return m;
  }
  // Selector switch: legend disc with the positions; the knob is the partial.
  function selector() {
    const m = mk(TEX + 'panel');
    panelSheet(m, 12.6);
    terminals(m, 'selector_switch', 12.6);
    m.plate('dial', [4.4, 4.4, 12.5], [11.6, 11.6, 12.6], 'pan', 'north', TEX + 'selector_plate', { hide: ['south'] });
    return m;
  }
  function selectorKnob() {
    const m = mk('common/auto_knob');
    oct(m, 'base', 8, 8, 2.4, 11.4, 12.5, 'knob');
    m.box('grip', [7.2, 5, 10], [8.8, 11, 11.4], 'knob', { split: '' });
    m.box('pointer', [7.75, 9.6, 9.9], [8.25, 10.9, 10], 'l_w', { split: '' });
    return m;
  }
  // Key switch: chrome escutcheon with positions engraved; the key (with its bow) is the partial.
  function keySwitch() {
    const m = mk(TEX + 'panel');
    panelSheet(m, 12.6);
    terminals(m, 'key_switch', 12.6);
    oct(m, 'escutcheon', 8, 8.5, 2.8, 12.2, 12.6, 'bright');
    m.plate('legend', [5, 12.2, 12.5], [11, 13.8, 12.6], 'pan', 'north', TEX + 'legend', { hide: ['south'] });
    return m;
  }
  function key() {
    const m = mk('material/brass');
    oct(m, 'cylinder', 8, 8.5, 1.6, 11.4, 12.2, 'bright');
    m.box('blade', [7.8, 7.6, 10.8], [8.2, 9.4, 11.4], 'br', { split: '' });
    m.box('bow', [6.6, 7.4, 9.8], [9.4, 9.6, 10.8], 'br', { split: '' });
    m.box('tag', [7.3, 4.6, 9.9], [8.7, 7.4, 10.3], 'red', { split: '' });
    return m;
  }
  // Indicator lamp: chrome bezel with a domed white lens, legend below.
  function indicator(lit) {
    const m = mk(TEX + 'panel');
    panelSheet(m, 10.9);
    terminals(m, 'indicator_lamp', 10.9);
    oct(m, 'bezel', 8, 8.6, 2.8, 10.4, 10.9, 'bright');
    oct(m, (lit ? 'glow_' : '') + 'lens', 8, 8.6, 2.1, 9.4, 10.4, lit ? 'l_w' : 'l_off');
    m.plate('legend', [5, 4.4, 10.8], [11, 5.8, 10.9], 'pan', 'north', TEX + 'legend', { hide: ['south'] });
    return m;
  }
  // SCRAM button: the red mushroom on a yellow-black hazard surround under a flip guard of clear plastic held
  // open on its hinge at the top, the "AZ" plate.
  function scram() {
    const m = mk(TEX + 'panel');
    panelSheet(m, 13);
    m.box('surround', [2, 2, 12.4], [14, 14, 13], 'haz', { split: '' });
    oct(m, 'collar', 8, 7.6, 3, 11.6, 12.4, 'rubber');
    oct(m, 'stem', 8, 7.6, 1.4, 10.8, 11.6, 'bright');
    oct(m, 'mushroom', 8, 7.6, 3.4, 9.9, 10.8, 'red');
    m.box('hinge', [3, 13.4, 11.6], [13, 14.2, 12.4], 'bright', { split: '' });
    m.box('guard', [3, 14, 6.6], [13, 14.4, 12.2], 'cap', { split: '' });
    m.box('guard_lip', [3, 13.4, 6.4], [13, 14.4, 6.8], 'cap', { split: '' });
    m.plate('legend', [5.6, 2.6, 12.3], [10.4, 4, 12.4], 'pan', 'north', TEX + 'legend', { hide: ['south'] });
    return m;
  }

  // ---------------------------------------------------------------- field and panel instruments
  // Gas detector: yellow Ex housing on a bracket, the screw-on cover with the state lamp (green, amber, red
  // blinking), the cable gland, the sensor head below with its mesh; terminals on the housing front.
  function gasDetector(state) {
    const m = mk(TEX + 'ex_yellow');
    m.box('bracket', [4, 3, 15], [12, 15, 16], 'frame', { split: '' });
    m.box('body', [4.6, 3.6, 8.2], [11.4, 14, 15], 'exy', { split: '' });
    m.box('cover', [4.2, 13.6, 7.8], [11.8, 15, 15], 'exy', { split: '' });
    terminals(m, 'gas_detector', 8.2);
    const col = { none: 'l_g', warn: 'l_a', alarm: 'blink' }[state];
    m.box('glow_status', [7, 14, 7.3], [9, 14.8, 7.8], col, { split: '', hide: ['south'] });
    m.prism('gland', 'x', [6, 11.6], 0.9, 11.4, 12.6, 'br', { split: '', ends: ['east'] });
    oct(m, 'sensor', 8, 2.4, 1.6, 9.6, 13.6, 'exy');
    m.box('sensor_head', [6.2, 1, 9.8], [9.8, 3.6, 13.4], 'exy', { split: '', face: { down: 'mesh' } });
    return m;
  }
  // Pressure gauge (MP-100 type) on a wall plate: black case, chrome bezel, white dial at z 10.9 for the needle
  // drawn at z 10.85 about (8, 8.5), the brass siphon loop below.
  function pressureGauge() {
    const m = mk(TEX + 'pressure_dial');
    m.box('plate', [3, 1, 15], [13, 15, 16], 'frame', { split: '' });
    m.prism('case', 'z', [8, 8.5], 5.2, 11, 15, 'rubber', { split: '' });
    m.ring('bezel', 'z', [8, 8.5], 5.6, 0.8, 10.5, 11, 'bright');
    m.disc('dial', 'z', [8, 8.5], 4.9, 10.9, 11, 'rubber', TEX + 'pressure_dial', 'north');
    m.box('socket', [7.2, 2, 12], [8.8, 3.6, 13.6], 'br', { split: '' });
    m.box('siphon_down', [7.6, 0, 12.4], [8.4, 2, 13.2], 'br', { split: '' });
    m.box('siphon_loop', [6, 0.6, 12.4], [7.6, 1.4, 13.2], 'br', { split: '' });
    return m;
  }
  // Synchroscope (E-327 type): square black ebonite case, the dial, the two sync lamps.
  function synchroscope() {
    const m = mk(TEX + 'synchro_dial');
    m.box('plate', [2, 2, 15], [14, 14, 16], 'frame', { split: '' });
    m.box('case', [2.6, 2.6, 11.4], [13.4, 14.6, 15], 'bak', { split: '' });
    m.box('rim', [2.4, 2.4, 11], [13.6, 13.6, 11.4], 'rubber', { split: '' });
    m.disc('dial', 'z', [8, 8], 5, 10.9, 11, 'rubber', TEX + 'synchro_dial', 'north');
    lamp(m, 'lamp_w', 4, 13.6, 11.4, 'l_off', false, 0.5);
    lamp(m, 'lamp_e', 12, 13.6, 11.4, 'l_off', false, 0.5);
    return m;
  }
  // Energy meter (SAZU type): black bakelite case, the face behind glass, the terminal cover with the lead seal
  // on its wire.
  function energyMeter() {
    const m = mk(TEX + 'meter_face');
    m.box('plate', [3, 1, 15], [13, 15, 16], 'frame', { split: '' });
    m.box('case', [3.6, 3.4, 11.2], [12.4, 14.6, 15], 'bak', { split: '' });
    m.plate('face', [4.4, 5.6, 11], [11.6, 13.8, 11.2], 'bak', 'north', TEX + 'meter_face', { hide: ['south'] });
    m.box('glass_rim', [4.2, 13.8, 10.9], [11.8, 14.2, 11.2], 'rubber', { split: '' });
    m.box('terminal_cover', [4, 1, 11.6], [12, 3.4, 15], 'bak', { split: '' });
    m.box('seal_wire', [7.9, 1.4, 11.5], [8.1, 3, 11.6], 'gal', { split: '' });
    m.box('seal', [7.5, 0.6, 11.2], [8.5, 1.4, 11.8], 'gm', { split: '' });
    return m;
  }
  // Recording gauge: round black case with a hinged glass door; the pen arm in red ink while a chart is fitted.
  function recorder(pen) {
    const m = mk('material/steel');
    m.box('plate', [3, 2, 15.4], [13, 15, 16], 'frame', { split: '' });
    m.prism('case', 'z', [8, 8.4], 5.6, 12, 15.4, 'rubber', { split: '' });
    m.ring('door', 'z', [8, 8.4], 5.8, 1, 11.2, 12, 'bright');
    m.box('latch', [13, 8, 11.4], [13.8, 9, 12], 'bright', { split: '' });
    if (pen) {
      m.box('pen_arm', [8, 8.2, 11.3], [12.6, 8.5, 11.45], 'bright', { split: '', rot: { axis: 'z', angle: 22.5, origin: [12.6, 8.4, 11.4] } });
      m.box('pen', [7.6, 9.7, 11.2], [8.2, 10.3, 11.45], 'red', { split: '' });
    }
    m.box('gland', [7.4, 2, 13], [8.6, 3, 14.2], 'br', { split: '' });
    return m;
  }
  function chartDrum() {
    const m = mk(TEX + 'chart');
    m.disc('chart', 'z', [8, 8.4], 4.8, 11.5, 11.9, 'rubber', TEX + 'chart', 'north');
    m.box('hub', [7.6, 8, 11.3], [8.4, 8.8, 11.5], 'bright', { split: '' });
    return m;
  }
  // Vibration transmitter: steel sensor body on a stud pad, the connector and the armoured cable down.
  function vibration() {
    const m = mk('material/steel');
    m.box('pad', [5, 5, 15], [11, 11, 16], 'frame', { split: '' });
    m.prism('body', 'z', [8, 8], 2.2, 11.2, 15, 'st', { split: '', ends: ['north'] });
    m.ring('flats', 'z', [8, 8], 2.4, 0.4, 14, 15, 'bright');
    m.box('connector', [7.2, 4.6, 12], [8.8, 5.9, 13.6], 'br', { split: '' });
    m.box('cable', [7.5, 0, 12.3], [8.5, 4.6, 13.3], 'rubber', { split: '' });
    return m;
  }
  // Neutron detector: ionisation chamber in a steel thimble, the brass head with the HV and signal connectors,
  // the cables out of the top.
  function neutron() {
    const m = mk('material/steel');
    m.prismY('thimble', [8, 9.8], 2.6, 0, 13, 'st', { ends: ['down'] });
    for (const y of [3, 8]) m.ringY(`band_${y}`, [8, 9.8], 2.8, 0.3, y, y + 0.6, 'gal');
    m.prismY('head', [8, 9.8], 3, 13, 15, 'br', { ends: ['up', 'down'] });
    m.box('conn_hv', [6.2, 15, 9], [7.4, 16, 10.6], 'red', { split: '' });
    m.box('conn_sig', [8.6, 15, 9], [9.8, 16, 10.6], 'bright', { split: '' });
    m.box('cable_hv', [6.5, 16, 9.3], [7.1, 16.5, 15], 'rubber', { split: '' });
    m.box('cable_sig', [8.9, 16, 9.3], [9.5, 16.5, 15], 'rubber', { split: '' });
    m.box('clamp', [5, 9, 12.4], [11, 10, 15], 'gal', { split: '' });
    return m;
  }
  // Document lectern: grey steel foot and post, the sloping shelf with its lip, a name plate; with a document:
  // the blue procedure folder open on the shelf.
  function lectern(doc) {
    const m = mk('plant/light');
    m.box('foot', [4, 0, 4], [12, 1, 12], 'frame', { split: '' });
    m.box('post', [7.2, 1, 7.2], [8.8, 10.6, 8.8], 'light', { split: '' });
    m.box('shelf', [2, 10.4, 3], [14, 11, 12.6], 'light', { split: '', rot: { axis: 'x', angle: -22.5, origin: [8, 10.8, 8] } });
    m.box('lip', [2, 9, 2.6], [14, 10, 3.4], 'light', { split: '', rot: { axis: 'x', angle: -22.5, origin: [8, 10.8, 8] } });
    m.plate('plate', [5.4, 6, 6.9], [10.6, 8.6, 7.2], 'light', 'north', TEX + 'legend', { hide: ['south'] });
    if (doc) m.box('folder', [3, 11, 3.6], [13, 11.5, 12.2], 'light', { split: '', face: { up: { tex: TEX + 'folder', uv: [0, 0, 16, 16] } }, rot: { axis: 'x', angle: -22.5, origin: [8, 10.8, 8] } });
    return m;
  }
  // Reactor controller: console cabinet with the core mimic face (lit), key, bar indicators, the frame.
  function reactorController() {
    const m = mk('plant/structure');
    m.box('body', [0, 0, 1], [16, 16, 16], 'frame', { split: '' });
    m.box('frame', [0, 0, 0.4], [16, 16, 1], 'en', { split: '' });
    m.box('glow_face', [1, 4, 0.2], [15, 15, 0.4], 'frame', { split: '', face: { north: { tex: TEX + 'rc_front', uv: [0, 0, 16, 16] } }, hide: ['south'] });
    m.box('ledge', [0.6, 1, -0.6], [15.4, 3.6, 0.4], 'en', { split: '' });
    m.box('key', [2, 2, -0.9], [3, 3, -0.6], 'br', { split: '' });
    for (const x of [6, 9, 12]) lamp(m, `btn_${x}`, x, 2.3, -0.6, 'l_off', false, 0.55);
    return m;
  }
  // Protection relay cabinet (EPZ-1636 type) 1x2: RAL 7035 with a glazed door frame, three rows of round A1
  // relays behind the glass (their target flags red when tripped), the blinker row (amber picked, red tripped),
  // the test blocks and the key at the bottom.
  function relayCabinet(state) {
    const m = mk('switchgear_cell/enamel');
    m.box('plinth', [0, 0, 0.6], [16, 1, 16], 'rubber', { split: '' });
    m.box('body', [0, 1, 1.4], [16, 32, 16], 'en', { split: 'y' });
    m.box('frame_t', [0.4, 29.6, 0.8], [15.6, 31.4, 1.4], 'en', { split: '' });
    m.box('frame_b', [0.4, 1.4, 0.8], [15.6, 6, 1.4], 'en', { split: '' });
    m.box('frame_w', [0.4, 6, 0.8], [1.6, 29.6, 1.4], 'en', { split: 'y' });
    m.box('frame_e', [14.4, 6, 0.8], [15.6, 29.6, 1.4], 'en', { split: 'y' });
    for (const [r, y] of [[0, 25.4], [1, 19.4], [2, 13.4]]) for (let i = 0; i < 3; i++) {
      const x = 4 + i * 4;
      m.box(`relay_${r}_${i}`, [x - 1.7, y - 1.7, 1.6], [x + 1.7, y + 1.7, 3], 'rubber', { split: '', face: { north: { tex: TEX + (state === 'tripped' && r === 1 && i === 0 ? 'relay_round_flag' : 'relay_round'), uv: [0, 0, 16, 16] } } });
    }
    for (let i = 0; i < 5; i++) {
      const x = 3.6 + i * 2.2, on = (state === 'picked' && i === 1) || (state === 'tripped' && i < 2);
      m.box((on ? 'glow_' : '') + `blinker_${i}`, [x - 0.6, 8.6, 1.2], [x + 0.6, 9.8, 1.6], on ? (state === 'tripped' ? 'l_r' : 'l_a') : 'l_off', { split: '' });
    }
    for (let i = 0; i < 6; i++) m.box(`test_${i}`, [2 + i * 2.1, 2.2, 0.4], [3.4 + i * 2.1, 4.4, 0.8], 'blk', { split: '' });
    m.box('handle', [14, 16, 0.2], [14.6, 20, 0.8], 'rubber', { split: '' });
    return m;
  }
  function lamp(m, n, x, y, z, mat, glow, r) {
    const k = r || 0.6;
    m.box(`${n}_bezel`, [x - k - 0.2, y - k - 0.2, z - 0.15], [x + k + 0.2, y + k + 0.2, z], 'rubber', { split: '' });
    m.box((glow ? 'glow_' : '') + n, [x - k, y - k, z - 0.35], [x + k, y + k, z - 0.15], mat, { split: '', hide: ['south'] });
  }

  const BUILDS = {
    pushbutton: { model: () => pushbutton(false), cat: 'control' }, pushbutton_lit: { model: () => pushbutton(true), cat: 'control' },
    selector_switch: { model: selector, cat: 'control' },
    'selector_switch/knob': { model: selectorKnob, cat: 'control', java: 'selector_switch/partial/knob' },
    key_switch: { model: keySwitch, cat: 'control' }, 'key_switch/key': { model: key, cat: 'control', java: 'key_switch/partial/key' },
    indicator_lamp: { model: () => indicator(true), cat: 'control' }, indicator_lamp_off: { model: () => indicator(false), cat: 'control' },
    scram_button: { model: scram, cat: 'control' },
    gas_detector: { model: () => gasDetector('none'), cat: 'instruments' },
    gas_detector_warn: { model: () => gasDetector('warn'), cat: 'instruments' },
    gas_detector_alarm: { model: () => gasDetector('alarm'), cat: 'instruments' },
    instrument_pressure: { model: pressureGauge, cat: 'instruments' },
    instrument_synchroscope: { model: synchroscope, cat: 'instruments' },
    energy_meter: { model: energyMeter, cat: 'instruments' },
    recording_gauge: { model: () => recorder(true), cat: 'instruments' },
    recording_gauge_empty: { model: () => recorder(false), cat: 'instruments' },
    'recording_gauge/drum': { model: chartDrum, cat: 'instruments', java: 'recording_gauge/partial/drum' },
    instrument_vibration: { model: vibration, cat: 'instruments' },
    neutron_detector: { model: neutron, cat: 'instruments' },
    document_lectern: { model: () => lectern(false), cat: 'control' },
    document_lectern_document: { model: () => lectern(true), cat: 'control' },
    reactor_controller: { model: reactorController, cat: 'control' },
    relay_cabinet: { model: () => relayCabinet('normal'), cat: 'control' },
    relay_cabinet_picked: { model: () => relayCabinet('picked'), cat: 'control' },
    relay_cabinet_tripped: { model: () => relayCabinet('tripped'), cat: 'control' },
  };

  window.PNL = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    async exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        PCART.realize(root, BUILDS[id].model(), id);
        await new Promise((r) => setTimeout(r, 1200));
        out[id] = PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java);
      }
      return out;
    },
  };
})();
