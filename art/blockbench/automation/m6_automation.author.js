// M6 automation not yet in the mod, hand-authored (replaces the spec_automation2.py and spec_content2.py
// placeholders): PLC rack modules (CPU and its mode key, comm, remote I/O adapter, AI/AO/DI/DO), fieldbus gateway,
// repeater and cable, data diode, cabinet cooler and its fan, telemetry master, historian server, UPS, training
// simulator cabinets, simulator console, instructor station, simulation workstation, core cartogram panels, the
// pick-and-place component assembler and its head, the ESD valve and its stem, the radio mast and its yagi.
// Run headless: node art/tools/pcart_headless.js <repo> automation/m6_automation.author.js M6A --paint
//
// Front to the north. Wall modules hang on the south wall (backs at z 16) like the placeholders: rack modules
// fronts at z 8.4 (CPU, I/O) or 7.5 (comm, adapter), DIN units at 9..9.4. Partials: PLC key turns about z at
// (12, 6) on the CPU front; cooler fan about z at (8, 7) z 8.8..10.4; assembler head moves in x/z; ESD stem turns
// about y through (8, 8); yagi turns about the mast axis (8, 8).
(function () {
  const { rng, put, get, mix } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp, cabinet, flange, motor, gauge } = FUTK;
  const D = 'm6auto/', T = {};

  // ---------------------------------------------------------------- textures (4 px per model unit)
  // Relief painting (PCART.relief): each texture is a height field and an albedo lit from the top left and baked in.
  // Tiled materials are 4 * P px and wrap; the UV-mapped faces (LED field, RJ45, disk caddies, legends, keyboard,
  // displays) keep the layout of the old art scaled up, so every part a model points at stays where it was.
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
  function dimple(H, cx, cy, pr, d) {
    const k = Math.ceil(pr);
    for (let y = -k; y <= k; y++) for (let x = -k; x <= k; x++) { const q = Math.hypot(x, y) / pr; if (q < 1) H.add(cx + x, cy + y, d * (1 - q * q)); }
  }
  // 3x5 letters for printed legends and displays; f(x, y) for each lit pixel, letters `pitch` columns apart.
  const FONT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['110', '001', '010', '100', '111'],
    '3': ['110', '001', '010', '001', '110'], '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '110', '001', '110'],
    '6': ['011', '100', '110', '101', '010'], '7': ['111', '001', '010', '010', '010'], '8': ['010', '101', '010', '101', '010'],
    '9': ['010', '101', '011', '001', '110'], '.': ['000', '000', '000', '000', '010'], '%': ['101', '001', '010', '100', '101'],
    'А': ['010', '101', '111', '101', '101'], 'В': ['110', '101', '110', '101', '110'], 'Г': ['111', '100', '100', '100', '100'],
    'Е': ['111', '100', '110', '100', '111'], 'Ж': ['10101', '10101', '01110', '10101', '10101'], 'К': ['101', '101', '110', '101', '101'],
    'М': ['101', '111', '111', '101', '101'], 'Н': ['101', '101', '111', '101', '101'], 'О': ['010', '101', '101', '101', '010'],
    'Р': ['110', '101', '110', '100', '100'], 'Т': ['111', '010', '010', '010', '010'], 'Х': ['101', '101', '010', '101', '101'],
    'U': ['101', '101', '101', '101', '111'], 'R': ['110', '101', '110', '101', '101'], 'C': ['011', '100', '100', '100', '011'],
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

  // Plastic parts: the spark-eroded grain of the mould (cells o.g, heights o.ga) over the soft waviness of the
  // moulding, or the die lines of an extrusion along v (o.ext), air bubbles under a label film (o.bubbles), scuffs from
  // handling (stress-whitened on coloured plastic, dirt rubbed into light grey), soft thumb marks, dust in patches.
  function moulded(base, seed, o) {
    return () => {
      const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(seed);
      const wave = fbm(seed + 1, W, W, [32, 16], [1, 0.5]), grain = o.g ? fbm(seed + 2, W, W, o.g, o.ga.map((a) => Math.min(a, 0.04))) : () => 0, tone = fbm(seed + 3, W, W, [32, 12], [1, 0.4]);
      const ext = PCART.vnoise(rng(seed + 4), W, 1, 3);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * (o.wave || 0.4) + grain(x, y) + (o.ext ? ext(x, 0) * o.ext : 0));
      for (let i = 0; i < Math.min(o.bubbles || 0, 1); i++) dimple(H, 8 + r() * (W - 16), 8 + r() * (W - 16), 3 + r(), 0.1);
      scratches(H, M, r, Math.min(o.scuffs || 0, 2), o.len || 18, (o.ang == null ? 0.6 : o.ang) + (r() - 0.5) * 1.6, 0.1);
      const dm = fbm(seed + 5, W, W, [32], [1]);
      return bake(H, (x, y) => {
        let c = shade(base, 1 + tone(x, y) * (o.tone || 0.04));
        if (M[y * W + x]) c = o.whiten ? mix(c, [236, 236, 232], 0.2) : shade(c, 0.88);
        // dust settles on the lower part of the part, a gentle gradient modulated by a slow tone
        const d = smooth(36, 63, y) * (o.dust == null ? 0.1 : o.dust) * 0.8 * (1 + dm(x, y) * 0.3);
        return d > 0 ? mix(c, [176, 168, 152], d) : c;
      }, o.k || 0.6, { gloss: o.gloss || 0.1 });
    };
  }
  // Light grey PC/ABS of the PLC module housings: fine mould grain, dirt rubbed into scuffs.
  T.plastic = moulded([156, 168, 178], 33101, { g: [3, 1.5], ga: [0.22, 0.12], scuffs: 3, dust: 0.12 });
  // Anthracite module fronts: coarse leather grain of the mould (pebbles a few px across), scratches through the grain
  // stress-whitened, greasy thumb marks smoothing the grain, dust caught between the pebbles.
  T.dark = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(33102), wv = fbm(33103, W, W, [32, 16], [0.12, 0.06]), tone = fbm(33104, W, W, [32, 12], [1, 0.4]);
    const tooth = cells(W, W, 1000, 33113), wear = fbm(33114, W, W, [32], [1]), dm = fbm(33115, W, W, [32], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wv(x, y) * 6 + (tooth(x, y).gap < 0.8 ? 0.05 : 0));
    scratches(H, M, r, 2, 16, 0.4, 0.15);
    return bake(H, (x, y) => {
      let c = shade([46, 50, 54], 1 + tone(x, y) * 0.04 + smooth(-0.3, 0.6, wear(x, y)) * 0.03);
      if (M[y * W + x]) c = mix(c, [118, 122, 126], 0.25);
      const d = smooth(36, 63, y) * 0.08 * (1 + dm(x, y) * 0.3);
      return d > 0 ? mix(c, [120, 114, 104], d) : c;
    }, 0.5, { gloss: 0.12, cavity: 0.1 });
  };
  // White powder-coated sheet steel (cooler, assembler table): orange peel of the powder flow-out, a few specks of dust
  // baked into the coat, two dings, grey scuff marks and grime in patches.
  T.white = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(33105), wv = fbm(33106, W, W, [32, 16], [0.15, 0.06]), tone = fbm(33107, W, W, [32], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wv(x, y) * 6);
    const dx = 10 + r() * 44, dy = 8 + r() * 30;
    dimple(H, dx, dy, 1.5, -0.3);
    const sp = []; for (let i = 0; i < 3; i++) sp.push([Math.floor(r() * W), Math.floor(r() * W)]);
    scratches(H, M, r, 2, 18, 0.3, 0.1);
    const dm = fbm(33116, W, W, [32], [1]);
    return bake(H, (x, y) => {
      let c = shade([232, 234, 230], 1 + tone(x, y) * 0.02);
      if (sp.some((q) => q[0] === x && q[1] === y)) c = shade(c, 0.9);
      if (M[y * W + x]) c = mix(c, [160, 160, 158], 0.2);
      const g = smooth(34, 63, y) * 0.1 * (1 + dm(x, y) * 0.3);
      return g > 0 ? mix(c, [168, 160, 146], g) : c;
    }, 0.5, { gloss: 0.15 });
  };
  // Black fine-texture powder coat of the racks: a sand finish of tiny grains each catching the light, rubbed smooth
  // and shinier where hands and cables wear it, grey dust in patches, a few scratches.
  T.black = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(33108), wv = fbm(33109, W, W, [32, 16], [0.12, 0.06]), wear = fbm(33117, W, W, [32, 16], [1, 0.5]), dm = fbm(33118, W, W, [32], [1]);
    const tooth = cells(W, W, 1200, 33119);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wv(x, y) * 6 + (tooth(x, y).gap < 0.8 ? 0.05 : 0));
    scratches(H, M, r, 2, 12, 2.1 + (r() - 0.5) * 1.6, 0.15);
    return bake(H, (x, y) => {
      let c = shade([28, 30, 32], 1 + smooth(0, 0.9, wear(x, y)) * 0.1);
      if (M[y * W + x]) c = mix(c, [92, 94, 96], 0.25);
      const d = smooth(36, 63, y) * 0.08 * (1 + dm(x, y) * 0.3);
      return d > 0 ? mix(c, [96, 92, 86], d) : c;
    }, 0.5, { gloss: 0.1, cavity: 0.1 });
  };
  // Violet PVC sheath of the PROFIBUS cable and its connectors: smooth extruded PVC with faint die lines along the
  // run, a satin sheen, scuffs whitened where it was pulled through trays, dust specks.
  T.violet = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(33110), ext = PCART.vnoise(rng(33111), W, 1, 3), wave = fbm(33112, W, W, [32, 16], [1, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.4 + ext(x, 0) * 0.06);
    scratches(H, M, r, 2, 14, Math.PI / 2, 0.1);
    const dust = PCART.vnoise(r, W, W, 6);
    return bake(H, (x, y) => {
      let c = shade([112, 63, 142], 1 + wave(x, y) * 0.05 + (ext(x, 0) - 0.5) * 0.03);
      if (M[y * W + x]) c = mix(c, [176, 150, 192], 0.3);
      const d = smooth(40, 63, y) * 0.05;
      return d > 0 ? mix(c, [168, 160, 150], d) : c;
    }, 0.6, { gloss: 0.3 });
  };
  // Channel LED field (the old layout times 4): sixteen LED lenses in two columns behind the front, unlit dark green
  // with a glint (the block entity lights them), each with a white printed channel label carrying its number.
  T.leds = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), tone = fbm(33160, W, W, [32, 8], [1, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { H.set(x, y, 0); A[y * W + x] = shade([42, 46, 50], 1 + tone(x, y) * 0.05); }
    for (let i = 0; i < 8; i++) for (const c of [2, 9]) {
      const lx = c * 4, ly = 4 + i * 8;
      for (let y = ly; y < ly + 4; y++) for (let x = lx; x < lx + 8; x++) {
        const u = (x + 0.5 - lx - 4) / 4, v = (y + 0.5 - ly - 2) / 2;
        H.set(x, y, 0.6 + Math.sqrt(Math.max(0, 1 - u * u * 0.6 - v * v * 0.6)) * 0.6);
        A[y * W + x] = x === lx + 1 && y === ly ? [96, 140, 104] : [30, 70, 42];
      }
      for (let y = ly; y < ly + 5; y++) for (let x = lx + 12; x < lx + 20; x++) { H.set(x, y, 0.25); A[y * W + x] = [176, 182, 186]; }
      text(String(i), lx + 15, ly, 1, 1, 4, (x, y) => { A[y * W + x] = [36, 38, 40]; });
    }
    return bake(H, (x, y) => A[y * W + x], 0.8, { gloss: 0.3 });
  };
  // RJ45 socket (the old layout times 8): black moulded housing, the deep opening with the latch notch at the bottom,
  // eight gold-plated contact springs along its roof, the inner walls lit on the lower right; link LED (green) top left
  // and activity LED (amber) top right as round lenses.
  T.eth = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), grain = fbm(33170, W, W, [3, 1.5], [0.15, 0.08]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { H.set(x, y, grain(x, y)); A[y * W + x] = [42, 42, 44]; }
    for (let y = 16; y < 56; y++) for (let x = 8; x < 56; x++) {
      const i = y * W + x, notch = y >= 48 && x >= 24 && x < 40;
      if (y >= 48 && !notch && (x < 12 || x >= 52)) continue;
      H.set(x, y, notch ? -3 : -2.5);
      let c = notch ? [20, 20, 22] : [30, 30, 32];
      if (x >= 53 || y >= 53 || (notch && y >= 53)) c = [42, 42, 44];
      else if (x < 11 || y < 19) c = [24, 24, 26];
      A[i] = c;
    }
    for (let k = 0; k < 8; k++) {
      const x0 = 11 + k * 5.5;
      for (let y = 18; y < 31; y++) {
        const x = Math.round(x0 + (y > 28 ? 1 : 0));
        for (const dx of [0, 1]) { H.set(x + dx, y, -1.8); A[y * W + x + dx] = dx ? [168, 132, 58] : [222, 184, 92]; }
      }
    }
    for (const [cx, col] of [[4, [70, 210, 96]], [59, [236, 176, 52]]]) {
      for (let y = 0; y < 8; y++) for (let x = cx - 4; x < cx + 4; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - 4);
        if (d > 3.6) continue;
        H.set(x, y, 0.5);
        A[y * W + x] = x === cx - 2 && y === 2 ? mix(col, [255, 255, 255], 0.4) : shade(col, 0.96);
      }
    }
    return bake(H, (x, y) => A[y * W + x], 0.6, { gloss: 0.25 });
  };
  // Small colour-coded parts, each its own plastic: glossy PVC wire insulation (blue, red), printed colour-code film of
  // the module stripes (cyan, orange), white label stock, green polyamide terminal blocks.
  T.s_blue = moulded([44, 84, 176], 33111, { ext: 0.12, wave: 0.3, gloss: 0.35, scuffs: 2, ang: Math.PI / 2, whiten: true, dust: 0.06, k: 0.5 });
  T.s_cyan = moulded([74, 166, 206], 33112, { wave: 0.15, bubbles: 2, gloss: 0.2, dust: 0.05, k: 0.7 });
  T.s_orange = moulded([222, 120, 38], 33113, { wave: 0.15, bubbles: 1, gloss: 0.2, scuffs: 1, whiten: true, dust: 0.05, k: 0.7 });
  T.s_white = moulded([224, 226, 222], 33114, { wave: 0.05, scuffs: 1, dust: 0.14, tone: 0.02 });
  T.s_red = moulded([190, 46, 38], 33115, { ext: 0.12, wave: 0.3, gloss: 0.35, scuffs: 2, ang: Math.PI / 2, whiten: true, dust: 0.06, k: 0.5 });
  T.s_green = moulded([46, 142, 76], 33116, { g: [3, 1.5], ga: [0.25, 0.12], scuffs: 2, whiten: true, dust: 0.1, wave: 0.3 });
  // Server front (the old layout doubled): sixteen hot-swap caddies in four rows, each a steel face with a pull lever
  // (lit top edge, shadow under it), a row of vent holes, a paper label slot, the green activity LED and a dark fault
  // LED; the dark bezel between them.
  T.disks = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), E = new Array(W * W), r = rng(33121), tone = fbm(33122, W, W, [16, 8], [1, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { H.set(x, y, -0.8); A[y * W + x] = [38, 40, 44]; }
    for (let row = 0; row < 4; row++) for (let k = 0; k < 4; k++) {
      const x0 = 2 + k * 16, y0 = 2 + row * 16;
      for (let y = y0; y < y0 + 12; y++) for (let x = x0; x < x0 + 14; x++) { H.set(x, y, 0.5); A[y * W + x] = shade([72, 76, 80], 1 + tone(x, y) * 0.06); }
      for (let x = x0 + 2; x < x0 + 12; x++) { H.set(x, y0 + 2, 1.6); H.set(x, y0 + 3, 1.4); A[(y0 + 2) * W + x] = [118, 122, 126]; A[(y0 + 3) * W + x] = [96, 100, 104]; A[(y0 + 4) * W + x] = [40, 42, 44]; }
      for (let i = 0; i < 5; i++) for (const dy of [6, 7]) { H.set(x0 + 2 + i * 2, y0 + dy, -0.6); A[(y0 + dy) * W + x0 + 2 + i * 2] = [44, 46, 48]; }
      for (let x = x0 + 2; x < x0 + 7; x++) for (const dy of [10, 11]) A[(y0 + dy) * W + x] = dy === 10 ? [196, 194, 184] : [170, 168, 160];
      A[(y0 + 10) * W + x0 + 8] = [70, 44, 20]; A[(y0 + 11) * W + x0 + 8] = [60, 38, 18];
      const on = r() < 0.7;
      for (const [dx, dy] of [[10, 10], [11, 10], [10, 11], [11, 11]]) {
        if (on) E[(y0 + dy) * W + x0 + dx] = dx === 10 && dy === 10 ? [170, 255, 186] : [64, 210, 96];
        else A[(y0 + dy) * W + x0 + dx] = [24, 70, 36];
      }
    }
    return bake(H, (x, y) => A[y * W + x], 0.8, { gloss: 0.2, emit: (x, y) => E[y * W + x] });
  };
  // Perforated steel of the vents (P 8, 32 px): round holes on a staggered 4 px pitch punched through grey powder-coated
  // sheet, the punch rounding the edges in, the dark of the cabinet through the holes.
  T.perf = () => {
    const W = 32, H = field(W, W), D = new Float32Array(W * W), tone = fbm(33131, W, W, [16, 8], [1, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let b = 99;
      for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
        let dx = Math.abs(x + 0.5 - (2 + 4 * i + (j % 2) * 2)), dy = Math.abs(y + 0.5 - (2 + 4 * j));
        if (dx > 16) dx = 32 - dx; if (dy > 16) dy = 32 - dy;
        b = Math.min(b, Math.hypot(dx, dy));
      }
      D[y * W + x] = b;
      H.set(x, y, b < 1.3 ? -1.8 : -Math.max(0, 2 - b) * 0.6 + tone(x, y) * 0.1);
    }
    return bake(H, (x, y) => D[y * W + x] < 1.3 ? [40, 42, 44] : shade([140, 144, 140], 1 + tone(x, y) * 0.04), 0.7, { gloss: 0.1 });
  };
  // Smoked glass of the core cartogram: dark blue-grey glass with the unlit lamp cells of the cartogram faintly behind
  // it, the window reflected as a broad soft diagonal band and a thin streak, oily finger haze, a few specks of dust.
  T.cglass = () => {
    const W = 64, H = field(W, W), M = new Uint8Array(W * W), r = rng(33131), haze = PCART.vnoise(r, W, W, 12);
    scratches(H, M, r, 2, 30, 0.9, 0);
    const dust = []; for (let i = 0; i < 3; i++) dust.push([4 + r() * 56, 4 + r() * 56]);
    return bake(H, (x, y) => {
      const i = y * W + x, cx = wrap(x, 8) + 0.5 - 4, cy = wrap(y, 8) + 0.5 - 4, d = Math.hypot(cx, cy);
      let c = [36, 42, 46];
      if (d < 2.6) c = [33, 38, 42]; else if (d < 3.4) c = [39, 45, 49];
      const s = wrap(x + y, W);
      c = mix(c, [96, 104, 110], Math.exp(-(((s - 32) / 16) ** 2)) * 0.05 + smooth(40, 63, y) * 0.04);
      if (haze(x, y) > 0.72) c = mix(c, [70, 76, 80], (haze(x, y) - 0.72) * 1.2);
      if (M[i]) c = mix(c, [110, 116, 120], 0.25);
      for (const q of dust) { const dd = Math.hypot(x + 0.5 - q[0], y + 0.5 - q[1]); if (dd < 1.6) c = mix(c, [150, 150, 146], 0.2 * (1 - dd / 1.6)); }
      return c;
    }, 0.5, { gloss: 0.3 });
  };
  // Backlit legend strip of the cartogram (16 x 4 uv, old layout times 4): translucent cream acrylic printed in black,
  // a darker edge where the frame holds it.
  T.legend = () => {
    const H = field(64, 16), A = new Array(64 * 16), tone = fbm(33132, 64, 16, [16, 8], [1, 0.3]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) A[y * 64 + x] = shade([232, 228, 206], (x === 0 || y === 0 || x === 63 || y === 15 ? 0.86 : 1) + tone(x, y) * 0.03);
    const s = 'КАРТОГРАММА';
    text(s, Math.floor((64 - textW(s, 1, 5)) / 2), 3, 1, 2, 5, (x, y) => { A[y * 64 + x] = [32, 30, 28]; });
    return bake(H, (x, y) => A[y * 64 + x], 0.5);
  };
  // Training simulator stripe (16 x 4 uv): yellow vinyl lettered in black, worn pale at the edges and scuffed by shoes.
  T.trainer = () => {
    const H = field(64, 16), A = new Array(64 * 16), M = new Uint8Array(64 * 16), r = rng(33133), tone = fbm(33134, 64, 16, [16, 8], [1, 0.4]);
    scratches(H, M, r, 5, 10, 0.2, 0.15);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 64; x++) {
      let c = shade([226, 184, 42], 1 + tone(x, y) * 0.05);
      if (y === 15 || y === 0) c = mix(c, [236, 222, 170], 0.4);
      if (M[y * 64 + x]) c = mix(c, [190, 170, 120], 0.5);
      A[y * 64 + x] = c;
    }
    const s = 'ТРЕНАЖЕР';
    text(s, Math.floor((64 - textW(s, 1, 6)) / 2), 3, 1, 2, 6, (x, y) => { A[y * 64 + x] = [30, 28, 24]; });
    return bake(H, (x, y) => A[y * 64 + x], 0.5, { gloss: 0.1 });
  };
  // Keyboard (16 x 8 uv): four rows of dark grey keycaps (dished tops, lit upper edges) staggered like a real board,
  // the space bar in the bottom row, light legends in the top left corner of each key, the most used keys worn shiny.
  T.keys = () => {
    const W = 64, Hh = 32, H = field(W, Hh), A = new Array(W * Hh), r = rng(33135);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { H.set(x, y, 1.2); A[y * W + x] = [40, 40, 44]; }
    const key = (x0, y0, w, worn) => {
      for (let y = y0; y < y0 + 6; y++) for (let x = x0; x < x0 + w; x++) {
        if (x >= W) continue;
        const u = (x + 0.5 - x0 - w / 2) / (w / 2), v = (y + 0.5 - y0 - 3) / 3;
        H.set(x, y, 2 - (1 - Math.min(1, Math.max(u * u, v * v))) * 0.35);
        A[y * W + x] = shade([96, 98, 100], worn ? 1.12 : 1);
      }
      if (w <= 7) A[(y0 + 1) * W + x0 + 1] = [160, 162, 160];
    };
    const rows = [[1, 1, 6], [3, 9, 6], [4, 17, 6]];
    rows.forEach(([off, y0, pitch]) => { for (let x = off; x + 5 <= W; x += pitch) key(x, y0, 5, r() < 0.12); });
    key(1, 25, 7, false); key(9, 25, 5, false); key(16, 25, 30, true); key(48, 25, 5, false); key(55, 25, 8, false);
    return bake(H, (x, y) => A[y * W + x], 0.5, { gloss: 0.2 });
  };
  // Board on the assembler table: green solder mask over copper (traces raised and a shade lighter, buses running
  // across with 45-degree jogs), tinned pads waiting for parts, black SOIC and QFP packages with tinned leads, chip
  // resistors and capacitors, vias, white silkscreen outlines and designators, a bare fiducial for the placement camera.
  T.pcb = () => {
    const W = 64, H = field(W, W), A = new Array(W * W), Tr = new Uint8Array(W * W), tone = fbm(33141, W, W, [32, 16], [1, 0.4]);
    const I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const trace = (pts) => { for (let k = 1; k < pts.length; k++) seg(pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], (x, y) => { Tr[I(x, y)] = 1; }); };
    for (const y of [22, 24]) trace([[0, y], [20, y], [24, y + 4], [38, y + 4], [42, y], [64, y]]);
    for (const x of [27, 29]) trace([[x, 0], [x, 18], [x + 2, 20], [x + 2, 34], [x, 36], [x, 64]]);
    for (const x of [9, 11, 13, 15]) trace([[x, 13], [x, 22 + (x === 9 || x === 11 ? 0 : 2)]]);
    for (const y of [7, 9, 11, 13]) trace([[32, y], [30 - (y > 9 ? 0 : 2), y]]);
    for (const x of [35, 37, 39, 41]) trace([[x, 17], [x, 26]]);
    for (const y of [37, 39, 41, 43]) trace([[17, y], [20, y], [23, y - 3], [23, 30]]);
    for (const x of [41, 43, 45, 47]) trace([[x, 42], [x, 34], [x + 2, 32], [52, 32], [56, 28], [56, 24]]);
    for (const x of [9, 11, 13, 15]) trace([[x, 4], [x, 0], [x, -6]]);
    for (const x of [35, 37, 39, 41]) trace([[x, 4], [x, -2], [x + 6, -8], [x + 6, -12]]);
    for (const y of [7, 9, 11, 13]) trace([[45, y], [52, y], [56, y - 4], [64, y - 4]]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      H.set(x, y, Tr[i] ? 0.35 : 0);
      A[i] = shade(Tr[i] ? [46, 122, 66] : [32, 100, 54], 1 + tone(x, y) * 0.05);
    }
    const box = (x0, y0, w, h, z, col) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { H.set(x, y, z); A[I(x, y)] = col; } };
    const silk = (x, y) => { A[I(x, y)] = [214, 220, 210]; };
    const outline = (x0, y0, w, h) => { for (let x = x0; x < x0 + w; x++) { silk(x, y0); silk(x, y0 + h - 1); } for (let y = y0; y < y0 + h; y++) { silk(x0, y); silk(x0 + w - 1, y); } };
    const TIN = [188, 188, 180];
    const ic = (x0, y0, w, h, pinsH, pinsV, name, lx, ly) => {
      outline(x0 - 3, y0 - 3, w + 6, h + 6);
      text(name, lx, ly, 1, 1, 4, silk);
      for (const px of pinsH) { box(px, y0 - 2, 1, 2, 0.8, TIN); box(px, y0 + h, 1, 2, 0.8, TIN); }
      for (const py of pinsV) { box(x0 - 2, py, 2, 1, 0.8, TIN); box(x0 + w, py, 2, 1, 0.8, TIN); }
      box(x0, y0, w, h, 2, [30, 30, 32]);
      A[I(x0 + 1, y0 + 1)] = [70, 70, 72];
    };
    ic(8, 6, 10, 6, [9, 11, 13, 15], [], 'U1', 2, 15);
    ic(34, 6, 10, 10, [35, 37, 39, 41], [7, 9, 11, 13], 'U2', 47, 16);
    ic(10, 36, 6, 10, [], [37, 39, 41, 43], 'U3', 4, 48);
    ic(40, 44, 10, 6, [41, 43, 45, 47], [], 'U4', 52, 54);
    const chip = (x, y, vert, body) => {
      const [w, h] = vert ? [2, 4] : [4, 2];
      box(x, y, w, h, 0.9, TIN);
      if (vert) box(x, y + 1, 2, 2, 1.1, body); else box(x + 1, y, 2, 2, 1.1, body);
    };
    const RES = [34, 32, 30], CAP = [170, 140, 96];
    chip(22, 9, false, RES); chip(22, 13, false, RES); chip(4, 28, false, RES); chip(50, 26, false, RES);
    chip(46, 36, true, RES); chip(54, 52, true, CAP); chip(16, 28, false, CAP); chip(32, 50, false, CAP); chip(56, 8, false, CAP);
    for (const [x, y, vert] of [[20, 58, false], [58, 16, true], [4, 54, false]]) {
      if (vert) { box(x, y, 2, 1, 0.5, TIN); box(x, y + 3, 2, 1, 0.5, TIN); outline(x - 1, y - 1, 4, 6); }
      else { box(x, y, 1, 2, 0.5, TIN); box(x + 3, y, 1, 2, 0.5, TIN); outline(x - 1, y - 1, 6, 4); }
    }
    for (const [x, y] of [[20, 18], [31, 40], [6, 32], [50, 20], [24, 46], [56, 24], [36, 58], [60, 36], [14, 54], [42, 54]]) {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = dx === 0 && dy === 0; H.set(x + dx, y + dy, c ? -0.6 : 0.5); A[I(x + dx, y + dy)] = c ? [18, 30, 20] : [176, 176, 166]; }
    }
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const d = Math.hypot(dx, dy);
      if (d < 1.6) { H.set(58 + dx, 59 + dy, 0.6); A[I(58 + dx, 59 + dy)] = [206, 186, 128]; }
      else if (d < 3) A[I(58 + dx, 59 + dy)] = [22, 62, 34];
    }
    return bake(H, (x, y) => A[y * W + x], 0.7, { gloss: 0.35 });
  };
  // UPS display (16 x 8 uv, old layout times 4): a green vacuum-fluorescent readout behind smoked glass, input volts
  // on the first line and battery charge on the second, each lit dot haloed, the bezel round it, a glass reflection.
  T.ups_disp = () => {
    const W = 64, Hh = 32, H = field(W, Hh), A = new Array(W * Hh), E = new Array(W * Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, y, W - 1 - x, Hh - 1 - y);
      H.set(x, y, e < 2 ? 1.2 : 0);
      A[y * W + x] = e < 2 ? [46, 48, 50] : [26, 44, 36];
    }
    const lit = (x, y) => { E[y * W + x] = [134, 238, 174]; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const j = (y + dy) * W + x + dx; if (!E[j]) A[j] = mix(A[j], [60, 130, 90], 0.45); } };
    text('ВХ 220В', 6, 5, 2, 2, 8, lit);
    text('100%', 6, 18, 2, 2, 8, lit);
    const im = bake(H, (x, y) => A[y * W + x], 0.7, { gloss: 0.2, emit: (x, y) => E[y * W + x] });
    for (let y = 2; y < Hh - 2; y++) for (let x = 2; x < W - 2; x++) put(im, x, y, mix(get(im, x, y), [180, 200, 196], Math.exp(-(((x + y * 1.5 - 40) / 5) ** 2)) * 0.1));
    return im;
  };
  // Telemetry radio front (16 x 8 uv, old layout times 4): grey stoved front panel, the channel display (green LCD
  // reading the frequency in MHz), three rubber keys, a speaker grille of drilled holes, four panel screws.
  T.radio = () => {
    const W = 64, Hh = 32, H = field(W, Hh), A = new Array(W * Hh), tone = fbm(33151, W, Hh, [16, 8], [1, 0.3]);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { H.set(x, y, 0); A[y * W + x] = shade([54, 58, 62], 1 + tone(x, y) * 0.06); }
    for (let y = 4; y < 16; y++) for (let x = 4; x < 28; x++) {
      const e = Math.min(x - 4, y - 4, 27 - x, 15 - y);
      H.set(x, y, e < 1 ? -0.4 : -0.8);
      A[y * W + x] = e < 1 ? [30, 32, 34] : [28, 46, 34];
    }
    text('146.5', 7, 5, 1, 2, 4, (x, y) => { A[y * W + x] = [128, 226, 128]; });
    for (const x0 of [36, 44, 52]) for (let y = 7; y < 13; y++) for (let x = x0; x < x0 + 4; x++) {
      const u = (x + 0.5 - x0 - 2) / 2, v = (y + 0.5 - 10) / 3;
      H.set(x, y, 1.6 * Math.sqrt(Math.max(0, 1 - Math.max(u * u, v * v) * 0.7)));
      A[y * W + x] = [138, 140, 140];
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const x = 36 + i * 4 + dx, y = 18 + j * 4 + dy;
      H.set(x, y, -1.2); A[y * W + x] = [18, 18, 20];
    }
    for (const [sx, sy] of [[2, 2], [61, 2], [2, 27], [61, 27]]) for (let y = sy; y < sy + 3; y++) for (let x = sx; x < sx + 2; x++) {
      H.set(x, y, 0.8); A[y * W + x] = y === sy + 1 ? [70, 72, 74] : [150, 152, 150];
    }
    return bake(H, (x, y) => A[y * W + x], 0.7, { gloss: 0.15 });
  };

  const MATX = {
    pl: { tex: D + 'plastic', P: 16 }, dk: { tex: D + 'dark', P: 16 }, wh: { tex: D + 'white', P: 16 }, bk: { tex: D + 'black', P: 16 },
    vio: { tex: D + 'violet', P: 16 }, eth: { tex: D + 'eth', P: 16 }, sb: { tex: D + 's_blue', P: 16 }, sc: { tex: D + 's_cyan', P: 16 },
    so: { tex: D + 's_orange', P: 16 }, sw: { tex: D + 's_white', P: 16 }, sr: { tex: D + 's_red', P: 16 }, sg: { tex: D + 's_green', P: 16 },
    perf: { tex: D + 'perf', P: 8 }, cgl: { tex: D + 'cglass', P: 16 }, pcb: { tex: D + 'pcb', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const full = (tex) => ({ tex: D + tex, uv: [0, 0, 16, 16] });

  // DIN rail across the back plate (every wall module sits on one).
  function rail(m) {
    P(m, 'backplate', [0, 0, 15.4], [16, 16, 16], 'galv');
    P(m, 'din', [0, 6.6, 14.6], [16, 8.6, 15.4], 'galv');
  }
  // Small status LED looking north.
  const led = (m, n, x, y, z, mat, on) => lamp(m, n, x, y, z, on ? mat : 'l_off', on, 0.35);

  // ---------------------------------------------------------------- PLC rack
  function cpu(mode, forced) {
    const m = mk(D + 'plastic');
    rail(m);
    P(m, 'body', [3, 1, 9.4], [13, 15, 14.6], 'pl');
    P(m, 'front', [3.4, 1.4, 8.4], [12.6, 14.6, 9.4], 'dk');
    P(m, 'label', [3.4, 12.6, 8.3], [12.6, 14.2, 8.4], 'sw');
    m.box('screen', [4.2, 9.4, 8.3], [9.8, 12, 8.4], 'dk', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 8] } } });
    led(m, 'run', 4.6, 8.2, 8.4, 'l_g', mode === 'run');
    led(m, 'stop', 6, 8.2, 8.4, 'l_a', mode === 'stop');
    led(m, 'fault', 7.4, 8.2, 8.4, 'l_r', mode === 'fault');
    led(m, 'force', 8.8, 8.2, 8.4, 'l_a', forced);
    P(m, 'lock', [11, 4.6, 8.2], [13, 7.4, 8.4], 'ci');
    P(m, 'card', [4.2, 3, 8.3], [7, 3.8, 8.4], 'bk');
    m.box('eth', [4.2, 4.6, 8.2], [6, 6.4, 8.4], 'dk', { split: '', face: { north: full('eth') } });
    m.box('eth2', [6.6, 4.6, 8.2], [8.4, 6.4, 8.4], 'dk', { split: '', face: { north: full('eth') } });
    P(m, 'psu', [13, 1, 10], [15.6, 15, 14.6], 'pl');
    led(m, 'psu_led', 14.3, 13, 10, 'l_g', mode !== 'off');
    return m;
  }
  function key() {
    const m = mk('material/brass');
    P(m, 'blade', [11.6, 5.6, 7.4], [12.4, 8, 8.2], 'br');
    P(m, 'bow', [11.2, 7, 7.4], [12.8, 8, 8.2], 'br');
    P(m, 'barrel', [11.4, 4.6, 8], [12.6, 6, 9], 'bright');
    return m;
  }
  // I/O module: narrow housing, coloured stripe by kind, the channel LED field, the terminal block under a cover.
  function io(stripe, fault) {
    const m = mk(D + 'plastic');
    rail(m);
    P(m, 'body', [4, 1, 9.4], [12, 15, 14.6], 'pl');
    P(m, 'front', [4.4, 5, 8.4], [11.6, 14.6, 9.4], 'dk');
    P(m, 'stripe', [4.4, 13.6, 8.3], [11.6, 14.4, 8.4], stripe);
    m.box('leds', [5, 7, 8.3], [11, 13, 8.4], 'dk', { split: '', face: { north: full('leds') } });
    P(m, 'terminals', [4.4, 1.4, 8.6], [11.6, 5, 9.4], 'sg');
    for (let x = 5; x < 11; x += 1.4) P(m, 'screw' + x, [x, 3.4, 8.5], [x + 0.6, 4, 8.6], 'bright');
    for (let x = 5; x < 11; x += 1.4) P(m, 'wire' + x, [x, 0, 9], [x + 0.6, 1.4, 9.6], x % 2.8 < 1.4 ? 'sb' : 'sr');
    led(m, 'bus', 10.6, 6.2, 8.4, fault ? 'l_r' : 'l_g', true);
    return m;
  }
  // Communication module (and the remote I/O adapter with its rotary address switches).
  function comm(bus, link, adapter) {
    const m = mk(D + 'plastic');
    rail(m);
    P(m, 'body', [4, 1, 8.5], [12, 15, 14.6], 'pl');
    P(m, 'front', [4.4, 1.4, 7.5], [11.6, 14.6, 8.5], 'dk');
    P(m, 'stripe', [4.4, 13.6, 7.4], [11.6, 14.4, 7.5], 'vio');
    P(m, 'db9', [5.4, 9, 7], [10.6, 11, 7.5], 'vio');
    m.box('eth', [5.4, 5.6, 7.2], [7.4, 7.6, 7.5], 'dk', { split: '', face: { north: full('eth') } });
    m.box('eth2', [8.6, 5.6, 7.2], [10.6, 7.6, 7.5], 'dk', { split: '', face: { north: full('eth') } });
    led(m, 'bus', 5.4, 12.6, 7.5, bus ? 'l_g' : 'l_r', true);
    led(m, 'link', 7, 12.6, 7.5, 'l_g', link);
    led(m, 'act', 8.6, 12.6, 7.5, 'l_a', link && bus);
    if (adapter) for (const x of [5.4, 8.4]) { m.prism('addr' + x, 'z', [x + 1, 3.4], 1, 7.1, 7.5, 'sw', { split: '', ends: ['north'] }); P(m, 'addr_slot' + x, [x + 0.8, 2.6, 7], [x + 1.2, 4.2, 7.1], 'bk'); }
    else P(m, 'cable', [5.8, 0, 7.6], [6.8, 9, 8.4], 'vio');
    return m;
  }
  function gateway(link, repeater) {
    const m = mk(D + 'plastic');
    rail(m);
    const [x0, x1] = repeater ? [5, 11] : [2.5, 13.5];
    P(m, 'body', [x0, 2, 10], [x1, 14, 14.6], 'pl');
    P(m, 'front', [x0 + 0.4, 2.4, 9], [x1 - 0.4, 13.6, 10], 'pl');
    P(m, 'label', [x0 + 0.4, 11.4, 8.9], [x1 - 0.4, 13, 9], 'sw');
    P(m, 'rs485_a', [x0 + 0.8, 2.6, 8.8], [x0 + 2.6, 5, 9], 'vio');
    if (repeater) P(m, 'rs485_b', [x1 - 2.6, 2.6, 8.8], [x1 - 0.8, 5, 9], 'vio');
    else m.box('eth', [x1 - 3, 2.6, 8.8], [x1 - 1, 4.6, 9], 'dk', { split: '', face: { north: full('eth') } });
    led(m, 'pwr', x0 + 1.4, 9.6, 9, 'l_g', true);
    led(m, 'link', x0 + 2.8, 9.6, 9, 'l_g', link);
    led(m, 'tx', x0 + 4.2, 9.6, 9, 'l_a', link);
    for (const xx of [x0 + 1.2, x1 - 1.8]) P(m, 'wire' + xx, [xx, 0, 9.4], [xx + 0.6, 2.6, 10], 'vio');
    return m;
  }
  // Fieldbus cable: a violet node and the twisted-pair run to each neighbour (the signal cable's layout).
  function cableNode() { const m = mk(D + 'violet'); P(m, 'node', [6.6, 6.6, 6.6], [9.4, 9.4, 9.4], 'vio'); P(m, 'band', [6.4, 7.4, 6.4], [9.6, 8.6, 9.6], 'bk'); return m; }
  function cableSide() { const m = mk(D + 'violet'); P(m, 'run', [7, 7, 0], [9, 9, 6.6], 'vio'); return m; }
  function diode(up) {
    const m = mk(D + 'dark');
    rail(m);
    P(m, 'half_a', [0.5, 1, 10.4], [8, 15, 15.4], 'sr');
    P(m, 'half_b', [8, 1, 10.4], [15.5, 15, 15.4], 'sg');
    P(m, 'face', [1, 1.4, 9.4], [15, 14.6, 10.4], 'dk');
    for (const [x, c] of [[2, 'sr'], [9, 'sg']]) P(m, 'tag' + x, [x, 11.4, 9.3], [x + 5, 13.4, 9.4], c);
    P(m, 'arrow', [4, 7.6, 9.2], [11.6, 8.4, 9.4], 'sw');
    P(m, 'arrow_h', [10.4, 6.8, 9.2], [12, 9.2, 9.4], 'sw', { rot: { axis: 'z', angle: 45, origin: [11.2, 8, 9.3] } });
    m.box('eth_a', [2, 3, 9.2], [4, 5, 9.4], 'dk', { split: '', face: { north: full('eth') } });
    m.box('eth_b', [12, 3, 9.2], [14, 5, 9.4], 'dk', { split: '', face: { north: full('eth') } });
    led(m, 'link', 8, 4, 9.4, 'l_g', up);
    return m;
  }
  function cooler(mode) {
    const m = mk(D + 'white');
    P(m, 'body', [2, 1, 10.4], [14, 15, 16], 'wh');
    P(m, 'top', [2, 11, 9.4], [14, 15, 10.4], 'wh');
    for (const [f, t] of [[[3, 2, 8.6], [13, 2.6, 9.4]], [[3, 11.4 - 0.4, 8.6], [13, 11, 9.4]], [[3, 2.6, 8.6], [3.6, 10.6, 9.4]], [[12.4, 2.6, 8.6], [13, 10.6, 9.4]]]) P(m, 'grille', f, t, 'wh');
    for (const y of [4.4, 6.8, 9]) P(m, 'bar' + y, [3.6, y, 8.5], [12.4, y + 0.3, 8.7], 'wh');
    P(m, 'filter_bg', [3.6, 2.6, 10.3], [12.4, 10.6, 10.4], 'bk');
    m.box('louvre', [3, 11.6, 9.3], [9, 14.4, 9.4], 'wh', { split: '', face: { north: { tex: 'grid_lines/louvre', uv: [0, 0, 16, 8] } } });
    led(m, 'mode', 11.4, 13, 9.4, mode === 'ac' ? 'l_b' : 'l_g', mode !== 'off');
    return m;
  }
  function coolerFan() {
    const m = mk('material/steel');
    m.prism('hub', 'z', [8, 7], 0.9, 8.82, 10.38, 'dk', { split: '', ends: ['north'] });
    for (const a of [0, 45, -45, 90]) {
      const f = a === 90 ? [7.5, 3.6, 9.4] : [4.6, 6.5, 9.4], t = a === 90 ? [8.5, 10.4, 9.8] : [11.4, 7.5, 9.8];
      P(m, 'blade' + a, f, t, 'st', { rot: a && a !== 90 ? { axis: 'z', angle: a, origin: [8, 7, 9.6] } : undefined });
    }
    return m;
  }
  function telemetry(link) {
    const m = mk('plant/light');
    for (const [x, z] of [[0.6, 2.6], [14.4, 2.6], [0.6, 13.4], [14.4, 13.4]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 1, 7, z + 1], 'frame');
    P(m, 'table', [0, 7, 2], [16, 8, 15], 'light');
    P(m, 'rack', [2, 8, 5], [14, 17, 14], 'bk');
    for (const y of [9, 12.2]) m.box('unit' + y, [2.4, y, 4.8], [13.6, y + 2.8, 5], 'dk', { split: '', face: { north: { tex: D + 'radio', uv: [0, 0, 16, 8] } } });
    led(m, 'link', 12, 16, 5, 'l_g', link);
    led(m, 'rx', 10.6, 16, 5, 'l_a', link);
    P(m, 'handle_l', [2, 9, 4.4], [2.6, 15, 5], 'bright'); P(m, 'handle_r', [13.4, 9, 4.4], [14, 15, 5], 'bright');
    P(m, 'coax', [12, 17, 12], [13, 18, 13], 'bk');
    P(m, 'coax_run', [12, 17, 13], [13, 18, 15], 'bk');
    return m;
  }

  // ---------------------------------------------------------------- cabinets and racks
  function historian(busy) {
    const m = mk(D + 'black');
    P(m, 'rack', [0.5, 0, 0.6], [15.5, 32, 16], 'bk');
    P(m, 'plinth', [0.5, 0, -0.1], [15.5, 1.4, 0.6], 'bk');
    for (const [y0, n] of [[18, 'a'], [6, 'b']]) {
      m.box('array_' + n, [1.6, y0, 0.2], [14.4, y0 + 9, 0.6], 'dk', { split: '', face: { north: full('disks') } });
      for (let k = 0; k < 4; k++) for (let row = 0; row < 4; row++) if (busy && (k + row + y0) % 3 !== 0) P(m, `glow_act_${n}_${k}_${row}`, [1.6 + k * 3.2 + 2.2, y0 + 9 - row * 2.25 - 1.7, 0.1], [1.6 + k * 3.2 + 2.6, y0 + 9 - row * 2.25 - 1.3, 0.2], 'l_g');
    }
    P(m, 'switch', [1.6, 28.6, 0.2], [14.4, 30.4, 0.6], 'dk');
    for (let x = 2.4; x < 14; x += 1.2) P(m, 'port' + x, [x, 29.2, 0.1], [x + 0.8, 29.8, 0.2], 'bk');
    m.box('vent', [1.6, 2, 0.2], [14.4, 5, 0.6], 'bk', { split: '', face: { north: { tex: D + 'perf', uv: [0, 0, 16, 6] } } });
    led(m, 'pwr', 13.4, 31, 0.6, 'l_g', true);
    return m;
  }
  function ups(state) {
    const m = mk('m3grid/tank');
    cabinet(m, 'cab', [0, 0, 0.4], [16, 31, 16], 'tank', { plate: true });
    m.box('disp', [3, 22, 0], [9, 25, 0.2], 'dk', { split: '', face: { north: { tex: D + 'ups_disp', uv: [0, 0, 16, 8] } } });
    const lit = state === 'online' ? 5 : state === 'battery' ? 3 : 0;
    for (let i = 0; i < 5; i++) P(m, (i < lit ? 'glow_' : '') + 'charge' + i, [3 + i * 1.2, 20, 0.1], [4 + i * 1.2, 21, 0.2], i < lit ? (state === 'battery' ? 'l_a' : 'l_g') : 'l_off');
    led(m, 'online', 11, 24, 0.2, 'l_g', state === 'online');
    led(m, 'battery', 12.4, 24, 0.2, 'l_a', state === 'battery');
    led(m, 'fault', 13.8, 24, 0.2, 'l_r', state === 'fault');
    m.box('vent', [3, 2, 0], [13, 8, 0.2], 'tank', { split: '', face: { north: { tex: D + 'perf', uv: [0, 0, 16, 10] } } });
    return m;
  }
  function trainingCab(running) {
    const m = mk('m3grid/tank');
    cabinet(m, 'cab', [1, 0, 0.4], [15, 31, 15], 'tank', { plate: true });
    m.box('perf', [3, 8, 0], [13, 24, 0.2], 'tank', { split: '', face: { north: { tex: D + 'perf', uv: [0, 0, 16, 16] } } });
    for (let i = 0; i < 4; i++) led(m, 'lamp' + i, 4 + i * 2.6, 27, 0.2, i === 3 ? 'l_a' : 'l_g', running);
    P(m, 'top_vent', [3, 31, 3], [13, 31.4, 13], 'tank');
    return m;
  }
  // Operator desk 2x1 with monitors (screens are drawn by the client), keyboard, and the instructor's pause button.
  function desk(m, w) {
    for (const x of [0.4, w - 1.4]) P(m, 'side' + x, [x, 0, 3], [x + 1, 9, 13], 'dk');
    P(m, 'top', [0, 9, 2], [w, 10, 14], 'light');
    P(m, 'modesty', [1.4, 2, 12], [w - 1.4, 9, 13], 'dk');
    m.box('kbd', [w / 2 - 4, 10, 3.6], [w / 2 + 4, 10.4, 6.4], 'dk', { split: '', face: { up: { tex: D + 'keys', uv: [0, 0, 16, 8] } } });
  }
  function monitor(m, n, x0, x1, y0, y1, z) {
    P(m, n + '_stand', [(x0 + x1) / 2 - 0.6, 10, z + 0.6], [(x0 + x1) / 2 + 0.6, y0, z + 1.2], 'bk');
    P(m, n + '_foot', [(x0 + x1) / 2 - 2, 10, z - 0.4], [(x0 + x1) / 2 + 2, 10.3, z + 2], 'bk');
    m.box(n, [x0, y0, z], [x1, y1, z + 0.6], 'bk', { split: '', face: { north: { tex: 'electronics/screen', uv: [0, 0, 16, 10] } } });
  }
  function instructor(active) {
    const m = mk('plant/light');
    desk(m, 32);
    monitor(m, 'mon_a', 4, 14, 12, 19.6, 9);
    monitor(m, 'mon_b', 18, 28, 12, 19.6, 9);
    P(m, 'pause_base', [26, 10, 4], [29, 10.6, 7], 'yel');
    m.cylY((active ? 'glow_' : '') + 'pause', [27.5, 5.5], 1, 10.6, 11.4, active ? 'l_r' : 'red', { cap: active ? 'grid_lines/lamp_red' : 'material/paint_red' });
    P(m, 'phone', [2, 10, 4], [5, 11, 7], 'bk');
    return m;
  }
  function workstation() {
    const m = mk('plant/light');
    desk(m, 32);
    monitor(m, 'mon_a', 3, 15, 12, 19.6, 9);
    monitor(m, 'mon_b', 17, 29, 12, 19.6, 9);
    P(m, 'mouse', [22, 10, 4.4], [23, 10.4, 5.8], 'bk');
    P(m, 'pc', [26, 0, 4], [30, 8, 11], 'bk');
    led(m, 'pc_led', 28, 7, 4, 'l_g', true);
    return m;
  }
  function simConsole(active) {
    const m = mk('plant/light');
    P(m, 'base', [0, 0, 2], [16, 8, 16], 'light');
    P(m, 'desk', [0, 8, 0], [16, 9.4, 16], 'light', { rot: undefined });
    P(m, 'panel', [0, 9.4, 6], [16, 15.5, 16], 'light');
    m.box('stripe', [0.5, 6.4, 1.9], [15.5, 7.8, 2], 'light', { split: '', face: { north: { tex: D + 'trainer', uv: [0, 0, 16, 4] } } });
    P(m, 'slope', [0.6, 9.4, 5.4], [15.4, 15, 6], 'dk');
    for (let x = 2; x < 14; x += 2) P(m, 'key' + x, [x, 9.4, 1], [x + 1, 9.8, 2], x % 4 ? 'sg' : 'sr');
    led(m, 'active', 13.6, 13.6, 5.4, 'l_a', active);
    gauge(m, 'g1', 4, 12.2, 5.4, 1.2);
    gauge(m, 'g2', 8, 12.2, 5.4, 1.2);
    return m;
  }
  // Core cartogram panel: dark glass face in a RAL 7035 frame; the frame keeps only the free edges of a group.
  function cartogram(part, powered) {
    const m = mk('m6auto/cglass');
    P(m, 'back', [0, 0, 13.4], [16, 16, 16], 'light');
    P(m, 'glass', [0, 0, 12.8], [16, 16, 13.4], 'cgl');
    const top = part === 'single' || part === 'edge' || part === 'corner', left = part === 'single' || part === 'corner';
    const right = part === 'single', bottom = part === 'single';
    if (top) P(m, 'frame_t', [0, 14.6, 11.4], [16, 16, 12.8], 'light');
    if (bottom) P(m, 'frame_b', [0, 0, 11.4], [16, 1.4, 12.8], 'light');
    if (left) P(m, 'frame_w', [0, 0, 11.4], [1.4, 16, 12.8], 'light');
    if (right) P(m, 'frame_e', [14.6, 0, 11.4], [16, 16, 12.8], 'light');
    if (part === 'single') {
      m.box(powered ? 'glow_legend' : 'legend', [2, 1.6, 12.7], [14, 2.6, 12.8], 'light', { split: '', face: { north: { tex: D + 'legend', uv: [0, 0, 16, 4] } } });
      led(m, 'power', 13.4, 15.3, 11.4, 'l_g', powered);
    }
    return m;
  }

  // ---------------------------------------------------------------- electronics, piping, mast
  function assembler(working) {
    const m = mk('plant/yellow');
    for (const [x, z] of [[1, 1], [14, 1], [1, 14], [14, 14]]) P(m, `leg_${x}_${z}`, [x, 0, z], [x + 1, 6, z + 1], 'frame');
    P(m, 'table', [0, 6, 0], [16, 7, 16], 'wh');
    P(m, 'board', [3, 7, 3], [13, 7.3, 13], 'pcb');
    for (const x of [0.4, 14.6]) P(m, 'col' + x, [x, 7, 1], [x + 1, 15, 2], 'yel');
    P(m, 'gantry', [0.4, 14, 1], [15.6, 15, 15], 'yel');
    for (let i = 0; i < 4; i++) P(m, 'feeder' + i, [1 + i * 3.6, 7, -0.6], [3.6 + i * 3.6, 9, 2.4], 'sw');
    P(m, 'tray', [12.6, 7, 13], [15.6, 8, 15.6], 'bk');
    led(m, 'run', 14.8, 13.4, 1, 'l_g', working);
    return m;
  }
  function assemblerHead() {
    const m = mk('material/steel');
    P(m, 'carriage', [6, 13, 6], [10, 14.5, 10], 'yel');
    P(m, 'head', [7, 10, 7], [9, 13, 9], 'st');
    P(m, 'nozzle', [7.7, 9, 7.7], [8.3, 10, 8.3], 'bright');
    return m;
  }
  // ESD valve on a gas pipe along x: flanged ball valve, yellow quarter-turn actuator on a bracket, solenoid
  // pilot on the side, limit switch box with the position lamp (green open, red closed, amber travelling).
  function esd(pos) {
    const m = mk('plant/yellow');
    m.prism('pipe', 'x', [8, 8], 2, -0.01, 16.01, 'p_gas', { split: '' });
    for (const x of [3, 12.4]) m.prism('flange' + x, 'x', [8, 8], 3.6, x, x + 0.6, 'ci', { split: '', ends: ['west', 'east'] });
    m.prism('body', 'x', [8, 8], 3.2, 3.6, 12.4, 'ci', { split: '' });
    P(m, 'bonnet', [6.6, 11, 6.6], [9.4, 12, 9.4], 'ci');
    P(m, 'bracket', [5, 16, 5], [11, 17, 11], 'ci');
    P(m, 'actuator', [3, 17, 4], [13, 22, 12], 'yel');
    m.prism('spring_can', 'x', [19.5, 8], 2.2, 13, 16, 'yel', { split: '', ends: ['east'] });
    P(m, 'solenoid', [0.6, 18, 9], [3, 21, 11.4], 'blue');
    P(m, 'pilot_tube', [1.4, 21, 10], [2, 22.6, 10.6], 'br');
    P(m, 'pilot_run', [2, 22, 10], [4, 22.6, 10.6], 'br');
    P(m, 'switchbox', [5.4, 22, 5.4], [10.6, 24, 10.6], 'dk');
    const mat = pos === 'open' ? 'l_g' : pos === 'closed' ? 'l_r' : 'l_a';
    lamp(m, 'pos', 8, 23, 5.4, mat, true, 0.6);
    return m;
  }
  function esdStem() {
    const m = mk('plant/yellow');
    m.cylY('stem', [8, 8], 0.75, 12, 16, 'bright', { cap: 'material/bright_steel' });
    P(m, 'indicator', [5, 14.6, 7.25], [11, 15.4, 8.75], 'yel');
    P(m, 'tip', [10, 14.4, 7.6], [11, 15.6, 8.4], 'red');
    return m;
  }
  function mastBase() {
    const m = mk('disconnector/galvanised');
    P(m, 'found', [3, 0, 3], [13, 2, 13], 'conc');
    P(m, 'plate', [4.6, 2, 4.6], [11.4, 2.6, 11.4], 'galv');
    for (const [x, z] of [[5, 5], [10.4, 5], [5, 10.4], [10.4, 10.4]]) P(m, `bolt_${x}_${z}`, [x, 2.6, z], [x + 0.6, 3.2, z + 0.6], 'st');
    m.cylY('tube', [8, 8], 1.6, 2.6, 16, 'galv');
    P(m, 'earth', [7.6, 0, 3.6], [8.4, 3, 4.4], 'earth');
    P(m, 'coax', [9.6, 2.6, 7.6], [10.4, 16, 8.4], 'bk');
    return m;
  }
  function mastSection() {
    const m = mk('disconnector/galvanised');
    m.cylY('tube', [8, 8], 1.6, 0, 16, 'galv');
    for (let y = 2; y < 16; y += 4) P(m, 'peg' + y, [6, y, 7.7], [10, y + 0.6, 8.3], 'galv', { rot: { axis: 'y', angle: (y % 8) ? 45 : -45, origin: [8, 8, 8] } });
    P(m, 'coax', [9.6, 0, 7.6], [10.4, 16, 8.4], 'bk');
    return m;
  }
  function mastTop() {
    const m = mk('grid_lines/alu');
    m.cylY('tube', [8, 8], 1.6, 0, 8, 'galv', { cap: 'disconnector/galvanised' });
    P(m, 'clamp', [6, 6, 6], [10, 8, 10], 'galv');
    m.cylY('whip_base', [8, 8], 0.8, 8, 12, 'alu');
    m.cylY('whip', [8, 8], 0.35, 12, 31, 'alu', { cap: 'grid_lines/alu' });
    for (const a of [0, 90, 180, 270]) m.postY('radial' + a, [8, 8], 2.4, a, 0.4, 9, 9.4, 'alu', { split: '' });
    P(m, 'beacon', [7.4, 31, 7.4], [8.6, 32, 8.6], 'l_r');
    return m;
  }
  function yagi() {
    const m = mk('grid_lines/alu');
    P(m, 'boom', [7.6, 10, 0.5], [8.4, 10.8, 15.5], 'alu');
    P(m, 'clamp', [6.8, 9, 6.8], [9.2, 12, 9.2], 'galv');
    for (const [z, w] of [[1, 3.6], [4, 4], [7, 4.4], [11, 4.8], [14.6, 5]]) P(m, 'el' + z, [8 - w, 10.2, z], [8 + w, 10.6, z + 0.4], 'alu');
    return m;
  }

  const B = (model, cat, java) => ({ model, cat: cat || 'automation', java });
  const BUILDS = {
    plc_controller: B(() => cpu('off', false)), plc_controller_run: B(() => cpu('run', false)), plc_controller_stop: B(() => cpu('stop', false)),
    plc_controller_fault: B(() => cpu('fault', false)), plc_controller_forced: B(() => cpu('run', true)),
    'plc_controller/key': B(key, 'automation', 'plc_controller/partial/key'),
    plc_io_ai: B(() => io('sb', false)), plc_io_ai_fault: B(() => io('sb', true)), plc_io_ao: B(() => io('sc', false)), plc_io_ao_fault: B(() => io('sc', true)),
    plc_io_di: B(() => io('sw', false)), plc_io_di_fault: B(() => io('sw', true)), plc_io_do: B(() => io('so', false)), plc_io_do_fault: B(() => io('so', true)),
    plc_comm: B(() => comm(true, true, false)), plc_comm_fault: B(() => comm(false, true, false)), plc_comm_link_down: B(() => comm(true, false, false)),
    remote_io_adapter: B(() => comm(true, true, true)), remote_io_adapter_fault: B(() => comm(false, true, true)),
    fieldbus_gateway: B(() => gateway(true, false)), fieldbus_gateway_link_down: B(() => gateway(false, false)),
    fieldbus_repeater: B(() => gateway(true, true)), fieldbus_repeater_link_down: B(() => gateway(false, true)),
    fieldbus_cable: B(cableNode), fieldbus_cable_side: B(cableSide),
    data_diode: B(() => diode(true)), data_diode_link_down: B(() => diode(false)),
    cabinet_cooler: B(() => cooler('off')), cabinet_cooler_fan: B(() => cooler('fan')), cabinet_cooler_ac: B(() => cooler('ac')),
    'cabinet_cooler/fan': B(coolerFan, 'automation', 'cabinet_cooler/partial/fan'),
    telemetry_master: B(() => telemetry(true)), telemetry_master_link_down: B(() => telemetry(false)),
    historian_server: B(() => historian(false)), historian_server_busy: B(() => historian(true)),
    ups_cabinet: B(() => ups('online')), ups_cabinet_battery: B(() => ups('battery')), ups_cabinet_fault: B(() => ups('fault')),
    training_simulator: B(() => trainingCab(false), 'control'), training_simulator_running: B(() => trainingCab(true), 'control'),
    instructor_station: B(() => instructor(false), 'control'), instructor_station_active: B(() => instructor(true), 'control'),
    simulation_workstation: B(workstation),
    simulator_console: B(() => simConsole(false), 'control'), simulator_console_active: B(() => simConsole(true), 'control'),
    core_cartogram: B(() => cartogram('single', false), 'control'), core_cartogram_powered: B(() => cartogram('single', true), 'control'),
    core_cartogram_edge: B(() => cartogram('edge', false), 'control'), core_cartogram_corner: B(() => cartogram('corner', false), 'control'),
    core_cartogram_center: B(() => cartogram('center', false), 'control'),
    component_assembler: B(() => assembler(false), 'electronics'), component_assembler_working: B(() => assembler(true), 'electronics'),
    'component_assembler/head': B(assemblerHead, 'electronics', 'component_assembler/partial/head'),
    esd_valve: B(() => esd('open'), 'piping'), esd_valve_closed: B(() => esd('closed'), 'piping'), esd_valve_mid: B(() => esd('mid'), 'piping'),
    'esd_valve/stem': B(esdStem, 'piping', 'esd_valve/partial/stem'),
    radio_antenna: B(mastBase), radio_antenna_section: B(mastSection), radio_antenna_top: B(mastTop),
    'radio_antenna/yagi': B(yagi, 'automation', 'radio_antenna/partial/yagi'),
  };
  window.M6A = FUTK.machine(BUILDS, paint);
})();
