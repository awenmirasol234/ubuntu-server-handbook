import { SITE_CONFIG, DOCS_MANIFEST, renderIcon } from "./docs-config.js";
import {
  loadDocument,
  loadAllDocuments,
  buildSidebarCategories,
  resolveAnchor,
  getFlatSections,
} from "./docs-service.js";
import {
  escapeHtml,
  applyCommandVariables,
  highlightCode,
  renderCodeBlock,
  renderTopic,
} from "./render.js";
import { buildSearchIndex, searchHandbook } from "./search.js";

const COMMAND_VARS_KEY = "ctu-handbook-cmd-vars-v1";
const THEME_STORAGE_KEY = "ctu-handbook-theme-v1";

const state = {
  documents: [],
  categories: [],
  flatSections: [],
  searchIndex: null,
  activeRoute: null,
  collapsedCategories: loadCollapsedCategories(),
  commandVars: loadCommandVars(),
  scrollObserver: null,
  selectedResultIndex: -1,
  searchResults: [],
  lastFocusBeforeDrawer: null,
  lastFocusBeforeSearch: null,
  suppressSearchFocusRestore: false,
};

const dom = {
  sidebar: document.getElementById("sidebar"),
  sidebarNav: document.getElementById("sidebar-nav"),
  menuToggle: document.getElementById("menu-toggle"),
  menuClose: document.getElementById("menu-close"),
  drawerBackdrop: document.getElementById("drawer-backdrop"),
  breadcrumbs: document.getElementById("breadcrumbs"),
  mainContent: document.getElementById("main-content"),
  docContent: document.getElementById("doc-content"),
  pagination: document.getElementById("pagination"),
  onThisPage: document.getElementById("on-this-page"),
  onThisPageNav: document.getElementById("on-this-page-nav"),
  searchDialog: document.getElementById("search-dialog"),
  searchInput: document.getElementById("search-input"),
  searchStatus: document.getElementById("search-status"),
  searchResults: document.getElementById("search-results"),
  searchClose: document.getElementById("search-close"),
  backToTop: document.getElementById("back-to-top"),
  announcer: document.getElementById("sr-announcer"),
};

function getInitialTheme() {
  if (document.documentElement.dataset.theme === "dark") {
    return "dark";
  }
  return "light";
}

function applyTheme(theme, persist = false) {
  let nextTheme = "light";
  if (theme === "dark") {
    nextTheme = "dark";
  }
  document.documentElement.dataset.theme = nextTheme;
  const isDark = nextTheme === "dark";
  let label = "Switch to dark mode";
  let textLabel = "Dark mode";
  if (isDark) {
    label = "Switch to light mode";
    textLabel = "Light mode";
  }
  for (const button of document.querySelectorAll("[data-theme-toggle]")) {
    button.setAttribute("aria-pressed", String(isDark));
    button.setAttribute("aria-label", label);
    const labelSpan = button.querySelector(".theme-toggle__label");
    if (labelSpan) {
      labelSpan.textContent = textLabel;
    }
  }
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
    } catch {
    }
  }
}

function setupThemeController() {
  applyTheme(getInitialTheme(), false);
  if (!window.matchMedia) {
    return;
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", (event) => {
    try {
      if (window.localStorage.getItem(THEME_STORAGE_KEY)) {
        return;
      }
    } catch {
    }
    if (event.matches) {
      applyTheme("dark", false);
    } else {
      applyTheme("light", false);
    }
  });
}

function loadCollapsedCategories() {
  try {
    const raw = window.localStorage.getItem(SITE_CONFIG.storageKey);
    if (!raw) {
      return new Set();
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return new Set();
    }
    return new Set(parsed);
  } catch {
    return new Set();
  }
}

function saveCollapsedCategories() {
  try {
    window.localStorage.setItem(
      SITE_CONFIG.storageKey,
      JSON.stringify([...state.collapsedCategories])
    );
  } catch {
  }
}

function loadCommandVars() {
  try {
    const raw = window.sessionStorage.getItem(COMMAND_VARS_KEY);
    if (!raw) {
      return { username: "", appname: "" };
    }
    const parsed = JSON.parse(raw);
    return {
      username: String(parsed?.username || ""),
      appname: String(parsed?.appname || ""),
    };
  } catch {
    return { username: "", appname: "" };
  }
}

