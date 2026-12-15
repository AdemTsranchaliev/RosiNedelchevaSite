import type { ReactNode } from "react";
import { parseBlogBody, type BlogBlock } from "@/lib/blog-body";
import { mediaSrc } from "@/lib/public-path";

function renderInline(text: string, key: string) {
  const nodes: ReactNode[] = [];
  const pattern = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let index = 0;
  while ((match = pattern.exec(text))) {
    if (match.index > last) nodes.push(text.slice(last, match.index));
    if (match[1] !== undefined) {
      nodes.push(
        <strong key={`${key}-b-${index}`} className="font-medium text-ink">
          {match[1]}
        </strong>,
      );
    } else {
      nodes.push(<em key={`${key}-i-${index}`}>{match[2]}</em>);
    }
    last = match.index + match[0].length;
    index += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

function RichText({ text, id }: { text: string; id: string }) {
  const lines = text.split("\n");
  return lines.map((line, index) => (
    <span key={`${id}-${index}`}>
      {index > 0 ? <br /> : null}
      {renderInline(line, `${id}-${index}`)}
    </span>
  ));
}

function Block({ block, index, lead }: { block: BlogBlock; index: number; lead: boolean }) {
  if (block.type === "heading") {
    return <h2 className="font-display text-[1.7rem] leading-snug tracking-tight text-ink md:text-3xl">{block.text}</h2>;
  }
  if (block.type === "list") {
    const items = block.text
      .split("\n")
      .map((item) => item.trim())
      .filter(Boolean);
    if (items.length === 0) return null;
    return (
      <ul className="list-disc space-y-2 pl-5">
        {items.map((item, itemIndex) => (
          <li key={`${index}-${itemIndex}`}>
            <RichText text={item} id={`list-${index}-${itemIndex}`} />
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === "image") {
    if (!block.src) return null;
    return (
      <figure>
        <img src={mediaSrc(block.src)} alt={block.alt} className="w-full bg-paper-2" />
        {block.caption ? <figcaption className="mt-3 text-sm font-light text-mute">{block.caption}</figcaption> : null}
      </figure>
    );
  }
  return (
    <p className={lead ? "text-ink" : undefined}>
      <RichText text={block.text} id={`p-${index}`} />
    </p>
  );
}

export function BlogBody({ body }: { body: string }) {
  const blocks = parseBlogBody(body).filter((block) => (block.type === "image" ? Boolean(block.src) : block.text.trim().length > 0));
  let seenParagraph = false;

  return (
    <div className="space-y-6 text-[15.5px] font-light leading-[1.85] text-ink-soft md:text-[17px]">
      {blocks.map((block, index) => {
        const lead = block.type === "paragraph" && !seenParagraph;
        if (block.type === "paragraph") seenParagraph = true;
        return <Block key={`${block.type}-${index}`} block={block} index={index} lead={lead} />;
      })}
    </div>
  );
}
