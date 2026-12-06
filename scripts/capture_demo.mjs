/**
 * Automated Headless Chromium Visual QA, 5 HD Screenshots (4 Desktop 1440x900 + 1 Mobile 390x844)
 * & Full Interactive Walkthrough Video Recorder for LongTail Observatory.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const URL = process.env.PREVIEW_URL || "http://127.0.0.1:4173/solana-longtail-observatory/";
const SHOT_DIR = path.resolve("docs/screenshots");
const VID_DIR = path.resolve("tmp/demo_video");
fs.mkdirSync(SHOT_DIR, { recursive: true });
fs.mkdirSync(VID_DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: VID_DIR, size: { width: 1440, height: 900 } },
  });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => consoleErrors.push(String(err)));

  console.log("[QA] Opening", URL);
  await page.goto(URL, { waitUntil: "networkidle", timeout: 45_000 });
  await page.waitForTimeout(5500);

  // Chapter I: Zipf Power-Law Atlas
  await page.screenshot({ path: path.join(SHOT_DIR, "01-zipf-atlas.png"), fullPage: false });
  console.log("[QA] Captured 01-zipf-atlas.png");

  // Chapter II: Liquidity-Velocity Frontier
  await page.getByRole("button", { name: /II\. Liquidity-Velocity/i }).click();
  await page.waitForTimeout(2600);
  await page.screenshot({ path: path.join(SHOT_DIR, "02-liquidity-frontier.png"), fullPage: false });
  console.log("[QA] Captured 02-liquidity-frontier.png");

  // Chapter III: Cross-DEX Microstructure
  await page.getByRole("button", { name: /III\. Cross-DEX/i }).click();
  await page.waitForTimeout(2800);
  await page.screenshot({ path: path.join(SHOT_DIR, "03-dex-microstructure.png"), fullPage: false });
  console.log("[QA] Captured 03-dex-microstructure.png");

  // Chapter IV: Correlation & SOL Beta
  await page.getByRole("button", { name: /IV\. Correlation/i }).click();
  await page.waitForTimeout(2800);
  await page.screenshot({ path: path.join(SHOT_DIR, "04-correlation-beta.png"), fullPage: false });
  console.log("[QA] Captured 04-correlation-beta.png");

  const video = page.video();
  await context.close();
  if (video) {
    const rawPath = await video.path();
    const outPath = path.join(VID_DIR, "longtail_observatory_demo.webm");
    fs.copyFileSync(rawPath, outPath);
    console.log(`[VIDEO] Saved ${outPath} (${fs.statSync(outPath).size} bytes)`);
  }

  // Mobile 390x844 QA
  const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobPage = await mobCtx.newPage();
  await mobPage.goto(URL, { waitUntil: "networkidle", timeout: 45_000 });
  await mobPage.waitForTimeout(4500);
  const overflowPx = await mobPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await mobPage.screenshot({ path: path.join(SHOT_DIR, "05-mobile-observatory.png"), fullPage: false });
  console.log(`[QA] Captured 05-mobile-observatory.png | mobile_overflow_px=${overflowPx}`);
  await mobCtx.close();

  await browser.close();
  console.log(`[QA] Console errors (${consoleErrors.length}):`, consoleErrors);
})();
