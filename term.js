'use strict';
/* Labor – Terminal nach der Rose: Entsperren, Einrichten und Backup im PowerShell-Stil.
   Kennt keine Schlüssel selbst – alles Kryptografische kommt über opts herein. */
const Term = (() => {
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  function run(opts) {
    const stage = document.getElementById('stage'), box = document.getElementById('txt');
    box.className = 'term'; const cu = box.querySelector('.cursor'); if (cu) cu.remove(); let firstCmd = true;
    let alive = true, cur = null; // cur = aktives Eingabefeld
    const add = (cls, text) => { const d = document.createElement('div'); d.className = 'tl' + (cls ? ' t-' + cls : ''); if (text != null) d.textContent = text; box.append(d); box.scrollTop = box.scrollHeight; return d; };
    const blank = () => add('', '\u00a0');
    async function type(el, text, ms) { for (const ch of text) { if (!alive) return; el.textContent += ch; box.scrollTop = box.scrollHeight; await sleep(ms || 22); } }
    async function out(text, cls, ms) { const d = add(cls, ''); await type(d, text, ms || 7); return d; }
    async function cmd(text) { let d, c = document.createElement('span');
      if (firstCmd) { firstCmd = false; d = c; box.append(c); } else { d = add('cmd'); const p = document.createElement('span'); p.className = 't-ps'; p.textContent = 'PS C:\\Labor> '; d.append(p, c); } await sleep(260); await type(c, text, 45); await sleep(180); if (d === c) box.append(document.createTextNode('\n')); return d; }
    function prompt(label, kind) {
      return new Promise(res => {
        const d = add('in'), l = document.createElement('span'); l.textContent = label; l.className = 'lbl';
        const i = document.createElement('input'); i.type = kind || 'password'; i.autocomplete = 'off'; i.spellcheck = false;
        i.setAttribute('autocorrect', 'off'); i.setAttribute('autocapitalize', 'off'); i.setAttribute('enterkeyhint', 'go');
        d.append(l, i); cur = i; i.focus({ preventScroll: true }); setTimeout(() => { if (cur === i && document.activeElement !== i) i.focus({ preventScroll: true }); }, 30);
        i.onkeydown = e => { if (e.key !== 'Enter' || !i.value.trim()) return; e.preventDefault();
          const v = i.value; i.value = ''; i.remove(); cur = null;
          const m = document.createElement('span'); m.textContent = kind === 'text' ? v : '********'; m.className = 'echo'; d.append(m); res(v); };
      });
    }
    function choose(items) { // [[taste, text, wert]] – Rückgabe hat .cancel()
      let cancel;
      const p = new Promise(res => {
        const d = add('opts'); cancel = () => { removeEventListener('keydown', onk); d.querySelectorAll('button').forEach(b => b.disabled = true); };
        const done = v => { removeEventListener('keydown', onk); d.querySelectorAll('button').forEach(b => { b.disabled = true; b.classList.toggle('picked', b.dataset.v === String(v)); }); res(v); };
        for (const [k, t, v] of items) { const b = document.createElement('button'); b.type = 'button'; b.dataset.v = v; const s = document.createElement('b'); s.textContent = '[' + k + ']'; b.append(s, ' ' + t); b.onclick = () => done(v); d.append(b); }
        const onk = e => { if (cur) return; const it = items.find(x => x[0].toLowerCase() === e.key.toLowerCase() || (x[0] === 'Enter' && e.key === 'Enter')); if (it) { e.preventDefault(); done(it[2]); } };
        addEventListener('keydown', onk);
      });
      p.cancel = () => cancel(); return p;
    }
    function progress(label) { // läuft, bis stop() kommt
      const d = add('prog'); const l = document.createElement('span'); l.textContent = label + ' '; const b = document.createElement('span'); b.className = 'bar'; d.append(l, b);
      let k = 0; const tick = setInterval(() => { k++; const n = 18, p = k % (n * 2), pos = p < n ? p : n * 2 - p; b.textContent = '[' + Array.from({ length: n }, (_, j) => Math.abs(j - pos) < 3 ? '■' : '·').join('') + ']'; }, 70);
      return ok => { clearInterval(tick); b.textContent = ok ? '[' + '■'.repeat(18) + ']' : '[' + '·'.repeat(18) + ']'; };
    }
    stage.onpointerdown = e => { if (cur && e.target.tagName !== 'BUTTON') { e.preventDefault(); cur.focus({ preventScroll: true }); } };

    async function finishOpen(msg) {
      await out(msg, 'ok', 10); await sleep(550);
      alive = false; stage.onpointerdown = null; document.body.classList.add('t-out');
      await sleep(650); opts.onOpen();
    }

    async function unlockFlow(first) {
      if (first) { await cmd('Unlock-Labor'); await out('Tresor gefunden · AES-256-GCM · Argon2id', 'dim'); if (!opts.standalone) await out('WARNUNG: Du bist im normalen Browser-Tab. Öffne das Labor als App vom Home-Bildschirm – sonst darf der Browser die Daten löschen.', 'warn'); blank(); }
      for (;;) {
        const pass = prompt('Passphrase: ');
        const pick = choose([['B', 'Backup sichern', 'bak'], ['I', 'Backup einspielen', 'imp']]);
        const r = await Promise.race([pass.then(v => ({ v })), pick.then(c => ({ c }))]);
        pick.cancel();
        if (r.c === 'bak') { if (cur) cur.closest('.tl').remove(); cur = null; await opts.exportBackup(); await out('Backup erstellt (verschlüsselt). Dateien-Raum ist noch nicht enthalten.', 'dim'); blank(); continue; }
        if (r.c === 'imp') { if (cur) cur.closest('.tl').remove(); cur = null; return importFlow(); }
        if (opts.updateBlocked()) { await out('GESPERRT: Es kommt gerade eine neue Version. Erst bestätigen, dass du das warst.', 'err'); opts.showUpdate(); blank(); continue; }
        const stop = progress('Entschlüssele');
        try {
          await opts.unlock(r.v); stop(true);
          const st = opts.stand && opts.stand();
          if (st) { await out('Stand #' + st.n + (st.saved ? ' · zuletzt gespeichert ' + new Date(st.saved).toLocaleString('de-DE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''), 'dim');
            if (st.older) { await out('ACHTUNG: Dieser Tresor ist älter als der zuletzt gesehene Stand (#' + st.older.now + ' statt #' + st.older.seen + '). Wurde ein altes Backup zurückgespielt? Prüf, ob neuere Notizen fehlen.', 'warn');
              await choose([['Enter', 'verstanden, öffnen', 'ok']]); opts.ackOlder && opts.ackOlder(); } }
          return finishOpen('[OK] Tresor entsperrt. Willkommen zurück.');
        }
        catch (e) { stop(false); await out(e.message === 'falsch' ? '[FEHLER] Falsche Passphrase.' : e.message === 'mem' ? '[FEHLER] Zu wenig Arbeitsspeicher – andere Apps schließen.' : '[FEHLER] ' + e.message, 'err'); blank(); }
      }
    }
    async function setupFlow() {
      await cmd('Initialize-Labor'); await out('Kein Tresor auf diesem Gerät.', 'dim');
      if (!opts.standalone) await out('WARNUNG: Du bist im normalen Browser-Tab. Öffne das Labor als App vom Home-Bildschirm – sonst darf der Browser die Daten löschen.', 'warn');
      blank(); await out('Ein Ort nur für dich. Alles bleibt verschlüsselt auf diesem Gerät.', '');
      const c = await choose([['J', 'Labor einrichten', 'new'], ['I', 'Backup einspielen', 'imp']]);
      if (c === 'imp') return importFlow();
      let pass = opts.newPass(); blank();
      await out('Deine Passphrase · 6 Wörter · rund ' + opts.bits + ' Bit Zufall:', 'dim');
      const pp = add('pass', ''); await type(pp, pass, 30);
      await out('Schreib sie auf Papier. Nicht abfotografieren, nicht in Notizen, nicht in die Cloud. Ohne sie sind die Daten für immer weg – auch für dich.', 'note');
      for (;;) {
        const a = await choose([['Enter', 'aufgeschrieben', 'ok'], ['R', 'neu würfeln', 'roll']]);
        if (a === 'roll') { pass = opts.newPass(); pp.textContent = ''; await type(pp, pass, 25); continue; }
        blank(); await out('Zur Kontrolle die 6 Wörter eintippen.', 'dim');
        let ok = false;
        while (!ok) {
          const v = await prompt('Kontrolle: ', 'password');
          if (opts.norm(v) === opts.norm(pass)) ok = true;
          else { await out('[FEHLER] Stimmt nicht überein.', 'err'); const z = await choose([['Enter', 'nochmal versuchen', 'again'], ['Z', 'Passphrase nochmal zeigen', 'show']]); if (z === 'show') { await out(pass, 'pass', 20); } }
        }
        break;
      }
      const stop = progress('Schlüssel wird erzeugt');
      try { const r = await opts.create(pass); stop(true); return finishOpen('[OK] Labor eingerichtet · Argon2id ' + (r.m / 1024) + ' MiB · ' + (r.ms / 1000).toFixed(1) + ' s'); }
      catch (e) { stop(false); await out('[FEHLER] ' + e.message, 'err'); }
    }
    async function importFlow() {
      blank(); await cmd('Import-Backup');
      const f = await opts.pickBackup();
      if (!f) { await out('Abgebrochen.', 'dim'); blank(); return opts.exists ? unlockFlow(false) : setupFlow(); }
      await out('Backup: ' + f.name, 'dim');
      const pk = opts.peek ? await opts.peek(f.text) : null;
      if (!pk) { await out('[FEHLER] Das ist keine gültige Backup-Datei.', 'err'); blank(); return opts.exists ? unlockFlow(false) : setupFlow(); }
      if (pk.cur != null) {
        await out('Backup-Stand #' + pk.n + ' · Stand auf diesem Gerät #' + pk.cur, 'dim');
        await out(pk.n < pk.cur ? 'ACHTUNG: Das Backup ist ÄLTER als dein aktueller Tresor. Alles, was danach dazukam, geht verloren.' : 'ACHTUNG: Der Tresor auf diesem Gerät wird durch das Backup ersetzt.', 'warn');
        const c = await choose([['J', 'trotzdem einspielen', 'go'], ['N', 'abbrechen', 'no']]);
        if (c === 'no') { blank(); return unlockFlow(false); }
      }
      for (;;) {
        const v = await prompt('Passphrase des Backups: ');
        if (opts.updateBlocked()) { await out('GESPERRT: Es kommt gerade eine neue Version.', 'err'); opts.showUpdate(); continue; }
        const stop = progress('Prüfe Backup');
        try { await opts.importText(f.text, v); stop(true); return finishOpen('[OK] Backup eingespielt.'); }
        catch (e) { stop(false); await out(e.message === 'falsch' ? '[FEHLER] Falsche Passphrase.' : '[FEHLER] ' + e.message, 'err'); }
      }
    }
    opts.exists ? unlockFlow(true) : setupFlow();
  }
  return { run };
})();
