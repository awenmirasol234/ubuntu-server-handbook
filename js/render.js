const ALERT_ICONS = {
  note: "info",
  important: "info",
  warning: "triangle-alert",
  caution: "octagon-alert",
  tip: "lightbulb",
};

const LANGUAGE_LABELS = {
  bash: "bash",
  sh: "shell",
  powershell: "powershell",
  yaml: "yaml",
  json: "json",
  nginx: "nginx",
  text: "text",
};

const BASH_COMMANDS =
  "sudo|docker|systemctl|git|cd|mkdir|cp|mv|rm|ls|cat|grep|find|chmod|chown|adduser|usermod|passwd|apt|apt-get|ufw|nginx|ssh|scp|curl|wget|tar|df|du|free|top|htop|ps|journalctl|ping|ip|ss|echo|exit|python3|python";

const POWERSHELL_COMMANDS =
  "ping|ssh|scp|git|cd|ls|dir|mkdir|Copy-Item|Move-Item|Remove-Item|Get-ChildItem|Get-Content|Select-String|Invoke-WebRequest|Test-NetConnection";

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getTokenPattern(lang) {
  switch (lang) {
    case "bash":
    case "sh":
      return new RegExp(
        [
          "(?<comment>#[^\\n]*)",
          "(?<string>\"(?:\\\\.|[^\"\\\\])*\"|'(?:\\\\.|[^'\\\\])*')",
          "(?<variable>\\$\\{?[A-Za-z_][A-Za-z0-9_]*\\}?|~/(?=\\S|$))",
          "(?<flag>(?<=^|\\s)--?[A-Za-z0-9][A-Za-z0-9_-]*)",
          `(?<keyword>(?<=^|[\\s|;&(])(?:${BASH_COMMANDS})(?=$|[\\s|;&)]))`,
        ].join("|"),
        "gm"
      );
    case "powershell":
      return new RegExp(
        [
          "(?<comment>#[^\\n]*)",
          "(?<string>\"(?:`.|[^\"`])*\"|'[^']*')",
          "(?<variable>\\$[A-Za-z_][A-Za-z0-9_:]*)",
          "(?<flag>(?<=^|\\s)-[A-Za-z][A-Za-z0-9-]*)",
          `(?<keyword>(?<=^|[\\s|;&(])(?:${POWERSHELL_COMMANDS})(?=$|[\\s|;&)]))`,
        ].join("|"),
        "gim"
      );
    default:
      return null;
  }
}

export function highlightCode(code, rawLang = "text") {
  const lang = String(rawLang || "text").trim().toLowerCase();
  const pattern = getTokenPattern(lang);
  if (!pattern) return escapeHtml(code);

  let html = "";
  let lastIndex = 0;

  for (const match of code.matchAll(pattern)) {
    const start = match.index ?? 0;
    if (start > lastIndex) {
      html += escapeHtml(code.slice(lastIndex, start));
    }
    const groups = match.groups || {};
    const tokenType = Object.keys(groups).find((key) => groups[key] !== undefined);
    const tokenValue = match[0];

    if (tokenType) {
      html += `<span class="tok-${tokenType}">${escapeHtml(tokenValue)}</span>`;
    } else {
      html += escapeHtml(tokenValue);
    }

    lastIndex = start + tokenValue.length;
  }

  if (lastIndex < code.length) {
    html += escapeHtml(code.slice(lastIndex));
  }
  return html;
}

function renderHeading(id, title, level) {
  const safeId = escapeHtml(id);
  const safeTitle = escapeHtml(title);
  return `<h${level} id="${safeId}" class="doc-heading">${safeTitle}</h${level}>`;
}

export function applyCommandVariables(code, variables = {}) {
  let result = String(code || "");
  const username = String(variables.username || "").trim();
  const appname = String(variables.appname || "").trim();

  if (username) {
    result = result.replace(/\busername\b/g, username);
  }
  if (appname) {
    result = result.replace(/\bappname\b/g, appname);
  }
  return result;
}

export function renderCodeBlock(code, lang = "text", iconBasePath = "./assets/icons") {
  const normalizedLang = String(lang || "text").trim().toLowerCase();
  const label = LANGUAGE_LABELS[normalizedLang] || normalizedLang || "text";
  const isTerminal = ["bash", "sh", "powershell"].includes(normalizedLang);
  let terminalClass = "";
  if (isTerminal) {
    terminalClass = " code-block--terminal";
  }

  return [
    `<div class="code-block${terminalClass}" data-lang="${escapeHtml(normalizedLang)}">`,
    `  <div class="code-block__header">`,
    `    <span class="code-block__lang">${escapeHtml(label)}</span>`,
    `    <button type="button" class="code-copy-button" data-copy-code aria-label="Copy ${escapeHtml(label)} code">`,
    `      <svg class="icon icon--copy" aria-hidden="true" focusable="false"><use href="${iconBasePath}/copy.svg#icon"></use></svg>`,
    `      <svg class="icon icon--check" aria-hidden="true" focusable="false"><use href="${iconBasePath}/check.svg#icon"></use></svg>`,
    `      <span class="code-copy-button__label">Copy</span>`,
    `    </button>`,
    `  </div>`,
    `  <pre tabindex="0"><code class="language-${escapeHtml(normalizedLang)}">${highlightCode(code, normalizedLang)}</code></pre>`,
    `</div>`,
  ].join("\n");
}

