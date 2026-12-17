/* ============================================================
   WD-1076 smoke test
   ------------------------------------------------------------
   Renders all three solutions in jsdom against the current
   data.js and asserts that course identity holds: unique slugs,
   unique ids, every year keeping all its induction modules, and
   every year button resolving to a real course code.

   Requires jsdom (not a runtime dependency of the app):
     npm install jsdom
     node scripts/smoke-test.js
   Exits non-zero if any check fails.
   ============================================================ */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..');
let failures = 0;
function check(name, cond, detail) {
  const ok = !!cond;
  if (!ok) failures++;
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

// ── Data-level assertions ────────────────────────────────────────────────
const raw = fs.readFileSync(path.join(ROOT, 'solution1/data.js'), 'utf8');
const data = JSON.parse(raw.slice('window.__COURSES_DATA__ = '.length, -1));

console.log('\n── data.js ──');
const slugs = data.map(c => c.slug);
check('every course has a slug', slugs.every(Boolean));
check('every course has an id', data.every(c => c.id));
check('slugs are unique', new Set(slugs).size === slugs.length,
  `${slugs.length} courses, ${new Set(slugs).size} distinct slugs`);
check('ids are unique', new Set(data.map(c => c.id)).size === data.length);
check('every year exposes mod_codes[]',
  data.every(c => Object.values(c.years).every(y => Array.isArray(y.mod_codes) && y.mod_codes.length)));
check('mod_code still present for older renderers',
  data.every(c => Object.values(c.years).every(y => typeof y.mod_code === 'string')));
check('no event id repeats within a course-year',
  data.every(c => Object.values(c.years).every(y => {
    const ids = y.events.map(e => e.event_id);
    return new Set(ids).size === ids.length;
  })));

// ── TECH-673: every module code is kept, whatever letter it starts with ──
/* scripts/generate_data.py is run against two small spreadsheets shaped like
   the real exports, built here with pandas/openpyxl, so the rules are tested
   on data whose answer is known whatever this term's export contains. Course
   A has the induction; the rest of the rows each test one rule:
     M90003  an "M" code the workbook itself lists          → on A year 1
     M90004  "M" code only in the timetable, on A and B      → A year 1, and B
             year 2, because the workbook files B's "Year 1" under year 2
     X90005  a code starting with some other letter          → on A year 1
     M90006  timetable names a course the workbook lacks     → reported, no card
     M90007  timetable row with a blank descriptor           → reported
     I90009  workbook puts it on C; timetable also names A   → C only
   Event 8 carries a clipped Teams link, for the TECH-614 checks below.
   The same script also rebuilds data/ and compares it with solution1/data.js. */
const PY_FIXTURE = `
import contextlib, datetime, glob, io, json, os, sys, tempfile
root = sys.argv[1]
sys.path.insert(0, os.path.join(root, "scripts"))
import generate_data as g
from openpyxl import Workbook

def desc(code, name, year):
    return f"{code} | {name.upper()} (Full Time) | Year {year} | Teaching Block 2"
A, B, C = ("T9001FTC", "MSc Test Course A"), ("T9002FTC", "MA Test Course B"), ("T9003FTC", "BSc Test Course C")
mods = [["Mod Code", "Mod Name", "Inst", "Crs Code", "Crs Name", "Comp - Avail", "Course Year"],
        ["I90001", desc(*A, 1), "Teaching Block 2", A[0], A[1], "Compulsory", 1],
        ["M90003", desc(*A, 1), "Teaching Block 2", A[0], A[1], "Compulsory", 1],
        ["I90002", desc(*B, 1), "Teaching Block 2", B[0], B[1], "Compulsory", 2],
        ["I90009", desc(*C, 1), "Teaching Block 2", C[0], C[1], "Compulsory", 1]]
day = datetime.datetime(2027, 1, 14)
def ev(i, m, d, det):
    return [i, day, "Thu", datetime.time(11), datetime.time(12), datetime.time(1), m, d, det, 1.03, "Park Building"]
evs = [["Event Id", "Weeks", "Day", "Time", "Finish", "Length", "Module", "Mod", "Details", "Site", "Room"],
       ev(1, "I90001", desc(*A, 1), "Course welcome,Meet the course team"),
       ev(2, "M90003", desc(*A, 1), "Workbook-listed tutorial,Listed in the workbook"),
       ev(3, "M90004", desc(*A, 1), "Personal Tutorial,You will meet your personal tutor"),
       ev(3, "M90004", desc(*B, 1), "Personal Tutorial,You will meet your personal tutor"),
       ev(4, "X90005", desc(*A, 1), "Other-letter session,Any letter is kept"),
       ev(5, "M90006", "Z9999FTC | MSC NOT IN THE WORKBOOK (Full Time) | Year 1 | Teaching Block 2", "Orphan,No course"),
       ev(6, "I90009", desc(*C, 1), "Course C induction,For C only"),
       ev(6, "I90009", desc(*A, 1), "Course C induction,For C only"),
       ev(7, "M90007", " |  (Part Time) | Year  | Teaching Block ", "Blank descriptor,Cannot be placed"),
       ev(8, "I90001", desc(*A, 1), "Drop-in, https://teams.microsoft.com/l/meetup-join/19%3ameeting_ZTVhZDEz")]

def save(rows, sheet, path):
    wb = Workbook(); ws = wb.active; ws.title = sheet
    for r in rows: ws.append(r)
    wb.save(path)

out = {}
with tempfile.TemporaryDirectory() as tmp:
    mp, ep = os.path.join(tmp, "modules.xlsx"), os.path.join(tmp, "ind_tt_fixture.xlsx")
    save(mods, "Sheet2", mp); save(evs, "ind_tt_fixture", ep)
    log = io.StringIO()
    with contextlib.redirect_stdout(log):
        out["fixture"] = g.build_courses(mp, ep)
    out["fixture_log"] = log.getvalue()

    data_dir = os.path.join(root, "data")
    mfile = (glob.glob(os.path.join(data_dir, "*modules*")) or glob.glob(os.path.join(data_dir, "*Modules*")) or [None])[0]
    tfile = (glob.glob(os.path.join(data_dir, "*tt*")) or [None])[0]
    if mfile and tfile:
        log = io.StringIO()
        with contextlib.redirect_stdout(log):
            real = g.build_courses(mfile, tfile)
            g.write_data_js(real, os.path.join(tmp, "data.js"))
        out["real_js"] = open(os.path.join(tmp, "data.js"), encoding="utf-8").read()
        out["real_log"] = log.getvalue()
        out["real_sources"] = [os.path.basename(mfile), os.path.basename(tfile)]
        import pandas as pd
        out["real_tt_codes"] = sorted({str(c).strip() for c in pd.read_excel(tfile)["Module"].dropna()})
print(json.dumps(out))
`;

console.log('\n── TECH-673 module codes ──');
let py = null;
{
  const r = spawnSync(process.env.PYTHON || 'python3', ['-', ROOT], { input: PY_FIXTURE, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status === 0) py = JSON.parse(r.stdout);
  check('scripts/generate_data.py runs on the fixture', !!py,
    r.error ? r.error.message + ' (needs python3 with pandas and openpyxl)' : (r.stderr || '').split('\n').slice(-3).join(' '));
}
let fixture = null;
if (py) {
  fixture = py.fixture;
  const yr = (code, y) => {
    const c = fixture.find(x => x.crs_code === code);
    const yd = c && c.years[y];
    return yd ? { mods: yd.mod_codes, events: yd.events.map(e => e.mod_code + ':' + e.event_id) } : null;
  };
  const A1 = yr('T9001FTC', 1), B1 = yr('T9002FTC', 1), B2 = yr('T9002FTC', 2), C1 = yr('T9003FTC', 1);
  check('fixture: an "M" code the workbook lists reaches its course',
    A1 && A1.mods.includes('M90003') && A1.events.includes('M90003:2'), A1 && A1.mods.join(','));
  check('fixture: an "M" code only in the timetable is placed from its descriptor',
    A1 && A1.mods.includes('M90004') && A1.events.includes('M90004:3'));
  check('fixture: placed on every course-year the timetable names',
    B2 && B2.mods.includes('M90004') && B2.events.includes('M90004:3'), B2 && B2.mods.join(','));
  check('fixture: descriptor "Year 1" follows the workbook\'s Course Year 2', !B1);
  check('fixture: a code starting with any other letter is kept',
    A1 && A1.mods.includes('X90005') && A1.events.includes('X90005:4'));
  check('fixture: the workbook still decides where a code it lists belongs',
    C1 && C1.mods.includes('I90009') && A1 && !A1.mods.includes('I90009') && !A1.events.includes('I90009:6'));
  check('fixture: no course card is invented from the timetable alone',
    fixture.length === 3 && !fixture.some(c => c.crs_code === 'Z9999FTC'), fixture.length + ' courses');
  check('fixture: a module on an unknown course is reported in the log',
    /M90006: course Z9999FTC is not in the modules workbook/.test(py.fixture_log));
  check('fixture: a blank descriptor is reported in the log',
    /M90007: no readable course descriptor/.test(py.fixture_log));
  check('fixture: letters counted, nothing filtered',
    /by first letter: I 2, M 4, X 1/.test(py.fixture_log));
  const ev8 = fixture.find(c => c.crs_code === 'T9001FTC').years['1'].events.find(e => e.event_id === 8);
  check('fixture: a clipped Teams link is flagged and taken out of the text (TECH-614)',
    ev8 && ev8.online_link_issue === true && !/teams/.test(ev8.description) && ev8.links.length === 0);

  if (py.real_js) {
    check('solution1/data.js is exactly what data/ builds to', py.real_js === raw,
      py.real_sources.join(' + '));
    const inData = new Set();
    data.forEach(c => Object.values(c.years).forEach(y => y.events.forEach(e => inData.add(e.mod_code))));
    const lost = py.real_tt_codes.filter(m => !inData.has(m) &&
      !new RegExp('^\\s+' + m + ': ', 'm').test(py.real_log));
    const nonI = py.real_tt_codes.filter(m => !/^I/i.test(m));
    check('every timetabled module code reaches the data or is reported', lost.length === 0,
      lost.slice(0, 8).join(', ') || `${py.real_tt_codes.length} codes, ${nonI.length} not starting "I": ${nonI.slice(0, 6).join(', ')}`);
  }
}

// ── TECH-609: a room ending in a zero keeps it ───────────────────────────
// "3.30" is stored in the spreadsheet as the number 3.3, so a room rendered
// with a single decimal place is the signature of the zero having been lost.
const singleDp = new Set();
let roomCount = 0;
data.forEach(c => Object.values(c.years).forEach(y => y.events.forEach(e => {
  (e.locations || []).forEach(l => {
    if (!l.room) return;
    roomCount++;
    if (/^\d+\.\d$/.test(l.room)) singleDp.add(l.room);
  });
})));
check('no room number has lost a trailing zero', singleDp.size === 0,
  [...singleDp].join(', ') || `${roomCount} room references checked`);

// Every course code from Ben's report must be individually addressable.
const reported = ['U2437PYC','U2371FTC','U3275FTC','U3802PDC','U2896PDC','U1826PYC',
  'U3248PYC','U3518PYC','N3518FTC','P3211FTC','P0620FTC','P0620PTC','P0054FTC',
  'P0054PTC','P2921PDC','P3074FTC'];
const byId = Object.fromEntries(data.map(c => [c.id, c]));
check('all 16 reported course codes present', reported.every(c => byId[c]),
  reported.filter(c => !byId[c]).join(', ') || 'none missing');
check('all 16 reported courses have distinct slugs',
  new Set(reported.map(c => byId[c] && byId[c].slug)).size === reported.length);

// ── Renderer assertions ──────────────────────────────────────────────────
function boot(dir, entry, extraScripts = [], page = 'index.html') {
  const html = fs.readFileSync(path.join(ROOT, dir, page), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.org/' });
  const { window } = dom;
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
  for (const f of [...extraScripts, 'data.js', entry]) {
    const p = path.join(ROOT, dir, f);
    if (fs.existsSync(p)) window.eval(fs.readFileSync(p, 'utf8'));
  }
  // Solutions that defer boot to DOMContentLoaded never see it under
  // runScripts:'outside-only', so fire it by hand.
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  return window;
}

function testSolution(label, dir, entry, cardSel, extras, page) {
  console.log(`\n── ${label} ──`);
  let window;
  try {
    window = boot(dir, entry, extras, page);
  } catch (e) {
    check('boots without throwing', false, e.message);
    return;
  }
  check('boots without throwing', true);
  const doc = window.document;
  const cards = doc.querySelectorAll(cardSel);
  check('renders course cards', cards.length > 0, `${cards.length} cards`);

  const yearBtns = doc.querySelectorAll('[data-course-id]');
  check('year buttons carry data-course-id', yearBtns.length > 0, `${yearBtns.length} buttons`);
  check('no stale name-keyed data-course attributes',
    doc.querySelectorAll('[data-course]').length === 0);

  // Every data-course-id must resolve to a real course code.
  const ids = new Set([...yearBtns].map(b => b.dataset.courseId));
  const known = new Set(data.map(c => c.id));
  check('every data-course-id resolves to a course code',
    [...ids].every(i => known.has(i)),
    [...ids].filter(i => !known.has(i)).slice(0, 3).join(', ') || 'all resolve');

  return window;
}

const w1 = testSolution('solution1', 'solution1', 'app.js', '.course-card', ['analytics.js', 'external-links.js']);
const w3 = testSolution('solution3', 'solution3', 'app.js', '.course-card', ['external-links.js']);
testSolution('solution2 (widget)', 'solution2', 'induction-widget.js',
  '.uop-ind__course-item', [], 'demo-search-page.html');

// Deep-link routing on solution1: the previously-hidden course must open.
if (w1) {
  console.log('\n── solution1 deep links (WD-1076) ──');
  const cases = [
    ['bsc-hons-psychological-sciences', 'N3518FTC'],
    ['bsc-hons-psychological-sciences-u3518pyc', 'U3518PYC'],
    ['msc-information-systems', 'P0054FTC'],
    ['msc-information-systems-p0054ptc', 'P0054PTC'],
  ];
  for (const [slug, expected] of cases) {
    const c = data.find(x => x.slug === slug);
    check(`#detail/${slug} → ${expected}`, c && c.id === expected,
      c ? c.id : 'no course with that slug');
  }
}

// ── TECH-611: links off this site open in a new tab ─────────────────────
// The site prefix baked into external-links.js, plus the origin the page is
// served from, are "this site"; everything else must open in a new tab and
// say so. The test URL above is example.org, so relative links stay internal
// and the myport.port.ac.uk links in the markup count as external.
function checkExternalLinks(label, window) {
  if (!window) return;
  console.log(`\n── ${label} external links (TECH-611) ──`);
  const doc = window.document;
  const prefixes = ['https://university-of-portsmouth-web-team.github.io/', 'https://example.org/'];

  let external = 0, internal = 0, bad = [];
  for (const a of doc.querySelectorAll('a[href]')) {
    const raw = a.getAttribute('href') || '';
    if (!raw || raw.charAt(0) === '#') { internal++; continue; }
    let url;
    try { url = new window.URL(raw, doc.baseURI).href; } catch (e) { continue; }
    if (!/^https?:\/\//i.test(url)) continue;   // mailto:, tel:

    const name = (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 32) || raw;
    if (prefixes.some(p => url.indexOf(p) === 0)) {
      internal++;
      if (a.getAttribute('target') === '_blank') bad.push(`internal "${name}" opens a new tab`);
    } else {
      external++;
      const warns = /opens in a new (tab|window)/i.test(
        (a.getAttribute('aria-label') || '') + ' ' + (a.textContent || ''));
      if (a.getAttribute('target') !== '_blank') bad.push(`external "${name}" stays in the tab`);
      if (!/noopener/.test((a.getAttribute('rel') || '').toLowerCase())) bad.push(`external "${name}" missing rel=noopener`);
      if (!warns) bad.push(`external "${name}" gives no new-tab warning`);
    }
  }

  check('found external links to check', external > 0, `${external} external, ${internal} internal`);
  check('every external link opens in a new tab, warned and rel-protected',
    bad.length === 0, bad.slice(0, 4).join('; ') || `${external} links correct`);
}

checkExternalLinks('solution1', w1);
checkExternalLinks('solution3', w3);

// The detail view is rendered after a click, so its links are annotated by
// the MutationObserver rather than the initial pass.
if (w1) {
  const btn = w1.document.querySelector('.year-link');
  if (btn) {
    btn.click();
    if (typeof w1.UOPExternalLinks !== 'undefined') w1.UOPExternalLinks.refresh();
    checkExternalLinks('solution1 detail view', w1);

    console.log('\n── TECH-611 narrow-screen timetable ──');
    const scroll = w1.document.querySelector('.timetable-scroll');
    check('timetable sits in a scroll region', !!scroll);
    check('scroll region is keyboard reachable', scroll && scroll.getAttribute('tabindex') === '0');
    check('scroll region has an accessible name',
      scroll && !!w1.document.getElementById(scroll.getAttribute('aria-labelledby') || ''));
    check('year switcher is a button group, not an unbacked tablist',
      w1.document.querySelectorAll('[role="tablist"]').length === 0 &&
      !!w1.document.querySelector('#detail-year-tabs[role="group"]'));
    check('selected year is marked with aria-current',
      w1.document.querySelectorAll('.year-tab[aria-current="true"]').length === 1);
  }
}

// ── TECH-611: the narrow-screen CSS the fix depends on ──────────────────
// boot() evals the scripts by hand, so a missing <script> tag would not
// otherwise show up here — assert the pages actually load the handler.
console.log('\n── TECH-611 script registration ──');
for (const [dir, page] of [['solution1', 'index.html'], ['solution3', 'index.html'], ['.', 'index.html']]) {
  const html = fs.readFileSync(path.join(ROOT, dir, page), 'utf8');
  check(`${dir === '.' ? 'landing page' : dir}: loads external-links.js`,
    /<script[^>]+src="external-links\.js"/.test(html));
  const f = path.join(ROOT, dir, 'external-links.js');
  check(`${dir === '.' ? 'landing page' : dir}: external-links.js is present`, fs.existsSync(f));
}

console.log('\n── TECH-611 stylesheet rules ──');
for (const [dir, tableSel, scrollSel] of [['solution1', 'timetable-table', '.timetable-scroll'],
                                          ['solution3', 'tt-table', '.tt-scroll']]) {
  const css = fs.readFileSync(path.join(ROOT, dir, 'styles.css'), 'utf8');
  const hidesColumns = new RegExp(`\\\\.${tableSel}\\\\s+(thead th|tbody td):nth-child\\\\(\\\\d\\\\)[^}]*display:\\\\s*none`).test(css);
  check(`${dir}: no timetable column hidden on narrow screens`, !hidesColumns);
  check(`${dir}: timetable scroll region is styled`, css.includes(scrollSel + ' {'));
}
{
  // The sticky reset must come after the base rule or the cascade ignores it.
  const css = fs.readFileSync(path.join(ROOT, 'solution1/styles.css'), 'utf8');
  const base = css.indexOf('.detail-sidebar {\n  position: sticky;');
  const reset = css.indexOf('position: static;', base);
  check('solution1: sidebar sticky reset follows the base rule (cascade order)',
    base !== -1 && reset > base, base === -1 ? 'base rule not found' : `base @${base}, reset @${reset}`);
}


/* ── TECH-614: mal-formed online joining links ──────────────────────────────
   Two things have to hold in all three renderers. The pipeline must have taken
   the clipped address out of the description, and the renderer must put the
   notice where the join button would have been — without swallowing the links
   that do work. The legacy case at the end is the one that actually exercises
   the renderer's own guard: a deployed page can be running last week's data.js
   against this week's renderer. */
console.log('\n── TECH-614 mal-formed session links ──');

const MEETING = /teams\.microsoft|teams\.live|zoom\.us|zoom\.com|meet\.google|webex|gotomeeting/i;

let flaggedEvents = 0, linkedEvents = 0, inlineMeeting = 0, missingFlag = 0;
for (const c of data) {
  for (const yn of Object.keys(c.years)) {
    for (const ev of c.years[yn].events || []) {
      if (typeof ev.online_link_issue !== 'boolean') missingFlag++;
      if (ev.online_link_issue) flaggedEvents++;
      if ((ev.links || []).length) linkedEvents++;
      if (MEETING.test(ev.description || '')) inlineMeeting++;
    }
  }
}
check('every event carries the online_link_issue flag', missingFlag === 0, missingFlag + ' without it');
check('no meeting URL left sitting in a description', inlineMeeting === 0, inlineMeeting + ' found');
check('some events still have working links' +
  (flaggedEvents ? ', and some are flagged' : ' (no clipped links in this export \u2014 fixture used)'),
  linkedEvents > 0, flaggedEvents + ' flagged, ' + linkedEvents + ' linked');

// Pick a course-year that will show the notice, and one with a working link.
let flagged = null, working = null;
for (const c of data) {
  for (const yn of Object.keys(c.years)) {
    const evs = c.years[yn].events || [];
    if (!flagged && evs.some(e => e.online_link_issue)) flagged = { c, yn };
    if (!working && evs.some(e => (e.links || []).length)) working = { c, yn };
  }
}

/* Open a course-year the way a student does — by clicking its year button.
   Deep links go through the same renderer, but hash routing under JSDOM does
   not fire reliably, and a click is closer to what we are asserting about. */
function openDetail(window, btnSel, contentId, courseId, year) {
  const doc = window.document;
  const btns = [...doc.querySelectorAll(btnSel)]
    .filter(b => b.dataset.courseId === courseId);
  const btn = btns.find(b => String(b.dataset.year) === String(year)) || btns[0];
  if (!btn) return '';
  btn.click();
  const el = doc.getElementById(contentId);
  return el ? el.innerHTML : '';
}

const RENDERERS = [
  { label: 'solution1', win: () => w1, btn: '.year-link', content: 'timetable-content',
    dir: 'solution1', entry: 'app.js', extras: ['analytics.js', 'external-links.js'] },
  { label: 'solution3', win: () => w3, btn: '.yr-btn',    content: 'detail-content',
    dir: 'solution3', entry: 'app.js', extras: ['external-links.js'] }
];

/* If this term's export has no clipped link, the renderers are shown the
   fixture's instead — the rule is what is tested, not whether CTU happened to
   send a broken link this time. */
const FLAG_DATA = flagged ? null : fixture;
if (!flagged && fixture) flagged = { c: fixture.find(c => c.crs_code === 'T9001FTC'), yn: '1' };
check('a course-year with a clipped link is available to test', !!flagged);

for (const { label, win: getWin, btn, content, dir, entry, extras } of RENDERERS) {
  const win = getWin();
  if (!win || !flagged) continue;
  const fwin = FLAG_DATA ? bootData(dir, entry, extras, FLAG_DATA) : win;
  const html = openDetail(fwin, btn, content, flagged.c.id, flagged.yn);
  check(label + ': notice rendered for a clipped link',
    /Check with your course leader for online link/.test(html));
  check(label + ': notice is a paragraph, not an anchor',
    !/<a[^>]*(event|ev)-link-notice/.test(html));
  check(label + ': no Teams or Zoom href survives',
    !/href="[^"]*(teams\.microsoft|teams\.live|zoom\.us)/i.test(html));
  check(label + ': no "Join online session" label survives',
    !/Join online session/.test(html));

  const wHtml = openDetail(win, btn, content, working.c.id, working.yn);
  check(label + ': a usable link still opens in a new tab',
    /target="_blank"/.test(wHtml) && /rel="noopener noreferrer"/.test(wHtml));
  check(label + ': a usable link still warns about the new tab',
    /opens in a new tab/.test(wHtml));
}

/* The renderer guard, against a legacy-shaped data.js: the clipped address is
   still inline in the description and there is no online_link_issue flag.
   Synthesised rather than shipped as a fixture so it cannot drift. */
const LEGACY = [{
  id: 'X9999FTC', slug: 'legacy-shaped-course', name: 'Legacy Shaped Course',
  crs_code: 'X9999FTC', course_type: 'UG',
  years: { 1: { year: 1, mod_code: 'I99999', mod_codes: ['I99999'], events: [{
    event_id: 1, date: 'Wednesday 16 September 2026', date_sort: '2026-09-16',
    day: 'Wed', time: '1:00pm', finish: '2:00pm', title: 'Drop-In Q&A Session',
    description: 'Ask anything, https://teams.microsoft.com/l/meetup-join/19%3ameeting_ZTVhZDEzNDktOTJkNC00MGQ4LWE2NWEtNzIxZjAzMGEyZ',
    locations: [], links: [], site: '', room: '', is_online: true, mod_code: 'I99999'
  }] } }
}];

function bootLegacy(dir, entry, extras = []) { return bootData(dir, entry, extras, LEGACY); }

/* Boots a solution against a data set supplied here rather than its data.js. */
function bootData(dir, entry, extras, dataset, page = 'index.html') {
  const html = fs.readFileSync(path.join(ROOT, dir, page), 'utf8');
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'https://example.org/' });
  const { window } = dom;
  window.matchMedia = window.matchMedia || (() => ({ matches: false, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){} }));
  for (const f of extras) {
    const p = path.join(ROOT, dir, f);
    if (fs.existsSync(p)) window.eval(fs.readFileSync(p, 'utf8'));
  }
  window.eval('window.__COURSES_DATA__ = ' + JSON.stringify(dataset) + ';');
  window.eval(fs.readFileSync(path.join(ROOT, dir, entry), 'utf8'));
  window.document.dispatchEvent(new window.Event('DOMContentLoaded', { bubbles: true }));
  return window;
}

