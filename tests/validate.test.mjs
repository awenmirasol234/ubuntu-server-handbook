import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

const REQUIRED_FILES = [
  "index.html",
  "handbook.md",
  "server.js",
  "css/styles.css",
  "assets/cebutech-ginatilan.webp",
  "assets/icons/lucide.svg",
  "js/handbook-data.js",
  "js/docs-config.js",
  "js/docs-service.js",
  "js/render.js",
  "js/search.js",
  "js/app.js",
];

const DISALLOWED_CDN_HOSTS = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "cdn.jsdelivr.net",
  "unpkg.com",
  "cdnjs.cloudflare.com",
];

test("required handbook files exist and legacy markdown parser is removed", () => {
  for (const rel of REQUIRED_FILES) {
    assert.ok(fs.existsSync(path.join(rootDir, rel)), `Missing required file: ${rel}`);
  }
  assert.ok(!fs.existsSync(path.join(rootDir, "js/markdown.js")), "js/markdown.js should be removed");
});

test("index.html local assets and Lucide sprite symbols resolve", () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, "index.html"), "utf-8");
  const spriteSvg = fs.readFileSync(path.join(rootDir, "assets/icons/lucide.svg"), "utf-8");
  const dataJs = fs.readFileSync(path.join(rootDir, "js/handbook-data.js"), "utf-8");

  const spriteIds = new Set();
  for (const match of spriteSvg.matchAll(/<symbol\s+id="([^"]+)"/g)) {
    spriteIds.add(match[1]);
  }

  for (const match of indexHtml.matchAll(/(?:href|src)="([^"]+)"/g)) {
    const value = match[1];
    if (!value || value.startsWith("http://") || value.startsWith("https://") || value.startsWith("data:") || value.startsWith("#")) {
      continue;
    }
    const [filePart, frag] = value.split("#");
    const cleanRel = filePart.replace(/^\.\//, "");
    assert.ok(fs.existsSync(path.join(rootDir, cleanRel)), `Missing local asset: ${value}`);
    if (filePart.endsWith("lucide.svg") && frag) {
      assert.ok(spriteIds.has(frag), `Missing Lucide symbol in index.html: ${frag}`);
    }
  }

  for (const match of dataJs.matchAll(/icon:\s*"([^"]+)"/g)) {
    assert.ok(spriteIds.has(match[1]), `Missing Lucide symbol in handbook-data.js: ${match[1]}`);
  }
});

test("CSS braces are balanced, dark theme tokens exist, and no external CDN hosts are referenced", () => {
  const css = fs.readFileSync(path.join(rootDir, "css/styles.css"), "utf-8");
  const openCount = (css.match(/\{/g) || []).length;
  const closeCount = (css.match(/\}/g) || []).length;
  assert.equal(openCount, closeCount, "Unbalanced CSS braces in css/styles.css");
  assert.ok(css.includes('[data-theme="dark"]'), "Dark theme token block is missing");

  const sourceFiles = [
    "index.html",
    "css/styles.css",
    "js/handbook-data.js",
    "js/docs-config.js",
    "js/docs-service.js",
    "js/render.js",
    "js/search.js",
    "js/app.js",
  ];

  for (const rel of sourceFiles) {
    const content = fs.readFileSync(path.join(rootDir, rel), "utf-8");
    for (const host of DISALLOWED_CDN_HOSTS) {
      assert.ok(!content.includes(host), `External CDN dependency '${host}' found in ${rel}`);
    }
  }
});
