# UoP Induction Timetable — Proof of Concept

Three HTML/CSS/JS proof-of-concept solutions for the University of Portsmouth induction timetable, built for **UX-571**. All three read from the same shared `data.js` file, generated automatically from Scientia/SITS xlsx exports via a GitHub Actions workflow.

---

## Repository structure

```
├── .github/
│   └── workflows/
│       └── generate-data.yml   ← GitHub Action: generates data + deploys to Pages
├── scripts/
│   └── generate_data.py        ← Data build script (runs in the Action or locally)
├── data/
│   ├── README.txt              ← Where to place xlsx exports
│   └── (your .xlsx files here)
├── ACCESSIBILITY.md            ← WCAG 2.2 AA audit and what it covers
├── external-links.js           ← off-site links open in a new tab (TECH-611)
├── solution1/                  ← Standalone static site
├── solution2/                  ← Embeddable JS widget + demo pages
├── solution3/                  ← Progressive web app (app-shell)
├── index.html                  ← GitHub Pages landing page (links to all 3)
├── .gitignore
└── README.md                   ← This file
```

---

## Quick start

### 1. Create the GitHub repository

Create a new **public** repository on GitHub (public is required for the free GitHub Pages tier). Private repos need a paid plan for Pages.

### 2. Push this code

```bash
# From inside the unzipped folder:
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_ORG/YOUR_REPO.git
git push -u origin main
```

### 3. Enable GitHub Pages

1. Go to **Settings → Pages** in your repository
2. Under **Source**, select **GitHub Actions**
3. Save

That's it — the next time the workflow runs it will publish the site.

### 4. Trigger the first deployment

Go to **Actions → Generate Data & Deploy to GitHub Pages → Run workflow → Run workflow**.

After ~1 minute your three solutions will be live at:

```
https://YOUR_ORG.github.io/YOUR_REPO/               ← Landing page
https://YOUR_ORG.github.io/YOUR_REPO/solution1/     ← Standalone site
https://YOUR_ORG.github.io/YOUR_REPO/solution2/demo-search-page.html  ← Widget demo
https://YOUR_ORG.github.io/YOUR_REPO/solution3/     ← PWA
```

These URLs work on any device — desktop, tablet, mobile.

---

## Why the "Run workflow" button wasn't visible

The `workflow_dispatch` trigger (which creates the manual "Run workflow" button) **only appears in the Actions tab once the workflow file exists on the default branch** (`main` or `master`). It will not appear if the file was only ever on a different branch, or if the repo was just created and not yet pushed.

The fix: push to `main` first, then refresh the Actions tab — the button will appear.

---

## Updating the timetable data

### Option A — Automatic (push xlsx files to trigger the Action)

```bash
# Add your new exports to data/
cp /path/to/Induction_Modules_Jan_2026.xlsx data/
cp /path/to/ind_tt_20250922.xlsx            data/

git add data/
git commit -m "chore: add new timetable exports"
git push
```

Pushing xlsx files to the `data/` directory on `main` triggers the workflow automatically. It will regenerate all three `data.js` files, commit them, and redeploy GitHub Pages.

### Option B — Manual trigger

1. Commit xlsx files to `data/` and push (so the workflow can read them)
2. Go to **Actions → Generate Data & Deploy to GitHub Pages**
3. Click **Run workflow → Run workflow**

The **Deploy to GitHub Pages** toggle lets you regenerate data without redeploying if needed.

### Option C — Run locally

```bash
pip install pandas openpyxl

python scripts/generate_data.py
# or with explicit paths:
python scripts/generate_data.py \
  --modules data/my_modules.xlsx \
  --events  data/my_events.xlsx

git add solution1/data.js solution2/data.js solution3/data.js
git commit -m "chore: regenerate data.js"
git push
```

---

## Expected xlsx column names

### Modules file (`*modules*.xlsx` or `*Induction*.xlsx`, Sheet2)

| Column | Description |
|--------|-------------|
| `Mod Code` | Primary key, e.g. `I00017` |
| `Crs Code` | Course code prefix determines type: `U…` = UG, `P…` = PGT |
| `Crs Name` | Course title displayed in the UI |
| `Course Year` | Year of study (integer, 0–6) |

### Events file (`*tt*.xlsx`)

| Column | Description |
|--------|-------------|
| `Event Id` | Unique event ID |
| `Weeks` | Date (datetime column) |
| `Time` / `Finish` | Start and end times (HH:MM:SS) |
| `Module` | FK → `Mod Code` |
| `Details` | `Event title, description` — split on the first comma, **after** any URLs have been lifted out |
| `Site` | **Room number(s)** — despite the column name. Comma-separated list for multi-room bookings |
| `Room` | **Building name(s)** — despite the column name. Parallel list, same length as `Site`; `Online…` = virtual event |

