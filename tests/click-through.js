/* Click through the whole Assessor Portal as a stranger's browser would, and fail on any script error
   (21 Nov 2026). The page is served from this repository; the shared sign-in and MISMO's relay are stood in
   for. The firm's engagements are the MADE-UP fixture in tests/fixtures/engagements.json; every other read
   answers "not found" and every save is refused, so nothing here touches the real records or saves anything.

   Four people are tried: an assessor (one firm key), a MISMO administrator viewing as a firm (View As), a
   MISMO administrator on their own screen (View As chooser, Help, System Health), and an assessor seen through the
   site's own View As (the sign-in chip's; CN-096). In both View As the Save on Your Schedule is pressed: the
   portal's own View As must send no save at all, and the site's must show the relay's 403 VIEW_ONLY in plain words.
   At 1400px light and 390px dark: every menu item, every engagement and every tab in its panel.

   Each of those screens is also scanned for accessibility problems with axe-core (CN-311, Dec 6, 2026: WCAG 2.1 A
   and AA rules, among them labels, names, contrast and keyboard use); any one found fails the run.

   Run: node tests/click-through.js   (needs playwright and its Chromium, and axe-core) */
"use strict";
const { chromium } = require("playwright");
const CLOCK = require("./clock.js");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const FIXTURE = fs.readFileSync(path.join(__dirname, "fixtures", "engagements.json"));
const TYPES = { ".html": "text/html", ".js": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
/* preload off: it fetches stylesheets, which the page safety list rightly refuses */
const A11Y_RULES = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] }, preload: false };
/* Accessibility scan of what is on screen now: one line per rule broken, with up to three places it is broken. */
async function a11y(page) {
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE);
  const r = await page.evaluate(o => window.axe.run(document, o), A11Y_RULES);
  return r.violations.map(v => "accessibility: " + v.id + " (" + v.impact + ", " + v.nodes.length + "): " + v.help + " at " +
    v.nodes.slice(0, +(process.env.A11Y_SHOW || 3)).map(n => n.target.join(" ") + ((n.any[0] && n.any[0].data && n.any[0].data.contrastRatio) ? " " + n.any[0].data.contrastRatio + ":1 " + n.any[0].data.fgColor + " on " + n.any[0].data.bgColor : "")).join(" | "));
}
const PEOPLE = {
  assessor: { access: { "as-falcon": "write" }, name: "Test Assessor", email: "test@example.com" },
  admin: { platformAdmin: true, access: { "as-falcon": "admin", "as-actualize": "admin", "as-vianteye": "admin", "as-trex": "admin" }, name: "Test Administrator", email: "test@mismo.org" },
  /* a MISMO administrator on their own screen (View As chooser, Help, System Health), 22 Nov 2026 */
  home: { platformAdmin: true, access: { "as-falcon": "admin", "as-actualize": "admin", "as-vianteye": "admin", "as-trex": "admin" }, name: "Test Administrator", email: "test@mismo.org" },
  /* the site's own View As (CN-096, Nov 28, 2026): an administrator viewing an assessor from the sign-in chip. The
     session is in the shared sign-in's place (localStorage), as session.js leaves it; the relay answers VIEW_ONLY. */
  siteview: { shared: true, viewAs: { by: "test@mismo.org" }, access: { "as-falcon": "staff" }, name: "Test Assessor", email: "test@example.com" }
};

/* The shared Back-button helper (resources.mismo.org/assets/back.js, owned by Forms and shared pages) is tested as it
   is live, never copied here: MISMO_BACK can point at a local copy instead (for trying a change before it is published). */
let BACK = null;
async function backJs() {
  if (BACK !== null) return BACK;
  try {
    if (process.env.MISMO_BACK) BACK = fs.readFileSync(process.env.MISMO_BACK, "utf8");
    else { const r = await fetch("https://resources.mismo.org/assets/back.js"); BACK = r.ok ? await r.text() : ""; }
  } catch (e) { BACK = ""; }
  return BACK;
}

