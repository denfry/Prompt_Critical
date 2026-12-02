// Gas compressor of the gas processing plant, hand-authored for Blockbench (replaces the borrowed
// oil_transport/reciprocating_compressor and its crankshaft and pistons partials).
// Load inside Blockbench desktop, after the shared toolkit, the round shapes and the PWR (shared yellow):
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcround.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/core/pwr_reactor.author.js', 'utf8'))
//   eval(require('fs').readFileSync('<repo>/art/blockbench/gas_processing/gas_compressor.author.js', 'utf8'))
//   PCART.paintMaterials('<repo>'); PWR.paint('<repo>'); GCM.paint('<repo>')
//   build + save each model in turn (GCM.build / GCM.save, ids in GCM.ids)
//
// 2x2x2 (x, y, z 0..32), front to the north. A balanced-opposed two-throw reciprocating compressor (the 2GM
// type of Soviet gas plants). The crankcase runs along x on its foundation block, with the two cylinders
// opposite each other north and south on their distance pieces, each on its own throw so the inertia forces
// cancel. Each cylinder has its suction pulsation bottle above, and the valve covers are on top and bottom.
// The Create shaft comes into the lower west cell at y 8, z 8 and drives the crankshaft through the gear case
// on the west end. The flywheel is at the east end. Gas lines are yellow (GOST 14202) and jacket cooling water
// is green.
// Crankshaft partial (gas_compressor/crankshaft): the shaft along x through y 8, z 16, the flywheel with its
// spokes and the two crank throws. The renderer turns it with the Create shaft.
(function () {
  const path = require('path');
  const { rng, mix, vnoise, writePng } = PCART;
  const { wrap, smooth, fbm, field, blurred, bake, shade } = PCART.relief;
  const T = {};
  const AY = 8, AZ = 16;

  // ------------------------------------------------------------------ relief painting, 64 px a block
  // Every texture is a height field and an albedo baked with the light from the top left (PCART.relief). The helpers
  // below wrap on the 64 px tile, so a mark that leaves one edge comes back on the other.
  const W = 64, wd = (d) => d - W * Math.round(d / W);
  // A round dent (v < 0) or boss with a smooth profile.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1;
    for (let y = Math.floor(cy) - R; y <= Math.floor(cy) + R; y++) for (let x = Math.floor(cx) - R; x <= Math.floor(cx) + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What runs down a face (+y) from each source [x, y, length, width, strength]: narrows, wanders a little, fades.
  function runs(src, seed) {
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
  // Paint knocked off in small flakes [x, y, radius, squash], the outline torn by noise: 1 in the middle, 0 at the rim.
  function chips(list, seed) {
    const edge = fbm(seed, W, W, [4, 2], [1, 0.6]);
    return (x, y) => {
      for (const [cx, cy, cr, sq] of list) {
        const e = Math.hypot(wd(x + 0.5 - cx), wd(y + 0.5 - cy) * sq) + edge(x, y) * 1.3;
        if (e < cr) return 1 - e / cr;
      }
      return 0;
    };
  }
  // A noise rescaled to 0..1 over the tile, so thresholds mean the same share of the area whatever the seed drew.
  function norm(f) {
    let lo = 1e9, hi = -1e9;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const v = f(x, y); lo = Math.min(lo, v); hi = Math.max(hi, v); }
    return (x, y) => (f(x, y) - lo) / (hi - lo || 1);
  }
  // Value noise stretched sx times along x (sx divides 64), for the veneer grain printed by the forms.
  function streaks(seed, g, sx) { const n = vnoise(rng(seed), W / sx, W, g); return (x, y) => n(x / sx, y); }

  // Machine frame: the cast-iron crankcase, distance pieces and cylinders of a 2GM compressor under the grey-green
  // enamel of Soviet machine works. The casting skin shows through the paint as a slow wave with the sand tooth half
  // filled, and a few blowholes that were puttied over sit as shallow dimples with dust in them. At an overhaul a
  // fitter touched up one patch by brush from another tin: a bluer film with brush furrows and a raised edge.
  // Spanners and bars knocked chips to the red-brown GF-021 primer and the dark iron, which rusted and bled down. Oil
  // weeps from two cover joints and darkens the paint in runs, and grey dust has stuck in the wet film.
  T['gas_compressor/frame'] = () => {
    const H = field(W, W), r = rng(3801);
    const skin = fbm(3802, W, W, [32, 16], [0.7, 0.25]), tooth = fbm(3803, W, W, [4, 2], [0.07, 0.04]);
    const tone = fbm(3804, W, W, [32, 16], [1, 0.5]), torn = fbm(3805, W, W, [16, 8, 4], [1, 0.5, 0.3]);
    const fur = fbm(3806, W, W, [2, 1], [1, 0.4]), dust = fbm(3807, W, W, [4, 2], [1, 0.7]), film = fbm(3811, W, W, [16, 8], [1, 0.6]);
    // the touch-up: two overlapping brush loads laid along the stroke direction, the edge torn where the brush ran dry
    const blob = (x, y, cx, cy, a, b) => { const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = dx * Math.cos(-0.38) + dy * Math.sin(-0.38), v = -dx * Math.sin(-0.38) + dy * Math.cos(-0.38); return 1 - Math.hypot(u / a, v / b); };
    const patch = (x, y) => Math.max(blob(x, y, 35, 22, 12, 6), blob(x, y, 46, 17, 9, 5.5)) + torn(x, y) * 0.75;   // > 0 inside
    const th = -0.38, furrow = (x, y) => fur(-x * Math.sin(th) + y * Math.cos(th), (x * Math.cos(th) + y * Math.sin(th)) * 0.08);
    const flakes = [[9, 44, 2.0, 1.5], [27, 58, 0.9, 1], [56, 47, 1.4, 1.8], [18, 9, 0.7, 1], [61, 4, 0.9, 1.3], [33, 37, 0.6, 1]];
    const ch = chips(flakes, 3808);
    const rust = runs(flakes.filter((f) => f[2] > 1.1).map(([x, y, s]) => [x, y + s * 0.6, 6 + s * 5 + r() * 5, s * 0.5, 0.45]), 3809);
    // oil: a broad wet film from each weeping joint and a thin trickle or two out of it
    const oilFilm = runs([[13, 2, 24, 4.5, 0.55], [50, 30, 20, 3.6, 0.5]], 3810);
    const oilDrip = runs([[11, 6, 28, 0.9, 0.55], [15, 8, 18, 0.7, 0.45], [52, 34, 24, 0.8, 0.5]], 3812);
    const oil = (x, y) => Math.max(oilFilm(x, y) * (0.75 + film(x, y) * 0.5), oilDrip(x, y));
    for (let i = 0; i < 5; i++) dab(H, r() * W, r() * W, 1 + r() * 0.8, -0.3);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = patch(x, y), c = ch(x, y);
      let h = skin(x, y) + tooth(x, y) + oil(x, y) * 0.08;
      if (p > 0) h += 0.04 + furrow(x, y) * 0.08 + (p < 0.06 ? 0.08 * (1 - p / 0.06) : 0);
      if (c > 0) h -= 0.25 + (c > 0.35 ? 0.1 : 0);
      H.add(x, y, h);
    }
    const low = blurred(H, 2);
    return bake(H, (x, y) => {
      const p = patch(x, y), c = ch(x, y), o = oil(x, y);
      let col = shade([96, 113, 103], 1 + tone(x, y) * 0.05);
      if (p > 0) col = shade([94, 113, 105], 1.01 + furrow(x, y) * 0.025);
      if (c > 0.35) col = mix([66, 63, 58], [102, 64, 44], 0.35 + dust(x, y) * 0.5);
      else if (c > 0) col = mix([116, 70, 52], [96, 113, 103], 0.15);
      col = mix(col, [108, 70, 46], rust(x, y) * 0.55);
      const hole = Math.max(0, low(x, y) - H.at(x, y) - 0.08);
      col = mix(col, [124, 120, 106], Math.min(0.35, hole * 1.6));
      if (o > 0.02) {
        col = mix(col, [56, 62, 50], Math.min(0.5, o * 0.7));
        if (dust(x, y) > 0.3 && o > 0.25) col = mix(col, [100, 96, 84], 0.25);
      }
      return col;
    }, 0.75, { cavity: 0.12, gloss: 0.1 });
  };
  // Foundation: the concrete block the compressor is bolted down to, cast against plywood forms. The cement skin is
  // cloudy where the form oil and the bleed water lay, with a faint imprint of the veneer grain; air trapped against
  // the plywood left bugholes and a scatter of pinholes, and a form-tie cone was filled with paler mortar. Years of
  // oil off the crankcase have soaked in as dark blotches, darkest where the drips land, with grey dust caked on them.
  T['gas_compressor/foundation'] = () => {
    const H = field(W, W), r = rng(3811);
    const veneer = streaks(3812, 2, 8), wave = fbm(3814, W, W, [32, 16], [0.45, 0.2]);
    const paste = fbm(3815, W, W, [8, 4, 2], [1, 0.6, 0.35]), soak = norm(fbm(3816, W, W, [32, 16, 8], [1, 0.6, 0.3])), crust = fbm(3817, W, W, [2, 1], [1, 0.6]);
    const cloud = fbm(3818, W, W, [32, 16, 8], [1, 0.6, 0.4]), bleed = fbm(3819, W, W, [16, 8], [1, 0.5]);
    const O = field(W, W);
    for (const [x, y, s] of [[18, 40, 4.5], [22, 47, 2.6], [46, 12, 3.4], [9, 23, 1.8], [56, 53, 2.4]]) { dab(O, x, y, s * 2.4, 0.35); dab(O, x, y, s, 0.5); }
    const holes = [];
    for (let i = 0; i < 12; i++) { const x = r() * W, y = r() * W, s = 0.5 + r() * r() * 0.9; holes.push([x, y, s]); dab(H, x, y, s + 0.3, -0.6); }
    for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * W; holes.push([x, y, 0.55]); dab(H, x, y, 0.8, -0.18); }
    const TIE = [24, 23.5];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = Math.hypot(x + 0.5 - TIE[0], y + 0.5 - TIE[1]);
      H.add(x, y, wave(x, y) + (veneer(x, y) - 0.5) * 0.07 + paste(x, y) * 0.1 - (t < 2.8 ? 0.22 : 0));
    }
    return bake(H, (x, y) => {
      const t = Math.hypot(x + 0.5 - TIE[0], y + 0.5 - TIE[1]);
      let c = shade([141, 138, 131], 1 + cloud(x, y) * 0.08 + paste(x, y) * 0.03 + (veneer(x, y) - 0.5) * 0.03);
      if (bleed(x, y) > 0.3) c = mix(c, [120, 120, 118], smooth(0.3, 0.6, bleed(x, y)) * 0.3);   // darker grey where bleed water stood
      if (t < 2.8) c = shade([152, 149, 140], 1 + paste(x, y) * 0.03);
      for (const [hx, hy, s] of holes) if (Math.hypot(wd(x + 0.5 - hx), wd(y + 0.5 - hy)) < s * 0.7) c = shade(c, 0.86);
      const o = Math.min(1, smooth(0.5, 0.92, soak(x, y)) * 0.6 + O.at(x, y));
      if (o > 0.02) {
        c = mix(c, [86, 82, 74], o * 0.6);
        if (crust(x, y) > 0.25 && o > 0.35) c = mix(c, [116, 112, 102], 0.22);
      }
      return c;
    }, 0.7, { cavity: 0.14 });
  };

  const MAT = {
    fr: { tex: 'gas_compressor/frame', P: 16 }, fd: { tex: 'gas_compressor/foundation', P: 16 }, yel: { tex: 'pwr_reactor/yellow', P: 8 },
  };
  const mk = (p) => Object.assign(new PCART.Model(MAT, {}), { particle: p || 'gas_compressor/frame' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, PCART.ASSETS, 'textures/block', n + '.png'));
    return Object.keys(T).length;
  }

  function compressor() {
    const m = mk();
    m.box('foundation', [0, 0, 4], [32, 2, 28], 'fd');
    // crankcase along x with the bearing caps on top and the inspection doors on the sides
    m.box('crankcase', [5, 2, 11], [27, 13, 21], 'fr');
    for (const x of [7, 15, 23]) m.box(`cap_${x}`, [x, 13, 13.4], [x + 2, 14.2, 18.6], 'fr', { split: '' });
    for (const x of [9, 19]) {
      m.box(`door_n_${x}`, [x, 4, 10.6], [x + 4, 9, 11], 'fr', { split: '' });
      m.box(`door_s_${x}`, [x, 4, 21], [x + 4, 9, 21.4], 'fr', { split: '' });
    }
    // gear case from the input shaft (y 8, z 8) up to the crankshaft line, the input bearing
    m.box('gear_case', [0.4, 2, 2], [5, 14, 21], 'fr', { split: '' });
    m.prism('input_bearing', 'x', [8, 8], 2.2, 0, 0.4, 'ci', { split: '', ends: ['west'] });
    // flywheel guard on the east end
    m.box('flywheel_guard_base', [27, 2, 7.6], [31.6, 3, 24.4], 'yel', { split: '' });
    // two opposed throws: distance piece with crosshead guide, cylinder, valve covers, suction bottle above
    for (const [n, s] of [['n', -1], ['s', 1]]) {
      const z0 = s < 0 ? 5 : 21, z1 = s < 0 ? 11 : 27, c0 = s < 0 ? 0.2 : 27, c1 = s < 0 ? 5 : 31.8, x0 = n === 'n' ? 9 : 17;
      m.box(`distance_${n}`, [x0, 4, z0], [x0 + 6, 11, z1], 'fr', { split: '' });
      m.box(`guide_window_${n}`, [x0 + 1, 6, s < 0 ? z0 + 1 : z0 + 1], [x0 + 5, 9, s < 0 ? z1 - 1 : z1 - 1], 'soot', { split: '', hide: ['up', 'down'] });
      m.prism(`cylinder_${n}`, 'z', [x0 + 3, 8], 4.2, c0, c1, 'fr', { split: '', ends: [s < 0 ? 'north' : 'south'] });
      m.box(`head_${n}`, [x0 - 1.4, 3.4, s < 0 ? 0 : 31.4], [x0 + 7.4, 12.6, s < 0 ? 0.6 : 32], 'ci', { split: '' });
      for (const dz of [1.2, 3]) {
        const z = s < 0 ? c0 + dz : c1 - dz - 1.4;
        m.box(`valve_top_${n}_${dz}`, [x0 + 1.6, 12, z], [x0 + 4.4, 13.2, z + 1.4], 'ci', { split: '' });
        m.box(`valve_bot_${n}_${dz}`, [x0 + 1.6, 2.6, z], [x0 + 4.4, 3.8, z + 1.4], 'ci', { split: '' });
      }
      const zb = s < 0 ? 2.8 : 29.2;
      m.prism(`bottle_${n}`, 'x', [19, zb], 2.6, x0 - 3, x0 + 9, 'yel', { split: '', ends: ['east', 'west'] });
      m.box(`bottle_neck_${n}`, [x0 + 2.2, 13.2, zb - 0.8], [x0 + 3.8, 16.6, zb + 0.8], 'yel', { split: '' });
      m.box(`suction_${n}`, [x0 + 2.2, 21.4, zb - 0.8], [x0 + 3.8, 32, zb + 0.8], 'yel', { split: 'y' });
      m.box(`discharge_${n}`, [x0 + 7.4, 0.6, s < 0 ? 0.6 : 29.6], [x0 + 8.8, 2.6, s < 0 ? 2.4 : 31.4], 'yel', { split: '' });
      m.box(`cw_${n}`, [x0 - 0.6, 6, s < 0 ? 1.4 : 29.6], [x0 + 0.2, 13, s < 0 ? 2.2 : 30.4], 'green', { split: '' });
      m.box(`relief_${n}`, [x0 + 5, 21, zb - 0.6], [x0 + 6.4, 23, zb + 0.6], 'red', { split: '' });
    }
    // suction header across the top, discharge header low at the back
    m.box('suction_header', [0, 30, 1.6], [32, 32, 3.6], 'yel', { split: 'x' });
    m.box('suction_header_s', [0, 30, 28.4], [32, 32, 30.4], 'yel', { split: 'x' });
    m.box('lube_box', [24, 13, 11.6], [27, 17, 15], 'fr', { split: '' });
    m.box('lube_sight', [24.4, 15, 11.4], [26.6, 16.4, 11.6], 'br', { split: '' });
    return m;
  }

  // Crankshaft partial: turned about x through y 8, z 16.
  function crankshaft() {
    const m = mk('material/bright_steel');
    m.prism('shaft', 'x', [AY, AZ], 1.1, 5, 30, 'bright', { split: '' });
    m.prism('gear_shaft', 'x', [AY, AZ], 1.1, 0.6, 5, 'bright', { split: '' });
    for (const [n, x, dy] of [['n', 11, 2], ['s', 19, -2]]) {
      m.box(`web_${n}_0`, [x - 1.6, AY - 2.6, AZ - 1.6], [x - 0.8, AY + 2.6, AZ + 1.6], 'st', { split: '' });
      m.box(`web_${n}_1`, [x + 0.8, AY - 2.6, AZ - 1.6], [x + 1.6, AY + 2.6, AZ + 1.6], 'st', { split: '' });
      m.box(`pin_${n}`, [x - 0.8, AY + dy - 0.8, AZ - 0.8], [x + 0.8, AY + dy + 0.8, AZ + 0.8], 'bright', { split: '' });
    }
    m.prism('flywheel_rim', 'x', [AY, AZ], 6.6, 28, 31, 'ci', { split: '', ends: ['east', 'west'] });
    m.box('flywheel_mark', [31, AY + 4.6, AZ - 0.5], [31.2, AY + 6.4, AZ + 0.5], 'red', { split: '' });
    return m;
  }

  const BUILDS = {
    gas_compressor: { model: compressor },
    'gas_compressor/crankshaft': { model: crankshaft, java: 'gas_compressor/partial/crankshaft' },
  };

  window.GCM = {
    paint, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'gas_processing', id, BUILDS[id].java),
    preview(root) { return PCART.realize(root, compressor().merge(crankshaft(), 0, 0, 0, 'c_'), 'gas_compressor_preview'); },
  };
})();