> ⚠️ **`Site` and `Room` are transposed in the export.** The pipeline swaps them
> back on read — see [Data-quality workarounds](#data-quality-workarounds-v19).

---

## The three solutions

| | Solution 1 | Solution 2 | Solution 3 |
|---|---|---|---|
| **Type** | Standalone site | Embeddable widget | PWA / app shell |
| **Entry point** | `index.html` | `demo-search-page.html` | `index.html` |
| **Best for** | Microsite or iframe | Native MyPort integration | Richer standalone portal |
| **Pages URL** | `/solution1/` | `/solution2/demo-search-page.html` | `/solution3/` |

All three are WCAG 2.2 AA compliant. See the `README.md` in each solution folder for details.


---

## Design system

All three solutions are styled with the **MyPort design system**, using the Storybook colour palette and production stylesheets from `myport.port.ac.uk`. MyPort uses blue as its primary colour:

| Token | Hex | Storybook name |
|-------|-----|----------------|
| Primary | `#0078B4` | secondary-dark (MyPort primary blue) |
| Primary dark | `#005681` | MyPort primary-dark |
| Heading purple | `#3C023C` | Primary Dark — all headings & course names |
| Button hover | `#004F76` | Darker blue — button hover |
| Accent | `#00A0FF` | secondary (light blue) |
| Secondary | `#621360` | primary (light purple) |
| Light blue | `#F2FAFF` | light-blue |
| Body text | `#505457` | dark-grey |
| Background | `#FAFAFA` | off-white |

Typography: **Open Sans** (body) and **Encode Sans Expanded** (headings/buttons), matching MyPort's production CSS. Components use square corners per MyPort's flat design language. WCAG 2.2 AA contrast maintained throughout.

---

## Changelog

| Version | Date | Notes |
|---------|------|-------|
| v2.6 | 2026-12-17 | **Every module code is shown, whatever letter it starts with (TECH-673).** Reverses TECH-610. `M`-coded modules — the tutorial modules Schools use for induction-week personal tutorials, so the tutor groups carry on into the teaching weeks — now appear alongside the `I` inductions, consistent with the data at source. The modules workbook still decides where every code it lists belongs. A code it does not list is placed on the course-years the timetable export names in its own `Mod` column, only on courses the workbook already knows, and following the workbook's Course Year where the two disagree. That second source is needed because the January 2027 workbook lists no `M` codes at all (it is the September workbook, unchanged), so dropping the filter alone would have changed nothing on the page. Against the 17 December exports: courses with sessions **82 → 94**, sessions **183 → 328** — `M34743` personal tutorials on 14 course-years, `M40089` on MA Visual Communication, and nine `I`-coded January inductions missing from the workbook. Anything that cannot be placed is reported rather than dropped. `scripts/generate_data.py` only; the Cloudflare copy and its JavaScript port changed identically (Cloudflare v2.10) and the three produce byte-identical output. `scripts/smoke-test.js` gains 11 pipeline checks against synthesised spreadsheets (mutation-tested) and 2 against the real exports, including that `data.js` is exactly what `data/` builds to. Its TECH-614 checks now fall back to the synthesised data when an export has no clipped links — the January export has none, which had left the test failing. All three `data.js` files regenerated from `Induction_Modules_January_2027.xlsx` + `ind_tt_20261217.xlsx` (they were last built from the 4 December export). No change to any solution's HTML, CSS or JavaScript. See workaround 8. |
| v2.5 | 2026-12-17 | **Accessibility fixes from the 16 December review (TECH-672).** An independent review of Solution 1 found no automated failures but two by hand, plus four things worth tidying; all six are fixed in Solution 1, and the same faults are fixed in Solutions 2 and 3 wherever they share them. A seventh was found while verifying. **Reflow at 320px (1.4.10, AA).** The timetable's `min-width: 30rem` widened its grid column, and the whole page with it, to 496px inside a 320px viewport — every heading and paragraph ran off screen, not just the table. `.detail-main` gains `min-width: 0`; the page is now 320px wide and the table scrolls inside its own region as designed. **Page title (2.4.2, A).** The tab read the same on every course; it now names the course and year — e.g. “MSc Sport Management, Year 1 — Course Induction Timetables | University of Portsmouth” — and reverts on the listing, which helps screen reader users, history, bookmarks and open tabs alike. **Focus (2.4.3, A).** Arriving from a shared link, or by back and forward, now puts focus on the course heading, as opening a course from the listing already did. Switching year no longer drops keyboard focus to the top of the page: `renderDetail` rebuilt the year buttons and destroyed the one that had focus, so focus now moves to its replacement (found during verification, not in the review). **Search focus style (2.4.7).** The search box no longer swaps the app's 3px outline for a ~2.3:1 border change and glow; it behaves like every other control. **Target size (2.5.8, AA).** The “Need help?” and “Further information” links are now at least 24px tall (were 22–22.4px and passed only on the spacing exception). **Status messages (4.1.3, AA).** The result count sat in two live regions and in the search box's `aria-describedby`, and the empty state also carried `role="alert"`, so a screen reader could read the count two or three times; one live region remains. **Solution 3** did not have the reflow fault, but opening a course never moved focus at all: the heading was focused while its panel was still hidden. The panel is now shown first, and each panel gets its own page title. **Solution 2** keeps the host page's title, since the widget has no address of its own; its empty search state put `role="alert"` on a list item (axe `aria-required-children`, critical), which had been failing the audit on the demo course page — fixed, so `scripts/a11y-audit.js` passes all 8 page states again. Verified in headless Chrome at 320px and 1280px against the 16 December data, before and after, for all three solutions; axe-core 4.10.2 clean on every app view. `scripts/a11y-audit.js` gains 18 regression checks (section 6, and six CSS checks in section 5), 16 of which fail against v2.4. **Side effect:** GA4 attaches the page title to Solution 1's events, so `page_title` now varies by course. **Not in this release:** the security findings from the same review (separate ticket). Known, unrelated: `scripts/smoke-test.js` reports one failure with the 16 December data, because a TECH-614 check expects at least one mal-formed meeting link and this export has none. Solution 1's `app.js` and `styles.css` remain identical to the Cloudflare deployment's (v2.9). No change to `data.js` or the data pipeline |
| v2.4 | 2026-09-15 | **Mal-formed online joining links are no longer shown as buttons (TECH-614).** The `Details` field in the timetable export has a length limit and the Teams or Zoom joining link is almost always the last thing in it, so the link is what gets clipped. Half a Teams address still looks like an address: **87 event rows across 84 sessions** were rendering as a clickable “Join online session” button that lands the student on a Teams error page as their induction starts. Two faults were compounding. The pipeline was already rejecting these five distinct URLs — all `meetup-join` links cut off before the `%40thread` conversation id — but rejection meant *leaving the URL as plain text in the description*, and each renderer's `linkifyDescription` then turned it straight back into a link, undoing the check. `scripts/generate_data.py` gains `is_meeting_url()` and `meeting_url_problem()`, which apply structural checks to live-session hosts only (Teams `%40thread` conversation id; Teams `/meet/` id and passcode lengths; Zoom 9–12 digit ids and `pwd` length; dangling percent-escapes; empty trailing parameters). A link that fails is **removed from the description text** rather than left in it, and the event flagged `online_link_issue`. All three renderers show **“Check with your course leader for online link”** where the join button would have been — as a `<p>`, deliberately not styled as a link, since there is nothing to click and a disabled-looking button only invites repeat clicks. Each renderer also refuses to linkify a Teams/Zoom URL still sitting inline (by construction those are ones the builder rejected) and any host without a valid TLD — which incidentally stopped `https://student-system` being advertised as “Join online session”, wrong on both counts. Working links are unchanged at 140 before and after; the three `data.js` files remain byte-identical to each other and to the Cloudflare deployment's. The build log now lists the distinct broken links with reasons so they can be sent to CTU — this is a display-side safety net, **not** a data fix. `scripts/smoke-test.js` gains 25 assertions covering all three solutions, including a synthesised legacy-shaped `data.js` that exercises the renderer guard itself; `scripts/a11y-audit.js` gains contrast and structural cover for the notice (8.82:1 on white). Mutation-tested: suppressing the notice fails 7 assertions, removing the renderer guard fails 6 |
| v2.3 | 2026-09-10 | **Links off the site open in a new tab; narrow-screen layout fixed; WCAG 2.2 AA audit (TECH-611).** Every link that leaves the site now opens in a new tab with `rel="noopener noreferrer"`, a visible `↗` and a visually hidden "(opens in a new tab)" — the warning is what makes the behaviour accessible (WCAG technique G201), and `noopener` closes the reverse-tabnabbing hole a bare `target="_blank"` opens. "This site" means the deployed prefix plus whatever origin the page is served from, so preview URLs and a future `port.ac.uk` hostname need no code change; in-page anchors, `mailto:` and `tel:` are left alone. Static links carry the attributes in the markup so they work without JavaScript, and `external-links.js` covers the links built at runtime from `data.js`. **Fixed: "Need help?" and "Module information" floated over the timetable on narrow screens** — `.detail-sidebar` kept `position: sticky` after the grid collapsed to one column, so a short sticky block inside a tall container pinned itself to the viewport. Its `order: -1` also put those cards above the main content visually while leaving them after it in the DOM, so reading, tab and visual order disagreed (1.3.2, 2.4.3); they now follow the timetable. **The timetable no longer deletes columns on phones** — Location was hidden below 600px and Finishes below 480px with `display: none`, so a student on a phone could not see which room their induction was in. All four columns are kept in a focusable horizontal-scroll region, which SC 1.4.10 Reflow permits for data tables. **Six pre-existing WCAG A/AA failures found and fixed by a new audit:** `role="list"` on containers holding `<section>`/`<article>` children (1.3.1, critical); the year switcher claiming to be an ARIA `tablist` without arrow-key navigation or tabpanels — now a labelled button group with `aria-current` (1.3.1, 4.1.2); `aria-label` on generic elements, which ARIA 1.2 prohibits (4.1.2); `--color-border-strong` at 2.32:1 on the search field, filter buttons and year tabs, raised to `#8C8C8C` at 3.36:1 (1.4.11); and a decorative block character being read aloud in the online badges (1.1.1). Applied across all three solutions and the landing page; for the solution 2 widget the link handling is scoped to its own container, so the links on the host page it is embedded in are never touched. Solutions 2 and 3 also gained real `<h3>`/`<h4>` day headings in place of styled `<div>`s (1.3.1), and the landing page shed `role="listitem"` from three `<article>` elements, which is not an allowed role there. New `scripts/a11y-audit.js` runs the whole audit over eight page states — axe-core against the WCAG 2.0/2.1/2.2 A and AA rule sets, the external-link rules, colour contrast computed from the design tokens, and the responsive CSS cascade resolved at three viewport widths. `scripts/smoke-test.js` gained regression assertions for all of the above, including one on the source order of the sticky reset — the first attempt at the sidebar fix was placed above the base rule and lost the cascade. Both suites were mutation-tested, so the passes are load-bearing rather than vacuous. New `ACCESSIBILITY.md` reports the result — no failures found, with the manual checks automation cannot cover listed explicitly. No change to `data.js` or the data pipeline — all three solutions and the landing page were updated together |
| v2.2 | 2026-09-08 | **Two data faults fixed — TECH-610 and TECH-609.** Non-induction `M` module codes are now dropped on read from both the modules workbook and the timetable export (6,232 event rows); an induction is always an `I` code. Room numbers stored as decimals no longer lose a trailing zero — `3.30` was rendering as `3.3`, a room that does not exist, across 169 event locations and 11 distinct rooms. Both fixes are in the pipeline, so a future export carrying the same faults cannot reintroduce them; both are guarded by new assertions in `scripts/smoke-test.js`. Refreshed `data/Induction_Modules_September_2026.xlsx` with the `M` rows removed at source. Three course codes whose only module was an `M` code no longer appear — see workaround 8. No renderer changed |
| v2.1 | 2026-09-03 | **Course identity fixed — WD-1076.** A course is now identified by its **course code**, not by its name. Keying on the name split one course across several cards where the export spelled it inconsistently (`BA (Hons)` vs `BA (hons)`), and merged genuinely different courses that share a name (the full-time and part-time routes of one degree). Each course-year now keeps **all** its induction modules instead of only the last one read, and the pipeline stamps a guaranteed-unique `slug` that the renderers use instead of deriving one from the name at render time. Restores **25 courses** and **150 events** that were unreachable; eliminates all 12 colliding URLs |
| v2.0 | 2026-09-03 | **GA4 analytics on Solution 1 (INS-873).** Engagement is now measured with custom events rather than page views, because GA4 strips the `#` fragment the app routes on. New `course_view` event carries `course_name`, `year`, `course_type` and `entry_method`; supporting `course_search`, `alpha_index_click` and `course_filter` events answer whether students prefer keyword search or the A–Z index. Tracking lives in a new self-contained `solution1/analytics.js` and degrades silently if the Google tag is blocked. Also fixes the detail-view year tabs, which previously left the URL pointing at the year the user arrived on |
| v1.9 | 2026-09-02 | **Data-quality workarounds for the 2026/27 export.** Duplicate event rows suppressed by Induction Module ID + Event ID (10,077 → 3,206 rows). Transposed `Site`/`Room` columns un-swapped and their parallel lists zipped into room + building pairs, listed one per line — multi-room bookings no longer lose rooms or repeat the building. URLs in `Details` extracted into their own field, delimiters stripped, and rendered as a hyperlink on a new line |
| v1.8 | 2026-08-27 | **Solution 1** stripped of site header, breadcrumb, page hero and footer — page now opens on the search bar; visually hidden `<h1>` retained for accessibility. **All solutions:** four broken MyPort links corrected (IT Support, International, Campus maps, Library) |
| v1.7 | 2026-06-11 | Bracketed online-session URLs in event descriptions converted to accessible "Join online session" hyperlinks (new tab, noopener) |
| v1.6 | 2026-06-11 | Course names purple everywhere; A–Z index buttons clearly clickable; zero radius across all components; purple date separator bands; official UoP logo/favicon |
| v1.5 | 2026-06-11 | WCAG 2.2 AA audit: fixed invisible event-count badges, headings now dark purple `#3C023C` (not link-blue), all translucent text on blue made solid white, sidebar states darken not lighten |
| v1.4 | 2026-06-11 | Restyled all three solutions + landing page to the MyPort design system (blue palette, Open Sans / Encode Sans Expanded) |
| v1.3 | 2026-06-08 | Added GitHub Pages deployment; root landing page; workflow now visible on default branch |
| v1.2 | 2026-06-08 | Courses with no timetable events hidden from search |
| v1.1 | 2026-06-08 | A–Z index by subject title; removed per-event IDs; footnotes; S1 sidebar cleaned up |
| v1.0 | 2026-06-03 | Initial three-solution proof of concept |

---

## Data-quality workarounds (v1.9, extended in v2.1, TECH-609, TECH-614 and TECH-673)

The 2026/27 timetable export (`data/ind_tt_20260902.xlsx`) arrived with several
faults that are not present in the requirement and cannot be fixed upstream in
time. The pipeline works around them on read. **None of these workarounds
change what the timetabling team needs to supply** — if a future export is
clean, they simply become no-ops.

### 1. Duplicate event rows

The export emits one row per *induction module × course descriptor*, so the
same `Event Id` repeats many times over. Rows are now de-duplicated on
`(Module, Event Id)`, keeping the first.

| | Rows |
|---|---|
| Raw export | 10,077 |
| Unique `Module` + `Event Id` | 3,206 |
| Suppressed | 6,871 |

This is **lossless**: every timetable-bearing column (`Weeks`, `Day`, `Time`,
`Finish`, `Details`, `Site`, `Room`) was verified identical within all 3,206
groups. Only the `Mod` course-descriptor string varies, and that is not used
by the timetable view.

All three renderers also de-duplicate defensively at render time, so an older
`data.js` still displays correctly.

### 2. Transposed `Site` / `Room` columns

The export puts the **room number** in `Site` and the **building name** in
`Room`. These are swapped back on read, so the emitted data has `room` =
room number and `site` = building name.

### 3. Parallel room lists (the reported bug)

Multi-room bookings arrive as two comma-separated lists of **equal length** —
one entry per booked room:

```
Site: "2.01, 2.02, 2.03, 2.04, 2.05, 2.14, 2.15, 2.16, 2.17, 3.04, 3.05"
Room: "St. Andrew's Court, St. Andrew's Court, St. Andrew's Court, …"   (×11)
```

The previous pipeline kept only the **first** `Site` value and printed the
whole `Room` string, which is why room numbers disappeared and the building
appeared repeated. The two lists are now zipped index-for-index into
`locations[]` room/building pairs and rendered one pair per line:

> 📍 2.01, St. Andrew's Court
> 2.02, St. Andrew's Court
> … (11 lines)

Verified across all 10,077 rows: the two lists are **always** the same length,
so the zip never drops a value. If a future export does mismatch, a single
value on one side is broadcast across the other, and anything else is padded
rather than truncated. Identical repeated pairs are collapsed.

327 events are multi-room. Example: module `I00360` (BSc (Hons) Diagnostic
Radiography and Medical Imaging, Year 1) now shows **11 events**, with the
"Restart a Heart" session listing **11 rooms** against St. Andrew's Court.

### 4. URLs inside `Details`

Meeting links appear inline, sometimes wrapped in `[square brackets]`, and in
one case *in front of* the session name — where the title/description comma
split swallowed it as the title. URLs are now lifted out of `Details`
**before** that split, then emitted as `links[]` and rendered as a hyperlink on
its own line (`target="_blank"`, `rel="noopener noreferrer"`, with a
screen-reader "opens in a new tab" warning).

Handled on extraction:

- Surrounding delimiters `[ ] ( ) < > " '` and trailing punctuation stripped
- Dangling connector labels removed (`Meeting link:`, `Microsoft Teams Link:`,
  `Help session link:` — left behind once the URL is gone)
- Doubled commas around the removal point tidied
- Duplicate URLs within one event collapsed
- Link text derived from the host: *Join the Teams meeting*, *Join the Zoom
  meeting*, or *Open &lt;hostname&gt;* for anything else

**358 events** now carry a working link.

### 5. Course identity: the name is not a key (WD-1076)

Reported as "false duplicate pages not showing". The report was right that
pages were unreachable, but the duplicates were not duplicates — and the
underlying fault was wider than the twelve rows listed.

The pipeline used to key its course dictionary on the `Crs Name` string, and
the renderers built the address-bar slug by lower-casing that same name at
render time. Because the name carried the identity, two opposite failures
happened at once.

**One real course split into several cards.** `BA (Hons) Fashion and Textile
Design` and `BA (hons) Fashion and Textile Design` are both course `U2437PYC`,
but a single lower-case *h* made them separate entries. Both slugified to
`ba-hons-fashion-and-textile-design`, so the router's `find()` returned
whichever came first and the other was unreachable. Eight of the twelve
reported rows are this.

**Several real courses collapsed into one card.** 53 course names in the
export are shared by two or three *different* course codes — almost all
full-time versus part-time routes (`MSc Civil Engineering` is both `P3388FTC`
and `P3388PTC`). Those merged into a single card, and since `years[year]`
held only one module, one route's induction silently overwrote the other's.
This is the more serious of the two: it did not hide a page, it showed
students **the wrong timetable**.

Courses are now keyed on `Crs Code`. One canonical display name is chosen per
code from the spellings the export actually used — visibly malformed ones
lose (a trailing `Year 1`, a doubled final word), then the most frequent wins,
then the longest. So `BA (Hons)` beats a one-off `BA (hons)`, and
`(Full Time)` is kept in preference to the bare name. The rejected spellings
survive in `name_variants[]` and remain searchable.

| | Before | After |
|---|---|---|
| Cards in the listing | 734 | **668** (one per course code) |
| Colliding URL slugs | 12 | **0** |
| Courses visible in search | 387 | **412** |
| Events reachable | 2,998 | **3,148** |
| Induction modules never reachable | 251 | **0** |

### 6. More than one induction module per course-year (WD-1076)

`years[year]` held a single module, so where a course-year had more than one
the later row overwrote the earlier one. **251 modules** were unreachable this
way, 80 of which had timetabled sessions — **212 event rows silently dropped**.

Each year now carries a `modules[]` list and `mod_codes[]`, and the union of
their events de-duplicated on `Event Id`. The scalar `mod_code` is still
emitted so an older renderer keeps working. 263 course-years are affected.

### 7. Guaranteed-unique slugs (WD-1076)

The pipeline now stamps an explicit `slug` and `id` (the course code) on every
course, and all three renderers use them instead of re-deriving a slug from the
name. Where two courses would still produce the same slug, the resolver first
looks for another spelling of one of them that the export already provides —
this is what separated `BEng (Hons) Civil Engineering DA` (`U3802PDC`) from
`BEng (Hons) Civil Engineering (Degree Apprenticeship)` (`U2896PDC`) with no
hand-coding. Failing that, the course code is appended, so a link can never
resolve to the wrong course.

Links shared before this change still work: the router matches the stamped
slug first and falls back to the old name-derived rule.

Where two courses the student can actually see still share a display name
(**33 cases**, almost all full-time/part-time pairs), the course code is shown
beside the name so they can tell which is which. It is deliberately *not*
shown when the twin has no timetabled sessions and is therefore hidden, since
that would be noise rather than a disambiguator.

### 8. Every module code is kept, whatever letter it starts with (TECH-673, replacing TECH-610)

From v2.4 to v2.9 the pipeline dropped every module code beginning with `M`
(TECH-610), on the understanding that an induction is always an `I` code. That
turned out to be wrong: Schools timetable induction-week **personal tutorials**
against the `M` tutorial module, so that the tutor groups formed in induction
week carry on into the teaching weeks. Since v2.10 nothing is filtered on its
first letter. The page shows every module the exports carry, consistent with
the data at source.

Two sources decide which course-years a module appears on:

1. **The modules workbook**, for every code it lists. Unchanged.
2. **The timetable export's own `Mod` column**, for a code the workbook does
   not list at all. The export prints one row per *module × course
   descriptor* — `P3215FTC | MSC SPORT MANAGEMENT (Full Time) | Year 1 |
   Teaching Block 2` — so the duplicate rows already say where a module
   belongs. They are read before duplicates are suppressed.
   - Only course codes the workbook already knows are used. A course card is
     never invented from the timetable alone, and the card keeps the
     workbook's spelling of the name.
   - Where the workbook files a course's "Year N" descriptor under a different
     Course Year, the workbook's year is used, so the session sits on the same
     tab as the rest of that course's induction. (MA Visual Communication's
     "Year 1" descriptor is filed under Course Year 2.)
   - A module that cannot be placed — its course is not in the workbook, or
     its descriptor is blank — is named in the build log rather than silently dropped.

