import "server-only";

import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const DOCS_ROOT = path.join(process.cwd(), "docs");

export type DocsNavGroup = { title: string; items: { title: string; slug: string }[] };

function toSlug(relativePath: string) {
  return relativePath.replace(/\\/g, "/").replace(/\.mdx?$/i, "");
}

function safeDocsPath(slug: string) {
  const candidate = path.resolve(DOCS_ROOT, slug + ".md");
  if (candidate !== DOCS_ROOT && !candidate.startsWith(DOCS_ROOT + path.sep)) return null;
  return candidate;
}

export async function getDoc(slugParts: string[]) {
  const slug = slugParts.join("/");
  const file = safeDocsPath(slug);
  if (!file) return null;
  try {
    const content = await readFile(file, "utf8");
    const title = content.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? slugParts.at(-1) ?? "Documentation";
    return { slug, title, content };
  } catch {
    return null;
  }
}

export async function getDocsNavigation(): Promise<DocsNavGroup[]> {
  const index = await readFile(path.join(DOCS_ROOT, "README.md"), "utf8");
  const groups: DocsNavGroup[] = [];
  let current: DocsNavGroup | null = null;

  for (const line of index.split(/\r?\n/)) {
    const heading = line.match(/^##\s+(.+)$/);
    if (heading) {
      current = { title: heading[1].trim(), items: [] };
      groups.push(current);
      continue;
    }
    if (!current) continue;

    const links = [...line.matchAll(/\[([^\]]+)\]\(([^)]+\.md)(?:#[^)]*)?\)/g)];
    for (const match of links) {
      const label = match[1].replace(/\*\*/g, "").trim();
      const target = match[2].replace(/^\.\//, "");
      const resolved = path.posix.normalize(path.posix.join("docs", target));
      if (!resolved.startsWith("docs/")) continue;
      const relative = resolved.slice("docs/".length);
      if (!relative.endsWith(".md")) continue;
      const slug = toSlug(relative);
      if (!current.items.some((item) => item.slug === slug)) current.items.push({ title: label, slug });
    }
  }

  return groups.filter((group) => group.items.length > 0);
}

export async function getAllDocSlugs(): Promise<string[][]> {
  async function walk(directory: string): Promise<string[][]> {
    const entries = await readdir(directory, { withFileTypes: true });
    const nested = await Promise.all(entries.map(async (entry) => {
      const absolute = path.join(directory, entry.name);
      if (entry.isDirectory()) return walk(absolute);
      if (entry.isFile() && /\.md$/i.test(entry.name)) {
        const relative = path.relative(DOCS_ROOT, absolute);
        return [toSlug(relative).split("/")];
      }
      return [];
    }));
    return nested.flat();
  }
  return walk(DOCS_ROOT);
}

export function docsLink(href: string, locale: string, currentSlug = "") {
  if (!href || href.startsWith("#") || /^(https?:|mailto:|tel:|\/)/i.test(href)) return href;
  const [filePart, hash] = href.split("#");
  const base = currentSlug ? path.posix.dirname(currentSlug) : "";
  const normalized = path.posix.normalize(path.posix.join("docs", base, filePart));
  if (/\.(gif|jpe?g|png|webp|avif|svg|mp4|webm|mp3|wav|ogg|mov|pdf)$/i.test(filePart)) {
    return normalized.startsWith("docs/")
      ? `/_next/static/${normalized}${hash ? "#" + hash : ""}`
      : href;
  }
  if (!/\.md$/i.test(filePart)) return href;
  if (!normalized.startsWith("docs/")) {
    return "https://github.com/godanke/godan-SaaS-platform/blob/main/" + normalized;
  }
  const slug = toSlug(normalized.slice("docs/".length));
  return "/" + locale + "/docs/" + slug + (hash ? "#" + hash : "");
}
