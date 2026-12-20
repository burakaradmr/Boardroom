// A separate, temporary Brave profile. Never attach to a user's existing browser.
const { chromium } = require("playwright-core");
const { randomUUID } = require("node:crypto");
const { existsSync } = require("node:fs");
const { join } = require("node:path");
const width = 1280,
  height = 720;
const sessions = new Map();

function address(input) {
  const url = new URL(input);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    /^(localhost|127\.|0\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[)/i.test(
      url.hostname,
    )
  )
    throw Error("Herkese açık bir HTTPS bağlantısı gir.");
  return url.href;
}

async function close(s) {
  sessions.delete(s.id);
  clearTimeout(s.timer);
  await s.browser.close().catch(() => {});
}

function renew(s) {
  clearTimeout(s.timer);
  s.timer = setTimeout(() => close(s), 10 * 60 * 1000);
  s.timer.unref();
}

function bravePath() {
  const executablePath = [
    process.env.ProgramFiles,
    process.env.LOCALAPPDATA,
    process.env["ProgramFiles(x86)"],
  ]
    .filter(Boolean)
    .map((base) =>
      join(base, "BraveSoftware/Brave-Browser/Application/brave.exe"),
    )
    .find(existsSync);
  if (!executablePath) throw Error("Brave kurulumu bulunamadı.");
  return executablePath;
}

// Open a normal user-controlled window. The automation session stays isolated.
async function youtube(input) {
  const url = new URL(address(input));
  if (
    ![
      "youtube.com",
      "www.youtube.com",
      "m.youtube.com",
      "music.youtube.com",
      "youtu.be",
    ].includes(url.hostname) ||
    url.port
  )
    throw Error("YouTube bağlantısı gerekli.");
  const child = require("node:child_process").spawn(
    bravePath(),
    ["--new-window", url.href],
    {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    },
  );
  await require("node:events").once(child, "spawn");
  child.unref();
  return { opened: true };
}

async function open() {
  if (sessions.size >= 3) throw Error("Diğer Brave pencerelerini kapat.");
  const executablePath = bravePath();
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    chromiumSandbox: true,
    ignoreDefaultArgs: ["--mute-audio"],
    args: ["--no-default-browser-check"],
  });
  try {
    const page = await browser.newPage({
      viewport: { width, height },
      acceptDownloads: false,
      locale: "tr-TR",
    });
    const s = {
      id: randomUUID(),
      browser,
      page,
      serial: 0,
      input: Promise.resolve(),
    };
    page.setDefaultTimeout(16000);
    page.on("popup", async (p) => {
      const target = p.url();
      await p.close().catch(() => {});
      try {
        await page.goto(address(target), { waitUntil: "commit" });
      } catch {}
    });
    await page.route("**/*", (r) => {
      if (r.request().isNavigationRequest()) {
        try {
          address(r.request().url());
        } catch {
          return r.abort();
        }
      }
      return r.continue();
    });
    const stream = await page.context().newCDPSession(page);
    stream.on("Page.screencastFrame", ({ data, sessionId }) => {
      s.image = data;
      s.serial++;
      stream.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    });
    await stream.send("Page.startScreencast", {
      format: "jpeg",
      quality: 82,
      maxWidth: width,
      maxHeight: height,
      everyNthFrame: 1,
    });
    sessions.set(s.id, s);
    renew(s);
    return { id: s.id };
  } catch (e) {
    await browser.close();
    throw e;
  }
}

async function input(page, events) {
  for (const e of events) {
    if (e.type === "key") {
      if (typeof e.key !== "string") continue;
      if (e.key.length === 1) await page.keyboard.insertText(e.key);
      else if (
        /^(Enter|Backspace|Tab|ArrowLeft|ArrowRight|ArrowDown|ArrowUp|Home|End|Delete|PageUp|PageDown|Escape)$/.test(
          e.key,
        )
      )
        await page.keyboard.press(e.key);
      continue;
    }
    if (![e.x, e.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 1))
      continue;
    await page.mouse.move(e.x * (width - 1), e.y * (height - 1));
    if (e.type === "down") await page.mouse.down();
    if (e.type === "up") await page.mouse.up();
    if (e.type === "wheel" && Number.isFinite(e.delta))
      await page.mouse.wheel(0, -e.delta);
  }
}

module.exports = async (d) => {
  if (d.op === "youtube") return youtube(d.url);
  if (d.op === "open") return open();
  const s = sessions.get(d.id);
  if (!s) throw Error("Brave oturumu kapandı. Yeniden bağlan.");
  renew(s);
  const { page } = s;
  if (d.op === "close") {
    await close(s);
    return { ok: true };
  }
  if (d.op === "frame")
    return {
      url: page.url(),
      serial: s.serial,
      image: d.serial === s.serial ? undefined : s.image,
    };
  if (d.op === "input" && Array.isArray(d.events) && d.events.length <= 64) {
    s.input = s.input.catch(() => {}).then(() => input(page, d.events));
    await s.input;
  } else if (d.op === "navigate")
    await page.goto(address(d.url), { waitUntil: "commit" });
  else if (d.op === "back") await page.goBack({ waitUntil: "commit" });
  else if (d.op === "forward") await page.goForward({ waitUntil: "commit" });
  else if (d.op === "reload") await page.reload({ waitUntil: "commit" });
  else throw Error("Geçersiz Brave işlemi.");
  return { ok: true };
};
