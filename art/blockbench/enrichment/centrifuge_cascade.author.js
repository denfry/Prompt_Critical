// Cascade control desk with its frequency converter (one cell), hand-authored for Blockbench; replaces the borrowed
// cascade_header. The block is the cascade's console, not a centrifuge: the gas_centrifuge sections stand round it.
// Front: a sloped Soviet-style operator desk with the cascade mimic (stages as a ladder of feed, product and tails
// lines), UF6 pressure meters, a key switch and the lamp row. Back: the frequency converter cabinet that turns the
// Create shaft into the high-frequency supply of the centrifuge motors, with louvres, and the bearing housing
// where the shaft comes in from the south face (FoundryMachineRenderer draws the half shaft there).
// Load in Blockbench desktop after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/enrichment/centrifuge_cascade.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CASCADE.paint('<repo>')
//   CASCADE.build('<repo>', 'centrifuge_cascade'); PCART.save('<repo>', 'enrichment', 'centrifuge_cascade')
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, vnoise, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/centrifuge_cascade';
  const T = {};

  // Relief painters (art restyle): height field + albedo, lit from the top left, 4 px per model unit. Tiles are 64 px;
  // the atlas is 256 px, every old coordinate times 4 so each UV region keeps its place.
  const { wrap, smooth, cells, fbm, field, bake, shade } = PCART.relief;
  const W = 64, K = 4;
  const stretch = (seed, w, h, g, sx, sy) => { const n = vnoise(rng(seed), w / sx, h / sy, g); return (x, y) => n(x / sx, y / sy); };
  const px = (im, x, y, c) => put(im, x, y, c);
  // A shaded disc: lit from the top left, with a soft specular dot when glossy (lamp lenses, knobs, screw heads).
  function disc(im, cx, cy, rad, c, gl) {
    for (let y = Math.floor(cy - rad - 1); y <= cy + rad + 1; y++) for (let x = Math.floor(cx - rad - 1); x <= cx + rad + 1; x++) {
      const dx = (x + 0.5 - cx) / rad, dy = (y + 0.5 - cy) / rad, q = Math.hypot(dx, dy);
      if (q > 1) continue;
      const k = 0.78 + 0.34 * (-dx * 0.6 - dy * 0.8) * Math.sqrt(1 - q * q) + 0.1 * (1 - q);
      let o = shade(c, Math.max(0.5, k));
      if (gl && Math.hypot(dx + 0.38, dy + 0.42) < 0.2) o = mix(o, [250, 250, 244], gl);
      px(im, x, y, o);
    }
  }
  const bar = (im, x0, y0, x1, y1, c) => { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) px(im, x, y, c); };
  // Thick line with round caps.
  function stroke(im, x0, y0, x1, y1, wd, c) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1), x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t;
      for (let j = -wd / 2; j < wd / 2; j += 0.5) for (let k = -wd / 2; k < wd / 2; k += 0.5) if (Math.hypot(j, k) <= wd / 2) px(im, Math.floor(x + j), Math.floor(y + k), c);
    }
  }
  // Hammertone enamel: the round dimples a hammer-finish paint leaves, soft domes between faint seams.
  function hammer(Wd, Hd, n, seed) {
    const c = cells(Wd, Hd, n, seed), F = field(Wd, Hd);
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) { const q = c(x, y); F.set(x, y, 0.5 - q.d * 0.1 + q.site.v * 0.12 - (q.gap < 0.9 ? 0.12 : 0)); }
    return F;
  }
  // A rim: top and left edges catch the light, bottom and right fall away.
  function bevel(F, bw) {
    for (let y = 0; y < F.h; y++) for (let x = 0; x < F.w; x++) {
      const e = Math.min(x, y, F.w - 1 - x, F.h - 1 - y);
      if (e < bw) F.add(x, y, -(bw - e) * 0.5 + (Math.min(x, y) < Math.min(F.w - 1 - x, F.h - 1 - y) ? 0.3 : -0.4) * (bw - e));
    }
  }

  // Cabinet enamel: the pale grey-green of Soviet control rooms, hammer finish over sheet steel, a few scuffs where
  // hands and knees touch it, grey primer showing in the scratches.
  T.enamel = () => {
    const F = hammer(W, W, 110, 901), r = rng(902), S = field(W, W), tone = fbm(903, W, W, [32, 16], [0.08, 0.05]);
    for (let i = 0; i < 7; i++) {
      const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = 4 + r() * 9;
      for (let t = 0; t < len; t++) { const x = x0 + Math.cos(a) * t, y = y0 + Math.sin(a) * t; S.set(x, y, 1); F.add(x, y, -0.35); }
    }
    return bake(F, (x, y) => S.at(x, y) > 0 ? [124, 130, 128] : shade([150, 164, 154], 1 + tone(x, y)), 0.45, { cavity: 0.04 });
  };
  // Plinth and frame: dark grey enamel over cast iron, fine sand texture, the odd chip down to rust-brown primer.
  T.dark = () => {
    const F = field(W, W), r = rng(912), sand = fbm(911, W, W, [8, 4, 2], [0.5, 0.4, 0.35]), blot = fbm(913, W, W, [32, 16], [0.1, 0.06]), C = field(W, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) F.set(x, y, sand(x, y));
    for (let i = 0; i < 3; i++) { const cx = r() * W, cy = r() * W, s = 0.8 + r() * 0.9; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (Math.hypot(x, y * 0.7) + (r() - 0.5) * 0.9 < s) { C.set(cx + x, cy + y, 1); F.add(cx + x, cy + y, -0.6); } }
    return bake(F, (x, y) => C.at(x, y) ? [92, 66, 52] : shade([56, 60, 60], 1 + blot(x, y)), 0.8);
  };
  // Louvres of the converter cabinet: pressed slats on an 8 px pitch (2 units), each a lip rising from a dark slot,
  // enamel the same grey-green as the cabinet, dust lying in the slots.
  T.louvre = () => {
    const F = field(W, W), hn = fbm(921, W, W, [16, 8], [0.2, 0.12]), dust = stretch(922, W, W, 8, 4, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = y % 8;
      F.set(x, y, k < 2 ? -2 : k < 7 ? 0.35 * (k - 1) : 1.9 - (k - 7) * 0.3 + hn(x, y));
    }
    return bake(F, (x, y) => {
      const k = y % 8;
      let c = shade([140, 152, 144], 1 + hn(x, y) * 0.3);
      if (k < 2) c = mix([36, 38, 38], [70, 68, 60], Math.max(0, dust(x, y) - 0.4));
      return c;
    }, 0.7, { cavity: 0.1 });
  };

  // Atlas (256 px, 4 px per unit of the 64-unit sheet): desk top with mimic and meters, lamp rows off/on, a converter
  // door, a plate.
  const A = { desk: [0, 0, 56, 24], lamps_off: [0, 24, 56, 6], lamps_on: [0, 30, 56, 6], door: [0, 36, 28, 28], plate: [28, 36, 20, 8] };
  const blit = (dst, src, ox, oy) => {
    for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const i = (y * src.w + x) * 4; put(dst, ox + x, oy + y, [src.d[i], src.d[i + 1], src.d[i + 2], src.d[i + 3]]); }
  };
  const panel = (w, h, seed, bw) => {
    const F = hammer(w, h, Math.round(w * h / 38), seed), tone = fbm(seed + 1, w, h, [32, 16], [0.07, 0.04]);
    bevel(F, bw);
    return bake(F, (x, y) => shade([150, 164, 154], 1 + tone(x, y)), 0.45, { cavity: 0.04 });
  };
  function desk() {
    const im = panel(56 * K, 24 * K, 931, 3);
    // the cascade mimic in enamel paint: stages as boxes on a ladder; feed (blue-grey), product up (red), tails down (green)
    const BLUE = [84, 106, 140], RED = [168, 48, 40], GRN = [46, 120, 72];
    stroke(im, 2 * K, 13 * K, 18 * K, 13 * K, 3, BLUE);
    stroke(im, 4 * K, 21 * K, 40 * K, 21 * K, 3, GRN);
    stroke(im, 38 * K, 5 * K, 40 * K, 5 * K, 3, RED);
    for (let k = 0; k < 7; k++) {
      const x = (4 + k * 5) * K, y = (16 - k * 1.6) * K;
      if (k < 6) { stroke(im, x + 3 * K, y + 1.5 * K, x + 5 * K, y - 0.6 * K, 3, RED); stroke(im, x + 3 * K, y + 2.5 * K, x + 5 * K, y + 3.6 * K, 3, GRN); }
      bar(im, x, y, x + 3 * K, y + 3 * K, [34, 38, 42]);
      bar(im, x + 1, y + 1, x + 3 * K - 1, y + 2, [78, 84, 90]);
      bar(im, x + 2, y + 3 * K - 3, x + 3 * K, y + 3 * K - 1, [20, 22, 24]);
      disc(im, x + 1.5 * K, y + 1.5 * K, 3, [206, 204, 192], 0.5);
    }
    // three meters: black bezel, cream scale with ticks, needle, a glass glint
    for (let k = 0; k < 3; k++) {
      const x0 = 42 * K, y0 = (2 + k * 7) * K, w = 11 * K, h = 6 * K;
      bar(im, x0, y0, x0 + w, y0 + h, [28, 28, 26]);
      bar(im, x0, y0, x0 + w, y0 + 1, [66, 66, 62]); bar(im, x0, y0, x0 + 1, y0 + h, [58, 58, 54]);
      bar(im, x0 + 3, y0 + 3, x0 + w - 3, y0 + h - 3, [226, 220, 198]);
      for (let i = 0; i <= 8; i++) { const tx = Math.round(x0 + 6 + i * (w - 12) / 8); bar(im, tx, y0 + 4, tx + 1, y0 + (i % 4 === 0 ? 9 : 7), [38, 36, 34]); }
      stroke(im, x0 + w / 2, y0 + h - 4, x0 + 12 + k * 8, y0 + 5, 1.5, [26, 24, 24]);
      disc(im, x0 + w / 2, y0 + h - 4, 2, [60, 58, 54], 0.4);
      for (let t = 0; t < 10; t++) px(im, x0 + 4 + t, y0 + 4 + Math.round(t * 0.5), [240, 238, 224]);
    }
    // key switch and two push buttons, each with a plastic or steel bezel
    disc(im, 31.5 * K, 16.5 * K, 7, [92, 94, 94], 0.2); disc(im, 31.5 * K, 16.5 * K, 5, [30, 30, 30], 0.35);
    stroke(im, 31.5 * K, 16.5 * K, 31.5 * K, 16.5 * K - 4, 2, [200, 190, 120]);
    disc(im, 35 * K, 16 * K, 6, [84, 86, 86], 0.15); disc(im, 35 * K, 16 * K, 4.5, [48, 138, 78], 0.5);
    disc(im, 38 * K, 16 * K, 6, [84, 86, 86], 0.15); disc(im, 38 * K, 16 * K, 4.5, [176, 48, 42], 0.5);
    return im;
  }
  function lamps(on) {
    const im = panel(56 * K, 6 * K, on ? 941 : 940, 2);
    const cols = [[80, 214, 100], [80, 214, 100], [80, 214, 100], [250, 186, 56], [250, 186, 56], [240, 76, 56], [238, 238, 220]];
    cols.forEach((c, k) => {
      const cx = Math.round((3 + k * 7.5 + 2) * K), cy = 3 * K, lit = on && (k < 3 || k === 6);
      disc(im, cx, cy, 8, [58, 60, 60], 0.2); disc(im, cx, cy, 6.2, [26, 26, 26], 0);
      if (lit) {
        for (let y = -11; y <= 11; y++) for (let x = -11; x <= 11; x++) {
          const d = Math.hypot(x, y);
          if (d > 6.2 && d < 11 && cy + y >= 0 && cy + y < im.h) { const i = ((cy + y) * im.w + cx + x) * 4; put(im, cx + x, cy + y, mix([im.d[i], im.d[i + 1], im.d[i + 2]], c, 0.22 * (1 - (d - 6.2) / 4.8))); }
        }
        disc(im, cx, cy, 5.4, c, 0); disc(im, cx, cy, 3, mix(c, [255, 255, 240], 0.7), 0);
      } else {
        disc(im, cx, cy, 5.4, mix(c, [30, 30, 30], 0.72), 0.55);
      }
    });
    return im;
  }
  function door() {
    const w = 28 * K, h = 28 * K, im = panel(w, h, 951, 3);
    // louvre panel: slats on an 8 px pitch inside a dark frame
    const lx0 = 4 * K, lx1 = 24 * K, ly0 = 17 * K, ly1 = 25 * K;
    bar(im, lx0 - 3, ly0 - 3, lx1 + 3, ly1 + 3, [58, 64, 60]); bar(im, lx0 - 3, ly0 - 3, lx1 + 3, ly0 - 2, [92, 98, 94]);
    for (let y = ly0; y < ly1; y++) { const k = (y - ly0) % 8; for (let x = lx0; x < lx1; x++) px(im, x, y, k < 2 ? [34, 38, 36] : k < 7 ? shade([160, 172, 164], 0.88 + 0.03 * k) : [112, 122, 116]); }
    // handle: a steel bar on two stand-offs
    const hx = 23 * K - 2;
    bar(im, hx, 8 * K - 4, hx + 12, 8 * K - 1, [96, 98, 98]); bar(im, hx, 14 * K + 1, hx + 12, 14 * K + 4, [96, 98, 98]);
    stroke(im, hx + 6, 8 * K - 2, hx + 6, 14 * K + 2, 7, [44, 46, 46]); stroke(im, hx + 5, 8 * K, hx + 5, 14 * K, 2, [150, 152, 152]);
    // warning triangle: yellow with a black rim and an exclamation mark
    const tx = 13 * K, ty0 = Math.round(3.5 * K), ty1 = Math.round(10.5 * K);
    for (let y = ty0; y <= ty1; y++) {
      const hw = (y - ty0) / (ty1 - ty0) * 14;
      for (let x = Math.round(tx - hw); x <= tx + hw; x++) {
        const edge = y > ty1 - 2.5 || x < tx - hw + 2.4 || x > tx + hw - 2.4 || y < ty0 + 2;
        px(im, x, y, edge ? [28, 28, 26] : [226, 184, 36]);
      }
    }
    bar(im, tx - 1, ty0 + 12, tx + 1, ty0 + 20, [28, 28, 26]); bar(im, tx - 1, ty0 + 23, tx + 1, ty0 + 25, [28, 28, 26]);
    // hinge and lock screws at the edge
    for (const [sx, sy] of [[6, 8], [6, 104], [105, 8], [105, 104]]) { disc(im, sx, sy, 3, [128, 130, 128], 0.3); stroke(im, sx - 2, sy - 1, sx + 2, sy + 1, 1, [50, 52, 50]); }
    return im;
  }
  function plate() {
    const w = 20 * K, h = 8 * K, F = field(w, h), r = rng(962), brush = stretch(963, w, h, 8, 12, 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) F.set(x, y, (brush(x, y) - 0.5) * 0.4);
    bevel(F, 2);
    const im = bake(F, () => [196, 196, 190], 0.8, { cavity: 0.05 });
    // engraved lettering as strokes on a 5 x 7 cell: two lines of words with a rule between them
    const seg = [[0, 0, 4, 0], [0, 3, 4, 3], [0, 6, 4, 6], [0, 0, 0, 3], [0, 3, 0, 6], [4, 0, 4, 3], [4, 3, 4, 6], [0, 6, 4, 0]];
    const line = (y0, nChars, x0) => {
      let x = x0;
      for (let c = 0; c < nChars; c++) {
        if (c === 6 || c === 12) { x += 5; continue; }
        let g = seg.filter(() => r() < 0.45); if (!g.length) g = [seg[3], seg[5]];
        for (const s of g) stroke(im, x + s[0] * 0.8 + 0.5, y0 + s[1] * 0.8 + 0.5, x + s[2] * 0.8 + 0.5, y0 + s[3] * 0.8 + 0.5, 1.2, [44, 46, 48]);
        x += 7;
      }
    };
    line(7, 11, 8); bar(im, 6, 16, w - 6, 17, [120, 120, 116]); line(20, 9, 8);
    for (const [sx, sy] of [[4, 4], [w - 5, 4], [4, h - 5], [w - 5, h - 5]]) { disc(im, sx, sy, 2.4, [150, 152, 150], 0.3); stroke(im, sx - 1.5, sy - 0.5, sx + 1.5, sy + 0.5, 1, [60, 62, 60]); }
    return im;
  }
  T.parts = () => {
    const im = img(64 * K, 64 * K);
    for (const [n, f] of [['desk', desk], ['lamps_off', () => lamps(false)], ['lamps_on', () => lamps(true)], ['door', door], ['plate', plate]]) blit(im, f(), A[n][0] * K, A[n][1] * K);
    return im;
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    enamel: { tex: 'centrifuge_cascade/enamel', P: 16 }, dark: { tex: 'centrifuge_cascade/dark', P: 16 },
    louvre: { tex: 'centrifuge_cascade/louvre', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, { p: { tex: 'centrifuge_cascade/parts', size: 64, rects: A } }),
    { particle: 'centrifuge_cascade/enamel' });

  function cascade(running) {
    const m = mk();
    m.box('plinth', [0, 0, 0], [16, 1, 16], 'dark');
    // operator desk: body, the sloped top with the mimic, the lamp strip on the riser
    m.box('desk_body', [0.5, 1, 0.5], [15.5, 7, 8], 'enamel');
    m.decal('desk_top', [0.5, 7, 1], [15.5, 7.6, 8], 'enamel', 'up', 'p.desk', { hide: ['down'], rot: { axis: 'x', angle: -22.5, origin: [8, 7, 1] } });
    m.box('desk_riser', [0.5, 7, 7.6], [15.5, 12, 9], 'enamel');
    m.decal(running ? 'glow_lamps' : 'lamps', [1, 10.2, 7.4], [15, 11.7, 7.6], 'enamel', 'north', running ? 'p.lamps_on' : 'p.lamps_off', { hide: ['south'] });
    m.box('kick_plate', [0.5, 1, 0.2], [15.5, 2, 0.5], 'dark', { split: '' });
    // frequency converter cabinet at the back: nameplate over the riser, door to the south, louvres east and west
    m.box('cabinet', [0.5, 1, 9], [15.5, 16, 15.5], 'enamel');
    m.decal('nameplate', [4, 12.6, 8.8], [12, 15.2, 9], 'enamel', 'north', 'p.plate', { hide: ['south'] });
    m.decal('cabinet_door', [1, 1.5, 15.5], [15, 15.5, 15.6], 'enamel', 'south', 'p.door', { hide: ['north'] });
    for (const [x, d] of [[0.3, 'west'], [15.5, 'east']]) {
      m.box(`louvre_${d}`, [x, 4, 10.5], [x + 0.2, 13, 14], 'louvre', { split: '', hide: [d === 'west' ? 'east' : 'west'] });
    }
    m.box('cabinet_cap', [0.2, 15.6, 8.8], [15.8, 16, 15.8], 'dark', { split: '' });
    // bearing housing and coupling guard round the shaft entry on the south face
    m.box('bearing', [5, 5, 15.5], [11, 11, 16], 'dark', { split: '' });
    m.box('bearing_cap', [6.5, 6.5, 15.4], [9.5, 9.5, 15.5], 'dark', { split: '' });
    // cable trough down the west side into the floor
    m.box('cable_tray', [0, 1, 9.5], [0.5, 15, 11], 'dark', { split: '' });
    return m;
  }

  const BUILDS = {
    centrifuge_cascade: { model: () => cascade(false) },
    centrifuge_cascade_running: { model: () => cascade(true) },
  };
  window.CASCADE = { paint, BUILDS, build: (root, id) => PCART.realize(root, BUILDS[id].model(), id) };
})();