The second source is what makes the change work with this term's data. The
January 2027 modules workbook lists no `M` codes at all — it is byte-for-byte
the September 2026 workbook — so removing the filter on its own would not have
brought back a single `M` session.

What it changes with the 17 December exports:

| | v2.9 | v2.10 |
|---|---|---|
| Timetable module codes used | 92 `I` (2 `M` dropped) | 92 `I` + 2 `M` |
| Courses with sessions (shown in search) | 82 | 94 |
| Sessions, summed across course-years | 183 | 328 |

Placed from the timetable's own descriptors:

- **`M34743`** — nine personal tutorial sessions on Thursday 14 January, on
  14 course-years across nine course codes: the full- and part-time routes of
  MSc Sport Management, Applied Sport and Exercise Performance, Clinical
  Exercise Physiology, and Strength, Conditioning and Rehabilitation, plus
  MSc Psychology (DL).
- **`M40089`** — MA Visual Communication's course introduction, Friday 15
  January.
- **Nine `I`-coded induction modules** the workbook does not list (I00884,
  I01822, I01902, I01906, I01910, I02065, I02124, I02237, I02274) — January
  inductions created after the September workbook was exported. Their
  courses, including MA Applied Linguistics and MSc Marketing Management,
  previously showed nothing for them.

**Worth knowing:** `M34743` is one module shared by all nine course codes, and the
export attaches all nine of its tutorial sessions to every one of them. Each of
those course-years therefore lists all nine — different times and rooms, one per
tutor group. That is the data as exported; the session text tells students to
check their own timetable for their allocated room. If each tutorial should
appear only on its own course, the export would need to say so — for example a
tutorial module per course.