function saveCommandVars() {
  try {
    window.sessionStorage.setItem(COMMAND_VARS_KEY, JSON.stringify(state.commandVars));
  } catch {
  }
}

function renderCommandVariablesBar() {
  let openAttr = "";
  if (state.commandVars.username.trim() || state.commandVars.appname.trim()) {
    openAttr = " open";
  }
  return `
    <details class="cmd-vars-drawer"${openAttr}>
      <summary class="cmd-vars-drawer__summary">
        <span class="cmd-vars-drawer__title">
          ${renderIcon("terminal")}
          <span>Customize placeholders (optional)</span>
        </span>
        ${renderIcon("chevron-down", "icon cmd-vars-drawer__chevron")}
      </summary>
      <div class="cmd-vars" role="group" aria-label="Command placeholders">
        <div class="cmd-vars__field">
          <label class="cmd-vars__label" for="var-username">username</label>
          <input
            id="var-username"
            class="cmd-vars__input"
            type="text"
            data-cmd-var="username"
            value="${escapeHtml(state.commandVars.username)}"
            placeholder="username"
            autocomplete="off"
            spellcheck="false"
          >
        </div>
        <div class="cmd-vars__field">
          <label class="cmd-vars__label" for="var-appname">appname</label>
          <input
            id="var-appname"
            class="cmd-vars__input"
            type="text"
            data-cmd-var="appname"
            value="${escapeHtml(state.commandVars.appname)}"
            placeholder="appname"
            autocomplete="off"
            spellcheck="false"
          >
        </div>
        <button type="button" class="button-secondary cmd-vars__reset" data-reset-cmd-vars>Reset</button>
      </div>
    </details>
  `;
}

function updateVisibleCommandBlocks() {
  for (const container of dom.docContent.querySelectorAll("[data-command-template]")) {
    const template = container.dataset.commandTemplate || "";
    const lang = container.dataset.commandLang || "text";
    const codeEl = container.querySelector("pre code");
    if (codeEl) {
      const resolved = applyCommandVariables(template, state.commandVars);
      codeEl.innerHTML = highlightCode(resolved, lang);
    }
  }
}

function sectionUsesVariables(section) {
  return section.blocks.some(
    (block) =>
      block.kind === "command" &&
      (/\busername\b/.test(block.code) || /\bappname\b/.test(block.code))
  );
}

function announce(message) {
  dom.announcer.textContent = "";
  window.requestAnimationFrame(() => {
    dom.announcer.textContent = message;
  });
}

function buildSectionHref(docId, sectionId, anchorId = "") {
  if (anchorId && anchorId !== sectionId) {
    return `#/${encodeURIComponent(docId)}/${encodeURIComponent(sectionId)}#${encodeURIComponent(anchorId)}`;
  }
  return `#/${encodeURIComponent(docId)}/${encodeURIComponent(sectionId)}`;
}

