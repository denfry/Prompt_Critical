// Refinery tube furnace (crude heater), hand-authored for Blockbench. It replaces the borrowed
// petrochem/tube_furnace_radiant, which the pyrolysis furnace keeps.
// Load inside Blockbench desktop, after the shared toolkit and the round shapes:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/refinery/tube_furnace.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); TF.paint('<repo>')
//   build + save each model in turn (TF.build / TF.save, ids in TF.ids)
//
// 3x3x3 about the middle block (-16..32), front to the north. A box-type, floor-fired furnace of the kind on
// Soviet AT/AVT crude units. The firebox (radiant section) is a steel casing lined with firebrick, standing on
// columns high enough to reach the burners from below. Each floor burner has its gas and air register and its
// own cock on the fuel gas ring. The convection section with its return bend boxes sits on top. Crude comes in
// at the top of the convection coil from the north and leaves through the transfer line low on the west side.
// The stack has its damper. Peep doors on the front show the radiant tubes against the fire when lit (the
// _lit model), and the burners glow under the floor.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, vnoise, grain, rivet, writePng } = PCART;
  const T = {};

  // ------------------------------------------------------------ relief painters of the art restyle (4 px a model unit)
  // Height field plus albedo, lit from the top left and baked in (PCART.relief); every mark has a cause in the material.
  const { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const wd = (d, n) => d - n * Math.round(d / n);
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, oil or dirt in a soft run that narrows, wanders and fades.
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
  // Value noise stretched sx times along x (sx divides w): rolling and brush marks.
  const streaks = (r, w, h, g, sx) => { const n = vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); };
  const lerpc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

  // Painted or primed plate seen close: a faint rolled-in wave, brush marks along x, paint chipped at the edges with
  // rust round the bare metal and run down below it, butt-weld beads on o.seams (x) and o.seamsY (y), bolt heads on
  // o.bolts with a rust tear under each, soot over the paint where o.soot is set (soft, thicker in blotches).
  function plate(W, o) {
    const r = rng(o.seed), H = field(W, W), R = field(W, W), S = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [W / 2, W / 4, W / 8], [1, 0.5, 0.25]), brush = streaks(r, W, W, 2, 8), fine = streaks(r, W, W, 1, 4);
    const blot = fbm(o.seed + 2, W, W, [W / 4, W / 8, W / 16], [1, 0.6, 0.3]), flakes = [];
    for (let i = 0; i < (o.chips || 0); i++) {
      const s = 0.8 + r() * r() * 2.4, cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]); dab(R, cx, cy, s * 2, 0.5); smear(R, cx, cy + s, 4 + r() * 9, 0.5 + s * 0.35, 0.9, r);
    }
    for (let i = 0; i < (o.streaks || 0); i++) smear(S, r() * W, r() * W * 0.6, 14 + r() * 22, 1.2, 0.5, r);
    const chip = chips(W, flakes, o.seed + 3), seams = o.seams || [], seamsY = o.seamsY || [];
    for (const [bx, by] of o.bolts || []) { dab(H, bx, by, 1.7, 0.9); dab(R, bx, by + 1, 2.2, 0.35); smear(R, bx, by + 1.5, 5 + r() * 5, 0.7, 0.55, r); }
    const bead = (x, y) => {
      let b = 0;
      for (const sx of seams) b = Math.max(b, 1 - Math.abs(wd(x + 0.5 - sx, W)) / 2.3) * (0.88 + 0.12 * Math.sin(y * 1.2 + sx));
      for (const sy of seamsY) b = Math.max(b, 1 - Math.abs(wd(y + 0.5 - sy, W)) / 2.3) * (0.88 + 0.12 * Math.sin(x * 1.2 + sy));
      return Math.max(0, b);
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, H.at(x, y) + wave(x, y) * (o.wave || 0.8) + (brush(x, y) - 0.5) * (o.brush || 0.3) + (fine(x, y) - 0.5) * 0.12 + bead(x, y) * 1.1 - (k ? 0.7 : 0) - (k === 2 ? 0.3 : 0));
    }
    const dirt = o.dirt || [0.9, 0.88, 0.84];
    return bake(H, (x, y) => {
      const k = chip(x, y), b = bead(x, y);
      let c = k === 2 ? (o.bare || [86, 80, 74]) : k === 1 ? (o.under || lerpc(o.base, [118, 112, 104], 0.5)) : shade(o.base, 1 + wave(x, y) * 0.05 + (brush(x, y) - 0.5) * 0.05);
      const rust = Math.min(1, R.at(x, y) * (o.rust == null ? 1 : o.rust) + b * 0.25 * smooth(-0.1, 0.4, blot(x, y)));
      if (rust > 0.05) c = lerpc(c, o.rustc || [118, 66, 40], Math.min(0.85, rust) * (k === 2 ? 1 : 0.6));
      const d = smooth(0.12, 0.5, blot(x, y)); if (d > 0) c = [c[0] * (1 - d * (1 - dirt[0])), c[1] * (1 - d * (1 - dirt[1])), c[2] * (1 - d * (1 - dirt[2]))];
      if (o.soot) c = lerpc(c, o.soot[0], o.soot[1] * smooth(-0.25, 0.35, blot(x, y)));
      if (S.at(x, y) > 0.02) c = shade(c, 1 - Math.min(0.3, S.at(x, y) * 0.3));
      const t = o.tint && o.tint(x, y, blot(x, y)); if (t) c = lerpc(c, t[0], t[1]);
      return c;
    }, 0.8, { cavity: 0.14, gloss: o.gloss || 0 });
  }

  // Aluminium sheet jacketing over insulation: sheets lapped downwards, the upper edge of each sheet standing a little
  // proud with its screws every 25 cm (a washer boss, rust and a dirty tear below it), a faint stucco embossing, two soft
  // dents where a boot landed, dirt gathered under the laps, oxide bloom in patches.
  function cladding(W, o) {
    const r = rng(o.seed), H = field(W, W), D = field(W, W);
    const stucco = fbm(o.seed + 1, W, W, [6, 3], [0.5, 0.3]), wave = fbm(o.seed + 2, W, W, [W / 2, W / 4], [1, 0.5]), roll = streaks(r, W, W, 2, 8);
    const oxide = fbm(o.seed + 3, W, W, [W / 4, W / 8, W / 16], [1, 0.6, 0.3]), laps = o.laps;
    const below = (y) => { let u = 0; for (const l of laps) { const d = wd(y + 0.5 - l, W); if (d > 0 && d < 5) u = Math.max(u, 1 - d / 5); } return u; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let sheet = 0;                                            // the sheet step: a lap is a ridge, below it the sheet goes under
      for (const l of laps) { const d = wd(y + 0.5 - l, W); sheet += d >= 0 && d < 1.8 ? 1.1 : d < 0 && d > -0.8 ? -0.4 : 0; }
      H.set(x, y, sheet + wave(x, y) * 0.5 + stucco(x, y) * 0.5 + (roll(x, y) - 0.5) * 0.12);
    }
    for (const l of laps) for (let sx = 4; sx < W; sx += 16) {
      dab(H, sx + (r() - 0.5), l + 3, 1.6, 0.7); dab(D, sx, l + 4, 1.8, 0.3); smear(D, sx, l + 4.5, 6 + r() * 10, 0.9, 0.7, r);
    }
    for (let i = 0; i < (o.dents == null ? 2 : o.dents); i++) dab(H, r() * W, r() * W, 4 + r() * 3, -1.1);
    for (let i = 0; i < (o.drips || 0); i++) smear(D, r() * W, r() * W, 6 + r() * 12, 1.1, 0.5, r);
    return bake(H, (x, y) => {
      let c = shade(o.base, 1 + wave(x, y) * 0.04 + (roll(x, y) - 0.5) * 0.06 + stucco(x, y) * 0.04);
      const ox = smooth(0.1, 0.55, oxide(x, y)); if (ox > 0) c = lerpc(c, o.oxide || [148, 152, 154], ox * 0.55);
      const dirt = Math.min(1, D.at(x, y) + below(y) * 0.12 * smooth(-0.2, 0.3, oxide(x, y)));
      if (dirt > 0.02) c = lerpc(c, o.dirt || [112, 104, 92], dirt * 0.7);
      const t = o.tint && o.tint(x, y, oxide(x, y)); return t ? lerpc(c, t[0], t[1]) : c;
    }, 0.8, { cavity: 0.16, gloss: o.gloss == null ? 0.12 : o.gloss });
  }
  // Copies a small painted image into an atlas.
  function blit(im, sub, ox, oy) { for (let y = 0; y < sub.h; y++) for (let x = 0; x < sub.w; x++) { const i = (y * sub.w + x) * 4; im.d[((oy + y) * im.w + ox + x) * 4] = sub.d[i]; im.d[((oy + y) * im.w + ox + x) * 4 + 1] = sub.d[i + 1]; im.d[((oy + y) * im.w + ox + x) * 4 + 2] = sub.d[i + 2]; im.d[((oy + y) * im.w + ox + x) * 4 + 3] = sub.d[i + 3]; } }
  // Gunned fireproofing concrete: a rough sprayed skin, pits where rebound fell off, pebbles of aggregate, a few
  // shrinkage crazing cracks, rust and dirt washed down from the steel above.
  function gunite(W, o) {
    const r = rng(o.seed), H = field(W, W), D = field(W, W), c = cells(W, W, 6, o.seed + 1);
    const sk = fbm(o.seed + 2, W, W, [W / 4, W / 8, W / 16, 4, 2], [1.2, 0.9, 0.7, 0.5, 0.35]), tone = fbm(o.seed + 3, W, W, [W / 2, W / 4, W / 8], [1, 0.6, 0.4]);
    const crack = (x, y) => { const q = c(x, y); return q.gap < 0.55 && q.site.v < 0.7; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, sk(x, y) - (crack(x, y) ? 0.6 : 0));
    for (let i = 0; i < 40; i++) dab(H, r() * W, r() * W, 1 + r() * 0.8, 0.8);
    for (let i = 0; i < 26; i++) dab(H, r() * W, r() * W, 0.8 + r() * 1.2, -0.9);
    for (let i = 0; i < 5; i++) smear(D, r() * W, r() * W * 0.5, 12 + r() * 20, 1.4, 0.6, r);
    return bake(H, (x, y) => {
      let col = shade(o.base, 1 + tone(x, y) * 0.08 + sk(x, y) * 0.03);
      if (crack(x, y)) col = shade(col, 0.72);
      const d = Math.min(1, D.at(x, y));
      return d > 0.02 ? lerpc(col, [112, 96, 78], d * 0.55) : col;
    }, 0.7, { cavity: 0.2 });
  }
  // Bar grating: bearing bars on edge along y every 25 cm, twisted cross rods every 50 cm a little below their tops, the
  // gaps dark; galvanising dull on the bars, dirt in the roots, a few rusty spots.
  function grating(W, seed) {
    const r = rng(seed), H = field(W, W), tone = fbm(seed + 1, W, W, [W / 4, W / 8], [1, 0.6]), rustF = field(W, W);
    const bar = (x) => (x & 3) < 2, cross = (y) => (y & 7) < 2;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, bar(x) ? ((x & 3) === 0 ? 1.7 : 1.5) : cross(y) ? 0.9 : 0);
    for (let i = 0; i < 7; i++) dab(rustF, r() * W, r() * W, 1.5 + r() * 1.5, 0.9);
    const gap = (x, y) => !bar(x) && !cross(y);
    return bake(H, (x, y) => {
      if (gap(x, y)) return [24, 24, 26];
      const col = shade(bar(x) ? [106, 108, 110] : [88, 90, 92], 1 + tone(x, y) * 0.1);
      const q = Math.min(1, rustF.at(x, y)); return q > 0.05 ? lerpc(col, [112, 74, 50], q * 0.7) : col;
    }, 0.8, { cavity: 0.2 });
  }
  // Stamped nameplate on a stainless plate (24 x 12 px): rolled edge, four screws, lines of lettering.
  function namePlate(seed) {
    const w = 24, h = 12, H = field(w, h), r = rng(seed), ink = new Uint8Array(w * h), edge = (x, y) => x === 0 || y === 0 || x === w - 1 || y === h - 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) H.set(x, y, edge(x, y) ? 0.9 : 0.4);
    for (const row of [3, 5, 7, 9]) { let x = 2; while (x < w - 3) { const len = 1 + Math.floor(r() * 3); for (let i = 0; i < len && x + i < w - 3; i++) { ink[row * w + x + i] = 1; H.add(x + i, row, -0.5); } x += len + 1; if (r() < 0.2) x += 2; } }
    for (const [bx, by] of [[1.5, 1.5], [22.5, 1.5], [1.5, 10.5], [22.5, 10.5]]) dab(H, bx, by, 0.9, 0.5);
    return bake(H, (x, y) => (ink[y * w + x] ? [48, 50, 52] : edge(x, y) ? [150, 152, 150] : [172, 174, 170]), 0.8, { cavity: 0.1, gloss: 0.1 });
  }

  // Casing: grey heat-resistant paint over welded plate, a buckstay flat bar down the tile, bolted to the plate, rust
  // streaking from the bolts and the chips, darker towards the bottom seam.
  T['tube_furnace/casing'] = () => plate(64, {
    seed: 3301, base: [108, 112, 112], bare: [78, 74, 68], chips: 5, seams: [0], seamsY: [33], bolts: [[8, 12], [8, 44], [56, 12], [56, 44]], streaks: 4, wave: 0.8, brush: 0.4, rustc: [112, 70, 44],
  });
  // Convection section and stack: darker paint under a skin of soot, rust-brown where it has burnt through.
  T['tube_furnace/hot_casing'] = () => plate(64, {
    seed: 3311, base: [86, 84, 82], bare: [60, 54, 48], chips: 7, seams: [0], seamsY: [28], bolts: [[8, 12], [56, 12]], soot: [[40, 38, 36], 0.55], wave: 0.9, brush: 0.4, dirt: [0.9, 0.9, 0.9],
  });
  // Peep door: a steel frame with four bolts, a heat-tinted glass in it, dark, with a reflection of the yard in the corner.
  function peepDoor(seed, glass) {
    const W = 64, H = field(W, W), r = rng(seed), tone = fbm(seed + 1, W, W, [16, 8, 4], [1, 0.6, 0.4]);
    const inGlass = (x, y) => x >= 10 && x < 54 && y >= 10 && y < 54;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, inGlass(x, y) ? 0.2 : (x >= 7 && x < 57 && y >= 7 && y < 57) ? 0.9 : 1.1 + tone(x, y) * 0.3);
    for (const [bx, by] of [[3.5, 3.5], [60.5, 3.5], [3.5, 60.5], [60.5, 60.5]]) { dab(H, bx, by, 2.2, 0.9); }
    return bake(H, (x, y) => {
      if (inGlass(x, y)) return glass(x, y);
      return (x >= 7 && x < 57 && y >= 7 && y < 57) ? [66, 64, 62] : shade([112, 110, 104], 1 + tone(x, y) * 0.08);
    }, 0.8, { cavity: 0.12, emit: (x, y) => (inGlass(x, y) && glass.emit ? glass(x, y) : null) });
  }
  T['tube_furnace/peep'] = () => {
    const g = (x, y) => { const d = (x - 14) + (y - 14) * 0.9; const refl = Math.abs(d - 10) < 3 ? 0.5 : Math.abs(d - 17) < 1.2 ? 0.3 : 0; return lerpc([40, 38, 36], [96, 98, 100], refl); };
    return peepDoor(3321, g);
  };
  // Peep door, fired: the radiant tubes standing dark against the orange-white fire behind, heat shimmer in the glow.
  T['tube_furnace/peep_hot'] = () => {
    const fl = fbm(3332, 64, 64, [32, 16, 8], [1, 0.7, 0.4]);
    const g = (x, y) => {
      const hz = Math.abs(y - 32) / 22 + fl(x, y) * 0.25;
      let c = lerpc([255, 238, 160], [232, 100, 26], Math.max(0, Math.min(1, hz)));
      const t = ((x - 10) % 14 + 14) % 14;                         // four horizontal tubes seen end-on: dark pipes with a lit rim
      for (const cx of [10, 24, 38, 52]) { const q = Math.abs(x - cx) / 4; if (q < 1) c = lerpc([46, 20, 12], [150, 56, 22], Math.max(0, q - 0.55) * 2.2); }
      return c;
    };
    g.emit = true;
    return peepDoor(3331, g);
  };
  // Burner throat from below: a cast firebrick quarl round the gas tip, crazed with hair cracks, soot dark round the throat.
  T['tube_furnace/burner'] = () => {
    const W = 64, H = field(W, W), c = cells(W, W, 9, 3341), tone = fbm(3342, W, W, [32, 16, 8], [1, 0.6, 0.4]);
    const rr = (x, y) => Math.hypot(x + 0.5 - 32, y + 0.5 - 32);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const d = rr(x, y); H.set(x, y, d < 16 ? -1.5 : d < 19 ? 1 - (d - 16) * 0.2 : 0.6 + tone(x, y) * 0.6 - (c(x, y).gap < 0.55 ? 0.5 : 0)); }
    return bake(H, (x, y) => {
      const d = rr(x, y);
      if (d < 16) return [30, 28, 26];
      let col = shade([150, 112, 82], 1 + tone(x, y) * 0.1);
      if (c(x, y).gap < 0.55) col = shade(col, 0.7);
      return lerpc(col, [42, 36, 32], 0.7 * smooth(30, 19, d));
    }, 0.8, { cavity: 0.2 });
  };
  // Lit burner: the flame seen end-on, a blue-white core, yellow-orange tongues that swirl out and darken at the rim.
  T['tube_furnace/burner_hot'] = () => {
    const W = 64, fl = fbm(3351, W, W, [16, 8, 4], [1, 0.7, 0.4]), im = img(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy) / 32 + Math.sin(a * 6 + fl(x, y) * 4) * 0.04 + fl(x, y) * 0.12;
      put(im, x, y, d < 0.3 ? lerpc([170, 210, 255], [255, 200, 110], d / 0.3) : lerpc(lerpc([255, 190, 70], [226, 100, 34], smooth(0.3, 0.8, d)), [160, 60, 26], smooth(0.75, 1.05, d)));
    }
    return im;
  };

  const MAT = {
    cas: { tex: 'tube_furnace/casing', P: 16 }, hot: { tex: 'tube_furnace/hot_casing', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
    clad: { tex: 'pwr_reactor/clad', P: 16 }, peep: { tex: 'tube_furnace/peep', P: 16 }, peepH: { tex: 'tube_furnace/peep_hot', P: 16 },
    brn: { tex: 'tube_furnace/burner', P: 16 }, brnH: { tex: 'tube_furnace/burner_hot', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, {}), { particle: 'tube_furnace/casing' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function furnace(lit) {
    const m = mk();
    const full = (t) => ({ tex: t, uv: [0, 0, 16, 16] });
    // columns and the floor of the firebox
    for (const x of [-14, 28]) for (const z of [-12, 26]) m.box(`column_${x}_${z}`, [x, -16, z], [x + 2, -9, z + 2], 'ci', { split: '' });
    m.box('floor', [-14, -10, -12], [30, -8, 28], 'cas');
    // floor burners in two rows, each with its register below and the cock on the gas ring
    for (const x of [-6, 8, 22]) for (const z of [-2, 18]) {
      const n = `${x}_${z}`;
      m.box(`${lit ? 'glow_' : ''}burner_${n}`, [x - 2, -10.6, z - 2], [x + 2, -10, z + 2], lit ? 'brnH' : 'brn',
        { split: '', face: { down: full(lit ? 'tube_furnace/burner_hot' : 'tube_furnace/burner') } });
      m.box(`register_${n}`, [x - 1.4, -13, z - 1.4], [x + 1.4, -10.6, z + 1.4], 'ci', { split: '' });
      m.box(`gas_tip_${n}`, [x - 0.4, -14.4, z - 0.4], [x + 0.4, -13, z + 0.4], 'st', { split: '' });
      m.box(`cock_${n}`, [x + 0.4, -14.6, z - 0.3], [x + 1.6, -14, z + 0.3], 'red', { split: '' });
    }
    for (const z of [-2, 18]) m.box(`gas_ring_${z}`, [-14, -15, z - 0.4], [30, -14.4, z + 0.4], 'yel', { split: 'x' });
    // radiant section: casing, buckstays, peep doors and the explosion door
    m.box('radiant', [-14, -8, -12], [30, 14, 28], 'cas');
    for (const x of [-14.6, 29.6]) for (const y of [-6, 4]) m.box(`buckstay_${x}_${y}`, [x, y, -12.6], [x + 1, y + 1.6, 28.6], 'ci', { split: '' });
    for (const x of [-6, 8, 22]) {
      m.box(`${lit ? 'glow_' : ''}peep_${x}`, [x - 1.6, 1, -12.6], [x + 1.6, 4.6, -12], lit ? 'peepH' : 'peep',
        { split: '', face: { north: full(lit ? 'tube_furnace/peep_hot' : 'tube_furnace/peep') } });
      m.box(`peep_frame_${x}`, [x - 2.2, 0.4, -12.4], [x + 2.2, 1, -12], 'ci', { split: '' });
      m.box(`peep_hinge_${x}`, [x + 1.6, 1, -12.8], [x + 2.2, 4.6, -12], 'ci', { split: '' });
    }
    m.box('explosion_door', [13, -6, 28], [19, 0, 28.8], 'ci', { split: '' });
    // service platform round the top of the firebox
    m.box('platform', [-15.6, 14, -13.6], [31.6, 14.6, 29.6], 'chequer');
    for (const [f, t] of [[[-15.6, 14.6, -13.6], [31.6, 15.2, -13]], [[-15.6, 14.6, 29], [31.6, 15.2, 29.6]]]) m.box(`toe_${f[2]}`, f, t, 'yel', { split: '' });
    for (const z of [-13.4, 29.2]) {
      m.box(`rail_${z}`, [-15.6, 19, z], [31.6, 19.5, z + 0.4], 'yel', { split: '' });
      for (const x of [-15.4, -2, 12, 24, 31]) m.box(`rail_post_${z}_${x}`, [x, 14.6, z], [x + 0.5, 19, z + 0.4], 'yel', { split: '' });
    }
    // convection section with the return bend boxes on the ends
    m.box('convection', [-8, 14.6, -4], [24, 25, 20], 'hot');
    for (const [n, x0] of [['w', -11], ['e', 24]]) m.box(`bend_box_${n}`, [x0, 15.6, -2], [x0 + 3, 24, 18], 'hot', { split: '' });
    m.box('breeching', [0, 25, 2], [16, 27, 14], 'hot');
    m.cylY('stack', [8, 8], 4.2, 27, 32, 'hot', { seed: 2 });
    m.box('damper_lever', [12.2, 28.4, 7.6], [15, 29, 8.4], 'red', { split: '' });
    // crude to the convection coil inlet from the north, transfer line out low on the west side
    m.prism('crude_in', 'z', [-6, 22], 1.2, -16, -4, 'clad', { split: '', ends: ['north'] });
    m.box('crude_in_flange', [-7.6, 20.4, -16], [-4.4, 23.6, -15.4], 'st', { split: '' });
    m.prism('transfer_line', 'x', [-4, 20], 1.8, -16, -14, 'clad', { split: '', ends: ['west'] });
    m.box('transfer_flange', [-16, -6.2, 17.8], [-15.4, -1.8, 22.2], 'st', { split: '' });
    // fuel gas riser to the ring under the floor, with its shut-off valve
    m.box('gas_riser', [30, -15, 3.6], [30.8, 6, 4.4], 'yel', { split: 'y' });
    m.box('gas_riser_run', [28, -15, 3.6], [30.8, -14.4, 4.4], 'yel', { split: '' });
    m.box('gas_valve', [30.8, 2, 3], [31.8, 3.6, 5], 'red', { split: '' });
    return m;
  }

  const BUILDS = {
    tube_furnace: { model: () => furnace(false) },
    tube_furnace_lit: { model: () => furnace(true) },
  };

  window.TF = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'refinery', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, furnace(false).merge(furnace(true), 52, 0, 0, 'l_'), 'tube_furnace_preview'); },
  };
})();
