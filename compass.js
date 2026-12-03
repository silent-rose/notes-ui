'use strict';
/* Qibla-Kompass, 3D aus Zeichen: eine geneigte Kompassscheibe mit Metallrand, eingravierten Strichen,
   einer facettierten Rosen-Nadel und der Kaaba als kleinem Würfel in der Mitte.
   Die Scheibe dreht sich mit dem Handy. Liegt die Richtung an (±4°), wird alles golden.
   Einstieg wie die Rose: dunkles Flackern, dann rastet eine weiße Welle von innen nach außen ein. */
function startCompass(cv, qiblaDeg, onState) {
  const ctx = cv.getContext('2d'), FONT = '"JetBrains Mono","Cascadia Mono",Menlo,Consolas,monospace';
  const off = document.createElement('canvas'), o = off.getContext('2d'), sm = document.createElement('canvas'), s2 = sm.getContext('2d');
  let W = 0, H = 0, dpr = 1, cw = 6, lh = 12, fs = 10, cols = 0, rows = 0, R = 100, cx = 0, cy = 0;
  let heading = null, shown = 0, raf = 0, alive = true, found = false, t0 = performance.now(), intro0 = null, goldK = 0;
  const cl = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { const u = cl((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const ease = u => 1 - Math.pow(1 - cl(u, 0, 1), 3), lerp = (a, b, k) => a + (b - a) * k;
  const hsh = i => { const v = Math.sin(i * 91.7 + 7.3) * 43758.5; return v - Math.floor(v); };
  const norm = a => ((a % 360) + 360) % 360, diff = (a, b) => { const d = norm(a - b); return d > 180 ? d - 360 : d; };
  const RAMP = (() => { const SET = ".'`,:;-~^\"+=*!/\\|()[]{}<>?ilrcxzvsunoeaj1tf7#%&$@8BMWQRNHgdbpqkw0";
    const c = document.createElement('canvas'), S = 40; c.width = c.height = S; const x = c.getContext('2d', { willReadFrequently: true });
    x.font = '30px ' + FONT; x.textAlign = 'center'; x.textBaseline = 'middle'; const a = [];
    for (const ch of SET) { x.clearRect(0, 0, S, S); x.fillStyle = '#fff'; x.fillText(ch, S / 2, S / 2); const d = x.getImageData(0, 0, S, S).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; a.push([ch, s]); }
    a.sort((p, q) => p[1] - q[1]); return a.map(p => p[0]); })();
  const NR = RAMP.length, CLEAN = '.:-=+*#%@', NC = CLEAN.length;
  function resize() {
    const r = cv.getBoundingClientRect(); W = r.width; H = r.height; dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [cv, off]) { c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr)); }
    sm.width = Math.max(1, Math.round(W / 4)); sm.height = Math.max(1, Math.round(H / 4));
    cw = cl(W / 74, 4.2, 6.5); lh = cw * 1.95; cols = Math.ceil(W / cw); rows = Math.ceil(H / lh);
    o.font = '100px ' + FONT; fs = cw / (o.measureText('M').width / 100);
    R = Math.min(W * 0.45, H * 0.86 / (2 * Math.cos(0.92) + 0.2)); cx = W / 2; cy = H * 0.47;
  }
  function onOri(e) {
    let hd = null;
    if (typeof e.webkitCompassHeading === 'number') hd = e.webkitCompassHeading;
    else if (e.absolute && typeof e.alpha === 'number') hd = norm(360 - e.alpha);
    if (hd == null) return;
    const sc = screen.orientation ? screen.orientation.angle || 0 : (window.orientation || 0);
    heading = norm(hd + sc);
  }
  async function enable() {
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const p = await DeviceOrientationEvent.requestPermission(); if (p !== 'granted') return false;
      }
      addEventListener('deviceorientation', onOri, true); addEventListener('deviceorientationabsolute', onOri, true);
      return true;
    } catch (_) { return false; }
  }
  const put = (ch, x, y, R_, G_, B_, a) => { o.fillStyle = 'rgba(' + (R_ | 0) + ',' + (G_ | 0) + ',' + (B_ | 0) + ',' + a.toFixed(2) + ')'; o.fillText(ch, x, y); };
  // Strich passend zur Richtung auf dem Bildschirm
  const lineCh = (dx, dy) => { let a = Math.atan2(dy, dx); if (a < 0) a += Math.PI; const k = Math.round(a / (Math.PI / 4)) % 4; return ['-', '\\', '|', '/'][k]; };
  // Text flach auf die geneigte Scheibe legen (affine Abbildung der Ebene)
  function flatText(str, dx, dy, ang, size, col, alpha, ct, glow) {
    const r = [Math.cos(ang), -Math.sin(ang)], u = [Math.sin(ang), Math.cos(ang)], px = cx + dx * R, py = cy - dy * ct * R;
    o.save(); o.setTransform(dpr * r[0], dpr * (-r[1] * ct), dpr * (-u[0]), dpr * (u[1] * ct), dpr * px, dpr * py);
    o.font = '700 ' + size.toFixed(1) + 'px ' + FONT; o.textAlign = 'center'; o.textBaseline = 'middle';
    o.globalAlpha = alpha; o.fillStyle = col; if (glow) { o.shadowColor = glow; o.shadowBlur = size * 0.8; }
    o.fillText(str, 0, 0); o.restore();
  }
  function draw(now) {
    if (!alive) return;
    raf = requestAnimationFrame(draw);
    const t = (now - t0) / 1000;
    o.setTransform(dpr, 0, 0, dpr, 0, 0); o.clearRect(0, 0, W, H);
    if (intro0 == null) { ctx.clearRect(0, 0, cv.width, cv.height); return; }
    const it = (now - intro0) / 1000;
    o.textAlign = 'center'; o.textBaseline = 'middle'; o.font = 'bold ' + fs.toFixed(2) + 'px ' + FONT;
    const tilt = 0.92 + 0.035 * Math.sin(t * 0.7), ct = Math.cos(tilt), st = Math.sin(tilt);
    const live = heading != null;
    if (live) shown += diff(heading, shown) * 0.15;
    const spin = (1 - ease((it - 0.3) / 2.2)) * 220;
    const rot = (live ? -shown : 0) + spin;                     // Drehung der Skala (Grad)
    const rel = live ? diff(qiblaDeg, shown) : qiblaDeg;        // Nadel relativ zu „oben“
    const isFound = live && Math.abs(rel) < 4 && it > 2.6;
    if (isFound !== found) { found = isFound; onState && onState(found); }
    goldK += ((found ? 1 : 0) - goldK) * 0.08;
    const na = rel * Math.PI / 180, sN = Math.sin(na), cN = Math.cos(na), grow = ss(1.5, 2.4, it);
    const LX = -0.5, LY = 0.55, LZ = 0.67;                       // Licht von links oben vorne
    const sweep = ((t * 0.18) % 1) * 2 * Math.PI;               // wandernder Glanz auf dem Rand
    const ka = 0.115, kh = 0.19;                                 // Kaaba: halbe Breite, Höhe
    const hc = [lerp(226, 255, goldK), lerp(70, 196, goldK), lerp(140, 90, goldK)];
    for (let r = 0; r < rows; r++) {
      const py = (r + 0.5) * lh, Yu = -(py - cy) / R;
      for (let c = 0; c < cols; c++) {
        const px = (c + 0.5) * cw, X = (px - cx) / R;
        let tone = -1, cR = 0, cG = 0, cB = 0, ch = null, kind = 0;
        // Kaaba: Deckfläche, dann Vorderseite
        const yTop = (Yu - kh * st) / ct;
        if (Math.abs(X) < ka && Math.abs(yTop) < ka) { tone = 0.42 + 0.08 * Math.sin(X * 40); cR = cG = cB = 120; kind = 3; }
        else if (Math.abs(X) < ka && Yu >= -ka * ct && Yu <= -ka * ct + kh * st) {
          const z = (Yu + ka * ct) / st / kh; kind = 3;
          if (z > 0.62 && z < 0.8) { const g = 0.55 + 0.45 * goldK; tone = 0.75; cR = 255 * g; cG = 196 * g; cB = 90 * g; ch = '='; }
          else { tone = 0.26; cR = cG = cB = 95; }
          if (Math.abs(X) > ka * 0.8) { tone = 0.5; cR = cG = cB = 170; ch = '|'; }
        }
        if (tone < 0) {
          const y = Yu / ct, rr = Math.hypot(X, y);
          if (rr <= 1) {
            // Nadel (über allem auf der Scheibe)
            const u = X * sN + y * cN, v = X * cN - y * sN, L = 0.74 * grow, Lt = 0.38 * grow, wm = 0.135;
            const w = u >= 0 ? wm * (1 - u / Math.max(0.001, L)) : wm * (1 + u / Math.max(0.001, Lt));
            if (grow > 0 && w > 0 && Math.abs(v) < w && rr > 0.02) {
              const side = v > 0 ? 1 : -1, nx = cN * side * 0.75, ny = -sN * side * 0.75, nz = 0.66;
              const lit = cl(0.25 + 0.95 * (nx * LX + ny * LY + nz * LZ), 0.1, 1.2);
              if (u >= 0) { cR = hc[0]; cG = hc[1]; cB = hc[2]; } else { cR = 200; cG = 196; cB = 210; }
              tone = (u >= 0 ? 0.62 : 0.42) * lit + (Math.abs(v) < w * 0.2 ? 0.25 : 0) + (Math.abs(v) > w * 0.8 ? -0.12 : 0); kind = 2;
            } else if (rr < 0.17) {              // Nabe
              const nz = Math.sqrt(Math.max(0, 1 - Math.pow(rr / 0.17, 2))), lit = 0.3 + 0.6 * ((X / 0.17) * LX + (y / 0.17) * LY + nz * LZ);
              tone = 0.2 + 0.3 * cl(lit, 0, 1); cR = 200; cG = 190; cB = 205; kind = 1;
            } else if (rr > 0.86) {              // Metallrand mit Fase
              const b = (rr - 0.93) / 0.07, nr = cl(b, -1, 1) * 0.8, nz = Math.sqrt(1 - nr * nr * 0.8);
              const ux = X / rr, uy = y / rr, lit = cl(0.2 + 0.9 * (ux * nr * LX + uy * nr * LY + nz * LZ), 0, 1.3);
              const th = Math.atan2(X, y), sh = Math.pow(Math.max(0, Math.cos(th - sweep)), 24);
              tone = 0.2 + 0.42 * lit + 0.45 * sh; cR = 215; cG = 200; cB = 212; kind = 1;
              const dial = norm(th * 180 / Math.PI - rot);              // Gradzahl auf der Skala
              if (rr > 0.885 && rr < 0.965) { const m = dial % 30, dm = Math.min(m, 30 - m); if (dm * Math.PI / 180 * rr < 0.012) { tone *= 0.45; ch = lineCh(Math.sin(th), -Math.cos(th) * ct); } }
            } else {                              // Zifferblatt
              const th = Math.atan2(X, y), dial = norm(th * 180 / Math.PI - rot);
              tone = hsh(r * 53 + c * 7) < 0.16 ? 0.05 + 0.04 * (1 - rr) : -1; cR = 170; cG = 80; cB = 125; kind = 0; if (tone < 0) tone = -2;
              const m6 = dial % 6, d6 = Math.min(m6, 6 - m6) * Math.PI / 180 * rr, m30 = dial % 30, d30 = Math.min(m30, 30 - m30) * Math.PI / 180 * rr;
              const major = d30 < 0.026 && rr > 0.64 && rr < 0.84, minor = d6 < 0.014 && rr > 0.74 && rr < 0.84;
              if (major || minor) { tone = major ? 0.7 : 0.38; cR = cG = cB = 230; ch = lineCh(Math.sin(th), -Math.cos(th) * ct); kind = 4; }
              if (Math.abs(rr - 0.6) < 0.012) { tone = 0.2; cR = 214; cG = 90; cB = 150; ch = '.'; }
              const dq = Math.abs(diff(dial, qiblaDeg)) * Math.PI / 180 * rr;      // Markierung Richtung Mekka
              if (rr > 0.66 && rr < 0.86 && dq < 0.03) { tone = 0.8; cR = hc[0]; cG = hc[1]; cB = hc[2]; kind = 2; }
            }
          } else {
            // Seitenwand der Scheibe (sichtbar unten)
            const yb = -Math.sqrt(Math.max(0, 1 - X * X)) * ct;
            if (Math.abs(X) < 1 && Yu < yb && Yu > yb - 0.11 * st) {
              const nx = X, nyy = -Math.sqrt(Math.max(0, 1 - X * X)), lit = cl(0.25 + 0.8 * (nx * LX + nyy * 0.25), 0, 1);
              tone = 0.14 + 0.3 * lit; cR = 190; cG = 170; cB = 185; kind = 1;
            }
          }
        }
        if (tone === -2) tone = -1;
        if (tone < 0) continue;
        // Einstieg: Flackern + weiße Einrast-Welle von innen nach außen
        const rr2 = Math.hypot(X, Yu / ct), lk = 0.2 + 1.3 * Math.min(1.15, rr2) + 0.15 * hsh(r * 131 + c);
        let a = cl(0.3 + 0.8 * tone, 0, 1), R_ = cR * (0.45 + 0.9 * tone), G_ = cG * (0.45 + 0.9 * tone), B_ = cB * (0.45 + 0.9 * tone);
        if (!ch) ch = CLEAN[cl(Math.round(Math.pow(cl(tone, 0, 1), 0.85) * (NC - 1) + (hsh(r * 977 + c) - 0.5) * 0.8), 0, NC - 1)];
        if (it < lk) { const pre = it - (lk - 0.6); if (pre < 0) continue; const k = ss(0, 0.6, pre); ch = RAMP[(Math.random() * NR * 0.6) | 0]; R_ = lerp(35, 170, k); G_ = lerp(0, 18, k); B_ = lerp(18, 85, k); a = 0.2 + 0.5 * k; }
        else { const fl = (1 - ss(0, 0.4, it - lk)) * 0.9; R_ += (255 - R_) * fl; G_ += (240 - G_) * fl; B_ += (246 - B_) * fl; }
        if (kind === 3 && goldK > 0.05) { const p = goldK * (0.75 + 0.25 * Math.sin(t * 3)); R_ += (255 - R_) * 0.25 * p; G_ += (210 - G_) * 0.25 * p; }
        put(ch, px, py, Math.min(255, R_), Math.min(255, G_), Math.min(255, B_), a);
      }
    }
    // Himmelsrichtungen und Gradzahlen flach auf der Scheibe
    const lab = ss(1.2, 1.9, it);
    if (lab > 0) {
      for (const [deg, L] of [[0, 'N'], [90, 'O'], [180, 'S'], [270, 'W']]) {
        const ang = (deg + rot) * Math.PI / 180, x = Math.sin(ang) * 0.5, y = Math.cos(ang) * 0.5;
        flatText(L, x, y, ang, R * 0.15, deg === 0 ? '#ff7fb0' : '#e8e2ea', lab * (deg === 0 ? 1 : 0.85), ct, deg === 0 ? 'rgba(214,60,127,.9)' : null);
      }
      for (let deg = 30; deg < 360; deg += 30) {
        if (deg % 90 === 0) continue;
        const ang = (deg + rot) * Math.PI / 180;
        flatText(String(deg), Math.sin(ang) * 0.915, Math.cos(ang) * 0.915, ang, R * 0.065, '#5c5258', lab * 0.9, ct, null);
      }
    }
    // feste Peilmarke oben (Handyrichtung)
    const mk = ss(2.0, 2.4, it);
    if (mk > 0) { o.font = '700 ' + (R * 0.1).toFixed(1) + 'px ' + FONT; o.globalAlpha = mk; o.fillStyle = found ? '#ffd27a' : '#bdb3ba'; o.shadowColor = found ? 'rgba(255,200,90,.9)' : 'transparent'; o.shadowBlur = found ? 14 : 0;
      o.fillText('▼', cx, cy - R * ct - R * 0.1); o.globalAlpha = 1; o.shadowBlur = 0; }
    // Leuchten wie bei der Rose
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.clearRect(0, 0, cv.width, cv.height);
    s2.clearRect(0, 0, sm.width, sm.height); s2.drawImage(off, 0, 0, sm.width, sm.height);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 + 0.25 * goldK; ctx.drawImage(sm, 0, 0, cv.width, cv.height);
    ctx.globalAlpha = 0.22; ctx.drawImage(sm, -6 * dpr, -6 * dpr, cv.width + 12 * dpr, cv.height + 12 * dpr);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.drawImage(off, 0, 0);
  }
  addEventListener('resize', resize); resize(); raf = requestAnimationFrame(draw);
  return {
    play() { resize(); intro0 = performance.now(); },
    get played() { return intro0 != null; },
    enable, get live() { return heading != null; }, get heading() { return heading; },
    stop() { alive = false; cancelAnimationFrame(raf); removeEventListener('resize', resize); removeEventListener('deviceorientation', onOri, true); removeEventListener('deviceorientationabsolute', onOri, true); }
  };
}