function parseHashRoute(rawHash) {
  const hash = String(rawHash || "").replace(/^#/, "");
  if (!hash || hash === "/" || hash === "/overview") {
    return { type: "overview" };
  }
  if (hash === "/commands") {
    return { type: "commands" };
  }

  if (hash.startsWith("/")) {
    const [pathPart, anchorPart = ""] = hash.slice(1).split("#");
    const [docId, sectionId] = pathPart.split("/").map(decodeURIComponent);
    if (docId === "overview") return { type: "overview" };
    if (docId && sectionId) {
      let decodedAnchor = "";
      if (anchorPart) {
        decodedAnchor = decodeURIComponent(anchorPart);
      }
      return {
        type: "section",
        docId,
        sectionId,
        anchorId: decodedAnchor,
      };
    }
  }

  const resolved = resolveAnchor(state.documents, decodeURIComponent(hash));
  if (resolved) {
    return {
      type: "section",
      docId: resolved.docId,
      sectionId: resolved.sectionId,
      anchorId: resolved.headingId,
    };
  }

  return { type: "overview" };
}

function getSection(docId, sectionId) {
  return state.flatSections.find((s) => s.docId === docId && s.id === sectionId) || null;
}

function renderSidebar() {
  const isOverview = state.activeRoute?.type === "overview";
  const isCommands = state.activeRoute?.type === "commands";
  const activeDocId = state.activeRoute?.docId;
  const activeSectionId = state.activeRoute?.sectionId;

  let overviewClass = "nav-overview-link";
  let overviewAriaCurrent = "";
  if (isOverview) {
    overviewClass += " is-active";
    overviewAriaCurrent = 'aria-current="page"';
  }

  let commandsClass = "nav-overview-link";
  let commandsAriaCurrent = "";
  if (isCommands) {
    commandsClass += " is-active";
    commandsAriaCurrent = 'aria-current="page"';
  }

  const overviewHtml = `
    <a href="#/overview" class="${overviewClass}" ${overviewAriaCurrent}>
      ${renderIcon("home")}
      <span>Overview</span>
    </a>
    <a href="#/commands" class="${commandsClass}" ${commandsAriaCurrent}>
      ${renderIcon("terminal")}
      <span>All Commands</span>
    </a>
  `;

  const groupsHtml = state.categories
    .map((group) => {
      const collapsed = state.collapsedCategories.has(group.name);
      const containsActive = group.items.some(
        (item) => item.docId === activeDocId && item.id === activeSectionId
      );
      const isCollapsed = collapsed && !containsActive;

      const itemsHtml = group.items
        .map((section) => {
          const active = section.docId === activeDocId && section.id === activeSectionId;
          const href = buildSectionHref(section.docId, section.id);
          let subHtml = "";
          if (active && section.toc.length > 0) {
            subHtml = `<ul class="nav-sublist">${section.toc
              .map(
                (sub) =>
                  `<li><a class="nav-sublink" data-toc-target="${escapeHtml(sub.id)}" href="${buildSectionHref(section.docId, section.id, sub.id)}">${escapeHtml(sub.text)}</a></li>`
              )
              .join("")}</ul>`;
          }

          let navLinkClass = "nav-link";
          let navAriaCurrent = "";
          if (active) {
            navLinkClass += " is-active";
            navAriaCurrent = 'aria-current="page"';
          }

          return `
            <li>
              <a href="${href}" class="${navLinkClass}" ${navAriaCurrent}>
                ${renderIcon(section.icon)}
                <span>${escapeHtml(section.title)}</span>
              </a>
              ${subHtml}
            </li>
          `;
        })
        .join("");

      let groupClass = "nav-group";
      if (isCollapsed) {
        groupClass += " is-collapsed";
      }

      return `
        <div class="${groupClass}" data-category="${escapeHtml(group.name)}">
          <button
            type="button"
            class="nav-group__toggle"
            data-toggle-category="${escapeHtml(group.name)}"
            aria-expanded="${String(!isCollapsed)}"
          >
            <span>${escapeHtml(group.name)}</span>
            ${renderIcon("chevron-down", "icon nav-group__chevron")}
          </button>
          <ul class="nav-group__list">${itemsHtml}</ul>
        </div>
      `;
    })
    .join("");

  dom.sidebarNav.innerHTML = overviewHtml + groupsHtml;
}

function renderBreadcrumbs(items) {
  const html = items
    .map((item, idx) => {
      const isLast = idx === items.length - 1;
      let sep = "";
      if (idx > 0) {
        sep = `<span class="breadcrumbs__sep" aria-hidden="true">${renderIcon("chevron-right")}</span>`;
      }
      if (isLast || !item.href) {
        return `${sep}<span class="breadcrumbs__current" aria-current="page">${escapeHtml(item.label)}</span>`;
      }
      return `${sep}<a href="${item.href}">${escapeHtml(item.label)}</a>`;
    })
    .join("");
  dom.breadcrumbs.innerHTML = html;
}

function renderOverview() {
  const primaryDoc = state.documents[0];
  const firstSection = state.flatSections[0];
  document.title = SITE_CONFIG.title;

  renderBreadcrumbs([{ label: "Handbook" }]);
  dom.onThisPage.hidden = true;
  dom.pagination.innerHTML = "";

  const categoriesHtml = state.categories
    .map((group) => {
      const listItems = group.items
        .map((section) => {
          const href = buildSectionHref(section.docId, section.id);
          let subSummary = "Topic overview";
          if (section.summary) {
            subSummary = section.summary;
          } else if (section.toc.length > 0) {
            let suffix = "s";
            if (section.toc.length === 1) {
              suffix = "";
            }
            subSummary = `${section.toc.length} subsection${suffix}`;
          }
          return `
            <li class="overview-item">
              <a class="overview-link" href="${href}">
                <span class="overview-link__main">
                  ${renderIcon(section.icon)}
                  <span>
                    <span class="overview-link__title">${escapeHtml(section.title)}</span>
                    <span class="overview-link__sub">${escapeHtml(subSummary)}</span>
                  </span>
                </span>
                ${renderIcon("chevron-right", "icon overview-link__arrow")}
              </a>
            </li>
          `;
        })
        .join("");

      return `
        <section class="overview-category">
          <h2 class="overview-category__title">${escapeHtml(group.name)}</h2>
          <ul class="overview-list">${listItems}</ul>
        </section>
      `;
    })
    .join("");

  let startHref = "#/overview";
  if (firstSection) {
    startHref = buildSectionHref(firstSection.docId, firstSection.id);
  }

  const serverInfo = primaryDoc?.serverInfo;
  let serverInfoHtml = "";
  if (serverInfo) {
    serverInfoHtml = `
      <div class="ops-glance" aria-label="Server quick reference">
        <div class="ops-glance__item">
          <span class="ops-glance__label">Host IP</span>
          <code class="ops-glance__value">${escapeHtml(serverInfo.hostIp)}</code>
        </div>
        <div class="ops-glance__item">
          <span class="ops-glance__label">Deployment Policy</span>
          <span class="ops-glance__value">${escapeHtml(serverInfo.deploymentPolicy)}</span>
        </div>
        <div class="ops-glance__item ops-glance__item--warn">
          <span class="ops-glance__label">Protected Services</span>
          <span class="ops-glance__value">${escapeHtml(serverInfo.protectedServices.join(" & "))}</span>
        </div>
      </div>
    `;
  }

  let subtitleHtml = "";
  if (primaryDoc?.subtitle) {
    subtitleHtml = `<p class="overview-header__subtitle">${escapeHtml(primaryDoc.subtitle)}</p>`;
  }
  let authorHtml = "";
  if (primaryDoc?.author) {
    let batchHtml = "";
    if (primaryDoc?.authorBatch) {
      batchHtml = ` (${escapeHtml(primaryDoc.authorBatch)})`;
    }
    authorHtml = `<p class="overview-header__meta">Created by: <strong>${escapeHtml(primaryDoc.author)}</strong>${batchHtml}</p>`;
  }

  dom.docContent.innerHTML = `
    <div class="overview-header">
      <div>
        <h1>${escapeHtml(primaryDoc?.title || SITE_CONFIG.title)}</h1>
        ${subtitleHtml}
        ${authorHtml}
      </div>
    </div>

    ${serverInfoHtml}

    <div class="overview-actions">
      <a href="${startHref}" class="button-primary">
        ${renderIcon("book-open")}
        <span>Start reading</span>
      </a>
      <a href="#/commands" class="button-secondary">
        ${renderIcon("terminal")}
        <span>All commands</span>
      </a>
      <button type="button" class="button-secondary" data-open-search>
        ${renderIcon("search")}
        <span>Search</span>
      </button>
      <button type="button" class="button-secondary" data-print-handbook>
        ${renderIcon("file-text")}
        <span>Print full handbook</span>
      </button>
    </div>

    <div class="overview-toc">
      ${categoriesHtml}
    </div>
  `;

  window.scrollTo({ top: 0, behavior: "auto" });
  announce(`Viewing ${SITE_CONFIG.title} overview`);
}

function renderPagination(currentSection) {
  const index = state.flatSections.findIndex(
    (s) => s.docId === currentSection.docId && s.id === currentSection.id
  );
  let prev = null;
  if (index > 0) {
    prev = state.flatSections[index - 1];
  }
  let next = null;
  if (index >= 0 && index < state.flatSections.length - 1) {
    next = state.flatSections[index + 1];
  }

  let prevHtml = "<div></div>";
  if (prev) {
    prevHtml = `
      <a class="pagination__link pagination__link--prev" href="${buildSectionHref(prev.docId, prev.id)}" rel="prev">
        ${renderIcon("chevron-left")}
        <span class="pagination__meta">
          <span class="pagination__label">Previous</span>
          <span class="pagination__title">${escapeHtml(prev.title)}</span>
        </span>
      </a>
    `;
  }

  let nextHtml = "<div></div>";
  if (next) {
    nextHtml = `
      <a class="pagination__link pagination__link--next" href="${buildSectionHref(next.docId, next.id)}" rel="next">
        <span class="pagination__meta">
          <span class="pagination__label">Next</span>
          <span class="pagination__title">${escapeHtml(next.title)}</span>
        </span>
        ${renderIcon("chevron-right")}
      </a>
    `;
  }

  dom.pagination.innerHTML = prevHtml + nextHtml;
}

function renderOnThisPage(section) {
  if (section.toc.length === 0) {
    dom.onThisPage.hidden = true;
    dom.onThisPageNav.innerHTML = "";
    return;
  }

  dom.onThisPage.hidden = false;
  dom.onThisPageNav.innerHTML = section.toc
    .map(
      (item) =>
        `<a class="on-this-page__link" data-toc-target="${escapeHtml(item.id)}" href="${buildSectionHref(section.docId, section.id, item.id)}">${escapeHtml(item.text)}</a>`
    )
    .join("");
}

function setupScrollSpy(section) {
  if (state.scrollObserver) {
    state.scrollObserver.disconnect();
    state.scrollObserver = null;
  }

  const headings = section.toc
    .map((item) => document.getElementById(item.id))
    .filter(Boolean);

  if (headings.length === 0) return;

  const setActiveHeading = (id) => {
    for (const link of document.querySelectorAll("[data-toc-target]")) {
      link.classList.toggle("is-active", link.dataset.tocTarget === id);
    }
  };

  setActiveHeading(headings[0].id);

  if (!("IntersectionObserver" in window)) return;

  state.scrollObserver = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length > 0) {
        setActiveHeading(visible[0].target.id);
      }
    },
    {
      rootMargin: "-12% 0px -70% 0px",
      threshold: 0,
    }
  );

  for (const heading of headings) {
    state.scrollObserver.observe(heading);
  }
}

