"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Spinner } from "@/components/Loader";

/* Общите елементи на админа: едни и същи бутони, полета, табове и прозорци във всеки раздел. */

const buttonBase =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 md:min-h-10";
export const btn = {
  primary: `${buttonBase} bg-slate-900 text-white hover:opacity-90`,
  secondary: `${buttonBase} bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50`,
  danger: `${buttonBase} bg-rose-700 text-white hover:bg-rose-800`,
  dangerQuiet: `${buttonBase} bg-white text-rose-700 ring-1 ring-rose-200 hover:bg-rose-50`,
  quiet: `${buttonBase} text-slate-600 hover:bg-slate-100`,
};

export const card = "rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:p-5";
export const listCard = "divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200";
export const input =
  "mt-1.5 block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900 md:min-h-10";
export const fieldLabel = "block text-sm font-medium text-slate-700";

export function PageHeader({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-3xl">{title}</h1>
        {hint ? <p className="mt-1 max-w-2xl text-sm text-slate-500">{hint}</p> : null}
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2">{children}</div> : null}
    </header>
  );
}

export function BackLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="-ml-2 inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 text-sm text-slate-600 hover:bg-slate-100">
      <span aria-hidden>←</span>
      {children}
    </button>
  );
}

/** Един ред с избор. На телефон се плъзга встрани, вместо да се пренася на три реда. */
export function Tabs<T extends string | number>({
  value,
  onChange,
  options,
  label,
  className = "",
}: {
  value: T;
  onChange: (value: T) => void;
  options: { id: T; label: string; count?: number }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-100 p-1 ${className}`}>
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.id)}
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-3 text-sm transition md:min-h-9 ${
              active ? "bg-white font-medium text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-950"
            }`}
          >
            {option.label}
            {option.count !== undefined ? <span className="text-xs tabular-nums text-slate-500">{option.count}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

const noticeTone = {
  error: "bg-rose-50 text-rose-800 ring-rose-200",
  success: "bg-teal-50 text-teal-900 ring-teal-200",
  warning: "bg-amber-50 text-amber-900 ring-amber-200",
  info: "bg-slate-50 text-slate-700 ring-slate-200",
};

export function Notice({ tone = "info", children, className = "mt-4" }: { tone?: keyof typeof noticeTone; children: ReactNode; className?: string }) {
  if (!children) return null;
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-sm ring-1 ${noticeTone[tone]} ${className}`}>
      {children}
    </div>
  );
}

/** Кратко потвърждение долу на екрана. Скрива се само. */
export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  useEffect(() => {
    if (!text) return;
    const timer = window.setTimeout(() => done.current(), 5000);
    return () => window.clearTimeout(timer);
  }, [text]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-24 z-40 flex justify-center md:bottom-8">
      {text ? <p className="rounded-xl bg-slate-900 px-4 py-3 text-sm text-white shadow-xl">{text}</p> : null}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="mt-4 rounded-2xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500">{children}</p>;
}

/** Включване и изключване с едно докосване. */
export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (checked: boolean) => void; label: string; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center justify-between gap-4 rounded-xl bg-slate-50 px-4 py-3 text-left text-sm"
    >
      <span>
        <span className="block font-medium text-slate-950">{label}</span>
        {hint ? <span className="mt-0.5 block text-xs text-slate-500">{hint}</span> : null}
      </span>
      <span className={`relative h-6 w-11 shrink-0 rounded-full transition ${checked ? "bg-teal-700" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${checked ? "left-[1.375rem]" : "left-0.5"}`} />
      </span>
    </button>
  );
}

/** Прозорец за потвърждение. Escape и „Назад“ го затварят, фокусът остава вътре. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  busyLabel,
  danger = false,
  busy = false,
  disabled = false,
  error = "",
  onCancel,
  onConfirm,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  danger?: boolean;
  busy?: boolean;
  disabled?: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-2xl bg-white p-5 text-left shadow-xl backdrop:bg-slate-950/45"
    >
      <h2 className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 text-sm leading-relaxed text-slate-600">{children}</div>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <div className="mt-5 flex justify-end gap-2">
        <button type="button" disabled={busy} onClick={onCancel} className={btn.quiet}>
          Назад
        </button>
        <button type="button" disabled={busy || disabled} onClick={onConfirm} className={danger ? btn.danger : btn.primary}>
          {busy ? <Spinner /> : null}
          {busy ? (busyLabel ?? "Момент…") : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
