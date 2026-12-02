// Horizontal single-cylinder mill engine, hand-authored for Blockbench (replaces the spec_visual.py placeholder).
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/boilers/steam_engine.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); SEN.paint('<repo>')
//   await SEN.exportAll('<repo>')        // cylinder and frame segments, moving parts as partial models
//   SEN.preview('<repo>')                // whole engine with the moving parts at crank angle 0, for looking only
//
// Dimensions follow the simulated reference engine (SteamEngineUnit.Spec.reference): bore 0.4 m, stroke 0.6 m
// (crank radius 5 units), connecting rod 1.25 m (20 units), flywheel rim radius about 1.2 m (19 units).
// Cylinder segment (controller): local z -16..32, cylinder at the north end, axis x = 8, y = 4.
// Frame segment: anchor two blocks south (local z = cylinder z - 32); crankshaft axis y = 4, z = 8, along x.
// Kinematics in SteamEngineRenderer: crank pin at angle t (y = 4 + 5 cos t, z = 8 + 5 sin t); eccentric 1.2 units
// at t + 120 deg on x 13.9..15.6; eccentric rod 17 units to the valve rod pin at y = 4, rest z = 23 (cylinder);
// crosshead rest z = 16; governor spindle x = 15, z = -4.5, arm pivots at y = 25, arms 4 units.
(function () {
  const path = require('path');
  const { rng, mix, writePng } = PCART;
  const { smooth, fbm, field, bake, shade } = PCART.relief;
  const TEX_REL = PCART.ASSETS + '/textures/block/steam_engine';
  const T = {};

  // Cylinder cover, 64 px over the disc (radial; the mill engine uses it for its back cover and crank disc too). Cast
  // iron in the engine's black japan over the sand-cast skin: a chamfered rim, the flange with twelve studs and hex
  // nuts on washers, each nut left at its own angle by the fitter's spanner and the paint chipped round it to bare
  // iron going brown; a fillet up to the dished body, the raised boss with a machined edge and a hex plug in the
  // middle. Cylinder oil weeps out at the joint and runs down under the lower nuts; dust lies on the upper edges.
  T.cyl_cover = () => {
    const W = 64, H = field(W, W), r = rng(301), cast = fbm(302, W, W, [8, 4, 2], [0.4, 0.25, 0.15]), wear = fbm(303, W, W, [8, 4, 2], [1, 0.6, 0.3]);
    const NUT = [];
    for (let k = 0; k < 12; k++) {
      const a = (k + 0.5) / 12 * 2 * Math.PI;
      NUT.push({ x: 32 + 24.6 * Math.cos(a), y: 32 + 24.6 * Math.sin(a), rot: r() * Math.PI / 3, oil: Math.sin(a) > 0.2 && r() < 0.85, len: 4 + r() * 6 });
    }
    // hexagon metric: 1 on the flats at inradius 1
    const hex = (dx, dy, rot) => Math.max(...[0, 1, 2].map((i) => Math.abs(dx * Math.cos(rot + i * Math.PI / 3) + dy * Math.sin(rot + i * Math.PI / 3))));
    const nutAt = (x, y) => {
      for (const n of NUT) { const dx = x + 0.5 - n.x, dy = y + 0.5 - n.y; if (dx * dx + dy * dy < 20) return { n, dx, dy, rr: Math.hypot(dx, dy), hx: hex(dx, dy, n.rot) }; }
      return null;
    };
    const oilAt = (x, y) => {
      let o = 0;
      for (const n of NUT) {
        if (!n.oil) continue;
        const dx = x + 0.5 - n.x, dy = y + 0.5 - n.y - 2.6;
        if (dy > 0 && dy < n.len && Math.abs(dx + Math.sin(dy * 0.7) * 0.3) < 1.1 - dy / n.len * 0.5) o = Math.max(o, 1 - dy / n.len);
      }
      return o;
    };
    const pol = (x, y) => Math.hypot(x + 0.5 - 32, y + 0.5 - 32) / 32;
    const hAt = (x, y) => {
      const d = pol(x, y), q = nutAt(x, y);
      if (q && q.rr < 0.9) return 3;                                   // stud end
      if (q && q.hx < 2) return 2.5 - Math.max(0, q.rr - 1.9) * 0.8;   // nut, corners chamfered
      if (q && q.rr < 2.8) return 1.35;                                // washer
      if (d > 0.95) return 1 - (d - 0.95) * 24;
      if (d > 0.66) return 1;
      if (d > 0.44) return 1.6 + smooth(0.66, 0.44, d) * 2;
      if (d > 0.08) return 4 - smooth(0.4, 0.44, d) * 0.5;
      return 4 + 0.7 * (hex(x + 0.5 - 32, y + 0.5 - 32, 0.4) < 2.2);
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, hAt(x, y) + cast(x, y));
    return bake(H, (x, y) => {
      const d = pol(x, y), q = nutAt(x, y), up = H.at(x, y) - H.at(x, y - 1);
      let c;
      if (q && q.hx < 2) c = q.rr < 0.9 ? [138, 136, 130] : mix([104, 102, 96], [70, 68, 62], smooth(0, 1, q.dy / 2));
      else if (q && q.rr < 2.8) c = [96, 94, 90];
      else if (d > 0.4 && d < 0.44) {                                       // machined edge of the boss, lit by its facing
        const f = Math.max(0, Math.cos(Math.atan2(y + 0.5 - 32, x + 0.5 - 32) - 5 * Math.PI / 4));
        c = mix([62, 62, 60], [140, 138, 132], 0.25 + 0.75 * f);
      } else if (d <= 0.08) c = (x + y + 1 - 64) < 0 ? [110, 108, 102] : [74, 72, 68];   // plug flats, lit top left
      else {
        c = shade([54, 56, 56], (d < 0.4 ? 1.08 : 1) * (1 + cast(x, y) * 0.15));
        const w = wear(x, y);
        if ((q && q.rr < 4.2 && w > 0.15) || (d > 0.95 && w > 0.3)) c = w > 0.5 ? [104, 64, 42] : [88, 86, 82];
      }
      if (up > 0.5 && d < 0.97) c = mix(c, [124, 116, 104], 0.3);             // dust on the upper edges
      const o = oilAt(x, y) + (d > 0.9 && y > 52 ? smooth(0.9, 0.98, d) * 0.6 : 0);
      return o > 0 ? mix(c, [26, 24, 20], Math.min(0.7, o * 0.7)) : c;
    }, 0.6, { cavity: 0.2, gloss: 0.15 });
  };
  // Fittings atlas, 128 px: the 64 px layout at twice the detail, so the ATLAS rects (64 px units) still fit. The
  // ground is the engine's green enamel over cast iron, as on the girder bed the plate is screwed to. Maker's plate
  // (rect 0,0,14,7 -> 28 x 14 px): an oval brass casting with a raised polished rim, two screw heads, raised lettering
  // on a black-painted field (a line of small capitals above and below, the year large in the middle), the polish
  // bright on the high spots and tarnished brown in the corners. Lubricator sight glass (14,0,2,6 -> 4 x 12 px): a
  // glass tube in its brass frame, empty above with a window reflection, amber cylinder oil below the meniscus.
  const A = { nameplate: [0, 0, 14, 7], sight: [14, 0, 2, 6] };
  T.fittings = () => {
    const W = 128, H = field(W, W), r = rng(311), cast = fbm(312, W, W, [16, 8, 4], [0.6, 0.35, 0.2]), tint = fbm(313, W, W, [32, 16], [1, 0.5]);
    const GLYPH = {
      1: ['010', '110', '010', '010', '111'], 8: ['111', '101', '111', '101', '111'],
      7: ['111', '001', '010', '010', '010'], 9: ['111', '101', '111', '001', '111'],
    };
    const RAISED = new Uint8Array(W * W);                                    // 1 small capitals, 2 year figures
    [1, 8, 7, 9].forEach((g, i) => GLYPH[g].forEach((row, j) => [...row].forEach((b, k) => { if (b === '1') RAISED[(5 + j) * W + 7 + i * 4 + k] = 2; })));
    for (const [y, a, b] of [[3, 7, 21], [11, 9, 19]]) {                    // small capitals: words of raised strokes
      let x = a;
      while (x <= b) { const n = 2 + Math.floor(r() * 4); for (let i = 0; i < n && x <= b; i++, x++) if (r() < 0.8) RAISED[y * W + x] = 1; x += 1; }
    }
    const oval = (x, y) => ((x + 0.5 - 14) / 14) ** 2 + ((y + 0.5 - 7) / 7) ** 2;
    const screw = (x, y) => Math.min(Math.hypot(x + 0.5 - 2.6, y + 0.5 - 7), Math.hypot(x + 0.5 - 25.4, y + 0.5 - 7));
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = cast(x, y);
      if (x < 28 && y < 14) {
        const e = oval(x, y);
        if (e <= 1) h = e > 0.7 ? 1.4 + 0.8 * Math.sin(Math.PI * (e - 0.7) / 0.3) : 1.2 + RAISED[y * W + x] * 0.6;
        if (screw(x, y) < 1.3) h = y === 6 ? 1.9 : 2.6;   // slotted round heads
      }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      if (x < 28 && y < 14) {
        const e = oval(x, y);
        if (screw(x, y) < 1.3) return y === 6 ? [84, 64, 36] : [150, 120, 66];
        if (e <= 1) {
          if (e > 0.7) return mix([212, 176, 102], [118, 88, 48], Math.abs(e - 0.85) / 0.15);
          const k = RAISED[y * W + x];
          return k === 2 ? [216, 182, 108] : k === 1 ? [184, 148, 84] : shade([32, 30, 28], 1 + tint(x, y) * 0.3);
        }
      }
      return shade([46, 74, 58], 1 + tint(x, y) * 0.07 + cast(x, y) * 0.1);
    }, 0.7, {
      cavity: 0.15,
      emit: (x, y) => {
        if (x < 28 || x > 31 || y > 11) return null;
        const col = x - 28;
        if (y < 4) return [[64, 70, 72], [226, 234, 236], [168, 182, 186], [104, 114, 118]][col];
        if (y === 4) return [[120, 96, 50], [232, 200, 120], [200, 160, 84], [130, 100, 46]][col];
        return shade([[82, 58, 24], [200, 152, 70], [140, 100, 42], [94, 68, 28]][col], 1 - (y - 5) * 0.03);
      },
    });
  };

  const MAT = {};
  const ATLAS = { eng: { tex: 'steam_engine/fittings', size: 64, rects: A } };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, ATLAS), { particle: particle || 'material/paint_green' });



  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // ------------------------------------------------------------------ geometry
  const AX = 8, AY = 4;                          // cylinder and crankshaft axis height, cylinder axis x
  const VX = 14.75;                              // valve spindle / eccentric line
  const GX = 15, GZ = -4.5, GPIVOT = 25;         // governor spindle and arm pivots

  function cylinder() {
    const m = mk();
    // stone foundation and the Tangye girder bed
    m.box('plinth', [-3, -16, -14], [20, -13, 32], 'ashlar', { hide: ['down', 'south'] });
    m.box('bed_cylinder', [2, -13, -10], [14, -1, 3], 'green', { hide: ['down'] });
    m.box('girder_web', [2, -13, 3], [4.5, 9.5, 32], 'green', { hide: ['down', 'south'] });
    m.box('girder_beam', [11.5, -13, 3], [14, -1.5, 32], 'green', { hide: ['down', 'south'] });
    m.box('guide_top', [4.5, 7.5, 6], [11.5, 9, 30], 'bright');
    m.box('guide_bottom', [4.5, -1, 6], [11.5, 0.5, 30], 'bright');
    for (const z of [6, 28.5]) m.box(`guide_bracket_${z}`, [11.5, -1.5, z], [13, 9, z + 1.5], 'green', { split: '' });
    m.decal('nameplate', [1.8, -1, 12], [2, 2.5, 19], 'br', 'west', 'eng.nameplate', { hide: ['east'] });

    // cylinder: mahogany lagging in brass bands, covers with studs, stuffing box
    m.prism('barrel', 'z', [AX, AY], 5.2, -9, 1, 'wood');
    for (const z of [-8.8, 0.2]) m.prism(`band_${z}`, 'z', [AX, AY], 5.45, z, z + 0.6, 'br');
    m.disc('cover_front', 'z', [AX, AY], 5.8, -11, -9, 'ci', 'steam_engine/cyl_cover', 'north');
    m.prism('cover_boss', 'z', [AX, AY], 2.4, -12.2, -11, 'ci', { ends: ['north'] });
    m.disc('cover_back', 'z', [AX, AY], 5.8, 1, 3, 'ci', 'steam_engine/cyl_cover', 'south');
    m.box('gland', [6.6, 2.6, 3], [9.4, 5.4, 5.4], 'br', { split: '' });
    m.box('gland_flange', [5.8, 3.4, 4.6], [10.2, 4.6, 5.2], 'ci', { split: '' });
    for (const z of [-7.8, -0.6]) {
      m.box(`drain_cock_${z}`, [7.4, -2.2, z], [8.6, -1.2, z + 1], 'br', { split: '' });
      m.box(`drain_lever_${z}`, [8.6, -2, z + 0.3], [10, -1.6, z + 0.7], 'st', { split: '' });
      m.box(`indicator_cock_${z}`, [7.5, 9.1, z], [8.5, 10.4, z + 1], 'br', { split: '' });
    }

    // slide-valve chest on the east side, valve spindle gland, valve rod guide
    m.box('valve_chest', [12.5, -0.5, -8.6], [16.5, 8.5, 0.6], 'green', { split: '' });
    m.box('chest_cover', [16.5, 0, -8], [17.2, 8, 0], 'ci', { split: '' });
    for (const y of [0.6, 7]) for (const z of [-7.4, -4.4, -1.4]) {
      m.box(`chest_nut_${y}_${z}`, [17.2, y, z], [17.6, y + 0.8, z + 0.8], 'st', { split: '' });
    }
    m.box('valve_gland', [14, 3.25, 0.6], [15.5, 4.75, 2.2], 'br', { split: '' });
    m.box('valve_guide_post', [13.9, -1.5, 16], [15.6, 3.2, 19], 'green', { split: '' });
    m.box('valve_guide', [13.9, 3.2, 16], [15.6, 4.8, 19], 'bright', { split: '' });

    // throttle valve worked by the governor, steam main from the boiler with stop valve, lubricator
    m.box('throttle', [12.5, 8.5, -9], [17, 12, -3], 'gm', { split: '' });
    m.box('steam_main', [-16, 22, -10], [16, 25, -7], 'felt', { hide: ['west'] });
    m.box('steam_drop', [13, 12, -10], [16, 22, -7], 'felt');
    for (const [n, f, t] of [['flange_w', [-14, 21.5, -10.5], [-13.4, 25.5, -6.5]], ['flange_e', [12, 21.5, -10.5], [12.6, 25.5, -6.5]],
      ['flange_drop', [12.5, 12, -10.5], [16.5, 12.6, -6.5]]]) m.box(n, f, t, 'ci', { split: '' });
    m.box('stop_valve', [4, 21.5, -10.5], [8, 25.5, -6.5], 'ci', { split: '' });
    m.box('stop_bonnet', [5, 25.5, -9.5], [7, 27, -7.5], 'ci', { split: '' });
    m.box('stop_spindle', [5.7, 27, -8.8], [6.3, 28.4, -8.2], 'bright', { split: '' });
    m.wheelY('stop_wheel', 6, 28.8, -8.5, 2.2, 'red');
    m.box('lubricator', [16, 16, -9.5], [17.6, 20, -7.5], 'br', { split: '' });
    m.decal('lubricator_glass', [17.6, 16.6, -9.1], [17.7, 19.6, -8.1], 'br', 'east', 'eng.sight', { hide: ['west'] });
    m.box('lubricator_cap', [16.3, 20, -9.2], [17.3, 20.8, -7.8], 'st', { split: '' });

    // exhaust from the chest straight up through the roof
    m.box('exhaust_branch', [16.5, 1, 0], [18, 3.5, 3], 'ci', { split: '' });
    m.box('exhaust_pipe', [18, 0.5, 0], [21, 32, 3], 'ci', { hide: ['up'] });
    for (const y of [3, 18]) m.box(`exhaust_flange_${y}`, [17.6, y, -0.4], [21.4, y + 0.6, 3.4], 'ci', { split: '' });

    // governor column on the throttle; the spinning head and arms are partial models
    m.box('gov_bracket', [13.5, 12, -6], [16.5, 13, -3], 'ci', { split: '' });
    m.box('gov_gearbox', [14, 13, -5.5], [16, 14.5, -3.5], 'gm', { split: '' });
    m.box('gov_spindle', [GX - 0.3, 14.5, GZ - 0.3], [GX + 0.3, GPIVOT + 1.6, GZ + 0.3], 'bright', { split: '' });
    m.box('gov_sleeve', [GX - 0.7, 19.5, GZ - 0.7], [GX + 0.7, 21, GZ + 0.7], 'br', { split: '' });
    m.box('gov_lever', [GX - 0.2, 20, GZ + 0.7], [GX + 0.2, 20.4, GZ + 3], 'st', { split: '' });
    return m;
  }

  function frame() {
    const m = mk();
    m.box('plinth', [-3, -16, 0], [21, -13, 30], 'ashlar', { hide: ['down', 'north'] });
    m.box('plinth_outboard', [27, -16, -2], [31.5, -13, 18], 'ashlar', { hide: ['down'] });
    m.box('girder_web', [2, -13, 0], [4.5, 9.5, 2], 'green', { hide: ['down', 'north'] });
    m.box('girder_beam', [11.5, -13, 0], [14, -1.5, 2], 'green', { hide: ['down', 'north'] });
    m.box('crank_pit', [-1.5, -13, 0], [20.5, -9, 16], 'green', { hide: ['down', 'north'] });
    const bearing = (n, x0, x1) => {
      m.box(`${n}_pedestal`, [x0, -13, 2], [x1, 2.4, 14], 'green', { hide: ['down'], split: '' });
      m.box(`${n}_housing`, [x0, 2.4, 3], [x1, 5.6, 13], 'green', { split: '' });
      m.box(`${n}_cap`, [x0 - 0.3, 5.6, 3.5], [x1 + 0.3, 7.4, 12.5], 'ci', { split: '' });
      for (const z of [4, 11]) for (const x of [x0 + 0.5, x1 - 1.5]) {
        m.box(`${n}_nut_${x}_${z}`, [x, 7.4, z], [x + 1, 8.4, z + 1], 'st', { split: '' });
      }
      m.box(`${n}_oil_cup`, [(x0 + x1) / 2 - 0.5, 7.4, 7.5], [(x0 + x1) / 2 + 0.5, 9, 8.5], 'br', { split: '' });
    };
    bearing('main_w', -1.5, 4);
    bearing('main_e', 16.5, 20.5);
    m.box('outboard_pedestal', [27.5, -13, 3], [31, 2.4, 13], 'green', { hide: ['down'], split: '' });
    m.box('outboard_housing', [27.5, 2.4, 3], [31, 5.6, 13], 'green', { split: '' });
    m.box('outboard_cap', [27.2, 5.6, 3.5], [31.3, 7.4, 12.5], 'ci', { split: '' });
    // railing on the open side of the flywheel pit
    for (const z of [-0.5, 13, 26.5]) m.box(`rail_post_${z}`, [20.6, -13, z], [21.2, -4, z + 0.6], 'st', { split: '' });
    m.box('rail', [20.6, -5, -0.5], [21.2, -4.4, 27.1], 'st', { split: '' });
    return m;
  }

  // Moving parts. Crank and flywheel turn about x at (y 4, z 8) in frame coordinates; at angle 0 the pin is on top.
  function crank() {
    const m = mk('material/bright_steel');
    m.prism('shaft', 'x', [AY, 8], 1.6, -1.5, 32, 'bright', { split: '' });
    for (const [x0, x1] of [[4.6, 6], [10, 11.4]]) {
      m.box(`web_${x0}`, [x0, 1, 5.6], [x1, 10.5, 10.4], 'st', { split: '' });
      m.box(`counterweight_${x0}`, [x0, -1.8, 4.4], [x1, 1, 11.6], 'st', { split: '' });
    }
    m.prism('pin', 'x', [AY + 5, 8], 1, 6, 10, 'bright', { split: '' });
    const a = 120 * Math.PI / 180;
    m.prism('eccentric', 'x', [AY + 1.2 * Math.cos(a), 8 + 1.2 * Math.sin(a)], 2.8, 13.9, 15.6, 'ci', { split: '', ends: ['east', 'west'] });
    return m;
  }
  function flywheel() {
    const m = mk('material/cast_iron');
    m.ring('rim', 'x', [AY, 8], 19, 3, 22, 26, 'ci');
    m.prism('hub', 'x', [AY, 8], 2.8, 21.5, 26.5, 'ci', { split: '', ends: ['east', 'west'] });
    const arm = (n, rot) => m.box(n, [23.2, AY - 16.5, 7.2], [24.8, AY + 16.5, 8.8], 'ci',
      { split: '', rot: rot ? { axis: 'x', angle: rot, origin: [8, AY, 8] } : undefined });
    arm('arm_v');
    arm('arm_d1', 45);
    arm('arm_d2', -45);
    m.box('arm_h', [23.2, AY - 0.8, 8 - 16.5], [24.8, AY + 0.8, 8 + 16.5], 'ci', { split: '' });
    return m;
  }
  // Connecting rod with the crank pin at the origin, small end 20 units along +z.
  function conRod() {
    const m = mk('material/bright_steel');
    m.box('big_end', [6.4, -2.2, -2.2], [9.6, 2.2, 2.2], 'br', { split: '' });
    for (const x of [5.8, 9.6]) m.box(`big_end_bolt_${x}`, [x, -2.6, -0.4], [x + 0.6, 2.6, 0.4], 'st', { split: '' });
    m.box('rod', [7.2, -0.9, 2.2], [8.8, 0.9, 12], 'bright', { split: '' });
    m.box('rod_taper', [7.4, -0.7, 12], [8.6, 0.7, 17.6], 'bright', { split: '' });
    m.box('small_end', [6.4, -1.3, 17.6], [9.6, 1.3, 21], 'bright', { split: '' });
    return m;
  }
  // Piston rod and crosshead in cylinder coordinates, crosshead centre at rest z = 16.
  function pistonRod() {
    const m = mk('material/bright_steel');
    m.box('rod', [7.5, AY - 0.5, -9], [8.5, AY + 0.5, 14], 'bright', { split: '' });
    m.box('crosshead', [5.5, 1.5, 14], [10.5, 6.5, 18], 'st', { split: '' });
    m.box('slipper_top', [5, 6.5, 13.5], [11, 7.5, 18.5], 'gm', { split: '' });
    m.box('slipper_bottom', [5, 0.5, 13.5], [11, 1.5, 18.5], 'gm', { split: '' });
    m.box('crosshead_pin', [5, AY - 0.5, 15.5], [11, AY + 0.5, 16.5], 'bright', { split: '' });
    return m;
  }
  // Eccentric rod with the sheave centre at the origin, valve-rod pin 17 units along +z.
  function eccRod() {
    const m = mk('material/brass');
    m.ring('strap', 'x', [0, 0], 3.4, 0.6, 13.9, 15.6, 'br');
    m.box('rod', [VX - 0.35, -0.35, 3.3], [VX + 0.35, 0.35, 16], 'bright', { split: '' });
    m.box('fork', [VX - 0.75, -0.8, 16], [VX + 0.75, 0.8, 18], 'bright', { split: '' });
    return m;
  }
  // Valve spindle in cylinder coordinates, pin at rest z = 23.
  function valveRod() {
    const m = mk('material/bright_steel');
    m.box('spindle', [VX - 0.35, AY - 0.35, 1], [VX + 0.35, AY + 0.35, 22], 'bright', { split: '' });
    m.box('rod_block', [VX - 0.75, AY - 0.8, 22], [VX + 0.75, AY + 0.8, 24], 'st', { split: '' });
    return m;
  }
  // Governor head and one arm, both about the origin (the arm hangs along -y from its pivot).
  function govHead() {
    const m = mk('material/brass');
    m.box('collar', [-0.9, -0.8, -0.9], [0.9, 0.8, 0.9], 'br', { split: '' });
    m.box('lugs', [-1.1, -0.3, -0.25], [1.1, 0.3, 0.25], 'gm', { split: '' });
    m.box('finial', [-0.4, 0.8, -0.4], [0.4, 1.6, 0.4], 'br', { split: '' });
    return m;
  }
  function govArm() {
    const m = mk('material/brass');
    m.box('arm', [-0.2, -4, -0.2], [0.2, 0, 0.2], 'bright', { split: '' });
    m.box('ball', [-0.9, -4.9, -0.9], [0.9, -3.1, 0.9], 'br', { split: '' });
    return m;
  }

  const P = 'steam_engine_cylinder/partial/';
  const BUILDS = {
    steam_engine_cylinder: { model: cylinder },
    steam_engine_cylinder_frame: { model: frame },
    'steam_engine_cylinder/crank': { model: crank, java: P + 'crank' },
    'steam_engine_cylinder/flywheel': { model: flywheel, java: P + 'flywheel' },
    'steam_engine_cylinder/con_rod': { model: conRod, java: P + 'con_rod' },
    'steam_engine_cylinder/piston_rod': { model: pistonRod, java: P + 'piston_rod' },
    'steam_engine_cylinder/ecc_rod': { model: eccRod, java: P + 'ecc_rod' },
    'steam_engine_cylinder/valve_rod': { model: valveRod, java: P + 'valve_rod' },
    'steam_engine_cylinder/gov_head': { model: govHead, java: P + 'gov_head' },
    'steam_engine_cylinder/gov_arm': { model: govArm, java: P + 'gov_arm' },
  };

  // Whole engine at crank angle 0 for inspection: frame and crank moved 32 units south, rods placed by hand.
  function preview() {
    const m = cylinder();
    m.merge(frame(), 0, 0, 32, 'frame_');
    m.merge(crank(), 0, 0, 32, 'crank_');
    m.merge(flywheel(), 0, 0, 32, 'fly_');
    const pinZ = 40, pinY = AY + 5, cross = pinZ - Math.sqrt(400 - 25);
    m.merge(pistonRod(), 0, 0, cross - 16, 'piston_');
    const rod = conRod();                         // laid flat along -z from the pin for the preview
    for (const e of rod.els) {
      const f = [e.from[0], pinY + e.from[1], pinZ - e.to[2]], t = [e.to[0], pinY + e.to[1], pinZ - e.from[2]];
      m.els.push(Object.assign({}, e, { name: 'rod_' + e.name, from: f, to: t, rot: undefined }));
    }
    m.merge(valveRod(), 0, 0, 0, 'valve_');
    for (const s of [1, -1]) {
      const a = 40 * Math.PI / 180, bx = GX + s * (0.8 + 4 * Math.sin(a)), by = GPIVOT - 4 * Math.cos(a);
      m.box(`gov_ball_${s}`, [bx - 0.9, by - 0.9, GZ - 0.9], [bx + 0.9, by + 0.9, GZ + 0.9], 'br', { split: '' });
    }
    m.merge(govHead(), GX, GPIVOT, GZ, 'gov_');
    return m;
  }

  window.SEN = {
    paint,
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    exportAll: (root) => PCART.exportAll(root, 'boilers', BUILDS),
    preview: (root) => PCART.realize(root, preview(), 'steam_engine_preview'),
  };
})();
