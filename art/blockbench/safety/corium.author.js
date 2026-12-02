// Corium: the molten core after it has left the vessel. Uranium-zirconium oxide melt at ~2500 C glows yellow-white
// where it is open and runs; within minutes it skins over with a dark oxide crust that cracks as the melt under it
// moves, the cracks glowing orange (photographs of the KROTOS/FARO and VULCANO spreading tests, and the corium "lava"
// of Chernobyl unit 4 before it set). Two blocks:
//   corium       — the melt front in the concrete (MCCI): a crusted lump whose open top still runs;
//   corium_pool  — the melt spread over the cavity floor: a layer about 15 cm deep (2.5 px) of running melt with
//                  floating plates of crust on it.
// Textures (64 px): corium/melt (8-frame strip, flowing, loops) and corium/crust (static, glowing cracks). Every
// element is a glow_ element: the melt and its cracks light themselves (the block light is 15 as well).
//
// Load after pcart.js, then CORIUM.paint(repo); CORIUM.build(repo, 'corium') /* wait */ CORIUM.save(repo, 'corium');
// the same for 'corium_pool'.
(function () {
  const fs = require('fs');
  const path = require('path');
  const P = PCART;
  const FRAMES = 8, S = 64;
  const { smooth, cells, fbm, field, bake, shade } = P.relief;

  // temperature ramp of an oxide melt seen in the open: crust, cherry, orange, yellow, white
  const RAMP = [[34, 26, 24], [92, 22, 10], [168, 40, 10], [226, 92, 18], [252, 170, 50], [255, 226, 140], [255, 246, 214]];
  function ramp(t) {
    t = Math.max(0, Math.min(1, t)) * (RAMP.length - 1);
    const i = Math.min(RAMP.length - 2, Math.floor(t));
    return P.mix(RAMP[i], RAMP[i + 1], t - i);
  }

  // melt: 64 px frames, 8 of them. Two flow layers scroll across each other 8 px a frame (so 8 frames make one 64 px
  // period and loop). Where the surface has cooled, plates of dark oxide crust drift on the melt (a Voronoi net
  // scrolled with the flow, so each plate is a lump with a rim); the gaps between plates show the hot melt and
  // glow yellow-white, as in the spreading-test photographs.
  function melt() {
    const im = P.img(S, S * FRAMES), step = S / FRAMES;
    const a = fbm(2501, S, S, [16, 8, 4], [1, 0.6, 0.35]), b = fbm(2511, S, S, [8, 4], [1, 0.6]), c = fbm(2521, S, S, [32, 16], [1, 0.5]);
    const net = cells(S, S, 9, 2531);
    for (let f = 0; f < FRAMES; f++) {
      const sh = f * step;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        let t = 0.62 + 0.55 * a(x, y + sh) + 0.3 * b(x + sh, y) + 0.2 * c(x + S - sh, y + sh);
        const q = net(x + sh, y + Math.round(sh * 0.5));
        const plate = smooth(1.2, 3.5, q.gap) * smooth(0.25, 0.55, 0.95 - t);   // cool places grow a plate
        t = t * (1 - plate * 0.85) + smooth(2.4, 0.6, q.gap) * 0.1;             // melt shows hotter in the gaps
        P.put(im, x, f * S + y, ramp(t));
      }
    }
    return im;
  }

  // crust: dark oxide skin broken into plates by the cooling cracks (a Voronoi net), the plate faces gently domed
  // and finely grained like a slag, the cracks narrow and glowing with the melt under them, orange in the middle
  // fading to cherry on the lips. The glow stays bright; the plates keep the old dark grey-brown.
  function crust() {
    const net = cells(S, S, 13, 2502), grain = fbm(2503, S, S, [8, 4, 2], [1, 0.7, 0.45]), tone = fbm(2504, S, S, [16, 8], [1, 0.5]);
    const H = field(S, S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const q = net(x, y);
      H.set(x, y, Math.min(q.gap, 5) * 0.5 + grain(x, y) * 0.5 - (q.gap < 1.1 ? 1.4 : 0));
    }
    return bake(H, (x, y) => shade([50, 41, 38], 1 + tone(x, y) * 0.35 + grain(x, y) * 0.12), 0.6, {
      cavity: 0.1,
      emit: (x, y) => {
        const g = net(x, y).gap + grain(x, y) * 0.5;
        if (g < 0.6) return ramp(0.62 - g * 0.1);
        if (g < 1.2) return P.mix(ramp(0.36), [60, 36, 28], (g - 0.6) / 0.6);
        return null;
      },
    });
  }

  function paint(root) {
    const dir = path.join(root, P.ASSETS, 'textures/block/corium');
    fs.mkdirSync(dir, { recursive: true });
    P.writePng(melt(), path.join(dir, 'melt.png'));
    fs.writeFileSync(path.join(dir, 'melt.png.mcmeta'),
      JSON.stringify({ animation: { frametime: 6, interpolate: true } }, null, '\t') + '\n');
    P.writePng(crust(), path.join(dir, 'crust.png'));
    return [FRAMES];
  }

  const MAT = { melt: { tex: 'corium/melt', P: 16 }, crust: { tex: 'corium/crust', P: 16 } };

  function model(id) {
    const m = Object.assign(new P.Model(MAT), { particle: 'corium/crust' });
    if (id === 'corium') {
      // a crusted lump filling the block, its open top still running
      m.box('glow_body', [0, 0, 0], [16, 16, 16], 'crust', { split: '', face: { up: 'melt' } });
      return m;
    }
    // the spread layer: running melt 2.5 px deep, plates of crust floating on it (fixed layout, rotated per block
    // by the blockstate)
    m.box('glow_melt', [0, 0, 0], [16, 2.5, 16], 'melt', { split: '', hide: ['down'] });
    const r = P.rng(2503);
    const plates = [[1, 2, 5, 4], [9, 1, 5, 3], [3, 9, 4, 5], [10, 8, 4, 6], [6, 5, 3, 2], [12, 13, 3, 2], [1, 14, 4, 2]];
    plates.forEach(([x, z, w, d], i) => {
      const h = 2.5 + 0.4 + r() * 0.6;
      m.box(`glow_plate_${i}`, [x, 2.2, z], [x + w, h, z + d], 'crust', { split: '', hide: ['down'] });
    });
    return m;
  }

  window.CORIUM = {
    paint,
    model,
    build: (root, id) => { const m = model(id); P.realize(root, m, id); return m.els.length; },
    save: (root, id) => P.save(root, 'safety', id),
    ids: ['corium', 'corium_pool'],
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || ['corium', 'corium_pool']) { P.realize(root, model(id), id); out[id] = P.save(root, 'safety', id); }
      return out;
    },
  };
})();
