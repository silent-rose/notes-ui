'use strict';
/* Dateien-Raum: eigenes Passwort -> Argon2id -> Raumschlüssel (nicht exportierbar).
   Jede Datei: eigener Zufallsschlüssel, 1-MiB-Blöcke AES-256-GCM.
   Zusatzdaten je Block: Datei-ID + Blocknummer + "letzter Block" -> Vertauschen, Weglassen, Abschneiden fällt auf.
   Name, Typ, Größe, Vorschaubild: verschlüsselt. Dateigrößen auf Stufen aufgerundet. */
const FileVault = (() => {
  const enc = new TextEncoder(), dec = new TextDecoder();
  const DB = 'nui-files', CH = 1 << 20;
  const LADDER = [524288, 393216, 262144, 131072], T = 4;
  let fdek = null, rootRec = null;

  const rnd = n => crypto.getRandomValues(new Uint8Array(n));
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');

  /* ---------- Speicher ---------- */
  let dbc = null;
  function db() {
    if (dbc) return Promise.resolve(dbc);
    return new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('root'); d.createObjectStore('meta'); d.createObjectStore('chunks'); };
      r.onsuccess = () => { dbc = r.result; dbc.onversionchange = () => { dbc.close(); dbc = null; }; res(dbc); }; r.onerror = () => rej(r.error);
    });
  }
  async function tx(stores, mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(stores, mode); let out;
      Promise.resolve(fn(t)).then(v => { out = v; });
      t.oncomplete = () => res(out);
      t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('abgebrochen'));
    });
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  const get = (store, key) => tx([store], 'readonly', t => req(t.objectStore(store).get(key)));
  const put = (store, key, val) => tx([store], 'readwrite', t => { t.objectStore(store).put(val, key); });

  /* ---------- Schlüsselableitung (gleicher geprüfter Argon2id-Worker wie der Haupttresor) ---------- */
  function norm(p) { return p.normalize('NFC').toLowerCase().split(/[^a-z0-9äöüß]+/).filter(Boolean).join('-'); }
  function argon(pass, salt, m, t) {
    return new Promise((res, rej) => {
      const w = new Worker('kdf-worker.js'), pwd = enc.encode(norm(pass));
      w.onmessage = e => { w.terminate(); e.data.err ? rej(new Error(e.data.err)) : res(e.data); };
      w.onerror = () => { w.terminate(); rej(new Error('mem')); };
      w.postMessage({ pwd, salt, m, t }, [pwd.buffer]);
    });
  }
  async function kek(raw) { const k = await crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['wrapKey', 'unwrapKey']); raw.fill(0); return k; }
  const aadRoot = r => enc.encode(`labor-f|v1|root|${r.kdf.m}|${r.kdf.t}|${r.kdf.salt}`);
  const aadFK = id => enc.encode(`labor-f|v1|fk|${id}`);
  const aadMeta = id => enc.encode(`labor-f|v1|meta|${id}`);
  const aadThumb = id => enc.encode(`labor-f|v1|thumb|${id}`);
  const aadChunk = (id, i, last) => enc.encode(`labor-f|v1|chunk|${id}|${i}|${last ? 1 : 0}`);
  const ivFor = i => { const iv = new Uint8Array(12); new DataView(iv.buffer).setUint32(8, i); return iv; }; // Schlüssel ist pro Datei einmalig

  /* ---------- Größen verschleiern ---------- */
  function padSize(L) {
    if (L <= 65536) return 65536;
    let s = 65536; for (;;) { if (L <= s) return s; if (L <= s * 1.5) return s * 1.5; s *= 2; }
  }
  async function sealJSON(obj, key, aad, bucket) {
    const js = enc.encode(JSON.stringify(obj)), size = Math.ceil((js.length + 4) / bucket) * bucket, pt = new Uint8Array(size);
    new DataView(pt.buffer).setUint32(0, js.length); pt.set(js, 4);
    const iv = rnd(12), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad }, key, pt));
    pt.fill(0); return { iv: b64(iv), ct: b64(ct) };
  }
  async function openJSON(box, key, aad) {
    const pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv), additionalData: aad }, key, unb64(box.ct)));
    const n = new DataView(pt.buffer).getUint32(0); const o = JSON.parse(dec.decode(pt.subarray(4, 4 + n))); pt.fill(0); return o;
  }

  /* ---------- Raum ---------- */
  async function exists() { return !!(await get('root', 'root')); }

  async function create(pass) {
    const salt = rnd(16); let d = null, m = 0;
    for (const mm of LADDER) { try { d = await argon(pass, salt, mm, T); m = mm; break; } catch (e) { if (e.message !== 'mem') throw e; } }
    if (!d) throw new Error('Zu wenig Arbeitsspeicher.');
    const k = await kek(d.key);
    const r = { v: 1, kdf: { alg: 'argon2id', m, t: T, p: 1, salt: b64(salt) } };
    const tmp = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']);
    const iv = rnd(12), ct = new Uint8Array(await crypto.subtle.wrapKey('raw', tmp, k, { name: 'AES-GCM', iv, additionalData: aadRoot(r) }));
    r.wrap = { iv: b64(iv), ct: b64(ct) };
    fdek = await crypto.subtle.unwrapKey('raw', ct, k, { name: 'AES-GCM', iv, additionalData: aadRoot(r) }, 'AES-GCM', false, ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']);
    await put('root', 'root', r); rootRec = r;
    return { m, ms: d.ms };
  }

  async function unlock(pass) {
    const r = await get('root', 'root'); if (!r) throw new Error('leer');
    // Parameter erst prüfen, bevor Argon2 rechnet (sonst könnte ein manipulierter Eintrag riesige Werte erzwingen)
    if (!(r.v === 1 && r.kdf && r.kdf.alg === 'argon2id' && LADDER.includes(r.kdf.m) && r.kdf.t === T && r.kdf.p === 1
      && typeof r.kdf.salt === 'string' && r.kdf.salt.length === 24 && r.wrap && typeof r.wrap.iv === 'string' && typeof r.wrap.ct === 'string')) throw new Error('beschädigt');
    const d = await argon(pass, unb64(r.kdf.salt), r.kdf.m, r.kdf.t), k = await kek(d.key);
    try { fdek = await crypto.subtle.unwrapKey('raw', unb64(r.wrap.ct), k, { name: 'AES-GCM', iv: unb64(r.wrap.iv), additionalData: aadRoot(r) }, 'AES-GCM', false, ['encrypt', 'decrypt', 'wrapKey', 'unwrapKey']); }
    catch (_) { fdek = null; throw new Error('falsch'); }
    rootRec = r; await cleanup(); return d.ms;
  }
  function lock() { fdek = null; }
  const isOpen = () => !!fdek;

  /* ---------- Datei rein ---------- */
  async function add(blob, info, thumbBlob, onProgress) {
    if (!fdek) throw new Error('gesperrt');
    const id = hex(rnd(16)), L = blob.size, P = padSize(L), n = Math.max(1, Math.ceil(P / CH));
    const tmp = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
    const wiv = rnd(12), wct = new Uint8Array(await crypto.subtle.wrapKey('raw', tmp, fdek, { name: 'AES-GCM', iv: wiv, additionalData: aadFK(id) }));
    const fk = await crypto.subtle.unwrapKey('raw', wct, fdek, { name: 'AES-GCM', iv: wiv, additionalData: aadFK(id) }, 'AES-GCM', false, ['encrypt', 'decrypt']);
    for (let i = 0; i < n; i++) {
      const a = i * CH, b = Math.min((i + 1) * CH, P), pt = new Uint8Array(b - a);
      if (a < L) pt.set(new Uint8Array(await blob.slice(a, Math.min(b, L)).arrayBuffer()), 0);
      const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: ivFor(i), additionalData: aadChunk(id, i, i === n - 1) }, fk, pt);
      pt.fill(0);
      await put('chunks', id + ':' + i, ct);
      onProgress && onProgress((i + 1) / n);
    }
    const meta = { name: info.name || 'Datei', type: info.type || 'application/octet-stream', size: L, n, added: Date.now(), w: info.w || 0, h: info.h || 0 };
    const rec = { id, w: { iv: b64(wiv), ct: b64(wct) }, m: await sealJSON(meta, fdek, aadMeta(id), 1024), n, th: null };
    if (thumbBlob) rec.th = await sealJSON({ d: b64(new Uint8Array(await thumbBlob.arrayBuffer())) }, fdek, aadThumb(id), 65536);
    await put('meta', id, rec);                                   // erst zum Schluss: halbe Importe bleiben unsichtbar
    return id;
  }

  /* ---------- Liste ---------- */
  async function list() {
    if (!fdek) throw new Error('gesperrt');
    const recs = await tx(['meta'], 'readonly', t => req(t.objectStore('meta').getAll()));
    const out = [];
    for (const r of recs) {
      try { const m = await openJSON(r.m, fdek, aadMeta(r.id)); if (m.n !== r.n) throw 0; out.push(Object.assign({ id: r.id, hasThumb: !!r.th }, m)); }
      catch (_) { out.push({ id: r.id, broken: true, name: 'beschädigt', size: 0, added: 0 }); }
    }
    return out.sort((a, b) => b.added - a.added);
  }
  async function thumb(id) {
    const r = await get('meta', id); if (!r || !r.th) return null;
    const o = await openJSON(r.th, fdek, aadThumb(id)); return new Blob([unb64(o.d)], { type: 'image/jpeg' });
  }

  /* ---------- Datei raus (nur im Arbeitsspeicher) ---------- */
  async function open(id, onProgress) {
    if (!fdek) throw new Error('gesperrt');
    const r = await get('meta', id); if (!r) throw new Error('fehlt');
    const m = await openJSON(r.m, fdek, aadMeta(id));
    if (m.n !== r.n) throw new Error('manipuliert');
    const fk = await crypto.subtle.unwrapKey('raw', unb64(r.w.ct), fdek, { name: 'AES-GCM', iv: unb64(r.w.iv), additionalData: aadFK(id) }, 'AES-GCM', false, ['encrypt', 'decrypt']);
    const parts = []; let got = 0;
    for (let i = 0; i < m.n; i++) {
      const ct = await get('chunks', id + ':' + i); if (!ct) throw new Error('manipuliert');
      let pt; try { pt = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivFor(i), additionalData: aadChunk(id, i, i === m.n - 1) }, fk, ct)); }
      catch (_) { throw new Error('manipuliert'); }
      const keep = Math.max(0, Math.min(pt.length, m.size - got)); parts.push(pt.subarray(0, keep)); got += keep;
      onProgress && onProgress((i + 1) / m.n);
    }
    if (got !== m.size) throw new Error('manipuliert');
    if (await get('chunks', id + ':' + m.n)) throw new Error('manipuliert');   // angehängte Blöcke
    return { blob: new Blob(parts, { type: m.type }), meta: m };
  }

  async function remove(id) {
    const r = await get('meta', id); const n = r ? r.n : 0;
    await tx(['meta', 'chunks'], 'readwrite', t => { t.objectStore('meta').delete(id); for (let i = 0; i < n + 1; i++) t.objectStore('chunks').delete(id + ':' + i); });
  }
  // Reste von abgebrochenen Importen entfernen
  async function cleanup() {
    const ids = new Set((await tx(['meta'], 'readonly', t => req(t.objectStore('meta').getAllKeys()))));
    const keys = await tx(['chunks'], 'readonly', t => req(t.objectStore('chunks').getAllKeys()));
    const orphan = keys.filter(k => !ids.has(String(k).split(':')[0]));
    if (orphan.length) await tx(['chunks'], 'readwrite', t => { orphan.forEach(k => t.objectStore('chunks').delete(k)); });
  }
  async function destroy() { fdek = null; if (dbc) { dbc.close(); dbc = null; } await new Promise(res => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => res(); }); }
  async function info() { const r = rootRec || await get('root', 'root'); return r ? { m: r.kdf.m, t: r.kdf.t } : null; }

  return { exists, create, unlock, lock, isOpen, add, list, thumb, open, remove, destroy, info, padSize, CH, _db: { get, put } };
})();
