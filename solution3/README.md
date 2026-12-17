# Solution 3 — Progressive Web App (App Shell)

A richer, app-style experience with a persistent sidebar and panel-based navigation.

## Files

| File | Purpose |
|------|---------|
| `index.html` | Entry point with app-shell layout |
| `styles.css` | All styles |
| `app.js` | Application logic |
| `data.js` | Timetable data |
| `favicon.png` | UoP logo — favicon and header logo mark |

## Usage

Open `index.html` in a browser, or deploy to any static host. No server or build step required.

## Features

- App-shell layout with persistent left sidebar:
  - **Find My Course** — keyword search + A–Z index + UG/PGT filter
  - **Recently Viewed** — session-based history (up to 8 courses, clears on tab close)
  - **About Inductions** — contextual help text
- A–Z letter index sorted by course subject title (not award prefix)
- Only courses with scheduled events are shown
- Year-of-study tabs with event count badges
- Timetable ordered by date → time
- Online event badge
- Mal-formed Teams/Zoom joining links replaced with a “check with your course leader” notice (TECH-614)
- Module ID and Course code footnote on each course detail page
- Queries, International Students, and Further Information sections
- Hash-based deep linking (`#detail/course-slug/year`) — shareable URLs, browser back/forward
- Collapses to single-column layout on mobile
- WCAG 2.2 AA compliant

## Design system

Styled with the **MyPort design system** (Storybook palette + production stylesheets from myport.port.ac.uk):

| Token | Value | Usage |
|-------|-------|-------|
| Primary (blue) | `#0078B4` | Headers, buttons, links, table headers |
| Primary dark | `#005681` | Hover accents |
| Heading purple | `#3C023C` | All headings & course names (Storybook Primary Dark) |
| Button hover | `#004F76` | Button/link hover states |
| Accent blue | `#00A0FF` | Highlights |
| Secondary (purple) | `#621360` | PGT accents |
| Light blue | `#F2FAFF` | Tinted backgrounds, info panels |
| Dark grey | `#505457` | Body text |
| Off white | `#FAFAFA` | Page background |