function renderCommandsPage() {
  document.title = `All Commands — ${SITE_CONFIG.shortTitle}`;
  renderBreadcrumbs([
    { label: "Handbook", href: "#/overview" },
    { label: "All Commands" },
  ]);
  dom.onThisPage.hidden = true;
  dom.pagination.innerHTML = "";

  const groupsHtml = state.flatSections
    .map((section) => {
      const commandBlocks = section.blocks.filter((b) => b.kind === "command");
      if (commandBlocks.length === 0) {
        return "";
      }

      const blocksHtml = commandBlocks
        .map((block) => {
          const resolved = applyCommandVariables(block.code, state.commandVars);
          let noteHtml = "";
          if (block.note) {
            noteHtml = `<p class="block-note">${escapeHtml(block.note)}</p>`;
          }
          return `
            <div class="runbook-block" data-command-template="${escapeHtml(block.code)}" data-command-lang="${escapeHtml(block.lang || "text")}">
              <h3 class="doc-heading">${escapeHtml(block.title)}</h3>
              ${noteHtml}
              ${renderCodeBlock(resolved, block.lang, SITE_CONFIG.iconBasePath)}
            </div>
          `;
        })
        .join("");

      return `
        <section class="commands-group">
          <div class="commands-group__header">
            <h2>${escapeHtml(section.title)}</h2>
            <a class="commands-group__link" href="${buildSectionHref(section.docId, section.id)}">Open topic</a>
          </div>
          ${blocksHtml}
        </section>
      `;
    })
    .join("");

  dom.docContent.innerHTML = `
    <header class="topic-header">
      <h2>All Commands Reference</h2>
      <p class="topic-summary">Every terminal command and reference path from the handbook, ready to customize and copy.</p>
    </header>
    ${renderCommandVariablesBar()}
    ${groupsHtml}
  `;

  window.scrollTo({ top: 0, behavior: "auto" });
  announce("Viewing all commands reference");
}

