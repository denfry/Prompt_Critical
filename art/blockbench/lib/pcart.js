// Shared toolkit for the hand-authored Blockbench machines (art/blockbench/<cat>/<id>.author.js).
// Load once per Blockbench session before a machine script:
//   eval(require('fs').readFileSync('<repo>/art/blockbench/lib/pcart.js', 'utf8'))
//
// Conventions every machine follows:
//   * one model unit = 1/16 block = 6.25 cm; textures keep 2 px per unit (32 px per block);
//   * tiled materials map faces by world position (period P units), so tiles run on across elements;
//   * radial textures are mapped about a disc centre, so the rotated boxes of a 16-gon agree;
//   * an element named glow_* is exported full-bright (neoforge_data).
(function () {
  const fs = require('fs');
  const path = require('path');
  const DIRS = ['north', 'south', 'east', 'west', 'up', 'down'];
  const ASSETS = 'pc-mod/src/main/resources/assets/promptcritical';

  // ------------------------------------------------------------------ pixels
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function img(w, h) { return { w, h, d: new Uint8ClampedArray(w * h * 4) }; }
  function put(im, x, y, c) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= im.w || y >= im.h) return;
    const i = (y * im.w + x) * 4;
    im.d[i] = c[0]; im.d[i + 1] = c[1]; im.d[i + 2] = c[2]; im.d[i + 3] = c.length > 3 ? c[3] : 255;
  }
  function get(im, x, y) {
    x = ((x % im.w) + im.w) % im.w; y = ((y % im.h) + im.h) % im.h;
    const i = (y * im.w + x) * 4;
    return [im.d[i], im.d[i + 1], im.d[i + 2]];
  }
  const add = (c, k) => [c[0] + k, c[1] + k, c[2] + k];
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  function rect(im, x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(im, x + i, y + j, c); }
  // Tileable value noise, period = image size, cell g px.
  function vnoise(r, w, h, g) {
    const gw = Math.max(1, Math.round(w / g)), gh = Math.max(1, Math.round(h / g));
    const v = []; for (let i = 0; i < gw * gh; i++) v.push(r());
    const at = (i, j) => v[(((j % gh) + gh) % gh) * gw + (((i % gw) + gw) % gw)];
    return function (x, y) {
      const fx = x / w * gw, fy = y / h * gh, i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
      const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
      const a = at(i, j) + (at(i + 1, j) - at(i, j)) * sx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * sx;
      return a + (b - a) * sy;
    };
  }
  function grain(im, base, seed, amp, blotchAmp, cell) {
    const r = rng(seed), n = vnoise(r, im.w, im.h, cell || 8);
    for (let y = 0; y < im.h; y++) for (let x = 0; x < im.w; x++) {
      put(im, x, y, add(base, (n(x, y) - 0.5) * 2 * blotchAmp + (r() - 0.5) * 2 * amp));
    }
    return r;
  }
  function rivet(im, x, y, base) {
    put(im, x, y, add(base, 58)); put(im, x + 1, y, add(base, 26));
    put(im, x, y + 1, add(base, 14)); put(im, x + 1, y + 1, add(base, -26));
    put(im, x + 2, y + 1, add(base, -10)); put(im, x + 1, y + 2, add(base, -12));
  }
  function writePng(im, file) {
    const c = document.createElement('canvas');
    c.width = im.w; c.height = im.h;
    c.getContext('2d').putImageData(new ImageData(im.d, im.w, im.h), 0, 0);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, Buffer.from(c.toDataURL('image/png').split(',')[1], 'base64'));
  }

  // ------------------------------------------------------------------ relief painting (art restyle, 2026-12)
  // Textures at 4 px per model unit (64 px a block) painted as a height field plus an albedo: the relief is lit from
  // the top left and baked in, since Minecraft gives a face only one flat shade, and hollows lose sky light. Marks
  // must have a cause in the material (temper, grain, cracks, wear, rust runs under bolts); no per-pixel noise and no
  // regular patterns: the eye reads those as generated. Reference use: smithy/smithy.author.js (bloomery).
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
    const r = rng(seed), ns = cs.map((c) => vnoise(r, w, h, c));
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


  // ------------------------------------------------------------------ shared materials (textures/block/material)
  // Painted like the bloomery pilot, at 4 px per model unit: a tile of period P units is 4P px (P 16 -> 64 px, P 32 ->
  // 128 px). Each is the real material as it looks on the boilers, engines, stokers, chimneys and frames that share
  // it, and keeps the old average brightness and hue, since a change here shows on every machine at once.
  const M = {};
  const wd = (d, n) => d - n * Math.round(d / n);           // shortest offset on a wrapped period n
  // A round dent (v < 0) or boss with a smooth profile, on a height field or a mask.
  function dab(F, cx, cy, rad, v) {
    const R = Math.ceil(rad) + 1, x0 = Math.floor(cx), y0 = Math.floor(cy);
    for (let y = y0 - R; y <= y0 + R; y++) for (let x = x0 - R; x <= x0 + R; x++) {
      const q = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / rad;
      if (q < 1) F.add(x, y, v * (1 - q * q));
    }
  }
  // What water carries down from (x, y): rust, oil or patina in a soft run wid px wide that narrows, wanders a little
  // and fades out over len px. The mask reaches about v at the head of the run.
  function smear(F, x, y, len, wid, v, r) {
    for (let t = 0; t < len; t += 0.7) {
      const w = wid * (1 - 0.4 * t / len);
      dab(F, x, y + t, w, v * (1 - t / len) * 0.7 / (1.33 * w));
      if (r() < 0.12) x += (r() - 0.5) * 1.4;
    }
  }
  // Paint knocked off in flakes, [x, y, size] each with an outline torn by noise: 2 inside (bare metal), 1 on the rim
  // where the undercoat shows, 0 on the paint.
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
  // Value noise stretched sx times along x (sx divides w), for rolling and brush marks; wraps on w x h.
  function streaks(r, w, h, g, sx) { const n = vnoise(r, w / sx, h, g); return (x, y) => n(x / sx, y); }

  // Common red brick, 128 px a 2 m tile: 250 x 65 mm bricks, 25 courses in English garden-wall bond (a header course
  // every fifth, the stretcher courses broken by half a brick), lime mortar struck back from the face so each brick
  // throws a shadow into the joint under it. Every brick its own firing: red, light red, salmon where under-fired,
  // dark and purplish where over-burnt, now and then a black clinker; sand-struck faces with small pits, lime and iron
  // specks, a few fire cracks, a few faces spalled back to the paler body.
  M.brick = () => {
    const W = 128, NC = 25, r = rng(21), H = field(W, W);
    const KIND = [[[152, 82, 60], 0.46], [[166, 98, 70], 0.24], [[180, 118, 84], 0.07], [[128, 68, 50], 0.15], [[108, 64, 60], 0.07], [[74, 54, 54], 0.01]];
    const face = fbm(22, W, W, [16, 8, 4], [1, 0.6, 0.4]), mort = fbm(23, W, W, [8, 4, 2], [1, 0.7, 0.5]), body = fbm(24, W, W, [4, 2], [1, 0.8]);
    const courses = [], courseOf = new Int32Array(W);
    let st = 0;
    for (let k = 0; k < NC; k++) {
      const y0 = Math.round(k * W / NC), y1 = Math.round((k + 1) * W / NC), header = k % 5 === 4, mod = header ? 8 : 16;
      const c = { y0, y1, mod, off: header ? 7 : 3 + (st++ % 2) * 8, list: [] };
      for (let j = 0; j < W / mod; j++) {
        let q = r(), col = KIND[0][0];
        for (const [kc, p] of KIND) { if (q < p) { col = kc; break; } q -= p; }
        c.list.push({ col, flash: (r() - 0.5) * 0.2, tone: 1 + (r() - 0.5) * 0.08, spall: r() < 0.05 ? [r() * mod, r() * (y1 - y0), 2.5 + r() * 3] : null,
          crack: r() < 0.1 ? [1 + Math.floor(r() * (mod - 3)), r()] : null });
      }
      courses.push(c);
      for (let y = y0; y < y1; y++) courseOf[y] = k;
    }
    const at = (x, y) => {
      const c = courses[courseOf[wrap(y, W)]], uu = wrap(x - c.off, W), j = Math.floor(uu / c.mod), u = uu - j * c.mod, v = wrap(y, W) - c.y0, hc = c.y1 - c.y0;
      const b = c.list[j], joint = v === hc - 1 || u === c.mod - 1;
      const sp = b.spall && !joint && Math.hypot(u - b.spall[0], (v - b.spall[1]) * 1.4) < b.spall[2];
      const cr = b.crack && !joint && Math.abs(u - b.crack[0] - Math.round(v * (b.crack[1] - 0.5))) < 0.5 && v < hc - 2;
      return { b, u, v, hc, mod: c.mod, joint, sp, cr };
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      let h;
      if (p.joint) h = 0.4 + mort(x, y) * 0.4;
      else {
        h = 2.2 + face(x, y) * 0.35;
        if (p.u === 0 || p.v === 0 || p.u === p.mod - 2 || p.v === p.hc - 2) h -= 0.3;
        if (p.sp) h -= 0.9 + body(x, y) * 0.5;
        if (p.cr) h -= 0.8;
      }
      H.set(x, y, h);
    }
    for (let i = 0; i < 200; i++) { const x = Math.floor(r() * W), y = Math.floor(r() * W); if (!at(x, y).joint) H.add(x, y, -0.6); }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.joint) return shade([168, 160, 142], 1 + mort(x, y) * 0.12);
      let c = shade(p.b.col, p.b.tone * (1 + p.b.flash * (p.u / p.mod - 0.5) * 2) * (1 + face(x, y) * 0.07));
      if (p.sp) c = mix(c, [188, 128, 96], 0.55);
      if (p.cr) c = shade(c, 0.66);
      const q = body(x, y);
      if (q > 0.7) c = mix(c, [196, 182, 160], 0.55); else if (q < -0.72) c = mix(c, [70, 44, 36], 0.5);
      return c;
    }, 0.7, { cavity: 0.15 });
  };

  // Grey iron as it came out of the sand, blackened: a gently wavy skin with the fine tooth of the moulding sand, a few
  // blowholes and shrink pits, some with rust in them, and a soft brown bloom where water stood in the hollows.
  M.cast_iron = () => {
    const W = 64, r = rng(31), H = field(W, W), R = field(W, W);
    const skin = fbm(32, W, W, [32, 16, 8], [1.2, 0.7, 0.4]), tooth = fbm(33, W, W, [2], [1]), bloom = fbm(34, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const tint = vnoise(r, W, W, 16);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, skin(x, y) * 1.3 + tooth(x, y) * 0.35);
    for (let i = 0; i < 13; i++) {
      const x = r() * W, y = r() * W, pr = 0.5 + r() * r() * 1.6;
      dab(H, x, y, pr, -1.4);
      if (r() < 0.5) dab(R, x, y, pr + 0.4, 0.8);
    }
    return bake(H, (x, y) => {
      let c = mix([52, 55, 60], [60, 59, 58], tint(x, y));
      c = shade(c, 1 + skin(x, y) * 0.1);
      const wet = smooth(-0.1, -0.5, skin(x, y)) * smooth(0.05, 0.4, bloom(x, y));
      const rust = Math.min(1, R.at(x, y) + wet * 0.7);
      return rust > 0 ? mix(c, [88, 60, 44], rust * 0.6) : c;
    }, 0.7, { cavity: 0.15 });
  };

  // Brass fittings: smooth turned metal with a soft rubbed highlight in bands across the part, a few fine dents, and
  // brown tarnish only down in the recesses where a rag does not reach, verdigris in the one deep knock.
  M.brass = () => {
    const W = 64, r = rng(41), H = field(W, W), V = field(W, W);
    const wave = fbm(42, W, W, [32, 8, 4], [0.5, 0.35, 0.2]), fine = fbm(43, W, W, [8, 4], [1, 0.6]);
    const band = vnoise(r, W, W, 8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.3 + fine(x, y) * 0.12);
    for (let i = 0; i < 3; i++) { const x = r() * W, y = r() * W, pr = 1.2 + r() * 1.0; dab(H, x, y, pr, -0.7); if (!i) dab(V, x, y, pr * 0.6, 1); }
    const blur = (x, y) => { let t = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) t += H.at(wrap(x + i, W), wrap(y + j, W)); return t / 49; };
    return bake(H, (x, y) => {
      const t = smooth(0, 0.4, blur(x, y) - H.at(x, y));
      let c = shade([190, 154, 84], 1 + (band(0, y) - 0.5) * 0.16 + fine(x, y) * 0.03);
      c = mix(c, [130, 99, 53], t * 0.35);
      if (V.at(x, y) > 0.2) c = mix(c, [96, 128, 100], Math.min(0.7, V.at(x, y)));
      return c;
    }, 0.7, { gloss: 0.45, cavity: 0.12 });
  };

  // Gunmetal (Admiralty bronze) valve bodies and bearing housings left as cast: a fine sand-cast tooth over one gentle
  // swell, a warm bronze-brown skin, a cluster of shrink porosity where the metal fed last, and a couple of green-grey
  // patina runs where water dried.
  M.gunmetal = () => {
    const W = 64, r = rng(51), H = field(W, W), P = field(W, W);
    const tooth = fbm(52, W, W, [4, 2], [1, 0.7]), swell = fbm(53, W, W, [32], [1]), tone = vnoise(r, W, W, 8);
    const hgt = (x, y) => tooth(x, y) * 0.22 + swell(x, y) * 0.25;
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, hgt(x, y));
    { const cx = r() * W, cy = r() * W; for (let i = 0; i < 5; i++) dab(H, cx + (r() - 0.5) * 7, cy + (r() - 0.5) * 5, 0.5 + r() * 0.5, -0.9); }
    for (let i = 0; i < 2; i++) smear(P, r() * W, r() * W, 10 + r() * 12, 1 + r() * 0.8, 1, r);
    return bake(H, (x, y) => {
      let c = shade([112, 92, 60], 1 + (tone(x, y) - 0.5) * 0.08 + tooth(x, y) * 0.03);
      c = mix(c, [150, 114, 72], smooth(0.1, 0.5, hgt(x, y)) * 0.2);
      return mix(c, [100, 114, 94], Math.min(0.3, P.at(x, y) * 0.3));
    }, 0.8, { gloss: 0.12, cavity: 0.15 });
  };

  // Hot-rolled plate: even light grey steel with faint rolling streaks along x, a thin scatter of mill-scale flakes
  // stretched along the rolling direction, a touch of flash rust at a few of them, and two pits with a short rust run.
  M.steel = () => {
    const W = 64, r = rng(61), H = field(W, W), R = field(W, W);
    const wave = fbm(63, W, W, [32, 16], [0.4, 0.25]), roll = streaks(r, W, W, 2, 8), fl = streaks(r, W, W, 1, 4), fl2 = streaks(r, W, W, 2, 8);
    const flake = (x, y) => fl(x, y) * 0.6 + fl2(x, y) * 0.4;
    const scaled = (x, y) => flake(x, y) > 0.64;
    const edge = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -2; i <= 2; i++) if (scaled(x + i, y + j)) return 1; return 0; };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, wave(x, y) * 0.3 + (scaled(x, y) ? 0.12 : 0) + (roll(x, y) - 0.5) * 0.15);
    for (let i = 0; i < 2; i++) {
      const x = r() * W, y = r() * W, pr = 0.6 + r() * 0.7;
      dab(H, x, y, pr, -1.1); dab(R, x, y, pr + 0.7, 0.7);
      if (i === 0) smear(R, x, y + pr, 3 + r() * 6, 1.0, 0.5, r);
    }
    return bake(H, (x, y) => {
      let c = shade([130, 133, 136], 1 + (roll(x, y) - 0.5) * 0.1);
      if (scaled(x, y)) c = mix(c, [112, 116, 124], 0.85);
      else if (edge(x, y) && flake(x, y) > 0.58) c = mix(c, [124, 76, 46], 0.2);
      const rust = R.at(x, y);
      return rust > 0.05 ? mix(c, [124, 76, 46], Math.min(0.7, rust)) : c;
    }, 0.8, { cavity: 0.15 });
  };

  // Signal-red enamel brushed on steel: brush furrows along x, two sags where the coat ran, a few chips knocked through
  // the grey primer to the steel with rust round the bare metal and run down below it, dust settled in the furrows.
  M.paint_red = () => {
    const W = 64, r = rng(71), H = field(W, W), R = field(W, W), G = field(W, W);
    const brush = streaks(r, W, W, 2, 8), fine = streaks(r, W, W, 1, 4), wave = fbm(72, W, W, [32, 16], [1, 0.5]), flakes = [];
    for (const s of [2.6, 1.5, 1.1, 0.9]) {
      const cx = r() * W, cy = r() * W;
      flakes.push([cx, cy, s]);
      dab(R, cx, cy, s * 2.2, 0.5);
      smear(R, cx, cy + s, 5 + r() * 9, 0.6 + s * 0.4, 0.9, r);
    }
    const chip = chips(W, flakes, 73);
    for (const [sx, sy, hw, len] of [[14, 9, 2.2, 8], [45, 37, 1.6, 6]]) {
      for (let t = 0; t < len; t++) {
        const w = hw * (0.75 + 0.25 * t / len);
        for (let j = -3; j <= 3; j++) { const q = Math.abs(j + 0.5 - (hw % 1)) / w; if (q < 1) G.add(sx + j, sy + t, (1 - q * q) * (0.3 + 0.4 * t / len)); }
      }
      dab(G, sx + 0.5, sy + len, hw * 1.1, 0.7);
    }
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * 0.8 + (brush(x, y) - 0.5) * 0.35 + (fine(x, y) - 0.5) * 0.15 + G.at(x, y) * 0.6 - (k ? 0.8 : 0) - (k === 2 ? 0.3 : 0));
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      let c = k === 2 ? [80, 76, 72] : k === 1 ? [126, 122, 114] : shade([136, 38, 32], (1 + wave(x, y) * 0.05) * (1 - Math.min(0.05, G.at(x, y) * 0.05)));
      if (!k && brush(x, y) < 0.3) c = mix(c, [150, 120, 110], 0.08);
      const rust = Math.min(1, R.at(x, y));
      return rust > 0.05 ? mix(c, [112, 56, 32], rust * (k === 2 ? 0.8 : 0.5)) : c;
    }, 0.8, { gloss: 0.2, cavity: 0.12 });
  };

  // Soot caked on a flue wall: a velvet-black crust, fluffy in small knobs, dried and shrunk into broad plates with
  // fine cracks between them and their edges curling up, here and there a plate fallen off to rusty iron, glossy tar
  // run down, grey and rusty fly ash caught on the crust.
  M.soot = () => {
    const W = 64, r = rng(81), H = field(W, W), K = field(W, W), T = field(W, W), G = field(W, W);
    const velvet = fbm(82, W, W, [8, 4, 2], [1, 0.7, 0.4]), thick = fbm(83, W, W, [32, 16], [1, 0.6]), bare = fbm(84, W, W, [8, 4], [1, 0.5]);
    const walk = (x, y, a, n, depth) => {
      for (let s = 0; s < n; s++) {
        K.set(x, y, 1);
        a += (r() - 0.5) * 0.4; x += Math.cos(a); y += Math.sin(a);
        if (depth < 1 && r() < 0.03) walk(x, y, a + (r() < 0.5 ? -1.2 : 1.2), Math.floor(n / 2), depth + 1);
      }
    };
    for (let i = 0; i < 6; i++) walk(r() * W, r() * W, r() * Math.PI * 2, 14 + Math.floor(r() * 22), 0);
    for (const [cx, cy, s] of [[44, 18, 4.5], [12, 50, 3]]) for (let k = 0; k < 4; k++) dab(G, cx + (r() - 0.5) * s, cy + (r() - 0.5) * s, s * (0.6 + r() * 0.5), 1);
    const gone = (x, y) => G.at(x, y) + bare(x, y) * 0.8 > 0.6;
    for (let i = 0; i < 3; i++) smear(T, r() * W, r() * W, 10 + r() * 12, 1.2, 1.4, r);
    const lip = blurred(K, 1);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      let h = velvet(x, y) * 0.9 + thick(x, y) * 1.2 + lip(x, y) * 0.6 - K.at(x, y) * 1.2;
      if (gone(x, y)) h = -1 + velvet(x, y) * 0.2;
      if (T.at(x, y) > 0.35) h += 0.3;
      H.set(x, y, h);
    }
    const ash = [];
    for (let i = 0; i < 40; i++) ash.push([Math.floor(r() * W), Math.floor(r() * W), r() < 0.3]);
    return bake(H, (x, y) => {
      if (T.at(x, y) > 0.35) return T.at(x - 1, y) > 0.35 ? [22, 18, 15] : [46, 40, 34];
      if (gone(x, y)) return mix([60, 45, 36], [42, 34, 29], smooth(0.6, 1.2, G.at(x, y) + bare(x, y) * 0.8));
      if (K.at(x, y)) return [19, 18, 18];
      for (const [ax, ay, rusty] of ash) if (ax === x && ay === y) return rusty ? [70, 52, 40] : [70, 67, 62];
      return shade(mix([33, 31, 29], [28, 28, 29], smooth(-0.3, 0.3, thick(x, y))), 1 + velvet(x, y) * 0.3);
    }, 0.5, { cavity: 0.2 });
  };

  // Plate torn in a rupture: buckled into broad waves, scraped bright by debris dragged across it with a burr along
  // each score, a jagged crack with the stretched metal bulging along its lips, temper colours smeared round two spots
  // the fire reached (straw, bronze, purple, blue), soot blown over it, flash rust in patches with runs below.
  M.torn = () => {
    const W = 128, r = rng(91), H = field(W, W), K = field(W, W), R = field(W, W), S = field(W, W);
    const buckle = fbm(92, W, W, [64, 32, 16], [2.2, 1.2, 0.5]), soot = fbm(93, W, W, [32, 16, 8], [1, 0.6, 0.3]);
    const rustf = fbm(94, W, W, [16, 8, 4], [1, 0.6, 0.3]), warp = fbm(95, W, W, [32, 16, 8], [1, 0.6, 0.3]), grain = fbm(96, W, W, [4, 2], [1, 0.6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, buckle(x, y) * 1.2 + grain(x, y) * 0.15);
    for (let i = 0; i < 9; i++) {
      const x0 = r() * W, y0 = r() * W, a = -0.45 + (r() - 0.5) * 0.3, len = 18 + r() * 44, wid = r() < 0.4 ? 2 : 1;
      for (let t = 0; t < len; t++) {
        const x = x0 + Math.cos(a) * t, y = y0 + Math.sin(a) * t, f = Math.sin(Math.PI * t / len);
        for (let j = 0; j < wid; j++) { H.add(x, y + j, -0.3 * f); S.add(x, y + j, f); }
        H.add(x, y + wid, 0.3 * f);
      }
    }
    // the tear: a gap that runs on along its line in short jags, gaping widest where it started and closing to a hair
    // at its tip, the metal bulging on its lips, with one short branch
    const tear = (x, y, a0, n, w0) => {
      let a = a0;
      const path = [];
      for (let s = 0; s < n; s++) {
        dab(K, x, y, 0.7 + w0 * (1 - s / n), 1); dab(H, x, y, 6, 0.12); path.push([x, y]);
        a = a0 + (a - a0) * 0.6 + (r() - 0.5) * 1.1; x += Math.cos(a); y += Math.sin(a);
      }
      return path;
    };
    const main = tear(12, 70, 0.3, 64, 1.4);
    tear(main[34][0], main[34][1], -0.5, 16, 0.2); tear(80, 20, 1.2, 26, 0.5);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.add(x, y, -Math.min(1, K.at(x, y)) * 1.4);
    for (let i = 0; i < 8; i++) smear(R, r() * W, r() * W, 10 + r() * 18, 1 + r(), 0.9, r);
    const HOT = [[90, 40, 34, 1.4], [34, 98, 26, 0.8]];
    const TEMPER = [[112, 124, 138], [84, 92, 124], [110, 88, 116], [146, 104, 80], [176, 138, 88], [176, 138, 88], [196, 178, 130]];
    return bake(H, (x, y) => {
      if (K.at(x, y) > 0.45) return mix([58, 54, 52], [20, 18, 18], smooth(0.45, 0.9, K.at(x, y)));
      let c = shade([106, 106, 106], 1 + grain(x, y) * 0.06);
      for (const [hx, hy, hr, sq] of HOT) {
        const d = Math.hypot(wd(x - hx, W), wd(y - hy, W) * sq) / hr + warp(x, y) * 1.1;
        if (d > 0.15 && d < 1) { const t = (d - 0.15) / 0.85 * (TEMPER.length - 1), i = Math.floor(t); c = mix(c, mix(TEMPER[i], TEMPER[Math.min(i + 1, TEMPER.length - 1)], t - i), 0.28 * smooth(1, 0.75, d)); }
      }
      if (S.at(x, y) > 0.3) c = mix(c, [176, 178, 180], Math.min(0.8, S.at(x, y) * 0.9));
      c = mix(c, [34, 32, 30], smooth(0.1, 0.7, soot(x, y)) * 0.85);
      const rust = Math.min(1, smooth(0.25, 0.6, rustf(x, y)) + R.at(x, y));
      return rust > 0 ? mix(c, [124, 72, 44], rust * 0.7) : c;
    }, 0.8, { cavity: 0.15 });
  };

  // Machined steel of rods, crossheads and shafts, oiled: bands of the turning passes across the bar at uneven widths,
  // a few fine scores along them, the shop's light in broad soft reflections, oil gathered in soft darker runs holding
  // specks of dust, and a few dark fretting specks.
  M.bright_steel = () => {
    const W = 64, r = rng(201), H = field(W, W), O = field(W, W), Sc = field(W, W);
    const refl = streaks(r, W, W, 8, 4), band = new Float32Array(W);
    for (let y = 0; y < W;) { const w = 2 + Math.floor(r() * 5), v = (r() - 0.5) * 2; for (let j = 0; j < w && y < W; j++) band[y++] = v; }
    for (let i = 0; i < 6; i++) { const x0 = r() * W, y = Math.floor(r() * W), len = 10 + r() * 30; for (let t = 0; t < len; t++) Sc.add(x0 + t, y, 1); }
    for (let i = 0; i < 4; i++) smear(O, r() * W, r() * W, 8 + r() * 14, 2 + r() * 1.5, 1.2, r);
    const speck = [];
    for (let i = 0; i < 34; i++) speck.push([Math.floor(r() * W), Math.floor(r() * W), i < 6]);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, (refl(x, y) - 0.5) * 0.6 + band[y] * 0.08 + Math.min(1, O.at(x, y)) * 0.15);
    return bake(H, (x, y) => {
      let c = shade([142, 146, 150], 1 + band[y] * 0.04 + (refl(x, y) - 0.5) * 0.2);
      if (Sc.at(x, y) > 0) c = shade(c, 1.1);
      const o = Math.min(1, O.at(x, y));
      if (o > 0.05) c = mix(shade(c, 1 - 0.1 * o), [120, 112, 92], 0.16 * o);
      for (const [sx, sy, fret] of speck) if (sx === x && sy === y && (fret || o > 0.3)) return fret ? [94, 74, 60] : [76, 76, 72];
      return c;
    }, 0.6, { gloss: 0.5, cavity: 0.1 });
  };

  // Victorian engine green: a deep Brunswick green in hard gloss over filler rubbed smooth, so only the faint wave of
  // the filler catches the light; a few knocks chipped through the grey filler to the black iron, and oil weeping in
  // soft dark runs.
  M.paint_green = () => {
    const W = 64, r = rng(211), H = field(W, W), O = field(W, W);
    const wave = fbm(212, W, W, [32, 16, 8], [1, 0.5, 0.2]), tone = vnoise(r, W, W, 16);
    const chip = chips(W, [[r() * W, r() * W, 1.9], [r() * W, r() * W, 1.2], [r() * W, r() * W, 0.9]], 213);
    for (let i = 0; i < 3; i++) smear(O, r() * W, r() * W, 12 + r() * 16, 2.2 + r(), 1.2, r);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const k = chip(x, y);
      H.set(x, y, wave(x, y) * 1.2 - (k ? 0.7 : 0) - (k === 2 ? 0.3 : 0) + Math.min(1, O.at(x, y)) * 0.15);
    }
    return bake(H, (x, y) => {
      const k = chip(x, y);
      if (k === 2) return [46, 46, 46];
      if (k === 1) return [104, 100, 88];
      let c = shade([42, 72, 54], 1 + (tone(x, y) - 0.5) * 0.1);
      const o = Math.min(1, O.at(x, y));
      return o > 0.05 ? mix(shade(c, 1 - 0.2 * o), [40, 40, 32], 0.2 * o) : c;
    }, 0.9, { gloss: 0.5, cavity: 0.12 });
  };

  // Mahogany lagging strips round an engine cylinder, varnished: eleven strips 5 to 7 px wide (80 to 110 mm) with a
  // tight dark joint between them, each strip crowned by its curve round the barrel, its own colour and a ribbon figure
  // of light and dark bands from the interlocked grain, open pores in fine dashes along it, two butt joints where one
  // strip ends and the next begins, the varnish darkened by heat in places and gone dull in others.
  M.lagging_wood = () => {
    const W = 64, r = rng(221), H = field(W, W), WID = [6, 5, 7, 6, 6, 5, 7, 6, 5, 6, 5];
    const warp = fbm(222, W, W, [32, 16], [1, 0.5]), heat = fbm(223, W, W, [32, 16], [1, 0.6]), dull = fbm(224, W, W, [16, 8], [1, 0.5]);
    const rowB = new Int32Array(W), rowV = new Int32Array(W), boards = [];
    let y = 0;
    WID.forEach((w, b) => {
      boards.push({ w, tone: r(), ph: r() * 6, butt: b === 2 ? 21 : b === 7 ? 50 : -1 });
      for (let j = 0; j < w; j++) { rowB[y] = b; rowV[y] = j; y++; }
    });
    const P = field(W, W);
    for (let i = 0; i < 60; i++) { const px = Math.floor(r() * W), py = Math.floor(r() * W), len = 2 + Math.floor(r() * 3); for (let t = 0; t < len; t++) P.set(px + t, py, 1); }
    const ribbon = (x, yy) => Math.sin((yy + warp(x, yy) * 2.5) * 2 * Math.PI / 3.2 + boards[rowB[yy]].ph);
    for (let yy = 0; yy < W; yy++) for (let x = 0; x < W; x++) {
      const b = boards[rowB[yy]], v = rowV[yy], q = (v + 0.5) / b.w * 2 - 1;
      let h = Math.sqrt(Math.max(0, 1 - q * q)) * 0.6 + ribbon(x, yy) * 0.05 - P.at(x, yy) * 0.2;
      if (v === b.w - 1) h = -0.1;
      if (b.butt >= 0 && Math.abs(wd(x - b.butt, W)) < 0.6) h -= 0.6;
      H.set(x, yy, h);
    }
    return bake(H, (x, yy) => {
      const b = boards[rowB[yy]], v = rowV[yy];
      if (v === b.w - 1) return [78, 36, 22];
      let c = mix([138, 62, 36], [112, 50, 30], b.tone);
      c = shade(c, 1 + ribbon(x, yy) * 0.09);
      if (b.butt >= 0) { const d = Math.abs(wd(x - b.butt, W)); if (d < 0.6) return [52, 24, 14]; if (d < 1.6) c = shade(c, 0.8); }
      if (P.at(x, yy)) c = shade(c, 0.78);
      c = shade(c, 1 - smooth(0.1, 0.6, heat(x, yy)) * 0.15);
      return mix(c, [140, 100, 82], smooth(0.2, 0.6, dull(x, yy)) * 0.25);
    }, 0.8, { gloss: 0.3, cavity: 0.12 });
  };

  // Hair-felt lagging on a steam pipe, bound in canvas and painted off-white, grubby: the canvas wound in a helix, each
  // turn lapped over the one below so its edge steps down onto it (a lap every 16 px, 25 cm, rising 16 px round the
  // tile), the felt lumpy under it, grey hand smudges, a brown tide mark where a leak dried out, and the paint gone
  // yellow-brown where a gap in the felt lets the heat through.
  M.pipe_lagging = () => {
    const W = 64, r = rng(231), H = field(W, W), F = field(W, W);
    const felt = fbm(232, W, W, [32, 16, 8], [1.2, 0.7, 0.3]), bend = fbm(233, W, W, [32, 16], [1, 0.5]), grime = fbm(234, W, W, [16, 8, 4], [1, 0.6, 0.3]);
    const blot = fbm(236, W, W, [16, 8], [1, 0.6]), hot = [44, 50, 10], tide = [16, 26, 9];
    // canvas thickness across one lap, averaged over 4 x 4 sub-pixels so the slanting edge does not step
    const lapH = (x, y) => {
      let s = 0;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
        const u = y + (j + 0.5) / 4 - (x + (i + 0.5) / 4) / 4 + bend(x, y) * 3;
        s += ((u % 16) + 16) % 16 / 16;
      }
      return s / 16 * 0.6;
    };
    for (let i = 0; i < 2; i++) { const cx = r() * W, cy = r() * W; for (let k = 0; k < 4; k++) dab(F, cx + (r() - 0.5) * 8, cy + (r() - 0.5) * 5, 1.6 + r(), 0.45); }
    const heat = (x, y) => smooth(1, 0.4, Math.hypot(wd(x - hot[0], W), wd(y - hot[1], W)) / hot[2] + blot(x, y) * 0.8);
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, felt(x, y) * 1.6 + lapH(x, y));
    return bake(H, (x, y) => {
      let c = shade([206, 200, 186], 1 + grime(x, y) * 0.08);
      c = mix(c, [150, 140, 122], smooth(0.15, 0.7, grime(x, y)) * 0.35);
      const td = Math.hypot(wd(x - tide[0], W) * 0.8, wd(y - tide[1], W)) / tide[2] + blot(x + 20, y + 9) * 2.2;
      if (td < 1) c = mix(c, [198, 184, 150], 0.35 * smooth(0.2, 1, td)); else if (td < 1.12) c = mix(c, [164, 136, 100], 0.35 * smooth(1.12, 1, td));
      if (F.at(x, y) > 0.2) c = mix(c, [150, 142, 128], Math.min(0.3, F.at(x, y) * 0.4));
      return mix(c, [190, 160, 110], heat(x, y) * 0.35);
    }, 0.6, { cavity: 0.12 });
  };

  // Dressed sandstone ashlar for engine beds, 128 px a 2 m tile: five courses 23 to 28 px high (35 to 45 cm), blocks
  // 38 to 70 px long, fine lime joints; some blocks tooled with a boaster in close strokes inside a smooth drafted
  // margin, the bedding of the stone in faint wavy laminae, iron staining in some, a few arrises spalled, and the foot
  // of every block a little dirtier where rain splashed.
  M.ashlar = () => {
    const W = 128, r = rng(241), H = field(W, W), HC = [27, 23, 28, 24, 26];
    const lam = streaks(r, W, W, 2, 16), warp = fbm(242, W, W, [32, 16], [1, 0.5]), grit = fbm(243, W, W, [4, 2], [1, 0.6]), stain = fbm(244, W, W, [16, 8], [1, 0.5]);
    const jit = fbm(245, W, W, [8, 4], [1, 0.6]);
    const TONE = [[168, 150, 118], [158, 148, 126], [174, 150, 118], [150, 136, 110], [164, 150, 122]];
    const courses = [], courseOf = new Int32Array(W);
    let y0 = 0;
    HC.forEach((hc, k) => {
      const c = { y0, hc, off: Math.floor(r() * W), blocks: [] };
      let rem = W, s = 0;
      while (rem > 0) {
        let l = rem <= 70 ? rem : 38 + Math.floor(r() * 28);
        if (rem - l > 0 && rem - l < 38) l = rem - 38;
        c.blocks.push({ s, l, col: TONE[Math.floor(r() * TONE.length)], tool: r() < 0.4, ang: r() < 0.5 ? (r() - 0.5) * 0.3 : 1.0 + (r() - 0.5) * 0.3,
          iron: r() < 0.2, spall: r() < 0.3 ? [r() < 0.5 ? 0 : l - 1, r() < 0.5 ? 0 : hc - 1, 3 + r() * 5] : null, ph: r() * 9 });
        s += l; rem -= l;
      }
      courses.push(c);
      for (let y = y0; y < y0 + hc; y++) courseOf[y] = k;
      y0 += hc;
    });
    const at = (x, y) => {
      const c = courses[courseOf[wrap(y, W)]], uu = wrap(x - c.off, W);
      let b = c.blocks[0];
      for (const q of c.blocks) if (uu >= q.s) b = q;
      const u = uu - b.s, v = wrap(y, W) - c.y0;
      return { b, u, v, hc: c.hc, joint: u === b.l - 1 || v === c.hc - 1 };
    };
    const stroke = (p, x, y) => {
      const q = p.u * Math.cos(p.b.ang) + p.v * Math.sin(p.b.ang);
      return Math.sin(2 * Math.PI * (q + warp(x, y) * 2) / 2.6 + p.b.ph) * (0.6 + jit(x, y));
    };
    const spalled = (p) => p.b.spall && Math.hypot(p.u - p.b.spall[0], (p.v - p.b.spall[1]) * 1.3) < p.b.spall[2];
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
      const p = at(x, y);
      let h;
      if (p.joint) h = 0.8;
      else {
        const m = Math.min(p.u, p.v, p.b.l - 2 - p.u, p.hc - 2 - p.v);
        h = 2.4 + (m === 0 ? -0.3 : 0) + grit(x, y) * 0.14;
        if (p.b.tool && m > 2) h += stroke(p, x, y) * 0.05;
        if (spalled(p)) h -= 1 + grit(x, y) * 0.5;
      }
      H.set(x, y, h);
    }
    return bake(H, (x, y) => {
      const p = at(x, y);
      if (p.joint) return [130, 122, 106];
      let c = shade(p.b.col, 1 + (lam(x + warp(x, y) * 6, y + warp(x, y) * 3) - 0.5) * 0.12 + grit(x, y) * 0.05);
      if (p.b.iron) c = mix(c, [172, 128, 80], smooth(0.15, 0.45, stain(x, y)) * 0.3);
      if (spalled(p)) c = mix(c, [184, 168, 134], 0.45);
      return mix(c, [118, 106, 88], smooth(p.hc - 9, p.hc - 1, p.v) * 0.3);
    }, 0.7, { cavity: 0.12 });
  };

  // Lentil-pattern floor plate (GOST 8568) round machines: raised lentils at 8 px pitch (12.5 cm, enlarged so they
  // read), each turned at right angles to its neighbours; dark grey mill scale, the lentil tops worn bright where boots
  // go, grit and rust packed between them.
  M.chequer = () => {
    const W = 64, r = rng(251), H = field(W, W);
    const wear = fbm(252, W, W, [32, 16], [1, 0.5]), dirt = fbm(253, W, W, [8, 4], [1, 0.6]), wave = fbm(254, W, W, [32], [1]), tone = vnoise(r, W, W, 8);
    const lent = (x, y) => {
      const i = Math.floor(x / 8), j = Math.floor(y / 8), u = x + 0.5 - i * 8 - 4, v = y + 0.5 - j * 8 - 4, s = (i + j) % 2 ? 1 : -1;
      const a = (u + s * v) / Math.SQRT2, b = (u - s * v) / Math.SQRT2;
      return Math.sqrt(Math.max(0, 1 - (a / 3.1) ** 2 - (b / 1.25) ** 2));
    };
    for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) H.set(x, y, lent(x, y) * 1.3 + wave(x, y) * 0.6);
    return bake(H, (x, y) => {
      const l = lent(x, y);
      let c = shade([76, 78, 81], 1 + (tone(x, y) - 0.5) * 0.12);
      if (l > 0.45) c = mix(c, [140, 142, 144], smooth(0.05, 0.45, wear(x, y)) * smooth(0.45, 0.9, l));
      else if (l === 0) {
        const d = smooth(0, 0.5, dirt(x, y));
        c = mix(c, d > 0.6 && tone(x, y) > 0.6 ? [104, 64, 40] : [88, 78, 66], d * 0.7);
      }
      return c;
    }, 0.9, { gloss: 0.25, cavity: 0.18 });
  };

  // Bourdon gauge face at instrument resolution (32 px over 5 units): 0..1.6 MPa on a 270 degree arc,
  // major ticks every 0.2 MPa, minor every 0.1, red working-pressure line at 1.2. The needle is rendered.
  M.gauge_dial = () => {
    const im = img(32, 32), r = rng(161), C = 16;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const d = Math.hypot(x + 0.5 - C, y + 0.5 - C);
      let c = add([232, 226, 208], (r() - 0.5) * 5);
      if (d > 14.6) c = [168, 132, 70];
      else if (d > 13.6) c = [44, 42, 40];
      put(im, x, y, c);
    }
    const tick = (k, n, r0, r1, col) => {
      const a = (225 - k * 270 / n) * Math.PI / 180;
      for (let s = r0; s <= r1; s += 0.35) put(im, C - 0.5 + s * Math.cos(a), C - 0.5 - s * Math.sin(a), col);
    };
    for (let k = 0; k <= 16; k++) tick(k, 16, k % 2 ? 12.4 : 11, 12.9, k % 2 ? [120, 116, 108] : [40, 38, 36]);
    for (let k = 12; k <= 12.01; k += 1) tick(k, 16, 9.8, 13, [196, 34, 28]);
    for (const [x, y] of [[13, 21], [14, 22], [15, 21], [16, 21], [17, 21], [18, 22], [16, 22], [13, 22], [18, 21]]) put(im, x, y, [70, 66, 60]);
    for (let x = 11; x <= 20; x++) if (r() < 0.6) put(im, x, 24, [150, 144, 132]);
    rect(im, 15, 15, 2, 2, [36, 34, 32]);
    return im;
  };
  M.brass_disc = () => {
    const im = img(16, 16), r = rng(151);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8) / 8;
      put(im, x, y, add(d > 0.86 ? [200, 164, 92] : [168, 132, 70], (r() - 0.5) * 8 - (d > 0.95 ? 30 : 0)));
    }
    return im;
  };

  // Tiled materials by key; P = tile period in model units.
  const MAT = {
    brick: { tex: 'material/brick', P: 32 }, ci: { tex: 'material/cast_iron', P: 16 }, br: { tex: 'material/brass', P: 16 },
    gm: { tex: 'material/gunmetal', P: 16 }, st: { tex: 'material/steel', P: 16 }, red: { tex: 'material/paint_red', P: 16 },
    soot: { tex: 'material/soot', P: 16 }, torn: { tex: 'material/torn', P: 32 }, bright: { tex: 'material/bright_steel', P: 16 },
    green: { tex: 'material/paint_green', P: 16 }, wood: { tex: 'material/lagging_wood', P: 16 },
    felt: { tex: 'material/pipe_lagging', P: 16 }, ashlar: { tex: 'material/ashlar', P: 32 }, chequer: { tex: 'material/chequer', P: 16 },
  };

  function paintMaterials(root) {
    const dir = path.join(root, ASSETS, 'textures/block/material');
    for (const [n, f] of Object.entries(M)) writePng(f(), path.join(dir, n + '.png'));
    return Object.keys(M).length;
  }

  // ------------------------------------------------------------------ geometry
  function cellUv(dir, f, t, P) {
    const s = 16 / P, loc = (a, b) => {
      const c = Math.floor((a + b) / 2 / P) * P;
      return [Math.min(P, Math.max(0, a - c)), Math.min(P, Math.max(0, b - c))];
    };
    const [x0, x1] = loc(f[0], t[0]), [y0, y1] = loc(f[1], t[1]), [z0, z1] = loc(f[2], t[2]);
    const m = (u0, v0, u1, v1) => [u0 * s, v0 * s, u1 * s, v1 * s];
    switch (dir) {
      case 'north': return m(P - x1, P - y1, P - x0, P - y0);
      case 'south': return m(x0, P - y1, x1, P - y0);
      case 'east': return m(P - z1, P - y1, P - z0, P - y0);
      case 'west': return m(z0, P - y1, z1, P - y0);
      case 'up': return m(x0, z0, x1, z1);
      default: return m(x0, P - z1, x1, P - z0);
    }
  }
  function splitBox(f, t, P, axes) {
    let boxes = [[f.slice(), t.slice()]];
    for (const a of axes) {
      const out = [];
      for (const [bf, bt] of boxes) {
        const cuts = [];
        for (let k = Math.floor(bf[a] / P) + 1; k * P < bt[a]; k++) if (k * P > bf[a]) cuts.push(k * P);
        let lo = bf[a];
        for (const c of cuts.concat([bt[a]])) {
          const nf = bf.slice(), nt = bt.slice();
          nf[a] = lo; nt[a] = c; out.push([nf, nt]); lo = c;
        }
      }
      boxes = out;
    }
    return boxes;
  }
  const TAN16 = Math.tan(Math.PI / 16);
  const deg = (a) => a * Math.PI / 180;
  const AX = { x: 0, y: 1, z: 2 };

  // A model: element specs over the shared MAT plus machine materials, atlases {tex, rects} by key.
  function Model(extraMat, atlases) {
    this.els = [];
    this.mat = Object.assign({}, MAT, extraMat || {});
    this.atlases = atlases || {};
  }
  // o.rot = {axis, angle, origin}; o.hide = dirs without a face; o.face = {dir: {tex, uv} | mat key};
  // o.split = axes cut on tile lines (default 'xyz' for unrotated boxes).
  Model.prototype.box = function (name, f, t, mat, o = {}) {
    const P = this.mat[mat].P, axes = o.split !== undefined ? o.split : (o.rot ? '' : 'xyz');
    const parts = splitBox(f, t, P, [...axes].map((c) => AX[c]));
    parts.forEach(([pf, pt], i) => this.els.push({
      name: parts.length > 1 ? `${name}_${i}` : name, from: pf, to: pt, mat, rot: o.rot, hide: o.hide || [], face: o.face || {},
    }));
  };
  // Atlas decal on one face; atlasRef = 'atlasName.rectKey'. The other faces in mat.
  Model.prototype.decal = function (name, f, t, mat, dir, atlasRef, o = {}) {
    const [an, key] = atlasRef.includes('.') ? atlasRef.split('.') : [Object.keys(this.atlases)[0], atlasRef];
    const a = this.atlases[an], [x, y, w, h] = a.rects[key], k = 16 / a.size;
    const face = Object.assign({}, o.face, { [dir]: { tex: a.tex, uv: [x * k, y * k, (x + w) * k, (y + h) * k] } });
    this.box(name, f, t, mat, Object.assign({}, o, { face, split: '' }));
  };
  // Full texture on one face (instrument dials and the like).
  Model.prototype.plate = function (name, f, t, mat, dir, tex, o = {}) {
    const face = Object.assign({}, o.face, { [dir]: { tex, uv: [0, 0, 16, 16] } });
    this.box(name, f, t, mat, Object.assign({}, o, { face, split: '' }));
  };
  // 16-gon prism along `axis` ('x' or 'z') from 8 boxes, outer faces only. c = centre in the two other axes
  // (for z: [x, y]; for x: [y, z]). Faces whose centre lies below o.cullY are dropped; o.ends keeps end caps.
  Model.prototype.prism = function (name, axis, c, r, a0, a1, mat, o = {}) {
    const h = r * TAN16, cull = o.cullY !== undefined ? o.cullY : -99, keep = o.ends || [];
    const out = [];
    for (const [wide, angles] of [[true, [0, 22.5, 45, -22.5, -45]], [false, [0, 22.5, -22.5]]]) {
      for (const a of angles) out.push({ wide, a });
    }
    let i = 0;
    for (const { wide, a } of out) {
      let f, t, sides, endDirs, ys;
      if (axis === 'z') {
        f = wide ? [c[0] - r, c[1] - h, a0] : [c[0] - h, c[1] - r, a0];
        t = wide ? [c[0] + r, c[1] + h, a1] : [c[0] + h, c[1] + r, a1];
        sides = wide ? ['east', 'west'] : ['up', 'down'];
        endDirs = ['north', 'south'];
        ys = wide ? [c[1] + r * Math.sin(deg(a)), c[1] - r * Math.sin(deg(a))] : [c[1] + r * Math.cos(deg(a)), c[1] - r * Math.cos(deg(a))];
      } else {
        f = wide ? [a0, c[0] - h, c[1] - r] : [a0, c[0] - r, c[1] - h];
        t = wide ? [a1, c[0] + h, c[1] + r] : [a1, c[0] + r, c[1] + h];
        sides = wide ? ['south', 'north'] : ['up', 'down'];
        endDirs = ['east', 'west'];
        ys = wide ? [c[0] - r * Math.sin(deg(a)), c[0] + r * Math.sin(deg(a))] : [c[0] + r * Math.cos(deg(a)), c[0] - r * Math.cos(deg(a))];
      }
      const hide = DIRS.filter((d) => !sides.includes(d) && !(endDirs.includes(d) && keep.includes(d)));
      if (ys[0] < cull) hide.push(sides[0]);
      if (ys[1] < cull) hide.push(sides[1]);
      if (sides.every((s) => hide.includes(s)) && !keep.length) { i++; continue; }
      const origin = axis === 'z' ? [c[0], c[1], 8] : [8, c[0], c[1]];
      this.box(`${name}_${i++}`, f, t, mat, {
        rot: a ? { axis, angle: a, origin } : undefined, split: o.split !== undefined ? o.split : axis, hide, face: o.face,
      });
    }
  };
  // 16-sided ring of tangent bars about `axis` ('x' or 'z'): outer radius r, radial thickness w, a0..a1 along axis.
  Model.prototype.ring = function (name, axis, c, r, w, a0, a1, mat) {
    const L = 2 * (r - w / 2) * TAN16 + 0.25, rm = r - w / 2;
    let i = 0;
    const put = (f, t, a) => {
      const origin = axis === 'z' ? [c[0], c[1], 8] : [8, c[0], c[1]];
      this.box(`${name}_${i++}`, f, t, mat, { rot: a ? { axis, angle: a, origin } : undefined, split: '' });
    };
    for (const s of [1, -1]) {
      for (const a of [0, 22.5, 45, -22.5, -45]) {      // bars over and under the centre
        if (axis === 'z') put([c[0] - L / 2, c[1] + s * rm - w / 2, a0], [c[0] + L / 2, c[1] + s * rm + w / 2, a1], a);
        else put([a0, c[0] + s * rm - w / 2, c[1] - L / 2], [a1, c[0] + s * rm + w / 2, c[1] + L / 2], a);
      }
      for (const a of [0, 22.5, -22.5]) {                // bars at the sides
        if (axis === 'z') put([c[0] + s * rm - w / 2, c[1] - L / 2, a0], [c[0] + s * rm + w / 2, c[1] + L / 2, a1], a);
        else put([a0, c[0] - L / 2, c[1] + s * rm - w / 2], [a1, c[0] + L / 2, c[1] + s * rm + w / 2], a);
      }
    }
  };
  // Upright 16-gon prism (chimney stacks, columns) from 8 boxes turned about y, centre c = [x, z], y0..y1 inside
  // one block. o.tex gives the sides their own texture (P = 16), each facet a different slice of it so a brick
  // bond does not repeat facet by facet; without it the sides take `mat`. o.cap puts a radial texture on the top
  // (the boxes step up by 0.01 so the overlapping tops do not fight); o.ends lists end faces kept in `mat`.
  Model.prototype.prismY = function (name, c, r, y0, y1, mat, o = {}) {
    const h = r * TAN16, w = 2 * h, k = 16 / (2 * r), ends = o.ends || [];
    const boxes = [];
    for (const a of [0, 22.5, 45, -22.5, -45]) boxes.push([true, a]);
    for (const a of [0, 22.5, -22.5]) boxes.push([false, a]);
    let facet = o.seed || 0;
    boxes.forEach(([wide, a], i) => {
      const top = y1 + (o.cap ? i * 0.01 : 0);
      const f = wide ? [c[0] - r, y0, c[1] - h] : [c[0] - h, y0, c[1] - r];
      const t = wide ? [c[0] + r, top, c[1] + h] : [c[0] + h, top, c[1] + r];
      const sides = wide ? ['east', 'west'] : ['north', 'south'];
      const face = {}, hide = [];
      for (const d of DIRS) {
        if (sides.includes(d)) {
          if (o.tex) {
            const u0 = ((facet++ * 0.6180339) % 1) * (16 - w);
            face[d] = { tex: o.tex, uv: [u0, 16 - y1, u0 + w, 16 - y0] };
          }
        } else if (d === 'up' && o.cap) {
          face.up = { tex: o.cap, uv: [(f[0] - c[0] + r) * k, (f[2] - c[1] + r) * k, (t[0] - c[0] + r) * k, (t[2] - c[1] + r) * k] };
        } else if (!ends.includes(d)) hide.push(d);
      }
      this.els.push({
        name: `${name}_${i}`, from: f, to: t, mat, hide, face,
        rot: a ? { axis: 'y', angle: a, origin: [c[0], 8, c[1]] } : undefined,
      });
    });
  };
  // Disc facing `dir` ('north' for z discs, 'east' for x discs) with a radial texture about the centre.
  Model.prototype.disc = function (name, axis, c, R, a0, a1, mat, radialTex, dir) {
    const h = R * TAN16, k = 16 / (2 * R);
    const boxes = [];
    for (const a of [0, 22.5, 45, -22.5, -45]) boxes.push([true, a]);
    for (const a of [0, 22.5, -22.5]) boxes.push([false, a]);
    boxes.forEach(([wide, a], i) => {
      let f, t, uv;
      if (axis === 'z') {
        f = wide ? [c[0] - R, c[1] - h, a0 - i * 0.01] : [c[0] - h, c[1] - R, a0 - i * 0.01];
        t = wide ? [c[0] + R, c[1] + h, a1 + i * 0.01] : [c[0] + h, c[1] + R, a1 + i * 0.01];
        uv = [(c[0] + R - t[0]) * k, (c[1] + R - t[1]) * k, (c[0] + R - f[0]) * k, (c[1] + R - f[1]) * k];
      } else {
        f = wide ? [a0 - i * 0.01, c[0] - h, c[1] - R] : [a0 - i * 0.01, c[0] - R, c[1] - h];
        t = wide ? [a1 + i * 0.01, c[0] + h, c[1] + R] : [a1 + i * 0.01, c[0] + R, c[1] + h];
        uv = [(c[1] + R - t[2]) * k, (c[0] + R - t[1]) * k, (c[1] + R - f[2]) * k, (c[0] + R - f[1]) * k];
      }
      const back = { north: 'south', south: 'north', east: 'west', west: 'east' }[dir];
      this.els.push({
        name: `${name}_${i}`, from: f, to: t, mat, hide: [back],
        rot: a ? { axis, angle: a, origin: axis === 'z' ? [c[0], c[1], 8] : [8, c[0], c[1]] } : undefined,
        face: { [dir]: { tex: radialTex, uv } },
      });
    });
  };
  // Handwheel about a vertical axis: 8 tangent bars on radius r, two spokes and a boss.
  Model.prototype.wheelY = function (name, cx, cy, cz, r, mat) {
    const w = 0.7, L = 2 * r * Math.tan(Math.PI / 8) + 0.2, y0 = cy - 0.4, y1 = cy + 0.4;
    const bx = (s) => [[cx + s * r - w / 2, y0, cz - L / 2], [cx + s * r + w / 2, y1, cz + L / 2]];
    let i = 0;
    for (const s of [1, -1]) {
      const [f, t] = bx(s);
      this.box(`${name}_rim${i++}`, f, t, mat, { split: '' });
      for (const a of [45, -45]) this.box(`${name}_rim${i++}`, f, t, mat, { rot: { axis: 'y', angle: a, origin: [cx, cy, cz] } });
      this.box(`${name}_rim${i++}`, [cx - L / 2, y0, cz + s * r - w / 2], [cx + L / 2, y1, cz + s * r + w / 2], mat, { split: '' });
    }
    this.box(`${name}_spoke0`, [cx - r, cy - 0.3, cz - 0.3], [cx + r, cy + 0.3, cz + 0.3], mat, { split: '' });
    this.box(`${name}_spoke1`, [cx - 0.3, cy - 0.3, cz - r], [cx + 0.3, cy + 0.3, cz + r], mat, { split: '' });
    this.box(`${name}_boss`, [cx - 0.7, cy - 0.5, cz - 0.7], [cx + 0.7, cy + 0.6, cz + 0.7], 'st', { split: '' });
  };
  // Shifted copy of another model's elements (whole-machine previews only).
  Model.prototype.merge = function (other, dx, dy, dz, prefix) {
    const s = (p) => [p[0] + dx, p[1] + dy, p[2] + dz];
    for (const e of other.els) {
      this.els.push(Object.assign({}, e, { name: prefix + e.name, from: s(e.from), to: s(e.to),
        rot: e.rot && Object.assign({}, e.rot, { origin: s(e.rot.origin) }) }));
    }
    return this;
  };

  // ------------------------------------------------------------------ Blockbench glue
  function realize(root, m, name) {
    newProject(Formats.java_block);
    Project.name = name;
    const texRoot = path.join(root, ASSETS, 'textures/block'), tex = {};
    const want = (n) => { if (!tex[n]) tex[n] = null; };
    for (const e of m.els) {
      want(m.mat[e.mat].tex);
      for (const v of Object.values(e.face)) want(typeof v === 'string' ? m.mat[v].tex : v.tex);
    }
    for (const n of Object.keys(tex)) {
      const t = new Texture({ name: n.split('/').pop() }).fromPath(path.join(texRoot, n + '.png')).add(false);
      t.reloadTexture(); // the PNG may have just been repainted; do not show Blockbench's cached copy
      t.id = n.replace('/', '_');
      tex[n] = t;
    }
    const first = m.particle || m.mat[m.els[0].mat].tex;
    if (tex[first]) tex[first].particle = true;
    for (const e of m.els) {
      const rot = [0, 0, 0];
      let origin = [8, 8, 8];
      if (e.rot) { rot[AX[e.rot.axis]] = e.rot.angle; origin = e.rot.origin; }
      const c = new Cube({ name: e.name, from: e.from, to: e.to, origin, rotation: rot, autouv: 0 }).init();
      for (const d of DIRS) {
        if (e.hide.includes(d)) { c.faces[d].texture = null; continue; }
        const spec = e.face[d];
        if (spec && typeof spec === 'object') {
          c.faces[d].texture = tex[spec.tex].uuid;
          c.faces[d].uv = spec.uv;
        } else {
          const mat = m.mat[spec || e.mat];
          c.faces[d].texture = tex[mat.tex].uuid;
          c.faces[d].uv = cellUv(d, e.from, e.to, mat.P);
        }
      }
    }
    Canvas.updateAll();
    return Project;
  }

  // Writes the open project as art/blockbench/<cat>/<id>.bbmodel and models/block/<javaPath>.json.
  function save(root, cat, id, javaPath) {
    const bb = path.join(root, 'art/blockbench', cat, id + '.bbmodel');
    fs.mkdirSync(path.dirname(bb), { recursive: true });
    fs.writeFileSync(bb, Codecs.project.compile());
    let j = Codecs.java_block.compile();
    if (typeof j === 'string') j = JSON.parse(j);
    delete j.format_version;
    for (const e of j.elements || []) {
      if ((e.name || '').startsWith('glow_')) e.neoforge_data = { block_light: 15, sky_light: 15 };
    }
    const jp = path.join(root, ASSETS, 'models/block', (javaPath || id) + '.json');
    fs.mkdirSync(path.dirname(jp), { recursive: true });
    fs.writeFileSync(jp, compileJSON(j));
    return (j.elements || []).length;
  }

  function writeAlias(root, id, parent) {
    const jp = path.join(root, ASSETS, 'models/block', id + '.json');
    fs.writeFileSync(jp, JSON.stringify({ parent: 'promptcritical:block/' + parent }, null, '\t') + '\n');
  }

  // Builds and saves every model of a machine in turn; textures load asynchronously, so wait between.
  async function exportAll(root, cat, builds) {
    const out = {};
    for (const [id, b] of Object.entries(builds)) {
      ModelProject.all.slice().forEach((p) => p.close(true));
      realize(root, b.model(), id);
      await new Promise((r) => setTimeout(r, 1200));
      out[id] = save(root, cat, id, b.java);
    }
    return out;
  }

  window.PCART = {
    rng, img, put, get, add, mix, rect, vnoise, grain, rivet, writePng,
    relief: { wrap, ramp, smooth, cells, LIGHT, fbm, field, blurred, bake, shade, lumps },
    MATERIALS: M, MAT, paintMaterials, Model, realize, save, writeAlias, exportAll, ASSETS,
  };
})();