**TECH-610's side effect is reversed.** The three course codes that lost their
card in v2.4 because their only module was an `M` code (`C3138FTC`,
`U3826PYC`, `U4118FTC`) come back whenever an export lists those modules —
checked against the 8 September exports, where `C3138FTC` gets its 39 sessions
back. None of the three is in the January exports.

### 9. Room numbers losing a trailing zero (TECH-609)

Rooms that read like decimals — `3.30`, `1.10`, `2.20` — are stored in the
spreadsheet as **numbers**, not text. The number `3.30` and the number `3.3`
are the same number, so the trailing zero is not in the file at all and any
room ending in a zero after the point was silently wrong on the page:
`Burnaby Building 3.3`, a room that does not exist.

Worth recording that the obvious one-line fix does not work here. Passing
`dtype={"Site": str, "Room": str}` to `read_excel` changes nothing, because
openpyxl has already parsed the cell to a float by the time pandas applies the
cast — casting `3.3` to text gives `"3.3"` again. The zero has to be restored
on the way out instead.

Every room number that the export happens to store as *text* uses exactly two
digits after the point, without a single exception across the file (83 of 83).
Numeric room cells are therefore rendered to two decimal places. A number
carrying more precision than that convention allows is left exactly as it
arrived rather than rounded, so anything unexpected stays visible instead of
being quietly turned into a different room.

