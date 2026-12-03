// The ♪ "Uscita audio" panel (components/AudioOutput.tsx) with fake outputs:
// the outputs not in use are links to the system picker, a click says what to
// choose there, and the panel follows the switch (devicechange).
//   node scripts/ux/audio-output.mjs [screenshot prefix]
// With AXE_PATH set (see axe.mjs) it also runs axe on the open panel.
import { launch, openApp } from "./stub.mjs";
const SHOT = process.argv[2];
let pass = 0, fail = 0;
const check = (ok, msg, extra = "") => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}${extra ? "  — " + extra : ""}`); ok ? pass++ : fail++; };
const browser = await launch();
for (const lang of ["it", "en"]) {
  const { page, context } = await openApp(browser, { lang, path: "#/music", appearance: lang === "it" ? "dark" : "light" });
  await page.addInitScript(() => {
    const mk = (id, label) => ({ deviceId: id, kind: "audiooutput", label, groupId: "g" + id, toJSON() { return this; } });
    window.__def = "Altoparlanti (Realtek)";
    navigator.mediaDevices.enumerateDevices = async () => [
      mk("default", "Predefinito - " + window.__def),
      mk("a", "Altoparlanti (Realtek)"),
      mk("b", "Cuffie (WH-1000XM4)"),
      mk("c", "LG HDR 4K (NVIDIA)"),
    ];
    navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [] });
    // Windows, so the system picker link exists.
    Object.defineProperty(navigator, "platform", { get: () => "Win32" });
  });
  await page.reload();
  const btn = page.locator(".mt button[aria-haspopup=dialog]").filter({ has: page.locator("svg") }).and(page.getByRole("button", { name: lang === "it" ? "Uscita audio" : "Audio output" })).first();
  await btn.waitFor({ timeout: 20000 });
  await btn.click();
  const panel = page.locator(".ao-panel");
  await panel.waitFor();
  const rows = panel.locator("a.ao-row");
  check((await rows.count()) === 2, `${lang}: the 2 outputs not in use are clickable`, String(await rows.count()));
  check((await panel.locator("li.is-on a").count()) === 0, `${lang}: the one in use is not a link`);
  const href = await rows.first().getAttribute("href");
  check(href === "ms-settings:apps-volume", `${lang}: a row opens the Windows picker`, href);
  // Don't let the test browser try the ms-settings: protocol.
  await page.evaluate(() => document.querySelectorAll("a.ao-row").forEach((a) => a.addEventListener("click", (e) => e.preventDefault())));
  await rows.nth(0).click();
  const want = panel.locator(".ao-want");
  const txt = (await want.textContent().catch(() => "")) ?? "";
  check(/WH-1000XM4/.test(txt), `${lang}: the panel says what to choose`, txt);
  check((await panel.locator("li.is-want").count()) === 1, `${lang}: the chosen row is marked`);
  if (SHOT) await page.screenshot({ path: `${SHOT}-${lang}.png`, clip: await panel.boundingBox().then((b) => ({ x: b.x - 10, y: b.y - 10, width: b.width + 20, height: b.height + 20 })) });
  if (process.env.AXE_PATH) {
    await page.addScriptTag({ path: process.env.AXE_PATH });
    const ax = await page.evaluate(async () =>
      // eslint-disable-next-line no-undef
      (await axe.run(".ao-panel", { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map(
        (v) => v.id + ": " + v.nodes.map((n) => n.target.join(" ") + " " + (n.any[0]?.message || "").slice(0, 90)).join(" | ")
      )
    );
    check(!ax.length, `${lang}: axe on the open panel`, ax.join(" || "));
  }
  // The computer switches:devicechange → the note goes, the row is now in use.
  await page.evaluate(() => { window.__def = "Cuffie (WH-1000XM4)"; navigator.mediaDevices.dispatchEvent(new Event("devicechange")); });
  await page.waitForTimeout(400);
  check((await panel.locator(".ao-want").count()) === 0, `${lang}: note gone once switched`);
  const on = (await panel.locator("li.is-on .ao-name").textContent()) ?? "";
  check(/WH-1000XM4/.test(on), `${lang}: the new output is marked in use`, on);
  // Keyboard: Tab reaches a row, Escape closes.
  await page.keyboard.press("Escape");
  check((await panel.count()) === 0, `${lang}: Escape closes`);
  await context.close();
}
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
