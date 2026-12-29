"use client";

import { useState } from "react";

const SIZES = [20, 50, 100];

/**
 * Страници за списък в админа. Страницата се връща на 1, когато се смени `resetKey`
 * (търсене, филтър, период), без отделен effect.
 */
export function usePaged<T>(items: T[], resetKey: unknown = "", initialSize = 20) {
  const key = JSON.stringify(resetKey);
  const [state, setState] = useState({ key, page: 1 });
  const [size, setSize] = useState(initialSize);
  const pageCount = Math.max(1, Math.ceil(items.length / size));
  const requested = state.key === key ? state.page : 1;
  const page = Math.min(requested, pageCount);
  const start = (page - 1) * size;
  return {
    page,
    size,
    pageCount,
    total: items.length,
    start,
    items: items.slice(start, start + size),
    setPage: (next: number) => setState({ key, page: Math.max(1, Math.min(next, pageCount)) }),
    setSize: (next: number) => {
      setSize(next);
      setState({ key, page: 1 });
    },
  };
}

type Paged = ReturnType<typeof usePaged<unknown>>;

function pageList(page: number, count: number): (number | "gap")[] {
  if (count <= 7) return Array.from({ length: count }, (_, index) => index + 1);
  const pages = new Set([1, count, page - 1, page, page + 1]);
  const sorted = [...pages].filter((item) => item >= 1 && item <= count).sort((a, b) => a - b);
  const result: (number | "gap")[] = [];
  for (const item of sorted) {
    const last = result[result.length - 1];
    if (typeof last === "number" && item - last > 1) result.push("gap");
    result.push(item);
  }
  return result;
}

export function Pager({ paged, unit = "записа", className = "" }: { paged: Pick<Paged, "page" | "pageCount" | "total" | "start" | "size" | "setPage" | "setSize">; unit?: string; className?: string }) {
  const { page, pageCount, total, start, size, setPage, setSize } = paged;
  if (total <= SIZES[0]) {
    return total > 0 ? <p className={`mt-3 text-xs text-slate-400 ${className}`}>{total} {unit}</p> : null;
  }

  function go(next: number) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const button = "inline-flex h-10 min-w-10 items-center justify-center rounded-lg px-2.5 text-sm tabular-nums";
  return (
    <nav aria-label="Страници" className={`mt-3 flex flex-wrap items-center justify-between gap-3 ${className}`}>
      <p className="text-xs text-slate-500">
        {start + 1}–{Math.min(start + size, total)} от {total} {unit}
      </p>
      <div className="flex flex-wrap items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => go(page - 1)}
          className={`${button} bg-white text-slate-600 ring-1 ring-slate-200 disabled:opacity-40`}
          aria-label="Предишна страница"
        >
          ‹
        </button>
        {pageList(page, pageCount).map((item, index) =>
          item === "gap" ? (
            <span key={`gap-${index}`} className="px-1 text-sm text-slate-400">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => go(item)}
              aria-current={item === page ? "page" : undefined}
              className={`${button} ${item === page ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}
            >
              {item}
            </button>
          ),
        )}
        <button
          type="button"
          disabled={page >= pageCount}
          onClick={() => go(page + 1)}
          className={`${button} bg-white text-slate-600 ring-1 ring-slate-200 disabled:opacity-40`}
          aria-label="Следваща страница"
        >
          ›
        </button>
        <select
          value={size}
          onChange={(event) => setSize(Number(event.target.value))}
          className="ml-1 h-10 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-600"
          aria-label="Записи на страница"
        >
          {SIZES.map((option) => (
            <option key={option} value={option}>
              по {option}
            </option>
          ))}
        </select>
      </div>
    </nav>
  );
}

export function SearchBox({ value, onChange, placeholder, className = "" }: { value: string; onChange: (value: string) => void; placeholder: string; className?: string }) {
  return (
    <div className={`relative ${className}`}>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <circle cx="11" cy="11" r="6.5" />
        <path d="M16 16l4 4" strokeLinecap="round" />
      </svg>
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm md:h-10"
      />
    </div>
  );
}

export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string }[];
  label: string;
}) {
  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value as T)}
      aria-label={label}
      className="h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-700 md:h-10"
    >
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export function matches(needle: string, ...fields: (string | number | null | undefined)[]) {
  const query = needle.trim().toLowerCase();
  if (!query) return true;
  return fields.some((field) => String(field ?? "").toLowerCase().includes(query));
}
