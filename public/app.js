{
const cfg = window.PLANNER_CONFIG || {};
const configured = !!(window.supabase && cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR-PROJECT'));
let demoOn = location.hash === '#demo';
// Once the database is connected, sample mode only runs with #demo in the address.
try { if (configured) localStorage.removeItem('planner-demo-on'); else demoOn = demoOn || localStorage.getItem('planner-demo-on') === '1'; } catch (e) {}
if (configured) document.getElementById('demoBtn').hidden = true;
document.getElementById('demoBtn').addEventListener('click', () => { try { localStorage.setItem('planner-demo-on', '1'); } catch (e) {} location.hash = 'demo'; location.reload(); });
if (!configured && !demoOn) {
  document.getElementById('loginMsg').textContent = 'Not connected to the database yet. You can try it with sample data.';
  throw new Error('planner: not configured');
}
// Network: every database call gives up after 15 s, and a banner says when the server can't be reached.
// SUPABASE_PROXY_URL (config.js) is a relay on a domain that works in China without VPN; the login key stays the same either way.
const AUTH_KEY = 'sb-' + new URL(cfg.SUPABASE_URL || 'https://x.y').hostname.split('.')[0] + '-auth-token';
const CACHE_KEY = 'planner-cache-v1';
function setNet(ok) { const b = document.getElementById('netBar'); if (b) b.hidden = ok || demoOn; }
function netFetch(u, o = {}) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 15000);
  if (o.signal) o.signal.addEventListener('abort', () => ctl.abort());
  return fetch(u, { ...o, signal: ctl.signal }).then(r => { setNet(true); return r; }, e => { setNet(false); throw e; }).finally(() => clearTimeout(t));
}
const sb = demoOn ? window.makeDemoClient() : window.supabase.createClient(cfg.SUPABASE_PROXY_URL || cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY,
  { auth: { storageKey: AUTH_KEY }, global: { fetch: netFetch } });
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL = {homework:'var(--red)', class:'var(--sky)', event:'var(--plum)', library:'var(--grass)', pickup:'var(--sun)'};
const KIND = {homework:'Homework', class:'Activity', event:'Special event', library:'Library', pickup:'Pickup'};
// Language: English (default) or Chinese, remembered on this device. Fixed UI text is translated by i18n.js.
const LANG = (() => { try { return localStorage.getItem('lang') === 'zh' ? 'zh' : 'en'; } catch (e) { return 'en'; } })();
const LOC = LANG === 'zh' ? 'zh-CN' : 'en-GB';
const DAYS = LANG === 'zh' ? ['周日','周一','周二','周三','周四','周五','周六'] : ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const dayHead = d => LANG === 'zh' ? `${d.getMonth() + 1}月${d.getDate()}日 ${DAYS[d.getDay()]}` : `${DAYS[d.getDay()]} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`;
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const hm = t => t ? t.slice(0,5) : '';
const span = it => hm(it.start_time) + (it.end_time ? '–' + hm(it.end_time) : '');

let family = null, child = 'My', items = [], done = new Set(), inbox = [], reading = [], seesaw = [], practice = [], tab = 'today', readLang = 'English';
const now = () => new Date();
const today = () => ymd(now());

// ---------- auth ----------
// The login is kept on this device. If the server can't be reached, the app still opens with the last saved data.
const savedUser = () => { try { return JSON.parse(localStorage.getItem(AUTH_KEY) || 'null')?.user || null; } catch (e) { return null; } };
const readCache = () => { try { return JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (e) { return null; } };
function useCache(c) {
  family = c.family; child = c.child || 'My'; items = c.items || []; done = new Set(c.done || []); inbox = c.inbox || []; reading = c.reading || []; seesaw = c.seesaw || []; practice = c.practice || [];
  $('hello').textContent = `${child}'s week`; render();
}
let live = false, subbed = false;
async function boot() {
  // Show the saved copy straight away; the server check (which can take a while on a bad network) follows.
  const su = demoOn ? null : savedUser(), c = demoOn ? null : readCache();
  if (su && c && c.uid === su.id && c.family && !live) { $('login').hidden = true; $('app').hidden = false; useCache(c); }
  const { data: { session } } = await sb.auth.getSession();
  const user = session?.user || su;
  if (!user) { live = false; $('login').hidden = false; $('app').hidden = true; return; }
  $('login').hidden = true; $('app').hidden = false;
  const cached = !!(c && c.uid === user.id && c.family);
  const offline = () => { setNet(false); if (!cached) $('view').innerHTML = `<div class="panel"><h2>Can't reach the server</h2><p>Check the internet and try again.</p><button class="btn" data-act="retry">Try again</button></div>`; };
  if (!session) return offline();
  await sb.rpc('claim_membership');
  const { data: mem, error } = await sb.from('members').select('family_id, families(child_name)').eq('user_id', user.id).limit(1);
  if (error) return offline();
  if (!mem || !mem.length) { $('view').innerHTML = `<div class="panel"><h2>Almost there</h2><p>${esc(user.email)} is not in a family yet. Ask Mom to add this email.</p><button class="btn" data-act="logout">Sign out</button></div>`; return; }
  family = mem[0].family_id; child = mem[0].families?.child_name || 'My';
  $('hello').textContent = `${child}'s week`;
  await load();
  live = true;
  if (!subbed) { subbed = true; sb.channel('fam').on('postgres_changes', { event: '*', schema: 'public' }, load).subscribe(); }
}
// Email + password works inside the Home Screen app (a link from email would open Safari instead).
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = e.target.querySelector('button'); btn.disabled = true; $('loginMsg').textContent = 'Signing in…';
  const { error } = await sb.auth.signInWithPassword({ email: $('email').value.trim(), password: $('pw').value });
  btn.disabled = false;
  if (!error) { $('loginMsg').textContent = ''; return; }
  const net = error.name === 'AuthRetryableFetchError' || !error.status || /fetch|network|abort/i.test(error.message);
  $('loginMsg').textContent = net ? "Can't reach the server. Check the internet and try again."
    : /invalid/i.test(error.message) ? 'Email or password is not right.' : `Could not sign in: ${error.message}`;
});
sb.auth.onAuthStateChange((ev) => {
  if (ev === 'SIGNED_OUT') { live = false; try { localStorage.removeItem(CACHE_KEY); } catch (e) {} }
  if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT' || (ev === 'TOKEN_REFRESHED' && !live)) boot();
});
document.addEventListener('visibilitychange', () => { if (!document.hidden && !live && !demoOn && savedUser()) boot(); });