function renderBlock(block, docId, iconBasePath, variables = {}) {
  let headingHtml = "";
  if (block.title) {
    headingHtml = renderHeading(block.id, block.title, 3);
  }
  let blockNoteHtml = "";
  if (block.note) {
    blockNoteHtml = `<p class="block-note">${escapeHtml(block.note)}</p>`;
  }

  switch (block.kind) {
    case "callout": {
      const variant = block.variant || "note";
      const icon = ALERT_ICONS[variant] || "info";
      let listHtml = "";
      if (block.items?.length) {
        listHtml = `<ul>${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`;
      }
      let pathHtml = "";
      if (block.path) {
        pathHtml = `<p class="callout__path">Reference: <code>${escapeHtml(block.path)}</code></p>`;
      }
      let noteHtml = "";
      if (block.note) {
        noteHtml = `<p>${escapeHtml(block.note)}</p>`;
      }
      let bodyTextHtml = "";
      if (block.text) {
        bodyTextHtml = `      <p>${escapeHtml(block.text)}</p>`;
      }
      return [
        `<section id="${escapeHtml(block.id)}" class="runbook-block doc-heading">`,
        `  <div class="callout callout--${escapeHtml(variant)}" role="note">`,
        `    <p class="callout__title"><svg class="icon" aria-hidden="true" focusable="false"><use href="${iconBasePath}/${icon}.svg#icon"></use></svg><span>${escapeHtml(block.title)}</span></p>`,
        `    <div class="callout__body">`,
        bodyTextHtml,
        listHtml,
        pathHtml,
        noteHtml,
        `    </div>`,
        `  </div>`,
        `</section>`,
      ].join("\n");
    }

    case "command": {
      const resolvedCode = applyCommandVariables(block.code, variables);
      return [
        `<section class="runbook-block" data-command-template="${escapeHtml(block.code)}" data-command-lang="${escapeHtml(block.lang || "text")}">`,
        headingHtml,
        blockNoteHtml,
        renderCodeBlock(resolvedCode, block.lang, iconBasePath),
        `</section>`,
      ].join("\n");
    }

    case "steps":
      return [
        `<section class="runbook-block">`,
        headingHtml,
        blockNoteHtml,
        `<ol class="runbook-steps">${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ol>`,
        `</section>`,
      ].join("\n");

    case "checklist":
      return [
        `<section class="runbook-block">`,
        headingHtml,
        `<ul class="runbook-checklist">${block.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`,
        blockNoteHtml,
        `</section>`,
      ].join("\n");

    case "related":
      return [
        `<section class="runbook-block">`,
        headingHtml,
        `<div class="related-links">${block.links
          .map(
            (link) =>
              `<a class="related-chip" href="#/${encodeURIComponent(docId)}/${encodeURIComponent(link.topicId)}#${encodeURIComponent(link.blockId)}"><svg class="icon" aria-hidden="true" focusable="false"><use href="${iconBasePath}/chevron-right.svg#icon"></use></svg><span>${escapeHtml(link.label)}</span></a>`
          )
          .join("")}</div>`,
        `</section>`,
      ].join("\n");

    case "prose":
    default: {
      let proseTextHtml = "";
      if (block.text) {
        proseTextHtml = `<p>${escapeHtml(block.text)}</p>`;
      }
      return [
        `<section class="runbook-block">`,
        headingHtml,
        proseTextHtml,
        `</section>`,
      ].join("\n");
    }
  }
}

export function renderTopic(topic, docId, iconBasePath = "./assets/icons", variables = {}) {
  const titleText = `${topic.number}. ${topic.title}`;
  let summaryHtml = "";
  if (topic.summary) {
    summaryHtml = `<p class="topic-summary">${escapeHtml(topic.summary)}</p>`;
  }
  const headerHtml = [
    `<header class="topic-header">`,
    renderHeading(topic.id, titleText, 2),
    summaryHtml,
    `</header>`,
  ].join("\n");

  const blocksHtml = topic.blocks.map((block) => renderBlock(block, docId, iconBasePath, variables)).join("\n");
  return `${headerHtml}\n${blocksHtml}`;
}

export function extractBlockSearchData(block) {
  const textParts = [];
  const commandParts = [];

  if (block.title) textParts.push(block.title);
  if (block.text) textParts.push(block.text);
  if (block.note) textParts.push(block.note);
  if (block.path) commandParts.push(block.path);
  if (block.code) commandParts.push(block.code);
  if (Array.isArray(block.items)) textParts.push(...block.items);
  if (Array.isArray(block.links)) {
    textParts.push(...block.links.map((link) => link.label));
  }

  return {
    text: textParts.join(" ").replace(/\s+/g, " ").trim(),
    commands: commandParts.join(" ").replace(/\s+/g, " ").trim(),
  };
}
