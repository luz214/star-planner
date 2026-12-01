/**
 * Gmail -> Planner importer. Runs inside Lu's own Google account (Google Apps Script),
 * every 15 minutes. It reads emails from the school's domain and anything labeled "Planner", turns them
 * into suggestions, and puts them in the app's "To confirm" list. It never changes email.
 *
 * Script properties to set (Project Settings > Script properties):
 *   SUPABASE_URL, SUPABASE_SERVICE_KEY, FAMILY_ID, SCHOOL_DOMAIN (e.g. myschool.org)
 */
function searchQuery() {
  var school = PropertiesService.getScriptProperties().getProperty('SCHOOL_DOMAIN');
  return (school ? '(from:' + school + ' OR label:Planner)' : 'label:Planner') + ' newer_than:10d';
}
var KEYWORDS = /(invite|invitation|assembly|meet|meeting|celebration|performance|concert|trip|visit|bring|wear|uniform|swim|registration|registered|confirm|overdue|workshop|event|sports day)/i;
var MONTHS = {jan:0,feb:1,mar:2,apr:3,may:4,jun:5,jul:6,aug:7,sep:8,oct:9,nov:10,dec:11};
var WEEKDAYS = {sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};

function pad(n) { return (n < 10 ? '0' : '') + n; }
function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

/** "2.30 - 3.20pm" / "3:00-4:00 pm" / "8:00 am" / "10am" -> "14:30" (first time only). */
function parseTime(text) {
  var m = text.match(/\b(\d{1,2})(?:[.:](\d{2}))?\s*(am|pm)?\s*(?:-|–|to)\s*(\d{1,2})(?:[.:](\d{2}))?\s*(am|pm)\b/i);
  var h, min, ap;
  if (m) { h = +m[1]; min = +(m[2] || 0); ap = (m[3] || m[6]).toLowerCase();
    if (!m[3] && +m[1] > +m[4] && ap === 'pm') ap = 'am'; // "11-1pm"
  } else {
    m = text.match(/\b(\d{1,2})(?:[.:](\d{2}))?\s*(am|pm)\b/i) || text.match(/\b(\d{1,2})[:](\d{2})\b/);
    if (!m) return null;
    h = +m[1]; min = +(m[2] || 0); ap = (m[3] || '').toLowerCase();
    if (!ap && h >= 1 && h <= 6) ap = 'pm'; // bare "3:00" during the school day means afternoon
  }
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return pad(h) + ':' + pad(min);
}

/** Finds the first date in text. `ref` is when the email was sent. */
function parseDate(text, ref) {
  var m = text.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/); // UK DD/MM/YYYY
  if (m) return ymd(new Date(+m[3], +m[2] - 1, +m[1]));
  m = text.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b(?:,?\s+(\d{4}))?/i)
   || text.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?\b(?:,?\s+(\d{4}))?/i);
  if (m) {
    var day = /^\d/.test(m[1]) ? +m[1] : +m[2];
    var mon = MONTHS[(/^\d/.test(m[1]) ? m[2] : m[1]).slice(0, 3).toLowerCase()];
    var y = m[3] ? +m[3] : ref.getFullYear();
    var d = new Date(y, mon, day);
    if (!m[3] && d < new Date(ref.getFullYear(), ref.getMonth(), ref.getDate() - 7)) d.setFullYear(y + 1);
    return ymd(d);
  }
  m = text.match(/\b(tomorrow|today|(?:this|next)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday))\b/i);
  if (m) {
    var base = new Date(ref.getFullYear(), ref.getMonth(), ref.getDate());
    if (/today/i.test(m[1])) return ymd(base);
    if (/tomorrow/i.test(m[1])) { base.setDate(base.getDate() + 1); return ymd(base); }
    var want = WEEKDAYS[m[2].slice(0, 3).toLowerCase()];
    var diff = (want - base.getDay() + 7) % 7;
    if (/next/i.test(m[1]) && diff === 0) diff = 7;
    base.setDate(base.getDate() + diff);
    return ymd(base);
  }
  return null;
}

/** "please bring a swim bag and goggles. Wear PE uniform" -> ["Swim bag", "Goggles", "PE uniform"] */
function parseBring(text) {
  var out = [], re = /\b(?:bring|wear|need(?:s)? to have|remember)\s+(?:your\s+|their\s+|a\s+|an\s+)?([^.\n!]{2,80})/gi, m;
  while ((m = re.exec(text))) {
    m[1].split(/,|\band\b|\//).forEach(function (p) {
      p = p.replace(/^\s*(a|an|the|their|your|his|her)\s+/i, '').trim();
      if (p && p.length <= 40 && !/^(you|us|them|it|this)\b/i.test(p)) out.push(p.charAt(0).toUpperCase() + p.slice(1));
    });
  }
  return out.filter(function (x, i) { return out.indexOf(x) === i; }).slice(0, 8);
}

