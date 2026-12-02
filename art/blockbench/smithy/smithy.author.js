// Hand stage of GDD 18 (§18.6.1–18.6.4, §18.7): bloomery, forge hearth, smithing anvil and the
// item icons of the workpiece, the smith's hammer and the shaft. Hand-authored for Blockbench / pcart_headless.
//   node art/tools/pcart_headless.js <repo> smithy/smithy.author.js SMY --paint
// All blocks 1x1x1, model x 0..16, y 0..16, z 0..16, front to the north.
//  - bloomery: a squat clay-daubed brick shaft on a stone footing, charging mouth on top, tap arch low in front,
//    a tuyere from leather bellows on the west side. Lit: glow in the mouth and behind the tap arch.
//  - forge_hearth: a stone hearth table with a firepot of coals, a brick hood and chimney at the back, bellows on the
//    east side with a blast pipe into the firepot. Lit: the coals glow.
//  - smithing_anvil: a London-pattern anvil of wrought iron with a steel face, horn to the west, on an oak stump.
(function () {
  const path = require('path');
  const { rng, img, put, add, mix, grain, writePng } = PCART;
  const TEX_REL = PCART.ASSETS + '/textures/block/smithy';
  const T = {};

  // ------------------------------------------------------------ helpers of the art restyle pilot
  // Marks must have a cause in the material; no per-pixel noise and no regular patterns: the eye reads those as
  // generated.
  const wrap = (v, n) => ((Math.floor(v) % n) + n) % n;
  const ramp = (pal, t) => pal[Math.max(0, Math.min(pal.length - 1, Math.round(t)))];
  const smooth = (e0, e1, v) => { const t = Math.max(0, Math.min(1, (v - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  // Tileable Voronoi with an optional stretch (sy < 1 gives cells elongated along y): per pixel the nearest site,
  // the offset from it (sdx, sdy) and the gap to the next site (small gap = the seam between two lumps).
  function cells(w, h, n, seed, sx = 1, sy = 1) {
    const r = rng(seed), s = [];
    for (let i = 0; i < n; i++) s.push({ x: r() * w, y: r() * h, v: r(), u: r() });
    const out = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let b = 1e9, b2 = 1e9, k = 0, bx = 0, by = 0;
      for (let i = 0; i < n; i++) {
        let dx = x + 0.5 - s[i].x, dy = y + 0.5 - s[i].y;
        if (dx > w / 2) dx -= w; if (dx < -w / 2) dx += w;
        if (dy > h / 2) dy -= h; if (dy < -h / 2) dy += h;
        const d = Math.hypot(dx * sx, dy * sy);
        if (d < b) { b2 = b; b = d; k = i; bx = dx; by = dy; } else if (d < b2) b2 = d;
      }
      out.push({ site: s[k], d: b, gap: b2 - b, sdx: bx, sdy: by });
    }
    return (x, y) => out[wrap(y, h) * w + wrap(x, w)];
  }

  // ------------------------------------------------------------ relief painting at 4 px per model unit
  // 64 px a block (a 2 m tile of daub or stone is 128 px). Each texture is a height field and an albedo: the relief is
  // lit from the top left and baked in, since Minecraft gives a face only one flat shade, and hollows lose sky light.
  // The marks are the material's own: straw temper and drying cracks in clay, the wood grain left in charcoal, plates
  // of bark, the ropes of frozen slag, the pores of a bloom. Only the bark is reused turned for logs lying along x.
  const LIGHT = (() => { const v = [-0.55, -0.65, 0.52], l = Math.hypot(...v); return v.map((c) => c / l); })();
  function fbm(seed, w, h, cs, amps) {
    const r = rng(seed), ns = cs.map((c) => PCART.vnoise(r, w, h, c));
    return (x, y) => { let s = 0; for (let i = 0; i < ns.length; i++) s += (ns[i](x, y) - 0.5) * amps[i]; return s; };
  }
  function field(w, h) {
    const a = new Float32Array(w * h), I = (x, y) => wrap(y, h) * w + wrap(x, w);
    return { w, h, a, at: (x, y) => a[I(x, y)], add: (x, y, v) => { a[I(x, y)] += v; }, set: (x, y, v) => { a[I(x, y)] = v; } };
  }
  function blurred(H, rad) {
    const { w, h } = H, t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += H.at(x + i, y); t[y * w + x] = s / (2 * rad + 1); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += t[wrap(y + i, h) * w + x]; o[y * w + x] = s / (2 * rad + 1); }
    return (x, y) => o[wrap(y, h) * w + wrap(x, w)];
  }
  // colour = albedo x (ambient + diffuse) x cavity; emit(x, y) returns a colour for self-lit pixels (glowing coals).
  function bake(H, albedo, k, o = {}) {
    const { w, h } = H, im = img(w, h), low = blurred(H, 3), flat = LIGHT[2], gloss = o.gloss || 0, cav = o.cavity == null ? 0.12 : o.cavity;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = o.emit && o.emit(x, y);
      if (e) { put(im, x, y, e); continue; }
      const dx = (H.at(x + 1, y) - H.at(x - 1, y)) * k, dy = (H.at(x, y + 1) - H.at(x, y - 1)) * k;
      const nd = (-dx * LIGHT[0] - dy * LIGHT[1] + LIGHT[2]) / Math.hypot(dx, dy, 1);
      const ao = Math.max(0.55, Math.min(1.08, 1 + (H.at(x, y) - low(x, y)) * cav));
      const s = Math.min(1.12, 0.42 + 0.58 * Math.max(0, nd) / flat) * ao, a = albedo(x, y);
      let c = [a[0] * s, a[1] * s, a[2] * s];
      if (gloss > 0 && nd > 0.9) c = mix(c, [228, 228, 220], gloss * (nd - 0.9) / 0.1);
      put(im, x, y, c);
    }
    return im;
  }
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  // Rounded lumps that overlap like a heap: every site a squashed sphere of its own radius, the highest one wins.
  // Per pixel: height, the lump (site with v, u, a grain angle), the offset from its centre and how deep the pixel
  // lies in the crevice between lumps (crev near 1 = bottom of a gap).
  function lumps(W, n, seed, rmin, rmax, squash = 0.7) {
    const r = rng(seed), s = [];
    for (let i = 0; i < n; i++) s.push({ x: r() * W, y: r() * W, rad: rmin + r() * (rmax - rmin), v: r(), u: r() });
    const out = [];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let best = -1, site = s[0], bx = 0, by = 0;
      for (const q of s) {
        let dx = x + 0.5 - q.x, dy = y + 0.5 - q.y;
        if (dx > W / 2) dx -= W; if (dx < -W / 2) dx += W;
        if (dy > W / 2) dy -= W; if (dy < -W / 2) dy += W;
        const d2 = q.rad * q.rad - dx * dx - dy * dy;
        if (d2 <= 0) continue;
        const h = Math.sqrt(d2) * squash + q.v * 1.5;
        if (h > best) { best = h; site = q; bx = dx; by = dy; }
      }
      out.push({ h: Math.max(0, best), site, sdx: bx, sdy: by, crev: best < 0 ? 1 : Math.max(0, 1 - best / (site.rad * 0.35)) });
    }
    return (x, y) => out[wrap(y, W) * W + wrap(x, W)];
  }

  // Clay daub over the shaft, 128 px for a 2 m tile in world space: row 0 is the top of the tile and the mouth of the
  // real-scale bloomery is at row 19. Lumpy hand-laid clay, broad palm smears round the shaft, straw temper (fibres
  // pressed in, many burnt out to grooves), air pits, drying cracks running down from the mouth and forking. Fired
  // patches redder, raw ones buff; soot licks down from the mouth; ash dust at the foot.
  T.daub = () => {
    const W = 128, r = rng(5101), H = field(W, W), C = new Uint8Array(W * W), S = new Uint8Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    const lump = fbm(5102, W, W, [64, 32, 16, 8, 4], [1.6, 1.2, 0.8, 0.45, 0.25]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lump(x, y) * 1.3);
    for (let i = 0; i < 38; i++) {
      const x0 = r() * W, y0 = r() * W, len = 18 + r() * 34, wid = 3 + r() * 5, bend = (r() - 0.5) * 0.12;
      for (let t = 0; t < len; t++) for (let j = -Math.ceil(wid); j <= wid; j++) {
        const p = Math.max(0, 1 - (j / wid) ** 2), y = y0 + j + bend * t;
        H.add(x0 + t, y, -0.7 * p * Math.sin(Math.PI * t / len));
        if (t > len - 3) H.add(x0 + t, y, 0.9 * p);
      }
    }
    for (let i = 0; i < 34; i++) {
      const x0 = r() * W, y0 = r() * W, a = r() * Math.PI, len = 3 + r() * 7, burnt = r() < 0.6;
      for (let t = 0; t < len; t++) { const x = x0 + Math.cos(a) * t, y = y0 + Math.sin(a) * t; H.add(x, y, burnt ? -0.8 : 0.3); S[I(x, y)] = burnt ? 1 : 2; }
    }
    for (let i = 0; i < 45; i++) {
      const cx = r() * W, cy = r() * W, pr = 0.8 + r() * 1.2;
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) { const d = Math.hypot(x, y); if (d < pr) H.add(cx + x, cy + y, -1.1 * (1 - d / pr)); }
    }
    const walk = (x, y, steps, depth) => {
      for (let s = 0; s < steps; s++) {
        C[I(x, y)] = 1; H.add(x, y, -3.2); H.add(x + 1, y, -1); H.add(x - 1, y, 0.3);
        y += 1; if (r() < 0.35) x += r() < 0.5 ? -1 : 1;
        if (depth < 2 && r() < 0.05) walk(x + (r() < 0.5 ? -1 : 1), y, Math.floor(steps / 3), depth + 1);
      }
    };
    walk(18, 22, 40, 0); walk(70, 20, 30, 0); walk(101, 50, 26, 0); walk(44, 70, 22, 0);
    const fire = fbm(5103, W, W, [48, 20], [1.6, 0.6]), fine = fbm(5104, W, W, [6, 2], [1, 0.6]);
    const soot = PCART.vnoise(r, W, W, 16), tongue = PCART.vnoise(r, W, 1, 22), ash = PCART.vnoise(r, W, W, 5);
    return bake(H, (x, y) => {
      const i = I(x, y);
      let c = mix([184, 148, 106], [174, 100, 60], Math.max(0, Math.min(1, 0.5 + fire(x, y))));
      c = shade(c, 1 + fine(x, y) * 0.07);
      if (S[i] === 1) c = mix(c, [86, 60, 40], 0.6); else if (S[i] === 2) c = mix(c, [200, 174, 116], 0.6);
      if (C[i]) c = [56, 36, 24];
      const s = smooth(34 + Math.max(0, tongue(x, 0) - 0.5) * 50, 17, y) * (0.5 + 0.7 * soot(x, y));
      if (s > 0) c = mix(c, [30, 26, 24], Math.min(0.94, s));
      const a = smooth(106, 127, y) * (ash(x, y) > 0.45 ? 0.7 : 0.25);
      return a > 0 ? mix(c, [156, 148, 136], a) : c;
    }, 0.55);
  };
  // The seam between two coils of the shaft seen from above: the daub in shadow.
  T.daub_seam = () => {
    const d = T.daub(), im = img(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) put(im, x, y, mix(PCART.get(d, x, (y * 7) % 128), [40, 28, 20], 0.55));
    return im;
  };

  // Charcoal lumps, shared by the burning and the dead bed: domes split along the wood grain they kept (each lump its
  // own grain direction), cracks across the grain.
  function charcoalBed(seed) {
    const W = 64, c = lumps(W, 70, seed, 6, 12), H = field(W, W), G = new Uint8Array(W * W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c(x, y), a = p.site.u * Math.PI, along = p.sdx * Math.cos(a) + p.sdy * Math.sin(a), across = -p.sdx * Math.sin(a) + p.sdy * Math.cos(a);
      let h = p.h;
      if (p.crev < 0.6) {
        if (Math.sin(across * 0.9 + p.site.v * 9 + Math.sin(along * 0.3) * 1.2) > 0.95) { h -= 0.7; G[y * W + x] = 1; }
        if (Math.sin(along * 0.45 + p.site.u * 7) > 0.985) { h -= 1.2; G[y * W + x] = 2; }
      }
      H.set(x, y, h);
    }
    return { W, c, H, G };
  }
  T.coals = () => {
    const { W, c, H, G } = charcoalBed(5111), r = rng(5113), flick = PCART.vnoise(r, W, W, 7);
    const heat = (p) => 0.25 + p.site.v * 0.75;
    return bake(H, (x, y) => {
      const p = c(x, y), h = heat(p);
      let col = mix([46, 24, 18], [204, 84, 24], Math.min(1, h * h * (0.3 + flick(x, y) * 0.9)));
      if (h < 0.55 && flick(x * 2, y * 2) > 0.45) col = mix(col, [170, 160, 150], 0.6);
      return col;
    }, 0.6, {
      cavity: 0.2,
      emit: (x, y) => {
        const p = c(x, y), h = heat(p);
        if (p.crev > 0.75) return mix([150, 40, 10], [255, 190, 80], Math.min(1, (p.crev - 0.75) * 4 * (0.5 + h)));
        if (G[y * W + x] && h > 0.5) return mix([230, 100, 26], [255, 196, 100], h - 0.5);
        return null;
      },
    });
  };
  T.coals_dead = () => {
    const { W, c, H, G } = charcoalBed(5111);
    return bake(H, (x, y) => {
      const p = c(x, y);
      if (p.crev > 0.85) return [12, 12, 13];
      if (G[y * W + x]) return [22, 22, 24];
      return mix([36, 35, 38], [60, 61, 68], p.site.v * 0.7);
    }, 0.6, { gloss: 0.4, cavity: 0.25 });
  };
  const CHAR = [[16, 15, 16], [28, 27, 29], [42, 41, 44], [58, 58, 63], [80, 82, 90]];

  // Bellows leather: oiled, vegetable-tanned cowhide laid in four folds across the block (a fold every 16 px).
  // Creases are dark and polished where the leather flexes, flat panels keep a pebbled grain, the stitching runs
  // along the lower edge of each fold.
  T.leather = () => {
    const W = 64, H = field(W, W), grn = fbm(5121, W, W, [4, 2], [1, 0.7]), pores = fbm(5122, W, W, [16], [1]), wear = fbm(5123, W, W, [4], [1]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const t = (y % 16) / 16, fold = Math.sin(t * Math.PI);
      H.set(x, y, fold * 2.4 - Math.exp(-Math.pow(((y % 16) + 0.5) / 1.6, 2)) * 1.6 + grn(x, y) * 0.3 + Math.max(0, pores(x, y) - 0.12) * 1.4);
    }
    return bake(H, (x, y) => {
      const t = (y % 16) / 16, crease = Math.exp(-Math.pow(((y % 16) + 0.5) / 2, 2));
      const worn = smooth(0.05, 0.3, wear(x, y)) * 0.5 + Math.sin(t * Math.PI) * 0.35;
      let c = mix([84, 50, 28], [132, 86, 50], worn);
      c = shade(c, 1 - crease * 0.35);
      if ((y % 16) === 13 && x % 5 < 3) c = mix(c, [186, 164, 118], 0.8);
      return c;
    }, 0.7, { gloss: 0.18, cavity: 0.18 });
  };
  // Anvil body: forged wrought iron. Drawn out under the hammer, so a faint fibre runs along x; hammer scale leaves a
  // dull blue-black skin with scattered pits, rust only in the pits.
  T.anvil = () => {
    const W = 64, H = field(W, W), lo = fbm(5131, W, W, [4, 2], [1, 0.6]), fine = fbm(5132, W, W, [32], [1]);
    const streak = []; { const r = rng(5133); for (let i = 0; i < W; i++) streak.push(r() - 0.5); }
    const pits = cells(W, W, 40, 5134, 1, 1);
    const pitOf = (x, y) => { const c = pits(x, y); return c.site.v > 0.62 ? Math.max(0, 1 - c.d / (1.5 + c.site.u * 1.5)) : 0; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lo(x, y) * 0.9 + streak[y] * 0.5 + fine(x, y) * 0.25 - pitOf(x, y) * 1.6);
    return bake(H, (x, y) => {
      const col = mix([50, 50, 56], [76, 76, 82], smooth(-0.5, 0.5, lo(x, y)) * 0.6 + streak[y] * 0.3 + 0.2);
      return mix(col, [92, 56, 38], pitOf(x, y) * 0.55);
    }, 0.9, { gloss: 0.1, cavity: 0.1 });
  };
  // Anvil face: hardened steel plate forge-welded on, ground and polished by use: fine grinding lines along x, a few
  // dished hammer dents, a bluish heat tint at one corner where hot work lies.
  T.anvil_face = () => {
    const W = 64, H = field(W, W), r = rng(5141), lo = fbm(5142, W, W, [4, 2], [1, 0.5]), fine = fbm(5144, W, W, [32], [1]), dents = [];
    const line = []; { const q = rng(5143); for (let i = 0; i < W; i++) line.push(q() - 0.5); }
    for (let i = 0; i < 7; i++) dents.push([r() * W, r() * W, 2 + r() * 3.5, 0.5 + r() * 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = line[y] * 0.3 + lo(x, y) * 0.12 + fine(x, y) * 0.08;
      for (const [dx0, dy0, rad, d] of dents) { let dx = x - dx0, dy = y - dy0; dx = ((dx + W * 1.5) % W) - W / 2; dy = ((dy + W * 1.5) % W) - W / 2; h -= d * Math.max(0, 1 - Math.hypot(dx, dy) / rad); }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const heat = smooth(0.35, 1, 1 - Math.hypot(wrap(x + 20, W) / W - 0.5, wrap(y + 14, W) / W - 0.5) * 2) * 0.5;
      return mix(mix([150, 152, 158], [184, 186, 192], 0.5 + lo(x, y) * 0.5 + line[y] * 0.25), [128, 134, 168], heat);
    }, 1.2, { gloss: 0.45, cavity: 0.1 });
  };
  // Oak stump: sawn end grain. Growth rings of uneven width (late wood dark and dense, early wood pale), a pith off
  // centre, radial drying checks from the middle, bark ring at the rim.
  T.stump_top = () => {
    const W = 64, H = field(W, W), wob = fbm(5151, W, W, [6, 3], [5, 2.5]), pores = fbm(5152, W, W, [32], [1]);
    const cx = 31, cy = 33, r = rng(5153), cracks = [];
    for (let i = 0; i < 4; i++) cracks.push([r() * Math.PI * 2, 8 + r() * 14, r() * 0.4]);
    const ringW = []; { let d = 1.5; for (let i = 0; i < 12; i++) { ringW.push(d); d += 2 + r() * 2.2; } }
    const info = (x, y) => {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, rr = Math.hypot(dx, dy), d = rr + wob(x, y), a = Math.atan2(dy, dx);
      let ph = 0; for (let i = 0; i < ringW.length; i++) if (d >= ringW[i]) ph = i;
      const w0 = ringW[ph], w1 = ringW[ph + 1] || w0 + 3, t = Math.max(0, Math.min(1, (d - w0) / (w1 - w0)));
      let crack = 0;
      for (const [ca, len, wd] of cracks) { let da = a - ca; da = Math.atan2(Math.sin(da), Math.cos(da)); if (rr < len && rr > 1.5) crack = Math.max(crack, Math.max(0, 1 - Math.abs(da) * rr / (0.8 + wd))); }
      return { d: rr, t, crack };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const { d, t, crack } = info(x, y);
      H.set(x, y, (d > 27 ? 0.6 : -Math.pow(t, 3) * 0.35) - crack * 1.3 - Math.max(0, pores(x, y) - 0.1) * 0.5);
    }
    return bake(H, (x, y) => {
      const { d, t, crack } = info(x, y);
      if (d > 27.5) return mix([66, 48, 34], [90, 66, 46], smooth(0, 1, pores(x, y) + 0.5));
      let c = mix([178, 140, 92], [124, 88, 54], smooth(0.35, 1, t));
      c = mix(c, [60, 40, 26], crack * 0.7);
      return d < 3 ? mix(c, [100, 66, 40], 0.5) : c;
    }, 1.0, { cavity: 0.15 });
  };

  // Bark of a felled pole: plates elongated along the trunk (y) between deep furrows, fibres in the plates, grey-green
  // and a few orange lichen patches.
  T.bark = () => {
    const W = 64, c = cells(W, W, 18, 5161, 1, 0.28), H = field(W, W), fib = fbm(5163, W, W, [8, 3], [1, 0.5]);
    const lich = PCART.vnoise(rng(5164), W, W, 10), r = rng(5162);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = c(x, y);
      H.set(x, y, Math.sqrt(Math.min(p.gap, 9)) * 2.2 + Math.sin(x * 2 * Math.PI * 21 / 64 + fib(x, y) * 4) * 0.25 + fib(x, y) * 0.6);
    }
    return bake(H, (x, y) => {
      const p = c(x, y);
      if (p.gap < 1.6) return [36, 29, 23];
      let col = mix([84, 70, 56], [118, 104, 88], p.site.v);
      if (p.site.u > 0.82 && lich(x, y) > 0.66) col = mix(col, r() < 0.9 ? [132, 140, 112] : [176, 128, 54], 0.6);
      return shade(col, 1 + (r() - 0.5) * 0.08);
    }, 0.8, { cavity: 0.2 });
  };
  // The same bark turned to run along x, for logs lying on the ground.
  T.bark_h = () => {
    const s = T.bark(), im = img(s.w, s.h);
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) put(im, x, y, PCART.get(s, y, x));
    return im;
  };
  // Adze-hewn oak, weathered: annual rings along x wandering round a knot, dark latewood lines, shallow adze dishes
  // across the grain with a ridge where each blow stopped, a few seasoning checks, grey where the sun bleached it.
  T.hewn = () => {
    const W = 64, H = field(W, W), warp = fbm(5171, W, W, [32, 12], [1, 0.5]), grey = PCART.vnoise(rng(5172), W, W, 24), r = rng(5173);
    const knot = [44, 22], ring = (x, y) => {
      const kd = Math.hypot((x - knot[0]) / 2.4, y - knot[1]);
      return (y + warp(x, y) * 7 + (kd < 10 ? (y < knot[1] ? -1 : 1) * (10 - kd) * 0.6 : 0)) * 2 * Math.PI * 8 / 64;
    };
    const dishes = [[0, 22, 0, 40], [20, 20, 18, 64], [40, 24, 0, 30], [44, 20, 34, 64]];
    const checks = [[6, 11, 30], [28, 47, 58]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = Math.sin(ring(x, y)) * 0.35;
      for (const [s, w, a, b] of dishes) if (y >= a && y < b) { const t = wrap(x - s, W) / w; if (t < 1) h -= Math.sin(Math.PI * t) * 1.3 - (t > 0.92 ? 0.6 : 0); }
      for (const [cy, a, b] of checks) if (x >= a && x < b && Math.abs(y - cy - Math.sin(x * 0.3)) < 0.7) h -= 2.4;
      if (Math.hypot((x - knot[0]) / 1.5, y - knot[1]) < 3) h -= 1;
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const kd = Math.hypot((x - knot[0]) / 1.5, y - knot[1]);
      if (kd < 1.8) return [44, 30, 20];
      if (kd < 3.2) return [78, 56, 36];
      const late = Math.sin(ring(x, y)) > 0.75;
      let col = mix([128, 96, 64], [134, 128, 118], Math.max(0, (grey(x, y) - 0.35) * 1.6));
      col = shade(col, (late ? 0.78 : 1) * (1 + (r() - 0.5) * 0.06));
      for (const [cy, a, b] of checks) if (x >= a && x < b && Math.abs(y - cy - Math.sin(x * 0.3)) < 0.7) col = [40, 30, 22];
      return col;
    }, 0.8);
  };
  // Willow basket: round weavers 8 px high passing over and under upright stakes every 16 px, each rod lit on its
  // upper side, buds as little bumps along the rods, rods peeled or with bark, charcoal dust caught in the weave.
  T.wicker = () => {
    const W = 64, H = field(W, W), r = rng(5175), rodTone = [], dust = PCART.vnoise(r, W, W, 6);
    for (let j = 0; j < 8; j++) rodTone.push(r());
    const at = (x, y) => {
      const j = y >> 3, k = x >> 4, ty = (y & 7) + 0.5, sx = (x & 15) + 0.5, front = (j + k) % 2 === 0;
      const stake = Math.abs(sx - 8) < 3;
      if (stake && !front) return { h: 2.2 * Math.sqrt(Math.max(0, 1 - ((sx - 8) / 3) ** 2)), stake: true };
      const dive = front ? 0 : Math.max(0, 1 - Math.abs(sx - 8) / 7);
      return { h: 2.4 * Math.sqrt(Math.max(0, 1 - ((ty - 4) / 4) ** 2)) - dive * 1.6 + (wrap(x + j * 23, 21) === 0 ? 0.8 : 0), j };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, at(x, y).h);
    return bake(H, (x, y) => {
      const p = at(x, y);
      let col = p.stake ? [120, 88, 54] : mix([168, 132, 84], [112, 80, 48], rodTone[p.j]);
      if (dust(x, y) > 0.7 && r() < 0.25) col = shade(col, 0.45);
      return col;
    }, 0.8, { cavity: 0.25 });
  };
  // Bog ore heap: porous limonite lumps, ochre to rust, a few roasted lumps darker and redder, earth between.
  T.bog_ore = () => {
    const W = 64, c = lumps(W, 30, 5181, 5, 11), H = field(W, W), pore = fbm(5182, W, W, [4, 2], [1, 0.7]), r = rng(5183);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, c(x, y).h + pore(x, y) * 0.8);
    return bake(H, (x, y) => {
      const p = c(x, y);
      if (p.crev > 0.85) return [44, 32, 24];
      let col = mix([142, 86, 42], [180, 124, 66], p.site.v);
      if (p.site.u > 0.75) col = mix(col, [104, 46, 38], 0.6);
      if (pore(x, y) < -0.45) col = shade(col, 0.6);
      return shade(col, 1 + (r() - 0.5) * 0.1);
    }, 0.7, { cavity: 0.2 });
  };
  // Tapped slag: glassy black-green that ran and froze in ropes along x, gas bubbles, glints on the rope crowns.
  T.slag = () => {
    const W = 64, H = field(W, W), warp = fbm(5185, W, W, [32, 16, 8], [1.6, 0.9, 0.4]), r = rng(5186), tint = PCART.vnoise(r, W, W, 20);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.sin((y + Math.sin(x * 2 * Math.PI / 64) * 4 + warp(x, y) * 8) * 2 * Math.PI * 7 / 64) * 1.3);
    for (let i = 0; i < 40; i++) {
      const cx = r() * W, cy = r() * W, pr = 0.8 + r() * 1.6;
      for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const d = Math.hypot(x, y); if (d < pr) H.add(cx + x, cy + y, -2 * (1 - d / pr)); }
    }
    return bake(H, (x, y) => mix([26, 30, 27], [58, 50, 40], tint(x, y)), 0.8, { gloss: 0.45 });
  };
  // The bloom: spongy iron, pores of every size (dark, rust on the lower right rims), grey metal hammered flat in
  // places, black glassy slag in the pockets.
  T.bloom = () => {
    const W = 64, H = field(W, W), r = rng(5191), base = fbm(5192, W, W, [16, 8, 4, 2], [1.6, 1, 0.6, 0.4]), slag = PCART.vnoise(r, W, W, 10);
    const P = new Float32Array(W * W), I = (x, y) => wrap(y, W) * W + wrap(x, W);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, base(x, y) * 2);
    for (let i = 0; i < 70; i++) {
      const cx = r() * W, cy = r() * W, pr = 0.8 + r() * r() * 4;
      for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
        const d = Math.hypot(x, y);
        if (d < pr) { H.add(cx + x, cy + y, -2.5 * (1 - d / pr)); P[I(cx + x, cy + y)] = Math.max(P[I(cx + x, cy + y)], 1 - d / pr); }
        else if (d < pr + 1.2 && x + y > 0) P[I(cx + x, cy + y)] = Math.max(P[I(cx + x, cy + y)], 0.01);
      }
    }
    return bake(H, (x, y) => {
      const p = P[I(x, y)];
      if (p > 0.25) return [26, 24, 24];
      if (p > 0) return [128, 70, 38];
      return slag(x, y) > 0.66 ? [30, 34, 30] : mix([58, 56, 56], [104, 100, 96], Math.max(0, Math.min(1, base(x, y) * 0.6 + 0.5)));
    }, 0.9, { gloss: 0.35, cavity: 0.2 });
  };
  // Dry-stone footing, 128 px a 2 m tile: rounded fieldstones of granite, sandstone and dark trap laid without
  // mortar, earth and a little moss in the joints.
  T.fieldstone = () => {
    const W = 128, c = cells(W, W, 26, 5195, 1, 1.3), H = field(W, W), grit = fbm(5196, W, W, [6, 2], [1, 0.6]), r = rng(5197);
    const moss = PCART.vnoise(r, W, W, 12);
    const KIND = [[[128, 124, 118], 0.08], [[156, 138, 108], 0.02], [[96, 96, 98], 0.04], [[140, 128, 116], 0.06]];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const p = c(x, y); H.set(x, y, Math.sqrt(Math.min(p.gap, 14)) * 2.6 + grit(x, y) * 0.5); }
    return bake(H, (x, y) => {
      const p = c(x, y);
      if (p.gap < 2.2) return moss(x, y) > 0.62 ? [70, 82, 44] : [54, 44, 34];
      const [col, sp] = KIND[Math.floor(p.site.v * KIND.length)];
      const q = r();
      if (q < sp) return shade(col, 0.55);
      if (q < sp * 2) return shade(col, 1.25);
      return shade(col, 1 + grit(x, y) * 0.08 + (p.site.u - 0.5) * 0.12);
    }, 0.8, { cavity: 0.18 });
  };
  // Bellows hide: goatskin, broad pleats of the bellows wall, fine creases across them, the grain of the skin, the
  // crests of the pleats rubbed lighter and greasy.
  T.hide = () => {
    const W = 64, H = field(W, W), grain = fbm(5199, W, W, [3, 1.5], [1, 0.8]), r = rng(5200), crease = [];
    for (let i = 0; i < 9; i++) crease.push([r() * W, r() * 2, 0.08 + r() * 0.1, r() * 6, 0.5 + r() * 0.8]);
    const pleat = (y) => Math.sin(y * 2 * Math.PI / 32);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = pleat(y) * 2.2 + grain(x, y) * 0.35;
      for (const [y0, amp, f, ph, d] of crease) { let dy = y - y0 - Math.sin(x * 2 * Math.PI * Math.round(f * 10) / 64 + ph) * amp * 3; dy = ((dy % W) + W * 1.5) % W - W / 2; h -= d * Math.exp(-dy * dy / 1.2); }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => mix([96, 60, 36], [148, 106, 68], Math.max(0, pleat(y)) * 0.6), 0.8, { gloss: 0.3 });
  };

  // MF4: copper winding wire, and the edge of a stacked core.
  // Enamelled copper wire wound turn by turn: each turn a round bead 8 px across lit as a cylinder, amber enamel dulls
  // the copper, a slight wander makes the turns lie like hand winding, a dark gap sits between turns.
  T.copper = () => {
    const W = 64, H = field(W, W), wan = fbm(5181, W, W, [4], [0.7]), tone = fbm(5182, W, W, [4, 2], [0.4, 0.2]);
    const rowOf = (x, y) => { const v = y + wan(x, y); return ((v % 8) + 8) % 8; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, Math.sqrt(Math.max(0, 1 - Math.pow((rowOf(x, y) - 4) / 4, 2))) * 3);
    return bake(H, (x, y) => mix([150, 78, 40], [214, 128, 72], smooth(-0.4, 0.5, tone(x, y))), 1.0, { gloss: 0.4, cavity: 0.35 });
  };
  // Laminations: steel sheets stacked and varnished, seen edge-on: a sheet every 4 px, bright rolled steel with a
  // rounded edge, a dark varnish film between, each sheet a slightly different grey.
  T.lams = () => {
    const W = 64, H = field(W, W), sheet = [], r = rng(5191), grn = fbm(5192, W, W, [16, 4], [0.5, 0.6]);
    for (let i = 0; i < 16; i++) sheet.push(r() - 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const t = (y % 4) + 0.5; H.set(x, y, Math.sin(t / 4 * Math.PI) * 1.5 + grn(x, y) * 0.3); }
    return bake(H, (x, y) => {
      const s = sheet[(y >> 2) % 16], t = y % 4;
      return t === 3 ? [38, 36, 46] : mix([110, 114, 128], [150, 154, 168], 0.5 + s * 0.9 + grn(x, y) * 0.4);
    }, 0.8, { gloss: 0.15, cavity: 0.2 });
  };

  const MAT = {
    cu: { tex: 'smithy/copper', P: 16 }, lams: { tex: 'smithy/lams', P: 16 },
    daub: { tex: 'smithy/daub', P: 16 }, coals: { tex: 'smithy/coals', P: 16 }, dead: { tex: 'smithy/coals_dead', P: 16 },
    lea: { tex: 'smithy/leather', P: 16 }, anv: { tex: 'smithy/anvil', P: 16 }, face: { tex: 'smithy/anvil_face', P: 16 },
    stump: { tex: 'smithy/stump_top', P: 16 }, bark: { tex: 'smithy/bark', P: 16 },
  };
  const mk = (particle) => Object.assign(new PCART.Model(MAT, {}), { particle: particle || 'smithy/daub' });

  function paint(root) {
    for (const n of Object.keys(T)) writePng(T[n](), path.join(root, TEX_REL, n + '.png'));
    return Object.keys(T).length;
  }

  // Leather bellows with a wooden head and board, nozzle pointing along +x (rotated by the caller's position).
  function bellows(m, x0, y0, z0, lit) {
    m.box('bellows_board_top', [x0, y0 + 3.4, z0], [x0 + 5, y0 + 3.9, z0 + 4], 'wood', { split: '' });
    m.box('bellows_board_bot', [x0, y0, z0], [x0 + 5, y0 + 0.5, z0 + 4], 'wood', { split: '' });
    m.box('bellows_leather', [x0 + 0.4, y0 + 0.5, z0 + 0.3], [x0 + 4.6, y0 + 3.4, z0 + 3.7], 'lea', { split: '' });
    m.box('bellows_handle', [x0 - 2.4, y0 + 3.5, z0 + 1.6], [x0 + 0.2, y0 + 3.9, z0 + 2.4], 'wood', { split: '' });
  }

  function bloomery(lit) {
    const m = mk();
    m.box('footing', [1, 0, 1], [15, 1.4, 15], 'ashlar', { split: '' });
    m.prismY('shaft', [8, 8], 6.4, 1.4, 14.6, 'daub', { seed: 3 });
    m.prismY('collar', [8, 8], 6.7, 13.8, 14.8, 'brick', { ends: ['up', 'down'] });
    m.prismY('mouth', [8, 8], 3, 14.8, 15, lit ? 'coals' : 'dead', { ends: ['up'] });
    if (lit) m.box('glow_mouth', [5.4, 14.85, 5.4], [10.6, 14.9, 10.6], 'coals', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    // tap arch in front, plugged with clay; glows when lit
    m.box('tap_frame', [5.6, 1.4, 1.2], [10.4, 5.6, 1.8], 'brick', { split: '' });
    m.box(lit ? 'glow_tap' : 'tap_plug', [6.4, 1.6, 1.0], [9.6, 4.8, 1.4], lit ? 'coals' : 'daub', { split: '' });
    // tuyere from the bellows on the west side
    m.box('tuyere', [0.2, 3.2, 7.2], [2.2, 4.6, 8.8], 'daub', { split: '' });
    bellows(m, 0.2, 1.4, 11, lit);
    m.box('blast_pipe', [1.6, 3.4, 8.6], [2.4, 4.2, 11], 'ci', { split: '' });
    return m;
  }

  function forge(lit) {
    const m = mk('smithy/coals_dead');
    m.box('table', [0.5, 0, 0.5], [15.5, 9, 15.5], 'ashlar', { split: '' });
    m.box('rim_n', [0.5, 9, 0.5], [15.5, 10, 2], 'brick', { split: '' });
    m.box('rim_w', [0.5, 9, 2], [2, 10, 12], 'brick', { split: '' });
    m.box('rim_e', [14, 9, 2], [15.5, 10, 12], 'brick', { split: '' });
    m.box(lit ? 'glow_coals' : 'coals', [2, 8.8, 2], [14, 9.6, 12], lit ? 'coals' : 'dead', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    // brick hood and chimney at the back
    m.box('hood', [2, 10, 11], [14, 13.5, 15.5], 'brick', { split: '' });
    m.box('chimney', [5, 13.5, 12], [11, 16, 15.5], 'brick', { split: '' });
    m.box('hood_lip', [2.5, 12.6, 10.4], [13.5, 13.4, 11], 'soot', { split: '' });
    // blast pipe from the bellows on the east into the firepot
    bellows(m, 10.6, 10, 2.6, lit);
    m.box('blast_pipe', [12, 9.4, 4.2], [12.8, 10.6, 5], 'ci', { split: '' });
    // tongs and a quenching ladle lying on the rim
    m.box('tongs', [1, 10, 4], [1.6, 10.3, 11], 'st', { split: '' });
    return m;
  }

  function anvil() {
    const m = mk('smithy/anvil');
    m.prismY('stump', [8, 8], 5.4, 0, 6, 'bark', { ends: [] });
    m.prismY('stump_top', [8, 8], 5.4, 5.9, 6, 'stump', { ends: ['up'] });
    m.box('foot', [4, 6, 5], [13, 7.6, 11], 'anv', { split: '' });
    m.box('waist', [6, 7.6, 6.2], [11, 10.4, 9.8], 'anv', { split: '' });
    m.box('body', [3, 10.4, 5.2], [14.6, 12.6, 10.8], 'anv', { split: '' });
    m.box('face', [5, 12.6, 5.4], [14.4, 13, 10.6], 'face', { split: '' });
    m.box('horn', [0.6, 11, 6.4], [3, 12.4, 9.6], 'anv', { split: '' });
    m.box('horn_tip', [0, 11.4, 7.2], [0.6, 12, 8.8], 'anv', { split: '' });
    m.box('hardy_hole', [12.4, 12.95, 7.4], [13.4, 13.05, 8.4], 'soot', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    return m;
  }

  // Draw plate: an oak bench, an upright steel plate with a row of graded holes at the front, a windlass with a crank
  // at the back that pulls the wire through.
  function drawPlate() {
    const m = mk('smithy/anvil');
    for (const [x, z] of [[1.5, 1.5], [13, 1.5], [1.5, 13], [13, 13]]) m.box('leg', [x, 0, z], [x + 1.5, 9, z + 1.5], 'wood', { split: '' });
    m.box('top', [0.5, 9, 0.5], [15.5, 10.4, 15.5], 'wood', { split: '' });
    m.box('plate', [2, 10.4, 3], [14, 15, 4], 'anv', { split: '' });
    for (let i = 0; i < 5; i++) m.box('hole' + i, [3 + i * 2.2, 12.2, 2.95], [3.4 + i * 2.2 - i * 0.05, 12.6, 3.05], 'soot', { split: '', hide: ['down', 'up', 'east', 'west', 'north'] });
    m.box('wire', [7.6, 11.5, 4], [8.4, 11.9, 10], 'face', { split: '' });
    m.box('drum', [4, 10.4, 10], [12, 13.2, 12.8], 'wood', { split: '' });
    m.box('axle', [3, 11.4, 11], [13, 12.2, 11.8], 'st', { split: '' });
    m.box('crank_arm', [12.6, 11.4, 11], [13.4, 14.6, 11.8], 'st', { split: '' });
    m.box('crank_grip', [13.4, 14, 10.6], [15, 14.6, 12.2], 'wood', { split: '' });
    m.box('post_w', [3.2, 10.4, 10.6], [4, 13, 12.2], 'wood', { split: '' });
    m.box('post_e', [12, 10.4, 10.6], [12.8, 13, 12.2], 'wood', { split: '' });
    return m;
  }

  // Powered stage (GDD 18 §18.7). The Create shaft comes in at the back (south) for the hammer and the press, at the
  // west for the wire mill; a coupling boss marks it.
  //  - power_hammer: a cast-iron anvil block on a footing, two columns, a cylinder head on top; the ram with its upper
  //    die is a partial that drops 3 px per crank turn.
  //  - crank_press: a closed cast frame, the crank housing on top with a flywheel at the back; the slide is a partial.
  //  - wire_mill: a bench with a die box at the front and a capstan drum at the back driven from a gearbox on the west.
  //  - heating_furnace / hardening_furnace: a brick chamber with a steel door and a stack; lit, the door slot glows.
  //    The hardening furnace has a quench tank on its east side.
  function coupling(m, axis) {
    if (axis === 'z') m.box('coupling', [6, 6, 15], [10, 10, 16], 'st', { split: '' });
    else m.box('coupling', [0, 6, 6], [1, 10, 10], 'st', { split: '' });
  }

  function powerHammer() {
    const m = mk('smithy/anvil');
    m.box('footing', [1, 0, 1], [15, 2, 15], 'ashlar', { split: '' });
    m.box('anvil_block', [4, 2, 4], [12, 6, 12], 'ci', { split: '' });
    m.box('lower_die', [5, 6, 5], [11, 6.8, 11], 'face', { split: '' });
    m.box('column_w', [1.5, 2, 6], [3.5, 14, 10], 'ci', { split: '' });
    m.box('column_e', [12.5, 2, 6], [14.5, 14, 10], 'ci', { split: '' });
    m.box('head', [1.5, 14, 4], [14.5, 16, 14], 'ci', { split: '' });
    m.box('cylinder', [5, 11.6, 5.5], [11, 14, 10.5], 'st', { split: '' });
    m.box('drive', [5, 9, 12], [11, 15, 15], 'ci', { split: '' });
    coupling(m, 'z');
    return m;
  }

  function hammerRam() {
    const m = mk('smithy/anvil');
    m.box('ram', [5.5, 8, 6], [10.5, 11.6, 10], 'st', { split: '' });
    m.box('upper_die', [5, 7.2, 5], [11, 8, 11], 'face', { split: '' });
    return m;
  }

  function crankPress() {
    const m = mk('smithy/anvil');
    m.box('bed', [1, 0, 2], [15, 4, 14], 'ci', { split: '' });
    m.box('bolster', [4, 4, 4], [12, 5, 12], 'face', { split: '' });
    m.box('upright_w', [1, 4, 3], [3.5, 13, 13], 'ci', { split: '' });
    m.box('upright_e', [12.5, 4, 3], [15, 13, 13], 'ci', { split: '' });
    m.box('crown', [1, 13, 3], [15, 16, 13], 'ci', { split: '' });
    m.prismZ ? m.prismZ('flywheel', [8, 12], 3.6, 13, 15, 'st', {}) : m.box('flywheel', [4.5, 8.5, 13], [11.5, 15.5, 15], 'st', { split: '' });
    coupling(m, 'z');
    return m;
  }

  function pressSlide() {
    const m = mk('smithy/anvil');
    m.box('slide', [4, 8, 4], [12, 12.6, 12], 'st', { split: '' });
    m.box('upper_die', [4.5, 7.4, 4.5], [11.5, 8, 11.5], 'face', { split: '' });
    return m;
  }

  function wireMill() {
    const m = mk('smithy/anvil');
    for (const [x, z] of [[1.5, 1.5], [13, 1.5], [1.5, 13], [13, 13]]) m.box('leg', [x, 0, z], [x + 1.5, 7, z + 1.5], 'ci', { split: '' });
    m.box('bed', [0.5, 7, 0.5], [15.5, 8.5, 15.5], 'ci', { split: '' });
    m.box('die_box', [5.5, 8.5, 1.5], [10.5, 12, 4.5], 'st', { split: '' });
    m.box('soap_box', [5, 8.5, 4.5], [11, 10, 6.5], 'wood', { split: '' });
    m.box('wire', [7.6, 10.2, 4.5], [8.4, 10.6, 9], 'face', { split: '' });
    m.prismY('drum', [9, 11.5], 3.4, 8.5, 14.5, 'st', { ends: ['up', 'down'] });
    m.box('gearbox', [1, 8.5, 9], [4.5, 13, 14], 'ci', { split: '' });
    m.box('drive_shaft', [4.5, 10, 11], [6, 11, 12], 'st', { split: '' });
    coupling(m, 'x');
    return m;
  }

  function chamber(lit, tank) {
    const m = mk('smithy/daub');
    const x1 = tank ? 11 : 15.5;
    m.box('chamber', [0.5, 0, 1], [x1, 12, 15], 'brick', { split: '' });
    m.box('frame', [1.5, 2, 0.4], [x1 - 1, 9, 1], 'ci', { split: '' });
    m.box('door', [2.5, 3, 0.2], [x1 - 2, 8, 0.6], 'st', { split: '' });
    m.box(lit ? 'glow_slot' : 'slot', [3.5, 7.6, 0.1], [x1 - 3, 8.3, 0.3], lit ? 'coals' : 'soot', { split: '' });
    m.box('firebox', [2.5, 0.5, 0.6], [x1 - 2, 2, 1], lit ? 'coals' : 'soot', { split: '' });
    m.box('stack', [3, 12, 9], [7, 16, 13], 'brick', { split: '' });
    if (tank) {
      m.box('tank', [11.5, 0, 3], [15.5, 7, 13], 'st', { split: '' });
      m.box('tank_liquid', [12, 6.6, 3.5], [15, 6.9, 12.5], 'soot', { split: '', hide: ['down', 'north', 'south', 'east', 'west'] });
    }
    return m;
  }

  // MF4 (§18.6.8–18.6.9).
  //  - sheet_mill: a two-high cold rolling stand: cast housings west and east, two bright rolls along x, entry and
  //    exit tables with a sheet on them, a pinion box on the west with the coupling.
  //  - notching_press: a gap-frame press: a column at the back, an overhanging head with the flywheel, a rotary index
  //    table at the front carrying a half-notched lamination; shaft at the back.
  //  - winding_machine: a bed with a headstock on the west turning a faceplate that holds a stator core with copper
  //    end turns, a wire spool on a stand on the east feeding through a tensioner.
  function sheetMill() {
    const m = mk('smithy/anvil');
    m.box('base', [0.5, 0, 2], [15.5, 3, 14], 'ci', { split: '' });
    m.box('housing_w', [3, 3, 5], [5, 15, 11], 'ci', { split: '' });
    m.box('housing_e', [13, 3, 5], [15, 15, 11], 'ci', { split: '' });
    m.box('cap', [3, 15, 5], [15, 16, 11], 'ci', { split: '' });
    for (const [y0, y1] of [[6, 9], [9.4, 12.4]]) {
      m.box('roll', [5, y0 + 0.5, 6.5], [13, y1 - 0.5, 9.5], 'bright', { split: '' });
      m.box('roll', [5, y0, 7], [13, y1, 9], 'bright', { split: '' });
    }
    m.box('screw', [8, 12.4, 7.5], [10, 15, 8.5], 'st', { split: '' });
    m.box('table_in', [5.5, 7.6, 0.5], [12.5, 8.6, 6.5], 'st', { split: '' });
    m.box('table_out', [5.5, 7.6, 9.5], [12.5, 8.6, 15.5], 'st', { split: '' });
    m.box('sheet', [6, 8.6, 1], [12, 8.8, 6.5], 'lams', { split: '' });
    m.box('pinion_box', [0.5, 3, 4], [3, 12, 12], 'ci', { split: '' });
    coupling(m, 'x');
    return m;
  }

  function notchingPress() {
    const m = mk('smithy/anvil');
    m.box('base', [1, 0, 1], [15, 3, 15], 'ci', { split: '' });
    m.box('column', [4, 3, 10], [12, 15, 15], 'ci', { split: '' });
    m.box('head', [4, 12, 3], [12, 16, 10], 'ci', { split: '' });
    m.box('ram', [6.5, 8.5, 4.5], [9.5, 12, 7.5], 'st', { split: '' });
    m.box('punch', [7.2, 7.4, 5.2], [8.8, 8.5, 6.8], 'face', { split: '' });
    m.prismY('index_table', [8, 6], 4.6, 3, 5.4, 'st', { ends: ['up', 'down'] });
    m.prismY('lamination', [8, 6], 4.2, 5.4, 5.7, 'lams', { ends: ['up', 'down'] });
    m.box('flywheel', [12, 8, 10.5], [13.2, 15.5, 14.5], 'st', { split: '' });
    coupling(m, 'z');
    return m;
  }

  function windingMachine() {
    const m = mk('smithy/anvil');
    m.box('bed', [0.5, 0, 3], [15.5, 5, 13], 'ci', { split: '' });
    m.box('headstock', [1, 5, 4], [5, 12, 12], 'ci', { split: '' });
    m.box('faceplate', [5, 6, 5], [5.8, 13, 11], 'st', { split: '' });
    m.box('core', [5.8, 6.5, 5.5], [10.5, 12.5, 10.5], 'lams', { split: '' });
    m.box('end_turns_w', [5.8, 7.3, 6.3], [6.6, 11.7, 9.7], 'cu', { split: '' });
    m.box('end_turns_e', [10.5, 7.3, 6.3], [11.4, 11.7, 9.7], 'cu', { split: '' });
    m.box('spool_stand', [13, 5, 6], [15, 9, 10], 'ci', { split: '' });
    m.prismY('spool', [14, 8], 1.9, 9, 13, 'cu', { ends: ['up', 'down'] });
    m.box('tensioner', [11.6, 9, 7.6], [13, 9.6, 8.4], 'st', { split: '' });
    coupling(m, 'x');
    return m;
  }

  // Welding (§18.6.10).
  //  - acetylene_generator: a low-pressure "carbide into water" generator: an upright steel shell on a base ring,
  //    a domed charging hatch with a screw clamp on top, a water seal pot on the east side with the hose nipple, a
  //    gauge and a sludge drain cock at the front.
  //  - welding_post: a steel welding table on four legs with a clamp vice holding two bars butt to butt, the
  //    electrode holder lying on the top with its cable, and the welding transformer (green, louvres, terminals)
  //    on the floor under the table.
  function acetyleneGenerator() {
    const m = mk('material/steel');
    m.prismY('base_ring', [8, 8], 6.4, 0, 1.2, 'ci', { ends: ['up', 'down'] });
    m.prismY('shell', [8, 8], 5.6, 1.2, 12.6, 'green', { ends: ['up', 'down'] });
    m.prismY('shell_band', [8, 8], 5.8, 6.4, 7.2, 'st', { ends: ['up', 'down'] });
    m.prismY('dome', [8, 8], 4.2, 12.6, 13.8, 'st', { ends: ['up', 'down'] });
    m.prismY('hatch', [8, 8], 2.6, 13.8, 14.6, 'ci', { ends: ['up', 'down'] });
    m.box('clamp_bar', [4.6, 14.6, 7.4], [11.4, 15.2, 8.6], 'st', { split: '' });
    m.box('clamp_screw', [7.6, 15.2, 7.6], [8.4, 16, 8.4], 'bright', { split: '' });
    m.box('clamp_handle', [6.2, 15.6, 7.8], [9.8, 15.9, 8.2], 'bright', { split: '' });
    m.prismY('seal_pot', [14, 8], 1.6, 1.2, 9.5, 'red', { ends: ['up', 'down'] });
    m.box('seal_pipe', [12.2, 9, 7.6], [14.4, 9.8, 8.4], 'st', { split: '' });
    m.box('hose_nipple', [15.4, 6, 7.7], [16, 6.6, 8.3], 'br', { split: '' });
    m.box('hose_pipe', [14.2, 6, 7.7], [15.4, 6.6, 8.3], 'st', { split: '' });
    m.box('gauge_stem', [7.7, 10.2, 2.2], [8.3, 10.8, 2.8], 'br', { split: '' });
    m.box('gauge', [7, 10, 1.6], [9, 12, 2.2], 'br', { split: '' });
    m.box('drain_cock', [7.4, 1.6, 1.6], [8.6, 2.6, 2.6], 'br', { split: '' });
    return m;
  }

  function weldingPost() {
    const m = mk('material/steel');
    for (const [x, z] of [[1.5, 1.5], [13.5, 1.5], [1.5, 13.5], [13.5, 13.5]]) m.box('leg', [x, 0, z], [x + 1, 11, z + 1], 'st', { split: '' });
    m.box('top', [1, 11, 1], [15, 12, 15], 'chequer', { split: '' });
    m.box('vice_jaw_w', [3, 12, 6.5], [4.5, 14, 9.5], 'ci', { split: '' });
    m.box('vice_jaw_e', [11.5, 12, 6.5], [13, 14, 9.5], 'ci', { split: '' });
    m.box('bar_w', [4.5, 12.4, 7.2], [8, 13.6, 8.8], 'anv', { split: '' });
    m.box('bar_e', [8, 12.4, 7.2], [11.5, 13.6, 8.8], 'anv', { split: '' });
    m.box('seam', [7.8, 12.3, 7.1], [8.2, 13.7, 8.9], 'soot', { split: '' });
    m.box('holder', [3, 12, 11], [8, 12.8, 12], 'red', { split: '' });
    m.box('electrode', [8, 12.2, 11.3], [11, 12.5, 11.7], 'face', { split: '' });
    m.box('cable_top', [1, 11.6, 11.2], [3, 12.2, 11.8], 'soot', { split: '' });
    m.box('transformer', [3, 0, 3], [12, 8, 12], 'green', { split: '' });
    for (let y = 2; y < 7; y += 1.5) m.box('louvre', [3, y, 2.6], [12, y + 0.6, 3], 'st', { split: '' });
    m.box('terminal_a', [5, 8, 4], [6, 9, 5], 'br', { split: '' });
    m.box('terminal_b', [9, 8, 4], [10, 9, 5], 'br', { split: '' });
    m.box('crank', [7.2, 8, 7.2], [8.8, 8.6, 8.8], 'ci', { split: '' });
    m.box('cable_down', [1.3, 6, 11.2], [1.9, 11.6, 11.8], 'soot', { split: '' });
    return m;
  }


  // Bloomery board (pilot of the diegetic boards): the smith's oak board hung by the furnace, four planks of uneven
  // width under a hammered wrought-iron band, two slate tablets let into it behind the gauges and the read-out, the
  // iron pan the bloom is dropped on (output slot), a plank box for ore and charcoal (input slots), chalk tallies of
  // the heats. Nails only where the band crosses a plank; clips hold the slates; smoke has darkened the top.
  // Light from the top left. Element positions: SmithyPanels.BLOOMERY.
  const IRON = [[20, 20, 22], [34, 34, 36], [50, 49, 50], [68, 66, 64], [90, 86, 82], [118, 112, 104]];
  const SLATE = [[26, 28, 32], [36, 39, 44], [46, 50, 56], [58, 62, 68], [72, 76, 82]];
  const GOAK = [[34, 24, 17], [48, 34, 24], [62, 45, 31], [77, 56, 38], [92, 68, 46], [108, 81, 55]];


  // Item icons 16x16 and their item/generated models.
  function icon(draw) { const im = img(16, 16); draw(im); return im; }
  const ICONS = {
    workpiece: icon((im) => { for (let y = 6; y < 10; y++) for (let x = 2; x < 14; x++) put(im, x, y, y === 6 ? [120, 116, 112] : y === 9 ? [40, 38, 38] : [78, 74, 72]); }),
    smith_hammer: icon((im) => {
      for (let i = 0; i < 9; i++) put(im, 4 + i, 12 - i, [134, 96, 58]);
      for (let y = 2; y < 6; y++) for (let x = 9; x < 15; x++) put(im, x, y, y === 2 ? [170, 170, 176] : [96, 96, 102]);
    }),
    tongs: icon((im) => {
      for (let i = 0; i < 9; i++) { put(im, 3 + i, 13 - i, [70, 70, 76]); put(im, 5 + i, 13 - i, [96, 96, 102]); }
      for (let y = 2; y < 5; y++) { put(im, 12, y, [70, 70, 76]); put(im, 14, y, [96, 96, 102]); }
    }),
    wire: icon((im) => {
      for (let a = 0; a < 64; a++) for (const rr of [4.5, 5.5]) {
        const t = a / 64 * 2 * Math.PI;
        put(im, Math.round(8 + rr * Math.cos(t)), Math.round(8 + rr * Math.sin(t)), rr > 5 ? [196, 110, 70] : [150, 80, 50]);
      }
    }),
    shaft: icon((im) => {
      for (let i = 1; i < 15; i++) { put(im, i, 15 - i, [150, 150, 158]); put(im, i, 14 - i, [104, 104, 112]); }
      for (let i = 4; i < 7; i++) put(im, i, 15 - i - 1, [70, 70, 78]);
    }),
    // MF4: a grey-blue sheet with a varnish sheen, a lamination ring with slots, a stacked core and a wound stator
    electrical_sheet: icon((im) => {
      for (let y = 3; y < 13; y++) for (let x = 1; x < 15; x++) put(im, x, y, y === 3 ? [176, 182, 198] : y === 12 ? [54, 58, 70] : (x + y) % 7 === 0 ? [150, 156, 176] : [112, 118, 136]);
    }),
    lamination: icon((im) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5), a = Math.atan2(y - 7.5, x - 7.5);
        const slot = d < 5.2 && Math.abs(Math.sin(a * 6)) < 0.3;
        if (d <= 7.4 && d >= 3.6 && !slot) put(im, x, y, d > 6.6 ? [168, 172, 186] : [124, 128, 144]);
      }
    }),
    stator_core: icon((im) => {
      for (let y = 2; y < 14; y++) for (let x = 2; x < 14; x++) {
        const d = Math.abs(x - 7.5);
        if (!(d < 2.5 && y > 4 && y < 11)) put(im, x, y, y % 2 ? [70, 72, 84] : [140, 144, 160]);
      }
    }),
    stator: icon((im) => {
      for (let y = 3; y < 13; y++) for (let x = 3; x < 13; x++) put(im, x, y, y % 2 ? [70, 72, 84] : [140, 144, 160]);
      for (let y = 4; y < 12; y++) for (const x of [1, 2, 13, 14]) put(im, x, y, (x + y) % 2 ? [204, 124, 72] : [170, 92, 50]);
      for (let y = 6; y < 10; y++) for (let x = 6; x < 10; x++) put(im, x, y, [30, 30, 34]);
    }),
  };

  Object.assign(ICONS, {
    // forged axle: a darker, scale-grey bar with upset collars at both ends
    axle: icon((im) => {
      for (let i = 2; i < 14; i++) { put(im, i, 15 - i, [112, 108, 104]); put(im, i, 14 - i, [76, 72, 70]); }
      for (const i of [2, 3, 12, 13]) { put(im, i, 13 - i, [140, 136, 130]); put(im, i + 1, 15 - i, [60, 58, 56]); }
    }),
    // gear blank: a forged disc with a punched hole, scale on the rim
    gear_blank: icon((im) => {
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
        const d = Math.hypot(x - 7.5, y - 7.5);
        if (d <= 7 && d >= 2.4) put(im, x, y, d > 6.2 ? [70, 66, 62] : add([118, 112, 106], (x + y) % 5 === 0 ? -12 : 0));
      }
    }),
    // a covered electrode: a bare grip end, a long grey-white flux coating, a dark arc tip
    welding_electrode: icon((im) => {
      for (let i = 1; i < 15; i++) {
        const c = i < 4 ? [150, 150, 158] : i > 13 ? [60, 58, 56] : [214, 210, 196];
        put(im, i, 15 - i, c); put(im, i, 14 - i, i < 4 ? [110, 110, 118] : i > 13 ? [40, 38, 36] : [176, 170, 156]);
      }
    }),
    // calcium carbide: grey-brown lumps with a dull crystalline sheen
    calcium_carbide: icon((im) => {
      const r = rng(5341);
      for (const [cx, cy, rr] of [[5, 9, 3.6], [10.5, 10, 3.2], [8, 5, 3]]) for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++)
        if (Math.abs(x - cx) + Math.abs(y - cy) * 1.2 < rr * 1.3) put(im, x, y, add(y < cy ? [128, 124, 120] : [88, 84, 82], (r() - 0.5) * 22));
    }),
  });

  function paintItems(root) {
    for (const [n, im] of Object.entries(ICONS)) {
      writePng(im, path.join(root, PCART.ASSETS, 'textures/item/' + n + '.png'));
      require('fs').writeFileSync(path.join(root, PCART.ASSETS, 'models/item/' + n + '.json'),
        JSON.stringify({ parent: 'minecraft:item/generated', textures: { layer0: 'promptcritical:item/' + n } }, null, 2) + '\n');
    }
    return Object.keys(ICONS).length;
  }

  const BUILDS = {
    bloomery: { model: () => bloomery(false) }, bloomery_lit: { model: () => bloomery(true) },
    forge_hearth: { model: () => forge(false) }, forge_hearth_lit: { model: () => forge(true) },
    smithing_anvil: { model: anvil }, draw_plate: { model: drawPlate },
    power_hammer: { model: powerHammer }, 'power_hammer/ram': { model: hammerRam, java: 'power_hammer/partial/ram' },
    crank_press: { model: crankPress }, 'crank_press/ram': { model: pressSlide, java: 'crank_press/partial/ram' },
    wire_mill: { model: wireMill },
    sheet_mill: { model: sheetMill }, notching_press: { model: notchingPress }, winding_machine: { model: windingMachine },
    acetylene_generator: { model: acetyleneGenerator }, welding_post: { model: weldingPost },
    heating_furnace: { model: () => chamber(false, false) }, heating_furnace_lit: { model: () => chamber(true, false) },
    hardening_furnace: { model: () => chamber(false, true) }, hardening_furnace_lit: { model: () => chamber(true, true) },
  };

  window.SMY = {
    paint(root) { return paint(root) + paintItems(root); }, paintItems, BUILDS, ids: Object.keys(BUILDS),
    build: (root, id) => PCART.realize(root, BUILDS[id].model(), id),
    save: (root, id) => PCART.save(root, 'smithy', id, BUILDS[id].java),
    // синхронно через PCART.realize/save на момент вызова: headless-раннер подменяет их своими
    exportAll: (root, ids) => {
      const out = {};
      for (const id of ids || Object.keys(BUILDS)) { PCART.realize(root, BUILDS[id].model(), id); out[id] = PCART.save(root, 'smithy', id, BUILDS[id].java); }
      return out;
    },
  };
})();
