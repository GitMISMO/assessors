# Assessor Portal: Change Log

One line for each change people would notice, newest first. Add a line here with every change to the portal.

## December 2026

- **Dec 17:** Help shows only the firm's own programs: AI Governance (each step from application to the badge), Product (interview, artifacts, result, remediation, Mark License) and eMortgage (RON, eClosing, eVault: the demonstration process, scheduling and the questionnaire). Product steps say interview rather than demonstration.
- **Dec 17:** AI Governance looks the way it does in MISMO's own view: the Overview has Engagements by Certification (Pending Portal Access, In the Portal, Waiting on Documents or Payment), each row says how long it has been at its step and when the company was last followed up, and a record shows The Company Portal with See Their Work So Far (read only until the company sends it) and Open the Review. After the review the assessor offers interview times and presses Send; the company picks one from a link, and the assessor sends the calendar invitation. After the interview she records Approved or Follow-Up Needed, which goes to MISMO's VP; his approval sends the Mark License Agreement, and the badge once it is signed. A company still completing its portal is Coming to You, not With You. Fees and invoices are not shown.
- **Dec 17:** A fourth assessor firm, TReX (Tidgewell Results eXperience), has its own portal for AI Governance: its people sign in with the `as-trex` key, and MISMO can open it from View As.
- **Dec 6:** Easier to read: grey and amber text is darker in the light theme, grey text lighter in the dark theme, the View As bar's labels and the file-type badges have more contrast, and the two wide Help tables can be scrolled with the keyboard on a phone. The automatic checks now scan every screen for accessibility problems and fail if they find one.
- **Dec 6:** A script error on an assessor's screen is now noted in the firm's own records (once a day per error, with no name) and reaches the CMS's morning health check, so the Failure Watcher sees it. Nothing changes on screen; nothing is noted in View As.
- **Dec 6:** The portal now has a page safety list (Content-Security-Policy): the browser only runs code from MISMO's own site and only sends data to MISMO's relay and the documents flow, so an injected script can't run or send records anywhere else. Nothing looks or works differently (CN-227).

## November 2026

- **Nov 30:** Background problems now show on System Health instead of pop-ups. The portal had none to move: its System Health page was already for MISMO administrators only. The line shown while a save waits for GitHub's hourly limit now just says your change will save in a few minutes, without naming GitHub (CN-120).
- **Nov 29:** Saves wait out GitHub's hourly limit instead of failing: a step, finding, upload record or weekly time is kept, a quiet line says it will save shortly, and it saves by itself once GitHub is ready (CN-117).
- **Nov 28:** View As is read-only for certain. The View As on the MISMO sign-in works here too (the person's own screen, with a Viewing As bar and Stop Viewing; MISMO's relay refuses every save). The portal's own View As of a firm sends no save at all. A save refused as view-only now says so in plain words (CN-096).
- **Nov 26:** The masthead matches the Certification Management System's exactly (68px navy bar, the same logo box, a thin divider and the page name in light blue), so the MISMO logo sits in the same spot as in every other tool. The older December hat code is gone; the shared hat replaces it (CN-053).
- **Nov 25:** The browser's Back button works: it goes to the last page you were on in the menu and closes an open engagement first; it never undoes a change (CN-033).
- **Nov 25:** Browser tab icon now matches mismo.org (the shared MISMO icon, on every page).
- **Nov 22:** Changes go live only after every check passes ("Checks and Publish"); a change that fails a check is not published.
- **Nov 22:** Waiting on the company's evidence counts as With You (the firm follows up for it). Once only the Mark License Agreement is left, the engagement leaves the board.
- **Nov 22:** Version stamp at the foot of Help (fingerprint and publish time); the page offers a reload when a newer copy is published. System Health page for MISMO administrators: the relay, each firm's engagements from the CMS, steps not yet picked up, latest uploads and weekly times, and script problems.
- **Nov 21:** Automatic checks on every change (scripts parse, nothing private in the page, a click-through with a made-up firm). Guide and change log added.
- **Nov 21:** Documents open in a tab only as a PDF or a plain picture, typed from their own file extension; anything else downloads.
- **Nov 16:** The remediation step is called "All Findings Remediated", with a pointer to it on Overview and Documents.
- **Nov 16:** Uploads are recorded where assessors can save (they were reaching SharePoint but not showing in the list).
- **Nov 10:** Large files, such as demonstration recordings, upload in parts straight to the library (up to 15 GB).
- **Nov 9:** Put on Hold and Ready to Resume on each engagement.
- **Nov 6:** File names with apostrophes no longer break document links.
- **Nov 5:** Saving your weekly times merges with the newest copy instead of overwriting it.
- **Nov 1:** Stress test fixes: phone layout for next moves, schedule and help; a refused save says so in plain words.
- **Nov 1:** Earlier Certifications: every cycle, initial first, each one opens.
- **Nov 1:** Certification Script tab: read the script on screen, section by section, with the company's answers and a search. The Excel copy is still offered.

## October 2026

- **Oct 31:** Documents open inside the portal through the documents flow, so assessors no longer need the Teams channel.
- **Oct 31:** Each engagement shows its earlier MACTS documents beside the library files, organized by cycle.
- **Oct 31:** MISMO administrators land on View As instead of a firm list.
- **Oct 31:** Redesign: Overview, Engagements and Your Schedule tabs; the certification journey; documents by renewal with upload; View As.
- **Oct 31:** Each engagement lists its company's certification documents. Closed certifications leave Coming to You.
- **Oct 27:** Add a Progress Note on any engagement, without changing its stage; MISMO sees it.
- **Oct 26:** Download the Certification Script. To Do lists In Your Queue and Waiting on Someone Else.
- **Oct 26:** View-only accounts see everything and record nothing.
- **Oct 25:** Record each step (Update This Engagement), set your own availability, and sign in with an assessor key.
- **Oct 25:** Questions go to certifications@mismo.org, not to a person.
