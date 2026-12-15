export type BlogBlock =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "list"; text: string }
  | { type: "image"; src: string; alt: string; caption: string };

type StoredBody = { v: 1; blocks: BlogBlock[] };

function safeSrc(value: unknown) {
  const src = typeof value === "string" ? value.trim() : "";
  if (src.startsWith("/uploads/") || src.startsWith("/images/") || src.startsWith("data:image/") || src.startsWith("blob:")) {
    return src;
  }
  return "";
}

function asBlock(value: unknown): BlogBlock | null {
  if (!value || typeof value !== "object") return null;
  const block = value as Partial<BlogBlock> & { type?: string };
  if (block.type === "image") {
    return {
      type: "image",
      src: safeSrc(block.src),
      alt: typeof block.alt === "string" ? block.alt : "",
      caption: typeof block.caption === "string" ? block.caption : "",
    };
  }
  if (block.type === "heading" || block.type === "list" || block.type === "paragraph") {
    return { type: block.type, text: typeof block.text === "string" ? block.text : "" };
  }
  return null;
}

export function parseBlogBody(raw: string): BlogBlock[] {
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const data = JSON.parse(trimmed) as Partial<StoredBody>;
      if (data.v === 1 && Array.isArray(data.blocks)) {
        const blocks = data.blocks.map(asBlock).filter((block): block is BlogBlock => block !== null);
        if (blocks.length > 0) return blocks;
      }
    } catch {
      /* Older posts are plain text. */
    }
  }

  const paragraphs = raw
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return [{ type: "paragraph", text: "" }];
  return paragraphs.map((text) => ({ type: "paragraph", text }));
}

export function serializeBlogBody(blocks: BlogBlock[]) {
  const payload: StoredBody = { v: 1, blocks };
  return JSON.stringify(payload);
}

export function blogBodyHasContent(raw: string) {
  return parseBlogBody(raw).some((block) => (block.type === "image" ? Boolean(block.src) : block.text.trim().length > 0));
}