// ---------- data ----------
async function load() {
  const since = ymd(addDays(now(), -60));
  const [a, b, c, r, ss, pr] = await Promise.all([
    sb.from('items').select('*').eq('family_id', family),
    sb.from('done').select('item_id, day').gte('day', since),
    sb.from('inbox').select('*').eq('family_id', family).eq('status', 'pending').order('created_at'),
    sb.from('reading_log').select('*').eq('family_id', family).gte('day', since).order('created_at'),
    sb.from('seesaw_check').select('*').eq('family_id', family).gte('week_start', since),
    sb.from('practice_log').select('*').eq('family_id', family).gte('day', since)
  ]);
  if ([a, b, c, r, ss, pr].some(x => x.error)) { setNet(false); return; } // keep what is on screen
  items = a.data || []; done = new Set((b.data || []).map(r => r.item_id + '|' + r.day)); inbox = c.data || []; reading = r.data || []; seesaw = ss.data || []; practice = pr.data || [];
  if (!demoOn) try { localStorage.setItem(CACHE_KEY, JSON.stringify({ uid: (await sb.auth.getSession()).data.session?.user?.id, family, child, items, done: [...done], inbox, reading, seesaw, practice })); } catch (e) {}
  render();
}
const keyDay = it => it.kind === 'class' ? today() : (it.on_date || today());
const isDone = it => done.has(it.id + '|' + keyDay(it));

function onDay(dateStr) {
  const dow = new Date(dateStr + 'T12:00').getDay();
  return items.filter(it => occurs(it, dateStr, dow));
}
// Repeating items (Outlook style): weekday set, no on_date, optional start_date / end_date range.
const isRep = it => it.weekday != null && !it.on_date;
function occurs(it, d, dow = new Date(d + 'T12:00').getDay()) {
  if (!isRep(it)) return it.on_date === d;
  return it.weekday === dow && (!it.start_date || d >= it.start_date) && (!it.end_date || d <= it.end_date) && !(it.skip_dates || []).includes(d);
}
const byTime = (x, y) => (x.start_time || '99').localeCompare(y.start_time || '99');
// Homework (and library returns): due today or tomorrow, plus anything late and not yet done.
// Today page can page through the current week (Mon to Sun); dayOff is days from today.
let dayOff = 0;
const viewDay = () => ymd(addDays(now(), dayOff));
// Any day from 60 days back (what is loaded) to a year ahead.
const dayRange = () => [-60, 365];
function homeworkList() {
  const t = viewDay(), tm = ymd(addDays(new Date(t + 'T12:00'), 1)), real = today();
  const hw = it => it.kind === 'homework' || it.kind === 'library';
  const once = items.filter(it => hw(it) && it.on_date &&
      (it.on_date === t || it.on_date === tm || (t === real && it.on_date < t && !isDone(it))));
  // Each repeat of a repeating homework shows on its own day, ticked separately.
  const reps = [t, tm].flatMap(d => items.filter(it => hw(it) && isRep(it) && occurs(it, d)).map(it => ({ ...it, on_date: d })));
  return [...once, ...reps].sort((x, y) => x.on_date.localeCompare(y.on_date) || byTime(x, y));
}
const activitiesOn = d => onDay(d).filter(it => it.kind === 'class' || it.kind === 'event').sort(byTime);
// Pickup: a one-off pickup on a date replaces the usual weekly pickup for that day.
function pickupsOn(d) {
  const all = onDay(d).filter(it => it.kind === 'pickup'), once = all.filter(it => it.on_date);
  return (once.length ? once : all).sort(byTime);
}

// ---------- reading ----------
// Daily reading is built in: it counts as one homework star when at least one book is logged today.
const LANGS = ['English', 'Mandarin'];
const readOn = d => reading.filter(r => r.day === d);
// Draft for the open form: one book at a time; "+ Add another book" adds the next one.
let readDraft = {};
const draftLangs = () => [readLang];
const dr = g => readDraft[g] || (readDraft[g] = { title: '', pages: '', photo: null });
function readGroup(g, labelled) {
  const d = dr(g);
  return `<div class="readgrp">${labelled ? `<span class="lang lang-${g}">${g}</span>` : ''}
    <input data-g="${g}" data-f="title" value="${esc(d.title)}" placeholder="Book title (optional)" autocomplete="off">
    <input data-g="${g}" data-f="pages" value="${esc(d.pages)}" type="number" inputmode="numeric" min="1" max="999" placeholder="Pages" aria-label="${g} pages" class="pages">
    <label class="btn photo">${d.photo ? 'Retake' : 'Photo'}<input class="readphoto" data-g="${g}" type="file" accept="image/*" capture="environment" hidden></label>
    ${d.photo ? `<img class="thumb" src="${esc(d.photo)}" alt="">` : ''}</div>`;
}
// Math: one tick per day (5 a week earns all stars).
const mathOn = d => practice.some(r => r.day === d && r.activity === 'Math');
function mathRow() {
  const ok = mathOn(viewDay());
  return `<div class="row daily ${ok?'isdone':''}"><div class="what"><b>Math</b></div>
    <button class="check ${ok?'done':''}" data-math="1" aria-label="Math done">${ok?'✓':''}</button></div>`;
}
// Weekly star goals (Mon to Sun): one star per day the box was ticked.
const GOALS = [['Reading English', 3, d => reading.some(r => r.day === d && (r.language === 'English' || r.language === 'Both'))],
               ['中文阅读', 3, d => reading.some(r => r.day === d && (r.language === 'Mandarin' || r.language === 'Both'))],
               ['Math', 5, mathOn]];
