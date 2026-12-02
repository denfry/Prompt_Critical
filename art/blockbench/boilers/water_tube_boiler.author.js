// The I1 water-tube boiler (07 §7.9.5, TP-35 / BKZ-75 type), hand-authored for Blockbench (replaces the
// spec_grid.py and spec_plant.py placeholders): the boiler control board with its BMS lamps, the furnace wall
// (outer cladding, the membrane water wall and the slagged wall), the burner (pulverised coal and gas, lit and
// dark), the convective surfaces (pendant superheater platens, economiser coils, tubular air heater), the forced
// draught fan and the induced draught fan with their impellers, and the steam drum.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/boilers/water_tube_boiler.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); WTB.paint('<repo>')
//   await WTB.exportAll('<repo>')
//
// Front to the north; a placed block faces the player, so the north face is the one seen from the boiler house.
// Contracts with the code (pc-mod powerhouse):
//   boiler_wall and boiler_burner are full blocks of the furnace shell: faces on the block boundary cull against
//     a solid neighbour. The burner's north side is the operator side (windbox, register, peephole); its south
//     side, inside the furnace, shows the refractory quarl and the flame while lit.
//   forced_draft_fan / induced_draft_fan: the Create shaft comes in at the north face; the impeller partial spins
//     about z through x 8, y 8 (FoundryMachineRenderer SPIN_Z). It carries the shaft coupling (seen between the
//     shaft and the bearing) and the impeller seen through the inlet at the south.
//   steam_drum: drums in a row join along x; the downcomer goes down into the roof wall below.
(function () {
  const fs = require('fs');
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade, lumps } = PCART.relief;
  const TEX = 'boilers/';
  const T = {};

  // ---------------------------------------------------------------- textures, 4 px per model unit
  // Relief painting (PCART.relief): a height field lit from the top left and an albedo per material.
  const I64 = (x, y) => wrap(y, 64) * 64 + wrap(x, 64);
  function dome(H, cx, cy, r, h) {
    for (let y = Math.floor(cy - r) - 1; y <= cy + r + 1; y++) for (let x = Math.floor(cx - r) - 1; x <= cx + r + 1; x++) {
      const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
      if (d < r) H.add(x, y, h * Math.sqrt(1 - (d / r) ** 2));
    }
  }
  // Tileable noise stretched along y (streaks that ran down): an fbm on a 64 x 64/s grid read at y / s.
  const streaks = (seed, s, cs, amps) => { const f = fbm(seed, 64, 64 / s, cs, amps); return (x, y) => f(x, y / s); };

  // Outer cladding of the furnace, full-height sheets of trapezoid profile in RAL 7004 signal grey: four ribs a block,
  // the webs lit or shaded by their slope, the side lap on a crest with a stitch screw, one row of girt screws with a
  // washer in every trough. Rust bleeds down from each screw, grime runs down the troughs, the crests chalk lighter.
  T.wall_clad = () => {
    const W = 64, H = field(W, W), r = rng(4101), grime = streaks(4102, 4, [16, 8, 4], [1, 0.6, 0.3]), chalk = fbm(4103, W, W, [32, 12], [1, 0.4]);
    const SCREWS = [[3, 57.5], [19, 57.5], [35, 57.5], [51, 57.5], [11, 30]], RUN = new Float32Array(W * W);
    const prof = (x) => { const u = wrap(x, 16) + 0.5; return u < 6 ? 0 : u < 8.5 ? smooth(6, 8.5, u) : u < 13.5 ? 1 : smooth(16, 13.5, u); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = prof(x) * 3;
      if (x >= 13 && x < 16) h += 0.25;                 // side lap: the next sheet's edge over this crest
      H.set(x, y, h);
    }
    for (const [sx, sy] of SCREWS) {
      dome(H, sx, sy, 1.9, 0.5); dome(H, sx, sy, 1.2, 0.8);
      const len = 3 + r() * 7;
      for (let t = 0; t < len; t++) { const j = I64(sx - 0.5 + Math.sin(t * 0.6) * 0.5, sy + 2 + t); RUN[j] = Math.max(RUN[j], 0.6 * (1 - t / len)); }
    }
    return bake(H, (x, y) => {
      const p = prof(x), i = I64(x, y);
      let c = mix([158, 159, 161], [172, 173, 174], p * smooth(0, 0.8, chalk(x, y)));
      if (p < 0.5) c = mix(c, [112, 110, 104], smooth(0.05, 0.7, grime(x, y)) * 0.55);
      for (const [sx, sy] of SCREWS) { const d = Math.hypot(x + 0.5 - sx, y + 0.5 - sy); if (d < 1.9) c = d < 1.2 ? [118, 112, 104] : [44, 44, 46]; }
      if (RUN[i] > 0) c = mix(c, [124, 78, 48], RUN[i]);
      return c;
    }, 0.55, { cavity: 0.12 });
  };

  // Membrane water wall seen from the furnace: tubes 2 units apart joined by welded fins, the fin welds as beads,
  // black magnetite on the tubes with brown oxide where it flaked, fly ash stuck in streaks that slid down.
  // Slagged: glassy brown-black slag that ran and froze down the tubes in tongues and drips, buff ash on its shelves.
  function tubeWall(H) {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const u = wrap(x, 8) + 0.5;
      let h = u < 6 ? 3 * Math.sqrt(Math.max(0, 1 - ((u - 3) / 3) ** 2)) : 0.4;
      if (Math.abs(u - 6.4) < 0.6 || Math.abs(u - 7.6) < 0.6) h += 0.35 + 0.25 * (wrap(y, 3) === 1 ? 1 : wrap(y, 3) === 0 ? 0.4 : 0);
      H.set(x, y, h);
    }
  }
  const waterwall = (slag) => () => {
    const W = 64, H = field(W, W), ox = streaks(slag ? 4113 : 4111, 3, [16, 8], [1, 0.5]), sm = fbm(4119, W, W, [10, 5], [1, 0.4]), ash = streaks(slag ? 4114 : 4112, 3, [32, 12, 6], [1, 0.5, 0.25]);
    tubeWall(H);
    // Slag: six deposits of different size, each an irregular mass longer than wide built of fused glassy lumps,
    // icicle drips hanging from its lower edge, a thin brown glaze round it, ash caught on the lumps' tops.
    const S = new Uint8Array(W * W), DN = new Uint8Array(W * W), UP = new Uint8Array(W * W), G = new Float32Array(W * W), lp = lumps(W, 90, 4116, 1.5, 3.5, 0.6), r = rng(4117), edge = fbm(4118, W, W, [8, 4], [1, 0.5]);
    if (slag) {
      for (let k = 0; k < 6; k++) {
        const cx = r() * W, cy = r() * W, rx = 3 + r() * 5, ry = rx * (1.4 + r() * 1.2);
        for (let y = Math.floor(cy - ry - 5); y <= cy + ry + 5; y++) for (let x = Math.floor(cx - rx - 5); x <= cx + rx + 5; x++) {
          const e = Math.hypot((x + 0.5 - cx) / rx, (y + 0.5 - cy) / ry) - edge(x, y) * 0.7, j = I64(x, y);
          if (e < 1) S[j] = 1; else if (e < 1.6) G[j] = Math.max(G[j], 1 - (e - 1) / 0.6);
        }
      }
      for (let x = 0; x < W; x++) for (let y = 0; y < W; y++) {
        if (S[I64(x, y)] !== 1 || S[I64(x, y + 1)]) continue;
        const len = r() < 0.45 ? Math.floor(2 + r() * r() * 9) : 0;
        for (let t = 1; t <= len; t++) if (!S[I64(x, y + t)]) S[I64(x, y + t)] = 2;
      }
      // thickness: a smooth glassy mass thickening toward its lower lip; sintered lumps only in the root (top fifth)
      for (let x = 0; x < W; x++) for (let y = 0; y < W; y++) {
        const j = I64(x, y); if (!S[j]) continue;
        let dn = 0, up = 0;
        while (dn < 14 && S[I64(x, y + 1 + dn)]) dn++;
        while (up < 14 && S[I64(x, y - 1 - up)]) up++;
        DN[j] = dn; UP[j] = up;
      }
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const v = S[I64(x, y)], j = I64(x, y);
        if (v === 1) H.set(x, y, 3.2 + sm(x, y) * 0.6 + (1 - Math.min(DN[j], 10) / 10) * 0.7 + (UP[j] < 3 ? lp(x, y).h * 0.5 : 0));
        else if (v === 2) H.set(x, y, Math.max(H.at(x, y), 3 + (S[I64(x - 1, y)] ? 0 : -0.6) + (S[I64(x + 1, y)] ? 0 : -0.6) + (S[I64(x, y + 1)] ? 0 : 0.6)));
      }
    }
    return bake(H, (x, y) => {
      const i = I64(x, y), u = wrap(x, 8) + 0.5;
      if (S[i]) {
        const thin = !S[I64(x - 1, y)] || !S[I64(x + 1, y)] || S[i] === 2 || DN[i] < 1;
        let c = thin ? mix([46, 35, 28], [124, 84, 52], 0.85) : [46, 35, 28];
        if (!thin && sm(x, y) > 0.15) c = mix(c, [78, 56, 42], smooth(0.1, 0.4, sm(x, y)));
        if (UP[i] < 3 && lp(x, y).crev > 0.85) c = [30, 24, 20];
        return c;
      }
      let c = mix([74, 72, 70], [110, 82, 60], smooth(0.1, 0.15, ox(x, y)) * 0.75);
      if (smooth(0.1, 0.15, ox(x, y - 1)) > 0.5 && smooth(0.1, 0.15, ox(x, y)) < 0.5 && u < 6) c = shade(c, 0.78);
      if (u >= 6) c = shade(c, 0.85); else if (u >= 1.6 && u < 2.6) c = shade(c, 1.12);
      const a = smooth(0, 0.45, ash(x, y));
      if (a > 0) c = mix(c, [158, 150, 134], a * (u < 6 ? 0.6 : 0.45) * (slag ? 1.35 : 1));
      return G[i] > 0 ? mix(c, [74, 54, 40], G[i] * 0.6) : c;
    }, 0.55, { cavity: 0.15, gloss: slag ? 0.5 : 0.1 });
  };
  T.waterwall = waterwall(false);
  T.waterwall_slag = waterwall(true);

  // Refractory of the burner quarl on the furnace side: shaped fireclay blocks 0.5 x 0.25 m in running bond, buff and
  // grainy with grog pits, rounded arrises, iron specks that fused outward in clusters, and flux glaze that ran down
  // from the joints in dark glossy tan streaks. Joints a shade lighter.
  T.firebrick = () => {
    const W = 64, H = field(W, W), r = rng(4121), pits = lumps(W, 120, 4122, 0.8, 1.6, 0.6), clus = fbm(4123, W, W, [16, 8], [1, 0.5]);
    const BL = [], speck = new Uint8Array(W * W), GL = new Float32Array(W * W);
    for (let i = 0; i < 8; i++) BL.push({ tone: r(), lift: (r() - 0.5) * 0.6 });
    const block = (x, y) => { const row = Math.floor(wrap(y, W) / 16), x0 = wrap(x - (row % 2) * 16, W), k = Math.floor(x0 / 32); return { b: BL[row * 2 + k], u: x0 - k * 32, v: wrap(y, W) - row * 16 }; };
    for (let n = 0, k = 0; n < 15 && k < 400; k++) {
      const sx = Math.floor(r() * W), sy = Math.floor(r() * W);
      if (clus(sx, sy) < 0.05) continue;
      n++; for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) if (r() < 0.75 || !dx && !dy) speck[I64(sx + dx, sy + dy)] = 2;
      for (const [dx, dy] of [[-1, 0], [-1, -1], [2, 0], [1, 1], [0, 2], [0, -1]]) if (!speck[I64(sx + dx, sy + dy)]) speck[I64(sx + dx, sy + dy)] = 1;
    }
    // glaze runs: from the bottom joint of a block (and now and then a vertical joint), 2-3 px wide, 6-14 px down
    for (let row = 0; row < 4; row++) for (let k = 0; k < 2; k++) {
      if (r() < 0.45) continue;
      const x0 = k * 32 + (row % 2) * 16 + Math.floor(3 + r() * 24), wd = 2 + Math.floor(r() * 2), len = 6 + Math.floor(r() * 9), y0 = row * 16 + 15;
      for (let t = 0; t < len; t++) for (let o = 0; o < wd; o++) GL[I64(x0 + o, y0 + t)] = Math.max(GL[I64(x0 + o, y0 + t)], (1 - t / len * 0.5) * (o === 0 || o === wd - 1 ? 0.7 : 1));
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { b, u, v } = block(x, y), j = u === 31 || v === 15, i = I64(x, y);
      const edge = u === 0 || v === 0 || u === 30 || v === 14;
      H.set(x, y, j ? -0.9 : 0.5 + b.lift + pits(x, y).h * 0.15 - (edge ? 0.3 : 0) + GL[i] * 0.25);
    }
    return bake(H, (x, y) => {
      const { b, u, v } = block(x, y), i = I64(x, y);
      let c = u === 31 || v === 15 ? [188, 172, 144] : shade([212, 186, 142], 0.94 + b.tone * 0.1);
      if (speck[i] === 2) c = mix(c, [74, 56, 42], 0.8); else if (speck[i] === 1) c = mix(c, [226, 198, 150], 0.35);
      if (GL[i] > 0 && u !== 31 && v !== 15) c = mix(c, [150, 110, 72], GL[i] * 0.85);
      return c;
    }, 0.6, { cavity: 0.15, gloss: 0.3 });
  };
  // Swirl register of the burner, a disc of eight boxes turned in 22.5 degree steps: so the forms are radial and
  // shaded by hand (16 curved vanes, each a louvre lit on its face and dark in the gap under the next), the core
  // pipe dark and sooted, the frame ring with 16 bolts. Only small marks go through the baked light.
  T.register = () => {
    const W = 64, C = 32, H = field(W, W), grit = fbm(4131, W, W, [4, 2], [0.1, 0.06]), BOLT = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, grit(x, y));
    for (let k = 0; k < 16; k++) {
      const a = (k + 0.5) / 16 * Math.PI * 2, cx = C + 30 * Math.cos(a), cy = C + 30 * Math.sin(a);
      for (let y = Math.floor(cy) - 3; y <= cy + 3; y++) for (let x = Math.floor(cx) - 3; x <= cx + 3; x++) {
        const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
        if (d < 1.4) { H.add(x, y, 1 * Math.sqrt(1 - (d / 1.4) ** 2)); BOLT[I64(x, y)] = 1; }
      }
    }
    return bake(H, (x, y) => {
      const dx = x + 0.5 - C, dy = y + 0.5 - C, d = Math.hypot(dx, dy) / C, i = I64(x, y);
      if (BOLT[i]) return [86, 86, 88];
      if (d > 0.88) return shade([64, 66, 68], d > 0.97 ? 0.7 : d < 0.9 ? 0.75 : 1.08);
      if (d < 0.36) return shade([40, 38, 37], d > 0.32 ? 1.35 : 1 - smooth(0.3, 0, d) * 0.3);
      if (d < 0.4) return [26, 25, 24];
      const f = wrap((Math.atan2(dy, dx) + d * 1.6) / (Math.PI * 2) * 16 * 64, 64) / 64;
      const c = mix([86, 88, 90], [54, 56, 58], f);
      return f > 0.9 ? [22, 22, 22] : shade(mix(c, [40, 36, 32], smooth(0.6, 0.4, d) * 0.5), 1);
    }, 0.5, { cavity: 0.1, gloss: 0.25 });
  };

  // Pulverised-coal flame, four frames (animated by a .mcmeta, interpolated): a turbulent incandescent cloud rising
  // through the tile, white-yellow where it is thickest, orange, red at the thin edges. Each noise layer moves a whole
  // number of tile heights over the four frames, so the loop closes and every frame tiles.
  T.flame = () => {
    const F = 4, W = 64, im = img(W, W * F);
    const big = fbm(4141, W, W, [32, 16], [1, 0.5]), mid = fbm(4142, W, W, [16, 8], [1, 0.6]), fine = fbm(4143, W, W, [8, 4], [1, 0.5]), warp = fbm(4144, W, W, [32], [1]);
    for (let f = 0; f < F; f++) for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const wx = warp(x, y + f * 16) * 14, wy = warp(x + 21, y + f * 16) * 10;
      const t = 0.5 + big(x + wx, y + f * 16 + wy) * 1.1 + mid(x - wx * 0.5, y + f * 32) * 0.55 + fine(x + f * 16, y + f * 48) * 0.25;
      const c = t > 0.78 ? mix([255, 214, 96], [255, 248, 206], smooth(0.78, 1.05, t)) : t > 0.5 ? mix([250, 128, 30], [255, 214, 96], (t - 0.5) / 0.28)
        : t > 0.25 ? mix([200, 62, 20], [250, 128, 30], (t - 0.25) / 0.25) : mix([150, 38, 14], [200, 62, 20], Math.max(0, t / 0.25));
      put(im, x, y + f * W, c);
    }
    return im;
  };

  // Boiler control board mimic, the whole plate: cream enamel, the flow diagram in raised strips screwed on — furnace
  // and convective pass outlined in black, the drum, steam out red, feed water green, air blue, flue gas yellow
  // (GOST 14202 colours), burner positions orange; the enamel grimy along the foot where hands rest.
  T.mimic = () => {
    const W = 64, H = field(W, W), M = new Array(W * W).fill(null), peel = fbm(4151, W, W, [6, 3], [0.06, 0.04]), grime = fbm(4152, W, W, [16, 6], [1, 0.5]);
    const ink = [32, 32, 34], BOARD = [204, 198, 176];
    const strip = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) M[y * W + x] = c; };
    const frame = (x0, y0, w, h) => { strip(x0, y0, w, 2, ink); strip(x0, y0 + h - 2, w, 2, ink); strip(x0, y0, 2, h, ink); strip(x0 + w - 2, y0, 2, h, ink); };
    frame(8, 18, 20, 36); frame(32, 18, 12, 36);
    strip(12, 8, 28, 6, ink); strip(14, 10, 24, 2, [70, 120, 200]);
    for (const y of [32, 42]) strip(6, y, 6, 4, [240, 130, 30]);
    strip(38, 4, 2, 6, [190, 40, 30]); strip(38, 4, 22, 2, [190, 40, 30]);
    strip(44, 48, 16, 2, [40, 140, 70]); strip(58, 12, 2, 38, [40, 140, 70]);
    strip(0, 56, 16, 2, [50, 90, 190]); strip(0, 36, 2, 22, [50, 90, 190]);
    strip(44, 24, 12, 2, [220, 180, 30]);
    // screws: a dark ring round a light centre at each strip end and every ~12 px along the long strips
    const SC = new Uint8Array(W * W), scr = (cx, cy) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) SC[wrap(cy + dy, W) * W + wrap(cx + dx, W)] = dx || dy ? 1 : 2; };
    [[13, 11], [38, 11], [26, 11], [39, 5], [58, 5], [49, 5], [59, 49], [45, 49], [58, 30], [58, 14], [1, 57], [1, 37], [1, 47], [15, 57], [7, 57]].forEach(([cx, cy]) => scr(cx, cy));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) + (SC[y * W + x] ? 0.9 * (SC[y * W + x] === 2 ? 1 : 0.4) : 0) + (M[y * W + x] ? 1 : 0) + (y < 2 || y > 61 ? 0.8 : 0));
    return bake(H, (x, y) => {
      if (y < 2 || y > 61) return [120, 116, 104];
      const sc = SC[y * W + x];
      if (sc) return sc === 2 ? [210, 206, 196] : [52, 50, 48];
      const m = M[y * W + x];
      if (m) return m;
      const g = smooth(44, 61, y) * smooth(-0.1, 0.4, grime(x, y)), burner = Math.hypot(x - 9, Math.min(Math.abs(y - 34), Math.abs(y - 44))) < 9 ? 0.12 : 0;
      const B2 = shade(BOARD, 1 + ((x + y) / 128 - 0.5) * 0.08);
      const c = g > 0 ? mix(B2, [150, 142, 120], g * 0.5) : B2;
      return burner ? mix(c, [160, 150, 128], burner) : c;
    }, 0.6, { cavity: 0.1, gloss: 0.2 });
  };

  // Drum water level gauge, the whole plate: the steel body with its cover bolts, the glass window let into it
  // (steam above, dark, a highlight down the glass), water below with the meniscus bright, the red normal-level
  // pointer across.
  T.level = () => {
    const W = 32, H = field(W, W), grit = fbm(4161, W, W, [4, 2], [0.12, 0.08]), BOLTS = [];
    for (const bx of [4, 27.5]) for (const by of [4, 10, 22, 28]) BOLTS.push([bx, by]);
    const win = (x, y) => x >= 10 && x <= 21 && y >= 2 && y <= 29;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, grit(x, y) + (win(x, y) ? -1.2 : 0) + (x === 9 || x === 22 ? 0.5 : 0));
    for (const [bx, by] of BOLTS) dome(H, bx, by, 1.6, 1.1);
    return bake(H, (x, y) => {
      if (y >= 16 && y <= 17 && x >= 8 && x <= 23) return [200, 40, 30];
      if (BOLTS.some(([bx, by]) => Math.hypot(x + 0.5 - bx, y + 0.5 - by) < 1.6)) return [92, 94, 98];
      if (!win(x, y)) return x === 9 || x === 22 ? [96, 98, 102] : [70, 72, 76];
      const hi = x === 12 ? 1 : x === 13 ? 0.4 : 0;
      if (y < 18) return mix([34, 38, 44], [120, 130, 140], hi * 0.6);
      if (y === 18) return [150, 190, 214];
      return mix(mix([76, 136, 176], [48, 96, 132], (x - 10) / 11), [170, 206, 226], hi * 0.6);
    }, 0.6, { cavity: 0.12, gloss: 0.3 });
  };

  // Economiser tubes in the flue gas: dark oxide drawn along the tube, a few small brown flakes where the scale
  // spalled, fly ash caked powdery on the upstream side of each tube.
  T.tube = () => {
    const W = 64, H = field(W, W), draw = fbm(4171, W, W, [32, 4], [1, 0.5]), flk = fbm(4172, W, W, [6, 3], [1, 0.5]), ashf = fbm(4173, W, W, [6, 3], [1, 0.5]);
    const side = (x) => smooth(0.15, 0.85, wrap(x, 16) / 16);
    const fl = (x, y) => flk(x, y) > 0.3, ashA = (x, y) => smooth(0.0, 0.3, side(x) * 0.9 + ashf(x, y) * 0.9 - 0.72);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, draw(x, y) * 0.25 + ashA(x, y) * 1.0 + (fl(x, y) ? -0.35 : 0));
    return bake(H, (x, y) => {
      let col = shade([70, 68, 66], 1 + draw(x, y) * 0.08);
      if (fl(x, y)) col = mix(col, (!fl(x - 1, y - 1) || !fl(x, y - 1)) ? [104, 76, 56] : [90, 66, 50], 0.85);
      else if (fl(x + 1, y + 1) || fl(x, y + 1)) col = shade(col, 0.8);
      const a = ashA(x, y);
      return a > 0 ? mix(col, [150, 144, 132], a * 0.65) : col;
    }, 0.6, { cavity: 0.15 });
  };
  // Superheater platen tubes, hot alloy steel in about 1000 C gas: charcoal oxide, only narrow bronze and steel-blue
  // bands along the tube, sintered tan ash lumped on the upstream face with a sheen where it fused.
  T.tube_hot = () => {
    const W = 64, H = field(W, W), band = streaks(4182, 8, [16, 6], [1, 0.5]), draw = fbm(4184, W, W, [32, 4], [1, 0.5]), lp = lumps(W, 70, 4183, 1.2, 2.6, 0.6), ashf = fbm(4185, W, W, [8, 4], [1, 0.5]);
    const ashM = (x, y) => smooth(0.0, 0.3, smooth(0.2, 0.9, wrap(x, 16) / 16) * 0.9 + ashf(x, y) * 0.7 - 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, draw(x, y) * 0.2 + ashM(x, y) * (0.4 + lp(x, y).h * 1.2));
    return bake(H, (x, y) => {
      let col = shade([84, 84, 85], 1 + draw(x, y) * 0.08);
      const b = band(x, y);
      if (b > 0.3) col = mix(col, b > 0.45 ? [118, 98, 74] : [88, 94, 108], smooth(0.3, 0.5, b) * 0.15);
      const a = ashM(x, y);
      if (a > 0) col = mix(col, mix([150, 132, 110], [158, 120, 98], smooth(0.3, 0.9, lp(x, y).site.v)), a * 0.9);
      return col;
    }, 0.6, { cavity: 0.12, gloss: 0.3 });
  };

  // Top tube sheet of the tubular air heater: tube ends in a staggered pitch (eight rows, eight a row), each tube a
  // thin ring expanded into the plate with a black sooted bore, a few leaking tubes plugged, fly ash drifted over the
  // plate and choking some mouths, the plate rusting under it.
  T.tubesheet = () => {
    const W = 64, H = field(W, W), r = rng(4191), ash = fbm(4192, W, W, [16, 6, 3], [1, 0.5, 0.25]), rust = fbm(4193, W, W, [16, 6], [1, 0.5]);
    const T2 = [], K = new Uint8Array(W * W);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) T2.push([(i + 0.5 + (j % 2) * 0.5) * 8, (j + 0.5) * 8, r() < 0.04]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.max(0, ash(x, y)) * 1.8);
    for (const [cx, cy, plug] of T2) for (let y = Math.floor(cy) - 3; y <= cy + 3; y++) for (let x = Math.floor(cx) - 3; x <= cx + 3; x++) {
      let dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      if (dx > 32) dx -= 64; if (dx < -32) dx += 64; if (dy > 32) dy -= 64; if (dy < -32) dy += 64;
      const d = Math.hypot(dx, dy), i = I64(x, y), choked = ash(x, y) > 0.3;
      if (d < 1.5 && !plug) { H.set(x, y, choked ? 0.4 : -2.5); K[i] = choked ? 5 : 1; } else if (d < 2.4) { H.set(x, y, plug ? 1 : 0.5 + Math.max(0, ash(x, y))); K[i] = plug ? 3 : 2; }
    }
    return bake(H, (x, y) => {
      const i = I64(x, y), a = smooth(-0.05, 0.35, ash(x, y));
      if (K[i] === 1) return [18, 16, 15];
      if (K[i] === 5) return [96, 90, 82];
      let c = K[i] === 2 ? [124, 120, 114] : K[i] === 3 ? [134, 128, 118] : mix([110, 108, 104], [112, 80, 58], smooth(0.0, 0.45, rust(x, y)) * 0.7);
      return a > 0 ? mix(c, [152, 146, 134], a * 0.8 * (a < 0.5 ? 0.8 : 1)) : c;
    }, 0.6, { cavity: 0.12 });
  };
  // Induced draught fan casing, dark grey paint on steel plate: a bolted flange across the casing, flue gas weeping out
  // of the gaps between the bolts has left soot runs down below it, the paint round the flange is heat-faded and
  // chipped where spanners hit it with rust bleeding from the chips, ash settled on top of the flange and the bolts.
  T.id_paint = () => {
    const W = 64, H = field(W, W), r = rng(4201), roll = streaks(4202, 8, [32, 16], [1, 0.5]), ash = fbm(4203, W, W, [16, 6], [1, 0.5]), ragged = fbm(4204, W, W, [8, 4], [1, 0.5]);
    const SOOT = new Float32Array(W * W), CH = new Float32Array(W * W), RU = new Float32Array(W * W), FY = 24, FH = 4, BOLT = new Uint8Array(W * W);
    const streak = streaks(4205, 6, [8, 4, 2], [1, 0.5, 0.25]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const fy = y - FY;
      H.set(x, y, roll(x, y) * 0.3 + (fy >= 0 && fy < FH ? 1.6 : 0));
    }
    const bolts = [];
    for (let k = 0; k < 8; k++) { const bx = k * 8 + 4, by = FY + 2; bolts.push([bx, by]); dome(H, bx, by, 1.9, 0.9); for (let y = by - 2; y <= by + 2; y++) for (let x = bx - 2; x <= bx + 2; x++) if (Math.hypot(x + 0.5 - bx, y + 0.5 - by) < 1.9) BOLT[I64(x, y)] = Math.hypot(x + 0.5 - bx, y + 0.5 - by) > 1.2 ? 1 : 2; }
    // soot runs from the gaps between bolts (x = 0, 8, ...), spreading and fading downward, streaky along their length
    for (const gx of [0, 8, 16, 24, 32, 40, 48, 56]) {
      if (r() < 0.35) continue;
      const len = 14 + r() * 24, wid = 1 + r() * 1.2, y0 = FY + FH;
      for (let t = 0; t < len; t++) {
        const w2 = wid * (1 + 2 * t / len), cx = gx + Math.sin(t * 0.12 + gx) * 1.2;
        for (let o = -8; o <= 8; o++) {
          const j = I64(cx + o, y0 + t), k = Math.exp(-(o * o) / (2 * w2 * w2)) * smooth(0, 2, t) * (1 - t / len) * (0.55 + streak(cx + o, y0 + t) * 0.7);
          SOOT[j] = Math.max(SOOT[j], Math.min(0.7, k));
        }
      }
    }
    // chips along the flange edge and on the bolt heads
    const spots = [];
    for (const [bx, by] of bolts) if (r() < 0.45) spots.push([bx + (r() - 0.5) * 2, by + (r() - 0.5) * 2, 1 + r() * 0.8]);
    for (let i = 0; i < 6; i++) spots.push([r() * W, r() < 0.5 ? FY : FY + FH, 1 + r() * r() * 2.5]);
    for (const [cx, cy, e] of spots) {
      let low = cy;
      for (let y = Math.floor(cy - 5); y <= cy + 5; y++) for (let x = Math.floor(cx - 5); x <= cx + 5; x++) {
        const m = 1 - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / e + ragged(x, y) * 1.1, j = I64(x, y);
        if (m > 0.35) { CH[j] = 1; H.add(x, y, -0.3); low = Math.max(low, y); } else if (m > 0.1) RU[j] = Math.max(RU[j], 0.4);
      }
      const run = 3 + r() * 6;
      for (let t = 0; t < run; t++) { const j = I64(cx + Math.sin(t * 0.4) * 0.6, low + 1 + t); RU[j] = Math.max(RU[j], 0.45 * (1 - t / run)); }
    }
    return bake(H, (x, y) => {
      const i = I64(x, y), fy = y - FY;
      let c = shade([76, 80, 82], 1 + roll(x, y) * 0.1);
      const dist = fy < 0 ? -fy : fy >= FH ? fy - FH + 1 : 0, fade = Math.exp(-dist / 12);
      c = mix(c, [92, 94, 94], 0.3 * fade);
      if (BOLT[i] === 1) c = [30, 30, 32]; else if (BOLT[i] === 2) c = shade(c, 1.1);
      if (CH[i]) c = [88, 60, 44];
      else if (RU[i] > 0) c = mix(c, [98, 68, 50], RU[i] * 0.8);
      if (SOOT[i] > 0) c = mix(c, [36, 35, 34], SOOT[i] * 0.75);
      const a = smooth(0.15, 0.6, ash(x, y)) * 0.3 + (fy === 0 || (BOLT[i] && BOLT[I64(x, y + 1)] === 0) ? 0.18 : 0);
      return a > 0 ? mix(c, [120, 116, 108], a) : c;
    }, 0.55, { cavity: 0.12, gloss: 0.12 });
  };

  // Rotation arrow, the whole plate: a riveted enamelled sign, red arrow on off-white, four rivets, grime at the foot.
  T.arrow = () => {
    const W = 32, H = field(W, W), grime = fbm(4211, W, W, [8, 4], [1, 0.5]);
    const RIV = [[2.5, 2.5], [29.5, 2.5], [2.5, 29.5], [29.5, 29.5]];
    const arrow = (x, y) => {
      const px = x + 0.5, py = y + 0.5;
      if (px >= 6 && px <= 21 && py >= 14 && py <= 18) return true;
      return px >= 19 && px <= 27.5 && Math.abs(py - 16) <= (27.5 - px) * 0.95;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (x === 0 || y === 0 || x === W - 1 || y === W - 1 ? -0.4 : 0) + (arrow(x, y) ? 0.15 : 0));
    for (const [rx, ry] of RIV) dome(H, rx, ry, 1.3, 0.9);
    return bake(H, (x, y) => {
      if (RIV.some(([rx, ry]) => Math.hypot(x + 0.5 - rx, y + 0.5 - ry) < 1.3)) return [168, 168, 166];
      let c = arrow(x, y) ? [190, 32, 26] : [212, 208, 198];
      const g = smooth(18, 31, y) * smooth(0, 0.5, grime(x, y));
      if (g > 0) c = mix(c, [150, 140, 122], g * 0.45);
      return c;
    }, 0.6, { cavity: 0.1, gloss: 0.25 });
  };
  const MAT = Object.assign({}, PLANT.MAT, {
    wclad: { tex: TEX + 'wall_clad', P: 16 }, ww: { tex: TEX + 'waterwall', P: 16 }, wws: { tex: TEX + 'waterwall_slag', P: 16 },
    fb: { tex: TEX + 'firebrick', P: 16 }, fire: { tex: TEX + 'flame', P: 16 }, tube: { tex: TEX + 'tube', P: 16 },
    thot: { tex: TEX + 'tube_hot', P: 16 }, tsheet: { tex: TEX + 'tubesheet', P: 16 }, idp: { tex: TEX + 'id_paint', P: 16 },
    en: { tex: 'switchgear_cell/enamel', P: 16 }, gal: { tex: 'disconnector/galvanised', P: 16 },
    l_g: { tex: 'grid_lines/lamp_green', P: 16 }, l_r: { tex: 'grid_lines/lamp_red', P: 16 },
    l_w: { tex: 'grid_lines/lamp_white', P: 16 }, l_a: { tex: 'grid_lines/lamp_amber', P: 16 }, l_off: { tex: 'grid_lines/lamp_off', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    const dir = path.join(root, PCART.ASSETS, 'textures/block', TEX);
    for (const n of Object.keys(T)) writePng(T[n](), path.join(dir, n + '.png'));
    fs.writeFileSync(path.join(dir, 'flame.png.mcmeta'), JSON.stringify({ animation: { frametime: 3, interpolate: true } }, null, '\t') + '\n');
    return Object.keys(T).length;
  }

  function lamp(m, n, x, y, z, mat, glow, r) {
    const k = r || 0.6;
    m.box(`${n}_bezel`, [x - k - 0.2, y - k - 0.2, z - 0.15], [x + k + 0.2, y + k + 0.2, z], 'rubber', { split: '' });
    m.box((glow ? 'glow_' : '') + n, [x - k, y - k, z - 0.35], [x + k, y + k, z - 0.15], mat, { split: '', hide: ['south'] });
  }

  // ---------------------------------------------------------------- control board
  // Standing board against the furnace: mimic, drum level glass, the BMS lamps (flame green, trip red, ready
  // white), steam pressure gauge, ignition key and the mushroom emergency stop on its yellow collar.
  function board(state) {
    const m = mk('switchgear_cell/enamel');
    m.box('plinth', [0.5, 0, 2.4], [15.5, 1, 16], 'rubber', { split: '' });
    m.box('body', [0.5, 1, 2.4], [15.5, 15.4, 16], 'en', { split: 'y' });
    m.box('top', [0.2, 15.4, 2], [15.8, 16, 16], 'en', { split: '' });
    m.box('front', [1, 1.4, 2], [15, 15, 2.4], 'en', { split: '' });
    m.plate('mimic', [1.6, 8.4, 1.85], [10.6, 14.4, 2], 'en', 'north', TEX + 'mimic', { hide: ['south'] });
    m.box('level_case', [11.8, 8.2, 1.6], [14.2, 14.6, 2], 'rubber', { split: '' });
    m.plate('level', [12.1, 8.5, 1.45], [13.9, 14.3, 1.6], 'rubber', 'north', TEX + 'level', { hide: ['south'] });
    lamp(m, 'lamp_flame', 3, 6.6, 2, state === 'firing' ? 'l_g' : 'l_off', state === 'firing');
    lamp(m, 'lamp_trip', 5.6, 6.6, 2, state === 'trip' ? 'l_r' : 'l_off', state === 'trip');
    lamp(m, 'lamp_ready', 8.2, 6.6, 2, state === 'standby' ? 'l_w' : 'l_off', state === 'standby');
    m.box('gauge_case', [10.4, 2.6, 1.4], [14.6, 6.8, 2], 'rubber', { split: '' });
    m.plate('gauge', [10.8, 3, 1.3], [14.2, 6.4, 1.4], 'rubber', 'north', 'material/gauge_dial', { hide: ['south'] });
    m.box('key_plate', [2.2, 2.6, 1.9], [4.2, 4.6, 2], 'ci', { split: '' });
    m.box('key', [3, 3.2, 1.4], [3.4, 4.2, 1.9], 'br', { split: '' });
    m.box('estop_collar', [6, 2.4, 1.85], [9, 5.4, 2], 'yel', { split: '' });
    m.prism('estop', 'z', [7.5, 3.9], 1.1, 0.9, 1.85, 'red', { split: '', ends: ['north'] });
    for (const x of [1.4, 14.6]) m.box(`handle_${x}`, [x - 0.2, 9, 1.6], [x + 0.2, 13, 2], 'st', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- furnace shell
  function wall(kind) {
    const m = mk(TEX + (kind === 'outer' ? 'wall_clad' : kind === 'slag' ? 'waterwall_slag' : 'waterwall'));
    m.box('block', [0, 0, 0], [16, 16, 16], kind === 'outer' ? 'wclad' : kind === 'slag' ? 'wws' : 'ww', { split: '' });
    return Object.assign(m, { cull: true });
  }
  // Burner in a wall block. Operator side (north): windbox with the air duct from above, the swirl register round
  // the core (glowing while lit), peephole, igniter, the fuel line (coal: the pulverised-coal pipe in from the
  // east; gas: the yellow gas line with its shut-off valve). Furnace side (south): the firebrick quarl and the
  // animated flame while lit.
  function burner(gas, lit) {
    const m = mk(TEX + 'wall_clad');
    m.box('wall', [0, 0, 0], [16, 16, 16], 'wclad', { split: '', face: { south: 'ww' } });
    // quarl on the furnace side
    m.box('quarl_t', [3, 11.4, 16], [13, 13, 16.6], 'fb', { split: '' });
    m.box('quarl_b', [3, 3, 16], [13, 4.6, 16.6], 'fb', { split: '' });
    m.box('quarl_w', [3, 4.6, 16], [4.6, 11.4, 16.6], 'fb', { split: '' });
    m.box('quarl_e', [11.4, 4.6, 16], [13, 11.4, 16.6], 'fb', { split: '' });
    m.box((lit ? 'glow_' : '') + 'throat', [4.6, 4.6, 16], [11.4, 11.4, 16.3], lit ? 'fire' : 'soot', { split: '', hide: ['north'] });
    if (lit) m.box('glow_flame', [5.4, 5.4, 16.3], [10.6, 10.6, 18.4], 'fire', { split: '', hide: ['north'] });
    // windbox and register on the operator side
    m.box('windbox', [2.4, 2.4, -3.6], [13.6, 13.6, 0], 'casing', { split: '' });
    m.box('windbox_flange', [2, 2, -0.6], [14, 14, 0], 'frame', { split: '' });
    m.box('air_duct', [5, 13.6, -3.2], [11, 16, -0.6], 'p_air', { split: '' });
    m.box('air_flange', [4.6, 15.4, -3.6], [11.4, 16, -0.2], 'frame', { split: '' });
    m.box('air_damper', [11, 14.4, -2.4], [12.6, 14.8, -1.4], 'red', { split: '' });
    m.disc('register', 'z', [8, 8], 4.6, -4.2, -3.6, 'st', TEX + 'register', 'north');
    m.box((lit ? 'glow_' : '') + 'core', [6.6, 6.6, -4.4], [9.4, 9.4, -4.2], lit ? 'fire' : 'soot', { split: '', hide: ['south'] });
    m.box('core_ring', [6.2, 6.2, -4.3], [9.8, 9.8, -4.25], 'st', { split: '', hide: ['south', 'north'] });
    m.box('peephole', [3.2, 10.4, -4.4], [5, 12.2, -3.6], 'ci', { split: '' });
    m.box((lit ? 'glow_' : '') + 'peep_glass', [3.6, 10.8, -4.55], [4.6, 11.8, -4.4], lit ? 'fire' : 'soot', { split: '', hide: ['south'] });
    m.box('igniter', [10.8, 10.8, -6], [11.4, 11.4, -3.6], 'bright', { split: '' });
    m.box('igniter_head', [10.6, 10.6, -6.6], [11.6, 11.6, -6], 'ci', { split: '' });
    m.box('igniter_cable', [11, 11.4, -6.4], [11.2, 13.6, -6.2], 'rubber', { split: '' });
    if (gas) {
      m.box('gas_line', [13.6, 7.4, -2.4], [16, 8.6, -1.2], 'p_gas', { split: '' });
      m.box('gas_valve', [14, 6.8, -3], [15.4, 9.2, -0.6], 'p_gas', { split: '' });
      m.box('gas_valve_handle', [14.4, 9.2, -4.6], [15, 9.6, -1.8], 'red', { split: '' });
      m.box('gas_gauge', [12.6, 3.6, -3.4], [13.6, 4.6, -2.4], 'ci', { split: '' });
    } else {
      m.prism('coal_pipe', 'x', [7, -2], 1.8, 13.6, 16, 'frame', { split: '', ends: [] });
      m.box('coal_flange', [13.6, 4.8, -4.2], [14.2, 9.2, 0.2], 'ci', { split: '' });
      m.box('coal_gate', [14.4, 9, -2.8], [15.6, 10.6, -1.2], 'ci', { split: '' });
    }
    return Object.assign(m, { cull: true });
  }

  // ---------------------------------------------------------------- convective surfaces
  function frame(m, mat) {
    for (const [x, z] of [[0, 0], [15, 0], [0, 15], [15, 15]]) m.box(`post_${x}_${z}`, [x, 0, z], [x + 1, 16, z + 1], mat, { split: '' });
    for (const y of [0, 15]) {
      m.box(`rail_n_${y}`, [1, y, 0], [15, y + 1, 1], mat, { split: '' });
      m.box(`rail_s_${y}`, [1, y, 15], [15, y + 1, 16], mat, { split: '' });
    }
  }
  // Pendant superheater: four platens of five hanging tubes with bends at the bottom, two outlet headers along z
  // under the roof (steam, red).
  function superheater() {
    const m = mk(TEX + 'tube_hot');
    frame(m, 'frame');
    for (const [p, z] of [[0, 3], [1, 6.3], [2, 9.6], [3, 12.9]]) {
      for (let i = 0; i < 5; i++) {
        const x = 2.6 + i * 2.6;
        m.box(`tube_${p}_${i}`, [x - 0.45, 2, z - 0.45], [x + 0.45, 14, z + 0.45], 'thot', { split: '' });
      }
      m.box(`bend_${p}`, [2.15, 1.4, z - 0.45], [13.45, 2.3, z + 0.45], 'thot', { split: '' });
    }
    for (const x of [4.6, 11.4]) {
      m.prism(`header_${x}`, 'z', [x, 14.6], 1.2, 0, 16, 'p_steam', { split: '' });
      m.box(`header_band_${x}`, [x - 1.3, 13.3, 7.4], [x + 1.3, 15.9, 8.6], 'yel', { split: '' });
    }
    return m;
  }
  // Economiser: three serpentine coils of horizontal tubes with return bends at alternate ends, inlet header low
  // and outlet header high (water, green).
  function economiser() {
    const m = mk(TEX + 'tube');
    frame(m, 'frame');
    const rows = [2.4, 4.6, 6.8, 9, 11.2, 13.4];
    for (const z of [4, 8, 12]) {
      rows.forEach((y, i) => m.box(`tube_${z}_${i}`, [1.6, y - 0.45, z - 0.45], [14.4, y + 0.45, z + 0.45], 'tube', { split: '' }));
      for (let i = 0; i < rows.length - 1; i++) {
        const x = i % 2 === 0 ? 14.4 : 0.8;
        m.box(`bend_${z}_${i}`, [x, rows[i] - 0.45, z - 0.45], [x + 0.8, rows[i + 1] + 0.45, z + 0.45], 'tube', { split: '' });
      }
    }
    m.box('header_in', [0.6, 1, 1], [2.4, 2.6, 15], 'p_water', { split: '' });
    m.box('header_out', [13.6, 13.6, 1], [15.4, 15.2, 15], 'p_water', { split: '' });
    return m;
  }
  // Tubular air heater: closed casing, tube sheets top and bottom (flue gas goes down the tubes), air duct
  // flanges north and south (blue), corner angles.
  function airHeater() {
    const m = mk(TEX + 'tubesheet');
    m.box('casing', [0.5, 0.6, 0.5], [15.5, 15.4, 15.5], 'wclad', { split: '', face: { up: 'tsheet', down: 'tsheet' } });
    m.box('sheet_top', [0.2, 15.4, 0.2], [15.8, 16, 15.8], 'tsheet', { split: '' });
    m.box('sheet_bot', [0.2, 0, 0.2], [15.8, 0.6, 15.8], 'tsheet', { split: '' });
    for (const [n, z0, z1] of [['n', -0.4, 0.5], ['s', 15.5, 16.4]]) {
      m.box(`duct_${n}_t`, [2, 12, z0], [14, 13.4, z1], 'p_air', { split: '' });
      m.box(`duct_${n}_b`, [2, 2.6, z0], [14, 4, z1], 'p_air', { split: '' });
      m.box(`duct_${n}_w`, [2, 4, z0], [3.4, 12, z1], 'p_air', { split: '' });
      m.box(`duct_${n}_e`, [12.6, 4, z0], [14, 12, z1], 'p_air', { split: '' });
    }
    for (const [x, z] of [[0, 0], [15, 0], [0, 15], [15, 15]]) m.box(`angle_${x}_${z}`, [x - 0.1, 0.6, z - 0.1], [x + 1.1, 15.4, z + 1.1], 'frame', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- draught fans
  // Centrifugal fan on a base frame: shaft in from the north through the bearing, the volute about z with its
  // tangential outlet up on the east side (marked air blue or flue gas yellow), the inlet cone and the square
  // inlet flange on the south. The FD fan is blue, the ID fan dark grey and sooty.
  function fan(id) {
    const body = id ? 'idp' : 'blue', mark = id ? 'p_gas' : 'p_air';
    const m = mk(id ? TEX + 'id_paint' : 'plant/blue');
    m.box('base', [1.4, 0, 0.6], [14.6, 1, 15.4], 'frame', { split: '' });
    m.box('saddle', [3.6, 1, 4], [12.4, 2.2, 10], body, { split: '' });
    m.box('bearing_pedestal', [5.8, 1, 1], [10.2, 6, 3], 'ci', { split: '' });
    m.prism('bearing', 'z', [8, 8], 2.2, 1.2, 3, 'ci', { split: '', ends: ['north', 'south'] });
    m.box('bearing_cap', [6.6, 10, 1.4], [9.4, 10.6, 2.8], 'ci', { split: '' });
    m.prism('volute', 'z', [8, 8], 6.5, 3.2, 10, body, { split: '', ends: ['north'] });
    m.box('scroll', [8, 8, 3.2], [14.8, 14.6, 10], body, { split: '' });
    m.box('outlet', [8.6, 8, 3.2], [15, 15.4, 10], body, { split: '', face: { up: 'soot' } });
    m.box('outlet_flange', [8.2, 15.4, 2.8], [15.4, 16, 10.4], 'frame', { split: '', face: { up: 'soot' } });
    m.box('mark', [8.4, 12, 3], [15.2, 13, 10.2], mark, { split: '' });
    m.ring('back', 'z', [8, 8], 6.5, 3.2, 10, 10.6, body);
    m.ring('inlet_cone', 'z', [8, 8], 4.2, 1, 10.6, 13.6, body);
    m.box('inlet_t', [2.6, 12.2, 13.6], [13.4, 13.4, 14.4], 'frame', { split: '' });
    m.box('inlet_b', [2.6, 2.6, 13.6], [13.4, 3.8, 14.4], 'frame', { split: '' });
    m.box('inlet_w', [2.6, 3.8, 13.6], [3.8, 12.2, 14.4], 'frame', { split: '' });
    m.box('inlet_e', [12.2, 3.8, 13.6], [13.4, 12.2, 14.4], 'frame', { split: '' });
    m.plate('arrow', [3, 11.4, 3.05], [5.4, 13.8, 3.2], body, 'north', TEX + 'arrow', { hide: ['south'] });
    for (const x of [2.2, 13.2]) m.box(`bolt_${x}`, [x, 1, 2], [x + 0.6, 1.4, 2.6], 'st', { split: '' });
    return m;
  }
  // Impeller partial: the shaft coupling between the Create shaft and the bearing, the shaft, the back plate,
  // sixteen blades, the front shroud and the hub nose seen through the inlet.
  function impeller() {
    const m = mk('material/steel');
    m.prism('coupling', 'z', [8, 8], 2, 0, 1.1, 'st', { split: '', ends: ['north', 'south'] });
    for (const [x, y] of [[8, 9.4], [8, 6.6], [6.6, 8], [9.4, 8]]) m.box(`coupling_bolt_${x}_${y}`, [x - 0.3, y - 0.3, -0.15], [x + 0.3, y + 0.3, 0], 'bright', { split: '' });
    m.prism('shaft', 'z', [8, 8], 0.7, 1.1, 9, 'bright', { split: '' });
    m.prism('back_plate', 'z', [8, 8], 5.8, 4, 4.6, 'gal', { split: '', ends: ['south'] });
    for (const [n, a] of [['a', 0], ['b', 45], ['c', -45], ['d', 22.5], ['e', -22.5]]) {
      m.box(`blade_${n}`, [2.4, 7.75, 4.6], [13.6, 8.25, 9.6], 'gal', { split: '', rot: a ? { axis: 'z', angle: a, origin: [8, 8, 8] } : undefined });
    }
    for (const [n, a] of [['f', 0], ['g', 22.5], ['h', -22.5]]) {
      m.box(`blade_${n}`, [7.75, 2.4, 4.6], [8.25, 13.6, 9.6], 'gal', { split: '', rot: a ? { axis: 'z', angle: a, origin: [8, 8, 8] } : undefined });
    }
    m.ring('shroud', 'z', [8, 8], 5.8, 1.6, 9.6, 10, 'gal');
    m.prism('hub', 'z', [8, 8], 1.5, 8.4, 11.2, 'st', { split: '', ends: ['south'] });
    m.box('hub_nose', [7.3, 7.3, 11.2], [8.7, 8.7, 11.8], 'st', { split: '' });
    return m;
  }

  // ---------------------------------------------------------------- steam drum
  // Drum segment along x in aluminium cladding with straps, on two saddles; the downcomer (water, green) down
  // into the roof, the steam outlet (red) and the safety valve on top, the water gauge glass on the north side.
  function drum() {
    const m = mk('plant/cladding');
    for (const x of [2.6, 11.4]) m.box(`saddle_${x}`, [x, 0, 3], [x + 2, 3.2, 13], 'frame', { split: '' });
    m.prism('shell', 'x', [8.6, 8], 6.4, 0, 16, 'clad', { split: '', ends: ['east', 'west'] });
    for (const x of [4.2, 11.2]) m.ring(`strap_${x}`, 'x', [8.6, 8], 6.6, 0.3, x, x + 0.6, 'gal');
    m.prismY('downcomer', [8, 8], 1.2, 0, 2.6, 'p_water');
    m.prismY('steam_out', [5, 8], 1, 14.6, 16, 'p_steam', { ends: ['up'] });
    m.box('steam_flange', [3.6, 15.6, 6.6], [6.4, 16, 9.4], 'frame', { split: '' });
    m.box('safety_valve', [10.6, 14.6, 7], [12.6, 16.6, 9], 'red', { split: '' });
    m.box('safety_lever', [12.6, 16, 7.7], [15.4, 16.4, 8.3], 'st', { split: '' });
    m.box('safety_weight', [14.4, 15.4, 7.4], [15.4, 16.6, 8.6], 'ci', { split: '' });
    m.box('gauge_upper', [3.6, 12.4, 1.2], [4.6, 13.2, 2.4], 'st', { split: '' });
    m.box('gauge_lower', [3.6, 4.4, 1.2], [4.6, 5.2, 2.4], 'st', { split: '' });
    m.plate('gauge_glass', [3.4, 5.2, 0.8], [4.8, 12.4, 1.6], 'st', 'north', TEX + 'level');
    return m;
  }

  const BUILDS = {
    water_tube_boiler: { model: () => board('standby') },
    water_tube_boiler_firing: { model: () => board('firing') },
    water_tube_boiler_trip: { model: () => board('trip') },
    boiler_wall: { model: () => wall('outer') },
    boiler_wall_inner: { model: () => wall('inner') },
    boiler_wall_slagged: { model: () => wall('slag') },
    boiler_burner: { model: () => burner(false, false) },
    boiler_burner_lit: { model: () => burner(false, true) },
    boiler_burner_gas: { model: () => burner(true, false) },
    boiler_burner_gas_lit: { model: () => burner(true, true) },
    boiler_superheater: { model: superheater },
    boiler_economizer: { model: economiser },
    air_preheater: { model: airHeater },
    forced_draft_fan: { model: () => fan(false) },
    induced_draft_fan: { model: () => fan(true) },
    'forced_draft_fan/impeller': { model: impeller, java: 'forced_draft_fan/partial/impeller' },
    'induced_draft_fan/impeller': { model: impeller, java: 'induced_draft_fan/partial/impeller' },
    steam_drum: { model: drum, cat: 'core' },
  };

  // Faces on the block boundary of a full-block model cull against a solid neighbour.
  function cullBoundary() {
    for (const c of Cube.all) for (const [d, a, v] of [['north', 2, 0], ['south', 2, 16], ['west', 0, 0], ['east', 0, 16], ['down', 1, 0], ['up', 1, 16]]) {
      const on = (v === 0 ? c.from[a] : c.to[a]) === v && !c.rotation.some((r) => r);
      const inside = [0, 1, 2].every((i) => c.from[i] >= 0 && c.to[i] <= 16);
      if (on && inside && c.faces[d].texture !== null) c.faces[d].cullface = d;
    }
  }
  function realize(root, id) {
    const m = BUILDS[id].model();
    PCART.realize(root, m, id);
    if (m.cull) cullBoundary();
    return m;
  }

  window.WTB = {
    paint, ids: Object.keys(BUILDS), javaOf: (id) => BUILDS[id] && (BUILDS[id].java || id),
    build: realize,
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    async exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        realize(root, id);
        await new Promise((r) => setTimeout(r, 1200));
        out[id] = PCART.save(root, BUILDS[id].cat || 'boilers', id, BUILDS[id].java);
      }
      return out;
    },
  };
})();
