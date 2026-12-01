{
const cfg = window.PLANNER_CONFIG || {};
const configured = !!(window.supabase && cfg.SUPABASE_URL && !cfg.SUPABASE_URL.includes('YOUR-PROJECT'));
let demoOn = location.hash === '#demo';
try { demoOn = demoOn || localStorage.getItem('planner-demo-on') === '1'; } catch (e) {}
document.getElementById('demoBtn').addEventListener('click', () => { try { localStorage.setItem('planner-demo-on', '1'); } catch (e) {} location.hash = 'demo'; location.reload(); });
if (!configured && !demoOn) {
  document.getElementById('loginMsg').textContent = 'Not connected to the database yet. You can try it with sample data.';
  throw new Error('planner: not configured');
}
const sb = demoOn ? window.makeDemoClient() : window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL = {homework:'var(--red)', class:'var(--sky)', event:'var(--plum)', library:'var(--grass)'};
const KIND = {homework:'Homework', class:'Class', event:'Event', library:'Library'};
const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const hm = t => t ? t.slice(0,5) : '';

let family = null, child = 'My', items = [], done = new Set(), inbox = [], tab = 'today';
const now = () => new Date();
const today = () => ymd(now());

// ---------- auth ----------
async function boot() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { $('login').hidden = false; $('app').hidden = true; return; }
  $('login').hidden = true; $('app').hidden = false;
  await sb.rpc('claim_membership');
  const { data: mem } = await sb.from('members').select('family_id, families(child_name)').eq('user_id', session.user.id).limit(1);
  if (!mem || !mem.length) { $('view').innerHTML = `<div class="panel"><h2>Almost there</h2><p>${esc(session.user.email)} is not in a family yet. Ask Mom to add this email.</p><button class="btn" data-act="logout">Sign out</button></div>`; return; }
  family = mem[0].family_id; child = mem[0].families?.child_name || 'My';
  $('hello').textContent = `${child}'s Day`;
  await load();
  sb.channel('fam').on('postgres_changes', { event: '*', schema: 'public' }, load).subscribe();
}
$('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const { error } = await sb.auth.signInWithOtp({ email: $('email').value.trim(), options: { emailRedirectTo: location.origin + location.pathname } });
  $('loginMsg').textContent = error ? `Could not send: ${error.message}` : 'Check your email and tap the link. You only need to do this once on each device.';
});
sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') boot(); });

// ---------- data ----------
async function load() {
  const since = ymd(addDays(now(), -60));
  const [a, b, c] = await Promise.all([
    sb.from('items').select('*').eq('family_id', family),
    sb.from('done').select('item_id, day').gte('day', since),
    sb.from('inbox').select('*').eq('family_id', family).eq('status', 'pending').order('created_at')
  ]);
  items = a.data || []; done = new Set((b.data || []).map(r => r.item_id + '|' + r.day)); inbox = c.data || [];
  render();
}
const keyDay = it => it.kind === 'class' ? today() : (it.on_date || today());
const isDone = it => done.has(it.id + '|' + keyDay(it));

function onDay(dateStr) {
  const dow = new Date(dateStr + 'T12:00').getDay();
  return items.filter(it => it.kind === 'class' ? it.weekday === dow : it.on_date === dateStr);
}
const byTime = (x, y) => (x.start_time || '99').localeCompare(y.start_time || '99');
// Homework (and library returns): due today or tomorrow, plus anything late and not yet done.
function homeworkList() {
  const t = today(), tm = ymd(addDays(now(), 1));
  return items.filter(it => (it.kind === 'homework' || it.kind === 'library') && it.on_date &&
      (it.on_date === t || it.on_date === tm || (it.on_date < t && !isDone(it))))
    .sort((x, y) => x.on_date.localeCompare(y.on_date) || byTime(x, y));
}
const activitiesOn = d => onDay(d).filter(it => it.kind === 'class' || it.kind === 'event').sort(byTime);

// ---------- views ----------
const star = on => `<svg viewBox="0 0 24 24" class="${on?'on':''}"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2l-5.9 3.2 1.3-6.5-4.9-4.6 6.6-.8z" fill="${on?'var(--sun)':'none'}" stroke="${on?'#e09a00':'var(--line)'}" stroke-width="1.6" stroke-linejoin="round"/></svg>`;
const bring = it => it.bring?.length ? `<div class="bring">${it.bring.map(b => `<span>${esc(b)}</span>`).join('')}</div>` : '';
const tag = it => `<span class="tag" style="background:${COL[it.kind]}">${KIND[it.kind]}</span>`;

