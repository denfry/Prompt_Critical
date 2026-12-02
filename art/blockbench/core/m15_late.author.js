// M15 late-era equipment not yet in the mod, hand-authored (replaces the spec_*.py placeholders): district heat
// exchanger, compact reactor module, frac pump and crank, top drive motor, pond liner, tailings dam, fire station,
// gas-gas reheater and rotor, detritiation column segments, horizontal boring mill and CNC machining centre with
// their spindles, bituminous sand, oil shale, ilmenite sand, LNG tank, acid settler, HF alkylation reactor, shore
// washer; draws the GDD 15 set without placeholders (tidal turbine and runner, heliostat and mirror, solar
// receiver, NaS battery).
// Run headless: node art/tools/pcart_headless.js <repo> core/m15_late.author.js M15L --paint
//
// Front to the north. Pivots as the placeholders: frac crank about x through (y 10, z 16); top drive in y and its
// quill about y through (9.5, 8); reheater rotor about y through (8, 8); boring spindle about x through (y 19,
// z 15); CNC spindle about y through (13, 18); tidal runner about z through (8, 8) at the north nose; heliostat
// mirror about x and y through (8, 26, 8).
(function () {
  const { rng, img, put, mix } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const { P, lamp, cabinet, vessel, drum, flange, motor, gauge, ladder } = FUTK;
  const D = 'm15late/', T = {};

  // ---------------------------------------------------------------- relief helpers (64 px a block, P = 16)
  const idx = (W) => (x, y) => wrap(y, W) * W + wrap(x, W);
  // Value noise with its own cell size along x and y (streaks, wrinkles, laminae), tileable on a W x W tile.
  function vn2(seed, W, gx, gy) {
    const r = rng(seed), nx = Math.max(1, Math.round(W / gx)), ny = Math.max(1, Math.round(W / gy)), v = [];
    for (let i = 0; i < nx * ny; i++) v.push(r());
    const at = (i, j) => v[wrap(j, ny) * nx + wrap(i, nx)];
    return (x, y) => {
      const fx = x / W * nx, fy = y / W * ny, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
      return a + (b - a) * sy - 0.5;
    };
  }
  // Ragged blob (a stone, a stain, a chip): fn(x, y, t) for every pixel inside, t = 1 at the centre, 0 at the rim.
  function blob(W, cx, cy, rad, r, fn, sx = 1) {
    const hs = [[2, 0.5], [3, 0.34], [4, 0.24], [5, 0.18], [7, 0.12]].map(([k, a]) => [k, (r() - 0.5) * a, r() * 6.28]);
    const t = r() * Math.PI, ct = Math.cos(t), st = Math.sin(t), R = Math.ceil(rad * 1.7 * Math.max(sx, 1)) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = i * ct + j * st, v = -i * st + j * ct, a = Math.atan2(v, u), d = Math.hypot(u / sx, v);
      let rr = rad; for (const [k, am, ph] of hs) rr += rad * am * Math.sin(k * a + ph);
      if (d < rr) fn(wrap(cx + i, W), wrap(cy + j, W), 1 - d / rr);
    }
  }
  // A run (rust, oil, rain grime) from (x, y) down the face, meandering, thinning and fading over len px.
  function run(W, x, y, len, wid, r, fn) {
    for (let t = 0; t < len; t++) {
      if (r() < 0.22) x += r() < 0.5 ? -0.5 : 0.5;
      const f = 1 - t / len, w = wid * (0.45 + 0.55 * f), n = Math.ceil(w);
      for (let i = -n; i <= n; i++) { const e = 1 - Math.abs(i) / (w + 0.5); if (e > 0) fn(wrap(x + i, W), wrap(y + t, W), e * f); }
    }
  }
  const W = 64, I = idx(W);

  // HDPE geomembrane of the pond liner: black, semi-gloss, lying flat with one or two broad slack wrinkles from the day's
  // heat, a sheen of sky on the flat sheet, silt dried in the hollows beside the wrinkles.
  T.membrane = () => {
    const H = field(W, W), wr = vn2(43101, W, 30, 26), wr2 = vn2(43102, W, 24, 40), low = fbm(43103, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ridge = 1 - Math.abs(wr(x + wr2(x, y) * 4, y) * 2);
      H.set(x, y, Math.pow(Math.max(0, ridge), 2) * 1.0 + low(x, y) * 0.8);
    }
    const silt = fbm(43104, W, W, [16, 6], [1, 0.5]);
    return bake(H, (x, y) => {
      let c = [31, 31, 33];
      const s = smooth(0.2, 0.55, silt(x, y)) * smooth(0.3, -0.4, H.at(x, y) - low(x, y) * 0.8);
      if (s > 0) c = mix(c, [86, 80, 68], s * 0.45);
      return c;
    }, 0.6, { cavity: 0.1, gloss: 0.2 });
  };
  // Compacted fill of the tailings dam: sandy clay laid in lifts about 30 cm thick (each lift its own moisture and tone,
  // blended over a few pixels), gravel and cobbles pressed into it (each stone its own rock), two soft rain rills.
  T.soil = () => {
    const H = field(W, W), r = rng(43111), S = new Int16Array(W * W).fill(-1), crumb = fbm(43112, W, W, [6, 3, 1.5], [0.5, 0.3, 0.18]);
    const lift = vn2(43113, W, 16, 64), tone = fbm(43114, W, W, [24, 10], [0.07, 0.04]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, crumb(x, y));
    const stones = [];
    for (let k = 0; k < 46; k++) {
      const rad = 0.7 + Math.pow(r(), 2) * 2.4, kind = r(), sh = 0.9 + r() * 0.25;
      stones.push({ c: kind < 0.45 ? [128, 124, 116] : kind < 0.7 ? [150, 118, 92] : kind < 0.88 ? [96, 92, 88] : [168, 162, 148], sh });
      blob(W, r() * W, r() * W, rad, r, (x, y, t) => { H.add(x, y, Math.sqrt(t) * rad * 0.7); S[I(x, y)] = k; }, 0.8 + r() * 0.5);
    }
    const R = new Float32Array(W * W);
    for (const x0 of [14, 45]) {
      const y0 = r() * W, len = 20 + r() * 12;
      run(W, x0, y0, len, 1.0, r, (x, y, e) => { const rel = wrap(y - y0, W) / len; const i = I(x, y); R[i] = Math.max(R[i], e * Math.min(1, rel * 4)); });
    }
    for (let i = 0; i < W * W; i++) H.a[i] -= R[i] * 0.6;
    const bands = [[124, 106, 82], [116, 98, 76], [130, 112, 88]];
    return bake(H, (x, y) => {
      const i = I(x, y);
      if (S[i] >= 0) { const s = stones[S[i]]; return shade(s.c, s.sh + tone(x, y)); }
      const q = (y + lift(x, y) * 6) / 21.34, b = Math.floor(q), f = q - b;
      let c = bands[wrap(b, 3)];
      if (f < 0.07) c = mix(c, bands[wrap(b - 1, 3)], 0.5 - f / 0.14);
      else if (f > 0.93) c = mix(c, bands[wrap(b + 1, 3)], (f - 0.93) / 0.14);
      c = shade(c, 1 + tone(x, y));
      if (R[i] > 0.3) c = mix(c, [104, 88, 68], 0.35);
      return c;
    }, 0.55, { cavity: 0.2 });
  };
  // Tailings slurry running out through the breach: grey-beige mud water flowing down the face, low near-straight ripples
  // across the flow, thin streaks of froth drawn out along it, a wet sheen on the crests.
  T.tailings_water = () => {
    const H = field(W, W), warp = fbm(43121, W, W, [32, 12], [1, 0.5]), env = fbm(43122, W, W, [16, 8], [1, 0.4]);
    const froth = vn2(43123, W, 3, 24), froth2 = vn2(43124, W, 2, 16), silt = fbm(43125, W, W, [24, 8], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ph = 2 * Math.PI * 6 * y / W + warp(x, y) * 1.5;
      H.set(x, y, (Math.sin(ph) + 0.35 * Math.sin(2 * ph)) * smooth(-0.15, 0.35, env(x, y)) * 0.3);
    }
    return bake(H, (x, y) => {
      let c = shade([146, 136, 108], 1 + silt(x, y) * 0.12);
      const mx = x + warp(x, y) * 2, f = smooth(0.2, 0.36, froth(mx, y) + froth2(mx, y) * 0.5);
      if (f > 0) c = mix(c, [190, 184, 164], f * 0.25);
      return c;
    }, 0.6, { cavity: 0.08, gloss: 0.3 });
  };
  // Athabasca-type oil sand: quartz sand bound in bitumen, a crumbly bank of clods with two or three short open cracks,
  // the bitumen shining on the lit faces of the lumps, flat lenses of grey clay lying along the bedding.
  T.bitsand = () => {
    const H = field(W, W), clod = fbm(43132, W, W, [16, 8, 4, 2], [1.4, 0.8, 0.4, 0.2]), r = rng(43133), tone = fbm(43136, W, W, [24, 8], [0.12, 0.06]);
    const C = new Uint8Array(W * W), K = new Uint8Array(W * W);
    for (let k = 0; k < 3; k++) {
      const cx = r() * W, cy = r() * W, rx = 3 + r() * 1.2, ry = 1 + r() * 0.8;
      for (let j = -3; j <= 3; j++) for (let i = -6; i <= 6; i++) if ((i / rx) ** 2 + (j / ry) ** 2 < 1) C[I(cx + i, cy + j)] = 1;
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, clod(x, y) * 2);
    for (let k = 0; k < 3; k++) {
      let x = r() * W, y = r() * W; const a = r() * Math.PI, len = 6 + r() * 6;
      for (let t = 0; t < len; t++) { x += Math.cos(a) + (r() - 0.5) * 0.8; y += Math.sin(a) + (r() - 0.5) * 0.8; H.add(x, y, -0.7); K[I(x, y)] = 1; }
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      if (K[i]) return [42, 35, 27];
      let col = shade([58, 49, 38], 1 + tone(x, y));
      if (C[i]) col = mix(col, [108, 102, 92], 0.7);
      return col;
    }, 0.55, { cavity: 0.2, gloss: 0.3 });
  };
  // Oil shale: a laminated marlstone, pale grey-brown laminae and dark kerogen-rich ones of every thickness, each bed with
  // its own waviness and pinching and swelling, the soft dark laminae weathered back a little so a few hard pale ones stand
  // out as ledges, two joints across the bedding with a rust-brown iron stain along one.
  T.oilshale = () => {
    const r = rng(43141), lam = [];
    let y0 = 0;
    while (y0 < W) { const t = Math.min(W - y0, 1 + Math.floor(Math.pow(r(), 1.6) * 6)); lam.push({ y0, t, dark: r() < 0.42, v: r(), amp: 0.5 + r() * 1.3, ph: r() * 6.28, f: r() < 0.5 ? 1 : 2, ledge: false }); y0 += t; }
    const hard = lam.filter((l) => !l.dark && l.t >= 2); for (let k = 0; k < Math.min(4, hard.length); k++) hard[Math.floor(r() * hard.length)].ledge = true;
    const pinch = vn2(43144, W, 16, 8);
    const bnd = (L, x) => L.y0 + Math.sin(2 * Math.PI * L.f * x / W + L.ph) * L.amp + pinch(x, L.y0 * 2) * 2;
    const at = (x, y) => { let k = lam.length - 1; for (let i = lam.length - 1; i >= 0; i--) if (y >= bnd(lam[i], x)) { k = i; break; } return lam[k]; };
    const fine = fbm(43142, W, W, [4, 2], [0.3, 0.2]), tone = fbm(43143, W, W, [32, 12], [0.06, 0.03]);
    const joints = [[19, 0.4], [47, 2.6]];
    const jd = (x, y) => Math.min(...joints.map(([jx, p]) => Math.abs(wrap(x - jx - Math.sin(2 * Math.PI * y / W + p) * 2 + 32, W) - 32)));
    const H = field(W, W), SUB = [-1 / 3, 0, 1 / 3];
    const samp = (x, y) => SUB.map((d) => at(x, wrap(y + d, W)));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = 0; for (const L of samp(x, y)) h += ((L.dark ? -0.25 : 0.2) + (L.ledge ? 0.35 : 0) + L.v * 0.15) / 3;
      h += fine(x, y) * 0.8;
      if (jd(x, y) < 0.8) h -= 1.2;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      let c = [0, 0, 0];
      for (const L of samp(x, y)) {
        let q = L.dark ? mix([70, 62, 54], [84, 74, 62], L.v) : mix([112, 102, 88], [130, 118, 100], L.v);
        if (!L.dark && L.t >= 4 && Math.abs(y - (L.y0 + L.t / 2)) < 0.8) q = shade(q, 0.93);
        c = [c[0] + q[0] / 3, c[1] + q[1] / 3, c[2] + q[2] / 3];
      }
      c = shade(c, 1 + tone(x, y));
      const j = jd(x, y);
      if (j < 0.8) c = [46, 42, 38];
      else if (j < 4 && wrap(Math.floor(x / 32), 2) === 0) c = mix(c, [146, 96, 52], (1 - j / 4) * 0.45);
      return c;
    }, 0.5, { cavity: 0.2 });
  };
  // Ilmenite beach sand: current ripples with a gentle stoss side and a steep lee, the black heavy grains sorted into the
  // troughs, pale quartz grains on the crests, single red garnet and white zircon grains.
  T.ilmenite = () => {
    const H = field(W, W), warp = fbm(43151, W, W, [32, 16], [1, 0.5]), sort = fbm(43152, W, W, [16, 6], [1, 0.5]), gr = vn2(43153, W, 1, 1);
    const ph = (x, y) => 2 * Math.PI * 7 * y / W + warp(x, y) * 3;
    const saw = (x, y) => { const f = ((ph(x, y) / (2 * Math.PI)) % 1 + 1) % 1; return f < 0.85 ? f / 0.85 : (1 - f) / 0.15; };
    const r = rng(43154), Q = new Float32Array(W * W); for (let i = 0; i < W * W; i++) Q[i] = r();
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (saw(x, y) - 0.5) * 0.7 * (0.6 + sort(x, y)));
    return bake(H, (x, y) => {
      const s = saw(x, y), i = I(x, y), crest = smooth(0.45, 0.95, s);
      let c = mix([34, 34, 36], [92, 88, 80], crest * (0.4 + sort(x, y) * 0.9));
      c = shade(c, 1 + gr(x, y) * 0.06);
      if (s > 0.8 && Q[i] < 0.05) c = [150, 146, 132];
      else if (s < 0.4 && Q[i] > 0.995) c = [226, 224, 214];
      else if (s < 0.4 && Q[i] > 0.99) c = [140, 52, 44];
      return c;
    }, 0.5, { cavity: 0.12 });
  };
  // Machine-tool enclosure, fine-texture beige powder coat: the faint orange peel of the coat, dried rings of coolant
  // splashed out of the work area, grey smudges of hands, a scratch through to the zinc-plated sheet.
  T.beige = () => {
    const H = field(W, W), peel = fbm(43161, W, W, [3, 1.5], [0.02, 0.01]), tone = fbm(43162, W, W, [32, 12], [0.025, 0.015]), r = rng(43163);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y));
    const C = new Float32Array(W * W), M = new Float32Array(W * W), S = new Uint8Array(W * W);
    for (let k = 0; k < 6; k++) blob(W, r() * W, r() * W, 1.5 + r() * 3.5, r, (x, y, t) => { const i = I(x, y); C[i] = Math.max(C[i], t < 0.2 ? 0.7 : 0.25); });
    for (let k = 0; k < 3; k++) blob(W, r() * W, r() * W, 3 + r() * 3, r, (x, y, t) => { const i = I(x, y); M[i] = Math.max(M[i], t); }, 0.6);
    for (let k = 0; k < 2; k++) { const x0 = r() * W, y0 = r() * W, a = (r() - 0.5) * 0.8, len = 8 + r() * 10; for (let t = 0; t < len; t++) { S[I(x0 + t * Math.cos(a), y0 + t * Math.sin(a))] = 1; H.add(x0 + t * Math.cos(a), y0 + t * Math.sin(a), -0.5); } }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([216, 208, 184], 1 + tone(x, y));
      if (C[i] > 0) c = mix(c, [176, 160, 124], C[i] * 0.35);
      if (M[i] > 0) c = mix(c, [150, 146, 136], M[i] * 0.25);
      if (S[i]) c = [168, 170, 172];
      return c;
    }, 0.5, { cavity: 0.1 });
  };
  // Frac pump trailer, red enamel after seasons on the well pads: sun-chalked paler on the high spots of the plate, mud
  // flung up in splashes and drops thrown upwards, black oil streaks run down from above, chips rusting through.
  T.frac_red = () => {
    const H = field(W, W), r = rng(43171), wave = fbm(43172, W, W, [32, 16], [0.8, 0.4]);
    const zone = fbm(43174, W, W, [32, 16], [1, 0.5]), K = new Uint8Array(W * W), Mud = new Float32Array(W * W), Oil = new Float32Array(W * W), Rust = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y));
    for (let k = 0; k < 25; k++) {
      let x = r() * W, y = r() * W; for (let t = 0; t < 30 && zone(x, y) <= 0.25; t++) { x = r() * W; y = r() * W; }
      const rad = 0.5 + Math.pow(r(), 3) * 1.6, ry = rad * (1.5 + r() * 0.5);
      for (let j = -4; j <= 4; j++) for (let i = -3; i <= 3; i++) {
        const d = Math.hypot(i / rad, j / ry); if (d >= 1) continue;
        const ii = I(x + i, y + j); Mud[ii] = Math.max(Mud[ii], 0.5 + (1 - d) * 0.5); H.add(x + i, y + j, 0.4 * (1 - d));
      }
    }
    for (let k = 0; k < 4; k++) run(W, r() * W, r() * W, 10 + r() * 24, 0.6 + r() * 0.8, r, (x, y, e) => { const i = I(x, y); Oil[i] = Math.max(Oil[i], e); });
    for (let k = 0; k < 7; k++) {
      const cx = r() * W, cy = r() * W, rad = 1 + r() * 1.8;
      blob(W, cx, cy, rad, r, (x, y) => { K[I(x, y)] = 1; H.add(x, y, -0.12); });
      run(W, cx, cy + rad, 4 + r() * 12, 0.6, r, (x, y, e) => { const i = I(x, y); Rust[i] = Math.max(Rust[i], e); });
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = mix([170, 38, 32], [186, 92, 84], smooth(0.3, 0.8, wave(x, y)) * 0.45);
      if (K[i]) c = mix([90, 78, 70], [126, 70, 40], 0.6);
      if (Rust[i] > 0) c = mix(c, [120, 60, 34], Rust[i] * 0.5);
      if (Oil[i] > 0) c = mix(c, [40, 26, 22], Oil[i] * 0.6);
      if (Mud[i] > 0) c = mix(c, [112, 92, 70], Mud[i] * 0.8);
      return c;
    }, 0.45, { cavity: 0.14 });
  };
  // Heliostat mirror facet, a metre of silvered glass: the sky reflected from deep blue at the top to the pale horizon at
  // the bottom with a bank of cloud, a haze of desert dust thickening toward the lower edge, a few soft spots; the dark
  // gap to the next facet.
  T.mirror = () => {
    const cloud = fbm(43181, W, W, [32, 16, 8], [1, 0.5, 0.25]), dust = fbm(43182, W, W, [16, 6], [1, 0.5]), r = rng(43183), spots = [];
    for (let k = 0; k < 4; k++) spots.push([Math.floor(r() * W), Math.floor(r() * W)]);
    const im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = y / (W - 1);
      let c = mix([168, 200, 226], [232, 238, 242], t);
      const cl = smooth(0.12, 0.4, cloud(x, y));
      if (cl > 0) c = mix(c, [246, 246, 244], cl * 0.7);
      c = mix(c, [206, 196, 176], Math.min(0.5, 0.08 + t * 0.3 + smooth(0, 0.5, dust(x, y)) * 0.12));
      for (const [sx, sy] of spots) if (x === sx && y === sy) c = mix(c, [186, 180, 166], 0.3);
      if (x === 0 || y === 0) c = [70, 74, 78];
      else if (x === 1 || y === 1) c = mix(c, [255, 255, 255], 0.35);
      else if (x === W - 1 || y === W - 1) c = shade(c, 0.82);
      put(im, x, y, c);
    }
    return im;
  };
  // Solar receiver panel, cold: sixteen boiler tubes a block side by side, painted in high-absorptance black that has
  // gone dull and brownish where the flux was highest, a stainless clip band holding them across.
  T.receiver = () => {
    const H = field(W, W), r = rng(43191), tubeV = Array.from({ length: 16 }, () => r()), cook = fbm(43192, W, W, [32, 12], [1, 0.5]);
    const prof = [0.2, 1.1, 1.4, 0.9];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = prof[x % 4] * 1.4;
      if (y >= 40 && y < 44) h = y === 40 || y === 43 ? 2.4 : 2.8;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      if (y >= 40 && y < 44) return [118, 118, 114];
      const v = tubeV[x >> 2];
      let c = shade([42, 41, 42], 0.92 + v * 0.16);
      c = mix(c, [78, 66, 56], smooth(0.05, 0.5, cook(x, y)) * 0.6);
      return c;
    }, 0.5, { cavity: 0.2 });
  };
  // The same panel on sun: every tube glowing, hottest along its crest that faces the field, the joints between tubes
  // and the clip band (in the shade of the flux) a deeper red, the hot spots of the flux map brighter.
  T.receiver_hot = () => {
    const im = img(W, W), flux = fbm(43201, W, W, [32, 16], [1, 0.5]), r = rng(43202), tubeV = Array.from({ length: 16 }, () => r());
    const prof = [0.35, 0.85, 1, 0.7];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let t = prof[x % 4] * (0.82 + tubeV[x >> 2] * 0.18) * (0.85 + flux(x, y) * 0.6);
      if (y >= 40 && y < 44) t = 0.45;
      t = Math.max(0, Math.min(1, t));
      const c = t < 0.5 ? mix([212, 86, 30], [244, 136, 46], t * 2) : mix([244, 136, 46], [255, 226, 150], (t - 0.5) * 2);
      put(im, x, y, c);
    }
    return im;
  };
  // Battery container: corrugated steel side in light grey paint, trapezoid ribs every 25 cm (crest, slope, valley, slope
  // 4 px each); a few faint rain streaks run from the top rail down the valleys, small rust spots where the paint was
  // knocked, one shallow dent.
  T.container = () => {
    const H = field(W, W), r = rng(43211), prof = (x) => { const u = wrap(x, 16); return u < 4 ? 1.6 : u < 8 ? 1.6 - (u - 4 + 0.5) * 0.4 : u < 12 ? 0 : (u - 12 + 0.5) * 0.4; };
    const G = new Float32Array(W * W), Rr = new Float32Array(W * W), tone = fbm(43212, W, W, [32, 12], [0.03, 0.015]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, prof(x));
    for (let k = 0; k < 4; k++) { const vx = 16 * k + 8 + Math.floor(r() * 4); run(W, vx, r() * 4, 18 + r() * 30, 0.9 + r() * 0.6, r, (x, y, e) => { const i = I(x, y); G[i] = Math.max(G[i], e); }); }
    for (let k = 0; k < 4; k++) { const cx = r() * W, cy = r() * W; blob(W, cx, cy, 0.8 + r() * 0.5, r, (x, y) => { Rr[I(x, y)] = 1; }) }
    const dx = 37, dy = 22;
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const d = Math.hypot(i, j * 1.3); if (d < 6) H.add(dx + i, dy + j, -(1 + Math.cos(Math.PI * d / 6)) * 0.125); }
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade([214, 216, 212], 1 + tone(x, y));
      if (G[i] > 0) c = mix(c, [150, 148, 140], G[i] * 0.25);
      if (Rr[i] > 0) c = mix(c, [140, 84, 50], Rr[i] * 0.7);
      return c;
    }, 0.5, { cavity: 0.12 });
  };

  const MATX = {
    memb: { tex: D + 'membrane', P: 16 }, soil: { tex: D + 'soil', P: 16 }, twat: { tex: D + 'tailings_water', P: 16 }, bsand: { tex: D + 'bitsand', P: 16 },
    oshale: { tex: D + 'oilshale', P: 16 }, ilm: { tex: D + 'ilmenite', P: 16 }, beige: { tex: D + 'beige', P: 16 }, fracred: { tex: D + 'frac_red', P: 16 },
    mir: { tex: D + 'mirror', P: 16 }, recv: { tex: D + 'receiver', P: 16 }, recvh: { tex: D + 'receiver_hot', P: 16 }, cont: { tex: D + 'container', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);
  const cube = (tex, mat) => () => { const m = mk(tex); P(m, 'block', [0, 0, 0], [16, 16, 16], mat, { split: 'xyz' }); return m; };

  function districtHx() {
    const m = mk('plant/green');
    P(m, 'skirt', [4, 0, 2], [14, 4, 12], 'frame');
    m.cylY('shell', [9, 7], 4.8, 4, 26, 'green');
    m.cylY('head', [9, 7], 4, 26, 31.03, 'green', { cap: 'plant/green' });
    for (const y of [10, 20]) m.ringY('band' + y, [9, 7], 5, 0.4, y, y + 1.4, 'p_water');
    P(m, 'steam_in', [13, 24, 6.4], [16.03, 25.4, 7.6], 'p_steam'); P(m, 'cond_out', [13, 6, 6.4], [16.03, 7.4, 7.6], 'p_steam');
    P(m, 'net_in', [8.4, 12, -0.03], [9.6, 13.4, 2.4], 'p_water'); P(m, 'net_out', [8.4, 22, -0.03], [9.6, 23.4, 2.4], 'p_water');
    return m;
  }
  function compactReactor(shutdown) {
    const m = mk('material/steel');
    m.cylY('vessel', [8, 8], 20, -16, 22, 'st');
    m.cylY('head', [8, 8], 15, 22, 27, 'st', { cap: 'material/steel' });
    m.cylY('cdm', [8, 8], 5, 27, 29, 'st', { cap: 'material/steel' });
    for (const y of [-8, 6]) m.ringY('flange' + y, [8, 8], 20.6, 0.8, y, y + 1.4, 'ci');
    P(m, 'hatch', [4, -12, -12.4], [12, -4, -11.6], 'ci');
    lamp(m, 'state', 8, 18, -11.8, shutdown ? 'l_a' : 'l_g', true, 1);
    m.box('tref', [6, 10, -11.9], [10, 14, -11.7], 'ycase', { split: '', face: { north: { tex: 'm12iso/trefoil', uv: [0, 0, 16, 16] } } });
    return m;
  }
  function fracPump() {
    const m = mk(D + 'frac_red');
    for (const x of [-12, 8, 24]) for (const z of [1, 27]) m.prism(`wheel_${x}_${z}`, 'z', [x + 2, 3], 3, z, z + 4, 'rubber', { split: '', ends: ['north', 'south'] });
    P(m, 'chassis', [-16, 3, 4], [32, 5, 28], 'frame');
    P(m, 'fluid_end', [-14, 5, 10], [-6, 15, 22], 'fracred');
    P(m, 'power_end', [-6, 5, 10], [10, 16, 22], 'fracred');
    P(m, 'engine', [12, 5, 8], [30, 18, 24], 'fracred');
    P(m, 'radiator', [30, 5, 8], [32, 20, 24], 'fin');
    P(m, 'discharge', [-16, 8, 14], [-14, 10, 18], 'ci');
    P(m, 'iron', [-16, 10, 14.6], [-15, 20, 16.4], 'ci');
    return m;
  }
  function fracCrank() { const m = mk('material/steel'); m.prism('shaft', 'x', [10, 16], 1.2, -6.03, 14.03, 'bright', { split: '', ends: ['west', 'east'] }); for (const x of [-4, 2, 8]) P(m, 'throw' + x, [x, 8.5, 14.5], [x + 1.4, 13, 17.5], 'st'); return m; }
  function topDrive() {
    const m = mk('oil/rig_red');
    P(m, 'bail', [6, 24, 4], [13, 30, 12], 'st');
    P(m, 'motor', [4, 12, 3], [15, 24, 13], 'rigred');
    P(m, 'blower', [12, 20, 8], [16, 26, 12], 'rigred');
    P(m, 'gearbox', [5, 6, 4], [14, 12, 12], 'rigred');
    P(m, 'guide', [3, 4, 11], [5, 28, 13], 'yel');
    m.cylY('quill', [9.5, 8], 1.2, -6.03, 6, 'bright', { cap: 'material/bright_steel', bottom: true });
    P(m, 'ibop', [8.3, -2, 6.8], [10.7, 0, 9.2], 'red');
    return m;
  }
  function pondLiner() { const m = mk(D + 'membrane'); P(m, 'liner', [0, 0, 0], [16, 1, 16], 'memb'); return m; }
  function tailingsDam(breach) {
    const m = mk(D + 'soil');
    if (!breach) { P(m, 'berm', [0, 0, 0], [16, 16, 16], 'soil'); P(m, 'gauge', [7.4, 16, -0.5], [8.6, 24, 0.5], 'wh'); return m; }
    P(m, 'berm_w', [0, 0, 0], [5, 16, 16], 'soil'); P(m, 'berm_e', [11, 0, 0], [16, 16, 16], 'soil');
    P(m, 'bed', [5, 0, 0], [11, 3, 16], 'soil');
    P(m, 'flow', [5, 3, 0], [11, 4, 16], 'twat', { hide: ['down'] });
    return m;
  }
  function fireStation() {
    const m = mk('material/brick');
    P(m, 'wall', [0, 0, 0.5], [16, 16, 16], 'brick');
    P(m, 'door', [2, 0, 0.3], [14, 12, 0.5], 'fred');
    for (let y = 2; y < 12; y += 3) P(m, 'panel' + y, [2.6, y, 0.2], [13.4, y + 0.6, 0.3], 'wh');
    P(m, 'sign', [3, 13, 0.2], [13, 15, 0.5], 'fred');
    lamp(m, 'beacon', 8, 14, 0.2, 'l_r', true, 0.5);
    return m;
  }
  function gasReheater() {
    const m = mk('m13env/flue');
    P(m, 'base', [-16, 0, -16], [32, 2, 32], 'conc');
    m.cylY('housing', [8, 8], 19, 2, 30, 'flue');
    m.cylY('lid', [8, 8], 19, 30, 32, 'flue', { cap: 'm13env/flue' });
    P(m, 'divider', [-12, 2, 7], [28, 32, 9], 'st');
    for (const [x, z, n] of [[-16, 0, 'raw_in'], [28, 0, 'clean_out']]) P(m, n, [x, 6, z - 8], [x + 4, 26, z + 4], 'flue');
    P(m, 'drive', [5, 30, -16], [11, 32, -11], 'blue');
    return m;
  }
  function reheaterRotor() { const m = mk('distribution_transformer/fins'); m.cylY('rotor', [8, 8], 17.6, 3, 29, 'fin', { cap: 'distribution_transformer/fins' }); m.cylY('shaft', [8, 8], 1.6, -0.03, 31.93, 'st'); return m; }
  function detrit(part) {
    const m = mk('plant/cladding');
    if (part === 'mid') { m.cylY('shell', [8, 8], 4, -0.03, 16.03, 'clad'); P(m, 'plate', [6.4, 8, 3.8], [9.6, 10, 4], 'ycase'); return m; }
    if (part === 'bottom') {
      P(m, 'skid', [0, 0, 3], [13, 2, 13], 'frame');
      m.cylY('shell', [8, 8], 4, 2, 16.03, 'clad');
      P(m, 'pump', [0, 2, 4], [4, 6, 8], 'ss');
      P(m, 'feed', [0, 6, 7.4], [4, 7.2, 8.6], 'ss');
      return m;
    }
    m.cylY('shell', [8, 8], 4, -0.03, 10, 'clad');
    m.cylY('head', [8, 8], 3, 10, 13.03, 'ss', { cap: 'electronics/ss' });
    P(m, 'vent', [7.4, 12, 7.4], [8.6, 13.03, 8.6], 'ss');
    P(m, 'h3', [6, 4, 3.6], [10, 7, 4], 'ycase');
    return m;
  }
  function boringMill() {
    const m = mk('rolling/mill_blue');
    P(m, 'bed', [-16, 0, 6], [32, 6, 26], 'mblue', { split: 'x' });
    P(m, 'column', [12, 6, 20], [24, 32, 30], 'mblue', { split: 'y' });
    P(m, 'headstock', [6, 14, 10], [14, 24, 20], 'mblue');
    P(m, 'table', [-14, 6, 8], [4, 10, 24], 'st');
    P(m, 'work', [-10, 10, 10], [0, 18, 20], 'ci');
    P(m, 'pendant', [26, 12, 6], [30, 20, 8], 'dk');
    return m;
  }
  function boringSpindle() { const m = mk('material/bright_steel'); m.prism('spindle', 'x', [19, 15], 1.4, -0.03, 6, 'bright', { split: '', ends: ['west'] }); m.prism('nose', 'x', [19, 15], 3, 6, 12.03, 'st', { split: '', ends: ['east'] }); return m; }
  function cnc(running) {
    const m = mk(D + 'beige');
    P(m, 'base', [0, 0, 2], [32, 6, 30], 'beige');
    P(m, 'enclosure_back', [0, 6, 26], [32, 30, 30], 'beige');
    for (const x of [0, 30]) P(m, 'side' + x, [x, 6, 2], [x + 2, 30, 26], 'beige');
    P(m, 'roof', [0, 30, 2], [32, 32, 30], 'beige');
    P(m, 'door_frame', [2, 6, 1.6], [24, 30, 2.4], 'beige');
    P(m, 'window', [4, 12, 1.4], [22, 26, 1.6], 'glass');
    P(m, 'table', [4, 6, 8], [22, 9, 22], 'st');
    P(m, 'vice', [10, 9, 12], [16, 12, 16], 'blue');
    P(m, 'pendant', [24, 10, 0.6], [31, 26, 2], 'dk');
    P(m, running ? 'glow_screen' : 'screen', [25, 18, 0.4], [30, 24, 0.6], running ? 'l_g' : 'vdark');
    lamp(m, 'tower', 28, 31, 2, running ? 'l_g' : 'l_off', running, 0.5, 'up');
    return m;
  }
  function cncSpindle() { const m = mk('m6auto/dark'); P(m, 'head', [10, 20, 15], [16, 28.03, 21], 'dk'); m.cylY('spindle', [13, 18], 1.2, 11.97, 20, 'bright', { cap: 'material/bright_steel', bottom: true }); return m; }
  function lngTank() {
    const m = mk(D + 'container');
    m.cylY('shell', [8.5, 8], 22.6, -16, 24, 'wh');
    m.cylY('roof', [8.5, 8], 18, 24, 28, 'wh', { cap: 'm6auto/white' });
    m.cylY('dome', [8.5, 8], 10, 28, 31.97, 'wh', { cap: 'm6auto/white' });
    for (const y of [-6, 6, 18]) m.ringY('stiff' + y, [8.5, 8], 23, 0.6, y, y + 1, 'st');
    ladder(m, 'stair', 26, 6, -16, 24, 'z');
    P(m, 'pipes', [12, 24, -12], [14, 31, -10], 'ss');
    return m;
  }
  function acidSettler() {
    const m = mk('m8ref/sblue');
    for (const x of [-12, 22]) P(m, 'saddle' + x, [x, 0, 3], [x + 3, 4, 11], 'frame');
    drum(m, 'drum', 'x', [8, 7], 5.2, -14, 30, 'sb');
    P(m, 'acid_out', [-10, 0, 6.4], [-8.8, 3, 7.6], 'p_acid');
    P(m, 'hc_out', [24, 13.2, 6.4], [25.2, 14, 7.6], 'p_liq');
    P(m, 'acid_ret', [4, 12, -0.03], [5.2, 13.2, 2], 'p_acid');
    P(m, 'glass', [8, 5, 1.6], [14, 9, 1.8], 'vdark');
    return m;
  }
  function hfReactor() {
    const m = mk('m9chem/nickel');
    P(m, 'skirt', [8, 0, 8], [24, 4, 24], 'frame');
    m.cylY('shell', [16, 16], 11.6, 4, 26, 'ni');
    m.cylY('head', [16, 16], 8, 26, 31.97, 'ni', { cap: 'm9chem/nickel' });
    for (const y of [8, 18]) m.ringY('ring' + y, [16, 16], 12, 0.6, y, y + 1.4, 'gband');
    P(m, 'acid_in', [2, 22, 15], [4.4, 23.4, 17], 'p_acid');
    P(m, 'feed', [27.6, 10, 15], [30, 11.4, 17], 'p_liq');
    m.decal('tox', [14, 14, 4.2], [18, 17.6, 4.4], 'ni', 'north', 'parts.warning');
    return m;
  }
  function shoreWasher(on) {
    const m = mk('m10ops/orange');
    FUTK.skid(m, 'skid', [1, 2], [15, 14]);
    P(m, 'boiler', [2, 1.4, 3], [8, 10, 13], 'orng');
    P(m, 'flue', [4, 10, 7], [6, 13, 9], 'soot');
    P(m, 'pump', [9, 1.4, 4], [14, 6, 10], 'dk');
    P(m, 'reel', [9, 6, 10], [14, 11, 13], 'rubber');
    P(m, 'lance', [10, 11, 11], [15, 11.6, 11.6], 'st');
    lamp(m, 'on', 12, 8, 3.9, 'l_g', on, 0.5);
    return m;
  }

  // ---------------------------------------------------------------- GDD 15 renewables and storage
  function tidal() {
    const m = mk('material/steel');
    P(m, 'pylon', [4, -16, 6], [12, 0, 10], 'conc', { split: 'y' });
    m.prism('capsule', 'z', [8, 8], 8, -6, 26, 'st', { split: 'z' });
    m.prism('tail', 'z', [8, 8], 5, 26, 31, 'st', { split: '', ends: ['south'] });
    m.prism('nose_ring', 'z', [8, 8], 8.6, -8, -6, 'ci', { split: '' });
    P(m, 'cable', [7, -16, 18], [9, 0, 20], 'bk', { split: 'y' });
    return m;
  }
  function tidalRunner() {
    const m = mk('material/steel');
    m.prism('hub', 'z', [8, 8], 4, -16, -8, 'st', { split: '', ends: ['north', 'south'] });
    P(m, 'blade_up', [6.4, 12, -12], [9.6, 31, -10], 'st');
    for (const a of [45, -45]) P(m, 'blade' + a, [6.4, -15, -12], [9.6, 4, -10], 'st', { rot: { axis: 'z', angle: a, origin: [8, 8, -11] } });
    return m;
  }
  function heliostat() {
    const m = mk('disconnector/galvanised');
    P(m, 'pad', [4, 0, 4], [12, 1, 12], 'conc');
    m.cylY('post', [8, 8], 1.2, 1, 22, 'galv');
    P(m, 'drive', [6, 22, 6], [10, 25, 10], 'gb');
    return m;
  }
  function mirror() {
    const m = mk(D + 'mirror');
    P(m, 'frame', [-4, 25.6, 1], [20, 26, 15], 'galv');
    P(m, 'glass', [-4, 26, 1], [20, 26.4, 15], 'mir', { hide: ['down'] });
    P(m, 'trunnion', [6.6, 24.6, 7.4], [9.4, 25.6, 8.6], 'galv');
    return m;
  }
  function solarReceiver(hot) {
    const m = mk(D + 'receiver');
    m.cylY('tower_top', [8, 8], 10, -16, -4, 'conc');
    m.cylY('panels', [8, 8], 12, -4, 22, hot ? 'recvh' : 'recv');
    if (hot) m.cylY('glow_panels', [8, 8], 12.05, -2, 20, 'recvh');
    m.cylY('cap', [8, 8], 12.6, 22, 26, 'st', { cap: 'material/steel' });
    m.cylY('mast', [8, 8], 1, 26, 32, 'st', { cap: 'material/steel' });
    PLANT.railing(m, 'rail', -6, 22, -4, -6, 'x');
    return m;
  }
  function nas(state) {
    const m = mk(D + 'container');
    P(m, 'pad', [-16, 0, -16], [32, 1, 32], 'conc');
    for (const z of [-14, 10]) {
      P(m, 'cont' + z, [-14, 1, z], [30, 26, z + 18], 'cont', { split: 'x' });
      for (let x = -12; x < 28; x += 8) P(m, `vent_${z}_${x}`, [x, 18, z - 0.4], [x + 5, 23, z], state === 'normal' ? 'louv' : 'fglow');
      P(m, 'door' + z, [24, 2, z - 0.3], [29, 16, z], 'cont');
    }
    if (state === 'fire') for (const x of [-6, 10]) P(m, 'glow_flame' + x, [x, 26, -12], [x + 6, 30, 4], 'fglow');
    P(m, 'hvac', [-10, 26, -12], [-2, 30, -4], 'gb');
    return m;
  }

  const B = (model, cat, java) => ({ model, cat, java });
  const BUILDS = {
    district_heat_exchanger: B(districtHx, 'boilers'),
    compact_reactor_module: B(() => compactReactor(false), 'core'), compact_reactor_module_shutdown: B(() => compactReactor(true), 'core'),
    frac_pump: B(fracPump, 'drilling'), 'frac_pump/pump_crank': B(fracCrank, 'drilling', 'frac_pump/partial/pump_crank'),
    'top_drive/motor': B(topDrive, 'drilling', 'top_drive/partial/motor'),
    pond_liner: B(pondLiner, 'environment'), tailings_dam: B(() => tailingsDam(false), 'environment'), tailings_dam_breach: B(() => tailingsDam(true), 'environment'),
    fire_station: B(fireStation, 'fire'),
    gas_reheater: B(gasReheater, 'flue_gas'), 'gas_reheater/rotor': B(reheaterRotor, 'flue_gas', 'gas_reheater/partial/rotor'),
    detritiation_column: B(() => detrit('mid'), 'isotopes'), detritiation_column_bottom: B(() => detrit('bottom'), 'isotopes'), detritiation_column_top: B(() => detrit('top'), 'isotopes'),
    boring_mill: B(boringMill, 'machine_shop'), 'boring_mill/spindle': B(boringSpindle, 'machine_shop', 'boring_mill/partial/spindle'),
    cnc_machining_center: B(() => cnc(false), 'machine_shop'), cnc_machining_center_running: B(() => cnc(true), 'machine_shop'),
    'cnc_machining_center/spindle': B(cncSpindle, 'machine_shop', 'cnc_machining_center/partial/spindle'),
    bituminous_sand: B(cube(D + 'bitsand', 'bsand'), 'oil_geology'), oil_shale: B(cube(D + 'oilshale', 'oshale'), 'oil_geology'), ilmenite_sand: B(cube(D + 'ilmenite', 'ilm'), 'ores'),
    lng_tank: B(lngTank, 'oil_transport'), acid_settler: B(acidSettler, 'refinery'), hf_alkylation_reactor: B(hfReactor, 'refinery'),
    shore_washer: B(() => shoreWasher(false), 'spill'), shore_washer_on: B(() => shoreWasher(true), 'spill'),
    tidal_turbine: B(tidal, 'hydro'), 'tidal_turbine/runner': B(tidalRunner, 'hydro', 'tidal_turbine/partial/runner'),
    heliostat: B(heliostat, 'solar'), 'heliostat/mirror': B(mirror, 'solar', 'heliostat/partial/mirror'),
    solar_receiver: B(() => solarReceiver(false), 'solar'), solar_receiver_hot: B(() => solarReceiver(true), 'solar'),
    nas_battery: B(() => nas('normal'), 'storage'), nas_battery_hot: B(() => nas('hot'), 'storage'), nas_battery_fire: B(() => nas('fire'), 'storage'),
  };
  window.M15L = FUTK.machine(BUILDS, paint);
})();
