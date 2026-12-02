// Containment personnel hatch (one cell), hand-authored for Blockbench; replaces the spec_plant.py placeholder and
// its unused door partial. A hermetic door of the Soviet NPP pattern set in the containment wall: a thick steel
// leaf on two heavy hinges, a central handwheel driving the wedge bolts (кремальера) round the edge, an embedded
// steel frame and liner running back through the concrete. Open, the leaf stands at 45 degrees off the wall (the
// most a block model may turn) and the dark tunnel of the liner shows. The block has no facing: the door is on
// the north face, the liner runs through to the south face.
// Load in Blockbench desktop after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/safety/containment_hatch.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); HATCH.paint('<repo>')
//   HATCH.build('<repo>', 'containment_hatch'); PCART.save('<repo>', 'safety', 'containment_hatch')
(function () {
  const path = require('path');
  const { rng, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/containment_hatch';
  const T = {};

  // All textures are 64 px (4 px per model unit, P 16), painted with the relief helpers of the bloomery pilot.
  const { smooth, fbm, field, bake, shade } = PCART.relief;
  const W = 64;
  const wd = (d) => d - W * Math.round(d / W);
  const cmix = (a, b, t) => PCART.mix(a, b, Math.max(0, Math.min(1, t)));
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1;
    for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++) for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // water or rust carried down from (x, y): a soft run that narrows and fades
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      dab(F, x, y + t, wid * (1 - 0.4 * t / len), v * (1 - t / len));
      if (r() < 0.12) x += (r() - 0.5) * 1.2;
    }
  }
  // value noise stretched sx times along x (sx divides W): rolling, brush and cutter marks
  const streaks = (seed, g, sx) => { const n = fbm(seed, W / sx, W, [g], [1]); return (x, y) => n(x / sx, y); };
  // a bolt head: a round boss with a flat top
  function bolt(H, cx, cy, rad) { dab(H, cx, cy, rad, 1.1); dab(H, cx, cy, rad * 0.55, 0.35); }

  // Containment concrete: cast against steel-faced formwork and painted with pale decontaminable epoxy. What shows
  // through the paint is the formwork: one panel joint across and one down with a fin of grout, two tie-rod cones
  // with rust weeping under them, a few air bubbles (bugholes) where the vibrator missed, a hairline crack.
  T.concrete = () => {
    const r = rng(1301), H = field(W, W), RS = field(W, W), D = field(W, W);
    const skin = fbm(1302, W, W, [32, 16, 8], [1, 0.5, 0.25]), fine = fbm(1303, W, W, [2], [1]);
    const stain = fbm(1304, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, skin(x, y) * 0.5 + fine(x, y) * 0.12);
    for (let x = 0; x < W; x++) { H.add(x, 40, 0.22); H.add(x, 39, -0.2); }
    for (let y = 0; y < W; y++) { H.add(12, y, 0.18); }
    for (const [cx, cy] of [[28, 18], [28, 54]]) { dab(H, cx, cy, 2.6, -1.8); dab(RS, cx, cy + 1, 2.2, 0.8); smear(RS, cx, cy + 3, 13, 1.6, 0.5, r); }
    for (let i = 0; i < 14; i++) { const x = r() * W, y = r() * W, pr = 0.6 + r() * 0.9; dab(H, x, y, pr, -1.1); dab(D, x, y, pr + 0.3, 0.6); }
    let cx = 46;
    for (let t = 0; t < 22; t++) { H.add(Math.round(cx), 4 + t, -0.7); D.add(Math.round(cx), 4 + t, 0.5); cx += (r() - 0.4) * 0.9; }
    return bake(H, (x, y) => {
      const c = shade([168, 166, 158], 1 + stain(x, y) * 0.07);
      return cmix(cmix(c, [150, 120, 98], RS.at(x, y) * 0.55), [128, 126, 120], D.at(x, y));
    }, 0.5, { cavity: 0.18, gloss: 0.05 });
  };

  // Door leaf: 40 mm steel plate in the blue-grey enamel of Soviet hermetic doors, brushed on, its sealing edge
  // (4 px strip all round) left bright where the wedges bear, scuffed through to the metal. The fixed UV maps this
  // whole texture onto the door face. A stencilled number band across the top, rust running from the corners and
  // from under the wedge bolts where condensate collects.
  const GLYPH = { 3: ['111', '001', '011', '001', '111'], 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], A: ['010', '101', '111', '101', '101'] };
  T.leaf = () => {
    const r = rng(1311), H = field(W, W), RS = field(W, W), BARE = field(W, W), ST = field(W, W);
    const brush = streaks(1312, 8, 8), skin = fbm(1313, W, W, [32, 16], [1, 0.5]), tone = fbm(1314, W, W, [16, 8], [1, 0.5]);
    const E = 4;
    const inEdge = (x, y) => x < E || y < E || x >= W - E || y >= W - E;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, brush(x, y) * 0.18 + skin(x, y) * 0.25 - (inEdge(x, y) ? 0.5 : 0));
    for (let x = E; x < W - E; x++) { H.add(x, E, 0.35); H.add(x, W - E - 1, 0.35); }
    for (let y = E; y < W - E; y++) { H.add(E, y, 0.35); H.add(W - E - 1, y, 0.35); }
    for (const q of [14, 32, 50]) { bolt(H, q, 2, 1.5); bolt(H, q, W - 3, 1.5); bolt(H, 2, q, 1.5); bolt(H, W - 3, q, 1.5); }
    for (const q of [14, 32, 50]) for (const [x, y] of [[q, 4], [q, W - 5], [4, q], [W - 5, q]]) smear(RS, x, y + 2, 5 + r() * 4, 0.9, 0.4, r);
    for (let i = 0; i < 9; i++) {
      const horiz = i < 5, sx = horiz ? E + r() * (W - 2 * E - 6) : 5 + r() * 4, sy = horiz ? (i % 2 ? E : W - E - 3) : 6 + r() * 50;
      for (let t = 0, n = 4 + r() * 5; t < n; t++) { BARE.add(sx + (horiz ? t : 0), sy + (horiz ? 0 : t), 1); H.add(sx + (horiz ? t : 0), sy + (horiz ? 0 : t), -0.4); }
    }
    for (const [cx, cy] of [[4, 4], [W - 5, 4], [4, W - 5], [W - 5, W - 5]]) smear(RS, cx, cy, 7, 1.3, 0.6, r);
    ['3', '0', '1', 'A'].forEach((ch, i) => {
      const g = GLYPH[ch], x0 = 18 + i * 8;
      for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 3; gx++) if (g[gy][gx] === '1') for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) ST.set(x0 + gx * 2 + dx, 8 + gy * 2 + dy, 1);
    });
    return bake(H, (x, y) => {
      let c = shade([92, 110, 120], 1 + tone(x, y) * 0.08 + brush(x, y) * 0.04);
      if (inEdge(x, y)) c = shade([146, 150, 150], 1 + brush(x, y) * 0.05);
      if (BARE.at(x, y) > 0) c = [150, 150, 146];
      c = cmix(c, [128, 74, 44], RS.at(x, y) * 0.7);
      return ST.at(x, y) ? [208, 200, 174] : c;
    }, 0.8, { cavity: 0.12, gloss: 0.1 });
  };

  // Frame and wedge bolts: bare machined steel, a fairly even grey with the lay of the milling cutter along x, a
  // few tool-edge scores, a film of grease collecting in the dull bands.
  T.frame = () => {
    const r = rng(1321), H = field(W, W);
    const lay = streaks(1322, 16, 16), swell = fbm(1323, W, W, [32, 16], [1, 0.5]), gr = fbm(1324, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lay(x, y) * 0.35 + swell(x, y) * 0.25);
    for (let i = 0; i < 7; i++) { const y = r() * W, x0 = r() * W, len = 10 + r() * 20; for (let t = 0; t < len; t++) H.add(x0 + t, y, -0.35); }
    for (let i = 0; i < 4; i++) dab(H, r() * W, r() * W, 0.9 + r() * 0.7, -0.8);
    return bake(H, (x, y) => {
      const c = shade([120, 122, 124], 1 + swell(x, y) * 0.12 + lay(x, y) * 0.05);
      return cmix(c, [78, 74, 62], smooth(0.1, 0.5, gr(x, y) + lay(x, y) * 0.3) * 0.35);
    }, 0.7, { cavity: 0.1, gloss: 0.2 });
  };

  // Liner: black-painted carbon steel plate rolled to the tunnel, one transverse weld seam with its ripples, mill
  // scale tone fading in the plate, a few pits with a faint rust run, a rust bloom along the seam.
  T.liner = () => {
    const r = rng(1331), H = field(W, W), RS = field(W, W);
    const plate = fbm(1332, W, W, [32, 16, 8], [1, 0.5, 0.25]), lay = streaks(1333, 16, 8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const dy = Math.abs(wd(y - 32));
      let h = plate(x, y) * 0.3 + lay(x, y) * 0.15;
      if (dy < 3.5) h += (1 - dy / 3.5) * (1.2 + Math.sin(x * 0.9 + plate(x, y) * 4) * 0.22);
      H.set(x, y, h);
      if (dy < 6) RS.set(x, y, 0.25 * (1 - dy / 6) * (0.5 + 0.5 * plate(x, y)));
    }
    for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * W; dab(H, x, y, 0.8 + r() * 0.5, -0.9); smear(RS, x, y + 1, 4 + r() * 4, 0.6, 0.35, r); }
    return bake(H, (x, y) => cmix(shade([42, 44, 46], 1 + plate(x, y) * 0.25 + lay(x, y) * 0.1), [92, 62, 44], RS.at(x, y)), 0.7, { cavity: 0.1, gloss: 0.06 });
  };

  // Handwheel: red enamel over a cast-iron spoked wheel, glossy where it has been wiped, a soft sand-casting skin
  // under the paint, worn through to grey iron where hands grip it, a drip of rust below the worn spots.
  T.red = () => {
    const r = rng(1341), H = field(W, W), BARE = field(W, W), RS = field(W, W);
    const skin = fbm(1342, W, W, [16, 8, 4], [1, 0.6, 0.3]), tone = fbm(1343, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, skin(x, y) * 0.55);
    for (let i = 0; i < 6; i++) dab(H, r() * W, r() * W, 0.8 + r() * 0.8, -0.8);
    for (let i = 0; i < 5; i++) { const x = r() * W, y = r() * W; dab(BARE, x, y, 1.3 + r() * 1.4, 1.4); dab(H, x, y, 1.6, -0.35); smear(RS, x, y + 2, 5 + r() * 5, 0.8, 0.4, r); }
    return bake(H, (x, y) => {
      let c = shade([168, 34, 30], 1 + tone(x, y) * 0.1 + skin(x, y) * 0.06);
      if (BARE.at(x, y) > 0.35) c = cmix(c, [96, 92, 90], BARE.at(x, y));
      return cmix(c, [118, 62, 40], RS.at(x, y));
    }, 0.7, { cavity: 0.12, gloss: 0.3 });
  };

  // Hazard stripes on the embedded frame: yellow and black alkyd enamel put on through a stencil, so the edges are
  // slightly soft, with the faint orange peel of a roller, the yellow dirtied where boots scrape, chipped to steel.
  T.stripe = () => {
    const r = rng(1351), H = field(W, W), BARE = field(W, W);
    const peel = fbm(1352, W, W, [4, 2], [1, 0.7]), dirt = fbm(1353, W, W, [16, 8], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, peel(x, y) * 0.35);
    for (let i = 0; i < 8; i++) { const x = r() * W, y = r() * W; dab(BARE, x, y, 1 + r() * 1.5, 1.3); dab(H, x, y, 1.4, -0.4); }
    return bake(H, (x, y) => {
      const b = (((x + y) % 32) + 32) % 32, edge = Math.min(Math.abs(b - 16), b, 32 - b), k = smooth(-1.2, 1.2, b < 16 ? edge : -edge);
      const yellow = shade([222, 180, 30], 1 - Math.max(0, dirt(x, y)) * 0.25), black = [24, 24, 24];
      const c = cmix(black, yellow, k);
      return BARE.at(x, y) > 0.35 ? cmix(c, [100, 98, 94], BARE.at(x, y)) : c;
    }, 0.7, { cavity: 0.1, gloss: 0.12 });
  };

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  const MAT = {
    concrete: { tex: 'containment_hatch/concrete', P: 16 }, leaf: { tex: 'containment_hatch/leaf', P: 16 },
    hframe: { tex: 'containment_hatch/frame', P: 16 }, liner: { tex: 'containment_hatch/liner', P: 16 },
    hred: { tex: 'containment_hatch/red', P: 16 }, stripe: { tex: 'containment_hatch/stripe', P: 16 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT), { particle: 'containment_hatch/concrete' });

  // Door leaf with its fittings, built closed in the opening; `rot` swings the whole leaf about the hinge line.
  function leaf(m, rot) {
    const o = rot ? { rot, split: '' } : { split: '' };
    m.box('leaf', [3, 2.5, -0.6], [13, 13.5, 1], 'leaf', Object.assign({}, o, { face: { north: { tex: 'containment_hatch/leaf', uv: [0, 0, 16, 16] } } }));
    m.box('wheel_hub', [7.2, 7.2, -1.4], [8.8, 8.8, -0.6], 'hred', o);
    m.box('wheel_spoke_x', [4.5, 7.7, -1.2], [11.5, 8.3, -0.9], 'hred', o);
    m.box('wheel_spoke_y', [7.7, 4.7, -1.2], [8.3, 11.3, -0.9], 'hred', o);
    for (const [f, t] of [[[4.5, 4.6, -1.3], [11.5, 5.2, -0.8]], [[4.5, 10.8, -1.3], [11.5, 11.4, -0.8]],
      [[4.4, 4.6, -1.3], [5, 11.4, -0.8]], [[11, 4.6, -1.3], [11.6, 11.4, -0.8]]]) m.box(`wheel_rim_${f[0]}_${f[1]}`, f, t, 'hred', o);
    // wedge bolt rods from the hub to the four edges
    m.box('bolt_rod_v', [7.8, 3, -0.8], [8.2, 13, -0.6], 'hframe', o);
    m.box('bolt_rod_h', [3.5, 7.8, -0.8], [12.5, 8.2, -0.6], 'hframe', o);
    for (const [x, y] of [[8, 3], [8, 13], [3.5, 8], [12.5, 8]]) m.box(`wedge_${x}_${y}`, [x - 0.6, y - 0.6, -0.9], [x + 0.6, y + 0.6, -0.5], 'hframe', o);
  }

  function hatch(open) {
    const m = mk();
    // wall round the opening
    m.box('lintel', [0, 14, 0], [16, 16, 16], 'concrete');
    m.box('sill', [0, 0, 0], [16, 1.6, 16], 'concrete');
    m.box('jamb_w', [0, 1.6, 0], [2.2, 14, 16], 'concrete');
    m.box('jamb_e', [13.8, 1.6, 0], [16, 14, 16], 'concrete');
    // embedded frame with warning stripes, the liner through to the south face
    m.box('frame_t', [2.2, 13.4, -0.4], [13.8, 14, 2], 'stripe', { split: '' });
    m.box('frame_b', [2.2, 1.6, -0.4], [13.8, 2.2, 2], 'stripe', { split: '' });
    m.box('frame_w', [2.2, 2.2, -0.4], [2.8, 13.4, 2], 'hframe', { split: '' });
    m.box('frame_e', [13.2, 2.2, -0.4], [13.8, 13.4, 2], 'hframe', { split: '' });
    m.box('liner_t', [2.8, 13, 2], [13.2, 13.4, 16], 'liner', { split: '' });
    m.box('liner_b', [2.8, 2.2, 2], [13.2, 2.6, 16], 'liner', { split: '' });
    m.box('liner_w', [2.8, 2.6, 2], [3.2, 13, 16], 'liner', { split: '' });
    m.box('liner_e', [12.8, 2.6, 2], [13.2, 13, 16], 'liner', { split: '' });
    // hinges on the east side
    for (const y of [3.5, 10.5]) {
      m.box(`hinge_knuckle_${y}`, [13.2, y, -1.6], [14.6, y + 2, -0.2], 'hframe', { split: '' });
      m.box(`hinge_strap_${y}`, [11, y + 0.4, -1.1], [13.2, y + 1.6, -0.6], 'hframe',
        open ? { split: '', rot: { axis: 'y', angle: -45, origin: [13.9, 8, -0.9] } } : { split: '' });
    }
    if (open) {
      // the far end of the tunnel stays shut by the inner door of the airlock
      m.box('inner_door', [3.2, 2.6, 15], [12.8, 13, 15.6], 'leaf', { split: '' });
      leaf(m, { axis: 'y', angle: -45, origin: [13.9, 8, -0.9] });
    } else {
      leaf(m);
      m.box('inner_door', [3.2, 2.6, 15], [12.8, 13, 15.6], 'leaf', { split: '' });
    }
    return m;
  }

  const BUILDS = {
    containment_hatch: { model: () => hatch(false) },
    containment_hatch_open: { model: () => hatch(true) },
  };
  window.HATCH = { paint, BUILDS, build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    ids: Object.keys(BUILDS),
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'safety', id); }
      return out;
    } };
})();