function printFullHandbook() {
  const previousHtml = dom.docContent.innerHTML;
  const fullHtml = state.flatSections
    .map((section) =>
      `<div class="print-topic">${renderTopic(section.rawTopic, section.docId, SITE_CONFIG.iconBasePath, state.commandVars)}</div>`
    )
    .join("");

  dom.docContent.innerHTML = fullHtml;

  const restore = () => {
    dom.docContent.innerHTML = previousHtml;
  };

  window.addEventListener("afterprint", restore, { once: true });
  window.print();
}

function renderSection(section, anchorId = "") {
  document.title = `${section.title} — ${SITE_CONFIG.shortTitle}`;

  renderBreadcrumbs([
    { label: "Handbook", href: "#/overview" },
    { label: section.category },
    { label: section.title },
  ]);

  let varsHtml = "";
  if (sectionUsesVariables(section)) {
    varsHtml = renderCommandVariablesBar();
  }

  dom.docContent.innerHTML = `${varsHtml}${renderTopic(section.rawTopic, section.docId, SITE_CONFIG.iconBasePath, state.commandVars)}`;
  renderOnThisPage(section);
  renderPagination(section);
  setupScrollSpy(section);

  if (anchorId) {
    const target = document.getElementById(anchorId);
    if (target) {
      target.scrollIntoView({ behavior: "auto", block: "start" });
      for (const link of document.querySelectorAll("[data-toc-target]")) {
        link.classList.toggle("is-active", link.dataset.tocTarget === anchorId);
      }
      announce(`Navigated to ${target.textContent.trim()}`);
      return;
    }
  }

  window.scrollTo({ top: 0, behavior: "auto" });
  announce(`Navigated to ${section.title}`);
}

