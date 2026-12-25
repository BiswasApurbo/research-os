/**
 * End-to-end playtest against a production build, on desktop and phone sizes.
 *   npm run build && npx playwright-core install chromium-headless-shell && npm run playtest
 * Set SHOTS=<folder> to save a screenshot of every page.
 */
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, type BrowserContext, type Page } from "playwright-core";

const PORT = 3123;
/** Set BASE_URL to test a deployed copy instead of starting a local server. */
const URL = process.env.BASE_URL ?? `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS;
const failures: string[] = [];
let passed = 0;

const ok = (cond: unknown, what: string) => {
  if (cond) passed++;
  else failures.push(what);
};

const server = process.env.BASE_URL ? null : spawn("npx", ["next", "start", "-p", String(PORT)], { stdio: "ignore", detached: true });
for (let i = 0; ; i++) {
  if (await fetch(URL).then((r) => r.ok, () => false)) break;
  if (i > 60) throw new Error("The server did not start. Run npm run build first.");
  await new Promise((r) => setTimeout(r, 250));
}
const browser = await chromium.launch();

async function scenario(name: string, fn: (p: Page, ctx: BrowserContext) => Promise<void>, phone = false) {
  const ctx = await browser.newContext({ baseURL: URL, viewport: phone ? { width: 375, height: 812 } : { width: 1280, height: 900 }, hasTouch: phone, acceptDownloads: true });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => failures.push(`${name}: page error: ${e.message.slice(0, 300)}`));
  page.on("console", (m) => m.type() === "error" && failures.push(`${name}: console: ${m.text().slice(0, 300)}`));
  try {
    await fn(page, ctx);
  } catch (e) {
    failures.push(`${name}: ${(e as Error).message.split("\n").slice(0, 4).join(" | ")}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/FAIL-${name.replace(/\W+/g, "-")}.png` }).catch(() => {});
  }
  await ctx.close();
}

const h1 = (p: Page, name: string | RegExp) => p.getByRole("heading", { level: 1, name }).waitFor();
const btn = (p: Page, name: string | RegExp) => p.getByRole("button", { name, exact: typeof name === "string" });
const state = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem("research-os:state")!).data);
const field = (p: Page, name: string) => p.getByRole("dialog").getByLabel(name).first();

const ROUTES = [
  "/", "/guide", "/projects", "/manuscripts", "/manuscripts/demo-m-leaf", "/verifier", "/verifier?example=inconsistent", "/verifier?example=multiclass", "/verifier?example=table",
  "/verifier?example=roc", "/verifier?example=scores", "/verifier?open=demo-v-bad", "/experiments", "/experiments/demo-e-pump-1",
  "/experiments/compare?ids=demo-e-leaf-1,demo-e-leaf-2,demo-e-pump-1", "/reviews", "/reviews/demo-r-leaf", "/citations", "/figures", "/figures#demo-f-1", "/deadlines", "/settings",
  "/manuscripts/none", "/experiments/none", "/reviews/none", "/verifier?open=none", "/experiments/compare",
];

async function sweep(page: Page, routes: string[], tag: string) {
  for (const r of routes) {
    await page.goto(r);
    await page.locator("main h1, main .border-dashed").first().waitFor();
    const text = await page.locator("body").innerText();
    ok(!/\bNaN\b|\bundefined\b(?! \()|Invalid date|\[object|Infinity/.test(text.replaceAll(/which is undefined/g, "")), `${tag} ${r}: broken value on page`);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 0, `${tag} ${r}: page scrolls sideways by ${over}px`);
    const unnamed = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("main button, main a, main input, main select, main textarea")]
        .filter((e) => e.offsetParent && !e.textContent?.trim() && !e.getAttribute("aria-label") && !(e as HTMLInputElement).labels?.length)
        .map((e) => e.outerHTML.slice(0, 100)));
    ok(unnamed.length === 0, `${tag} ${r}: controls without a name: ${unnamed.join(" ")}`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${tag}${r.replace(/\W+/g, "_")}.png`, fullPage: true });
  }
}
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const half = Math.ceil(ROUTES.length / 2);

