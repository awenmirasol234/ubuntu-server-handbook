import { escapeHtml } from "./render.js";

export function buildSearchIndex(documents) {
  const entries = [];

  for (const doc of documents) {
    for (const section of doc.sections) {
      for (const chunk of section.subsections) {
        entries.push({
          docId: chunk.docId,
          sectionId: chunk.sectionId,
          headingId: chunk.headingId,
          sectionTitle: chunk.sectionTitle,
          title: chunk.title,
          category: chunk.category,
          text: chunk.text,
          commands: chunk.commands,
          titleLower: chunk.title.toLowerCase(),
          sectionTitleLower: chunk.sectionTitle.toLowerCase(),
          textLower: chunk.text.toLowerCase(),
          commandsLower: chunk.commands.toLowerCase(),
        });
      }
    }
  }

  return entries;
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function highlightMatches(rawText, terms) {
  if (!rawText) return "";
  const safe = escapeHtml(rawText);
  if (terms.length === 0) return safe;

  const uniqueTerms = [...new Set(terms.map(escapeRegExp))].sort((a, b) => b.length - a.length);
  const regex = new RegExp(`(${uniqueTerms.join("|")})`, "gi");
  return safe.replace(regex, "<mark>$1</mark>");
}

function createSnippet(sourceText, terms, maxLength = 128) {
  if (!sourceText) return "";
  const lower = sourceText.toLowerCase();
  const firstIndex = terms
    .map((term) => lower.indexOf(term))
    .filter((idx) => idx >= 0)
    .sort((a, b) => a - b)[0];

  if (firstIndex === undefined) {
    const trimmed = sourceText.slice(0, maxLength).trim();
    if (sourceText.length > maxLength) {
      return `${trimmed}…`;
    }
    return trimmed;
  }

  const start = Math.max(0, firstIndex - 40);
  const end = Math.min(sourceText.length, start + maxLength);
  let snippet = sourceText.slice(start, end).trim();
  if (start > 0) snippet = `…${snippet}`;
  if (end < sourceText.length) snippet = `${snippet}…`;
  return snippet;
}

export function searchHandbook(index, rawQuery, limit = 12) {
  const query = String(rawQuery || "").trim().toLowerCase();
  if (!query) return [];

  const terms = query.split(/\s+/).filter(Boolean);
  const scored = [];

  for (const entry of index) {
    const combined = `${entry.titleLower} ${entry.sectionTitleLower} ${entry.commandsLower} ${entry.textLower}`;
    if (!terms.every((term) => combined.includes(term))) {
      continue;
    }

    let score = 0;
    let matchedInCommands = false;

    if (entry.titleLower === query) score += 120;
    else if (entry.titleLower.includes(query)) score += 60;

    if (entry.commandsLower.includes(query)) {
      score += 45;
      matchedInCommands = true;
    }

    for (const term of terms) {
      if (entry.titleLower.includes(term)) score += 20;
      if (entry.sectionTitleLower.includes(term)) score += 8;
      if (entry.commandsLower.includes(term)) {
        score += 14;
        matchedInCommands = true;
      }
      if (entry.textLower.includes(term)) score += 4;
    }

    let snippetSource = entry.text || entry.commands;
    if (matchedInCommands) {
      snippetSource = entry.commands;
    }
    const rawSnippet = createSnippet(snippetSource, terms);

    scored.push({
      docId: entry.docId,
      sectionId: entry.sectionId,
      headingId: entry.headingId,
      sectionTitle: entry.sectionTitle,
      title: entry.title,
      category: entry.category,
      isCommandMatch: matchedInCommands,
      titleHtml: highlightMatches(entry.title, terms),
      snippetHtml: highlightMatches(rawSnippet, terms),
      score,
    });
  }

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}