**11 room numbers** were affected, across **169 event locations**: `0.10`,
`0.20`, `0.30`, `1.10`, `1.30`, `2.10`, `2.20`, `2.30`, `3.10`, `3.20`, `3.30`.

### 10. Mal-formed online joining links (TECH-614)

The `Details` field has a length limit and the Teams or Zoom joining link is
almost always the last thing in it, so the link is what gets clipped. Half a
Teams address still looks like an address, and all three renderers were turning
it into a clickable “Join online session” button — landing the student on a
Teams error page at the moment their induction starts.

Two separate faults were combining. The pipeline *was* already rejecting these
links, but rejection meant leaving the URL as plain text in the description —
and `linkifyDescription` then turned that text back into a link, undoing the
check. Both halves are now fixed:

* `is_meeting_url()` classifies a URL as a **live session** (Teams, Zoom,
  Google Meet, Webex, GoToMeeting) rather than a page to read. Only these get
  the treatment: a broken link to a reading list is a nuisance, a broken link
  to the session itself means a student misses the session.
* `meeting_url_problem()` applies **structural** checks — the Teams
  `%40thread` conversation id; Teams `/meet/` id and passcode lengths; Zoom
  9–12 digit meeting ids and `pwd` length; dangling percent-escapes; empty
  trailing parameters. Deliberately structural rather than clever: a link is
  only rejected when a part the platform itself requires is missing. Hiding a
  link that would have worked costs a student just as much as showing one
  that will not.