function renderGoals() {
  const mon = addDays(now(), -((now().getDay() + 6) % 7)), days = [0,1,2,3,4,5,6].map(i => ymd(addDays(mon, i)));
  $('goals').innerHTML = GOALS.map(([name, goal, hit]) => { const n = days.filter(hit).length;
    return `<div class="goal ${n >= goal ? 'met' : ''}"><b>${name}</b><div class="gstars">${Array.from({ length: Math.max(goal, n) }, (_, i) => star(i < n)).join('')}</div><span>${n}/${goal}</span></div>`; }).join('');
}
// The details form only opens after Reading is ticked.
let readOpen = false;
function readRow() {
  const logs = readOn(viewDay()), ok = logs.length > 0, on = ok || readOpen;
  return `<div class="row daily ${ok?'isdone':''} readrow">
    <div class="what"><b>Reading</b>
      ${readOpen ? `<div class="readctl"><select id="readLang" aria-label="Language">${LANGS.map(l => `<option value="${l}" ${l===readLang?'selected':''}>${l}</option>`).join('')}</select></div>
        ${draftLangs().map(g => readGroup(g, false)).join('')}
        <button class="btn go" data-act="readsave" type="button">Save</button>` : ''}
      ${logs.length ? `<div class="books">${logs.map(bookCard).join('')}</div>${readOpen ? '' : '<button class="linkbtn" data-act="readmore" type="button">+ Add another book</button>'}` : ''}</div>
    <button class="check ${on?'done':''}" data-read="1" aria-label="Done reading">${on?'✓':''}</button></div>`;
}
const bookCard = r => `<figure class="book">${r.photo ? `<img src="${esc(r.photo)}" alt="">` : `<div class="nophoto">${esc((r.title || r.language).slice(0, 18))}</div>`}
  <figcaption><span class="lang lang-${esc(r.language)}">${esc(r.language)}</span>${r.title ? ' ' + esc(r.title) : ''}${r.pages ? ` <span class="pg">${+r.pages} pages</span>` : ''}</figcaption></figure>`;
function weekReading(off) {
  const mon = addDays(now(), -((now().getDay() + 6) % 7) + off * 7), days = [0,1,2,3,4,5,6].map(i => ymd(addDays(mon, i)));
  const logs = reading.filter(r => days.includes(r.day)).sort((a, b) => a.day.localeCompare(b.day));
  const count = l => logs.filter(r => r.language === l).length;
  return { logs, daysRead: new Set(logs.map(r => r.day)).size, by: LANGS.map(l => [l, count(l)]), pages: logs.reduce((a, r) => a + (+r.pages || 0), 0) };
}
function readingSummary(off) {
  const w = weekReading(off);
  if (!w.logs.length) return '<div class="empty">No reading logged this week yet.</div>';
  const ZL = { English: '英文', Mandarin: '中文' };
  const stat = LANG === 'zh' ? `7 天里有 <b>${w.daysRead}</b> 天读书${w.pages ? ` · 共 <b>${w.pages}</b> 页` : ''} · ${w.by.filter(x => x[1]).map(([l, n]) => `${ZL[l] || l} ${n} 本`).join(' · ')}`
    : `<b>${w.daysRead}</b> of 7 days read${w.pages ? ` · <b>${w.pages}</b> pages` : ''} · ${w.by.filter(x => x[1]).map(([l, n]) => `${l} ${n}`).join(' · ')}`;
  return `<p class="readstat">${stat}</p>
    <div class="books big">${w.logs.map(r => bookCard(r).replace('<figcaption>', `<figcaption><small>${new Date(r.day + 'T12:00').toLocaleDateString(LOC, { weekday: 'short' })}</small> `)).join('')}</div>`;
}
// Shrink a camera photo to a small JPEG so a year of book covers stays tiny.
function shrink(file) {
  return new Promise((res, rej) => {
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const k = Math.min(1, 480 / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.7)); };
    img.onerror = rej; img.src = url;
  });
}
async function logReading() {
  const rows = draftLangs().map(g => { const d = dr(g), pg = parseInt(d.pages, 10);
    return { family_id: family, day: viewDay(), language: g, title: d.title.trim(), pages: pg > 0 ? pg : null, photo: d.photo || null }; });
  rows.forEach((r, i) => reading.push({ ...r, id: 'tmp' + Date.now() + i }));
  readDraft = {}; readOpen = false; render();
  const { error } = await sb.from('reading_log').insert(rows);
  if (error) alertBox(error.message); else load();
}

