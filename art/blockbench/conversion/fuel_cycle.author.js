// Uranium conversion, fuel fabrication and hydrometallurgy, hand-authored for Blockbench (replaces the
// spec_fuelcycle.py and spec_mining.py placeholders): dissolver, denitration reactor, hydrofluorination reactor,
// fluorination flame tower, fluorine cell, HF kiln with its shell, reduction furnace; pellet press with its ram,
// sintering furnace, rod loading station, assembly jig, Acheson furnace; leach tank and mixer-settler with their
// agitators, precipitation tank, ion exchange columns, rotary calciner with its shell.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/conversion/fuel_cycle.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); FUEL.paint('<repo>')
//   await FUEL.exportAll('<repo>')
//
// Front to the north; all single blocks. Static multipart parts (PcBlockStateProvider): hf_kiln + partial/shell,
// rotary_calciner + partial/shell, pellet_press + partial/ram, leach_tank + partial/agitator, mixer_settler +
// partial/impeller. Pipe colours by GOST 14202: acids orange, gases yellow, steam red, water green.
(function () {
  const path = require('path');
  const { rng, mix, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade, lumps } = PCART.relief;
  const TEX = 'fuel/';
  const T = {};

  // ---------------------------------------------------------------- textures, 4 px a model unit (64 px a block)
  // Height field plus albedo, lit from the top left (PCART.relief); every tile wraps.
  const W = 64, I = (x, y) => wrap(y, W) * W + wrap(x, W), mask = () => new Float32Array(W * W);
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // Tileable value noise with cells cx by cy px (a long cx gives streaks along x).
  const aniso = (seed, cx, cy) => {
    const gw = Math.max(1, Math.round(W / cx)), gh = Math.max(1, Math.round(W / cy)), n = PCART.vnoise(rng(seed), gw, gh, 1);
    return (x, y) => n(x * gw / W, y * gh / W);
  };
  // A round dent (pit, crater) or, with a positive depth, a bump.
  const dent = (H, cx, cy, rad, depth) => {
    const R = Math.ceil(rad);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(i, j); if (d < rad) H.add(cx + i, cy + j, depth * (1 - (d / rad) ** 2)); }
  };
  // A run down the face from (x0, y0): condensate, liquor, oil or rust, fading out, wandering a pixel now and then;
  // fadeIn px for a run that gathers from a film instead of leaving a spot.
  const run = (Mk, r, x0, y0, len, wid, str, fadeIn = 0) => {
    let x = Math.round(x0);
    for (let t = 0; t < len; t++) {
      const a = str * (1 - t / len) ** 0.7 * (fadeIn ? Math.min(1, (t + 1) / fadeIn) : 1);
      for (let i = -wid; i <= wid; i++) { const k = I(x + i, y0 + t); Mk[k] = Math.max(Mk[k], a * (1 - Math.abs(i) / (wid + 1))); }
      if (r() < 0.12) x += r() < 0.5 ? -1 : 1;
    }
  };

  // Monel 400 shell plate of the hydrofluorination column and the flame tower (HF at 400-550 C): dull warm
  // nickel-copper grey with the faint rolling marks of the plate; one circumferential seam between two shell courses,
  // its TIG bead a 2 px smooth convex band (a real cap is 10-20 mm), flap-disc grinding marks across it and a 3 px heat
  // tint either side (blue-grey at the toe, bronze, fading straw); the grey-green fluoride film the HF condensate
  // leaves where it gathered under the seam and ran down, a few pits along those runs; broad bronze tint from the hot
  // bed inside.
  T.monel = () => {
    const H = field(W, W), r = rng(11101), wave = fbm(11102, W, W, [32, 16], [0.9, 0.5]), roll = aniso(11103, 32, 3);
    const heat = fbm(11104, W, W, [32, 16], [1.4, 0.6]), wander = fbm(11105, W, 1, [16, 8], [1.6, 0.8]);
    const Y0 = 41, RUN = mask(), PIT = mask(), GRIND = mask();
    const cy = (x) => Y0 + wander(x, 0) * 0.9, hw = (x) => 0.9 + wander(x + 23, 0) * 0.15;
    const dist = (x, y) => { const d = y - cy(x); return Math.abs(((d + W * 1.5) % W) - W / 2); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = wave(x, y) * 0.8 + (roll(x, y) - 0.5) * 0.06;
      const a = dist(x, y), w = hw(x);
      if (a < w) h += 0.45 * Math.cos(Math.PI / 2 * a / w);
      else if (a < w + 1) h -= 0.1;
      H.set(x, y, h);
    }
    for (let i = 0; i < 8; i++) {
      const x0 = r() * W, y0 = Y0 + (r() - 0.5) * 7, ang = (r() < 0.5 ? -1 : 1) * (0.35 + r() * 0.35), len = 4 + r() * 5;
      for (let t = 0; t < len; t++) { const x = x0 + Math.cos(ang) * t, y = y0 + Math.sin(ang) * t; GRIND[I(x, y)] = 0.4 + 0.6 * Math.sin(Math.PI * t / len); H.add(x, y, -0.12); }
    }
    const runs = [];
    for (let i = 0; i < 10; i++) {
      const fromSeam = i < 7, x0 = r() * W, y0 = fromSeam ? Y0 + 2.5 : r() * W, len = fromSeam ? 10 + r() * 18 : 5 + r() * 9;
      run(RUN, r, x0, y0, len, r() < 0.6 ? 1 : 0, fromSeam ? 0.6 + r() * 0.4 : 0.3 + r() * 0.2, 5); runs.push([x0, y0, len]);
    }
    for (const [ri, f] of [[1, 0.35], [3, 0.8], [5, 0.55]]) {
      const [x0, y0, len] = runs[ri], x = x0 + Math.round((r() - 0.5) * 2), y = y0 + 3 + f * len * 0.9, pr = 0.6 + r() * 0.4;
      dent(H, x, y, pr, -0.6);
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const d = Math.hypot(j, k), m = I(x + j, y + k); if (d < pr + 0.6) PIT[m] = Math.max(PIT[m], d < pr * 0.6 ? 1 : 0.4); }
    }
    return bake(H, (x, y) => {
      const k = I(x, y), a = dist(x, y), w = hw(x), jit = wander(x + 40, 0) * 1.0;
      let c = mix([160, 156, 146], [152, 130, 102], clamp01(heat(x, y) * 0.9 - 0.05) * 0.45);
      c = shade(c, 0.98 + (roll(x, y) - 0.5) * 0.04);
      if (a < w) c = mix([156, 152, 144], [136, 128, 118], clamp01(a / w) ** 2);
      else {
        const t = a - w;
        if (t < 1 + jit * 0.5) c = mix(c, [124, 128, 146], 0.26);
        else if (t < 2 + jit) c = mix(c, [152, 116, 86], 0.34);
        else if (t < 3.2 + jit) c = mix(c, [186, 166, 116], 0.3 * (1 - (t - 2 - jit) / 1.2));
      }
      if (GRIND[k]) c = mix(c, [196, 194, 188], 0.5 * GRIND[k]);
      if (RUN[k]) c = mix(c, [118, 126, 110], 0.5 * RUN[k]);
      if (PIT[k] >= 1) c = mix(c, [96, 100, 92], 0.7); else if (PIT[k]) c = mix(c, [118, 126, 110], 0.35);
      return c;
    }, 0.55, { gloss: 0.12, cavity: 0.14 });
  };

  // Uranium trioxide from the denitration pots: a matte orange powder in soft agglomerates with a few bits of broken
  // cake. Through the hopper glass the bed shows the strata of successive charges, wavy and of uneven thickness, each
  // only a shade different from the next (a tumbled bed in the calciner shows them even less).
  T.uo3 = () => {
    const g = lumps(W, 520, 11111, 0.7, 1.6, 0.7), cake = lumps(W, 8, 11112, 2.5, 4.5, 0.45), H = field(W, W), r = rng(11113);
    const warp = fbm(11114, W, W, [64, 32, 16], [16, 8, 3]), soft = fbm(11116, W, W, [16, 8], [1, 0.6]);
    const LAY = [9, 14, 6, 12, 10, 13], TONE = LAY.map(() => [r(), r()]);
    // Layer at a pixel and how far into it, the boundary blended over 2 px with the layer above.
    const layer = (x, y) => {
      let s = ((y + warp(x, y)) % W + W) % W, i = 0;
      while (i < LAY.length - 1 && s >= LAY[i]) { s -= LAY[i]; i++; }
      return { i, f: smooth(0, 2, s) };
    };
    const top = (x, y) => { const a = g(x, y), b = cake(x, y); return b.h > a.h + 0.4 ? { p: b, h: b.h, cake: true } : { p: a, h: a.h, cake: false }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, soft(x, y) * 0.7 + top(x, y).h * 0.14);
    return bake(H, (x, y) => {
      const { i, f } = layer(x, y), q = top(x, y), p = q.p, prev = TONE[(i + LAY.length - 1) % LAY.length], t = TONE[i];
      const tn = prev[0] + (t[0] - prev[0]) * f;
      let c = mix([210, 136, 58], [218, 144, 66], tn * 0.85 + p.site.v * 0.15);
      if (q.cake) c = mix(c, [196, 126, 52], 0.3);
      return shade(c, 1.02 + soft(x, y) * 0.04);
    }, 0.5, { cavity: 0.1 });
  };

  // Press feed of ceramic UO2: a matte fine powder (the granules are a tenth to one millimetre, far below a pixel),
  // brown-black, heaped in soft mounds with a few slump lines and the odd 1-2 px agglomerate; dull and a little
  // greyer on the crests, no steel glints.
  T.uo2 = () => {
    const H = field(W, W), soft = fbm(11121, W, W, [16, 8], [1, 0.5]), tone = fbm(11123, W, W, [16, 8], [1, 0.5]), agg = lumps(W, 5, 11124, 1, 2, 0.6);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const a = agg(x, y); H.set(x, y, 2 + soft(x, y) * 1.1 + (a.h > 0 ? a.h * 0.12 : 0)); }
    return bake(H, (x, y) => {
      const a = agg(x, y), v = clamp01(0.5 + soft(x, y) * 0.5);
      const c = mix([52, 45, 40], [64, 58, 53], v * 0.7 + (a.h > 0 ? 0.3 : 0));
      return shade(c, 1 + tone(x, y) * 0.05);
    }, 0.5, { gloss: 0.08, cavity: 0.12 });
  };

  // Green salt (UF4) from the moving-bed reactor: a cool emerald heap of fine crystalline powder that ran down in
  // a few soft lobes, the grain showing only as a fine tooth; patches caked by moisture into a smoother, greyer crust
  // with a 1 px step at its edge and a few dry hairline cracks.
  T.uf4 = () => {
    const g = lumps(W, 600, 11131, 0.7, 1.6, 0.7), flow = aniso(11132, 12, 21), crust = fbm(11133, W, W, [24, 12, 6], [1.3, 0.6, 0.3]);
    const H = field(W, W), tone = fbm(11135, W, W, [24, 8], [1, 0.5]), crk = fbm(11136, W, W, [12, 6], [1, 0.6]);
    const caked = (x, y) => crust(x, y) > 0.46;
    const crack = (x, y) => caked(x, y) && Math.abs(crk(x, y)) < 0.025;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, flow(x, y) * 0.6 + (caked(x, y) ? 0.3 : g(x, y).h * 0.12) - (crack(x, y) ? 0.25 : 0));
    }
    return bake(H, (x, y) => {
      const q = g(x, y);
      let c = mix([98, 146, 104], [122, 166, 124], q.site.v * 0.4 + flow(x, y) * 0.6);
      if (caked(x, y)) c = mix(c, [112, 134, 108], 0.3);
      if (crack(x, y)) c = shade(c, 0.78);
      return shade(c, 1 + tone(x, y) * 0.06);
    }, 0.5, { cavity: 0.1 });
  };

  // Ammonium diuranate at the slurry outlet: the yellow precipitate as a wet paste like mustard, soft swells where it
  // slumped, glossy where wet; a few slurry runs gathered from a wet film and ran down the outlet in deeper ochre, a
  // line of light along the left edge of each, and three or four crumbs of paste dried a little paler.
  T.yellowcake = () => {
    const H = field(W, W), r = rng(11142), slump = fbm(11141, W, W, [32, 16, 8], [1.6, 0.8, 0.3]), fine = fbm(11144, W, W, [4, 2], [1, 0.5]);
    const crumb = lumps(W, 4, 11143, 0.8, 1.6, 0.5), DRIP = mask();
    for (let i = 0; i < 3; i++) {
      const x0 = r() * W, y0 = r() * W, len = 12 + r() * 18;
      run(DRIP, r, x0, y0, len, 1, 0.6 + r() * 0.3, 8);
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = crumb(x, y); H.set(x, y, slump(x, y) * 0.9 + DRIP[I(x, y)] * 0.12 + fine(x, y) * 0.08 + (k.h > 0 ? 0.04 + k.h * 0.1 : 0)); }
    return bake(H, (x, y) => {
      const k = crumb(x, y), dr = DRIP[I(x, y)];
      let c = mix([218, 182, 66], [234, 202, 84], clamp01(0.5 + slump(x, y) * 0.6));
      if (dr) c = mix(c, [200, 152, 36], dr * 0.6);
      if (dr > 0.25 && DRIP[I(x - 1, y)] < 0.25) c = mix(c, [246, 228, 150], 0.45);
      if (k.h > 0) c = mix(c, [240, 224, 128], 0.4);
      return shade(c, 1 + fine(x, y) * 0.04);
    }, 0.5, { gloss: 0.45, cavity: 0.14 });
  };

  // Leach pulp in an agitated tank, seen from above: brown ore slurry dragged round by the impeller, the turbulence
  // streaking it a little lighter and darker; thin soft streaks of cream-brown froth (CO2 off the carbonates in the
  // acid) dragged along the flow, a few glints on it, a burst crater or two; the wet surface shows as one broad
  // sheen, not as bumps.
  T.pulp = () => {
    const H = field(W, W), warp = fbm(11151, W, W, [64, 32, 16], [9, 5, 2]), stk = aniso(11153, 32, 3), r = rng(11154);
    const swell = fbm(11155, W, W, [32, 16], [1, 0.5]), turb = fbm(11156, W, W, [16, 8], [1, 0.5]);
    const ph = (x, y) => (x + y * 2) * 2 * Math.PI / W + warp(x, y) * 0.45;
    const F = (x, y) => smooth(0.64, 0.78, stk(x + warp(x, y) * 1.2, y + warp(x + 31, y) * 0.3));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, swell(x, y) * 0.6 + F(x, y) * 0.08);
    const CR = mask(), GL = mask();
    for (let i = 0; i < 3; i++) {
      const x = Math.floor(r() * W), y = Math.floor(r() * W), pr = 1 + r() * 0.5;
      dent(H, x, y, pr, -0.5); dent(H, x, y, pr + 1, 0.2);
      for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (Math.hypot(j, k) < pr + 1) CR[I(x + j, y + k)] = 1;
    }
    for (let n = 0, tries = 0; n < 4 && tries < 400; tries++) { const x = Math.floor(r() * W), y = Math.floor(r() * W); if (F(x, y) > 0.7) { GL[I(x, y)] = 1; n++; } }
    return bake(H, (x, y) => {
      const f = F(x, y);
      let c = mix([86, 64, 42], [120, 92, 62], clamp01(0.5 + Math.sin(ph(x, y)) * 0.06 + turb(x, y) * 0.2));
      if (CR[I(x, y)]) c = mix(c, [146, 126, 96], 0.3);
      c = mix(c, [146, 128, 100], 0.6 * f);
      return c;
    }, 0.5, { gloss: 0.4, cavity: 0.1, emit: (x, y) => (GL[I(x, y)] ? [214, 204, 184] : null) });
  };

  // Filament-wound FRP vessel under a green gelcoat (leach tanks, mixer-settlers, ion exchange columns): the sun has
  // chalked the gelcoat in a broad low veil, and the crossing helical bands of glass roving (8 px wide) faintly
  // telegraph through everywhere, a slightly darker resin-rich line at each band edge, wandering as winding does;
  // liquor splashed from the nozzles left two faint yellow-brown stains that ran and faded downwards; a few scuffs and
  // one pixel chip down to the pale glass.
  T.frp_green = () => {
    const H = field(W, W), r = rng(11161), wob = fbm(11162, W, W, [32, 16], [3, 1.2]), wave = fbm(11163, W, W, [32, 16], [0.8, 0.3]);
    const chalk = fbm(11164, W, W, [64], [1.4]), RUN = mask(), SCUFF = mask(), CHIP = mask();
    const f8 = (u) => ((u % 8) + 8) % 8, tri = (u) => Math.abs(f8(u) - 4) / 4;
    const u1 = (x, y) => x + y * 2 + wob(x, y), u2 = (x, y) => x - y * 2 + wob(x + 17, y + 9);
    const ch = (x, y) => Math.max(0.15, Math.min(0.45, 0.3 + chalk(x, y) * 0.5));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      H.set(x, y, wave(x, y) * 0.6 + (tri(u1(x, y)) + tri(u2(x, y))) * 0.06);
    }
    for (let i = 0; i < 2; i++) run(RUN, r, r() * W, r() * W, 16 + r() * 20, 1, 0.15, 8);
    for (let i = 0; i < 4; i++) {
      const x0 = r() * W, y0 = r() * W, ang = (r() - 0.5) * 0.8, len = 5 + r() * 8;
      for (let t = 0; t < len; t++) { const x = x0 + Math.cos(ang) * t, y = y0 + Math.sin(ang) * t; SCUFF[I(x, y)] = Math.sin(Math.PI * t / len); H.add(x, y, -0.08); }
    }
    { const x = Math.floor(r() * W), y = Math.floor(r() * W); CHIP[I(x, y)] = 1; H.add(x, y, -0.4); }
    return bake(H, (x, y) => {
      const k = I(x, y), a = ch(x, y), seam = Math.min(f8(u1(x, y)), f8(u2(x, y)));
      let c = mix([72, 112, 86], [114, 136, 120], a * 0.55);
      if (seam < 1) c = shade(c, 0.95);
      if (RUN[k]) c = mix(c, [128, 114, 68], RUN[k]);
      if (SCUFF[k]) c = mix(c, [112, 134, 118], 0.45 * SCUFF[k]);
      if (CHIP[k] >= 1) c = [150, 162, 144];
      return c;
    }, 0.6, { gloss: 0.18, cavity: 0.12 });
  };

  // Pellet press frame: welded and cast steel filled smooth with putty and enamelled in light machine-tool green;
  // gentle waves where the filler was sanded, a faint orange peel of the enamel, small chips at the knocks showing the
  // red-brown GF-021 primer round the dark metal (a short rust run from one), and a short hydraulic oil weep from a
  // fitting that darkens and glosses the paint.
  T.fuel_green = () => {
    const H = field(W, W), r = rng(11171), wave = fbm(11172, W, W, [64, 32, 16], [1.2, 0.8, 0.3]), peel = fbm(11173, W, W, [3, 1.5], [1, 0.6]);
    const CHIP = mask(), RUST = mask(), OIL = mask();
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.9 + peel(x, y) * 0.04);
    for (let i = 0; i < 4; i++) {
      const cx = r() * W, cy = r() * W, rad = 0.8 + r() * 0.8, ph = [r() * 6, r() * 6], am = [0.2 + r() * 0.2, 0.1 + r() * 0.15];
      for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) {
        const d = Math.hypot(j, k), an = Math.atan2(j, k), rr = rad * (1 + am[0] * Math.sin(2 * an + ph[0]) + am[1] * Math.sin(3 * an + ph[1])), m = I(cx + k, cy + j);
        if (d < rr) { CHIP[m] = d < rr * 0.5 ? 1 : 0.5; H.add(cx + k, cy + j, -0.35); } else if (d < rr + 0.8) H.add(cx + k, cy + j, 0.12);
      }
      if (i === 0) run(RUST, r, cx, cy + rad, 4 + r() * 4, 0, 0.5);
    }
    const ox = r() * W, oy = 4 + r() * 10;
    run(OIL, r, ox, oy, 10, 1, 0.3, 6);
    for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) { const d = Math.hypot(j, k), m = I(ox + k, oy + j); if (d < 1.8) OIL[m] = Math.max(OIL[m], 0.35 * (1 - d / 1.8)); }
    return bake(H, (x, y) => {
      const k = I(x, y);
      let c = shade([102, 144, 116], 1 + wave(x, y) * 0.05);
      if (OIL[k]) c = mix(c, [58, 74, 58], 0.75 * OIL[k]);
      if (RUST[k]) c = mix(c, [124, 92, 62], 0.4 * RUST[k]);
      if (CHIP[k] >= 1) c = [88, 86, 84]; else if (CHIP[k]) c = [128, 92, 76];
      return c;
    }, 0.55, { gloss: 0.18, cavity: 0.14 });
  };

  // Fuel rod ends seen end-on in the loading tray and the assembly: a triangular (VVER) lattice at 4 px pitch, 16 rods
  // across a block; each rod's zircaloy end plug a flat 3 px disc, a bright rim on its top-left side, on some a 1 px
  // straw or blue weld tint; a 1 px dark gap between the rods.
  T.rods = () => {
    const H = field(W, W), r = rng(11181), PX = W / 16, PY = W / 18, R = 1.55, rod = [];
    for (let j = 0; j < 18; j++) for (let i = 0; i < 16; i++) rod.push({ x: (i + (j % 2) * 0.5) * PX + PX / 2 + 0.5, y: j * PY + PY / 2 + 0.5, v: r(), u: r(), t: r() });
    const near = (x, y) => {
      let best = rod[0], bd = 1e9, bx = 0, by = 0;
      for (const q of rod) {
        let dx = x + 0.5 - q.x, dy = y + 0.5 - q.y;
        if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W;
        if (dy > W / 2) dy -= W; if (dy < -W / 2) dy += W;
        const d = Math.hypot(dx, dy);
        if (d < bd) { bd = d; best = q; bx = dx; by = dy; }
      }
      return { q: best, d: bd, dx: bx, dy: by };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { d } = near(x, y);
      H.set(x, y, d < R ? 4 : 2.4);
    }
    return bake(H, (x, y) => {
      const { q, d, dx, dy } = near(x, y);
      if (d >= R) return [40, 42, 46];
      let c = mix([158, 160, 162], [184, 186, 186], q.v);
      if (q.t > 0.9 && d < 0.8) c = q.u < 0.5 ? [190, 170, 120] : [138, 146, 174];
      return dx + dy < -0.9 ? shade(c, 1.08) : c;
    }, 0.6, { gloss: 0.2, cavity: 0.1 });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    mon: { tex: TEX + 'monel', P: 16 }, uo3: { tex: TEX + 'uo3', P: 16 }, uo2: { tex: TEX + 'uo2', P: 16 }, uf4: { tex: TEX + 'uf4', P: 16 },
    yc: { tex: TEX + 'yellowcake', P: 16 }, pulp: { tex: TEX + 'pulp', P: 16 }, frpg: { tex: TEX + 'frp_green', P: 16 },
    fgreen: { tex: TEX + 'fuel_green', P: 16 }, rods: { tex: TEX + 'rods', P: 16 },
    ss: { tex: 'electronics/ss', P: 16 }, glass: { tex: 'electronics/glass', P: 16 }, fb: { tex: 'boilers/firebrick', P: 16 },
    gph: { tex: 'steelmaking/graphite', P: 16 }, fglow: { tex: 'rolling/furnace_glow', P: 16 }, frost: { tex: 'electronics/frost', P: 16 },
    cu: { tex: 'disconnector/copper', P: 16 }, en: { tex: 'switchgear_cell/enamel', P: 16 }, grat: { tex: 'steelmaking/grating', P: 8 },
    l_a: { tex: 'grid_lines/lamp_amber', P: 16 }, l_g: { tex: 'grid_lines/lamp_green', P: 16 }, gal: { tex: 'disconnector/galvanised', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });
  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }
  const legs = (m, mat, h, inset) => { const a = inset || 2; for (const [x, z] of [[a, a], [15 - a, a], [a, 15 - a], [15 - a, 15 - a]]) m.box(`leg_${x}_${z}`, [x, 0, z], [x + 1, h, z + 1], mat || 'frame', { split: '' }); };
  const pipe = (m, n, f, t, mat) => m.box(n, f, t, mat, { split: '' });

  // ---------------------------------------------------------------- conversion
  // Dissolver: stainless vessel on legs with a cone bottom, steam jacket, nitric acid feed, off-gas line, top
  // agitator drive, sight glass and the product drain.
  function dissolver() {
    const m = mk('electronics/ss');
    legs(m, 'frame', 4, 2.4);
    m.prismY('cone', [8, 8], 3.6, 2, 4, 'ss', { ends: ['down'] });
    m.prismY('shell', [8, 8], 5.6, 4, 13, 'ss', {});
    m.prismY('jacket', [8, 8], 5.9, 5, 9, 'p_steam', {});
    m.prismY('head', [8, 8], 4.6, 13, 14, 'ss', { ends: ['up'] });
    m.box('motor', [6.6, 14, 6.6], [9.4, 16, 9.4], 'blue', { split: '' });
    pipe(m, 'acid_in', [9.6, 13.4, 3], [10.8, 15, 4.2], 'p_acid'); pipe(m, 'acid_run', [10.8, 14.4, 3], [16, 15, 4.2], 'p_acid');
    pipe(m, 'offgas', [4, 14, 9], [5.2, 16, 10.2], 'p_gas');
    m.box('sight', [7.2, 9.6, 2.2], [8.8, 11.4, 2.5], 'glass', { split: '' });
    pipe(m, 'drain', [7.4, 0, 7.4], [8.6, 2, 8.6], 'p_liq');
    return m;
  }
  // Denitration reactor: a framed fluid-bed column with heater bands, the UNH feed, NOx off-gas to the top, the
  // UO3 product hopper below and the status lamp.
  function denitration() {
    const m = mk('electronics/ss');
    m.box('frame_base', [0.4, 0, 1], [15.6, 1, 15], 'frame', { split: '' });
    for (const [x, z] of [[0.4, 1], [14.6, 1], [0.4, 14], [14.6, 14]]) m.box(`post_${x}_${z}`, [x, 1, z], [x + 1, 16, z + 1], 'frame', { split: '' });
    m.prismY('column', [8, 8], 3.4, 5, 15, 'ss', { ends: ['up'] });
    for (const y of [7, 10, 13]) m.prismY(`heater_${y}`, [8, 8], 3.8, y, y + 1.2, 'ci', { ends: ['up', 'down'] });
    m.box('hopper', [5.4, 1, 5.4], [10.6, 5, 10.6], 'ss', { split: '' });
    m.box('hopper_window', [6.4, 2, 5.3], [9.6, 4, 5.4], 'uo3', { split: '', hide: ['south'] });
    pipe(m, 'unh_feed', [11.4, 11, 7.4], [15.6, 12.2, 8.6], 'p_acid');
    pipe(m, 'nox', [7.4, 15, 7.4], [8.6, 16, 8.6], 'p_gas');
    m.box('panel', [1.4, 8, 1.1], [4.6, 14, 2], 'en', { split: '' });
    m.box('glow_lamp', [2.4, 12.4, 0.9], [3.6, 13.4, 1.1], 'l_a', { split: '' });
    return m;
  }
  // Hydrofluorination reactor: a moving-bed column in Inconel with heater bands, the UO2 feed screw on top, HF
  // inlet low, off-gas high, the UF4 discharge.
  function hydrofluor() {
    const m = mk(TEX + 'monel');
    m.box('base', [1, 0, 1], [15, 1.6, 15], 'frame', { split: '' });
    m.prismY('column', [8, 8], 4, 1.6, 13, 'mon', {});
    for (const y of [3, 6, 9]) m.prismY(`band_${y}`, [8, 8], 4.4, y, y + 1.4, 'ci', { ends: ['up', 'down'] });
    m.box('feed_screw', [2, 13, 6.6], [12, 15, 9.4], 'mon', { split: '' });
    m.box('feed_motor', [0.4, 12.6, 6.2], [2.4, 15.4, 9.8], 'blue', { split: '' });
    m.box('feed_hopper', [9, 15, 6], [13, 16, 10], 'mon', { split: '' });
    pipe(m, 'hf_in', [12, 3.6, 7.4], [16, 4.8, 8.6], 'p_gas');
    pipe(m, 'offgas', [12, 11, 7.4], [16, 12.2, 8.6], 'p_gas');
    m.box('discharge', [6.8, 1.6, 2], [9.2, 3.4, 4], 'mon', { split: '' });
    m.box('uf4_bin', [6, 0, 0.6], [10, 1.6, 4], 'uf4', { split: '' });
    return m;
  }
  // Fluorination flame tower: tall Monel tower with the flame window glowing, fluorine inlet at the top, UF6 off
  // to the frosted cold traps, the ash can below.
  function flameTower() {
    const m = mk(TEX + 'monel');
    m.box('base', [1, 0, 1.6], [15, 1, 12.4], 'frame', { split: '' });
    m.box('ash_can', [5, 1, 4], [11, 4, 10], 'mon', { split: '' });
    m.prismY('tower', [8, 7], 3.2, 4, 17, 'mon', { ends: ['up'] });
    m.box('window_rim', [6.6, 9, 3.4], [9.4, 13, 3.8], 'mon', { split: '' });
    m.box('glow_window', [7, 9.4, 3.3], [9, 12.6, 3.4], 'fglow', { split: '' });
    pipe(m, 'f2_in', [7.4, 15, 7], [8.6, 17, 8.2], 'p_gas');
    pipe(m, 'uf6_out', [11, 13, 6.4], [14, 14.2, 7.6], 'ss');
    for (const x of [12.2, 14.4]) m.box(`cold_trap_${x}`, [x - 1, 2, 5], [x + 1, 13, 9], 'frost', { split: '' });
    return m;
  }
  // Fluorine cell: steel cell tank with hazard edge, graphite anodes through the cover, copper busbars, the
  // separate H2 and F2 off-takes, cooling water.
  function fluorineCell() {
    const m = mk('plant/structure');
    m.box('tank', [0.6, 0, 2], [15.4, 10, 14], 'frame', { split: '' });
    m.box('edge', [0.4, 10, 1.6], [15.6, 11, 14.4], 'haz', { split: '' });
    m.box('cover', [1, 11, 2.4], [15, 12, 13.6], 'frame', { split: '' });
    for (const x of [3.4, 7, 10.6]) {
      m.box(`anode_${x}`, [x - 1, 12, 5], [x + 1, 14.4, 11], 'gph', { split: '' });
      m.box(`anode_bus_${x}`, [x - 0.4, 14.4, 7.6], [x + 0.4, 15, 8.4], 'cu', { split: '' });
    }
    m.box('bus', [2, 14.6, 7.6], [15.4, 15.2, 8.4], 'cu', { split: '' });
    pipe(m, 'f2_out', [13, 12, 3], [14.2, 15, 4.2], 'p_gas');
    pipe(m, 'h2_out', [13, 12, 11.6], [14.2, 15, 12.8], 'p_steam');
    pipe(m, 'water', [0, 3, 7.4], [0.6, 4.2, 8.6], 'p_water');
    return m;
  }
  // Rotary kiln base (HF kiln, calciner): concrete piers with trunnion roller stations, the firing hood with its
  // burner glowing, the feed chute; the shell part is the rotating drum on its tyres with the girth gear.
  function kilnBase(hood) {
    const m = mk('plant/concrete');
    for (const x of [2.4, 11.6]) {
      m.box(`pier_${x}`, [x - 1.6, 0, 3], [x + 1.6, 2.2, 13], 'conc', { split: '' });
      for (const z of [4.6, 11.4]) m.prism(`roller_${x}_${z}`, 'x', [2.6, z], 1, x - 1, x + 1, 'st', { split: '', ends: ['east', 'west'] });
    }
    m.box('hood', [14, 0, 1.6], [16, 15, 14.4], hood, { split: '' });
    m.box('glow_burner', [15.9, 6, 6.4], [16, 9, 9.6], 'fglow', { split: '' });
    m.box('feed_chute', [-1.5, 9, 6], [1.6, 16, 10], 'frame', { split: '' });
    m.box('gear_drive', [5, 0, 13.4], [9, 4, 15.6], 'blue', { split: '' });
    return m;
  }
  function kilnShell(lining) {
    const m = mk('material/steel');
    m.prism('drum', 'x', [8, 8], 5.4, 1.9, 14.1, 'frame', { split: '' });
    for (const x of [1.9, 10.6]) m.ring(`tyre_${x}`, 'x', [8, 8], 5.9, 0.8, x + 0.4, x + 1.8, 'bright');
    m.ring('girth', 'x', [8, 8], 6.2, 1, 6.6, 7.6, 'ci');
    m.disc('mouth', 'x', [8, 8], 4.4, 13.9, 14.1, 'frame', lining, 'east');
    return m;
  }
  // Hydrogen reduction furnace: a brick box with steel casing on legs, the boat loading door with a glowing
  // window, the H2 inlet and the burn-off stack.
  function reduction() {
    const m = mk('boilers/firebrick');
    legs(m, 'frame', 3, 1);
    m.box('body', [-1, 3, 1], [17, 13, 15], 'casing', { split: 'x' });
    m.box('door', [3, 4, 0.6], [13, 12, 1], 'ci', { split: '' });
    m.box('glow_window', [6.6, 8, 0.4], [9.4, 10, 0.6], 'fglow', { split: '' });
    pipe(m, 'h2_in', [-1, 6, 6], [0, 7.2, 7.2], 'p_gas');
    m.box('stack', [12, 13, 11], [14, 15, 13], 'frame', { split: '' });
    m.box('glow_flare', [12.4, 15, 11.4], [13.6, 15.6, 12.6], 'fglow', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- fuel fabrication
  // Pellet press: green C-frame with the die table, the powder feed shoe and hopper, the guard; the ram part is
  // the upper punch on its holder.
  function pelletPress() {
    const m = mk(TEX + 'fuel_green');
    m.box('base', [1, 0, 1], [15, 4, 15], 'fgreen', { split: '' });
    m.box('column', [3, 4, 11], [13, 16, 15], 'fgreen', { split: '' });
    m.box('crown', [3, 13, 3], [13, 16, 11], 'fgreen', { split: '' });
    m.box('table', [2, 4, 2], [14, 5.4, 11], 'ss', { split: '' });
    m.box('die', [6, 5.4, 5], [10, 6, 9], 'bright', { split: '' });
    m.box('hopper', [10.4, 8, 4], [14, 12, 8], 'ss', { split: '' });
    m.box('shoe', [10, 5.4, 5], [11.4, 6.4, 9], 'ss', { split: '' });
    m.box('guard', [1.6, 5.4, 1.6], [2, 12, 11], 'glass', { split: '' });
    m.box('lamp', [11, 14, 2.8], [12.2, 15.2, 3], 'l_g', { split: '' });
    return m;
  }
  function pelletRam() {
    const m = mk('material/bright_steel');
    m.box('holder', [5.4, 10, 5.4], [10.6, 13, 10.6], 'ss', { split: '' });
    m.box('punch', [7, 7, 7], [9, 10, 9], 'bright', { split: '' });
    return m;
  }
  // Sintering furnace: a long stainless muffle furnace with the glowing entrance, H2 lines, water-cooled exit.
  function sintering() {
    const m = mk('electronics/ss');
    m.box('stand', [0.4, 0, 1], [15.6, 3, 15], 'frame', { split: '' });
    m.box('body', [1, 3, 2], [15, 14, 14], 'ss', { split: '' });
    m.box('entry', [4, 5, 1.2], [12, 10, 2], 'ci', { split: '' });
    m.box('glow_entry', [5, 6, 1], [11, 9, 1.2], 'fglow', { split: '' });
    for (const y of [11, 12.4]) pipe(m, `h2_${y}`, [1, y, 0.6], [15, y + 0.8, 1.4], y === 11 ? 'p_gas' : 'p_water');
    m.box('vent', [6, 14, 6], [10, 18, 10], 'frame', { split: '' });
    return m;
  }
  // Rod loading station: a stainless bench with a perspex hood over the rod tray, the helium bottle and the end
  // plug welding head.
  function rodLoading() {
    const m = mk('electronics/ss');
    m.box('bench', [0, 6, 3], [16, 7, 14], 'ss', { split: '' });
    for (const x of [0.6, 14.4]) m.box(`bench_leg_${x}`, [x, 0, 4], [x + 1, 6, 13], 'frame', { split: '' });
    m.box('tray', [2, 7, 4.4], [12, 8, 12.6], 'ss', { split: '', face: { up: 'rods' } });
    m.box('hood', [1.4, 8, 4], [12.6, 14, 4.4], 'glass', { split: '' });
    m.box('hood_top', [1.4, 14, 4], [12.6, 14.4, 13], 'ss', { split: '' });
    m.prismY('bottle', [14, 9], 1.4, 7, 15, 'p_steam', { ends: ['up'] });
    m.box('weld_head', [12.6, 7, 7], [15, 10, 10.6], 'en', { split: '' });
    return m;
  }
  // Assembly jig: a strongback frame holding a fuel assembly horizontally with its spacer grids, the rod
  // magazine and the pulling carriage.
  function assemblyJig() {
    const m = mk('plant/light');
    m.box('strongback', [0, 0, 2], [16, 4, 14], 'light', { split: '' });
    m.box('assembly', [0, 4, 4.6], [16, 10.4, 11.4], 'gal', { split: '', face: { east: 'rods', west: 'rods' } });
    for (const x of [1, 5.6, 10.2, 14.6]) m.box(`grid_${x}`, [x, 3.8, 4.2], [x + 0.6, 10.8, 11.8], 'br', { split: '' });
    m.box('magazine', [0, 10.8, 1], [16, 13, 4], 'ss', { split: '', face: { east: 'rods', west: 'rods' } });
    m.box('carriage', [12, 10.4, 11.4], [16, 16, 15], 'en', { split: '' });
    return m;
  }
  // Acheson furnace: a long brick trough charged with coke and the electrodes, graphite electrode heads at both
  // ends with copper bus, the sand cover.
  function acheson() {
    const m = mk('material/brick');
    m.box('trough', [0, 0, 2], [16, 8, 14], 'brick', { split: '' });
    m.box('charge', [0.6, 8, 3], [15.4, 10, 13], 'soot', { split: '' });
    m.box('cover', [1, 10, 4], [15, 11.6, 12], 'conc', { split: '' });
    for (const x of [-1, 15]) {
      m.box(`head_${x}`, [x, 2, 4], [x + 2, 10, 12], 'gph', { split: '' });
      m.box(`bus_${x}`, [x, 10, 7], [x + 2, 13, 9], 'cu', { split: '' });
    }
    return m;
  }

  // ---------------------------------------------------------------- hydrometallurgy
  // Leach tank: rubber-lined tank with the pulp surface, the agitator bridge carrying the drive, acid feed and
  // overflow launder; the agitator part is the shaft and impeller blades in the pulp.
  function leachTank() {
    const m = mk(TEX + 'frp_green');
    m.prismY('tank', [8, 8], 7.4, 0, 12, 'frpg', {});
    m.box('pulp', [2, 11, 2], [14, 11.2, 14], 'pulp', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    m.box('bridge', [0, 12, 6.6], [16, 13.4, 9.4], 'frame', { split: '' });
    m.box('drive', [6, 13.4, 6], [10, 16, 10], 'blue', { split: '' });
    pipe(m, 'acid_feed', [1, 12, 2], [2.2, 15.3, 3.2], 'p_acid');
    m.box('launder', [14, 9, 6], [16, 11, 10], 'frpg', { split: '' });
    return m;
  }
  function leachAgitator() {
    const m = mk('material/steel');
    m.box('shaft', [7.5, 2, 7.5], [8.5, 13.4, 8.5], 'bright', { split: '' });
    for (const [n, a] of [['a', 0], ['b', 45], ['c', -45]]) m.box(`blade_${n}`, [3.4, 3, 7.6], [12.6, 3.6, 8.4], 'st', { split: '', rot: a ? { axis: 'y', angle: a, origin: [8, 8, 8] } : undefined });
    m.box('blade_d', [7.6, 3, 3.4], [8.4, 3.6, 12.6], 'st', { split: '' });
    return m;
  }
  // Mixer-settler: a square mixer box with its drive and the long settler trough with the organic and aqueous
  // weirs; the impeller part is the motor shaft and turbine in the mixer.
  function mixerSettler() {
    const m = mk(TEX + 'frp_green');
    m.box('mixer', [0.6, 0, 3], [6.6, 10, 13], 'frpg', { split: '' });
    m.box('settler', [6.6, 0, 3], [15.6, 6, 13], 'frpg', { split: '' });
    m.box('organic', [7, 5.4, 3.4], [15.2, 5.6, 12.6], 'p_liq', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    m.box('weir', [14.6, 6, 3], [15.6, 7.4, 13], 'frpg', { split: '' });
    m.box('mixer_top', [0.6, 10, 3], [6.6, 10.6, 13], 'frame', { split: '' });
    pipe(m, 'aq_in', [0, 7, 5], [0.6, 8.2, 6.2], 'p_acid');
    pipe(m, 'org_out', [15.6, 4, 9], [16, 5.2, 10.2], 'p_liq');
    return m;
  }
  function mixerImpeller() {
    const m = mk('material/steel');
    m.box('motor', [2, 10.6, 6], [5.2, 15, 10], 'blue', { split: '' });
    m.box('shaft', [3.1, 2, 7.5], [4.1, 10.6, 8.5], 'bright', { split: '' });
    m.box('turbine', [1.6, 2.6, 6.2], [5.6, 3.6, 9.8], 'st', { split: '' });
    return m;
  }
  // Precipitation tank: stainless agitated tank with the ammonia sparge (yellow), the drive, the yellowcake
  // slurry outlet and a sample cock.
  function precipitation() {
    const m = mk('electronics/ss');
    legs(m, 'frame', 3, 2);
    m.prismY('tank', [8, 8], 6, 3, 14, 'ss', {});
    m.prismY('cover', [8, 8], 6.4, 14, 14.6, 'ss', { ends: ['up', 'down'] });
    m.box('drive', [6.4, 14.6, 6.4], [9.6, 16, 9.6], 'blue', { split: '' });
    pipe(m, 'nh3', [12.6, 10, 7.4], [16, 11.2, 8.6], 'p_gas'); pipe(m, 'nh3_down', [12.6, 4, 7.4], [13.8, 10, 8.6], 'p_gas');
    m.box('slurry_out', [7, 1.6, 1.4], [9, 3, 2.6], 'yc', { split: '' });
    pipe(m, 'outlet', [7.4, 1.6, 2.6], [8.6, 3, 4], 'ss');
    m.box('sample', [3, 7, 1.6], [4, 8, 2.4], 'br', { split: '' });
    return m;
  }
  // Ion exchange: two rubber-lined columns with the valve nest of brass valves and the acid manifold.
  function ionExchange() {
    const m = mk(TEX + 'frp_green');
    m.box('skid', [0, 0, 1.6], [16, 1, 14.4], 'frame', { split: '' });
    for (const x of [4.6, 11.4]) {
      m.prismY(`column_${x}`, [x, 9], 3.2, 1, 14, 'frpg', {});
      m.prismY(`head_${x}`, [x, 9], 2.4, 14, 16, 'frpg', { ends: ['up'] });
    }
    pipe(m, 'manifold_top', [1, 12, 3], [15, 13.2, 4.2], 'p_acid');
    pipe(m, 'manifold_bot', [1, 2.6, 3], [15, 3.8, 4.2], 'p_liq');
    for (const x of [3, 6.2, 9.8, 13]) for (const y of [12.6, 3.2]) m.box(`valve_${x}_${y}`, [x - 0.7, y - 0.8, 2.2], [x + 0.7, y + 0.8, 3], 'br', { split: '' });
    return m;
  }

  const BUILDS = {
    dissolver: { model: dissolver, cat: 'conversion' }, denitration_reactor: { model: denitration, cat: 'conversion' },
    hydrofluorination_reactor: { model: hydrofluor, cat: 'conversion' }, fluorination_reactor: { model: flameTower, cat: 'conversion' },
    fluorine_cell: { model: fluorineCell, cat: 'conversion' },
    hf_kiln: { model: () => kilnBase('fb'), cat: 'conversion' },
    'hf_kiln/shell': { model: () => kilnShell(TEX + 'uf4'), cat: 'conversion', java: 'hf_kiln/partial/shell' },
    reduction_furnace: { model: reduction, cat: 'conversion' },
    pellet_press: { model: pelletPress, cat: 'fuel_fabrication' },
    'pellet_press/ram': { model: pelletRam, cat: 'fuel_fabrication', java: 'pellet_press/partial/ram' },
    sintering_furnace: { model: sintering, cat: 'fuel_fabrication' }, rod_loading_station: { model: rodLoading, cat: 'fuel_fabrication' },
    assembly_jig: { model: assemblyJig, cat: 'fuel_fabrication' }, acheson_furnace: { model: acheson, cat: 'fuel_fabrication' },
    leach_tank: { model: leachTank, cat: 'hydrometallurgy' },
    'leach_tank/agitator': { model: leachAgitator, cat: 'hydrometallurgy', java: 'leach_tank/partial/agitator' },
    mixer_settler: { model: mixerSettler, cat: 'hydrometallurgy' },
    'mixer_settler/impeller': { model: mixerImpeller, cat: 'hydrometallurgy', java: 'mixer_settler/partial/impeller' },
    precipitation_tank: { model: precipitation, cat: 'hydrometallurgy' }, ion_exchange_column: { model: ionExchange, cat: 'hydrometallurgy' },
    rotary_calciner: { model: () => kilnBase('fb'), cat: 'hydrometallurgy' },
    'rotary_calciner/shell': { model: () => kilnShell(TEX + 'uo3'), cat: 'hydrometallurgy', java: 'rotary_calciner/partial/shell' },
  };

  window.FUEL = {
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