* A failing link is **removed from the description text** and the event
  flagged `online_link_issue`. All three renderers show **“Check with your
  course leader for online link”** where the button would have been — as a
  `<p>`, deliberately not styled as a link, because there is nothing to click.

| | Count |
|---|---|
| Event rows affected | 87 |
| Distinct sessions affected | 84 |
| Distinct mal-formed links behind them | 5 |
| Working links before and after the change | 140 → 140 |

All five are `meetup-join` links cut off before `%40thread`. They are listed
with their reasons by the build log, so they can be pasted into an email.
**This is a display-side safety net, not a data fix** — the links still need
correcting at source by CTU, and the notice will keep appearing until they are.

### Known faults left alone deliberately

| Fault | Why | Action |
|---|---|---|
| Five Teams `meetup-join` URLs truncated mid-string by the export's field-length limit | A "Join the Teams meeting" button that 404s is worse for a student than no button at all | **Handled since v2.4** — see workaround 10. The link is removed and the session reads “Check with your course leader for online link”. **Raise with CTU** — still needs fixing at source |
| One `https://student-system` with no TLD | Cannot resolve, and it is not an online session, so the notice would be wrong | Left as plain text. Since v2.4 the renderers no longer advertise it as “Join online session” |
| ~27 sessions that describe themselves as online but carry no link at all (e.g. `Online level 5 induction`, `UPSU Talk online`) | Cannot be told apart reliably from descriptions that merely contain the word “teams” (`careers … teams`), so a heuristic would mislabel working sessions | **Raise with CTU / Jason** — a student here has the same problem and no link to detect |
| Mojibake in at least one description (`KarenÂ¿s recent research`) | Character-encoding fault at source; guessing the intended character risks corrupting other rows | **Raise with the timetabling team** |
| Descriptions truncated mid-word (`…get the most out of librar`) | Field-length limit at source | **Raise with the timetabling team** |
| 33 pairs of courses share a name with no distinguishing wording, e.g. `MSc Civil Engineering` for both `P3388FTC` and `P3388PTC` | The code suffixes correlate with study mode but not cleanly enough to derive a "Full Time"/"Part Time" label safely — `PYC` and `FTC` both appear on full-time courses. Inventing a label risks labelling a timetable wrongly | Course code shown beside the name. **Raise with the timetabling team** — a proper mode field, or distinct names, would let us drop the codes |
| `BSc (Hons)Psychological Sciences` (`U3518PYC`) is missing a space after `(Hons)` | It is the only spelling the export gives for that code, and silently correcting course names risks changing one that is deliberate | Search normalises punctuation so students still find it by typing the name normally. **Raise with the timetabling team** |
| `BA (Hons) Fashion and Textile Design` (`U2437PYC`) has no timetabled sessions on any of its three modules | Not an app fault — `I00010`, `I01121` and `I01122` do not appear in the timetable export at all. Courses with no events are hidden by design (v1.2) | **Raise with the School** — the course stays hidden until sessions are timetabled |

---

## Link corrections (v1.8)

The following MyPort URLs were out of date across the solutions and have been corrected repo-wide:

| Old (broken) | New |
|--------------|-----|
| `/student-services/it-support` | `/it-support/student-it-support` |
| `/international` | `/student-services/international-student-advice` |
| `/campus-maps` | `/welcome/maps-and-directions` |
| `/study/library` | `/student-services/student-life/supporting-your-studies/library` |

All paths are relative to `https://myport.port.ac.uk`. 11 occurrences were replaced in total: 6 in Solution 1, 2 in Solution 2, 3 in Solution 3.

---

## Jira

**[UX-571](https://digitaluop.atlassian.net/browse/UX-571)** — Induction Timetable PoC
