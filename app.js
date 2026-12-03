'use strict';
(() => {
  const APPV = '3.4.0';
  const LOCK_MS = 60000;
  const $ = id => document.getElementById(id);
  const view = $('view'), scroller = $('scroll'), toast = $('toast');

  /* ---------- Werkzeuge: Texte immer nur als textContent ---------- */
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v);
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
    pin: '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 20s-6-5.6-6-10.2A6 6 0 0 1 17 9.8C17 14.4 11 20 11 20z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11" cy="9.8" r="2.2" fill="#6fb7ff"/></svg>',
    orbit: '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="3" fill="currentColor"/><ellipse cx="11" cy="11" rx="9" ry="4" fill="none" stroke="currentColor" stroke-width="1.3" transform="rotate(-18 11 11)"/><circle cx="18.6" cy="8.4" r="1.6" fill="#e8b75a"/></svg>',
    kaaba: '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><path d="M4 7l7-3 7 3v9l-7 3-7-3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M4 9.5l7 3 7-3" fill="none" stroke="#e6b450" stroke-width="1.6"/><path d="M11 12.5V19" stroke="currentColor" stroke-width="1.2"/></svg>',
    drop: '<svg width="20" height="20" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 3.5c2.8 3.6 5.5 6.6 5.5 9.8a5.5 5.5 0 0 1-11 0c0-3.2 2.7-6.2 5.5-9.8z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8.6 13.6a2.6 2.6 0 0 0 2.4 2.5" fill="none" stroke="#6fb7ff" stroke-width="1.5" stroke-linecap="round"/></svg>',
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
  let updateBlocked = false, swReg = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(reg => { swReg = reg;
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
  // „Ja, das war ich“: neue Version sofort aktivieren (Labor wird dabei gesperrt und neu geladen)
  $('updYes').onclick = async () => {
    updateBlocked = false; $('updYes').disabled = true; $('updYes').textContent = 'Wird neu gestartet …';
    try { await flush(); } catch (_) {}
    const go = w => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage({ t: 'skip' }); setTimeout(() => location.reload(), 4000); };
    const w = swReg && (swReg.waiting || swReg.installing);
    if (!w) { $('upd').hidden = true; say('Okay. Die neue Version gilt ab dem nächsten Öffnen.'); return; }
    if (w.state === 'installed') go(w); else w.addEventListener('statechange', () => { if (w.state === 'installed') go(w); });
  };
  $('updNo').onclick = () => {
    $('upd').hidden = true; updateBlocked = true;
    if (Vault.open) { lock(); return; }
    const t = $('txt'); t.querySelectorAll('input').forEach(i => i.closest('.tl') && i.closest('.tl').remove());
    for (const [c, m] of [['t-err', 'NICHT ENTSPERREN: Jemand hat das Labor auf GitHub verändert, ohne dass du es warst.'], ['t-note', 'Schließ die App und öffne sie NICHT wieder – beim nächsten Start läuft sonst schon die fremde Version, und die könnte deine Passphrase mitlesen. Prüf zuerst auf GitHub die Commits, sichere dein Konto (Passwort, Passkey) und stell die Dateien wieder her. Gib deine Passphrase erst ein, wenn alles geklärt ist.']]) { const d = document.createElement('div'); d.className = 'tl ' + c; d.textContent = m; t.append(d); }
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
    if (document.visibilityState !== 'hidden') { if (!locking) document.body.classList.remove('veil'); return; }
    document.body.classList.add('veil');                // immer abdecken – auch fürs App-Umschalter-Bild
    if (Date.now() < externalUntil) return;            // Foto-Auswahl / Teilen offen: nicht sperren
    if (Vault.open) lock(); else document.querySelectorAll('#view input, #txt input').forEach(i => { i.value = ''; });
  });

  /* ---------- Start: Rose, dann Labor ---------- */
  playRose(afterRose);
  async function afterRose() {
    let ex = false;
    try { ex = await Vault.exists(); }
    catch (_) { const t = $('txt'); t.className = 'term'; t.append(document.createTextNode('\nFEHLER: Speicher nicht verfügbar. Bitte nicht im privaten Modus öffnen.')); return; }
    Term.run({
      exists: ex, standalone: standalone(), bits: Vault.BITS,
      newPass: () => Vault.newPassphrase(), norm: Vault.norm,
      unlock: p => Vault.unlock(p), create: p => Vault.create(p), importText: (t, p) => Vault.importText(t, p), stand: () => Vault.stand(), peek: t => Vault.peek(t), ackOlder: () => Vault.ackOlder(),
      exportBackup, pickBackup, updateBlocked: () => updateBlocked, showUpdate: () => { $('upd').hidden = false; },
      onOpen: () => { $('stage').hidden = true; $('bar').hidden = true; document.body.classList.remove('t-out'); $('appv').hidden = false; $('appv').classList.add('t-in'); grain(); homeView(); }
    });
  }
  function grain() {
    const c = $('grain'), x = c.getContext('2d'); c.width = 600; c.height = 1300;
    const d = x.createImageData(600, 1300); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0);
  }
  const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const tabWarn = () => standalone() ? null : h('div', { class: 'warn' }, 'Du bist im normalen Safari-Tab. Füg das Labor über Teilen → „Zum Home-Bildschirm“ hinzu und öffne es nur von dort – sonst darf Safari die Daten nach 7 Tagen löschen.');

  /* ---------- Passphrase zeigen + Kontrolle (Dateien-Raum, Passphrase ändern) ---------- */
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
  // Backup-Datei wählen → { name, text } oder null
  function pickBackup() {
    return new Promise(res => {
      const inp = $('inBackup'); externalUntil = Date.now() + 120000; inp.value = '';
      let done = false; const fin = v => { if (done) return; done = true; externalUntil = 0; res(v); };
      inp.onchange = async e => { const f = e.target.files && e.target.files[0]; if (!f) return fin(null); if (f.size > 20 * 1048576) { say('Datei zu groß.'); return fin(null); } fin({ name: f.name, text: await f.text() }); };
      inp.oncancel = () => fin(null);
      addEventListener('focus', function back() { removeEventListener('focus', back); setTimeout(() => { if (!inp.files || !inp.files.length) fin(null); }, 1200); });
      inp.click();
    });
  }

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
    screen = 'home'; killHero(); stopArt(); stopPrayer(); freeUrls(); dock(toNotes ? 'notes' : 'home');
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
    const ab = aboData(), aSum = ab.reduce((n, a) => n + aboMonthly(a), 0);
    const aboCard = h('button', { class: 'row', type: 'button', onclick: aboView },
      h('span', { class: 'ic' }, svg(ICON.orbit)),
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, 'Abos'), h('span', { class: 'pv' }, ab.length ? eur(aSum) + ' pro Monat · ' + ab.length + (ab.length === 1 ? ' Abo' : ' Abos') : 'Was dich jeden Monat kostet')),
      h('span', { class: 'dt' }, '›'));
    let prayPv = 'Zeiten & Qibla-Kompass'; try { const n = nextPrayer(); prayPv = n.name + ' ' + (n.day ? 'morgen ' : '') + clock(n.at) + ' · ' + untilText(n.at); } catch (_) {}
    const prayCard = h('button', { class: 'row', type: 'button', onclick: () => prayerView(0) },
      h('span', { class: 'ic' }, svg(ICON.kaaba)),
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, 'Gebet'), h('span', { class: 'pv' }, prayPv)),
      h('span', { class: 'dt' }, '›'));
    let rtPv = 'Täglich abhaken'; try { const R = rtData(), k = iso(Date.now()); let a = 0, b = 0; for (const x of R.items) { b += x.slots.length; a += Math.round(rtFrac(k, x) * x.slots.length); } if (b) rtPv = a + ' von ' + b + ' heute erledigt'; } catch (_) {}
    const rtCard = h('button', { class: 'row', type: 'button', onclick: () => routineView() },
      h('span', { class: 'ic' }, svg(ICON.drop)),
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, 'Routine'), h('span', { class: 'pv' }, rtPv)),
      h('span', { class: 'dt' }, '›'));
    const stdCard = isIOS ? null : h('button', { class: 'row', type: 'button', onclick: standortView },
      h('span', { class: 'ic' }, svg(ICON.pin)),
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, 'Standort'), h('span', { class: 'pv' }, 'iPhone per USB · nur am PC')),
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
      stage, h('div', { class: 'sec' }, h('h2', {}, 'Räume')), h('div', { class: 'list' }, prayCard, rtCard, aboCard, stdCard, filesCard), sec, search, list);
    renderList();
    const play = () => { killHero(); glowc.classList.remove('on'); void glowc.offsetWidth; glowc.classList.add('on'); stopHero = Heroes.start(canvas, 'haende3d', { glow: MODES[mode].glow }); };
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
    screen = 'files'; killHero(); stopArt(); dock('');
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

  /* ---------- Gemeinsames für die neuen Räume ---------- */
  let art = null; const stopArt = () => { if (art) { art.stop(); art = null; } stopStandort(); };
  const eur = n => n.toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  const dayStart = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const DAY = 86400000;
  const iso = d => { const x = new Date(d); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  const uid = () => Math.random().toString(36).slice(2, 10);
  function heroArt(K, cls) {
    const cv = h('canvas', { class: 'art ' + (cls || ''), 'aria-hidden': 'true' });
    const wrap = h('div', { class: 'artwrap' }, cv);
    requestAnimationFrame(() => { stopArt(); art = Art.start(cv, K); });
    cv.onclick = () => art && art.replay();
    return wrap;
  }
  function roomHead(title, sub, extra) { return h('div', { class: 'head' }, h('div', {}, h('h1', {}, title), h('p', {}, sub)), extra || null); }
  const backBtn = () => h('button', { class: 'back', type: 'button', onclick: () => { stopArt(); homeView(); } }, '‹ Start');

  /* ---------- Abos ---------- */
  const ABO_COL = { rose: [226, 70, 136], gold: [236, 186, 96], lila: [176, 124, 236], kupfer: [222, 128, 88], perle: [236, 218, 232], wein: [170, 40, 92] };
  const CYC = { m: 'monatlich', y: 'jährlich', w: 'wöchentlich' };
  const aboData = () => { const d = Vault.data; if (!Array.isArray(d.abos)) d.abos = []; return d.abos; };
  function aboNext(a) {
    const today = dayStart(Date.now()); let d = dayStart(a.start);
    for (let n = 0; d < today && n < 2000; n++) { if (a.cyc === 'w') d.setDate(d.getDate() + 7); else if (a.cyc === 'y') d.setFullYear(d.getFullYear() + 1); else d.setMonth(d.getMonth() + 1); }
    const prev = new Date(d); if (a.cyc === 'w') prev.setDate(prev.getDate() - 7); else if (a.cyc === 'y') prev.setFullYear(prev.getFullYear() - 1); else prev.setMonth(prev.getMonth() - 1);
    const days = Math.round((d - today) / DAY), len = Math.max(1, (d - prev) / DAY);
    return { at: d, days, phase: clamp01(1 - days / len) };
  }
  const hashStr = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 9973; return h / 9973 * Math.PI * 2; };
  const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const aboMonthly = a => a.cyc === 'y' ? a.price / 12 : a.cyc === 'w' ? a.price * 52 / 12 : a.price;
  const whenText = n => n === 0 ? 'heute' : n === 1 ? 'morgen' : 'in ' + n + ' Tagen';
  function aboView() {
    screen = 'abos'; killHero(); stopArt(); dock('');
    const list = aboData().map(a => ({ ...a, ...aboNext(a), monthly: aboMonthly(a), rgb: Object.hasOwn(ABO_COL, a.col) ? ABO_COL[a.col] : ABO_COL.rose, seed: hashStr(a.id) })).sort((a, b) => a.days - b.days);
    const sum = list.reduce((s, a) => s + a.monthly, 0);
    const K = Art.orbit(list);
    const sumCard = h('div', { class: 'rsum' },
      h('div', { class: 'big' }, eur(sum)), h('div', { class: 'lbl' }, 'pro Monat'),
      h('div', { class: 'qchips' }, h('span', {}, 'im Jahr ', h('b', {}, eur(sum * 12))), h('span', {}, 'Abos ', h('b', {}, String(list.length)))));
    const rows = h('div', { class: 'rlist' });
    if (!list.length) rows.append(h('div', { class: 'empty' }, 'Noch keine Abos. Tipp auf „Abo hinzufügen“.'));
    for (const a of list) rows.append(h('button', { class: 'rrow' + (a.days <= 3 ? ' soon' : ''), type: 'button', onclick: () => aboEdit(a.id) },
      h('i', { class: 'dot', style: 'background:rgb(' + a.rgb.join(',') + ');box-shadow:0 0 10px rgba(' + a.rgb.join(',') + ',.6)' }),
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, a.name), h('span', { class: 'pv' }, eur(a.price) + ' ' + CYC[a.cyc] + (a.note ? ' · ' + a.note : ''))),
      h('span', { class: 'rt' }, h('b', {}, whenText(a.days)), h('small', {}, a.at.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })))));
    show(h('div', { class: 'room r-abo' }, backBtn(), roomHead('Abos', 'Jeder Planet ist ein Abo · der mit dem Ring ist als Nächstes dran'),
      heroArt(K, 'orbit'), sumCard,
      h('div', { class: 'sec' }, h('h2', {}, 'Nächste Abbuchungen')), rows,
      h('button', { class: 'btn', type: 'button', onclick: () => aboEdit(null) }, '+ Abo hinzufügen')));
  }
  function aboEdit(id) {
    stopArt(); screen = 'abo-edit';
    const all = aboData(), a = id ? all.find(x => x.id === id) : { id: uid(), name: '', price: 0, cyc: 'm', start: iso(Date.now()), col: 'rose', note: '' };
    const name = h('input', { class: 'field', placeholder: 'Name, z. B. Spotify', value: a.name, maxlength: '40' });
    const price = h('input', { class: 'field', placeholder: 'Preis in €', inputmode: 'decimal', value: a.price ? String(a.price).replace('.', ',') : '' });
    const start = h('input', { class: 'field', type: 'date', value: a.start });
    const note = h('input', { class: 'field', placeholder: 'Notiz, z. B. kündbar bis 1. März', value: a.note || '', maxlength: '60' });
    let cyc = a.cyc, col = a.col;
    const seg = h('div', { class: 'seg wide' });
    const drawSeg = () => { seg.textContent = ''; for (const k of ['m', 'y', 'w']) seg.append(h('button', { type: 'button', class: k === cyc ? 'on' : '', onclick: () => { cyc = k; drawSeg(); } }, CYC[k])); };
    const cols = h('div', { class: 'cols' });
    const drawCols = () => { cols.textContent = ''; for (const [k, c] of Object.entries(ABO_COL)) cols.append(h('button', { type: 'button', class: k === col ? 'on' : '', 'aria-label': k, style: 'background:rgb(' + c.join(',') + ')', onclick: () => { col = k; drawCols(); } })); };
    drawSeg(); drawCols();
    const save = h('button', { class: 'btn', type: 'button' }, 'Speichern');
    save.onclick = async () => {
      const p = parseFloat(price.value.replace(',', '.'));
      if (!name.value.trim() || !(p > 0)) { say('Name und Preis fehlen'); return; }
      Object.assign(a, { name: name.value.trim(), price: Math.round(p * 100) / 100, cyc, col, start: start.value || iso(Date.now()), note: note.value.trim() });
      if (!id) all.push(a); await Vault.save(); aboView();
    };
    const del = id ? h('button', { class: 'btn ghost', type: 'button', onclick: async () => { all.splice(all.indexOf(a), 1); await Vault.save(); aboView(); } }, 'Löschen') : null;
    show(h('div', { class: 'room r-abo' }, h('button', { class: 'back', type: 'button', onclick: aboView }, '‹ Abos'),
      roomHead(id ? 'Abo bearbeiten' : 'Neues Abo', 'Bleibt verschlüsselt im Labor'),
      name, price, h('div', { class: 'flbl' }, 'Rhythmus'), seg, h('div', { class: 'flbl' }, 'Erste Abbuchung'), start, note,
      h('div', { class: 'flbl' }, 'Farbe des Planeten'), cols, save, del));
  }

  /* ---------- Standort (nur am PC): Fernbedienung für das Programm „Labor · Standort“ ---------- */
  // Das Labor redet dafür mit genau einer Adresse: dem Programm auf diesem PC. Karte und Suche holt das Programm.
  const SH = 'http://127.0.0.1:8770';
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const stData = () => { const d = Vault.data; if (!d.standort || typeof d.standort !== 'object' || Array.isArray(d.standort)) d.standort = { key: '', favs: [] }; if (!Array.isArray(d.standort.favs)) d.standort.favs = []; return d.standort; };
  let stTimer = null, stMap = null;
  function stopStandort() { clearInterval(stTimer); stTimer = null; if (stMap) { stMap.destroy(); stMap = null; } }
  async function sh(path, body, ms) {
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms || 8000);
    try {
      const r = await fetch(SH + path, { method: body === undefined ? 'GET' : 'POST', headers: { 'X-Token': stData().key || '', 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: ctl.signal });
      return r;
    } finally { clearTimeout(to); }
  }
  const fmtLL = (a, b) => a.toFixed(5) + ', ' + b.toFixed(5);

  // Kleine Kachelkarte ohne fremde Bibliothek: Kacheln kommen als Bild-Daten über das Programm
  function tileMap(onPick) {
    const T = 256, el = h('div', { class: 'tmap' }), layer = h('div', { class: 'tlayer' }), pinT = h('i', { class: 'tpin' }), pinV = h('i', { class: 'tpin live' });
    const zin = h('button', { class: 'tz', type: 'button', 'aria-label': 'Hineinzoomen' }, '+'), zout = h('button', { class: 'tz', type: 'button', 'aria-label': 'Herauszoomen' }, '−');
    el.append(layer, pinT, pinV, h('div', { class: 'tzw' }, zin, zout), h('span', { class: 'tattr' }, '© OpenStreetMap-Mitwirkende'));
    pinT.hidden = pinV.hidden = true;
    let z = 5, lat = 50.5, lon = 10, tgt = null, virt = null, alive = true;
    const cache = new Map(), shown = new Map(), loading = new Set();
    const px = (la, lo, zz) => { const n = T * 2 ** zz, s = Math.sin(Math.max(-85, Math.min(85, la)) * Math.PI / 180); return [(lo + 180) / 360 * n, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
    const ll = (x, y, zz) => { const n = T * 2 ** zz; return [360 / Math.PI * Math.atan(Math.exp((0.5 - y / n) * 2 * Math.PI)) - 90, ((x / n * 360 + 540) % 360) - 180]; };
    async function load(key, img) {
      if (cache.has(key)) { img.src = cache.get(key); return; }
      if (loading.has(key)) return; loading.add(key);
      try {
        const r = await sh('/tile/' + key + '.png', undefined, 12000); if (!r.ok) throw 0;
        const b = await r.blob(); if (!alive) return;
        if (b.type !== 'image/png' || b.size > 300000) throw 0;
        const u = URL.createObjectURL(b); cache.set(key, u); img.src = u;
        if (cache.size > 400) { const [k0, u0] = cache.entries().next().value; URL.revokeObjectURL(u0); cache.delete(k0); }
      } catch (_) {} finally { loading.delete(key); }
    }
    function render() {
      if (!alive) return;
      const W = el.clientWidth || 600, H = el.clientHeight || 340, [cx, cy] = px(lat, lon, z), x0 = cx - W / 2, y0 = cy - H / 2, n = 2 ** z, want = new Set();
      for (let ty = Math.floor(y0 / T); ty <= Math.floor((y0 + H) / T); ty++) {
        if (ty < 0 || ty >= n) continue;
        for (let tx = Math.floor(x0 / T); tx <= Math.floor((x0 + W) / T); tx++) {
          const wx = ((tx % n) + n) % n, key = z + '/' + wx + '/' + ty, id = key + '@' + tx; want.add(id);
          let img = shown.get(id); if (!img) { img = h('img', { alt: '', draggable: 'false' }); shown.set(id, img); layer.append(img); load(key, img); }
          img.style.transform = 'translate(' + Math.round(tx * T - x0) + 'px,' + Math.round(ty * T - y0) + 'px)';
        }
      }
      for (const [id, img] of shown) if (!want.has(id)) { img.remove(); shown.delete(id); }
      for (const [p, v] of [[pinT, tgt], [pinV, virt]]) { p.hidden = !v; if (v) { const [x, y] = px(v.lat, v.lon, z); p.style.transform = 'translate(' + Math.round(x - x0) + 'px,' + Math.round(y - y0) + 'px)'; } }
    }
    const zoomTo = nz => { z = Math.max(2, Math.min(18, nz)); for (const img of shown.values()) img.remove(); shown.clear(); render(); };
    zin.onclick = e => { e.stopPropagation(); zoomTo(z + 1); }; zout.onclick = e => { e.stopPropagation(); zoomTo(z - 1); };
    let drag = null;
    el.addEventListener('pointerdown', e => { if (e.target.closest('.tzw')) return; drag = { x: e.clientX, y: e.clientY, moved: 0, c: px(lat, lon, z) }; el.setPointerCapture(e.pointerId); el.classList.add('grab'); });
    el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.moved = Math.max(drag.moved, Math.abs(dx) + Math.abs(dy)); [lat, lon] = ll(drag.c[0] - dx, drag.c[1] - dy, z); render(); });
    el.addEventListener('pointerup', e => {
      el.classList.remove('grab'); if (!drag) return; const d = drag; drag = null;
      if (d.moved < 6) { const r = el.getBoundingClientRect(), [cx, cy] = px(lat, lon, z); const [a, b] = ll(cx - r.width / 2 + (e.clientX - r.left), cy - r.height / 2 + (e.clientY - r.top), z); onPick(a, b); }
    });
    el.addEventListener('wheel', e => { e.preventDefault(); zoomTo(z + (e.deltaY < 0 ? 1 : -1)); }, { passive: false });
    addEventListener('resize', render);
    return {
      el, render,
      center(a, b, zz) { lat = a; lon = b; if (zz) z = zz; zoomTo(z); },
      target(v) { tgt = v; render(); }, virtual(v) { virt = v; render(); },
      destroy() { alive = false; removeEventListener('resize', render); for (const u of cache.values()) URL.revokeObjectURL(u); cache.clear(); }
    };
  }

  async function standortView() {
    screen = 'standort'; killHero(); stopArt(); dock('');
    const back = h('button', { class: 'back', type: 'button', onclick: () => { stopStandort(); homeView(); } }, '‹ Start');
    const head = roomHead('Standort', 'iPhone per USB · Standort vom PC aus setzen');
    const term = h('div', { class: 'sterm' });
    const line = (t, c) => { const d = h('div', { class: c || '' }, t); term.append(d); return d; };
    show(h('div', { class: 'room r-standort' }, back, head, term));
    line('PS C:\\Labor> Connect-Standort', 'cmdl');
    let hello = false;
    try { const r = await sh('/api/hello', undefined, 2500); hello = r.ok && (await r.json()).labor === 'standort'; } catch (_) {}
    if (screen !== 'standort') return;
    if (!hello) {
      line('Programm „Labor · Standort“ antwortet nicht.', 'err');
      line('Starte auf diesem PC Start-Standort.bat und lass das Fenster offen. Chrome/Edge fragt beim ersten Mal, ob das Labor „Apps auf diesem Gerät“ erreichen darf – erlauben.', 'dim');
      term.append(h('button', { class: 'btn ghost', type: 'button', onclick: standortView }, 'Nochmal verbinden'));
      return;
    }
    line('Programm gefunden.', 'dim');
    if (!stData().key) return standortPair(term, line);
    let st = null;
    try { const r = await sh('/api/state'); if (r.status === 403) { stData().key = ''; await Vault.save(); return standortPair(term, line); } st = await r.json(); } catch (_) {}
    if (screen !== 'standort') return;
    term.textContent = '';
    standortMain(st || {});
  }
  function standortPair(term, line) {
    line('Noch nicht gekoppelt. Gib den 6-stelligen Code aus dem Programm-Fenster ein.', '');
    const f = h('input', { class: 'field', inputmode: 'numeric', maxlength: '6', placeholder: 'Kopplungs-Code', autocomplete: 'off' });
    const b = h('button', { class: 'btn', type: 'button' }, 'Koppeln'), err = h('div', { class: 'err' });
    b.onclick = async () => {
      const code = f.value.replace(/\D/g, ''); if (code.length !== 6) { err.textContent = '6 Ziffern.'; return; }
      b.disabled = true;
      try { const r = await sh('/api/pair', { code }); const js = await r.json();
        if (!js.ok) { err.textContent = js.msg || 'Hat nicht geklappt.'; b.disabled = false; return; }
        stData().key = String(js.key || ''); await Vault.save(); say('Gekoppelt.'); standortView();
      } catch (_) { err.textContent = 'Keine Verbindung zum Programm.'; b.disabled = false; }
    };
    f.onkeydown = e => { if (e.key === 'Enter') b.onclick(); };
    term.append(f, err, b); f.focus();
  }
  function standortMain(st) {
    const S = stData();
    const sTun = h('b'), sDev = h('b'), sIos = h('b'), sDm = h('b'), sVirt = h('b'), sTgt = h('b', {}, 'auf der Karte tippen');
    const row = (k, v) => h('div', { class: 'srow' }, h('span', {}, k), v);
    const devBtn = h('button', { class: 'btn ghost', type: 'button', hidden: '' }, 'Entwicklermodus einschalten');
    const detBtn = h('button', { class: 'btn ghost', type: 'button' }, 'Gerät erkennen');
    const setBtn = h('button', { class: 'btn', type: 'button', disabled: '' }, 'Virtuellen Standort setzen');
    const clrBtn = h('button', { class: 'btn ghost', type: 'button' }, 'Zurück auf echten Standort');
    const logEl = h('div', { class: 'slog' });
    let tgt = null;
    const map = stMap = tileMap((a, b) => pick(a, b));
    function pick(a, b, label) { tgt = { lat: a, lon: b }; sTgt.textContent = label || fmtLL(a, b); map.target(tgt); upd(); }
    const q = h('input', { class: 'field', placeholder: 'Ort suchen oder „50.7285, 7.0985“', autocomplete: 'off' }), res = h('div', { class: 'sres' });
    let qt;
    q.oninput = () => {
      clearTimeout(qt); res.textContent = '';
      const v = q.value.trim(), m = v.match(/^(-?\d+(?:\.\d+)?)\s*[,; ]\s*(-?\d+(?:\.\d+)?)$/);
      if (m) { const a = +m[1], b = +m[2]; if (Math.abs(a) <= 90 && Math.abs(b) <= 180) { pick(a, b); map.center(a, b, 15); } return; }
      if (v.length < 3) return;
      qt = setTimeout(async () => { try { const r = await sh('/api/search?q=' + encodeURIComponent(v), undefined, 12000); const L = await r.json(); res.textContent = '';
        for (const x of L.slice(0, 6)) { if (typeof x.lat !== 'number' || typeof x.lon !== 'number') continue;
          res.append(h('button', { type: 'button', onclick: () => { pick(x.lat, x.lon, String(x.name).split(',').slice(0, 2).join(',')); map.center(x.lat, x.lon, 15); res.textContent = ''; } }, String(x.name))); } } catch (_) {} }, 500);
    };
    const favs = h('div', { class: 'chips' });
    function drawFavs() {
      favs.textContent = '';
      for (const f of S.favs) favs.append(h('button', { type: 'button', onclick: () => { pick(f.lat, f.lon, f.n); map.center(f.lat, f.lon, 14); } }, f.n));
      favs.append(h('button', { type: 'button', onclick: async () => {
        if (!tgt) { say('Erst einen Ort wählen.'); return; }
        const n = (prompt('Name für diesen Ort?') || '').trim().slice(0, 30); if (!n) return;
        S.favs = S.favs.filter(x => x.n !== n).concat([{ n, lat: tgt.lat, lon: tgt.lon }]).slice(-16); await Vault.save(); drawFavs();
      } }, '+ Favorit'));
      if (S.favs.length) favs.append(h('button', { type: 'button', onclick: async () => { const n = prompt('Welchen Favoriten löschen? Name eingeben:'); if (!n) return; S.favs = S.favs.filter(x => x.n !== n.trim()); await Vault.save(); drawFavs(); } }, '− löschen'));
    }
    drawFavs();
    let last = st;
    function upd() {
      const s = last || {};
      sTun.textContent = s.demo ? 'Demo' : s.tunnel ? 'läuft' : 'aus'; sTun.className = s.tunnel ? 'ok' : 'warn';
      sDev.textContent = s.device ? s.device.name : 'nicht verbunden'; sDev.className = s.device ? 'ok' : 'bad';
      sIos.textContent = s.device ? String(s.device.ios) : '–';
      sDm.textContent = s.dev_mode === true ? 'an' : s.dev_mode === false ? 'aus' : '–'; sDm.className = s.dev_mode === true ? 'ok' : s.dev_mode === false ? 'bad' : '';
      devBtn.hidden = !(s.device && s.dev_mode === false);
      const v = s.virtual && typeof s.virtual.lat === 'number' ? s.virtual : null;
      sVirt.textContent = v ? fmtLL(v.lat, v.lon) : 'aus · echter Standort'; sVirt.className = v ? 'pink' : '';
      map.virtual(v);
      setBtn.disabled = !(tgt && s.device && s.dev_mode !== false) || !!s.busy;
      logEl.textContent = (s.log || []).slice(-8).join('\n'); logEl.scrollTop = 1e9;
    }
    async function poll() { try { const r = await sh('/api/state'); if (r.ok) { last = await r.json(); upd(); } } catch (_) { sTun.textContent = 'Programm weg?'; sTun.className = 'bad'; } }
    async function act(btn, path, body, wait) {
      const t = btn.textContent; btn.disabled = true; btn.textContent = wait || '…';
      try { const r = await sh(path, body, 200000); const js = await r.json(); if (!js.ok) say(js.msg || 'Fehler', 4500); }
      catch (_) { say('Keine Antwort vom Programm.'); }
      finally { btn.textContent = t; btn.disabled = false; poll(); }
    }
    detBtn.onclick = () => act(detBtn, '/api/detect', {});
    setBtn.onclick = () => tgt && act(setBtn, '/api/set', tgt, 'Setze … (beim ersten Mal bis 3 Min)');
    clrBtn.onclick = () => act(clrBtn, '/api/clear', {});
    devBtn.onclick = () => { if (confirm('Das iPhone startet dafür neu. Danach am iPhone „Einschalten“ bestätigen und den Code eingeben. Weiter?')) act(devBtn, '/api/devmode', {}); };
    const unpair = h('button', { class: 'linkbtn', type: 'button', onclick: async () => { if (!confirm('Kopplung mit dem Programm lösen?')) return; S.key = ''; await Vault.save(); standortView(); } }, 'Kopplung lösen');
    const view = $('view').querySelector('.room');
    view.querySelector('.sterm').remove();
    view.append(
      h('div', { class: 'sbox' }, row('Tunnel', sTun), row('iPhone', sDev), row('iOS', sIos), row('Entwicklermodus', sDm), detBtn, devBtn),
      map.el,
      h('div', { class: 'sbox' }, row('Virtuell', sVirt), row('Ziel', sTgt), q, res, favs, setBtn, clrBtn),
      h('div', { class: 'sec' }, h('h2', {}, 'Protokoll')), logEl, unpair);
    const c = last && last.virtual; map.center(c ? c.lat : 50.5, c ? c.lon : 10, c ? 13 : 5);
    upd(); stTimer = setInterval(poll, 2000);
  }

  /* ---------- Gebetsraum (hinter dem Labor-Schloss) ---------- */
  const PKEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  const pset = () => { const d = Vault.data; if (!d.prayer || typeof d.prayer !== 'object') d.prayer = { name: Prayer.DEFAULT.name, lat: Prayer.DEFAULT.lat, lon: Prayer.DEFAULT.lon, asr: 1, off: {} }; return d.prayer; };
  const clock = d => d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
  function untilText(at) { const m = Math.max(0, Math.ceil((at - Date.now()) / 60000)), hh = Math.floor(m / 60), mm = m % 60; return m <= 0 ? 'jetzt' : 'in ' + (hh ? hh + ' Std ' : '') + mm + ' Min'; }
  function dayTimes(off) { const d = new Date(); d.setDate(d.getDate() + (off || 0)); d.setHours(12, 0, 0, 0); return Prayer.times(d, pset()); }
  function nextPrayer() {
    const now = Date.now();
    for (const day of [0, 1]) { const t = dayTimes(day); for (const k of PKEYS) { if (k === 'sunrise') continue; if (t[k] > now) return { key: k, name: Prayer.NAMES[k], at: t[k], day }; } }
    const t = dayTimes(1); return { key: 'fajr', name: Prayer.NAMES.fajr, at: t.fajr, day: 1 };
  }
  function prevPrayer() {
    const now = Date.now(), t = dayTimes(0); let p = null;
    for (const k of PKEYS) if (k !== 'sunrise' && t[k] <= now) p = { key: k, at: t[k] };
    return p || { key: 'isha', at: dayTimes(-1).isha, yesterday: true };
  }
  function hijri(d) { try { return new Intl.DateTimeFormat('de-DE-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d).replace(/\s*(AH|n\. ?H\.?)$/i, ''); } catch (_) { return ''; } }
  let compass = null, prTimer = null;
  function stopPrayer() { if (compass) { compass.stop(); compass = null; } clearInterval(prTimer); prTimer = null; }
  const PAR = { fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };
  function prayerView(dayOff) {
    screen = 'prayer'; killHero(); stopArt(); stopPrayer(); dock('');
    dayOff = dayOff || 0;
    const st = pset(), t = dayTimes(dayOff), base = new Date(); base.setDate(base.getDate() + dayOff);
    const back = h('button', { class: 'back', type: 'button', onclick: () => { stopPrayer(); homeView(); } }, '‹ Start');
    const seg = h('div', { class: 'seg', role: 'tablist' },
      h('button', { type: 'button', class: dayOff ? '' : 'on', onclick: () => prayerView(0) }, 'Heute'),
      h('button', { type: 'button', class: dayOff ? 'on' : '', onclick: () => prayerView(1) }, 'Morgen'));
    // Nächstes Gebet: groß, mit Countdown und Fortschritt seit dem letzten
    const np = nextPrayer(), bar = h('i'), cnt = h('span', { class: 'pu' }), nm = h('span', { class: 'pnm' }), tm = h('b', {}), tag = h('em', { class: 'ptag' });
    const upd = () => {
      const n = nextPrayer(), p = prevPrayer();
      nm.textContent = n.name; tm.textContent = clock(n.at); tag.textContent = n.day ? 'morgen' : ''; tag.hidden = !n.day;
      cnt.textContent = untilText(n.at);
      bar.style.width = Math.round(Math.min(1, Math.max(0, (Date.now() - p.at) / (n.at - p.at))) * 100) + '%';
    };
    const nextCard = h('div', { class: 'pnext' }, h('div', { class: 'pl' }, 'Nächstes Gebet', tag), h('div', { class: 'pn' }, nm, tm), cnt, h('div', { class: 'pbar' }, bar));
    upd(); prTimer = setInterval(() => { upd(); }, 15000);
    // Tageszeiten: eine Zeile pro Gebet, Arabisch klein daneben
    const pp = prevPrayer(), list = h('div', { class: 'ptimes' });
    for (const k of PKEYS) {
      const isNext = !dayOff && !np.day && k === np.key, isNow = !dayOff && !pp.yesterday && k === pp.key, past = !dayOff && t[k] < Date.now() && !isNow;
      list.append(h('div', { class: 'prow' + (isNext ? ' on' : '') + (isNow ? ' now' : '') + (past ? ' past' : '') + (k === 'sunrise' ? ' sun' : '') },
        h('span', { class: 'pnm' }, Prayer.NAMES[k], h('small', { lang: 'ar', dir: 'rtl' }, PAR[k])),
        isNow ? h('em', {}, 'jetzt') : isNext ? h('em', { class: 'nx' }, 'als Nächstes') : null,
        h('b', {}, clock(t[k]))));
    }
    // Qibla
    const q = Prayer.qibla(st.lat, st.lon), km = Prayer.distanceKm(st.lat, st.lon);
    const cv = h('canvas', { class: 'compass', 'aria-label': 'Qibla-Kompass' });
    const status = h('div', { class: 'cstat' }, 'Die rosa Nadel zeigt nach Mekka');
    const startBtn = h('button', { class: 'btn ghost', type: 'button' }, 'Kompass starten');
    startBtn.onclick = async () => {
      const ok = compass && await compass.enable();
      if (!ok) { status.textContent = 'Kompass nicht verfügbar – Richtung: ' + Math.round(q) + '° von Norden'; return; }
      startBtn.hidden = true; status.textContent = 'Handy flach halten und drehen, bis die Nadel zur Marke oben zeigt';
    };
    const qcard = h('div', { class: 'qcard' }, cv, status,
      h('div', { class: 'qchips' }, h('span', {}, 'Qibla ', h('b', {}, Math.round(q) + '°')), h('span', {}, 'Mekka ', h('b', {}, Math.round(km).toLocaleString('de-DE') + ' km'))),
      startBtn);
    const setRow = h('button', { class: 'row', type: 'button', onclick: () => { stopPrayer(); prayerSettings(); } },
      h('span', { class: 'tx' }, h('span', { class: 'ti' }, 'Ort & Feinabgleich'), h('span', { class: 'pv' }, st.name + ' · Asr ' + (st.asr === 2 ? 'Hanafi' : 'Standard'))), h('span', { class: 'dt' }, '›'));
    show(back,
      h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Gebet'), h('p', {}, base.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' }) + (hijri(base) ? ' · ' + hijri(base) : ''))), seg),
      dayOff ? null : nextCard, list,
      h('div', { class: 'sec' }, h('h2', {}, 'Qibla')), qcard,
      h('div', { class: 'list pset' }, setRow));
    compass = startCompass(cv, q, found => { status.textContent = found ? 'Qibla gefunden' : 'Handy flach halten und drehen, bis die Nadel zur Marke oben zeigt'; status.classList.toggle('found', found); });
    const c = compass;
    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting) && c === compass) { c.play(); io.disconnect(); } }, { threshold: 0.5 });
      io.observe(cv);
    } else c.play();
    cv.onclick = () => { if (!c.live) c.play(); };
  }
  function prayerSettings() {
    screen = 'prayer'; dock('');
    const st = pset(); st.off = st.off || {};
    const back = h('button', { class: 'back', type: 'button', onclick: () => prayerView() }, '‹ Gebet');
    const rows = h('div', { class: 'ptimes' });
    const draw = () => {
      rows.textContent = ''; const tt = dayTimes(0);
      for (const k of PKEYS) {
        const v = st.off[k] || 0;
        const minus = h('button', { class: 'adj', type: 'button', 'aria-label': Prayer.NAMES[k] + ' eine Minute früher', onclick: async () => { st.off[k] = v - 1; await Vault.save(); draw(); } }, '−');
        const plus = h('button', { class: 'adj', type: 'button', 'aria-label': Prayer.NAMES[k] + ' eine Minute später', onclick: async () => { st.off[k] = v + 1; await Vault.save(); draw(); } }, '+');
        rows.append(h('div', { class: 'prow' }, h('span', {}, Prayer.NAMES[k]), h('span', { class: 'adjw' }, minus, h('b', {}, clock(tt[k])), plus), h('small', { class: 'o' }, (v > 0 ? '+' : '') + v)));
      }
    };
    draw();
    const asrBtn = h('button', { class: 'btn ghost', type: 'button' }, 'Asr: ' + (st.asr === 2 ? 'Hanafi (später)' : 'Standard (Schafii)'));
    asrBtn.onclick = async () => { st.asr = st.asr === 2 ? 1 : 2; await Vault.save(); prayerSettings(); };
    const locBtn = h('button', { class: 'btn ghost', type: 'button' }, 'Aktuellen Standort verwenden');
    const err = h('div', { class: 'err' });
    locBtn.onclick = () => {
      if (!navigator.geolocation) { err.textContent = 'Standort nicht verfügbar.'; return; }
      externalUntil = Date.now() + 60000;
      navigator.geolocation.getCurrentPosition(async p => {
        externalUntil = 0;
        st.lat = Math.round(p.coords.latitude * 1000) / 1000; st.lon = Math.round(p.coords.longitude * 1000) / 1000; st.name = 'Eigener Standort';
        await Vault.save(); say('Standort übernommen (auf ~100 m gerundet, verschlüsselt gespeichert).', 3500); prayerSettings();
      }, () => { externalUntil = 0; err.textContent = 'Standort wurde nicht freigegeben.'; }, { enableHighAccuracy: false, timeout: 15000 });
    };
    const resetBtn = h('button', { class: 'btn ghost', type: 'button', onclick: async () => { st.lat = Prayer.DEFAULT.lat; st.lon = Prayer.DEFAULT.lon; st.name = Prayer.DEFAULT.name; await Vault.save(); prayerSettings(); } }, 'Zurück auf ' + Prayer.DEFAULT.name);
    show(back, h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Feinabgleich'), h('p', {}, 'Minuten an die Zeiten deiner Masjid anpassen'))),
      rows, asrBtn, h('div', { class: 'sec' }, h('h2', {}, 'Ort')), h('div', { class: 'note' }, 'Aktuell: ' + st.name + ' (' + st.lat.toFixed(3) + ', ' + st.lon.toFixed(3) + '). Der Ort wird nur verschlüsselt im Labor gespeichert und nie gesendet.'),
      locBtn, err, resetBtn);
  }

  /* ---------- Routine: tägliche Anwendungen abhaken (z. B. Minoxidil früh/abends, Melatonin abends) ---------- */
  const RT_COL = { blau: [80, 150, 240], rose: [226, 70, 136], gold: [236, 186, 96], lila: [176, 124, 236], mint: [96, 210, 170] };
  const MON = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'], WDS = ['MO', 'DI', 'MI', 'DO', 'FR', 'SA', 'SO'];
  const hm = () => { const n = new Date(); return String(n.getHours()).padStart(2, '0') + ':' + String(n.getMinutes()).padStart(2, '0'); };
  function rtData() {
    const d = Vault.data;
    if (!d.routine || typeof d.routine !== 'object' || !Array.isArray(d.routine.items)) d.routine = { items: [
      { id: uid(), name: 'Minoxidil', col: 'blau', slots: [{ k: uid(), label: 'Früh', time: '08:00' }, { k: uid(), label: 'Abend', time: '21:30' }] },
      { id: uid(), name: 'Melatonin', col: 'lila', slots: [{ k: uid(), label: 'Abend', time: '22:30' }] }], log: {}, sel: null };
    if (!d.routine.log || typeof d.routine.log !== 'object') d.routine.log = {};
    return d.routine;
  }
  const rtCol = it => Object.hasOwn(RT_COL, it.col) ? RT_COL[it.col] : RT_COL.blau;
  const rtDay = (k, it) => { const L = rtData().log; return (L[k] && L[k][it.id]) || {}; };
  const rtFrac = (k, it) => { const r = rtDay(k, it); return it.slots.length ? it.slots.filter(s => r[s.k]).length / it.slots.length : 0; };
  async function rtToggle(k, it, s) {
    const L = rtData().log, day = L[k] || (L[k] = {}), r = day[it.id] || (day[it.id] = {});
    if (r[s.k]) delete r[s.k]; else r[s.k] = k === iso(Date.now()) ? hm() : '✓';
    if (!Object.keys(r).length) delete day[it.id]; if (!Object.keys(day).length) delete L[k];
    await Vault.save(); return !!(L[k] && L[k][it.id] && L[k][it.id][s.k]);
  }
  function rtStreak(it) { const d = dayStart(Date.now()); if (rtFrac(iso(d), it) < 1) d.setDate(d.getDate() - 1); let n = 0; while (rtFrac(iso(d), it) >= 1 && n < 5000) { n++; d.setDate(d.getDate() - 1); } return n; }
  function rtMonth(it) { const t = dayStart(Date.now()), d = new Date(t.getFullYear(), t.getMonth(), 1); let a = 0, b = 0; for (; d <= t; d.setDate(d.getDate() + 1)) { b += it.slots.length; a += rtFrac(iso(d), it) * it.slots.length; } return b ? Math.round(a / b * 100) : 0; }
  const rtTotal = it => { let n = 0; for (const day of Object.values(rtData().log)) { const r = day[it.id]; if (r) n += it.slots.filter(s => r[s.k]).length; } return n; };
  function dayFill(el, f, rgb, it, r) {
    const c = 'rgba(' + rgb.join(',') + ',';
    if (f >= 1) { el.style.cssText = 'background:linear-gradient(135deg,' + c + '.95),' + c + '.6));color:#fff;border-color:transparent;box-shadow:0 0 12px ' + c + '.35)'; return; }
    if (f <= 0) return;
    if (it.slots.length === 2) { const first = !!r[it.slots[0].k]; el.style.cssText = 'background:linear-gradient(135deg,' + (first ? c + '.7) 0 50%,transparent 50%' : 'transparent 50%,' + c + '.7) 50%') + ')'; return; }
    el.style.cssText = 'background:linear-gradient(0deg,' + c + '.6) ' + Math.round(f * 100) + '%,transparent ' + Math.round(f * 100) + '%)';
  }
  let rtMonthOff = 0, rtPick = null, rtHero = null;
  function routineView(keep) {
    screen = 'routine'; killHero(); stopPrayer(); dock('');
    if (keep !== true || !rtHero || !art || art.K !== rtHero.K) { stopArt(); const K = Art.bottle(); rtHero = { K, wrap: heroArt(K, 'bottle') }; }
    const R = rtData(), items = R.items, today = iso(Date.now());
    if (!items.find(i => i.id === R.sel)) R.sel = items[0] ? items[0].id : null;
    const it = items.find(i => i.id === R.sel);
    const bottle = rtHero.K, hero = rtHero.wrap;
    // Heute: jede Routine mit ihren Zeitpunkten als Knöpfe
    const todayBox = h('div', { class: 'rtoday' });
    for (const x of items) {
      const rgb = rtCol(x), r = rtDay(today, x);
      const chips = h('div', { class: 'rslots' });
      for (const s of x.slots) {
        const done = !!r[s.k];
        chips.append(h('button', { class: 'rslot' + (done ? ' done' : ''), type: 'button', style: '--c:' + rgb.join(','), onclick: async () => { const on = await rtToggle(today, x, s); if (on) { bottle.ping && bottle.ping(); say(x.name + ' · ' + s.label + ' erledigt'); } routineView(true); } },
          h('span', { class: 'k' }, s.label + ' · ' + s.time), h('span', { class: 'v' }, done ? (r[s.k] === '✓' ? 'erledigt' : 'um ' + r[s.k]) : 'antippen')));
      }
      todayBox.append(h('div', { class: 'ritem' }, h('div', { class: 'rname' }, h('i', { class: 'dot', style: 'background:rgb(' + rgb.join(',') + ');box-shadow:0 0 10px rgba(' + rgb.join(',') + ',.6)' }), x.name,
        h('button', { class: 'linkbtn', type: 'button', onclick: () => routineEdit(x.id) }, 'bearbeiten')), chips));
    }
    if (!items.length) todayBox.append(h('div', { class: 'empty' }, 'Noch keine Routine. Tipp auf „Routine hinzufügen“.'));
    const parts = [h('button', { class: 'back', type: 'button', onclick: () => { stopArt(); homeView(); } }, '‹ Start'),
      h('div', { class: 'head' }, h('div', {}, h('h1', {}, 'Routine'), h('p', {}, new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })))),
      hero, h('div', { class: 'sec' }, h('h2', {}, 'Heute')), todayBox];
    if (it) {
      // Auswahl, welche Routine im Kalender gezeigt wird
      const tabs = h('div', { class: 'seg rtabs' }); for (const x of items) tabs.append(h('button', { type: 'button', class: x.id === it.id ? 'on' : '', onclick: async () => { R.sel = x.id; rtPick = null; await Vault.save(); routineView(true); } }, x.name));
      const rgb = rtCol(it), now = new Date(), view0 = new Date(now.getFullYear(), now.getMonth() + rtMonthOff, 1), tday = dayStart(Date.now());
      const grid = h('div', { class: 'rgrid' }); WDS.forEach(w => grid.append(h('div', { class: 'wd' }, w)));
      const first = (view0.getDay() + 6) % 7, days = new Date(view0.getFullYear(), view0.getMonth() + 1, 0).getDate();
      for (let i = 0; i < first; i++) grid.append(h('div', { class: 'rday out' }));
      for (let n = 1; n <= days; n++) {
        const d = new Date(view0.getFullYear(), view0.getMonth(), n), k = iso(d), fut = d > tday;
        const el = h('button', { class: 'rday' + (k === today ? ' today' : '') + (fut ? ' fut' : '') + (k === rtPick ? ' pick' : ''), type: 'button' }, String(n));
        el.disabled = fut;
        dayFill(el, rtFrac(k, it), rgb, it, rtDay(k, it));
        if (!fut) el.onclick = () => { rtPick = rtPick === k ? null : k; routineView(true); };
        grid.append(el);
      }
      const nav = h('div', { class: 'rnav' }, h('button', { type: 'button', onclick: () => { rtMonthOff--; rtPick = null; routineView(true); } }, '‹'),
        h('b', {}, MON[view0.getMonth()] + ' ' + view0.getFullYear()),
        h('button', { type: 'button', class: rtMonthOff >= 0 ? 'off' : '', onclick: () => { if (rtMonthOff < 0) { rtMonthOff++; rtPick = null; routineView(true); } } }, '›'));
      let pick = null;
      if (rtPick) {
        const pd = new Date(rtPick + 'T12:00:00'), r = rtDay(rtPick, it), ch = h('div', { class: 'rslots' });
        for (const s of it.slots) ch.append(h('button', { class: 'rslot' + (r[s.k] ? ' done' : ''), type: 'button', style: '--c:' + rgb.join(','), onclick: async () => { await rtToggle(rtPick, it, s); routineView(true); } }, h('span', { class: 'k' }, s.label), h('span', { class: 'v' }, r[s.k] ? 'erledigt' : 'nachtragen')));
        pick = h('div', { class: 'rpick' }, h('div', { class: 'pl' }, pd.toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })), ch);
      }
      const stats = h('div', { class: 'rstats' }, h('div', {}, h('b', {}, String(rtStreak(it))), h('span', {}, 'Tage in Folge')), h('div', {}, h('b', {}, rtMonth(it) + '%'), h('span', {}, 'dieser Monat')), h('div', {}, h('b', {}, String(rtTotal(it))), h('span', {}, 'insgesamt')));
      parts.push(h('div', { class: 'sec' }, h('h2', {}, 'Verlauf')), items.length > 1 ? tabs : null, h('div', { class: 'rcal' }, nav, grid, pick, stats));
    }
    // Erinnerungen über den Kalender des Handys (ohne Server)
    const icsBtn = h('button', { class: 'btn ghost', type: 'button', onclick: routineIcs }, 'Erinnerungen in den Kalender');
    parts.push(h('button', { class: 'btn ghost', type: 'button', onclick: () => routineEdit(null) }, 'Routine hinzufügen'),
      h('div', { class: 'sec' }, h('h2', {}, 'Erinnerung')),
      h('div', { class: 'note' }, 'Das Labor kann dich nicht erinnern, wenn es zu ist. Darum legt dieser Knopf für jeden Zeitpunkt einen täglichen Termin mit Hinweis im Kalender deines Handys an – ohne Server. Im Titel steht nur „Routine“. Danach die Datei öffnen und „Alle hinzufügen“ tippen.'), icsBtn);
    show(h('div', { class: 'room r-routine' }, ...parts));
  }
  async function routineIcs() {
    const R = rtData(), d = new Date(), ds = iso(d).replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = [];
    R.items.forEach((it, i) => it.slots.forEach((s, j) => {
      const [hh, mm] = (s.time || '08:00').split(':'), title = 'Routine' + (R.items.length > 1 ? ' ' + (i + 1) : '') + ' · ' + s.label;
      ev.push(['BEGIN:VEVENT', 'UID:labor-routine-' + it.id + '-' + s.k + '@labor', 'DTSTAMP:' + stamp, 'DTSTART:' + ds + 'T' + hh.padStart(2, '0') + mm.padStart(2, '0') + '00', 'DURATION:PT5M', 'RRULE:FREQ=DAILY',
        'SUMMARY:' + title.replace(/[,;\\]/g, ' '), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Routine', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT'].join('\r\n'));
    }));
    if (!ev.length) { say('Noch keine Zeiten eingetragen.'); return; }
    const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Labor//Routine//DE', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR'].join('\r\n');
    const file = new File([text], 'routine.ics', { type: 'text/calendar' });
    externalUntil = Date.now() + 120000;
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); }
      say('Kalenderdatei erstellt. Öffnen und „Alle hinzufügen“ tippen.', 4000);
    } catch (e) { if (e.name !== 'AbortError') say('Konnte die Datei nicht erstellen.'); }
    externalUntil = 0;
  }
  function routineEdit(id) {
    screen = 'routine'; stopArt(); dock('');
    const R = rtData(), it = id ? R.items.find(i => i.id === id) : null;
    const draft = it ? { name: it.name, col: it.col, slots: it.slots.map(s => ({ ...s })) } : { name: '', col: 'rose', slots: [{ k: uid(), label: 'Abend', time: '21:00' }] };
    const name = h('input', { class: 'field', type: 'text', placeholder: 'Name, z. B. Melatonin', maxlength: '40', value: draft.name });
    const slotBox = h('div', { class: 'rslotedit' }), cols = h('div', { class: 'rcols' });
    const drawSlots = () => {
      slotBox.textContent = '';
      draft.slots.forEach((s, i) => {
        const lab = h('input', { class: 'field', type: 'text', maxlength: '16', value: s.label, placeholder: 'Bezeichnung' }), tim = h('input', { class: 'field', type: 'time', value: s.time });
        lab.oninput = () => { s.label = lab.value; }; tim.oninput = () => { s.time = tim.value; };
        slotBox.append(h('div', { class: 'rsl' }, lab, tim, draft.slots.length > 1 ? h('button', { class: 'adj', type: 'button', 'aria-label': 'Zeitpunkt entfernen', onclick: () => { draft.slots.splice(i, 1); drawSlots(); } }, '−') : null));
      });
      if (draft.slots.length < 4) slotBox.append(h('button', { class: 'linkbtn', type: 'button', onclick: () => { draft.slots.push({ k: uid(), label: 'Zeitpunkt', time: '12:00' }); drawSlots(); } }, '+ weiterer Zeitpunkt'));
    };
    const drawCols = () => { cols.textContent = ''; for (const [k, rgb] of Object.entries(RT_COL)) cols.append(h('button', { class: 'rcol' + (draft.col === k ? ' on' : ''), type: 'button', 'aria-label': k, style: 'background:rgb(' + rgb.join(',') + ')', onclick: () => { draft.col = k; drawCols(); } })); };
    drawSlots(); drawCols();
    const err = h('div', { class: 'err' });
    const save = h('button', { class: 'btn', type: 'button', onclick: async () => {
      draft.name = name.value.trim(); if (!draft.name) { err.textContent = 'Bitte einen Namen eingeben.'; return; }
      draft.slots = draft.slots.filter(s => /^\d\d:\d\d$/.test(s.time)).map(s => ({ k: s.k, label: (s.label || 'Zeitpunkt').trim().slice(0, 16), time: s.time }));
      if (!draft.slots.length) { err.textContent = 'Mindestens ein Zeitpunkt mit Uhrzeit.'; return; }
      if (it) Object.assign(it, draft); else { const n = { id: uid(), ...draft }; R.items.push(n); R.sel = n.id; }
      await Vault.save(); routineView();
    } }, 'Speichern');
    let arm = 0;
    const del = it ? h('button', { class: 'btn ghost', type: 'button', onclick: async e => {
      if (Date.now() - arm > 3000) { arm = Date.now(); e.currentTarget.textContent = 'Nochmal tippen – Verlauf wird gelöscht'; return; }
      R.items.splice(R.items.indexOf(it), 1); for (const day of Object.values(R.log)) delete day[it.id]; await Vault.save(); routineView();
    } }, 'Löschen') : null;
    show(h('div', { class: 'room r-routine' }, h('button', { class: 'back', type: 'button', onclick: () => routineView() }, '‹ Routine'),
      h('div', { class: 'head' }, h('div', {}, h('h1', {}, it ? 'Bearbeiten' : 'Neue Routine'), h('p', {}, 'Name, Zeitpunkte und Farbe'))),
      h('div', { class: 'sec' }, h('h2', {}, 'Name')), name, h('div', { class: 'sec' }, h('h2', {}, 'Zeitpunkte')), slotBox, h('div', { class: 'sec' }, h('h2', {}, 'Farbe')), cols, err, save, del));
  }

  /* ---------- Konsole ---------- */
  const con = $('con'), out = $('out'), cmd = $('cmd');
  function print(t, cls) { const d = h('div', { class: 'l' + (cls ? ' ' + cls : '') }, t); out.append(d); requestAnimationFrame(() => { $('cscroll').scrollTop = 1e9; }); return d; }
  function openConsole() {
    if (!Vault.open) return;
    killHero(); stopArt(); $('appv').hidden = true; con.hidden = false; out.textContent = '';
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
    [['notizen', 'alle Notizen'], ['neu', 'neue Notiz'], ['gebet', 'Gebetszeiten & Qibla'], ['routine', 'Routine abhaken'], ['abos', 'Abo-Übersicht'], ['standort', 'iPhone-Standort (nur PC)'], ['such <wort>', 'in Notizen suchen'], ['dateien', 'Dateien-Raum öffnen'], ['info', 'Sicherheitsdaten'],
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
      case 'abos': con.hidden = true; $('appv').hidden = false; aboView(); break;
      case 'gebet': case 'qibla': con.hidden = true; $('appv').hidden = false; prayerView(0); break;
      case 'routine': con.hidden = true; $('appv').hidden = false; routineView(); break;
      case 'standort': con.hidden = true; $('appv').hidden = false; standortView(); break;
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
