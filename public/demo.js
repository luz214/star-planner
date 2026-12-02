// Sample-data mode: a tiny in-memory stand-in for Supabase, saved in this browser only.
// Used before the database is connected, or anytime with #demo in the address.
window.makeDemoClient = function () {
  const KEY = 'planner-demo-v12';
  const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return ymd(d); };
  const dow = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getDay(); };
  const F = 'demo-family';
  const seed = () => ({
    families: [{ id: F, child_name: 'Aria' }],
    members: [{ family_id: F, email: 'demo', user_id: 'demo', families: { child_name: 'Aria' } }],
    items: [
      { id: 'a1', family_id: F, kind: 'homework', title: 'Math workbook p.24–25', notes: '', on_date: day(0), bring: [] },
      { id: 'a2', family_id: F, kind: 'homework', title: 'Read for 20 minutes', notes: '', on_date: day(0), bring: [] },
      { id: 'a3', family_id: F, kind: 'homework', title: 'Spelling words', notes: 'Test on Friday', on_date: day(1), bring: [] },
      { id: 'a4', family_id: F, kind: 'library', title: 'Return book: Magic Tree House #3', notes: 'Overdue', on_date: day(-2), bring: [] },
      { id: 'c1', family_id: F, kind: 'class', title: 'Piano', notes: 'Pickup: Dad', weekday: 1, start_time: '15:30:00', bring: ['Piano book'] },
      { id: 'c2', family_id: F, kind: 'class', title: 'artistic swimming show', notes: 'School', end_time: '17:10:00', weekday: 3, start_time: '16:00:00', bring: ['Swimming bag', 'Goggles'] },
      { id: 'c3', family_id: F, kind: 'class', title: 'Artistic swimming', notes: 'School', weekday: 4, start_time: '16:30:00', bring: [] },
      { id: 'c4', family_id: F, kind: 'class', title: 'Soccer', notes: 'Wear sports kit', weekday: 6, start_time: '09:00:00', bring: ['Water bottle', 'Shin guards'] },
      { id: 'c5', family_id: F, kind: 'class', title: 'Art', notes: '', weekday: 0, start_time: '14:00:00', bring: [] },
      { id: 'r1', family_id: F, kind: 'homework', title: 'Times tables practice', notes: 'Repeats until end of term', weekday: new Date().getDay(), start_date: day(-14), end_date: day(30), bring: [] },
      { id: 'p1', family_id: F, kind: 'pickup', title: 'School gate 3', notes: 'Mum', weekday: 1, start_time: '15:20:00', bring: [] },
      { id: 'p2', family_id: F, kind: 'pickup', title: 'School gate 3', notes: 'Ayi', weekday: 2, start_time: '15:20:00', bring: [] },
      { id: 'p3', family_id: F, kind: 'pickup', title: 'Swimming pool lobby', notes: 'Dad', weekday: 3, start_time: '17:00:00', bring: [] },
      { id: 'p4', family_id: F, kind: 'pickup', title: 'School gate 3', notes: 'Mum', weekday: 4, start_time: '15:20:00', bring: [] },
      { id: 'p5', family_id: F, kind: 'pickup', title: 'School gate 3', notes: 'Dad', weekday: 5, start_time: '15:20:00', bring: [] },
      { id: 'e1', family_id: F, kind: 'event', title: 'Personal Growth Assembly', notes: 'the Theatre, parents invited', on_date: day(1), start_time: '14:30:00', bring: [] },
      { id: 'e2', family_id: F, kind: 'event', title: 'Science Museum trip', notes: 'Be at school 8:15', on_date: day(3), start_time: '08:15:00', bring: ['Uniform', 'Lunch box', 'Permission slip'] }
    ],
    done: [],
    practice_log: [{ family_id: F, day: day(-1), activity: 'Math' }],
    seesaw_check: (() => { const thu = n => { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 3) % 7) + n * 7); return ymd(d); };
      return [{ family_id: F, week_start: thu(0), subject: 'Math', done: true, note: 'Fractions video' },
              { family_id: F, week_start: thu(0), subject: 'Mandarin', done: false, note: 'Read the poem aloud' },
              ...['Math', 'Music', 'English'].map(s => ({ family_id: F, week_start: thu(-1), subject: s, done: true, note: '' }))]; })(),
    reading_log: [
      { id: 'r1', family_id: F, day: day(-2), language: 'English', title: 'Dog Man', pages: 30, photo: null, created_at: '1' },
      { id: 'r2', family_id: F, day: day(-1), language: 'Mandarin', title: '马不停蹄', pages: 12, photo: null, created_at: '2' }
    ],
    inbox: [{ id: 'i1', family_id: F, gmail_id: 'x', status: 'pending', sender: 'School office', subject: 'Holiday concert',
      suggestion: { kind: 'event', title: 'Holiday concert', on_date: day(10), start_time: '18:00:00', notes: 'Wear white shirt, black trousers', bring: [] } }]
  });
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || seed(); } catch (e) { db = seed(); }
  // weekly classes are seeded by weekday; keep dated sample items near "today"
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const listeners = [];
  const changed = () => { save(); listeners.forEach(f => setTimeout(f, 0)); };
  const uid = () => Math.random().toString(36).slice(2, 10);

  function query(table) {
    const filters = []; let op = 'select', payload = null, lim = null, ord = null;
    const q = {
      select() { return q; },
      eq(k, v) { filters.push(r => r[k] === v); return q; },
      gte(k, v) { filters.push(r => r[k] >= v); return q; },
      match(o) { Object.entries(o).forEach(([k, v]) => filters.push(r => r[k] === v)); return q; },
      order(k) { ord = k; return q; },
      limit(n) { lim = n; return q; },
      insert(row) { op = 'insert'; payload = row; return q; },
      update(row) { op = 'update'; payload = row; return q; },
      delete() { op = 'delete'; return q; },
      then(res, rej) {
        try {
          const rows = db[table] || (db[table] = []);
          const hit = r => filters.every(f => f(r));
          if (op === 'insert') { [].concat(payload).forEach(r => rows.push({ id: uid(), ...r })); changed(); return res({ data: null, error: null }); }
          if (op === 'update') { rows.filter(hit).forEach(r => Object.assign(r, payload)); changed(); return res({ data: null, error: null }); }
          if (op === 'delete') { db[table] = rows.filter(r => !hit(r)); changed(); return res({ data: null, error: null }); }
          let out = rows.filter(hit).map(r => ({ ...r }));
          if (ord) out.sort((a, b) => String(a[ord]).localeCompare(String(b[ord])));
          if (lim) out = out.slice(0, lim);
          return res({ data: out, error: null });
        } catch (e) { return rej ? rej(e) : res({ data: null, error: e }); }
      }
    };
    return q;
  }
  return {
    demo: true,
    reset() { db = seed(); changed(); },
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'demo', email: 'sample data' } } } }),
      onAuthStateChange() {},
      signInWithOtp: async () => ({ error: { message: 'sample mode' } }),
      signOut: async () => { try { localStorage.removeItem('planner-demo-on'); } catch (e) {} location.hash = ''; location.reload(); }
    },
    rpc: async () => ({ data: null, error: null }),
    from: query,
    channel() { return { on(_a, _b, f) { listeners.push(f); return this; }, subscribe() {} }; }
  };
};