for (const [label, dir, entry, extras, btnSel, contentId] of [
  ['solution1', 'solution1', 'app.js', ['analytics.js', 'external-links.js'], '.year-link', 'timetable-content'],
  ['solution3', 'solution3', 'app.js', ['external-links.js'], '.yr-btn', 'detail-content']
]) {
  let lw;
  try { lw = bootLegacy(dir, entry, extras); }
  catch (e) { check(label + ': legacy data.js boots', false, e.message); continue; }
  const html = openDetail(lw, btnSel, contentId, 'X9999FTC', 1);
  check(label + ': legacy data.js — clipped inline link is not linkified',
    !/href="[^"]*teams\.microsoft/i.test(html));
  check(label + ': legacy data.js — notice shown instead',
    /Check with your course leader for online link/.test(html));
  check(label + ': legacy data.js — raw address not left visible',
    !/meetup-join/.test(html));
}

/* The widget keeps its own copy of the logic and renders into the host page
   rather than a named container, so it gets its own pass. */
{
  const wsrc = fs.readFileSync(path.join(ROOT, 'solution2/induction-widget.js'), 'utf8');
  check('solution2: widget no longer labels anything "Join online session"',
    !wsrc.includes('>Join online session'));
  check('solution2: notice is styled', wsrc.includes('.uop-ind__link-notice'));

  let ww;
  try {
    ww = FLAG_DATA
      ? bootData('solution2', 'induction-widget.js', [], FLAG_DATA, 'demo-search-page.html')
      : boot('solution2', 'induction-widget.js', [], 'demo-search-page.html');
  }
  catch (e) { check('solution2: boots for the notice test', false, e.message); ww = null; }

  if (ww && flagged) {
    const doc = ww.document;
    const btn = [...doc.querySelectorAll('.uop-ind__year-btn')]
      .find(b => b.dataset.courseId === flagged.c.id);
    if (!btn) {
      check('solution2: year button for the flagged course exists', false);
    } else {
      btn.click();
      const html = doc.body.innerHTML;
      check('solution2: notice rendered for a clipped link',
        /Check with your course leader for online link/.test(html));
      check('solution2: no Teams or Zoom href survives',
        !/href="[^"]*(teams\.microsoft|teams\.live|zoom\.us)/i.test(html));
      const n = doc.querySelector('.uop-ind__link-notice');
      check('solution2: notice is a paragraph, not an anchor', n && n.tagName === 'P',
        n ? n.tagName : 'not found');
      check('solution2: notice icon is hidden from assistive technology',
        n && n.querySelector('svg') &&
        n.querySelector('svg').getAttribute('aria-hidden') === 'true');
    }
  }
}

console.log(`\n${failures === 0 ? 'All checks passed.' : failures + ' CHECK(S) FAILED.'}`);

process.exit(failures ? 1 : 0);