/** Library overdue notice -> one suggestion per book. */
function parseLibrary(msg) {
  var books = [];
  msg.body.split('\n').forEach(function (line) {
    var m = line.match(/\b(\d{1,2}\/\d{1,2}\/\d{4})\b/);
    if (!m || !/RMB|¥/i.test(line)) return;
    var cells = line.split(/\s*\|\s*|\t+/).map(function (c) { return c.trim(); }).filter(Boolean);
    var di = cells.indexOf(m[1]);
    var title = cells[Math.max(0, di - 2)] || cells[0];
    if (/^(cover|title)$/i.test(title)) return;
    books.push({
      key: 'library:' + title.toLowerCase(),
      suggestion: { kind: 'library', title: 'Return book: ' + title, on_date: ymd(msg.date),
        notes: 'Overdue since ' + m[1] + ' · return or renew at the school library', bring: [title] }
    });
  });
  return books;
}

/** One email -> zero or more {key, suggestion}. */
function parseEmail(msg) {
  if (/overdue/i.test(msg.subject) && /library/i.test(msg.subject + msg.from)) return parseLibrary(msg);
  var text = msg.subject + '\n' + msg.body;
  if (!msg.labeled && !KEYWORDS.test(text)) return [];
  var on = parseDate(msg.body, msg.date) || parseDate(msg.subject, msg.date);
  if (!on) return [];
  var times = msg.body.match(/\b\d{1,2}[.:]\d{2}\s*(?:am|pm)?\b|\b\d{1,2}\s*(?:am|pm)\b/gi) || [];
  var several = /\bor\b/i.test(msg.body) && times.length > 2 && !msg.fromMe;
  var where = (msg.body.match(/\b(?:in|at) (the [A-Z][\w ]{2,30}|room \w+|[A-Z]\d{2,4})\b/) || [])[1];
  var notes = [where, several ? 'Several times offered, check the email' : ''].filter(Boolean).join(' · ');
  return [{ key: 'mail:' + msg.id, suggestion: {
    kind: 'event', title: msg.subject.replace(/^(re|fw|fwd):\s*/i, ''), on_date: on,
    start_time: several ? null : parseTime(msg.body), notes: notes, bring: parseBring(msg.body) } }];
}

// ---------- Apps Script runtime (not used by the Node tests) ----------
function run() {
  var p = PropertiesService.getScriptProperties();
  var me = Session.getActiveUser().getEmail().toLowerCase();
  keepAwake(p);
  var label = GmailApp.getUserLabelByName('Planner');
  GmailApp.search(searchQuery(), 0, 50).forEach(function (thread) {
    var msgs = thread.getMessages(), last = msgs[msgs.length - 1], first = msgs[0];
    var fromMe = last.getFrom().toLowerCase().indexOf(me) >= 0;
    // If Lu answered (e.g. picked a meeting time), read Lu's reply; otherwise the latest school email.
    var use = fromMe ? last : msgs.filter(function (m) { return m.getFrom().toLowerCase().indexOf(me) < 0; }).pop() || last;
    var labeled = !!label && thread.getLabels().some(function (l) { return l.getName() === 'Planner'; });
    var found = parseEmail({ id: thread.getId(), subject: first.getSubject(), from: use.getFrom(),
      body: use.getPlainBody().split(/\n(?:On .+wrote:|From: )/)[0], date: use.getDate(), labeled: labeled, fromMe: fromMe });
    found.forEach(function (f) {
      UrlFetchApp.fetch(p.getProperty('SUPABASE_URL') + '/rest/v1/inbox?on_conflict=family_id,gmail_id', {
        method: 'post', contentType: 'application/json', muteHttpExceptions: true,
        headers: { apikey: p.getProperty('SUPABASE_SERVICE_KEY'), Authorization: 'Bearer ' + p.getProperty('SUPABASE_SERVICE_KEY'), Prefer: 'resolution=ignore-duplicates' },
        payload: JSON.stringify({ family_id: p.getProperty('FAMILY_ID'), gmail_id: f.key, sender: first.getFrom().replace(/<.*>/, '').trim(),
          subject: first.getSubject(), snippet: use.getPlainBody().slice(0, 300), suggestion: f.suggestion })
      });
    });
  });
}

/** A tiny read every run, so the free Supabase project never counts as idle (it pauses after 7 idle days). */
function keepAwake(p) {
  UrlFetchApp.fetch(p.getProperty('SUPABASE_URL') + '/rest/v1/families?select=id&limit=1', { muteHttpExceptions: true,
    headers: { apikey: p.getProperty('SUPABASE_SERVICE_KEY'), Authorization: 'Bearer ' + p.getProperty('SUPABASE_SERVICE_KEY') } });
}

/** Run this once by hand: it sets up the 15-minute timer. */
function install() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('run').timeBased().everyMinutes(15).create();
  run();
}

if (typeof module !== 'undefined') module.exports = { parseEmail: parseEmail, parseDate: parseDate, parseTime: parseTime, parseBring: parseBring };
