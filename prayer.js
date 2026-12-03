'use strict';
/* Gebetszeiten offline (astronomische Berechnung, ohne Internet) + Qibla-Richtung.
   Methode nach dem bewährten PrayTimes-Verfahren; Werte per Feinabgleich an die eigene Masjid anpassbar. */
const Prayer = (() => {
  const D2R = Math.PI / 180, R2D = 180 / Math.PI;
  const sin = d => Math.sin(d * D2R), cos = d => Math.cos(d * D2R), tan = d => Math.tan(d * D2R);
  const asin = x => Math.asin(x) * R2D, acos = x => Math.acos(x) * R2D, atan2 = (y, x) => Math.atan2(y, x) * R2D, acot = x => Math.atan(1 / x) * R2D;
  const fix = (a, b) => { a = a - b * Math.floor(a / b); return a < 0 ? a + b : a; };

  // Standard wie die Bunt-App: München, Methode „Fadschr = Sonnenaufgang − 1:20, Ischa = Maghrib + 1:20“
  // (abgeglichen mit 24 Tagen Bunt-Zeiten: 117 von 120 Zeiten minutengenau, Asr an 3 Tagen ±1 Min.)
  const DEFAULT = { name: 'München (wie Bunt)', lat: 48.1351, lon: 11.5820, method: 'bunt', fajrMin: 80, ishaMin: 80, fajr: 18, isha: 17, asr: 1, maghrib: 0, off: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 } };
  const KAABA = { lat: 21.422487, lon: 39.826206 };

  function julian(y, m, d) { if (m <= 2) { y -= 1; m += 12; } const A = Math.floor(y / 100), B = 2 - A + Math.floor(A / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + B - 1524.5; }
  function sunPos(jd) {
    const D = jd - 2451545.0, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
    const L = fix(q + 1.915 * sin(g) + 0.020 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
    const RA = atan2(cos(e) * sin(L), cos(L)) / 15, eqt = q / 15 - fix(RA, 24), decl = asin(sin(e) * sin(L));
    return { decl, eqt };
  }
  // Zeiten in Stunden UTC für ein Datum (Kalendertag am Ort)
  function computeUTC(date, s) {
    const jd = julian(date.getFullYear(), date.getMonth() + 1, date.getDate()) - s.lon / (15 * 24);
    const noonAt = t => { const p = sunPos(jd + t / 24); return fix(12 - p.eqt, 24); };
    const angleT = (angle, t, ccw) => {
      const p = sunPos(jd + t / 24), noon = fix(12 - p.eqt, 24);
      const x = (-sin(angle) - sin(p.decl) * sin(s.lat)) / (cos(p.decl) * cos(s.lat));
      if (x < -1 || x > 1) return NaN;
      const T = acos(x) / 15; return noon + (ccw ? -T : T);
    };
    const asrT = (f, t) => { const p = sunPos(jd + t / 24); return angleT(-acot(f + tan(Math.abs(s.lat - p.decl))), t, false); };
    // zwei Durchgänge für Genauigkeit
    let T = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 18 };
    for (let k = 0; k < 2; k++) {
      const d = x => x / 24;
      T = {
        fajr: angleT(s.fajr, T.fajr, true), sunrise: angleT(0.833, T.sunrise, true), dhuhr: noonAt(T.dhuhr),
        asr: asrT(s.asr, T.asr), sunset: angleT(0.833, T.sunset, false),
        maghrib: s.maghrib ? angleT(s.maghrib, T.maghrib, false) : angleT(0.833, T.sunset, false), isha: angleT(s.isha, T.isha, false)
      };
      for (const k2 in T) if (isNaN(T[k2])) T[k2] = { fajr: 5, sunrise: 6, dhuhr: 12, asr: 13, sunset: 18, maghrib: 18, isha: 20 }[k2];
    }
    // Zeitzone: Ortszeit -> UTC über den Längengrad
    for (const k in T) T[k] -= s.lon / 15;
    // hohe Breiten (Sommer in Deutschland): Fajr/Isha begrenzen (Winkel-Methode)
    const night = fix(T.sunrise - T.sunset, 24);
    const portion = a => a / 60 * night;
    const rawF = angleT(s.fajr, 5, true), rawI = angleT(s.isha, 18, false);
    if (isNaN(rawF) || fix(T.sunrise - T.fajr, 24) > portion(s.fajr)) T.fajr = T.sunrise - portion(s.fajr);
    if (isNaN(rawI) || fix(T.isha - T.sunset, 24) > portion(s.isha)) T.isha = T.sunset + portion(s.isha);
    T.dhuhr += 1 / 60;                                                  // Sicherheitsminute nach dem Zenit
    return T;
  }
  function times(date, settings) {
    const s = Object.assign({}, DEFAULT, settings || {}); s.off = Object.assign({}, DEFAULT.off, (settings || {}).off || {});
    const T = computeUTC(date, s), base = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
    const M = {};                                                        // Minuten UTC
    if (s.method === 'bunt') {
      M.sunrise = Math.round(T.sunrise * 60); M.fajr = M.sunrise - s.fajrMin;
      M.dhuhr = Math.ceil((T.dhuhr - 1 / 60) * 60 + 0.5);
      M.asr = Math.round(T.asr * 60 - 0.35);
      M.maghrib = Math.round(T.maghrib * 60); M.isha = M.maghrib + s.ishaMin;
    } else for (const k of ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha']) M[k] = Math.round(T[k] * 60);
    const out = {};
    for (const k in M) out[k] = new Date(base + (M[k] + (s.off[k] || 0)) * 60000);
    return out;
  }
  function qibla(lat, lon) {
    const q = atan2(sin(KAABA.lon - lon), cos(lat) * tan(KAABA.lat) - sin(lat) * cos(KAABA.lon - lon));
    return fix(q, 360);
  }
  function distanceKm(lat, lon) {
    const dLat = (KAABA.lat - lat) * D2R, dLon = (KAABA.lon - lon) * D2R;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat * D2R) * Math.cos(KAABA.lat * D2R) * Math.sin(dLon / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
  const NAMES = { fajr: 'Fadschr', sunrise: 'Sonnenaufgang', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Ischa' };
  return { times, qibla, distanceKm, DEFAULT, NAMES };
})();
