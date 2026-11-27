'use strict';
/* Tresor: Argon2id -> KEK (AES-256-GCM, nicht exportierbar) -> entpackt zufälligen DEK -> verschlüsselt Daten.
   Alles bleibt auf dem Gerät (IndexedDB). Kein Netzwerk. */
const Vault = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const DB = 'nui', STORE = 'kv', KEY = 'vault';
  const LADDER = [524288, 393216, 262144, 131072]; // KiB: 512, 384, 256, 128 MiB
  const T = 4;
  const PAD = 16384;

  let dek = null, rec = null, data = null;

  /* ---------- Hilfen ---------- */
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const rnd = n => crypto.getRandomValues(new Uint8Array(n));

  function idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE);
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function idbGet() {
    const db = await idb();
    return new Promise((res, rej) => {
      const q = db.transaction(STORE).objectStore(STORE).get(KEY);
      q.onsuccess = () => { db.close(); res(q.result || null); };
      q.onerror = () => { db.close(); rej(q.error); };
    });
  }
  async function idbPut(v) {
    const db = await idb();
    return new Promise((res, rej) => {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(v, KEY);
      tx.oncomplete = () => { db.close(); res(); };
      tx.onerror = () => { db.close(); rej(tx.error); };
    });
  }

  /* ---------- Passphrase ---------- */
  // Kunstwörter Konsonant-Vokal-Konsonant-Vokal-Konsonant: 14*5*14*5*14 = 68 600 Möglichkeiten (~16,07 Bit pro Wort)
  const CO = 'bdfgklmnprstwz', VO = 'aeiou';
  function uniform(n) { // unverzerrte Zufallszahl 0..n-1
    const lim = Math.floor(0x100000000 / n) * n, b = new Uint32Array(1);
    for (;;) { crypto.getRandomValues(b); if (b[0] < lim) return b[0] % n; }
  }
  function word() {
    let w = '';
    for (const set of [CO, VO, CO, VO, CO]) w += set[uniform(set.length)];
    return w;
  }
  const WORDS = 6;
  const BITS = (WORDS * Math.log2(14 * 5 * 14 * 5 * 14)).toFixed(0);
  function newPassphrase() { return Array.from({ length: WORDS }, word).join(' '); }
  function norm(p) { return p.normalize('NFC').toLowerCase().split(/[^a-z0-9äöüß]+/).filter(Boolean).join('-'); }

  /* ---------- Argon2id im Worker ---------- */
  function argon(pass, salt, m, t) {
    return new Promise((res, rej) => {
      const w = new Worker('kdf-worker.js');
      const pwd = enc.encode(norm(pass));
      w.onmessage = e => {
        w.terminate();
        if (e.data.err) rej(new Error(e.data.err)); else res(e.data);
      };
      w.onerror = () => { w.terminate(); rej(new Error('mem')); };
      w.postMessage({ pwd, salt, m, t }, [pwd.buffer]);
    });
  }
  async function kekFrom(raw) {
    const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['wrapKey', 'unwrapKey']);
    raw.fill(0);
    return k;
  }
  const aadWrap = r => enc.encode(`labor|v1|wrap|argon2id|${r.kdf.m}|${r.kdf.t}|1|${r.kdf.salt}`);
  const aadData = n => enc.encode(`labor|v1|data|${n}`);

  /* ---------- Daten ver-/entschlüsseln ---------- */
  async function seal(obj, n) {
    const js = enc.encode(JSON.stringify(obj));
    const size = Math.max(PAD, Math.ceil((js.length + 4) / PAD) * PAD);
    const pt = new Uint8Array(size);
    new DataView(pt.buffer).setUint32(0, js.length, true);
    pt.set(js, 4);
    const iv = rnd(12);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aadData(n) }, dek, pt));
    pt.fill(0); js.fill(0);
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(r) {
    const pt = new Uint8Array(await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: unb64(r.data.iv), additionalData: aadData(r.n) }, dek, unb64(r.data.ct)));
    const len = new DataView(pt.buffer).getUint32(0, true);
    const obj = JSON.parse(dec.decode(pt.subarray(4, 4 + len)));
    pt.fill(0);
    return obj;
  }
  function valid(r) {
    return r && r.v === 1 && r.kdf && r.kdf.alg === 'argon2id' && Number.isInteger(r.kdf.m) && Number.isInteger(r.kdf.t)
      && LADDER.includes(r.kdf.m) && r.kdf.t === T
      && typeof r.kdf.salt === 'string' && r.kdf.salt.length === 24 && r.wrap && typeof r.wrap.iv === 'string' && typeof r.wrap.ct === 'string'
      && r.data && typeof r.data.iv === 'string' && typeof r.data.ct === 'string' && Number.isInteger(r.n) && r.n >= 0;
  }

  /* ---------- Speicherstufe testen (iPhone kann bei zu viel RAM den Tab beenden) ---------- */
  async function derive(pass, salt, onStep) {
    let start = 0;
    try { const bad = parseInt(localStorage.getItem('nui-probe') || '-1', 10); if (bad >= 0) start = Math.min(bad + 1, LADDER.length - 1); } catch (_) {}
    for (let i = start; i < LADDER.length; i++) {
      const m = LADDER[i];
      onStep && onStep(m);
      try { localStorage.setItem('nui-probe', String(i)); } catch (_) {}
      try {
        const r = await argon(pass, salt, m, T);
        try { localStorage.removeItem('nui-probe'); } catch (_) {}
        return { m, raw: r.key, ms: r.ms };
      } catch (e) { if (e.message !== 'mem') throw e; }
    }
    try { localStorage.removeItem('nui-probe'); } catch (_) {}
    throw new Error('Zu wenig Arbeitsspeicher für eine sichere Ableitung.');
  }

  /* ---------- öffentliche Funktionen ---------- */
  async function exists() { return !!(await idbGet()); }

  async function create(pass, onStep) {
    const salt = rnd(16);
    const d = await derive(pass, salt, onStep);
    const kek = await kekFrom(d.raw);
    const tmp = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const r = { v: 1, kdf: { alg: 'argon2id', m: d.m, t: T, p: 1, salt: b64(salt) }, n: 0 };
    const wiv = rnd(12);
    const wct = new Uint8Array(await crypto.subtle.wrapKey('raw', tmp, kek, { name: 'AES-GCM', iv: wiv, additionalData: aadWrap(r) }));
    r.wrap = { iv: b64(wiv), ct: b64(wct) };
    // Arbeitsschlüssel ab jetzt nur noch als nicht exportierbares Objekt
    dek = await crypto.subtle.unwrapKey('raw', wct, kek, { name: 'AES-GCM', iv: wiv, additionalData: aadWrap(r) },
      'AES-GCM', false, ['encrypt', 'decrypt']);
    data = { notes: [] };
    r.data = await seal(data, r.n);
    await idbPut(r);
    rec = r;
    try { localStorage.setItem('nui-n', String(r.n)); } catch (_) {}
    return { m: d.m, ms: d.ms };
  }

  async function unlockRecord(r, pass) {
    const d = await argon(pass, unb64(r.kdf.salt), r.kdf.m, r.kdf.t);
    const kek = await kekFrom(d.key);
    try {
      dek = await crypto.subtle.unwrapKey('raw', unb64(r.wrap.ct), kek,
        { name: 'AES-GCM', iv: unb64(r.wrap.iv), additionalData: aadWrap(r) }, 'AES-GCM', false, ['encrypt', 'decrypt']);
    } catch (_) { dek = null; throw new Error('falsch'); }
    try { data = await open(r); } catch (_) { dek = null; throw new Error('beschädigt'); }
    if (!data || !Array.isArray(data.notes)) { dek = null; throw new Error('beschädigt'); }
    rec = r;
    return d.ms;
  }

  async function unlock(pass) {
    const r = await idbGet();
    if (!valid(r)) throw new Error('beschädigt');
    const res = await unlockRecord(r, pass);
    const s = seenN(); older = s > r.n ? { seen: s, now: r.n } : null; if (!older) markN(r.n);
    return res;
  }

  // Rollback-Hinweis: höchster je gesehener Speicherstand (nur ein Hinweis – wer alles zurücksetzt, kann auch das)
  const seenN = () => { try { return parseInt(localStorage.getItem('nui-n') || '-1', 10); } catch (_) { return -1; } };
  const markN = n => { try { if (n > seenN()) localStorage.setItem('nui-n', String(n)); } catch (_) {} };
  let older = null;
  function ackOlder() { if (older && rec) { try { localStorage.setItem('nui-n', String(rec.n)); } catch (_) {} older = null; } }
  function stand() { return rec ? { n: rec.n, saved: data && data._saved || 0, older } : null; }
  async function peek(text) { let r; try { r = JSON.parse(text); } catch (_) { return null; } if (!valid(r)) return null; const c = await idbGet(); return { n: r.n, cur: valid(c) ? c.n : null }; }

  async function save() {
    if (!dek) throw new Error('gesperrt');
    data._saved = Date.now();
    const r = Object.assign({}, rec, { n: rec.n + 1 });
    r.data = await seal(data, r.n);
    await idbPut(r);
    rec = r; markN(r.n);
  }

  async function changePass(pass, onStep) {
    if (!dek) throw new Error('gesperrt');
    const salt = rnd(16);
    const d = await derive(pass, salt, onStep);
    const kek = await kekFrom(d.raw);
    // DEK ist nicht exportierbar -> neuen DEK erzeugen und Daten neu verschlüsseln
    const tmp = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const r = { v: 1, kdf: { alg: 'argon2id', m: d.m, t: T, p: 1, salt: b64(salt) }, n: rec.n + 1 };
    const wiv = rnd(12);
    const wct = new Uint8Array(await crypto.subtle.wrapKey('raw', tmp, kek, { name: 'AES-GCM', iv: wiv, additionalData: aadWrap(r) }));
    r.wrap = { iv: b64(wiv), ct: b64(wct) };
    dek = await crypto.subtle.unwrapKey('raw', wct, kek, { name: 'AES-GCM', iv: wiv, additionalData: aadWrap(r) },
      'AES-GCM', false, ['encrypt', 'decrypt']);
    r.data = await seal(data, r.n);
    await idbPut(r);
    rec = r;
  }

  async function exportText() {
    const r = await idbGet();
    if (!r) throw new Error('leer');
    return JSON.stringify(r);
  }

  async function importText(text, pass) {
    let r;
    try { r = JSON.parse(text); } catch (_) { throw new Error('keine Backup-Datei'); }
    if (!valid(r)) throw new Error('keine Backup-Datei');
    await unlockRecord(r, pass);   // erst prüfen, dann überschreiben
    await idbPut(r);
    try { localStorage.setItem('nui-n', String(r.n)); } catch (_) {}  // bewusst eingespielt
    older = null;
  }

  async function destroy() {
    dek = null; data = null; rec = null;
    await new Promise(res => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => res(); });
    try { localStorage.clear(); sessionStorage.clear(); } catch (_) {}
  }

  async function info() {
    const r = rec || await idbGet();
    if (!r) return null;
    return { m: r.kdf.m, t: r.kdf.t, n: r.n, size: Math.round(unb64(r.data.ct).length / 1024) };
  }

  return {
    exists, create, unlock, save, changePass, exportText, importText, destroy, info, stand, peek, ackOlder, newPassphrase, norm, BITS, WORDS,
    get data() { return data; }, get open() { return !!dek; }
  };
})();
