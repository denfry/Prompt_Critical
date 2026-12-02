// MES server: a 42U 19-inch rack, hand-authored for Blockbench. Replaces the borrowed historian_server model.
// Load inside Blockbench desktop, after pcart.js and plantkit.js:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/automation/mes_server.author.js', 'utf8'))
//   MES.paint('<repo>'); MES.build('<repo>', id); MES.save('<repo>', id)   for mes_server, mes_server_busy
//
// 1x2x1 (local y 0..32), controller below, facade north. Grey enamel cabinet on a plinth with a perforated front
// door, seen through it: patch panel, network switch, database and application servers, the KVM drawer, a tape
// library and the UPS at the bottom; cable tray on the roof. While the system runs the rack is lit from within.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // The front atlas is 128 px (4 px a unit): idle at x 0, busy at x 64, each 48 x 112 px (12 x 28 units).
  const mk = () => Object.assign(new PCART.Model(Object.assign({}, PLANT.MAT, { rack: { tex: 'mes_server/cabinet', P: 16 } }), {
    parts: PLANT.PARTS, own: { tex: 'mes_server/front', size: 128, rects: { idle: [0, 0, 48, 112], busy: [64, 0, 48, 112] } },
  }), { particle: 'mes_server/cabinet' });

  // Side and back panels: powder-coated sheet steel, mid grey with a fine orange peel and the slight oil-canning of
  // a thin panel. Two panels a side meet at y 16 of the rack (rows 63/0: the folded edges and the dark gap); a group
  // of stamped louvres near the top of each panel (rows 12..25, y 10..13 and 26..29), hoods pressed out over the
  // slots with dust on them; low down a few scratches to the bare steel and black scuffs from trolley tyres.
  function cabinet() {
    const W = 64, r = rng(1701), H = field(W, W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const peel = fbm(1703, W, W, [4, 2], [0.04, 0.025]), can = fbm(1704, W, W, [64, 32], [1.1, 0.45]), grime = fbm(1705, W, W, [32, 8], [1, 0.4]);
    const kind = new Uint8Array(W * W), dust = new Float32Array(W * W), scuff = new Float32Array(W * W), smudge = new Float32Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) + can(x, y));
    for (const [row, h] of [[61, -0.3], [62, -0.9], [63, -1.8], [0, -2.6], [1, -2.6], [2, -1.4], [3, -0.5]]) {
      for (let x = 0; x < W; x++) { H.add(x, row, h); if (row < 2) kind[I(x, row)] = 1; }
    }
    for (const ly of [11, 14, 17, 20, 23]) for (const lx of [12, 20, 38, 46]) {   // 6 px hoods, 3 px pitch
      for (let u = 0; u < 6; u++) {
        const e = Math.pow(Math.sin(Math.PI * (u + 0.5) / 6), 0.5);
        H.add(lx + u, ly, 1.1 * e); dust[I(lx + u, ly)] = 0.6 * e;               // 1 px lit hood
        if (e > 0.5) { kind[I(lx + u, ly + 1)] = 2; H.add(lx + u, ly + 1, -0.8 * e); }   // 1 px dark slot under it
      }
    }
    for (let k = 0; k < 3; k++) {                     // scratches through the coat, fading out along the stroke
      let x = Math.floor(r() * W), y = 46 + r() * 14;
      const len = 6 + Math.floor(r() * 9), dy = (r() - 0.5) * 0.25, a = 0.3 + r() * 0.3;
      for (let t = 0; t < len; t++, x++, y += dy) { scuff[I(x, Math.round(y))] = a * Math.sin(Math.PI * (t + 0.5) / len); H.add(x, Math.round(y), -0.2); }
    }
    for (const cx of [6, 7, 8, 9, 10, 54, 55, 56, 57, 58]) for (let k = 0; k < 7; k++) {   // hand smudges at the lift edges
      const y = 30 + Math.floor(r() * 20); if (r() < 0.5) smudge[I(cx, y)] = 0.1 + r() * 0.08;
    }
    return bake(H, (x, y) => {
      const i = I(x, y);
      if (kind[i] === 1) return [40, 42, 44];
      if (kind[i] === 2) return [26, 28, 30];
      let c = shade([126, 130, 132], 1 - clamp01(grime(x, y) + 0.2) * 0.08);
      if (dust[i]) c = mix(c, [152, 148, 138], dust[i] * 0.35);
      if (scuff[i]) c = mix(c, [176, 178, 178], scuff[i]);
      if (smudge[i]) c = mix(c, [96, 98, 100], smudge[i]);
      c = add(c, 7 * Math.sin((x + y) * Math.PI / 32));    // broad diagonal sheen of the wavy sheet
      return c;
    }, 0.6, { cavity: 0.1, gloss: 0.08 });
  }

  // Rack front seen through the perforated door, 48 x 112 px (1U = 44.45 mm = 2.84 px). Behind the door, from the
  // top: patch panel with blue cords, brush cable manager, access switch with its port LEDs, a blank, four 2U
  // database servers (upright 2.5-inch drive carriers with activity LEDs, the power and blue ID lamps, handles on the
  // ears), the KVM drawer, two 2U application servers with silver bezels, a vented blank, the 4U tape library with
  // its cartridge window and LCD, six empty units where the rails and the rear cords show, the 3U UPS with its
  // display, its 3U battery pack, a blank; patch cords run down the vertical manager on the left. The door: grey
  // powder-coated steel, a fine screen of sub-pixel perforation inside a solid margin, the swing handle and lock on the
  // right stile with finger grease round it, dust caught on the perforation low down where the servers draw their
  // air in. Idle: everything dark but the UPS (amber, on standby); busy: lit from within, the LEDs glow through.
  const U = 2.84;
  function rackFront(fr, ox, busy) {
    const DW = 48, DH = 112, q = rng(1702), bg = new Array(DW * DH), glow = new Float32Array(DW * DH * 3), isLed = new Uint8Array(DW * DH);
    const yU = (k) => 3 + Math.round(k * U);
    const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < DW && y < DH) bg[y * DW + x] = c; };
    const box = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, c); };
    const panel = (x, y, w, h, c) => {               // a front panel: lit top edge, shaded bottom edge
      box(x, y, w, h, c);
      for (let i = 0; i < w; i++) { set(x + i, y, add(c, 18)); set(x + i, y + h - 1, add(c, -12)); }
      for (let j = 1; j < h - 1; j++) set(x, y + j, add(c, 8));
    };
    const light = (x, y, col, k) => {                // an LED: its pixel and its glow on the parts and the door
      set(x, y, col); if (x >= 0 && y >= 0 && x < DW && y < DH) isLed[y * DW + x] = 1;
      for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
        const xx = x + i, yy = y + j;
        if ((i || j) && xx >= 0 && yy >= 0 && xx < DW && yy < DH) {
          const f = k * 0.5 * Math.exp(-(i * i + j * j) / 2.2);
          for (let c = 0; c < 3; c++) glow[(yy * DW + xx) * 3 + c] += col[c] * f;
        }
      }
    };
    const led = (x, y, on, col) => (on ? light(x, y, col, busy ? 1 : 0.7) : set(x, y, [36, 40, 36]));
    const GREEN = [96, 255, 120], AMBER = [255, 186, 60], BLUE = [96, 164, 255];
    const ears = (y, h) => { for (let j = 1; j < h - 1; j++) { set(7, y + j, [146, 148, 152]); set(40, y + j, [146, 148, 152]); } };

    box(0, 0, DW, DH, [16, 17, 19]);
    for (const rx of [6, 40]) for (let y = 3; y < 109; y++) { set(rx, y, [86, 88, 90]); set(rx + 1, y, [66, 68, 70]); }
    for (let k = 0; k < 37; k++) for (const rx of [6, 41]) set(rx, yU(k) + 1, [22, 22, 24]);
    // vertical cable manager on the left: patch cords in a loose bundle, hook-and-loop ties
    box(2, 3, 4, 106, [22, 23, 25]);
    for (const [cx, col] of [[2.6, [52, 92, 168]], [3.4, [60, 102, 178]], [4.2, [196, 168, 60]], [5.0, [118, 118, 122]]]) {
      for (let y = 4; y < 108; y++) { const x = Math.round(cx + 0.45 * Math.sin(y / 9 + cx * 2)); set(x, y, shade(col, x < cx ? 1.08 : 0.88)); }
    }
    for (let y = 14; y < 108; y += 17) for (let x = 2; x < 6; x++) set(x, y, [12, 12, 14]);
    // rear cords in the empty units
    for (const cx of [15, 29]) for (let y = yU(22); y < yU(28); y++) set(cx + (y % 9 < 4 ? 0 : 1), y, [36, 37, 40]);

    let y = yU(0), h = yU(1) - y;                     // patch panel
    panel(6, y, 36, h, [30, 31, 34]);
    for (let i = 0; i < 12; i++) {
      const x = 10 + i * 2 + (i >= 6 ? 2 : 0), plug = q() < 0.65;
      set(x, y + 1, plug ? [64, 106, 184] : [8, 8, 10]);
      if (plug) set(x, y + 2, [54, 92, 164]);
    }
    y = yU(1); h = yU(2) - y;                         // brush cable manager with the cords running to the left
    panel(6, y, 36, h, [26, 27, 29]);
    for (let x = 9; x < 38; x++) set(x, y + 1, [10, 10, 12]);
    for (let x = 6; x < 34; x++) { if (q() < 0.85) set(x, y + 1, [58, 98, 174]); if (x < 22 && q() < 0.7) set(x, y + 2, [190, 162, 58]); }
    y = yU(2); h = yU(3) - y;                         // access switch: ports with their link LEDs
    panel(6, y, 36, h, [50, 52, 56]);
    for (let x = 10; x < 34; x++) {
      if ((x - 10) % 3 === 2) { const on = q(), c = q() < 0.85 ? GREEN : AMBER; led(x, y + 1, busy && on < 0.8, c); } else set(x, y + 1, [12, 12, 14]);
    }
    led(36, y + 1, busy, GREEN); ears(y, h);
    y = yU(3); h = yU(4) - y;                         // blank
    panel(6, y, 36, h, [28, 29, 31]); set(7, y + 1, [72, 72, 74]); set(40, y + 1, [72, 72, 74]);
    for (let s = 0; s < 4; s++) {                     // 2U database servers
      y = yU(4 + 2 * s); h = yU(6 + 2 * s) - y;
      panel(6, y, 36, h, [58, 60, 64]); ears(y, h);
      for (let d = 0; d < 8; d++) {
        const x = 10 + d * 3, act = q(), blue = q() < 0.15;
        for (let j = 1; j < h - 1; j++) { set(x, y + j, [80, 82, 86]); set(x + 1, y + j, [70, 72, 76]); set(x + 2, y + j, [30, 31, 34]); }
        set(x + 1, y + h - 2, [44, 45, 48]);
        led(x, y + 1, busy && act < 0.85, blue ? BLUE : GREEN);
      }
      set(35, y + 2, [128, 130, 134]); led(36, y + 2, busy, GREEN); led(36, y + 4, busy && s === 1, BLUE);
    }
    y = yU(12); h = yU(13) - y;                       // KVM drawer
    panel(6, y, 36, h, [24, 25, 27]);
    for (let x = 18; x < 30; x++) set(x, y + 1, [112, 114, 118]);
    led(37, y + 1, busy, GREEN);
    for (let s = 0; s < 2; s++) {                     // 2U application servers, silver bezels
      y = yU(13 + 2 * s); h = yU(15 + 2 * s) - y;
      panel(6, y, 36, h, [112, 116, 120]); ears(y, h);
      for (let d = 0; d < 4; d++) {
        const x = 10 + d * 3, act = q();
        for (let j = 1; j < h - 1; j++) { set(x, y + j, [70, 72, 76]); set(x + 2, y + j, [36, 37, 40]); set(x + 1, y + j, [62, 64, 68]); }
        led(x, y + 1, busy && act < 0.7, GREEN);
      }
      for (let j = 1; j < h - 1; j += 2) for (let x = 24; x < 36; x++) set(x, y + j, [44, 46, 50]);
      led(37, y + 1, busy, GREEN);
    }
    y = yU(17); h = yU(18) - y;                       // vented blank
    panel(6, y, 36, h, [30, 31, 33]);
    for (let x = 10; x < 38; x++) if ((x - 10) % 4 < 3) set(x, y + 1, [12, 12, 14]);
    y = yU(18); h = yU(22) - y;                       // tape library
    panel(6, y, 36, h, [44, 46, 50]); ears(y, h);
    box(10, y + 2, 20, h - 5, [18, 22, 26]);
    for (let x = 11; x < 29; x += 3) {
      const band = [[70, 110, 190], [200, 120, 50], [80, 160, 90], [190, 190, 180]][Math.floor(q() * 4)];
      for (let j = 3; j < h - 4; j++) set(x, y + j, j === 3 ? [196, 196, 188] : (j === 4 ? band : [40, 42, 46]));
      set(x + 1, y + 3, [150, 150, 144]);
    }
    for (let j = 2; j < h - 3; j++) set(10 + Math.max(0, 12 - j), y + j, [60, 66, 72]);     // a reflection in the glass
    box(32, y + 2, 6, 3, busy ? [112, 184, 140] : [34, 42, 38]);
    if (busy) for (const x of [33, 34, 36]) set(x, y + 3, [40, 80, 56]);
    for (const x of [32, 34, 36]) set(x, y + 6, [96, 98, 102]);
    for (let x = 11; x < 17; x++) set(x, y + h - 2, [120, 122, 126]);
    for (let x = 22; x < 28; x++) set(x, y + h - 2, [120, 122, 126]);
    led(38, y + 2, busy, GREEN);
    y = yU(28); h = yU(31) - y;                       // UPS
    panel(6, y, 36, h, [34, 36, 38]); ears(y, h);
    box(10, y + 2, 10, 4, busy ? [150, 196, 226] : [30, 40, 46]);
    if (busy) for (const [x, j] of [[11, 3], [12, 3], [14, 3], [15, 3], [17, 3], [11, 4], [13, 4], [16, 4], [18, 4]]) set(x, y + j, [52, 76, 96]);
    led(22, y + 2, true, busy ? GREEN : AMBER); led(22, y + 4, false, AMBER);
    set(24, y + 3, [104, 106, 110]); set(25, y + 3, [80, 82, 86]);
    for (let j = 1; j < h - 1; j += 2) for (let x = 28; x < 38; x++) set(x, y + j, [18, 18, 20]);
    y = yU(31); h = yU(34) - y;                       // battery pack
    panel(6, y, 36, h, [34, 36, 38]); ears(y, h);
    for (let j = 2; j < h - 1; j += 2) for (let x = 16; x < 38; x++) set(x, y + j, [18, 18, 20]);
    box(10, y + 2, 4, 2, [178, 178, 172]);
    y = yU(34); h = yU(35) - y;                       // blank
    panel(6, y, 36, h, [28, 29, 31]);

    // the door: perforated field (round holes, 4 px pitch, staggered rows) in a solid margin, handle on the right
    const sheen = fbm(1706, 64, 128, [32, 8], [1, 0.4]), grease = fbm(1707, 64, 128, [8, 4], [1, 0.6]);
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
      const k = y * DW + x, g = [glow[k * 3], glow[k * 3 + 1], glow[k * 3 + 2]];
      let d = shade([84, 88, 92], 1.03 - 0.06 * x / DW - 0.06 * y / DH + sheen(x, y) * 0.05);
      const low = smooth(64, 108, y) * clamp01(0.5 + sheen(x * 2, y * 2));
      if (x > 1 && x < 41) d = mix(d, [146, 142, 134], low * 0.3);                         // dust drawn onto the door
      if (x > 37 && y > 40 && y < 68) d = mix(d, [70, 72, 76], clamp01(grease(x, y) * 1.4) * 0.25);
      // a 65-75% open perforated door is a fine screen at this scale (5 mm holes, 7 mm pitch: under a pixel)
      const field = x >= 2 && x <= 41 && y >= 3 && y <= 108;
      const open = field ? clamp01(0.66 + sheen(x * 3, y * 3) * 0.04) : 0;
      const ripple = field ? (((x + 2 * ((y >> 1) & 1)) & 3) < 2 ? 3 : -3) : 0;
      d = add(d, ripple);
      const cov = isLed[k] ? Math.max(open, 0.88) : open;
      const ins = shade(bg[k], busy ? 0.95 : 0.8);
      let c = mix(d, [ins[0] + g[0], ins[1] + g[1], ins[2] + g[2]], cov);
      if (cov < 1) c = [c[0] + g[0] * 0.22 * (1 - cov), c[1] + g[1] * 0.22 * (1 - cov), c[2] + g[2] * 0.22 * (1 - cov)];
      if (y === 0 || x === 0) c = add(c, 10);
      if (y === DH - 1 || x === DW - 1) c = add(c, -14);
      put(fr, ox + x, y, c);
    }
    // the swing handle in its recess on the stile, the lock cylinder above the lever
    for (let y = 45; y < 64; y++) for (let x = 42; x < 46; x++) {
      let c = [44, 46, 48];
      if (y === 45 || x === 42) c = [30, 31, 33];
      if (y === 63 || x === 45) c = [120, 122, 126];
      put(fr, ox + x, y, c);
    }
    for (let y = 49; y < 62; y++) { put(fr, ox + 43, y, [64, 64, 68]); put(fr, ox + 44, y, [28, 28, 31]); }
    put(fr, ox + 43, 47, [190, 192, 196]); put(fr, ox + 44, 47, [150, 152, 156]); put(fr, ox + 43, 48, [140, 142, 146]); put(fr, ox + 44, 48, [60, 60, 62]);
    for (let y = 46; y < 64; y++) put(fr, ox + 46, y, mix([84, 88, 92], [36, 38, 40], 0.35));
  }

  function paint(root) {
    const dir = path.join(root, PCART.ASSETS, 'textures/block/mes_server');
    writePng(cabinet(), path.join(dir, 'cabinet.png'));
    const fr = img(128, 128);
    rackFront(fr, 0, false);
    rackFront(fr, 64, true);
    writePng(fr, path.join(dir, 'front.png'));
    return 2;
  }

  function rack(busy) {
    const m = mk();
    m.box('plinth', [1, 0, 1.5], [15, 1, 14.5], 'frame', {});
    m.box('cabinet', [1, 1, 1.5], [15, 30.5, 14.5], 'rack', {});
    m.box('top', [0.8, 30.5, 1.3], [15.2, 31, 14.7], 'frame', {});
    m.box('door_frame', [1, 1, 1.2], [15, 30.5, 1.5], 'frame', { hide: ['south'] });
    m.decal(busy ? 'glow_front' : 'front', [2, 1.6, 1.1], [14, 29.6, 1.2], 'frame', 'north', busy ? 'own.busy' : 'own.idle',
      { hide: ['south', 'east', 'west', 'up', 'down'] });
    for (const y of [4, 26]) m.box(`hinge_${y}`, [0.7, y, 1.2], [1.1, y + 1.4, 1.8], 'st', { split: '' });
    m.decal('tag', [5, 30.6, 1.2], [11, 31.1, 1.3], 'frame', 'north', 'tag', { hide: ['south'] });
    // cable tray on the roof with the bundle dropping in at the back
    m.box('tray', [3, 31, 3], [13, 31.6, 13], 'frame', { split: '' });
    for (const x of [3, 12.6]) m.box(`tray_side_${x}`, [x, 31.6, 3], [x + 0.4, 32, 13], 'frame', { split: '' });
    m.box('cables', [4.5, 31.6, 4], [11, 32, 12.4], 'blue', { split: '' });
    m.box('cable_drop', [6, 30.5, 12.4], [10, 32, 13.6], 'rubber', { split: '' });
    m.box('earth_bar', [13, 2, 14.5], [14.4, 4, 14.8], 'p_water', { split: '' });
    return m;
  }

  const BUILDS = { mes_server: { model: () => rack(false) }, mes_server_busy: { model: () => rack(true) } };
  window.MES = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'automation', id, BUILDS[id].java),
  };
})();
