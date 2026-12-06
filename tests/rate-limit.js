/* GitHub's hourly limit (CN-117, Nov 29, 2026): a forced 429 keeps the save and sends it afterwards.
   relay-limit.js and relay.js from this repository, in a bare page; the relay is stood in for, nothing is written.
   The first save is answered 429 RATE_LIMITED (reset in 3 seconds). It must not fail, the quiet line must show, a read
   during the pause must not reach the relay, and the same change must be sent and saved once the pause is over. */
const { chromium } = require("playwright");
const CLOCK = require("./clock.js");
const fs = require("fs"), path = require("path");
const ROOT = path.join(__dirname, "..");

(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  await CLOCK.set(page);
  let failures = 0; const problem = m => { failures++; console.log("PROBLEM  " + m); };
  const calls = { get: 0, commit: 0, saved: null };
  let limitedOnce = false;
  page.on("pageerror", e => problem("script error: " + e.message));
  await page.addInitScript(() => { sessionStorage.setItem("resources:service-orders:session", JSON.stringify({ token: "t", email: "test@mismo.org", access: { "as-test": "write" }, expiresAt: new Date(Date.now() + 36e5).toISOString() })); localStorage.removeItem("mismo:relay-paused-until"); });
  await page.route("**/*", async route => {
    const u = new URL(route.request().url()), m = route.request().method();
    if (u.hostname === "resources.mismo.org") {
      if (u.pathname === "/assessors/rl.html") return route.fulfill({ contentType: "text/html", body:
        '<!doctype html><html><body><script>window.RELAY={"base":"https://rgvdi67cg27o5kcmiytcqbqnrm0hmztx.lambda-url.us-east-1.on.aws","projects":["as-test"]};</script>' +
        '<script src="relay-limit.js"></script><script src="relay.js"></script></body></html>' });
      const f = path.join(ROOT, u.pathname.replace(/^\/assessors\//, ""));
      if (fs.existsSync(f)) return route.fulfill({ contentType: "application/javascript", body: fs.readFileSync(f) });
      return route.fulfill({ status: 404, body: "" });
    }
    if (/lambda-url\.[\w-]+\.on\.aws$/.test(u.hostname)) {
      if (m === "GET") { calls.get++; return route.fulfill({ contentType: "application/json", body: JSON.stringify({ sha: "b1", size: 2, content: Buffer.from('{"moves":[]}').toString("base64") }) }); }
      const body = JSON.parse(route.request().postData() || "{}");
      if (body.parentSha === "0000000000000000000000000000000000000000") return route.fulfill({ status: 409, contentType: "application/json", body: '{"error":"CONFLICT","head":"c1"}' });
      calls.commit++;
      if (!limitedOnce) { limitedOnce = true; return route.fulfill({ status: 429, contentType: "application/json", body: '{"error":"RATE_LIMITED","message":"API rate limit exceeded","retryAfter":3}' }); }
      calls.saved = body.files && body.files[0] && body.files[0].content;
      return route.fulfill({ contentType: "application/json", body: '{"commit":"c2"}' });
    }
    return route.abort();
  });
  await page.goto("https://resources.mismo.org/assessors/rl.html");
  await page.evaluate(() => {
    window.__state = "pending";
    MISMO_RELAY.update("as-test", "notify/assessment/moves.json", d => { d.moves.push({ step: "test" }); return d; }, "test", { moves: [] })
      .then(() => { window.__state = "saved"; }, e => { window.__state = "failed: " + e.message; });
  });
  await page.waitForTimeout(1200);
  let st = await page.evaluate(() => ({ s: window.__state, paused: MISMO_RELAY_LIMIT.paused(), note: (document.getElementById("relay-limit-note") || {}).textContent || "" }));
  if (st.s !== "pending") problem("during the pause the save should be waiting, but it is " + st.s);
  if (!st.paused) problem("a 429 did not pause relay reads");
  if (!/will save in a few minutes/.test(st.note)) problem("no quiet line while the save waits");
  if (/GitHub|relay|flow|job/i.test(st.note)) problem("the quiet line names something in the background (CN-120): " + st.note);
  const before = calls.get;
  const readDuring = await page.evaluate(() => MISMO_RELAY.read("as-test", "x.json").then(() => "read", e => e.status));
  if (calls.get !== before) problem("a read during the pause reached the relay");
  if (readDuring !== 429) problem("a read during the pause should answer 429, not " + readDuring);
  /* polled with page.evaluate, not page.waitForFunction: waitForFunction compiles its test with eval, which the page
     safety list (Content-Security-Policy, CN-227) rightly refuses */
  for (const end = Date.now() + 15000; Date.now() < end && await page.evaluate(() => window.__state === "pending"); ) await page.waitForTimeout(250);
  st = await page.evaluate(() => ({ s: window.__state, note: !!document.getElementById("relay-limit-note") }));
  if (st.s !== "saved") problem("after the pause the save should have gone through, but it is " + st.s);
  if (calls.commit !== 2) problem("expected the save to be sent twice (limited, then saved), sent " + calls.commit);
  if (!calls.saved || !/"step": ?"test"/.test(calls.saved)) problem("the change that was saved is not the one that was kept");
  if (st.note) problem("the quiet line stayed after the save went through");
  await browser.close();
  console.log("Rate limit: " + (failures ? failures + " problem(s)." : "a forced 429 kept the change and saved it after the pause. 0 problem(s)."));
  process.exit(failures ? 1 : 0);
})();