function hwRow(it) {
  const t = today(), when = it.on_date < t ? 'Late' : it.on_date === t ? 'Today' : 'Tomorrow';
  return `<div class="row ${isDone(it)?'isdone':''}"><div class="time ${when==='Late'?'late':''}">${when}</div>
    <div class="what"><b>${esc(it.title)}</b><span>${it.kind === 'library' ? tag(it) : ''}${esc(it.notes)}</span></div>
    <button class="check ${isDone(it)?'done':''}" data-done="${it.id}" aria-label="Done">${isDone(it)?'✓':''}</button></div>`;
}
function actRow(it) {
  return `<div class="act"><div class="time">${esc(hm(it.start_time) || 'All day')}</div>
    <div class="what"><b>${esc(it.title)}</b><span>${esc(it.notes)}</span></div></div>`;
}
function vToday() {
  const hw = homeworkList(), acts = activitiesOn(today()), next = activitiesOn(ymd(addDays(now(), 1)));
  const prep = [...new Set(next.flatMap(it => it.bring || []))];
  return `<div class="three">
    <div class="panel"><h2>Homework</h2>${hw.length ? hw.map(hwRow).join('') : '<div class="empty">No homework. Nice!</div>'}</div>
    <div class="panel"><h2>Activities today</h2>${acts.length ? acts.map(actRow).join('') : '<div class="empty">No activities today.</div>'}</div>
    <div class="panel prep"><h2>Get ready for tomorrow</h2>
      ${prep.length ? `<div class="bring">${prep.map(b => `<span>${esc(b)}</span>`).join('')}</div>` : '<div class="empty">Nothing to pack.</div>'}
      ${next.length ? `<p class="note">For ${next.map(it => esc(it.title)).join(', ')}</p>` : ''}</div>
  </div>`;
}
function vWeek() {
  const start = addDays(now(), -((now().getDay() + 6) % 7)); // Monday
  return `<div class="week">${[0,1,2,3,4,5,6].map(i => { const d = addDays(start, i), s = ymd(d);
    const list = onDay(s).sort((x, y) => (x.start_time || '99').localeCompare(y.start_time || '99'));
    return `<div class="day ${s===today()?'today':''}"><h3>${DAYS[d.getDay()]} ${d.getDate()}</h3>${list.length ? list.map(it => `<div class="cls" style="background:${COL[it.kind]}"><span>${esc(it.title)}<br><i>${esc(hm(it.start_time))}</i></span><button class="x" data-del="${it.id}" aria-label="Delete">✕</button></div>`).join('') : '<div class="empty">Free</div>'}</div>`; }).join('')}</div>
    <p class="note">Weekly class (activity)es repeat every week. Tap ✕ to delete.</p>`;
}
function vUpcoming() {
  const t = today(), end = ymd(addDays(now(), 45));
  const list = items.filter(it => it.on_date && it.on_date > t && it.on_date <= end).sort((x, y) => (x.on_date + (x.start_time||'')).localeCompare(y.on_date + (y.start_time||'')));
  return `<div class="panel"><h2>Coming up</h2>${list.length ? list.map(it => `<div class="row"><div class="time">${esc(it.on_date.slice(5).replace('-','/'))}</div><div class="what"><b>${esc(it.title)}</b><span>${tag(it)}${esc([hm(it.start_time), it.notes].filter(Boolean).join(' · '))}</span>${bring(it)}</div><button class="btn" data-del="${it.id}">Delete</button></div>`).join('') : '<div class="empty">Nothing in the next 45 days.</div>'}</div>`;
}
function vInbox() {
  return `<div class="panel"><h2>Found in Gmail</h2><p class="note">Nothing here reaches ${esc(child)}'s list until you tap Add.</p>${inbox.length ? inbox.map(m => { const s = m.suggestion;
    return `<div class="row"><div class="time">${esc((s.on_date||'').slice(5).replace('-','/'))}</div><div class="what"><b>${esc(s.title)}</b><span>${esc([hm(s.start_time), s.notes].filter(Boolean).join(' · '))}</span><span style="display:block">From ${esc(m.sender)}: ${esc(m.subject)}</span>${bring(s)}</div>
    <div class="btns"><button class="btn go" data-ok="${m.id}">Add</button><button class="btn" data-no="${m.id}">Ignore</button></div></div>`; }).join('') : '<div class="empty">All caught up.</div>'}</div>`;
}
function vAdd() {
  return `<div class="panel"><h2>Add something</h2><form class="add" id="addForm">
    <label class="f">Type<select id="fKind"><option value="homework">Homework</option><option value="class">Weekly class (activity)</option><option value="event">Special event (activity)</option><option value="library">Library book</option></select></label>
    <label class="f">What<input id="fTitle" required placeholder="Math workbook p.24"></label>
    <label class="f" id="wDate">Date (due date for homework)<input id="fDate" type="date" value="${today()}"></label>
    <label class="f" id="wDay" hidden>Every<select id="fDay">${DAYS.map((d,i) => `<option value="${i}">${d}</option>`).join('')}</select></label>
    <label class="f">Time (optional)<input id="fTime" type="time"></label>
    <label class="f">Bring / wear the day of (comma separated)<input id="fBring" placeholder="Swim bag, uniform"></label>
    <label class="f">Notes<input id="fNotes" placeholder="Room B213, pickup: Dad"></label>
    <div style="align-self:end"><button class="btn go">Save</button></div></form></div>
    <p class="note">${sb.demo ? 'Sample data mode: changes stay on this device only. <button class="btn" data-act="reset">Reset sample data</button> ' : 'Signed in. '}<button class="btn" data-act="logout">${sb.demo ? 'Leave sample mode' : 'Sign out'}</button></p>`;
}
// ---------- weekly overview ----------
let weekOff = 0;
const fmtDay = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
function weekData(off) {
  const mon = addDays(now(), -((now().getDay() + 6) % 7) + off * 7);
  const days = [0,1,2,3,4,5,6].map(i => {
    const d = addDays(mon, i), s = ymd(d), list = onDay(s);
    return { d, s, acts: list.filter(it => it.kind === 'class' || it.kind === 'event').sort(byTime),
      due: list.filter(it => it.kind === 'homework' || it.kind === 'library') };
  });
  return { mon, sun: addDays(mon, 6), days };
}
function overviewText(w) {
  const lines = [`${child}'s week: ${fmtDay(w.mon)} to ${fmtDay(w.sun)}`, ''];
  w.days.forEach(({ d, acts, due }) => {
    if (!acts.length && !due.length) return;
    lines.push(fmtDay(d));
    acts.forEach(it => lines.push(`  • ${hm(it.start_time) || 'All day'} ${it.title}${it.notes ? ` (${it.notes})` : ''}${it.bring?.length ? `. Bring: ${it.bring.join(', ')}` : ''}`));
    due.forEach(it => lines.push(`  • Due: ${it.title}`));
  });
  if (lines.length === 2) lines.push('Nothing planned this week.');
  return lines.join('\n');
}
function showOverview() {
  const w = weekData(weekOff), n = w.days.reduce((a, x) => a + x.acts.length, 0);
  const label = weekOff === 0 ? 'This week' : weekOff === 1 ? 'Next week' : weekOff === -1 ? 'Last week' : '';
  const body = w.days.map(({ d, s, acts, due }) => `<div class="ov-day ${s===today()?'today':''}">
      <div class="ov-date"><b>${d.toLocaleDateString('en-GB', { weekday: 'long' })}</b><span>${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}</span></div>
      <div class="ov-list">${acts.map(it => `<div class="ov-act"><span class="time">${esc(hm(it.start_time) || 'All day')}</span><div><b>${esc(it.title)}</b>${it.notes ? `<span class="note"> ${esc(it.notes)}</span>` : ''}${bring(it)}</div></div>`).join('')}
        ${due.map(it => `<div class="ov-due">Due: ${esc(it.title)}</div>`).join('')}
        ${!acts.length && !due.length ? '<span class="note">Free</span>' : ''}</div></div>`).join('');
  $('overview').innerHTML = `<div class="ov-card" role="dialog" aria-label="Week overview">
    <div class="ov-head"><div><h2>${esc(child)}'s week</h2><div class="note">${label ? label + ': ' : ''}${fmtDay(w.mon)} to ${fmtDay(w.sun)} · ${n} activit${n===1?'y':'ies'}</div></div>
      <div class="btns ov-tools"><button class="btn" data-ov="prev" aria-label="Previous week">‹</button><button class="btn" data-ov="next" aria-label="Next week">›</button><button class="btn" data-ov="copy">Copy text</button><button class="btn" data-ov="print">Print</button><button class="btn go" data-ov="close">Close</button></div></div>
    ${body}<p class="note" id="ovMsg"></p></div>`;
  $('overview').hidden = false;
}