Typography matches MyPort: **Open Sans** for body text and **Encode Sans Expanded** for headings and buttons (Aero, MyPort's h1 font, is licensed and not publicly available — Encode Sans Expanded is its designated fallback in the MyPort stylesheets). Corners are square, in line with MyPort's flat component styling. All colour combinations have been checked against WCAG 2.2 AA contrast requirements.

## Updating the data

Replace `data.js` with a freshly generated file from updated spreadsheets. No other changes needed.

## Changelog

**v1.13 (2026-12-17)**
- **Data change only — `app.js`, `styles.css` and `index.html` are unchanged.** Picked up through a regenerated `data.js`
- **Every module code is shown, whatever letter it starts with (TECH-673).** Reverses TECH-610: `M`-coded tutorial modules, used for induction-week personal tutorials, appear alongside the `I` inductions. Modules the workbook does not list are placed from the timetable's own course descriptors
- Courses with sessions 82 → 94, sessions 183 → 328 against the 17 December exports; see workaround 8 in the root README

**v1.12 (2026-12-17)**
- **Accessibility fixes (TECH-672)** — `app.js`, `styles.css`, `index.html`
- **Focus (2.4.3).** Opening a course — from the listing, *Recently viewed* or a shared link — now moves focus to the course heading. It never did: the heading was focused while its panel was still hidden
- **Page title (2.4.2).** Each timetable's title names the course and year, and *Recently viewed* and *About* have their own
- **Search box** keeps the standard 3px focus outline (2.4.7); **“Further information” links** are at least 24px tall (2.5.8)
- **Result count announced once (4.1.3).** `live-count` is no longer in the search box's `aria-describedby`

**v1.11 (2026-09-08)**
- **Data fix only — `app.js` and `styles.css` are unchanged.** Both fixes are in the shared pipeline; the app shell picks them up through a regenerated `data.js`
- **Non-induction `M` module codes no longer appear (TECH-610).** An induction is always an `I` code; `M` codes are taught modules sharing the same course descriptors and were being listed alongside the real induction modules
- **Room numbers keep their trailing zero (TECH-609).** `3.30` was rendering as `3.3`, across 169 event locations and 11 distinct rooms
- Course cards: 415 → 412. Three course codes listed no induction module other than an `M` code; see workaround 8 in the root README

**v1.10 (2026-09-03)**
- **Fixed: induction events now list in time order within each day.** The timetable sorted events with `a.time > b.time`, a plain string comparison against 12-hour clock labels such as `9:00am`. Because `'9'` is greater than `'1'`, every `9:xxam` session sorted after `10:00am`, `11:00am` and all afternoon sessions, appearing at the bottom of its day instead of the top
- Added `timeToMinutes()` and `compareEventsByTime()`, sorting on start time, then finish time, then title
- The same fault affected 150 of 724 multi-event day blocks (20.7%) across the catalogue
- Unparseable or blank times sort last rather than jumping to the top of the day
- No change to the shape of `data.js` — the fix reads the existing `time` field

**v2.1 (2026-09-03)**
- **Courses are identified by course code, not by name (WD-1076).** Reported as "false duplicate pages not showing". Lookups and the address-bar slug were both derived from the course name, so two courses whose names differed only in case or punctuation shared a slug and only the first was ever reachable — and courses that genuinely share a name (the full-time and part-time routes of one degree) opened whichever came first, which could be the wrong timetable
- **Slug and id now come from the data.** `data.js` stamps a guaranteed-unique `slug` and an `id` (the course code) on every course. `courseSlug()` and `courseId()` use them, falling back to the old name-derived rule so an older `data.js` still works, and so links shared before this change still resolve
- **Year buttons carry `data-course-id` instead of `data-course`**, so a click resolves by course code rather than by matching a name string
- **All induction modules for a year are shown.** A course-year can carry more than one; the footnote now lists every `mod_codes[]` entry rather than just the first
- **Course code shown beside the name** where two courses the student can actually see share a name (33 cases). Suppressed when the twin has no sessions and is therefore hidden, so it appears only where it genuinely disambiguates
- "Recently viewed" entries store the course code alongside the name, so re-opening one cannot land on a same-named course
- **Search widened and punctuation-normalised.** Matches the display name, the other spellings the export used (`name_variants[]`) and the course code. Punctuation collapses to spaces on both sides of the comparison, so `BSc (Hons)Psychological Sciences` — missing a space at source — is found by typing the name normally

**v1.9 (2026-09-02)**
- **Duplicate events suppressed.** `dedupeEvents()` filters by Induction Module ID + Event ID before the timetable is grouped by date
- **Room/building pairs listed one per line.** `locHtml()` now reads the paired `locations[]` array and renders a `<ul class="loc-list">`, one `room, building` pair per line, with an `aria-label` giving the room count. Multi-room bookings no longer drop room numbers or repeat the building name
- **URLs in event details are hyperlinked on their own line.** Links extracted by the pipeline render in a `.ev-links` block below the description, each with delimiters stripped, self-describing text ("Join the Teams meeting", "Join the Zoom meeting", "Open <hostname>"), `target="_blank"`, `rel="noopener noreferrer"` and a visually hidden "(opens in a new tab)" warning
- `linkifyDesc()` kept as a fallback for URLs still inline in an older `data.js`, now matching bare URLs as well as bracketed ones
- Only `http(s)` hrefs are ever emitted (`safeUrl()`)
- Location rendering falls back to zipping the legacy flat `room` / `site` fields if `locations[]` is absent
- CSS: added `.loc-list`, `.ev-links` and an `.sr-only` utility (previously missing from this solution); `.ev-join-link` changed from `inline-block` to `block` with `overflow-wrap: anywhere`

**v1.7 (2026-06-11)**
- Online session URLs that appear in square brackets in event descriptions (e.g. Zoom links) are now rendered as real hyperlinks labelled "Join online session ↗", opening in a new tab with `rel="noopener noreferrer"` and a screen-reader hint that a new tab opens

**v1.6 (2026-06-11)**
- Course card names on the search page now use heading purple in all three solutions (previously still blue in Solutions 2 and 3)
- A–Z index redesigned for clarity: clickable letters render as bordered buttons (blue outline, fill on hover); unavailable letters are dimmed with no border
- All remaining curved elements removed — zero border-radius throughout (pills, badges, year buttons, spinners, cards), matching MyPort's flat styling
- Timetable date separators are now solid purple bands with white text, clearly dividing each day's events
- Official UoP logo (favicon.png) added as the favicon and header/sidebar logo mark in every solution

**v1.5 (2026-06-11)**
- Accessibility audit: fixed event-count badges that were unreadable until hover (now white on dark purple `#3C023C`, 16.6:1)
- Headings and course card names changed from blue to dark purple `#3C023C` so they aren't mistaken for links
- All translucent white text on blue backgrounds replaced with solid white (breadcrumbs, hero text, footers, sidebar, "Back to MyPort" link)
- Sidebar hover/active states now darken to `#004F76` instead of lightening, keeping white text at 8.8:1
- Every foreground/background pair re-verified against WCAG 2.2 AA (4.5:1 text, 3:1 non-text)

**v1.4 (2026-06-11)**
- Restyled to the MyPort design system: blue-primary Storybook palette, Open Sans / Encode Sans Expanded typography, square corners, MyPort focus/hover states

**v1.2 (2026-06-08)**
- Courses with no timetable events are now hidden from search results entirely

**v1.1 (2026-06-08)**
- Removed Module ID / Event ID from individual timetable rows (kept in course detail footnote)
- Fixed A–Z letter index to sort by course subject title, not award prefix; fixed non-alpha characters appearing as index entries

## Accessibility (v2.3, TECH-611)

Links that leave the site open in a new tab and say so (`external-links.js`). Day headings are real `<h3>` elements and the timetable keeps all four columns in a scrollable region.

See `ACCESSIBILITY.md` at the repository root for the audit, and run
`node scripts/a11y-audit.js` to reproduce it.
