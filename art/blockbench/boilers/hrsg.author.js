// Heat recovery steam generator of the combined-cycle unit, hand-authored for Blockbench (replaces the
// spec_grid2.py placeholders hrsg and hrsg_top).
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (shared cladding,
// yellow):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/boilers/hrsg.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); HRSG.paint('<repo>')
//   build + save each model in turn (HRSG.build / HRSG.save, ids in HRSG.ids)
//
// Two 3x3x3 segments about their middle blocks (-16..32), front to the north. A horizontal-flow drum unit. The
// gas turbine exhaust enters at the back (south) through the fabric expansion joint and crosses the tube banks
// in the insulated casing (superheater, evaporator, economiser from back to front). It turns up through the
// outlet hood into the stack at the front.
// hrsg (DUCT): the casing between its corner columns, with stiffener ribs, access doors and a sampling
// platform. Feedwater comes into the economiser low on the east side (green) and the superheated steam leaves
// high at the back (red), each pipe coloured by GOST 14202.
// hrsg_top (DRUM): the roof with the steam drum along x on its saddles, the downcomers and risers. On top of the
// drum stand the two spring safety valves with their silencers, and a gauge glass sits on the west end. The
// outlet hood rises into the stack, which has its damper band and a railed platform.
(function () {
  const path = require('path');
  const { rng, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const T = {};

  // Runs down a wall (+y): from each source [x, y, length, width, strength] a trickle wanders a little, narrows and
  // fades. The mask wraps, so a run that leaves the bottom of the tile carries on into the block below.
  function runs(W, src, seed) {
    const m = new Float32Array(W * W), r = rng(seed);
    for (const [x0, y0, len, w0, k] of src) {
      let x = x0;
      for (let t = 0; t < len; t++) {
        const f = 1 - t / len, w = w0 * (0.35 + 0.65 * f);
        for (let i = -Math.ceil(w); i <= Math.ceil(w); i++) {
          const a = Math.max(0, 1 - Math.abs(i) / (w + 1)) ** 1.5 * f * k, j = wrap(y0 + t, W) * W + wrap(Math.round(x + i), W);
          m[j] = Math.max(m[j], a);
        }
        if (r() < 0.12) x += r() < 0.5 ? -0.5 : 0.5;
      }
    }
    return (x, y) => m[wrap(y, W) * W + wrap(x, W)];
  }
  // Paint chips: small irregular flakes knocked off down to the primer, rusting in the middle; drawn out sideways
  // (sq > 1) where something scraped along the surface.
  function chips(W, n, seed, rmin, rmax) {
    const r = rng(seed), out = [], edge = fbm(seed + 1, W, W, [4, 2], [1, 0.6]);
    for (let i = 0; i < n; i++) out.push([r() * W, r() * W, rmin + r() * (rmax - rmin), 1.5 + r() * 1.5]);
    return {
      list: out,
      at(x, y) {
        for (const [cx, cy, cr, sq] of out) {
          let dx = x + 0.5 - cx, dy = y + 0.5 - cy;
          dx -= W * Math.round(dx / W); dy -= W * Math.round(dy / W);
          const e = Math.hypot(dx, dy * sq) + edge(x, y) * 2.5;
          if (e < cr) return 1 - e / cr;
        }
        return 0;
      },
    };
  }

  // Casing, 64 px a block: 6 mm plate seal-welded on the panel line and painted blue-grey. A vertical butt weld every
  // block (the panel plates are a block wide), its rippled bead under the paint and the plate drawn in beside it by
  // the weld shrinkage; the panels dish a little between the stiffeners from the heat; orange peel in the paint, which
  // has faded unevenly. A few chips where scaffold tubes knocked it, red primer at the edge and rust in the middle
  // bleeding down; rust starting on the crest of the bead; rain grime in faint runs from the stiffener ribs.
  T['hrsg/casing'] = () => {
    const W = 64, H = field(W, W), r = rng(3701);
    const dish = fbm(3702, W, W, [32, 16], [1.2, 0.5]), peel = fbm(3703, W, W, [4, 2], [0.05, 0.03]), fade = fbm(3704, W, W, [32, 16, 8], [1, 0.5, 0.3]);
    const seam = (y) => 43 + Math.sin(y * 2 * Math.PI / 64) * 0.7 + Math.sin(y * 2 * Math.PI * 3 / 64 + 1) * 0.3;
    const ch = chips(W, 4, 3705, 0.6, 2.8), wf = fbm(3708, W, 1, [16], [1]), wob1 = (y) => wf(0, y) * 0.5 + 0.5;
    const beadRust = [];
    for (let i = 0; i < 2; i++) beadRust.push(Math.floor(r() * W));
    const rust = runs(W, ch.list.filter((c) => c[2] > 1.3).map(([cx, cy, cr]) => [cx, cy + cr * 0.5, 6 + cr * 8 + r() * 8, cr * 0.6, 0.3 + cr * 0.15])
      .concat(beadRust.map((y) => [seam(y), y + 1, 8 + r() * 14, 1.2, 0.45])), 3706);
    const grime = [];
    for (let i = 0; i < 9; i++) grime.push([r() * W, 16 + r() * 6, 18 + r() * 30, 0.6 + r() * 1.4, 0.5 + r() * 0.5]);
    const dirt = runs(W, grime, 3707);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ad = Math.abs(x + 0.5 - seam(y));
      let h = dish(x, y) + peel(x, y);
      const wob = 1 + 0.45 * (wob1(y) - 0.5);
      if (ad < 1.1 * wob) h += 0.75 * Math.sqrt(1 - (ad / (1.1 * wob)) ** 2);
      else if (ad < 4) h -= 0.3 * (1 - (ad - 1.1) / 2.9);
      H.set(x, y, h - (ch.at(x, y) > 0 ? 0.45 : 0));
    }
    return bake(H, (x, y) => {
      const ad = Math.abs(x + 0.5 - seam(y)), c0 = ch.at(x, y);
      let c = shade([102, 111, 121], 1 + fade(x, y) * 0.08);
      if (ad < 1.1) c = shade(c, 0.97);
      if (c0 > 0) c = c0 > 0.5 ? [102, 58, 36] : (H.at(x + 1, y + 1) < H.at(x, y) ? [128, 74, 56] : [102, 58, 36]);
      const br = Math.max(...beadRust.map((y0) => smooth(4, 0, Math.abs(wrap(y - y0 + 32, W) - 32))));   // rust on the bead crest
      if (br > 0) c = mix(c, [110, 62, 38], br * smooth(2.4, 0.6, ad) * (0.55 + fade(x * 3, y * 3) * 0.5));
      c = mix(c, [126, 78, 48], rust(x, y) * 0.55);
      return mix(c, [70, 74, 78], dirt(x, y) * 0.28);
    }, 0.7, { cavity: 0.15 });
  };
  // Fabric expansion joint, 64 px a block: the outer belt of PTFE-coated glass cloth, black, hanging with some slack
  // between its clamp frames, so it hangs in sagging folds that wander and die out (two fold sets at integer wave
  // numbers so they wrap, bent by noise), rounded on the crests and pinched into creases between; a dull sheen on the
  // crests, a little grey dust on the upper slopes of the folds, and a brown heat stain where hot gas has worked through the inner layers.
  T['hrsg/fabric'] = () => {
    const W = 64, H = field(W, W), mod = fbm(3712, W, W, [16, 8], [1, 0.5]), stain = fbm(3714, W, W, [16, 8], [1, 0.5]);
    const r = rng(3716), creases = [], patches = [];
    for (let i = 0; i < 6; i++) creases.push([r() * W, r() * W, i % 2 ? 1 : 0, 6 + r() * 6, 1.2 + r() * 0.8]);
    for (let i = 0; i < 2; i++) patches.push([r() * W, r() * W, 3 + r() * 2]);
    const crease = (x, y) => {
      let m = 0;
      for (const [cx, cy, ver, len, wd] of creases) {
        let dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        dx -= W * Math.round(dx / W); dy -= W * Math.round(dy / W);
        const u = ver ? dy : dx, v = ver ? dx : dy;
        m = Math.max(m, Math.max(0, 1 - (u / len) ** 2) * Math.max(0, 1 - (v / wd) ** 2));
      }
      return m;
    };
    const patch = (x, y) => {
      let m = 0;
      for (const [cx, cy, pr] of patches) {
        let dx = x + 0.5 - cx, dy = y + 0.5 - cy;
        dx -= W * Math.round(dx / W); dy -= W * Math.round(dy / W);
        m = Math.max(m, smooth(1, 0, Math.hypot(dx, dy) / pr));
      }
      return m;
    };
    const twill = (x, y) => (((x + y) % 4 + 4) % 4 < 2 ? 1 : 0);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, twill(x, y) * 0.08 * (0.6 + 0.8 * (mod(x, y) * 0.5 + 0.5)) - crease(x, y) * 0.5);
    return bake(H, (x, y) => {
      let c = shade([34, 34, 36], 1 + (twill(x, y) - 0.5) * 0.12 + mod(x, y) * 0.05);
      const up = H.at(x, y + 1) - H.at(x, y - 1);
      if (up > 0.25) c = mix(c, [86, 84, 80], Math.min(0.15, (up - 0.25) * 0.3));
      return mix(c, [70, 52, 40], patch(x, y) * 0.25);
    }, 1.0, { gloss: 0.2, cavity: 0.2 });
  };
  // Stack, 64 px a block: rolled steel cans welded end to end, a girth weld in every block with its bead rippled round
  // the stack, in grey heat-resisting paint that has chalked and faded; rust started on the weld crest and in a few
  // chips, bleeding down; rain brings grime down in long thin runs. The gas is clean (natural gas turbine exhaust),
  // so there is no soot.
  T['hrsg/stack'] = () => {
    const W = 64, H = field(W, W), r = rng(3721);
    const can = fbm(3722, W, W, [32, 16], [0.8, 0.3]), peel = fbm(3723, W, W, [4], [0.05]), fade = fbm(3724, W, W, [32, 16, 8], [1, 0.5, 0.3]);
    const seam = (x) => 50 + Math.sin(x * 2 * Math.PI / 64 + 0.6) * 0.6;
    const ch = chips(W, 3, 3725, 0.7, 2.4), wf = fbm(3728, W, 1, [16], [1]), wob1 = (x) => wf(x, 0) * 0.5 + 0.5;
    const beadRust = [];
    for (let i = 0; i < 2; i++) beadRust.push([r() * W, 1 + r() * 2]);
    const rust = runs(W, ch.list.filter((c) => c[2] > 1.2).map(([cx, cy, cr]) => [cx, cy + cr * 0.5, 6 + cr * 9 + r() * 8, cr * 0.6, 0.3 + cr * 0.15])
      .concat(beadRust.map(([x, w]) => [x, seam(x) + 1.5, 12 + r() * 24, w * 0.7, 0.45])), 3726);
    const grime = [];
    for (let i = 0; i < 10; i++) grime.push([r() * W, r() * W, 24 + r() * 36, 0.5 + r() * 1.2, 0.4 + r() * 0.5]);
    const dirt = runs(W, grime, 3727);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const ad = Math.abs(y + 0.5 - seam(x));
      let h = can(x, y) + peel(x, y);
      const wob = 1 + 0.45 * (wob1(x) - 0.5);
      if (ad < 1.1 * wob) h += 0.75 * Math.sqrt(1 - (ad / (1.1 * wob)) ** 2);
      else if (ad < 4) h -= 0.25 * (1 - (ad - 1.1) / 2.9);
      H.set(x, y, h - (ch.at(x, y) > 0 ? 0.4 : 0));
    }
    return bake(H, (x, y) => {
      const ad = Math.abs(y + 0.5 - seam(x)), c0 = ch.at(x, y);
      let c = shade([132, 132, 128], 1 + fade(x, y) * 0.09);
      if (c0 > 0) c = c0 > 0.5 ? [104, 60, 38] : [92, 88, 84];
      const br = Math.max(...beadRust.map(([x0, w]) => smooth(w + 2, 0, Math.abs(wrap(x - x0 + 32, W) - 32))));
      if (br > 0) c = mix(c, [112, 64, 40], br * smooth(2.4, 0.6, ad) * (0.55 + fade(x * 3, y * 3) * 0.5));
      c = mix(c, [128, 82, 52], rust(x, y) * 0.5);
      return mix(c, [84, 82, 78], dirt(x, y) * 0.3);
    }, 0.7, { cavity: 0.15 });
  };

  const MAT = {
    cas: { tex: 'hrsg/casing', P: 16 }, fab: { tex: 'hrsg/fabric', P: 16 }, stk: { tex: 'hrsg/stack', P: 16 },
    clad: { tex: 'pwr_reactor/clad', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
  };
  const mk = () => Object.assign(new PCART.Model(MAT, {}), { particle: 'hrsg/casing' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function duct() {
    const m = mk();
    for (const x of [-15.5, 29]) for (const z of [-14.5, 29]) m.box(`column_${x}_${z}`, [x, -16, z], [x + 2.5, 32, z + 1.5], 'ci', { split: 'y' });
    m.box('casing', [-14, -14, -14], [30, 32, 29.4], 'cas');
    m.box('floor_beam', [-15.5, -16, -14], [31.5, -14, 30], 'ci');
    m.box('expansion_joint', [-12, -12, 29.4], [28, 30, 32], 'fab');
    for (const x of [-12.6, 27.4]) m.box(`joint_frame_${x}`, [x, -12.6, 29.4], [x + 1.2, 30.6, 32], 'ci', { split: 'y' });
    // stiffener ribs round the casing
    for (const y of [-4, 12, 26]) {
      m.box(`rib_n_${y}`, [-14, y, -14.8], [30, y + 1, -14], 'ci', { split: 'x' });
      m.box(`rib_e_${y}`, [30, y, -14], [30.8, y + 1, 29.4], 'ci', { split: 'z' });
      m.box(`rib_w_${y}`, [-14.8, y, -14], [-14, y + 1, 29.4], 'ci', { split: 'z' });
    }
    // access doors, drain valves, sample ports
    m.box('door_n', [4, -12, -14.6], [12, -4.6, -14], 'cas', { split: '' });
    m.box('door_n_handle', [10.4, -9, -15], [11, -7.4, -14.6], 'red', { split: '' });
    m.box('door_e', [30, -12, 14], [30.6, -4.6, 22], 'cas', { split: '' });
    for (const x of [-6, 8, 22]) m.box(`drain_${x}`, [x, -15.6, 4], [x + 1.2, -14, 5.2], 'red', { split: '' });
    m.box('sample_port', [-15, 14, 4], [-14, 16, 6], 'st', { split: '' });
    // platform along the front with its rail, ladder up the west column
    m.box('platform', [-15.5, 12, -16], [31.5, 12.6, -14.8], 'chequer', { split: 'x' });
    m.box('rail', [-15.5, 17, -16], [31.5, 17.5, -15.6], 'yel', { split: 'x' });
    for (const x of [-15.5, -2, 12, 26, 31]) m.box(`rail_post_${x}`, [x, 12.6, -16], [x + 0.5, 17, -15.6], 'yel', { split: '' });
    // feedwater into the economiser low on the east side, superheated steam out high at the back
    m.prism('feedwater', 'x', [-6, -4], 1.4, 30, 32, 'green', { split: '', ends: ['east'] });
    m.prism('feed_flange', 'x', [-6, -4], 2, 31.4, 32, 'st', { split: '', ends: ['east'] });
    m.prism('steam_out', 'x', [22, 24], 1.8, 30, 32, 'red', { split: '', ends: ['east'] });
    m.prism('steam_flange', 'x', [22, 24], 2.4, 31.4, 32, 'st', { split: '', ends: ['east'] });
    return m;
  }

  function drum() {
    const m = mk();
    // casing goes on up to the roof over the banks; the outlet hood at the front rises into the stack
    for (const x of [-15.5, 29]) m.box(`column_${x}`, [x, -16, 29], [x + 2.5, -4, 30.5], 'ci', { split: 'y' });
    m.box('casing', [-14, -16, 2], [30, -4, 29.4], 'cas');
    m.box('hood', [-14, -16, -14], [30, -10, 2], 'cas');
    m.box('hood_mid', [-8, -10, -13], [24, -4, 1], 'cas');
    m.box('hood_top', [-2, -4, -12], [18, 0, 0], 'cas');
    m.cylY('stack', [8, -6], 7, 0, 32, 'stk');
    m.ringY('stack_band', [8, -6], 7.4, 0.8, 8, 9.6, 'ci');
    m.box('damper_shaft', [-0.4, 8.4, -6.4], [16.4, 9.2, -5.6], 'st', { split: '' });
    m.box('damper_actuator', [16.4, 7.4, -7.4], [18.8, 10.4, -4.6], 'yel', { split: '' });
    m.cylY('stack_platform', [8, -6], 9.6, 18, 18.6, 'ci', { bottom: true, cap: 'material/chequer' });
    m.ringY('stack_rail', [8, -6], 9.6, 0.5, 23, 23.5, 'yel');
    // steam drum on saddles, dished ends
    m.prism('drum', 'x', [4, 17], 5, -11, 27, 'clad', { split: '' });
    m.disc('drum_end_w', 'x', [4, 17], 5, -12.4, -11, 'clad', 'pwr_reactor/flange', 'west');
    m.disc('drum_end_e', 'x', [4, 17], 5, 27, 28.4, 'clad', 'pwr_reactor/flange', 'east');
    for (const x of [-6, 20]) m.box(`saddle_${x}`, [x, -4, 13], [x + 2, 0, 21], 'ci', { split: '' });
    // downcomers and risers between the drum and the roof
    for (const x of [-9, 25]) m.box(`downcomer_${x}`, [x - 0.8, -4, 16.2], [x + 0.8, 0, 17.8], 'clad', { split: '' });
    for (const x of [-2, 4, 10, 16]) {
      m.box(`riser_${x}`, [x - 0.6, -4, 23.4], [x + 0.6, 2, 24.6], 'clad', { split: '' });
      m.box(`riser_top_${x}`, [x - 0.6, 2, 19], [x + 0.6, 3.2, 24.6], 'clad', { split: '' });
    }
    // safety valves with silencers, main steam out, gauge glass on the west end
    for (const x of [0, 14]) {
      m.box(`sv_${x}`, [x - 1, 9, 16], [x + 1, 12, 18], 'red', { split: '' });
      m.box(`sv_spring_${x}`, [x - 0.6, 12, 16.4], [x + 0.6, 14, 17.6], 'st', { split: '' });
      m.cylY(`silencer_${x}`, [x + 3, 17], 1.4, 10, 22, 'stk');
      m.box(`sv_pipe_${x}`, [x + 1, 10.6, 16.6], [x + 2, 11.6, 17.4], 'red', { split: '' });
    }
    m.box('main_steam', [21, 9, 16.2], [22.6, 14, 17.8], 'red', { split: '' });
    m.box('main_steam_run', [21, 12.4, 16.2], [32, 14, 17.8], 'red', { split: 'x' });
    m.box('gauge_glass', [-13.6, 1.6, 16.6], [-13, 6.6, 17.4], 'gl_level', { split: '' });
    m.box('gauge_cocks', [-14, 1, 16.4], [-12.6, 1.6, 17.6], 'red', { split: '' });
    return m;
  }
  MAT.gl_level = { tex: 'material/brass', P: 16 };

  const BUILDS = {
    hrsg: { model: duct },
    hrsg_top: { model: drum },
  };

  window.HRSG = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'boilers', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, duct().merge(drum(), 0, 48, 0, 'd_'), 'hrsg_preview'); },
  };
})();