const TABS = [['today','Today',vToday],['week','This week',vWeek],['upcoming','Coming up',vUpcoming],['inbox','To confirm',vInbox],['add','+ Add',vAdd]];

function render() {
  const list = homeworkList(), n = list.filter(isDone).length;
  $('sc').textContent = n; $('tot').textContent = list.length;
  $('stars').innerHTML = list.map((_, i) => star(i < n)).join('');
  $('date').textContent = now().toLocaleDateString('en-GB', { weekday:'long', day:'numeric', month:'long' });
  $('tabs').innerHTML = TABS.map(([k, n]) => `<button data-tab="${k}" aria-selected="${k===tab}">${n}${k==='inbox' && inbox.length ? `<span class="badge">${inbox.length}</span>` : ''}</button>`).join('')
    + `<button class="ov-btn" data-act="overview">Week overview</button>`;
  $('view').innerHTML = TABS.find(x => x[0] === tab)[2]();
}

// ---------- actions ----------
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { tab = d.tab; render(); }
  else if (d.act === 'overview') { weekOff = 0; showOverview(); }
  else if (d.ov) {
    if (d.ov === 'close') $('overview').hidden = true;
    else if (d.ov === 'prev' || d.ov === 'next') { weekOff += d.ov === 'next' ? 1 : -1; showOverview(); }
    else if (d.ov === 'print') window.print();
    else if (d.ov === 'copy') { try { await navigator.clipboard.writeText(overviewText(weekData(weekOff))); $('ovMsg').textContent = 'Copied. Paste it into WeChat or a message.'; } catch (err) { $('ovMsg').textContent = 'Could not copy on this device.'; } }
  }
  else if (d.done) { const it = items.find(x => x.id === d.done), day = keyDay(it), k = it.id + '|' + day;
    if (done.has(k)) { done.delete(k); render(); await sb.from('done').delete().match({ item_id: it.id, day }); }
    else { done.add(k); render(); await sb.from('done').insert({ item_id: it.id, day }); } }
  else if (d.del) { if (b.dataset.sure) { await sb.from('items').delete().eq('id', d.del); load(); } else { b.dataset.sure = 1; b.textContent = 'Sure?'; } }
  else if (d.ok) { const m = inbox.find(x => x.id === d.ok); const s = m.suggestion;
    await sb.from('items').insert({ family_id: family, kind: s.kind, title: s.title, notes: s.notes || '', on_date: s.on_date || null, start_time: s.start_time || null, bring: s.bring || [], source: 'gmail' });
    await sb.from('inbox').update({ status: 'added' }).eq('id', m.id); load(); }
  else if (d.no) { await sb.from('inbox').update({ status: 'ignored' }).eq('id', d.no); load(); }
  else if (d.act === 'logout') { await sb.auth.signOut(); }
  else if (d.act === 'reset' && sb.demo) { sb.reset(); load(); }
});
document.addEventListener('change', e => { if (e.target.id === 'fKind') { const c = e.target.value === 'class'; $('wDate').hidden = c; $('wDay').hidden = !c; } });
document.addEventListener('submit', async e => {
  if (e.target.id !== 'addForm') return; e.preventDefault();
  const kind = $('fKind').value;
  const row = { family_id: family, kind, title: $('fTitle').value.trim(), notes: $('fNotes').value.trim(),
    start_time: $('fTime').value || null, bring: $('fBring').value.split(',').map(s => s.trim()).filter(Boolean),
    on_date: kind === 'class' ? null : $('fDate').value, weekday: kind === 'class' ? +$('fDay').value : null };
  const { error } = await sb.from('items').insert(row);
  if (error) { alertBox(error.message); return; }
  tab = kind === 'class' ? 'week' : (row.on_date === today() ? 'today' : 'upcoming'); load();
});
function alertBox(msg) { $('view').insertAdjacentHTML('afterbegin', `<div class="panel" style="border-color:var(--red)">Could not save: ${esc(msg)}</div>`); }
setInterval(() => { if (family) render(); }, 60_000); // roll over at midnight
boot().catch(err => { $('login').hidden = false; $('loginMsg').textContent = 'Could not reach the server. Check the internet and try again.'; console.error(err); });
}