// ---------- views ----------
const star = on => `<svg viewBox="0 0 24 24" class="${on?'on':''}"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z" fill="${on?'var(--sun)':'none'}" stroke="${on?'#c2187a':'var(--line)'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const bring = it => it.bring?.length ? `<div class="bring">${it.bring.map(b => `<span>${esc(b)}</span>`).join('')}</div>` : '';
const tag = it => `<span class="tag" style="background:${COL[it.kind]}">${KIND[it.kind]}</span>`;

function hwRow(it) {
  const t = viewDay(), isToday = t === today(), dn = DAYS[new Date(it.on_date + 'T12:00').getDay()];
  const when = it.on_date < t ? 'Late' : isToday ? (it.on_date === t ? 'Today' : 'Tomorrow') : it.on_date === t ? 'Due' : dn;
  return `<div class="row ${isDone(it)?'isdone':''}"><div class="time ${when==='Late'?'late':''}">${when}</div>
    <div class="what"><b>${esc(it.title)}</b><span>${it.kind === 'library' ? tag(it) : ''}${esc(it.notes)}</span></div>
    <button class="check ${isDone(it)?'done':''}" data-done="${it.id}" data-day="${it.on_date}" aria-label="Done">${isDone(it)?'✓':''}</button></div>`;
}
// Activity, event and pickup names show with Each Word Capitalised (Chinese is left as is).
const titleCase = t => String(t || '').replace(/(^|[\s(\-/])([a-z])/g, (m, a, b) => a + b.toUpperCase());
const nameOf = it => ['class', 'event', 'pickup'].includes(it.kind) ? titleCase(it.title) : it.title;
function actRow(it) {
  return `<div class="act"><div class="time">${esc(span(it) || 'All day')}</div>
    <div class="what"><b>${esc(nameOf(it))}</b><span>${esc(it.notes)}</span></div></div>`;
}
const fmtShort = s => new Date(s + 'T12:00').toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
function pickRow(it) {
  return `<div class="act pick"><div class="time">${esc(hm(it.start_time) || '–')}</div>
    <div class="what"><b>${esc(nameOf(it))}</b><span>${esc(it.notes || '')}</span></div></div>`;
}
// Things to pack the day before, by activity name.
const AUTO_BRING = [[/artistic swimming/i, 'Swimming bag'], [/piano learning/i, 'Piano bag']];
const packFor = it => [...(it.bring || []), ...AUTO_BRING.filter(([re]) => re.test(it.title)).map(([, x]) => x)];
function dayPager() {
  const [lo, hi] = dayRange(), d = new Date(viewDay() + 'T12:00');
  const label = d.toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'short' });
  const shortL = d.toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short' }); // phones, other days
  return `<div class="pager"><button class="btn" data-day-go="-1" ${dayOff <= lo ? 'disabled' : ''} aria-label="Previous day">‹</button>
    <label class="pickdate"><b>${dayOff === 0 ? label + ' · Today' : `<span class="dl">${label}</span><span class="ds">${shortL}</span>`}</b><span aria-hidden="true">▾</span>
      <input type="date" id="dayPick" value="${viewDay()}" min="${ymd(addDays(now(), lo))}" max="${ymd(addDays(now(), hi))}" aria-label="Pick a date"></label>
    <button class="btn" data-day-go="1" ${dayOff >= hi ? 'disabled' : ''} aria-label="Next day">›</button>
    ${dayOff ? '<button class="btn backtoday" data-day-go="0">Back to today</button>' : ''}</div>`;
}
// Homework that comes with an activity on the same day (ticks are kept in practice_log by name).
const LINKED_HW = [[/english writing/i, '灰熊English']];
const linkedHw = d => [...new Set(activitiesOn(d).flatMap(a => LINKED_HW.filter(([re]) => re.test(a.title)).map(([, n]) => n)))];
const pracOn = (d, n) => practice.some(r => r.day === d && r.activity === n);
function linkedRow(n, d) {
  const ok = pracOn(d, n), isToday = d === today();
  return `<div class="row ${ok?'isdone':''}"><div class="time">${isToday ? 'Today' : 'Due'}</div><div class="what"><b>${esc(n)}</b></div>
    <button class="check ${ok?'done':''}" data-prac="${esc(n)}" data-day="${d}" aria-label="Done">${ok?'✓':''}</button></div>`;
}
function vToday() {
  const v = viewDay(), tm = ymd(addDays(new Date(v + 'T12:00'), 1));
  const hw = homeworkList(), acts = activitiesOn(v), pick = pickupsOn(v), next = activitiesOn(tm);
  const prep = [...new Set(next.flatMap(packFor))];
  return `${dayPager()}<div class="grid4">
    <div class="panel hwp"><h2>Homework</h2><h3 class="sub">Daily</h3>${readRow()}${mathRow()}
      <h3 class="sub">Special</h3>${linkedHw(v).map(n => linkedRow(n, v)).join('')}${hw.length ? hw.map(hwRow).join('') : linkedHw(v).length ? '' : '<div class="empty">Add homework in + Add.</div>'}</div>
    <div class="panel actp"><h2>Activities</h2><h3 class="sub spacer" aria-hidden="true">Daily</h3>${acts.length ? acts.map(actRow).join('') : '<div class="empty">No activities.</div>'}</div>
    <div class="panel pickp"><h2>Pickup</h2>${pick.length ? pick.map(pickRow).join('') : '<div class="empty">No pickup set. Add one in + Add.</div>'}</div>
    <div class="panel prep"><h2>Pack for Tomorrow</h2>
      ${prep.length ? `<div class="bring">${prep.map(b => `<span>${esc(b)}</span>`).join('')}</div>` : '<div class="empty">Nothing to pack.</div>'}</div>
  </div>${new Date(v + 'T12:00').getDay() === 0 ? `<div class="panel"><h2>Reading this week</h2>${readingSummary(0)}</div>` : ''}`;
}
const atSchool = it => /^\s*(school|学校)\s*$/i.test(it.notes || '');
function vWeek() {
  const start = addDays(now(), -((now().getDay() + 6) % 7)); // Monday
  return `<div class="week">${[0,1,2,3,4,5,6].map(i => { const d = addDays(start, i), s = ymd(d);
    const list = activitiesOn(s);
    return `<div class="day ${s===today()?'today':''}"><h3>${dayHead(d)}</h3>${list.length ? list.map(it => `<div class="cls ${atSchool(it) ? 'school' : ''}" style="background:${atSchool(it) ? '#e6e3ea' : COL[it.kind]}"><span>${esc(nameOf(it))}<br><i>${esc(span(it))}</i>${it.notes ? `<small>${esc(it.notes)}</small>` : ''}</span></div>`).join('') : '<div class="empty">Free</div>'}</div>`; }).join('')}</div>
    <p class="note">To change or delete something, use Edit.</p>`;
}
// Seesaw: the school posts homework every Thursday for these subjects. One checklist per week (Thu to Wed).
const SUBJECTS = ['Math', 'Music', 'Mandarin', 'English'];
const ssWeek = (off = 0) => ymd(addDays(now(), -((now().getDay() + 3) % 7) + off * 7)); // most recent Thursday
const ssGet = (wk, subj) => seesaw.find(r => r.week_start === wk && r.subject === subj);
const ssTodo = () => SUBJECTS.filter(x => !ssGet(ssWeek(), x)?.done).length;
function ssRow(wk, subj) {
  const d = !!ssGet(wk, subj)?.done;
  return `<div class="row ssrow ${d?'isdone':''}"><div class="subj subj-${subj}">${subj}</div><div></div>
    <button class="check ${d?'done':''}" data-ss="${subj}" data-wk="${wk}" aria-label="${subj} handed in on Seesaw">${d?'✓':''}</button></div>`;
}
// Posted Thursday, due the following Tuesday (5 days later).
function ssDue(wk) {
  const due = addDays(new Date(wk + 'T12:00'), 5), dueS = ymd(due), t = today();
  const left = Math.round((new Date(dueS + 'T12:00') - new Date(t + 'T12:00')) / 864e5);
  const label = due.toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short' });
  return { label, left, text: left > 1 ? `${left} days left` : left === 1 ? 'Due tomorrow' : left === 0 ? 'Due today' : 'Late' };
}
function vSeesaw() {
  const wk = ssWeek(), n = SUBJECTS.length - ssTodo(), due = ssDue(wk);
  const fmt = s => new Date(s + 'T12:00').toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short' });
  const urgent = n < SUBJECTS.length && due.left <= 1;
  const all = n === SUBJECTS.length;
  return `<div class="ssone"><div class="panel ssp">${all ? `<div class="stamp" aria-label="All handed in"><svg viewBox="0 0 200 200" aria-hidden="true">
      <defs><path id="stampArc" d="M100,100 m-70,0 a70,70 0 1,1 140,0 a70,70 0 1,1 -140,0"/>
      <filter id="ink"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.5"/><feComposite in="SourceGraphic" operator="in"/></filter></defs>
      <g filter="url(#ink)"><circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" stroke-width="7"/><circle cx="100" cy="100" r="80" fill="none" stroke="currentColor" stroke-width="2.5"/>
      <text font-size="15" font-weight="800" letter-spacing="3" fill="currentColor"><textPath href="#stampArc" startOffset="2%">★ SEESAW ★ ${esc(fmt(wk).toUpperCase())} ★</textPath></text>
      <text x="100" y="96" text-anchor="middle" font-size="30" font-weight="900" fill="currentColor">ALL</text>
      <text x="100" y="126" text-anchor="middle" font-size="22" font-weight="900" fill="currentColor">HANDED IN</text></g></svg></div>` : ''}<h2>Seesaw homework</h2>
      <div class="ssstars">${SUBJECTS.map((_, i) => star(i < n)).join('')}<b>${n}/${SUBJECTS.length}</b></div>
      <p class="ssdue ${urgent ? 'urgent' : ''}">Due <b>${due.label}</b> · ${n === SUBJECTS.length ? 'All handed in!' : due.text}</p>
      ${SUBJECTS.map(x => ssRow(wk, x)).join('')}
      <p class="note">Posted ${fmt(wk)}. Tick each subject when it is handed in on Seesaw. <a href="https://app.seesaw.me" target="_blank" rel="noopener">Open Seesaw</a></p></div>
  </div>`;
}
async function ssSave(wk, subj, patch) {
  const r = ssGet(wk, subj);
  if (r) { Object.assign(r, patch); await sb.from('seesaw_check').update(patch).match({ family_id: family, week_start: wk, subject: subj }); }
  else { const row = { family_id: family, week_start: wk, subject: subj, done: false, note: '', ...patch }; seesaw.push(row); await sb.from('seesaw_check').insert(row); }
}
function vInbox() {
  return `<div class="panel"><h2>Found in Gmail</h2><p class="note">Nothing here reaches ${esc(child)}'s list until you tap Add.</p>${inbox.length ? inbox.map(m => { const s = m.suggestion;
    return `<div class="row"><div class="time">${esc((s.on_date||'').slice(5).replace('-','/'))}</div><div class="what"><b>${esc(s.title)}</b><span>${esc([hm(s.start_time), s.notes].filter(Boolean).join(' · '))}</span><span style="display:block">From ${esc(m.sender)}: ${esc(m.subject)}</span>${bring(s)}</div>
    <div class="btns"><button class="btn go" data-ok="${m.id}">Add</button><button class="btn" data-no="${m.id}">Ignore</button></div></div>`; }).join('') : '<div class="empty">All caught up.</div>'}</div>`;
}
function formHtml(it) {
  const v = (x, f = '') => esc(x == null ? f : x), sel = (a, b) => a === b ? 'selected' : '';
  const rep = it ? isRep(it) : false, k = it ? it.kind : 'homework';
  const fmtD = x => new Date(x + 'T12:00').toLocaleDateString(LOC, { weekday: 'short', day: 'numeric', month: 'short' });
  const scope = it && rep && editDay ? `<div class="f scope">Change<div class="scopepick">
      <label><input type="radio" name="fScope" value="one" checked>Only this one (${fmtD(editDay)})</label>
      <label><input type="radio" name="fScope" value="all">The whole series</label></div></div>` : '';
  return `<form class="add" id="addForm"><input type="hidden" id="fId" value="${it ? it.id : ''}">${scope}
    <label class="f">Type<select id="fKind">${[['homework','Homework'],['class','Activity'],['event','Special event'],['pickup','Pickup'],['library','Library book']].map(([a, n]) => `<option value="${a}" ${sel(a, k)}>${n}</option>`).join('')}</select></label>
    <label class="f"><span id="lTitle">What</span><input id="fTitle" required value="${v(it?.title)}"></label>
    <label class="f" id="wRep">Repeat<select id="fRep"><option value="once">Just once</option><option value="weekly" ${rep ? 'selected' : ''}>Weekly on chosen days</option></select></label>
    <label class="f" id="wDate"><span id="lDate">Due date</span><input id="fDate" type="date" value="${v(it?.on_date, today())}"></label>
    <div class="f" id="wDay" hidden>Every<div class="daypick">${[1,2,3,4,5,6,0].map(i => `<label><input type="checkbox" name="fDay" value="${i}" ${rep && it.weekday === i ? 'checked' : ''}>${DAYS[i]}</label>`).join('')}</div></div>
    <label class="f" id="wFrom" hidden>From<input id="fFrom" type="date" value="${v(it?.start_date, it ? '' : today())}"></label>
    <label class="f" id="wTo" hidden>Until (optional)<input id="fTo" type="date" value="${v(it?.end_date)}"></label>
    <label class="f">Start time (optional)<input id="fTime" type="time" value="${v(hm(it?.start_time))}"></label>
    <label class="f">End time (optional)<input id="fEnd" type="time" value="${v(hm(it?.end_time))}"></label>
    <label class="f" id="wBring">Bring / wear the day of (comma separated)<input id="fBring" placeholder="Swim bag, uniform" value="${v((it?.bring || []).join(', '))}"></label>
    <label class="f">Place / notes<input id="fNotes" value="${v(it?.notes)}"></label>
    <div class="btns" style="align-self:end"><button class="btn go">${it ? 'Save changes' : 'Save'}</button>${it ? `<button class="btn" type="button" data-del="${it.id}">Delete</button><button class="btn" type="button" data-act="editclose">Cancel</button>` : ''}</div></form>
