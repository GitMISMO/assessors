# MISMO Assessor Portal

The page served at **https://resources.mismo.org/assessors/**. Each assessor firm (Falcon, Actualize, Viant Eye, TReX) signs in
and sees only its own engagements: the companies it is assessing, their questionnaire answers and documents, the
certification script, its schedule, and the steps it records. MISMO administrators see any firm's screen read-only
through **View As** (opened from the CMS, "Assessor Portal" firm cards).

### View As is read-only (CN-096, Nov 28, 2026)

- **The site's own View As** (an administrator viewing a person from the sign-in chip on any MISMO page): the portal
  picks it up from the shared sign-in, shows that person's screen with a "Viewing As" bar and Stop Viewing, and every
  save goes to the relay, which refuses it (403 `VIEW_ONLY`, read-only token). Uploads are refused in the page (they go
  through the documents flow, not the relay). Starting or stopping View As in another tab reloads the portal.
- **The portal's own View As of a firm** (`?viewas=<firm>`, platform administrators only) uses the administrator's own
  sign-in, which can save. So `relay.js` is locked (`MISMO_RELAY.lock`) as the firm opens: every save, including the
  head probe, is refused before any request is sent, and the lock has no undo.
- A 403 `VIEW_ONLY` from the relay is shown in plain words ("... read-only, so nothing was saved"), as the other pages do.

## Which repository serves this page

**This one.** `resources.mismo.org` is the organization's Pages domain (held by `GitMISMO.github.io`); this repository
is a project site published under it, so it owns the `/assessors/` path. A folder of the same name inside
`GitMISMO.github.io` would be shadowed by this repository and serve nothing.

## This repository is public: no records in it

GitHub Pages needs a public repository, so this one holds the page's code only. Every firm's records live in its own
**private** repository (`GitMISMO/as-<firm>-data`) and are read through MISMO's save relay with the firm's own sign-in:

| What | Where it lives | Who writes it |
|---|---|---|
| The firm's engagements, scripts and earlier certifications | `as-<firm>-data`: `engagements/<firm>.json`, `engagements/scripts/` | The CMS jobs in `GitMISMO/cms-data` (build-engagements.js), after every change |
| Steps the firm records, holds, progress notes | `as-<firm>-data`: `notify/assessment/moves.json` | This page; `cms-data` reads them back (assessor-inbox.js) |
| Weekly times for demonstrations | `as-<firm>-data`: `notify/assessment/availability.json` | This page; the CMS scheduling job reads them |
| Uploaded documents | SharePoint (MISMO Certifications site), through the Power Automate flow "MISMO Assessor Documents - Upload"; the list in `notify/assessment/uploads.json` | This page, through the flow |

Never put a company name, an email address (other than mismo.org / mba.org), a fee or an invoice number in this
repository, including in code comments. The automatic checks look for them.

## Version and health

The foot of **Help** shows which copy of the page is open (a fingerprint and when it was published); every 15 minutes the
page checks for a newer copy and offers a reload. MISMO administrators also see **System Health** in the menu: whether the
relay answers, when each firm's engagements last arrived from the CMS (amber after a day and a half), whether a firm's
latest step is newer than its engagements (not picked up yet), its latest upload and weekly times, and any script problem
since the page opened. It reads only. Background problems go there, never on a pop-up or banner for the firms or staff
(CN-120, Nov 30, 2026); the only lines firms see are about their own action (a save that will go through in a few
minutes, a file too big), worded calmly and naming no flow, job or feed.

## Page safety list (CN-227, Dec 6, 2026)

`index.html` carries a Content-Security-Policy as its first tag after `<meta charset>`: code only from this site (and
inline), data only to this site, the relay, the documents flow (Power Platform) and SharePoint/Microsoft Graph for large
uploads; fonts from Google Fonts; images from any https address. No `eval`. A new place the page uses must be added to
the list in the same change. In browser tests use `page.evaluate` in a loop, not `page.waitForFunction` (it needs eval).

## Files

- `index.html`: the whole portal (layout, styles in `portal.css`, and the application script).
- `relay.js`: signing in and reading/saving through the relay (`window.RELAY` in `index.html` lists the only keys it
  may use: `as-falcon`, `as-actualize`, `as-vianteye`, `as-trex`).
