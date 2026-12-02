// Coke-fired crucible furnace with forced draught, hand-authored for Blockbench (replaces the spec_visual.py
// placeholder), plus its panel board.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/foundry/crucible_furnace.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CRF.paint('<repo>')
//   build + save each model in turn (CRF.build / CRF.save)
//
// 1x1x1, model x 0..16, y 0..16, z 0..16, front to the north. A round firebrick-lined furnace in a steel
// casing with two bands, set a little into the floor. The lid swings aside on a post: a firebrick-lined
// cast ring with the flue hole in the middle (MachineFx flame and smoke at x 8, y 13.6..14, z 8), a lever
// handle. The blast comes from the back through a tuyere pipe with a damper; the ash-pit door is in front
// low down. Crucible tongs hang on the lid post. The crucible (partial, static) stands on its stand inside,
// the melt showing through the flue hole.
(function () {
  const path = require('path');
  const { rng, img, put, mix, writePng } = PCART;
  const { wrap, smooth, cells, fbm, field, bake, shade, lumps } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/crucible_furnace';
  const T = {};

  // ------------------------------------------------------------------ textures, 4 px per model unit
  // Relief painting (PCART.relief): a height field lit from the top left and an albedo per material, 64 px a block.
  // The body and the pot are 16-sided prisms: every facet shows the same middle strip of its tile (columns 26..38 of
  // the casing, 29..35 of the crucible), so their wear changes with height and the marks that would repeat sixteen
  // times round the drum (chips, runs) are kept out of that strip.
  const wd = (d, n) => d - n * Math.round(d / n);
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): a soft run wid px wide that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Value noise stretched sx times along x, for brush marks; wraps.
  function streaks(r, w, h, g, sx) { const n = PCART.vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); }

  // Casing: 4 mm rolled plate in stove-black heat paint (graphite in a silicone binder, a dull sheen). The body runs
  // rows 18 (under the firebrick rim) to 64 (the floor). Under the rim the binder has burnt out: the paint is grey
  // and powdery, then rust-brown and blistered, browning off downwards to about row 38, its lower edge wandering a
  // little; lower down it is whole, brushed round the drum. Water caught behind the two bands (rows 26..30 and
  // 54..58) weeps out rust under them. At the foot, ash and coke breeze thrown up against it and a rust line where
  // the floor stays damp. Off the strip, a few chips knocked through to the steel with rust run down from them.
  T.casing = () => {
    const W = 64, r = rng(2001), H = field(W, W), R = field(W, W);
    const wave = fbm(2002, W, W, [32, 16], [1, 0.5]), brush = streaks(r, W, W, 2, 16), fine = fbm(2003, W, W, [4, 2], [1, 0.6]);
    const edge = PCART.vnoise(r, W, 1, 16), dust = fbm(2004, W, W, [8, 4], [1, 0.6]), rustf = fbm(2005, W, W, [16, 6], [1, 0.5]);
    const heat = (x, y) => { const t = smooth(38 + (edge(x, 0) - 0.5) * 4, 18, y); return t * t * smooth(4, 12, y); };
    const weep = (x, y) => (smooth(29.4, 30.2, y) * smooth(34, 30.4, y) + smooth(57.4, 58.2, y) * smooth(61, 58.4, y)) * smooth(-0.15, 0.35, rustf(x, y));
    const flakes = [[8, 40, 1.7], [50, 33, 1.2], [15, 47, 0.9], [55, 44, 1.4]];
    for (const [cx, cy, s] of flakes) { dab(R, cx, cy, s * 2, 0.5); smear(R, cx, cy + s, 5 + r() * 8, 0.6 + s * 0.4, 0.9, r); }
    const jag = fbm(2006, W, W, [8, 4, 2], [1, 0.6, 0.3]);
    const chip = (x, y) => {
      let k = 0;
      for (const [cx, cy, s] of flakes) { const d = Math.hypot(wd(x + 0.5 - cx, W), wd(y + 0.5 - cy, W) * 1.3) / s + jag(x, y) * 0.6; if (d < 1) return 2; if (d < 1.4) k = 1; }
      return k;
    };
    const blister = (x, y) => { const h = heat(x, y); return smooth(0.16, 0.3, fine(x, y)) * smooth(0.3, 0.5, h) * smooth(0.95, 0.75, h); };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const h = heat(x, y), k = chip(x, y);
      H.set(x, y, wave(x, y) * 0.8 + (brush(x, y) - 0.5) * 0.3 * (1 - h) + fine(x, y) * 0.35 * h + blister(x, y) * 0.8 - (k ? 0.5 : 0) - (k === 2 ? 0.2 : 0));
    }
    return bake(H, (x, y) => {
      const h = heat(x, y), k = chip(x, y);
      if (k === 2) return [70, 66, 62];
      let c = k === 1 ? [66, 48, 36] : shade([35, 34, 34], 1 + (brush(x, y) - 0.5) * 0.12);
      c = mix(c, [66, 50, 40], smooth(0.04, 0.4, h) * 0.8);
      c = mix(c, [90, 60, 42], smooth(0.4, 0.75, h) * 0.7);
      c = mix(c, [100, 94, 88], smooth(0.8, 1, h) * (0.35 + 0.45 * smooth(-0.2, 0.3, fine(x, y))));
      if (blister(x, y) > 0.6) c = mix(c, [96, 62, 42], 0.5);
      c = mix(c, [92, 88, 82], smooth(56, 64, y) * smooth(-0.25, 0.3, dust(x, y)) * 0.75);
      const rust = Math.min(1, R.at(x, y) + weep(x, y) * 0.6 + smooth(60, 64, y) * smooth(-0.15, 0.35, rustf(x, y)));
      return rust > 0.05 ? mix(c, [92, 56, 36], Math.min(0.7, rust)) : c;
    }, 0.7, { gloss: 0.12, cavity: 0.12 });
  };

  // Clay-graphite crucible after a few heats. The wall runs rows 18 (the lip) to 54 (the foot). Formed on a jigger,
  // so faint throwing rings run round it. Up top the grey of the graphite with its silvery sheen, where only the
  // flame licks it; from mid-height down a brown-olive glaze where coke ash fused onto the hot wall; round the foot
  // a rough grey-brown clinker crust where it stood in the coke bed, its upper edge ragged. A few small spalls in
  // the upper wall show the buff fireclay body.
  T.crucible = () => {
    const W = 64, r = rng(2011), H = field(W, W), S = field(W, W);
    const wave = fbm(2012, W, W, [32, 16], [1, 0.6]), mottle = fbm(2013, W, W, [16, 8], [1, 0.6]), tone = PCART.vnoise(r, W, W, 16);
    const jig = streaks(r, W, W, 1, 32), crust = fbm(2015, W, W, [8, 4, 2], [1, 0.7, 0.5]);
    const glaze = (x, y) => smooth(30, 44, y + mottle(x, y) * 7) * smooth(64, 58, y);
    const clink = (x, y) => smooth(47, 53, y + mottle(x, y) * 4 + crust(x, y) * 4) * smooth(63, 59, y);
    for (let i = 0; i < 7; i++) { const x = r() * W, y = 18 + r() * 22, pr = 0.7 + r() * 0.8; dab(H, x, y, pr, -1); dab(S, x, y, pr, 1); }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const g = glaze(x, y), q = clink(x, y);
      H.add(x, y, wave(x, y) * 0.7 + (jig(x, y) - 0.5) * 0.15 * (1 - g) + g * 0.25 + q * (1 + crust(x, y) * 1.4));
    }
    return bake(H, (x, y) => {
      const g = glaze(x, y), q = clink(x, y);
      if (S.at(x, y) > 0.25) return shade([132, 118, 98], 1 + mottle(x, y) * 0.1);
      let c = shade(mix([58, 58, 62], [78, 78, 84], tone(x, y)), 1 + (jig(x, y) - 0.5) * 0.03);
      c = mix(c, mix([86, 72, 50], [64, 62, 48], smooth(-0.3, 0.3, mottle(x, y))), g * 0.75);
      return q > 0.02 ? mix(c, mix([102, 96, 88], [118, 90, 68], smooth(0.1, 0.5, crust(x, y))), Math.min(1, q * 1.2)) : c;
    }, 0.7, { gloss: 0.25, cavity: 0.15 });
  };

  // The melt seen from above: the crucible's open top (x 5..11) and the flue hole look down on the middle of the
  // tile. Where it was skimmed the metal is clear and yellow-white; towards the crucible wall the oxide skin closes
  // over it in wrinkled orange sheets, glowing through, torn open along cracks where the bright metal wells up,
  // thicker and redder the further out. Self-lit: painted, not lit.
  T.melt = () => {
    const W = 64, im = img(W, W), wx = fbm(2022, W, W, [16, 8], [1, 0.6]), wy = fbm(2024, W, W, [16, 8], [1, 0.6]);
    const isl = fbm(2023, W, W, [32, 16, 8], [1, 0.6, 0.3]), wr = fbm(2025, W, W, [8, 4, 2], [1, 0.6, 0.3]), tear = fbm(2026, W, W, [16, 8], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const d = Math.hypot(x + 0.5 - 32, y + 0.5 - 32), u = x + wx(x, y) * 14, v = y + wy(x, y) * 14;
      const hot = 1 - smooth(4, 24, d), t = isl(u, v) + smooth(7, 24, d) * 1.2 - 0.6;
      let col = mix([255, 190, 84], [255, 248, 214], hot);
      if (t > 0) {
        const ridge = 1 - Math.abs(wr(u, v)) * 2.4, crack = smooth(0.07, 0.01, Math.abs(tear(u, v)));
        let s = mix([255, 168, 64], mix([232, 118, 38], [178, 66, 22], smooth(16, 32, d)), smooth(0, 0.22, t));
        s = shade(s, 0.86 + ridge * 0.24);
        col = mix(col, mix(s, [255, 214, 120], crack * 0.9), smooth(0, 0.08, t));
      }
      put(im, x, y, col);
    }
    return im;
  };

  // Chamotte firebrick lining at the rim, the lid and the flue: bricks 230 x 65 mm (16 x 4-5 px) in stretcher bond
  // with thin fireclay joints. Every brick its own firing: buff, cream, a few darker or flashed; grog and iron specks
  // in the pressed face, arrises rounded by handling, a few faces spalled back, a few glazed honey-brown where coke
  // ash fluxed them, soot in a drift where the flue gas passes.
  T.firebrick = () => {
    const W = 64, NC = 15, r = rng(2031), H = field(W, W);
    const KIND = [[[200, 172, 128], 0.5], [[214, 190, 148], 0.2], [[186, 152, 106], 0.18], [[166, 130, 94], 0.08], [[140, 110, 84], 0.04]];
    const face = fbm(2032, W, W, [16, 8, 4], [1, 0.6, 0.4]), soot = fbm(2034, W, W, [32, 16], [1, 0.6]);
    const courses = [], courseOf = new Int32Array(W);
    for (let k = 0; k < NC; k++) {
      const y0 = Math.round(k * W / NC), y1 = Math.round((k + 1) * W / NC), c = { y0, y1, off: (k % 2) * 8 + 3, list: [] };
      for (let j = 0; j < 4; j++) {
        let q = r(), col = KIND[0][0];
        for (const [kc, pk] of KIND) { if (q < pk) { col = kc; break; } q -= pk; }
        c.list.push({ col, tone: 1 + (r() - 0.5) * 0.08, flash: (r() - 0.5) * 0.16, glaze: r() < 0.1, spall: r() < 0.07 ? [2 + r() * 11, r() * (y1 - y0), 2 + r() * 2] : null });
      }
      courses.push(c);
      for (let y = y0; y < y1; y++) courseOf[y] = k;
    }
    const at = (x, y) => {
      const c = courses[courseOf[wrap(y, W)]], uu = wrap(x - c.off, W), j = uu >> 4, u = uu & 15, v = wrap(y, W) - c.y0, hc = c.y1 - c.y0, b = c.list[j];
      const joint = u === 15 || v === hc - 1;
      return { b, u, v, hc, joint, sp: b.spall && !joint && Math.hypot(u - b.spall[0], (v - b.spall[1]) * 1.5) < b.spall[2] };
    };
    const specks = new Map();
    for (let i = 0; i < 48; i++) specks.set(wrap(r() * W, W) + W * wrap(r() * W, W), r() < 0.7 ? [110, 78, 54] : [224, 206, 172]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      let h = p.joint ? 1.1 + face(x, y) * 0.2 : 2 + face(x, y) * 0.3;
      if (!p.joint && (p.u === 0 || p.v === 0 || p.u === 14 || p.v === p.hc - 2)) h -= 0.35;
      if (p.sp) h -= 0.8;
      if (specks.has(x + W * y) && !p.joint) h -= 0.4;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.joint) return shade([186, 174, 154], 1 + face(x, y) * 0.08);
      let c = shade(p.b.col, p.b.tone * (1 + p.b.flash * (p.u / 16 - 0.5) * 2) * (1 + face(x, y) * 0.06));
      if (p.sp) c = mix(c, [214, 196, 162], 0.5);
      else if (specks.has(x + W * y)) c = mix(c, specks.get(x + W * y), 0.6);
      if (p.b.glaze) c = mix(c, [128, 90, 52], 0.55 + face(x, y) * 0.3);
      return mix(c, [74, 64, 58], smooth(0.25, 0.6, soot(x, y)) * 0.45);
    }, 0.7, { cavity: 0.15 });
  };

  const MAT = {
    cs: { tex: 'crucible_furnace/casing', P: 16 }, cr: { tex: 'crucible_furnace/crucible', P: 16 },
    melt: { tex: 'crucible_furnace/melt', P: 16 }, fb: { tex: 'crucible_furnace/firebrick', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'crucible_furnace/casing' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  function furnace(lit) {
    const m = mk();
    m.prismY('body', [8, 8], 7, 0, 11.6, 'cs', { seed: 5 });
    m.prismY('rim', [8, 8], 7.2, 11.6, 12, 'fb', { ends: ['up'] });
    for (const y of [1.6, 8.6]) m.prismY(`band_${y}`, [8, 8], 7.3, y, y + 1, 'ci', { ends: ['up', 'down'] });
    // lid: firebrick-lined cast ring round the flue hole, lever handle, hinge arm to the post
    for (const [n, f, t] of [['n', [2.4, 12, 2.4], [13.6, 13.4, 5.8]], ['s', [2.4, 12, 10.2], [13.6, 13.4, 13.6]],
      ['w', [2.4, 12, 5.8], [5.8, 13.4, 10.2]], ['e', [10.2, 12, 5.8], [13.6, 13.4, 10.2]]]) {
      m.box(`lid_${n}`, f, t, 'ci', { split: '', face: { down: 'fb' } });
    }
    m.box('flue_lining_n', [5.8, 12, 5.6], [10.2, 13.4, 5.8], 'fb', { split: '' });
    m.box('flue_lining_s', [5.8, 12, 10.2], [10.2, 13.4, 10.4], 'fb', { split: '' });
    if (lit) m.box('glow_flue', [5.9, 12.2, 5.9], [10.1, 12.3, 10.1], 'melt', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    m.box('lid_lever', [7.4, 13.4, 0.4], [8.6, 14.2, 3.2], 'st', { split: '' });
    m.box('lid_lever_grip', [7.2, 13.2, 0], [8.8, 14.4, 0.8], 'wood', { split: '' });
    m.box('hinge_arm', [12.4, 13.4, 11.6], [15, 14, 12.6], 'st', { split: '' });
    m.prismY('lid_post', [15, 12.6], 0.6, 0, 15, 'st');
    // tongs hanging on the post
    m.box('tongs_a', [15.6, 6, 13.2], [15.9, 14.6, 13.5], 'st', { split: '' });
    m.box('tongs_b', [15.6, 6, 11.7], [15.9, 14.6, 12], 'st', { split: '' });
    m.box('tongs_jaw', [15.6, 5.4, 11.4], [15.9, 6.2, 13.8], 'st', { split: '' });
    // blast at the back: tuyere pipe with damper; ash-pit door in front
    m.box('tuyere', [6.8, 2.4, 14.4], [9.2, 4.8, 16], 'ci', { split: '' });
    m.box('blast_pipe', [7.2, 4.8, 14.8], [8.8, 10, 16], 'st', { split: '' });
    m.box('damper', [6.6, 7, 14.6], [9.4, 7.6, 16], 'red', { split: '' });
    m.box('ash_door_frame', [5.4, 0.4, 0.6], [10.6, 4, 1.2], 'ci', { split: '' });
    m.box('ash_door', [5.9, 0.8, 0.4], [10.1, 3.6, 0.7], lit ? 'soot' : 'ci', { split: '' });
    m.box('ash_door_latch', [9, 2, 0.1], [9.8, 2.6, 0.4], 'bright', { split: '' });
    return m;
  }

  // Crucible partial: on a firebrick stand, the melt surface at the top.
  function crucible() {
    const m = mk('crucible_furnace/crucible');
    m.prismY('stand', [8, 8], 3, 0.4, 2.4, 'fb', { ends: [] });
    m.prismY('pot', [8, 8], 4, 2.4, 11.4, 'cr', { ends: [] });
    m.prismY('pot_rim', [8, 8], 4.3, 11, 11.6, 'cr', { ends: ['up'] });
    m.box('glow_melt', [5, 11.4, 5], [11, 11.5, 11], 'melt', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    m.box('lip', [7, 11.3, 3.4], [9, 11.9, 4.2], 'cr', { split: '' });
    return m;
  }



  const BUILDS = {
    crucible_furnace: { model: () => furnace(false) },
    crucible_furnace_lit: { model: () => furnace(true) },
    'crucible_furnace/crucible': { model: crucible, java: 'crucible_furnace/partial/crucible' },
  };

  window.CRF = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'foundry', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, furnace(true).merge(crucible(), 0, 0, 0, 'c_').merge(furnace(false), 20, 0, 0, 'u_'), 'crucible_preview'); },
  };
})();
