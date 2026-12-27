import { HANDBOOK_DATA } from "./handbook-data.js";

export const SITE_CONFIG = {
  title: "CTU Ginatilan Ubuntu Server Handbook",
  shortTitle: "Ubuntu Server Handbook",
  brandLabel: "CTU Ginatilan",
  logoPath: "./assets/cebutech-ginatilan.webp",
  logoAlt: "CTU Ginatilan emblem",
  iconBasePath: "./assets/icons",
  storageKey: "ctu-handbook-nav-state-v1",
  defaultDocId: "handbook",
  overviewRoute: "overview",
};

export const CATEGORY_ORDER = [
  "Access & Scope",
  "Standards & Safety",
  "Deployment & Operations",
  "Security & Reference",
];

export const DOCS_MANIFEST = [
  {
    id: HANDBOOK_DATA.id,
    data: HANDBOOK_DATA,
  },
];

export function renderIcon(name, className = "icon") {
  return `<svg class="${className}" aria-hidden="true" focusable="false"><use href="${SITE_CONFIG.iconBasePath}/${name}.svg#icon"></use></svg>`;
}
