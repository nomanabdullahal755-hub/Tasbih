(() => {
'use strict';
const TZ = 'Europe/London';
const COORDS = { lat: 51.5636, lon: 0.0963 }; // Seven Kings, IG3
const KEY = 'tasbih.v1', SKEY = 'tasbih.settings.v1', BEADS = 33;
const $ = id => document.getElementById(id);
const safe = (fn, fb) => { try { return fn(); } catch { return fb; } };
const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };

let store = safe(() => JSON.parse(localStorage.getItem(KEY)), null) || { sessions: [], current: null };
if (!Array.isArray(store.sessions)) store.sessions = [];
const settings = Object.assign({ method: 'MuslimWorldLeague', hanafi: false },
  safe(() => JSON.parse(localStorage.getItem(SKEY)), null) || {});
let view = 'sessions';

function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(store)); $('storeMsg').textContent = ''; }
  catch { $('storeMsg').textContent = 'This browser is blocking storage, so history will not be saved.'; }
}

/* ---------- formatting ---------- */
const pad = n => String(n).padStart(2, '0');
const fmtDur = ms => { const s = Math.floor(ms / 1000); return `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; };
const mk = o => new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: TZ }, o)); // built once: creating these every tick causes lag
const fTime = mk({ hour: '2-digit', minute: '2-digit', hour12: false });
const fClock = mk({ hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const fDate = mk({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fStamp = mk({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const fDay = new Intl.DateTimeFormat('en-CA', { timeZone: TZ });
const fYMD = mk({ year: 'numeric', month: '2-digit', day: '2-digit' });
const fmtTime = d => fTime.format(d), fmtClock = d => fClock.format(d), fmtDate = d => fDate.format(d);
const fmtStamp = d => fStamp.format(d), dayKey = d => fDay.format(d);

/* ---------- counter ---------- */
const cur = () => store.current;
const elapsed = (c, now = Date.now()) => c ? c.acc + (c.at ? now - c.at : 0) : 0;

function add() {
  const now = Date.now();
  if (!cur()) store.current = { count: 0, start: now, acc: 0, at: now };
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
  store.sessions.push({ count: c.count, duration: elapsed(c, now), start: c.start, end: now });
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

/* ---------- history ---------- */
function renderHistory() {
  const ul = $('list'); ul.textContent = '';
  const row = (big, small, right) => {
    const li = document.createElement('li');
    const l = document.createElement('div'), r = document.createElement('div');
    const n = document.createElement('div'), m = document.createElement('div');
    li.style.setProperty('--k', Math.min(ul.children.length, 12)); n.className = 'n'; m.className = 'm'; r.className = 'm'; r.style.textAlign = 'right';
    n.textContent = big; m.textContent = small; r.textContent = right;
    l.append(n, m); li.append(l, r); ul.appendChild(li);
  };
  if (!store.sessions.length) {
    const li = document.createElement('li'); li.className = 'empty';
    li.textContent = 'No sessions yet. Finish a session to save it here.'; ul.appendChild(li); return;
  }
  if (view === 'sessions') {
    [...store.sessions].reverse().forEach(s =>
      row(s.count.toLocaleString('en-GB'), fmtStamp(new Date(s.start)), fmtDur(s.duration)));
  } else {
    const days = {};
    store.sessions.forEach(s => {
      const k = dayKey(new Date(s.start));
      (days[k] = days[k] || { count: 0, n: 0, ms: 0 });
      days[k].count += s.count; days[k].n++; days[k].ms += s.duration;
    });
    Object.keys(days).sort().reverse().forEach(k => {
      const d = days[k];
      row(d.count.toLocaleString('en-GB'), fmtDate(new Date(k + 'T12:00:00Z')),
        `${d.n} session${d.n > 1 ? 's' : ''} · ${fmtDur(d.ms)}`);
    });
  }
}
function setView(v) {
  view = v;
  $('vSessions').setAttribute('aria-pressed', v === 'sessions');
  $('vDays').setAttribute('aria-pressed', v === 'days');
  renderHistory();
}

/* ---------- prayer times ---------- */
const NAMES = [['fajr', 'Fajr'], ['dhuhr', 'Dhuhr'], ['asr', 'Asr'], ['maghrib', 'Maghrib'], ['isha', 'Isha']];
let prayerDay = '', today = null, tomorrowFajr = null, lastTry = 0;

function buildPrayers() { // built once, only text changes afterwards (no flashing)
  const ol = $('prayers');
  NAMES.forEach(([k, label]) => {
    const li = document.createElement('li'); li.dataset.k = k;
    li.append(label); const b = document.createElement('b'); b.textContent = '--:--';
    li.appendChild(b); ol.appendChild(li);
  });
}
function londonYMD(d) {
  const o = {}; fYMD.formatToParts(d).forEach(p => o[p.type] = p.value);
  return [+o.year, +o.month, +o.day];
}
function calc(y, m, d) {
  const a = window.adhan;
  const c = new a.Coordinates(COORDS.lat, COORDS.lon);
  const p = a.CalculationMethod[settings.method]();
  p.madhab = settings.hanafi ? a.Madhab.Hanafi : a.Madhab.Shafi;
  if (a.HighLatitudeRule && a.HighLatitudeRule.recommended) p.highLatitudeRule = a.HighLatitudeRule.recommended(c);
  return new a.PrayerTimes(c, new Date(y, m - 1, d), p);
}
function loadPrayers() {
  lastTry = Date.now();
  try {
    if (!window.adhan) throw new Error('lib');
    const [y, m, d] = londonYMD(new Date());
    const t = calc(y, m, d), tf = calc(y, m, d + 1).fajr;
    if ([t.fajr, t.isha, tf].some(x => isNaN(x))) throw new Error('nan');
    today = t; tomorrowFajr = tf; prayerDay = dayKey(new Date());
    document.querySelectorAll('#prayers li').forEach(li => setText(li.lastChild, fmtTime(today[li.dataset.k])));
    setText($('prayerMsg'), '');
  } catch {
    today = null; prayerDay = '';
    setText($('prayerMsg'), 'Prayer times could not be loaded. Check your connection and reload. The counter still works.');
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

/* ---------- loop ---------- */
function tick() {
  const now = new Date();
  setText($('clock'), fmtClock(now));
  setText($('date'), fmtDate(now));
  if (dayKey(now) !== prayerDay && Date.now() - lastTry > 30000) loadPrayers();
  renderNext(now); renderTimer();
}

/* ---------- wiring ---------- */
const isField = t => t && t.matches && t.matches('select,input,textarea');
addEventListener('keydown', e => {
  if (e.code !== 'Space' || isField(e.target)) return;
  e.preventDefault();               // stops page scroll and button activation
  if (!e.repeat) add();
});
addEventListener('keyup', e => {
  if (e.code === 'Space' && !isField(e.target)) e.preventDefault(); // stops click-on-release
});
$('count').addEventListener('click', add);
$('undo').addEventListener('click', undo);
$('pause').addEventListener('click', togglePause);
$('finish').addEventListener('click', finish);
$('reset').addEventListener('click', reset);
$('vSessions').addEventListener('click', () => setView('sessions'));
$('vDays').addEventListener('click', () => setView('days'));
$('clear').addEventListener('click', () => {
  if (!store.sessions.length) return;
  if (confirm('Delete all saved sessions? This cannot be undone.')) { store.sessions = []; persist(); renderHistory(); }
});
$('method').value = settings.method; $('hanafi').checked = settings.hanafi;
const saveSettings = () => { safe(() => localStorage.setItem(SKEY, JSON.stringify(settings))); loadPrayers(); renderNext(new Date()); };
$('method').addEventListener('change', e => { settings.method = e.target.value; saveSettings(); });
$('hanafi').addEventListener('change', e => { settings.hanafi = e.target.checked; saveSettings(); });

buildBeads(); buildPrayers(); renderCounter(); renderHistory();
addEventListener('load', () => { loadPrayers(); tick(); });
setInterval(tick, 500);
})();
