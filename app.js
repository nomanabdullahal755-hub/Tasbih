(() => {
'use strict';
const HOME = { lat: 51.5636, lon: 0.0963, tz: 'Europe/London', name: 'Seven Kings, IG3' }; // default location
const deviceTZ = () => safe(() => Intl.DateTimeFormat().resolvedOptions().timeZone, '') || 'UTC';
let TZ = HOME.tz;
const KEY = 'tasbih.v1', SKEY = 'tasbih.settings.v1', BEADS = 33;
const $ = id => document.getElementById(id);
const safe = (fn, fb) => { try { return fn(); } catch { return fb; } };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };

let store = safe(() => JSON.parse(localStorage.getItem(KEY)), null) || { sessions: [], current: null };
if (!Array.isArray(store.sessions)) store.sessions = [];
const settings = Object.assign({ method: 'auto', hanafi: null, loc: null },
  safe(() => JSON.parse(localStorage.getItem(SKEY)), null) || {});
if (settings.method === 'MuslimWorldLeague' && settings.hanafi === false && !settings.loc) settings.method = 'auto'; // old default
let view = 'sessions';
const place = () => settings.loc || HOME;
if (settings.loc && settings.loc.tz) TZ = settings.loc.tz;

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); $('storeMsg').textContent = ''; }
  catch { $('storeMsg').textContent = 'This browser is blocking storage, so history will not be saved.'; }
}