`;
}
function vAdd() {
  return `<div class="panel"><h2>Add something</h2>${formHtml(null)}</div>
    ${sb.demo ? '' : `<div class="panel"><h2>Password</h2><form class="pwform" id="pwForm"><input id="newPw" type="password" minlength="6" required placeholder="New password (6+ characters)" autocomplete="new-password"><button class="btn go">Set password</button></form><p class="note" id="pwMsg">Set a password once, then sign in with email and password on any device, including the Home Screen app.</p></div>`}
    <p class="note">${sb.demo ? 'Sample data mode: changes stay on this device only. <button class="btn" data-act="reset">Reset sample data</button> ' : 'Signed in. '}<button class="btn" data-act="logout">${sb.demo ? 'Leave sample mode' : 'Sign out'}</button></p>`;
}
// Edit: a calendar of everything (homework, activities, pickups) for parents. Tap an item to change or delete it.
let editOff = 0, editId = null, editDay = null;
function vEdit() {
  const it = editId && items.find(x => x.id === editId);
  if (it) return `<div class="panel"><h2>Edit</h2>${formHtml(it)}</div>`;
  const mon = addDays(now(), -((now().getDay() + 6) % 7) + editOff * 7);
  return `<div class="pager"><button class="btn" data-edit-wk="-1" aria-label="Previous week">‹</button><b>${fmtDay(mon)} to ${fmtDay(addDays(mon, 6))}</b><button class="btn" data-edit-wk="1" aria-label="Next week">›</button>${editOff ? '<button class="btn" data-edit-wk="0">This week</button>' : ''}</div>
    <div class="week">${[0,1,2,3,4,5,6].map(i => { const d = addDays(mon, i), s = ymd(d), list = onDay(s).sort(byTime);
    return `<div class="day ${s===today()?'today':''}"><h3>${dayHead(d)}</h3>${list.length ? list.map(x => `<button class="cls editable" data-edit="${x.id}" data-on="${s}" style="background:${COL[x.kind]}"><span><small class="k">${KIND[x.kind]}${isRep(x) ? ' · repeats' : ''}</small>${esc(nameOf(x))}<br><i>${esc(span(x))}</i>${x.notes ? `<small>${esc(x.notes)}</small>` : ''}</span></button>`).join('') : '<div class="empty">Nothing</div>'}</div>`; }).join('')}</div>
    <p class="note">Tap anything to change or delete it.</p>`;
}
// ---------- weekly books ----------
let weekOff = 0;
const fmtDay = d => d.toLocaleDateString(LOC, { day: 'numeric', month: 'short' });
const weekRange = off => { const mon = addDays(now(), -((now().getDay() + 6) % 7) + off * 7); return [mon, addDays(mon, 6)]; };
function booksText(off) {
  const [mon, sun] = weekRange(off), r = weekReading(off);
  const lines = [`${child}'s books: ${fmtDay(mon)} to ${fmtDay(sun)}`];
  if (!r.logs.length) return lines.concat('No books logged.').join('\n');
  lines.push(`Read on ${r.daysRead} of 7 days${r.pages ? `, ${r.pages} pages` : ''}`, '');
  r.logs.forEach(x => lines.push(`• ${x.title || '(no title)'} (${x.language}${x.pages ? `, ${x.pages} pages` : ''})`));
  return lines.join('\n');
}
function showOverview() {
  const [mon, sun] = weekRange(weekOff);
  const label = weekOff === 0 ? 'This week' : weekOff === -1 ? 'Last week' : '';
  $('overview').innerHTML = `<div class="ov-card" role="dialog" aria-label="Weekly books">
    <div class="ov-head"><div><h2>${esc(child)}'s books</h2><div class="note">${label ? label + ': ' : ''}${fmtDay(mon)} to ${fmtDay(sun)}</div></div>
      <div class="btns ov-tools"><button class="btn" data-ov="prev" aria-label="Previous week">‹</button><button class="btn" data-ov="next" aria-label="Next week" ${weekOff >= 0 ? 'disabled' : ''}>›</button><button class="btn go" data-ov="close">Close</button></div></div>
    ${readingSummary(weekOff)}<p class="note" id="ovMsg"></p></div>`;
  $('overview').hidden = false;
}