await Promise.all([
  scenario("desktop pages 1", (p) => sweep(p, ROUTES.slice(0, half), "desktop")),
  scenario("desktop pages 2", (p) => sweep(p, ROUTES.slice(half), "desktop")),
  scenario("phone pages 1", (p) => sweep(p, ROUTES.slice(0, half), "phone"), true),
  scenario("phone pages 2", (p) => sweep(p, ROUTES.slice(half), "phone"), true),

  scenario("manuscript life cycle", async (p) => {
    await p.goto("/manuscripts?new=1");
    await field(p, "Title").fill("Playtest paper");
    await btn(p, "Add manuscript").last().click();
    await h1(p, "Playtest paper");
    await btn(p, "Mark as submitted").click();
    await btn(p, "Mark as under review").waitFor();
    await btn(p, "Add claim").click();
    await field(p, "Claim").fill("Accuracy is 0.93");
    await field(p, "Number as printed").fill("0.93");
    await field(p, "Evidence").selectOption({ label: "Experiment: Leaf compact model, Accuracy" });
    await btn(p, "Add claim").last().click();
    await p.getByText("Does not match source").waitFor();
    for (const [v, text] of [["v1", "alpha\nbeta"], ["v2", "alpha\ngamma"]]) {
      await btn(p, "Add draft").click();
      await field(p, "Version name").fill(v);
      await field(p, "Text snapshot").fill(text);
      await btn(p, "Add draft").last().click();
    }
    await p.getByText("1 line added, 1 removed.").waitFor();
    await btn(p, "Add deadline").click();
    await field(p, "What is due").fill("Send it");
    await field(p, "Date and time").fill("2031-05-01T12:00");
    await btn(p, "Add deadline").last().click();
    await p.reload();
    await p.getByText("Send it").first().waitFor();
    const m = (await state(p)).manuscripts.find((x: { title: string }) => x.title === "Playtest paper");
    ok(m.status === "submitted" && m.versions.length === 2 && m.claims.length === 1 && m.deadlines.length === 1, "manuscript survives reload");
    await btn(p, "Edit details").click();
    await field(p, "Title").fill("Changed");
    await p.keyboard.press("Escape");
    await p.getByText("You have unsaved changes.").waitFor();
    await btn(p, "Discard changes").click();
    await btn(p, "Delete").first().click();
    await h1(p, "Manuscripts");
    await btn(p, "Undo").click();
    await p.getByRole("link", { name: "Playtest paper" }).waitFor();
    passed++;
  }),

  scenario("verifier", async (p) => {
    await p.goto("/verifier");
    await p.getByRole("textbox", { name: "Confusion matrix" }).fill("50 10\n5 35");
    await p.getByLabel(/^Reported values/).fill("Accuracy: 0.85\nPrecision: 0.90");
    await p.getByText("1 value does not reconcile").first().waitFor();
    ok((await p.locator("main").innerText()).includes("0.777778"), "precision 35/45 shown");
    const [md] = await Promise.all([p.waitForEvent("download"), btn(p, "Markdown report").click()]);
    ok(readFileSync(await md.path(), "utf8").includes("35 / 45 = 0.777778"), "markdown report has the arithmetic");
    const [pdf] = await Promise.all([p.waitForEvent("download"), btn(p, "PDF report").click()]);
    const bytes = readFileSync(await pdf.path());
    ok(bytes.subarray(0, 5).toString() === "%PDF-" && bytes.length > 3000, "pdf report is a pdf");
    await btn(p, "Save verification").click();
    await field(p, "Name").fill("My check");
    await btn(p, "Save").click();
    await p.waitForURL(/open=/);
    await p.reload();
    await p.getByRole("heading", { name: "My check" }).waitFor();
    ok((await p.getByRole("textbox", { name: "Confusion matrix" }).inputValue()) === "50 10\n5 35", "saved input reopens");
    await btn(p, "Metrics table").click();
    await btn(p, "Confusion matrix").click();
    ok((await p.getByRole("textbox", { name: "Confusion matrix" }).inputValue()) === "50 10\n5 35", "switching input type keeps text");
    await p.getByRole("textbox", { name: "Confusion matrix" }).fill("0.5 0.5\n1 2");
    await p.getByText(/normalised matrix/).waitFor();
  }),

  scenario("experiments", async (p) => {
    await p.goto("/experiments?new=1");
    await field(p, "Name").fill("Run X");
    await field(p, "Metrics").fill("Accuracy = 92%");
    await btn(p, "Log experiment").last().click();
    await p.getByText(/as a fraction/).waitFor();
    await field(p, "Metrics").fill("Accuracy = 0.95\nLoss = 0.1");
    await btn(p, "Log experiment").last().click();
    await h1(p, "Run X");
    await p.getByRole("group", { name: "Seed fixed" }).getByText("Yes").click();
    await p.getByText("10%").first().waitFor();
    await p.getByText(/no seed is recorded/).waitFor();
    await p.goto("/experiments");
    await p.getByLabel("Compare Leaf compact model").check();
    await p.getByLabel("Compare Run X").check();
    await btn(p, "Compare 2 runs").click();
    await h1(p, "Compare runs");
    const t = await p.locator("main").innerText();
    ok(t.includes("+0.03 (+3.26%) better"), "accuracy delta 0.95 - 0.92");
    ok(t.includes("−0.114 (−53.27%) better"), "lower loss counts as better");
  }),

  scenario("reviews", async (p) => {
    await p.goto("/reviews?new=1");
    await field(p, "Name").fill("Round one");
    await btn(p, "Add review round").last().click();
    await h1(p, "Round one");
    await btn(p, "Paste reviews").first().click();
    await p.getByLabel("Review text").fill("Reviewer 1\n1. Alpha\n2. Beta\nReviewer 2\n1. Gamma");
    await btn(p, "Add 3 comments").click();
    await btn(p, /Respond to comment 1/).first().click();
    await field(p, "Response").fill("Agreed, 100%.");
    await btn(p, "Save").click();
    await btn(p, "Mark done").click();
    await p.getByText("1 of 3 comments resolved").waitFor();
    await btn(p, "Export letter").click();
    await p.getByText("2 comments have no response", { exact: false }).waitFor();
    await btn(p, "LaTeX").click();
    const [f] = await Promise.all([p.waitForEvent("download"), btn(p, "Download .tex").click()]);
    ok(readFileSync(await f.path(), "utf8").includes("Agreed, 100\\%."), "latex letter escapes text");
  }),

  scenario("citations", async (p) => {
    await p.goto("/citations");
    await h1(p, /Citations|Citation library/);
    await btn(p, /^Import/).first().click();
    await p.getByRole("dialog").locator("textarea").first().fill("@article{fict2021, title={Fictional {BERT} test}, author={Doe, Jane}, year=2021, doi={10.0000/fict}}\n@article{broken, title={x\n@misc{fict2022, title={Second fictional}, year={2022}}");
    await p.getByRole("dialog").getByRole("button", { name: /^(Import|Add|Preview|Read|Check)/ }).last().click();
    const again = p.getByRole("dialog").getByRole("button", { name: /^(Import|Add) \d/ });
    if (await again.isVisible().catch(() => false)) await again.click();
    await p.getByText("Fictional BERT test").first().waitFor();
    ok((await state(p)).citations.some((c: { key: string }) => c.key === "fict2022"), "entry after a malformed one is imported");
    await p.goto("/citations#demo-c-3");
    await p.getByText("Pretend signals from pretend pumps", { exact: false }).first().waitFor();
    ok((await p.locator("main").innerText()).includes("booktitle"), "hash opens the record");
  }),

  scenario("figures", async (p) => {
    await p.goto("/figures?new=1");
    await p.getByLabel(/^(Name|Figure name)/).first().fill("Plot A");
    const png = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    await p.locator("input[type=file]").first().setInputFiles({ name: "plot.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await p.locator("main img, dialog img").first().waitFor();
    await p.getByRole("button", { name: /^(Save|Add figure)/ }).last().click();
    await p.waitForFunction(() => JSON.parse(localStorage.getItem("research-os:state")!).data.figures.some((f: { name: string; imageId: string | null }) => f.name === "Plot A" && f.imageId));
    const id = (await state(p)).figures.find((f: { name: string }) => f.name === "Plot A").id;
    await p.goto("/");
    await h1(p, "Dashboard");
    await p.goto(`/figures#${id}`);
    await p.locator("main img").first().waitFor();
    ok((await p.locator("main").innerText()).includes("\\begin{figure}"), "latex preview shown");
  }),

  scenario("deadlines", async (p) => {
    await p.goto("/deadlines?new=1");
    await field(p, "Venue").fill("Playtest Conf");
    await field(p, "Date and time").fill("2031-03-01T23:59");
    await p.getByRole("dialog").getByLabel(/timezone/i).selectOption("AoE");
    await p.getByRole("dialog").locator("button[type=submit]").click();
    await p.getByRole("heading", { name: "Playtest Conf" }).waitFor();
    ok((await p.getByRole("article", { name: "Playtest Conf" }).innerText()).includes("Not verified"), "fee and indexing start unverified");
    const [f] = await Promise.all([p.waitForEvent("download"), btn(p, "Add Playtest Conf to calendar").click()]);
    ok(readFileSync(await f.path(), "utf8").includes("20310302T115900Z"), "calendar uses the AoE instant");
  }),

  scenario("import, export and backups", async (p) => {
    await p.goto("/settings");
    await h1(p, "Settings");
    const before = await state(p);
    const [f] = await Promise.all([p.waitForEvent("download"), btn(p, "Export all data").click()]);
    const json = readFileSync(await f.path(), "utf8");
    const pick = (text: string) => p.locator("input[type=file]").setInputFiles({ name: "in.json", mimeType: "application/json", buffer: Buffer.from(text) });
    await pick(json.replace('"revision"', '"nonsense"'));
    await p.getByText("Nothing was imported. The file has problems:").waitFor();
    await pick("not json");
    await p.getByText(/not valid JSON/).waitFor();
    ok(JSON.stringify(await state(p)) === JSON.stringify(before), "bad imports change nothing");
    await btn(p, "Remove demo data").click();
    await p.getByText("Demo data removed.").waitFor();
    ok((await state(p)).manuscripts.length === 0, "demo removed");
    await pick(json);
    await btn(p, "Add records").click();
    await p.getByText("Before importing in.json").waitFor();
    ok(JSON.stringify((await state(p)).manuscripts) === JSON.stringify(before.manuscripts), "import restores the export");
    await btn(p, /^Restore backup/).first().click();
    await p.getByText(/Backup restored/).waitFor();
    ok((await state(p)).manuscripts.length === 0, "backup restores the earlier state");
    await btn(p, "Load demo data").click();
    await p.getByLabel("Experiments").uncheck();
    await p.goto("/");
    await h1(p, "Dashboard");
    ok((await p.getByRole("link", { name: "Experiments", exact: true }).count()) === 0, "a module that is off leaves the menu");
    await p.goto("/settings");
    await btn(p, "Erase everything").click();
    await p.getByLabel("Type “erase” to confirm").fill("erase");
    await btn(p, "Erase everything").last().click();
    await p.getByText("Everything was erased.", { exact: false }).waitFor();
    for (const r of ["/", "/projects", "/manuscripts", "/experiments", "/reviews", "/citations", "/figures", "/deadlines", "/verifier"]) {
      await p.goto(r);
      await p.locator("main h1").waitFor();
      ok(!/NaN|undefined/.test(await p.locator("main").innerText()), `${r} is clean when empty`);
    }
    ok((await state(p)).projects.length === 0, "demo data does not come back after a reload");
  }),

  scenario("keyboard", async (p) => {
    await p.goto("/");
    await h1(p, "Dashboard");
    await p.keyboard.press("Tab");
    ok((await p.evaluate(() => document.activeElement?.textContent)) === "Skip to content", "skip link comes first");
    await p.keyboard.press("g");
    await p.keyboard.press("m");
    await h1(p, "Manuscripts");
    await p.keyboard.press("/");
    ok(await p.evaluate(() => document.activeElement?.hasAttribute("data-page-search")), "slash focuses page search");
    await p.keyboard.type("n g");
    ok((await p.getByRole("dialog").count()) === 0, "shortcuts stay quiet while typing");
    await p.keyboard.press("Tab");
    await p.keyboard.press("n");
    await p.getByRole("dialog", { name: "Add manuscript" }).waitFor();
    await p.keyboard.press("Escape");
    await p.getByRole("dialog", { name: "Add manuscript" }).waitFor({ state: "detached" });
    await p.keyboard.press("ControlOrMeta+k");
    await p.keyboard.type("pretend signals");
    await p.getByRole("option").first().waitFor();
    await p.keyboard.press("Enter");
    await p.waitForURL(/citations#demo-c-3/);
    await p.keyboard.press("ControlOrMeta+k");
    await p.keyboard.type("placeholder study");
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await p.waitForURL(/citations#demo-c-[12]/);
    await p.keyboard.press("?");
    await p.getByRole("dialog", { name: "Keyboard shortcuts" }).waitFor();
    passed++;
  }),

  scenario("phone menu and search", async (p) => {
    await p.goto("/");
    await btn(p, "Menu").click();
    await p.getByRole("dialog").getByRole("link", { name: "Deadline radar" }).click();
    await h1(p, /Deadline radar/);
    ok((await p.getByRole("dialog").count()) === 0, "menu closes after choosing a page");
    await btn(p, "Search").first().click();
    await p.getByRole("combobox").fill("leaf");
    await p.getByRole("option").first().click();
    await p.waitForURL(/manuscripts|experiments|projects/);
  }, true),
]);

await browser.close();
if (server) process.kill(-server.pid!);
console.log(`${passed} checks passed, ${failures.length} failed`);
for (const f of failures) console.log(`- ${f}`);
process.exit(failures.length ? 1 : 0);
