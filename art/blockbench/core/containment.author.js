// Containment of the PWR (04c, M10), hand-authored for Blockbench: the containment wall block (replaces the
// spec_base.py cube) and the passive autocatalytic hydrogen recombiner (replaces the spec_plant.py box).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/containment.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CNT.paint('<repo>')
//   build + save each model in turn (CNT.build / CNT.save, ids in CNT.ids)
//
// containment_wall: a full block of prestressed concrete, laid by the player in walls of any size, so every
// face carries the same 16-unit tile. It shows the formwork board marks, a tie hole and the sheath of a
// prestressing tendon running across. The steel liner is on the inside of a real containment and is not
// shown on a block that may face either way.
// hydrogen_recombiner: a PAR of the type fitted to VVER containments after Fukushima (AREVA/Framatome FR90,
// the Russian RVK). It is an open-bottomed stainless box, and the catalyst plates stand in it on edge, seen
// through the inlet. The hydrogen-laden air rises through the plates, recombines with no power at all and
// leaves hot through the louvred hood. The box hangs from a wall bracket at the back, front to the north.
(function () {
  const path = require('path');
  const { rng, img, put, mix, vnoise, writePng } = PCART;
  const T = {};

  // ------------------------------------------------------------------ relief painting, 4 px per model unit
  // Height field plus albedo, lit from the top left and baked in (PCART.relief): prestressed concrete cast in board
  // formwork, and the brushed stainless, catalyst plates and louvres of the recombiner.
  const { wrap, ramp, smooth, fbm, field, bake, shade, cells } = PCART.relief;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  // Value noise with cells gx px along x and gy px along y (rolling grain, plank grain, reflections); wraps.
  function aniso(seed, W, H, gx, gy) {
    if (gy >= gx) { const s = gy / gx, n = vnoise(rng(seed), W * s, H, gy); return (x, y) => n(x * s, y); }
    const s = gx / gy, n = vnoise(rng(seed), W, H * s, gx);
    return (x, y) => n(x, y * s);
  }
  // Soft ragged patches (paint chips, flash rust, smudges): 1 in the middle of a patch, 0 outside; .list = sites.
  function blobs(W, H, seed, n, rmin, rmax, rag = 0.8, sy = 1) {
    const r = rng(seed), m = new Float32Array(W * H), edge = fbm(seed + 7, W, H, [6, 3], [1, 0.7]), list = [];
    for (let i = 0; i < n; i++) {
      const cx = r() * W, cy = r() * H, rad = rmin + r() * (rmax - rmin), R = Math.ceil(rad * 2.2 / Math.min(1, sy));
      list.push([cx, cy, rad]);
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const px = wrap(cx + x, W), py = wrap(cy + y, H), d = Math.hypot(x, y * sy) / rad + edge(px, py) * rag;
        if (d < 1) m[py * W + px] = Math.max(m[py * W + px], 1 - d);
      }
    }
    const f = (x, y) => m[wrap(y, H) * W + wrap(x, W)];
    f.list = list;
    return f;
  }
  // Paint flakes knocked out of a coat: angular chips, mostly specks, some gathered round a few knocks; 1 in the
  // middle, 0 outside; .list = sites.
  function flakes(W, H, seed, n, rmin, rmax, knocks = 2) {
    const r = rng(seed), m = new Float32Array(W * H), list = [], hubs = [];
    for (let i = 0; i < knocks; i++) hubs.push([r() * W, r() * H]);
    for (let i = 0; i < n; i++) {
      const hub = hubs.length && r() < 0.6 ? hubs[Math.floor(r() * hubs.length)] : null;
      const cx = hub ? hub[0] + (r() - 0.5) * W * 0.3 : r() * W, cy = hub ? hub[1] + (r() - 0.5) * H * 0.3 : r() * H;
      const rad = Math.max(1.3, rmin + (rmax - rmin) * Math.pow(r(), 2.2)), nv = 5 + Math.floor(r() * 3), a0 = r() * 6.283, vr = [];
      for (let k = 0; k < nv; k++) vr.push(0.45 + r() * 0.75);
      list.push([cx, cy, rad]);
      const R = Math.ceil(rad * 1.3) + 1;
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const px = Math.floor(cx) + x, py = Math.floor(cy) + y, dx = px + 0.5 - cx, dy = py + 0.5 - cy;
        const t = (((Math.atan2(dy, dx) - a0) / 6.283) % 1 + 1) % 1 * nv, k = Math.floor(t), f = t - k;
        const d = Math.hypot(dx, dy) / (rad * (vr[k] * (1 - f) + vr[(k + 1) % nv] * f)), i = wrap(py, H) * W + wrap(px, W);
        if (d < 1) m[i] = Math.max(m[i], 1 - d);
      }
    }
    const fn = (x, y) => m[wrap(y, H) * W + wrap(x, W)];
    fn.list = list;
    return fn;
  }
  // Trickles running down from sources [x, y, length, strength] (rust under chips and tie holes); 0..1, wraps.
  function runs(W, H, seed, src) {
    const r = rng(seed), m = new Float32Array(W * H);
    for (const [x0, y0, len, k] of src) {
      let x = x0;
      for (let t = 0; t < len; t++) {
        x += (r() - 0.5) * 0.5;
        const a = k * Math.pow(1 - t / len, 1.3) * (0.7 + r() * 0.3), wd = 0.4 + 1.1 * (1 - t / len);
        for (let dx = -2; dx <= 2; dx++) {
          const px = Math.floor(x) + dx, w = clamp(1 - Math.abs(px + 0.5 - x) / (wd + 0.3)), i = wrap(y0 + t, H) * W + wrap(px, W);
          if (w > 0) m[i] = Math.max(m[i], a * w);
        }
      }
    }
    return (x, y) => m[wrap(y, H) * W + wrap(x, W)];
  }
  // Round pit into a height field (blowholes, dings): depth at the centre, tag written into P where it bites.
  function pit(F, P, cx, cy, rad, depth, tag) {
    const R = Math.ceil(rad) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const x = Math.floor(cx) + i, y = Math.floor(cy) + j, d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (d < 1) { F.add(x, y, -depth * (1 - d * d)); if (P && tag) P[wrap(y, F.h) * F.w + wrap(x, F.w)] = tag; }
    }
  }
  const RUST = [[62, 38, 26], [92, 54, 32], [126, 70, 38], [150, 92, 50]];
  // Paint over steel: plate waviness and orange peel in the film, chips through the primer to rusting steel, rust
  // running down from the bigger chips, grime settling in broad patches, touch-up patches of fresher paint.
  // o: base, primer, bare (chips down to stainless, no rust), chips [n, rmin, rmax], knocks, run, rust, grime,
  // grimeCol, peel, brush 'x'|'y', brushAmp, touch, touchCol, gloss, k,
  // height(x, y) and albedo(c, x, y) for the marks of the one part.
  function coat(W, H, seed, o) {
    const r = rng(seed), F = field(W, H), [cn, c0, c1] = o.chips;
    const wave = fbm(seed + 1, W, H, [W / 2, W / 4], [1, 0.5]), peel = fbm(seed + 2, W, H, [3, 1.5], [1, 0.6]);
    const brush = o.brush ? (o.brush === 'x' ? aniso(seed + 3, W, H, 22, 1.2) : aniso(seed + 3, W, H, 1.2, 22)) : null;
    const chip = flakes(W, H, seed + 4, cn, c0, c1, 0), rusty = fbm(seed + 5, W, H, [6, 3], [1, 0.6]);
    const touch = o.touch ? blobs(W, H, seed + 6, o.touch, W / 9, W / 5, 0.45) : null;
    const run = runs(W, H, seed + 7, chip.list.filter((c) => c[2] > (c0 + c1) / 2)
      .map(([x, y, rad]) => [x, y + rad * 0.6, (o.run || 14) * (0.5 + r()), 0.3 + r() * 0.4]));
    const grime = fbm(seed + 8, W, H, [W / 2, W / 4, 8], [1, 0.6, 0.35]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = chip(x, y);
      let h = wave(x, y) * 0.9 + peel(x, y) * Math.min(o.peel == null ? 0.03 : o.peel, 0.03) + (brush ? (brush(x, y) - 0.5) * 0.1 : 0);
      if (c > 0.1) h -= smooth(0.1, 0.2, c) * 0.6 + smooth(0.4, 0.55, c) * 0.25;
      if (o.height) h += o.height(x, y);
      F.set(x, y, h);
    }
    return bake(F, (x, y) => {
      const c = chip(x, y);
      let col = shade(o.base, 1 + wave(x, y) * 0.05 + (brush ? (brush(x, y) - 0.5) * 0.07 * Math.min(o.brushAmp || 0.3, 0.3) : 0) + peel(x, y) * 0.012);
      if (touch && touch(x, y) > 0.12) col = mix(col, o.touchCol || shade(o.base, 1.07), 0.8);
      if (c > 0.1) col = c < 0.4 ? (o.primer || [118, 62, 44]) : o.bare ? shade(o.bare, 1 + rusty(x, y) * 0.1) : ramp(RUST, 2 + rusty(x, y) * 3);
      const ru = run(x, y);
      if (ru > 0.02) col = mix(col, RUST[2], ru * (o.rust == null ? 0.6 : o.rust));
      const g = grime(x, y) - 0.08;
      if (g > 0) col = mix(col, o.grimeCol || [62, 58, 50], clamp(g * (o.grime || 0.6) * 2));
      return o.albedo ? o.albedo(col, x, y) : col;
    }, o.k || 0.6, { gloss: o.gloss || 0, cavity: 0.1 });
  }

  // Containment concrete, one block a tile so walls of any size run on: 25 cm formwork boards each with its own set
  // and plank grain, the joint of two shutter panels at the tile edge, a plugged tie cone and an open one with the
  // cut tie rusting and streaking down, blowholes, and a hairline crack along the line of a prestressing tendon duct
  // across the middle with lime leached out of it.
  T['containment_wall/concrete'] = () => {
    const W = 64, r = rng(3901), F = field(W, W), P = new Uint8Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W), bd = [];
    for (let i = 0; i < 4; i++) bd.push({ set: (r() - 0.5) * 0.6, tone: (r() - 0.5) * 0.06, s: r() * W });
    const plank = aniso(3902, W, W, 30, 2), blot = fbm(3903, W, W, [32, 16, 8], [1, 0.6, 0.35]), fine = fbm(3904, W, W, [3, 1.5], [1, 0.7]);
    const seam = aniso(3905, W, W, 30, 1), duct = (x) => 30 + Math.round(Math.sin(x * 2 * Math.PI / W) * 0.8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = bd[y >> 4];
      let h = b.set + (plank(x + b.s, y) - 0.5) * 0.3 + fine(x, y) * 0.16 + blot(x, y) * 0.5;
      if (y % 16 === 0) { h -= 0.3; P[I(x, y)] = 7; }
      if (y === duct(x) && seam(x + 17, y) > 0.25) { h -= 0.5; P[I(x, y)] = 5; }
      F.set(x, y, h);
    }
    for (let k = 0, made = 0; k < 300 && made < 18; k++) {
      const x = r() * W, y = r() * W, rad = 0.5 + r() * r() * 1.2;
      if (blot(x, y) + (r() - 0.5) * 0.5 < 0.05) continue;
      // crisp blowhole: a 1-2 px dark core with a lit lip on the lower right
      const R = rad > 1 ? 1.5 : 0.9;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
        const d = Math.hypot(i, j); if (d <= R) { F.add(Math.floor(x) + i, Math.floor(y) + j, -0.8); P[I(Math.floor(x) + i, Math.floor(y) + j)] = 3; }
        else if (d <= R + 1 && i + j > 0) F.add(Math.floor(x) + i, Math.floor(y) + j, 0.3);
      }
      made++;
    }
    pit(F, P, 16, 8, 2.4, 1, 4);
    pit(F, P, 48, 40, 1.8, 1.4, 6);
    const rust = runs(W, W, 3906, [[48, 42, 16, 0.6]]);
    const lime = runs(W, W, 3907, [[14, duct(14) + 1, 7, 0.4], [37, duct(37) + 1, 10, 0.5], [55, duct(55) + 1, 5, 0.3]]);
    return bake(F, (x, y) => {
      const b = bd[y >> 4], t = P[I(x, y)];
      let c = mix([160, 158, 150], [134, 133, 128], clamp(0.5 + blot(x, y) * 1.7));
      c = shade(c, 1 + b.tone + (plank(x + b.s, y) - 0.5) * 0.03);
      if (t === 7 || t === 8) c = shade(c, 0.9); else if (t === 2) c = shade(c, 0.86); else if (t === 3) c = mix(c, [98, 96, 92], 0.5);
      else if (t === 4) c = [168, 164, 154]; else if (t === 6) c = [92, 64, 48]; else if (t === 5) c = shade(c, 0.8);
      const ru = rust(x, y), l = lime(x, y);
      if (ru > 0.02) c = mix(c, [136, 94, 64], ru * 0.55);
      return l > 0.02 ? mix(c, [212, 210, 202], l * 0.5) : c;
    }, 0.6, { cavity: 0.15 });
  };
  // Recombiner housing: 2 mm stainless sheet brushed along its length, broad reflections, the yellowish heat tint
  // the hot outlet air leaves on it, dust caught on the brushing.
  T['hydrogen_recombiner/housing'] = () => {
    const W = 64, F = field(W, W), brush = aniso(3912, W, W, 28, 1.1), env = aniso(3913, W, W, 64, 20), tint = fbm(3914, W, W, [32, 12], [1, 0.5]), dust = fbm(3915, W, W, [8, 3], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, (brush(x, y) - 0.5) * 0.2 + (env(x, y) - 0.5) * 0.4);
    return bake(F, (x, y) => {
      let c = shade([170, 174, 178], 1 + (env(x, y) - 0.5) * 0.16 + (brush(x, y) - 0.5) * 0.08);
      const t = tint(x, y);
      if (t > 0.12) c = mix(c, [186, 172, 132], clamp((t - 0.12) * 2) * 0.28);
      return dust(x, y) > 0.3 ? mix(c, [156, 152, 142], 0.12) : c;
    }, 0.7, { gloss: 0.3 });
  };
  // Catalyst plates on edge, seen end on: steel sheets 4 px apart, each coated with the dark grey platinum and
  // palladium wash, the cut edges catching the light unevenly where the wash is thin, the gaps falling away to black.
  T['hydrogen_recombiner/plates'] = () => {
    const W = 64, F = field(W, W), K = new Uint8Array(W * W), bow = fbm(3922, W, W, [32, 16], [1, 0.4]), wash = fbm(3923, W, W, [6, 2], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x % 4;
      let h = -3, k = 0;
      if (u < 1) { h = 1; k = 1; } else if (u < 1.6) { h = -0.5; k = 2; }
      F.set(x, y, h + wash(x, y) * 0.2); K[y * W + x] = k;
    }
    return bake(F, (x, y) => {
      const k = K[y * W + x];
      if (k === 1) return shade([92, 94, 98], 1 + wash(x, y) * 0.2 + bow(x, y) * 0.25);
      if (k === 2) return [48, 48, 52];
      return [20, 20, 22];
    }, 0.4, { cavity: 0.2 });
  };
  // Outlet louvres: pressed stainless blades every 16 px, each tilted out at the foot over a 3 px slot, its upper
  // lip catching the light, its face shading down to the dark slot under it.
  T['hydrogen_recombiner/louvre'] = () => {
    const W = 64, F = field(W, W), brush = aniso(3932, W, W, 28, 1.1), dent = fbm(3933, W, W, [16, 8], [1, 0.4]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const v = y % 16;
      F.set(x, y, (v < 13 ? 2 - v * 0.12 : -1.5 + (v - 13) * 0.3) + dent(x, y) * 0.3 + (brush(x, y) - 0.5) * 0.1);
    }
    return bake(F, (x, y) => {
      const v = y % 16;
      if (v >= 13) return shade([40, 40, 42], 1 + (v - 13) * 0.2);
      return shade([176, 180, 184], 1 + (brush(x, y) - 0.5) * 0.08 - v * 0.008);
    }, 0.6, { gloss: 0.3, cavity: 0.15 });
  };
  // Rating plate (16 x 8 over 6 x 3 units, painted at 32 x 16): etched stainless with a black border, the type and
  // data lines, and the red line that says not to paint or cover the unit; a screw at each end.
  T['hydrogen_recombiner/plate'] = () => {
    const im = img(32, 16), F = field(32, 16), r = rng(3941), peel = fbm(3942, 32, 16, [3, 1.5], [1, 0.6]);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) {
      const e = Math.min(x, y, 31 - x, 15 - y);
      put(im, x, y, e < 2 ? [40, 40, 40] : shade([222, 214, 190], 1 + peel(x, y) * 0.06)); F.set(x, y, e < 1 ? 0.3 : 0.8);
    }
    for (const [y, a, b] of [[3, 4, 27], [4, 4, 27], [7, 4, 22], [9, 4, 25]]) for (let x = a; x < b; x++) if ((x * 5 + y * 3) % 7 !== 0 && r() < 0.85) put(im, x, y, [60, 58, 54]);
    for (let y = 12; y < 14; y++) for (let x = 4; x < 16; x++) if ((x + y) % 4 !== 0) put(im, x, y, [180, 40, 30]);
    for (const sx of [2, 29]) { put(im, sx, 8, [150, 150, 146]); F.add(sx, 8, 0.6); }
    return bake(F, (x, y) => PCART.get(im, x, y), 0.6, { gloss: 0.2, cavity: 0.1 });
  };

  const MAT = {
    cw: { tex: 'containment_wall/concrete', P: 16 }, hs: { tex: 'hydrogen_recombiner/housing', P: 16 },
    cat: { tex: 'hydrogen_recombiner/plates', P: 16 }, lv: { tex: 'hydrogen_recombiner/louvre', P: 16 },
  };
  const mk = (p) => Object.assign(new PCART.Model(MAT, {}), { particle: p });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function wall() {
    const m = mk('containment_wall/concrete');
    m.box('wall', [0, 0, 0], [16, 16, 16], 'cw');
    return m;
  }

  function recombiner() {
    const m = mk('hydrogen_recombiner/housing');
    const full = (t) => ({ tex: t, uv: [0, 0, 16, 16] });
    // wall bracket and its back plate
    m.box('back_plate', [4, 3, 15], [12, 15, 16], 'ci', { split: '' });
    m.box('bracket_top', [6, 12, 13], [10, 13, 15], 'ci', { split: '' });
    m.box('bracket_bottom', [6, 5, 13], [10, 6, 15], 'ci', { split: '' });
    // housing: four walls, open at the bottom; catalyst plates inside seen from below and through the inlet
    m.box('wall_n', [2, 4, 3], [14, 13, 3.6], 'hs', { split: '' });
    m.box('wall_s', [2, 4, 12.4], [14, 13, 13], 'hs', { split: '' });
    m.box('wall_w', [2, 4, 3.6], [2.6, 13, 12.4], 'hs', { split: '' });
    m.box('wall_e', [13.4, 4, 3.6], [14, 13, 12.4], 'hs', { split: '' });
    m.box('inlet_lip', [1.6, 3.4, 2.6], [14.4, 4, 13.4], 'hs', { split: '', hide: ['up'] });
    m.box('catalyst', [2.6, 5, 3.6], [13.4, 9.6, 12.4], 'cat', { split: '', face: { down: full('hydrogen_recombiner/plates'), north: full('hydrogen_recombiner/plates') } });
    m.box('inlet_window', [3.4, 4.4, 2.9], [12.6, 6.4, 3.0], 'cat', { split: '', hide: ['up', 'down', 'south', 'east', 'west'], face: { north: full('hydrogen_recombiner/plates') } });
    // hood with louvres to the front, sides and back
    m.box('hood', [1.6, 13, 2.6], [14.4, 15.4, 13.4], 'lv', { split: '', face: { up: 'hs', down: 'hs' } });
    m.box('hood_top', [1.2, 15.4, 2.2], [14.8, 16, 13.8], 'hs', { split: '' });
    m.box('rating_plate', [5, 9.6, 2.8], [11, 12.6, 3.0], 'hs', { split: '', face: { north: { tex: 'hydrogen_recombiner/plate', uv: [0, 0, 16, 16] } } });
    return m;
  }

  const BUILDS = {
    containment_wall: { model: wall, cat: 'core' },
    hydrogen_recombiner: { model: recombiner, cat: 'safety' },
  };

  window.CNT = {
    paint, ids: Object.keys(BUILDS),
    build(root, id) {
      const p = PCART.realize(root, BUILDS[id].model(), id);
      // walls are built of many blocks: faces on the block boundary cull against the neighbour
      if (id === 'containment_wall') for (const c of Cube.all) for (const d of Object.keys(c.faces)) c.faces[d].cullface = d;
      return p;
    },
    save: (root, id) => PCART.save(root, BUILDS[id].cat, id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, wall().merge(recombiner(), 20, 0, 0, 'r_'), 'containment_preview'); },
  };
})();
