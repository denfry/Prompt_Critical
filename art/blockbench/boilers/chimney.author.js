// Brick chimney stack, hand-authored for Blockbench (replaces the spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/boilers/chimney.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); CHY.paint('<repo>')
//   await CHY.exportAll('<repo>')
//
// ChimneyBlock picks the part from its neighbours: `base` has no chimney under it, `top` none over it, `middle`
// both. On the Lancashire boiler the base stands on the cast-iron flange of the brick uptake over the rear
// segment, so the base is open underneath: a square brick plinth with a stone weathering course, corbelled into
// the round stack. Bricks run 2 units to the course (2 px per unit, as on the boiler setting). The stack is
// 12 units across: about 0.75 m, a small works chimney for one hand-fired boiler.
//
// Real fittings that every block carries: iron step irons up the west side for the sweep, the copper lightning
// conductor tape down the east side in bronze holdfasts, and on the shaft an iron band against cracking. The
// air terminal stands at the rim, clamped to the cast-iron cap, not over the flue.
(function () {
  const path = require('path');
  const { rng, put, mix, writePng } = PCART;
  const { wrap, smooth, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/chimney';
  const T = {};
  const R = 6;            // stack radius
  const C = [8, 8];       // stack centre (x, z)

  // Common red stock brick in lime mortar, 64 px a block: courses of 8 px (2 units, as on the boiler setting),
  // bricks 16 px long in half bond, 1 px joints. Hand-laid, so every perpend wanders a pixel and each brick sits a
  // little proud or sunk and out of plane. Most are stock bricks with the crease ("smile") left by the clot thrown
  // into the mould and sand on the face; a few overburnt purple-brown ones from the hot end of the clamp, a few pale
  // salmon ones from its cool edge, a kiln flash darkening one end of some, a frost-spalled face showing the brighter
  // body, a lime pop here and there. The lime mortar has weathered back from the arrises and salts bloom out of it
  // onto the brick below; rain carries grime down the stack in thin runs. `soot` blackens it upward (0 = clean, 1 =
  // the top block under the cap), thickest in the joints, washed paler where the rain runs.
  const brick = (seed, soot) => () => {
    const W = 64, r = rng(seed), H = field(W, W), rows = [];
    // 14 courses of 4 or 5 px (about 71 mm with the joint), an even count so the half bond wraps
    const CH = [5, 4, 5, 5, 4, 5, 4, 5, 5, 4, 5, 4, 5, 4], CT = [], CI = [];
    CH.reduce((acc, h, i) => { CT.push(acc); for (let k = 0; k < h; k++) CI.push(i); return acc + h; }, 0);
    for (let row = 0; row < 14; row++) {
      const off = (row % 2) * 8, starts = [], bricks = [];
      for (let k = 0; k < 4; k++) {
        starts.push(off + k * 16 + Math.floor(r() * 3) - 1);
        const v = r();
        bricks.push({
          kind: v < 0.1 ? 1 : v > 0.9 ? 2 : 0, tone: r(), flash: r(), proud: (r() - 0.5) * 0.6,
          tx: (r() - 0.5) * 0.7, ty: (r() - 0.5) * 0.5,
          crease: null,
          spall: r() < 0.08 ? { u: 0.3 + r() * 0.4, v: 0.5, ru: 0.1 + r() * 0.12, rv: 0.7 } : null,
        });
      }
      rows.push({ starts, bricks });
    }
    const at = (x, y) => {
      y = wrap(y, W);
      const ri = CI[y], R = rows[ri], fh = CH[ri] - 1, by = y - CT[ri], t = wrap(x - R.starts[0], W) + R.starts[0];
      let k = 3;
      while (k > 0 && R.starts[k] > t) k--;
      const len = (k < 3 ? R.starts[k + 1] : R.starts[0] + W) - R.starts[k], bx = t - R.starts[k];
      return { b: R.bricks[k], bx, by, len, joint: by === fh || bx === len - 1, u: (bx + 0.5) / (len - 1), v: (by + 0.5) / fh, fh };
    };
    const face = fbm(seed + 1, W, W, [8, 4, 2], [0.5, 0.4, 0.35]), lime = fbm(seed + 2, W, W, [4, 2], [0.7, 0.5]);
    const chip = fbm(seed + 6, W, W, [4, 2], [1, 0.6]);
    const spalled = (p, x, y) => {
      const s = p.b.spall;
      return s && ((p.u - s.u) / s.ru) ** 2 + ((p.v - s.v) / s.rv) ** 2 + face(x, y) * 1.2 < 1;
    };
    const pits = [];
    for (let i = 0; i < 4; i++) pits.push([r() * W, r() * W, 0.4 + r() * 0.2]);
    const pit = (x, y) => {
      for (const [px, py, pr] of pits) {
        let dx = x + 0.5 - px, dy = y + 0.5 - py;
        dx -= W * Math.round(dx / W); dy -= W * Math.round(dy / W);
        const d = Math.hypot(dx, dy);
        if (d < pr) return 1 - d / pr;
      }
      return 0;
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y), b = p.b;
      if (p.joint) { H.set(x, y, -0.7 + lime(x, y) * 0.4); continue; }
      const edge = Math.min(p.bx + 0.5, p.len - 1.5 - p.bx, p.by + 0.5, p.fh - 0.5 - p.by);
      let h = 1.3 + b.proud + b.tx * (p.u - 0.5) + b.ty * (p.v - 0.5) + face(x, y) - Math.max(0, 0.8 - edge) * 0.5;
      if (b.crease && p.u > b.crease.u0 && p.u < b.crease.u1) {
        const cy = b.crease.y + b.crease.bow * ((p.u - 0.5) * 2) ** 2;
        h -= 0.3 * Math.exp(-((p.by + 0.5 - cy) ** 2) / 1.2);
      }
      if (edge < 0.8 && chip(x, y) > 0.35) h -= 0.7;                 // arris knocked off in handling
      if (spalled(p, x, y)) h -= 0.9 + face(x, y) * 0.6;
      H.set(x, y, h - (b.kind === 1 ? 0 : pit(x, y) * 1.2));
    }
    const PAL = [[[148, 70, 50], [170, 94, 64]], [[84, 50, 52], [106, 64, 58]], [[176, 116, 86], [188, 130, 96]]];
    const tint = fbm(seed + 3, W, W, [16, 8, 4], [1, 0.5, 0.3]), salt = PCART.vnoise(r, W, W, 12);
    const run = PCART.vnoise(r, W, 1, 4), runY = fbm(seed + 4, W, W, [32, 16], [1, 0.6]), sn = fbm(seed + 5, W, 16, [8, 4, 2], [1, 0.6, 0.3]);
    return bake(H, (x, y) => {
      const p = at(x, y), b = p.b, rain = Math.max(0, run(x, 0) - 0.55) * 2.2 * (0.6 + runY(x, y));
      let c;
      if (p.joint) {
        c = shade([152, 146, 132], 1 + lime(x, y) * 0.18);
        if (salt(x, y) > 0.66) c = mix(c, [206, 202, 192], 0.6);
      } else {
        const pal = PAL[b.kind];
        c = mix(pal[0], pal[1], b.tone);
        if (b.flash > 0.7) c = mix(c, [92, 50, 42], smooth(0.45, 1, b.flash > 0.85 ? p.u : 1 - p.u) * 0.5);
        c = shade(c, 1 + tint(x, y) * 0.14 + face(x, y) * 0.05);
        if (spalled(p, x, y)) c = mix(c, [192, 104, 70], 0.6);
        const q = b.kind === 1 ? 0 : pit(x, y);
        if (q > 0.3) c = mix(c, [196, 186, 166], q);
        if (p.by <= 1 && salt(x, y - 3) > 0.66) c = mix(c, [200, 192, 178], 0.4 * (1 - p.by / 2));
      }
      if (!soot) return mix(c, [58, 44, 40], Math.min(0.35, rain * 0.3));
      const up = 1 - y / (W - 1);
      const s = soot * (0.2 + 0.8 * up ** 0.9) * (0.8 + sn(x, y / 4) * 1.1) + (p.joint ? 0.15 : 0) - rain * 0.3;
      return mix(c, [30, 27, 25], Math.max(0, Math.min(0.92, s)));
    }, 0.7, { cavity: 0.18 });
  };
  T.brick = brick(601, 0);
  T.brick_top = brick(602, 0.9);

  // The flue from above, 64 px over the cap: the cast-iron coping ring in four segments bolted at the joints, its
  // rounded outer bead rusted and rain-washed, sooted toward the inner edge; under it a lip of radial header bricks
  // crusted with tar; then the flue going down, its courses closing in and darkening, the far (lower right) wall
  // catching a little of the top-left light.
  T.mouth = () => {
    const W = 64, r = rng(611), H = field(W, W), cast = fbm(612, W, W, [8, 4, 2], [0.7, 0.45, 0.3]), rust = fbm(613, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const JA = [0, 1, 2, 3].map((k) => 0.31 + k * Math.PI / 2), BJ = [];
    for (let k = 0; k < 22; k++) BJ.push((k + (r() - 0.5) * 0.35) / 22 * 2 * Math.PI - Math.PI);
    const pol = (x, y) => { const dx = x + 0.5 - 32, dy = y + 0.5 - 32; return [Math.hypot(dx, dy) / 32, Math.atan2(dy, dx)]; };
    const ang = (a, b) => { const d = a - b; return Math.abs(d - 2 * Math.PI * Math.round(d / (2 * Math.PI))); };
    const gap = (list, d, a) => Math.min(...list.map((j) => ang(a, j))) * d * 32;      // px to the nearest radial joint
    const bolt = (x, y) => Math.min(...JA.map((j) => Math.hypot(x + 0.5 - 32 - 28.3 * Math.cos(j + 0.11), y + 0.5 - 32 - 28.3 * Math.sin(j + 0.11))));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const [d, a] = pol(x, y);
      let h;
      if (d >= 0.8) {
        h = 2.2 + cast(x, y) * 0.8 + 0.9 * Math.sqrt(Math.max(0, 1 - ((d - 0.95) / 0.06) ** 2)) - smooth(0.85, 0.8, d) * 0.9;
        if (gap(JA, d, a) < 0.7) h -= 1.1;
        const bd = bolt(x, y);
        if (bd < 2.5) h += 1.1 * Math.sqrt(1 - (bd / 2.5) ** 2);
      } else if (d >= 0.66) {
        h = 0.9 - (0.8 - d) * 3 + cast(x, y) * 0.5;
        if (gap(BJ, d, a) < 0.6 || Math.abs(d - 0.735) * 32 < 0.5) h -= 0.6;
      } else h = -2;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const [d, a] = pol(x, y);
      if (d >= 0.8) {
        let c = mix([58, 52, 48], [84, 62, 48], smooth(-0.3, 0.5, cast(x, y)));
        const wet = smooth(0.1, 0.9, Math.sin(a - Math.PI / 4) * 0.5 + 0.5);                      // water stands lower right
        const jr = Math.max(0, 1 - gap(JA, d, a) / 2.5);
        c = mix(c, [112, 68, 42], Math.min(0.7, (d > 0.88 ? wet * 0.35 : 0) + jr * 0.5) * (0.6 + rust(x, y) * 0.5));
        c = mix(c, [30, 27, 25], smooth(0.93, 0.8, d) * 0.8 + smooth(1.0, 1.1, d) * 0.5);
        if (gap(JA, d, a) < 0.7) return shade(c, 0.6);
        const bd = bolt(x, y);
        if (bd < 2.5) return bd > 1.8 ? shade(c, 0.5) : (H.at(x + 1, y + 1) < H.at(x - 1, y - 1) ? [120, 108, 96] : shade(c, 0.85));
        return c;
      }
      const c = mix([38, 31, 27], [64, 46, 36], smooth(-0.3, 0.4, cast(x, y)));
      const glint = H.at(x + 1, y + 1) - H.at(x - 1, y - 1);       // tar glaze facing the light
      return glint > 0.35 ? mix(c, [96, 88, 80], Math.min(0.25, (glint - 0.35) * 0.6)) : c;
    }, 0.7, {
      cavity: 0.2,
      emit: (x, y) => {
        const [d, a] = pol(x, y);
        if (d >= 0.66) return null;
        const depth = d / 0.66, lit = 0.5 + 0.5 * Math.cos(a - Math.PI / 4);
        const course = (Math.log(depth + 1e-3) / Math.log(0.78)) % 1;
        const v = depth ** 1.8 * (0.3 + 0.7 * lit) * (course < 0.18 ? 1.25 : 1) * (1 + cast(x, y) * 0.2);
        return mix([7, 6, 6], [70, 56, 46], Math.min(1, v));
      },
    });
  };
  // Copper conductor tape and rod, 64 px a block, seen in slivers: years of rain have turned the copper an uneven
  // chocolate brown, and a thin film of pale blue-green verdigris runs down it in streaks where the water goes,
  // thick in a few runs and broken into a haze between them; a few shallow dents from the fixing hammer.
  T.copper = () => {
    const W = 64, H = field(W, W), dent = fbm(622, W, W, [16, 8], [0.8, 0.4]);
    // noise on a 64 x 16 grid read at y / 4: features four times longer down the tape than across it
    const run = fbm(623, W, 16, [4, 2], [1, 0.6]), thin = fbm(625, W, 16, [2, 1], [1, 0.5]);
    const body = fbm(624, W, W, [16, 4], [1, 0.4]);
    const fall = fbm(626, W, W, [32, 16], [1, 0.5]);
    const green = (x, y) => Math.min(1, smooth(0.45, 0.8, run(x, y / 4) * 1.4 + thin(x, y / 4) * 0.5) * smooth(0.8, 0.2, (fall(x, y) * 0.5 + 0.5)) + 0.15 * smooth(0.1, 0.9, thin(x, y / 4) + 0.5));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, dent(x, y) + green(x, y) * 0.15);
    return bake(H, (x, y) => {
      const c = mix([112, 70, 50], [140, 88, 60], smooth(-0.5, 0.5, body(x, y)));
      return mix(c, [118, 152, 132], green(x, y) * 0.55);
    }, 0.6, { cavity: 0.15 });
  };

  const MAT = {
    cbrick: { tex: 'chimney/brick', P: 16 }, ctop: { tex: 'chimney/brick_top', P: 16 }, cu: { tex: 'chimney/copper', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // ------------------------------------------------------------------ fittings
  // Step iron: a U of 25 mm round bar let into the brickwork, 3 units wide, standing 1.2 units off the face.
  function stepIron(m, y, face) {
    m.box(`step_${y}_bar`, [face - 1.6, y, 6.3], [face - 1.2, y + 0.4, 9.7], 'ci', { split: '' });
    for (const z of [6.3, 9.3]) m.box(`step_${y}_leg_${z}`, [face - 1.2, y, z], [face + 0.3, y + 0.4, z + 0.4], 'ci', { split: '' });
  }
  // Conductor tape on the east face, standing off it on bronze holdfasts so it clears the iron bands.
  function tape(m, y0, y1, face, clips, off = 0.35) {
    m.box(`tape_${y0}`, [face + off, y0, 7.6], [face + off + 0.25, y1, 8.4], 'cu', { split: '' });
    for (const y of clips) m.box(`holdfast_${y}`, [face - 0.05, y, 7.3], [face + off + 0.45, y + 0.6, 8.7], 'br', { split: '' });
  }
  // Iron band round the stack with its draw bolt.
  function band(m, y) {
    m.prismY(`band_${y}`, C, R + 0.3, y, y + 1.2, 'ci', { ends: ['up', 'down'] });
    m.box(`band_${y}_lug`, [7.2, y - 0.1, 14.1], [8.8, y + 1.3, 14.9], 'ci', { split: '' });
    m.box(`band_${y}_bolt`, [6.8, y + 0.4, 14.3], [9.2, y + 0.8, 14.7], 'st', { split: '' });
  }

  // ------------------------------------------------------------------ parts
  function middle() {
    const m = mk('chimney/brick');
    m.prismY('stack', C, R, 0, 16, 'cbrick', { tex: 'chimney/brick' });
    band(m, 10);
    for (const y of [2.5, 7.8, 13.2]) stepIron(m, y, C[0] - R);
    tape(m, 0, 16, C[0] + R, [3, 13]);
    return m;
  }

  function base() {
    const m = mk('chimney/brick');
    // cast-iron bed plate on the uptake flange (or on a footing)
    m.box('bed_plate', [0.5, 0, 0.5], [15.5, 0.8, 15.5], 'ci', { split: '', hide: ['down'] });
    // square brick plinth, a stone weathering course, and a corbel course out of which the round stack rises
    m.box('plinth', [1, 0.8, 1], [15, 7, 15], 'cbrick', { hide: ['down'] });
    m.box('weathering', [0.6, 7, 0.6], [15.4, 8.2, 15.4], 'ashlar', { split: '' });
    m.prismY('corbel', C, R + 0.6, 8.2, 9.4, 'cbrick', { tex: 'chimney/brick', seed: 3, ends: ['up'] });
    m.prismY('stack', C, R, 9.4, 16, 'cbrick', { tex: 'chimney/brick', seed: 7 });
    // soot door in the plinth for raking out the base of the flue
    m.box('soot_frame', [5.4, 1.6, 15], [10.6, 5.8, 15.3], 'ci', { split: '' });
    m.box('soot_door', [5.9, 2, 15.3], [10.1, 5.4, 15.6], 'ci', { split: '' });
    for (const y of [2.4, 4.6]) m.box(`soot_hinge_${y}`, [5.5, y, 15.3], [6.1, y + 0.6, 15.8], 'st', { split: '' });
    m.box('soot_latch', [8.6, 3.4, 15.6], [10.4, 3.9, 16], 'st', { split: '' });
    // step irons on the plinth and on the stack
    for (const y of [2.5, 5.4]) stepIron(m, y, 1);
    stepIron(m, 13.2, C[0] - R);
    // conductor down the stack, over the weathering and down the plinth face to earth
    tape(m, 9.4, 16, C[0] + R, [13]);
    m.box('tape_over', [C[0] + R + 0.35, 8.2, 7.6], [15.65, 8.45, 8.4], 'cu', { split: '' });
    tape(m, 0, 8.2, 15.4, [2, 5], 0);
    return m;
  }

  function top() {
    const m = mk('chimney/brick_top');
    m.prismY('stack', C, R, 0, 8, 'ctop', { tex: 'chimney/brick_top' });
    band(m, 4);
    // corbelled cornice, three courses stepping out, under a cast-iron coping cap
    m.prismY('cornice_a', C, R + 0.5, 8, 9.5, 'ctop', { tex: 'chimney/brick_top', seed: 2, ends: ['down'] });
    m.prismY('cornice_b', C, R + 1, 9.5, 11, 'ctop', { tex: 'chimney/brick_top', seed: 5, ends: ['down'] });
    m.prismY('cornice_c', C, R + 1.4, 11, 12, 'ctop', { tex: 'chimney/brick_top', seed: 9, ends: ['down'] });
    m.prismY('cap', C, R + 1.6, 12, 13, 'ci', { cap: 'chimney/mouth', ends: ['down'] });
    for (const y of [2.5, 7.8]) stepIron(m, y, C[0] - R);
    // conductor up the stack and round the cornice to the air terminal at the rim
    tape(m, 0, 8, C[0] + R, [3]);
    m.box('tape_out', [C[0] + R + 0.35, 8, 7.6], [15.65, 8.25, 8.4], 'cu', { split: '' });
    m.box('tape_cornice', [15.4, 8.25, 7.6], [15.65, 12.4, 8.4], 'cu', { split: '', hide: ['west'] });
    m.box('terminal_clamp', [14.6, 12.4, 7.2], [15.8, 13.6, 8.8], 'br', { split: '' });
    m.box('terminal_rod', [14.95, 13.6, 7.75], [15.45, 22, 8.25], 'cu', { split: '' });
    m.box('terminal_tip', [15.05, 22, 7.85], [15.35, 23.2, 8.15], 'cu', { split: '' });
    return m;
  }

  const BUILDS = {
    chimney: { model: middle },
    chimney_base: { model: base },
    chimney_top: { model: top },
  };

  window.CHY = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    exportAll: (root) => PCART.exportAll(root, 'boilers', BUILDS),
    // a three-block stack, base / middle / top, shifted down a block (preview only, outside the Java limits)
    preview(root) {
      const m = base().merge(middle(), 0, 16, 0, 'm_').merge(top(), 0, 32, 0, 't_');
      for (const e of m.els) {
        e.from = [e.from[0], e.from[1] - 16, e.from[2]]; e.to = [e.to[0], e.to[1] - 16, e.to[2]];
        if (e.rot) e.rot = Object.assign({}, e.rot, { origin: [e.rot.origin[0], e.rot.origin[1] - 16, e.rot.origin[2]] });
      }
      return PCART.realize(root, m, 'chimney_preview');
    },
  };
})();
