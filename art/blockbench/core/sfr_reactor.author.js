// Sodium-cooled fast reactor (BN type, pool layout), hand-authored for Blockbench. Replaces the borrowed
// reactor_vessel_wall / control_rod_drive models, so the SFR no longer looks like the PWR.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/sfr_reactor.author.js', 'utf8'))
//   SFR.paint('<repo>'); SFR.build('<repo>', 'sfr_reactor'); SFR.save('<repo>', 'sfr_reactor')   // per model
//   SFR.preview('<repo>')                                                                         // both segments, look only
//
// Two 3x3x3 segments, each anchored at its middle block (local -16..32 on every axis):
//   sfr_reactor       the pool: the clad main vessel on its skirt and plinth, the service deck on the north side,
//                     the ionisation chamber housings, auxiliary sodium lines east and the argon cover-gas line west;
//   sfr_reactor_plug  three blocks higher: the upper fixed shield, the large and small rotating plugs with the
//                     control rod drives, six intermediate heat exchanger heads and the refuelling mechanism.
// Points used by code (SfrReactorBlockEntity): drive cluster top (10, 15.6, 4) on the plug segment.
(function () {
  const path = require('path');
  const { rng, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/sfr_reactor';
  const T = {};

  // ------------------------------------------------------------------ relief helpers (4 px per model unit)
  // Tiles are 64 px a block (P = 16); the caps of the 16-gon prisms are radial and keep their 16-fold symmetry, since
  // every facet box of a prismY shows the same texture turned by a multiple of 22.5 degrees.
  const idx = (W) => (x, y) => wrap(y, W) * W + wrap(x, W);
  // Value noise with its own cell size along x and y (brush marks, rolling streaks), tileable on a W x W tile.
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
  // Ragged blob (a paint chip, a stain, a worn patch): fn(x, y, t) for every pixel inside, t = 1 at the centre, 0 at the rim.
  function blob(W, cx, cy, rad, r, fn, sx = 1) {
    const hs = [[2, 0.5], [3, 0.34], [4, 0.24], [5, 0.18], [7, 0.12]].map(([k, a]) => [k, (r() - 0.5) * a, r() * 6.28]);
    const t = r() * Math.PI, ct = Math.cos(t), st = Math.sin(t), R = Math.ceil(rad * 1.7 * Math.max(sx, 1)) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = i * ct + j * st, v = -i * st + j * ct, a = Math.atan2(v, u), d = Math.hypot(u / sx, v);
      let rr = rad; for (const [k, am, ph] of hs) rr += rad * am * Math.sin(k * a + ph);
      if (d < rr) fn(wrap(cx + i, W), wrap(cy + j, W), 1 - d / rr);
    }
  }
  // A run (rust, grime, water) from (x, y) down the face: meanders a little, thins and fades over len px.
  function run(W, x, y, len, wid, r, fn) {
    for (let t = 0; t < len; t++) {
      if (r() < 0.22) x += r() < 0.5 ? -0.5 : 0.5;
      const f = 1 - t / len, w = wid * (0.45 + 0.55 * f), n = Math.ceil(w);
      for (let i = -n; i <= n; i++) { const e = 1 - Math.abs(i) / (w + 0.5); if (e > 0) fn(wrap(x + i, W), wrap(y + t, W), e * f); }
    }
  }
  // Supersampled coverage of a shape (signs, lettering edges): the share of 4x4 sub-pixels inside.
  const cover = (x, y, inside) => { let n = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (inside(x + (i + 0.5) / 4, y + (j + 0.5) / 4)) n++; return n / 16; };
  // 3x5 stencil letters for the plates.
  const FONT = {
    'А': ['.1.', '1.1', '111', '1.1', '1.1'], 'Б': ['111', '1..', '11.', '1.1', '11.'], 'В': ['11.', '1.1', '11.', '1.1', '11.'],
    'Е': ['111', '1..', '11.', '1..', '111'], 'К': ['1.1', '1.1', '11.', '1.1', '1.1'], 'М': ['1.1', '111', '111', '1.1', '1.1'],
    'Н': ['1.1', '1.1', '111', '1.1', '1.1'], 'О': ['.1.', '1.1', '1.1', '1.1', '.1.'], 'П': ['111', '1.1', '1.1', '1.1', '1.1'],
    'Р': ['11.', '1.1', '11.', '1..', '1..'], 'С': ['.11', '1..', '1..', '1..', '.11'], 'Т': ['111', '.1.', '.1.', '.1.', '.1.'],
    'З': ['11.', '..1', '.1.', '..1', '11.'], 'Г': ['111', '1..', '1..', '1..', '1..'],
    '0': ['111', '1.1', '1.1', '1.1', '111'], '1': ['.1.', '11.', '.1.', '.1.', '111'], '2': ['11.', '..1', '.1.', '1..', '111'],
    '4': ['1.1', '1.1', '111', '..1', '..1'], '5': ['111', '1..', '11.', '..1', '11.'], '6': ['.11', '1..', '111', '1.1', '111'], '7': ['111', '..1', '.1.', '.1.', '.1.'],
    '8': ['111', '1.1', '111', '1.1', '111'], '9': ['111', '1.1', '111', '..1', '11.'], '-': ['...', '...', '111', '...', '...'],
    '.': ['...', '...', '...', '...', '.1.'], ' ': ['...', '...', '...', '...', '...'],
  };
  function letters(s, x0, y0, fn) {
    [...s].forEach((ch, k) => (FONT[ch] || FONT[' ']).forEach((row, j) => [...row].forEach((b, i) => { if (b === '1') fn(x0 + k * 4 + i, y0 + j); })));
  }

  // Enamel over rolled steel, a W x W tile: plate waviness under the paint, the paint skin, chips through to the primer
  // or to bare steel, rust bleeding down from the bare chips, grime in the low spots. The part adds what is its own
  // (brush marks, scuffs, hand wear, hammer finish) through o.height and o.albedo.
  function enamelSteel(W, seed, base, o = {}) {
    const r = rng(seed), H = field(W, W), I = idx(W), K = new Uint8Array(W * W), R = new Float32Array(W * W);
    const wave = fbm(seed + 1, W, W, [32, 16], [1, 0.5]), peel = fbm(seed + 2, W, W, [3, 1.5], [0.05, 0.03]);
    const wv = o.wave == null ? 1 : o.wave, pv = o.peel == null ? 1 : o.peel;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * wv + peel(x, y) * pv);
    const [c0, c1] = o.chipR || [1.2, 2.6];
    const placed = [], gap = o.minGap == null ? 14 : o.minGap;
    for (let n = 0; n < (o.chips || 0); n++) {
      let cx = r() * W, cy = r() * W;
      // chips keep a wrapped minimum spacing, so a 3x3 tiling shows no band or cluster of them
      for (let tries = 0; tries < 60; tries++) {
        const ok = placed.every(([px, py]) => Math.hypot(wrap(cx - px + W / 2, W) - W / 2, wrap(cy - py + W / 2, W) - W / 2) >= gap);
        if (ok) break; cx = r() * W; cy = r() * W;
      }
      placed.push([cx, cy]);
      const rad = c0 + r() * (c1 - c0), bare = r() < (o.bare == null ? 0.4 : o.bare);
      blob(W, cx, cy, rad, r, (x, y, t) => {
        H.add(x, y, o.lift && t < 0.3 ? o.lift : -0.55); const i = I(x, y);
        K[i] = Math.max(K[i], o.rim && t < 0.35 ? 3 : bare && t > 0.3 ? 2 : 1);
      }, 0.8 + r() * 0.6);
      if (bare && r() < (o.runs == null ? 0.6 : o.runs)) {
        run(W, cx, cy + rad * 0.7, 5 + r() * (o.runLen || 18), 0.5 + r() * 0.7, r, (x, y, e) => { const i = I(x, y); R[i] = Math.max(R[i], e); });
      }
    }
    if (o.height) o.height(H, r, I);
    const mott = fbm(seed + 3, W, W, [24, 10], [0.07, 0.035]), dirt = fbm(seed + 4, W, W, [20, 8], [1, 0.5]);
    const primer = o.primer || [112, 76, 60], gr = o.grime == null ? 0.2 : o.grime, dc = o.dirt || [62, 58, 50];
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade(base, 1 + mott(x, y));
      if (o.albedo) c = o.albedo(x, y, c, i);
      if (K[i] === 3) c = shade(o.rim, 0.95 + mott(x, y));
      else if (K[i] === 1) c = shade(primer, 0.95 + mott(x, y));
      else if (K[i] === 2) c = mix([86, 80, 74], [114, 76, 50], smooth(-0.2, 0.3, mott(x, y) * 5));
      if (R[i] > 0) c = mix(c, [116, 74, 46], R[i] * 0.5);
      const g = smooth(0.05, 0.55, dirt(x, y)) * gr;
      return g > 0 ? mix(c, dc, g) : c;
    }, o.k || 0.45, { cavity: 0.14, gloss: o.gloss || 0 });
  }

  // ------------------------------------------------------------------ tiled materials (P = 16, 64 px)
  // Aluminium sheet over the vessel insulation: two sheets a block, each lapped over the next at x 0 and 32 with a
  // row of self-tapping screws, oil-canned between the screws, faint rolling streaks; a stainless strap at the foot
  // with its crimp seal, dust on the strap's ledge, grey runs from the strap and orange ones from the steel screws,
  // a few white pits of aluminium corrosion.
  T.cladding = () => {
    const W = 64, r = rng(3011), H = field(W, W), I = idx(W), K = new Uint8Array(W * W), G = new Float32Array(W * W);
    const can = fbm(3012, W, W, [32, 16], [1.5, 0.5]), roll = vn2(3013, W, 1, 21), tone = fbm(3014, W, W, [16, 6], [0.05, 0.025]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, can(x, y) + roll(x, y) * 0.25);
    const seams = [[0, 3], [32, 8]];
    for (const [s] of seams) for (let y = 0; y < W; y++) {
      K[I(s - 1, y)] = 1; H.add(s - 1, y, -0.6);
      for (let i = 0; i < 4; i++) H.add(s + i, y, [1.3, 1.1, 0.8, 0.4][i]);
    }
    const screws = [];
    for (const [s, off] of seams) for (let k = 0; k < 6; k++) screws.push([s + 2, off + k * 10.6 + (r() - 0.5) * 1.2]);
    for (const [sx, sy] of screws) {
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        const d = Math.hypot(i, j); if (d > 2.4) continue;
        if (d > 2) continue; H.add(sx + i, sy + j, d < 1.3 ? 0.9 - d * 0.3 : 0.25); K[I(sx + i, sy + j)] = d < 1.3 ? 2 : 3;
      }
      if (r() < 0.5) run(W, sx, sy + 2.5, 6 + r() * 14, 0.6, r, (x, y, e) => { const i = I(x, y); G[i] = Math.max(G[i], e * 0.8 + 1); });
    }
    for (let y = 56; y < 60; y++) for (let x = 0; x < W; x++) { H.add(x, y, y === 56 || y === 59 ? 0.5 : 0.8); K[I(x, y)] = 4; }
    for (let y = 55; y < 61; y++) for (let x = 40; x < 47; x++) { H.add(x, y, 0.7 + (x === 43 ? -0.5 : 0)); K[I(x, y)] = 5; }
    for (let x = 0; x < W; x++) if (r() < 0.3) run(W, x, 60, 3 + r() * 10, 0.5, r, (xx, yy, e) => { const i = I(xx, yy); if (!G[i]) G[i] = e * 0.6; });
    const P = new Float32Array(W * W);
    // corrosion pits sit in three small clusters beside screws and the lap edge, where water stands; strap and seal stay clean
    for (const [px, py] of [[4, 14], [36, 30], [5, 40]]) for (let k = 0; k < 4; k++) {
      blob(W, px + (r() - 0.5) * 7, py + (r() - 0.5) * 7, 0.7 + r() * 0.5, r, (x, y, t) => { if (y < 52) P[I(x, y)] = Math.max(P[I(x, y)], 0.1 + t * 0.14); });
    }
    const dust = vn2(3015, W, 4, 2);
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = shade(x >= 32 ? [156, 160, 163] : [160, 163, 164], 1 + tone(x, y));
      if (K[i] === 1) c = [96, 98, 100];
      else if (K[i] === 2) c = [150, 150, 146];
      else if (K[i] === 3) c = [104, 106, 106];
      else if (K[i] === 4) c = shade([178, 182, 184], 1 + roll(x * 3, y) * 0.1);
      else if (K[i] === 5) c = [168, 170, 170];
      if (y >= 53 && y < 56) c = mix(c, [118, 110, 96], (y - 52) / 4 * (0.4 + dust(x, y) * 0.8));
      if (K[i] === 4 && y === 56) c = mix(c, [120, 112, 98], 0.35);
      if (G[i] >= 1) c = mix(c, [148, 96, 58], (G[i] - 1) * 0.6);
      else if (G[i] > 0) c = mix(c, [112, 112, 108], G[i] * 0.35);
      if (P[i] > 0) c = mix(c, [204, 206, 200], P[i]);
      return c;
    }, 0.5, { cavity: 0.16 });
  };

  // Reinforced concrete of the reactor cavity, cast against plank formwork: six boards a block, each its own depth and
  // tone and its own grain printed in the skin, a thin fin of grout where two boards met, blowholes under the boards,
  // four cone tie holes plugged with mortar, one rust stain and one lime streak running from them.
  T.concrete = () => {
    const W = 64, r = rng(3111), H = field(W, W), I = idx(W), K = new Uint8Array(W * W), S = new Float32Array(W * W);
    const boards = [11, 10, 11, 11, 10, 11], top = [];
    let acc = 0; for (const b of boards) { top.push(acc); acc += b; }
    const board = (y) => { let k = 0; for (let i = 0; i < boards.length; i++) if (y >= top[i]) k = i; return k; };
    const depth = boards.map(() => (r() - 0.5) * 0.6), btone = boards.map(() => 0.95 + r() * 0.08), bph = boards.map(() => r() * 40);
    const warp = fbm(3112, W, W, [32, 12], [1, 0.4]), skin = fbm(3113, W, W, [8, 3], [0.3, 0.18]), mott = fbm(3114, W, W, [32, 12, 5], [0.1, 0.06, 0.03]);
    const sand = fbm(3115, W, W, [2, 1], [1, 0.7]);
    // grout fins differ per joint (height) and are broken over a part of their length; the board grain is a stretched streak
    const finH = boards.map(() => 0.15 + r() * 0.25), finMask = vn2(3116, W, 12, 2), grain = vn2(3117, W, 16, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const b = board(y), ly = y - top[b];
      let h = depth[b] + skin(x, y) + grain(x, y) * 0.12 + warp(x, y) * 0.04;
      if (ly === 0 && finMask(x, y) > -0.12 + (b % 3) * 0.04) { h += finH[b]; K[I(x, y)] = 1; }
      H.set(x, y, h);
    }
    for (let k = 0; k < 24; k++) {
      const b = Math.floor(r() * boards.length), cx = r() * W, cy = top[b] + boards[b] * (r() < 0.62 ? r() * 0.5 : 0.5 + r() * 0.5), rad = 0.5 + r() * 0.8;
      blob(W, cx, cy, rad, r, (x, y, t) => { H.add(x, y, -1.1 * (0.3 + t)); if (t > 0.3) K[I(x, y)] = 2; });
    }
    // tie holes plugged flush with smoother, slightly bluer mortar, dark only in a 1 px rim
    const ties = [[14, 15], [46, 15], [14, 47], [46, 47]];
    ties.forEach(([tx, ty], n) => {
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        const d = Math.hypot(i + 0.5, j + 0.5); if (d > 2.2) continue;
        H.add(tx + i, ty + j, -0.35); K[I(tx + i, ty + j)] = d > 1.2 ? 4 : 3;
      }
      if (n === 1) run(W, tx, ty + 3, 22, 1.2, r, (x, y, e) => { const i = I(x, y); S[i] = Math.max(S[i], e); });
      if (n === 2) run(W, tx, ty + 3, 16, 1.6, r, (x, y, e) => { const i = I(x, y); S[i] = Math.min(S[i], -e); });
    });
    return bake(H, (x, y) => {
      const i = I(x, y), b = board(y);
      let c = shade([134, 132, 124], btone[b] + mott(x, y) + smooth(0.25, 0.6, sand(x, y)) * 0.05 - smooth(0.25, 0.6, -sand(x, y)) * 0.05);
      if (K[i] === 1) c = shade(c, 1.04);
      else if (K[i] === 2) c = shade(c, 0.88);
      else if (K[i] === 3) c = shade([140, 140, 136], 1 + mott(x, y) * 0.3);
      else if (K[i] === 4) c = shade([98, 98, 94], 1 + mott(x, y) * 0.3);
      if (S[i] > 0) c = mix(c, [132, 88, 54], S[i] * 0.5);
      else if (S[i] < 0) c = mix(c, [196, 194, 186], -S[i] * 0.55);
      return c;
    }, 0.5, { cavity: 0.18 });
  };

  // Structural steel of the hall in its grey-green enamel: the mill-scale ripple of the rolled plate shows through,
  // chips through to the red-lead primer, the deeper ones bleeding rust down the face, dust in the hollows.
  T.steel_green = () => enamelSteel(64, 3211, [80, 94, 86], { chips: 5, chipR: [0.8, 2], bare: 0.5, runs: 0.4, runLen: 14, grime: 0.26, rim: [170, 84, 52] });
  // The lighter grey-green of the rotating plugs, which people walk on: clean paint, black rubber scuffs of boots, bright
  // arcs scratched by grit when the plugs turned, only a few small chips.
  T.steel_light = () => {
    const W = 64, S = new Uint8Array(W * W), I = idx(W), r = rng(3221);
    for (let n = 0; n < 8; n++) {
      const cx = r() * W, cy = r() * W, a = r() * Math.PI, len = 4 + r() * 9, bend = (r() - 0.5) * 0.25;
      for (let t = 0; t < len; t++) {
        const x = cx + Math.cos(a + bend * t) * t, y = cy + Math.sin(a + bend * t) * t, w = 1.2 * Math.sin(Math.PI * (t + 0.5) / len);
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (Math.hypot(i, j) <= w) S[I(x + i, y + j)] = 1;
      }
    }
    for (let n = 0; n < 6; n++) {
      const R = 70 + r() * 60, cx = r() * W, cy = r() * W + R, a0 = -Math.PI / 2 + (r() - 0.5) * 0.6, len = (10 + r() * 22) / R;
      for (let a = a0; a < a0 + len; a += 0.5 / R) S[I(cx + Math.cos(a) * R, cy + Math.sin(a) * R)] = 2;
    }
    return enamelSteel(W, 3222, [124, 132, 124], {
      chips: 4, chipR: [1, 1.8], bare: 0.2, runs: 0, grime: 0.1, wave: 0.7, primer: [128, 130, 126],
      albedo: (x, y, c, i) => (S[i] === 1 ? mix(c, [70, 70, 68], 0.22) : S[i] === 2 ? mix(c, [170, 174, 170], 0.35) : c),
    });
  };
  // Pipe enamel to GOST 14202, put on with a brush along the pipe: brown for the sodium lines (flammable liquid). Faint brush
  // ridges along y, matt heat-resistant silicone coat, browned darker in a band along the pipe where the trace heating ran hot.
  T.sodium_pipe = () => {
    const W = 64, brush = vn2(3232, W, 2, 10), brush2 = vn2(3233, W, 4, 21), heat = vn2(3234, W, 10, 64);
    return enamelSteel(W, 3235, [114, 74, 46], {
      chips: 4, chipR: [1.2, 2.2], bare: 0.6, runs: 0.5, runLen: 14, grime: 0.16, primer: [92, 86, 78], k: 0.3, gloss: 0,
      height: (H) => { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, brush(x, y) * 0.1 + brush2(x, y) * 0.05); },
      albedo: (x, y, c) => shade(c, 1 - smooth(-0.1, 0.4, heat(x, y)) * 0.2),
    });
  };
  // Argon cover-gas line, yellow (gases): the same enamel gone chalky under a film of hall dust, and flaking off in a few
  // curled flakes down to the grey primer; each flake has a lifted rim that catches the light.
  T.argon_pipe = () => {
    const W = 64, brush = vn2(3242, W, 1.6, 26), film = fbm(3243, W, W, [24, 8], [1, 0.5]);
    return enamelSteel(W, 3241, [196, 162, 50], {
      chips: 4, chipR: [1.6, 3.4], bare: 0.25, runs: 0.6, runLen: 12, grime: 0.12, primer: [118, 116, 108], dirt: [150, 140, 116], lift: 0.3,
      height: (H) => { for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, brush(x, y) * 0.12); },
      albedo: (x, y, c) => mix(c, [176, 164, 132], smooth(-0.2, 0.5, film(x, y)) * 0.35),
    });
  };
  // Safety yellow of the handrails, ladders and refuelling machine, sprayed: where hands hold along the rail the paint is
  // polished in two or three short streaks through chalky yellow to grey primer, steel on the centre line.
  T.yellow = () => {
    const W = 64, r = rng(3251), S = new Float32Array(W * W), I = idx(W);
    for (const [sx, sy] of [[8, 14], [38, 30], [20, 52]]) {
      const L = 6 + Math.floor(r() * 7), w = 1.2 + r();
      for (let u = 0; u < L; u++) for (let v = -2; v <= 2; v++) {
        const e = Math.max(0, (1 - Math.abs(v) / (w + 0.6))) * Math.sin(Math.PI * (u + 0.5) / L);
        if (e > 0) { const i = I(sx + u, sy + v); S[i] = Math.max(S[i], e * 0.8); }
      }
    }
    const scuff = []; for (let n = 0; n < 4; n++) scuff.push([r() * W, r() * W, r() * Math.PI, 3 + r() * 5]);
    return enamelSteel(W, 3252, [210, 172, 44], {
      chips: 6, chipR: [1.2, 2.2], bare: 0.5, runs: 0.4, runLen: 10, grime: 0.14, wave: 0.35, primer: [112, 110, 104],
      height: (H) => { for (let i = 0; i < W * W; i++) if (S[i] > 0.25) H.a[i] -= 0.25; },
      albedo: (x, y, c, i) => {
        const s = S[i];
        if (s > 0.55) c = mix([126, 124, 118], [150, 150, 148], (s - 0.55) * 2);
        else if (s > 0.25) c = mix(c, [112, 110, 104], (s - 0.25) * 2.5);
        else if (s > 0) c = mix(c, [120, 100, 50], 0.35 * Math.min(1, s * 4));
        for (const [sx, sy, a, L] of scuff) {
          const dx = wrap(x - sx + 32, W) - 32, dy = wrap(y - sy + 32, W) - 32, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
          if (u > 0 && u < L && Math.abs(v) < 0.8) c = mix(c, [48, 46, 44], 0.45 * Math.sin(Math.PI * u / L));
        }
        return c;
      },
    });
  };
  // CRDM drive housings in light grey enamel, wiped often: the section flange round the housing with its ring of bolts
  // and a dark gap, oil weeping from the flange joint and running down under some bolts, a groove at the top joint.
  T.drive = () => {
    const W = 64, r = rng(3311), O = new Float32Array(W * W), I = idx(W), bolts = [];
    for (let x = 3; x < W; x += 8) bolts.push(x + (r() - 0.5) * 0.6);
    for (const bx of bolts) if (r() < 0.45) run(W, bx, 37, 6 + r() * 14, 0.7 + r() * 0.5, r, (x, y, e) => { const i = I(x, y); O[i] = Math.max(O[i], e); });
    for (let x = 0; x < W; x++) if (r() < 0.05) run(W, x, 36, 2 + r() * 9, 0.5, r, (xx, y, e) => { const i = I(xx, y); O[i] = Math.max(O[i], e * 0.6); });
    const inFlange = (y) => y >= 30 && y <= 36;
    return enamelSteel(W, 3312, [170, 172, 168], {
      chips: 2, chipR: [1, 1.6], bare: 0, runs: 0, grime: 0.08, primer: [132, 134, 130], wave: 0.4, peel: 0.6, gloss: 0.2,
      height: (H) => {
        for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
          let h = 0;
          if (y <= 1) h -= 2;
          if (inFlange(y)) h += y === 33 ? -0.6 : 1.1;
          H.add(x, y, h);
        }
        for (const bx of bolts) for (const by of [31.5, 35]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) {
          const d = Math.hypot(i + 0.5 - (bx % 1), j + 0.5 - (by % 1)); if (d < 1.5) H.add(Math.floor(bx) + i, Math.floor(by) + j, 0.9 - d * 0.3);
        }
      },
      albedo: (x, y, col, i) => {
        let k = col;
        if (y <= 1 || y === 33) k = [88, 90, 88];
        else if (inFlange(y)) k = shade(col, 0.96);
        if (O[i] > 0) k = mix(k, [92, 80, 58], O[i] * 0.55);
        return k;
      },
    });
  };
  // Diagonal yellow and black banding for moving handling gear, painted over masking tape: the edge is a taped line
  // (anti-aliased over a pixel) with paint creeping under the tape in three short places, the black rubbed through
  // only on the high spots of the plate next to the edge, chips to grey steel.
  T.hazard = () => {
    const W = 64, r = rng(3412), creepAt = [r() * W, r() * W, r() * W], top = { v: 1e9 };
    const creep = (x) => { let m = 0; for (const c of creepAt) m = Math.max(m, Math.max(0, 1 - Math.abs(wrap(x - c + 32, W) - 32) / 3)); return m; };
    const Hr = { H: null };
    return enamelSteel(W, 3411, [212, 174, 40], {
      chips: 7, chipR: [1.2, 2.4], bare: 0.6, runs: 0.6, runLen: 12, grime: 0.18, primer: [104, 100, 94],
      height: (H) => { Hr.H = H; const v = Array.from(H.a).sort((p, q) => p - q); top.v = v[Math.floor(v.length * 0.9)]; },
      albedo: (x, y, c, i) => {
        const q = (x + y + creep(x) * 1.6) / 16, b = Math.floor(q), f = q - b, dist = Math.min(f, 1 - f) * 16, own = Math.min(1, 0.5 + dist);
        let black = wrap(b, 2) === 1 ? own : 1 - own;
        if (black <= 0) return c;
        const k = shade([34, 34, 32], c[0] / 212);
        if (dist < 2 && Hr.H.a[i] >= top.v) black *= 0.65;
        return mix(c, k, black);
      },
    });
  };

  // ------------------------------------------------------------------ radial caps (16-fold symmetric)
  // Polar helpers for an N px cap: d = 0 at the centre and 1 at the rim, a in radians, s = place in a 22.5 degree sector.
  const polar = (N, x, y) => { const c = N / 2, dx = x + 0.5 - c, dy = y + 0.5 - c; return { d: Math.hypot(dx, dy) / c, a: Math.atan2(dy, dx) }; };
  // A ring of n bolts at radius R px (n a multiple of 16), the head turned with the ring: fn(x, y, kind, k) per pixel,
  // kind 1 washer, 2 head, 3 the socket of a cap screw (sock = true) or the hex flats edge.
  function boltRing(N, n, R, head, washer, sock, fn) {
    const c = N / 2;
    for (let k = 0; k < n; k++) {
      const a = (k + 0.5) / n * 2 * Math.PI, bx = c + R * Math.cos(a), by = c + R * Math.sin(a), m = Math.ceil(washer) + 1;
      for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) {
        const px = Math.floor(bx) + i, py = Math.floor(by) + j, dx = px + 0.5 - bx, dy = py + 0.5 - by, d = Math.hypot(dx, dy);
        if (d > washer) continue;
        let hex = 0; for (let s = 0; s < 3; s++) hex = Math.max(hex, Math.abs(dx * Math.cos(a + s * Math.PI / 3) + dy * Math.sin(a + s * Math.PI / 3)));
        if (sock) fn(px, py, d < head * 0.45 ? 3 : d < head ? 2 : 1, k, d);
        else fn(px, py, hex < head ? 2 : 1, k, d);
      }
    }
  }

  // Upper fixed shield from above (192 px over 46.8 units): sixteen deck plates in the annulus welded along the radii,
  // the seal gap round the large plug, 48 hex bolts with washers, each with a rust ring where the paint cracked round
  // it, a hazard ring at the edge in 64 slanted segments. Paint worn pale in the walkway round the plugs.
  T.roof = () => {
    const N = 192, c = N / 2, H = field(N, N), I = idx(N), K = new Uint8Array(N * N), B = new Float32Array(N * N);
    const peel = fbm(3511, N, N, [4, 2], [0.04, 0.02]), mott = fbm(3512, N, N, [48, 16], [0.06, 0.03]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const { d, a } = polar(N, x, y), sa = wrap(a / (2 * Math.PI) * 16 * 1000, 1000) / 1000, off = Math.min(sa, 1 - sa) * (2 * Math.PI / 16) * d * c;
      let h = peel(x, y), k = 0;
      if (d > 0.58 && d < 0.94 && off < 1.7) { h += (1.7 - off) * 0.8 + Math.sin(d * c * 2.4) * 0.22; k = 6; }
      if (Math.abs(d - 0.57) * c < 1.4) { h -= 1.2; k = 1; }
      if (d > 0.93 && d <= 1.0) k = wrap(Math.floor(a / (2 * Math.PI) * 64 + (d - 0.93) * c * 0.11), 2) ? 3 : 2;
      if (Math.abs(d - 0.93) * c < 0.8) h -= 0.6;
      H.set(x, y, h); K[I(x, y)] = k;
    }
    boltRing(N, 48, 85, 1.9, 3.2, false, (x, y, kind, k, d) => {
      H.add(x, y, kind === 2 ? 1.6 : 0.55); K[I(x, y)] = kind === 2 ? 4 : 5; if (kind === 1 && d > 2.4) B[I(x, y)] = k % 3 === 0 ? 0.8 : k % 3 === 1 ? 0.35 : 0.1;
    });
    return bake(H, (x, y) => {
      const i = I(x, y), { d } = polar(N, x, y), walk = smooth(0.6, 0.66, d) * (1 - smooth(0.76, 0.84, d));
      let col = shade([78, 92, 84], 1 + mott(x, y) + walk * 0.09);
      if (K[i] === 6) col = shade(col, 0.94);
      else if (K[i] === 1) col = [44, 48, 46];
      else if (K[i] === 2) col = shade([204, 168, 44], 1 + mott(x, y));
      else if (K[i] === 3) col = mix([34, 34, 32], [150, 130, 60], walk * 0.2 + smooth(0.02, 0.08, mott(x, y)) * 0.25);
      else if (K[i] === 4) col = mix(col, [112, 114, 108], 0.35);
      else if (K[i] === 5) col = mix(col, [104, 106, 100], 0.25);
      if (B[i] > 0) col = mix(col, [118, 66, 34], B[i] * 0.6);
      if (d > 0.88 && d < 0.93) col = mix(col, [70, 66, 56], smooth(0.88, 0.92, d) * 0.25);
      return col;
    }, 0.25, { cavity: 0.16 });
  };
  // Large rotating plug (128 px over 26 units): the hydraulic-seal gap at the rim and the bright machined seal ring
  // inside it with its lathe lines and a film of oil, 32 cap screws sunk in counterbores, paint scuffed in a ring.
  T.plug_large = () => {
    const N = 128, c = N / 2, H = field(N, N), I = idx(N), K = new Uint8Array(N * N);
    const peel = fbm(3611, N, N, [4, 2], [0.04, 0.02]), mott = fbm(3612, N, N, [32, 12], [0.06, 0.03]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const { d } = polar(N, x, y);
      let h = peel(x, y), k = 0;
      if (d > 0.94) { h = -0.6; k = 1; } else if (d > 0.895) { h = 0.5 + Math.sin(d * c * 5) * 0.12; k = 2; }
      if (Math.abs(d - 0.6) * c < 0.8) { h -= 0.9; k = 6; }
      H.set(x, y, h); K[I(x, y)] = k;
    }
    // 32 identical cap screws in counterbores, centred on pixel centres: a dark ring, a mid-grey head with one highlight
    // pixel at the top left, a 2x2 socket
    const CB = new Float32Array(N * N), CH = new Float32Array(N * N), CS = new Float32Array(N * N), HL = new Uint8Array(N * N);
    for (let k = 0; k < 32; k++) {
      const a = (k + 0.5) / 32 * 2 * Math.PI, bx = Math.floor(c + 52 * Math.cos(a)) + 0.5, by = Math.floor(c + 52 * Math.sin(a)) + 0.5;
      for (let j = -4; j <= 3; j++) for (let i = -4; i <= 3; i++) {
        const px = Math.floor(bx) + i, py = Math.floor(by) + j, ii = I(px, py);
        const ring = cover(px, py, (u, v) => Math.hypot(u - bx, v - by) < 2.7), head = cover(px, py, (u, v) => Math.hypot(u - bx, v - by) < 1.9);
        const sock = cover(px, py, (u, v) => Math.abs(u - bx) < 1 && Math.abs(v - by) < 1);
        CB[ii] = Math.max(CB[ii], ring); CH[ii] = Math.max(CH[ii], head); CS[ii] = Math.max(CS[ii], sock);
        if (i === -1 && j === -1) HL[ii] = 1;
        H.add(px, py, -1.0 * ring * (1 - head) - 0.5 * head - 1.0 * sock);
      }
    }
    return bake(H, (x, y) => {
      const i = I(x, y), { d } = polar(N, x, y), scuff = smooth(0.66, 0.72, d) * (1 - smooth(0.78, 0.84, d));
      let col = shade([124, 132, 124], 1 + mott(x, y) - scuff * 0.06);
      if (K[i] === 1) col = [96, 102, 98];
      else if (K[i] === 2) col = shade([150, 152, 150], 1 + Math.sin(d * c * 9) * 0.05 + (d > 0.92 ? -0.12 : 0));
      else if (K[i] === 6) col = shade(col, 0.8);
      if (CB[i] > 0) col = mix(col, [34, 36, 36], CB[i]);
      if (CH[i] > 0) col = mix(col, HL[i] ? [150, 152, 150] : [96, 98, 96], CH[i]);
      if (CS[i] > 0) col = mix(col, [30, 32, 32], CS[i]);
      return col;
    }, 0.25, { cavity: 0.16, gloss: 0.15 });
  };
  // Small rotating plug (64 px over 14 units): seal gap at the rim, the seal groove under the ring of drives, 16 cap
  // screws, the central boss with its bore.
  T.plug_small = () => {
    const N = 64, c = N / 2, H = field(N, N), I = idx(N), K = new Uint8Array(N * N), mott = fbm(3712, N, N, [16, 6], [0.06, 0.03]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const { d } = polar(N, x, y);
      let h = 0, k = 0;
      if (d > 0.92) { h = -0.6; k = 1; } else if (d > 0.88) { h = 0.4; k = 2; }
      if (Math.abs(d - 0.57) < 0.05) { h -= 1.2; k = 3; }
      if (d < 0.22) { h += 1.2; k = 4; }
      if (d < 0.12) { h -= 2.8; k = 5; }
      H.set(x, y, h); K[I(x, y)] = k;
    }
    boltRing(N, 16, 25, 1.4, 2.1, true, (x, y, kind) => { H.add(x, y, kind === 1 ? -1.2 : kind === 2 ? -0.4 : -1.2); K[I(x, y)] = 5 + kind; });
    return bake(H, (x, y) => {
      const i = I(x, y), { d } = polar(N, x, y);
      let col = shade([134, 142, 134], 1 + mott(x, y));
      if (K[i] === 1) col = [104, 110, 104];
      else if (K[i] === 2) col = [156, 158, 156];
      else if (K[i] === 3) col = shade(col, 0.78);
      else if (K[i] === 4) col = shade([150, 154, 150], 1 + Math.sin(d * c * 7) * 0.04);
      else if (K[i] === 5 || K[i] === 6 || K[i] === 8) col = [36, 38, 38];
      else if (K[i] === 7) col = [96, 98, 96];
      return col;
    }, 0.25, { cavity: 0.16 });
  };
  // Intermediate heat exchanger head from above (32 px over 5.6 units): the cover inside a raised flange rim, sixteen
  // nuts on studs, the lifting plug in the middle.
  T.ihx_top = () => {
    const N = 32, c = N / 2, H = field(N, N), I = idx(N), K = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const { d } = polar(N, x, y);
      let h = (1 - d) * 0.8, k = 0;
      if (d > 0.68) { h = 1.2; k = 1; }
      if (d > 0.96) { h = 0.2; k = 2; }
      H.set(x, y, h); K[I(x, y)] = k;
    }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const cv = cover(x, y, (u, v) => Math.hypot(u - c, v - c) < 3.5); if (cv > 0) H.add(x, y, 0.8 * cv);
    }
    // sixteen nuts, each a 2x2 block in the flange green with a lit top-left pixel and a shadow pixel bottom-right
    const nut = new Uint8Array(N * N);
    for (let k = 0; k < 16; k++) {
      const x0 = Math.round(c + 13 * Math.cos(k * Math.PI / 8)) - 1, y0 = Math.round(c + 13 * Math.sin(k * Math.PI / 8)) - 1;
      for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { H.add(x0 + i, y0 + j, 0.6); nut[I(x0 + i, y0 + j)] = i === 0 && j === 0 ? 2 : i === 1 && j === 1 ? 3 : 1; }
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      if (nut[i] === 2) return [150, 156, 148];
      if (nut[i] === 3) return [60, 70, 64];
      if (nut[i] === 1) return [104, 118, 110];
      const boss = cover(x, y, (u, v) => Math.hypot(u - c, v - c) < 3.5), ring = cover(x, y, (u, v) => Math.hypot(u - c, v - c) < 2.5);
      const base = K[i] === 1 ? [104, 118, 110] : K[i] === 2 ? [64, 74, 68] : [88, 102, 94];
      return boss > 0 ? mix(base, mix([60, 72, 66], [96, 110, 102], ring), boss) : base;
    }, 0.25, { cavity: 0.08 });
  };

  // ------------------------------------------------------------------ atlas of one-off parts
  // 128 px painted at twice the old 64 px layout (size stays 64 in A, so every UV keeps its place).
  const A = {
    nameplate: [0, 0, 32, 16], trefoil: [32, 0, 16, 16], detector: [48, 0, 16, 16], lamp_green: [0, 16, 4, 4],
    lamp_amber: [4, 16, 4, 4], tag: [8, 16, 12, 6],
  };
  T.fittings = () => {
    const N = 128, H = field(N, N), I = idx(N), col = new Array(N * N).fill(null), emit = new Array(N * N).fill(null), r = rng(3911);
    const set = (x, y, h, c) => { H.set(x, y, h); col[I(x, y)] = c; };
    const fine = fbm(3912, N, N, [6, 2], [0.2, 0.12]);
    // Maker's plate on the cladding: etched aluminium with the field filled black, the letters and the border left
    // bright, four rivets, a scuff across the corner.
    for (let y = 0; y < 32; y++) for (let x = 0; x < 64; x++) {
      const rim = x < 2 || y < 2 || x > 61 || y > 29;
      set(x, y, rim ? 0.8 : 0, rim ? [176, 180, 184] : [40, 42, 46]);
    }
    const lines = [['БН-600', 5], ['РЕАКТОР', 11], ['ЗАВ 0417', 17], ['ОКБМ 1980', 23]];
    for (const [s, y] of lines) letters(s, 6, y, (x, yy) => set(x, yy, 0.8, [190, 194, 198]));
    for (const [x, y] of [[4, 4], [59, 4], [4, 27], [59, 27]]) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) set(x + i, y + j, 1.6 - Math.hypot(i, j) * 0.5, [150, 152, 156]);
    for (let t = 0; t < 14; t++) { const x = 44 + t, y = 22 + Math.round(t * 0.45); if (col[I(x, y)][0] < 100) col[I(x, y)] = [96, 98, 102]; }
    // Radiation sign (GOST 17925) on enamelled steel: black trefoil on yellow, black border, chipped corners with rust.
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const inside = (px, py) => {
        const dx = px - 16, dy = py - 16, d = Math.hypot(dx, dy), a = (Math.atan2(dy, dx) * 180 / Math.PI + 450) % 120;
        return d < 3 || (d > 4.6 && d < 12.8 && a > 30 && a < 90) || px < 1.5 || py < 1.5 || px > 30.5 || py > 30.5;
      };
      const k = cover(x, y, inside);
      set(64 + x, y, 0.3, mix(shade([224, 186, 34], 1 + fine(x, y)), [30, 30, 28], k));
    }
    for (const [x, y, a] of [[64, 31, 1], [95, 0, 0], [64, 0, 1]]) blob(N, x + (a ? 1 : -1), y + (y ? -1 : 1), 1.6, r, (px, py, t) => { if (px < 64 || px > 95 || py > 31) return; H.add(px, py, -0.4); col[I(px, py)] = t > 0.4 ? [110, 72, 44] : [128, 124, 116]; });
    // Ionisation chamber housing face: cast aluminium box painted grey, a raised rim, the cable gland on top under the
    // conduit, two lamp sockets, the white label with its type.
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const rim = x < 2 || y < 2 || x > 29 || y > 29;
      set(96 + x, y, (rim ? 1 : 0) + fine(x, y) * 1.5, shade([110, 116, 112], 1 + fine(x * 3, y * 3) * 0.4));
    }
    for (let y = 0; y < 4; y++) for (let x = 13; x < 19; x++) set(96 + x, y, 1.4 - Math.abs(x - 15.5) * 0.2, [58, 60, 62]);
    for (const sx of [4, 22]) for (let y = 4; y < 10; y++) for (let x = sx; x < sx + 6; x++) {
      const d = Math.hypot(x + 0.5 - sx - 3, y + 0.5 - 7);
      if (d < 3) set(96 + x, y, d > 2.2 ? 1 : -0.6, d > 2.2 ? [150, 152, 150] : [26, 26, 28]);
    }
    for (let y = 18; y < 26; y++) for (let x = 8; x < 24; x++) set(96 + x, y, 0.3, y === 18 || y === 25 || x === 8 || x === 23 ? [158, 158, 152] : [230, 230, 224]);
    letters('КНК', 10, 20, (x, y) => { col[I(96 + x, y)] = [36, 36, 36]; });
    // Signal lamps: domed lenses, lit (the decal is a glow_ element), a hot core and a highlight at the top left.
    const lamp = (ox, hot, mid, rim) => {
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const d = Math.hypot(x + 0.5 - 4, y + 0.5 - 4) / 4, hl = Math.hypot(x + 0.5 - 2.6, y + 0.5 - 2.6);
        let c = d < 0.5 ? mix(hot, mid, d * 2) : mix(mid, rim, Math.min(1, (d - 0.5) * 2));
        if (hl < 1.1) c = mix(c, [255, 255, 245], 0.6);
        set(ox + x, 32 + y, 0, c); emit[I(ox + x, 32 + y)] = c;
      }
    };
    lamp(0, [220, 255, 200], [110, 230, 120], [36, 150, 60]);
    lamp(8, [255, 246, 190], [255, 200, 90], [200, 120, 26]);
    // Valve tag: stamped white plate on wire, a black border and number.
    for (let y = 32; y < 44; y++) for (let x = 16; x < 40; x++) {
      const rim = y === 32 || y === 43 || x === 16 || x === 39;
      set(x, y, rim ? 0.4 : 0.2, rim ? [146, 146, 142] : shade([232, 232, 226], 1 + fine(x, y)));
    }
    letters('Т-214', 18, 35, (x, y) => { H.add(x, y, -0.4); col[I(x, y)] = [34, 34, 34]; });
    const unused = col.map((c) => !c);
    for (let i = 0; i < N * N; i++) if (unused[i]) col[i] = [70, 70, 70];
    const im = bake(H, (x, y) => col[I(x, y)], 0.5, { cavity: 0.12, emit: (x, y) => emit[I(x, y)] });
    for (let i = 0; i < N * N; i++) if (unused[i]) im.d[i * 4 + 3] = 0;
    return im;
  };

  const MAT = {
    clad: { tex: 'sfr_reactor/cladding', P: 16 }, conc: { tex: 'sfr_reactor/concrete', P: 16 },
    gv: { tex: 'sfr_reactor/steel_green', P: 16 }, gl: { tex: 'sfr_reactor/steel_light', P: 16 },
    na: { tex: 'sfr_reactor/sodium_pipe', P: 16 }, ar: { tex: 'sfr_reactor/argon_pipe', P: 16 },
    yel: { tex: 'sfr_reactor/yellow', P: 16 }, drive: { tex: 'sfr_reactor/drive', P: 16 }, haz: { tex: 'sfr_reactor/hazard', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { fit: { tex: 'sfr_reactor/fittings', size: 64, rects: A } }),
    { particle: 'sfr_reactor/cladding' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const C = [8, 8], RV = 22;

  // ------------------------------------------------------------------ pool segment
  function pool() {
    const m = mk();
    m.box('plinth', [-16, -16, -16], [32, -12, 32], 'conc', { hide: ['down'] });
    m.prismY('skirt', C, 19, -12, -8, 'gv');
    m.prismY('guard', C, 22.5, -8, -4, 'gv', { ends: ['up'] });
    for (const [a, b] of [[-4, 0], [0, 16], [16, 28]]) m.prismY(`vessel_${a}`, C, RV, a, b, 'clad');
    for (const y of [6, 21]) m.prismY(`band_${y}`, C, RV + 0.4, y, y + 1, 'st', { ends: ['up', 'down'] });
    m.prismY('flange', C, 23.4, 28, 32, 'gv', { ends: ['down'] });

    // service deck on the north side, with handrails and a ladder from the plinth
    m.box('deck', [-10, 12, -16], [26, 13, -11], 'chequer', {});
    m.box('deck_beam', [-10, 11, -16], [26, 12, -15], 'gv', { hide: ['up'] });
    for (const x of [-10, 0, 10, 20, 25.4]) m.box(`post_${x}`, [x, 13, -16], [x + 0.6, 19, -15.4], 'yel', { split: '' });
    for (const x of [-10, 25.4]) m.box(`post_back_${x}`, [x, 13, -11.6], [x + 0.6, 19, -11], 'yel', { split: '' });
    m.box('rail_top', [-10, 18.4, -16], [26, 19, -15.4], 'yel', { split: 'x' });
    m.box('rail_mid', [-10, 15.7, -16], [26, 16.2, -15.4], 'yel', { split: 'x' });
    for (const x of [-10, 25.4]) m.box(`rail_side_${x}`, [x, 18.4, -15.4], [x + 0.6, 19, -11.6], 'yel', { split: '' });
    m.box('toe_board', [-10, 13, -16], [26, 13.8, -15.8], 'yel', { split: 'x' });
    for (const x of [27, 29.4]) m.box(`ladder_stile_${x}`, [x, -12, -15], [x + 0.6, 19, -14.4], 'yel', { split: 'y' });
    for (let y = -10; y <= 12; y += 2) m.box(`ladder_rung_${y}`, [27.6, y, -14.9], [29.4, y + 0.4, -14.5], 'st', { split: '' });
    m.box('ladder_brace', [27, 12, -14.4], [30, 12.6, -11], 'yel', { split: '' });

    // plates on the vessel: maker's plate above the deck, radiation sign under it
    m.decal('nameplate', [4, 20, -14.4], [12, 24, -14.1], 'st', 'north', 'nameplate', { hide: ['south'] });
    m.decal('trefoil', [5, 0, -14.4], [11, 6, -14.1], 'st', 'north', 'trefoil', { hide: ['south'] });

    // ionisation chamber housings for the out-of-core flux channels, conduit up to the deck
    for (const x of [-6, 18]) {
      m.decal(`chamber_${x}`, [x, -6, -13.6], [x + 4, -1, -10], 'gl', 'north', 'detector');
      m.decal(`glow_lamp_ok_${x}`, [x + 0.5, -2.2, -13.8], [x + 1.25, -1.45, -13.6], 'st', 'north', 'lamp_green',
        { hide: ['south'] });
      m.decal(`glow_lamp_hv_${x}`, [x + 2.75, -2.2, -13.8], [x + 3.5, -1.45, -13.6], 'st', 'north', 'lamp_amber',
        { hide: ['south'] });
      m.box(`conduit_${x}`, [x + 1.6, -1, -12.6], [x + 2.4, 11, -11.8], 'st', { split: '' });
    }

    // auxiliary sodium lines (purification circuit) on the east side, with valves, into the vessel near the top
    for (const z of [2, 12]) {
      m.box(`na_riser_${z}`, [30.2, -12, z], [31.8, 26, z + 1.6], 'na', { split: 'y' });
      m.box(`na_stub_${z}`, [28.4, 24.4, z], [30.2, 26, z + 1.6], 'na', { split: '' });
      m.box(`na_valve_${z}`, [29.6, 7, z - 0.6], [32, 10.5, z + 2.2], 'gv', { split: '' });
      m.box(`na_bonnet_${z}`, [30.2, 10.5, z + 0.1], [31.8, 12, z + 1.5], 'st', { split: '' });
      m.decal(`na_tag_${z}`, [30.4, 14, z - 0.1], [32, 15.5, z + 1.7], 'na', 'east', 'tag', { hide: ['west'] });
    }
    // argon cover-gas line on the west side, into the top flange
    m.box('ar_riser', [-15.4, -12, 14], [-14.2, 31, 15.2], 'ar', { split: 'y' });
    m.box('ar_stub', [-14.2, 29.6, 14], [-12.6, 30.8, 15.2], 'ar', { split: '' });
    m.box('ar_valve', [-16, 18, 13.4], [-13.8, 20.5, 15.8], 'gv', { split: '' });
    m.decal('ar_tag', [-16, 22, 13.6], [-15.4, 23.5, 15.6], 'ar', 'west', 'tag', { hide: ['east'] });
    return m;
  }

  // ------------------------------------------------------------------ plug segment
  const SMALL = [10, 4];
  function plug() {
    const m = mk();
    m.prismY('roof', C, 23.4, -16, -12, 'gv', { cap: 'sfr_reactor/roof' });
    m.prismY('plug_large', C, 13, -12, -10, 'gl', { cap: 'sfr_reactor/plug_large' });
    m.prismY('plug_small', SMALL, 7, -10, -8.5, 'gl', { cap: 'sfr_reactor/plug_small' });

    // control rod drives: the centre one and a ring of six on the small plug, a seismic support plate
    const drives = [[0, 0]].concat([0, 60, 120, 180, 240, 300].map((a) => [4 * Math.cos(a * Math.PI / 180), 4 * Math.sin(a * Math.PI / 180)]));
    drives.forEach(([dx, dz], i) => {
      const x = SMALL[0] + dx, z = SMALL[1] + dz;
      m.box(`crdm_tube_${i}`, [x - 0.6, -8.5, z - 0.6], [x + 0.6, 10, z + 0.6], 'st', { split: 'y' });
      m.box(`crdm_flange_${i}`, [x - 1.1, -8.5, z - 1.1], [x + 1.1, -7.6, z + 1.1], 'gv', { split: '' });
      m.box(`crdm_drive_${i}`, [x - 1.25, 10, z - 1.25], [x + 1.25, 14.8, z + 1.25], 'drive', { split: '' });
      m.box(`crdm_cap_${i}`, [x - 0.8, 14.8, z - 0.8], [x + 0.8, 15.6, z + 0.8], 'st', { split: '' });
    });
    m.box('crdm_support', [SMALL[0] - 6, 5, SMALL[1] - 5.5], [SMALL[0] + 6, 5.8, SMALL[1] + 5.5], 'gv', { split: '' });
    for (const [sx, sz] of [[-6, -5.5], [5.2, -5.5], [-6, 4.7], [5.2, 4.7]]) {
      m.box(`crdm_leg_${sx}_${sz}`, [SMALL[0] + sx, -8.5, SMALL[1] + sz], [SMALL[0] + sx + 0.8, 5, SMALL[1] + sz + 0.8], 'gv', { split: 'y' });
    }

    // six intermediate heat exchanger heads round the large plug, secondary sodium in and out
    for (let k = 0; k < 6; k++) {
      const a = (30 + k * 60) * Math.PI / 180, x = C[0] + 18 * Math.cos(a), z = C[1] + 18 * Math.sin(a);
      m.prismY(`ihx_${k}`, [x, z], 2.8, -12, -6, 'gv', { cap: 'sfr_reactor/ihx_top', seed: k * 3 });
      for (const s of [-1, 1]) {
        const px = x + s * 1.1;
        m.box(`ihx_pipe_${k}_${s}`, [px - 0.8, -6, z - 0.8], [px + 0.8, 6, z + 0.8], 'clad', { split: 'y' });
        m.box(`ihx_band_${k}_${s}`, [px - 0.9, 3, z - 0.9], [px + 0.9, 4.2, z + 0.9], s < 0 ? 'na' : 'gl', { split: '' });
        m.box(`ihx_flange_${k}_${s}`, [px - 1, 6, z - 1], [px + 1, 6.6, z + 1], 'st', { split: '' });
      }
    }

    // refuelling mechanism on the large plug: yellow column, hazard band, gearbox head with its motor
    m.box('refuel_column', [0.5, -10, 10.5], [3.5, 8, 13.5], 'yel', { split: 'y' });
    m.box('refuel_band', [0.3, -3, 10.3], [3.7, -1, 13.7], 'haz', { split: '' });
    m.box('refuel_head', [-0.5, 8, 9.5], [4.5, 12, 14.5], 'yel', { split: '' });
    m.box('refuel_motor', [4.5, 9, 10.8], [7.2, 11.6, 13.2], 'gv', { split: '' });
    m.box('refuel_motor_cap', [7.2, 9.4, 11.2], [7.8, 11.2, 12.8], 'st', { split: '' });
    m.decal('refuel_tag', [0.8, 4, 10.2], [3.2, 5.5, 10.5], 'yel', 'north', 'tag', { hide: ['south'] });
    return m;
  }

  const BUILDS = {
    sfr_reactor: { model: pool },
    sfr_reactor_plug: { model: plug },
  };

  window.SFR = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'core', id, BUILDS[id].java),
    exportAll: (root) => PCART.exportAll(root, 'core', BUILDS),
    preview: (root) => PCART.realize(root, pool().merge(plug(), 0, 48, 0, 'plug_'), 'sfr_reactor_preview'),
  };
})();
