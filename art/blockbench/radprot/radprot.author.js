// Radiation protection units at real scale (1 block = 1 m, 16 px = 1 m): a hot cell operating station with a lead
// glass window, two CRL Model 8 class master-slave manipulators and a shielded transfer port; a CASTOR V/19 class
// spent fuel cask and its rail transfer cart; the sanitary checkpoint's portal and hand-and-foot contamination
// monitors; four 1 x 1 shield tiles; a NUHOMS class dry storage module.
// Sheet: docs/research/2026-11-24-radprot/radprot-dimensions.md (disk only); the port, pivot and partial list there
// is repeated per unit below, and this header is the final word where they differ.
//
// Load in Blockbench after pcart.js, pcround.js, pcslice.js and core/vver/vverkit.js, then:
//   RP.paint(repo)                                   // the shield tile, glass, lamp and cask textures
//   for k in UNITS: RP.build(repo, k); /* wait */ RP.save(repo, k)
//   for (const p of RP.parts(k)) { RP.buildPartial(repo, k, p); RP.savePartial(repo, k, p) }
//
// Every unit: controller (0, 0, 0), front north.
// hot_cell (hot_cell_real, lit variant hot_cell_real_on with the cell lamps and the window glowing), x -2..2, y 0..3,
//   z -1..2: operator side z -16..0, wall z 0..16, cell z 16..48. Power on the west face of (-2, 0, -1) at
//   (-32, 8, -8); container transfer on the north face of (2, 0, -1) at (40, 16, -16); cell exhaust on the top face of
//   (-2, 3, 2) at (-24, 64, 40); cell drain on the bottom face of (0, 0, 2) at (8, 0, 40). Partials master_handle_l /
//   master_handle_r (grips, turn about x at (x, 23, -6), x = -12 / 28), slave_tong_l / slave_tong_r (jaws, turn about
//   x at (x, 21, 20.5)), transfer_gate (slides y 0..14; stored -16 x). None of them shifted except the gate.
// cask (spent_fuel_cask_real), x -1..1, y 0..5, z -1..1, axis (8, y, 8): lid seal monitoring on the top face of
//   (0, 5, 0) at (8, 96, 8). Partial protective_plate (lifted off by the crane, slides y 0..24; stored -80 y).
// cart (cask_transport_cart_real, loaded variant cask_transport_cart_real_loaded with the cask lying in the cradle,
//   axis along x at (y 36.5, z 8)), x -4..4, y 0..3, z -1..1: power (cable reel) on the east face of (4, 0, 0) at
//   (80, 8, 8). Partials wheelset_0..3: turn about z at (x, 5) for x = -48, -36, 52, 64; stored +56, +44, -44, -56 x
//   (all drawn at x 8).
// portal (portal_monitor_real, alarm variant portal_monitor_real_alarm), x -1..1, y 0..2, z 0: passage is the
//   controller cell, walk along z. Power on the bottom face of (-1, 0, 0) at (-8, 0, 8). Partial status_lamp: beacon
//   shroud, turns about y at (8, 8), y 43..46.4; stored -24 y.
// hand_foot (hand_foot_monitor_real, alarm variant hand_foot_monitor_real_alarm), x 0, y 0..1, z 0: power on the
//   bottom face of (0, 0, 0) at (8, 0, 12). Partial status_lamp: beacon shroud, turns about y at (8, 12),
//   y 27..30.4; no shift.
// tiles shield_heavy_concrete_real, shield_lead_brick_real, shield_borated_water_tank_real, shield_borated_pe_real:
//   one block each, no ports, no partials.
// dry_storage (dry_storage_module_real), x -1..1, y 0..4, z 0..5: canister transfer on the north face of (0, 1, 0) at
//   (8, 32, 0); air in on the north face of (-1, 0, 0) at (-10, 6, 0) and of (1, 0, 0) at (26, 6, 0); air out on the
//   top face of (-1, 4, 4) at (-10, 80, 76) and of (1, 4, 4) at (26, 80, 76). Partial door (slides z 0..-24 when
//   removed; stored -16 y).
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
  const MAT = Object.assign({}, PCVV.MAT, {
    frame: { tex: 'plant/structure', P: 16 }, blue: { tex: 'plant/blue', P: 16 },
    hc: { tex: 'radprot/heavy_concrete', P: 16 }, lead: { tex: 'radprot/lead_brick', P: 16 },
    bwt: { tex: 'radprot/borated_water_tank', P: 16 }, bpe: { tex: 'radprot/borated_pe', P: 16 },
    glass: { tex: 'radprot/lead_glass', P: 16 }, lamp: { tex: 'radprot/lamp', P: 16 }, cask: { tex: 'radprot/cask', P: 16 },
  });
  const mk = (p) => Object.assign(new PCART.Model(MAT, { pl: PCVV.ATLAS.pl }), { particle: p || 'vver/paint' });

  // ------------------------------------------------------------------ textures (64 px per block)
  function paint(root) {
    const { img, put, mix, rng, writePng } = PCART, { wrap, smooth, fbm, field, bake, shade, cells } = PCART.relief;
    const { dab, smear, streaks, enamel, mix2, wd } = RL;
    const out = (n, im) => writePng(im, require('path').join(root, PCART.ASSETS, 'textures/block/radprot', n + '.png'));
    const W = 64;
    // magnetite heavy concrete: a cement paste of dark brown-grey holding black magnetite and rusty hematite aggregate,
    // bug holes where the vibrator missed, a fin where two form panels meet, two tie holes with a rust run from the cones.
    {
      const r = rng(301), H = field(W, W), R = field(W, W), agg = cells(W, W, 110, 302), paste = fbm(303, W, W, [32, 16, 8], [1, 0.6, 0.3]), ply = streaks(r, W, W, 2, 16);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const c = agg(x, y), isAgg = c.site.v < 0.35 && c.d < 1.3 + c.site.u * 1.6;
        H.set(x, y, (isAgg ? 0.25 + c.site.u * 0.15 : 0) + paste(x, y) * 0.4 + (ply(x, y) - 0.5) * 0.12 + (Math.abs(wd(y - 32, 64)) < 0.8 ? 0.35 : 0));
      }
      for (let i = 0; i < 18; i++) dab(H, r() * W, r() * W, 0.6 + r() * 0.9, -1.1);
      for (const [x, y] of [[14, 14], [46, 46]]) { dab(H, x, y, 3.2, -0.7); dab(H, x, y, 1.5, -1); smear(R, x, y + 2, 14, 1.8, 1, r); }
      out('heavy_concrete', bake(H, (x, y) => {
        const c = agg(x, y), isAgg = c.site.v < 0.35 && c.d < 1.3 + c.site.u * 1.6;
        let col = shade([100, 94, 88], 1 + paste(x, y) * 0.16);
        if (isAgg) col = c.site.u < 0.75 ? shade([50, 48, 46], 1 + c.site.u * 0.2) : shade([96, 68, 52], 0.9 + c.site.u * 0.2);
        const ru = Math.min(1, R.at(x, y)); return ru > 0.05 ? mix2(col, [110, 70, 48], ru * 0.5) : col;
      }, 0.8, { cavity: 0.2 }));
    }
    // interlocking lead bricks on edge, 100 x 200 mm faces = 6.4 x 12.8 px, five to a row and ten courses to the tile, half
    // a brick out between courses, V-shaped end joints; soft rolled lead, dented, with a white-grey carbonate bloom.
    {
      const r = rng(311), H = field(W, W), tone = fbm(312, W, W, [16, 8, 4], [1, 0.6, 0.4]), bloom = fbm(313, W, W, [8, 4], [1, 0.7]), S = field(W, W);
      const bt = []; for (let j = 0; j < 10; j++) { const row = []; for (let k = 0; k < 5; k++) row.push(1 + (r() - 0.5) * 0.12); bt.push(row); }
      const rows = []; for (let j = 0; j <= 10; j++) rows.push(Math.round(j * 6.4));
      const at = (x, y) => {
        y = wrap(y, W); let j = 0; while (rows[j + 1] <= y) j++;
        const v = y - rows[j], hh = rows[j + 1] - rows[j], vm = v / hh;
        const off = (j % 2) * 6.4, u = wrap(x - off + (vm < 0.5 ? 0 : 0) , W), uu = u + (v < hh / 2 ? v : hh - 1 - v) * 0.35;
        const k = Math.floor(wrap(uu, W) / 12.8), uk = wrap(uu, W) - k * 12.8;
        return { j, k: Math.min(4, k), v, hh, uk, joint: v === hh - 1 || uk < 1 };
      };
      for (let i = 0; i < 24; i++) dab(S, r() * W, r() * W, 0.8 + r() * 1.4, 1);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const p = at(x, y); let h = p.joint ? -0.8 : 0.6 + (tone(x, y) - 0.5) * 0.25;
        if (!p.joint && (p.v === 0 || p.uk < 2)) h += 0.2;
        H.set(x, y, h - S.at(x, y) * 0.35);
      }
      out('lead_brick', bake(H, (x, y) => {
        const p = at(x, y);
        if (p.joint) return [58, 60, 66];
        let c = shade([116, 120, 128], bt[p.j][p.k] * (1 + (tone(x, y) - 0.5) * 0.12));
        const b = smooth(0.1, 0.4, bloom(x, y)); c = mix2(c, [176, 178, 180], b * 0.3);
        return c;
      }, 0.8, { gloss: 0.15, cavity: 0.15 }));
    }
    // borated water tank: brushed stainless along x, the seam welds of the panel running round its edge: a rippled bead
    // with straw and blue heat tint, a few scratches.
    {
      const r = rng(321), H = field(W, W), S = field(W, W), brush = streaks(r, W, W, 2, 8), tone = fbm(322, W, W, [32, 16, 8], [1, 0.6, 0.3]);
      for (let i = 0; i < 8; i++) { const x0 = r() * W, y0 = r() * W, len = 8 + r() * 20; for (let t = 0; t < len; t++) S.add(x0 + t, y0 + (r() - 0.5) * 0.1, 1); }
      const dist = (x, y) => Math.min(Math.abs(wd(x - 0.5, 64)), Math.abs(wd(y - 0.5, 64)));
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const d = dist(x, y); let h = (brush(x, y) - 0.5) * 0.22 + (tone(x, y) - 0.5) * 0.2 - S.at(x, y) * 0.1;
        if (d < 2.2) h += (1 - d / 2.2) * 0.9 + Math.sin((Math.abs(wd(x - 0.5, 64)) < Math.abs(wd(y - 0.5, 64)) ? y : x) * 1.3 + d * 2) * 0.04;
        H.set(x, y, h);
      }
      out('borated_water_tank', bake(H, (x, y) => {
        const d = dist(x, y); let c = shade([156, 160, 164], 1 + (brush(x, y) - 0.5) * 0.07 + (tone(x, y) - 0.5) * 0.08);
        if (S.at(x, y)) c = shade(c, 1.08);
        if (d < 2.2) c = shade([132, 130, 126], 1);
        else if (d < 4.2) c = mix2(c, [170, 146, 98], 0.45 * (1 - (d - 2.2) / 2));
        else if (d < 6.4) c = mix2(c, [100, 114, 158], 0.25 * (1 - (d - 4.2) / 2.2));
        return c;
      }, 0.8, { gloss: 0.4, cavity: 0.1 }));
    }
    // borated polyethylene: waxy off-white slabs with a faint green, the joints every half metre (rows 0 and 32, column 0)
    // as dirty 1 px gaps, eight countersunk steel bolts with rust weeping from them, a few gouges and scuffs.
    {
      const r = rng(331), H = field(W, W), R = field(W, W), tone = fbm(332, W, W, [32, 16, 8], [1, 0.6, 0.3]), wax = fbm(333, W, W, [8, 4], [1, 0.6]);
      const BOLTS = [[6, 6], [56, 6], [6, 38], [56, 38], [6, 24], [56, 24], [6, 56], [56, 56]];
      for (const [x, y] of BOLTS) { dab(H, x, y, 3, -0.8); smear(R, x, y + 2, 7 + r() * 5, 1, 0.8, r); }
      for (let i = 0; i < 4; i++) { const x0 = r() * W, y0 = r() * W, a = r() * 3, len = 4 + r() * 8; for (let t = 0; t < len; t++) H.add(x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, -0.3); }
      const seam = (x, y) => wrap(y, 32) === 0 || wrap(x, 64) === 0;
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, wax(x, y) * 0.3 + (seam(x, y) ? -0.9 : 0));
      out('borated_pe', bake(H, (x, y) => {
        if (seam(x, y)) return [160, 164, 150];
        for (const [bx, by] of BOLTS) { const q = Math.hypot(x + 0.5 - bx, y + 0.5 - by); if (q < 1.4) return q < 0.5 ? [200, 200, 196] : [116, 120, 122]; if (q < 2.4) return [128, 132, 126]; }
        let c = shade([214, 220, 204], 1 + tone(x, y) * 0.08);
        const ru = Math.min(1, R.at(x, y)); return ru > 0.05 ? mix2(c, [180, 140, 100], ru * 0.5) : c;
      }, 0.8, { gloss: 0.1, cavity: 0.1 }));
    }
    // lead glass: thick dark amber-olive, greener at the slab edge, faint striae, a soft diagonal reflection band and a
    // narrower one beside it, a few seeds.
    {
      const r = rng(341), im = img(W, W), stria = fbm(342, W, W, [16, 8], [1, 0.6]);
      const seeds = []; for (let i = 0; i < 6; i++) seeds.push([Math.floor(r() * W), Math.floor(r() * W)]);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
        const d = Math.abs(wd(x - y - 8, 64)), d2 = Math.abs(wd(x - y - 30, 64));
        let c = mix2(mix2([86, 88, 52], [116, 112, 66], y / 63), [196, 190, 140], 0.55 * (1 - smooth(1.5, 7, d)) + 0.2 * (1 - smooth(0.5, 2.5, d2)));
        c = c.map((v) => v * (1 + stria(x, y) * 0.1));
        put(im, x, y, c);
      }
      for (const [x, y] of seeds) { put(im, x, y, [190, 184, 130]); put(im, x + 1, y, [104, 100, 58]); }
      out('lead_glass', im);
    }
    // lamp diffuser: opal glass, warm white, a soft inner shading and faint swirl of the moulding. Stays bright.
    {
      const r = rng(351), im = img(W, W), sw = fbm(352, W, W, [32, 16], [1, 0.6]), fine = streaks(r, W, W, 2, 8);
      for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) put(im, x, y, [246, 238, 210].map((v) => Math.min(255, v * (1 + sw(x, y) * 0.06 + (fine(x, y) - 0.5) * 0.015))));
      out('lamp', im);
    }
    // cask paint: light grey enamel on cast iron, sand tooth, chipped to the iron with rust, oil.
    out('cask', enamel(64, 361, [168, 170, 166], { chips: 5, oil: 2, sand: 0.14, gloss: 0.12 }));
    return 7;
  }

  // ------------------------------------------------------------------ hot cell
  const ARM_X = [-12, 28];
  function hotCell(on) {
    const m = mk();
    // shield wall with the window hole (x -4..20, y 18..34) and the transfer port hole (x 34..44, y 10..20)
    const wall = [[-32, 0, -4, 64], [20, 0, 34, 64], [44, 0, 48, 64], [-4, 0, 20, 18], [-4, 34, 20, 64], [34, 0, 44, 10], [34, 20, 44, 64]];
    wall.forEach(([x0, y0, x1, y1], i) => {
      m.box(`wall_${i}`, [x0, y0, 0], [x1, y1, 16], 'hc');
      m.box(`liner_${i}`, [x0, y0 + (y0 ? 0 : 0.5), 16], [x1, y1, 16.3], 'bright');
    });
    m.box('wall_cap', [-32, 63.6, -0.4], [48, 64, 16.3], 'st', { split: 'x' });
    // window: oil-filled lead glass slabs in a steel housing
    m.box(on ? 'glow_window' : 'window', [-4, 18, 0.6], [20, 34, 15.4], 'glass', { split: '' });
    for (const [z0, z1, mat] of [[-1.5, 0.6, 'st'], [15.4, 17, 'bright']]) {
      m.box(`win_frame_b_${z0}`, [-6, 16, z0], [22, 18, z1], mat, { split: '' });
      m.box(`win_frame_t_${z0}`, [-6, 34, z0], [22, 36, z1], mat, { split: '' });
      m.box(`win_frame_w_${z0}`, [-6, 18, z0], [-4, 34, z1], mat, { split: '' });
      m.box(`win_frame_e_${z0}`, [20, 18, z0], [22, 34, z1], mat, { split: '' });
    }
    m.box('win_sill', [-6, 14.5, -4], [22, 16, -1.5], 'st', { split: '' });
    m.box('oil_fill', [21, 35, -2.5], [23, 38, -1.5], 'oil', { split: '' });
    // manipulators: through-tubes with collars, master arm on the operator side, slave arm in the cell
    for (const x of ARM_X) {
      m.prism(`tube_${x}`, 'z', [x, 46], 2, -3, 19, 'st', { split: '', ends: ['north', 'south'] });
      m.ring(`collar_op_${x}`, 'z', [x, 46], 3.4, 1.4, -1, 0, 'st');
      m.ring(`collar_cell_${x}`, 'z', [x, 46], 3.4, 1.4, 16.3, 17.3, 'bright');
      m.box(`master_shoulder_${x}`, [x - 2.5, 42, -7.5], [x + 2.5, 50, -3], 'pnt', { split: '' });
      m.box(`master_cw_${x}`, [x - 2, 50, -7], [x + 2, 55, -2], 'ci', { split: '' });
      m.box(`master_arm_${x}`, [x - 1, 24, -7], [x + 1, 42, -5], 'pnt', { split: '' });
      m.box(`master_wrist_${x}`, [x - 1.3, 22.6, -7.2], [x + 1.3, 24, -4.8], 'st', { split: '' });
      m.box(`slave_shoulder_${x}`, [x - 2.5, 42, 17.3], [x + 2.5, 50, 21.5], 'bright', { split: '' });
      m.box(`slave_arm_${x}`, [x - 1, 22, 19], [x + 1, 42, 21], 'bright', { split: '' });
      m.box(`slave_boot_${x}`, [x - 1.4, 26, 18.6], [x + 1.4, 34, 21.4], 'yel', { split: '' });
    }
    // transfer port: lined tunnel, gate rails (the gate is a partial), roller tables both sides
    m.box('port_lining_b', [34, 10, 0], [44, 10.4, 16], 'st', { split: '' });
    m.box('port_lining_t', [34, 19.6, 0], [44, 20, 16], 'st', { split: '' });
    for (const x of [33, 44]) m.box(`gate_rail_${x}`, [x, 8, -3], [x + 1, 38, 0], 'st', { split: '' });
    m.box('gate_rail_top', [33, 38, -3], [45, 39, 0], 'st', { split: '' });
    m.box('gate_motor', [36, 39, -3], [42, 43, 0], 'motor', { split: '' });
    for (const [z0, z1, tag] of [[-15.5, -3, 'op'], [16.3, 30, 'cell']]) {
      m.box(`roller_frame_w_${tag}`, [34, 8.6, z0], [35, 9.6, z1], 'st', { split: '' });
      m.box(`roller_frame_e_${tag}`, [43, 8.6, z0], [44, 9.6, z1], 'st', { split: '' });
      for (let z = z0 + 1; z < z1 - 0.5; z += 2) m.prism(`roller_${tag}_${z}`, 'x', [9.6, z], 0.5, 35, 43, 'bright', { split: '' });
      for (const z of [z0 + 0.5, z1 - 1.5]) for (const x of [34, 43]) m.box(`roller_leg_${tag}_${x}_${z}`, [x, 0, z], [x + 1, 8.6, z + 1], 'st', { split: '' });
    }
    // operator side: power box and conduit, intercom, trefoil, maker plate
    m.box('power_box', [-31.9, 4, -12], [-27, 12, -4], 'pnt', { split: '' });
    m.box('power_conduit', [-30, 12, -6], [-29, 40, -5], 'dark', { split: '' });
    m.box('intercom', [-26, 20, -1], [-20, 30, 0], 'dark', { split: '' });
    m.box(on ? 'glow_intercom_lamp' : 'intercom_lamp', [-24, 27, -1.3], [-22, 28.5, -1], on ? 'gw' : 'dark', { split: '' });
    m.decal('sign', [35, 46, -0.6], [43, 54, 0], 'hc', 'north', 'pl.sign');
    m.decal('plate', [-26, 34, -0.6], [-18, 38, 0], 'hc', 'north', 'pl.maker');
    // cell: floor, drain, table and a lead pot, lamps on the wall top, exhaust duct
    m.box('cell_floor', [-32, 0, 16.3], [48, 0.5, 48], 'bright');
    m.box('drain', [5, 0.5, 37], [11, 0.6, 43], 'grate', { split: '' });
    m.box('table_top', [-8, 11, 24], [24, 12.5, 36], 'bright', { split: '' });
    for (const [x, z] of [[-7, 25], [22, 25], [-7, 34], [22, 34]]) m.box(`table_leg_${x}_${z}`, [x, 0.5, z], [x + 1, 11, z + 1], 'st', { split: '' });
    m.cylY('lead_pot', [8, 30], 2.4, 12.5, 16.5, 'lead');
    m.prismY('lead_pot_lid', [8, 30], 2.6, 16.5, 17.2, 'st', { ends: ['up'] });
    for (const x of [-20, 24]) {
      m.box(`lamp_housing_${x}`, [x, 56, 16.3], [x + 8, 60, 21], 'st', { split: '' });
      m.box(on ? `glow_lamp_${x}` : `lamp_${x}`, [x + 0.6, 55.6, 16.8], [x + 7.4, 56, 20.4], on ? 'lamp' : 'st', { split: '' });
    }
    m.box('exhaust_duct', [-28, 40, 36], [-20, 63.9, 44], 'st', { split: 'y' });
    m.box('exhaust_hood', [-30, 36, 34], [-18, 40, 46], 'st', { split: '' });
    m.box('exhaust_filter', [-29, 50, 35], [-19, 54, 45], 'pnt', { split: '' });
    return m;
  }
  const masterHandle = (x) => () => {
    const m = mk();
    m.box(`grip_${x}`, [x - 0.8, 17, -7.6], [x + 0.8, 22.6, -6], 'dark', { split: '' });
    m.box(`trigger_${x}`, [x - 0.3, 19, -8.4], [x + 0.3, 20.6, -7.6], 'red', { split: '' });
    m.box(`bar_${x}`, [x - 1.8, 21.6, -8], [x + 1.8, 22.6, -5], 'st', { split: '' });
    return m;
  };
  const slaveTong = (x) => () => {
    const m = mk();
    m.box(`tong_body_${x}`, [x - 1.2, 18, 19.4], [x + 1.2, 21, 22.2], 'st', { split: '' });
    m.box(`jaw_a_${x}`, [x - 1.2, 13.4, 20.2], [x - 0.4, 18, 21.4], 'bright', { split: '' });
    m.box(`jaw_b_${x}`, [x + 0.4, 13.4, 20.2], [x + 1.2, 18, 21.4], 'bright', { split: '' });
    return m;
  };
  function transferGate() {
    const m = mk();
    m.box('gate', [34, 8, -2.6], [44, 22, -0.4], 'pnt', { split: '' });
    m.box('gate_handle', [37, 13, -3], [41, 14, -2.6], 'st', { split: '' });
    m.decal('gate_sign', [37, 16, -2.8], [41, 20, -2.6], 'pnt', 'north', 'pl.sign');
    return m;
  }

  // ------------------------------------------------------------------ cask (standing)
  const FIN_Y = []; for (let y = 14; y < 80; y += 4) if (y < 42 || y > 58) FIN_Y.push(y);
  function cask() {
    const m = mk();
    m.prismY('base', [8, 8], 18.6, 0, 3, 'cask', { ends: ['down'] });
    m.cylY('body', [8, 8], 17.4, 3, 89, 'cask');
    for (const y of FIN_Y) m.ringY(`fin_${y}`, [8, 8], 19.5, 2.2, y, y + 1.4, 'cask');
    for (const y of [10, 84]) for (const s of [1, -1]) {
      const x0 = s > 0 ? 25.2 : -9.2 - 5.8;
      m.box(`trunnion_${y}_${s}`, [x0, y - 2.9, 5.1], [x0 + 5.8, y + 2.9, 10.9], 'forged', { split: '' });
    }
    m.prismY('lid', [8, 8], 18.6, 89, 91, 'forged', { ends: ['up'] });
    for (let k = 0; k < 24; k++) {
      const a = k * Math.PI / 12, x = 8 + 17.6 * Math.cos(a), z = 8 + 17.6 * Math.sin(a);
      m.box(`bolt_${k}`, [x - 0.5, 91, z - 0.5], [x + 0.5, 91.8, z + 0.5], 'st', { split: '' });
    }
    m.decal('sign', [4, 46, -9.9], [12, 54, -9.3], 'cask', 'north', 'pl.sign');
    m.decal('plate', [14, 47, -9.9], [20, 50, -9.3], 'cask', 'north', 'pl.maker');
    return m;
  }
  function protectivePlate() {
    const m = mk();
    m.prismY('plate', [8, 8], 16.8, 91.8, 95, 'cask', { ends: ['up', 'down'] });
    for (const s of [1, -1]) m.box(`lug_${s}`, [8 + s * 10 - 1, 95, 7], [8 + s * 10 + 1, 95.9, 9], 'forged', { split: '' });
    return m;
  }

  // ------------------------------------------------------------------ cask transport cart
  const WHEELSETS = [[-48, 56], [-36, 44], [52, -44], [64, -56]];
  function cart(loaded) {
    const m = mk();
    for (const z of [-12, 24]) m.box(`beam_${z}`, [-60, 7, z], [76, 12, z + 4], 'yel', { split: 'x' });
    for (const x of [-58, -20, 10, 40, 72]) m.box(`cross_${x}`, [x, 8, -8], [x + 2, 12, 24], 'yel', { split: '' });
    m.box('deck', [-60, 12, -14], [76, 13, 30], 'chequer', { split: 'xz' });
    for (const [bx, tag] of [[-42, 'w'], [58, 'e']]) {
      for (const z of [-9, 22.6]) m.box(`bogie_${tag}_${z}`, [bx - 11, 2.5, z], [bx + 11, 7, z + 2.4], 'dark', { split: '' });
      m.box(`bolster_${tag}`, [bx - 3, 6, -9], [bx + 3, 7, 25], 'dark', { split: '' });
    }
    // saddles with felt pads; the cask rests on the side wedges
    for (const x of [-26, 42]) {
      m.box(`saddle_${x}`, [x - 4, 13, -10], [x + 4, 16, 26], 'yel', { split: '' });
      m.box(`wedge_n_${x}`, [x - 4, 16, -10], [x + 4, 23, -4], 'yel', { split: '' });
      m.box(`wedge_s_${x}`, [x - 4, 16, 20], [x + 4, 23, 26], 'yel', { split: '' });
      m.box(`pad_n_${x}`, [x - 3.5, 22, -4], [x + 3.5, 23.4, -1.5], 'dark', { split: '' });
      m.box(`pad_s_${x}`, [x - 3.5, 22, 17.5], [x + 3.5, 23.4, 20], 'dark', { split: '' });
    }
    // drive end: battery and drive housing, beacon, control pendant hook; cable reel on the east face
    m.box('drive_housing', [62, 13, -12], [76, 28, 28], 'yel', { split: '' });
    for (let z = -10; z < 26; z += 3) m.box(`louvre_${z}`, [76, 16, z], [76.4, 25, z + 1.6], 'dark', { split: '' });
    m.prismY('beacon', [70, -6], 1.4, 28, 30.6, 'gs', { ends: ['up'] });
    m.box('pendant', [62, 18, -12.6], [65, 24, -12], 'dark', { split: '' });
    m.prism('cable_reel', 'x', [8, 8], 5, 76.4, 79.9, 'red', { split: '', ends: ['east'] });
    for (const [x0, x1] of [[-64, -60], [76, 80]]) for (const z of [-11, 21]) {
      if (x0 === 76) continue;
      m.box(`buffer_${x0}_${z}`, [x0, 7, z], [x1, 11, z + 6], 'dark', { split: '' });
    }
    m.decal('sign', [-8, 7, -12.6], [0, 11.9, -12], 'yel', 'north', 'pl.sign');
    if (loaded) {
      const c = [36.5, 8];
      m.prism('cask_body', 'x', c, 17.4, -37, 52, 'cask', { split: '' });
      m.prism('cask_base', 'x', c, 18.6, -40, -37, 'cask', { split: '', ends: ['west'] });
      m.prism('cask_lid', 'x', c, 18.6, 52, 55, 'forged', { split: '', ends: ['east'] });
      for (let x = -34; x < 50; x += 4) {
        if ((x > -32 && x < -20) || (x > 36 && x < 48) || x === -14 || x === 26) continue;
        m.ring(`cask_fin_${x}`, 'x', c, 19.5, 2.2, x, x + 1.4, 'cask');
      }
      for (const x of [-13, 25]) m.ring(`strap_${x}`, 'x', c, 19.9, 0.5, x, x + 1.6, 'yel');
      for (const x of [-30, 46]) for (const s of [1, -1]) m.box(`cask_trunnion_${x}_${s}`, [x - 2.9, c[0] - 2.9, s > 0 ? 25.2 : -15], [x + 2.9, c[0] + 2.9, s > 0 ? 27.9 : -9.2], 'forged', { split: '' });
    }
    return m;
  }
  const wheelset = (x) => () => {
    const m = mk();
    for (const [z0, z1] of [[-6, -2.6], [18.6, 22]]) m.prism(`wheel_${x}_${z0}`, 'z', [x, 5], 4.8, z0, z1, 'st', { split: '', ends: ['north', 'south'] });
    m.prism(`axle_${x}`, 'z', [x, 5], 1.2, -2.6, 18.6, 'forged', { split: '' });
    return m;
  };

  // ------------------------------------------------------------------ portal monitor
  function portal(alarm) {
    const m = mk();
    for (const [x0, x1, tag] of [[-8, 0, 'w'], [16, 24, 'e']]) {
      m.box(`column_${tag}`, [x0, 0, 3], [x1, 37, 13], 'pnt', { split: 'y' });
      const xi = tag === 'w' ? [0, 0.4] : [15.6, 16];
      m.box(`detector_${tag}`, [xi[0], 3, 4], [xi[1], 35, 12], 'dark', { split: 'y' });
      m.box(`plinth_${tag}`, [x0 - 0.3, 0, 2.7], [x1 + 0.3, 1.5, 13.3], 'dark', { split: '' });
    }
    m.box('header', [-8, 37, 3], [24, 42, 13], 'pnt', { split: 'x' });
    m.box(alarm ? 'glow_display' : 'glow_display_ok', [2, 38, 2.6], [14, 41, 3], alarm ? 'gs' : 'gw', { split: '' });
    m.box(alarm ? 'lamp_clean' : 'glow_lamp_clean', [-6, 38.5, 2.6], [-3, 40.5, 3], alarm ? 'dark' : 'gw', { split: '' });
    m.box('mat', [0.4, 0, 2], [15.6, 0.6, 14], 'dark', { split: '' });
    m.box('beacon_base', [6, 42, 6], [10, 43, 10], 'dark', { split: '' });
    m.prismY(alarm ? 'glow_beacon' : 'beacon', [8, 8], 1.8, 43, 46, 'gs', { ends: ['up'] });
    m.decal('sign', [-7, 26, 2.4], [-1, 32, 3], 'pnt', 'north', 'pl.sign');
    m.box('conduit', [-10, 0, 6], [-6, 1, 10], 'dark', { split: '' });
    return m;
  }
  const shroud = (cx, cz, y0, r) => () => {
    const m = mk(), y1 = y0 + 3.4;
    m.box('shroud_n', [cx - r, y0, cz - r], [cx + r, y1, cz - r + 0.4], 'bright', { split: '' });
    m.box('shroud_w', [cx - r, y0, cz - r], [cx - r + 0.4, y1, cz], 'bright', { split: '' });
    m.box('shroud_e', [cx + r - 0.4, y0, cz - r], [cx + r, y1, cz], 'bright', { split: '' });
    m.box('shroud_top', [cx - r, y1 - 0.4, cz - r], [cx + r, y1, cz], 'bright', { split: '' });
    return m;
  };

  // ------------------------------------------------------------------ hand and foot monitor
  function handFoot(alarm) {
    const m = mk();
    m.box('column', [4, 0, 9], [12, 26.6, 14], 'pnt', { split: 'y' });
    m.box('foot_unit', [3, 0, 2], [13, 2, 9], 'pnt', { split: '' });
    for (const x of [4, 8.4]) m.box(`foot_${x}`, [x, 2, 3], [x + 3.6, 2.2, 8.6], 'dark', { split: '' });
    m.box('hand_unit', [2.5, 15, 5], [13.5, 21, 9], 'pnt', { split: '' });
    for (const x of [3.5, 8.5]) m.box(`pocket_${x}`, [x, 16.5, 4.7], [x + 4, 19.5, 5], 'dark', { split: '' });
    m.box(alarm ? 'glow_display' : 'glow_display_ok', [5, 22, 8.6], [11, 25, 9], alarm ? 'gs' : 'gw', { split: '' });
    m.box(alarm ? 'lamp_clean' : 'glow_lamp_clean', [5, 25.3, 8.6], [6.6, 26.2, 9], alarm ? 'dark' : 'gw', { split: '' });
    m.box('beacon_base', [6.5, 26.6, 10.5], [9.5, 27, 13.5], 'dark', { split: '' });
    m.prismY(alarm ? 'glow_beacon' : 'beacon', [8, 12], 1.4, 27, 29.6, 'gs', { ends: ['up'] });
    m.decal('sign', [12, 6, 10], [12.4, 12, 13.6], 'pnt', 'east', 'pl.sign');
    return m;
  }

  // ------------------------------------------------------------------ shield tiles
  const tile = (mat) => () => { const m = mk(); m.box('block', [0, 0, 0], [16, 16, 16], mat, { split: '' }); return m; };
  function waterTank() {
    const m = mk();
    m.box('tank', [0, 0, 0.4], [16, 15.2, 16], 'bwt', { split: '' });
    m.box('sight', [12, 2, 0], [13.5, 13, 0.4], 'st', { split: '', face: { north: { tex: 'boilers/level', uv: [0, 0, 16, 16] } } });
    m.box('lid_seam', [0.5, 15.2, 0.9], [15.5, 15.4, 15.5], 'bwt', { split: '' });
    m.prismY('fill_plug', [8, 8], 1.6, 15.2, 16, 'st', { ends: ['up'] });
    m.box('drain_plug', [2, 1, 0], [4, 3, 0.4], 'br', { split: '' });
    return m;
  }

  // ------------------------------------------------------------------ dry storage module
  function dryStorage() {
    const m = mk();
    for (const [x0, y0, x1, y1] of [[-15.6, 0, -6, 74], [22, 0, 31.6, 74], [-6, 0, 22, 16], [-6, 48, 22, 74]]) m.box(`front_${x0}_${y0}`, [x0, y0, 0.5], [x1, y1, 9], 'conc');
    m.box('body', [-15.6, 0, 9], [31.6, 74, 96], 'conc');
    m.box('opening', [-6, 16, 8.6], [22, 48, 9], 'dark', { split: '' });
    for (const [f, t] of [[[-7, 15, 0.2], [23, 16, 0.5]], [[-7, 48, 0.2], [23, 49, 0.5]], [[-7, 16, 0.2], [-6, 48, 0.5]], [[22, 16, 0.2], [23, 48, 0.5]]]) m.box(`embed_${f[0]}_${f[1]}`, f, t, 'st', { split: '' });
    for (const x of [-14, 22]) m.box(`inlet_${x}`, [x, 2, 0.2], [x + 8, 10, 0.5], 'grate', { split: '' });
    m.box('roof_slab', [-15.6, 74, 2], [31.6, 75, 94], 'conc');
    for (const [x, gx] of [[-14, -14.2], [22, 30]]) {
      m.box(`outlet_hood_${x}`, [x, 75, 64], [x + 8, 79, 88], 'conc', { split: 'z' });
      m.box(`outlet_grille_${x}`, [gx, 75.5, 66], [gx + 0.2, 78.5, 86], 'grate', { split: '' });
    }
    m.decal('sign', [4, 52, 0.2], [12, 60, 0.5], 'conc', 'north', 'pl.sign');
    m.decal('plate', [14, 56, 0.2], [20, 59, 0.5], 'conc', 'north', 'pl.maker');
    for (const z of [30, 62]) m.box(`tc_conduit_${z}`, [31.6, 20, z], [31.9, 21, z + 1], 'dark', { split: '' });
    return m;
  }
  function door() {
    const m = mk();
    m.box('door', [-6, 16, 0.05], [22, 48, 8.6], 'st', { split: '' });
    for (const x of [-4, 20]) for (const y of [18, 46]) m.box(`bolt_${x}_${y}`, [x - 0.6, y - 0.6, -0.4], [x + 0.6, y + 0.6, 0.05], 'forged', { split: '' });
    for (const x of [0, 16]) m.box(`lug_${x}`, [x - 1, 44, -1], [x + 1, 46, 0.05], 'forged', { split: '' });
    m.decal('door_sign', [4, 26, -0.3], [12, 34, 0.05], 'st', 'north', 'pl.sign');
    return m;
  }

  const UNITS = {
    hot_cell: { id: 'hot_cell_real', draw: () => hotCell(false), parts: {
      master_handle_l: { draw: masterHandle(-12), shift: [0, 0, 0] }, master_handle_r: { draw: masterHandle(28), shift: [0, 0, 0] },
      slave_tong_l: { draw: slaveTong(-12), shift: [0, 0, 0] }, slave_tong_r: { draw: slaveTong(28), shift: [0, 0, 0] },
      transfer_gate: { draw: transferGate, shift: [-16, 0, 0] } } },
    hot_cell_on: { id: 'hot_cell_real_on', draw: () => hotCell(true), parts: {} },
    cask: { id: 'spent_fuel_cask_real', draw: cask, parts: { protective_plate: { draw: protectivePlate, shift: [0, -80, 0] } } },
    cart: { id: 'cask_transport_cart_real', draw: () => cart(false), parts: Object.fromEntries(WHEELSETS.map(([x, s], i) => [`wheelset_${i}`, { draw: wheelset(x), shift: [s, 0, 0] }])) },
    cart_loaded: { id: 'cask_transport_cart_real_loaded', draw: () => cart(true), parts: {} },
    portal: { id: 'portal_monitor_real', draw: () => portal(false), parts: { status_lamp: { draw: shroud(8, 8, 43, 2.4), shift: [0, -24, 0] } } },
    portal_alarm: { id: 'portal_monitor_real_alarm', draw: () => portal(true), parts: {} },
    hand_foot: { id: 'hand_foot_monitor_real', draw: () => handFoot(false), parts: { status_lamp: { draw: shroud(8, 12, 27, 2), shift: [0, 0, 0] } } },
    hand_foot_alarm: { id: 'hand_foot_monitor_real_alarm', draw: () => handFoot(true), parts: {} },
    heavy_concrete: { id: 'shield_heavy_concrete_real', draw: tile('hc'), parts: {}, particle: 'radprot/heavy_concrete' },
    lead_brick: { id: 'shield_lead_brick_real', draw: tile('lead'), parts: {}, particle: 'radprot/lead_brick' },
    borated_water_tank: { id: 'shield_borated_water_tank_real', draw: waterTank, parts: {}, particle: 'radprot/borated_water_tank' },
    borated_pe: { id: 'shield_borated_pe_real', draw: tile('bpe'), parts: {}, particle: 'radprot/borated_pe' },
    dry_storage: { id: 'dry_storage_module_real', draw: dryStorage, parts: { door: { draw: door, shift: [0, -16, 0] } } },
  };
  const model = (k) => { const m = UNITS[k].draw(); if (UNITS[k].particle) m.particle = UNITS[k].particle; return m; };
  const partial = (k, p) => { const d = UNITS[k].parts[p]; const [dx, dy, dz] = d.shift; return mk().merge(d.draw(), dx, dy, dz, ''); };
  window.RP = {
    UNITS, partial, paint, model,
    parts: (k) => Object.keys(UNITS[k].parts),
    build: (root, k) => { const m = PCVV.cut(model(k)); PCART.realize(root, m, UNITS[k].id); return { elements: m.els.length, bounds: PCVV.bounds(m) }; },
    save: (root, k) => PCVV.save(root, UNITS[k].id, 'radprot'),
    buildPartial: (root, k, p) => { const m = partial(k, p); PCART.realize(root, m, UNITS[k].id + '_' + p); return { elements: m.els.length, bounds: PCVV.bounds(m) }; },
    savePartial: (root, k, p) => PCVV.savePartial(root, UNITS[k].id, p, 'radprot'),
  };
})();
