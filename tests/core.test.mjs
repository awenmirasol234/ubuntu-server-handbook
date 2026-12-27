import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { HANDBOOK_DATA } from "../js/handbook-data.js";
import { buildStructuredDocument, resolveAnchor } from "../js/docs-service.js";
import { escapeHtml, highlightCode, renderTopic, applyCommandVariables } from "../js/render.js";
import { buildSearchIndex, searchHandbook } from "../js/search.js";
import { createStaticServer, resolveSafePath } from "../server.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const handbookRaw = fs.readFileSync(path.join(rootDir, "handbook.md"), "utf-8");

test("HANDBOOK_DATA preserves all 9 topics and key operational facts from handbook.md", () => {
  assert.equal(HANDBOOK_DATA.topics.length, 9);
  assert.equal(HANDBOOK_DATA.serverInfo.hostIp, "192.168.3.32");

  const doc = buildStructuredDocument(HANDBOOK_DATA);
  const allRenderedText = doc.sections
    .map((s) => s.html.replace(/<[^>]+>/g, ""))
    .join("\n");

  for (const requiredFact of [
    "192.168.3.32",
    "sudo adduser appname",
    "cloudflared",
    "/home/admin/webhook-deployment-listener/README.md",
    "docker compose up -d",
    "sudo passwd username",
  ]) {
    assert.ok(handbookRaw.includes(requiredFact), `handbook.md contains ${requiredFact}`);
    assert.ok(allRenderedText.includes(requiredFact), `rendered handbook contains ${requiredFact}`);
  }
});

test("buildStructuredDocument resolves both semantic block IDs and legacy anchors", () => {
  const doc = buildStructuredDocument(HANDBOOK_DATA);

  const semantic = resolveAnchor([doc], "backup-before-changes");
  assert.equal(semantic?.sectionId, "infrastructure-and-standards");
  assert.equal(semantic?.headingId, "backup-before-changes");

  const legacy38 = resolveAnchor([doc], "38-backup-before-changes");
  assert.equal(legacy38?.sectionId, "infrastructure-and-standards");

  const legacy39 = resolveAnchor([doc], "39-administrative-and-docker-command-safety");
  assert.equal(legacy39?.sectionId, "infrastructure-and-standards");
});

test("renderTopic and highlightCode escape raw HTML against XSS", () => {
  const maliciousTopic = {
    id: "xss-test",
    number: "99",
    title: "<script>alert(1)</script>",
    summary: '<img src=x onerror="alert(1)">',
    blocks: [
      {
        kind: "command",
        id: "cmd",
        title: "Unsafe",
        lang: "bash",
        code: 'echo "<img src=x onerror=alert(1)>"',
      },
    ],
  };

  const html = renderTopic(maliciousTopic, "handbook");
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("<img "));
  assert.match(html, /&lt;script&gt;/);

  const codeHtml = highlightCode("sudo docker compose up -d\n# comment", "bash");
  assert.ok(!codeHtml.includes('class="tok-<span'));
  assert.match(codeHtml, /class="tok-keyword">sudo<\/span>/);
  assert.match(codeHtml, /class="tok-flag">-d<\/span>/);
  assert.match(codeHtml, /class="tok-comment"># comment<\/span>/);
  assert.equal(escapeHtml('a&"b'), "a&amp;&quot;b");
});

test("applyCommandVariables substitutes placeholders and preserves defaults when blank", () => {
  assert.equal(
    applyCommandVariables("ssh username@192.168.3.32", { username: "alduane" }),
    "ssh alduane@192.168.3.32"
  );
  assert.equal(
    applyCommandVariables("sudo adduser appname\nsudo usermod -aG docker appname", { appname: "portal" }),
    "sudo adduser portal\nsudo usermod -aG docker portal"
  );
  assert.equal(
    applyCommandVariables("sudo passwd username", { username: "   " }),
    "sudo passwd username"
  );

  const serverAccess = HANDBOOK_DATA.topics.find((t) => t.id === "server-access");
  const rendered = renderTopic(serverAccess, "handbook", "./assets/icons/lucide.svg", {
    username: "<script>",
  });
  assert.ok(!rendered.includes("<script>"));
  assert.match(rendered, /&lt;script&gt;@192\.168\.3\.32/);
});

test("searchHandbook finds commands, IPs, protected services, and topics", () => {
  const doc = buildStructuredDocument(HANDBOOK_DATA);
  const index = buildSearchIndex([doc]);

  const ipResults = searchHandbook(index, "192.168.3.32");
  assert.ok(ipResults.length > 0);
  assert.equal(ipResults[0].sectionId, "server-access");
  assert.equal(ipResults[0].isCommandMatch, true);

  const protectedResults = searchHandbook(index, "cloudflared");
  assert.ok(protectedResults.length > 0);
  assert.equal(protectedResults[0].headingId, "protected-services");

  const passwdResults = searchHandbook(index, "passwd");
  assert.ok(passwdResults.length > 0);
  assert.equal(passwdResults[0].headingId, "change-user-password");

  assert.deepEqual(searchHandbook(index, "   "), []);
});

test("static server serves handbook files and blocks path traversal", async () => {
  assert.equal(resolveSafePath("/../../etc/passwd", rootDir), null);

  const server = createStaticServer(rootDir);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));

  try {
    const { port } = server.address();
    const base = `http://127.0.0.1:${port}`;

    const indexRes = await fetch(`${base}/`);
    assert.equal(indexRes.status, 200);
    assert.match(indexRes.headers.get("content-type") || "", /text\/html/);

    const jsRes = await fetch(`${base}/js/app.js`);
    assert.equal(jsRes.status, 200);
    assert.match(jsRes.headers.get("content-type") || "", /text\/javascript/);

    const missingRes = await fetch(`${base}/does-not-exist.txt`);
    assert.equal(missingRes.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
