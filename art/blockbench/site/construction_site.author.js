// Construction site block (real-scale series, M5) and the design drawing item: a timber pallet on the ground, a
// drafting desk at the front with the drawing pinned on its sloped top, the site board with hazard stripes at the
// back on two posts, a red-and-white survey stake. 32 px per block. The script also paints the item icon of the
// design drawings (a blueprint sheet, rolled at the top). Load after pcart.js, then SITE.paint(repo);
// SITE.build(repo); /* wait */ SITE.save(repo).
(function () {
  // ------------------------------------------------------------ painters of the art restyle (4 px per model unit)
  // PCART.relief carries the height field and the lighting; the helpers below are the marks that machine paint and
  // sheet metal share: round dents, runs of oil and rust from a bolt or a chip, brush streaks, chipped enamel.
  const RL = (() => {
    const { rng } = PCART, { fbm, field, bake, shade } = PCART.relief;
    const wd = (d, n) => d - n * Math.round(d / n);
    function dab(F, cx, cy, rad, v) {
      const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
      for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
        const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
        if (q < 1) F.add(x, y, v * (1 - q * q));
      }
    }
    function smear(F, x, y, len, wid, v, r) {
      for (let t = 0; t < len; t += 0.7) {
        const w = wid * (1 - 0.4 * t / len);
        dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
        if (r() < 0.12) x += (r() - 0.5) * 1.4;
      }
    }
    const streaks = (r, w, h, g, sx) => { const n = PCART.vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); };
    // Paint knocked off in flakes: 2 inside (bare metal), 1 on the rim (primer), 0 on the paint.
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
    // Enamel over cast or rolled metal: the faint wave of the filler, orange peel, a few flakes knocked through the
    // primer with rust bleeding out of the bare metal and running down, oil weeping in dark runs, brush furrows when
    // o.brush. o: chips (count), oil (runs), rust (0..1), gloss, primer, sand (casting tooth amplitude).
    function enamel(W, seed, base, o = {}) {
      const s = W / 64, r = rng(seed), H = field(W, W), R = field(W, W), G = field(W, W);
      const wave = fbm(seed + 1, W, W, [W / 2, W / 4], [1, 0.5]), peel = fbm(seed + 2, W, W, [W / 8, W / 16], [1, 0.8]);
      const tint = fbm(seed + 3, W, W, [W / 4, W / 8, W / 16], [1, 0.6, 0.3]), brush = streaks(r, W, W, 2, 8), sand = fbm(seed + 4, W, W, [W / 2], [1]);
      const fl = [], nch = o.chips == null ? 4 : o.chips;
      for (let i = 0; i < nch; i++) {
        const sz = (0.9 + r() * r() * 1.8) * s, cx = r() * W, cy = r() * W;
        fl.push([cx, cy, sz]);
        if (o.rust !== 0) { dab(R, cx, cy, sz * 2.2, 0.5); smear(R, cx, cy + sz, (5 + r() * 9) * s, 0.6 + sz * 0.4, 0.9, r); }
      }
      for (let i = 0; i < (o.oil || 0); i++) smear(G, r() * W, r() * W, (10 + r() * 18) * s, (1 + r()) * s, 1.1, r);
      const chip = chips(W, fl, seed + 5), primer = o.primer || [122, 118, 110], bare = [106, 102, 98];
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const k = chip(x, y);
        H.set(x, y, wave(x, y) * 0.8 + peel(x, y) * 0.18 + (o.brush ? (brush(x, y) - 0.5) * 0.3 : 0) + sand(x, y) * (o.sand || 0) - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0));
      }
      return bake(H, (x, y) => {
        const k = chip(x, y);
        let c = k === 2 ? bare : k === 1 ? primer : shade(base, (1 + tint(x, y) * 0.1) * (1 + wave(x, y) * 0.04));
        const rust = Math.min(1, R.at(x, y));
        if (rust > 0.05) c = mix2(c, [116, 62, 36], rust * (k === 2 ? 0.6 : 0.4));
        const g = Math.min(1, G.at(x, y));
        if (g > 0.05) c = mix2(shade(c, 1 - 0.18 * g), [60, 50, 34], 0.15 * g);
        return c;
      }, 0.8, { gloss: o.gloss == null ? 0.2 : o.gloss, cavity: 0.12 });
    }
    const mix2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    return { wd, dab, smear, streaks, chips, enamel, mix2 };
  })();
  const path = require('path');
  const { img, put, rect, grain, writePng, ASSETS, rng } = PCART;
  const BLUE = [38, 78, 150], LINE = [214, 228, 246], DIM = [120, 156, 206];

  // Blueprint sheet: blue paper, a faint grid, a vessel in elevation with a nozzle and a dimension line, title block.
  function blueprint(n) {
    const im = img(n, n), k = n / 32;
    grain(im, BLUE, 11, 4, 3, 8);
    for (let i = 0; i < n; i += 4 * k) for (let j = 0; j < n; j++) { put(im, i, j, DIM); put(im, j, i, DIM); }
    const L = (x0, y0, x1, y1) => {
      const s = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * k;
      for (let t = 0; t <= s; t++) put(im, Math.round((x0 + (x1 - x0) * t / s) * k), Math.round((y0 + (y1 - y0) * t / s) * k), LINE);
    };
    // vessel: shell, heads, skirt, a nozzle; a dimension line on the left
    L(11, 7, 11, 22); L(19, 7, 19, 22); L(11, 7, 13, 5); L(13, 5, 17, 5); L(17, 5, 19, 7);
    L(11, 22, 13, 24); L(13, 24, 17, 24); L(17, 24, 19, 22); L(12, 24, 12, 27); L(18, 24, 18, 27); L(10, 27, 20, 27);
    L(19, 12, 23, 12); L(19, 14, 23, 14); L(23, 11, 23, 15);
    L(7, 5, 7, 27); L(6, 5, 8, 5); L(6, 27, 8, 27);
    // title block
    L(22, 24, 30, 24); L(22, 24, 22, 30); L(22, 27, 30, 27); for (let x = 23; x < 30; x += 2) L(x, 28, x + 1, 28);
    L(1, 1, 30, 1); L(1, 1, 1, 30); L(30, 1, 30, 30); L(1, 30, 30, 30);
    return im;
  }

  // Blueprint sheet of the block (64 px): cyanotype paper whose exposure is uneven, white lines that thin out and break, a faint
  // printed grid, the vessel in elevation with a nozzle and a dimension line, the title block, a vertical and a horizontal
  // fold with its light edge, pin holes at the corners.
  function sheet() {
    const { fbm, field, bake, shade } = PCART.relief, { mix2 } = RL, n = 64, k = 2, W = n;
    const expo = fbm(11, W, W, [32, 16, 8], [1, 0.6, 0.3]), lin = fbm(12, W, W, [8, 4], [1, 0.6]);
    const mask = field(W, W), H = field(W, W);
    const L = (x0, y0, x1, y1) => {
      const s = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * k;
      for (let t = 0; t <= s; t++) mask.set(Math.round((x0 + (x1 - x0) * t / s) * k), Math.round((y0 + (y1 - y0) * t / s) * k), 1);
    };
    L(11, 7, 11, 22); L(19, 7, 19, 22); L(11, 7, 13, 5); L(13, 5, 17, 5); L(17, 5, 19, 7);
    L(11, 22, 13, 24); L(13, 24, 17, 24); L(17, 24, 19, 22); L(12, 24, 12, 27); L(18, 24, 18, 27); L(10, 27, 20, 27);
    L(19, 12, 23, 12); L(19, 14, 23, 14); L(23, 11, 23, 15);
    L(7, 5, 7, 27); L(6, 5, 8, 5); L(6, 27, 8, 27);
    L(22, 24, 30, 24); L(22, 24, 22, 30); L(22, 27, 30, 27); for (let x = 23; x < 30; x += 2) L(x, 28, x + 1, 28);
    L(1, 1, 30, 1); L(1, 1, 1, 30); L(30, 1, 30, 30); L(1, 30, 30, 30);
    const fold = (x, y) => x === 33 ? 1 : x === 32 ? -1 : y === 45 ? 1 : y === 44 ? -1 : 0;
    const pin = (x, y) => [[2, 2], [61, 2], [2, 61], [61, 61]].some(([px, py]) => Math.hypot(x + 0.5 - px, y + 0.5 - py) < 1.3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, fold(x, y) * 0.3 - (pin(x, y) ? 1 : 0));
    return bake(H, (x, y) => {
      if (pin(x, y)) return [20, 36, 70];
      let c = shade([38, 78, 150], 1 + expo(x, y) * 0.22);
      if (x % 8 === 0 || y % 8 === 0) c = mix2(c, [120, 156, 206], 0.22);
      if (mask.at(x, y)) c = mix2(c, [214, 228, 246], 0.65 + lin(x, y) * 0.6);
      if (fold(x, y) > 0) c = mix2(c, [120, 150, 200], 0.3);
      return c;
    }, 0.8, { cavity: 0.1 });
  }
  // Sign painted on steel plate: the colour map says what is painted where, the paint stands a hair proud, a few chips
  // are knocked through to the primer and the bare steel with rust bleeding out of them, grime settles dark in the low
  // corners of the lettering.
  function sign(seed, colAt, raiseAt) {
    const { fbm, field, bake, shade } = PCART.relief, { dab, smear, chips, mix2 } = RL, W = 64, r = rng(seed);
    const H = field(W, W), R = field(W, W), wave = fbm(seed + 1, W, W, [32, 16], [1, 0.5]), dirt = fbm(seed + 2, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const fl = []; for (let i = 0; i < 5; i++) { const cx = r() * W, cy = r() * W, s = 1 + r() * r() * 2; fl.push([cx, cy, s]); dab(R, cx, cy, s * 2, 0.5); smear(R, cx, cy + s, 5 + r() * 8, 0.8, 0.9, r); }
    const chip = chips(W, fl, seed + 3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const k = chip(x, y); H.set(x, y, wave(x, y) * 0.5 + raiseAt(x, y) - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0)); }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return [106, 102, 98];
      if (k === 1) return [124, 120, 112];
      let c = shade(colAt(x, y), 1 + dirt(x, y) * 0.12);
      const ru = Math.min(1, R.at(x, y)); return ru > 0.05 ? mix2(c, [116, 62, 36], ru * 0.4) : c;
    }, 0.8, { gloss: 0.2, cavity: 0.1 });
  }

  // Hazard stripes, yellow and black at 45 degrees, 16 px bands, on painted steel.
  const stripe = (x, y) => (((x + y) >> 4) & 1) === 1;
  function hazard() { return sign(21, (x, y) => (stripe(x, y) ? [24, 24, 26] : [226, 182, 34]), (x, y) => (stripe(x, y) ? 0.25 : 0)); }

  // Site board: hazard frame round a white field with a crane pictogram and three lines of "text", painted on steel.
  const BK = [30, 30, 34];
  const inRect = (x, y, x0, y0, w, h) => x >= x0 && x < x0 + w && y >= y0 && y < y0 + h;
  const picto = (x, y) => inRect(x, y, 14, 12, 4, 26) || inRect(x, y, 14, 12, 30, 4) || inRect(x, y, 38, 16, 2, 12) || inRect(x, y, 36, 28, 6, 4) || inRect(x, y, 10, 36, 12, 4);
  const lines = (x, y) => [[44, 36], [48, 28], [52, 32]].some(([yy, w]) => inRect(x, y, 14, yy, w, 2));
  function board() {
    const field = (x, y) => inRect(x, y, 6, 6, 52, 52);
    return sign(31, (x, y) => (field(x, y) ? (picto(x, y) ? BK : lines(x, y) ? [70, 70, 78] : [236, 234, 226]) : stripe(x, y) ? [24, 24, 26] : [226, 182, 34]),
      (x, y) => (field(x, y) ? 0.2 : stripe(x, y) ? 0.25 : 0) + (picto(x, y) || lines(x, y) ? 0.2 : 0));
  }

  // Item icon: a blueprint sheet tilted on transparent ground, its top rolled.
  function icon() {
    const src = blueprint(32), im = img(32, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const u = Math.round(x + (y - 16) * 0.12 - 2), v = Math.round((y - 7) * 32 / 23);
      if (u < 3 || u > 28 || v < 0 || v > 31 || y < 7 || y > 29) continue;
      const i = (v * 32 + u) * 4;
      put(im, x, y, [src.d[i], src.d[i + 1], src.d[i + 2]]);
    }
    for (let x = 2; x < 30; x++) for (let y = 3; y < 8; y++) {           // the roll
      const t = (y - 3) / 4, c = Math.round(60 + 120 * Math.sin(Math.PI * t));
      put(im, x, y, [c * 0.4 | 0, c * 0.65 | 0, Math.min(255, c * 1.25) | 0]);
    }
    for (let y = 3; y < 8; y++) { put(im, 1, y, [20, 34, 70]); put(im, 30, y, [20, 34, 70]); }
    for (let y = 8; y < 30; y++) for (let x = 0; x < 32; x++) {           // outline
      const a = im.d[(y * 32 + x) * 4 + 3], l = x > 0 ? im.d[(y * 32 + x - 1) * 4 + 3] : 0, r = x < 31 ? im.d[(y * 32 + x + 1) * 4 + 3] : 0;
      if (a && (!l || !r)) put(im, x, y, [18, 32, 66]);
    }
    return im;
  }

  function paint(root) {
    const T = path.join(root, ASSETS, 'textures');
    writePng(sheet(), path.join(T, 'block/site/blueprint.png'));
    writePng(hazard(), path.join(T, 'block/site/hazard.png'));
    writePng(board(), path.join(T, 'block/site/board.png'));
    writePng(icon(), path.join(T, 'item/design_drawing.png'));
    return 4;
  }

  const MAT = { bp: { tex: 'site/blueprint', P: 16 }, hz: { tex: 'site/hazard', P: 16 }, bd: { tex: 'site/board', P: 16 } };

  function model() {
    const m = new PCART.Model(MAT);
    m.particle = 'material/lagging_wood';
    // pallet: two bearers and five deck boards
    for (const x of [1, 13]) m.box(`bearer_${x}`, [x, 0, 0], [x + 2, 1, 16], 'wood', { split: '' });
    for (const z of [0, 3.5, 7, 10.5, 13.5]) m.box(`deck_${z}`, [0, 1, z], [16, 2, z + 2.5], 'wood', { split: '' });
    // drafting desk at the front: four legs, a sloped top with the drawing, a ledge
    for (const [x, z] of [[2, 2], [13, 2], [2, 7], [13, 7]]) m.box(`leg_${x}_${z}`, [x, 2, z], [x + 1, z < 5 ? 8 : 10, z + 1], 'st', { split: '' });
    m.box('desk', [1.5, 8.5, 1], [14.5, 9.5, 9], 'wood', {
      split: '', rot: { axis: 'x', angle: -22.5, origin: [8, 9, 5] },
      face: { up: { tex: 'site/blueprint', uv: [0, 0, 16, 16] } },
    });
    m.box('ledge', [1.5, 7.2, 0.4], [14.5, 8.2, 1.2], 'st', { split: '' });
    // site board on two posts at the back, facing north
    for (const x of [2, 13]) m.box(`post_${x}`, [x, 2, 12], [x + 1, 15, 13], 'wood', { split: '' });
    m.box('board', [1, 8, 11.4], [15, 15, 12], 'hz', { split: '', face: { north: { tex: 'site/board', uv: [0, 0, 16, 16] } } });
    // survey stake, red and white
    for (let k = 0; k < 4; k++) m.box(`stake_${k}`, [14.6, 2 + k * 2.5, 9.6], [15.4, 4.5 + k * 2.5, 10.4], k % 2 ? 'bright' : 'red', { split: '' });
    return m;
  }

  window.SITE = {
    model, paint,
    build: (root) => { PCART.realize(root, model(), 'construction_site'); return Outliner.elements.length; },
    save: (root) => PCART.save(root, 'site', 'construction_site'),
    // headless runner (art/tools/pcart_headless.js): realize and save are swapped for its own at call time
    exportAll: (root) => { PCART.realize(root, model(), 'construction_site'); return { construction_site: PCART.save(root, 'site', 'construction_site') }; },
  };
})();
