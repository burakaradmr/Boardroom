const { chromium } = require("playwright-core");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const assert = require("node:assert/strict");
(async () => {
  const server = spawn(process.execPath, ["server/server.cjs", "--preview"], {
    windowsHide: true,
    env: { ...process.env, BOARDROOM_PREVIEW_PORT: "47343" },
  });
  let browser;
  try {
    await Promise.race([
      once(server.stdout, "data"),
      once(server, "exit").then(() => {
        throw Error("Preview unavailable");
      }),
    ]);
    browser = await chromium.launch({
      channel:"msedge",
      headless: true,
      args: ["--enable-unsafe-swiftshader"],
    });
    const page = await browser.newPage({
      viewport: { width: 1380, height: 820 },
    });
    const errors = [];
    page.on("pageerror", (e) => {
      console.log(e.stack);
      errors.push(e.message);
    });
    page.on("console", (m) => {
      if (
        ["warning", "error"].includes(m.type()) &&
        !m.text().includes("ReadPixels")
      )
        console.log(m.text().slice(0, 160));
    });
    if (!process.env.TEST_LIVE_ORCA)
      await page.route("**/api/orca", (r) =>
        r.fulfill({
          json: {
            id: "mock",
            image: require("fs")
              .readFileSync("public/orca-icon.png")
              .toString("base64"),
          },
        }),
      );
    for (const op of ["weather", "room-asr", "status"])
      await page.route("**/api/" + op, (r) =>
        r.fulfill({ json: { offline: true } }),
      );
    const launches = [];
    let backgroundOpens = 0,
      frames = 0;
    await page.route("**/api/brave", (r) => {
      const d = r.request().postDataJSON();
      if (d.op === "frame") frames++;
      if (d.op === "open") backgroundOpens++;
      if (d.op !== "youtube") return r.continue();
      launches.push(d.url);
      return r.fulfill({ json: { opened: true } });
    });
    await page.addInitScript(() => {
      navigator.mediaDevices.getDisplayMedia = async () => {
        const c = document.createElement("canvas");
        c.width = 640;
        const stream = c.captureStream(12);
        stream.getVideoTracks()[0].getSettings = () => ({
          displaySurface: "window",
        });
        setInterval(() => c.getContext("2d").fillRect(0, 0, 20, 20), 100);
        return stream;
      };
    });
    await page.goto("http://127.0.0.1:47343/?macbook=1", {
      waitUntil: "domcontentloaded",
    });
    await page.waitForFunction(
      () => document.body.classList.contains("loaded"),
      null,
      { timeout: 100000 },
    );
    const f = page.frameLocator("#macDesktop");
    const tab = (name) =>
      f
        .locator(".desktop-tab")
        .filter({ hasText: name })
        .evaluate((b) => b.click());
    await tab("Fold");
    await f.locator(".fold-tabs [role=tab]").first().waitFor();
    console.log("fold loaded");
    await page.waitForTimeout(2200);
    await page.screenshot({ path: "work/new-fold.png" });
    await f
      .getByRole("tab", { name: "files.rs", exact: true })
      .evaluate((b) => b.click());
    assert((await f.locator(".fold-code textarea").inputValue()).length > 100);
    await page.keyboard.press("F8");
    assert.equal(await f.locator("[aria-label=Orca][role=dialog]").count(), 0);
    await tab("Orca");
    await f.locator('[aria-label="Orca penceresi"]').waitFor();
    await f.locator("[aria-label=Orca] .cast-button:enabled").waitFor();
    if (process.env.TEST_LIVE_ORCA)
      assert(
        await f
          .locator('[aria-label="Orca penceresi"]')
          .evaluate((c) => c.width > 300),
      );
    await tab("Brave");
    const brave = f.locator("[role=dialog][aria-label=Brave]");
    await brave.getByText("YouTube PC’deki Brave’de açık").waitFor();
    await tab("Fold");
    await tab("Brave");
    await brave.getByText("YouTube PC’deki Brave’de açık").waitFor();
    assert.deepEqual(launches, ["https://www.youtube.com/"]);
    assert.equal(backgroundOpens, 0);
    assert.equal(
      await brave.getByText(/Pencere bağla|ayrı oturumda|hesabımla aç/).count(),
      0,
    );
    await brave.locator(".cast-button").click();
    await page.waitForFunction(() =>
      document.querySelector("#macDesktop").isCasting("brave"),
    );
    await brave.getByText("Yayını durdur").click();
    assert(
      await page.evaluate(
        () => !document.querySelector("#macDesktop").isCasting("brave"),
      ),
    );
    const address = brave.getByLabel("Brave adresi");
    await address.fill("https://example.org/");
    await brave.getByRole("button", { name: "Git", exact: true }).click();
    await brave
      .getByText("YouTube PC’deki Brave’de açık")
      .waitFor({ state: "hidden" });
    await brave.locator(".cast-button:enabled").waitFor();
    await f.getByText("Masaya dön · Esc").evaluate((b) => b.click());
    const before = frames;
    await page.waitForTimeout(51000);
    assert(frames >= before + 2);
    await page.keyboard.press("l");
    await brave.locator(".cast-button:enabled").waitFor();
    await brave.locator(".cast-button").evaluate((b) => b.click());
    await page.waitForFunction(() =>
      document.querySelector("#macDesktop").isCasting("brave"),
    );
    await page.waitForTimeout(4500);
    if (!process.env.TEST_LIVE_ORCA)
      await page.screenshot({ path: "work/new-brave.png" });
    assert(
      await brave.locator("canvas:visible").evaluate((c) => c.width >= 1000),
    );
    await f.getByText("Masaya dön · Esc").evaluate((b) => b.click());
    await page.waitForFunction(
      () =>
        document.querySelector("#macDesktop").isCasting("brave") &&
        !document.body.classList.contains("reading"),
    );
    await page.keyboard.press("5");
    await page.waitForTimeout(2200);
    if (!process.env.TEST_LIVE_ORCA)
      await page.screenshot({ path: "work/new-board.png" });
    assert.deepEqual(errors, []);
    console.log(
      "Fold, Orca, Brave and board OK",
      process.env.TEST_LIVE_ORCA ? "live Orca" : "mock Orca",
    );
  } finally {
    await browser?.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