function renderError(message) {
  dom.breadcrumbs.innerHTML = "";
  dom.onThisPage.hidden = true;
  dom.pagination.innerHTML = "";
  dom.docContent.innerHTML = `
    <div class="error-state" role="alert">
      <h2>Unable to load documentation</h2>
      <p>${escapeHtml(message)}</p>
    </div>
  `;
}

function navigateToRoute(route, options = {}) {
  state.activeRoute = route;

  if (route.type === "commands") {
    renderSidebar();
    renderCommandsPage();
    if (options.focusMain) {
      dom.mainContent.focus({ preventScroll: true });
    }
    return;
  }

  if (route.type === "section") {
    const section = getSection(route.docId, route.sectionId);
    if (section) {
      renderSidebar();
      renderSection(section, route.anchorId);
      if (options.focusMain) {
        dom.mainContent.focus({ preventScroll: true });
      }
      return;
    }
  }

  state.activeRoute = { type: "overview" };
  renderSidebar();
  renderOverview();
}

function handleHashChange() {
  const route = parseHashRoute(window.location.hash);
  navigateToRoute(route, { focusMain: true });
  closeDrawer({ returnFocus: false });
}

function openDrawer() {
  state.lastFocusBeforeDrawer = document.activeElement;
  dom.sidebar.classList.add("is-open");
  dom.drawerBackdrop.hidden = false;
  dom.menuToggle.setAttribute("aria-expanded", "true");
  document.body.style.overflow = "hidden";
  dom.menuClose.focus();
}

