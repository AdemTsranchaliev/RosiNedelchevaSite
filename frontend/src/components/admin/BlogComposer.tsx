"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { mediaSrc, uploadMedia } from "@/components/admin/ProductEditor";
import { parseBlogBody, serializeBlogBody, type BlogBlock } from "@/lib/blog-body";

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function markersToHtml(text: string) {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br>");
}

function blocksToHtml(blocks: BlogBlock[]) {
  const html = blocks
    .map((block) => {
      if (block.type === "heading") return `<h2>${markersToHtml(block.text) || "<br>"}</h2>`;
      if (block.type === "list") {
        const items = block.text.split("\n").map((item) => item.trim()).filter(Boolean);
        if (items.length === 0) return "<ul><li><br></li></ul>";
        return `<ul>${items.map((item) => `<li>${markersToHtml(item)}</li>`).join("")}</ul>`;
      }
      if (block.type === "image") {
        if (!block.src) return "";
        const caption = `<figcaption contenteditable="true" data-placeholder="Надпис">${escapeHtml(block.caption)}</figcaption>`;
        return `<figure contenteditable="false"><img src="${escapeHtml(mediaSrc(block.src))}" data-src="${escapeHtml(block.src)}" alt="${escapeHtml(block.alt)}">${caption}<button type="button" data-remove="1" tabindex="-1">Махни</button></figure>`;
      }
      return `<p>${markersToHtml(block.text) || "<br>"}</p>`;
    })
    .join("");
  return html || "<p><br></p>";
}

function inlineToMarkers(element: HTMLElement) {
  let text = "";
  element.childNodes.forEach((node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      text += node.textContent ?? "";
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      text += "\n";
      return;
    }
    const inner = inlineToMarkers(node);
    if (node.tagName === "STRONG" || node.tagName === "B") text += `**${inner}**`;
    else if (node.tagName === "EM" || node.tagName === "I") text += `*${inner}*`;
    else text += inner;
  });
  return text.replace(/\u00a0/g, " ").replace(/[ \t]+\n/g, "\n").trim();
}

function htmlToBlocks(root: HTMLElement) {
  const blocks: BlogBlock[] = [];

  const visit = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = (node.textContent ?? "").trim();
      if (text) blocks.push({ type: "paragraph", text });
      return;
    }
    if (!(node instanceof HTMLElement) || node.dataset.remove) return;
    const tag = node.tagName;
    if (tag === "FIGURE") {
      const image = node.querySelector("img");
      const src = image?.dataset.src || "";
      if (src) {
        blocks.push({
          type: "image",
          src,
          alt: image?.alt || "",
          caption: node.querySelector("figcaption")?.textContent?.trim() || "",
        });
      }
      return;
    }
    if (tag === "UL" || tag === "OL") {
      const items = [...node.querySelectorAll(":scope > li")]
        .filter((item): item is HTMLElement => item instanceof HTMLElement)
        .map((item) => inlineToMarkers(item))
        .filter(Boolean);
      if (items.length) blocks.push({ type: "list", text: items.join("\n") });
      return;
    }
    if (tag === "H1" || tag === "H2" || tag === "H3") {
      const text = inlineToMarkers(node);
      if (text) blocks.push({ type: "heading", text });
      return;
    }
    if ((tag === "DIV" || tag === "P") && [...node.children].some((child) => ["FIGURE", "UL", "OL", "H2", "DIV", "P"].includes(child.tagName))) {
      node.childNodes.forEach(visit);
      return;
    }
    const text = inlineToMarkers(node);
    if (text) blocks.push({ type: "paragraph", text });
  };

  root.childNodes.forEach(visit);
  return blocks.length ? blocks : [{ type: "paragraph" as const, text: "" }];
}

