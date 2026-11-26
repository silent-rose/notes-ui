'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const stage = $('stage'), term = $('term'), scroller = $('scroll'), out = $('out'), cmd = $('cmd'), ps = $('ps'), chips = $('chips');
  const ed = $('ed'), edTitle = $('edTitle'), edBody = $('edBody'), edState = $('edState'), fileIn = $('file');
  const LOCK_MS = 60000;
  const HOME = 'PS C:\\Labor>';

  /* ---------- Ausgabe (nur textContent, nie innerHTML) ---------- */
  function scrollDown() { requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight; }); }
  function print(text = '', cls = '') {
    const d = document.createElement('div');
    d.className = 'l' + (cls ? ' ' + cls : '');
    d.textContent = text;
    out.appendChild(d); scrollDown();
    return d;
  }
  function span(text, cls) { const s = document.createElement('span'); s.className = cls; s.textContent = text; return s; }
  function clear() { out.textContent = ''; }

  /* ---------- Eingabezeile ---------- */
  let handler = null, secret = false, busyTimer = null;
  function ask(label, opts) {
    ps.textContent = label;
    secret = !!opts.secret;
    cmd.type = secret ? 'password' : 'text';
    cmd.value = '';
    cmd.disabled = false;
    handler = opts.on;
    setChips(opts.chips || []);
    $('line').hidden = false;
    scrollDown();
  }
  function setChips(list) {
    chips.textContent = '';
    for (const c of list) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = c.label;
      if (c.danger) b.className = 'danger';
      b.addEventListener('click', e => { e.preventDefault(); c.run(); });
      chips.appendChild(b);
    }
  }
  const toggleChip = { label: 'anzeigen', run() { cmd.type = cmd.type === 'password' ? 'text' : 'password'; cmd.focus(); } };

  cmd.addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !handler) return;
    e.preventDefault();
    const v = cmd.value;
    print(ps.textContent + ' ' + (secret ? '•'.repeat(Math.min(12, v.length)) : v), 'dim');
    cmd.value = '';
    const h = handler; h(v);
  });

  function busy(text) {
    handler = null; cmd.disabled = true; cmd.value = ''; setChips([]); $('line').hidden = true;
    const line = print('', 'pk'); const f = '|/-\\'; let i = 0; const t0 = Date.now();
    busyTimer = setInterval(() => { line.textContent = '[' + f[i++ % 4] + '] ' + text + '  ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s'; }, 120);
    return () => { clearInterval(busyTimer); busyTimer = null; line.remove(); };
  }

  /* ---------- Sperre ---------- */
  let last = Date.now(), locking = false;
  const touch = () => { last = Date.now(); };
  ['pointerdown', 'keydown', 'input', 'scroll'].forEach(ev => addEventListener(ev, touch, { capture: true, passive: true }));
  setInterval(() => { if (Vault.open && Date.now() - last > LOCK_MS) lock(); }, 3000);

  async function lock() {
    if (locking) return; locking = true;
    document.body.classList.add('veil');
    try { await Promise.race([flush(), new Promise(r => setTimeout(r, 1500))]); } catch (_) {}
    location.reload();   // Seite neu laden = alle Schlüssel aus dem Speicher werfen
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      document.body.classList.add('veil');
      if (Vault.open) lock(); else cmd.value = '';
    } else if (!Vault.open) document.body.classList.remove('veil');
  });
  addEventListener('pagehide', () => { if (Vault.open) document.body.classList.add('veil'); });

  /* ---------- Start ---------- */
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  playRose(start);

  async function start() {
    stage.hidden = true; term.hidden = false;
    print('Windows PowerShell', '');
    print('Copyright (C) Labor. Alle Rechte vorbehalten.', '');
    print('');
    const standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
    if (!standalone) {
      print('! Du bist im normalen Safari-Tab.', 'warn');
      print('  Teilen → "Zum Home-Bildschirm" und nur von dort öffnen.', 'warn');
      print('  Im Tab darf Safari Daten nach 7 Tagen ohne Besuch löschen.', 'warn');
      print('');
    }
    let ex = false;
    try { ex = await Vault.exists(); } catch (_) { print('Speicher nicht verfügbar (privates Surfen?).', 'err'); return; }
    if (ex) askUnlock(); else noVault();
  }

  function noVault() {
    print('Kein Tresor auf diesem Gerät.');
    ask(HOME, {
      chips: [{ label: 'einrichten', run: setup }, { label: 'backup einspielen', run: importFlow }],
      on: v => { v = v.trim().toLowerCase(); if (v === 'einrichten') setup(); else if (v === 'import') importFlow(); else { print('Tippe "einrichten" oder "import".', 'dim'); noVault(); } }
    });
  }

  /* ---------- Passphrase anzeigen + bestätigen (Einrichtung & Wechsel) ---------- */
  function showPass(onConfirmed, intro) {
    const pass = Vault.newPassphrase();
    const block = [];
    if (intro) block.push(print(intro));
    block.push(print('Deine Passphrase (' + Vault.WORDS + ' Wörter, ~' + Vault.BITS + ' Bit Zufall):'));
    block.push(print(pass, 'pp'));
    block.push(print('Auf Papier schreiben. Nicht abfotografieren, nicht in Notizen, nicht in iCloud.', 'warn'));
    block.push(print('Ohne sie sind die Daten für immer weg – auch für dich.', 'warn'));
    ask(HOME, {
      chips: [
        { label: 'aufgeschrieben', run: () => { block.forEach(n => n.remove()); confirmPass(pass, onConfirmed, 0); } },
        { label: 'neu würfeln', run: () => { block.forEach(n => n.remove()); showPass(onConfirmed, intro); } },
        { label: 'abbrechen', run: () => { block.forEach(n => n.remove()); location.reload(); } }
      ],
      on: v => { if (v.trim().toLowerCase() === 'aufgeschrieben') { block.forEach(n => n.remove()); confirmPass(pass, onConfirmed, 0); } else print('Tippe auf "aufgeschrieben", wenn sie auf Papier steht.', 'dim'); }
    });
  }
  function confirmPass(pass, onConfirmed, tries) {
    print('Zur Kontrolle: Passphrase abtippen (Leerzeichen zwischen den Wörtern).');
    ask('Passphrase:', {
      secret: true, chips: [toggleChip, { label: 'nochmal zeigen', run: () => showPassAgain(pass, onConfirmed) }],
      on: v => {
        if (Vault.norm(v) === Vault.norm(pass)) onConfirmed(pass);
        else { print('Stimmt nicht überein.', 'err'); if (tries >= 2) showPassAgain(pass, onConfirmed); else confirmPass(pass, onConfirmed, tries + 1); }
      }
    });
  }
  function showPassAgain(pass, onConfirmed) {
    const n = print(pass, 'pp');
    ask(HOME, { chips: [{ label: 'weiter', run: () => { n.remove(); confirmPass(pass, onConfirmed, 0); } }], on: () => { n.remove(); confirmPass(pass, onConfirmed, 0); } });
  }

  function setup() {
    showPass(async pass => {
      const done = busy('Schlüssel wird abgeleitet (Argon2id)…');
      try {
        const r = await Vault.create(pass, m => { /* Stufe */ });
        done();
        shell(true);
        print('Tresor angelegt. Argon2id ' + (r.m / 1024) + ' MiB · ' + (r.ms / 1000).toFixed(1) + ' s.', 'ok');
      } catch (e) { done(); print('Fehler: ' + e.message, 'err'); noVault(); }
    });
  }

  /* ---------- Entsperren ---------- */
  function askUnlock() {
    ask('Passphrase:', {
      secret: true,
      chips: [toggleChip, { label: 'backup sichern', run: exportFlow }, { label: 'backup einspielen', run: importFlow }],
      on: async v => {
        if (!v.trim()) { askUnlock(); return; }
        const done = busy('Entschlüssele…');
        try { await Vault.unlock(v); done(); shell(true); }
        catch (e) {
          done();
          if (e.message === 'falsch') print('Falsch.', 'err');
          else if (e.message === 'mem') print('Zu wenig Arbeitsspeicher. Andere Apps schließen und nochmal.', 'err');
          else print('Fehler: ' + e.message, 'err');
          askUnlock();
        }
      }
    });
  }

  /* ---------- Backup ---------- */
  async function exportFlow() {
    try {
      const text = await Vault.exportText();
      const d = new Date().toISOString().slice(0, 10);
      const file = new File([text], 'backup-' + d + '.json', { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file] });
      } else {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(file); a.download = file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      }
      print('Backup erstellt. Es ist verschlüsselt und braucht die Passphrase.', 'ok');
      print('Am besten auf einen USB-Stick oder PC, nicht in iCloud.', 'dim');
    } catch (e) { if (e.name !== 'AbortError') print('Backup fehlgeschlagen: ' + e.message, 'err'); }
  }

  function importFlow() {
    fileIn.value = '';
    fileIn.onchange = async () => {
      const f = fileIn.files && fileIn.files[0];
      if (!f) return;
      if (f.size > 20 * 1024 * 1024) { print('Datei zu groß.', 'err'); return; }
      const text = await f.text();
      const go = () => ask('Passphrase des Backups:', {
        secret: true, chips: [toggleChip, { label: 'abbrechen', run: () => location.reload() }],
        on: async v => {
          const done = busy('Prüfe Backup…');
          try { await Vault.importText(text, v); done(); shell(true); print('Backup eingespielt.', 'ok'); }
          catch (e) { done(); print(e.message === 'falsch' ? 'Falsch.' : 'Fehler: ' + e.message, 'err'); go(); }
        }
      });
      if (await Vault.exists()) {
        print('Achtung: Der Tresor auf diesem Gerät wird durch das Backup ERSETZT.', 'warn');
        ask('Tippe JA:', { on: v => { if (v.trim() === 'JA') go(); else location.reload(); } });
      } else go();
    };
    fileIn.click();
  }

  /* ---------- Shell ---------- */
  const notes = () => Vault.data.notes;
  function shell(first) {
    if (first) {
      clear();
      print('Tresor offen. Sperrt sich nach ' + LOCK_MS / 1000 + ' s ohne Eingabe und beim Verlassen der App.', 'ok');
      print('');
      list();
    }
    ask(HOME, {
      chips: [{ label: 'neu', run: () => edit(null) }, { label: 'notizen', run: () => { list(); shell(); } },
        { label: 'sperren', run: lock }, { label: 'hilfe', run: () => { help(); shell(); } }],
      on: run
    });
  }
  function help() {
    print('Befehle:', 'pk');
    [['notizen', 'alle Notizen anzeigen'], ['neu', 'neue Notiz'], ['<nummer>', 'Notiz öffnen, z. B. 2'],
     ['such <wort>', 'in Notizen suchen'], ['sperren', 'sofort sperren'], ['passwort', 'neue Passphrase'],
     ['info', 'Sicherheitsdaten'], ['backup', 'wie Backups gehen'], ['cls', 'Bildschirm leeren'], ['zerstoeren', 'Tresor endgültig löschen']]
      .forEach(([c, d]) => print('  ' + c.padEnd(12) + d));
  }
  function list(filter) {
    const all = notes().map((n, i) => [n, i]).sort((a, b) => b[0].u - a[0].u);
    const shown = filter ? all.filter(([n]) => (n.t + '\n' + n.b).toLowerCase().includes(filter)) : all;
    if (!all.length) { print('Noch keine Notizen. Tippe "neu".', 'dim'); return; }
    if (!shown.length) { print('Nichts gefunden.', 'dim'); return; }
    shown.forEach(([n]) => {
      const nr = notes().indexOf(n) + 1;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'l';
      b.appendChild(span('[' + nr + '] ', 'n'));
      b.appendChild(document.createTextNode((n.t || (n.b.split('\n')[0] || 'ohne Titel')).slice(0, 60) + '  '));
      b.appendChild(span(new Date(n.u).toLocaleDateString('de-DE'), 'd'));
      b.addEventListener('click', () => edit(n));
      out.appendChild(b);
    });
    scrollDown();
  }
  function run(v) {
    const s = v.trim(), low = s.toLowerCase();
    const [c, ...rest] = low.split(/\s+/);
    const arg = rest.join(' ');
    if (!s) return shell();
    if (/^\d+$/.test(c)) { const n = notes()[parseInt(c, 10) - 1]; if (n) return edit(n); print('Gibt es nicht.', 'err'); return shell(); }
    switch (c) {
      case 'hilfe': case 'help': case '?': help(); break;
      case 'notizen': case 'ls': case 'dir': list(); break;
      case 'neu': case 'new': return edit(null);
      case 'öffne': case 'oeffne': case 'open': { const n = notes()[parseInt(arg, 10) - 1]; if (n) return edit(n); print('Gibt es nicht.', 'err'); break; }
      case 'such': case 'suche': case 'find': if (!arg) print('such <wort>', 'dim'); else list(arg); break;
      case 'sperren': case 'lock': case 'exit': return lock();
      case 'cls': case 'clear': clear(); break;
      case 'info': return info();
      case 'backup': print('Backups gibt es auf dem Sperrbildschirm (dort ist nichts entschlüsselt).', 'dim'); print('Tippe "sperren", dann "backup sichern".', 'dim'); break;
      case 'passwort': return changePass();
      case 'zerstoeren': case 'zerstören': return destroy();
      default: print('Unbekannter Befehl. "hilfe" zeigt alle.', 'err');
    }
    shell();
  }

  async function info() {
    const i = await Vault.info();
    print('Argon2id      ' + (i.m / 1024) + ' MiB · ' + i.t + ' Durchläufe · 1 Spur', '');
    print('Verschlüss.   AES-256-GCM, Schlüssel nicht exportierbar', '');
    print('Speichern     ' + i.n + '× · Tresor ' + i.size + ' KiB (aufgefüllt)', '');
    print('Ort           nur auf diesem Gerät, kein Server', '');
    print('Sperre        ' + LOCK_MS / 1000 + ' s / beim Verlassen', '');
    print('Grenzen: offenes Labor, Spyware auf dem Handy, manipuliertes Update.', 'dim');
    shell();
  }

  function changePass() {
    print('Neue Passphrase. Danach gilt nur noch die neue.', 'warn');
    showPass(async pass => {
      const done = busy('Neuer Schlüssel…');
      try { await Vault.changePass(pass); done(); print('Neue Passphrase aktiv. Alte Backups brauchen die alte.', 'ok'); }
      catch (e) { done(); print('Fehler: ' + e.message, 'err'); }
      shell();
    });
  }

  function destroy() {
    print('Löscht den Tresor auf diesem Gerät endgültig. Backups bleiben, wo sie sind.', 'warn');
    print('Hinweis: Flash-Speicher wird dabei nicht garantiert überschrieben – die Daten sind aber verschlüsselt.', 'dim');
    ask('Tippe ZERSTÖREN:', {
      chips: [{ label: 'abbrechen', run: () => shell() }],
      on: async v => {
        if (v.trim() !== 'ZERSTÖREN') { print('Abgebrochen.', 'dim'); return shell(); }
        await Vault.destroy(); location.reload();
      }
    });
  }

  /* ---------- Editor ---------- */
  let cur = null, dirty = false, saveT = null, delArmed = 0;
  function edit(n) {
    if (!n) { n = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), t: '', b: '', c: Date.now(), u: Date.now() }; notes().push(n); }
    cur = n; dirty = false;
    edTitle.value = n.t; edBody.value = n.b; edState.textContent = '';
    term.hidden = true; ed.hidden = false;
    (n.t || n.b ? edBody : edTitle).focus();
  }
  function changed() {
    if (!cur) return;
    cur.t = edTitle.value; cur.b = edBody.value; cur.u = Date.now(); dirty = true;
    edState.textContent = '…';
    clearTimeout(saveT); saveT = setTimeout(flush, 1200);
  }
  edTitle.addEventListener('input', changed);
  edBody.addEventListener('input', changed);
  async function flush() {
    clearTimeout(saveT);
    if (!dirty || !Vault.open) return;
    dirty = false;
    try { await Vault.save(); edState.textContent = 'gespeichert'; }
    catch (e) { dirty = true; edState.textContent = 'Fehler beim Speichern'; }
  }
  async function closeEditor() {
    if (cur && !cur.t.trim() && !cur.b.trim()) { const i = notes().indexOf(cur); if (i >= 0) notes().splice(i, 1); dirty = true; }
    await flush();
    cur = null; ed.hidden = true; term.hidden = false;
    clear(); list(); shell();
  }
  $('edBack').addEventListener('click', closeEditor);
  $('edDel').addEventListener('click', async () => {
    if (Date.now() - delArmed > 3000) { delArmed = Date.now(); edState.textContent = 'nochmal tippen = löschen'; return; }
    const i = notes().indexOf(cur); if (i >= 0) notes().splice(i, 1);
    dirty = true; cur = null; await flush();
    ed.hidden = true; term.hidden = false; clear(); print('Gelöscht.', 'dim'); list(); shell();
  });
})();
