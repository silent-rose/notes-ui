'use strict';
/* Labor – ASCII-Bilder für die Räume: Abo-Sonnensystem.
   Gleiches Prinzip wie die Rose: Zeichenraster, Decode-Einstieg, weißes Einrasten, weicher Glow. */
const Art = (() => {
  const FONT = '"JetBrains Mono","Cascadia Mono",Menlo,Consolas,monospace';
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
  const ss = (a, b, v) => { const k = clamp((v - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
  const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const mix = (c1, c2, k) => [lerp(c1[0], c2[0], k), lerp(c1[1], c2[1], k), lerp(c1[2], c2[2], k)];
  const NOISE = '.:-=+*#%@<>/\\|';

  function start(cv, K) {
    const W = K.W, H = K.H, N = W * H;
    const ctx = cv.getContext('2d'), off = document.createElement('canvas'), o = off.getContext('2d'), sm = document.createElement('canvas'), s2 = sm.getContext('2d');
    const lk = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = i % W, y = (i / W) | 0; lk[i] = (K.lockBase || 0.25) + Math.hypot((x - W / 2) / W, (y - H / 2) / H * 0.9) * (K.lockSpread || 1.5) + hash(i + 31) * 0.2; }
    let Wp, Hp, cw, lh, fs, x0, y0, dpr;
    function resize() {
      const r = cv.getBoundingClientRect(); Wp = r.width || 300; Hp = r.height || 200; dpr = Math.min(2, devicePixelRatio || 1);
      for (const c of [cv, off]) { c.width = Math.round(Wp * dpr); c.height = Math.round(Hp * dpr); }
      o.setTransform(dpr, 0, 0, dpr, 0, 0); sm.width = Math.max(1, Math.round(Wp / 5)); sm.height = Math.max(1, Math.round(Hp / 5));
      o.font = '100px ' + FONT; const ratio = o.measureText('M').width / 100;
      cw = Math.min(Wp / (W + 1), Hp / (H * 2.05 + 0.5)); lh = cw * 2.05; fs = cw / ratio; x0 = (Wp - W * cw) / 2; y0 = (Hp - H * lh) / 2 + lh * 0.5;
    }
    let t0 = performance.now(), raf = 0, alive = true;
    function draw(now) {
      const t = (now - t0) / 1000;
      o.clearRect(0, 0, Wp, Hp); o.textBaseline = 'middle'; o.font = '700 ' + fs.toFixed(2) + 'px ' + FONT;
      K.pre && K.pre(t);
      for (let i = 0; i < N; i++) {
        const x = i % W, y = (i / W) | 0;
        const X = (x - W / 2 + 0.5) / (W / 2), Y = (y - H / 2 + 0.5) * 2.05 / (W / 2);
        const c = K.cell(X, Y, t, x, y, i); if (!c) continue;
        let [v, col, ch] = c; let R = col[0], G = col[1], B = col[2], a = 0.25 + 0.75 * Math.min(1, v);
        if (t < lk[i]) { const pre = t - (lk[i] - 0.7); if (pre < 0) continue; const k = ss(0, 0.7, pre); ch = NOISE[(Math.random() * NOISE.length) | 0]; R = lerp(35, 170, k); G = lerp(0, 18, k); B = lerp(18, 85, k); a *= 0.2 + 0.5 * k; }
        else { const fl = (1 - ss(0, 0.45, t - lk[i])) * 0.9; R += (255 - R) * fl; G += (240 - G) * fl; B += (248 - B) * fl; }
        o.fillStyle = 'rgba(' + (R | 0) + ',' + (G | 0) + ',' + (B | 0) + ',' + a.toFixed(2) + ')';
        o.fillText(ch, x0 + x * cw, y0 + y * lh);
      }
      const fade = ss(0, 0.8, t);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, cv.width, cv.height);
      s2.clearRect(0, 0, sm.width, sm.height); s2.drawImage(off, 0, 0, sm.width, sm.height);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 * fade; ctx.drawImage(sm, 0, 0, cv.width, cv.height);
      ctx.globalAlpha = 0.3 * fade; ctx.drawImage(sm, -6 * dpr, -6 * dpr, cv.width + 12 * dpr, cv.height + 12 * dpr);
      ctx.globalAlpha = fade; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(off, 0, 0); ctx.globalAlpha = 1;
      if (alive) raf = requestAnimationFrame(draw);
    }
    const onVis = () => { if (document.hidden) cancelAnimationFrame(raf); else if (alive) raf = requestAnimationFrame(draw); };
    document.addEventListener('visibilitychange', onVis); addEventListener('resize', resize);
    resize(); raf = requestAnimationFrame(draw);
    return {
      K, now: () => (performance.now() - t0) / 1000,
      replay() { t0 = performance.now(); K.reset && K.reset(); },
      stop() { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVis); }
    };
  }

  /* ---------- Abo-Sonnensystem: echtes 3D mit Texturen, Licht, Atmosphäre, Ring, Korona ---------- */
  const RAMP = ' .,:;-=+*#%@';
  const FINE = " .,:-=+*o0#%@";
  const h3 = (i, j, k) => { const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  function vn(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    const l = (a, b, k) => a + (b - a) * k;
    return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), u), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), u), v),
      l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), u), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), u), v), w);
  }
  const fbm = (x, y, z) => vn(x, y, z) * 0.55 + vn(x * 2.03, y * 2.03, z * 2.03) * 0.3 + vn(x * 4.1, y * 4.1, z * 4.1) * 0.15;
  function orbit(abos) {
    const K = { W: 150, H: 52, lockBase: 0.12, lockSpread: 0.7, abos: abos || [] };
    const W = K.W, H = K.H, N = W * H;
    const Z = new Float32Array(N), V = new Float32Array(N), CR = new Float32Array(N * 3), CH = new Array(N);
    const D = 3.0, SC = 0.7;
    let ca = 1, sa = 0, ci = 1, si = 0;
    const rot = (x, y, z) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca; return [x1, y * ci - z1 * si, y * si + z1 * ci]; };
    const unrot = (x, y, z) => { const y1 = y * ci + z * si, z1 = -y * si + z * ci; return [x * ca - z1 * sa, y1, x * sa + z1 * ca]; };
    const proj = (x, y, z) => { const [x1, y1, z1] = rot(x, y, z), per = D / (D + z1); return [x1 * per * SC, y1 * per * SC, z1, per]; };
    const gX = X => Math.round(X * (W / 2) + W / 2 - 0.5), gY = Y => Math.round(Y * (W / 2) / 2.05 + H / 2 - 0.5);
    const cX = gx => (gx - W / 2 + 0.5) / (W / 2), cY = gy => (gy - H / 2 + 0.5) * 2.05 / (W / 2);
    const put = (gx, gy, z, v, r, g, b, ch) => { if (gx < 0 || gy < 0 || gx >= W || gy >= H) return; const i = gy * W + gx; if (z >= Z[i]) return; Z[i] = z; V[i] = v; CR[i * 3] = r; CR[i * 3 + 1] = g; CR[i * 3 + 2] = b; CH[i] = ch; };
    const chOf = e => FINE[clamp(Math.round(e * (FINE.length - 1)), 1, FINE.length - 1)];
    function sphere(cx, cy, cz, r, fn) {
      const [X, Y, z0, per] = proj(cx, cy, cz), pr = r * per * SC; if (pr <= 0) return;
      const x0 = gX(X - pr) - 1, x1 = gX(X + pr) + 1, y0 = gY(Y - pr) - 1, y1 = gY(Y + pr) + 1;
      for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) {
        const dx = (cX(gx) - X) / pr, dy = (cY(gy) - Y) / pr, q = dx * dx + dy * dy; if (q > 1) continue;
        const nz = -Math.sqrt(1 - q); fn(gx, gy, z0 + nz * r, dx, dy, nz, q);
      }
      return [X, Y, z0, pr];
    }
    // Sterne auf einer fernen Kugel: bewegen sich mit der Kamera (Parallaxe)
    const STARS = Array.from({ length: 170 }, (_, k) => { const u = h3(k, 1, 2) * 2 - 1, a = h3(k, 3, 4) * Math.PI * 2, s = Math.sqrt(1 - u * u); return [Math.cos(a) * s * 7, u * 7, Math.sin(a) * s * 7, h3(k, 5, 6)]; });
    const n = () => Math.min(6, K.abos.length), R = j => 0.5 + j * (0.62 / Math.max(1, n() - 1));
    const TYPE = ['gas', 'fels', 'eis', 'gas', 'fels', 'lava'];
    K.pre = t => {
      Z.fill(1e9); CH.fill(undefined);
      const az = 0.35 + t * 0.03, inc = 0.6 + 0.05 * Math.sin(t * 0.17);
      ca = Math.cos(az); sa = Math.sin(az); ci = Math.cos(inc); si = Math.sin(inc);
      const nn = n();
      // Sternschnuppe alle ~7 s
      const sp = (t % 7.3) / 0.9, sk = Math.floor(t / 7.3);
      // ---- Sonne
      const ign = ss(0, 0.9, t), flash = Math.exp(-Math.pow((t - 0.9) / 0.25, 2)), sr = 0.17 * ign * (1 + 0.3 * flash);
      const sunSpin = t * 0.08;
      const sun = sr > 0.01 ? sphere(0, 0, 0, sr, (gx, gy, z, dx, dy, nz, q) => {
        let [ox, oy, oz] = unrot(dx, dy, nz); const c = Math.cos(sunSpin), s2 = Math.sin(sunSpin); [ox, oz] = [ox * c - oz * s2, ox * s2 + oz * c];
        const f = fbm(ox * 3.2 + 9, oy * 3.2 + t * 0.12, oz * 3.2), g = vn(ox * 9, oy * 9 + t * 0.4, oz * 9);
        const limb = 0.45 + 0.55 * Math.pow(-nz, 0.6), e = clamp(limb * (0.62 + 0.55 * f + 0.15 * g) + flash * 0.6, 0, 1);
        const col = e < 0.45 ? mix([110, 14, 46], [214, 60, 110], e / 0.45) : e < 0.8 ? mix([214, 60, 110], [255, 170, 90], (e - 0.45) / 0.35) : mix([255, 170, 90], [255, 244, 214], (e - 0.8) / 0.2);
        put(gx, gy, z, 0.7 + e * 0.4, col[0], col[1], col[2], q < 0.006 ? '€' : chOf(0.35 + e * 0.65));
      }) : null;
      // ---- Bahnen
      for (let j = 0; j < nn; j++) {
        const draw = ss(0.4 + j * 0.1, 1.6 + j * 0.1, t), cnt = Math.round(120 * R(j));
        for (let k = 0; k < cnt; k++) { const u = k / cnt; if (u > draw) break; const th = u * Math.PI * 2;
          const [X, Y, z] = proj(Math.cos(th) * R(j), 0, Math.sin(th) * R(j)), dep = clamp(0.5 - z * 0.5, 0, 1);
          const wv = 0.5 + 0.5 * Math.sin(th * 7 - t * 0.9 + j * 2);
          put(gX(X), gY(Y), z + 0.002, (0.1 + 0.22 * dep) * (0.55 + 0.45 * wv), 120 + 90 * dep, 50 + 70 * dep, 80 + 30 * dep, wv > 0.85 ? ':' : '.'); }
      }
      // ---- Planeten
      let due = 1e9, mx = 0; K.abos.forEach(a => { due = Math.min(due, a.days); mx = Math.max(mx, a.monthly); });
      K.abos.slice(0, 6).forEach((a, j) => {
        const fly = ss(1.0 + j * 0.14, 2.7 + j * 0.14, t), Rj = R(j) * (1 + 1.6 * (1 - fly));
        const th = (a.seed || j * 1.7) + t * 0.22 / Math.pow(R(j), 1.5) + (1 - fly) * 2.5;
        const px = Math.cos(th) * Rj, pz = Math.sin(th) * Rj, r = (0.11 + Math.min(1, a.monthly / 30) * 0.06) * (0.3 + 0.7 * fly);
        const base = a.rgb, dark = mix(base, [10, 4, 16], 0.62), light = mix(base, [255, 250, 245], 0.45), typ = TYPE[j % TYPE.length];
        // Lichtrichtung (zur Sonne) in Kamerasicht
        const [lx, ly, lz] = rot(-px, 0, -pz), ll = Math.hypot(lx, ly, lz); const Lx = lx / ll, Ly = ly / ll, Lz = lz / ll;
        // Schweif entlang der Bahn
        for (let k = 1; k < 46; k++) { const tt = th - k * 0.011 / Math.sqrt(R(j)), [X, Y, z] = proj(Math.cos(tt) * Rj, 0, Math.sin(tt) * Rj), f = Math.pow(1 - k / 46, 2) * fly;
          put(gX(X), gY(Y), z + 0.001, 0.15 + f * 0.6, base[0], base[1], base[2], f > 0.5 ? '+' : f > 0.25 ? ':' : '.'); }
        const spin = t * (0.35 + j * 0.07), tilt = 0.4 + j * 0.15, ct = Math.cos(tilt), st = Math.sin(tilt), cs = Math.cos(spin), sn2 = Math.sin(spin);
        const ring = a.days === due, big = a.monthly === mx;
        const pc = sphere(px, 0, pz, r, (gx, gy, z, dx, dy, nz) => {
          const ndl = dx * Lx + dy * Ly + nz * Lz, fill = Math.max(0, dx * -0.45 + dy * -0.5 + nz * -0.74), diff = Math.max(ss(-0.15, 0.7, ndl), fill * 0.5);
          let [ox, oy, oz] = unrot(dx, dy, nz); [oy, oz] = [oy * ct - oz * st, oy * st + oz * ct]; [ox, oz] = [ox * cs - oz * sn2, ox * sn2 + oz * cs];
          const lat = oy; let col, spec = 0;
          if (typ === 'gas') { const w = fbm(ox * 2 + j, oy * 2, oz * 2 + t * 0.03), band = Math.sin(lat * 13 + w * 4.5);
            col = mix(dark, light, 0.5 + 0.5 * band); const storm = Math.hypot(ox - 0.55, (oy - 0.3) * 1.6, oz) ; if (storm < 0.28) col = mix(col, [255, 236, 220], (1 - storm / 0.28) * 0.7); }
          else if (typ === 'fels') { const hgt = fbm(ox * 2.4 + j * 3, oy * 2.4, oz * 2.4), land = hgt > 0.53;
            col = land ? mix(base, light, clamp((hgt - 0.53) * 4, 0, 1)) : mix([18, 10, 40], dark, 0.55); if (!land) spec = 1;
            const cl = fbm(ox * 3.1 + t * 0.06, oy * 3.1, oz * 3.1 + 5); if (cl > 0.6) col = mix(col, [250, 246, 250], clamp((cl - 0.6) * 4, 0, 0.9));
            if (Math.abs(lat) > 0.82) col = mix(col, [245, 245, 255], 0.85); }
          else if (typ === 'eis') { const c2 = fbm(ox * 4 + j, oy * 4, oz * 4); col = mix(light, [240, 246, 255], c2); if (Math.abs(vn(ox * 14, oy * 14, oz * 14) - 0.5) < 0.04) col = mix(col, dark, 0.6); spec = 0.6; }
          else { const c2 = fbm(ox * 3 + t * 0.05, oy * 3, oz * 3); col = c2 > 0.58 ? mix([255, 120, 40], [255, 230, 150], (c2 - 0.58) * 3) : mix([30, 8, 12], dark, 0.6); }
          // Spiegelung, Atmosphärenrand, Nachtseite
          const rz = 2 * ndl * nz - Lz, sp2 = spec * Math.pow(Math.max(0, -rz), 22) * (ndl > 0 ? 1 : 0);
          const rim = Math.pow(1 + nz, 2.4) * (0.35 + 0.65 * ss(-0.4, 0.4, ndl));
          let e = 0.1 + diff * 0.9;
          let c = mix([0, 0, 0], col, e); c = mix(c, light, rim * 0.8); c = mix(c, [255, 255, 255], sp2);
          if (typ === 'lava' && diff < 0.3) { const glowL = clamp((col[0] - 200) / 55, 0, 1) * (0.3 - diff) * 3; c = mix(c, [255, 110, 40], glowL); e = Math.max(e, glowL * 0.6); }
          e = clamp(e + rim * 0.6 + sp2, 0, 1);
          put(gx, gy, z, 0.45 + e * 0.8, c[0], c[1], c[2], chOf(0.14 + e * 0.86));
        });
        // Ring (nächste Abbuchung): Bänder, Lücke, Schatten des Planeten
        if (ring && fly > 0.5) {
          const rt = 0.45, crt = Math.cos(rt), srt = Math.sin(rt), puls = 0.5 + 0.5 * Math.sin(t * 2.4);
          for (let ir = 0; ir < 12; ir++) { const rr = r * (1.4 + ir * 0.045); const band = 0.55 + 0.45 * Math.sin(ir * 1.7) * Math.sin(ir * 0.6 + 1); if (ir === 5) continue;
            const cnt = Math.round(rr * 700);
            for (let k = 0; k < cnt; k++) { const u = k / cnt * Math.PI * 2; let x = Math.cos(u) * rr, y = 0, z = Math.sin(u) * rr; [y, z] = [y * crt - z * srt, y * srt + z * crt];
              const wx = px + x, wy = y, wz = pz + z;
              const tsx = -wx, tsy = -wy, tsz = -wz, tl = Math.hypot(tsx, tsy, tsz), wvx = px - wx, wvy = -wy, wvz = pz - wz, prj = (wvx * tsx + wvy * tsy + wvz * tsz) / tl;
              const shadow = prj > 0 && (wvx * wvx + wvy * wvy + wvz * wvz - prj * prj) < r * r;
              const [X, Y, zz] = proj(wx, wy, wz), e = band * (shadow ? 0.18 : 0.75 + 0.25 * puls);
              put(gX(X), gY(Y), zz, 0.25 + e * 0.5, ...mix(mix(base, [255, 236, 200], 0.55), [40, 20, 30], shadow ? 0.7 : 0), e > 0.6 ? '=' : e > 0.35 ? '-' : '.'); } }
        }
        // Mond beim teuersten Abo
        if (big && fly > 0.6) { const mu = t * 0.9 + j, mr = r * 2.6, mxp = px + Math.cos(mu) * mr, mzp = pz + Math.sin(mu) * mr, myp = Math.sin(mu * 0.7) * mr * 0.25;
          const [mlx, mly, mlz] = rot(-mxp, -myp, -mzp), ml = Math.hypot(mlx, mly, mlz);
          sphere(mxp, myp, mzp, r * 0.27, (gx, gy, z, dx, dy, nz) => { const d2 = Math.max(ss(-0.1, 0.7, (dx * mlx + dy * mly + nz * mlz) / ml), Math.max(0, -nz) * 0.4), cr = vn(dx * 6 + 3, dy * 6, nz * 6); const e = 0.05 + d2 * (0.7 + 0.3 * cr);
            put(gx, gy, z, 0.3 + e * 0.7, 120 + 120 * e, 110 + 110 * e, 120 + 115 * e, chOf(0.1 + e * 0.8)); }); }
        // Beschriftung
        if (fly > 0.97 && pc) { const [X, Y, zz, pr] = pc, lab = ring ? a.name + ' · ' + (a.days === 0 ? 'heute' : a.days === 1 ? 'morgen' : a.days + ' T') : String(a.name || '?')[0].toUpperCase();
          const gx0 = gX(X + pr * (ring ? 2.1 : 1.15) + 0.01), gy0 = gY(Y - pr * (ring ? 0.2 : 0.7));
          for (let k = 0; k < lab.length; k++) put(gx0 + k, gy0, -50, ring ? 0.95 : 0.6, ...(ring ? [255, 214, 140] : base), lab[k]); }
      });
      // ---- Korona, Strahlen und Protuberanzen (nur in freie Zellen)
      if (sun) { const [X, Y, , pr] = sun, ext = pr * 2.2;
        for (let gy = gY(Y - ext); gy <= gY(Y + ext); gy++) for (let gx = gX(X - ext); gx <= gX(X + ext); gx++) {
          const dx = (cX(gx) - X) / pr, dy = (cY(gy) - Y) / pr, rr = Math.hypot(dx, dy); if (rr <= 1 || rr > 2.2) continue;
          const an = Math.atan2(dy, dx), d = rr - 1, f = fbm(Math.cos(an) * 2 + 4, Math.sin(an) * 2, t * 0.25 + d * 0.8);
          const rays = Math.pow(Math.abs(Math.sin(an * 5 + f * 3 + t * 0.07)), 10) * (1 - d / 1.6);
          const prom = Math.max(0, 1 - Math.abs(d - 0.18 - 0.25 * vn(an * 3, t * 0.3, 1)) * 9) * Math.pow(Math.max(0, Math.sin(an * 3 + t * 0.15)), 6);
          const I = Math.pow(Math.max(0, 1 - d / 1.2), 2.4) * (0.3 + 0.8 * f) + rays * 0.45 + prom * 0.9;
          if (I < 0.1) continue; const col = prom > 0.3 ? [255, 90, 110] : mix([170, 40, 90], [255, 200, 130], clamp(I, 0, 1));
          put(gx, gy, 900, 0.2 + I * 0.7, col[0], col[1], col[2], chOf(0.05 + Math.min(1, I) * 0.6)); } }
      // ---- Sterne (Parallaxe) und Sternschnuppe
      for (const [x, y, z, hh] of STARS) { const [X, Y, zz] = proj(x, y, z); if (zz < -2) continue; const tw = 0.5 + 0.5 * Math.sin(t * (0.8 + hh * 3) + hh * 50);
        put(gX(X), gY(Y), 990, (0.1 + 0.35 * tw) * (0.4 + hh * 0.6), 190, 170, 220, hh > 0.93 && tw > 0.7 ? '+' : hh > 0.6 ? '.' : '`'); }
      if (sp < 1 && t > 3) { const sx = -0.9 + h3(sk, 7, 1) * 0.8, sy = -0.55 + h3(sk, 8, 1) * 0.3;
        for (let k = 0; k < 16; k++) { const u = sp - k * 0.018; if (u < 0) break; const X = sx + u * 1.3, Y = sy + u * 0.45, f = 1 - k / 16;
          put(gX(X), gY(Y), 980, 0.3 + f * 0.7, 255, 230 + 25 * f, 240, k === 0 ? '*' : f > 0.5 ? '-' : '.'); } }
    };
    K.cell = (X, Y, t, x, y, i) => { const ch = CH[i]; if (ch === undefined) return null; return [V[i], [CR[i * 3], CR[i * 3 + 1], CR[i * 3 + 2]], ch]; };
    return K;
  }

  /* ---------- Routine: Apothekenflasche mit LABOR-Etikett, dreht sich langsam (Etikett läuft in 3D mit) ---------- */
  function bottle() {
    const K = { W: 84, H: 38, lockBase: 0.15, lockSpread: 1.3, pulse: -9 };
    const RB = 17.5, RC = 13.8, CX = K.W / 2, BR = '.,:;-=+*o#%@&8B';
    const prof = y => {
      if (y < 0.9) return [RC * Math.sqrt(Math.max(0, 1 - Math.pow((0.9 - y) / 0.9, 2))) * 0.97 + 0.01, 1];
      if (y < 9.0) return [RC, 2];
      if (y < 10.0) return [RC - 1.6, 3];
      if (y < 11.6) return [lerp(RC - 1.6, RB, ss(10.0, 11.6, y)), 4];
      if (y < 34.6) return [RB, 4];
      if (y < 35.6) return [RB * Math.sqrt(Math.max(0, 1 - Math.pow((y - 34.6) / 1.0, 2))) + 0.01, 4];
      return [0, 0];
    };
    const CIRC = Math.round(2 * Math.PI * RB), pad = t => { const n = Math.floor((CIRC - t.length) / 2); return (' '.repeat(n) + t + ' '.repeat(CIRC)).slice(0, CIRC); };
    const TXT = [[17.3, pad('L A B O R'), 1], [21.6, pad('R O U T I N E'), 0.92], [23.5, pad('jeden Tag'), 0.75], [29.3, pad('früh  ·  abends'), 0.7]];
    let rot = 0, tt = 0;
    K.pre = t => { rot = t * 0.55; tt = t; };
    K.ping = () => { K.pulse = tt; };
    K.cell = (X, Y, t, c, r) => {
      const yb = r - 0.5, [R0, part] = prof(yb);
      if (!R0) { const sx = (c - CX + 0.5) / (RB * 1.25), sy = (r - 36.4) / 1.0, d = sx * sx + sy * sy; if (d < 1 && t > 1.2) return [0.12 * (1 - d) * ss(1.2, 2, t), [70, 95, 150], d < 0.4 ? ':' : '.']; return null; }
      const ux = (c - CX + 0.5) / R0; if (Math.abs(ux) > 1) return null;
      const nz = Math.sqrt(1 - ux * ux), dif = Math.max(0, ux * -0.55 + nz * 0.83), th = Math.asin(ux) + rot;
      const broad = Math.exp(-Math.pow((ux + 0.42) / 0.16, 2)), sharp = Math.exp(-Math.pow((ux + 0.66) / 0.05, 2)), rimR = Math.exp(-Math.pow((ux - 0.9) / 0.08, 2));
      let R, G, B, v, ch = null;
      if (part === 1) { v = 0.55 + 0.35 * dif; R = 238 * v + 14; G = 240 * v + 14; B = 246 * v + 16; }
      else if (part === 2) { const rib = Math.cos(th * 46); v = 0.26 + 0.5 * dif + 0.35 * broad + 0.5 * sharp + 0.07 * rib; R = 228 * v + 16 + 60 * rimR; G = 231 * v + 16 + 80 * rimR; B = 240 * v + 20 + 120 * rimR; if (yb > 1.2 && yb < 8.6) ch = rib > 0.55 ? '|' : rib < -0.55 ? ':' : null; }
      else if (part === 3) { v = 0.08 + 0.2 * dif; R = 110 * v + 10; G = 115 * v + 10; B = 135 * v + 14; }
      else {
        v = 0.3 + 0.55 * dif + 0.4 * broad + 0.6 * sharp; R = 230 * v + 16 + 50 * rimR; G = 234 * v + 16 + 75 * rimR; B = 243 * v + 20 + 120 * rimR;
        if (yb > 14.6 && yb < 31.4) {
          const k = (yb - 14.6) / 16.8, wrap = 0.5 + 0.5 * nz, lt = (0.38 + 0.62 * dif) * wrap;
          R = lerp(18, 36, k) * lt * 1.7 + 90 * broad + 160 * sharp; G = lerp(44, 110, k) * lt * 1.7 + 100 * broad + 170 * sharp; B = lerp(120, 205, k) * lt * 1.5 + 110 * broad + 180 * sharp;
          v = 0.22 + 0.45 * dif * wrap + 0.3 * broad;
          const u = ((th / (2 * Math.PI)) % 1 + 1) % 1, lc = Math.floor(u * CIRC) % CIRC;
          if (yb < 15.2 || yb > 30.8) { R = G = B = 185 * wrap; B += 15; ch = '-'; v = 0.6; }
          if (Math.round(yb - 26.4) === 0) { R = 70 * wrap + 40; G = 150 * wrap + 30; B = 235 * wrap; ch = '~'; v = 0.6; }
          if (Math.round(yb - 19.3) === 0 && Math.abs(lc - CIRC / 2) < 9) { ch = '-'; R = G = B = 215 * wrap; v = 0.7; }
          for (const [ty, str, br] of TXT) if (Math.round(yb - ty) === 0) { const q = str[lc]; if (q !== ' ') { ch = q; v = 0.95; const w = (180 + 75 * dif) * br * wrap + 30; R = w; G = w; B = w + 12; } }
        }
      }
      // nach dem Abhaken: heller Ring läuft einmal von unten nach oben
      const pu = t - K.pulse; if (pu > 0 && pu < 1.2) { const d = (36 - yb) / 36 - pu / 1.0, s = Math.exp(-d * d / 0.006) * (1 - pu / 1.2); R += (255 - R) * s; G += (255 - G) * s; B += (255 - B) * s; v += s; }
      v = clamp(v, 0, 1); if (v < 0.05 && !ch) return null;
      if (!ch) ch = BR[clamp(Math.round(Math.pow(v, 0.85) * (BR.length - 1) + (hash(r * 97 + c) - 0.5) * 1.2), 0, BR.length - 1)];
      return [v, [Math.min(255, R), Math.min(255, G), Math.min(255, B)], ch];
    };
    return K;
  }

  return { start, orbit, bottle };
})();
