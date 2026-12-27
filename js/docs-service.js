import { DOCS_MANIFEST, SITE_CONFIG, CATEGORY_ORDER } from "./docs-config.js";
import { renderTopic, extractBlockSearchData } from "./render.js";

const documentCache = new Map();

export function buildStructuredDocument(rawData) {
  const anchorMap = new Map();

  const sections = rawData.topics.map((topic) => {
    const fullTitle = `${topic.number}. ${topic.title}`;
    const html = renderTopic(topic, rawData.id, SITE_CONFIG.iconBasePath);

    const toc = topic.blocks
      .filter((block) => block.id && block.title)
      .map((block) => ({
        level: 3,
        id: block.id,
        text: block.title,
      }));

    anchorMap.set(topic.id, {
      docId: rawData.id,
      sectionId: topic.id,
      headingId: topic.id,
      title: fullTitle,
      level: 2,
    });

    if (Array.isArray(topic.legacyIds)) {
      for (const legacyId of topic.legacyIds) {
        if (!anchorMap.has(legacyId)) {
          anchorMap.set(legacyId, {
            docId: rawData.id,
            sectionId: topic.id,
            headingId: topic.id,
            title: fullTitle,
            level: 2,
          });
        }
      }
    }

    const subsections = topic.blocks.map((block) => {
      const { text, commands } = extractBlockSearchData(block);
      if (block.id) {
        anchorMap.set(block.id, {
          docId: rawData.id,
          sectionId: topic.id,
          headingId: block.id,
          title: block.title || fullTitle,
          level: 3,
        });
      }
      return {
        docId: rawData.id,
        sectionId: topic.id,
        headingId: block.id || topic.id,
        sectionTitle: fullTitle,
        title: block.title || fullTitle,
        category: topic.category,
        text: [topic.summary, text].filter(Boolean).join(" "),
        commands,
      };
    });

    return {
      docId: rawData.id,
      id: topic.id,
      title: fullTitle,
      shortNumber: topic.number,
      category: topic.category,
      icon: topic.icon || "file-text",
      summary: topic.summary || "",
      blocks: topic.blocks,
      rawTopic: topic,
      html,
      toc,
      subsections,
    };
  });

  return {
    id: rawData.id,
    title: rawData.title,
    subtitle: rawData.subtitle || "",
    author: rawData.author || "",
    authorBatch: rawData.authorBatch || "",
    serverInfo: rawData.serverInfo || null,
    sections,
    anchorMap,
  };
}

export async function loadDocument(docId) {
  if (documentCache.has(docId)) {
    return documentCache.get(docId);
  }
  const entry = DOCS_MANIFEST.find((item) => item.id === docId);
  if (!entry) {
    throw new Error(`Unknown documentation source: ${docId}`);
  }
  const parsed = buildStructuredDocument(entry.data);
  documentCache.set(docId, parsed);
  return parsed;
}

export async function loadAllDocuments() {
  return Promise.all(DOCS_MANIFEST.map((doc) => loadDocument(doc.id)));
}

export function buildSidebarCategories(documents) {
  const buckets = new Map();
  for (const category of CATEGORY_ORDER) {
    buckets.set(category, []);
  }

  for (const doc of documents) {
    for (const section of doc.sections) {
      if (!buckets.has(section.category)) {
        buckets.set(section.category, []);
      }
      buckets.get(section.category).push(section);
    }
  }

  return Array.from(buckets.entries())
    .filter(([, items]) => items.length > 0)
    .map(([name, items]) => ({ name, items }));
}

export function resolveAnchor(documents, slug) {
  for (const doc of documents) {
    if (doc.anchorMap.has(slug)) {
      return doc.anchorMap.get(slug);
    }
  }
  return null;
}

export function getFlatSections(documents) {
  return documents.flatMap((doc) => doc.sections);
}
