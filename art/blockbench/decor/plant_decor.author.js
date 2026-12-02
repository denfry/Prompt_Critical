// Shaped plant decor, hand-authored for Blockbench (replaces the spec_decor.py / spec_zdecor.py placeholders):
// cable trays (straight, with cables, corner, tee, vertical), cage ladder, curb, floor grating and stair step,
// handrails (yellow and galvanised), room signs, safety posters, wall clock; plus the LRW evaporator and the oil
// seep.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/plantkit.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/decor/plant_decor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PLANT.paint('<repo>'); DEC.paint('<repo>')
//   DEC.exportAll('<repo>')
//
// Front to the north; wall pieces sit against the south face. The signs and posters keep their lettered
// textures (textures/block/decor/room_sign_*.png, safety_poster*.png) and get frames and fixings; the posters
// span two blocks to the east as before.
(function () {
  const path = require('path');
  const { rng, img, put, get, add, mix, rect, vnoise, grain, writePng } = PCART;
  const { wrap, ramp, smooth, cells, LIGHT, fbm, field, blurred, bake, shade, lumps } = PCART.relief;
  const TEX = 'decor_hand/';
  const T = {};
  // Relief textures at 4 px per model unit (64 px a block), height field plus albedo lit from the top left
  // (PCART.relief, see the bloomery in smithy/smithy.author.js). Tiled ones wrap; the clock face keeps its layout.
  const near = (d, n) => { d = ((d % n) + n) % n; return d > n / 2 ? d - n : d; };
  // Distance from (px, py) to the segment a-b, and how far along it (0..1).
  function seg(px, py, ax, ay, bx, by) {
    const vx = bx - ax, vy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
    return { d: Math.hypot(px - ax - vx * t, py - ay - vy * t), t };
  }

  // PVC-sheathed power cables lying side by side in the tray, 64 px a metre and running along the tile: nine sheaths
  // 5 to 9 px across (3 to 6 cm), each a round profile with a groove of shadow between it and the next, wandering a
  // pixel as laid cable does; black VVG sheaths with a grey and a faded orange run, the maker's white print along
  // three of them, a sheen on the crowns and grey dust settled on top.
  T.cables = () => {
    const W = 64, H = field(W, W), r = rng(15101), dust = fbm(15102, W, W, [32, 12], [1, 0.5]);
    const dia = [7, 5, 9, 6, 8, 5, 7, 9, 8], B = [0];
    const col = [[34, 34, 36], [38, 37, 36], [104, 106, 108], [31, 31, 33], [158, 92, 46], [36, 36, 38], [30, 30, 32], [92, 94, 96], [37, 36, 38]];
    for (const d of dia) B.push(B[B.length - 1] + d);
    const wob = dia.map(() => ({ a: 0.35 + r() * 0.55, m: 1 + Math.floor(r() * 2), p: r() * 6.28 }));
    const bnd = (i, y) => B[i] + wob[i % 9].a * Math.sin(2 * Math.PI * wob[i % 9].m * y / W + wob[i % 9].p);
    const at = (x, y) => {
      for (let i = 0; i < 9; i++) {
        const lo = bnd(i, y), hi = bnd(i + 1, y);
        for (const xx of [x + 0.5, x + 0.5 + W, x + 0.5 - W]) if (xx >= lo && xx < hi) return { i, t: (xx - lo) / (hi - lo) };
      }
      return { i: 0, t: 0 };
    };
    const P = new Set();
    for (const [i, y0] of [[0, 9], [6, 40], [2, 22]]) {
      let y = y0;
      while (y < y0 + 15) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) P.add(i + ',' + wrap(y + k, W)); y += n + 1; }
    }
    const crown = (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = at(x, y); H.set(x, y, crown(p.t) * dia[p.i] * 0.42); }
    return bake(H, (x, y) => {
      const p = at(x, y);
      let c = col[p.i];
      if (P.has(p.i + ',' + y) && Math.abs(p.t - 0.4) < 0.07) c = mix(c, [176, 174, 166], 0.6);
      const d = 0.16 + dust(x, y) * 0.5 + 0.06 * crown(p.t);
      return mix(c, [118, 114, 106], Math.max(0, Math.min(0.32, d)));
    }, 0.6, { gloss: 0.28, cavity: 0.2 });
  };
  // Perforated cable tray of hot-dip galvanised sheet, 64 px a metre: rows of punched slots 7 x 2 px (11 x 3 cm)
  // with a pressed rim, staggered row to row as the die steps along; faint zinc spangle, white rust blooming round
  // the slot edges and along the bottom where water stands, dull patina in patches, a few bright scratches along the
  // run where cables were pulled in.
  T.tray = () => {
    const W = 64, H = field(W, W), sp = cells(W, W, 150, 15111), pat = fbm(15112, W, W, [32, 12], [1, 0.5]);
    const wr = fbm(15113, W, W, [8, 3], [1, 0.6]), r = rng(15114), sc = [];
    for (let i = 0; i < 4; i++) sc.push([Math.floor(r() * W), Math.floor(r() * W), 10 + Math.floor(r() * 26)]);
    const slot = (x, y) => {
      const row = Math.floor(wrap(y, W) / 16), off = (row % 2) * 8, cy = row * 16 + 8;
      const dx = near(x + 0.5 - off - 8, 16), dy = wrap(y, W) + 0.5 - cy;
      return Math.hypot(Math.max(0, Math.abs(dx) - 2.6), dy) - 1.15;
    };
    const scratch = (x, y) => sc.some(([y0, x0, len]) => y === y0 && wrap(x - x0, W) < len);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const s = slot(x, y);
      H.set(x, y, (s < 0 ? -2.6 : s < 1.6 ? 0.55 * (1 - s / 1.6) : 0) - (scratch(x, y) ? 0.2 : 0));
    }
    return bake(H, (x, y) => {
      const s = slot(x, y);
      if (s < -0.3) return [40, 40, 38];
      const q = sp(x, y);
      let c = shade([164, 168, 166], 0.97 + q.site.v * 0.06 - (q.gap < 0.6 ? 0.025 : 0));
      c = shade(c, 1 - smooth(-0.1, 0.6, pat(x, y)) * 0.1);
      const w = wr(x, y) + (s < 2.5 ? 0.25 : 0) + smooth(48, 63, y) * 0.35;
      if (w > 0.55) c = mix(c, [212, 212, 204], Math.min(0.6, (w - 0.55) * 2));
      if (scratch(x, y)) c = [204, 208, 206];
      return c;
    }, 0.7, { cavity: 0.15 });
  };
  // Oil seep, 64 px a metre: sand of the mound (quartz grains with darker lithics, a few pebbles), crude soaked into
  // it in a pool that runs off the tile edges: black-brown, flat and wet with a grey sky sheen, a thin rainbow film
  // where it spreads thin at the margin, a halo of stained sand wicked round it, and an older weathered crust gone
  // dull and crazed into polygons.
  T.oil = () => {
    const W = 64, H = field(W, W), blob = fbm(15122, W, W, [32, 16, 8], [1.5, 0.7, 0.3]);
    const grit = fbm(15123, W, W, [3, 1.5], [1, 0.7]), peb = lumps(W, 12, 15124, 1.5, 3.2), cr = cells(W, W, 26, 15125);
    const age = fbm(15126, W, W, [24, 10], [1, 0.5]), sky = fbm(15127, W, W, [32, 12], [1, 0.4]);
    const kind = (x, y) => { const o = blob(x, y) + 0.26; return o > 0.13 ? (age(x, y) > 0.22 ? 'crust' : 'pool') : o > 0 ? 'soak' : o > -0.08 ? 'halo' : 'sand'; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = kind(x, y), p = peb(x, y);
      let h = k === 'pool' ? 0.35 : grit(x, y) * 0.4 + (p.h > 0 && k !== 'soak' ? p.h * 0.7 : 0);
      if (k === 'crust') h = 0.4 + grit(x, y) * 0.15 - (cr(x, y).gap < 0.9 ? 1.1 : 0);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const k = kind(x, y), o = blob(x, y) + 0.26, g = grit(x, y), p = peb(x, y);
      if (k === 'pool') {
        let c = mix([18, 15, 13], [64, 68, 74], Math.max(0, Math.min(1, sky(x, y) * 1.6 + 0.25)));
        if (o < 0.21) { const ph = (o - 0.13) / 0.08 * 2 * Math.PI; c = mix(c, [110 + 60 * Math.cos(ph), 100 + 60 * Math.cos(ph - 2.1), 110 + 60 * Math.cos(ph + 2.1)], 0.28); }
        return c;
      }
      if (k === 'crust') return cr(x, y).gap < 0.9 ? [20, 17, 15] : shade([56, 50, 44], 1 + g * 0.3);
      let c = p.h > 0 ? mix([118, 108, 96], [156, 140, 112], p.site.v) : shade(g > 0.3 ? [104, 92, 76] : [158, 140, 104], 1 + g * 0.12);
      if (k === 'soak') c = mix(c, [36, 28, 22], 0.78);
      else if (k === 'halo') c = mix(c, [76, 60, 44], 0.45);
      return c;
    }, 0.7, { cavity: 0.2 });
  };
  // Wall clock face (the whole texture on the dial plate, the 32 px layout at twice the size): a cream-painted dial
  // behind domed glass, the black case beyond its rim throwing a shadow onto the upper left of the dial, a printed
  // minute track, applied hour batons (double at twelve, broader at the quarters), the maker's mark, tapered black
  // hands at ten past ten and the red seconds hand down at six, each hand throwing a small shadow to the lower right,
  // the centre boss, and the window reflected in the glass at the upper left.
  T.clock = () => {
    const W = 64, H = field(W, W), c0 = 31.5, R = 31.2, Rd = 29;
    const hands = [
      { a: Math.PI * 5 / 6, len: 16, w0: 1.7, w1: 0.6, c: [22, 22, 22], z: 1.2 },
      { a: Math.PI / 6, len: 23, w0: 1.3, w1: 0.45, c: [22, 22, 22], z: 1.6 },
      { a: -Math.PI / 2, len: 25, w0: 0.55, w1: 0.45, c: [196, 34, 26], z: 2, tail: 6 },
    ];
    const hand = (x, y, dx, dy) => {
      for (let i = hands.length - 1; i >= 0; i--) {
        const h = hands[i], ex = c0 + Math.cos(h.a) * h.len, ey = c0 - Math.sin(h.a) * h.len, tl = h.tail || 3;
        const s = seg(x + 0.5 - dx, y + 0.5 - dy, c0 - Math.cos(h.a) * tl, c0 + Math.sin(h.a) * tl, ex, ey);
        if (s.d < h.w0 + (h.w1 - h.w0) * s.t) return h;
      }
      return null;
    };
    const mark = (x, y) => {
      const dx = x + 0.5 - c0, dy = y + 0.5 - c0, rr = Math.hypot(dx, dy), ang = Math.atan2(-dy, dx);
      const m = ((90 - ang * 180 / Math.PI) % 360 + 360) % 360, k = Math.round(m / 30), off = Math.abs(m - k * 30) * Math.PI / 180 * rr;
      if (rr > 21.5 && rr < 27.6) { const wd = k % 12 === 0 ? 0 : k % 3 === 0 ? 1.4 : 0.9; if (k % 12 === 0 ? (off > 0.6 && off < 2.0) : off < wd) return 'baton'; }
      const mm = Math.round(m / 6), moff = Math.abs(m - mm * 6) * Math.PI / 180 * rr;
      if (rr > 26.4 && rr < 28.2 && moff < 0.45) return 'tick';
      return null;
    };
    const logo = (x, y) => (y === 18 || y === 19) && x >= 26 && x <= 37 && (x * 7 + y * 3) % 5 !== 0;
    const ussr = (x, y) => y === 45 && x >= 25 && x <= 38 && (x * 5) % 7 !== 1;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const rr = Math.hypot(x + 0.5 - c0, y + 0.5 - c0);
      let h = rr > Rd ? 1.6 + smooth(Rd, Rd + 1.4, rr) * 0.6 : 0;
      if (rr > R) h = 1.4;
      if (rr <= Rd && mark(x, y) === 'baton') h += 0.5;
      const hd = rr <= Rd && hand(x, y, 0, 0);
      if (hd) h += hd.z;
      if (rr < 2.2) h += 2.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const dx = x + 0.5 - c0, dy = y + 0.5 - c0, rr = Math.hypot(dx, dy);
      if (rr > R) return [30, 30, 30];
      if (rr > Rd) return [178, 180, 184];
      if (rr < 1.1) return [190, 36, 28];
      if (rr < 2.2) return [26, 26, 26];
      const hd = hand(x, y, 0, 0);
      let c = hd ? hd.c : mark(x, y) ? [26, 26, 28] : logo(x, y) || ussr(x, y) ? [70, 70, 72] : mix([246, 243, 234], [234, 228, 212], smooth(16, 28, rr) * 0.5);
      if (!hd) {
        if (Math.hypot(dx + 1.8, dy + 2.1) > Rd) c = shade(c, 0.84);
        else if (hand(x, y, 1.4, 1.8)) c = shade(c, 0.86);
      }
      const ga = Math.atan2(dy, dx), gl = smooth(17, 22, rr) * (1 - smooth(25.5, 27.5, rr)) * Math.max(0, Math.cos(ga + Math.PI * 0.75)) ** 3;
      return gl > 0 ? mix(c, [250, 252, 255], gl * 0.4) : c;
    }, 0.55, { cavity: 0.1, gloss: 0.2 });
  };

  const MAT = Object.assign({}, PLANT.MAT, {
    cab: { tex: TEX + 'cables', P: 16 }, tray: { tex: TEX + 'tray', P: 16 }, oil: { tex: TEX + 'oil', P: 16 },
    gal: { tex: 'disconnector/galvanised', P: 16 }, grat: { tex: 'steelmaking/grating', P: 8 }, en: { tex: 'switchgear_cell/enamel', P: 16 },
    ss: { tex: 'electronics/ss', P: 16 }, glass: { tex: 'electronics/glass', P: 16 },
  });
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });
  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', TEX + n + '.png'));
    return Object.keys(T).length;
  }
  const B = (m, n, f, t, mat, o) => m.box(n, f, t, mat, Object.assign({ split: '' }, o || {}));

  // ---------------------------------------------------------------- cable trays
  // Ladder-type tray along z: two side rails, rungs every 4, with or without cables lying in it.
  function trayRun(m, n, x0, x1, z0, z1, along, cables) {
    if (along === 'z') {
      B(m, `${n}_rail_w`, [x0, 0, z0], [x0 + 0.6, 3, z1], 'tray');
      B(m, `${n}_rail_e`, [x1 - 0.6, 0, z0], [x1, 3, z1], 'tray');
      for (let z = z0 + 1; z < z1; z += 4) B(m, `${n}_rung_${z}`, [x0 + 0.6, 0, z], [x1 - 0.6, 0.6, z + 1], 'gal');
      if (cables) B(m, `${n}_cables`, [x0 + 0.6, 0.6, z0], [x1 - 0.6, 2, z1], 'cab');
    } else {
      B(m, `${n}_rail_n`, [x0, 0, z0], [x1, 3, z0 + 0.6], 'tray');
      B(m, `${n}_rail_s`, [x0, 0, z1 - 0.6], [x1, 3, z1], 'tray');
      for (let x = x0 + 1; x < x1; x += 4) B(m, `${n}_rung_${x}`, [x, 0, z0 + 0.6], [x + 1, 0.6, z1 - 0.6], 'gal');
      if (cables) B(m, `${n}_cables`, [x0, 0.6, z0 + 0.6], [x1, 2, z1 - 0.6], 'cab', { face: { up: { tex: TEX + 'cables', uv: [0, 0, 16, 16] } } });
    }
  }
  function tray(cables) { const m = mk(TEX + 'tray'); trayRun(m, 't', 3, 13, 0, 16, 'z', cables); return m; }
  function trayCorner() {
    const m = mk(TEX + 'tray');
    B(m, 'rail_w', [3, 0, 0], [3.6, 3, 13], 'tray');
    B(m, 'rail_n', [3.6, 0, 12.4], [16, 3, 13], 'tray');
    B(m, 'rail_in_e', [12.4, 0, 0], [13, 3, 3.6], 'tray');
    B(m, 'rail_in_s', [12.4, 0, 3], [16, 3, 3.6], 'tray');
    B(m, 'floor', [3.6, 0, 0], [12.4, 0.6, 12.4], 'gal');
    B(m, 'floor_e', [12.4, 0, 3.6], [16, 0.6, 12.4], 'gal');
    B(m, 'cables_n', [3.6, 0.6, 0], [12.4, 2, 12.4], 'cab');
    B(m, 'cables_e', [12.4, 0.6, 3.6], [16, 2, 12.4], 'cab');
    return m;
  }
  function trayTee() {
    const m = mk(TEX + 'tray');
    B(m, 'rail_w', [3, 0, 0], [3.6, 3, 16], 'tray');
    B(m, 'rail_e_n', [12.4, 0, 0], [13, 3, 3.6], 'tray');
    B(m, 'rail_e_s', [12.4, 0, 12.4], [13, 3, 16], 'tray');
    B(m, 'rail_branch_n', [13, 0, 3], [16, 3, 3.6], 'tray');
    B(m, 'rail_branch_s', [13, 0, 12.4], [16, 3, 13], 'tray');
    B(m, 'floor', [3.6, 0, 0], [12.4, 0.6, 16], 'gal');
    B(m, 'floor_e', [12.4, 0, 3.6], [16, 0.6, 12.4], 'gal');
    B(m, 'cables', [3.6, 0.6, 0], [12.4, 2, 16], 'cab');
    B(m, 'cables_e', [12.4, 0.6, 3.6], [16, 2, 12.4], 'cab');
    return m;
  }
  function trayVertical() {
    const m = mk(TEX + 'tray');
    B(m, 'rail_w', [3, 0, 12.5], [3.6, 16, 16], 'tray');
    B(m, 'rail_e', [12.4, 0, 12.5], [13, 16, 16], 'tray');
    for (let y = 1; y < 16; y += 4) B(m, `rung_${y}`, [3.6, y, 15.4], [12.4, y + 1, 16], 'gal');
    B(m, 'cables', [3.6, 0, 13.4], [12.4, 16, 15.4], 'cab');
    for (let y = 3; y < 16; y += 6) B(m, `tie_${y}`, [3.6, y, 13.2], [12.4, y + 0.4, 13.4], 'rubber');
    return m;
  }

  // ---------------------------------------------------------------- access
  // Cage ladder against the south: stringers and rungs, the safety hoops tied by vertical bars.
  function cageLadder() {
    const m = mk('disconnector/galvanised');
    for (const x of [4, 11.4]) B(m, `stringer_${x}`, [x, 0, 13.6], [x + 0.6, 16, 14.4], 'gal');
    for (let y = 1; y < 16; y += 3) B(m, `rung_${y}`, [4.6, y, 13.8], [11.4, y + 0.4, 14.2], 'gal');
    B(m, 'hoop_n', [1, 8, 1], [15, 8.6, 1.6], 'gal');
    B(m, 'hoop_w', [1, 8, 1.6], [1.6, 8.6, 14], 'gal');
    B(m, 'hoop_e', [14.4, 8, 1.6], [15, 8.6, 14], 'gal');
    for (const [x, z] of [[1, 1], [14.4, 1], [7.7, 1], [1, 7.5], [14.4, 7.5]]) B(m, `bar_${x}_${z}`, [x, 0, z], [x + 0.6, 16, z + 0.6], 'gal');
    return m;
  }
  // Curb stone: a concrete kerb with a chamfered top edge and painted black-and-white bands.
  function curb() {
    const m = mk('plant/concrete');
    B(m, 'kerb', [0, 0, 5], [16, 5, 11], 'conc');
    B(m, 'chamfer', [0, 5, 6], [16, 6, 11], 'conc');
    B(m, 'band_w', [0, 0, 4.95], [8, 5, 5], 'light', { hide: ['south'] });
    B(m, 'band_b', [8, 0, 4.95], [16, 5, 5], 'rubber', { hide: ['south'] });
    return m;
  }
  // Floor grating at the top of the block on its bearer bars, and the stair step with its yellow nosing.
  function grating() {
    const m = mk('steelmaking/grating');
    B(m, 'grating', [0, 15, 0], [16, 16, 16], 'grat');
    for (const x of [0.4, 15]) B(m, `bearer_${x}`, [x, 12, 0], [x + 0.6, 15, 16], 'gal');
    return m;
  }
  function gratingStep() {
    const m = mk('steelmaking/grating');
    B(m, 'tread_lo', [0, 7, 0], [16, 8, 8], 'grat');
    B(m, 'tread_hi', [0, 15, 8], [16, 16, 16], 'grat');
    B(m, 'nosing_lo', [0, 7, -0.01], [16, 8, 1], 'yel');
    B(m, 'nosing_hi', [0, 15, 7.99], [16, 16, 9], 'yel');
    for (const x of [0, 15.4]) B(m, `stringer_${x}`, [x, 0, 0], [x + 0.6, 16, 16], 'gal', { rot: undefined });
    return m;
  }
  // Handrail: posts, top rail and knee rail, toe board.
  function handrail(mat) {
    const m = mk(mat === 'yel' ? 'plant/yellow' : 'disconnector/galvanised');
    for (const x of [0.6, 14.8]) B(m, `post_${x}`, [x, 0, 7.2], [x + 0.6, 16, 7.8], mat);
    B(m, 'top_rail', [0, 15.4, 7], [16, 16.4, 8], mat);
    B(m, 'knee_rail', [0, 8, 7.2], [16, 8.6, 7.8], mat);
    B(m, 'toe_board', [0, 0, 7.3], [16, 1.6, 7.7], mat);
    return m;
  }

  // ---------------------------------------------------------------- signs and wall pieces
  function sign(id) {
    const m = mk('decor/' + id);
    B(m, 'plate', [2, 5, 15.4], [14, 11, 16], 'en', { face: { north: { tex: 'decor/' + id, uv: [0, 0, 16, 16] } } });
    B(m, 'rim_t', [1.8, 10.8, 15.3], [14.2, 11.2, 16], 'frame');
    B(m, 'rim_b', [1.8, 4.8, 15.3], [14.2, 5.2, 16], 'frame');
    for (const x of [2.6, 13]) B(m, `screw_${x}`, [x, 7.6, 15.3], [x + 0.4, 8, 15.4], 'bright');
    return m;
  }
  function poster(large) {
    const id = large ? 'safety_poster_large' : 'safety_poster', h = large ? 32 : 16;
    const m = mk('decor/' + id);
    B(m, 'sheet', [0.4, 0.4, 15.75], [31.6, h - 0.4, 16], 'light', { face: { north: { tex: 'decor/' + id, uv: [0, 0, 16, 16] } } });
    B(m, 'rail_t', [0, h - 0.8, 15.5], [32, h, 16], 'wood');
    B(m, 'rail_b', [0, 0, 15.5], [32, 0.8, 16], 'wood');
    return m;
  }
  function clock() {
    const m = mk(TEX + 'clock');
    B(m, 'case', [2, 2, 15], [14, 14, 16], 'rubber');
    B(m, 'bezel', [1.6, 1.6, 14.6], [14.4, 14.4, 15], 'bright');
    m.plate('face', [2.4, 2.4, 14.5], [13.6, 13.6, 14.6], 'rubber', 'north', TEX + 'clock', { hide: ['south'] });
    return m;
  }

  // ---------------------------------------------------------------- process odds
  // LRW evaporator: a stainless natural-circulation evaporator with its heating calandria (steam red), the
  // separator with a sight glass on top, the condensate and concentrate lines, on a frame.
  function evaporator() {
    const m = mk('electronics/ss');
    B(m, 'frame', [0.4, 0, 2], [15.6, 1.4, 14], 'frame');
    m.prismY('calandria', [6, 8], 3.4, 1.4, 9, 'ss', {});
    m.prismY('steam_jacket', [6, 8], 3.7, 3, 7, 'p_steam', {});
    m.prismY('separator', [6, 8], 4.6, 9, 16, 'ss', { ends: ['up'] });
    B(m, 'sight', [5.2, 11, 3.2], [6.8, 14, 3.5], 'glass');
    B(m, 'vapour', [5.4, 16, 7.4], [6.6, 17.5, 8.6], 'p_steam');
    B(m, 'condenser', [11, 9, 4], [15, 15, 12], 'ss');
    B(m, 'vapour_line', [6.6, 14, 7.4], [11, 15.2, 8.6], 'p_steam');
    B(m, 'concentrate', [9.4, 1.4, 7.4], [15, 2.6, 8.6], 'p_acid');
    B(m, 'condensate', [12.4, 1.4, 4.6], [13.6, 9, 5.8], 'p_water');
    return m;
  }
  // Oil seep: a low mound of oil-soaked sand with a black pool and a sheen.
  function oilSeep() {
    const m = mk(TEX + 'oil');
    B(m, 'mound', [0, 0, 0], [16, 2, 16], 'oil', { face: { up: { tex: TEX + 'oil', uv: [0, 0, 16, 16] } } });
    B(m, 'pool', [4, 2, 5], [12, 2.4, 12], 'rubber');
    B(m, 'lip', [2, 2, 2], [6, 3, 6], 'oil');
    B(m, 'lip2', [11, 2, 10], [15, 3.4, 14], 'oil');
    return m;
  }

  const BUILDS = {
    cable_tray: { model: () => tray(false) }, cable_tray_cables: { model: () => tray(true) },
    cable_tray_corner: { model: trayCorner }, cable_tray_tee: { model: trayTee }, cable_tray_vertical: { model: trayVertical },
    cage_ladder: { model: cageLadder }, curb: { model: curb }, grating: { model: grating }, grating_step: { model: gratingStep },
    handrail: { model: () => handrail('yel') }, handrail_galvanized: { model: () => handrail('gal') },
    room_sign: { model: () => sign('room_sign') }, room_sign_control: { model: () => sign('room_sign_control') },
    room_sign_electrical: { model: () => sign('room_sign_electrical') }, room_sign_evac: { model: () => sign('room_sign_evac') },
    room_sign_pump: { model: () => sign('room_sign_pump') },
    safety_poster: { model: () => poster(false) }, safety_poster_large: { model: () => poster(true) },
    wall_clock: { model: clock },
    evaporator: { model: evaporator, cat: 'conversion' }, oil_seep: { model: oilSeep, cat: 'oil_geology' },
  };

  window.DEC = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    preview(root, ids, dx) {
      const m = BUILDS[ids[0]].model();
      ids.slice(1).forEach((id, i) => m.merge(BUILDS[id].model(), (i + 1) * dx, 0, 0, `m${i}_`));
      return PCART.realize(root, m, 'preview');
    },
    // Synchronous: Blockbench throttles timers while its window is hidden.
    exportAll(root, ids) {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) {
        ModelProject.all.slice().forEach((p) => p.close(true));
        PCART.realize(root, BUILDS[id].model(), id);
        out[id] = PCART.save(root, BUILDS[id].cat || 'decor', id, BUILDS[id].java);
        while (Dialog.open) Dialog.open.close();
      }
      return out;
    },
  };
})();