/* ---------- formatting ---------- */
const pad = n => String(n).padStart(2, '0');
const fmtDur = ms => { const s = Math.floor(ms / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; };
let fTime, fClock, fDate, fStamp, fDay, fYMD; // built once per timezone: creating these every tick causes lag
function buildFormatters() {
  const mk = o => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: TZ }, o));
  fTime = mk({ hour: '2-digit', minute: '2-digit', hour12: false });
  fClock = mk({ hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  fDate = mk({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  fStamp = mk({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
  fDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
  fYMD = mk({ year: 'numeric', month: '2-digit', day: '2-digit' });
}
buildFormatters();
const fmtTime = d => fTime.format(d), fmtClock = d => fClock.format(d), fmtDate = d => fDate.format(d);
const fmtStamp = d => fStamp.format(d), dayKey = d => fDay.format(d);

/* ---------- counter ---------- */
const cur = () => store.current;
const elapsed = (c, now = Date.now()) => c ? c.acc + (c.at ? now - c.at : 0) : 0;

function add(name) {
  if (!cur() && name === undefined) { askName('start'); return; } // first tap of a session asks for a name
  const now = Date.now();
  if (!cur()) store.current = { count: 0, start: now, acc: 0, at: now, name: name || '' };
  else if (!cur().at) cur().at = now; // counting resumes a paused session
  cur().count++;
  if (navigator.vibrate) navigator.vibrate(8);
  ripple();
  persist(); renderCounter();
}
function undo() {
  const c = cur(); if (!c) return;
  c.count--;
  if (c.count <= 0) store.current = null;
  persist(); renderCounter();
}
function togglePause() {
  const c = cur(); if (!c) return;
  const now = Date.now();
  if (c.at) { c.acc += now - c.at; c.at = null; } else c.at = now;
  persist(); renderCounter();
}
function finish() {
  const c = cur(); if (!c) return;
  const now = Date.now();
  store.sessions.push({ name: c.name || '', count: c.count, duration: elapsed(c, now), start: c.start, end: now });
  store.current = null;
  persist(); renderCounter(); renderHistory();
}
function reset() {
  const c = cur(); if (!c) return;
  if (!confirm('Discard this session without saving it?')) return;
  store.current = null; persist(); renderCounter();
}

function buildBeads() {
  const g = $('beads'); const ns = 'http://www.w3.org/2000/svg';
  for (let i = 0; i < BEADS; i++) {
    const a = i / BEADS * 2 * Math.PI - Math.PI / 2;
    const c = document.createElementNS(ns, 'circle');
    c.setAttribute('cx', (150 + 128 * Math.cos(a)).toFixed(1));
    c.setAttribute('cy', (150 + 128 * Math.sin(a)).toFixed(1));
    c.setAttribute('r', 6);
    g.appendChild(c);
  }
}
let lastN = 0;
function renderCounter() {
  const c = cur(), n = c ? c.count : 0;
  const num = $('num');
  setText(num, n.toLocaleString('en-GB'));
  const lit = n === 0 ? 0 : ((n - 1) % BEADS) + 1;
  // the string turns so the newest bead sits under the marker
  $('beads').style.transform = `rotate(${-Math.max(n - 1, 0) * 360 / BEADS}deg)`;
  [...$('beads').children].forEach((el, i) => {
    el.classList.toggle('on', i < lit);
    el.classList.toggle('last', i === lit - 1);
  });
  setText($('round'), n === 0 ? 'Press space or tap'
    : `${lit} / ${BEADS} \u00b7 round ${Math.floor((n - 1) / BEADS) + 1}`);
  if (n > lastN) {
    num.classList.remove('bump'); void num.offsetWidth; num.classList.add('bump');
    if (lit === BEADS) { const r = $('ring'); r.classList.remove('burst'); void r.offsetWidth; r.classList.add('burst');
      setTimeout(() => r.classList.remove('burst'), 950); }
  }
  lastN = n;
  const sn = $('sname'); sn.hidden = !c; if (c) setText(sn, label(c.name) + ' \u270E');
  const paused = !!c && !c.at;
  document.body.classList.toggle('paused', paused);
  document.body.classList.toggle('running', !!c && !paused);
  setText($('pause'), paused ? 'Resume' : 'Pause');
  [$('undo'), $('pause'), $('finish'), $('reset')].forEach(b => b.disabled = !c);
  renderTimer();
}
function ripple() {
  const r = document.createElement('span'); r.className = 'rip';
  $('count').appendChild(r); r.addEventListener('animationend', () => r.remove());
}
function renderTimer() { setText($('timer'), fmtDur(elapsed(cur()))); }

/* ---------- names ---------- */
const clean = n => (n || '').trim().replace(/\s+/g, ' ').slice(0, 40);
const nkey = n => clean(n).toLowerCase();
const label = n => clean(n) || 'Unnamed';
const DEFAULTS = ['SubhanAllah', 'Alhamdulillah', 'Allahu Akbar', 'Astaghfirullah'];
function knownNames() {
  const m = new Map();
  store.sessions.forEach(s => { const k = nkey(s.name); if (!k) return; const e = m.get(k) || { n: 0 }; e.n++; e.label = clean(s.name); m.set(k, e); });
  const used = [...m.values()].sort((a, b) => b.n - a.n).map(e => e.label);
  DEFAULTS.forEach(d => { if (!used.some(u => nkey(u) === nkey(d))) used.push(d); });
  return used.slice(0, 8);
}
let dlgMode = 'start';
function askName(mode) {
  const d = $('nameDlg'); if (d.open) return;
  dlgMode = mode;
  setText($('dlgTitle'), mode === 'start' ? 'Name this dhikr' : 'Rename this session');
  setText($('dlgOk'), mode === 'start' ? 'Start' : 'Save');
  setText($('dlgSkip'), mode === 'start' ? 'Skip' : 'Cancel');
  $('nameIn').value = mode === 'rename' && cur() ? cur().name : '';
  const box = $('chips'); box.textContent = '';
  knownNames().forEach(n => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = n;
    b.addEventListener('click', () => submitName(n)); box.appendChild(b);
  });
  d.showModal();
  if (matchMedia('(hover:hover)').matches) $('nameIn').focus(); // no keyboard pop-up on phones
}
function submitName(n) {
  const name = clean(n); $('nameDlg').close();
  if (dlgMode === 'start') add(name);
  else if (cur()) { cur().name = name; persist(); renderCounter(); }
}
function skipName() { $('nameDlg').close(); if (dlgMode === 'start') add(''); }

/* ---------- history ---------- */
function renderHistory() {
  renderBackupInfo();
  const ul = $('list'); ul.textContent = '';
  const row = (big, sub, right, extra) => {
    const li = document.createElement('li'); li.style.setProperty('--k', Math.min(ul.children.length, 12));
    const l = document.createElement('div'), r = document.createElement('div');
    const n = document.createElement('div'), m = document.createElement('div');
    n.className = 'n'; m.className = 'm'; r.className = 'm'; r.style.textAlign = 'right';
    n.textContent = big; m.textContent = sub; r.textContent = right; l.append(n, m);
    if (extra) { const x = document.createElement('div'); x.className = 'x'; x.textContent = extra; l.appendChild(x); }
    li.append(l, r); ul.appendChild(li);
  };
  if (!store.sessions.length) {
    const li = document.createElement('li'); li.className = 'empty';
    li.textContent = 'No sessions yet. Finish a session to save it here.'; ul.appendChild(li); return;
  }
  const plural = n => `${n} session${n > 1 ? 's' : ''}`;
  if (view === 'sessions') {
    const todayKey = dayKey(new Date());
    const todays = store.sessions.filter(s => dayKey(new Date(s.start)) === todayKey).reverse();
    if (!todays.length) {
      const li = document.createElement('li'); li.className = 'empty';
      li.textContent = 'No sessions today yet. Older days are under Daily and By dhikr.'; ul.appendChild(li);
    }
    todays.forEach(s => row(s.count.toLocaleString('en-GB'), `${label(s.name)} \u00b7 ${fmtTime(new Date(s.start))}`, fmtDur(s.duration)));
  } else if (view === 'days') {
    const days = {};
    store.sessions.forEach(s => {
      const k = dayKey(new Date(s.start)), d = (days[k] = days[k] || { count: 0, n: 0, ms: 0, by: new Map() });
      d.count += s.count; d.n++; d.ms += s.duration;
      const nk = nkey(s.name), e = d.by.get(nk) || { label: label(s.name), count: 0 };
      e.count += s.count; d.by.set(nk, e);
    });
    Object.keys(days).sort().reverse().forEach(k => {
      const d = days[k];
      const parts = [...d.by.values()].sort((a, b) => b.count - a.count).map(e => `${e.label} ${e.count.toLocaleString('en-GB')}`);
      row(d.count.toLocaleString('en-GB'), fmtDate(new Date(k + 'T12:00:00Z')), `${plural(d.n)} \u00b7 ${fmtDur(d.ms)}`, parts.join(' \u00b7 '));
    });
  } else {
    const by = new Map();
    store.sessions.forEach(s => {
      const k = nkey(s.name), e = by.get(k) || { label: label(s.name), count: 0, n: 0, ms: 0 };
      e.label = label(s.name); e.count += s.count; e.n++; e.ms += s.duration; by.set(k, e);
    });
    [...by.values()].sort((a, b) => b.count - a.count).forEach(e =>
      row(e.count.toLocaleString('en-GB'), e.label, `${plural(e.n)} \u00b7 ${fmtDur(e.ms)}`));
  }
}
function setView(v) {
  view = v;
  [['sessions', 'vSessions'], ['days', 'vDays'], ['names', 'vNames']].forEach(([k, id]) => $(id).setAttribute('aria-pressed', k === v));
  renderHistory();
}

/* ---------- backup ---------- */
function download(name, text, type) {
  const u = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 2000);
}
function renderBackupInfo() {
  const el = $('backupInfo'), t = store.lastExport;
  if (!t) { setText(el, store.sessions.length ? 'Never backed up. Export a copy to keep your history safe.' : 'No backup yet.'); el.classList.toggle('warn', store.sessions.length > 0); return; }
  const days = Math.floor((Date.now() - t) / 864e5);
  setText(el, 'Last backup: ' + (days === 0 ? 'today' : days === 1 ? 'yesterday' : days + ' days ago'));
  el.classList.toggle('warn', days >= 7);
}
function markBackup(kind) { store.lastExport = Date.now(); persist(); renderBackupInfo(); $('backupMsg').textContent = `${kind} exported. Check your Downloads.`; }
const iso = ms => new Date(ms).toISOString();
function exportJSON() {
  if (!store.sessions.length) { $('backupMsg').textContent = 'Nothing to export yet.'; return; }
  const data = { app: 'tasbih', version: 2, exportedAt: new Date().toISOString(),
    sessions: store.sessions.map(s => ({ name: s.name || '', count: s.count, duration_ms: s.duration, start: iso(s.start), end: iso(s.end) })) };
  download(`tasbih-backup-${dayKey(new Date())}.json`, JSON.stringify(data, null, 2), 'application/json'); markBackup('JSON');
}
function csvCell(v) {
  let t = String(v); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; // stop spreadsheet formula injection
  return /[",\n\r]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}
function exportCSV() {
  if (!store.sessions.length) { $('backupMsg').textContent = 'Nothing to export yet.'; return; }
  const rows = [['date', 'dhikr', 'count', 'duration_seconds', 'start', 'end']];
  store.sessions.forEach(s => rows.push([dayKey(new Date(s.start)), label(s.name), s.count, Math.round(s.duration / 1000), iso(s.start), iso(s.end)]));
  download(`tasbih-sessions-${dayKey(new Date())}.csv`, '\ufeff' + rows.map(r => r.map(csvCell).join(',')).join('\r\n'), 'text/csv;charset=utf-8'); markBackup('CSV');
}
async function importFile(file) {
  const msg = $('backupMsg');
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.sessions)) throw new Error('format');
    const ts = v => typeof v === 'number' ? v : Date.parse(v);
    const key = s => [s.start, s.end, s.count, nkey(s.name)].join('|');
    const have = new Set(store.sessions.map(key));
    let added = 0, bad = 0;
    data.sessions.forEach(x => {
      const s = { name: clean(x.name), count: Math.floor(+x.count), duration: +x.duration_ms || 0, start: ts(x.start), end: ts(x.end) };
      if (!(s.count > 0) || !isFinite(s.start) || !isFinite(s.end)) { bad++; return; }
      if (have.has(key(s))) return;
      have.add(key(s)); store.sessions.push(s); added++;
    });
    store.sessions.sort((a, b) => a.start - b.start);
    persist(); renderHistory();
    msg.textContent = `Imported ${added} new session${added === 1 ? '' : 's'}` + (bad ? `, skipped ${bad} invalid` : '') + '.';
  } catch { msg.textContent = 'That file could not be read. Choose a JSON backup exported from this app.'; }
}

/* ---------- prayer times ---------- */
const NAMES = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
let shownDay = dayKey(new Date()), prayerDay = '', today = null, tomorrowFajr = null, lastTry = 0;

function buildPrayers() { // built once, only text changes afterwards (no flashing)
  const ol = $('prayers');
  NAMES.forEach(([k, label]) => {
    const li = document.createElement('li'); li.dataset.k = k;
    li.append(label); const b = document.createElement('b'); b.textContent = '--:--';
    li.appendChild(b); ol.appendChild(li);
  });
}
function ymdIn(d) {
  const o = {}; fYMD.formatToParts(d).forEach(p => o[p.type] = p.value);
  return [+o.year, +o.month, +o.day];
}
// Pick a sensible calculation method and Asr rule from the timezone when the user has not chosen one.
function autoPrefs(tz) {
  if (tz === 'Asia/Dhaka') return { method: 'Karachi', hanafi: true };
  if (tz === 'Asia/Karachi' || tz === 'Asia/Kolkata' || tz === 'Asia/Calcutta') return { method: 'Karachi', hanafi: true };
  if (['Asia/Singapore', 'Asia/Kuala_Lumpur', 'Asia/Brunei', 'Asia/Jakarta', 'Asia/Makassar'].includes(tz)) return { method: 'Singapore', hanafi: false };
  if (['Asia/Riyadh', 'Asia/Kuwait', 'Asia/Bahrain', 'Asia/Aden'].includes(tz)) return { method: 'UmmAlQura', hanafi: false };
  if (tz === 'Asia/Qatar') return { method: 'Qatar', hanafi: false };
  if (tz === 'Asia/Dubai') return { method: 'Dubai', hanafi: false };
  if (tz === 'Africa/Cairo') return { method: 'Egyptian', hanafi: false };
  if (tz === 'Europe/Istanbul') return { method: 'Turkey', hanafi: false };
  if (/^America\//.test(tz)) return { method: 'NorthAmerica', hanafi: false };
  return { method: 'MuslimWorldLeague', hanafi: false };
}
const effective = () => {
  const auto = autoPrefs(TZ);
  return { method: settings.method === 'auto' ? auto.method : settings.method,
           hanafi: settings.hanafi === null ? auto.hanafi : settings.hanafi };
};
function calc(y, m, d) {
  const a = window.adhan, pl = place(), eff = effective();
  const c = new a.Coordinates(pl.lat, pl.lon);
  const p = (a.CalculationMethod[eff.method] || a.CalculationMethod.MuslimWorldLeague)();
  p.madhab = eff.hanafi ? a.Madhab.Hanafi : a.Madhab.Shafi;
  if (a.HighLatitudeRule && a.HighLatitudeRule.recommended) p.highLatitudeRule = a.HighLatitudeRule.recommended(c);
  return new a.PrayerTimes(c, new Date(y, m - 1, d), p);
}
function loadPrayers() {
  lastTry = Date.now();
  try {
    if (!window.adhan) throw new Error('lib');
    const [y, m, d] = ymdIn(new Date());
    const t = calc(y, m, d), tf = calc(y, m, d + 1).fajr;
    if ([t.fajr, t.isha, tf].some(x => isNaN(x))) throw new Error('nan');
    today = t; tomorrowFajr = tf; prayerDay = dayKey(new Date());
    document.querySelectorAll('#prayers li').forEach(li => setText(li.lastChild, fmtTime(today[li.dataset.k])));
    setText($('prayerMsg'), '');
    renderPlace();
  } catch {
    today = null; prayerDay = '';
    setText($('prayerMsg'), 'Prayer times could not be calculated. Reload the page. The counter still works.');
    setText($('nextName'), 'Next prayer'); setText($('nextIn'), '--');
    $('pfill').style.width = '0';
  }
}
function renderNext(now) {
  if (!today) return;
  const idx = NAMES.findIndex(([k]) => today[k] > now);
  const when = idx >= 0 ? today[NAMES[idx][0]] : tomorrowFajr;
  const prev = idx > 0 ? today[NAMES[idx - 1][0]] : idx === 0 ? new Date(today.isha - 864e5) : today.isha;
  setText($('nextName'), `${idx >= 0 ? NAMES[idx][1] : 'Fajr'} in`);
  setText($('nextIn'), fmtDur(when - now));
  $('pfill').style.width = Math.max(0, Math.min(100, (now - prev) / (when - prev) * 100)).toFixed(2) + '%';
  document.querySelectorAll('#prayers li').forEach(li =>
    li.classList.toggle('on', idx >= 0 && li.dataset.k === NAMES[idx][0]));
}

/* ---------- location ---------- */
function cityOf(tz) { const p = (tz || '').split('/'); return (p[p.length - 1] || tz || '').replace(/_/g, ' '); }
function renderPlace() {
  const pl = place(), eff = effective();
  const nm = settings.loc ? `Your location \u00b7 ${cityOf(TZ)} (${pl.lat.toFixed(2)}\u00b0, ${pl.lon.toFixed(2)}\u00b0)` : pl.name;
  setText($('locName'), nm);
  setText($('ptitle'), `Prayer times for ${settings.loc ? cityOf(TZ) : pl.name}`);
  const names = { MuslimWorldLeague: 'Muslim World League', MoonsightingCommittee: 'Moonsighting Committee', Karachi: 'Karachi', Egyptian: 'Egyptian', UmmAlQura: 'Umm al-Qura',
    Singapore: 'Singapore (MUIS)', NorthAmerica: 'ISNA', Dubai: 'Dubai', Qatar: 'Qatar', Turkey: 'Turkey' };
  setText($('calcInfo'), `Calculated on your device. Method: ${names[eff.method] || eff.method}, ${eff.hanafi ? 'Hanafi' : 'standard'} Asr. Times can differ by a few minutes from your local mosque.`);
  $('useHome').hidden = !settings.loc;
  const mism = !settings.loc && deviceTZ() !== HOME.tz;
  $('locHint').hidden = !mism;
}
function applyPlace() { // location or timezone changed: rebuild formatters and everything shown
  TZ = place().tz; buildFormatters();
  shownDay = dayKey(new Date()); prayerDay = '';
  loadPrayers(); renderNext(new Date()); renderHistory(); tick();
}
function useMyLocation() {
  const msg = $('prayerMsg'), btn = $('useLoc');
  if (!navigator.geolocation) { msg.textContent = 'This browser cannot share your location.'; return; }
  btn.disabled = true; setText(btn, 'Finding you\u2026'); msg.textContent = '';
  navigator.geolocation.getCurrentPosition(pos => {
    btn.disabled = false; setText(btn, 'Use my location');
    settings.loc = { lat: +pos.coords.latitude.toFixed(4), lon: +pos.coords.longitude.toFixed(4), tz: deviceTZ(), name: 'Your location' };
    saveSettings(); applyPlace();
  }, err => {
    btn.disabled = false; setText(btn, 'Use my location');
    msg.textContent = err && err.code === 1
      ? 'Location permission was denied. Allow location for this site in your browser settings, then try again.'
      : 'Could not get your location. Check that location is on and try again.';
  }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 });
}
function useHome() { settings.loc = null; saveSettings(); applyPlace(); }

/* ---------- install (PWA) ---------- */
let deferred = null;
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderInstall() {
  const box = $('installBox');
  if (standalone()) { box.hidden = true; return; }
  box.hidden = false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  $('installBtn').hidden = !deferred;
  setText($('installTxt'), deferred ? 'Install Tasbih on your phone for a full-screen app that also works offline.'
    : ios ? 'On iPhone/iPad: tap the Share button in Safari, then Add to Home Screen.'
    : 'To install: open your browser menu and choose Install app or Add to Home screen.');
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; renderInstall(); });
addEventListener('appinstalled', () => { deferred = null; renderInstall(); });
$('installBtn').addEventListener('click', async () => { if (!deferred) return; deferred.prompt(); try { await deferred.userChoice; } catch {} deferred = null; renderInstall(); });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

/* ---------- loop ---------- */
function tick() {
  const now = new Date();
  setText($('clock'), fmtClock(now));
  setText($('date'), fmtDate(now));
  const dk = dayKey(now);
  if (dk !== shownDay) { shownDay = dk; renderHistory(); } // new day: refresh Today list
  if (dk !== prayerDay && Date.now() - lastTry > 30000) loadPrayers();
  renderNext(now); renderTimer();
}

/* ---------- wiring ---------- */
const isField = t => t && t.matches && t.matches('select,input,textarea');
addEventListener('keydown', e => {
  if (e.code !== 'Space' || isField(e.target) || $('nameDlg').open) return;
  e.preventDefault();               // stops page scroll and button activation
  if (!e.repeat) add();
});
addEventListener('keyup', e => {
  if (e.code === 'Space' && !isField(e.target) && !$('nameDlg').open) e.preventDefault(); // stops click-on-release
});
$('count').addEventListener('click', () => add());
$('undo').addEventListener('click', undo);
$('pause').addEventListener('click', togglePause);
$('finish').addEventListener('click', finish);
$('reset').addEventListener('click', reset);
$('vSessions').addEventListener('click', () => setView('sessions'));
$('vDays').addEventListener('click', () => setView('days'));
$('vNames').addEventListener('click', () => setView('names'));
$('sname').addEventListener('click', () => askName('rename'));
$('dlgOk').addEventListener('click', () => submitName($('nameIn').value));
$('dlgSkip').addEventListener('click', skipName);
$('nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submitName($('nameIn').value); } });
$('nameDlg').addEventListener('cancel', e => { e.preventDefault(); skipName(); });
$('exJson').addEventListener('click', exportJSON);
$('exCsv').addEventListener('click', exportCSV);
$('imp').addEventListener('click', () => $('impFile').click());
$('impFile').addEventListener('change', e => { const f = e.target.files[0]; if (f) importFile(f); e.target.value = ''; });
$('clear').addEventListener('click', () => {
  if (!store.sessions.length) return;
  if (confirm('Delete all saved sessions? This cannot be undone.')) { store.sessions = []; persist(); renderHistory(); }
});
$('method').value = settings.method;
$('asr').value = settings.hanafi === null ? 'auto' : settings.hanafi ? 'hanafi' : 'standard';
const saveSettings = () => { safe(() => localStorage.setItem(SKEY, JSON.stringify(settings))); };
const refreshPrayers = () => { saveSettings(); loadPrayers(); renderNext(new Date()); };
$('method').addEventListener('change', e => { settings.method = e.target.value; refreshPrayers(); });
$('asr').addEventListener('change', e => { settings.hanafi = e.target.value === 'auto' ? null : e.target.value === 'hanafi'; refreshPrayers(); });
$('useLoc').addEventListener('click', useMyLocation);
$('locHintBtn').addEventListener('click', useMyLocation);
$('useHome').addEventListener('click', useHome);

buildBeads(); buildPrayers(); renderCounter(); renderHistory(); renderInstall();
addEventListener('load', () => { loadPrayers(); tick(); });
setInterval(tick, 500);
})();
