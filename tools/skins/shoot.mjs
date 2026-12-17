// node shoot.mjs <designs file, relative to this folder> <output png path>
// Uses the Playwright installed in the game's app/ folder (run npm ci there first).
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, "..", "..", "app", "package.json"));
const { chromium } = require("playwright");
const [file, output] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 800 } });
await page.goto(pathToFileURL(path.join(here, "preview.html")).href + "?file=" + encodeURIComponent(file));
await page.waitForFunction(() => document.title === "ready");
await page.screenshot({ path: output, fullPage: true });
await browser.close();
console.log("wrote", output);
