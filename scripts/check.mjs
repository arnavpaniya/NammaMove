import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 940 },
    hasTouch: true,
  });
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
  assert.equal(await p.locator(".vehicle img").count(), 0);
  for (const key of ["auto", "cab", "green", "purple", "yellow", "pink"]) {
    assert.equal(await p.locator(`.vehicle.${key} svg`).count(), 4);
  }
  assert.doesNotMatch(
    await p.locator("body").innerText(),
    /demo mode|simulation|illustrative paths/i,
  );
  assert.equal(await p.locator(".vehicle.bus").count(), 46);
  assert.equal(await p.locator(".mapHead,.theme,.dark").count(), 0);
  const checkFull = async () => {
    const { width, height } = p.viewportSize();
    assert.deepEqual(await p.locator(".leaflet-container").boundingBox(), {
      x: 0,
      y: 0,
      width,
      height,
    });
  };
  await checkFull();
  assert.equal(await p.locator(".details").count(), 0);
  async function checkRoute(count) {
    await p.locator(".activeRoute").waitFor();
    assert.equal(await p.locator(".vehicle").count(), 1);
    assert.equal(
      await p.locator(".leaflet-overlay-pane path").count(),
      count + 1,
    );
    assert.equal(await p.locator(".routeStops li").count(), count);
    assert.equal(await p.locator(".routeStop").count(), count);
  }
  await p.locator('.vehicle[title="PURPLE-103"]').click();
  await p.getByLabel("Close vehicle details").waitFor();
  await checkFull();
  await checkRoute(37);
  await p.waitForTimeout(1300);
  await p.screenshot({ path: "/tmp/nm-selected.png" });
  await p.getByLabel("Close vehicle details").click();
  assert.equal(await p.locator(".vehicle").count(), 70);
  assert.equal(await p.locator(".details").count(), 0);
  await p.getByLabel("NammaMove overview").click();
  const card = p.locator(".card.metro");
  const style = () =>
    card.evaluate((el) => [
      getComputedStyle(el).background,
      getComputedStyle(el).height,
      getComputedStyle(el).transform,
    ]);
  const before = await style();
  await card.hover();
  await p.waitForTimeout(250);
  assert.deepEqual(await style(), before);
  await p.locator(".card.bus").click();
  await p.getByRole("button", { name: "BMSIT", exact: true }).click();
  assert.equal(await p.locator(".vehicle.bus").count(), 10);
  await p.getByLabel("BMTC route").selectOption("b-b3Uvs7TN");
  assert.equal(await p.locator(".details").count(), 0);
  await p.locator(".vehicle.bus").first().click();
  await checkRoute(28);
  assert.equal(await p.locator(".routeStops li").count(), 28);
  await p.locator(".routeStops li").first().getByRole("button").click();
  await p.locator(".details h3").filter({ hasText: "BMSIT" }).waitFor();
  assert.equal(await p.locator(".arrival").count(), 10);
  await p.locator(".arrival").filter({ hasText: "500-D" }).first().click();
  await checkRoute(51);

  await p.locator(".card.metro").click();
  assert.equal(await p.locator(".details").count(), 0);
  assert.equal(await p.locator(".vehicle").count(), 16);
  for (const name of ["Green", "Yellow", "Pink", "Purple"]) {
    await p.getByRole("button", { name, exact: true }).click();
    assert.equal(await p.locator(".details").count(), 0);
    assert.equal(await p.locator(".vehicle").count(), 4);
    if (name === "Green") {
      await p.waitForTimeout(1100);
      await p.screenshot({ path: "/tmp/namma-green.png" });
    }
  }
  await p.locator('.vehicle[title="PURPLE-103"]').click();
  await p.getByText("PURPLE-103", { exact: true }).waitFor();
  await p.locator(".routeStops button").filter({ hasText: "Majestic" }).click();
  assert.equal(await p.locator(".arrival").count(), 8);
  assert.match(await p.locator(".arrivalBoard").innerText(), /\d\d:\d\d/);
  await p.screenshot({ path: "/tmp/namma-arrivals.png" });
  await p.locator(".arrival").filter({ hasText: "Green Line" }).first().click();
  await checkRoute(32);
  await p.locator(".trip").click();
  await p.getByText("Compare emissions").click();
  await p.getByText("How we estimate impact").waitFor();
  await p.getByText("Traffic", { exact: true }).first().click();
  await p.locator(".sub select").selectOption("Heavy");
  await p.getByText(/85% longer/).waitFor();
  assert.equal(await p.getByText("Settings", { exact: true }).count(), 0);
  await p.reload();
  await p.locator(".vehicle").first().waitFor();
  assert.equal(await p.locator(".vehicle").count(), 70);
  await p.getByLabel("Search").fill("BMSIT");
  await p
    .locator(".results button")
    .filter({ hasText: /^BMSIT College Campus Yelahanka ·/ })
    .first()
    .click();
  await p.getByText("Stop details").waitFor();
  await p.getByLabel("NammaMove overview").click();

  await p.locator(".card.metro").click();
  await p.getByText("Live map", { exact: true }).click();
  for (const width of [1024, 768, 390, 320]) {
    await p.setViewportSize({ width, height: 844 });
    await p.waitForTimeout(350);
    await checkFull();
    console.log(width, await p.evaluate(() => document.body.scrollWidth));
    if (width === 390)
      await p.screenshot({ path: "/tmp/move-mobile.png", fullPage: true });
    assert.equal(await p.evaluate(() => document.body.scrollWidth), width);
  }
  await p.getByLabel("Transport mode").selectOption("bus");
  await p.getByRole("button", { name: "BMSIT", exact: true }).click();
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 320);
  await p.getByLabel("BMTC route").selectOption("b-vW5FwOBO");
  assert.equal(await p.evaluate(() => document.body.scrollWidth), 320);
  await p.screenshot({ path: "/tmp/bmsit-mobile.png", fullPage: true });
  await p.locator(".vehicle.bus").first().tap();
  await p.getByLabel("Close vehicle details").waitFor();
  await checkFull();
  await checkRoute(51);
  await p.waitForTimeout(1100);
  await p.screenshot({ path: "/tmp/nm-selected-phone.png" });
  await p.locator(".terminalStop").first().tap();
  await p.locator(".arrival").first().waitFor();
  assert.equal(await p.locator(".arrival").count(), 10);
  await p.screenshot({ path: "/tmp/namma-arrivals-mobile.png" });
  await p.getByLabel("Close stop").tap();
  assert.equal(await p.locator(".details").count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
