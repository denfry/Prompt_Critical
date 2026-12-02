// A1-A2 automation of 03d, hand-authored for Blockbench (replaces the spec_automation*.py placeholders): the
// plug-in relay (RP-21 type) and the latching relay, the time relay with its setting pointer, the stepping switch
// (ShI-25) with its wipers, the cam controller (KEP-12) with its drum, the process switch in four kinds, the 24 V
// relay power supply, the relay rack with its door, the analog computer modules (summer, integrator,
// differentiator, multiplier, function generator, comparator; tube and transistor tiers), the manual loading
// station, the signal converter, the RTU cabinet and the SIS logic solver cabinet.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/automation/relay_logic.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); RLY.paint('<repo>')
//   await RLY.exportAll('<repo>')
//
// Front to the north. Contracts with the code (pc-mod automation):
//   Wire terminals: TerminalLayout puts each kind's terminals in rows on a plane z in front of the model, from
//     (x0, y0) to (x1, y1) in `cols` columns, mirrored in x (model x = 16 - x). TERM below repeats those numbers;
//     every model draws a screw terminal at each point just behind that plane, so the wires land on screws.
//   time_relay/partial/dial turns about z through (8, 8, 8); stepping_switch/partial/wiper about y through
//     (8, 8, 8); cam_controller/partial/drum about x through (8, 8, 8).
//   relay_rack/partial/door swings about y on the hinge at x 16, z 0 (110 degrees open): the static model shows
//     the open cabinet, the door is the partial.
//   Wall devices keep their hit boxes: relay and latching relay 0.5,1,5.9..15.5,15,16; time relay
//     0.5,1,8..15.5,15,16; process switch 4,0,9.4..12,15.5,16; power supply 0.5,1,8.4..15.5,15,16; manual station
//     0,0,4.5..16,16,16; signal converter 0.5,1,9..15.5,15,16.
(function () {
  const path = require('path');
  const { rng, put, get, mix, writePng } = PCART;
  const TEX = 'automation/';
  const T = {};

  // terminal rows, as in TerminalLayout: [z, x0, y0, x1, y1, cols, count]
  const TERM = {
    relay: [5.8, 2, 3, 14, 13, 4, 8], relay_latching: [5.8, 1.5, 3, 14.5, 13, 5, 10],
    time_relay: [7.9, 2, 2, 14, 6, 4, 8], stepping_switch: [0.9, 2, 2, 14, 13, 5, 15],
    cam_controller: [0.9, 1.5, 1.5, 14.5, 14, 6, 24], process_switch: [9.3, 5, 1.5, 11, 1.5, 3, 3],
    power_supply: [8.3, 4, 3, 12, 3, 2, 2], analog_summer: [-0.6, 2, 2, 14, 2, 5, 5],
    analog_integrator: [-1.6, 2, 2, 14, 4.5, 4, 8], analog_differentiator: [-0.6, 4, 2, 12, 2, 2, 2],
    analog_multiplier: [-1.6, 3, 2, 13, 2, 3, 3], analog_function: [-0.6, 4, 2, 12, 2, 2, 2],
    analog_comparator: [-0.6, 2, 2, 14, 2, 5, 5], manual_station: [4.4, 1.5, 1.5, 14.5, 4, 5, 9],
    signal_converter: [8.9, 4, 3, 12, 3, 2, 2], sis_logic: [0.4, 2, 3, 14, 13, 6, 11],
  };
  function termPoints(k) {
    const [z, x0, y0, x1, y1, cols, n] = TERM[k], rows = Math.ceil(n / cols), out = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      const x = cols === 1 ? (x0 + x1) / 2 : x0 + (x1 - x0) * c / (cols - 1);
      const y = rows === 1 ? y1 : y1 - (y1 - y0) * r / (rows - 1);
      out.push([16 - x, y, z]);
    }
    return out;
  }
  // Screw terminals at the kind's points: a brass screw head just behind the wire plane on a grey clamp body
  // reaching back to `back`.
  function terminals(m, k, back) {
    termPoints(k).forEach(([x, y, z], i) => {
      m.box(`term_${i}`, [x - 0.7, y - 0.7, z + 0.15], [x + 0.7, y + 0.7, back], 'tblk', { split: '' });
      m.box(`screw_${i}`, [x - 0.45, y - 0.45, z + 0.02], [x + 0.45, y + 0.45, z + 0.15], 'br', { split: '' });
    });
  }

  // ---------------------------------------------------------------- textures (4 px per model unit)
  // Relief painting (PCART.relief): each texture is a height field and an albedo lit from the top left and baked in.
  // Tiled materials are 4 * P px and wrap; the UV-mapped faces (relay faces, scales, label, SIS card window) keep the
  // layout of the old 32 px art scaled up, so every part a model points at stays where it was.
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  // f(x, y) on every pixel of a straight segment.
  function seg(x0, y0, x1, y1, f) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) f(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), i / n);
  }
  // Hairline scratches from handling: short, nearly straight, about one direction; cut into H, marked in M.
  function scratches(H, M, r, n, len, ang, depth) {
    for (let i = 0; i < n; i++) {
      const x0 = r() * H.w, y0 = r() * H.h, a = ang + (r() - 0.5) * 0.7, L = len * (0.4 + r() * 0.8);
      seg(x0, y0, x0 + Math.cos(a) * L, y0 + Math.sin(a) * L, (x, y) => { H.add(x, y, -depth); M[wrap(y, H.h) * H.w + wrap(x, H.w)] = 1; });
    }
  }
  // Round pit (d < 0) or boss (d > 0) of radius pr.
  function dimple(H, cx, cy, pr, d) {
    const k = Math.ceil(pr);
    for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x++) { const q = Math.hypot(x, y) / pr; if (q < 1) H.add(cx + x, cy + y, d * (1 - q * q)); }
  }
  // 3x5 letters for printed and engraved legends; f(x, y) for each inked pixel, letters `pitch` columns apart.
  const FONT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['110', '001', '010', '100', '111'],
    '3': ['110', '001', '010', '001', '110'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '110', '001', '110'],
    '6': ['011', '100', '110', '101', '010'], '7': ['111', '001', '010', '010', '010'], '8': ['010', '101', '010', '101', '010'],
    '9': ['010', '101', '011', '001', '110'], '-': ['000', '000', '111', '000', '000'],
    'А': ['010', '101', '111', '101', '101'], 'П': ['111', '101', '101', '101', '101'], 'О': ['010', '101', '101', '101', '010'],
    'З': ['110', '001', '010', '001', '110'],
  };
  function text(s, x, y, sx, sy, pitch, f) {
    for (const ch of s) {
      const g = FONT[ch];
      if (g) g.forEach((row, j) => [...row].forEach((b, i) => {
        if (b === '1') for (let v = 0; v < sy; v++) for (let u = 0; u < sx; u++) f(x + i * sx + u, y + j * sy + v);
      }));
      x += pitch;
    }
  }
  const textW = (s, sx, pitch) => (s.length - 1) * pitch + 3 * sx;

  // Carbolite (phenolic with wood flour) of relay bases and housings: dark brown resin streaked by its flow into the
  // mould, a few light filler grains and air voids, satin gloss, hairline scratches.
  T.bakelite = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(5101);
    const flow = fbm(5102, W, W, [32, 16], [1.4, 0.8]), wave = fbm(5103, W, W, [32, 16], [1, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.6);
    for (let i = 0; i < 2; i++) dimple(H, 6 + r() * 52, 6 + r() * 52, 0.8 + r() * 0.4, -0.5);
    for (let i = 0; i < 2; i++) { const x0 = r() * W, y0 = r() * W, a = 0.45 + (r() - 0.5) * 0.6, L = 14 + r() * 8; seg(x0, y0, x0 + Math.cos(a) * L, y0 + Math.sin(a) * L, (x, y) => { M[wrap(y, W) * W + wrap(x, W)] = 1; }); }
    const mott = fbm(5104, W, W, [32, 16], [1, 0.5]);
    return bake(H, (x, y) => {
      const i = y * W + x, t = 0.5 + mott(x, y) * 0.2 + 0.12 * Math.sin(2 * Math.PI * (x + 2 * y) / W + flow(x, y) * 4);
      let c = mix([50, 33, 24], [66, 44, 31], Math.max(0, Math.min(1, t)));
      if (M[i]) c = mix(c, [104, 78, 58], 0.3);
      return c;
    }, 0.9, { gloss: 0.4 });
  };
  // Black wrinkle paint of the instrument panels: the film shrank into a net of meandering ridges as it cured. Ridge
  // tops rubbed grey where hands and rags go, dust settled in the furrows toward the bottom.
  T.crinkle = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(5111);
    const tone = fbm(5112, W, W, [32], [0.06]), wave = fbm(5113, W, W, [32], [0.8]), tooth = cells(W, W, 1000, 5114), rub = fbm(5115, W, W, [32, 16], [1, 0.5]), dm = fbm(5116, W, W, [32], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.4 + (tooth(x, y).gap < 0.8 ? 0.15 : 0));
    scratches(H, M, r, 2, 18, -0.35, 0.15);
    return bake(H, (x, y) => {
      let c = shade([31, 32, 35], 1 + tone(x, y));
      c = mix(c, [66, 67, 70], smooth(0.1, 0.5, rub(x, y)) * 0.08);
      if (M[y * W + x]) c = mix(c, [86, 88, 90], 0.3);
      const d = smooth(40, 63, y) * 0.1 * (1 + dm(x, y) * 0.3);
      return d > 0 ? mix(c, [92, 86, 76], d) : c;
    }, 0.4, { gloss: 0.15 });
  };
  // Grey polyamide of the terminal clamps: fine spark-eroded mould grain over a soft sink waviness, bright scuffs where
  // a screwdriver slipped off the screws, dust settled at the foot.
  T.tblock = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(5121);
    const wave = fbm(5122, W, W, [32, 16], [0.9, 0.4]), edm = fbm(5123, W, W, [3, 1.5], [0.04, 0.03]), tone = fbm(5124, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.2 + edm(x, y));
    scratches(H, M, r, 4, 8, 1.2, 0.2);
    return bake(H, (x, y) => {
      let c = shade([130, 132, 128], 1 + tone(x, y) * 0.06);
      if (M[y * W + x]) c = mix(c, [168, 170, 166], 0.35);
      const d = smooth(36, 63, y) * 0.12;
      return d > 0 ? mix(c, [150, 140, 122], d) : c;
    }, 0.5, { gloss: 0.1 });
  };
  // Relay cap front: the mechanism seen through the clear cap, the old 32 px layout doubled. On a grey pressboard
  // base: the coil (black bobbin, enamelled copper turns) under its steel yoke, the armature, the nickel-silver
  // contact springs clamped in a pertinax stack with silver contact rivets; picked: armature pulled in, contacts made.
  // The cap tints it all and throws a window reflection down its left edge.
  const relayFace = (picked, latching, set) => () => {
    const W = 64, H = field(W, W), A = new Array(W * W), tone = fbm(5135, W, W, [32, 8], [1, 0.3]);
    const box = (x0, y0, w, h, z, col) => {
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (x >= 0 && y >= 0 && x < W && y < W) { H.set(x, y, z); A[y * W + x] = col; }
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { H.set(x, y, tone(x, y) * 0.3); A[y * W + x] = shade([170, 168, 160], 1 + tone(x, y) * 0.04); }
    const coil = (cx) => {
      box(cx - 10, 28, 20, 28, 2.4, [36, 33, 31]);
      for (let y = 32; y < 52; y++) for (let x = cx - 8; x < cx + 8; x++) {
        const u = (x + 0.5 - cx) / 8.6;
        H.set(x, y, 2.6 + Math.sqrt(Math.max(0, 1 - u * u)) * 1.6);
        const lit = 0.78 + 0.3 * Math.sqrt(Math.max(0, 1 - u * u)) + Math.exp(-(((u + 0.35) / 0.18) ** 2)) * 0.18;
        A[y * W + x] = (y < 34 || y >= 50) ? shade([196, 168, 96], 0.9 + 0.1 * (1 - Math.abs(u))) : shade([168, 98, 54], lit);
      }
      box(cx - 12, 24, 24, 4, 4.2, [98, 100, 102]);
    };
    if (latching) { coil(18); coil(46); } else coil(32);
    const arm = picked || set;
    box(6, arm ? 20 : 16, 52, 4, 5, [120, 120, 116]);
    for (let i = 0; i < 4; i++) {
      const x = 10 + i * 12;
      box(x, 4, 2, arm ? 14 : 10, 6, [204, 206, 206]);
      box(x + 4, 4, 2, 10, 6, [204, 206, 206]);
      box(x, arm ? 16 : 12, 2, 2, 6.6, [216, 200, 156]);
      box(x + 4, 12, 2, 2, 6.6, [216, 200, 156]);
    }
    box(8, 2, 48, 3, 6.4, [86, 60, 42]);
    if (latching) box(28, 56, 8, 6, 3, set ? [196, 44, 34] : [232, 232, 226]);
    const im = bake(H, (x, y) => {
      const c = A[y * W + x];
      return x >= 2 && y >= 2 && H.at(x - 2, y - 2) - H.at(x, y) > 1.2 ? shade(c, 0.7) : c;
    }, 0.9, { gloss: 0.25 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let c = mix(get(im, x, y), [156, 166, 172], 0.14);
      c = mix(c, [222, 228, 232], smooth(9, 1, x) * 0.5 + Math.exp(-(((x - 12 - y * 0.12) / 2.2) ** 2)) * 0.12);
      if (y < 2) c = mix(c, [200, 208, 212], 0.75); else if (y > 61) c = mix(c, [108, 114, 118], 0.75);
      put(im, x, y, c);
    }
    return im;
  };
  T.relay_face = relayFace(false, false);
  T.relay_face_picked = relayFace(true, false);
  T.latch_face = relayFace(false, true, false);
  T.latch_face_set = relayFace(false, true, true);
  // Clear cap side: polycarbonate tinted blue-grey, the blurred shapes of the mechanism behind it, the window
  // reflection as a soft upright band, hairline scratches and thumb smudges from pulling the relay out of its socket.
  T.cap = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(5141);
    const wave = fbm(5142, W, W, [32, 16], [0.5, 0.2]), inside = fbm(5143, W, W, [32, 16], [1, 0.5]), smudge = fbm(5144, W, W, [10], [1]), shp = fbm(5145, W, W, [24, 12], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y));
    scratches(H, M, r, 3, 26, 0.25, 0.05);
    return bake(H, (x, y) => {
      let c = shade([146, 158, 168], 1 + inside(x, y) * 0.14);
      c = mix(c, [96, 106, 118], smooth(0.1, 0.4, shp(x, y)) * 0.1);
      c = mix(c, [220, 226, 230], Math.exp(-(((x - 10) / 2.8) ** 2)) * 0.25 * (1 - y / 90));
      c = mix(c, [142, 148, 152], smooth(0.1, 0.35, smudge(x, y)) * 0.08 * smooth(36, 48, y));
      if (M[y * W + x]) c = mix(c, [196, 204, 208], 0.28);
      return c;
    }, 0.5, { gloss: 0.4 });
  };
  // Time relay scale card: printed off-white card under a black bakelite bezel, ticks every 9 degrees over 270 degrees
  // from the upper left, long ticks numbered 0 to 30, the black cartouche under the hub, slotted screws in the
  // corners of the bezel plate; the bezel lip shades the upper left of the card.
  T.time_scale = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), r = rng(5145), c0 = 31.5, R = 31, tone = fbm(5146, W, W, [32, 8], [1, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x - c0, y - c0), i = y * W + x;
      if (d < R) { H.set(x, y, 0); A[i] = shade(mix([238, 236, 226], [224, 216, 192], smooth(18, 31, d) * 0.5), 1 + tone(x, y) * 0.04); }
      else { H.set(x, y, 1.6 + tone(x, y) * 0.2); A[i] = shade([44, 42, 40], 1 + tone(x, y) * 0.1); }
    }
    const ink = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < W) A[y * W + x] = [26, 26, 26]; };
    for (let k = 0; k <= 30; k++) {
      const a = (-225 + k * 9) * Math.PI / 180, major = k % 5 === 0, L = major ? 8 : 4;
      for (let s = 0; s < L; s += 0.5) {
        const px = c0 + Math.cos(a) * (28 - s), py = c0 - Math.sin(a) * (28 - s);
        ink(Math.round(px), Math.round(py));
        if (major) ink(Math.round(px + Math.sin(a) * 0.8), Math.round(py + Math.cos(a) * 0.8));
      }
      if (k % 10 === 0) {
        const s = String(k), px = c0 + Math.cos(a) * 16.5, py = c0 - Math.sin(a) * 16.5;
        text(s, Math.round(px - textW(s, 1, 4) / 2), Math.round(py - 2.5), 1, 1, 4, ink);
      }
    }
    for (let y = 44; y < 48; y++) for (let x = 26; x < 38; x++) A[y * W + x] = [30, 30, 30];
    for (const [sx, sy] of [[3.5, 3.5], [60.5, 3.5], [3.5, 60.5], [60.5, 60.5]]) {
      const a = r() * Math.PI;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const d = Math.hypot(x, y), px = Math.round(sx - 0.5 + x), py = Math.round(sy - 0.5 + y);
        if (d > 2.7) continue;
        const slot = Math.abs(x * Math.sin(a) - y * Math.cos(a)) < 0.6;
        H.add(px, py, slot ? 0.2 : 1.4 * Math.sqrt(1 - (d / 2.8) ** 2));
        A[py * W + px] = slot ? [52, 50, 48] : [150, 150, 146];
      }
    }
    return bake(H, (x, y) => {
      const c = A[y * W + x];
      return Math.hypot(x - c0, y - c0) < R && Math.hypot(x - 2 - c0, y - 2 - c0) >= R ? shade(c, 0.8) : c;
    }, 0.8, { gloss: 0.15 });
  };
  // Stepping switch contact bank edge-on: brass lamellae every 2 units between sheets of pertinax whose paper layers
  // show as faint lines; the lamellae tarnished brown with bright patches where the wiper rubs, arc soot licking
  // onto the pertinax under some of them.
  T.lamellae = () => {
    const W = 32, H = field(W, W), r = rng(5151), tarn = fbm(5152, W, W, [16, 8], [1, 0.5]), soot = PCART.vnoise(r, W, W, 8);
    const ply = []; for (let y = 0; y < W; y++) ply.push((r() - 0.5) * 0.03);
    const along = fbm(5153, W, W, [16], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = wrap(y, 8); H.set(x, y, p === 2 ? 1.5 : p === 3 ? 1.2 : ply[y]); }
    return bake(H, (x, y) => {
      const p = wrap(y, 8);
      if (p === 2 || p === 3) {
        const c = mix([206, 150, 84], [126, 86, 52], Math.max(0, Math.min(1, 0.5 + tarn(x, y))));
        return p === 3 ? shade(c, 0.82) : c;
      }
      let c = shade([80, 54, 38], 1 + ply[y] + along(x, y) * 0.08);
      if (p === 4) c = shade(c, 1 - smooth(0.4, 0.8, soot(x, y)) * 0.28);
      if (p === 5) c = shade(c, 1 - smooth(0.6, 0.9, soot(x, y)) * 0.15);
      return c;
    }, 0.9, { gloss: 0.35 });
  };
  // Slotted grey PVC wire duct: fingers with slots 4 px every 8 px rounded at the root, the wires inside running along
  // the duct and showing through the slots, faint extrusion lines, one finger snapped off, dust on the lower body.
  T.duct = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), r = rng(5161), ext = PCART.vnoise(rng(5162), 1, W, 2), tone = fbm(5163, W, W, [32, 16], [1, 0.4]);
    const WIRE = [[150, 44, 36], [44, 74, 150], [30, 30, 34], [200, 200, 192], [190, 166, 54]];
    const bands = [[5 + Math.floor(r() * 3), WIRE[Math.floor(r() * 5)]], [11 + Math.floor(r() * 3), WIRE[Math.floor(r() * 5)]]];
    const sag = []; for (let k = 0; k < 8; k++) sag.push(Math.floor(r() * 2));
    const dust = fbm(5164, W, W, [32], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, k = Math.floor(wrap(x - 2, W) / 8), u = wrap(x - 2, 8);
      let open = y < 20 && u < 4 && (y < 17 || Math.abs(u - 1.5) < 2 - (y - 16) * 0.55);
      if (k === 5 && u >= 4 && y < 9) open = true;
      if (!open) {
        H.set(x, y, ext(0, y) * 0.04 + tone(x, y) * 0.2);
        const c = shade([180, 182, 178], 1 + tone(x, y) * 0.05 + (ext(0, y) - 0.5) * 0.012);
        const d = (smooth(30, 63, y) * 0.12 + (y >= 17 && y < 21 ? 0.04 : 0)) * (1 + dust(x, y) * 0.6);
        A[i] = d > 0 ? mix(c, [160, 150, 132], d) : c;
        continue;
      }
      let wire = null;
      for (const [by, col] of bands) { const t = y - by - sag[k]; if (t >= 0 && t < 3) wire = [t, col]; }
      if (wire) { H.set(x, y, -2.2 + Math.sin(Math.PI * (wire[0] + 0.5) / 3) * 0.7); A[i] = shade(wire[1], 0.7); }
      else { H.set(x, y, -2); A[i] = [46, 46, 48]; }
    }
    return bake(H, (x, y) => A[y * W + x], 0.7, { gloss: 0.1 });
  };
  // Harness of PVC-insulated wires laid side by side, swaying a little along the bundle, laced every half block with
  // waxed linen cord.
  T.harness = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), r = rng(5171);
    const PAL = [[206, 204, 194], [44, 44, 48], [160, 62, 52], [60, 88, 150]];
    const wires = [];
    for (let k = 0; k < 32; k++) { const q = r(); wires.push(q < 0.65 ? PAL[0] : q < 0.85 ? PAL[1] : q < 0.93 ? PAL[2] : PAL[3]); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const u = (x + Math.sin(2 * Math.PI * 2 * y / W + 1.3) * 0.5 + W) % W, k = Math.floor(u / 2) % 32, t = u - 2 * Math.floor(u / 2);
      H.set(x, y, Math.sqrt(Math.max(0, 1 - (t - 1) ** 2)) * 1.1);
      A[i] = shade(wires[k], t < 1 ? 1.06 : 0.9);
    }
    for (const sy of [4, 20, 36, 52]) for (let j = 0; j < 4; j++) {
      const x = 8 + ((sy * 7) % 24) + j * 2, y = sy + j;
      for (const dx of [0, 1]) { H.add(x + dx, y, 0.5); A[wrap(y, W) * W + wrap(x + dx, W)] = [190, 176, 142]; }
    }
    return bake(H, (x, y) => A[y * W + x], 0.9, { gloss: 0.35 });
  };
  // Galvanised mounting plate, perforated: hot-dip zinc in spangles (each crystal a facet catching the light its own
  // way, feathered dendrites, fine grain boundaries), oblong punched slots on a staggered pitch with the dark cabinet
  // behind and the edges pressed in by the punch, white rust blooming in a few spots.
  T.plate = () => {
    const W = 64, H = field(W, W), r = rng(5181), sp = cells(W, W, 180, 5182), bloom = fbm(5184, W, W, [12], [1]), fl = fbm(5183, W, W, [4, 2], [0.5, 0.3]);
    const SLOTS = []; for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) SLOTS.push([8 + 16 * i + (j % 2 ? 8 : 0), 4 + 8 * j]);
    const D = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let b = 99;
      for (const [hx, hy] of SLOTS) {
        let dx = Math.abs(x + 0.5 - hx), dy = Math.abs(y + 0.5 - hy);
        if (dx > 32) dx = 64 - dx; if (dy > 32) dy = 64 - dy;
        b = Math.min(b, Math.hypot(Math.max(0, dx - 2), dy));
      }
      const p = sp(x, y), i = y * W + x;
      D[i] = b;
      let h = fl(x, y) * 0.12;
      if (b < 1.6) h = -3; else if (b < 2.6) h -= (2.6 - b) * 0.5;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const i = y * W + x, p = sp(x, y);
      if (D[i] < 1.6) return [52, 54, 52];
      let c = shade([186, 189, 186], 0.97 + p.site.v * 0.06);
      const b = bloom(x, y) + 0.5, near = smooth(5, 2.6, D[i]), low = smooth(20, 63, y);
      c = mix(c, [206, 206, 198], smooth(0.6, 0.85, b) * 0.15 * Math.max(near, low));
      return c;
    }, 0.8, { gloss: 0.2 });
  };
  // SIS cabinet stripe: red and yellow diagonals sprayed over grey primer on the steel through masking tape (edges a
  // touch ragged), paint chipped by knocks down to primer and rusty steel, rust run down from the chips, grime below.
  T.sis_stripe = () => {
    const W = 64, H = field(W, W), r = rng(5185), peel = fbm(5186, W, W, [6, 3], [0.5, 0.3]), edge = fbm(5187, W, W, [8, 4], [1, 0.5]), fade = fbm(5188, W, W, [32], [1]);
    const chips = []; for (let i = 0; i < 2; i++) chips.push({ x: r() * W, y: 40 + r() * 20, rad: i ? 1.0 : 1.6, ph: 0, run: 3 + r() * 2, flat: 1.6 + r() * 0.8 });
    const rel = (c, x, y) => { let dx = x + 0.5 - c.x, dy = y + 0.5 - c.y; if (dx > 32) dx -= 64; if (dx < -32) dx += 64; if (dy > 32) dy -= 64; if (dy < -32) dy += 64; return [dx, dy]; };
    const chipAt = (x, y) => {
      for (const c of chips) { const [dx0, dy] = rel(c, x, y), d = Math.hypot(dx0 / c.flat, dy), rr = c.rad * 1.4; if (d < rr) return c.rad > 1.2 && d < rr * 0.5 ? 2 : 1; }
      return 0;
    };
    const runAt = (x, y) => {
      for (const c of chips) { const [dx, dy] = rel(c, x, y); if (dy > c.rad * 0.5 && dy < c.run && Math.abs(dx + Math.sin(dy * 0.5) * 0.4) < (1 - dy / c.run) + 0.3) return 1 - dy / c.run; }
      return 0;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.4 - (chipAt(x, y) ? 0.5 : 0));
    return bake(H, (x, y) => {
      const ch = chipAt(x, y);
      if (ch === 2) return [112, 78, 54];
      if (ch === 1) return chipAt(x, y - 1) === 0 ? [96, 92, 86] : [140, 136, 128];
      const sum = wrap(x + y + 1, W), band = Math.floor(sum / 16) % 2 === 1, f = sum % 16, cov = Math.max(0, Math.min(1, Math.min(f, 16 - f) / 1.414 + 0.5));
      const own = band ? [214, 172, 44] : [170, 42, 34], oth = band ? [170, 42, 34] : [214, 172, 44];
      let c = shade(mix(oth, own, cov), 1 + fade(x, y) * 0.06);
      const run = runAt(x, y);
      if (run > 0) c = mix(c, [128, 72, 40], run * 0.6);
      return mix(c, [96, 86, 72], smooth(36, 63, y) * 0.08);
    }, 0.6, { gloss: 0.15 });
  };
  // SIS logic solver window: eight I/O cards in the rack behind the glass (old layout doubled), anodised fronts with a
  // white label, captive screws and an ejector lever each, status LEDs lit green or amber with a halo on the front,
  // the room reflected faintly in the glass.
  T.sis_modules = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), E = new Array(W * W), r = rng(5191), brush = PCART.vnoise(rng(5192), 2, W, 3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { H.set(x, y, -2); A[y * W + x] = shade([44, 48, 52], wrap(x, 8) === 1 ? 0.85 : 1); }
    const box = (x0, y0, w, h, z, col) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { H.set(x, y, z); A[y * W + x] = typeof col === 'function' ? col(x, y) : col; } };
    for (let i = 0; i < 8; i++) {
      const x = 2 + i * 8;
      box(x, 4, 6, 56, 1.5, (px, py) => shade([72, 78, 84], 1 + (brush(px, py) - 0.5) * 0.1 + (px === x ? 0.12 : 0)));
      box(x, 4, 6, 6, 1.8, [198, 200, 194]);
      for (const [ly, w] of [[6, 4], [8, 3]]) for (let k = 0; k < w; k++) A[ly * W + x + 1 + k] = [70, 70, 72];
      for (const sy of [11, 52]) { H.add(x + 2, sy, 0.6); H.add(x + 3, sy, 0.6); A[sy * W + x + 2] = [176, 178, 180]; A[sy * W + x + 3] = [120, 122, 124]; }
      box(x + 1, 55, 4, 4, 2.4, [50, 52, 56]);
      for (let k = 0; k < 4; k++) {
        const ly = 16 + 6 * k, col = r() < 0.8 ? [100, 240, 116] : [248, 180, 56];
        for (let v = -1; v <= 2; v++) for (let u = -1; u <= 2; u++) { const px = x + 2 + u, py = ly + v; A[py * W + px] = mix(A[py * W + px], col, 0.22); }
        for (let v = 0; v < 2; v++) for (let u = 0; u < 2; u++) E[(ly + v) * W + x + 2 + u] = u + v === 0 ? mix(col, [255, 255, 255], 0.4) : col;
      }
    }
    const im = bake(H, (x, y) => A[y * W + x], 0.8, { gloss: 0.2, emit: (x, y) => E[y * W + x] });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const g = Math.exp(-(((x + y * 0.5 - 30) / 7) ** 2)) * 0.1 + Math.exp(-(((x + y * 0.5 - 44) / 2) ** 2)) * 0.06;
      if (!E[y * W + x]) put(im, x, y, mix(get(im, x, y), [196, 204, 212], g));
    }
    return im;
  };
  // Engraved traffolyte label: white laminate on a black core, the letters routed through to the black, a black
  // hairline where the edge was cut, yellowing and grime toward the bottom edge.
  T.label = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), tone = fbm(5202, W, W, [32, 8], [1, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, 63 - x, 63 - y), i = y * W + x;
      H.set(x, y, e < 1 ? 0.4 : 1.2);
      A[i] = e < 1 ? [62, 62, 60] : shade(mix([234, 232, 224], [218, 210, 188], smooth(36, 63, y) * 0.5), 1 + tone(x, y) * 0.03);
    }
    text('ПОЗ 12-А1', 10, 28, 1, 2, 5, (x, y) => { H.set(x, y, 0.2); A[y * W + x] = [36, 36, 36]; });
    return bake(H, (x, y) => A[y * W + x], 0.8, { gloss: 0.1 });
  };
  // Process switch setpoint window: printed white scale strip (ticks of the old layout, numbered under the long ones),
  // the red setpoint needle standing off the scale with its shadow, the dark adjusting slot below, glass reflection.
  T.ps_scale = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), tone = fbm(5206, W, W, [32, 8], [1, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { H.set(x, y, 0); A[y * W + x] = shade(mix([238, 236, 226], [226, 220, 200], y / 80), 1 + tone(x, y) * 0.03); }
    const ink = (x, y) => { A[y * W + x] = [24, 24, 24]; };
    for (let t = 1; t < 16; t += 2) {
      const cx = t * 4 + 1, len = t % 4 === 1 ? 16 : 8;
      for (let y = 8; y < 8 + len; y++) { ink(cx, y); ink(cx + 1, y); }
      if (t % 4 === 1) text(String((t - 1) / 2), cx - 1, 27, 1, 1, 4, ink);
    }
    for (let y = 44; y < 52; y++) for (let x = 8; x < 56; x++) { H.set(x, y, y === 44 || y === 51 || x === 8 || x === 55 ? -0.8 : -1.6); A[y * W + x] = [58, 58, 58]; }
    for (let y = 4; y < 52; y++) for (const x of [29, 30]) { H.set(x, y, 2.2); A[y * W + x] = x === 29 ? [214, 52, 40] : [176, 34, 28]; }
    const im = bake(H, (x, y) => {
      const c = A[y * W + x];
      return (x === 31 || x === 32) && y > 5 && y < 54 && H.at(x, y) < 1 ? shade(c, 0.72) : c;
    }, 0.8, { gloss: 0.15 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) put(im, x, y, mix(get(im, x, y), [250, 252, 255], Math.exp(-(((x * 0.8 + y - 26) / 5) ** 2)) * 0.14));
    return im;
  };
  // Valve heaters seen from above through the slotted cover of the tube-tier modules: four glass envelopes with dark
  // anode plates, the cathodes glowing orange through the anode slit and at its ends, silver getter flash on the
  // domes, warm light spilled on the chassis floor; the cover slats every 8 px catch the room light on their edges.
  T.tubes = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), E = new Array(W * W), fl = fbm(5212, W, W, [8, 4], [1, 0.5]);
    const TX = [7, 23, 39, 55];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, s = wrap(x, 8);
      if (s < 3) { H.set(x, y, 3 + (s === 1 ? 0.35 : 0)); A[i] = shade([64, 66, 68], 1 + fl(x, y) * 0.05); continue; }
      let best = 99, cx = 0;
      for (const t of TX) { const d = Math.abs(x + 0.5 - t); if (d < best) { best = d; cx = t; } }
      const u = (x + 0.5 - cx) / 5;
      H.set(x, y, -2);
      if (Math.abs(u) < 1 && y >= 8 && y < 56) {
        const g = Math.sqrt(1 - u * u);
        let c = null;
        if (y < 12) c = mix([70, 70, 76], [176, 178, 186], g * 0.7);
        else if (y >= 52) c = [44, 38, 32];
        else if (y >= 16 && y < 46) {
          if (Math.abs(u) < 0.18) E[i] = mix([255, 170, 70], [255, 120, 40], Math.abs(y - 31) / 16);
          c = Math.abs(u) < 0.75 ? shade([80, 74, 68], 0.7 + g * 0.4) : [70, 44, 30];
        } else {
          const end = y < 16 ? smooth(11, 16, y) : smooth(52, 46, y);
          E[i] = mix([150, 64, 22], [255, 156, 60], end * g);
        }
        if (!E[i]) A[i] = c;
        if (Math.abs(u + 0.55) < 0.12) { if (E[i]) E[i] = mix(E[i], [255, 236, 200], 0.4); else A[i] = mix(A[i], [230, 230, 236], 0.5); }
        H.set(x, y, -1 + g);
        continue;
      }
      A[i] = mix([34, 32, 30], [120, 60, 26], Math.exp(-(Math.abs(u) - 1) * 1.4) * (y > 6 && y < 58 ? 0.55 : 0.2));
    }
    return bake(H, (x, y) => A[y * W + x], 0.6, { gloss: 0.2, emit: (x, y) => E[y * W + x] });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    bak: { tex: TEX + 'bakelite', P: 16 }, blk: { tex: TEX + 'crinkle', P: 16 }, tblk: { tex: TEX + 'tblock', P: 16 },
    cap: { tex: TEX + 'cap', P: 16 }, lam: { tex: TEX + 'lamellae', P: 8 }, duct: { tex: TEX + 'duct', P: 16 },
    harn: { tex: TEX + 'harness', P: 16 }, mplate: { tex: TEX + 'plate', P: 16 }, sis: { tex: TEX + 'sis_stripe', P: 16 },
    tubes: { tex: TEX + 'tubes', P: 16 },
    en: { tex: 'switchgear_cell/enamel', P: 16 }, gal: { tex: 'disconnector/galvanised', P: 16 }, cu: { tex: 'disconnector/copper', P: 16 },
    tx: { tex: 'distribution_transformer/enamel', P: 16 },
    louv: { tex: 'grid_lines/louvre', P: 16 }, knob: { tex: 'common/auto_knob', P: 16 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_r: { tex: 'grid_lines/lamp_red', P: 16 }, l_a: { tex: 'grid_lines/lamp_amber', P: 16 },
    l_w: { tex: 'grid_lines/lamp_white', P: 16 }, l_off: { tex: 'grid_lines/lamp_off', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }
  function lamp(m, n, x, y, z, mat, glow, r) {
    const k = r || 0.6;
    m.box(`${n}_bezel`, [x - k - 0.2, y - k - 0.2, z - 0.15], [x + k + 0.2, y + k + 0.2, z], 'rubber', { split: '' });
    m.box((glow ? 'glow_' : '') + n, [x - k, y - k, z - 0.35], [x + k, y + k, z - 0.15], mat, { split: '', hide: ['south'] });
  }
  function knob(m, n, x, y, z, r) {
    const k = r || 0.8;
    m.box(n, [x - k, y - k, z - 1], [x + k, y + k, z], 'knob', { split: '' });
    m.box(`${n}_b`, [x - k, y - k, z - 0.99], [x + k, y + k, z - 0.01], 'knob', { split: '', rot: { axis: 'z', angle: 45, origin: [x, y, z] } });
    m.box(`${n}_mark`, [x - 0.12, y, z - 1.05], [x + 0.12, y + k, z - 1], 'l_w', { split: '' });
  }
  function dinRail(m, y, z0) { m.box('din_rail', [0.4, y - 1, z0], [15.6, y + 1, 16], 'gal', { split: '' }); }

  // ---------------------------------------------------------------- relays
  // Plug-in relay on its socket on a DIN rail: bakelite socket with the screw terminals top and bottom, the clear
  // cap over the coil and contacts, the lamp in the cap lit while the coil is energised.
  function relay(picked) {
    const m = mk(TEX + 'bakelite');
    dinRail(m, 8, 15.2);
    m.box('socket', [1, 1, 6.4], [15, 15, 15.2], 'bak', { split: '' });
    terminals(m, 'relay', 6.4);
    m.box('cap', [3.4, 4.8, 2.6], [12.6, 11.2, 6.4], 'cap', { split: '', face: { north: { tex: TEX + (picked ? 'relay_face_picked' : 'relay_face'), uv: [0, 0, 16, 16] } } });
    m.box('cap_top', [3.6, 11.2, 2.8], [12.4, 11.5, 6.2], 'cap', { split: '' });
    m.box((picked ? 'glow_' : '') + 'coil_lamp', [10.6, 9.6, 2.4], [11.8, 10.8, 2.6], picked ? 'l_a' : 'l_off', { split: '', hide: ['south'] });
    m.plate('label', [4, 11.5, 3.2], [9, 11.6, 5.8], 'cap', 'up', TEX + 'label', { hide: ['down'] });
    return m;
  }
  // Latching relay: wider cap with two coils, a flag red when set.
  function latching(set) {
    const m = mk(TEX + 'bakelite');
    dinRail(m, 8, 15.2);
    m.box('socket', [0.6, 1, 6.4], [15.4, 15, 15.2], 'bak', { split: '' });
    terminals(m, 'relay_latching', 6.4);
    m.box('cap', [2.2, 4.8, 2.6], [13.8, 11.2, 6.4], 'cap', { split: '', face: { north: { tex: TEX + (set ? 'latch_face_set' : 'latch_face'), uv: [0, 0, 16, 16] } } });
    m.box('flag', [7.2, 11.2, 3.4], [8.8, 12.2, 3.8], set ? 'red' : 'light', { split: '' });
    return m;
  }
  // Time relay: bakelite body on a DIN rail, the white scale round the pointer (the pointer is the partial),
  // the setting knob, run (green) and done (red) lamps, screw terminals below the scale.
  function timeRelay(state) {
    const m = mk(TEX + 'bakelite');
    dinRail(m, 8, 15);
    m.box('body', [1.4, 0.6, 9], [14.6, 15.2, 15], 'bak', { split: '' });
    m.box('bezel', [4.6, 4.6, 8.7], [11.4, 11.4, 9], 'rubber', { split: '' });
    m.plate('scale', [5, 5, 8.6], [11, 11, 8.7], 'rubber', 'north', TEX + 'time_scale', { hide: ['south'] });
    knob(m, 'set_knob', 8, 13.2, 9, 0.9);
    lamp(m, 'lamp_run', 3.4, 13.2, 9, state === 'running' ? 'l_g' : 'l_off', state === 'running', 0.55);
    lamp(m, 'lamp_done', 12.6, 13.2, 9, state === 'done' ? 'l_r' : 'l_off', state === 'done', 0.55);
    terminals(m, 'time_relay', 9);
    return m;
  }
  function timeDial() {
    const m = mk('material/paint_red');
    m.box('needle', [7.82, 8, 8.4], [8.18, 10.7, 8.55], 'red', { split: '' });
    m.box('tail', [7.85, 7.1, 8.4], [8.15, 8, 8.55], 'red', { split: '' });
    m.box('hub', [7.5, 7.5, 8.3], [8.5, 8.5, 8.6], 'rubber', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- stepping switch and cam controller
  // Stepping switch: bakelite terminal board across the front, brass frame open at the sides and top, three
  // half-ring contact banks of lamellae round the wiper shaft at the back, the stepping magnet (black coil),
  // armature and pawl at the front left.
  function stepper() {
    const m = mk(TEX + 'bakelite');
    m.box('base', [1, 0, 1], [15, 1.2, 15], 'br', { split: '' });
    m.box('board', [1, 1.2, 1], [15, 15, 1.9], 'bak', { split: '' });
    terminals(m, 'stepping_switch', 1);
    for (const x of [1, 14]) for (const z of [1.9, 14]) m.box(`post_${x}_${z}`, [x, 1.2, z], [x + 1, 14, z + 1], 'br', { split: '' });
    for (const x of [1, 14]) m.box(`top_rail_${x}`, [x, 13, 1.9], [x + 1, 14, 15], 'br', { split: '' });
    m.box('bridge', [2, 13, 7.2], [14, 14, 8.8], 'br', { split: '' });
    [3.6, 7.1, 10.6].forEach((y, b) => {
      for (const a of [180, 202.5, 225, 247.5, 270, 292.5, 315, 337.5, 360]) m.postY(`bank_${b}_${a}`, [8, 8], 5.6, a, 2.2, y - 0.7, y + 0.7, 'lam', { split: '' });
    });
    m.prismY('magnet', [4.4, 4.4], 1.6, 1.2, 6.4, 'rubber', { ends: ['up'] });
    m.box('yoke', [2.4, 6.4, 3], [6.4, 7, 5.8], 'st', { split: '' });
    m.box('armature', [5.2, 6.6, 3.6], [9.2, 7.1, 5.2], 'st', { split: '' });
    m.box('pawl', [8.6, 2.4, 4.6], [9.2, 6.8, 5.2], 'st', { split: '' });
    return m;
  }
  function wiper() {
    const m = mk('disconnector/copper');
    m.prismY('shaft', [8, 8], 0.55, 1.2, 13, 'bright');
    m.prismY('ratchet', [8, 8], 2.2, 1.6, 2.4, 'br', { ends: ['up', 'down'] });
    for (const y of [3.6, 7.1, 10.6]) {
      m.box(`arm_${y}`, [8, y - 0.2, 7.7], [13.4, y + 0.2, 8.3], 'cu', { split: '' });
      m.box(`brush_${y}`, [13.2, y - 0.5, 7.6], [13.9, y + 0.5, 8.4], 'cu', { split: '' });
      m.box(`hub_${y}`, [7, y - 0.4, 7], [9, y + 0.4, 9], 'bak', { split: '' });
    }
    return m;
  }
  // Cam controller: terminal board across the front, cast-iron base and cheeks with bearings, the contact bar
  // over the drum with twelve copper fingers, the harness from the fingers to the board. The drum is open to
  // view from the top.
  function camController() {
    const m = mk('material/cast_iron');
    m.box('board', [0.4, 0.4, 1], [15.6, 15.6, 1.9], 'bak', { split: '' });
    terminals(m, 'cam_controller', 1);
    m.box('base', [0, 0, 1.9], [16, 1.8, 15.4], 'ci', { split: '' });
    for (const x of [0, 14.8]) {
      m.box(`cheek_${x}`, [x, 1.8, 2.4], [x + 1.2, 13.4, 14.4], 'ci', { split: '' });
      m.prism(`boss_${x}`, 'x', [8, 8], 2, x < 1 ? -0.4 : 16, x < 1 ? 0 : 16.4, 'ci', { split: '', ends: [x < 1 ? 'west' : 'east'] });
    }
    m.box('contact_bar', [1.2, 13, 10.6], [14.8, 14.4, 13.4], 'bak', { split: '' });
    for (let i = 0; i < 12; i++) {
      const x = 2.15 + i;
      m.box(`finger_${i}`, [x - 0.2, 10.5, 10.6], [x + 0.2, 13, 11], 'cu', { split: '' });
    }
    m.box('harness', [1.4, 13.4, 1.9], [3, 14.2, 10.6], 'harn', { split: '' });
    m.box('back_plate', [1.2, 1.8, 14.4], [14.8, 5.6, 15.4], 'ci', { split: '' });
    return m;
  }
  // Drum partial: shaft and twelve brass cam discs with their lobes set at different angles (the program).
  function camDrum() {
    const m = mk('material/brass');
    m.prism('shaft', 'x', [8, 8], 0.7, -0.4, 16.4, 'bright', { split: '', ends: ['east', 'west'] });
    // lobe direction (+y, -y, +z, -z) and turn about x (the program, as seen on the drum)
    const lobes = [['y', 0], ['z', 22.5], ['-y', -22.5], ['-z', 0], ['y', 45], ['-z', -22.5],
      ['-y', 22.5], ['z', 0], ['y', -22.5], ['-y', 45], ['z', -45], ['-z', 22.5]];
    for (let i = 0; i < 12; i++) {
      const x = 1.75 + i, [d, ang] = lobes[i];
      m.box(`cam_${i}_a`, [x, 5.6, 5.6], [x + 0.8, 10.4, 10.4], 'br', { split: '' });
      m.box(`cam_${i}_b`, [x + 0.01, 5.6, 5.6], [x + 0.79, 10.4, 10.4], 'br', { split: '', rot: { axis: 'x', angle: 45, origin: [8, 8, 8] } });
      const f = [x + 0.05, 7.3, 7.3], t = [x + 0.75, 8.7, 8.7];
      if (d === 'y') { f[1] = 10; t[1] = 11.4; } else if (d === '-y') { f[1] = 4.6; t[1] = 6; }
      else if (d === 'z') { f[2] = 10; t[2] = 11.4; } else { f[2] = 4.6; t[2] = 6; }
      m.box(`lobe_${i}`, f, t, 'br', { split: '', rot: ang ? { axis: 'x', angle: ang, origin: [8, 8, 8] } : undefined });
    }
    return m;
  }

  // ---------------------------------------------------------------- process switch and power supply
  // Process switch (DEM-102 type): grey case on a wall plate with the setpoint window and the trip lamp, the
  // terminal box below with its three screws; the sensing element by kind: pressure (brass union and impulse
  // line), temperature (copper capillary to a bulb), level (float chamber on the side), flow (paddle in a tee).
  function processSwitch(kind, tripped) {
    const m = mk('switchgear_cell/enamel');
    m.box('plate', [4.4, 1, 15], [11.6, 15, 16], 'gal', { split: '' });
    m.box('case', [4.6, 4.2, 9.8], [11.4, 14.6, 15], 'en', { split: '' });
    m.box('cover', [4.4, 14.6, 9.6], [11.6, 15.4, 15], 'en', { split: '' });
    m.plate('window', [5.6, 9.6, 9.65], [10.4, 13.6, 9.8], 'en', 'north', TEX + 'ps_scale', { hide: ['south'] });
    lamp(m, 'lamp_trip', 8, 7.2, 9.8, tripped ? 'l_r' : 'l_off', tripped, 0.6);
    m.box('adjust', [7.4, 15.4, 11.8], [8.6, 16, 13], 'br', { split: '' });
    m.box('tbox', [4.6, 0.2, 9.6], [11.4, 4.2, 14.6], 'en', { split: '' });
    terminals(m, 'process_switch', 9.6);
    m.prismY('gland', [8, 12.4], 0.8, -0.4, 0.2, 'rubber', { ends: ['down'] });
    if (kind === 'pressure') {
      m.box('union', [11.4, 10.6, 11.6], [12.8, 12, 13], 'br', { split: '' });
      m.box('impulse', [12.8, 0, 11.9], [13.4, 11.4, 12.5], 'cu', { split: '' });
    } else if (kind === 'temperature') {
      for (let k = 0; k < 4; k++) m.box(`capillary_${k}`, [11.4, 5 + k * 1.6, 12], [13.6, 5.4 + k * 1.6, 12.4], 'cu', { split: '' });
      m.box('capillary_down', [13.2, -2, 12], [13.6, 10.2, 12.4], 'cu', { split: '' });
      m.box('bulb', [12.8, -4, 11.6], [14, -2, 12.8], 'cu', { split: '' });
    } else if (kind === 'level') {
      m.box('chamber', [12, -3, 10.6], [15, 13, 14.4], 'st', { split: 'y' });
      m.box('chamber_top', [11.8, 13, 10.4], [15.2, 13.8, 14.6], 'ci', { split: '' });
      for (const y of [-1, 11]) m.box(`chamber_nozzle_${y}`, [13, y, 14.4], [14, y + 1, 16], 'st', { split: '' });
      m.box('lever', [11.4, 8.6, 12], [12, 9.2, 13], 'st', { split: '' });
    } else {
      m.box('stem', [7.4, -1, 11.6], [8.6, 0.2, 12.8], 'br', { split: '' });
      m.prism('tee', 'x', [-2.6, 12.2], 1.6, 3, 13, 'p_water', { split: '', ends: ['east', 'west'] });
      for (const x of [3, 12.4]) m.box(`flange_${x}`, [x, -4.4, 10.4], [x + 0.6, -0.8, 14], 'st', { split: '' });
    }
    return m;
  }
  // 24 V relay power supply: grey box on a DIN rail with ventilation slots, the "SET'" lamp (green when fed)
  // and the overload lamp (red), the two output terminals below.
  function powerSupply(state) {
    const m = mk('switchgear_cell/enamel');
    dinRail(m, 8, 15.4);
    m.box('body', [1, 1.2, 8.6], [15, 14.8, 15.4], 'en', { split: '', face: { north: 'louv' } });
    m.box('front', [2, 6, 8.4], [14, 14, 8.6], 'en', { split: '' });
    m.plate('label', [3, 11.6, 8.3], [9, 13.4, 8.4], 'en', 'north', TEX + 'label', { hide: ['south'] });
    lamp(m, 'lamp_mains', 11, 12.4, 8.4, state !== 'off' ? 'l_g' : 'l_off', state !== 'off', 0.55);
    lamp(m, 'lamp_overload', 11, 9.2, 8.4, state === 'overload' ? 'l_r' : 'l_off', state === 'overload', 0.55);
    m.box('pot', [4, 7, 8], [5.4, 8.4, 8.4], 'br', { split: '' });
    m.box('tstrip', [2, 1.6, 8.4], [14, 4.4, 8.6], 'tblk', { split: '' });
    terminals(m, 'power_supply', 8.4);
    return m;
  }

  // ---------------------------------------------------------------- relay rack
  // Open relay cabinet (ShchAP type) 1x2: the frame, the perforated mounting plate with three rows of plug-in
  // relays on DIN rails, wire ducts between the rows, terminal rows and the harness to the bottom gland plate.
  function rack() {
    const m = mk('switchgear_cell/enamel');
    m.box('plinth', [0, 0, 1], [16, 1, 16], 'rubber', { split: '' });
    m.box('side_w', [0, 1, 1], [1, 31.4, 16], 'en', { split: 'y' });
    m.box('side_e', [15, 1, 1], [16, 31.4, 16], 'en', { split: 'y' });
    m.box('roof', [0, 31.4, 1], [16, 32, 16], 'en', { split: '' });
    m.box('floor', [1, 1, 1], [15, 1.6, 16], 'en', { split: '' });
    m.box('back', [1, 1.6, 15], [15, 31.4, 16], 'en', { split: 'y' });
    m.box('frame_lip', [1, 30.6, 1], [15, 31.4, 2], 'en', { split: '' });
    m.box('mplate', [1.6, 2.4, 13.6], [14.4, 30.4, 14.2], 'mplate', { split: 'y' });
    for (const [r, y] of [[0, 25], [1, 18.4], [2, 11.8]]) {
      m.box(`rail_${r}`, [2, y - 0.8, 13], [14, y + 0.8, 13.6], 'gal', { split: '' });
      for (let i = 0; i < 4; i++) {
        const x = 2.6 + i * 2.8;
        m.box(`relay_${r}_${i}_base`, [x, y - 2.2, 11], [x + 2.4, y + 2.2, 13], 'bak', { split: '' });
        m.box(`relay_${r}_${i}_cap`, [x + 0.2, y - 1.4, 9.4], [x + 2.2, y + 1.4, 11], 'cap', { split: '' });
      }
      m.box(`duct_${r}`, [2, y - 4.8, 11.2], [14, y - 3, 13.6], 'duct', { split: '' });
    }
    m.box('duct_v', [12.6, 4.6, 11.2], [14, 28, 13.6], 'duct', { split: 'y' });
    m.box('tstrip', [2, 4.4, 11.6], [12, 6.6, 13.6], 'tblk', { split: '' });
    for (let i = 0; i < 9; i++) m.box(`tscrew_${i}`, [2.4 + i * 1.08, 5.1, 11.5], [3.0 + i * 1.08, 5.7, 11.6], 'br', { split: '' });
    m.box('harness', [6, 1.6, 12], [9, 4.4, 13.4], 'harn', { split: '' });
    m.box('gland_plate', [1, 1.6, 2], [15, 2.2, 15], 'ci', { split: '' });
    for (const y of [3, 29.6]) m.box(`hinge_${y}`, [15.4, y, 0.4], [16, y + 1.6, 1.2], 'st', { split: '' });
    return m;
  }
  // Door partial: louvres top and bottom, a wiring diagram pocket, the handle and lock at the free (west) edge,
  // the label plate, the warning plate.
  function rackDoor() {
    const m = mk('switchgear_cell/enamel');
    m.box('door', [0.2, 1.5, 0], [15.8, 31, 1], 'en', { split: 'y' });
    m.box('louvre_hi', [3, 26, -0.05], [13, 29.6, 0], 'louv', { split: '', hide: ['south'] });
    m.box('louvre_lo', [3, 2.6, -0.05], [13, 6.2, 0], 'louv', { split: '', hide: ['south'] });
    m.box('pocket', [4, 9, -0.4], [12, 17, 0], 'en', { split: '' });
    m.plate('label', [5, 22, -0.1], [11, 24, 0], 'en', 'north', TEX + 'label', { hide: ['south'] });
    m.plate('warn', [6.8, 18.4, -0.1], [9.2, 20.8, 0], 'en', 'north', 'grid_lines/warn', { hide: ['south'] });
    m.box('handle', [1.4, 13, -0.8], [2, 18, 0], 'rubber', { split: '' });
    m.box('lock', [1.2, 19, -0.3], [2.2, 20, 0], 'br', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- analog computer modules
  // MN-7 type plug-in module: RAL 7035 chassis, black wrinkle front panel with pull handles, the label plate,
  // the controls by function, the input/output terminal row along the bottom in front of the panel, a top
  // grille: valve glow behind it on the tube tier, plain louvres on the transistor tier.
  function module(kind, o) {
    const m = mk(TEX + 'crinkle');
    const z = TERM[kind][0] + 0.6; // the panel face sits 0.6 behind the terminal plane
    m.box('chassis', [0, 0, 1], [16, 16, 16], 'en', { split: '', face: { up: o.tube ? 'tubes' : 'louv' } });
    m.box('panel', [0.4, 0.4, z], [15.6, 15.6, 1], 'blk', { split: '' });
    for (const x of [0.8, 14.2]) {
      m.box(`handle_${x}`, [x, 6, z - 1.4], [x + 1, 10, z - 1], 'bright', { split: '' });
      m.box(`handle_${x}_t`, [x, 9.6, z - 1], [x + 1, 10, z], 'bright', { split: '' });
      m.box(`handle_${x}_b`, [x, 6, z - 1], [x + 1, 6.4, z], 'bright', { split: '' });
    }
    m.plate('label', [5, 14.4, z - 0.1], [11, 15.4, z], 'blk', 'north', TEX + 'label', { hide: ['south'] });
    const top = Math.max(...termPoints(kind).map((p) => p[1])) + 1.2;
    m.box('tstrip', [1.2, 0.8, z - 0.1], [14.8, top, z], 'tblk', { split: '' });
    terminals(m, kind, z);
    o.build(m, z);
    return m;
  }
  const gauge = (m, z) => {
    m.box('gauge_case', [3.6, 7.8, z - 0.5], [12.4, 13.8, z], 'rubber', { split: '' });
    m.plate('gauge', [4, 8.2, z - 0.6], [12, 13.4, z - 0.5], 'rubber', 'north', 'analog_gauge_dial', { hide: ['south'] });
  };
  const sw = (m, n, x, y, z, up) => {
    m.box(`${n}_base`, [x - 1, y - 0.8, z - 0.4], [x + 1, y + 0.8, z], 'bright', { split: '' });
    m.box(`${n}_lever`, [x - 0.2, y - 0.2, z - 1.6], [x + 0.2, y + 0.2, z - 0.4], 'bright', { split: '', rot: { axis: 'x', angle: up ? 22.5 : -22.5, origin: [x, y, z - 0.4] } });
  };
  const summer = (tube) => module('analog_summer', { tube, build(m, z) { gauge(m, z); for (const x of [3, 6.4, 9.6, 13]) knob(m, `k_${x}`, x, 5.6, z, 0.85); } });
  const integrator = (tube) => module('analog_integrator', { tube, build(m, z) {
    gauge(m, z); knob(m, 'k_t', 3.4, 6, z, 0.85); knob(m, 'k_ic', 7, 6, z, 0.85); sw(m, 'mode', 12, 6, z, true);
    lamp(m, 'lamp_hold', 12, 7.4, z, 'l_off', false, 0.4);
  } });
  const differentiator = (tube) => module('analog_differentiator', { tube, build(m, z) { gauge(m, z); knob(m, 'k_td', 5, 5.8, z, 0.9); knob(m, 'k_n', 11, 5.8, z, 0.9); } });
  const multiplier = (tube) => module('analog_multiplier', { tube, build(m, z) {
    gauge(m, z); knob(m, 'k_scale', 4, 5.8, z, 0.85); sw(m, 'mode', 9, 5.8, z, false); sw(m, 'range', 12.4, 5.8, z, true);
  } });
  const fnGen = (tube) => module('analog_function', { tube, build(m, z) {
    for (let i = 0; i < 11; i++) {
      const x = 2.2 + i * 1.16;
      m.box(`bp_${i}`, [x - 0.4, 10.8, z - 0.6], [x + 0.4, 11.6, z], 'knob', { split: '' });
      m.box(`sl_${i}`, [x - 0.4, 7.4, z - 0.6], [x + 0.4, 8.2, z], 'knob', { split: '' });
    }
    m.plate('fn_plate', [2, 12.2, z - 0.1], [14, 13.8, z], 'blk', 'north', TEX + 'label', { hide: ['south'] });
    knob(m, 'k_gain', 8, 5.2, z, 0.8);
  } });
  const comparator = (tripped) => module('analog_comparator', { tube: false, build(m, z) {
    knob(m, 'k_sp', 5, 9.6, z, 1.1); knob(m, 'k_hyst', 11, 9.6, z, 0.8);
    lamp(m, 'lamp_trip', 11, 12.6, z, tripped ? 'l_r' : 'l_off', tripped, 0.6);
    m.plate('sp_scale', [2.8, 11.4, z - 0.1], [7.2, 13.4, z], 'blk', 'north', TEX + 'ps_scale', { hide: ['south'] });
  } });

  // ---------------------------------------------------------------- stations and cabinets
  // Manual loading station: wall panel, case with two edgewise indicators (PV and output), the setter knob, the
  // A (auto, lit while in automatic) and R (manual, lit amber in manual) buttons, the terminal rail below.
  function manualStation(manual) {
    const m = mk('switchgear_cell/enamel');
    m.box('panel', [0, 0, 13], [16, 16, 16], 'en', { split: '' });
    m.box('case', [2, 5.6, 6.2], [14, 15.2, 13], 'blk', { split: '' });
    m.box('bezel', [1.8, 5.4, 6], [14.2, 15.4, 6.2], 'bright', { split: '' });
    m.plate('scale_pv', [2.6, 7, 5.9], [7.4, 14.6, 6], 'blk', 'north', 'manual_station_scale', { hide: ['south'] });
    m.plate('scale_out', [8.6, 7, 5.9], [13.4, 14.6, 6], 'blk', 'north', 'manual_station_scale', { hide: ['south'] });
    m.box('lower', [2, 0.4, 5], [14, 5.6, 13], 'blk', { split: '' });
    knob(m, 'setter', 8, 3.4, 5, 1.2);
    m.box((manual ? '' : 'glow_') + 'btn_auto', [2.6, 2.4, 4.4], [4.6, 4.4, 5], manual ? 'l_off' : 'l_g', { split: '' });
    m.box((manual ? 'glow_' : '') + 'btn_manual', [11.4, 2.4, 4.4], [13.4, 4.4, 5], manual ? 'l_a' : 'l_off', { split: '' });
    m.box('rail', [0.6, 0.6, 4.6], [15.4, 4.6, 5], 'tblk', { split: '' });
    terminals(m, 'manual_station', 4.6);
    return m;
  }
  // Signal converter: narrow module on a DIN rail, two terminals, a status LED and a range switch.
  function converter() {
    const m = mk('switchgear_cell/enamel');
    dinRail(m, 8, 15.4);
    m.box('body', [4.4, 1.2, 9.2], [11.6, 14.8, 15.4], 'en', { split: '' });
    m.box('front', [4.6, 5, 9], [11.4, 14.4, 9.2], 'en', { split: '' });
    m.plate('label', [5, 11, 8.9], [11, 13.6, 9], 'en', 'north', TEX + 'label', { hide: ['south'] });
    lamp(m, 'led', 8, 9.4, 9, 'l_g', true, 0.4);
    m.box('range', [7.2, 6.4, 8.6], [8.8, 7.6, 9], 'br', { split: '' });
    m.box('tstrip', [3, 1.6, 9], [13, 4.4, 9.2], 'tblk', { split: '' });
    terminals(m, 'signal_converter', 9);
    return m;
  }
  // RTU in an outdoor cabinet 1x2: concrete plinth, grey RAL 7032 cabinet with a rain canopy, the door with its
  // handle and the KP nameplate, the power lamp (green on grid, amber on battery, dark when off), the antenna.
  function rtu(power) {
    const m = mk('distribution_transformer/enamel');
    m.box('plinth', [0, 0, 1], [16, 2, 16], 'conc', { split: '' });
    m.box('body', [1, 2, 3], [15, 30, 15], 'tx', { split: 'y' });
    m.box('canopy', [0, 30, 1], [16, 31.4, 16], 'tx', { split: '' });
    m.box('door', [1.6, 3, 2.4], [14.4, 28.6, 3], 'tx', { split: 'y' });
    m.box('handle', [12.4, 13, 1.6], [13.2, 17, 2.4], 'rubber', { split: '' });
    m.plate('plate', [5, 25, 2.3], [11, 27, 2.4], 'tx', 'north', TEX + 'label', { hide: ['south'] });
    m.plate('warn', [6.8, 20, 2.3], [9.2, 22.4, 2.4], 'tx', 'north', 'grid_lines/warn', { hide: ['south'] });
    const lit = power !== 'off';
    lamp(m, 'lamp_power', 3, 27, 2.4, power === 'battery' ? 'l_a' : lit ? 'l_g' : 'l_off', lit, 0.7);
    m.box('louvre', [4, 5, 2.35], [12, 8, 2.4], 'louv', { split: '', hide: ['south'] });
    m.box('antenna', [13, 31.4, 13], [13.4, 32, 13.4], 'gal', { split: '' });
    m.box('antenna_base', [12.4, 31.4, 12.4], [14, 31.8, 14], 'rubber', { split: '' });
    m.box('cable_in', [6.6, 0, 9], [9.4, 2, 12], 'rubber', { split: '' });
    return m;
  }
  // SIS logic solver cabinet 1x2: RAL 7035 with the red-yellow PAZ stripe, a glazed door over the TMR modules,
  // the state display (green normal, red tripped, amber bypassed, red flashing on fault), the reset key and the
  // bypass key, the terminal rows at the bottom.
  function sis(state) {
    const m = mk('switchgear_cell/enamel');
    m.box('plinth', [0, 0, 1], [16, 1, 16], 'rubber', { split: '' });
    m.box('body', [0, 1, 1.2], [16, 31.2, 16], 'en', { split: 'y' });
    m.box('roof', [-0.2, 31.2, 0.8], [16.2, 32, 16.2], 'en', { split: '' });
    m.box('stripe', [0.4, 29.6, 0.8], [15.6, 31, 1.2], 'sis', { split: '' });
    m.box('door_frame', [1, 14.6, 0.8], [15, 28.8, 1.2], 'en', { split: '' });
    m.plate('window', [2, 15.6, 0.7], [14, 24, 0.8], 'en', 'north', TEX + 'sis_modules', { hide: ['south'] });
    const col = { normal: 'l_g', tripped: 'l_r', bypassed: 'l_a', fault: 'l_r' }[state];
    m.box('display_frame', [3, 25, 0.5], [13, 28.2, 0.8], 'rubber', { split: '' });
    m.box('glow_display', [3.6, 25.6, 0.3], [12.4, 27.6, 0.5], col, { split: '', hide: ['south'] });
    m.box('key_reset', [3, 14.4, 0.4], [4, 15.4, 0.8], 'br', { split: '' });
    m.box('key_bypass', [12, 14.4, 0.4], [13, 15.4, 0.8], state === 'bypassed' ? 'yel' : 'br', { split: '' });
    m.box('tstrip', [1, 1.6, 0.6], [15, 14, 1.2], 'tblk', { split: '' });
    terminals(m, 'sis_logic', 0.6);
    m.box('handle', [14.2, 18, 0.2], [14.8, 22, 0.8], 'rubber', { split: '' });
    return m;
  }

  const BUILDS = {
    relay: { model: () => relay(false) }, relay_picked: { model: () => relay(true) },
    relay_latching: { model: () => latching(false) }, relay_latching_set: { model: () => latching(true) },
    time_relay: { model: () => timeRelay('idle') }, time_relay_running: { model: () => timeRelay('running') },
    time_relay_done: { model: () => timeRelay('done') },
    'time_relay/dial': { model: timeDial, java: 'time_relay/partial/dial' },
    stepping_switch: { model: stepper }, 'stepping_switch/wiper': { model: wiper, java: 'stepping_switch/partial/wiper' },
    cam_controller: { model: camController }, 'cam_controller/drum': { model: camDrum, java: 'cam_controller/partial/drum' },
    process_switch: { model: () => processSwitch('pressure', false) },
    process_switch_tripped: { model: () => processSwitch('pressure', true) },
    process_switch_temperature: { model: () => processSwitch('temperature', false) },
    process_switch_level: { model: () => processSwitch('level', false) },
    process_switch_flow: { model: () => processSwitch('flow', false) },
    relay_power_supply: { model: () => powerSupply('off') },
    relay_power_supply_powered: { model: () => powerSupply('powered') },
    relay_power_supply_overload: { model: () => powerSupply('overload') },
    relay_rack: { model: rack }, 'relay_rack/door': { model: rackDoor, java: 'relay_rack/partial/door' },
    analog_summer: { model: () => summer(false) },
    analog_integrator: { model: () => integrator(true) }, analog_integrator_transistor: { model: () => integrator(false) },
    analog_differentiator: { model: () => differentiator(true) }, analog_differentiator_transistor: { model: () => differentiator(false) },
    analog_multiplier: { model: () => multiplier(true) }, analog_multiplier_transistor: { model: () => multiplier(false) },
    analog_function: { model: () => fnGen(true) }, analog_function_transistor: { model: () => fnGen(false) },
    analog_comparator: { model: () => comparator(false) }, analog_comparator_tripped: { model: () => comparator(true) },
    manual_station: { model: () => manualStation(false) }, manual_station_manual: { model: () => manualStation(true) },
    signal_converter: { model: converter },
    rtu_station: { model: () => rtu('grid') }, rtu_station_battery: { model: () => rtu('battery') }, rtu_station_off: { model: () => rtu('off') },
    sis_logic_solver: { model: () => sis('normal') }, sis_logic_solver_tripped: { model: () => sis('tripped') },
    sis_logic_solver_bypassed: { model: () => sis('bypassed') }, sis_logic_solver_fault: { model: () => sis('fault') },
  };

  window.RLY = {
    paint, ids: Object.keys(BUILDS), TERM, termPoints,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    exportAll: (root, ids) => PCART.exportAll(root, 'automation', ids ? Object.fromEntries(ids.map((i) => [i, BUILDS[i]])) : BUILDS),
  };
})();