function closeDrawer({ returnFocus = true } = {}) {
  if (!dom.sidebar.classList.contains("is-open")) return;
  dom.sidebar.classList.remove("is-open");
  dom.drawerBackdrop.hidden = true;
  dom.menuToggle.setAttribute("aria-expanded", "false");
  document.body.style.overflow = "";
  if (returnFocus && state.lastFocusBeforeDrawer instanceof HTMLElement) {
    state.lastFocusBeforeDrawer.focus();
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  const ok = document.execCommand("copy");
  textarea.remove();
  if (!ok) {
    throw new Error("Copy command failed");
  }
}

async function handleCodeCopy(button) {
  const codeEl = button.closest(".code-block")?.querySelector("pre code");
  if (!codeEl) return;

  try {
    await copyText(codeEl.textContent || "");
    const label = button.querySelector(".code-copy-button__label");
    button.classList.add("is-copied");
    if (label) label.textContent = "Copied";
    announce("Code copied to clipboard");

    window.setTimeout(() => {
      button.classList.remove("is-copied");
      if (label) label.textContent = "Copy";
    }, 1800);
  } catch {
    announce("Unable to copy automatically. Select the code and copy manually.");
  }
}

async function ensureSearchIndex() {
  if (state.searchIndex) return state.searchIndex;

  if (state.documents.length < DOCS_MANIFEST.length) {
    state.documents = await loadAllDocuments();
    state.categories = buildSidebarCategories(state.documents);
    state.flatSections = getFlatSections(state.documents);
    renderSidebar();
  }

  state.searchIndex = buildSearchIndex(state.documents);
  return state.searchIndex;
}

function renderSearchResults() {
  const query = dom.searchInput.value.trim();

  if (!query) {
    state.searchResults = [];
    state.selectedResultIndex = -1;
    dom.searchStatus.textContent = "Type to search headings, commands, and procedures.";
    dom.searchResults.innerHTML = "";
    return;
  }

  const results = searchHandbook(state.searchIndex || [], query);
  state.searchResults = results;
  if (results.length > 0) {
    state.selectedResultIndex = 0;
  } else {
    state.selectedResultIndex = -1;
  }

  if (results.length === 0) {
    dom.searchStatus.textContent = `No matches for "${query}".`;
    dom.searchResults.innerHTML = `<div class="search-empty">No matching sections or commands. Try a different keyword such as <code>docker</code>, <code>ssh</code>, or <code>backup</code>.</div>`;
    return;
  }

  let resultSuffix = "s";
  if (results.length === 1) {
    resultSuffix = "";
  }
  dom.searchStatus.textContent = `${results.length} result${resultSuffix} for "${query}".`;
  dom.searchResults.innerHTML = results
    .map((item, idx) => {
      const href = buildSectionHref(item.docId, item.sectionId, item.headingId);
      const selected = idx === state.selectedResultIndex;
      let resultClass = "search-result";
      if (selected) {
        resultClass += " is-selected";
      }
      let badgeHtml = "";
      if (item.isCommandMatch) {
        badgeHtml = '<span class="search-result__badge">cmd</span>';
      }
      let snippetHtml = "";
      if (item.snippetHtml) {
        let snippetClass = "search-result__snippet";
        if (item.isCommandMatch) {
          snippetClass += " search-result__snippet--command";
        }
        snippetHtml = `<p class="${snippetClass}">${item.snippetHtml}</p>`;
      }
      return `
        <a
          href="${href}"
          class="${resultClass}"
          role="option"
          aria-selected="${String(selected)}"
          data-result-index="${idx}"
        >
          <div class="search-result__top">
            <span class="search-result__title">${item.titleHtml}</span>
            ${badgeHtml}
          </div>
          <div class="search-result__section">${escapeHtml(item.category)} / ${escapeHtml(item.sectionTitle)}</div>
          ${snippetHtml}
        </a>
      `;
    })
    .join("");
}

function updateSelectedSearchResult(nextIndex) {
  if (state.searchResults.length === 0) return;
  const wrapped = (nextIndex + state.searchResults.length) % state.searchResults.length;
  state.selectedResultIndex = wrapped;

  const nodes = dom.searchResults.querySelectorAll(".search-result");
  nodes.forEach((node, idx) => {
    const active = idx === wrapped;
    node.classList.toggle("is-selected", active);
    node.setAttribute("aria-selected", String(active));
    if (active) node.scrollIntoView({ block: "nearest" });
  });
}

async function openSearch() {
  if (dom.searchDialog.open) return;
  state.lastFocusBeforeSearch = document.activeElement;
  closeDrawer({ returnFocus: false });
  dom.searchDialog.showModal();
  dom.searchInput.focus();

  await ensureSearchIndex();
  renderSearchResults();
}

function closeSearch({ restoreFocus = true } = {}) {
  if (!dom.searchDialog.open) return;
  state.suppressSearchFocusRestore = !restoreFocus;
  dom.searchDialog.close();
}

function bindEvents() {
  dom.menuToggle.addEventListener("click", openDrawer);
  dom.menuClose.addEventListener("click", () => closeDrawer());
  dom.drawerBackdrop.addEventListener("click", () => closeDrawer());

  dom.searchClose.addEventListener("click", closeSearch);
  dom.searchDialog.addEventListener("click", (event) => {
    if (event.target === dom.searchDialog) closeSearch();
  });
  dom.searchDialog.addEventListener("close", () => {
    const shouldRestore = !state.suppressSearchFocusRestore;
    state.suppressSearchFocusRestore = false;
    if (shouldRestore && state.lastFocusBeforeSearch instanceof HTMLElement) {
      state.lastFocusBeforeSearch.focus();
    }
  });

  let searchTimer = 0;
  dom.searchInput.addEventListener("input", () => {
    window.clearTimeout(searchTimer);
    searchTimer = window.setTimeout(renderSearchResults, 60);
  });

  dom.searchInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      updateSelectedSearchResult(state.selectedResultIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      updateSelectedSearchResult(state.selectedResultIndex - 1);
    } else if (event.key === "Enter" && state.selectedResultIndex >= 0) {
      event.preventDefault();
      const chosen = state.searchResults[state.selectedResultIndex];
      if (chosen) {
        closeSearch({ restoreFocus: false });
        window.location.hash = buildSectionHref(chosen.docId, chosen.sectionId, chosen.headingId);
      }
    }
  });

  dom.searchResults.addEventListener("click", (event) => {
    const link = event.target.closest(".search-result");
    if (link) closeSearch({ restoreFocus: false });
  });

  document.addEventListener("input", (event) => {
    const varInput = event.target.closest("[data-cmd-var]");
    if (!varInput) return;
    const key = varInput.dataset.cmdVar;
    if (key === "username" || key === "appname") {
      state.commandVars[key] = varInput.value;
      saveCommandVars();
      updateVisibleCommandBlocks();
    }
  });

  document.addEventListener("click", (event) => {
    const searchBtn = event.target.closest("[data-open-search]");
    if (searchBtn) {
      event.preventDefault();
      openSearch();
      return;
    }

    const themeBtn = event.target.closest("[data-theme-toggle]");
    if (themeBtn) {
      let nextTheme = "dark";
      if (document.documentElement.dataset.theme === "dark") {
        nextTheme = "light";
      }
      applyTheme(nextTheme, true);
      announce(`Switched to ${nextTheme} mode`);
      return;
    }

    const printBtn = event.target.closest("[data-print-handbook]");
    if (printBtn) {
      printFullHandbook();
      return;
    }

    const resetVarsBtn = event.target.closest("[data-reset-cmd-vars]");
    if (resetVarsBtn) {
      state.commandVars = { username: "", appname: "" };
      saveCommandVars();
      for (const input of dom.docContent.querySelectorAll("[data-cmd-var]")) {
        input.value = "";
      }
      updateVisibleCommandBlocks();
      announce("Command placeholders reset");
      return;
    }

    const copyBtn = event.target.closest("[data-copy-code]");
    if (copyBtn) {
      handleCodeCopy(copyBtn);
      return;
    }

    const categoryBtn = event.target.closest("[data-toggle-category]");
    if (categoryBtn) {
      const name = categoryBtn.dataset.toggleCategory;
      const group = categoryBtn.closest(".nav-group");
      const willCollapse = !group.classList.contains("is-collapsed");
      group.classList.toggle("is-collapsed", willCollapse);
      categoryBtn.setAttribute("aria-expanded", String(!willCollapse));
      if (willCollapse) state.collapsedCategories.add(name);
      else state.collapsedCategories.delete(name);
      saveCollapsedCategories();
      return;
    }

    const link = event.target.closest("#doc-content a[href^='#']");
    if (link) {
      const href = link.getAttribute("href") || "";
      if (!href.startsWith("#/")) {
        const slug = decodeURIComponent(href.slice(1));
        const resolved = resolveAnchor(state.documents, slug);
        if (resolved) {
          event.preventDefault();
          const nextHash = buildSectionHref(resolved.docId, resolved.sectionId, resolved.headingId);
          if (window.location.hash === nextHash) {
            document.getElementById(resolved.headingId)?.scrollIntoView({ behavior: "auto" });
          } else {
            window.location.hash = nextHash;
          }
        }
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      openSearch();
      return;
    }

    const targetTag = event.target?.tagName?.toLowerCase();
    const isTyping = targetTag === "input" || targetTag === "textarea" || event.target?.isContentEditable;
    if (event.key === "/" && !isTyping && !dom.searchDialog.open) {
      event.preventDefault();
      openSearch();
      return;
    }

    if (event.key === "Escape" && dom.sidebar.classList.contains("is-open")) {
      closeDrawer();
    }
  });

  dom.backToTop.addEventListener("click", () => {
    let behavior = "smooth";
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      behavior = "auto";
    }
    window.scrollTo({ top: 0, behavior });
  });

  window.addEventListener(
    "scroll",
    () => {
      dom.backToTop.hidden = window.scrollY < 320;
    },
    { passive: true }
  );

  window.addEventListener("hashchange", handleHashChange);
}

async function init() {
  setupThemeController();
  bindEvents();

  try {
    const primary = await loadDocument(SITE_CONFIG.defaultDocId);
    state.documents = [primary];
    state.categories = buildSidebarCategories(state.documents);
    state.flatSections = getFlatSections(state.documents);

    const route = parseHashRoute(window.location.hash);
    navigateToRoute(route);
  } catch (error) {
    let message = String(error);
    if (error instanceof Error) {
      message = error.message;
    }
    renderError(message);
  }
}

init();
