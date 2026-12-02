// Chain-grate stoker, hand-authored for Blockbench (replaces the spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/boilers/grate_stoker.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); GST.paint('<repo>')
//   await GST.exportAll('<repo>')
//
// One block, front (hopper) to the north, the fuel bed travels south into the boiler furnace. The Create
// shaft comes in from the west at (y 8, z 8) into a worm reduction box; the half shaft Create draws inside
// stays between the upper and the return run of the grate, behind the side cheeks and the front apron.
// The grate is a partial model moved along z by GrateStokerRenderer with a 4 px key pitch (offset -2..2).
(function () {
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/grate_stoker';
  const T = {};

  // ------------------------------------------------------------------ textures, 4 px per model unit
  // Relief painting (PCART.relief): a height field lit from the top left and an albedo per material.

  // Grate keys seen from above, 64 px a block: ten cast-iron keys across, 1.6 units apart with a narrow air gap between
  // them, running with the travel of the chain. Every key is a row of short castings threaded on a rod: a 1 px joint
  // and a rounded nose every 16 px (the 4-unit key pitch the renderer travels), the joints of neighbouring keys
  // staggered by half a casting. Each key sits a little higher or lower and has its own burn: edges scaled rust-brown
  // or blue-grey by the fire, the leading end of each casting rubbed bright by the coal; grey ash packed in some gaps,
  // fused clinker in a few.
  T.grate_bars = () => {
    const W = 64, N = 10, P = W / N, KW = 5.4, H = field(W, W), r = rng(401), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const keys = [];
    for (let k = 0; k < N; k++) keys.push({ lift: (r() - 0.5) * 0.5, tone: r(), burn: r(), blue: r() < 0.3 });
    const wear = fbm(402, W, W, [16, 6], [1, 0.4]), scale = fbm(403, W, W, [8, 3], [1, 0.5]), ash = fbm(404, W, W, [6, 2], [1, 0.6]);
    const CL = new Uint8Array(W * W);
    for (let i = 0; i < 6; i++) {
      const k = Math.floor(r() * N), y0 = r() * W, len = 2 + r() * 5, x0 = k * P + KW + 0.2;
      for (let t = 0; t < len; t++) CL[I(x0, y0 + t)] = 1;
    }
    const at = (x, y) => { const u = x + 0.5, k = Math.floor(u / P) % N, f = u - Math.floor(u / P) * P; return { k, f, seg: wrap(y - (k % 2) * 8, 16) }; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { k, f, seg } = at(x, y), key = keys[k];
      let h;
      if (f < KW) {
        h = Math.min(1.8, 2.3 * Math.sqrt(Math.max(0, 1 - ((f - KW / 2) / (KW / 2 + 0.1)) ** 2))) + key.lift + wear(x, y) * 0.25 + scale(x, y) * 0.12;
        if (seg >= 14) h -= 0.5;          // rounded nose at the leading end of the casting
        if (seg === 0) h -= 1.5;          // transverse joint at the rod
      } else h = CL[I(x, y)] ? 0.4 + ash(x, y) * 0.6 : ash(x, y) > 0.1 ? -1.2 + ash(x, y) : -2.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const { k, f, seg } = at(x, y), key = keys[k], i = I(x, y);
      if (f >= KW) {
        if (CL[i]) return mix([84, 76, 70], [58, 50, 46], smooth(-0.3, 0.3, ash(x, y)));
        return ash(x, y) > 0.1 ? [96, 92, 86] : [16, 14, 13];
      }
      if (seg === 0) return [14, 13, 12];
      const edge = Math.min(f, KW - f);
      let c = mix([58, 56, 54], [72, 69, 66], key.tone);
      const burnt = smooth(1.6, 0.3, edge) * (0.4 + key.burn * 0.6) + smooth(0.2, 0.6, scale(x, y)) * 0.4;
      if (burnt > 0) c = mix(c, key.blue ? [58, 60, 70] : [98, 64, 46], Math.min(0.8, burnt));
      if (edge > 1.4 && wear(x, y) > 0.35) c = mix(c, [96, 94, 92], 0.3);
      if (seg >= 10 && edge > 0.8) c = mix(c, [104, 102, 100], 0.55 * smooth(10, 14, seg) * (0.6 + 0.4 * smooth(-0.3, 0.3, wear(x, y))));
      return c;
    }, 0.6, { cavity: 0.18 });
  };

  // Coal broken into angular lumps of every size: each cell cut by two planes through its site at different angles so
  // ridges run across the lump (conchoidal facets), cell edges at their own heights, the voids between lumps deep and
  // filled with smaller pieces and black dust. Facets that face the light and sit near a ridge carry the vitreous
  // glint (hl). g0 is the width of the void zone between the big lumps.
  function coalHeap(W, n, seed, size, g0 = 1.4) {
    const c1 = cells(W, W, n, seed), c2 = cells(W, W, Math.round(n * 3), seed + 7), H = field(W, W), out = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c1(x, y), a1 = p.site.u * Math.PI * 2, a2 = a1 + 1.1 + p.site.v * 1.7, tilt = 0.25 + p.site.v * 0.5, base = size * 0.6 + p.site.v * 1.8;
      const f1 = base + (p.sdx * Math.cos(a1) + p.sdy * Math.sin(a1)) * tilt, f2 = base + (p.sdx * Math.cos(a2) + p.sdy * Math.sin(a2)) * tilt * 0.9;
      const hb = Math.min(f1, f2, Math.sqrt(Math.max(0, p.gap)) * 1.6), ridge = Math.abs(f1 - f2), a = f1 < f2 ? a1 : a2;
      const rec = { site: p.site, gap: p.gap, sdx: p.sdx, sdy: p.sdy, void: false, small: false, hl: false };
      let h = hb;
      if (p.gap < g0) {
        const q = c2(x, y), hs = -1.2 + smooth(0.2, 2.0, q.gap) * (0.9 + q.site.v * 1.3), t = smooth(g0 * 0.6, g0, p.gap);
        h = hs * (1 - t) + hb * t;
        rec.small = true; rec.site = q.site; rec.gap = 0.8 + q.gap * 0.3; rec.sdx = q.sdx; rec.sdy = q.sdy;
        if (q.gap < 0.6 && p.gap < g0 * 0.6) { rec.void = true; rec.gap = 0; }
      } else if ((0.55 * Math.cos(a) + 0.65 * Math.sin(a)) > 0.6 && (ridge < 0.5 || p.gap < g0 + 1.2)) rec.hl = true;
      H.set(x, y, h); out.push(rec);
    }
    return { c: (x, y) => out[wrap(y, W) * W + wrap(x, W)], H };
  }

  // Fuel bed, 48x40 px over the 12x10 uv units it covers: small graded coal fed at the gate (top rows, north),
  // coking under the arch and burning out toward the boiler. Cold: coal, grey coke past the arch, ash at the tail.
  // Lit: black coal at the gate glowing in its crevices, then the bed incandescent, then white ash with dull embers.
  const bed = (lit) => () => {
    const W = 64, BW = 48, BH = 40, { c, H } = coalHeap(W, 150, 411, 3, 0.7), r = rng(lit ? 412 : 413), fl = fbm(414, W, W, [12, 5], [1, 0.5]), fl2 = fbm(415, W, W, [6, 3], [1, 0.5]);
    const tt = (y) => y / (BH - 1);
    const im = bake(H, (x, y) => {
      const p = c(x, y), t = tt(y) + fl(x, y) * 0.12;
      if (p.void || p.gap < 0.8 || (p.small && p.gap < 1.1)) return [18, 17, 16];
      let col = p.site.u > 0.6 ? [42, 41, 42] : [30, 29, 29];
      if (p.hl) col = mix(col, [96, 98, 108], 0.2);
      if (lit && t > 0.26 && t <= 0.8 && !p.small && p.site.u < 0.3 && p.gap > 1.2) return mix([150, 110, 80], [120, 90, 68], p.site.v);   // thin ash skin on a lump top
      if (!lit) {
        if (t > 0.45) col = mix(col, [84, 82, 80], smooth(0.45, 0.7, t) * (0.5 + p.site.v * 0.5));
        if (t > 0.82) col = mix(col, [142, 136, 128], smooth(0.82, 0.98, t) * 0.8);
      } else if (t > 0.8) col = mix([170, 164, 154], [132, 126, 118], p.site.v);
      return lit ? col : shade(col, 0.88);
    }, 0.6, {
      cavity: 0.2, gloss: lit ? 0 : 0.35,
      emit: lit ? (x, y) => {
        const p = c(x, y), t = tt(y) + fl(x, y) * 0.12;
        if (t < 0.12) return null;
        if (t > 0.8) {                                                              // burnt out: white ash, a few dull embers in the gaps
          if (p.site.v > 0.18 || p.gap > 2.2) return null;
          const e = 0.5 + 0.5 * smooth(2.2, 0.4, p.gap);
          return [150 * e + 40, 40 * e + 8, 14 * e + 4];
        }
        if (t > 0.26 && !p.small && p.site.u < 0.3 && p.gap > 1.2) return null;       // ash skin on top of the lump
        const heat = smooth(0.12, 0.3, t) * (1 - smooth(0.7, 0.8, t) * 0.9);        // incandescent band about t 0.3 to 0.75
        if (t < 0.32 && p.gap > 1.4 + heat * 3) return null;                          // lumps still black on top
        const cf = smooth(0.1, 0.9, p.site.v + fl2(x, y) * 0.9);                      // each crevice its own temperature
        const k = heat * (0.3 + 0.8 * cf) * (0.45 + 0.55 * smooth(3.5, 0.6, p.gap)) * (0.9 + fl(x * 2, y * 2) * 0.3);
        return k > 0.7 ? mix([255, 170, 60], [255, 232, 150], (k - 0.7) / 0.3) : k > 0.35 ? mix([214, 70, 18], [255, 170, 60], (k - 0.35) / 0.35) : mix([110, 30, 12], [214, 70, 18], k / 0.35);
      } : undefined,
    });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (x >= BW || y >= BH) im.d.fill(0, (y * W + x) * 4, (y * W + x) * 4 + 4);
    return im;
  };
  T.bed = bed(false);
  T.bed_lit = bed(true);

  // Fireclay brick of the ignition arch, 64 px a block: stretcher bond, 230 x 65 mm faces with recessed fireclay joints,
  // one even buff from one batch of clay (a few bricks flashed faintly), about twenty single black iron specks, sharp
  // arrises chipped here and there, a spalled face. The arch face over the coal bed is sooted: the lower third of the
  // tile (the edge toward the bed) is clearly darkened, with fly-ash drifts above, and the soot settles in the joints.
  T.firebrick = () => {
    const W = 64, H = field(W, W), r = rng(421), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const BR = [], speck = new Uint8Array(W * W), drift = fbm(422, W, W, [32, 12], [1, 0.5]), face = fbm(423, W, W, [6, 3], [0.25, 0.15]);
    for (let row = 0; row < 16; row++) for (let k = 0; k < 4; k++) BR.push({ tone: r(), lift: (r() - 0.5) * 0.5, flash: r() < 0.1 ? 1 : 0, spall: r() < 0.1 ? [r() * 12 + 2, r() < 0.5] : null });
    const brick = (x, y) => {
      const row = Math.floor(wrap(y, W) / 4), x0 = wrap(x - (row % 2) * 8, W), k = Math.floor(x0 / 16);
      return { b: BR[row * 4 + k], u: x0 - k * 16, v: wrap(y, W) - row * 4, row };
    };
    for (let i = 0; i < 20; i++) speck[I(r() * W, r() * W)] = 1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { b, u, v } = brick(x, y);
      let h = u === 15 || v === 3 ? -0.5 : 0.6 + face(x, y) + b.lift * 0.4;
      if (u === 0 || v === 0) h -= 0.08;
      if (b.spall && v < 3 && Math.abs(u - b.spall[0]) < 2.5 && (b.spall[1] ? v === 0 : true)) h -= 0.7;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const { b, u, v } = brick(x, y), i = I(x, y);
      const sootK = Math.min(0.7, smooth(40, 64, y) * 0.55 + smooth(0.2, 0.9, drift(x, y)) * 0.3 + smooth(0.1, 0.6, drift(x * 2, y)) * 0.1 * 0 + smooth(30, 64, y) * 0.1);
      let c = u === 15 || v === 3 ? [150, 138, 116] : shade([206, 180, 138], 0.95 + b.tone * 0.1);
      if (b.flash && !(u === 15 || v === 3)) c = mix(c, [190, 150, 116], smooth(9, 15, u) * 0.2);
      if (speck[i] && !(u === 15 || v === 3)) c = mix(c, [76, 58, 44], 0.65);
      if (b.spall && v < 3 && Math.abs(u - b.spall[0]) < 2.5) c = mix(c, [226, 202, 158], 0.3);
      const jointSoot = u === 15 || v === 3 ? 0.15 : 0;
      return mix(c, [64, 58, 52], Math.min(0.78, sootK + jointSoot));
    }, 0.6, { cavity: 0.15 });
  };

  // Underside of the arch while the bed burns, 32 px stretched over 8.8 x 4.8 units: the hot face of the bricks
  // white-yellow, hotter in broad patches, the joints a shade redder.
  T.arch_glow = () => {
    const W = 32, im = img(W, W), heat = fbm(431, W, W, [16, 8, 4], [1.4, 0.7, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const row = y >> 3, u = wrap(x - (row % 2) * 8, W) % 16, joint = (y & 7) === 7 || u === 15;
      const k = Math.max(0, Math.min(1, 0.5 + heat(x, y) * 0.9));
      let c = mix([255, 136, 46], [255, 214, 132], k);
      if (joint) c = mix(c, [234, 104, 36], 0.35);
      put(im, x, y, c);
    }
    return im;
  };

  // Coal in the hopper, 64 px a block: nuts and cobbles of bituminous coal, angular, the bright banded faces glinting,
  // fine coal in the crevices, a brassy fleck of pyrite here and there.
  T.coal = () => {
    const W = 64, { c, H } = coalHeap(W, 46, 441, 5, 1.8), hash = (x, y) => ((wrap(x, W) * 73856093) ^ (wrap(y, W) * 19349663)) >>> 0;
    return bake(H, (x, y) => {
      const p = c(x, y);
      if (p.void) return [11, 11, 13];
      if (!p.small && hash(x, y) % 331 === 0) return [150, 128, 70];                // a 1 px fleck of pyrite
      if (p.hl) return mix([34, 34, 38], [124, 130, 144], 0.8);
      const k = p.small ? 0.8 + p.site.v * 0.3 : 0.9 + p.site.v * 0.25;
      return shade([21 + p.site.u * 5, 21 + p.site.u * 5, 23 + p.site.u * 5], k);
    }, 0.55, { cavity: 0.2, gloss: 0.7 });
  };

  // Front apron casting, 48x40 px over the 12x10 uv units it covers: grey cast iron with the sand skin, a raised bead
  // round the edge, four bolts, the stoker type cast in raised letters, coal dust on the top bead and rust coming up
  // from the damp floor.
  const FONT = {
    'Л': ['011', '101', '101', '101', '101'], 'Ц': ['101', '101', '101', '111', '001'], 'Р': ['110', '101', '110', '100', '100'],
    '-': ['000', '000', '111', '000', '000'], '2': ['110', '001', '010', '100', '111'], '1': ['010', '110', '010', '010', '111'],
    '7': ['111', '001', '010', '010', '010'], 'N': ['101', '111', '111', '101', '101'], 'o': ['000', '010', '101', '010', '000'], ' ': ['000', '000', '000', '000', '000'],
  };
  T.apron = () => {
    const W = 64, AW = 48, AH = 40, H = field(W, W), L = new Uint8Array(W * W), sk = fbm(451, W, W, [4, 2], [0.14, 0.08]);
    const rust = fbm(452, W, W, [12, 5], [1, 0.5]), r = rng(453);
    const text = (s, y0) => { const x0 = Math.round((AW - (s.length * 4 - 1)) / 2); [...s].forEach((ch, i) => FONT[ch].forEach((row, j) => [...row].forEach((b, k) => { if (b === '1') L[(y0 + j) * W + x0 + i * 4 + k] = 1; }))); };
    text('ЛЦР-2', 13);
    text('2-117', 22);
    const BOLTS = [[4.5, 4.5], [43.5, 4.5], [4.5, 35.5], [43.5, 35.5]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = sk(x, y);
      if (x < AW && y < AH) {
        const e = Math.min(x, y, AW - 1 - x, AH - 1 - y);
        if (e === 0) h += 0.8; else if (e === 1) h += 1.2;
        if (L[y * W + x]) h += 1.1;
      }
      H.set(x, y, h);
    }
    for (const [bx, by] of BOLTS) for (let y = Math.floor(by) - 3; y <= by + 3; y++) for (let x = Math.floor(bx) - 3; x <= bx + 3; x++) {
      const d = Math.hypot(x + 0.5 - bx, y + 0.5 - by);
      if (d < 2) H.add(x, y, 1.4 * Math.min(1, (2 - d) * 1.5));
    }
    const runs = BOLTS.map(([bx, by]) => [bx + (r() - 0.5), by + 2, 3 + r() * 6]);
    return bake(H, (x, y) => {
      let c = [56, 57, 58];
      if (L[y * W + x]) c = [76, 76, 76];
      for (const [bx, by] of BOLTS) if (Math.hypot(x + 0.5 - bx, y + 0.5 - by) < 2) c = [64, 62, 60];
      for (const [rx, ry, len] of runs) if (Math.abs(x + 0.5 - rx) < 0.8 && y >= ry && y < ry + len) c = mix(c, [108, 66, 42], 0.55 * (1 - (y - ry) / len));
      const damp = y < AH ? smooth(AH * 0.55, AH - 1, y) * smooth(-0.1, 0.4, rust(x, y)) : 0;
      if (damp > 0) c = mix(c, [104, 66, 44], damp * 0.6);
      if (y <= 2 && x < AW) c = mix(c, [30, 29, 28], 0.5);
      return c;
    }, 0.6, { cavity: 0.15, gloss: 0.15 });
  };

  const MAT = {
    grate: { tex: 'grate_stoker/grate_bars', P: 16 }, coal: { tex: 'grate_stoker/coal', P: 16 },
    firebrick: { tex: 'grate_stoker/firebrick', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'material/cast_iron' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // ------------------------------------------------------------------ geometry
  function stoker(running) {
    const m = mk();
    // side cheeks and the front apron hide the drive inside
    m.box('cheek_w', [2, 0, 0], [3.5, 11.5, 16], 'ci');
    m.box('cheek_e', [12.5, 0, 0], [14, 11.5, 16], 'ci');
    m.box('sole_w', [1.5, 0, 0], [4, 1, 16], 'ci', { hide: ['down'] });
    m.box('sole_e', [12, 0, 0], [14.5, 1, 16], 'ci', { hide: ['down'] });
    m.box('apron', [3.5, 1, 0], [12.5, 11, 0.6], 'ci', { split: '', face: { north: { tex: 'grate_stoker/apron', uv: [0, 0, 12, 10] } } });
    // side seals that keep the bed on the grate
    m.box('seal_w', [3.5, 11.5, 6], [4.5, 14, 16], 'ci');
    m.box('seal_e', [11.5, 11.5, 6], [12.5, 14, 16], 'ci');
    // worm reduction box on the shaft side
    m.box('gearbox', [0, 4.5, 4.5], [2, 11.5, 11.5], 'ci', { split: '' });
    m.box('gearbox_cover', [0, 11.5, 5], [2, 12.2, 11], 'ci', { split: '' });
    m.box('gearbox_filler', [0.6, 12.2, 7.5], [1.4, 13, 8.5], 'br', { split: '' });
    m.box('worm_bulge', [0, 2.5, 6], [2, 4.5, 10], 'ci', { split: '' });
    for (const [y, z] of [[5, 5], [5, 10.4], [10.4, 5], [10.4, 10.4]]) m.box(`gearbox_bolt_${y}_${z}`, [-0.01, y, z], [0.3, y + 0.6, z + 0.6], 'st', { split: '' });
    // hopper over the front with coal in it and the guillotine gate setting the bed depth
    m.box('hopper_front', [2, 11.5, 0], [14, 16, 0.8], 'ci', { split: '' });
    m.box('hopper_w', [2, 11.5, 0.8], [3, 16, 6.8], 'ci', { split: '' });
    m.box('hopper_e', [13, 11.5, 0.8], [14, 16, 6.8], 'ci', { split: '' });
    m.box('hopper_lip_n', [1.6, 16, -0.4], [14.4, 16.6, 0.8], 'ci', { split: '' });
    m.box('hopper_lip_w', [1.6, 16, 0.8], [3, 16.6, 7.2], 'ci', { split: '' });
    m.box('hopper_lip_e', [13, 16, 0.8], [14.4, 16.6, 7.2], 'ci', { split: '' });
    m.box('hopper_coal', [3, 12, 0.8], [13, 15.4, 6], 'coal', { split: '' });
    m.box('gate', [3, 13.6, 6], [13, 16.4, 6.8], 'ci', { split: '' });
    for (const x of [3.6, 11.8]) m.box(`gate_rack_${x}`, [x, 16.4, 6.15], [x + 0.6, 18.5, 6.65], 'st', { split: '' });
    m.box('gate_shaft', [3.2, 18, 6.6], [16, 18.6, 7.2], 'st', { split: '' });
    m.box('gate_crank', [15.4, 16, 6.6], [16, 18.6, 7.2], 'st', { split: '' });
    m.box('gate_handle', [15.4, 15.4, 7.2], [16, 16, 8.6], 'red', { split: '' });
    // fuel bed and the firebrick ignition arch over its front part
    m.box(running ? 'glow_bed' : 'bed', [4.5, 12, 6.8], [11.5, 13.6, 16], 'coal',
      { split: '', hide: ['down', 'south'], face: { up: { tex: running ? 'grate_stoker/bed_lit' : 'grate_stoker/bed', uv: [0, 0, 12, 10] } } });
    m.box('arch', [3.5, 14.6, 7], [12.5, 16.2, 12], 'firebrick', { split: '' });
    m.box('arch_skew_w', [2, 11.5, 6.8], [3.5, 16.2, 12.4], 'firebrick', { split: '' });
    m.box('arch_skew_e', [12.5, 11.5, 6.8], [14, 16.2, 12.4], 'firebrick', { split: '' });
    if (running) {
      m.box('glow_arch', [3.6, 14.55, 7.1], [12.4, 14.6, 11.9], 'firebrick',
        { split: '', hide: ['north', 'south', 'east', 'west', 'up'], face: { down: { tex: 'grate_stoker/arch_glow', uv: [0, 0, 16, 16] } } });
    }
    return m;
  }

  // The moving grate: three key rows on the upper run and three on the return run, 4 px pitch, z 2..14 at rest.
  function chain() {
    const m = mk('grate_stoker/grate_bars');
    for (let i = 0; i < 3; i++) {
      const z = 2 + i * 4;
      m.box(`keys_top_${i}`, [3.5, 11, z + 0.3], [12.5, 12.1, z + 3.7], 'grate', { split: '' });
      m.box(`keys_return_${i}`, [3.5, 1.4, z + 2.3], [12.5, 2.5, z + 5.7], 'grate', { split: '' });
      for (const x of [3.5, 12]) m.box(`link_${i}_${x}`, [x, 10.4, z], [x + 0.5, 11.2, z + 4], 'st', { split: '' });
    }
    return m;
  }



  const BUILDS = {
    grate_stoker: { model: () => stoker(false) },
    grate_stoker_running: { model: () => stoker(true) },
    'grate_stoker/chain': { model: chain, java: 'grate_stoker/partial/chain' },
  };

  window.GST = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS), javaOf: (id) => BUILDS[id] && (BUILDS[id].java || id),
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
      return out;
    },
    preview(root, running = true) {
      const m = stoker(running).merge(chain(), 0, 0, 0, 'chain_');
      return PCART.realize(root, m, 'grate_stoker_preview');
    },
  };
})();