const TABS = [['today','Today',vToday],['week','This week',vWeek],['seesaw','Seesaw',vSeesaw],['add','+ Add',vAdd],['edit','Edit',vEdit],['inbox','To confirm',vInbox]];

function render() {
  $('date').textContent = now().toLocaleDateString(LOC, { weekday:'long', day:'numeric', month:'long' });
  renderGoals();
  const tabBtn = ([k, n]) => `<button data-tab="${k}" aria-selected="${k===tab}" ${k==='inbox' ? 'class="right"' : ''}>${n}${k==='inbox' && inbox.length ? `<span class="badge">${inbox.length}</span>` : ''}${k==='seesaw' && ssTodo() ? `<span class="badge">${ssTodo()}</span>` : ''}</button>`;
  $('tabs').innerHTML = TABS.slice(0, 3).map(tabBtn).join('') + `<button class="ov-btn" data-act="overview">Weekly books</button>` + TABS.slice(3).map(tabBtn).join('');
  $('view').innerHTML = TABS.find(x => x[0] === tab)[2]();
  if ($('addForm')) addFormSync();
}

// ---------- actions ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { tab = d.tab; if (tab === 'today') dayOff = 0; if (tab === 'edit') editId = null; render(); }
  else if (d.dayGo != null) { const [lo, hi] = dayRange(); dayOff = d.dayGo === '0' ? 0 : Math.max(lo, Math.min(hi, dayOff + +d.dayGo)); readOpen = false; render(); }
  else if (d.editWk != null) { editOff = d.editWk === '0' ? 0 : editOff + +d.editWk; render(); }
  else if (d.edit) { editId = d.edit; editDay = d.on || null; render(); window.scrollTo(0, 0); }
  else if (d.act === 'editclose') { editId = null; render(); }
  else if (d.prac) { const t = d.day, n = d.prac;
    if (pracOn(t, n)) { practice = practice.filter(r => !(r.day === t && r.activity === n)); render(); await sb.from('practice_log').delete().match({ family_id: family, day: t, activity: n }); }
    else { const row = { family_id: family, day: t, activity: n }; practice.push(row); render(); const { error } = await sb.from('practice_log').insert(row); if (error) { alertBox(error.message); load(); } } }
  else if (d.math) { const t = viewDay(), on = mathOn(t);
    if (on) { practice = practice.filter(r => !(r.day === t && r.activity === 'Math')); render(); await sb.from('practice_log').delete().match({ family_id: family, day: t, activity: 'Math' }); }
    else { const row = { family_id: family, day: t, activity: 'Math' }; practice.push(row); render(); const { error } = await sb.from('practice_log').insert(row); if (error) { alertBox(error.message); load(); } } }
  else if (d.act === 'readsave') await logReading();
  else if (d.act === 'readmore') { readOpen = true; render(); }
  else if (d.read) { const logs = readOn(viewDay());
    if (!logs.length) { readOpen = !readOpen; render(); }
    else if (b.dataset.sure) { for (const r of logs) await sb.from('reading_log').delete().eq('id', r.id); load(); }
    else { b.dataset.sure = 1; b.textContent = 'Undo'; b.style.fontSize = '13px'; } }
  else if (d.ss) { const r = ssGet(d.wk, d.ss); render(); await ssSave(d.wk, d.ss, { done: !r?.done }); render(); }
  else if (d.act === 'overview') { weekOff = 0; showOverview(); }
  else if (d.ov) {
    if (d.ov === 'close') $('overview').hidden = true;
    else if (d.ov === 'prev' || d.ov === 'next') { weekOff += d.ov === 'next' ? 1 : -1; showOverview(); }
    else if (d.ov === 'copy') { try { await navigator.clipboard.writeText(booksText(weekOff)); $('ovMsg').textContent = 'Copied. Paste it into WeChat or a message.'; } catch (err) { $('ovMsg').textContent = 'Could not copy on this device.'; } }
  }
  else if (d.done) { const it = items.find(x => x.id === d.done), day = d.day || keyDay(it), k = it.id + '|' + day;
    if (done.has(k)) { done.delete(k); render(); await sb.from('done').delete().match({ item_id: it.id, day }); }
    else { done.add(k); render(); await sb.from('done').insert({ item_id: it.id, day }); } }
  else if (d.del) { if (b.dataset.sure) {
      const one = document.querySelector('input[name=fScope]:checked')?.value === 'one', it = items.find(x => x.id === d.del);
      editId = null;
      if (one && it) { const { error } = await sb.from('items').update({ skip_dates: [...(it.skip_dates || []), editDay] }).eq('id', it.id); if (error) { alertBox(error.message); return; } }
      else await sb.from('items').delete().eq('id', d.del);
      load(); } else { b.dataset.sure = 1; b.textContent = 'Sure?'; } }
  else if (d.ok) { const m = inbox.find(x => x.id === d.ok); const s = m.suggestion;
    await sb.from('items').insert({ family_id: family, kind: s.kind, title: s.title, notes: s.notes || '', on_date: s.on_date || null, start_time: s.start_time || null, bring: s.bring || [], source: 'gmail' });
    await sb.from('inbox').update({ status: 'added' }).eq('id', m.id); load(); }
  else if (d.no) { await sb.from('inbox').update({ status: 'ignored' }).eq('id', d.no); load(); }
  else if (d.act === 'logout') { await sb.auth.signOut(); }
  else if (d.act === 'retry') { boot(); }
  else if (d.act === 'reset' && sb.demo) { sb.reset(); load(); }
});
document.addEventListener('change', async e => {
  if (e.target.id === 'readLang') { readLang = e.target.value; render(); }
  if (e.target.classList.contains('readphoto') && e.target.files[0]) { try { dr(e.target.dataset.g).photo = await shrink(e.target.files[0]); render(); } catch (err) { alertBox('Could not read that photo.'); } }
});
// Add form: every type is "Just once" unless you choose weekly days, optionally from / until a date.
const scopeOne = () => document.querySelector('input[name=fScope]:checked')?.value === 'one';
function addFormSync(e) {
  // "Only this one" edits a single date of a repeating item, so it is a one-off on that date.
  if (document.querySelector('input[name=fScope]')) {
    if (scopeOne()) { $('fRep').value = 'once'; $('fDate').value = editDay; }
    else if (e?.target?.name === 'fScope') $('fRep').value = 'weekly';
    $('wRep').hidden = scopeOne();
  }
  const k = $('fKind').value, weekly = $('fRep').value === 'weekly';
  $('wDate').hidden = weekly; $('wDay').hidden = $('wFrom').hidden = $('wTo').hidden = !weekly; $('wBring').hidden = k === 'pickup';
  $('lTitle').textContent = k === 'pickup' ? 'Where' : 'What';
  $('fTitle').placeholder = { homework: 'Math workbook p.24', class: 'Swimming', event: 'Sports day', pickup: 'School gate 3', library: 'Return: Magic Tree House #3' }[k];
  $('fNotes').placeholder = k === 'pickup' ? 'Who picks up, e.g. Dad' : 'Where, e.g. School, Online';
  $('lDate').textContent = k === 'homework' || k === 'library' ? 'Due date' : 'Date';
}
document.addEventListener('change', e => { if (e.target.id === 'fKind' || e.target.id === 'fRep' || e.target.name === 'fScope') addFormSync(e); });
document.addEventListener('change', e => {
  if (e.target.id !== 'dayPick' || !e.target.value) return;
  const [lo, hi] = dayRange(), n = Math.round((new Date(e.target.value + 'T12:00') - new Date(today() + 'T12:00')) / 864e5);
  dayOff = Math.max(lo, Math.min(hi, n)); readOpen = false; render();
});
document.addEventListener('input', e => { const g = e.target.dataset?.g, f = e.target.dataset?.f; if (g && f) dr(g)[f] = e.target.value; });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'pwForm') return; e.preventDefault();
  const { error } = await sb.auth.updateUser({ password: $('newPw').value });
  $('pwMsg').textContent = error ? `Could not set: ${error.message}` : 'Password saved. Use it with your email to sign in.';
  if (!error) $('newPw').value = '';
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'addForm') return; e.preventDefault();
  const kind = $('fKind').value, weekly = $('fRep').value === 'weekly';
  const from = $('fFrom').value || null, to = $('fTo').value || null;
  if (weekly && from && to && to < from) { alertBox('"Until" is before "From".'); return; }
  const days = weekly ? [...document.querySelectorAll('input[name=fDay]:checked')].map(x => +x.value) : [null];
  if (!days.length) { alertBox('Pick at least one day.'); return; }
  const base = { family_id: family, kind, title: $('fTitle').value.trim(), notes: $('fNotes').value.trim(),
    start_time: $('fTime').value || null, ...($('fEnd').value ? { end_time: $('fEnd').value } : {}), bring: kind === 'pickup' ? [] : $('fBring').value.split(',').map(s => s.trim()).filter(Boolean) };
  const rows = days.map(d => (weekly ? { ...base, on_date: null, weekday: d, start_date: from, end_date: to } : { ...base, on_date: $('fDate').value, weekday: null, start_date: null, end_date: null }));
  const id = $('fId').value;
  if (id && scopeOne()) { // only this date: skip it in the series and add a one-off with the changes
    const it = items.find(x => x.id === id);
    let { error } = await sb.from('items').update({ skip_dates: [...(it.skip_dates || []), editDay] }).eq('id', id);
    if (!error) ({ error } = await sb.from('items').insert({ ...rows[0], end_time: $('fEnd').value || null }));
    if (error) { alertBox(error.message); return; }
    editId = null; load(); return;
  }
  if (id) { // editing: first row updates this item, any extra chosen days are added as new items
    const [first, ...more] = rows; delete first.family_id; first.end_time = $('fEnd').value || null;
    let { error } = await sb.from('items').update(first).eq('id', id);
    if (!error && more.length) ({ error } = await sb.from('items').insert(more.map(r => ({ ...r, family_id: family }))));
    if (error) { alertBox(error.message); return; }
    editId = null; load(); return;
  }
  const { error } = await sb.from('items').insert(rows);
  if (error) { alertBox(error.message); return; }
  tab = kind === 'class' ? 'week' : 'today'; dayOff = 0; load();
});
// Swipe left / right on the Today page to move through the week.
let touchX = null, touchY = null;
document.addEventListener('touchstart', e => { if (tab !== 'today' || e.target.closest('input,select,textarea')) { touchX = null; return; } touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
document.addEventListener('touchend', e => {
  if (touchX == null || tab !== 'today') return;
  const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY; touchX = null;
  if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx)) return;
  const [lo, hi] = dayRange(), n = Math.max(lo, Math.min(hi, dayOff + (dx < 0 ? 1 : -1)));
  if (n !== dayOff) { dayOff = n; readOpen = false; render(); }
}, { passive: true });
function alertBox(msg) { $('view').insertAdjacentHTML('afterbegin', `<div class="panel" style="border-color:var(--red)">Could not save: ${esc(msg)}</div>`); }
setInterval(() => { if (family) render(); }, 60_000); // roll over at midnight
// Keep the Home Screen app up to date: when a newer version is published, reload once to get it.
const APP_V = (document.querySelector('script[src*="app.js"]')?.src.match(/v=(\d+)/) || [])[1];
async function checkUpdate() {
  try {
    const v = (await (await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' })).text()).trim();
    if (APP_V && /^\d+$/.test(v) && +v > +APP_V && sessionStorage.getItem('reloadedFor') !== v) {
      sessionStorage.setItem('reloadedFor', v);
      location.replace(location.pathname + '?v=' + v + location.hash);
    }
  } catch (e) {}
}
checkUpdate();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { checkUpdate(); if (family) render(); } });
boot().catch(err => { $('login').hidden = false; $('loginMsg').textContent = 'Could not reach the server. Check the internet and try again.'; console.error(err); });
}