- `relay-limit.js` (CN-117, Nov 29, 2026; loaded before `relay.js`): GitHub's hourly limit. Every MISMO app shares the
  relay's one GitHub account and its 5,000 calls an hour. A rate-limit answer (429, `RATE_LIMITED`, or "rate limit
  exceeded") pauses all relay reads for 5 minutes or until the reset time given; a save that hits it is kept, a quiet line
  says it will save shortly, and it is sent once the pause is over (never lost). The portal re-reads nothing from the
  relay on a timer: it reads when a firm opens it or opens a screen (the 15-minute version check reads the page itself
  from GitHub Pages, not the relay, and skips hidden tabs).
- `portal.css`: the portal's look.
- `/assets/back.js` (shared, owned by Forms and shared pages; loaded in `<head>`, never copied here): the browser's Back
  button goes to the last menu page and closes an open engagement first (CN-033). The engagement panel registers itself
  with `MismoBack.layer`. The click-through checks it against the live copy (`MISMO_BACK` points it at a local file).
- `tests/`: the automatic checks (below). `tests/fixtures/engagements.json` is a made-up firm with made-up companies.
- `CHANGELOG.md`: one line for each change people would notice. Add one with every change.

## How this is updated

Edit the files here (on GitHub, or upload a changed file) and commit to `main`. **Checks and Publish** runs the checks
below and publishes the change only when every one passes (Pages' source is GitHub Actions since 22 Nov 2026; do not
switch it back to "Deploy from a branch"). Allow several minutes before the change is live. Before uploading, compare the live copy with the one you started from so newer work is never
overwritten, and check afterward that the live file matches what you uploaded.

Every change runs **Checks and Publish** (`.github/workflows/checks.yml`):

1. `tests/check-scripts.js`: every script parses, and no function is defined twice in the same scope.
2. `tests/check-public.py`: nothing private in the page (addresses, invoice numbers, dollar figures, GitHub keys), the page safety list (Content-Security-Policy, CN-227: present before any script, no wildcard for code or data),
   the relay settings are intact and point only at the assessor keys, and the test fixture is made up.
3. `tests/click-through.js`: opens the portal as an assessor and as an administrator (View As), at desktop width in
   light mode and phone width in dark mode, and clicks every menu item, every engagement and every tab. Any script
   error, "NaN" on screen or a page wider than the screen fails the run. Saves are refused, so nothing is written.
   It also presses Save in both kinds of View As: the portal's own must send no save request at all, and the site's
   must show the relay's 403 `VIEW_ONLY` in plain words.

4. `tests/rate-limit.js`: a forced 429 on a save keeps the change, pauses reads, shows the quiet line, and saves it
   after the pause.

No test assumes today's date (CN-275): `tests/clock.js` takes `TEST_NOW` (for example
`TEST_NOW=2026-12-31T16:00:00Z node tests/click-through.js`), starts every test page's clock there and gives the test
the same moment for its sample dates. Run the browser tests at a month-end and at Dec 31 after changing them.

To run them yourself: `npm install acorn acorn-walk playwright`, `npx playwright install chromium`, then the three
commands above. A red run means the change was not published: fix it and commit again.

## Connections

Listed in the MISMO Connections Map (rows owned by "CMS & Assessor Portal"): engagements out to the firms, steps back
to the CMS, the documents flow, availability for the booking pages, and Service Orders reading each firm's finished
reviews for its invoices. If a connection changes, update the map and the CMS Help page (Connections) in the same change.

Questions: certifications@mismo.org.

## Accessibility and page errors (CN-311, Dec 6, 2026)

- `tests/click-through.js` scans every screen it opens (each person, menu item, engagement and panel tab, light and
  dark) with axe-core (WCAG 2.1 A and AA: labels, names, contrast, keyboard use) and fails on any problem it finds.
  The Checks workflow installs `axe-core` with the other checking tools.
- A script error on an assessor's own screen is saved, at most once a day per error and 5 a page load, to the firm's
  `notify/assessment/page-errors.json` (message, where, view, first, last, count; no names, addresses taken out, kept
  30 days). Nothing is saved in either View As or for someone with View only, and nothing is shown. cms-data's
  `assessor-inbox.js` copies it to `data/assessor-page-errors.json`, and the morning health check lists the last two
  working days' errors in `data/health-report.json` for the Failure Watcher.
