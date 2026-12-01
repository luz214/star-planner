// Run: node gmail/test.js   (fixtures paraphrase the real email formats)
const assert = require('assert');
const { parseEmail, parseTime, parseBring } = (() => { const m = { exports: {} }; new Function('module', require('fs').readFileSync(__dirname + '/Code.gs', 'utf8'))(m); return m.exports; })();
const D = (s) => new Date(s + 'T09:00:00');

// 1. Personal Growth assembly, relative "next Tuesday 1st December"
let r = parseEmail({ id: 't1', subject: 'Term 1 Year 3 & 5 Personal Growth 26-27', from: 'teacher@school.example', date: D('2026-11-24'),
  body: "We are delighted to invite you to our Term 1 Year 3 & Year 5 Personal Growth Assembly where we will be recognising Sam's growth this term. This will be held next Tuesday 1st December, 2.30 - 3.20pm, in the Theatre." });
assert.equal(r.length, 1);
assert.equal(r[0].suggestion.on_date, '2026-12-01');
assert.equal(r[0].suggestion.start_time, '14:30');
assert.match(r[0].suggestion.notes, /the Theatre/);

// 2a. Teacher offers two slots -> no time chosen, flagged
r = parseEmail({ id: 't2', subject: "Sam's Mandarin learning", from: 'teacher@school.example', date: D('2026-12-01'),
  body: 'Could we meet in the Mandarin office (B213)? I am free 3:00-4:00 pm Thursday this week or 8:00-8:30 this Friday. Please let me know.' });
assert.equal(r[0].suggestion.start_time, null);
assert.match(r[0].suggestion.notes, /Several times/);
// 2b. Lu's reply picks a time -> use it
r = parseEmail({ id: 't2', subject: "Sam's Mandarin learning", from: 'parent@example.com', fromMe: true, labeled: true, date: D('2026-12-01'),
  body: 'Thank you, I will come at 8:00 am Friday morning at your office.' });
assert.equal(r[0].suggestion.on_date, '2026-12-04');
assert.equal(r[0].suggestion.start_time, '08:00');

// 3. Library overdue: one item per book, keyed by title so repeat notices dedupe
const lib = { id: 't3', subject: 'Overdue Books: JS Library', from: 'School Library <library@school.example>', date: D('2026-11-23'),
  body: '23/11/2026\nDear Parent/Caregiver of Sam,\nthe following overdue library books:\nCover | Title | Author | Due Date | Purchase Cost\n | 马不停蹄 : Ma bu ting ti | Bei, Mao | 11/11/2026 | RMB70.00\nTotal: RMB70.00\nThese can be renewed in the Junior School Library.' };
r = parseEmail(lib);
assert.equal(r.length, 1);
assert.equal(r[0].suggestion.title, 'Return book: 马不停蹄 : Ma bu ting ti');
assert.equal(r[0].key, parseEmail({ ...lib, id: 'other' })[0].key);

// 4. Bring list and plain newsletters
assert.deepEqual(parseBring('Please bring a swim bag and goggles. Wear PE uniform.'), ['Swim bag', 'Goggles', 'PE uniform']);
assert.equal(parseEmail({ id: 't4', subject: 'Weekly newsletter', from: 'x@school.example', date: D('2026-11-20'), body: 'Lots happened on 3 December.' }).length, 0);
assert.equal(parseTime('10am'), '10:00');
console.log('all gmail parser tests passed');
