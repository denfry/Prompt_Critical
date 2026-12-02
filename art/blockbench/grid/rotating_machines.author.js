// Rotating machines of the I1 grid, hand-authored for Blockbench (replace the spec_grid.py placeholders): the
// shaft-driven synchronous generator with its rotor, the DC exciter, and the induction motor (0.4 kV and 6 kV)
// with its shaft.
// Load inside Blockbench desktop, after the shared toolkit:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/grid/rotating_machines.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); RMC.paint('<repo>')
//   build + save each model in turn (RMC.build / RMC.save, ids in RMC.ids)
//
// All 1x1x1, front to the north, axis along z through (8, 8): GridClient spins the generator rotor and the motor
// shaft (SPIN_Z about x 8, y 8).
// Generator: a cast stator frame on feet with ventilating ducts, end shields whose spokes leave open windows
// (cutout) so the rotor's fans are seen turning inside, the terminal box on top with three copper leads, lifting
// eyes and a nameplate. The Create shaft comes in from the south through the coupling half on the rotor.
// Exciter: a small DC machine, frame with brush gear over the commutator end and a forcing lamp.
// Motor: totally enclosed fan-cooled, ribbed frame, flange at the shaft end (north), fan cowl at the back; the
// 6 kV variant has a taller frame and a bigger terminal box.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, rect, grain, writePng } = PCART;
  const { smooth, cells, fbm, field, blurred, bake, shade } = PCART.relief;
  const T = {};

  // ---------------------------------------------------------------- relief painting (art restyle, 4 px per unit)
  // Height field plus albedo, lit from the top left and baked in (PCART.relief). A tiled texture of period 16 units is
  // 64 px; the dials and doors mapped whole keep their layout at twice the old 32 px coordinates.
  const wd = (d, n) => d - n * Math.round(d / n);
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, dirt or oil in a soft run that narrows, wanders and fades over len px.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes [x, y, size]: 2 inside (bare metal), 1 on the torn rim (primer), 0 on the paint.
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
  // A soft straight mark (scuff, scratch) into a mask.
  function stroke(F, x0, y0, a, len, wid, v) {
    for (let t = 0; t < len; t += 0.5) dab(F, x0 + Math.cos(a) * t, y0 + Math.sin(a) * t, wid, v * Math.sin(Math.PI * (t + 0.5) / (len + 1)));
  }
  // Enamel over sheet steel: the faint wave of the sheet under the coat, knocks chipped through the red-brown primer
  // to the steel, and what the place leaves on it: rust bled from the chips and run down (outdoors), rain dirt in
  // streaks, oil weeping in dark runs, greasy finger marks, boot and trolley scuffs, paint chalked by the sun.
  function enamel(o) {
    const W = o.W || 64, r = rng(o.seed), H = field(W, W), R = field(W, W), O = field(W, W), D = field(W, W), S = field(W, W), K = field(W, W);
    const wave = fbm(o.seed + 1, W, W, [32, 16], [1, 0.5]), peel = fbm(o.seed + 2, W, W, [4, 2], [1, 0.6]);
    const tone = fbm(o.seed + 3, W, W, [32, 16, 8], [1, 0.5, 0.25]);
    const flakes = [];
    for (const s of o.chips || []) {
      const cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]);
      if (o.rust) { dab(R, cx, cy, s * 1.9, 0.45 * o.rust); smear(R, cx, cy + s, (4 + r() * 10) * o.rust, 0.5 + s * 0.35, 0.9 * o.rust, r); }
    }
    const chip = chips(W, flakes, o.seed + 4);
    for (let i = 0; i < (o.runs || 0); i++) smear(D, r() * W, r() * W, 16 + r() * 34, 0.7 + r() * 1.3, 0.7, r);
    for (let i = 0; i < (o.oil || 0); i++) smear(O, r() * W, r() * W, 8 + r() * 18, 1.6 + r() * 1.6, 1.1, r);
    for (let k = 0; k < (o.smudge || 0); k++) { const cx = r() * W, cy = r() * W; for (let i = 0; i < 4; i++) dab(S, cx + (r() - 0.5) * 9, cy + (r() - 0.5) * 6, 1.3 + r() * 0.9, 0.5); }
    for (let k = 0; k < (o.scuffs || 0); k++) stroke(K, r() * W, r() * W, (r() - 0.5) * 0.7 + (r() < 0.5 ? 0 : Math.PI), 5 + r() * 10, 0.8, 0.7);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * (o.wave || 0.8) + peel(x, y) * 0.12 - (k ? 0.5 : 0) - (k === 2 ? 0.3 : 0) + Math.min(1, O.at(x, y)) * 0.12 + (o.hfn ? o.hfn(x, y, k) : 0));
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? (o.metal || [100, 98, 96]) : k === 1 ? [122, 64, 46] : shade(o.base, 1 + tone(x, y) * (o.mottle || 0.05));
      if (!k && o.chalk) c = mix(c, o.chalkTo || [214, 212, 204], o.chalk * smooth(-0.2, 0.5, tone(x, y)));
      const d = Math.min(1, D.at(x, y)); if (d > 0.02) c = mix(c, o.dirt || [104, 96, 82], d * 0.32);
      const s = Math.min(1, S.at(x, y)); if (s > 0.02) c = shade(c, 1 - s * 0.1);
      const kk = Math.min(1, K.at(x, y)); if (kk > 0.02) c = mix(c, o.scuffCol || [74, 72, 70], kk * 0.45);
      const oo = Math.min(1, O.at(x, y)); if (oo > 0.02) c = mix(shade(c, 1 - 0.25 * oo), [62, 52, 36], 0.2 * oo);
      const rr = Math.min(1, R.at(x, y)); if (rr > 0.04) c = mix(c, [122, 68, 40], rr * (k === 2 ? 0.85 : 0.55));
      if (o.cfn) c = o.cfn(x, y, c, k);
      return c;
    }, o.k || 0.8, { gloss: o.gloss == null ? 0.15 : o.gloss, cavity: 0.12 });
  }

  // Generator enamel: Elektrosila dark green over cast and rolled steel, oil-darkened low down (the bottom of each tile
  // is the foot of the frame: oil weeps down it and mixes with dust), hand marks, a knock or two at the feet.
  T['shaft_generator/enamel'] = () => enamel({ seed: 2401, base: [52, 82, 64], chips: [1, 0.8], rust: 0.2, runs: 3, oil: 3, smudge: 1, wave: 0.9, mottle: 0.05, metal: [104, 100, 94],
    cfn: (x, y, c) => (y > 44 ? mix(c, [30, 36, 32], Math.min(0.75, (y - 44) / 26)) : c) });
  // Stator core seen through the frame: packets of laminations separated by radial ventilating ducts (dark slots every
  // 8 px, 2 px wide) with the bright edges of the spacer fingers across them.
  T['shaft_generator/ducts'] = () => {
    const duct = (x, y) => y >= 6 && y < 58 && wd(x - 4, 8) >= -1 && wd(x - 4, 8) < 1 && x % 8 >= 3 && x % 8 < 5;
    const finger = (x, y) => duct(x, y) && y % 12 < 3;
    return enamel({ seed: 2411, base: [52, 82, 64], chips: [0.7], wave: 0.5, mottle: 0.04, oil: 1,
      hfn: (x, y) => (duct(x, y) ? (finger(x, y) ? -0.2 : -0.9) : 0) + (y >= 6 && y < 58 && x % 8 === 2 ? 0.12 : 0),
      cfn: (x, y, c) => (finger(x, y) ? [88, 96, 90] : duct(x, y) ? [20, 28, 24] : c) });
  };
  // End shield: cast iron ring, hub and six spokes with open windows between them (cutout), painted the frame's green;
  // the rim is raised, the spokes taper into the hub with a fillet, the casting has the tooth of its sand, and a few
  // chips and a rust bloom show at the rim.
  T['shaft_generator/shield'] = () => {
    const W = 64, H = field(W, W), fine = fbm(2422, W, W, [4, 2, 1], [1, 0.6, 0.3]), tone = fbm(2423, W, W, [16, 8], [1, 0.5]), r = rng(2424);
    const info = (x, y) => {
      const dx = x + 0.5 - 32, dy = y + 0.5 - 32, d = Math.hypot(dx, dy) / 32, a = Math.atan2(dy, dx), sp = Math.abs(Math.sin(a * 3)) < 0.22;
      return { d, solid: d <= 1 && (d > 0.82 || d < 0.32 || sp), sp };
    };
    const chp = chips(W, [[10, 30, 1.4], [52, 20, 1.1]], 2425);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = info(x, y);
      H.set(x, y, p.solid ? 0.6 + fine(x, y) * 0.5 + (p.d > 0.9 ? 0.4 : p.d < 0.32 ? 0.5 : 0) - (chp(x, y) ? 0.3 : 0) : -1.5);
    }
    const im = bake(H, (x, y) => {
      const p = info(x, y), k = chp(x, y);
      if (k === 2) return [104, 96, 88];
      let c = shade(p.d > 0.82 ? [46, 74, 58] : [56, 86, 68], 1 + tone(x, y) * 0.12);
      if (k === 1) c = [102, 58, 44];
      return c;
    }, 0.9, { cavity: 0.12 });
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) if (!info(x, y).solid) im.d[(y * W + x) * 4 + 3] = 0;
    return im;
  };
  // Copper for the leads and the fan blades: drawn and rolled copper, bright along the draw, fine long scratches, a
  // brown tarnish in the lee of the blades and where fingers have been.
  T['shaft_generator/copper'] = () => {
    const W = 64, H = field(W, W), draw = fbm(2431, 16, W, [8, 4, 2], [1, 0.6, 0.4]), tarn = fbm(2432, W, W, [16, 8, 4], [1, 0.6, 0.4]), soft = fbm(2433, W, W, [32, 16], [1, 0.5]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, draw(x / 4, y) * 0.2 + soft(x, y) * 0.3);
    return bake(H, (x, y) => {
      let c = shade([188, 112, 62], 1 + draw(x / 4, y) * 0.22 + soft(x, y) * 0.1);
      return mix(c, [122, 70, 44], smooth(0.2, 0.5, tarn(x, y)) * 0.28);
    }, 0.7, { gloss: 0.3, cavity: 0.08 });
  };
  // Rotor: salient poles with their field coils, dark varnish over the laminated pole body; every 16 px a band of the
  // copper strip wound edge-on, 6 px wide, its turns every 2 px with varnish between and a brighter crown.
  T['shaft_generator/rotor'] = () => {
    const W = 64, tone = fbm(2441, W, W, [16, 8, 4], [1, 0.5, 0.3]), fine = fbm(2442, W, W, [4, 2], [1, 0.6]);
    const band = (y) => { const v = y % 16; return v < 6 ? v : -1; };
    return enamel({ seed: 2443, base: [62, 54, 46], chips: [0.8], wave: 0.7, mottle: 0.1, oil: 2, k: 0.9, metal: [110, 104, 98],
      hfn: (x, y) => { const v = band(y); return v < 0 ? 0 : 0.5 + Math.cos((x % 4 - 1.5) * 0.8) * 0.3; },
      cfn: (x, y, c) => { const v = band(y); if (v < 0) return c; const crest = (x % 4 === 1 || x % 4 === 2); return mix(crest ? [168, 100, 56] : [96, 56, 34], [196, 126, 70], v === 1 || v === 2 ? 0.18 : 0); } });
  };
  // Motor enamel: RAL 5010 gentian blue on a cast ribbed frame, the paint sagged a little where it ran thick, dusty.
  T['electric_motor/enamel'] = () => enamel({ seed: 2451, base: [36, 76, 124], chips: [1, 0.7], rust: 0.2, runs: 2, oil: 1, smudge: 1, wave: 0.9, mottle: 0.05, metal: [100, 98, 94], gloss: 0.2 });
  // Fan cowl grille: stamped steel in the frame's blue, a slot every 8 px (a thin slit with rounded ends, 3 px high,
  // 48 px long), dark inside and with the stamped edge catching the light.
  T['electric_motor/cowl'] = () => {
    const slot = (x, y) => x >= 8 && x < 56 && (y - 8) % 8 >= 0 && (y - 8) % 8 < 3 && y >= 8 && y < 60 && !(x < 10 && (y - 8) % 8 !== 1) && !(x > 53 && (y - 8) % 8 !== 1);
    return enamel({ seed: 2461, base: [36, 76, 124], chips: [0.7], wave: 0.6, mottle: 0.04, oil: 1,
      hfn: (x, y) => (slot(x, y) ? -1.2 : 0), cfn: (x, y, c) => (slot(x, y) ? [14, 20, 28] : c) });
  };
  // Exciter brush gear: the commutator is a ring of copper bars each 6 px wide with a 2 px mica undercut between them,
  // every bar its own tarnish and a black track of carbon dust under each brush; three brass brush holders (8 px
  // apart pairs of two, 12 px pitch) with a rivet in each, a carbon brush showing in its mouth.
  T['generator_exciter/brushes'] = () => {
    const W = 64, H = field(W, W), tone = fbm(2472, W, W, [16, 8], [1, 0.5]), dust = fbm(2473, W, W, [8, 4], [1, 0.6]);
    const barTone = []; { const r = rng(2471); for (let i = 0; i < 8; i++) barTone.push(0.9 + r() * 0.2); }
    const hold = (x, y) => { if (y < 8 || y >= 28) return 0; const u = (x - 4) % 12; return u >= 0 && u < 6 && x >= 4 ? 1 : 0; };
    const brush = (x, y) => { if (y < 12 || y >= 24) return 0; const u = (x - 4) % 12; return u >= 1 && u < 5 && x >= 4 ? 1 : 0; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const u = x % 8; let h = u >= 6 ? -0.8 : (u === 0 ? 0.0 : 0.15) + tone(x, y) * 0.15;
      if (hold(x, y)) h = 0.8 + (brush(x, y) ? -0.5 : 0);
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const u = x % 8, bar = Math.floor(x / 8);
      if (brush(x, y)) return shade([30, 30, 32], 1 + dust(x, y) * 0.3);
      if (hold(x, y)) { const rv = Math.hypot(((x - 4) % 12) - 3, y - 10) < 1.2; return rv ? [150, 120, 60] : shade([200, 168, 92], 1 + tone(x, y) * 0.15); }
      if (u >= 6) return [60, 40, 24];
      let c = shade([186, 110, 60], barTone[bar] * (1 + tone(x, y) * 0.1));
      if (y >= 28 && y < 44 && ((x - 4) % 12) < 6 && x >= 4) c = mix(c, [40, 32, 28], 0.4 * smooth(-0.2, 0.3, dust(x, y)));
      return c;
    }, 0.8, { gloss: 0.2, cavity: 0.1 });
  };

  const MAT = {
    ge: { tex: 'shaft_generator/enamel', P: 16 }, duct: { tex: 'shaft_generator/ducts', P: 16 },
    cu: { tex: 'shaft_generator/copper', P: 16 }, rot: { tex: 'shaft_generator/rotor', P: 16 },
    me: { tex: 'electric_motor/enamel', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'shaft_generator/enamel' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  // Radial bar about the z axis through (8, 8) at angle a (multiple of 22.5; 0 = up), radius r0..r1, width w,
  // z0..z1 (same trick as the shearer drum: nearest quarter, then the rest as a rotation within +-45).
  function radialZ(m, name, z0, z1, r0, r1, w, a, mat) {
    const q = Math.round(a / 90), rest = a - q * 90, dir = ((q % 4) + 4) % 4;
    let f, t;
    if (dir === 0) { f = [8 - w / 2, 8 + r0, z0]; t = [8 + w / 2, 8 + r1, z1]; }
    else if (dir === 1) { f = [8 + r0, 8 - w / 2, z0]; t = [8 + r1, 8 + w / 2, z1]; }
    else if (dir === 2) { f = [8 - w / 2, 8 - r1, z0]; t = [8 + w / 2, 8 - r0, z1]; }
    else { f = [8 - r1, 8 - w / 2, z0]; t = [8 - r0, 8 + w / 2, z1]; }
    m.box(name, f, t, mat, { split: '', rot: rest ? { axis: 'z', angle: rest, origin: [8, 8, 8] } : undefined });
  }

  function generator() {
    const m = mk();
    m.box('feet_w', [1, 0, 2.6], [4.4, 2, 13.4], 'ge', { split: '' });
    m.box('feet_e', [11.6, 0, 2.6], [15, 2, 13.4], 'ge', { split: '' });
    m.prism('stator', 'z', [8, 8], 6.7, 4, 12, 'duct', { split: '' });
    for (const [z0, z1] of [[2.6, 4], [12, 13.4]]) m.prism(`frame_ring_${z0}`, 'z', [8, 8], 6.8, z0, z1, 'ge', { split: '' });
    // end shields: open spokes (cutout texture) on both faces, bearing housings in the middle
    m.disc('shield_n', 'z', [8, 8], 6.2, 2.6, 2.8, 'ge', 'shaft_generator/shield', 'north');
    m.disc('shield_s', 'z', [8, 8], 6.2, 13.2, 13.4, 'ge', 'shaft_generator/shield', 'south');
    m.prism('bearing_n', 'z', [8, 8], 1.8, 1.4, 2.6, 'ge', { split: '', ends: ['north'] });
    m.prism('bearing_s', 'z', [8, 8], 1.8, 13.4, 14.6, 'ge', { split: '', ends: ['south'] });
    // terminal box with three copper leads, lifting eyes, nameplate
    m.box('terminal_box', [5, 14, 5.6], [11, 16, 10.6], 'ge', { split: '' });
    for (const x of [5.6, 7.6, 9.6]) m.box(`lead_${x}`, [x, 15, 10.6], [x + 0.8, 15.8, 12.4], 'cu', { split: '' });
    for (const z of [3.2, 12.2]) m.box(`eye_${z}`, [7.4, 14.2, z], [8.6, 15.4, z + 0.6], 'st', { split: '' });
    m.box('nameplate', [13.6, 6, 6], [14.8, 9, 10], 'br', { split: '' });
    return m;
  }

  // Generator rotor partial: shaft right through, salient-pole body, a fan behind each shield, coupling half at
  // the south end.
  function genRotor() {
    const m = mk('shaft_generator/rotor');
    m.prism('shaft', 'z', [8, 8], 0.9, 0, 16, 'bright', { split: '', ends: ['north', 'south'] });
    m.prism('body', 'z', [8, 8], 4.2, 4.2, 11.8, 'rot', { split: '' });
    for (const z of [3, 12.2]) for (let k = 0; k < 8; k++) radialZ(m, `fan_${z}_${k}`, z, z + 0.8, 1, 5.4, 0.5, k * 45, 'cu');
    m.prism('coupling', 'z', [8, 8], 2.4, 14.8, 16, 'ci', { split: '', ends: ['north', 'south'] });
    return m;
  }

  // DC exciter at real size (frame Ø 0.8 m, 1 m long) on a cast pedestal: 1x2x1, the controller on the generator
  // axis (8, 8) 1.5 m up, the pedestal in the cell below (y -16..0). The coupling faces south onto the generator's
  // shaft; the commutator and its brush gear are at the outboard (north) end, with the forcing lamp and terminal box.
  function exciter() {
    const m = mk();
    m.box('ped_base', [1, -16, 1], [15, -14, 15], 'ci', { split: '' });
    m.box('ped_column', [3, -14, 3], [13, 0, 13], 'ge', { split: '' });
    for (const [x0, x1, z0, z1] of [[2, 3, 6, 10], [13, 14, 6, 10], [6, 10, 2, 3], [6, 10, 13, 14]]) m.box(`ped_rib_${x0}_${z0}`, [x0, -14, z0], [x1, -2, z1], 'ge', { split: '' });
    for (const x of [1.8, 13.2]) for (const z of [1.8, 13.2]) m.box(`ped_bolt_${x}_${z}`, [x, -14, z], [x + 1, -13.4, z + 1], 'st', { split: '' });
    m.box('ped_top', [2, -0.4, 2], [14, 0, 14], 'ci', { split: '' });
    m.box('feet', [2.4, 0, 3], [13.6, 1.8, 14], 'ge', { split: '' });
    m.prism('frame', 'z', [8, 8], 6.4, 3.4, 14.4, 'ge', { split: '', ends: ['north', 'south'] });
    for (const z of [3.4, 13.4]) m.prism(`yoke_ring_${z}`, 'z', [8, 8], 6.8, z, z + 1, 'ge', { split: '' });
    // commutator end: copper commutator, four brush arms on a rocker ring, cover
    m.prism('commutator', 'z', [8, 8], 3.2, 0.6, 3.4, 'cu', { split: '', ends: ['north'] });
    m.prism('rocker', 'z', [8, 8], 4.6, 2.2, 2.8, 'ge', { split: '' });
    for (const [x0, y0, x1, y1] of [[7.2, 11.2, 8.8, 13], [7.2, 3, 8.8, 4.8], [11.2, 7.2, 13, 8.8], [3, 7.2, 4.8, 8.8]]) m.box(`brush_${x0}_${y0}`, [x0, y0, 1], [x1, y1, 2.4], 'br', { split: '' });
    m.box('brush_gear', [3.4, 14.4, 4], [12.6, 15, 9], 'ge', { split: '', face: { up: { tex: 'generator_exciter/brushes', uv: [0, 0, 16, 16] } } });
    m.prism('shaft', 'z', [8, 8], 1.1, 0, 16, 'bright', { split: '', ends: ['north', 'south'] });
    m.prism('coupling', 'z', [8, 8], 2.8, 14.4, 16, 'ci', { split: '', ends: ['south'] });
    m.box('terminal_box', [5, 14.4, 9.4], [11, 16, 13], 'ge', { split: '' });
    m.box('lamp_forcing', [11.8, 12.4, 2.4], [13.2, 13.8, 3.2], 'red', { split: '' });
    m.box('rating_plate', [14.4, 5, 6], [14.8, 8, 10], 'br', { split: '' });
    return m;
  }

  // TEFC induction motor; mv = the 6 kV variant (taller frame, bigger terminal box).
  function motor(mv) {
    const m = mk('electric_motor/enamel');
    const r = mv ? 5.6 : 5;
    m.box('feet_w', [1.6, 0, 3], [4.6, 1.6, 13], 'me', { split: '' });
    m.box('feet_e', [11.4, 0, 3], [14.4, 1.6, 13], 'me', { split: '' });
    m.box('foot_web_w', [3.4, 1.6, 4], [5.4, 9 - r, 12], 'me', { split: '' });
    m.box('foot_web_e', [10.6, 1.6, 4], [12.6, 9 - r, 12], 'me', { split: '' });
    m.prism('frame', 'z', [8, 8], r, 2.6, 13, 'me', { split: '', ends: ['north', 'south'] });
    // cooling ribs all round except under the feet (the 100 kW frame is ribbed on every side)
    const ribs = mv ? [-3, -2, -1, 0, 1, 2, 3, -4, 4] : [-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6];
    for (const k of ribs) radialZ(m, `rib_${k}`, 2.8, 13, r - 0.2, r + 0.9, 0.5, k * 22.5, 'me');
    if (!mv) {
      // slide rails under the feet (belt or coupling alignment), earthing stud, lifting eye, conduit to the floor
      for (const x of [1.1, 11.1]) m.box(`rail_${x}`, [x, 0, 1.6], [x + 3.8, 0.6, 14.4], 'st', { split: '' });
      for (const x of [2.4, 12.2]) for (const z of [2, 13.4]) m.box(`rail_bolt_${x}_${z}`, [x, 0.6, z], [x + 1, 1.1, z + 0.6], 'bright', { split: '' });
      m.box('eye', [7.4, 8 + r + 0.6, 6.6], [8.6, 8 + r + 2, 7.2], 'st', { split: '' });
      m.box('earth_stud', [14.4, 1.6, 11], [15, 2.4, 12], 'br', { split: '' });
      m.box('conduit', [11.8, 0, 7.4], [12.8, 12.6, 8.6], 'st', { split: 'y' });
    }
    m.prism('flange', 'z', [8, 8], r - 0.6, 1.4, 2.6, 'me', { split: '', ends: ['north'] });
    m.prism('cowl', 'z', [8, 8], r + 0.4, 13, 15.4, 'me', { split: '' });
    m.disc('cowl_grille', 'z', [8, 8], r + 0.2, 15.4, 15.6, 'me', 'electric_motor/cowl', 'south');
    const tb = mv ? [4.4, 13.6, 4.6, 11.6, 16, 11.4] : [5, 12.6, 5.6, 11, 15, 10.6];
    m.box('terminal_box', [tb[0], tb[1], tb[2]], [tb[3], tb[4], tb[5]], 'me', { split: '' });
    m.box('gland', [tb[3], tb[1] + 0.6, 7.4], [tb[3] + 1.2, tb[1] + 1.8, 8.6], 'br', { split: '' });
    m.box('rating_plate', [13.8, 4.6, 6], [14.4, 6.8, 10], 'br', { split: '' });
    return m;
  }

  // Motor shaft partial: shaft end at the flange with the key.
  function motorShaft() {
    const m = mk('material/bright_steel');
    m.prism('shaft', 'z', [8, 8], 1, 0, 1.4, 'bright', { split: '', ends: ['north'] });
    m.box('key', [7.75, 8.8, 0], [8.25, 9.3, 1.4], 'st', { split: '' });
    return m;
  }

  const BUILDS = {
    shaft_generator: { model: generator },
    'shaft_generator/rotor': { model: genRotor, java: 'shaft_generator/partial/rotor' },
    generator_exciter: { model: exciter },
    electric_motor: { model: () => motor(false) },
    electric_motor_mv: { model: () => motor(true) },
    'electric_motor/shaft': { model: motorShaft, java: 'electric_motor/partial/shaft' },
  };

  window.RMC = {
    paint, ids: Object.keys(BUILDS),
    javaOf: (id) => BUILDS[id].java || id,
    // Synchronous export for art/tools/pcart_headless.js (where PCART.realize and PCART.save are synchronous).
    exportAll(root, ids) { const out = {}; for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'grid', id, BUILDS[id].java); } return out; },
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'grid', id, BUILDS[id].java),
    preview(root) {
      return PCART.realize(root, generator().merge(genRotor(), 0, 0, 0, 'r_').merge(exciter(), 20, 0, 0, 'x_')
        .merge(motor(false), 40, 0, 0, 'm_').merge(motorShaft(), 40, 0, 0, 's_').merge(motor(true), 60, 0, 0, 'v_'), 'rotating_preview');
    },
  };
})();
