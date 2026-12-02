// Hand-painted textures for future content without models: the four overhead and service wire textures the wire
// renderer (BER) wraps round its geometry (block/wire/*, over the tex_grid.py placeholders; listed in
// art/hand_textures.json) and the GDD 15 PV material item icons that had no art (solar cell, glass fibre, EVA film).
// Run headless: node art/tools/pcart_headless.js <repo> items/future_icons.author.js FIC --paint
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, writePng } = PCART;
  const W = {}, I = {};

  // Relief painters (art restyle): height field + albedo, lit from the top left, 4 px per model unit (64 px tile).
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const WS = 64;
  // Stranded conductor, 64 px tile along the wire: the helical lay of round strands (each a rounded rod, a dark
  // groove where two meet), per strand its own tone, oxide dulling the metal in the grooves and in patches. core: the
  // steel of an ACSR shows as a dull grey stain and grease darkens the grooves.
  const strands = (cols, seed, core) => () => {
    const H = field(WS, WS), tone = fbm(seed + 1, WS, WS, [32, 16, 8], [0.18, 0.12, 0.06]), ox = fbm(seed + 2, WS, WS, [16, 8], [1, 0.6]), r = rng(seed);
    const sv = [0, 1, 2, 3].map(() => 0.93 + r() * 0.14);
    for (let y = 0; y < WS; y++) for (let x = 0; x < WS; x++) {
      const u = (x + 2 * y) % 16 / 16, p = Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2));
      H.set(x, y, p * 1.6 + tone(x, y));
    }
    return bake(H, (x, y) => {
      const id = Math.floor((x + 2 * y) / 16) % 4, u = (x + 2 * y) % 16 / 16, groove = smooth(0.2, 0.0, Math.min(u, 1 - u));
      let c = shade(cols[id % cols.length], 1.08 * (sv[id] + tone(x, y)));
      c = PCART.mix(c, core ? [88, 92, 90] : shade(c, 0.62), Math.min(0.6, Math.max(0, ox(x, y) - 0.1) * 0.8 + groove * 0.55));
      return c;
    }, 0.8, { gloss: 0.25, cavity: 0.12 });
  };
  W.copper = strands([[186, 104, 56], [168, 90, 46], [196, 114, 62], [160, 88, 50]], 44101, false);
  W.aluminium = strands([[194, 198, 202], [176, 182, 186], [200, 204, 206], [170, 176, 180]], 44102, false);
  W.acsr = strands([[186, 190, 194], [168, 174, 178], [192, 196, 198], [162, 168, 172]], 44103, true);
  // XLPE-insulated service cable: black sheath with a dull sheen, a moulded ridge along it, a worn yellow ink print of
  // dashes and a short word repeated every 32 px.
  W.insulated_lv = () => {
    const H = field(WS, WS), tone = fbm(44105, WS, WS, [32, 16, 4], [0.5, 0.3, 0.25]), r = rng(44104), P = new Uint8Array(WS * WS);
    for (let y = 0; y < WS; y++) for (let x = 0; x < WS; x++) {
      const dy = Math.abs(y - 12);
      H.set(x, y, tone(x, y) + (dy < 4 ? 1.6 * Math.sqrt(1 - (dy / 4) ** 2) : 0));
    }
    for (const x0 of [2, 34]) {
      let x = x0;
      for (let c = 0; c < 4; c++) {
        const w = 3 + Math.floor(r() * 3);
        for (let j = 0; j < w; j++) { P[41 * WS + x + j] = 1; P[42 * WS + x + j] = 1; if (r() < 0.5) { P[40 * WS + x + j] = 1; } if (r() < 0.5) { P[43 * WS + x + j] = 1; } }
        for (let j = 0; j < 8; j++) { P[(38 + (j & 1) * 6 + (j >> 1)) * WS + x] = 1; }
        x += w + 3;
      }
      for (let k = 0; k < 6; k++) P[(41 + (k % 2)) * WS + x + 2 + k] = 1;
    }
    return bake(H, (x, y) => {
      let c = shade([30, 31, 33], 1 + tone(x, y) * 0.3);
      if (P[y * WS + x] && r() > 0.12) c = [206, 170, 42];
      return c;
    }, 0.7, { gloss: 0.18, cavity: 0.1 });
  };

  // Item icons, 16 px with a dark outline like the other flat icons.
  I.solar_cell = () => {
    const im = img(16, 16);
    for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) {
      const corner = (x < 3 || x > 12) && (y < 3 || y > 12);
      if (corner) continue;
      let c = [30, 52, 108];
      if (x === 2 || y === 2 || x === 13 || y === 13) c = [20, 30, 60];
      else if (x === 5 || x === 10) c = [196, 200, 206];
      else if ((x + y) % 5 === 0) c = [44, 70, 136];
      put(im, x, y, c);
    }
    return im;
  };
  I.glass_fiber = () => {
    const im = img(16, 16), r = rng(44111);
    for (let y = 3; y < 13; y++) for (let x = 2; x < 14; x++) {
      const edge = y === 3 || y === 12 || x === 2 || x === 13;
      put(im, x, y, edge ? [120, 124, 120] : add(y % 2 ? [236, 236, 228] : [206, 208, 200], (r() - 0.5) * 10));
    }
    for (let y = 5; y < 11; y++) { put(im, 7, y, [150, 120, 70]); put(im, 8, y, [170, 140, 90]); }
    return im;
  };
  I.eva_film = () => {
    const im = img(16, 16);
    for (let y = 4; y < 12; y++) for (let x = 1; x < 15; x++) {
      const edge = y === 4 || y === 11 || x === 1 || x === 14;
      put(im, x, y, edge ? [130, 150, 150, 255] : [210, 232, 228, 170 + ((x + y) % 4 === 0 ? 40 : 0)]);
    }
    for (let y = 5; y < 11; y++) { put(im, 12, y, [170, 190, 188, 255]); put(im, 13, y, [150, 170, 168, 255]); }
    return im;
  };

  function paint(root) {
    const A = path.join(root, PCART.ASSETS);
    for (const n of Object.keys(W)) writePng(W[n](), path.join(A, 'textures/block/wire', n + '.png'));
    for (const n of Object.keys(I)) {
      writePng(I[n](), path.join(A, 'textures/item', n + '.png'));
      require('fs').writeFileSync(path.join(A, 'models/item', n + '.json'),
        JSON.stringify({ parent: 'minecraft:item/generated', textures: { layer0: 'promptcritical:item/' + n } }, null, '\t') + '\n');
    }
    return Object.keys(W).length + Object.keys(I).length;
  }
  window.FIC = { paint, ids: [], exportAll: () => ({}) };
})();