(async () => {
  const browser = await chromium.launch();
  let failures = 0, steps = 0, writes = 0;
  for (const who of Object.keys(PEOPLE)) for (const [width, scheme] of [[1400, "light"], [390, "dark"]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme });
    await CLOCK.set(ctx);
    const sess = Object.assign({ token: "t", expiresAt: new Date(CLOCK.now() + 36e5).toISOString() }, PEOPLE[who]);
    const shared = !!sess.shared; delete sess.shared;
    if (shared) await ctx.addInitScript(s => { try { if (!localStorage.getItem("resources:session")) localStorage.setItem("resources:session", s); } catch (e) {} }, JSON.stringify(sess));
    else await ctx.addInitScript(s => { try { sessionStorage.setItem("resources:service-orders:session", s); } catch (e) {} }, JSON.stringify(sess));
    let sent = 0;
    const peSaves = [];   /* page errors sent to the firm's notify/assessment/page-errors.json (CN-311) */
    const page = await ctx.newPage();
    const errs = [];
    page.on("pageerror", e => errs.push("script error: " + e.message));
    page.on("console", m => { if (m.type() === "error" && !/Failed to load resource|ERR_|net::/i.test(m.text())) errs.push("console: " + m.text()); });
    await page.route("**/*", async route => {
      const u = new URL(route.request().url());
      if (u.hostname === "resources.mismo.org") {
        if (u.pathname === "/assets/session.js") return route.fulfill({ contentType: "application/javascript", body: "window.ResourcesSession={token:()=>'t',requireAccess:()=>Promise.resolve(),mount:()=>{}};" });
        if (u.pathname === "/assets/back.js") return route.fulfill({ contentType: "application/javascript", body: await backJs() });
        if (u.pathname.startsWith("/assessors/")) {
          const f = path.join(ROOT, u.pathname.slice(11) || "index.html");
          if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
        }
        return route.fulfill({ status: 404, body: "" });
      }
      if (/lambda-url\.[\w-]+\.on\.aws$/.test(u.hostname)) {
        if (route.request().method() !== "GET" && /page-errors\.json/.test(route.request().postData() || "")) { peSaves.push(route.request().postData()); return route.fulfill({ status: 403, contentType: "application/json", body: '{"error":"VIEW_ONLY"}' }); }
        if (route.request().method() !== "GET") { writes++; sent++; return route.fulfill({ status: 403, contentType: "application/json", body: JSON.stringify(sess.viewAs ? { error: "VIEW_ONLY", viewAs: true } : { error: "VIEW_ONLY" }) }); }
        if (/^\/as-\w+\/file\/engagements\/\w+\.json$/.test(u.pathname) && !/-inbox\.json$/.test(u.pathname))
          return route.fulfill({ contentType: "application/json", body: JSON.stringify({ sha: "x", size: FIXTURE.length, content: FIXTURE.toString("base64") }) });
        return route.fulfill({ status: 404, contentType: "application/json", body: '{"error":"NOT_FOUND"}' });
      }
      if (/googleapis|gstatic/.test(u.hostname)) return route.fulfill({ status: 200, body: "" });
      return route.abort();
    });
    const tag = who + " " + width + "px " + scheme;
    const mark = async name => { steps++; (await a11y(page).catch(e => ["accessibility scan failed: " + e.message])).forEach(e => errs.push(e)); if (errs.length) { failures += errs.length; errs.splice(0).forEach(e => console.log("PROBLEM  " + tag + " @ " + name + ": " + e)); } };
    await page.goto("https://resources.mismo.org/assessors/" + (who === "admin" ? "?viewas=falcon" : ""));
    await page.waitForTimeout(2500);
    await mark("load");
    const navs = await page.$$eval('.hq nav button[data-hq]', b => b.filter(x => !x.hidden).map(x => x.getAttribute("data-hq")));
    if (!navs.length) { failures++; console.log("PROBLEM  " + tag + ": no menu drawn (the page did not sign in)"); }
    for (const n of navs) {
      await page.evaluate(n => { const b = document.querySelector('.hq nav button[data-hq="' + n + '"]'); if (b) b.click(); }, n);
      await page.waitForTimeout(350); await mark("menu " + n);
      const text = await page.evaluate(() => document.body.innerText);
      if (/\bNaN\b|undefined/.test(text)) { failures++; console.log("PROBLEM  " + tag + " @ menu " + n + ": the page shows NaN or undefined"); }
    }
    /* every engagement, every tab in its panel */
    await page.evaluate(() => { const b = document.querySelector('.hq nav button[data-hq="open"]'); if (b) b.click(); });
    await page.waitForTimeout(300);
    const rows = await page.$$eval("[data-open]", b => [...new Set(b.map(x => x.getAttribute("data-open")))]);
    for (const r of rows) {
      await page.evaluate(r => { const b = document.querySelector('[data-open="' + r + '"]'); if (b) b.click(); }, r);
      await page.waitForTimeout(300); await mark("engagement " + r);
      const tabs = await page.$$eval('[role="tab"][data-ptab]', b => b.map(x => x.getAttribute("data-ptab")));
      for (const t of tabs) {
        await page.evaluate(t => { const b = document.querySelector('[role="tab"][data-ptab="' + t + '"]'); if (b) b.click(); }, t);
        await page.waitForTimeout(150); await mark("engagement " + r + " tab " + t);
      }
      await page.keyboard.press("Escape");
      await page.evaluate(() => { const b = document.querySelector('.hq nav button[data-hq="open"]'); if (b) b.click(); });
      await page.waitForTimeout(150);
    }
    /* The browser's Back button (CN-033, Jonna, 25 Nov 2026), as an assessor at desktop width: two menu pages and Back
       returns to the first, Forward goes again; an engagement's panel and Back closes it and stays on the page; a panel
       closed with its X leaves no step behind. Real clicks: only what a person does makes a step. */
    if (who === "assessor" && width === 1400) {
      const problem = msg => { failures++; console.log("PROBLEM  " + tag + " @ Back button: " + msg); };
      const state = () => page.evaluate(() => ({
        tab: (document.querySelector(".hq nav button[data-hq][aria-current]") || {}).dataset?.hq || "",
        panel: !!document.querySelector("#as-scrim.on"), helper: !!window.MismoBack }));
      const go = async n => { await page.click('.hq nav button[data-hq="' + n + '"]'); await page.waitForTimeout(500); };
      const back = async () => { await page.evaluate(() => history.back()); await page.waitForTimeout(700); };
      const openEng = async () => { await go("open"); await page.click("[data-open]"); await page.waitForTimeout(500); };
      await go("home"); await page.waitForTimeout(600);
      let st = await state();
      const start = st.tab;
      if (!st.helper) problem("the shared Back helper (/assets/back.js) did not load");
      else {
        await go("open"); await go("sched");
        await back(); st = await state(); if (st.tab !== "open") problem("Back from Your Schedule should land on Engagements: " + JSON.stringify(st));
        await page.evaluate(() => history.forward()); await page.waitForTimeout(700);
        st = await state(); if (st.tab !== "sched") problem("Forward should go to Your Schedule again: " + JSON.stringify(st));
        await back(); await back(); st = await state(); if (st.tab !== start) problem("Back to " + start + ": " + JSON.stringify(st));
        await openEng(); st = await state();
        if (!st.panel) problem("an engagement did not open in its panel");
        await back(); st = await state(); if (st.panel || st.tab !== "open") problem("Back should close the panel and stay on Engagements: " + JSON.stringify(st));
        await back(); st = await state(); if (st.tab !== start) problem("Back after the panel should go to the page before Engagements: " + JSON.stringify(st));
        await openEng();
        await page.click("#as-shut"); await page.waitForTimeout(500);
        if ((await state()).panel) problem("the X did not close the panel");
        await back(); st = await state(); if (st.tab !== start) problem("after closing the panel with its X, Back should go straight to the page before: " + JSON.stringify(st));
      }
      await mark("Back button");
    }
    /* View As saves nothing (CN-096, Nov 28, 2026). The portal's own View As of a firm: pressing Save on Your Schedule,
       and a save asked of relay.js directly, are refused before any request leaves the page. The site's own View As:
       the save goes to the relay, which refuses it (403 VIEW_ONLY), and the page says so in plain words. */
    if (who === "admin" || who === "siteview") {
      const problem = msg => { failures++; console.log("PROBLEM  " + tag + " @ View As save: " + msg); };
      const banner = await page.evaluate(() => (document.querySelector(".vabar") || {}).innerText || "");
      if (!/Viewing As/i.test(banner)) problem("no View As bar on screen");
      await page.evaluate(() => { const b = document.querySelector('.hq nav button[data-hq="sched"]'); if (b) b.click(); });
      await page.waitForTimeout(400);
      const before = sent;
      const pressed = await page.evaluate(() => {
        document.querySelectorAll("[data-avfrom]").forEach(x => { x.value = "09:00"; });
        document.querySelectorAll("[data-avto]").forEach(x => { x.value = "10:00"; });
        const b = document.querySelector("[data-avsave]"); if (b) b.click(); return !!b; });
      if (!pressed) problem("no Save button on Your Schedule to try");
      await page.waitForTimeout(800);
      const said = await page.evaluate(() => (document.getElementById("av-say") || {}).textContent || "");
      if (who === "admin") {
        const direct = await page.evaluate(() => window.MISMO_RELAY.commit("as-falcon", [{ path: "notify/x.json", content: "{}" }], "test")
          .then(() => "saved", e => (e && e.readOnly ? "refused: " : "failed: ") + (e && e.message)));
        await page.waitForTimeout(300);
        if (sent !== before) problem((sent - before) + " save request(s) reached the relay; none should be sent");
        if (!/^refused: /.test(direct)) problem("relay.js did not refuse a direct save: " + direct);
        if (pressed && !/Nothing saves/.test(said)) problem("the page did not say nothing saves: " + JSON.stringify(said));
      } else {
        if (pressed && sent === before) problem("the save never reached the relay, so the relay's refusal was not tried");
        if (pressed && !/read-only, so nothing was saved/.test(said)) problem("VIEW_ONLY not shown in plain words: " + JSON.stringify(said));
      }
      await mark("View As save");
    }
    /* Page errors (CN-311, cms-errs): an error on an assessor's own screen is sent once to the firm's
       notify/assessment/page-errors.json, without the address in it; in either View As nothing is sent. */
    if (width === 1400) {
      await page.evaluate(() => { for (let i = 0; i < 2; i++) window.dispatchEvent(new ErrorEvent("error", { message: "Test failure for someone@example.com", filename: location.href, lineno: 1 })); });
      await page.waitForTimeout(3000);
      errs.length = 0;
      const want = who === "assessor" ? 1 : 0;
      if (peSaves.length !== want) { failures++; console.log("PROBLEM  " + tag + " @ page errors: expected " + want + " save(s) of the error, got " + peSaves.length); }
      if (peSaves.some(b => b.includes("example.com"))) { failures++; console.log("PROBLEM  " + tag + " @ page errors: an email address was sent with the error"); }
      steps++;
    }
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) { failures++; console.log("PROBLEM  " + tag + ": the page is wider than the screen"); }
    await ctx.close();
  }
  await browser.close();
  console.log(steps + " steps, " + failures + " problem(s)" + (writes ? ", " + writes + " save attempt(s) refused" : "") + ".");
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
