'use strict';
/* =========================================================================
   LA MIA SCHEDA — web app per schede di allenamento in palestra
   - Nessun server: tutti i dati restano nel browser (localStorage)
   - Backup ed esportazione in file .json
   ========================================================================= */

const KEY = 'lamiascheda:v1';
const APP = 'lamiascheda';

/* ------------------------------------------------------------------ utilità */
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-5);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clone = o => JSON.parse(JSON.stringify(o));
const norm = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
const LETTER = i => (i >= 0 && i < 26 ? String.fromCharCode(65 + i) : String(i + 1));
const num = v => { if (v == null || v === '') return null; const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const fmtKg = v => String(Math.round(v * 100) / 100).replace('.', ',');
const fmtInt = v => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const fmtSec = s => { s = Math.round(s || 0); const m = Math.floor(s / 60), x = s % 60; return m && x ? `${m}'${String(x).padStart(2, '0')}"` : m ? `${m}'` : `${x}"`; };
const clock = s => { s = Math.max(0, Math.round(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function parseTime(v) {
  if (v == null) return null;
  const s = String(v).trim().replace(/\s/g, '').replace(',', '.').replace(/’/g, "'").replace(/[”″]/g, '"');
  if (!s) return null;
  let m;
  if ((m = s.match(/^(\d+):(\d{1,2})$/))) return +m[1] * 60 + +m[2];
  if ((m = s.match(/^(\d+)'(?:(\d{1,2})(?:"|'')?)?$/))) return +m[1] * 60 + (m[2] ? +m[2] : 0);
  if ((m = s.match(/^(\d+(?:\.\d+)?)(?:m|min)$/i))) return Math.round(parseFloat(m[1]) * 60);
  if ((m = s.match(/^(\d+)(?:"|''|s|sec)?$/i))) return +m[1];
  return null;
}
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dObj = d => new Date(d + 'T12:00:00');
const shortDate = d => dObj(d).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });
const longDate = d => dObj(d).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' });
const mondayOf = d => { const x = dObj(d); x.setDate(x.getDate() - (x.getDay() + 6) % 7); return ymd(x); };
let today = ymd(new Date());

const TAGS = ['GAMBE', 'GLUTEI', 'FEMORALI', 'POLPACCI', 'PETTO', 'DORSO', 'SPALLE', 'BICIPITI', 'TRICIPITI', 'ADDOMINALI', 'LOMBARI', 'CORE', 'CARDIO', 'FULL BODY', 'MOBILITÀ'];
const REST_CHIPS = [30, 45, 60, 90, 120, 150, 180];
const DUR_CHIPS = [30, 45, 60, 120, 300, 600, 900, 1200];

/* --------------------------------------------------------- scheda esempio */
function mkScheda(name, days) {
  return {
    id: uid(), name, created: today,
    days: days.map(([dn, ex]) => ({ id: uid(), name: dn, ex: ex.map(e => ({ id: uid(), ...e })) }))
  };
}
function exampleScheda() {
  const W = note => ({ n: 'Tapis roulant', tag: 'CARDIO', type: 'time', sets: 1, dur: 600, rest: 0, note });
  const R = (n, tag, sets, reps, rest, extra = {}) => ({ n, tag, type: 'reps', sets, reps, rest, ...extra });
  const UP = 'Il carico sale a ogni serie';
  const AS = 'Segna i kg di assistenza: meno kg = più forza';
  return sanitizeScheda(mkScheda('Forza e massa', [
    ['Gambe', [W('riscaldamento'),
      R('Leg press 45°', 'GAMBE', 4, '15/12/10/8', 150, { note: UP }),
      R('Affondi con manubri', 'GAMBE', 3, '8/10', 120),
      R('Stacco rumeno con manubri', 'GLUTEI', 4, '8/10', 150),
      R('Abductor machine', 'GLUTEI', 4, '15/20', 60),
      R('Slanci al cavo', 'GLUTEI', 3, '12/15', 60),
      R('Hyperextension', 'LOMBARI', 3, '12/15', 60, { note: 'Finisher per glutei e lombari' }),
      R('Hammer curl al cavo', 'BICIPITI', 3, '10/12', 60, { note: 'Con la corda, polsi dritti' }),
      R('Sollevamento gambe', 'ADDOMINALI', 4, '12', 45),
      R('Crunch', 'ADDOMINALI', 4, '12/15', 45)]],
    ['Spinte', [W('riscaldamento'),
      R('Panca inclinata con manubri', 'PETTO', 4, '12', 120),
      R('Aperture per il petto', 'PETTO', 4, '12', 60),
      R('Shoulder press', 'SPALLE', 4, '8', 150),
      R('Alzate laterali', 'SPALLE', 4, '12', 60),
      R('Dip assistite', 'TRICIPITI', 4, 'MAX', 120, { note: AS, assist: true }),
      R('French press', 'TRICIPITI', 4, '10', 90)]],
    ['Dorso e bicipiti', [W('riscaldamento'),
      R('Seated row', 'DORSO', 4, '8', 150),
      R('Lat pull down', 'DORSO', 4, '12', 120),
      R('Pullover al cavo alto', 'DORSO', 4, '12/15', 60),
      R('Face pull ai cavi', 'SPALLE', 4, '12', 60),
      R('Curl alternato con manubri', 'BICIPITI', 4, '12', 60),
      R('Sollevamento gambe', 'ADDOMINALI', 4, '15', 45),
      R('Crunch', 'ADDOMINALI', 4, '15/20', 45),
      R('Hyperextension', 'LOMBARI', 4, '12/15', 60)]],
    ['Petto, braccia, spalle', [W('riscaldamento'),
      R('Panca piana', 'PETTO', 4, '10', 150),
      R('Trazioni assistite', 'DORSO', 4, 'MAX', 150, { note: AS, assist: true }),
      R('Croci ai cavi bassi', 'PETTO', 4, '12', 60),
      R('Alzate frontali + laterali', 'SPALLE', 3, '12', 60, { note: 'Con manubri: dalla frontale alla laterale' }),
      R('Curl bicipiti su panca', 'BICIPITI', 4, '12/10/8/6', 120, { note: UP }),
      R('Tricipiti ai cavi', 'TRICIPITI', 3, '15', 60),
      R('Leg curl', 'FEMORALI', 4, '15/12/10/8', 90, { note: UP }),
      R('Sollevamento gambe', 'ADDOMINALI', 4, '12/15', 45),
      R('Crunch', 'ADDOMINALI', 4, '15/20', 45)]]
  ]), false);
}

/* ------------------------------------------------------------ salvataggio */
function blank() {
  return { v: 1, app: APP, settings: { sound: true, vibrate: true, wake: true, goal: 0 }, schede: [], activeId: null, sessions: {}, body: {} };
}
function sanitizeEx(e) {
  const type = e && e.type === 'time' ? 'time' : 'reps';
  return {
    id: (e && e.id) || uid(),
    n: String((e && e.n) || 'Esercizio').slice(0, 80),
    tag: String((e && e.tag) || '').toUpperCase().slice(0, 14),
    type,
    sets: Math.max(1, Math.min(20, Math.round(num(e && e.sets) || 3))),
    reps: String((e && e.reps) ?? '10').slice(0, 30),
    dur: Math.max(1, Math.round(num(e && e.dur) || 60)),
    rest: Math.max(0, Math.round(num(e && e.rest) || 0)),
    ss: !!(e && e.ss),
    assist: !!(e && e.assist),
    note: String((e && e.note) || '').slice(0, 300)
  };
}
function sanitizeScheda(s, freshIds) {
  const o = {
    id: freshIds || !s.id ? uid() : s.id,
    name: String(s.name || 'Scheda').slice(0, 60),
    created: s.created || today,
    days: (Array.isArray(s.days) ? s.days : []).map(d => ({
      id: freshIds || !d.id ? uid() : d.id,
      name: String(d.name || '').slice(0, 40),
      ex: (Array.isArray(d.ex) ? d.ex : []).map(e => { const x = sanitizeEx(e); if (freshIds) x.id = uid(); return x; })
    }))
  };
  return o;
}
function migrate(d) {
  const o = Object.assign(blank(), d && typeof d === 'object' ? d : {});
  o.settings = Object.assign(blank().settings, o.settings || {});
  o.schede = (Array.isArray(o.schede) ? o.schede : []).map(s => sanitizeScheda(s, false));
  if (!o.schede.some(s => s.id === o.activeId)) o.activeId = o.schede.length ? o.schede[o.schede.length - 1].id : null;
  if (!o.sessions || typeof o.sessions !== 'object') o.sessions = {};
  if (!o.body || typeof o.body !== 'object') o.body = {};
  delete o.kind; delete o.exported;
  return o;
}
function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return migrate(JSON.parse(raw)); } catch (e) { /* storage non disponibile */ }
  return blank();
}
let S = load();
let saveT = null, persistAsked = false;
function saveNow() {
  clearTimeout(saveT);
  try { localStorage.setItem(KEY, JSON.stringify(S)); }
  catch (e) { toast('Impossibile salvare: esporta un backup', true); }
}
function save() {
  clearTimeout(saveT); saveT = setTimeout(saveNow, 250);
  if (!persistAsked && navigator.storage && navigator.storage.persist) { persistAsked = true; navigator.storage.persist().catch(() => {}); }
}
window.addEventListener('pagehide', saveNow);
document.addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

/* ------------------------------------------------------------- dati: query */
const active = () => S.schede.find(s => s.id === S.activeId) || null;
const allSessions = () => Object.values(S.sessions).filter(s => s && s.ex && s.date);
const doneOf = arr => (Array.isArray(arr) ? arr.filter(x => x && x.done) : []);
const hasDone = s => Object.values(s.ex || {}).some(e => doneOf(e.sets).length);
const sortDesc = (a, b) => b.date.localeCompare(a.date) || (b.upd || 0) - (a.upd || 0);

function groupsOf(day) {
  const g = []; let cur = [];
  day.ex.forEach((ex, i) => { cur.push(i); if (!ex.ss || i === day.ex.length - 1) { g.push(cur); cur = []; } });
  return g;
}
const groupOfIdx = (day, i) => groupsOf(day).find(g => g.includes(i)) || [i];
function effRest(day, i) {
  const g = groupOfIdx(day, i);
  return g.length > 1 && i !== g[g.length - 1] ? 0 : (day.ex[i].rest || 0);
}
function dayStats(day) {
  let sec = 0, sets = 0;
  day.ex.forEach((ex, i) => {
    sets += ex.sets;
    const r = effRest(day, i);
    sec += ex.sets * ((ex.type === 'time' ? ex.dur : 40) + r);
  });
  const min = Math.max(5, Math.round(sec / 60 / 5) * 5), h = Math.floor(min / 60), m = min % 60;
  return { n: day.ex.length, sets, dur: h ? `${h}h${m ? ' ' + m + "'" : ''}` : `${m}'` };
}
function rotationInfo(sch) {
  const n = sch.days.length;
  if (!n) return { todayIdx: -1, nextIdx: -1, finished: false };
  const valid = s => s.sch === sch.id && sch.days.some(d => d.id === s.did) && hasDone(s);
  const list = allSessions().filter(valid).sort(sortDesc);
  const t = list.find(s => s.date === today);
  if (t) { const i = sch.days.findIndex(d => d.id === t.did); return { todayIdx: i, nextIdx: (i + 1) % n, finished: !!t.fin }; }
  const p = list.find(s => s.date < today);
  const i = p ? (sch.days.findIndex(d => d.id === p.did) + 1) % n : 0;
  return { todayIdx: i, nextIdx: i, finished: false };
}

const sessId = day => `${today}_${day.id}`;
function getSess(sch, day, create) {
  const id = sessId(day);
  let s = S.sessions[id];
  if (!s && create) {
    s = S.sessions[id] = { id, date: today, sch: sch.id, schN: sch.name, did: day.id, dn: day.name, dl: LETTER(sch.days.indexOf(day)), fin: false, upd: Date.now(), ex: {} };
  }
  return s || null;
}
function entry(sch, day, ex) {
  const s = getSess(sch, day, true);
  let e = s.ex[ex.id];
  if (!e) e = s.ex[ex.id] = { n: ex.n, t: ex.type, tag: ex.tag, as: !!ex.assist, sets: [] };
  e.n = ex.n; e.t = ex.type; e.as = !!ex.assist;
  for (let i = 0; i < ex.sets; i++) if (!e.sets[i] || typeof e.sets[i] !== 'object') e.sets[i] = {};
  s.upd = Date.now(); s.dn = day.name; s.dl = LETTER(sch.days.indexOf(day));
  return e.sets;
}
const peek = (sess, ex) => (sess && sess.ex[ex.id] ? sess.ex[ex.id].sets : []);
const matchEntry = (s, ex) => s.ex[ex.id] || Object.values(s.ex).find(e => norm(e.n) === norm(ex.n)) || null;
function histFor(ex, excludeId) {
  return allSessions().filter(s => s.id !== excludeId)
    .map(s => ({ s, e: matchEntry(s, ex) }))
    .filter(o => o.e && doneOf(o.e.sets).length)
    .sort((a, b) => sortDesc(a.s, b.s));
}
function metricOf(e) {
  const d = doneOf(e && e.sets);
  if (!d.length) return null;
  if (e.t === 'time') { const v = d.map(x => x.sec || 0).filter(v => v > 0); return v.length ? { y: Math.max(...v), u: 'sec' } : null; }
  const kg = d.map(x => x.kg).filter(v => v > 0);
  if (kg.length) return { y: e.as ? Math.min(...kg) : Math.max(...kg), u: 'kg' };
  const r = d.map(x => x.reps).filter(v => v > 0);
  return r.length ? { y: Math.max(...r), u: 'rip' } : null;
}
const better = (a, b, assist) => (assist ? a < b : a > b);
const fmtMetric = (y, u) => (u === 'kg' ? `${fmtKg(y)} kg` : u === 'sec' ? fmtSec(y) : `${y} rip`);
function bestBefore(ex, sessId_, unit, assist) {
  const prev = histFor(ex, sessId_).map(o => metricOf(o.e)).filter(m => m && m.u === unit);
  if (!prev.length) return null;
  return prev.reduce((a, m) => (better(m.y, a, assist) ? m.y : a), prev[0].y);
}
function sessInfo(s) {
  let sets = 0, vol = 0;
  Object.values(s.ex || {}).forEach(e => doneOf(e.sets).forEach(x => { sets++; if (x.kg > 0 && x.reps > 0 && !e.as) vol += x.kg * x.reps; }));
  return { sets, vol };
}
function sessPRs(s) {
  let n = 0;
  Object.entries(s.ex || {}).forEach(([id, e]) => {
    const m = metricOf(e); if (!m) return;
    const b = bestBefore({ id, n: e.n }, s.id, m.u, e.as);
    if (b != null && better(m.y, b, e.as)) n++;
  });
  return n;
}

/* --------------------------------------------------------------- ripetizioni */
const repParts = ex => String(ex.reps || '').split('/').map(x => x.trim()).filter(Boolean);
const isPyr = ex => repParts(ex).length >= 3;
function repTarget(ex, i) {
  const p = repParts(ex);
  if (p.length >= 3) return p[Math.min(i, p.length - 1)];
  if (p.length === 1 && /^\d+$/.test(p[0])) return p[0];
  return null;
}
function repTop(ex, i) {
  const p = repParts(ex).map(Number).filter(n => !isNaN(n) && n > 0);
  if (!p.length) return null;
  if (p.length >= 3) return p[Math.min(i, p.length - 1)];
  return Math.max(...p);
}
const repTxt = ex => { const r = String(ex.reps || '').trim(); return !r ? '—' : /^max$/i.test(r) ? 'max' : r; };
const rangeTxt = ex => { const r = repTxt(ex); return r.includes('/') && !isPyr(ex) ? r.replace('/', '–') : r; };
const schemeTxt = ex => (ex.type === 'time' ? `${ex.sets} × ${fmtSec(ex.dur)}` : `${ex.sets} × ${repTxt(ex)}`);
const badgeCls = r => (r >= 120 ? 'b-h' : r >= 60 ? 'b-m' : 'b-l');
const setTxt = (x, t) => (t === 'time' ? fmtSec(x.sec || 0) : x.kg > 0 ? `${fmtKg(x.kg)}×${x.reps ?? '?'}` : x.reps != null ? `${x.reps} rip` : '✓');
const setsLine = (arr, t) => doneOf(arr).map(x => setTxt(x, t)).join(' · ');

/* -------------------------------------------------------------- navigazione */
const VIEWS = ['oggi', 'scheda', 'progressi'];
let view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'oggi';
function go(v) {
  view = v;
  if (location.hash.slice(1) !== v) { try { history.replaceState(null, '', '#' + v); } catch (e) { location.hash = v; } }
  renderAll(); window.scrollTo({ top: 0 });
}
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (VIEWS.includes(v) && v !== view) { view = v; renderAll(); window.scrollTo({ top: 0 }); } });
$('.tabbar').addEventListener('click', ev => { const b = ev.target.closest('[data-v]'); if (b) go(b.dataset.v); });

/* ---------------------------------------------------------------- avvisi */
let toastT = null;
function toast(msg, red) {
  const t = $('#toast');
  t.textContent = msg; t.className = 'toast on' + (red ? ' red' : '');
  clearTimeout(toastT); toastT = setTimeout(() => { t.className = 'toast'; }, 2600);
}

/* ============================================================ OGGI ===== */
let selDay = null, selSch = null, armReset = false;
const openMap = {};
function openSet(day, sess) {
  if (!openMap[day.id]) {
    openMap[day.id] = new Set();
    const f = day.ex.find(ex => !(ex.type === 'time' && ex.sets === 1) && doneOf(peek(sess, ex)).length < ex.sets);
    if (f) openMap[day.id].add(f.id);
  }
  return openMap[day.id];
}

function emptyOggi(sch) {
  if (!sch) {
    return `<div class="kicker">Per iniziare</div><h1 class="wide">LA TUA<br>SCHEDA</h1>
      <div class="sub">Crea la scheda, registra carichi e ripetizioni, usa il timer di recupero e guarda crescere i tuoi numeri.</div>
      <div class="emptybox">Tutto resta salvato su questo dispositivo: niente account, niente password.
        <button class="btn full" data-new>CREA LA MIA SCHEDA</button>
        <button class="btn full ghost" data-example>PROVA CON UNA SCHEDA DI ESEMPIO</button>
        <button class="btn full ghost" data-import>IMPORTA UNA SCHEDA O UN BACKUP</button></div>`;
  }
  return `<div class="kicker">${esc(sch.name)}</div><h1 class="wide">OGGI</h1>
    <div class="emptybox">La scheda non ha ancora giorni di allenamento. Aggiungi il primo giorno e i suoi esercizi.
      <button class="btn full" data-add-day>+ AGGIUNGI UN GIORNO</button></div>`;
}

function repRow(ex, e, i, arr, lastSets) {
  const cur = arr[i] || {};
  const ls = lastSets || [];
  const lastKgSame = ls[i] && ls[i].kg != null ? ls[i].kg : null;
  const lastKgAny = (ls.filter(x => x && x.kg != null).slice(-1)[0] || {}).kg ?? null;
  let prevToday = null;
  for (let j = i - 1; j >= 0; j--) if (arr[j] && arr[j].kg != null) { prevToday = arr[j].kg; break; }
  const kgPh = isPyr(ex) ? (lastKgSame ?? prevToday ?? lastKgAny) : (prevToday ?? lastKgSame ?? lastKgAny);
  const lastReps = ls[i] && ls[i].reps != null ? ls[i].reps : null;
  const repPh = lastReps ?? repTarget(ex, i) ?? rangeTxt(ex);
  return `<div class="sr">
    <span class="sn">${i + 1}</span>
    <label class="fld"><input type="text" inputmode="decimal" autocomplete="off" data-e="${e}" data-i="${i}" data-f="kg"
      value="${cur.kg != null ? fmtKg(cur.kg) : ''}" placeholder="${kgPh != null ? fmtKg(kgPh) : '—'}" aria-label="Kg serie ${i + 1}"><em>kg</em></label>
    <label class="fld"><input type="text" inputmode="numeric" autocomplete="off" data-e="${e}" data-i="${i}" data-f="reps"
      value="${cur.reps != null ? cur.reps : ''}" placeholder="${esc(repPh)}" aria-label="Ripetizioni serie ${i + 1}"><em>rip</em></label>
    <button type="button" class="ok ${cur.done ? 'on' : ''}" data-ok data-e="${e}" data-i="${i}" aria-label="Serie ${i + 1} fatta">✓</button>
  </div>`;
}
function timeRow(ex, e, i, arr, lastSets, dayId) {
  const cur = arr[i] || {};
  const ls = lastSets || [];
  const ph = ls[i] && ls[i].sec ? ls[i].sec : ex.dur;
  const run = TM.mode === 'work' && TM.ctx && TM.ctx.dayId === dayId && TM.ctx.exId === ex.id && TM.ctx.i === i;
  return `<div class="sr">
    <span class="sn">${i + 1}</span>
    <label class="fld"><input type="text" inputmode="numeric" autocomplete="off" data-e="${e}" data-i="${i}" data-f="sec"
      value="${cur.sec != null ? clock(cur.sec) : ''}" placeholder="${clock(ph)}" aria-label="Durata serie ${i + 1}"><em>min</em></label>
    <button type="button" class="go ${run ? 'run' : ''}" data-play data-e="${e}" data-i="${i}" ${cur.done && !run ? 'disabled style="opacity:.35"' : ''}>${run ? '■ FINE' : '▶ AVVIA'}</button>
    <button type="button" class="ok ${cur.done ? 'on' : ''}" data-ok data-e="${e}" data-i="${i}" aria-label="Serie ${i + 1} fatta">✓</button>
  </div>`;
}

function exCard(sch, day, e, sess, inSS) {
  const ex = day.ex[e];
  const arr = peek(sess, ex);
  const tag = ex.tag || (ex.type === 'time' ? 'A TEMPO' : 'ESERCIZIO');
  const lab = `<span class="${tag.length > 8 ? 'sm' : ''}">${esc(tag)}</span>`;
  const thumbCls = ex.type === 'time' ? 'thumb time' : 'thumb';
  const nDone = doneOf(arr).length;
  const done = nDone >= ex.sets;

  // esercizio a tempo con una sola serie (es. riscaldamento sul tapis roulant)
  if (ex.type === 'time' && ex.sets === 1 && !inSS) {
    const run = TM.mode === 'work' && TM.ctx && TM.ctx.dayId === day.id && TM.ctx.exId === ex.id;
    return `<div class="ex ${done ? 'done' : ''}"><div class="ex-h static"><div class="${thumbCls}">${lab}</div><div class="info">
      <div class="name">${esc(ex.n)}</div><div class="meta">${fmtSec(ex.dur)} · ${esc(ex.note || 'a tempo')}</div>
      <div class="btnrow">
        ${!done ? `<button type="button" class="chk play ${run ? 'on' : ''}" data-play data-e="${e}" data-i="0">${run ? '■ Termina' : '▶ Avvia ' + clock(ex.dur)}</button>` : ''}
        <button type="button" class="chk ${done ? 'on' : ''}" data-ok data-e="${e}" data-i="0">${done ? 'Fatto ✓' : '✓ Segna fatto'}</button>
      </div></div></div></div>`;
  }

  const hist = histFor(ex, sess && sess.id);
  const last = hist[0];
  let lastLine = '', ready = '';
  if (last) {
    const lm = metricOf(last.e);
    const lm2 = lm ? (lm.u === 'kg' ? (last.e.as ? 'min ' : 'max ') + fmtMetric(lm.y, lm.u) : lm.u === 'sec' ? 'max ' + fmtSec(lm.y) : 'max ' + lm.y + ' rip') : setsLine(last.e.sets, last.e.t);
    let rec = '';
    if (lm) {
      const best = bestBefore(ex, sess && sess.id, lm.u, ex.assist);
      if (best != null && better(best, lm.y, ex.assist)) rec = ` · record ${fmtMetric(best, lm.u)}`;
    }
    lastLine = `<div class="last">Ultima volta, ${shortDate(last.s.date)}: ${lm2}${rec}</div>`;
    // suggerimento: tutte le serie completate al massimo delle ripetizioni → aumenta il carico
    if (ex.type === 'reps' && !ex.assist && lm && lm.u === 'kg') {
      const ls = last.e.sets;
      const full = ls.length >= ex.sets && Array.from({ length: ex.sets }, (_, i) => ls[i]).every((x, i) => {
        const top = repTop(ex, i); return x && x.done && top != null && x.reps >= top;
      });
      if (full && nDone === 0) ready = `<span class="ready">↑ Ultima volta hai chiuso tutte le serie: prova ad aumentare il carico</span>`;
    }
  }
  const r = effRest(day, e);
  const g = groupOfIdx(day, e);
  const restBadge = g.length > 1 && e !== g[g.length - 1]
    ? `<span class="badge b-l">poi subito il prossimo</span>`
    : r > 0 ? `<span class="badge ${badgeCls(r)}">rec. ${fmtSec(r)}</span>` : `<span class="badge b-l">senza recupero</span>`;

  const op = openSet(day, sess);
  const isOpen = op.has(ex.id);
  let body = '';
  if (isOpen) {
    const ls = last ? last.e.sets : [];
    const row = ex.type === 'time' ? (i => timeRow(ex, e, i, arr, ls, day.id)) : (i => repRow(ex, e, i, arr, ls));
    body = `<div class="setrows">${Array.from({ length: ex.sets }, (_, i) => row(i)).join('')}</div>`;
    body += hist.length
      ? `<div class="hist">${hist.slice(0, 3).map(o => `<b>${shortDate(o.s.date)}</b> · ${setsLine(o.e.sets, o.e.t)}`).join('<br>')}</div>`
      : `<div class="hint">${ex.type === 'time' ? 'Tocca ▶ AVVIA: parte il conto alla rovescia e a fine serie il recupero.' : 'Prima volta: scrivi kg e ripetizioni e tocca ✓. Da qui in poi vedrai lo storico.'}</div>`;
  }
  const mini = Array.from({ length: ex.sets }, (_, i) => `<i class="${arr[i] && arr[i].done ? 'on' : ''}"></i>`).join('');
  return `<div class="ex ${done ? 'done' : ''} ${isOpen ? 'open' : ''}">
    <div class="ex-h" data-toggle="${ex.id}"><div class="${thumbCls}">${lab}</div><div class="info">
      <div class="name">${esc(ex.n)}</div>
      <div class="meta">${esc(schemeTxt(ex))}${restBadge}</div>
      ${ex.note ? `<div class="note">${esc(ex.note)}</div>` : ''}
      ${lastLine}${ready}
      <div class="mini">${mini}</div>
    </div><div class="chev">›</div></div>${body}</div>`;
}

function renderOggi() {
  const el = $('#v-oggi');
  const sch = active();
  if (!sch || !sch.days.length) { el.innerHTML = emptyOggi(sch); return; }
  const rot = rotationInfo(sch);
  if (selSch !== sch.id || !sch.days.some(d => d.id === selDay)) { selSch = sch.id; selDay = sch.days[rot.todayIdx].id; }
  const dIdx = sch.days.findIndex(d => d.id === selDay), day = sch.days[dIdx];
  const dotIdx = rot.finished ? rot.nextIdx : rot.todayIdx;
  const chips = sch.days.map((d, i) => `<button type="button" class="dchip ${i === dotIdx ? 'next' : ''} ${i === dIdx ? 'sel' : ''}" data-day="${d.id}">
      <small>${esc(d.name || 'Giorno')}</small><b>${LETTER(i)}</b></button>`).join('');
  const sess = getSess(sch, day, false);
  const isToday = dIdx === rot.todayIdx;
  const kick = isToday ? 'Oggi' : (rot.finished && dIdx === rot.nextIdx ? 'Prossimo allenamento' : 'Anteprima');
  const st = dayStats(day);

  let head = `<nav class="days">${chips}</nav>
    <div class="kicker">${kick}</div>
    <h1 class="wide">GIORNO ${LETTER(dIdx)}</h1>
    <div class="sub">${esc((day.name || 'Senza nome').toUpperCase())} · ${st.n} esercizi · ${st.sets} serie · ~${st.dur}</div>`;

  if (!day.ex.length) {
    el.innerHTML = head + `<div class="emptybox">Questo giorno non ha ancora esercizi.
      <button class="btn full" data-add-ex="${day.id}">+ AGGIUNGI ESERCIZIO</button></div>`;
    return;
  }

  let doneSets = 0;
  day.ex.forEach(ex => { doneSets += Math.min(doneOf(peek(sess, ex)).length, ex.sets); });

  let doneCard = '';
  if (sess && sess.fin) {
    const inf = sessInfo(sess), prs = sessPRs(sess);
    const nx = sch.days[(dIdx + 1) % sch.days.length];
    doneCard = `<div class="donecard"><div class="tl2">Allenamento completato</div>
      <h3 class="wide">BEL LAVORO!</h3>
      <p>Prossima volta: <b>Giorno ${LETTER((dIdx + 1) % sch.days.length)} · ${esc(nx.name || '')}</b></p>
      <div class="stat3"><div><small>Serie</small><b>${inf.sets}</b></div><div><small>Kg sollevati</small><b>${fmtInt(inf.vol)}</b></div><div><small>Record</small><b>${prs}</b></div></div>
      <button type="button" class="pill" style="margin-top:12px;color:#3a3732;border-color:rgba(0,0,0,.2)" data-reopen>Riapri l'allenamento</button></div>`;
  }

  const groups = groupsOf(day);
  const rows = groups.map(g => {
    if (g.length === 1) return exCard(sch, day, g[0], sess, false);
    const lastEx = day.ex[g[g.length - 1]];
    return `<div class="ss"><div class="ss-h"><span><b>Superserie</b> · ${g.length}</span><span>${lastEx.rest ? 'rec. ' + fmtSec(lastEx.rest) + ' dopo il giro' : 'senza recupero'}</span></div>
      ${g.map(i => exCard(sch, day, i, sess, true)).join('')}</div>`;
  }).join('');

  el.innerHTML = head + `
    <div class="prog"><div class="pbar"><i style="width:${st.sets ? Math.round(doneSets / st.sets * 100) : 0}%"></i></div>
      <span class="ptxt">${doneSets}/${st.sets}</span>
      <button type="button" class="pill ${armReset ? 'arm' : ''}" data-reset>${armReset ? 'Tocca per azzerare' : 'Azzera oggi'}</button></div>
    ${doneCard}
    <div class="list">${rows}</div>
    ${sess && hasDone(sess) && !sess.fin ? `<button type="button" class="btn full finish" data-finish>TERMINA ALLENAMENTO</button>` : ''}`;
}

function ctxDay() {
  const sch = active(); if (!sch) return {};
  const day = sch.days.find(d => d.id === selDay);
  return { sch, day };
}
const vOggi = $('#v-oggi');
vOggi.addEventListener('input', ev => {
  const inp = ev.target; if (!inp.dataset.f) return;
  const { sch, day } = ctxDay(); if (!day) return;
  const ex = day.ex[+inp.dataset.e], i = +inp.dataset.i; if (!ex) return;
  const arr = entry(sch, day, ex);
  const f = inp.dataset.f;
  let v;
  if (f === 'sec') v = parseTime(inp.value);
  else { const n = num(inp.value); v = f === 'kg' ? n : (n == null ? null : Math.round(n)); }
  if (v == null) delete arr[i][f]; else arr[i][f] = v;
  save();
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.tagName === 'INPUT' && !ev.target.closest('.sheet') && ev.target.id !== 'bwin') ev.target.blur(); });

vOggi.addEventListener('click', async ev => {
  unlockAudio();
  const t = ev.target;
  if (t.closest('[data-new]')) { newSchedaSheet(); return; }
  if (t.closest('[data-example]')) { const s = exampleScheda(); S.schede.push(s); S.activeId = s.id; save(); renderAll(); toast('Scheda di esempio caricata: modificala come vuoi'); return; }
  if (t.closest('[data-import]')) { $('#file-in').click(); return; }
  if (t.closest('[data-add-day]')) { daySheet(null); return; }
  const addEx = t.closest('[data-add-ex]');
  if (addEx) { exSheet(addEx.dataset.addEx, null); return; }
  const chip = t.closest('[data-day]');
  if (chip) { selDay = chip.dataset.day; armReset = false; renderOggi(); return; }

  const { sch, day } = ctxDay(); if (!day) return;

  if (t.closest('[data-reset]')) {
    if (armReset) {
      delete S.sessions[sessId(day)]; armReset = false; delete openMap[day.id];
      if (TM.ctx && TM.ctx.dayId === day.id) stopTimer();
      save();
    } else {
      armReset = true;
      setTimeout(() => { if (armReset) { armReset = false; renderOggi(); } }, 3000);
    }
    renderOggi(); return;
  }
  if (t.closest('[data-finish]')) { finishWorkout(sch, day); return; }
  if (t.closest('[data-reopen]')) { const s = getSess(sch, day, false); if (s) { s.fin = false; save(); renderOggi(); } return; }

  const play = t.closest('[data-play]');
  if (play) {
    const e = +play.dataset.e, i = +play.dataset.i, ex = day.ex[e];
    const running = TM.mode === 'work' && TM.ctx && TM.ctx.exId === ex.id && TM.ctx.i === i && TM.ctx.dayId === day.id;
    if (running) { finishWorkNow(); return; }
    const row = play.closest('.sr');
    const inSec = row ? parseTime(row.querySelector('[data-f="sec"]').value) : null;
    const phSec = row ? parseTime(row.querySelector('[data-f="sec"]').placeholder) : null;
    const sec = inSec ?? phSec ?? ex.dur;
    startWork(sec, { schId: sch.id, dayId: day.id, exId: ex.id, i }, ex.n, ex.sets > 1 ? `Serie ${i + 1} di ${ex.sets}` : 'A tempo');
    requestWake(); renderOggi(); return;
  }

  const ok = t.closest('[data-ok]');
  if (ok) {
    const e = +ok.dataset.e, i = +ok.dataset.i, ex = day.ex[e];
    const arr = entry(sch, day, ex), cur = arr[i];
    if (cur.done) {
      cur.done = false;
      if (TM.mode === 'rest' || (TM.ctx && TM.ctx.exId === ex.id && TM.ctx.i === i)) stopTimer();
      save(); renderOggi(); return;
    }
    const row = ok.closest('.sr');
    if (ex.type === 'reps' && row) {
      const kgIn = row.querySelector('[data-f="kg"]'), rIn = row.querySelector('[data-f="reps"]');
      const kg = num(kgIn.value) ?? num(kgIn.placeholder);
      const reps = num(rIn.value) ?? num(rIn.placeholder);
      if (kg != null) cur.kg = kg;
      if (reps != null) cur.reps = Math.round(reps);
    } else if (ex.type === 'time') {
      if (TM.mode === 'work' && TM.ctx && TM.ctx.exId === ex.id && TM.ctx.i === i) { finishWorkNow(); return; }
      const sIn = row ? row.querySelector('[data-f="sec"]') : null;
      cur.sec = (sIn && (parseTime(sIn.value) ?? parseTime(sIn.placeholder))) || cur.sec || ex.dur;
    }
    cur.done = true;
    save();
    afterSetDone(sch, day, e, i);
    renderOggi(); return;
  }

  const tg = t.closest('[data-toggle]');
  if (tg) {
    const sess = getSess(sch, day, false), op = openSet(day, sess), id = tg.dataset.toggle;
    op.has(id) ? op.delete(id) : op.add(id);
    renderOggi();
  }
});

/* dopo ogni serie completata: record, superserie, recupero */
const prShown = {};
function checkPR(ex, s) {
  const e = s.ex[ex.id]; const m = metricOf(e); if (!m) return;
  const best = bestBefore(ex, s.id, m.u, !!e.as);
  if (best == null) return;
  const key = s.id + ex.id;
  if (better(m.y, best, !!e.as) && (prShown[key] == null || better(m.y, prShown[key], !!e.as))) {
    prShown[key] = m.y;
    setTimeout(() => toast(`Nuovo record! ${ex.n}: ${fmtMetric(m.y, m.u)}`, true), 150);
  }
}
function afterSetDone(sch, day, e, i) {
  const ex = day.ex[e];
  const s = getSess(sch, day, true);
  const arr = s.ex[ex.id].sets, cur = arr[i];
  checkPR(ex, s);
  requestWake();
  const op = openSet(day, s);
  const g = groupOfIdx(day, e), pos = g.indexOf(e);
  const pending = idx => { const x = day.ex[idx]; return doneOf(peek(s, x)).length < x.sets; };
  const label = ex.type === 'time'
    ? `${ex.n} · ${fmtSec(cur.sec || ex.dur)}`
    : `${ex.n}${cur.kg > 0 ? ` · ${fmtKg(cur.kg)} kg × ${cur.reps ?? '?'}` : cur.reps ? ` · ${cur.reps} rip` : ''}`;

  // superserie: si passa subito al prossimo esercizio del gruppo
  if (g.length > 1 && pos < g.length - 1) {
    const nx = day.ex[g[pos + 1]];
    if (pending(g[pos + 1])) {
      op.add(nx.id);
      flash('SUPERSERIE · SENZA RECUPERO', `Ora: ${nx.n}`, `Giro ${i + 1}`);
      return;
    }
  }
  let next = '';
  if (g.length > 1) {
    const fp = g.find(pending);
    if (fp != null) { next = `Poi: ${day.ex[fp].n} · giro ${i + 2}`; op.add(day.ex[fp].id); }
  } else if (doneOf(arr).length < ex.sets) {
    next = `Poi: serie ${Math.min(i + 2, ex.sets)} di ${ex.sets}`;
  }
  if (!next) {
    g.forEach(idx => op.delete(day.ex[idx].id));
    let ni = day.ex.findIndex((x, j) => j > g[g.length - 1] && pending(j));
    if (ni < 0) ni = day.ex.findIndex((x, j) => pending(j));
    if (ni >= 0) {
      const nx = day.ex[ni];
      if (!(nx.type === 'time' && nx.sets === 1)) op.add(nx.id);
      next = `Poi: ${nx.n}`;
    } else next = 'Hai finito! Tocca “Termina allenamento”';
  }
  const rest = effRest(day, e);
  if (rest > 0) startRest(rest, label, next);
  else flash('FATTO', label, next);
}

async function finishWorkout(sch, day) {
  const s = getSess(sch, day, false); if (!s) return;
  const st = dayStats(day);
  let doneSets = 0; day.ex.forEach(ex => { doneSets += Math.min(doneOf(peek(s, ex)).length, ex.sets); });
  if (doneSets < st.sets) {
    const ok = await confirmBox('Terminare l\'allenamento?', `Hai completato ${doneSets} serie su ${st.sets}. Le serie fatte restano salvate nei progressi.`, 'Termina', false);
    if (!ok) return;
  }
  s.fin = true; s.upd = Date.now();
  stopTimer(); releaseWake(); save();
  renderOggi(); window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ========================================================== SCHEDA ===== */
const ICON_EDIT = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="m13.5 6.5 4 4"/></svg>';
function renderScheda() {
  const el = $('#v-scheda');
  const sch = active();
  if (!sch) {
    el.innerHTML = `<div class="kicker">La tua scheda</div><h1 class="wide">SCHEDA</h1>
      <div class="emptybox">Non hai ancora una scheda.
        <button class="btn full" data-new>CREA LA MIA SCHEDA</button>
        <button class="btn full ghost" data-example>USA LA SCHEDA DI ESEMPIO</button>
        <button class="btn full ghost" data-import>IMPORTA DA FILE</button></div>
      ${settingsHTML()}`;
    return;
  }
  const rot = rotationInfo(sch);
  const rotTxt = sch.days.length
    ? sch.days.map((d, i) => LETTER(i)).join(' → ') + (sch.days.length > 1 ? ' → di nuovo A' : '')
    : 'Nessun giorno';
  const nExTot = sch.days.reduce((a, d) => a + d.ex.length, 0);
  const others = S.schede.length - 1;

  const days = sch.days.map((d, di) => {
    const st = dayStats(d);
    const groups = groupsOf(d);
    const rows = groups.map(g => g.map((i, k) => {
      const x = d.ex[i]; const r = effRest(d, i);
      const inSS = g.length > 1;
      const right = `${schemeTxt(x)}${inSS && k < g.length - 1 ? '' : r ? ' · rec. ' + fmtSec(r) : ''}`;
      return `<button type="button" class="drow ${inSS ? 'ssrow' : ''}" data-edit-ex="${d.id}|${x.id}">
        <span class="l">${inSS && k === 0 ? '<span class="tag">Superserie</span>' : ''}${esc(x.n)}</span>
        <span class="r">${esc(right)}<i>›</i></span></button>`;
    }).join('')).join('');
    return `<div class="dcard">
      <div class="dhead"><div class="dl wide">${LETTER(di)}</div>
        <div class="grow"><div class="dt">${esc(d.name || 'Senza nome')}</div><div class="ds">${st.n} esercizi · ${st.sets} serie · ~${st.dur}${di === rot.todayIdx && !rot.finished ? ' · <b style="color:var(--red)">oggi</b>' : ''}</div></div>
        <button type="button" class="icon" data-edit-day="${d.id}" aria-label="Modifica giorno ${LETTER(di)}">${ICON_EDIT}</button></div>
      ${rows || '<div class="psub" style="padding:6px 0 4px">Nessun esercizio: aggiungi il primo.</div>'}
      <div class="row2"><button type="button" class="btn dashed" data-add-ex="${d.id}">+ ESERCIZIO</button>
        <button type="button" class="btn" data-goto="${d.id}" ${d.ex.length ? '' : 'disabled'}>APRI GIORNO ${LETTER(di)}</button></div>
    </div>`;
  }).join('');

  el.innerHTML = `<div class="kicker">La rotazione</div><h1 class="wide">SCHEDA</h1>
    <div class="sub">${esc(rotTxt)}</div>
    <div class="card active">
      <div style="min-width:0"><div class="tl2">Scheda attiva</div><b>${esc(sch.name)}</b>
        <div class="psub">${sch.days.length} ${sch.days.length === 1 ? 'giorno' : 'giorni'} · ${nExTot} esercizi${others > 0 ? ` · ${others} in archivio` : ''}</div></div>
      <button type="button" class="icon" data-rename aria-label="Rinomina scheda">${ICON_EDIT}</button>
    </div>
    <div class="row2"><button type="button" class="btn ghost" data-schede>LE MIE SCHEDE</button><button type="button" class="btn ghost" data-share>CONDIVIDI</button></div>
    ${days}
    <button type="button" class="btn full dashed" data-add-day style="margin-top:14px">+ AGGIUNGI GIORNO</button>
    <div class="card"><h3>Come funziona</h3>
      <div class="psub" style="font-size:13.5px;color:#cfcbc3;line-height:1.55;margin-top:8px">
      I giorni si alternano a rotazione: dopo l'ultimo si ricomincia da A. In OGGI trovi sempre il prossimo allenamento.<br><br>
      Per ogni serie scrivi kg e ripetizioni e tocca ✓: si salva e parte il recupero. I numeri in grigio sono quelli dell'ultima volta; se non scrivi nulla, ✓ salva quelli.<br><br>
      Per collegare due esercizi in superserie, apri il primo e attiva “Superserie con il successivo”.</div></div>
    ${settingsHTML()}`;
}
function settingsHTML() {
  const st = S.settings;
  const sw = (k, t, d) => `<div class="optrow"><div><b>${t}</b><small>${d}</small></div><button type="button" class="sw ${st[k] ? 'on' : ''}" data-set="${k}" aria-label="${t}" aria-pressed="${!!st[k]}"></button></div>`;
  const sch = active();
  const autoGoal = sch && sch.days.length ? Math.min(7, sch.days.length) : 3;
  const goal = st.goal || autoGoal;
  return `<div class="card"><h3>Impostazioni</h3>
      ${sw('sound', 'Suono a fine recupero', 'Tre bip quando il tempo è scaduto')}
      ${sw('vibrate', 'Vibrazione', 'Solo sui telefoni che la supportano')}
      ${sw('wake', 'Schermo sempre acceso', 'Durante l\'allenamento lo schermo non si spegne')}
      <div class="optrow" style="display:block"><b>Obiettivo settimanale</b><small>Allenamenti a settimana, usato nei progressi</small>
        <div class="chips" style="margin-top:10px">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" class="chip ${n === goal ? 'on' : ''}" data-goal="${n}">${n}</button>`).join('')}</div></div>
    </div>
    <div class="card"><h3>Backup</h3>
      <div class="psub">I dati restano solo su questo dispositivo e in questo browser. Esporta un backup ogni tanto, o prima di cambiare telefono.</div>
      <div class="row2"><button type="button" class="btn ghost" data-export>ESPORTA</button><button type="button" class="btn ghost" data-import>IMPORTA</button></div>
      <button type="button" class="danger" data-wipe style="width:100%">Cancella tutti i dati</button>
    </div>`;
}

const vScheda = $('#v-scheda');
vScheda.addEventListener('click', ev => {
  const t = ev.target;
  if (t.closest('[data-new]')) { newSchedaSheet(); return; }
  if (t.closest('[data-example]')) { const s = exampleScheda(); S.schede.push(s); S.activeId = s.id; save(); renderAll(); toast('Scheda di esempio caricata'); return; }
  if (t.closest('[data-import]')) { $('#file-in').click(); return; }
  if (t.closest('[data-export]')) { exportBackup(); return; }
  if (t.closest('[data-wipe]')) { wipeAll(); return; }
  if (t.closest('[data-schede]')) { schedeSheet(); return; }
  if (t.closest('[data-rename]')) { renameSheet(); return; }
  if (t.closest('[data-share]')) { shareScheda(active()); return; }
  if (t.closest('[data-add-day]')) { daySheet(null); return; }
  const set = t.closest('[data-set]');
  if (set) {
    const k = set.dataset.set; S.settings[k] = !S.settings[k]; save();
    if (k === 'wake' && !S.settings.wake) releaseWake();
    if (k === 'sound' && S.settings.sound) { unlockAudio(); beep(); }
    renderScheda(); return;
  }
  const gl = t.closest('[data-goal]');
  if (gl) { S.settings.goal = +gl.dataset.goal; save(); renderScheda(); return; }
  const ed = t.closest('[data-edit-day]');
  if (ed) { daySheet(ed.dataset.editDay); return; }
  const ae = t.closest('[data-add-ex]');
  if (ae) { exSheet(ae.dataset.addEx, null); return; }
  const ee = t.closest('[data-edit-ex]');
  if (ee) { const [d, x] = ee.dataset.editEx.split('|'); exSheet(d, x); return; }
  const gt = t.closest('[data-goto]');
  if (gt) { selDay = gt.dataset.goto; selSch = S.activeId; armReset = false; go('oggi'); }
});

/* ------------------------------------------------------- pannelli modali */
const SB = $('#sheet-bg'), SH = $('#sheet');
let sheetCtl = null;
function openSheet(html, ctl) {
  SH.innerHTML = html; sheetCtl = ctl || {};
  SB.hidden = false; document.body.classList.add('locked');
  SH.scrollTop = 0;
}
function closeSheet() {
  SB.hidden = true; SH.innerHTML = ''; sheetCtl = null; document.body.classList.remove('locked');
}
SB.addEventListener('click', ev => {
  if (ev.target === SB || ev.target.closest('[data-close]')) {
    const c = sheetCtl; closeSheet(); if (c && c.onClose) c.onClose(); return;
  }
  if (sheetCtl && sheetCtl.click) sheetCtl.click(ev);
});
SH.addEventListener('input', ev => { if (sheetCtl && sheetCtl.input) sheetCtl.input(ev); });
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && !SB.hidden) { const c = sheetCtl; closeSheet(); if (c && c.onClose) c.onClose(); }
});
const sheetHead = (title, sub) => `<div class="sh-t"><h2 class="wide">${title}</h2><button type="button" class="x" data-close aria-label="Chiudi">✕</button></div>${sub ? `<div class="sh-p">${sub}</div>` : ''}`;

function confirmBox(title, text, okLabel = 'Conferma', danger = true) {
  return new Promise(res => {
    let done = false;
    openSheet(`${sheetHead(esc(title).toUpperCase())}<div class="sh-p">${esc(text)}</div>
      <div class="sh-actions"><button type="button" class="btn ${danger ? '' : 'cream'}" data-yes>${esc(okLabel)}</button>
      <button type="button" class="btn ghost" data-close>Annulla</button></div>`, {
      click(ev) { if (ev.target.closest('[data-yes]')) { done = true; closeSheet(); res(true); } },
      onClose() { if (!done) res(false); }
    });
  });
}

/* --- esercizio: nuovo / modifica --- */
function exSheet(dayId, exId) {
  const sch = active(); if (!sch) return;
  const day = sch.days.find(d => d.id === dayId); if (!day) return;
  const dIdx = sch.days.indexOf(day);
  const src = exId ? day.ex.find(x => x.id === exId) : null;
  const d = src ? clone(src) : sanitizeEx({ n: '', tag: '', type: 'reps', sets: 3, reps: '10', dur: 60, rest: 90 });
  if (!src) d.n = '';
  let restOn = (d.rest || 0) > 0;
  if (!restOn) d.rest = d.type === 'time' ? 60 : 90;

  const idxNow = () => (src ? day.ex.findIndex(x => x.id === d.id) : day.ex.length);
  const readForm = () => {
    const v = id => { const x = SH.querySelector('#' + id); return x ? x.value : null; };
    if (v('f-n') != null) d.n = v('f-n').trim();
    if (v('f-tag') != null) d.tag = v('f-tag').trim().toUpperCase().slice(0, 14);
    if (v('f-reps') != null) d.reps = v('f-reps').trim();
    if (v('f-dur') != null) { const s = parseTime(v('f-dur')); if (s) d.dur = s; }
    if (v('f-rest') != null) { const s = parseTime(v('f-rest')); if (s) d.rest = s; }
    if (v('f-note') != null) d.note = v('f-note').trim();
  };
  const preview = () => {
    const parts = [d.type === 'time' ? `${d.sets} × ${fmtSec(d.dur)}` : `${d.sets} × ${d.reps || '—'}`];
    if (d.ss) parts.push('poi subito il prossimo esercizio');
    else parts.push(restOn ? `recupero ${fmtSec(d.rest)}` : 'senza recupero');
    return `<b>${esc(d.n || 'Esercizio')}</b> · ${esc(parts.join(' · '))}`;
  };
  const render = () => {
    const i = idxNow();
    const nextEx = day.ex[src ? i + 1 : day.ex.length];
    const isTime = d.type === 'time';
    SH.innerHTML = `${sheetHead(src ? 'MODIFICA' : 'NUOVO ESERCIZIO', `Giorno ${LETTER(dIdx)} · ${esc(day.name || 'Senza nome')}`)}
      <label class="lab" for="f-n">Nome esercizio</label>
      <input class="inp" id="f-n" value="${esc(d.n)}" placeholder="Es. Panca piana" autocomplete="off" maxlength="80">
      <label class="lab" for="f-tag">Gruppo muscolare <small>· appare sull'icona</small></label>
      <input class="inp" id="f-tag" value="${esc(d.tag)}" placeholder="Es. PETTO" list="f-tags" autocomplete="off" maxlength="14">
      <datalist id="f-tags">${TAGS.map(t => `<option value="${t}">`).join('')}</datalist>
      <span class="lab">Tipo di esercizio</span>
      <div class="seg"><button type="button" class="${!isTime ? 'on' : ''}" data-type="reps">Serie × ripetizioni</button><button type="button" class="${isTime ? 'on' : ''}" data-type="time">A tempo</button></div>
      <div class="grid2">
        <div><span class="lab">Serie</span>
          <div class="stepper"><button type="button" data-step="-1" aria-label="Meno serie">−</button><b>${d.sets}</b><button type="button" data-step="1" aria-label="Più serie">+</button></div></div>
        <div>${isTime
          ? `<label class="lab" for="f-dur">Durata <small>· min:sec</small></label><input class="inp" id="f-dur" value="${clock(d.dur)}" inputmode="numeric" autocomplete="off">`
          : `<label class="lab" for="f-reps">Ripetizioni</label><input class="inp" id="f-reps" value="${esc(d.reps)}" placeholder="10" autocomplete="off" maxlength="30">`}</div>
      </div>
      ${isTime
        ? `<div class="chips" style="margin-top:10px">${DUR_CHIPS.map(s => `<button type="button" class="chip ${s === d.dur ? 'on' : ''}" data-dur="${s}">${fmtSec(s)}</button>`).join('')}</div>`
        : `<div class="psub" style="margin-top:8px">Esempi: <b>10</b> · <b>8/10</b> (da 8 a 10) · <b>12/10/8/6</b> (piramide, una per serie) · <b>MAX</b></div>`}

      ${d.ss
        ? `<div class="preview">Questo esercizio è in superserie: il recupero si imposta sull'ultimo esercizio del gruppo e parte dopo ogni giro.</div>`
        : `<div class="optrow"><div><b>Recupero tra le serie</b><small>${isTime ? 'Parte da solo quando finisce il tempo' : 'Parte quando tocchi ✓ a fine serie'}</small></div>
            <button type="button" class="sw ${restOn ? 'on' : ''}" data-sw="rest" aria-label="Recupero tra le serie"></button></div>
          ${restOn ? `<div class="chips">${REST_CHIPS.map(s => `<button type="button" class="chip ${s === d.rest ? 'on' : ''}" data-rest="${s}">${fmtSec(s)}</button>`).join('')}</div>
            <label class="lab" for="f-rest">Oppure scrivi il tempo <small>· min:sec</small></label>
            <input class="inp" id="f-rest" value="${clock(d.rest)}" inputmode="numeric" autocomplete="off">` : ''}`}

      <div class="optrow"><div><b>Superserie con il successivo</b><small>${nextEx ? `Subito dopo: ${esc(nextEx.n)}, senza recupero in mezzo` : 'È l\'ultimo esercizio del giorno: aggiungine un altro dopo per collegarli'}</small></div>
        <button type="button" class="sw ${d.ss ? 'on' : ''}" data-sw="ss" aria-label="Superserie con il successivo"></button></div>
      ${!isTime ? `<div class="optrow"><div><b>Esercizio assistito</b><small>Es. trazioni o dip alla macchina: segni i kg di assistenza, meno kg = più forza</small></div>
        <button type="button" class="sw ${d.assist ? 'on' : ''}" data-sw="assist" aria-label="Esercizio assistito"></button></div>` : ''}

      <label class="lab" for="f-note">Note <small>· facoltative</small></label>
      <textarea class="inp" id="f-note" maxlength="300" placeholder="Es. Il carico sale a ogni serie">${esc(d.note)}</textarea>
      <div class="preview" id="f-prev">${preview()}</div>
      ${src ? `<div class="move"><button type="button" class="btn ghost" data-move="-1" ${i === 0 ? 'disabled' : ''}>↑ Sposta su</button><button type="button" class="btn ghost" data-move="1" ${i === day.ex.length - 1 ? 'disabled' : ''}>↓ Sposta giù</button></div>` : ''}
      <div class="sh-actions"><button type="button" class="btn" data-save>${src ? 'SALVA MODIFICHE' : 'AGGIUNGI ESERCIZIO'}</button>
        ${src ? '<button type="button" class="danger" data-del>Elimina esercizio</button>' : ''}</div>`;
  };
  const commit = () => {
    readForm();
    if (!d.n) { toast('Scrivi il nome dell\'esercizio', true); const f = SH.querySelector('#f-n'); f && f.focus(); return false; }
    if (d.type === 'reps' && !d.reps) d.reps = '10';
    const out = sanitizeEx({ ...d, rest: restOn && !d.ss ? d.rest : 0 });
    out.id = d.id;
    const i = day.ex.findIndex(x => x.id === d.id);
    if (i >= 0) day.ex[i] = out; else day.ex.push(out);
    save();
    return true;
  };
  openSheet('', {
    input(ev) { readForm(); const p = SH.querySelector('#f-prev'); if (p) p.innerHTML = preview(); },
    async click(ev) {
      const t = ev.target;
      const ty = t.closest('[data-type]');
      if (ty) { readForm(); d.type = ty.dataset.type; if (d.type === 'time' && !d.dur) d.dur = 60; if (d.type === 'time') d.assist = false; render(); return; }
      const st = t.closest('[data-step]');
      if (st) { readForm(); d.sets = Math.max(1, Math.min(20, d.sets + +st.dataset.step)); render(); return; }
      const du = t.closest('[data-dur]');
      if (du) { readForm(); d.dur = +du.dataset.dur; render(); return; }
      const re = t.closest('[data-rest]');
      if (re) { readForm(); d.rest = +re.dataset.rest; restOn = true; render(); return; }
      const sw = t.closest('[data-sw]');
      if (sw) {
        readForm();
        const k = sw.dataset.sw;
        if (k === 'rest') restOn = !restOn;
        if (k === 'ss') d.ss = !d.ss;
        if (k === 'assist') d.assist = !d.assist;
        render(); return;
      }
      const mv = t.closest('[data-move]');
      if (mv) {
        if (!commit()) return;
        const i = day.ex.findIndex(x => x.id === d.id), j = i + +mv.dataset.move;
        if (j < 0 || j >= day.ex.length) return;
        [day.ex[i], day.ex[j]] = [day.ex[j], day.ex[i]];
        save(); renderAll(); render(); return;
      }
      if (t.closest('[data-save]')) {
        if (!commit()) return;
        closeSheet(); renderAll(); toast(src ? 'Esercizio aggiornato' : 'Esercizio aggiunto'); return;
      }
      if (t.closest('[data-del]')) {
        const ok = await confirmBox('Eliminare l\'esercizio?', `“${d.n || src.n}” verrà tolto dal giorno ${LETTER(dIdx)}. Lo storico dei progressi resta salvato.`, 'Elimina');
        if (ok) { const i = day.ex.findIndex(x => x.id === d.id); if (i >= 0) day.ex.splice(i, 1); save(); renderAll(); toast('Esercizio eliminato'); }
        else exSheet(dayId, exId);
      }
    }
  });
  render();
  if (!src) setTimeout(() => { const f = SH.querySelector('#f-n'); f && f.focus(); }, 280);
}

/* --- giorno: nuovo / modifica --- */
function daySheet(dayId) {
  const sch = active(); if (!sch) return;
  const day = dayId ? sch.days.find(d => d.id === dayId) : null;
  const render = () => {
    const i = day ? sch.days.indexOf(day) : sch.days.length;
    SH.innerHTML = `${sheetHead(day ? `GIORNO ${LETTER(i)}` : 'NUOVO GIORNO', day ? '' : `Sarà il giorno ${LETTER(i)}${i > 0 ? ` e arriverà dopo il giorno ${LETTER(i - 1)} nella rotazione` : ''}.`)}
      <label class="lab" for="f-dn">Nome del giorno</label>
      <input class="inp" id="f-dn" value="${esc(day ? day.name : '')}" placeholder="Es. Gambe, Spinte, Full body" autocomplete="off" maxlength="40">
      ${day ? `<span class="lab">Posizione nella rotazione</span>
        <div class="move" style="margin-top:0"><button type="button" class="btn ghost" data-dmove="-1" ${i === 0 ? 'disabled' : ''}>← Prima</button><button type="button" class="btn ghost" data-dmove="1" ${i === sch.days.length - 1 ? 'disabled' : ''}>Dopo →</button></div>
        <div class="psub" style="margin-top:8px">Spostandolo cambia la lettera: l'ordine A, B, C… segue sempre la rotazione.</div>` : ''}
      <div class="sh-actions"><button type="button" class="btn" data-save>${day ? 'SALVA' : 'CREA GIORNO'}</button>
        ${day ? '<button type="button" class="btn ghost" data-dup>DUPLICA GIORNO</button><button type="button" class="danger" data-del>Elimina giorno</button>' : ''}</div>`;
  };
  const name = () => (SH.querySelector('#f-dn').value || '').trim();
  openSheet('', {
    async click(ev) {
      const t = ev.target;
      if (t.closest('[data-save]')) {
        if (day) day.name = name();
        else {
          const nd = { id: uid(), name: name(), ex: [] };
          sch.days.push(nd);
          save(); closeSheet(); renderAll(); toast(`Giorno ${LETTER(sch.days.length - 1)} creato`);
          exSheet(nd.id, null); return;
        }
        save(); closeSheet(); renderAll(); return;
      }
      const mv = t.closest('[data-dmove]');
      if (mv) {
        day.name = name();
        const i = sch.days.indexOf(day), j = i + +mv.dataset.dmove;
        if (j < 0 || j >= sch.days.length) return;
        [sch.days[i], sch.days[j]] = [sch.days[j], sch.days[i]];
        save(); renderAll(); render(); return;
      }
      if (t.closest('[data-dup]')) {
        const cp = clone(day); cp.id = uid(); cp.name = (name() || day.name || 'Giorno') + ' (copia)';
        cp.ex.forEach(x => { x.id = uid(); });
        sch.days.splice(sch.days.indexOf(day) + 1, 0, cp);
        save(); closeSheet(); renderAll(); toast('Giorno duplicato'); return;
      }
      if (t.closest('[data-del]')) {
        const ok = await confirmBox('Eliminare il giorno?', `Il giorno “${day.name || 'Senza nome'}” e i suoi ${day.ex.length} esercizi verranno tolti dalla scheda. Lo storico dei progressi resta salvato.`, 'Elimina');
        if (ok) { sch.days.splice(sch.days.indexOf(day), 1); save(); renderAll(); toast('Giorno eliminato'); }
        else daySheet(dayId);
      }
    }
  });
  render();
  if (!day) setTimeout(() => { const f = SH.querySelector('#f-dn'); f && f.focus(); }, 280);
}

/* --- schede: archivio --- */
function schedeSheet() {
  const sch = active();
  const others = S.schede.filter(s => s.id !== S.activeId).slice().reverse();
  const info = s => `${s.days.length} ${s.days.length === 1 ? 'giorno' : 'giorni'} · creata il ${shortDate(s.created || today)}`;
  openSheet(`${sheetHead('LE MIE SCHEDE', 'Una scheda è attiva, le altre restano in archivio con tutto il loro storico.')}
    <div class="set-list">
      ${sch ? `<div class="set-item"><div><span class="tag">Attiva</span>${esc(sch.name)}<small>${info(sch)}</small></div></div>` : ''}
      ${others.map(s => `<div class="set-item" style="display:block"><div><span class="tag" style="color:var(--muted)">Archivio</span>${esc(s.name)}<small>${info(s)}</small></div>
        <div class="chips" style="margin-top:10px">
          <button type="button" class="chip" data-use="${s.id}">Rendi attiva</button>
          <button type="button" class="chip" data-dup="${s.id}">Duplica</button>
          <button type="button" class="chip" data-exp="${s.id}">Esporta</button>
          <button type="button" class="chip" data-del="${s.id}" style="color:#ff8a8a">Elimina</button></div></div>`).join('')}
      ${!others.length ? '<div class="psub" style="padding:10px 0">L\'archivio è vuoto. Quando crei una nuova scheda, quella attuale finisce qui.</div>' : ''}
    </div>
    <div class="sh-actions"><button type="button" class="btn" data-newsch>+ NUOVA SCHEDA</button>
      <button type="button" class="btn ghost" data-imp>IMPORTA SCHEDA DA FILE</button></div>`, {
    async click(ev) {
      const t = ev.target;
      if (t.closest('[data-newsch]')) { newSchedaSheet(); return; }
      if (t.closest('[data-imp]')) { closeSheet(); $('#file-in').click(); return; }
      const u = t.closest('[data-use]');
      if (u) { S.activeId = u.dataset.use; selSch = null; save(); closeSheet(); renderAll(); toast('Scheda attivata'); return; }
      const dp = t.closest('[data-dup]');
      if (dp) {
        const s = S.schede.find(x => x.id === dp.dataset.dup);
        const cp = sanitizeScheda(clone(s), true); cp.name = s.name + ' (copia)'; cp.created = today;
        S.schede.push(cp); save(); schedeSheet(); toast('Scheda duplicata'); return;
      }
      const ex = t.closest('[data-exp]');
      if (ex) { shareScheda(S.schede.find(x => x.id === ex.dataset.exp)); return; }
      const dl = t.closest('[data-del]');
      if (dl) {
        const s = S.schede.find(x => x.id === dl.dataset.del);
        const ok = await confirmBox('Eliminare la scheda?', `“${s.name}” verrà eliminata. Gli allenamenti già fatti restano nei progressi.`, 'Elimina');
        if (ok) { S.schede = S.schede.filter(x => x.id !== s.id); save(); toast('Scheda eliminata'); }
        schedeSheet();
      }
    }
  });
}
function newSchedaSheet() {
  const sch = active();
  let mode = 'empty';
  const month = new Date().toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  let nm = '';
  const render = () => {
    SH.innerHTML = `${sheetHead('NUOVA SCHEDA', sch ? `La scheda attuale (“${esc(sch.name)}”) andrà in archivio: potrai riattivarla quando vuoi.` : 'Dai un nome alla scheda, poi aggiungi giorni ed esercizi.')}
      <label class="lab" for="f-sn">Nome della scheda</label>
      <input class="inp" id="f-sn" value="${esc(nm)}" placeholder="Es. Scheda ${esc(month)}" autocomplete="off" maxlength="60">
      <span class="lab">Parti da</span>
      <div class="seg seg3"><button type="button" class="${mode === 'empty' ? 'on' : ''}" data-mode="empty">Vuota</button>
        <button type="button" class="${mode === 'copy' ? 'on' : ''}" data-mode="copy" ${sch ? '' : 'disabled style="opacity:.35"'}>Copia attuale</button>
        <button type="button" class="${mode === 'example' ? 'on' : ''}" data-mode="example">Esempio</button></div>
      <div class="sh-actions"><button type="button" class="btn" data-create>CREA SCHEDA</button></div>`;
  };
  openSheet('', {
    click(ev) {
      const t = ev.target;
      const m = t.closest('[data-mode]');
      if (m && !m.disabled) { nm = SH.querySelector('#f-sn').value; mode = m.dataset.mode; render(); return; }
      if (t.closest('[data-create]')) {
        const name = (SH.querySelector('#f-sn').value || '').trim() || `Scheda ${month}`;
        let s;
        if (mode === 'copy' && sch) { s = sanitizeScheda(clone(sch), true); }
        else if (mode === 'example') { s = exampleScheda(); }
        else { s = { id: uid(), name, created: today, days: [] }; }
        s.name = name; s.created = today;
        S.schede.push(s); S.activeId = s.id; selSch = null;
        save(); closeSheet();
        go('scheda');
        toast(`“${name}” è la tua scheda attiva`);
        if (mode === 'empty') setTimeout(() => daySheet(null), 400);
      }
    }
  });
  render();
}
function renameSheet() {
  const sch = active(); if (!sch) return;
  openSheet(`${sheetHead('RINOMINA SCHEDA')}
    <label class="lab" for="f-rn">Nome della scheda</label>
    <input class="inp" id="f-rn" value="${esc(sch.name)}" autocomplete="off" maxlength="60">
    <div class="sh-actions"><button type="button" class="btn" data-save>SALVA</button></div>`, {
    click(ev) {
      if (ev.target.closest('[data-save]')) {
        const v = (SH.querySelector('#f-rn').value || '').trim(); if (v) sch.name = v;
        save(); closeSheet(); renderAll();
      }
    }
  });
}

/* --- file: esporta, importa, condividi --- */
async function saveFile(obj, name) {
  const text = JSON.stringify(obj, null, 2);
  let file = null;
  try { file = new File([text], name, { type: 'application/json' }); } catch (e) { file = null; }
  const touch = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  if (touch && file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) { toast('Download non riuscito', true); }
}
const slug = s => norm(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'scheda';
function exportBackup() {
  saveNow();
  saveFile({ ...clone(S), app: APP, kind: 'backup', exported: new Date().toISOString() }, `backup-la-mia-scheda-${today}.json`);
}
function shareScheda(s) {
  if (!s) return;
  saveFile({ app: APP, kind: 'scheda', v: 1, scheda: sanitizeScheda(clone(s), false) }, `scheda-${slug(s.name)}.json`);
}
$('#file-in').addEventListener('change', async ev => {
  const f = ev.target.files && ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  let d;
  try { d = JSON.parse(await f.text()); } catch (e) { toast('File non valido', true); return; }
  handleImport(d);
});
function handleImport(d) {
  if (d && d.app === APP && d.kind === 'scheda' && d.scheda) {
    const s = sanitizeScheda(d.scheda, true); s.created = today;
    S.schede.push(s); S.activeId = s.id; selSch = null; save();
    go('scheda'); toast(`Scheda “${s.name}” importata e attivata`); return;
  }
  if (d && d.app === APP && (d.kind === 'backup' || Array.isArray(d.schede))) {
    const nW = Object.keys(d.sessions || {}).length, nS = (d.schede || []).length;
    openSheet(`${sheetHead('IMPORTA BACKUP', `Il file contiene ${nS} ${nS === 1 ? 'scheda' : 'schede'} e ${nW} allenamenti.`)}
      <div class="sh-p"><b>Unisci</b> aggiunge ciò che manca e tiene i dati di questo dispositivo. <b>Sostituisci</b> cancella i dati attuali e mette quelli del backup.</div>
      <div class="sh-actions"><button type="button" class="btn" data-merge>UNISCI</button><button type="button" class="btn ghost" data-replace>SOSTITUISCI TUTTO</button></div>`, {
      click(ev) {
        if (ev.target.closest('[data-merge]')) {
          const inc = migrate(clone(d));
          inc.schede.forEach(s => { if (!S.schede.some(x => x.id === s.id)) S.schede.push(s); });
          Object.entries(inc.sessions).forEach(([k, v]) => { if (!S.sessions[k]) S.sessions[k] = v; });
          Object.entries(inc.body).forEach(([k, v]) => { if (!S.body[k]) S.body[k] = v; });
          if (!active() && S.schede.length) S.activeId = S.schede[0].id;
          save(); closeSheet(); selSch = null; renderAll(); toast('Backup unito');
        }
        if (ev.target.closest('[data-replace]')) {
          S = migrate(clone(d)); selSch = null; save(); closeSheet(); renderAll(); toast('Backup ripristinato');
        }
      }
    });
    return;
  }
  toast('Questo file non è una scheda o un backup dell\'app', true);
}
async function wipeAll() {
  const ok = await confirmBox('Cancellare tutto?', 'Schede, allenamenti, progressi e peso corporeo verranno eliminati da questo dispositivo. Se vuoi tenerli, esporta prima un backup.', 'Cancella tutto');
  if (!ok) return;
  stopTimer(); S = blank(); selSch = null; saveNow(); go('oggi'); toast('Dati cancellati');
}

/* ========================================================= GRAFICI ===== */
function niceStep(range, n) {
  const raw = range / n, e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * e;
}
function attachTip(wrap, svg, xs, show) {
  const tip = wrap.querySelector('.tip'), cross = svg.querySelector('.cross');
  const pick = ev => {
    const r = svg.getBoundingClientRect(), vbW = svg.viewBox.baseVal.width;
    const x = (ev.clientX - r.left) / r.width * vbW;
    let best = 0; xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i; });
    tip.innerHTML = show(best);
    const px = xs[best] / vbW * r.width;
    tip.style.left = Math.min(Math.max(px, 70), r.width - 70) + 'px';
    tip.style.opacity = 1;
    if (cross) { cross.setAttribute('x1', xs[best]); cross.setAttribute('x2', xs[best]); cross.style.opacity = 1; }
    svg.querySelectorAll('[data-pt]').forEach(c => c.setAttribute('r', +c.dataset.pt === best ? 6 : 4));
  };
  const hide = () => { tip.style.opacity = 0; if (cross) cross.style.opacity = 0; svg.querySelectorAll('[data-pt]').forEach(c => c.setAttribute('r', 4)); };
  svg.addEventListener('pointermove', pick); svg.addEventListener('pointerdown', pick); svg.addEventListener('pointerleave', hide);
}
function lineChart(el, pts, fy, tipFn) {
  if (!pts.length) { el.innerHTML = '<div class="empty">Ancora nessun dato.</div>'; return; }
  const Wd = 340, H = 180, pl = 40, pr = 14, pt = 30, pb = 24;
  let lo = Math.min(...pts.map(p => p.y)), hi = Math.max(...pts.map(p => p.y));
  if (lo === hi) { lo -= Math.max(1, lo * 0.1); hi += Math.max(1, hi * 0.1); }
  const step = niceStep(hi - lo, 3);
  lo = Math.max(0, Math.floor(lo / step) * step); hi = Math.ceil(hi / step) * step;
  const xs = pts.map((_, i) => (pts.length === 1 ? pl + (Wd - pl - pr) / 2 : pl + i * (Wd - pl - pr) / (pts.length - 1)));
  const Y = v => pt + (1 - (v - lo) / (hi - lo)) * (H - pt - pb);
  let g = '';
  for (let v = lo; v <= hi + 1e-9; v += step)
    g += `<line x1="${pl}" x2="${Wd - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2a2a2f" stroke-width="1"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="10.5" fill="#98959d" font-weight="600">${fy(v)}</text>`;
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${xs[i].toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  const dots = pts.map((p, i) => `<circle data-pt="${i}" cx="${xs[i]}" cy="${Y(p.y)}" r="4" fill="#e4112d" stroke="#1a1a1d" stroke-width="2"/>`).join('');
  const xl = `<text x="${xs[0]}" y="${H - 6}" text-anchor="${pts.length === 1 ? 'middle' : 'start'}" font-size="10.5" fill="#98959d" font-weight="600">${shortDate(pts[0].x)}</text>` +
    (pts.length > 1 ? `<text x="${xs[xs.length - 1]}" y="${H - 6}" text-anchor="end" font-size="10.5" fill="#98959d" font-weight="600">${shortDate(pts[pts.length - 1].x)}</text>` : '');
  el.innerHTML = `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Grafico andamento">${g}<line class="cross" x1="0" x2="0" y1="${pt}" y2="${H - pb}" stroke="#77747c" stroke-width="1" style="opacity:0"/>
    <path d="${path}" fill="none" stroke="#e4112d" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${dots}${xl}
    <rect x="0" y="0" width="${Wd}" height="${H}" fill="transparent"/></svg><div class="tip"></div>` +
    (pts.length === 1 ? '<div class="empty" style="padding:6px 0 0">Dalla prossima volta vedrai l\'andamento.</div>' : '');
  attachTip(el, el.querySelector('svg'), xs, tipFn);
}
function barChart(el, bars, goal) {
  const Wd = 340, H = 170, pl = 22, pr = 8, pt = 30, pb = 24;
  const hi = Math.max(goal + 1, ...bars.map(b => b.v));
  const slot = (Wd - pl - pr) / bars.length, bw = Math.min(26, slot - 10);
  const Y = v => pt + (1 - v / hi) * (H - pt - pb), base = Y(0);
  const xs = bars.map((_, i) => pl + slot * i + slot / 2);
  let g = '';
  for (let v = 0; v <= hi; v += (hi > 6 ? 2 : 1))
    g += `<line x1="${pl}" x2="${Wd - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2a2a2f"/><text x="${pl - 7}" y="${Y(v) + 4}" text-anchor="end" font-size="10.5" fill="#98959d" font-weight="600">${v}</text>`;
  g += `<line x1="${pl}" x2="${Wd - pr}" y1="${Y(goal)}" y2="${Y(goal)}" stroke="#efe9df" stroke-dasharray="4 4" stroke-width="1.2" opacity=".55"/>
    <text x="${Wd - pr}" y="${Y(goal) - 6}" text-anchor="end" font-size="10.5" fill="#cfcbc3" font-weight="700">obiettivo ${goal}</text>`;
  const rects = bars.map((b, i) => {
    const x = xs[i] - bw / 2;
    if (!b.v) return `<rect x="${x}" y="${base - 2}" width="${bw}" height="2" rx="1" fill="#3a3a40"/>`;
    const y = Y(b.v), r = Math.min(4, (base - y) / 2);
    return `<path d="M${x},${base} V${y + r} Q${x},${y} ${x + r},${y} H${x + bw - r} Q${x + bw},${y} ${x + bw},${y + r} V${base} Z" fill="#e4112d"/>`;
  }).join('');
  const lbl = bars.map((b, i) => ((i === 0 || i === bars.length - 1 || i === Math.floor(bars.length / 2))
    ? `<text x="${xs[i]}" y="${H - 6}" text-anchor="middle" font-size="10.5" fill="#98959d" font-weight="600">${b.label}</text>` : '')).join('');
  el.innerHTML = `<svg viewBox="0 0 ${Wd} ${H}" role="img" aria-label="Allenamenti a settimana">${g}${rects}${lbl}<rect x="0" y="0" width="${Wd}" height="${H}" fill="transparent"/></svg><div class="tip"></div>`;
  attachTip(el, el.querySelector('svg'), xs, i => bars[i].tip);
}

/* ======================================================= PROGRESSI ===== */
let selEx = null, selExUser = false, showAllPR = false;
const openHist = new Set();
function exIndex() {
  const map = new Map();
  allSessions().forEach(s => Object.values(s.ex).forEach(e => {
    const m = metricOf(e); if (!m) return;
    const k = norm(e.n);
    let o = map.get(k);
    if (!o) map.set(k, o = { key: k, n: e.n, t: e.t, as: !!e.as, pts: [] });
    const same = o.pts.find(p => p.sid === s.id && p.u === m.u);
    if (same) { if (better(m.y, same.y, !!e.as)) { same.y = m.y; same.sets = e.sets; } return; }
    o.pts.push({ x: s.date, upd: s.upd || 0, y: m.y, u: m.u, sets: e.sets, t: e.t, n: e.n, as: !!e.as, sid: s.id });
  }));
  map.forEach(o => {
    o.pts.sort((a, b) => a.x.localeCompare(b.x) || a.upd - b.upd);
    const last = o.pts[o.pts.length - 1];
    o.n = last.n; o.t = last.t; o.as = last.as;
    o.u = o.pts.some(p => p.u === 'kg') ? 'kg' : last.u;
    o.pts = o.pts.filter(p => p.u === o.u);
  });
  return map;
}
function renderProgressi() {
  const el = $('#v-progressi');
  const sch = active();
  const ws = allSessions().filter(hasDone).map(s => ({ ...s, ...sessInfo(s) })).sort(sortDesc);
  const thisMon = mondayOf(today);
  const weekDays = Array.from({ length: 7 }, (_, i) => { const d = dObj(thisMon); d.setDate(d.getDate() + i); return ymd(d); });
  const weekDone = new Set(ws.filter(w => w.date >= thisMon).map(w => w.date));
  const monthKey = today.slice(0, 7), monthName = new Date().toLocaleDateString('it-IT', { month: 'long' });
  const mws = ws.filter(w => w.date.startsWith(monthKey));
  const mSets = mws.reduce((a, w) => a + w.sets, 0), mVol = mws.reduce((a, w) => a + w.vol, 0);
  const goal = S.settings.goal || (sch && sch.days.length ? Math.min(7, sch.days.length) : 3);

  // esercizi
  const idx = exIndex();
  const keysActive = [];
  const opts = [];
  if (sch) sch.days.forEach((d, di) => {
    const own = d.ex.filter(x => { const k = norm(x.n); if (keysActive.includes(k)) return false; keysActive.push(k); return true; });
    if (own.length) opts.push({ label: `${LETTER(di)} · ${d.name || 'Senza nome'}`, items: own.map(x => ({ k: norm(x.n), n: x.n })) });
  });
  const otherKeys = [...idx.keys()].filter(k => !keysActive.includes(k));
  if (otherKeys.length) opts.push({ label: 'Altri esercizi', items: otherKeys.map(k => ({ k, n: idx.get(k).n })) });
  if (!selExUser || !opts.some(g => g.items.some(i => i.k === selEx))) {
    let best = null, bd = '';
    idx.forEach((o, k) => { const d = o.pts[o.pts.length - 1].x; if (d > bd) { bd = d; best = k; } });
    selEx = best || (opts[0] && opts[0].items[0].k) || null;
  }
  const optHtml = opts.map(g => `<optgroup label="${esc(g.label)}">${g.items.map(i => `<option value="${esc(i.k)}" ${i.k === selEx ? 'selected' : ''}>${esc(i.n)}${idx.has(i.k) ? ' ●' : ''}</option>`).join('')}</optgroup>`).join('');
  const es = selEx ? idx.get(selEx) : null;
  const P = es ? es.pts : [];
  const unit = es ? es.u : 'kg';
  const fy = unit === 'sec' ? (v => clock(v)) : (v => fmtKg(v));
  const fmtM = v => fmtMetric(v, unit);
  let s3 = '', exHist = '';
  if (P.length) {
    const rec = P.reduce((a, p) => (better(p.y, a.y, es.as) ? p : a), P[0]);
    const lastP = P[P.length - 1], diff = lastP.y - P[0].y;
    const good = es.as ? diff < 0 : diff > 0;
    const dTxt = unit === 'sec' ? fmtSec(Math.abs(diff)) : unit === 'kg' ? `${fmtKg(Math.abs(diff))} kg` : `${Math.abs(diff)} rip`;
    s3 = `<div class="stat3">
      <div><small>Record</small><b>${fmtM(rec.y)}</b><em>${shortDate(rec.x)}</em></div>
      <div><small>Ultima</small><b>${fmtM(lastP.y)}</b><em>${shortDate(lastP.x)}</em></div>
      <div><small>Dall'inizio</small><b>${diff > 0 ? '+' : diff < 0 ? '−' : ''}${dTxt}</b><em>${P.length < 2 ? 'serve un\'altra volta' : good ? 'stai migliorando' : diff === 0 ? 'stabile' : 'in calo'}</em></div></div>`;
    let runBest = null;
    const marks = P.map(p => { const pr = runBest != null && better(p.y, runBest, es.as); if (runBest == null || better(p.y, runBest, es.as)) runBest = p.y; return pr; });
    exHist = P.map((p, i) => ({ p, pr: marks[i] })).reverse().slice(0, 8)
      .map(({ p, pr }) => `<b>${shortDate(p.x)}</b> · ${setsLine(p.sets, p.t)}${pr ? '<span class="pr">RECORD</span>' : ''}`).join('<br>');
  }
  const exLabel = !es ? 'Carico massimo per allenamento'
    : unit === 'kg' ? (es.as ? 'Kg di assistenza più bassi (meno è meglio)' : 'Carico massimo per allenamento')
    : unit === 'sec' ? 'Durata migliore per allenamento' : 'Ripetizioni della serie migliore';

  // record personali
  const prList = [...idx.values()].sort((a, b) => b.pts[b.pts.length - 1].x.localeCompare(a.pts[a.pts.length - 1].x));
  const prRows = (showAllPR ? prList : prList.slice(0, 6)).map(o => {
    const rec = o.pts.reduce((a, p) => (better(p.y, a, o.as) ? p.y : a), o.pts[0].y);
    const d = rec - o.pts[0].y;
    const up = o.pts.length > 1 && (o.as ? d < 0 : d > 0);
    const dTxt = o.u === 'sec' ? fmtSec(Math.abs(d)) : o.u === 'kg' ? `${fmtKg(Math.abs(d))} kg` : `${Math.abs(d)} rip`;
    return `<div class="prrow"><b>${esc(o.n)}</b><span><strong>${fmtMetric(rec, o.u)}</strong>${up ? ` · <span class="up">${o.as ? '−' : '+'}${dTxt}</span>` : ''}</span></div>`;
  }).join('');

  // peso corporeo
  const bw = Object.entries(S.body).map(([date, kg]) => ({ date, kg: typeof kg === 'object' ? kg.kg : kg })).filter(b => typeof b.kg === 'number').sort((a, b) => a.date.localeCompare(b.date));
  let bwStats = '';
  if (bw.length) {
    const l = bw[bw.length - 1], f = bw[0], d = l.kg - f.kg;
    bwStats = `<div class="stat3">
      <div><small>Attuale</small><b>${fmtKg(l.kg)} kg</b><em>${shortDate(l.date)}</em></div>
      <div><small>Inizio</small><b>${fmtKg(f.kg)} kg</b><em>${shortDate(f.date)}</em></div>
      <div><small>Differenza</small><b>${d > 0 ? '+' : d < 0 ? '−' : ''}${fmtKg(Math.abs(d))} kg</b><em>${bw.length} ${bw.length === 1 ? 'misura' : 'misure'}</em></div></div>`;
  }
  const todayBw = bw.find(b => b.date === today);

  const histRows = ws.slice(0, 60).map(w => {
    const isO = openHist.has(w.id);
    let det = '';
    if (isO) det = `<div class="det">${Object.values(w.ex).filter(e => doneOf(e.sets).length).map(e => `<b>${esc(e.n)}</b><br>${setsLine(e.sets, e.t)}`).join('<br>')}
      <br><button type="button" class="danger" style="padding:10px 0 0" data-delsess="${esc(w.id)}">Elimina questo allenamento</button></div>`;
    return `<div class="hrow" data-h="${esc(w.id)}"><div class="top2"><b>${longDate(w.date)} · ${esc(w.dl || '')} ${esc(w.dn || '')}</b><span>${w.sets} serie${w.vol ? ' · ' + fmtInt(w.vol) + ' kg' : ''} ${isO ? '▾' : '›'}</span></div>${det}</div>`;
  }).join('');

  el.innerHTML = `<div class="kicker">I tuoi numeri</div><h1 class="wide">PROGRESSI</h1>
    <div class="tiles">
      <div class="tile"><div class="tl2">Questa settimana</div><div class="tv wide">${weekDone.size}<small>/ ${goal}</small></div>
        <div class="tdots">${weekDays.map(d => `<i class="${weekDone.has(d) ? 'on' : ''}"></i>`).join('')}</div></div>
      <div class="tile"><div class="tl2">Allenamenti a ${monthName}</div><div class="tv wide">${mws.length}</div></div>
      <div class="tile"><div class="tl2">Serie a ${monthName}</div><div class="tv wide">${fmtInt(mSets)}</div></div>
      <div class="tile"><div class="tl2">Kg sollevati a ${monthName}</div><div class="tv wide">${fmtInt(mVol)}<small>kg</small></div></div>
    </div>

    <div class="card"><h3>Allenamenti a settimana</h3><div class="psub">Ultime 8 settimane</div><div class="chart" id="ch-weeks"></div></div>

    <div class="card"><h3>Esercizio</h3><div class="psub">${exLabel}</div>
      ${optHtml ? `<div class="selwrap"><select id="exsel" aria-label="Scegli esercizio">${optHtml}</select></div>` : ''}
      ${s3}<div class="chart" id="ch-ex"></div>
      ${exHist ? `<div class="hist">${exHist}</div>` : ''}</div>

    <div class="card"><h3>Record personali</h3><div class="psub">Il migliore di sempre per ogni esercizio, e quanto è salito dalla prima volta</div>
      <div style="margin-top:6px">${prRows || '<div class="empty">Completa qualche serie: qui compariranno i tuoi record.</div>'}</div>
      ${prList.length > 6 ? `<button type="button" class="pill" style="margin-top:8px" data-allpr>${showAllPR ? 'Mostra meno' : `Mostra tutti (${prList.length})`}</button>` : ''}</div>

    <div class="card"><h3>Peso corporeo</h3><div class="psub">Pesati sempre alla stessa ora, per esempio al mattino a digiuno</div>
      <div class="bwrow"><label class="fld"><input id="bwin" type="text" inputmode="decimal" autocomplete="off" placeholder="${bw.length ? fmtKg(bw[bw.length - 1].kg) : 'kg'}" value="${todayBw ? fmtKg(todayBw.kg) : ''}" aria-label="Peso di oggi"><em>kg</em></label>
      <button type="button" class="btn" id="bwsave">${todayBw ? 'AGGIORNA' : 'SALVA OGGI'}</button></div>
      ${bwStats}<div class="chart" id="ch-bw"></div></div>

    <div class="card"><h3>Storico allenamenti</h3><div class="psub">Tocca un allenamento per vedere tutte le serie</div>
      <div style="margin-top:6px">${histRows || '<div class="empty">Qui compariranno i tuoi allenamenti.</div>'}</div></div>`;

  const bars = [];
  for (let i = 7; i >= 0; i--) {
    const d = dObj(thisMon); d.setDate(d.getDate() - i * 7); const m = ymd(d);
    const e = dObj(m); e.setDate(e.getDate() + 6); const end = ymd(e);
    const n = new Set(ws.filter(w => w.date >= m && w.date <= end).map(w => w.date)).size;
    bars.push({ v: n, label: shortDate(m), tip: `Settimana del ${shortDate(m)}: <b>${n}</b> ${n === 1 ? 'allenamento' : 'allenamenti'}` });
  }
  barChart($('#ch-weeks'), bars, goal);
  lineChart($('#ch-ex'), P, fy, i => `${shortDate(P[i].x)} · <b>${fmtM(P[i].y)}</b>`);
  const bwPts = bw.slice(-30);
  lineChart($('#ch-bw'), bwPts.map(b => ({ x: b.date, y: b.kg })), v => fmtKg(v), i => `${shortDate(bwPts[i].date)} · <b>${fmtKg(bwPts[i].kg)} kg</b>`);
}
const vProg = $('#v-progressi');
vProg.addEventListener('change', ev => { if (ev.target.id === 'exsel') { selEx = ev.target.value; selExUser = true; renderProgressi(); } });
vProg.addEventListener('click', async ev => {
  const t = ev.target;
  if (t.closest('#bwsave')) {
    const inp = $('#bwin'); const v = num(inp.value);
    if (v == null || v < 20 || v > 350) { toast('Scrivi un peso valido', true); inp.focus(); return; }
    S.body[today] = Math.round(v * 10) / 10; save(); inp.blur(); renderProgressi(); toast('Peso salvato'); return;
  }
  if (t.closest('[data-allpr]')) { showAllPR = !showAllPR; renderProgressi(); return; }
  const del = t.closest('[data-delsess]');
  if (del) {
    ev.stopPropagation();
    const ok = await confirmBox('Eliminare l\'allenamento?', 'Le serie registrate in questo allenamento verranno cancellate dai progressi.', 'Elimina');
    if (ok) { delete S.sessions[del.dataset.delsess]; openHist.delete(del.dataset.delsess); save(); renderAll(); toast('Allenamento eliminato'); }
    return;
  }
  const h = t.closest('[data-h]');
  if (h) { const id = h.dataset.h; openHist.has(id) ? openHist.delete(id) : openHist.add(id); renderProgressi(); }
});
vProg.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.id === 'bwin') $('#bwsave').click(); });

/* ========================================================== RENDER ===== */
function renderAll() {
  today = ymd(new Date());
  VIEWS.forEach(v => $('#v-' + v).classList.toggle('on', v === view));
  document.querySelectorAll('.tabbar [data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === view));
  if (view === 'oggi') renderOggi();
  else if (view === 'scheda') renderScheda();
  else renderProgressi();
}
const typing = () => { const a = document.activeElement; return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA') && !a.closest('.sheet'); };
let renderLater = false;
function safeRender() { if (typing()) { renderLater = true; return; } renderAll(); }
document.addEventListener('focusout', () => setTimeout(() => { if (renderLater && !typing()) { renderLater = false; renderAll(); } }, 50));

/* =========================================================== TIMER ===== */
const T = $('#timer');
const TM = { mode: null, endAt: 0, total: 0, tick: null, hideT: null, ctx: null };
function showTimer(cls) {
  clearTimeout(TM.hideT); clearInterval(TM.tick);
  T.classList.remove('hidden', 'end', 'work');
  if (cls) T.classList.add(cls);
  document.body.classList.add('timing');
}
function setT(label, name, next) {
  $('#tlabel').textContent = label; $('#tname').textContent = name || ''; $('#tnext').textContent = next || '';
}
function startRest(sec, name, next) {
  showTimer();
  TM.mode = 'rest'; TM.ctx = null; TM.total = sec; TM.endAt = Date.now() + sec * 1000;
  setT('RECUPERO', name, next); $('#tstop').textContent = 'Chiudi';
  tickT(); TM.tick = setInterval(tickT, 250);
}
function startWork(sec, ctx, name, next) {
  showTimer('work');
  TM.mode = 'work'; TM.ctx = ctx; TM.total = sec; TM.endAt = Date.now() + sec * 1000;
  setT('IN CORSO', name, next); $('#tstop').textContent = 'Fine';
  tickT(); TM.tick = setInterval(tickT, 250);
}
function flash(label, name, next) {
  showTimer();
  TM.mode = 'flash'; TM.ctx = null;
  setT(label, name, next); $('#tstop').textContent = 'Chiudi';
  $('#ttime').textContent = 'VAI'; $('#tfill').style.width = '100%';
  TM.hideT = setTimeout(stopTimer, 3800);
}
function stopTimer() {
  clearInterval(TM.tick); clearTimeout(TM.hideT);
  TM.mode = null; TM.ctx = null;
  T.classList.add('hidden'); document.body.classList.remove('timing');
}
function tickT() {
  const left = Math.max(0, (TM.endAt - Date.now()) / 1000);
  $('#ttime').textContent = clock(Math.ceil(left));
  $('#tfill').style.width = (TM.total ? left / TM.total * 100 : 0) + '%';
  if (left > 0) return;
  clearInterval(TM.tick);
  if (TM.mode === 'rest') {
    TM.mode = 'done';
    T.classList.add('end');
    $('#tlabel').textContent = 'RECUPERO FINITO';
    $('#ttime').textContent = 'VAI';
    alertEnd();
    TM.hideT = setTimeout(stopTimer, 6000);
  } else if (TM.mode === 'work') {
    const ctx = TM.ctx, sec = TM.total;
    TM.mode = null; TM.ctx = null;
    alertEnd();
    completeWork(ctx, sec);
  }
}
function finishWorkNow() {
  if (TM.mode !== 'work') return;
  const ctx = TM.ctx;
  const elapsed = Math.max(1, Math.round(TM.total - Math.max(0, (TM.endAt - Date.now()) / 1000)));
  clearInterval(TM.tick); TM.mode = null; TM.ctx = null;
  completeWork(ctx, elapsed);
}
function completeWork(ctx, sec) {
  const sch = S.schede.find(s => s.id === ctx.schId);
  const day = sch && sch.days.find(d => d.id === ctx.dayId);
  const e = day ? day.ex.findIndex(x => x.id === ctx.exId) : -1;
  if (e < 0) { stopTimer(); return; }
  const arr = entry(sch, day, day.ex[e]);
  arr[ctx.i].sec = Math.round(sec); arr[ctx.i].done = true;
  save();
  afterSetDone(sch, day, e, ctx.i);
  safeRender();
}
T.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a;
  if (a === 'stop') {
    if (TM.mode === 'work') { finishWorkNow(); return; }
    stopTimer(); return;
  }
  if (TM.mode !== 'rest' && TM.mode !== 'work') return;
  const d = a === '+15' ? 15 : -15;
  TM.endAt += d * 1000; TM.total = Math.max(1, TM.total + d);
  tickT();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (TM.mode === 'rest' || TM.mode === 'work') tickT();
  if (inWorkout()) requestWake();
  if (today !== ymd(new Date())) renderAll();
});

/* suono e vibrazione */
let actx = null;
function unlockAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) { actx = null; }
}
function beep() {
  if (!actx) return;
  try {
    [0, 0.22, 0.44].forEach(t => {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(actx.destination);
      const s = actx.currentTime + t;
      g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(0.3, s + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, s + 0.16);
      o.start(s); o.stop(s + 0.18);
    });
  } catch (e) { /* audio non disponibile */ }
}
function alertEnd() {
  if (S.settings.vibrate) { try { navigator.vibrate && navigator.vibrate([250, 120, 250]); } catch (e) { /* */ } }
  if (S.settings.sound) beep();
}

/* schermo sempre acceso */
let wakeLock = null;
function inWorkout() {
  const sch = active(); if (!sch) return false;
  return allSessions().some(s => s.date === today && s.sch === sch.id && !s.fin && hasDone(s));
}
async function requestWake() {
  if (!S.settings.wake || wakeLock || !('wakeLock' in navigator) || document.hidden) return;
  try { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); }
  catch (e) { wakeLock = null; }
}
function releaseWake() { try { if (wakeLock) wakeLock.release(); } catch (e) { /* */ } wakeLock = null; }

/* ============================================================ AVVIO ===== */
renderAll();
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
