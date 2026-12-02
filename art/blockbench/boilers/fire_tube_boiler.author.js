// Lancashire fire-tube boiler, hand-authored for Blockbench (replaces the spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/boilers/fire_tube_boiler.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); FTB.paint('<repo>')
//   await FTB.exportAll('<repo>')        // every variant: .bbmodel + models/block JSON
//   FTB.preview('<repo>', 'lit')         // whole boiler in one project, for looking only
//
// Front segment (controller): local z -16..32, firing front faces north at z = -14.
// Rear segment: the next three blocks, local z -16..32, chimney uptake under block (0, +2, +1).
// Points used by code: water glasses x 0..1 / 15..16, y 11..18, z -14.9 (FireTubeBoilerRenderer);
// pressure gauge centre (8, 21.5, -15.55); safety valve escape (12, 30.5, 6); fire doors y 3.5, z -15.6.
(function () {
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/fire_tube_boiler';
  const T = {};

  // ------------------------------------------------------------------ textures, 4 px per model unit
  // Relief painting (PCART.relief): a height field lit from the top left and an albedo per material. The boiler is a
  // riveted Lancashire shell in black boiler paint over wrought plate, set in brick, with cast-iron firing fronts.
  const PAINT = [60, 62, 64];          // black boiler paint, gone dull grey
  const HEATED = [76, 70, 63];         // the same paint baked brown over the flues
  const RUST = [116, 70, 42], SCALE = [70, 72, 78], DUST = [120, 114, 104], SALT = [158, 150, 132];
  const CI = [56, 56, 58];             // cast iron, as cast, blackened
  const lift = (c, k) => [c[0] + k, c[1] + k, c[2] + k];

  // Rounded bump (rivet snap head, paint blister) of radius r and height h; wraps with the field.
  function dome(H, cx, cy, r, h) {
    for (let y = Math.floor(cy - r) - 1; y <= cy + r + 1; y++) for (let x = Math.floor(cx - r) - 1; x <= cx + r + 1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < r) H.add(x, y, h * Math.sqrt(1 - (d / r) ** 2));
    }
  }

  // Shell plate, 128 px for the 2 m tile: the plate is hammer-dressed, not flat, under a brushed skin of black boiler
  // paint baked dull brown over the flues. Where the paint let go the iron rusted (old flakes pitted, a fresh one still
  // blue-grey mill scale), rust creeps under the film round each flake and runs a little way down; a few heat
  // blisters, some burst; boot-polished scuffs on the crown; grey ash dust from the firing floor in patches.
  T.plate = () => {
    const W = 128, H = field(W, W), r = rng(11), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(12, W, W, [64, 32, 16], [1.1, 0.55, 0.25]), skin = fbm(13, W, W, [5, 2.5], [0.1, 0.06]);
    const tone = fbm(14, W, W, [64, 24], [1, 0.5]), dust = fbm(15, W, W, [32, 12, 4], [1, 0.5, 0.3]), ragged = fbm(16, W, W, [12, 6, 3], [1, 0.6, 0.35]);
    const K = new Uint8Array(W * W), R = new Float32Array(W * W), D = new Float32Array(W * W), P = new Uint8Array(W * W), SC = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) + skin(x, y));
    for (let i = 0; i < 10; i++) {
      const cx = r() * W, cy = r() * W, e = 2 + r() * r() * 9, fresh = i === 3, run = 5 + r() * 9;
      let low = cy;
      for (let y = Math.floor(cy - e * 1.6); y <= cy + e * 1.6; y++) for (let x = Math.floor(cx - e * 1.6); x <= cx + e * 1.6; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy), m = 1 - d / e + ragged(x, y) * 1.1, j = I(x, y);
        if (m > 0.35) {
          H.add(x, y, -0.5); K[j] = fresh ? 2 : 1; D[j] = Math.min(1, (m - 0.35) * 2.5); low = Math.max(low, y);
          if (!fresh && D[j] > 0.5 && r() < 0.05) { H.add(x, y, -0.8); P[j] = 1; }
        } else if (m > 0.05) R[j] = Math.max(R[j], 0.42 * (m - 0.05) / 0.3);
      }
      if (!fresh) {
        const rx = cx + (r() - 0.5) * e;
        for (let t = 0; t < run; t++) {
          const j = I(rx + Math.sin(t * 0.35) * 0.7, low + 1 + t);
          R[j] = Math.max(R[j], 0.4 * (1 - t / run));
        }
      }
    }
    for (let i = 0; i < 7; i++) {
      const cx = r() * W, cy = r() * W, br = 1.1 + r() * 1.2, burst = r() < 0.35;
      dome(H, cx, cy, br, 0.7);
      if (burst) { H.add(cx, cy, -0.9); K[I(cx, cy)] = 3; R[I(cx, cy + 1)] = Math.max(R[I(cx, cy + 1)], 0.3); }
    }
    for (let i = 0; i < 4; i++) {
      const cx = r() * W, cy = r() * W, a = r() * Math.PI, len = 8 + r() * 10;
      for (let t = -len / 2; t < len / 2; t++) for (let o = -2; o <= 2; o++) {
        const j = I(cx + Math.cos(a) * t - Math.sin(a) * o, cy + Math.sin(a) * t + Math.cos(a) * o);
        SC[j] = Math.max(SC[j], (1 - Math.abs(o) / 2.5) * (1 - Math.abs(t) / (len / 2)));
      }
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = mix(PAINT, HEATED, smooth(-0.3, 0.9, tone(x, y)));
      if (SC[i] > 0) c = mix(c, [86, 86, 86], SC[i] * 0.3);
      if (K[i] === 1) c = P[i] ? [48, 32, 24] : mix([94, 58, 38], [70, 46, 32], smooth(0.1, 0.9, D[i]) * 0.8);
      else if (K[i] === 2) c = mix(SCALE, [104, 66, 42], smooth(0.5, 0, D[i]) * 0.7);
      else if (K[i] === 3) c = [98, 60, 38];
      else if (R[i] > 0) c = mix(c, [96, 62, 42], Math.min(0.6, R[i]));
      const ds = smooth(0.15, 0.85, dust(x, y));
      return ds > 0 ? mix(c, DUST, ds * 0.3) : c;
    }, 0.6, { cavity: 0.15, gloss: 0.15 });
  };
  // Lap seams of the shell rings: every seam of the model lies on z = 0 (mod 16), so on this 1 m tile the seam band is
  // the strip within 3.2 px of the tile edge, across x on the side facets and across y on the crown. One row of snap
  // heads 1.33 units apart on that line, the caulked edge of the outer plate beside it; a few rivets weep boiler
  // salts and rust (down the band on the sides, a crust round the head on the crown). The rest of the tile is plate.
  T.rivets = () => {
    const W = 64, N = 12, H = field(W, W), r = rng(12), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(16, W, W, [32, 16], [0.7, 0.3]), skin = fbm(17, W, W, [5, 2.5], [0.1, 0.06]), tone = fbm(18, W, W, [32, 12], [1, 0.5]);
    const HEAD = new Float32Array(W * W), WEEP = new Float32Array(W * W), RING = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) + skin(x, y));
    for (const alongX of [false, true]) {
      const at = (s, a) => (alongX ? [s, a] : [a, s]);
      for (let s = 0; s < W; s++) for (let o = -5; o < 5; o++) {
        const a = o + 0.5, [x, y] = at(s, o);
        if (a > 2 && a < 2.8) H.add(x, y, -0.6);       // caulking groove
        else if (a >= 2.8) H.add(x, y, -0.25);         // the inner plate, one plate thickness lower
      }
      for (let k = 0; k < N; k++) {
        const s0 = (k + 0.5) * W / N + (r() - 0.5) * 0.5, a0 = (r() - 0.5) * 0.4, rad = 1.7 + r() * 0.3, weep = r() < 0.15, len = 3 + r() * 5;
        for (let s = Math.floor(s0) - 4; s <= s0 + 4; s++) for (let o = -4; o <= 3; o++) {
          const d = Math.hypot(s + 0.5 - s0, o + 0.5 - a0), [x, y] = at(s, o), i = I(x, y);
          if (d < rad) { H.add(x, y, 1.3 * Math.sqrt(1 - (d / rad) ** 2)); HEAD[i] = Math.max(HEAD[i], 1 - d / rad); } else if (d < rad + 0.9) RING[i] = 1;
          if (weep && d < rad + 1.2 && d > rad * 0.6) WEEP[i] = Math.max(WEEP[i], alongX ? 0.45 : 0.3);
        }
        if (weep && !alongX) for (let t = 0; t < len; t++) for (let o = -1; o <= 0; o++) {
          const [x, y] = at(s0 + rad + t, o + Math.round(Math.sin(t * 0.5) * 0.4)), i = I(x, y);
          WEEP[i] = Math.max(WEEP[i], 0.6 * (1 - t / len)); H.add(x, y, 0.1);
        }
      }
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = mix(lift(PAINT, -4), HEATED, smooth(-0.3, 0.9, tone(x, y)));
      if (HEAD[i] > 0) c = mix(c, [80, 80, 82], HEAD[i] * 0.6);
      if (RING[i]) c = shade(c, 0.82);
      if (WEEP[i] > 0) c = mix(c, WEEP[i] > 0.35 ? SALT : RUST, Math.min(0.6, WEEP[i]));
      return c;
    }, 0.6, { cavity: 0.15, gloss: 0.3 });
  };

  // The front end plate and the furnace mouth rings are discs of eight boxes turned in 22.5 degree steps, so their
  // textures must look the same turned by 22.5 degrees: the large forms are radial and shaded by hand (a baked light
  // would turn with the boxes), only small marks go through the light, and rivet counts are multiples of 16.
  function radial(W, profile, rivets, seed, albedo) {
    const H = field(W, W), r = rng(seed), C = W / 2, skin = fbm(seed + 1, W, W, [5, 2.5], [0.1, 0.06]);
    const HEAD = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, skin(x, y));
    for (const [n, rr, rad] of rivets) for (let k = 0; k < n; k++) {
      const a = (k + 0.5) / n * Math.PI * 2, cx = C + rr * Math.cos(a), cy = C + rr * Math.sin(a);
      for (let y = Math.floor(cy) - 4; y <= cy + 4; y++) for (let x = Math.floor(cx) - 4; x <= cx + 4; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < rad) { H.add(x, y, 1.3 * Math.sqrt(1 - (d / rad) ** 2)); HEAD[wrap(y, W) * W + wrap(x, W)] = Math.max(HEAD[wrap(y, W) * W + wrap(x, W)], 1 - d / rad); }
      }
    }
    for (let i = 0; i < W / 5; i++) {
      const cx = r() * W, cy = r() * W, pr = 0.6 + r() * 0.8;
      for (let y = Math.floor(cy) - 2; y <= cy + 2; y++) for (let x = Math.floor(cx) - 2; x <= cx + 2; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < pr) H.add(x, y, -1 * (1 - d / pr));
      }
    }
    return bake(H, (x, y) => {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C) / C, [c, k] = albedo(d, HEAD[wrap(y, W) * W + wrap(x, W)], x, y);
      return shade(c, k * profile(d));
    }, 0.55, { cavity: 0.12, gloss: 0.3 });
  }
  // Front end plate: flat plate, the rivet circle of the angle ring, the caulked edge of the ring outside it, the
  // knuckle of the flanged edge catching the light and the flange falling away into shadow.
  T.end_plate = () => radial(128, (d) => {
    if (d < 0.895) return 1;
    if (d < 0.918) return 0.72 + 0.28 * Math.abs(d - 0.906) / 0.012;
    if (d < 0.932) return 1;
    if (d < 0.968) return 1 + 0.32 * Math.sin(Math.PI * (d - 0.932) / 0.036);
    return Math.max(0.32, 1 - (d - 0.968) * 14);
  }, [[48, 56, 1.8]], 101, (d, head) => [mix(PAINT, [78, 76, 72], smooth(0.75, 0.97, d) * 0.5 + head * 0.6), 1]);
  // Furnace mouth: the furnace tube flanged out and riveted to the end plate. The rounded lip is burnt brown and
  // sooted by the fire door, the flat ring keeps its paint, a shadow line where it meets the end plate.
  T.flue_mouth = () => radial(64, (d) => {
    if (d < 0.7) return 0.85;
    if (d < 0.8) return Math.min(1.08, 0.8 + 0.4 * Math.sin(Math.PI * (d - 0.7) / 0.1) - (d > 0.765 ? 0.25 * (d - 0.765) / 0.035 : 0));
    if (d < 0.93) return 1;
    if (d < 0.955) return 1.18;
    return Math.max(0.5, 0.85 - (d - 0.955) * 6);
  }, [[16, 27.6, 2.1]], 111, (d, head, x, y) => {
    if (d < 0.7) return [[54, 50, 46], 1];
    const burnt = smooth(0.92, 0.74, d);
    let c = mix(PAINT, [84, 70, 58], burnt);
    c = mix(c, [30, 28, 26], smooth(0.78, 0.71, d) * 0.3);
    const lip = d > 0.72 && d < 0.93;
    if (lip && d < 0.85) c = mix(c, [30, 28, 26], 0.4 * smooth(0.85, 0.72, d));        // soot over the inner half of the lip
    for (const [fx, fy, fr] of FLAKES) if (Math.hypot(x + 0.5 - fx, y + 0.5 - fy) < fr) c = mix(c, [96, 62, 44], 0.65);   // burnt paint flaked to rust
    if (head > 0) c = mix(c, [92, 92, 90], 0.7);                                  // rivet heads stay neutral grey
    return [c, 1 + head * 0.35];
  });
  const FLAKES = (() => { const r = rng(112), f = []; for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, d = (0.76 + r() * 0.14) * 32; f.push([32 + d * Math.cos(a), 32 + d * Math.sin(a), 0.8 + r() * 0.9]); } return f; })();

  // ------------------------------------------------------------------ fittings atlas
  // Atlas of one-off parts. The rectangles are in the 64 px layout the model maps by (A, size 64); the PNG is painted
  // at 128 px, every part at twice its rectangle, so the UVs keep pointing at the same parts.
  const A = {
    door: [0, 0, 12, 9], door_wrecked: [12, 0, 12, 9], nameplate: [24, 0, 14, 7], dial: [40, 0, 10, 10],
    glass: [52, 0, 2, 14], glass_soot: [54, 0, 2, 14], mudhole: [0, 10, 12, 5], soot_door: [12, 10, 8, 6],
    back_door: [20, 10, 10, 8], slot_glow: [30, 10, 1, 5], pit: [32, 24, 12, 12], pit_glow: [44, 24, 12, 12],
  };
  const S = 2;
  // One part baked on its own: hf/af/ef in part pixels (height, albedo, optional self-lit colour), clamped at the part
  // edge so the light does not wrap round from the far side, then copied into the atlas at the part's place.
  function part(atlas, key, hf, af, ef, k = 0.6, o = {}) {
    const [ax, ay, aw, ah] = A[key].map((v) => v * S), M = 3, H = field(aw + 2 * M, ah + 2 * M);
    const cl = (v, n) => Math.max(0, Math.min(n - 1, v - M));
    for (let y = 0; y < ah + 2 * M; y++) for (let x = 0; x < aw + 2 * M; x++) H.set(x, y, hf(cl(x, aw), cl(y, ah)));
    const im = bake(H, (x, y) => af(cl(x, aw), cl(y, ah)), k, Object.assign({}, o, ef ? { emit: (x, y) => ef(cl(x, aw), cl(y, ah)) } : {}));
    for (let y = 0; y < ah; y++) for (let x = 0; x < aw; x++) {
      const i = ((y + M) * im.w + x + M) * 4;
      put(atlas, ax + x, ay + y, [im.d[i], im.d[i + 1], im.d[i + 2]]);
    }
  }
  const sand = (seed, w, h) => fbm(seed, w, h, [3, 1.5], [0.4, 0.3]);   // the sand skin of a casting

  // Fire door, 24x18: cast-iron door with a raised border, the sliding air register (slots in the columns the glow
  // decals use), two forged hinge straps from the left edge, the latch keeper on the right worn bright by the hand,
  // soot breathing out over the top, the bottom bead scraped by the shovel. Wrecked: cracked across, scorched, rusted.
  function fireDoor(atlas, key, wrecked) {
    const w = 24, h = 18, r = rng(wrecked ? 131 : 121), sk = sand(wrecked ? 132 : 122, 24, 24), heat = fbm(wrecked ? 133 : 123, 24, 24, [8, 4], [1, 0.5]);
    const slot = (x, y) => y >= 4 && y <= 13 && [6, 10, 14, 18].some((c) => x === c || x === c + 1);
    const strap = (x, y) => x <= 6 - (y === 2 || y === 5 || y === 12 || y === 15 ? 1 : 0) && ((y >= 2 && y <= 5) || (y >= 12 && y <= 15));
    const crack = (x, y) => wrecked && Math.abs(x - (6 + y * 0.55 + Math.sin(y * 1.3) * 1.2)) < 0.7;
    const scrape = new Set();
    for (let i = 0; i < 5; i++) scrape.add(Math.floor(3 + r() * 18));
    const hf = (x, y) => {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y);
      let v = sk(x, y);
      if (e === 0) v += 0.8; else if (e === 1) v += 1.3; else if (x >= 4 && x <= 20 && y >= 3 && y <= 14) v += 0.8;
      if (slot(x, y)) v = -2.5;
      if (strap(x, y)) v = 1.9 + sk(x, y) * 0.3;
      if (Math.hypot(x - 3.5, y - 3.5) < 1.2 || Math.hypot(x - 3.5, y - 13.5) < 1.2) v += 0.7;
      if (x >= 20 && x <= 22 && y >= 7 && y <= 10) v += 1.6;
      if (crack(x, y)) v -= 2.4;
      return v;
    };
    const af = (x, y) => {
      if (slot(x, y)) return [16, 14, 13];
      let c = mix(CI, [84, 62, 50], smooth(0.1, 0.8, heat(x, y)) * 0.5);
      if (strap(x, y)) c = [66, 66, 68];
      if (x >= 20 && x <= 22 && y >= 7 && y <= 10) c = y === 7 ? [168, 166, 162] : [128, 126, 124];
      if (y === h - 1 && scrape.has(x)) c = [112, 110, 106];
      c = mix(c, [26, 24, 23], smooth(5, 0, y) * 0.6);
      if (wrecked) {
        c = mix(c, [26, 24, 22], 0.35 + smooth(0.3, -0.3, heat(x, y)) * 0.3);
        if (heat(x, y) > 0.25) c = mix(c, RUST, 0.55);
        if (crack(x, y)) c = [12, 11, 10];
      }
      return c;
    };
    part(atlas, key, hf, af);
  }

  // Maker's plate, 28x14: oval cast brass on the black end plate, a raised bead round the rim and three lines of raised
  // letters, the high spots rubbed bright, grime and green in the hollows.
  const GLYPHS = ['111101101', '110101110', '111100111', '101111101', '111001111', '100100111', '111101111', '011101110', '111010010', '101101111'];
  function nameplate(atlas) {
    const w = 28, h = 14, r = rng(141), sk = sand(142, 32, 16), L = new Uint8Array(w * h);
    for (const [y0, x0, n] of [[3, 7, 4], [7, 4, 6], [11, 9, 3]]) for (let i = 0; i < n; i++) {
      const g = GLYPHS[Math.floor(r() * GLYPHS.length)];
      for (let j = 0; j < 9; j++) { const y = y0 + Math.floor(j / 3) - 1; if (g[j] === '1' && y < h) L[y * w + x0 + i * 4 + (j % 3)] = 1; }
    }
    const e = (x, y) => ((x + 0.5 - 14) / 14) ** 2 + ((y + 0.5 - 7) / 7) ** 2;
    const hf = (x, y) => {
      const v = e(x, y);
      if (v > 1) return 0;
      let z = 0.8 + sk(x, y) * 0.08;
      if (v > 0.62) z += 0.9 * Math.sin(Math.PI * (v - 0.62) / 0.38);
      if (L[y * w + x]) z += 0.9;
      return z;
    };
    const af = (x, y) => {
      const v = e(x, y);
      if (v > 1) return PAINT;
      if (L[y * w + x]) return [212, 178, 108];
      if (v > 0.62) return mix([200, 166, 96], [150, 116, 60], v > 0.85 ? 0.5 : 0);
      return mix([128, 96, 50], [88, 94, 64], smooth(0.1, 0.7, sk(x, y)) * 0.35);
    };
    part(atlas, 'nameplate', hf, af, null, 0.55, { gloss: 0.25 });
  }

  // Bourdon gauge dial, 20x20 (spare in the atlas): white enamel, 0..1.6 MPa over 270 degrees, red line at 1.2 MPa,
  // black needle, brass bezel.
  function dial(atlas) {
    const C = 10, ticks = [];
    for (let k = 0; k <= 16; k++) ticks.push((225 - k * 270 / 16) * Math.PI / 180);
    const hf = (x, y) => { const d = Math.hypot(x + 0.5 - C, y + 0.5 - C); return d > 9 ? 1.2 * Math.sin(Math.PI * Math.min(1, (d - 9) / 1.4)) + 0.4 : 0; };
    const af = (x, y) => {
      const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy), a = Math.atan2(-dy, dx);
      if (d > 9) return [176, 140, 76];
      let c = [228, 222, 204];
      ticks.forEach((t, k) => {
        const da = Math.abs(Math.atan2(Math.sin(a - t), Math.cos(a - t))) * d;
        if (da < 0.5 && d > (k % 2 ? 7 : 5.8) && d < 8.2) c = k === 12 ? [190, 30, 26] : [36, 34, 32];
      });
      const na = (225 - 7.4 * 270 / 16) * Math.PI / 180, along = dx * Math.cos(na) - dy * Math.sin(na), off = Math.abs(dx * Math.sin(na) + dy * Math.cos(na));
      if (along > -1.5 && along < 7 && off < 0.6) c = [30, 30, 32];
      if (d < 1.2) c = [40, 40, 40];
      return c;
    };
    part(atlas, 'dial', hf, af, null, 0.5, { gloss: 0.3 });
  }

  // Gauge glass, 4x28: a round glass tube, the window's highlight down one side; the water column is drawn over it by
  // the renderer. Sooted: the tube blackened by the explosion, a crack catching the light.
  function glasses(atlas) {
    const r = rng(151), cols = [[118, 134, 140], [214, 228, 232], [166, 184, 190], [100, 114, 120]];
    const [gx, gy] = [A.glass[0] * S, A.glass[1] * S], [sx, sy] = [A.glass_soot[0] * S, A.glass_soot[1] * S];
    for (let y = 0; y < 28; y++) for (let x = 0; x < 4; x++) {
      put(atlas, gx + x, gy + y, mix(cols[x], [236, 244, 246], y > 2 && y < 7 && x === 1 ? 0.5 : 0));
      let s = mix([46, 42, 38], [28, 26, 24], (x + (y % 5 === 0 ? 1 : 0)) / 4);
      if (Math.abs(x - 1.5 - Math.sin(y * 0.7) * 1.4) < 0.5 && y > 8 && y < 22) s = [96, 94, 90];
      put(atlas, sx + x, sy + y, shade(s, 1 + (r() - 0.5) * 0.1));
    }
  }

  // Mud-hole door, 24x10: oval cast cover with a rim, the boss under the dog, white and rust weeping from the joint at
  // the bottom.
  function mudhole(atlas) {
    const sk = sand(161, 24, 24), wp = fbm(162, 24, 24, [6, 3], [1, 0.5]), e = (x, y) => ((x + 0.5 - 12) / 12) ** 2 + ((y + 0.5 - 5) / 5) ** 2;
    const hf = (x, y) => {
      const v = e(x, y);
      if (v > 1) return 0;
      let z = 1 + sk(x, y) * 0.3;
      if (v > 0.6) z += 0.6 * Math.sin(Math.PI * (v - 0.6) / 0.4);
      if (Math.hypot((x + 0.5 - 12) / 2, y + 0.5 - 5) < 2.4) z += 0.8;
      return z;
    };
    const af = (x, y) => {
      const v = e(x, y);
      const leak = smooth(6, 9, y) * smooth(0.45, 0.9, v + 0.3) * smooth(-0.2, 0.3, wp(x, y));
      const c = v > 1 ? PAINT : v > 0.6 ? [70, 72, 74] : CI;
      return leak > 0 ? mix(c, wp(x * 2, y * 2) > 0 ? SALT : RUST, leak * 0.6) : c;
    };
    part(atlas, 'mudhole', hf, af);
  }

  // Flue cleaning doors in the brickwork: a cast frame, the door recessed in it, the handle knob on the right, soot
  // leaking out at the top joint.
  function smallDoor(atlas, key, seed) {
    const w = A[key][2] * S, h = A[key][3] * S, sk = sand(seed, 32, 32);
    const knob = (x, y) => Math.hypot(x + 0.5 - (w - 4), y + 0.5 - h / 2) < 1.4;
    const hf = (x, y) => {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y);
      let v = sk(x, y) + (e < 2 ? 1.2 : e === 2 ? -0.6 : 0.4);
      if (knob(x, y)) v += 1.5;
      return v;
    };
    const af = (x, y) => {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y), c = knob(x, y) ? [140, 140, 142] : e === 2 ? [22, 20, 19] : CI;
      return mix(c, [24, 22, 21], smooth(h * 0.45, 0, y) * (e < 2 ? 0.7 : 0.45));
    };
    part(atlas, key, hf, af);
  }

  // Ash pit seen through the front, 24x24: the underside of the fire bars across the top, darkness, the ash heap.
  // Lit: the fire shows between the bars, the pit is lit red from above and embers lie in the ash.
  function pit(atlas, key, lit) {
    const w = 24, r = rng(lit ? 171 : 172), ash = fbm(173, 24, 24, [4, 2], [1, 0.6]), ember = new Set();
    for (let i = 0; i < 14; i++) ember.add(Math.floor(r() * 24) + 24 * Math.floor(17 + r() * 7));
    const heap = (x) => 22 - 5.2 * Math.cos((x + 0.5 - 12) / 12);
    const bar = (x, y) => y < 6 && (x >> 1) % 2 === 0;
    const hf = (x, y) => (bar(x, y) ? 1.5 - Math.abs(y - 2.5) * 0.2 : y < 6 ? -3 : y > heap(x) - 1 ? 1 + ash(x, y) * 1.4 - (y - heap(x)) * 0.1 : -3);
    const af = (x, y) => {
      if (bar(x, y)) return lit ? [70, 40, 30] : [40, 38, 36];
      if (y < 6) return [12, 10, 10];
      if (y > heap(x) - 1) return mix([98, 94, 88], [70, 66, 62], smooth(-0.3, 0.4, ash(x, y)));
      return lit ? mix([62, 26, 10], [20, 12, 10], (y - 6) / 12) : [14, 12, 12];
    };
    const ef = lit ? (x, y) => {
      if (bar(x, y)) return null;
      if (y < 6) return mix([255, 196, 90], [255, 120, 30], Math.abs(y - 2.5) / 3);
      if (y > heap(x) - 1) return ember.has(y * w + x) ? [255, 150, 50] : null;
      return mix([150, 52, 16], [44, 16, 8], (y - 6) / 12);
    } : null;
    part(atlas, key, hf, af, ef, 0.6);
  }

  T.fittings = () => {
    const im = img(64 * S, 64 * S);
    fireDoor(im, 'door', false);
    fireDoor(im, 'door_wrecked', true);
    nameplate(im);
    dial(im);
    glasses(im);
    mudhole(im);
    smallDoor(im, 'soot_door', 181);
    smallDoor(im, 'back_door', 182);
    const gx = A.slot_glow[0] * S, gy = A.slot_glow[1] * S;
    for (let y = 0; y < 10; y++) for (let x = 0; x < 2; x++) put(im, gx + x, gy + y, shade(mix([255, 238, 176], [255, 136, 36], Math.abs(y - 4.5) / 4.5), x ? 0.9 : 1));
    pit(im, 'pit', false);
    pit(im, 'pit_glow', true);
    return im;
  };

  const MAT = {
    plate: { tex: 'fire_tube_boiler/plate', P: 32 }, rivets: { tex: 'fire_tube_boiler/rivets', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { fit: { tex: 'fire_tube_boiler/fittings', size: 64, rects: A } }),
    { particle: 'fire_tube_boiler/plate' });



  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // ------------------------------------------------------------------ the boiler
  const SHELL_R = 15, CX = 8, CY = 8, FURNACES = [1.5, 14.5], FY = 3, GLASSES = [0.5, 15.5];

  // The front segment shows the wall ends at z0; the rear segment hides both ends (front segment / back wall).
  function setting(m, z0, z1, buckstays, sootDoorZ, showFront) {
    const ends = showFront ? ['south'] : ['south', 'north'];
    m.box('setting_w', [-15, -16, z0], [-7, 6, z1], 'brick', { hide: ['east', 'down', ...ends] });
    m.box('setting_e', [23, -16, z0], [31, 6, z1], 'brick', { hide: ['west', 'down', ...ends] });
    m.box('coping_w', [-15.5, 6, z0 - (showFront ? 0.5 : 0)], [-6.5, 7, z1], 'ci', { hide: ['down', ...ends] });
    m.box('coping_e', [22.5, 6, z0 - (showFront ? 0.5 : 0)], [31.5, 7, z1], 'ci', { hide: ['down', ...ends] });
    for (const z of buckstays) {
      m.box(`buckstay_w${z}`, [-16, -16, z], [-15, 7, z + 1.5], 'ci', { hide: ['east', 'down'] });
      m.box(`buckstay_e${z}`, [31, -16, z], [32, 7, z + 1.5], 'ci', { hide: ['west', 'down'] });
    }
    m.decal('soot_door_w', [-16, -11, sootDoorZ], [-15, -8, sootDoorZ + 4], 'ci', 'west', 'soot_door', { hide: ['east'] });
    m.decal('soot_door_e', [31, -11, sootDoorZ], [32, -8, sootDoorZ + 4], 'ci', 'east', 'soot_door', { hide: ['west'] });
  }

  function seam(m, name, z0, z1, cull) {
    m.prism(name, 'z', [CX, CY], SHELL_R + 0.3, z0, z1, 'rivets', { cullY: cull });
  }

  function front(state) {
    const m = mk(), lit = state === 'lit', wrecked = state === 'exploded';
    const shell = wrecked ? 'torn' : 'plate';
    m.prism('shell', 'z', [CX, CY], SHELL_R, -13.4, 32, shell, { cullY: 6.5 });
    seam(m, 'seam_a', -0.8, 0.8, 6.5);
    seam(m, 'seam_b', 15.2, 16.8, 6.5);
    seam(m, 'seam_c', 31.2, 32, 6.5);
    m.disc('end_plate', 'z', [CX, CY], 15.6, -14.2, -13.2, shell, wrecked ? 'material/torn' : 'fire_tube_boiler/end_plate', 'north');
    setting(m, -14, 32, [-12, 8, 26], 10, true);

    // front brickwork below the shell with the two ash-pit openings
    const W = (n, f, t, hide) => m.box(n, f, t, 'brick', { hide: (hide || []).concat(['south']) });
    W('front_pier_w', [-7, -16, -14], [-1.5, -7, -5.5], ['down']);
    W('front_pier_m', [4.5, -16, -14], [11.5, -7, -5.5], ['down']);
    W('front_pier_e', [17.5, -16, -14], [23, -7, -5.5], ['down']);
    for (const c of FURNACES) {
      W(`pit_sill_${c}`, [c - 3, -16, -14], [c + 3, -14, -5.5], ['down', 'east', 'west']);
      W(`pit_head_${c}`, [c - 3, -8, -14], [c + 3, -7, -5.5], ['up', 'east', 'west']);
      m.decal(lit ? `glow_pit_${c}` : `pit_${c}`, [c - 3, -14, -6], [c + 3, -8, -5.5], 'soot', 'north', lit ? 'pit_glow' : 'pit',
        { hide: ['south', 'east', 'west', 'up', 'down'] });
    }
    m.box('front_bearer', [-15.5, -7, -14.6], [31.5, -6, -11], 'ci', { hide: ['down', 'south'] });
    // brick closing the corners between the round end plate and the side walls, set back behind the plate
    m.box('front_fill', [-7, -6, -13.2], [23, 6, -11], 'brick', { hide: ['south', 'down', 'east', 'west'] });

    // firing fronts
    FURNACES.forEach((c, i) => {
      m.disc(`flue_mouth_${i}`, 'z', [c, FY], 5.5, -14.7, -14.2, 'ci', 'fire_tube_boiler/flue_mouth', 'north');
      m.box(`firing_front_${i}`, [c - 4, -0.5, -15.1], [c + 4, 7, -14.7], 'ci', { hide: ['south'], split: '' });
      const swing = wrecked && i === 1;
      m.decal(`fire_door_${i}`, [c - 3, 1.5, -15.6], [c + 3, 6, -15.1], 'ci', 'north', wrecked ? 'door_wrecked' : 'door',
        { hide: ['south'], rot: swing ? { axis: 'y', angle: 45, origin: [c + 3, 3.5, -15.35] } : undefined });
      if (!swing) {
        m.box(`door_hinge_${i}a`, [c + 3, 2, -15.7], [c + 3.6, 2.8, -15], 'ci', { split: '' });
        m.box(`door_hinge_${i}b`, [c + 3, 4.7, -15.7], [c + 3.6, 5.5, -15], 'ci', { split: '' });
        m.box(`door_latch_${i}`, [c - 3.2, 3.4, -16], [c - 2.2, 4.1, -15.6], 'st', { split: '' });
      }
      m.box(`dead_plate_${i}`, [c - 3.5, 0.7, -16], [c + 3.5, 1.3, -15.1], 'ci', { split: '' });
      if (lit) {
        for (const p of [3, 5, 7, 9]) {
          const x1 = c + 3 - p / 2, x0 = x1 - 0.5;
          m.decal(`glow_slot_${i}_${p}`, [x0, 2.5, -15.64], [x1, 5, -15.6], 'ci', 'north', 'slot_glow',
            { hide: ['south', 'east', 'west', 'up', 'down'] });
        }
      }
    });

    // water gauges: two, as the rules require; the water column is drawn by FireTubeBoilerRenderer
    GLASSES.forEach((g, i) => {
      m.decal(`glass_${i}`, [g - 0.5, 11, -14.9], [g + 0.5, 18, -14.5], 'br', 'north', wrecked ? 'glass_soot' : 'glass', { hide: ['south'] });
      for (const [k, y] of [['top', 18], ['bottom', 9]]) {
        m.box(`glass_cock_${k}_${i}`, [g - 1, y, -15.3], [g + 1, y + 2, -14.2], 'br', { hide: ['south'], split: '' });
        m.box(`glass_handle_${k}_${i}`, [g + 1, y + 0.7, -15.1], [g + 2.6, y + 1.3, -14.7], 'st', { split: '' });
      }
      m.box(`glass_guard_${i}a`, [g - 1, 11, -15.2], [g - 0.75, 18, -15], 'br', { split: '' });
      m.box(`glass_guard_${i}b`, [g + 0.75, 11, -15.2], [g + 1, 18, -15], 'br', { split: '' });
    });

    // pressure gauge on its syphon, maker's plate, mud-hole door
    m.box('gauge_syphon', [7.6, 13.6, -14.8], [8.4, 18.2, -14.2], 'br', { split: '' });
    m.box('gauge_cock', [7.1, 15.6, -15.1], [8.9, 16.8, -14.2], 'gm', { split: '' });
    if (!wrecked) {
      m.disc('gauge_case', 'z', [8, 21.5], 3.5, -15.4, -14.4, 'br', 'material/brass_disc', 'north');
      m.plate('gauge_dial', [5.5, 19, -15.55], [10.5, 24, -15.5], 'br', 'north', 'material/gauge_dial',
        { hide: ['south', 'east', 'west', 'up', 'down'] });
    }
    m.decal('nameplate', [4.5, 10, -14.4], [11.5, 13.5, -14.2], 'br', 'north', 'nameplate', { hide: ['south'] });
    m.decal('mudhole', [5, -5.5, -14.5], [11, -3, -14.2], 'ci', 'north', 'mudhole', { hide: ['south'] });
    m.box('mudhole_dog', [4.5, -4.6, -14.9], [11.5, -3.9, -14.5], 'st', { split: '' });
    m.box('mudhole_nut', [7.5, -4.8, -15.2], [8.5, -3.7, -14.9], 'st', { split: '' });

    if (!wrecked) {
      // manhole on the crown
      m.box('manhole_ring', [3, 22, -11.5], [13, 23.4, -2.5], 'plate', { hide: ['down'], split: '' });
      m.box('manhole_cover', [4, 23.4, -10.5], [12, 24.2, -3.5], 'ci', { hide: ['down'], split: '' });
      for (const z of [-9, -5.7]) {
        m.box(`manhole_dog_${z}`, [3.5, 24.2, z], [12.5, 25, z + 0.7], 'st', { split: '' });
        m.box(`manhole_nut_${z}`, [7.5, 25, z - 0.15], [8.5, 25.8, z + 0.85], 'st', { split: '' });
      }
      // lever safety valve: seating, gunmetal body, escape pipe, lever on a fulcrum strut, weight at the end
      m.box('sv_seating', [4.5, 22, 2], [11.5, 23.6, 10], 'ci', { hide: ['down'], split: '' });
      m.box('sv_body', [5.5, 23.6, 3.5], [10.5, 27, 8.5], 'gm', { split: '' });
      m.box('sv_spindle', [7.5, 27, 5.5], [8.5, 28, 6.5], 'st', { split: '' });
      m.box('sv_branch', [10.5, 24.6, 5.2], [12, 26, 6.8], 'gm', { split: '' });
      m.box('sv_escape', [11.2, 24.6, 5.2], [12.8, 30.5, 6.8], 'br', { split: '' });
      m.box('sv_strut', [7.4, 23.6, 2.2], [8.6, 28.8, 3.2], 'ci', { split: '' });
      m.box('sv_lever', [7.6, 28, 2], [8.4, 28.8, 22], 'st', { split: '' });
      m.box('sv_weight', [6, 24.5, 18], [10, 28, 21.5], 'ci', { split: '' });
    } else {
      m.box('rupture', [3, 22.9, -8], [13, 23.3, 26], 'soot', { hide: ['down'], split: '' });
      m.box('flap_w', [0, 22, -6], [3, 30, 24], 'torn', { rot: { axis: 'z', angle: 22.5, origin: [2, 23, 8] } });
      m.box('flap_e', [13, 22, -6], [16, 30, 24], 'torn', { rot: { axis: 'z', angle: -22.5, origin: [14, 23, 8] } });
    }
    // junction (stop) valve to the steam main
    m.box('jv_seating', [3, 22, 23], [13, 23.8, 32], 'ci', { hide: ['down', 'south'], split: '' });
    m.box('jv_body', [4.5, 23.8, 24], [11.5, 28, 31], 'ci', { split: '' });
    m.box('jv_outlet', [5, 24.2, 31], [11, 27.6, 32], 'ci', { hide: ['south'], split: '' });
    m.box('jv_bonnet', [5.5, 28, 25], [10.5, 29.5, 30], 'ci', { split: '' });
    m.box('jv_spindle', [7.6, 29.5, 27.1], [8.4, 31, 27.9], 'st', { split: '' });
    m.wheelY('jv_wheel', 8, 31.4, 27.5, 3, 'red');
    return m;
  }

  function rear(state) {
    const m = mk(), wrecked = state === 'exploded', shell = wrecked ? 'torn' : 'plate';
    m.prism('shell', 'z', [CX, CY], SHELL_R, -16, 26, shell, { cullY: 6.5 });
    seam(m, 'seam_a', -16, -15.2, 6.5);
    seam(m, 'seam_b', -0.8, 0.8, 6.5);
    seam(m, 'seam_c', 15.2, 16.8, 6.5);
    setting(m, -16, 27, [4, 20], 12);
    m.box('back_wall', [-15, -16, 27], [31, 7, 31], 'brick', { hide: ['down', 'north'] });
    m.box('back_bridge', [-8, 7, 26], [24, 24, 31], 'brick', { hide: ['down'] });
    const up = wrecked ? { rot: { axis: 'x', angle: 22.5, origin: [8, 24, 29] }, split: '' } : {};
    m.box('uptake', [0, 24, 18], [16, 31, 31], 'brick', Object.assign({ hide: ['down'] }, up));
    m.box('uptake_flange', [-0.5, 31, 17.5], [16.5, 32, 31.5], 'ci', Object.assign({}, up, { split: '' }));
    if (!wrecked) {
      m.box('damper_frame', [16, 25, 20], [16.6, 30, 29], 'ci', { hide: ['west'], split: '' });
      m.box('damper_lever', [16.6, 29, 19], [17.2, 29.6, 30], 'st', { split: '' });
      m.box('damper_weight', [16.6, 27, 28], [18.2, 29, 30], 'ci', { split: '' });
    }
    m.decal('flue_door_w', [0, -13, 31], [5, -9, 32], 'ci', 'south', 'back_door', { hide: ['north'] });
    m.decal('flue_door_e', [11, -13, 31], [16, -9, 32], 'ci', 'south', 'back_door', { hide: ['north'] });
    m.box('blowdown_cock', [6.5, -14, 31], [9.5, -11.5, 32], 'gm', { hide: ['north'], split: '' });
    m.box('blowdown_key', [9.5, -12.9, 31.3], [12, -12.4, 31.8], 'st', { split: '' });
    if (wrecked) {
      m.box('rupture', [3, 22.9, -16], [13, 23.3, 20], 'soot', { hide: ['down'], split: '' });
      return m;
    }
    // high-steam low-water valve on the crown
    m.box('hslw_seating', [4.5, 22, 1.5], [11.5, 23.6, 8.5], 'ci', { hide: ['down'], split: '' });
    m.box('hslw_body', [5.5, 23.6, 2.5], [10.5, 26.5, 7.5], 'gm', { split: '' });
    m.box('hslw_cap', [7, 26.5, 4], [9, 27.5, 6], 'st', { split: '' });
    m.box('hslw_lever', [7.6, 27, 5], [8.4, 27.6, 13], 'st', { split: '' });
    m.box('hslw_weight', [6.8, 25, 11], [9.2, 27, 13], 'ci', { split: '' });
    // feed check valve on the shell side, feed pipe down into the setting
    m.box('feed_check', [21.5, 12, 2], [25.5, 16, 7], 'gm', { split: '' });
    m.box('feed_bonnet', [22.5, 16, 3.5], [24.5, 17.5, 5.5], 'gm', { split: '' });
    m.box('feed_spindle', [23.2, 17.5, 4.2], [23.8, 18.6, 4.8], 'st', { split: '' });
    m.box('feed_wheel_a', [22, 18.6, 4.2], [25, 19.2, 4.8], 'red', { split: '' });
    m.box('feed_wheel_b', [23.2, 18.6, 3], [23.8, 19.2, 6], 'red', { split: '' });
    m.box('feed_pipe', [23, 7, 4], [24, 12, 5], 'gm', { split: '' });
    return m;
  }

  // ------------------------------------------------------------------ export
  const BUILDS = {
    fire_tube_boiler: { model: () => front('cold') },
    fire_tube_boiler_lit: { model: () => front('lit') },
    fire_tube_boiler_exploded: { model: () => front('exploded') },
    fire_tube_boiler_rear: { model: () => rear('cold') },
    fire_tube_boiler_rear_exploded: { model: () => rear('exploded') },
  };

  window.FTB = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    // PCART.exportAll's loop, but through PCART.realize/save looked up at call time, so the headless runner
    // (art/tools/pcart_headless.js) can put its own in their place.
    async exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        PCART.realize(root, BUILDS[id].model(), id);
        await new Promise((r) => setTimeout(r, 1200));
        out[id] = PCART.save(root, 'boilers', id, BUILDS[id].java);
      }
      // low water changes only the glass, which the renderer draws, so these reuse the normal models
      PCART.writeAlias(root, 'fire_tube_boiler_low_water', 'fire_tube_boiler');
      PCART.writeAlias(root, 'fire_tube_boiler_lit_low_water', 'fire_tube_boiler_lit');
      return out;
    },
    // Whole boiler for inspection only (never exported): rear segment moved three blocks back.
    preview(root, state = 'cold') {
      const m = front(state).merge(rear(state === 'exploded' ? 'exploded' : 'cold'), 0, 0, 48, 'rear_');
      return PCART.realize(root, m, 'fire_tube_boiler_preview');
    },
  };
})();
