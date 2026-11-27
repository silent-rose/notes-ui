'use strict';
(() => {
  const APPV = '3.0.0';
  const LOCK_MS = 60000;
  const $ = id => document.getElementById(id);
  const view = $('view'), scroller = $('scroll'), toast = $('toast');

  /* ---------- Werkzeuge: Texte immer nur als textContent ---------- */
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
    }
    for (const k of kids) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
    return e;
  }
  const svg = s => { const t = document.createElement('template'); t.innerHTML = s; return t.content.firstChild; }; // nur feste Symbole aus diesem Code
  const ICON = {
    lockBig: '<svg class="lk" width="46" height="46" viewBox="0 0 22 22" aria-hidden="true"><rect x="5" y="10" width="12" height="9" rx="2" fill="none" stroke="currentColor" stroke-width="1.1"/><path d="M7.5 10V7.5a3.5 3.5 0 0 1 7 0V10" fill="none" stroke="currentColor" stroke-width="1.1"/><circle cx="11" cy="14.2" r="1.1" fill="currentColor"/></svg>',
    lockS: '<svg viewBox="0 0 22 22" aria-hidden="true"><rect x="5" y="10" width="12" height="9" rx="2" fill="currentColor"/><path d="M7.5 10V7.5a3.5 3.5 0 0 1 7 0V10" fill="none" stroke="currentColor" stroke-width="2"/></svg>',
    search: '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M13 13l4.5 4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    doc: '<svg width="26" height="28" viewBox="0 0 18 20" aria-hidden="true"><path d="M3 1.5h7.5l4.5 4.5v12.5H3z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/><path d="M10.5 1.5V6H15" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>',
    files: '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><rect x="3" y="4" width="16" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="8" cy="9" r="1.5" fill="none" stroke="currentColor" stroke-width="1.3"/><path d="M4 16l4.5-4.5 3.5 3.5 2-2L18 17" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    moon: '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M15.5 12.5A6.5 6.5 0 0 1 7.5 4.5a6.5 6.5 0 1 0 8 8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>',
    sun: '<svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 3v2M10 15v2M3 10h2M15 10h2M5 5l1.4 1.4M13.6 13.6L15 15M5 15l1.4-1.4M13.6 6.4L15 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="10" cy="10" r="3" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>'
  };
  let tt; function say(m, ms) { toast.textContent = m; toast.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('on'), ms || 2400); }
  const show = (...nodes) => { view.textContent = ''; nodes.forEach(n => n && view.append(n)); scroller.scrollTop = 0; };
  const fmt = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
  function passField(ph) { return h('input', { class: 'field', type: 'password', placeholder: ph, autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'go' }); }
  function busyBtn(b, text) { b.disabled = true; b.textContent = ''; b.append(h('span', { class: 'spin' }), text); }

  /* ---------- Stimmung ---------- */
  const MODES = { abend: { warm: true, theme: '#131011', glow: 0.45 }, nacht: { warm: false, theme: '#000000', glow: 0.8 } };
  let mode = 'nacht'; try { mode = localStorage.getItem('labor-mode') || 'nacht'; } catch (_) {}
  function applyMode() {
    if (!MODES[mode]) mode = 'nacht';
    document.documentElement.dataset.mode = mode; Heroes.setWarm(MODES[mode].warm);
    document.querySelector('meta[name=theme-color]').content = MODES[mode].theme;
  }
  applyMode();

  /* ---------- Update-Wächter ---------- */
  let updateBlocked = false;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      const watch = () => { if (navigator.serviceWorker.controller) updateWarning(); };
      if ((reg.installing || reg.waiting) && navigator.serviceWorker.controller) updateWarning();
      reg.update().catch(() => {});
      reg.addEventListener('updatefound', watch);
    }).catch(() => {});
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  function updateWarning() {
    updateBlocked = true; $('upd').hidden = false;
  }
  $('updYes').onclick = () => { updateBlocked = false; $('upd').hidden = true; say('Okay. Die neue Version gilt ab dem nächsten Öffnen.'); };
  $('updNo').onclick = () => {
    $('upd').hidden = true; updateBlocked = true;
    if (Vault.open) { lock(); return; }
    show(h('div', { class: 'center' }, svg(ICON.lockBig), h('h2', {}, 'Nicht entsperren'),
      h('p', {}, 'Jemand hat das Labor auf GitHub verändert, ohne dass du es warst.'),
      h('p', {}, 'Schließ die App. Prüf auf GitHub die Commits, sichere dein Konto (Passwort, Passkey) und schalte Pages aus. Gib deine Passphrase erst wieder ein, wenn alles geklärt ist.')));
    $('dockwrap').hidden = true;
  };

  /* ---------- Sperre ---------- */
  let last = Date.now(), locking = false, externalUntil = 0, warned = false;
  ['pointerdown', 'keydown', 'input', 'scroll'].forEach(ev => addEventListener(ev, () => { last = Date.now(); warned = false; }, { capture: true, passive: true }));
  setInterval(() => {
    if (!Vault.open || Date.now() < externalUntil) return;
    const left = LOCK_MS - (Date.now() - last);
    if (left < 10000 && !warned) { warned = true; say('Das Labor schließt sich gleich – tippen zum Bleiben.', 4000); }
    if (left <= 0) lock();
  }, 1000);
  async function lock() {
    if (locking) return; locking = true;
    document.body.classList.add('veil');
    try { await Promise.race([flush(), new Promise(r => setTimeout(r, 1500))]); } catch (_) {}
    FileVault.lock();
    location.reload();               // alle Schlüssel aus dem Speicher werfen
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden') { if (!Vault.open) document.body.classList.remove('veil'); return; }
    if (Date.now() < externalUntil) return;            // Foto-Auswahl / Teilen offen
    document.body.classList.add('veil');
    if (Vault.open) lock(); else view.querySelectorAll('input').forEach(i => { i.value = ''; });
  });

  /* ---------- Start: Rose, dann Labor ---------- */
  playRose(afterRose);
  async function afterRose() {
    $('stage').hidden = true; $('bar').hidden = true; $('appv').hidden = false;
    grain();
    let ex = false;
    try { ex = await Vault.exists(); } catch (_) { show(h('div', { class: 'center' }, h('h2', {}, 'Speicher nicht verfügbar'), h('p', {}, 'Bitte nicht im privaten Modus öffnen.'))); return; }
    ex ? lockView() : introView();
  }
  function grain() {
    const c = $('grain'), x = c.getContext('2d'); c.width = 600; c.height = 1300;
    const d = x.createImageData(600, 1300); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
  }
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const tabWarn = () => standalone() ? null : h('div', { class: 'warn' }, 'Du bist im normalen Safari-Tab. Füg das Labor über Teilen → „Zum Home-Bildschirm“ hinzu und öffne es nur von dort – sonst darf Safari die Daten nach 7 Tagen löschen.');

  /* ---------- Einrichten (Labor) ---------- */
  function introView() {
    $('dockwrap').hidden = true;
    show(h('div', { class: 'center' }, svg(ICON.lockBig), h('h2', {}, 'Willkommen im Labor'),
      h('p', {}, 'Ein Ort nur für dich. Alles bleibt verschlüsselt auf diesem Gerät.')),
      tabWarn(),
      h('button', { class: 'btn', type: 'button', onclick: () => passView(Vault.newPassphrase(), createMain) }, 'Labor einrichten'),
      h('button', { class: 'btn ghost', type: 'button', onclick: pickBackup }, 'Backup einspielen'));
  }
  // zeigt eine neue Passphrase, dann Kontrolle, dann onOk(pass)
  function passView(pass, onOk, title, extra) {
    show(h('div', { class: 'head' }, h('div', {}, h('h1', {}, title || 'Deine Passphrase'), h('p', {}, '6 Wörter · rund ' + Vault.BITS + ' Bit Zufall'))),
      h('div', { class: 'pp' }, pass),
      h('div', { class: 'note' }, extra || 'Schreib sie auf Papier. Nicht abfotografieren, nicht in Notizen, nicht in iCloud. Ohne sie sind die Daten für immer weg – auch für dich.'),
      h('button', { class: 'btn', type: 'button', onclick: () => confirmView(pass, onOk, title) }, 'Aufgeschrieben'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => passView(Vault.newPassphrase(), onOk, title, extra) }, 'Neu würfeln'));
  }
  function confirmView(pass, onOk, title) {
    const f = passField('Die 6 Wörter eintippen'), err = h('div', { class: 'err' }), b = h('button', { class: 'btn', type: 'button' }, 'Weiter');
    const go = async () => {
      if (Vault.norm(f.value) !== Vault.norm(pass)) { err.textContent = 'Stimmt nicht überein.'; return; }
      f.value = ''; busyBtn(b, 'Schlüssel wird erzeugt …');
      try { await onOk(pass); } catch (e) { err.textContent = 'Fehler: ' + e.message; b.disabled = false; b.textContent = 'Weiter'; }
    };
    b.onclick = go; f.onkeydown = e => { if (e.key === 'Enter') go(); };
    show(h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Kontrolle'), h('p', {}, 'Tipp die Wörter ab'))), f, err, b,
      h('button', { class: 'btn ghost', type: 'button', onclick: () => passView(pass, onOk, title) }, 'Nochmal zeigen'));
    f.focus();
  }
  async function createMain(pass) {
    const r = await Vault.create(pass);
    homeView(); say('Labor eingerichtet · Argon2id ' + r.m / 1024 + ' MiB · ' + (r.ms / 1000).toFixed(1) + ' s');
  }

  /* ---------- Sperrbildschirm ---------- */
  function lockView(msg) {
    $('dockwrap').hidden = true;
    const f = passField('Passphrase'), err = h('div', { class: 'err' }, msg || ''), b = h('button', { class: 'btn', type: 'button' }, 'Öffnen');
    const go = async () => {
      if (updateBlocked) { $('upd').hidden = false; return; }
      if (!f.value.trim()) return;
      const v = f.value; busyBtn(b, 'Entschlüssele …');
      try { await Vault.unlock(v); f.value = ''; homeView(); }
      catch (e) {
        err.textContent = e.message === 'falsch' ? 'Falsche Passphrase.' : e.message === 'mem' ? 'Zu wenig Arbeitsspeicher – andere Apps schließen.' : 'Fehler: ' + e.message;
        b.disabled = false; b.textContent = 'Öffnen'; f.select();
      }
    };
    b.onclick = go; f.onkeydown = e => { if (e.key === 'Enter') go(); };
    show(h('div', { class: 'center' }, svg(ICON.lockBig), h('h2', {}, 'Labor'), h('p', {}, 'Gib deine Passphrase ein.')),
      tabWarn(), f, err, b,
      h('div', { class: 'links' }, h('button', { type: 'button', onclick: exportBackup }, 'Backup sichern'), h('button', { type: 'button', onclick: pickBackup }, 'Backup einspielen')),
      h('div', { class: 'ver' }, 'Version ' + APPV));
  }

  /* ---------- Backup (nur verschlüsselte Daten, im gesperrten Zustand) ---------- */
  async function exportBackup() {
    try {
      const text = await Vault.exportText(), d = new Date().toISOString().slice(0, 10);
      const file = new File([text], 'backup-' + d + '.json', { type: 'application/json' });
      externalUntil = Date.now() + 120000;
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
      say('Backup erstellt (verschlüsselt). Die Dateien im Dateien-Raum sind darin noch nicht enthalten.', 4500);
    } catch (e) { if (e.name !== 'AbortError') say('Backup fehlgeschlagen: ' + e.message); }
    externalUntil = 0;
  }
  function pickBackup() { externalUntil = Date.now() + 120000; $('inBackup').value = ''; $('inBackup').click(); }
  $('inBackup').addEventListener('change', async e => {
    externalUntil = 0;
    const f = e.target.files && e.target.files[0]; if (!f) return;
    if (f.size > 20 * 1048576) { say('Datei zu groß.'); return; }
    const text = await f.text(), had = await Vault.exists();
    const pf = passField('Passphrase des Backups'), err = h('div', { class: 'err' }), b = h('button', { class: 'btn', type: 'button' }, 'Einspielen');
    const go = async () => {
      if (updateBlocked) { $('upd').hidden = false; return; }
      busyBtn(b, 'Prüfe Backup …');
      try { await Vault.importText(text, pf.value); pf.value = ''; homeView(); say('Backup eingespielt.'); }
      catch (x) { err.textContent = x.message === 'falsch' ? 'Falsche Passphrase.' : 'Fehler: ' + x.message; b.disabled = false; b.textContent = 'Einspielen'; }
    };
    b.onclick = go; pf.onkeydown = ev => { if (ev.key === 'Enter') go(); };
    show(h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Backup einspielen'), h('p', {}, f.name))),
      had ? h('div', { class: 'warn' }, 'Achtung: Der Labor-Tresor auf diesem Gerät wird durch das Backup ersetzt.') : null,
      pf, err, b, h('button', { class: 'btn ghost', type: 'button', onclick: () => location.reload() }, 'Abbrechen'));
    pf.focus();
  });

  /* ---------- Leiste ---------- */
  let screen = 'home';
  function dock(active) {
    $('dockwrap').hidden = false;
    for (const [id, k] of [['bHome', 'home'], ['bNotes', 'notes']]) $(id).classList.toggle('on', k === active);
  }
  $('bHome').onclick = () => homeView();
  $('bNotes').onclick = () => homeView(true);
  $('bCon').onclick = () => openConsole();
  $('bLock').onclick = () => lock();
  $('new').onclick = () => { if (screen === 'files') { if (FileVault.isOpen()) openSheet(); else say('Erst den Raum öffnen.'); } else edit(null); };

  /* ---------- Startseite ---------- */
  let stopHero = null;
  function killHero() { if (stopHero) { stopHero(); stopHero = null; } }
  const notes = () => Vault.data.notes;
  function when(ts) {
    const d = new Date(ts), now = new Date(), y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === y.toDateString()) return 'Gestern';
    return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' });
  }
  function homeView(toNotes) {
    screen = 'home'; killHero(); freeUrls(); dock(toNotes ? 'notes' : 'home');
    const hr = new Date().getHours();
    const greet = hr < 5 ? 'Gute Nacht.' : hr < 11 ? 'Guten Morgen.' : hr < 17 ? 'Hallo.' : hr < 22 ? 'Guten Abend.' : 'Gute Nacht.';
    const modeBtn = h('button', { class: 'mode', type: 'button', 'aria-label': 'Stimmung wechseln' }, svg(mode === 'abend' ? ICON.moon : ICON.sun));
    modeBtn.onclick = () => { mode = mode === 'abend' ? 'nacht' : 'abend'; try { localStorage.setItem('labor-mode', mode); } catch (_) {} applyMode(); homeView(); say(mode === 'abend' ? 'Stimmung: Abend' : 'Stimmung: Schwarz'); };
    const canvas = h('canvas', { 'aria-hidden': 'true' }), glowc = h('div', { class: 'glowc' });
    const stage = h('div', { class: 'hstage' }, glowc, canvas);
    const q = h('input', { type: 'text', placeholder: 'Wonach suchst du?', autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'search' });
    const search = h('div', { class: 'search' }, svg(ICON.search), q, h('button', { type: 'button', onclick: () => { q.value = ''; search.hidden = true; renderList(); } }, 'Fertig'));
    search.hidden = !toNotes;
    const list = h('div', { class: 'list' });
    const filesCard = h('button', { class: 'row', type: 'button', onclick: filesView },
      h('span', { class: 'ic' }, svg(ICON.files)),
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, 'Dateien'), h('span', { class: 'pv' }, FileVault.isOpen() ? 'offen' : 'eigener Raum · eigenes Passwort')),
      h('span', { class: 'dt' }, '›'));
    const sec = h('div', { class: 'sec' }, h('h2', {}, 'Notizen'), h('button', { type: 'button', onclick: () => { search.hidden = false; q.focus(); } }, svg(ICON.search), 'Suchen'));
    function renderList() {
      list.textContent = '';
      const f = search.hidden ? '' : q.value.trim().toLowerCase();
      const all = notes().slice().sort((a, b) => b.u - a.u);
      const shown = f ? all.filter(n => (n.t + '\n' + n.b).toLowerCase().includes(f)) : all;
      if (!shown.length) { list.append(h('div', { class: 'empty' }, all.length ? 'Nichts gefunden.' : 'Noch keine Notizen. Tipp unten auf ＋.')); return; }
      shown.forEach((n, k) => {
        const title = (n.t || n.b.split('\n')[0] || 'Ohne Titel').slice(0, 80), prev = n.t ? n.b.replace(/\s+/g, ' ').slice(0, 120) : '';
        list.append(h('button', { class: 'row', type: 'button', onclick: () => edit(n) },
          h('span', { class: 'tx' }, h('span', { class: 'ti' }, k === 0 && !f ? h('i', { class: 'new' }) : null, title), prev ? h('span', { class: 'pv' }, prev) : null),
          h('span', { class: 'dt' }, when(n.u))));
      });
    }
    q.addEventListener('input', renderList);
    show(h('header', { class: 'hi' }, h('div', {}, h('h1', {}, greet), h('p', {}, new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }))),
      h('div', { class: 'tr' }, modeBtn, h('span', { class: 'safe' }, svg(ICON.lockS), 'geschützt'))),
      stage, h('div', { class: 'sec' }, h('h2', {}, 'Räume')), filesCard, sec, search, list);
    renderList();
    const play = () => { killHero(); glowc.classList.remove('on'); void glowc.offsetWidth; glowc.classList.add('on'); stopHero = Heroes.start(canvas, 'haende', { glow: MODES[mode].glow }); };
    canvas.onclick = play; requestAnimationFrame(play);
    if (toNotes) requestAnimationFrame(() => { sec.scrollIntoView({ behavior: 'smooth' }); });
  }

  /* ---------- Editor ---------- */
  let cur = null, dirty = false, saveT = null, delArm = 0;
  const ed = $('ed'), edTitle = $('edTitle'), edBody = $('edBody'), edState = $('edState');
  function edit(n) {
    if (!Vault.open) return;
    if (!n) { n = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), t: '', b: '', c: Date.now(), u: Date.now() }; notes().push(n); }
    cur = n; dirty = false; delArm = 0; $('edDel').textContent = 'Löschen';
    edTitle.value = n.t; edBody.value = n.b; edState.textContent = '';
    killHero(); $('appv').hidden = true; ed.hidden = false;
    (n.t || n.b ? edBody : edTitle).focus();
  }
  function changed() { if (!cur) return; cur.t = edTitle.value; cur.b = edBody.value; cur.u = Date.now(); dirty = true; edState.textContent = '…'; clearTimeout(saveT); saveT = setTimeout(flush, 1200); }
  edTitle.addEventListener('input', changed); edBody.addEventListener('input', changed);
  async function flush() {
    clearTimeout(saveT); if (!dirty || !Vault.open) return; dirty = false;
    try { await Vault.save(); edState.textContent = 'gespeichert'; } catch (e) { dirty = true; edState.textContent = 'Fehler beim Speichern'; }
  }
  $('edBack').onclick = async () => {
    if (cur && !cur.t.trim() && !cur.b.trim()) { const i = notes().indexOf(cur); if (i >= 0) notes().splice(i, 1); dirty = true; }
    await flush(); cur = null; ed.hidden = true; $('appv').hidden = false; homeView();
  };
  $('edDel').onclick = async () => {
    if (Date.now() - delArm > 3000) { delArm = Date.now(); $('edDel').textContent = 'Nochmal tippen'; return; }
    const i = notes().indexOf(cur); if (i >= 0) notes().splice(i, 1);
    dirty = true; cur = null; await flush(); ed.hidden = true; $('appv').hidden = false; homeView(); say('Gelöscht.');
  };

  /* ---------- Dateien-Raum ---------- */
  let urls = [];
  const freeUrls = () => { urls.forEach(u => URL.revokeObjectURL(u)); urls = []; };
  async function filesView() {
    screen = 'files'; killHero(); dock('');
    const back = h('button', { class: 'back', type: 'button', onclick: () => homeView() }, '‹ Start');
    let ex = false; try { ex = await FileVault.exists(); } catch (_) {}
    if (FileVault.isOpen()) return roomOpen(back);
    if (!ex) {
      show(back, h('div', { class: 'center' }, svg(ICON.lockBig), h('h2', {}, 'Dein Dateien-Raum'),
        h('p', {}, 'Ein eigener Raum mit eigenem Passwort. Ohne dieses Passwort sind deine Bilder und Dateien nur Datensalat – auch wenn das Labor gerade offen ist.')),
        h('button', { class: 'btn', type: 'button', onclick: () => passView(Vault.newPassphrase(), async p => { const r = await FileVault.create(p); filesView(); say('Raum erstellt · Argon2id ' + r.m / 1024 + ' MiB'); }, 'Passwort für Dateien',
          'Schreib diese 6 Wörter auf Papier – getrennt von deiner Labor-Passphrase. Nimm nie dasselbe Passwort für beides. Ohne dieses Passwort sind die Dateien für immer weg.') }, 'Raum einrichten'));
      dock(''); return;
    }
    const f = passField('Passwort des Dateien-Raums'), err = h('div', { class: 'err' }), b = h('button', { class: 'btn', type: 'button' }, 'Öffnen');
    const go = async () => {
      if (!f.value.trim()) return; const v = f.value; busyBtn(b, 'Entschlüssele …');
      try { await FileVault.unlock(v); f.value = ''; filesView(); }
      catch (e) { err.textContent = e.message === 'falsch' ? 'Falsches Passwort.' : 'Fehler: ' + e.message; b.disabled = false; b.textContent = 'Öffnen'; f.select(); }
    };
    b.onclick = go; f.onkeydown = e => { if (e.key === 'Enter') go(); };
    show(back, h('div', { class: 'center' }, svg(ICON.lockBig), h('h2', {}, 'Der Raum ist verschlossen'), h('p', {}, 'Nur mit seinem eigenen Passwort.')), f, err, b);
  }
  function lockRoom() { FileVault.lock(); freeUrls(); closeViewer(); if (screen === 'files') filesView(); }
  async function roomOpen(back) {
    freeUrls();
    const close = h('button', { class: 'pill', type: 'button', onclick: () => { lockRoom(); say('Raum verschlossen.'); } }, svg(ICON.lockS), 'verschließen');
    const grid = h('div', { class: 'grid' }), info = h('div', { class: 'meta' });
    show(back, h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Dateien'), h('p', {}, 'offen · schließt sich mit dem Labor')), close), grid, info);
    const items = await FileVault.list();
    if (!items.length) { grid.replaceWith(h('div', { class: 'empty' }, 'Noch leer. Tipp unten auf ＋, um ein Foto aufzunehmen oder Dateien hinzuzufügen.')); return; }
    let total = 0;
    for (const it of items) {
      total += it.size || 0;
      const t = h('button', { class: 'tile', type: 'button', 'aria-label': it.name || 'Datei', onclick: () => viewer(it) });
      if (it.hasThumb) FileVault.thumb(it.id).then(bl => { if (!bl || !FileVault.isOpen()) return; const u = URL.createObjectURL(bl); urls.push(u); t.prepend(h('img', { src: u, alt: '' })); }).catch(() => {});
      else t.append(h('div', { class: 'fic' }, svg(ICON.doc), it.broken ? 'beschädigt' : it.name));
      if ((it.type || '').startsWith('video/')) t.append(h('span', { class: 'vd' }, '▶'));
      grid.append(t);
    }
    info.append(h('span', {}, items.length + (items.length === 1 ? ' Datei' : ' Dateien')), h('span', {}, fmt(total)));
  }
  // Hinzufügen
  const sheet = $('sheet'), sbg = $('sheetbg');
  const openSheet = () => { sheet.classList.add('on'); sbg.classList.add('on'); };
  const closeSheet = () => { sheet.classList.remove('on'); sbg.classList.remove('on'); };
  sbg.onclick = closeSheet;
  const pick = id => () => { closeSheet(); externalUntil = Date.now() + 120000; $(id).value = ''; $(id).click(); };
  $('sCam').onclick = pick('inCam'); $('sLib').onclick = pick('inLib'); $('sFile').onclick = pick('inFile');
  for (const id of ['inCam', 'inLib', 'inFile']) $(id).addEventListener('change', e => { externalUntil = 0; last = Date.now(); importFiles([...e.target.files], id === 'inLib'); });
  function progress(text, f) { $('prog').classList.add('on'); $('progT').textContent = text; $('progB').style.width = Math.round(f * 100) + '%'; }
  const progressOff = () => $('prog').classList.remove('on');
  function drawThumb(src, w, h0) {
    const S = 360, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
    const s = Math.max(S / w, S / h0); x.drawImage(src, (S - w * s) / 2, (S - h0 * s) / 2, w * s, h0 * s);
    return new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
  }
  async function thumbOf(file) {
    try {
      if (file.type.startsWith('image/')) { const bmp = await createImageBitmap(file); const r = { b: await drawThumb(bmp, bmp.width, bmp.height), w: bmp.width, h: bmp.height }; bmp.close && bmp.close(); return r; }
      if (file.type.startsWith('video/')) {
        const u = URL.createObjectURL(file), v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
        const ok = await Promise.race([new Promise(r => { v.onloadeddata = () => { v.currentTime = Math.min(0.2, (v.duration || 1) / 2); }; v.onseeked = () => r(true); v.onerror = () => r(false); }), new Promise(r => setTimeout(() => r(false), 4000))]);
        const out = ok ? { b: await drawThumb(v, v.videoWidth, v.videoHeight), w: v.videoWidth, h: v.videoHeight } : null;
        URL.revokeObjectURL(u); v.removeAttribute('src'); v.load(); return out;
      }
    } catch (_) {}
    return null;
  }
  async function importFiles(files, lib) {
    if (!files.length || !FileVault.isOpen()) return;
    let n = 0;
    try {
      for (const f of files) {
        n++; const label = (files.length > 1 ? n + '/' + files.length + ' · ' : '') + 'Verschlüssele …';
        progress(label, 0); last = Date.now();
        const th = await thumbOf(f);
        await FileVault.add(f, { name: f.name || ('Foto ' + new Date().toLocaleString('de-DE')), type: f.type, w: th ? th.w : 0, h: th ? th.h : 0 }, th ? th.b : null, p => { progress(label, p); last = Date.now(); });
      }
      progressOff();
      say(lib ? 'Sicher im Raum. Jetzt das Original in Fotos löschen – auch unter „Zuletzt gelöscht“.' : (files.length === 1 ? 'Sicher im Raum.' : files.length + ' Dateien sicher im Raum.'), lib ? 6000 : 2400);
    } catch (e) { progressOff(); say(e.name === 'QuotaExceededError' ? 'Kein Speicherplatz mehr.' : 'Fehler: ' + e.message); }
    if (FileVault.isOpen() && screen === 'files') filesView();
  }
  // Ansicht – nur im Arbeitsspeicher
  let vcur = null, vurl = null, vdel = 0;
  async function viewer(it) {
    if (it.broken) { say('Diese Datei wurde verändert und wird nicht geöffnet.'); return; }
    try {
      progress('Entschlüssele …', 0);
      const o = await FileVault.open(it.id, p => progress('Entschlüssele …', p));
      progressOff(); vcur = it; vurl = URL.createObjectURL(o.blob);
      const body = $('vbody'); body.textContent = '';
      if ((it.type || '').startsWith('image/')) body.append(h('img', { src: vurl, alt: '' }));
      else if ((it.type || '').startsWith('video/')) body.append(h('video', { src: vurl, controls: '', playsinline: '' }));
      else body.append(h('div', { class: 'center' }, svg(ICON.doc), h('h2', {}, it.name), h('p', {}, fmt(it.size)), h('p', {}, 'Zum Ansehen „Teilen“ → in einer App öffnen. Dort liegt sie dann aber unverschlüsselt.')));
      $('vName').textContent = it.name; $('viewer').classList.add('on'); vdel = 0; $('vDel').textContent = 'Löschen';
    } catch (e) { progressOff(); say(e.message === 'manipuliert' ? 'Achtung: Diese Datei wurde verändert. Sie wird nicht geöffnet.' : 'Fehler: ' + e.message, 4000); }
  }
  function closeViewer() { $('viewer').classList.remove('on'); $('vbody').textContent = ''; if (vurl) URL.revokeObjectURL(vurl); vurl = null; vcur = null; }
  $('vClose').onclick = closeViewer;
  $('vInfo').onclick = () => { if (vcur) say(fmt(vcur.size) + ' · hinzugefügt am ' + new Date(vcur.added).toLocaleDateString('de-DE')); };
  $('vDel').onclick = async () => {
    if (!vcur) return;
    if (Date.now() - vdel > 3000) { vdel = Date.now(); $('vDel').textContent = 'Nochmal tippen = löschen'; return; }
    await FileVault.remove(vcur.id); closeViewer(); say('Gelöscht.'); filesView();
  };
  $('vShare').onclick = async () => {
    if (!vcur || !vurl) return;
    if (!confirm('Die Datei verlässt den Raum und liegt dann unverschlüsselt in der App, mit der du teilst. Trotzdem teilen?')) return;
    try {
      const b = await (await fetch(vurl)).blob(), f = new File([b], vcur.name, { type: vcur.type });
      if (navigator.canShare && navigator.canShare({ files: [f] })) { externalUntil = Date.now() + 120000; await navigator.share({ files: [f] }); }
      else say('Teilen wird hier nicht unterstützt.');
    } catch (_) {}
    externalUntil = 0;
  };

  /* ---------- Konsole ---------- */
  const con = $('con'), out = $('out'), cmd = $('cmd');
  function print(t, cls) { const d = h('div', { class: 'l' + (cls ? ' ' + cls : '') }, t); out.append(d); requestAnimationFrame(() => { $('cscroll').scrollTop = 1e9; }); return d; }
  function openConsole() {
    if (!Vault.open) return;
    killHero(); $('appv').hidden = true; con.hidden = false; out.textContent = '';
    print('Labor ' + APPV + ' · "hilfe" zeigt alle Befehle.', 'dim'); cmd.focus();
  }
  function closeConsole() { con.hidden = true; $('appv').hidden = false; cmd.blur(); homeView(); }
  $('conBack').onclick = closeConsole;
  let pending = null;
  cmd.addEventListener('keydown', async e => {
    if (e.key !== 'Enter') return; e.preventDefault();
    const v = cmd.value; cmd.value = ''; print($('ps').textContent + ' ' + v, 'dim');
    if (pending) { const p = pending; pending = null; $('ps').textContent = 'PS C:\\Labor>'; return p(v); }
    run(v.trim());
  });
  function help() {
    print('Befehle:', 'pk');
    [['notizen', 'alle Notizen'], ['neu', 'neue Notiz'], ['such <wort>', 'in Notizen suchen'], ['dateien', 'Dateien-Raum öffnen'], ['info', 'Sicherheitsdaten'],
     ['passwort', 'neue Labor-Passphrase'], ['sperren', 'sofort sperren'], ['cls', 'leeren'], ['zerstoeren', 'Labor-Tresor endgültig löschen'], ['raum-zerstoeren', 'Dateien-Raum endgültig löschen']]
      .forEach(([c, d]) => print('  ' + c.padEnd(16) + d));
  }
  async function run(s) {
    const [c, ...rest] = s.toLowerCase().split(/\s+/), arg = rest.join(' ');
    switch (c) {
      case '': break;
      case 'hilfe': case 'help': case '?': help(); break;
      case 'notizen': case 'ls': case 'dir': notes().slice().sort((a, b) => b.u - a.u).forEach((n, i) => print('  ' + String(i + 1).padStart(2) + '  ' + (n.t || n.b.split('\n')[0] || 'Ohne Titel').slice(0, 50))); if (!notes().length) print('  (leer)', 'dim'); break;
      case 'neu': case 'new': con.hidden = true; edit(null); break;
      case 'such': case 'suche': if (!arg) { print('such <wort>', 'dim'); break; } notes().filter(n => (n.t + ' ' + n.b).toLowerCase().includes(arg)).forEach(n => print('  · ' + (n.t || n.b.split('\n')[0]).slice(0, 50))); break;
      case 'dateien': con.hidden = true; $('appv').hidden = false; filesView(); break;
      case 'info': {
        const i = await Vault.info(), fi = await FileVault.info();
        print('Version        ' + APPV);
        print('Labor          Argon2id ' + i.m / 1024 + ' MiB · ' + i.t + ' Durchläufe · AES-256-GCM');
        print('Speicherungen  ' + i.n + ' · Tresor ' + i.size + ' KiB (aufgefüllt)');
        print('Dateien-Raum   ' + (fi ? 'eingerichtet · Argon2id ' + fi.m / 1024 + ' MiB · ' + (FileVault.isOpen() ? 'offen' : 'verschlossen') : 'nicht eingerichtet'));
        print('Ort            nur dieses Gerät · kein Server');
        print('Sperre         ' + LOCK_MS / 1000 + ' s ohne Eingabe · beim Verlassen');
        print('Grenzen: offenes Labor, Spyware, manipuliertes Update.', 'dim'); break;
      }
      case 'passwort': con.hidden = true; $('appv').hidden = false; $('dockwrap').hidden = true;
        passView(Vault.newPassphrase(), async p => { await Vault.changePass(p); homeView(); say('Neue Passphrase aktiv. Alte Backups brauchen die alte.', 4500); }, 'Neue Passphrase'); break;
      case 'sperren': case 'lock': case 'exit': lock(); break;
      case 'cls': case 'clear': out.textContent = ''; break;
      case 'zerstoeren': case 'zerstören':
        print('Löscht den Labor-Tresor (Notizen) auf diesem Gerät endgültig. Backups bleiben, wo sie sind.', 'warn');
        $('ps').textContent = 'Tippe ZERSTÖREN:'; pending = async v => { if (v.trim() === 'ZERSTÖREN') { await Vault.destroy(); location.reload(); } else print('Abgebrochen.', 'dim'); }; break;
      case 'raum-zerstoeren':
        print('Löscht den Dateien-Raum mit allen Dateien endgültig. Davon gibt es kein Backup.', 'warn');
        $('ps').textContent = 'Tippe ZERSTÖREN:'; pending = async v => { if (v.trim() === 'ZERSTÖREN') { await FileVault.destroy(); print('Dateien-Raum gelöscht.', 'ok'); } else print('Abgebrochen.', 'dim'); }; break;
      default: print('Unbekannter Befehl. "hilfe" zeigt alle.', 'err');
    }
  }
})();
