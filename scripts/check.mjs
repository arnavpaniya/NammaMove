import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 940 } });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e);
    errors.push(e.message);
  });
  await p.goto("http://localhost:3000");
  await p.waitForSelector(".leaflet-tile-loaded", { timeout: 15000 });
  await p.waitForTimeout(3500);
  console.log((await p.locator("body").innerText()).slice(0, 650));
  await p.screenshot({ path: "/tmp/move.png" });
  await p.locator(".controls .primary").click();
  await p.getByText("Metro", { exact: true }).click();
  await p.getByText("Purple Line", { exact: true }).waitFor();
  await p.getByText("Reset", { exact: true }).click();
  await p.locator(".vehicle").nth(2).click();
  await p.getByText("METRO-103", { exact: true }).waitFor();
  await p.locator(".trip").click();
  await p.getByText("Compare emissions").click();
  await p.getByText("How we estimate impact").waitFor();
  await p.getByText("Traffic", { exact: true }).first().click();
  await p.locator(".sub select").selectOption("Heavy");
  await p.getByText(/85% longer/).waitFor();
  await p.getByText("Settings", { exact: true }).click();
  await p.locator(".sub select").first().selectOption("2");
  await p.getByLabel("Toggle theme").click();
  await p.reload();
  await p.locator(".app.dark").waitFor();
  assert.equal(await p.locator(".vehicle").count(), 8);
  await p.getByLabel("Toggle theme").click();
  await p.getByText("Reset", { exact: true }).click();
  await p.getByLabel("Search").fill("Cubbon");
  await p.locator(".results button").first().click();
  await p.getByText("Stop details").waitFor();
  await p.getByText("Overview", { exact: true }).click();
  await p.getByText("Reset", { exact: true }).click();
  for (const width of [1024, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForTimeout(350);
    console.log(width, await p.evaluate(() => document.body.scrollWidth));
    if (width === 390)
      await p.screenshot({ path: "/tmp/move-mobile.png", fullPage: true });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