export function BlogComposer({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const initial = useRef(value);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (editorRef.current) editorRef.current.innerHTML = blocksToHtml(parseBlogBody(initial.current));
  }, []);

  function sync() {
    const root = editorRef.current;
    if (!root) return;
    onChange(serializeBlogBody(htmlToBlocks(root)));
  }

  function focusEditor() {
    const root = editorRef.current;
    if (!root) return;
    root.focus();
    const selection = document.getSelection();
    if (selection && root.contains(selection.anchorNode)) return;
    const range = document.createRange();
    range.selectNodeContents(root);
    range.collapse(false);
    selection?.removeAllRanges();
    selection?.addRange(range);
  }

  function apply(command: string, argument?: string) {
    focusEditor();
    document.execCommand(command, false, argument);
    sync();
  }

  function toggleHeading() {
    focusEditor();
    const node = document.getSelection()?.anchorNode;
    const element = node instanceof Element ? node : node?.parentElement;
    document.execCommand("formatBlock", false, element?.closest("h2") ? "P" : "H2");
    sync();
  }

  async function onFile(file: File) {
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadMedia(file);
      if (uploaded.kind !== "image") {
        setError("Може да се качи само снимка.");
        return;
      }
      const alt = file.name.replace(/\.[^.]+$/, "");
      focusEditor();
      const html = `<figure contenteditable="false"><img src="${escapeHtml(mediaSrc(uploaded.url))}" data-src="${escapeHtml(uploaded.url)}" alt="${escapeHtml(alt)}"><figcaption contenteditable="true" data-placeholder="Надпис"></figcaption><button type="button" data-remove="1" tabindex="-1">Махни</button></figure><p><br></p>`;
      document.execCommand("insertHTML", false, html);
      sync();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Снимката не се качи.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <style>{`.blog-sheet figcaption:empty::before{content:attr(data-placeholder);color:#94a3b8}.blog-sheet>p:only-child:has(>br:only-child)::before{content:"Започни да пишеш…";color:#cbd5e1;float:left;height:0;pointer-events:none}`}</style>
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 px-2 py-1.5">
        <Tool label="Удебелен" onClick={() => apply("bold")}>
          <span className="font-semibold">B</span>
        </Tool>
        <Tool label="Курсив" onClick={() => apply("italic")}>
          <span className="font-serif text-[15px] italic">I</span>
        </Tool>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <Tool label="Заглавие" onClick={toggleHeading}>
          <span className="text-[13px] font-semibold">H</span>
        </Tool>
        <Tool label="Списък" onClick={() => apply("insertUnorderedList")}>
          <ListIcon />
        </Tool>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <Tool label="Снимка на курсора" disabled={uploading} onClick={() => fileRef.current?.click()}>
          <span className="flex items-center gap-1.5 px-1 text-xs">
            <ImageIcon />
            {uploading ? "Качва се…" : "Снимка"}
          </span>
        </Tool>
      </div>

      <div
        ref={editorRef}
        contentEditable
        role="textbox"
        aria-multiline="true"
        aria-label="Текст на статията"
        data-placeholder="Започни да пишеш…"
        onInput={sync}
        onClick={(event) => {
          const target = event.target;
          if (!(target instanceof HTMLElement) || !target.dataset.remove) return;
          event.preventDefault();
          target.closest("figure")?.remove();
          sync();
        }}
        onPaste={(event) => {
          event.preventDefault();
          const text = event.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
          sync();
        }}
        className="blog-sheet max-h-[min(32rem,60vh)] min-h-72 overflow-y-auto overscroll-contain px-4 py-4 text-[15px] leading-7 text-slate-800 outline-none sm:px-5 [&_figure]:relative [&_figure]:my-4 [&_figcaption]:mt-2 [&_figcaption]:text-center [&_figcaption]:text-sm [&_figcaption]:text-slate-500 [&_figcaption]:outline-none [&_h2]:mt-4 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:leading-snug [&_h2]:tracking-tight [&_img]:max-h-80 [&_img]:w-full [&_img]:rounded-lg [&_img]:object-cover [&_li]:my-1 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-5 [&_button]:absolute [&_button]:right-2 [&_button]:top-2 [&_button]:rounded-md [&_button]:bg-white/95 [&_button]:px-2 [&_button]:py-1 [&_button]:text-xs [&_button]:text-slate-600 [&_button]:shadow-sm"
      />

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
      {error ? <p className="border-t border-slate-200 px-4 py-2 text-sm text-rose-700">{error}</p> : null}
    </div>
  );
}

function Tool({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="grid h-8 min-w-8 place-items-center rounded-md px-1.5 text-slate-700 hover:bg-slate-100 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function ListIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M6 4h7M6 8h7M6 12h7" />
      <circle cx="3.2" cy="4" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="3.2" cy="8" r="0.8" fill="currentColor" stroke="none" />
      <circle cx="3.2" cy="12" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
      <circle cx="5.5" cy="6" r="1" />
      <path d="M2.5 11.5 6 8l2.2 2.2L11 7.5l3 4" />
    </svg>
  );
}
