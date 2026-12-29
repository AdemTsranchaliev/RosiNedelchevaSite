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
        <strong key={`${key}-b-${index}`} className="font-semibold">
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

function Block({ block, index }: { block: BlogBlock; index: number }) {
  if (block.type === "heading") {
    return <h2 className="pt-3 font-display text-[1.75rem] font-medium leading-tight tracking-tight md:text-4xl">{block.text}</h2>;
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
        <img src={mediaSrc(block.src)} alt={block.alt} className="w-full rounded-3xl bg-paper-2" />
        {block.caption ? <figcaption className="mt-3 text-[15px]">{block.caption}</figcaption> : null}
      </figure>
    );
  }
  return (
    <p>
      <RichText text={block.text} id={`p-${index}`} />
    </p>
  );
}

export function BlogBody({ body }: { body: string }) {
  const blocks = parseBlogBody(body).filter((block) => (block.type === "image" ? Boolean(block.src) : block.text.trim().length > 0));

  return (
    <div className="space-y-6 text-[17px] leading-[1.75] text-ink md:text-lg md:leading-[1.75]">
      {blocks.map((block, index) => (
        <Block key={`${block.type}-${index}`} block={block} index={index} />
      ))}
    </div>
  );
}
