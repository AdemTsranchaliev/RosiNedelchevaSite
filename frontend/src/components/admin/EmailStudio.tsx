"use client";

import { useEffect, useState } from "react";
import { Loader, Spinner } from "@/components/Loader";
import { api } from "@/lib/session";
import { btn, fieldLabel, input, Notice, PageHeader } from "./ui";

type TemplateInfo = { id: string; group: string; name: string; description: string };
type Catalog = { configured: boolean; from: string; templates: TemplateInfo[] };
type Preview = TemplateInfo & { subject: string; html: string };

export function EmailStudio({ defaultTo }: { defaultTo: string }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [selected, setSelected] = useState("order-received");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [to, setTo] = useState(defaultTo);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [previewLoading, setPreviewLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api<Catalog>("/api/emails")
      .then((next) => {
        if (active) setCatalog(next);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Темплейтите не се заредиха.");
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setPreview(null);
    setPreviewLoading(true);
    api<Preview>(`/api/emails/${selected}`)
      .then((next) => {
        if (active) setPreview(next);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Прегледът не се зареди.");
      })
      .finally(() => {
        if (active) setPreviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selected]);

  async function sendTest(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNote("");
    setError("");
    try {
      await api(`/api/emails/${selected}/test`, { method: "POST", body: JSON.stringify({ to }) });
      setNote(`Тестът е изпратен до ${to}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Тестът не тръгна.");
    } finally {
      setBusy(false);
    }
  }

  const groups = catalog
    ? [...new Set(catalog.templates.map((item) => item.group))].map((group) => ({
        group,
        items: catalog.templates.filter((item) => item.group === group),
      }))
    : [];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Имейли" hint={`Писмата, които сайтът праща сам. Виж ги или си прати тест${catalog ? ` от ${catalog.from}` : ""}.`} />
      {catalog && !catalog.configured ? (
        <Notice tone="warning">Имейлът още не е свързан, затова тестът не може да излезе. Прегледът е готов.</Notice>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {note ? <Notice tone="success">{note}</Notice> : null}

      {catalogLoading ? <Loader label="Зареждаме писмата…" className="py-10" /> : (
      <div className="mt-6 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <label className={`lg:hidden ${fieldLabel}`}>
          Писмо
          <select className={input} value={selected} onChange={(event) => setSelected(event.target.value)}>
            {groups.map((group) => (
              <optgroup key={group.group} label={group.group}>
                {group.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
        <nav className="hidden space-y-4 lg:block" aria-label="Писма">
          {groups.map((group) => (
            <div key={group.group}>
              <p className="px-3 text-xs text-slate-500">{group.group}</p>
              <ul className="mt-1 space-y-1">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(item.id)}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                        selected === item.id ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200" : "text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {item.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        <div className="min-w-0">
          {preview ? (
            <>
              <div className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <p className="text-xs text-slate-500">{preview.description}</p>
                <p className="mt-1 text-sm font-medium text-slate-950">{preview.subject}</p>
              </div>
              <form onSubmit={sendTest} className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="email"
                  required
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="имейл за теста"
                  aria-label="Имейл за теста"
                  className="h-11 w-full min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm sm:w-auto sm:min-w-64 md:h-10"
                />
                <button
                  type="submit"
                  disabled={busy || !catalog?.configured}
                  className={btn.primary}
                >
                  {busy ? <Spinner /> : null}
                  {busy ? "Изпраща се…" : "Изпрати тест"}
                </button>
              </form>
              <iframe
                title={preview.subject}
                sandbox=""
                srcDoc={preview.html}
                className="mt-3 h-[760px] w-full rounded-2xl bg-[#f6f1e8] ring-1 ring-slate-200"
              />
            </>
          ) : previewLoading ? (
            <Loader label="Зарежда се прегледът…" className="justify-start py-6" />
          ) : null}
        </div>
      </div>
      )}
    </div>
  );
}
