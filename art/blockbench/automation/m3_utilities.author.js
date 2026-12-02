// M3 plant utilities not yet in the mod, hand-authored for Blockbench (replaces the spec_automation.py,
// spec_metallurgy2.py and spec_grid2.py placeholders): instrument air (compressor and its flywheel, receiver,
// adsorption dryer), water treatment (chemical dosing skid and its pump head, decarbonizer), the process heater
// (electric, and the fired heater's controller front) and the ball-tube coal mill with its drum.
// Load inside Blockbench desktop after pcart.js, pcround.js, plantkit.js and futurekit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/automation/m3_utilities.author.js', 'utf8'))
//   M3U.paint('<repo>'); M3U.exportAll('<repo>')
//
// Front to the north. Footprints and pivots as the GDD rows and the placeholders: compressor 2x1x1 along x with
// the flywheel partial about x through (y 8, z 8) at the west end; receiver and dryer 1x2x1; dosing skid 2x1x1
// with the plunger head partial at x 22..26; decarbonizer 1x3x1 about the middle block (y -16..32); coal mill
// 3x3x3 about the middle block with the drum partial about x through (y 8, z 8).
(function () {
  const { rng, img, put, get, add, mix, rect, grain } = PCART;
  const { P, lamp, cabinet, vessel, flange, motor, gauge, ladder, skid } = FUTK;
  const D = 'm3util/', T = {};

  const { wrap, smooth, fbm, field, bake, shade, lumps } = PCART.relief;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const fmod = (v, n) => ((v % n) + n) % n;
  // A run trickling down from (x0, y0): water under a chip or a bolt, oil from a joint. 1 at the source fading to 0,
  // wandering sideways a little; kept as the max of all runs in map (W x W, wraps).
  function trickle(map, W, r, x0, y0, len, wid) {
    let x = x0;
    for (let t = 0; t < len; t++) {
      const f = Math.pow(1 - t / len, 1.4);
      for (let j = -wid; j <= wid; j++) {
        const i = wrap(y0 + t, W) * W + wrap(Math.round(x) + j, W), v = f * (1 - Math.abs(j) / (wid + 1));
        if (v > map[i]) map[i] = v;
      }
      if (r() < 0.22) x += r() < 0.5 ? -1 : 1;
    }
  }
  // A paint chip: an irregular flake knocked off to the primer (rim, 1) and the bare steel (middle, 2).
  function chip(map, W, r, cx, cy, rad) {
    const p1 = r() * 6.3, p2 = r() * 6.3, a1 = 0.08 + r() * 0.14, a2 = 0.05 + r() * 0.1, n = Math.ceil(rad * 1.5) + 1;
    for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
      const a = Math.atan2(y, x), R = rad * (1 + a1 * Math.sin(3 * a + p1) + a2 * Math.sin(5 * a + p2)), d = Math.hypot(x, y);
      if (d > R) continue;
      const i = wrap(cy + y, W) * W + wrap(cx + x, W);
      map[i] = Math.max(map[i], d < R - 1 ? 2 : 1);
    }
  }

  // Finned barrel of the air-cooled compressor cylinder: a sand casting, fins every unit (4 px), painted
  // compressor blue. The fin edges face the eye (lit upper rim, shaded lower rim), the barrel wall between them sits
  // back in the shadow of the fin above; dust lies in the corner on top of each fin, oil weeps down from the head
  // joint and blackens the roots, the paint is knocked off the fin rims in places and three fins have broken edges.
  T.cyl_fins = () => {
    const W = 64, r = rng(30101), H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const thick = fbm(30102, W, W, [32, 16], [1.4, 0.6]), sand = fbm(30103, W, W, [4, 2], [0.5, 0.35]);
    const wear = fbm(30104, W, W, [16, 4], [1.0, 0.7]), dirt = fbm(30105, W, W, [32, 8], [1, 0.5]);
    const oil = new Float32Array(W * W), brk = new Uint8Array(W * W), row = new Uint8Array(W * W);
    // 4 px period: row 0 the lit fin rim, row 1 the fin underside in shade, rows 2-3 the barrel wall in the fin's shadow
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = y & 3, i = I(x, y);
      row[i] = t;
      H.set(x, y, (t === 0 ? 1.15 : t === 1 ? 0.95 : t === 2 ? 0.1 : 0) + thick(x, y & ~3) * 0.1 + sand(x, y) * 0.1);
    }
    for (let k = 0; k < 3; k++) {                       // broken fin edges: a notch in the rim, darker bare cast iron
      const j = Math.floor(r() * 16), x0 = Math.floor(r() * W), w = 3 + Math.floor(r() * 4);
      for (let x = 0; x < w; x++) {
        const i = I(x0 + x, j * 4), dep = (x === 0 || x === w - 1) ? 0.35 : 0.8;
        brk[i] = 1; H.set(x0 + x, j * 4, 1.15 - dep + sand(x0 + x, j * 4) * 0.2);
      }
    }
    for (let k = 0; k < 2; k++) trickle(oil, W, r, Math.floor(r() * W), Math.floor(r() * W), 30 + Math.floor(r() * 30), 1);
    return bake(H, (x, y) => {
      const i = I(x, y), d = clamp01(0.45 + dirt(x, y) * 0.5), o = oil[i], t = row[i];
      let c;
      if (t <= 1) {
        c = shade([76, 102, 142], (t === 0 ? 1.0 : 0.8) + sand(x, y) * 0.05);
        if (t === 0 && wear(x, y) > 0.42) c = mix([96, 94, 90], [108, 74, 52], clamp01((wear(x, y) - 0.42) * 2));
        if (brk[i]) c = mix([86, 80, 74], [104, 70, 48], clamp01(0.3 + wear(x, y)) * 0.4);
        c = mix(c, [34, 32, 30], o * (t === 0 ? 0.3 : 0.14));  // oil collects on each fin top and steps down fin to fin
      } else {
        c = shade([60, 76, 100], t === 2 ? 0.78 : 0.7);
        if (t === 3) c = mix(c, [124, 116, 100], 0.2 + 0.3 * d);   // dust in the corner under the fin
        c = mix(c, [24, 24, 24], o * 0.3);
      }
      return c;
    }, 0.35, { cavity: 0.1, gloss: 0.15 });
  };

  // Rotomoulded polyethylene tank of the dosing skid, natural milky PE. The reagent shows through the wall as a
  // yellower band under a crisp meniscus (row 26; the tanks run y 1.4..12), dried tide marks above it, two moulded
  // hoop ribs (rows 18 and 49) with dust on their tops, a moulded litre scale, reagent stains dribbled from the fill
  // lids and floor splashes at the foot. The wall is a little wavy; where it is thicker it looks whiter.
  T.pe_tank = () => {
    const W = 64, r = rng(30111), H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wave = fbm(30112, W, W, [32, 16], [1.0, 0.5]), skin = fbm(30113, W, W, [4, 2], [0.3, 0.2]), age = fbm(30114, W, W, [64, 16], [1, 0.4]);
    const crust = new Float32Array(W * W), splash = new Float32Array(W * W), dust = new Float32Array(W * W), stain = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.9);
    for (const yc of [18, 49]) for (let dy = -3; dy <= 3; dy++) {
      const p = Math.max(0, 1 - (dy / 3.3) ** 2);
      for (let x = 0; x < W; x++) { H.add(x, yc + dy, p * 1.0); if (dy < 0) dust[I(x, yc + dy)] = p * (0.6 + 0.4 * wave(x, 0)); }
    }
    const scale = new Uint8Array(W * W);             // moulded litre scale: a spine with ticks every 4 px, long every 16
    for (let y = 13; y <= 43; y++) { H.add(21, y, 0.3); scale[I(21, y)] = 1; }
    for (let y = 14; y <= 42; y += 4) { const n = (y - 14) % 16 === 0 ? 5 : 3; for (let x = 1; x <= n; x++) { H.add(21 + x, y, 0.3); scale[I(21 + x, y)] = 1; } }
    for (let k = 0; k < 3; k++) {                     // tide marks where the level stood before
      const y0 = 24.8 - k * 1.3 - r() * 0.3, ph = r() * 6.3, a = 0.25 + r() * 0.25;
      for (let x = 0; x < W; x++) { const y = Math.round(y0 + 0.7 * Math.sin(x * Math.PI / 16 + ph)); crust[I(x, y)] = Math.max(crust[I(x, y)], a * (0.6 + 0.4 * Math.sin(x * 0.4 + ph))); }
    }
    const run = new Float32Array(W * W);             // reagent dribbled from the fill lids: yellowish stains in the PE
    trickle(run, W, r, 38, 17, 24, 1); trickle(run, W, r, 44, 17, 14, 0); trickle(run, W, r, 7, 17, 10, 0);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) stain[I(x, y)] = 0.6 * run[I(x, y)] + 0.2 * (run[I(x - 1, y)] + run[I(x + 1, y)]);
    for (let k = 0; k < 14; k++) {                    // splashes off the floor
      const cx = r() * W, cy = 52 + r() * 8, rad = 1 + r() * 1.3, a = 0.18 + r() * 0.2;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) {
        const d = Math.hypot(x, y * 1.4), i = I(cx + x, cy + y);
        if (d < rad) splash[i] = Math.max(splash[i], a * (1 - d / (rad + 0.8)) * (1 - smooth(58, 63, cy + y)));
      }
    }
    for (let y = 50; y < 62; y++) for (let x = 0; x < W; x++) { const i = I(x, y); splash[i] = Math.max(splash[i], 0.14 * smooth(50, 58, y) * (1 - smooth(58, 63, y)) * clamp01(0.6 + age(x * 3, y) * 1.5)); }
    return bake(H, (x, y) => {
      const i = I(x, y), th = clamp01(0.5 + wave(x, y) * 0.45);
      let c = mix([213, 210, 198], [219, 217, 207], th);
      const tint = smooth(25, 30, y) * (1 - smooth(58, 63, y));          // the reagent shows through, fading back to dry PE at the foot
      c = mix(c, [172, 164, 116], tint * (0.26 + (1 - th) * 0.16));
      c = mix(c, [190, 180, 140], smooth(25, 27, y) * (1 - smooth(27, 30, y)) * 0.12);   // a soft meniscus
      c = mix(c, [214, 200, 150], clamp01(age(x, y) + 0.3) * 0.22 * (1 - tint * 0.5));
      if (crust[i]) c = mix(c, [238, 236, 222], crust[i] * 0.4);
      if (stain[i]) c = mix(c, [190, 172, 112], stain[i] * 0.27);
      if (scale[i]) c = mix(c, [150, 146, 132], 0.35);
      if (dust[i]) c = mix(c, [170, 162, 144], dust[i] * 0.3);
      if (splash[i]) c = mix(c, [128, 118, 100], splash[i]);
      return c;
    }, 0.3, { cavity: 0.1, gloss: 0.06 });
  };

  // Ball-tube mill drum (and its hopper, chutes and hoods): heavy rolled plate painted dark grey, a longitudinal shell
  // weld at row 30, liner bolts in staggered rows every 4 units (hex nuts on washers) holding the liners inside.
  // Everything under a film of coal dust that lies thicker on the tops of the nuts and washers; wash-down water
  // leaves rust runs under most washers; the paint is rubbed thin over the high spots of the plate.
  T.mill_shell = () => {
    const W = 64, r = rng(30121), H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const plate = fbm(30122, W, W, [32, 16, 8], [0.7, 0.4, 0.2]), dust = fbm(30123, W, W, [32, 8, 4], [1, 0.6, 0.3]);
    const wob = fbm(30124, W, W, [16], [1.0]);
    const part = new Uint8Array(W * W), lit = new Float32Array(W * W), nutK = new Uint8Array(W * W), rust = new Float32Array(W * W), weld = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, plate(x, y));
    for (let x = 0; x < W; x++) {                      // the shell weld between the nut rows at 46 and 62
      const yc = 54 + wob(x, 0);
      for (let j = -3; j <= 3; j++) {
        const yy = Math.round(yc) + j, p = Math.max(0, 1 - ((yy - yc) / 2.8) ** 2);
        if (p <= 0) continue;
        H.add(x, yy, p * (0.85 + 0.05 * Math.cos(2 * Math.PI * (x - 0.6 * (yy - yc) ** 2) / 4)));
        weld[I(x, yy)] = Math.max(weld[I(x, yy)], p);
      }
    }
    const LA = Math.atan2(-1, -1);                     // direction to the light in image coordinates
    let nut = 0, runs = 0;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++, nut++) {
      // flat-topped hex nuts (a 2 x 2 px flat top, six chamfered facets, a 1 px dark outline) on a thin flat washer
      const bx = Math.round(16 * i + 8 * (j % 2) + 4 + (r() - 0.5) * 1.2), by = Math.round(16 * j + 14 + (r() - 0.5) * 1.2);
      const kd = r(), kind = kd < 0.5 ? 0 : (kd < 0.85 ? 1 : 2);     // 0 caked with coal dust, 1 clean, 2 freshly re-torqued
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) {
        const px = bx + x, py = by + y, dx = px + 0.5 - bx, dy = py + 0.5 - by, d = Math.hypot(dx, dy), k = I(px, py);
        if (d > 3.6) continue;
        const ang = Math.atan2(dy, dx), sec = fmod(ang, Math.PI / 3) - Math.PI / 6, hexR = 2.4 / Math.cos(sec);
        if (d >= hexR) { H.set(px, py, plate(px, py) + 0.6); part[k] = 1; nutK[k] = kind; lit[k] = d > 3.1 ? -1 : 0; continue; }   // washer
        const face = Math.floor(fmod(ang, 2 * Math.PI) / (Math.PI / 3)), fa = (face + 0.5) * Math.PI / 3;
        nutK[k] = kind;
        if (Math.max(Math.abs(dx), Math.abs(dy)) <= 1) { H.set(px, py, plate(px, py) + 2.2); part[k] = 3; }
        else if (d > hexR - 0.7) { H.set(px, py, plate(px, py) + 1.4); part[k] = 4; }
        else { H.set(px, py, plate(px, py) + 2.0 - 0.7 * (d - 1.4) / (hexR - 2.1)); part[k] = 2; lit[k] = Math.cos(fa - LA); }
      }
      // rust is a halo at the washer foot; one or two nuts also run
      for (let a = 0; a < 16; a++) { const an = a * Math.PI / 8, hx = Math.round(bx + 3.9 * Math.cos(an) - 0.5), hy = Math.round(by + 3.9 * Math.sin(an) - 0.5); rust[I(hx, hy)] = Math.max(rust[I(hx, hy)], kind === 2 ? 0 : 0.25 + 0.2 * (nut % 3) / 2); }
      if (runs < 2 && (nut === 5 || nut === 12)) { runs++; trickle(rust, W, r, bx, by + 4, 5 + Math.floor(r() * 4), 0); }
    }
    return bake(H, (x, y) => {
      const i = I(x, y), dd = clamp01(0.4 + dust(x, y) * 0.55), pt = part[i], kind = nutK[i];
      let c = shade([76, 78, 80], 1 + plate(x, y) * 0.05);
      if (plate(x, y) > 0.45) c = mix(c, [96, 96, 94], clamp01((plate(x, y) - 0.45) * 2) * 0.45);   // paint rubbed thin on the high spots
      if (weld[i]) c = mix(c, [84, 70, 58], weld[i] * 0.25 * clamp01(0.5 + dust(x * 2, y) * 1.5));
      let dust_k = 0.42;
      if (pt) {
        const bright = kind === 0 ? [74, 72, 70] : kind === 1 ? [108, 106, 102] : [150, 148, 142];
        if (pt === 1) c = lit[i] < 0 ? mix(c, [58, 58, 56], 0.5) : mix([84, 82, 78], bright, 0.25);
        else if (pt === 3) c = bright;
        else if (pt === 2) c = shade(bright, 0.62 + 0.45 * (lit[i] * 0.5 + 0.5));
        else c = [34, 33, 32];                                           // 1 px dark outline
        if (pt >= 2) dust_k = kind === 0 ? 0.62 : (kind === 1 ? 0.3 : 0.08);
        if (kind === 0 && pt >= 2) c = mix(c, [30, 28, 26], 0.45);        // caked flat with black coal dust
        if (kind === 2 && pt === 4) c = mix(c, [200, 198, 190], 0.35);    // bright edge on the freshly torqued nut
      }
      c = mix(c, [36, 34, 32], dd * dust_k);
      if (rust[i] && pt !== 3) c = mix(c, [110, 68, 42], rust[i] * 0.55);
      return c;
    }, 0.5, { cavity: 0.18 });
  };

  // Girth gear of the mill: cast steel with spur teeth cut along the axis (rows, 1 unit pitch, module about 20 mm),
  // run in black open-gear lubricant. The tooth lands are polished bright where the pinion bears (the middle of the
  // 12 px face, u 2..10), grease fills the roots and squeezes out at both ends of the teeth.
  T.gear = () => {
    const W = 32, r = rng(30131), H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const PROF = [0.1, 1.2, 2.1, 1.3], gl = fbm(30132, W, W, [8, 4], [1, 0.6]), pit = new Uint8Array(W * W);
    const pol = (x) => smooth(0.05, 0.7, Math.cos(2 * Math.PI * Math.min(Math.abs(x - 6), Math.abs(x - 26)) / W));   // the contact band in the middle of every face
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const g = (1 - pol(x)) * clamp01(0.5 + gl(x, y));
      H.set(x, y, PROF[wrap(y, 4)] + g * (wrap(y, 4) === 0 ? 1.0 : 0.4) + gl(x, y) * 0.2 * (1 - pol(x)));
    }
    for (let k = 0; k < 8; k++) {                       // frosted pitting patches, 2-3 px, on the lands
      const x0 = 3 + Math.floor(r() * 7) + (k & 1) * 20, y0 = 4 * Math.floor(r() * 8) + 2, w = 2 + Math.floor(r() * 2), h = 2 + Math.floor(r() * 2);
      for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) if (!(u === w - 1 && v === h - 1 && w + h > 4)) { pit[I(x0 + u, y0 + v)] = 1; H.add(x0 + u, y0 + v, -0.2); }
    }
    return bake(H, (x, y) => {
      const t = wrap(y, 4), p = pol(x), g = (1 - p) * clamp01(0.55 + gl(x, y));
      if (t === 0) return mix([54, 49, 42], [42, 38, 32], g).map((v) => v + (gl(x, y) > 0.35 ? 22 : 0));   // wet grease in the roots, 1 px glints
      let c = t === 2 ? mix([116, 112, 104], [160, 160, 156], p) : mix([122, 118, 110], [150, 150, 146], p * 0.8);
      if (t === 2 && p > 0.3) c = mix(c, [176, 175, 168], 0.35 * p);       // thin wet-film highlight on the tooth tip row
      if (pit[I(x, y)]) c = mix(c, [142, 140, 134], 0.7);
      return mix(c, [62, 56, 46], g * 0.75);
    }, 0.55, { cavity: 0.12, gloss: 0.4 });
  };

  // Heating element of the electric process heater seen through its guard: a helical resistance coil (the front
  // turns slope down to the right, the back turns slope the other way in the gaps) over a ceramic-fibre back board,
  // behind a woven wire mesh of 1 unit pitch (over-under weave). Cold: the wire's grey oxide skin with a little
  // temper colour. Hot (also full-bright): yellow at the core of the wire, orange at its edges, the board and the
  // mesh wires lit from behind.
  function coil(hot) {
    const W = 32, im = img(W, W), board = fbm(30141, W, W, [16, 4], [1, 0.4]), temper = fbm(30144, W, W, [16, 8], [1, 0.5]);
    const cover = (d, R) => clamp01(R + 0.5 - d);      // antialiased coverage of a wire of half-width R at distance d
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const mx = wrap(x, 4) === 1, my = wrap(y, 4) === 1, cx = Math.floor(x / 4), cy = Math.floor(y / 4);
      // one continuous helix, 2 px thick, 1 px down per 2 px across; the back turns cross it the other way
      const s1 = fmod(y + 0.5 - x / 2, 8) - 4, s2 = fmod(y + 0.5 + x / 2, 8) - 4;
      const d1 = Math.abs(s1) * 0.894, d2 = Math.abs(s2) * 0.894, c1 = cover(d1, 1.0), c2 = cover(d2, 0.8);
      const n1 = Math.max(-1, Math.min(1, s1 * 0.894)), nz1 = Math.sqrt(1 - n1 * n1), near = Math.min(d1 - 1, d2 - 0.8);
      let c;
      // the board behind
      if (!hot) c = shade([46, 43, 40], (0.8 + board(x, y) * 0.2) * (s1 > 0 && d1 < 2.4 ? 0.8 : 1));
      else c = mix([104, 34, 12], [212, 76, 20], clamp01(Math.exp(-Math.max(0, near) / 1.2) * (0.85 + board(x, y) * 0.25)));
      if (c2 > 0) {
        const nb = Math.max(-1, Math.min(1, s2 * 0.894)), nzb = Math.sqrt(1 - nb * nb), lb = Math.max(0, -nb * 0.62 + nzb * 0.78);
        const cb = hot ? mix([150, 42, 10], [236, 128, 44], Math.pow(nzb, 1.4) * 0.9) : shade([84, 78, 72], 0.4 + 0.6 * lb);
        c = mix(c, cb, c2 * 0.9);
      }
      if (c1 > 0) {
        const lt = Math.max(0, -n1 * 0.62 + nz1 * 0.78);
        const cw = hot ? mix([222, 80, 16], [255, 214, 118], Math.pow(nz1, 1.6) * (0.9 + temper(x, y) * 0.15))
          : shade(mix([112, 106, 100], [132, 114, 84], clamp01(temper(x, y) + 0.3) * 0.6), 0.5 + 0.8 * lt);
        c = mix(c, cw, c1);
      }
      if (mx || my) {                                  // the mesh in front: dark silhouettes, 1 px over-under weave
        const vert = mx && my ? ((cx + cy) & 1) === 0 : mx;
        const lift = vert ? Math.cos(Math.PI * ((y - 1) / 4 + cx)) : -Math.cos(Math.PI * ((x - 1) / 4 + cy));
        if (!hot) c = shade([90, 90, 87], (vert ? 0.86 : 1.0) * (0.74 + 0.26 * lift));
        else c = mix([58, 28, 16], [170, 72, 26], clamp01(Math.exp(-Math.max(0, d1 - 1) / 1.0) * 0.6 * (0.6 + 0.4 * lift)));
      }
      put(im, x, y, c);
    }
    return im;
  }
  T.coil_cold = () => coil(false);
  T.coil_hot = () => coil(true);

  // Dew point indicator of the dryer: a sight glass packed with silica gel beads (cobalt chloride indicator), deep
  // blue while the air is dry, pink once it is wet. Glassy round beads 3..5 px packed against the glass, lit from the
  // top left with a specular spark and light passing through to their lower right rim; the gaps between them look
  // into the deeper, darker pack; a few beads paler. The glass throws a soft diagonal reflection over the window (the
  // indicator shows px 0..6 x 6..13 of the tile); wet glass fogs a little and carries condensate drops.
  function gel(wet) {
    const W = 32, r = rng(wet ? 30152 : 30151), beads = [], L = PCART.relief.LIGHT, im = img(W, W);
    const dw = (a, b) => { const d = Math.abs(a - b); return Math.min(d, W - d); };
    for (let k = 0; k < 30000 && beads.length < 500; k++) {   // fine grain, 0.7..1.1 px radius
      const x = r() * W, y = r() * W, rad = 0.7 + r() * 0.4;
      if (beads.every((b) => Math.hypot(dw(b.x, x), dw(b.y, y)) > (b.rad + rad) * 0.84)) beads.push({ x, y, rad, v: r(), u: r(), g: r(), z: r() * 0.4 });
    }
    const owner = new Array(W * W).fill(null);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let best = null, bz = -1, bdx = 0, bdy = 0;
      for (const b of beads) {
        let dx = x + 0.5 - b.x, dy = y + 0.5 - b.y;
        if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W;
        if (dy > W / 2) dy -= W; if (dy < -W / 2) dy += W;
        const q = b.rad * b.rad - dx * dx - dy * dy;
        if (q <= 0) continue;
        const z = Math.sqrt(q) + b.z;
        if (z > bz) { bz = z; best = b; bdx = dx; bdy = dy; }
      }
      if (!best) { put(im, x, y, wet ? [150, 80, 114] : [34, 52, 130]); continue; }
      owner[y * W + x] = best;
      const b = best, n = [bdx / b.rad, bdy / b.rad, Math.max(0, bz - b.z) / b.rad];
      let col = wet ? mix([228, 104, 156], [255, 170, 204], b.v) : mix([56, 110, 238], [110, 170, 255], b.v);
      if (b.u < 0.08) col = wet ? [206, 88, 142] : [120, 110, 210];
      const diff = Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), back = Math.max(0, -(n[0] * L[0] + n[1] * L[1]));
      put(im, x, y, shade(col, 0.6 + 0.6 * diff + 0.25 * back * back));
    }
    for (const b of beads) {                          // about one bead in three carries a 1 px spark on its top left
      if (b.g > 0.33) continue;
      const gx = Math.floor(wrap(b.x - 0.4 * b.rad, W)), gy = Math.floor(wrap(b.y - 0.4 * b.rad, W));
      if (owner[gy * W + gx] === b) put(im, gx, gy, mix(get(im, gx, gy), [246, 248, 255], 0.75));
    }
    const amp = wet ? 0.2 : 0.4;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const g = wrap(x + y, W), a = amp * (0.75 * smooth(0, 1, Math.max(0, 1 - Math.abs(g - 11) / 2.6)) + 0.4 * Math.max(0, 1 - Math.abs(g - 16) / 1.2));
      let px = get(im, x, y);
      if (wet) px = mix(px, [236, 226, 232], 0.1);
      if (a > 0) px = mix(px, [236, 242, 248], Math.min(0.5, a));
      put(im, x, y, px);
    }
    if (wet) for (const [x, y] of [[1, 8], [4, 11]]) {   // condensate on the inside of the glass: two drops
      put(im, x, y, mix(get(im, x, y), [250, 244, 248], 0.6)); put(im, x, y + 1, mix(get(im, x, y + 1), [120, 60, 90], 0.3));
    }
    return im;
  }
  T.gel_dry = () => gel(false);
  T.gel_wet = () => gel(true);

  // Air receiver and dryer towers: welded pressure vessels in blue enamel (instrument air) over a red-brown primer.
  // A slight orange peel and the waviness of the rolled plate under a satin coat, a girth weld at row 40 with its
  // ripples showing through the paint, a few chips knocked to the primer and the steel with rust bleeding down from
  // them as soft stains, rust at a couple of points along the weld toe, faded patches and soft grime.
  T.air_blue = () => {
    const W = 64, r = rng(30161), H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const wav = fbm(30162, W, W, [32, 16], [0.8, 0.4]), peel = fbm(30163, W, W, [4, 2], [0.16, 0.1]);
    const fade = fbm(30164, W, W, [32, 16], [1, 0.5]), grime = fbm(30165, W, W, [16, 8], [1, 0.5]), wob = fbm(30166, W, W, [32], [1.2]);
    const chips = new Uint8Array(W * W), rust = new Float32Array(W * W), weld = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wav(x, y) + peel(x, y) * 0.03);
    for (let x = 0; x < W; x++) {
      const yc = 40 + wob(x, 0);
      for (let j = -3; j <= 3; j++) {
        const yy = Math.round(yc) + j, p = Math.max(0, 1 - ((yy - yc) / 2.9) ** 2);
        if (p <= 0) continue;
        H.add(x, yy, p * (0.35 + 0.03 * Math.cos(2 * Math.PI * (x - 0.6 * (yy - yc) ** 2) / 4)));
        weld[I(x, yy)] = Math.max(weld[I(x, yy)], p);
      }
    }
    const run = new Float32Array(W * W);
    // paint chips: mostly 1-2 px pinpoints, two at 3-4 px, biased toward the weld toe and low on the shell; about half
    // of them bleed an orange-brown streak that widens and fades
    const bleed = (x0, y0, len) => {
      let x = x0;
      for (let t = 0; t < len; t++) {
        const f = Math.pow(1 - t / len, 1.2), w = t < len * 0.25 ? 0 : 1;
        for (let j = -w; j <= w; j++) { const i = I(x + j, y0 + t), v = f * (j ? 0.6 : 1); if (v > run[i]) run[i] = v; }
        if (r() < 0.25) x += r() < 0.5 ? -1 : 1;
      }
    };
    for (let k = 0; k < 14; k++) {
      const big = k < 2, rad = big ? 1.7 + r() * 0.3 : 0.6 + r() * 0.7;
      const cx = Math.floor(r() * W), cy = k % 3 === 2 ? 48 + Math.floor(r() * 14) : 36 + Math.floor(r() * 11);
      if (rad < 1.3) { chips[I(cx, cy)] = 2; if (rad > 0.95) chips[I(cx + 1, cy)] = 2; } else chip(chips, W, r, cx, cy, rad);
      if (k % 2 === 0) bleed(cx, cy + 1, 8 + Math.floor(r() * 13));
    }
    for (let k = 0; k < 3; k++) bleed(Math.floor(r() * W), 42, 5 + Math.floor(r() * 7));
    for (let i = 0; i < W * W; i++) rust[i] = run[i];
    for (let i = 0; i < W * W; i++) if (chips[i]) H.a[i] -= 0.5;
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = [72, 110, 170];
      c = mix(c, [118, 140, 172], clamp01(fade(x, y) * 0.9) * 0.4);
      c = mix(c, [48, 54, 62], clamp01(grime(x, y) + 0.1) * 0.22);
      if (weld[i] > 0.6) c = shade(c, 1.04);
      const top = 40 + wob(x, 0) - y;                  // dust on the upper side of the weld bead
      if (top > 0.6 && top < 2.6) c = mix(c, [128, 126, 118], 0.08 * clamp01(0.5 + grime(x * 2, y)));
      if (chips[i] === 1) c = [112, 74, 60];
      else if (chips[i] === 2) c = mix([96, 92, 88], [98, 62, 42], 0.6);
      if (rust[i] && !chips[i]) c = mix(c, [140, 84, 46], Math.min(0.5, rust[i] * 0.6));
      return c;
    }, 0.6, { cavity: 0.1, gloss: 0.22 });
  };

  const MATX = {
    cfin: { tex: D + 'cyl_fins', P: 16 }, pe: { tex: D + 'pe_tank', P: 16 }, mshell: { tex: D + 'mill_shell', P: 16 },
    gear: { tex: D + 'gear', P: 8 }, coil0: { tex: D + 'coil_cold', P: 8 }, coil1: { tex: D + 'coil_hot', P: 8 },
    gel0: { tex: D + 'gel_dry', P: 8 }, gel1: { tex: D + 'gel_wet', P: 8 }, abl: { tex: D + 'air_blue', P: 16 },
  };
  const mk = (p) => FUTK.mk(MATX, p);
  const paint = (root) => FUTK.paintSet(root, D, T);

  // ---------------------------------------------------------------- instrument air
  // Two-stage vertical air-cooled compressor on a skid: crankcase, finned LP and HP cylinders, intercooler coil,
  // the motor at the east end on the same shaft, the flywheel (partial) at the west end.
  function compressor() {
    const m = mk('plant/blue');
    skid(m, 'skid', [0, 1], [32, 15]);
    P(m, 'crankcase', [4, 1.4, 4], [18, 8.6, 12], 'blue');
    P(m, 'sump', [5, 1.4, 3.4], [17, 4, 12.6], 'blue');
    P(m, 'bearing_w', [3.2, 5, 5.6], [4.4, 11, 10.4], 'ci');
    m.prism('crank_out', 'x', [8, 8], 1, 3.6, 4.4, 'bright', { split: '' });
    // cylinders: LP big, HP small, finned barrels with heads and valve covers
    for (const [x, r, n] of [[8, 3.2, 'lp'], [15, 2.4, 'hp']]) {
      m.cylY(n + '_barrel', [x, 8], r, 8.6, 14.6, 'cfin');
      P(m, n + '_head', [x - r - 0.4, 14.6, 8 - r - 0.4], [x + r + 0.4, 16.2, 8 + r + 0.4], 'blue');
      P(m, n + '_valves', [x - r + 0.4, 16.2, 8 - r + 0.6], [x + r - 0.4, 17, 8 + r - 0.6], 'ci');
    }
    // intercooler: finned tube from LP head down and over to HP head; delivery pipe to the east
    P(m, 'ic_up', [10.6, 15, 11.6], [11.6, 18.6, 12.6], 'p_air');
    P(m, 'ic_run', [10.6, 17.6, 11.6], [15.4, 18.6, 12.6], 'cfin');
    P(m, 'ic_down', [14.4, 15.6, 11.6], [15.4, 18.6, 12.6], 'p_air');
    P(m, 'delivery', [16.4, 15, 3.6], [17.4, 16, 4.6], 'p_air');
    P(m, 'delivery_run', [16.4, 13, 0.4], [17.4, 16, 3.6], 'p_air');
    P(m, 'unloader', [12, 14, 1.4], [14, 16, 3.4], 'ci');
    gauge(m, 'gauge_lp', 8, 12, 4.4, 1);
    gauge(m, 'gauge_hp', 15, 12, 5.2, 1);
    // coupling guard and the motor on the same shaft
    P(m, 'guard', [18, 4.4, 4.6], [20.4, 11.4, 11.4], 'yel');
    motor(m, 'motor', 'x', [8, 8], 4.6, 20.4, 31.4, 'blue');
    P(m, 'motor_base', [20.4, 1.4, 3], [31.4, 3.4, 13], 'frame');
    m.decal('plate', [10, 4, 3.8], [14, 6, 4], 'blue', 'north', 'parts.plate');
    return m;
  }
  // Flywheel at the west end: rim, six spokes, hub, about x through (y 8, z 8).
  function flywheel() {
    const m = mk('material/steel');
    m.ring('rim', 'x', [8, 8], 5.5, 1.2, 0.4, 3.6, 'st');
    for (const a of [0, 45, -45]) P(m, 'spoke' + a, [1.4, 3, 7.4], [2.6, 13, 8.6], 'st', { rot: a ? { axis: 'x', angle: a, origin: [8, 8, 8] } : undefined });
    P(m, 'spoke_h', [1.4, 7.4, 3], [2.6, 8.6, 13], 'st');
    m.prism('hub', 'x', [8, 8], 1.5, 0, 4, 'red', { split: '', ends: ['west', 'east'] });
    return m;
  }
  // Vertical air receiver, 1x2 blocks: blue shell on three legs, manhole, safety valve, gauge, drain.
  function receiver() {
    const m = mk('m3util/air_blue');
    for (const [x, z] of [[3, 3.4], [12.2, 3.4], [7.6, 12.4]]) P(m, `leg_${x}`, [x, 0, z], [x + 1.2, 6, z + 1.2], 'frame');
    vessel(m, 'shell', [8, 8], 6.2, 6, 27, 'abl', { bottom: true });
    m.cylY('manhole', [8, 1.2], 2.2, 10, 14, 'abl');
    P(m, 'manhole_cover', [5.6, 9.6, 0.2], [10.4, 14.4, 1], 'ci');
    P(m, 'inlet', [-0.5, 20, 7.4], [2, 21.2, 8.6], 'p_air'); flange(m, 'inlet_fl', 'x', [20.6, 8], 0.6, 1.6, 'ci');
    P(m, 'outlet', [14, 24, 7.4], [16.5, 25.2, 8.6], 'p_air'); flange(m, 'outlet_fl', 'x', [24.6, 8], 0.6, 14.2, 'ci');
    P(m, 'sv_stem', [7.6, 30.4, 7.6], [8.4, 31.2, 8.4], 'br');
    P(m, 'sv_body', [7, 31, 7], [9, 32, 9], 'br');
    P(m, 'gauge_pipe', [9.6, 22, 1.8], [10.4, 26.6, 2.6], 'br');
    gauge(m, 'gauge', 10, 28, 1.6, 1.4);
    P(m, 'drain', [7.6, 2, 7.6], [8.4, 4.6, 8.4], 'br');
    P(m, 'drain_valve', [7, 2.4, 6.6], [9, 3.6, 8.6], 'red');
    m.decal('plate', [5.6, 17, 1.7], [9.4, 19, 1.9], 'abl', 'north', 'parts.plate');
    return m;
  }
  // Twin-tower heatless adsorption dryer: two columns, switching valve block below, purge manifold above,
  // control box with the silica gel dew point window and a lamp (green dry, red wet).
  function dryer(wet) {
    const m = mk('plant/light');
    P(m, 'base', [1, 0, 3], [15, 2, 15], 'frame');
    for (const [x, n] of [[4.4, 'a'], [11.6, 'b']]) {
      vessel(m, 'tower_' + n, [x, 9], 2.8, 5, 25, 'abl');
      P(m, 'foot_' + n, [x - 2, 2, 7], [x + 2, 5, 11], 'frame');
    }
    P(m, 'valve_block', [2, 2, 5.2], [14, 4.6, 7.4], 'ci');
    for (const x of [4, 8, 12]) P(m, 'actuator' + x, [x - 1, 4.6, 5.4], [x + 1, 6.4, 7.2], 'p_air');
    P(m, 'top_manifold', [3.6, 27, 8.4], [12.4, 28, 9.6], 'p_air');
    for (const x of [4, 11.2]) P(m, 'riser' + x, [x, 25.8, 8.6], [x + 0.8, 27, 9.4], 'p_air');
    P(m, 'purge_orifice', [7.4, 26.6, 8], [8.6, 28.4, 10], 'br');
    P(m, 'inlet', [0, 3, 6], [2, 4.2, 7], 'p_air'); P(m, 'outlet', [12.4, 27, 8.4], [16, 28, 9.6], 'p_air');
    cabinet(m, 'box', [5, 8, 1.6], [11, 16, 4], 'light', { plate: false });
    P(m, 'gel_frame', [6.2, 12.4, 1.1], [8.4, 15, 1.4], 'ci');
    P(m, 'gel', [6.6, 12.8, 0.9], [8, 14.6, 1.1], wet ? 'gel1' : 'gel0');
    lamp(m, 'dew', 9.6, 13.6, 1.4, wet ? 'l_r' : 'l_g', true, 0.5);
    P(m, 'silencer', [13, 2, 1], [15, 6, 3], 'ci');
    return m;
  }

  // ---------------------------------------------------------------- water treatment
  // Dosing skid, 2x1: two PE day tanks with level gauges and stirrers, two plunger metering pumps on one motor,
  // a calibration column, discharge lines. The pump head (plunger and its head) is the partial at x 22..26.
  function dosing() {
    const m = mk('plant/light');
    skid(m, 'skid', [0, 0], [32, 16]);
    for (const [x, n] of [[5.5, 'a'], [14, 'b']]) {
      m.cylY('tank_' + n, [x, 8.5], 4.2, 1.4, 12, 'pe', { cap: null });
      P(m, 'lid_' + n, [x - 3.4, 12, 5.1], [x + 3.4, 12.6, 11.9], 'pe');
      m.cylY('stir_' + n, [x, 8.5], 1.1, 12.6, 15.4, 'light', { cap: null });
      P(m, 'lvl_' + n, [x - 0.3, 3, 3.8], [x + 0.3, 11, 4.2], 'glass');
    }
    // pumps: frame, motor along x at the east end, two heads (the near one is the partial, the far one static)
    P(m, 'pump_frame', [19, 1.4, 3], [30.6, 6, 13], 'blue');
    P(m, 'gear_case', [19.4, 6, 9], [26.6, 9, 13], 'blue');
    motor(m, 'pump_motor', 'x', [9.6, 11], 2.4, 26.6, 31.4, 'blue', { feet: false });
    P(m, 'head_far_body', [22, 8, 9.4], [26, 12.4, 12.6], 'ss');
    P(m, 'stroke_knob', [20, 9, 10], [21, 10.6, 11.6], 'red');
    P(m, 'column', [17, 1.4, 1.4], [18, 12, 2.4], 'glass');
    for (const [x, mat] of [[24, 'p_alk'], [24.8, 'p_acid']]) P(m, 'disch_' + mat, [x - 0.4, 12.4, 6 + (mat === 'p_acid' ? 4 : 0)], [x + 0.4, 16, 6.8 + (mat === 'p_acid' ? 4 : 0)], mat);
    P(m, 'suction_a', [5.1, 2, 12.6], [21, 2.8, 13.4], 'p_alk');
    P(m, 'suction_b', [14, 2.6, 13.6], [22, 3.4, 14.4], 'p_acid');
    m.decal('warn', [8, 8, 4.25], [11.2, 10.8, 4.35], 'pe', 'north', 'parts.warning');
    cabinet(m, 'starter', [27, 6.4, 0.4], [31.6, 12, 3], 'light', { plate: false });
    lamp(m, 'run', 29.3, 10.6, 0.2, 'l_g', false, 0.4);
    return m;
  }
  function pumpHead() {
    const m = mk('electronics/ss');
    P(m, 'body', [22, 8, 4], [26, 12.4, 8], 'ss');
    m.prism('plunger', 'z', [24, 10.2], 0.6, 8, 9.4, 'bright', { split: '' });
    P(m, 'check_up', [23.4, 12.4, 5.4], [24.6, 15, 6.6], 'ss');
    P(m, 'check_down', [23.4, 6.6, 5.4], [24.6, 8, 6.6], 'ss');
    return m;
  }
  // Forced-draft decarbonizer: FRP column on a concrete plinth, 3 high about the middle block; distributor and
  // demister at the top with the vent hood, side blower with its motor low on the east, sight glasses, drain.
  function decarb() {
    const m = mk('fuel/frp_green');
    P(m, 'plinth', [1, -16, 1], [15, -14, 15], 'conc');
    m.cylY('shell', [8, 8], 6.2, -14, 26, 'frpg', { seed: 3, cap: 'fuel/frp_green' });
    for (const y of [-6, 6, 18]) m.ringY('band' + y, [8, 8], 6.6, 0.6, y, y + 0.8, 'frame');
    m.cylY('roof', [8, 8], 5, 26, 27.4, 'frpg', { cap: 'fuel/frp_green' });
    m.cylY('vent', [8, 8], 2.2, 27.4, 30, 'frpg', { cap: 'fuel/frp_green' });
    P(m, 'hood', [5, 30, 5], [11, 31, 11], 'frpg');
    P(m, 'water_in', [13.6, 23, 7.2], [16, 24.6, 8.8], 'p_water'); flange(m, 'water_in_fl', 'x', [23.8, 8], 0.8, 14.4, 'ci');
    P(m, 'water_out', [13.6, -12, 7.2], [16, -10.4, 8.8], 'p_water');
    // blower: volute box, inlet bell with a guard, motor below it
    P(m, 'volute', [13, -10, 2], [16, -3, 8], 'blue');
    P(m, 'duct', [12, -8, 3], [14, -5, 7], 'blue');
    m.prism('inlet', 'z', [14.5, -6.5], 2, 0.6, 2, 'blue', { split: '', ends: ['north'] });
    P(m, 'motor_stool', [12.6, -14, 1.4], [16, -12, 8.6], 'frame');
    motor(m, 'motor', 'z', [14.3, -11], 1.6, 2, 8, 'blue', { feet: false });
    for (const y of [-2, 14]) { m.prism('sight' + y, 'z', [8, y], 1.2, 1.2, 2, 'ci', { split: '', ends: ['north'] }); P(m, 'sight_glass' + y, [7.2, y - 0.8, 1.1], [8.8, y + 0.8, 1.2], 'glass'); }
    ladder(m, 'ladder', 1.6, 0.6, -14, 27, 'x');
    m.decal('plate', [6, 8, 1.75], [10, 10, 1.85], 'frpg', 'north', 'parts.plate');
    return m;
  }

  // ---------------------------------------------------------------- process heater
  // Electric process heater (kind=electric): flanged pressure vessel with the heating element bundle, terminal
  // enclosure with the element glow behind a mesh when on, in/out flanges east and west.
  function heaterElectric(on) {
    const m = mk('plant/light');
    P(m, 'base', [1, 0, 2], [15, 2, 14], 'frame');
    m.prism('shell', 'x', [8, 8], 5, 2, 12, 'clad', { split: '' });
    m.prism('flange', 'x', [8, 8], 6, 1, 2, 'ci', { split: '', ends: ['west', 'east'] });
    m.prism('cover', 'x', [8, 8], 5.6, 0.2, 1, 'ci', { split: '', ends: ['west'] });
    cabinet(m, 'tbox', [11.4, 3, 2.6], [15.6, 15, 13.4], 'light', { plate: false });
    P(m, 'mesh', [12.6, 5, 2.1], [14.6, 10, 2.4], on ? 'coil1' : 'coil0');
    if (on) P(m, 'glow_mesh', [12.6, 5, 2], [14.6, 10, 2.1], 'coil1', { hide: ['south'] });
    lamp(m, 'on', 13.6, 12.6, 2.4, on ? 'l_a' : 'l_off', on, 0.5);
    P(m, 'in', [-1.5, 3, 7.2], [1, 4.6, 8.8], 'p_liq'); P(m, 'out', [6, 13, 7.2], [7.6, 17, 8.8], 'p_steam');
    P(m, 'tsensor', [9, 13, 7.6], [9.8, 15, 8.4], 'ss');
    m.decal('hv', [3, 10.2, 2.6], [6, 13, 2.8], 'clad', 'north', 'parts.warning');
    return m;
  }
  // Fired heater controller (kind=fired): a furnace front panel — casing plate, burner register with its gas
  // train, a peep door (lit when on), the draft gauge and the flame lamp.
  function heaterFired(on) {
    const m = mk('plant/furnace_casing');
    P(m, 'casing', [0, 0, 2], [16, 16, 16], 'casing');
    P(m, 'refr_lip', [1, 1, 1.6], [15, 15, 2], 'dinas');
    m.decal('peep', [5.5, 9, 1.4], [8.7, 13, 1.6], 'casing', 'north', on ? 'parts.peep_lit' : 'parts.peep');
    if (on) P(m, 'glow_peep', [6.3, 10.6, 1.35], [7.9, 12.2, 1.4], 'fglow', { hide: ['south'] });
    m.prism('register', 'z', [8, 5], 3, 0.6, 1.6, 'ci', { split: '', ends: ['north'] });
    m.prism('burner', 'z', [8, 5], 1.2, -0.6, 0.6, 'bright', { split: '', ends: ['north'] });
    P(m, 'gas_train', [8.6, 4.4, -0.6], [15, 5.6, 0.6], 'p_gas');
    P(m, 'gas_valve', [11.4, 3.8, -1.2], [12.6, 6.2, 0.2], 'red');
    P(m, 'air_damper', [1, 2, 0.6], [4, 8, 2], 'ci');
    gauge(m, 'draft', 12, 12, 2, 1.2);
    lamp(m, 'flame', 3, 12, 1.6, on ? 'l_g' : 'l_off', on, 0.6);
    m.decal('plate', [1.5, 14, 1.75], [5.5, 15.4, 1.85], 'casing', 'north', 'parts.tag');
    return m;
  }

  // ---------------------------------------------------------------- coal mill
  // Ball-tube mill, 3x3x3 about the middle block: concrete pedestals at both ends with trunnion bearings, the
  // gear guard over the girth gear, pinion, gearbox and motor on the south side, feed chute at the west, the
  // discharge cone and classifier duct at the east. The drum is the partial.
  function mill() {
    const m = mk('m3util/mill_shell');
    P(m, 'found', [-16, -16, -12], [32, -14, 28], 'conc');
    for (const [x0, n] of [[-16, 'w'], [28, 'e']]) {
      P(m, 'ped_' + n, [x0, -14, -2], [x0 + 4, 0, 18], 'conc');
      P(m, 'bearing_' + n, [x0 + 0.4, 0, 1], [x0 + 3.6, 6, 15], 'ci');
      P(m, 'bearing_cap_' + n, [x0 + 0.6, 6, 2], [x0 + 3.4, 9.4, 14], 'ci');
    }
    // gear guard: a hood over the girth gear at x 16..19
    P(m, 'guard_top', [15.2, 22.6, -7], [19.8, 23.6, 23], 'yel');
    for (const s of [-1, 1]) P(m, 'guard_side' + s, [15.2, -6, s < 0 ? -8 : 23], [19.8, 22.6, s < 0 ? -7 : 24], 'yel');
    // drive on the south: pinion housing, gearbox, coupling, motor
    P(m, 'pinion', [15, -6, 23], [20, 0, 26], 'ci');
    P(m, 'gearbox', [14, -14, 23.6], [22, -4, 28], 'green');
    P(m, 'coupling', [22, -11, 24.6], [24, -7, 27], 'yel');
    motor(m, 'motor', 'x', [-9, 25.8], 5, 24, 32, 'green', { feet: false });
    // feed chute down to the west trunnion, discharge at the east
    P(m, 'feed_hopper', [-15, 18, 3], [-9, 26, 13], 'mshell');
    P(m, 'feed_chute', [-15, 9, 5], [-12, 18, 11], 'mshell');
    P(m, 'disch_hood', [28, 4, -2], [32, 24, 18], 'mshell');
    P(m, 'class_duct', [26, 24, 4], [32, 30, 12], 'mshell');
    P(m, 'reject_chute', [26, -14, 6], [30, 4, 10], 'mshell');
    for (const [x, z] of [[-6, -12], [12, -12]]) P(m, 'walkway' + x, [x, -14, z], [x + 10, -13.4, z + 4], 'grat');
    m.decal('haz', [-15.5, -12, -2.1], [-12.5, -9.4, -2], 'conc', 'north', 'parts.warning');
    return m;
  }
  // Drum: armoured shell about x through (8, 8), r 13, the girth gear at x 16..19 and the trunnions at the ends.
  function millDrum() {
    const m = mk('m3util/mill_shell');
    m.prism('shell', 'x', [8, 8], 12.4, -10, 26, 'mshell', { split: 'x', ends: ['west', 'east'] });
    m.prism('head_w', 'x', [8, 8], 10, -12, -10, 'mshell', { split: '', ends: ['west'] });
    m.prism('head_e', 'x', [8, 8], 10, 26, 28, 'mshell', { split: '', ends: ['east'] });
    m.prism('gear', 'x', [8, 8], 13, 16, 19, 'gear', { split: '', ends: ['west', 'east'] });
    for (const x of [-4, 6, 22]) m.ring('band' + x, 'x', [8, 8], 12.9, 0.8, x, x + 1.4, 'ci');
    m.prism('manhole', 'x', [8, 20.6], 1.6, 0, 4, 'ci', { split: '' });
    return m;
  }

  const BUILDS = {
    instrument_air_compressor: { model: compressor, cat: 'automation' },
    'instrument_air_compressor/flywheel': { model: flywheel, cat: 'automation', java: 'instrument_air_compressor/partial/flywheel' },
    air_receiver: { model: receiver, cat: 'automation' },
    air_dryer: { model: () => dryer(false), cat: 'automation' },
    air_dryer_wet: { model: () => dryer(true), cat: 'automation' },
    chemical_dosing_skid: { model: dosing, cat: 'water_treatment' },
    'chemical_dosing_skid/pump_head': { model: pumpHead, cat: 'water_treatment', java: 'chemical_dosing_skid/partial/pump_head' },
    decarbonizer: { model: decarb, cat: 'water_treatment' },
    process_heater: { model: () => heaterElectric(false), cat: 'boilers' },
    process_heater_on: { model: () => heaterElectric(true), cat: 'boilers' },
    process_heater_fired: { model: () => heaterFired(false), cat: 'boilers' },
    process_heater_fired_on: { model: () => heaterFired(true), cat: 'boilers' },
    coal_mill: { model: mill, cat: 'boilers' },
    'coal_mill/drum': { model: millDrum, cat: 'boilers', java: 'coal_mill/partial/drum' },
  };
  window.M3U = FUTK.machine(BUILDS, paint);
})();
