"use client";

import { useEffect, useState } from "react";
import { useCatalog } from "@/lib/catalog";
import { formatPrice } from "@/lib/content";
import { api } from "@/lib/session";
import { FilterSelect, matches, Pager, SearchBox, usePaged } from "./ListControls";
import { BackLink, btn, card, ConfirmDialog, Empty, fieldLabel, input, listCard, Notice, PageHeader, Switch, Tabs, Toast } from "./ui";

export type Promotion = {
  id: number;
  name: string;
  description: string;
  percent: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  productIds?: number[];
};
export type PromoCode = {
  id: number;
  code: string;
  percent: number;
  used: number;
  maxUses: number;
  expiresAt: string | null;
  isActive: boolean;
};
export type SiteBanner = { text: string; href: string; isActive: boolean };
export type Subscriber = { id: number; email: string; createdAt: string };
export type EmailCampaign = {
  id: number;
  subject: string;
  body: string;
  recipients: number;
  status: string;
  createdAt: string;
};
type OrderLine = { title: string; price: number; quantity: number };
type OrderEvent = { status: string; note: string; at: string };
type ShopOrder = {
  number: string;
  customerName: string;
  phone: string;
  email: string;
  isTest?: boolean;
  city: string;
  address: string;
  note: string;
  total: number;
  promoCode?: string | null;
  discountPercent?: number;
  status: string;
  paymentMethod?: string;
  paymentStatus?: string | null;
  trackingCode?: string | null;
  createdAt: string;
  items: OrderLine[];
  history?: OrderEvent[];
};

const reportStatus: Record<string, string> = {
  new: "Нова",
  confirmed: "Потвърдена",
  shipped: "Изпратена",
  completed: "Завършена",
  cancelled: "Отказана",
  unclaimed: "Непотърсена",
  returned: "Върната",
};

const field = input;
const button = btn.primary;

function dayStamp(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function rangeFor(preset: string) {
  const today = new Date();
  const to = dayStamp(today);
  if (preset === "today") return { from: to, to };
  if (preset === "7") {
    const from = new Date(today);
    from.setDate(today.getDate() - 6);
    return { from: dayStamp(from), to };
  }
  if (preset === "30") {
    const from = new Date(today);
    from.setDate(today.getDate() - 29);
    return { from: dayStamp(from), to };
  }
  if (preset === "month") return { from: dayStamp(new Date(today.getFullYear(), today.getMonth(), 1)), to };
  return { from: "", to: "" };
}

function money(value: number) {
  return `${value.toFixed(2).replace(".", ",")} €`;
}

function esc(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function isTestOrder(order: ShopOrder) {
  return order.isTest === true || order.email.trim().toLowerCase() === "admin@rosinedelcheva.com";
}

export function Reports({ orders: allOrders }: { orders: ShopOrder[] }) {
  const orders = allOrders.filter((order) => !isTestOrder(order));
  const initial = rangeFor("30");
  const [preset, setPreset] = useState("30");
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);

  function applyPreset(next: string) {
    setPreset(next);
    const range = rangeFor(next);
    setFrom(range.from);
    setTo(range.to);
  }

  const period = orders.filter((order) => {
    const day = dayStamp(new Date(order.createdAt));
    if (from && day < from) return false;
    if (to && day > to) return false;
    return true;
  });
  const paid = period.filter((order) => order.status !== "cancelled" && order.status !== "returned" && order.paymentStatus !== "unpaid");
  const [tableQuery, setTableQuery] = useState("");
  const [tableStatus, setTableStatus] = useState("all");
  const tableRows = period.filter(
    (order) =>
      (tableStatus === "all" || order.status === tableStatus) &&
      matches(tableQuery, order.number, order.customerName, order.city),
  );
  const tablePaged = usePaged(tableRows, [from, to, tableQuery, tableStatus]);
  const revenue = paid.reduce((sum, order) => sum + order.total, 0);
  const average = paid.length ? revenue / paid.length : 0;
  const cities = new Map<string, { total: number; count: number }>();
  for (const order of paid) {
    const current = cities.get(order.city) ?? { total: 0, count: 0 };
    cities.set(order.city, { total: current.total + order.total, count: current.count + 1 });
  }
  const cityRows = [...cities.entries()].sort((a, b) => b[1].total - a[1].total);
  const cityMax = cityRows[0]?.[1].total ?? 1;
  const statuses = Object.keys(reportStatus).map((status) => ({
    status,
    count: period.filter((order) => order.status === status).length,
  })).filter((item) => item.count > 0);

  function download() {
    const periodLabel = from && to ? `${from.split("-").reverse().join(".")} – ${to.split("-").reverse().join(".")}` : "Всички поръчки";
    const rows = period
      .map(
        (order) => `<tr>
          <td>${esc(new Date(order.createdAt).toLocaleDateString("bg-BG"))}</td>
          <td>${esc(order.number)}</td>
          <td>${esc(order.customerName)}</td>
          <td>${esc(order.city)}</td>
          <td>${esc(reportStatus[order.status] ?? order.status)}</td>
          <td class="num">${esc(money(order.total))}</td>
        </tr>`,
      )
      .join("");
    const html = `<!DOCTYPE html><html lang="bg"><head><meta charset="utf-8"><title>Отчет ${esc(periodLabel)}</title>
      <style>
        body{margin:0;background:#f6f1e8;color:#4e453e;font:15px/1.5 Georgia,serif}
        main{max-width:760px;margin:32px auto;background:#fffdf8;padding:36px 40px}
        h1{font-weight:500;font-size:32px;margin:0}
        .meta{color:#8d8176;margin:6px 0 22px}
        .stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:0 0 22px}
        .stats div{background:#efe6d8;border-radius:12px;padding:12px 14px}
        .stats span{display:block;font:11px/1.4 "Segoe UI",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8f7350}
        .stats strong{font-size:20px;font-weight:500}
        h2{font-size:16px;font-weight:500;margin:22px 0 8px}
        ul{margin:0;padding:0;list-style:none}
        li{display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(78,69,62,.12)}
        table{width:100%;border-collapse:collapse;margin-top:8px}
        th{text-align:left;font:11px/1.4 "Segoe UI",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8d8176;padding:8px 6px;border-bottom:1px solid rgba(78,69,62,.2)}
        td{padding:8px 6px;border-bottom:1px solid rgba(78,69,62,.08)}
        .num,th:last-child{text-align:right}
        @media print{body{background:#fff}main{margin:0;max-width:none}}
      </style></head><body><main>
        <h1>Отчет</h1>
        <p class="meta">${esc(periodLabel)} · Росица Неделчева</p>
        <section class="stats">
          <div><span>Оборот</span><strong>${esc(money(revenue))}</strong></div>
          <div><span>Поръчки</span><strong>${paid.length}</strong></div>
          <div><span>Средна</span><strong>${esc(money(average))}</strong></div>
          <div><span>Отказани</span><strong>${period.length - paid.length}</strong></div>
        </section>
        <h2>По град</h2>
        <ul>${cityRows.map(([city, value]) => `<li><span>${esc(city)}</span><span>${value.count} · ${esc(money(value.total))}</span></li>`).join("") || "<li>Няма оборот</li>"}</ul>
        <h2>Поръчки</h2>
        <table><thead><tr><th>Дата</th><th>Номер</th><th>Клиент</th><th>Град</th><th>Статус</th><th>Сума</th></tr></thead><tbody>${rows}</tbody></table>
      </main></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `otchet-${from || "vsichki"}-${to || "dnes"}.html`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const presets = [
    { id: "today", label: "Днес" },
    { id: "7", label: "7 дни" },
    { id: "30", label: "30 дни" },
    { id: "month", label: "Този месец" },
    { id: "all", label: "Всички" },
  ];

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Отчети" hint="Избери период. Файлът е готов за четене и печат. Тестовите поръчки не влизат.">
        <button type="button" onClick={download} disabled={period.length === 0} className={button}>
          Изтегли отчета
        </button>
      </PageHeader>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Tabs label="Период" value={preset} onChange={applyPreset} options={presets} />
        <label className="flex items-center gap-2 text-sm text-slate-500">
          От
          <input type="date" value={from} onChange={(event) => { setPreset("custom"); setFrom(event.target.value); }} className="h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 md:h-10" />
        </label>
        <label className="flex items-center gap-2 text-sm text-slate-500">
          До
          <input type="date" value={to} onChange={(event) => { setPreset("custom"); setTo(event.target.value); }} className="h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 md:h-10" />
        </label>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Оборот" value={money(revenue)} />
        <Stat label="Поръчки" value={String(paid.length)} />
        <Stat label="Средна" value={money(average)} />
        <Stat label="Отказани и върнати" value={String(period.length - paid.length)} />
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <article className={card}>
          <h2 className="text-base font-semibold">По град</h2>
          {cityRows.length === 0 ? <p className="mt-3 text-sm text-slate-500">Няма оборот в периода.</p> : (
            <ul className="mt-4 space-y-3">
              {cityRows.map(([city, value]) => (
                <li key={city}>
                  <div className="flex justify-between text-sm">
                    <span>{city}</span>
                    <span className="tabular-nums">{value.count} · {money(value.total)}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                    <div className="h-1.5 rounded-full bg-[#1f6f73]" style={{ width: `${(value.total / cityMax) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
        <article className={card}>
          <h2 className="text-base font-semibold">По статус</h2>
          {statuses.length === 0 ? <p className="mt-3 text-sm text-slate-500">Няма поръчки в периода.</p> : (
            <ul className="mt-4 space-y-2 text-sm">
              {statuses.map((item) => (
                <li key={item.status} className="flex justify-between">
                  <span>{reportStatus[item.status]}</span>
                  <span className="tabular-nums">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        <SearchBox value={tableQuery} onChange={setTableQuery} placeholder="Търсене в поръчките за периода" className="min-w-56 flex-1" />
        <FilterSelect
          label="Статус"
          value={tableStatus}
          onChange={setTableStatus}
          options={[{ id: "all", label: "Всички статуси" }, ...Object.entries(reportStatus).map(([id, label]) => ({ id, label }))]}
        />
      </div>
      <div className="mt-3 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
        <ul className="divide-y divide-slate-100 md:hidden">
          {tableRows.length === 0 ? (
            <li className="px-4 py-8 text-center text-sm text-slate-500">Няма поръчки за този период.</li>
          ) : tablePaged.items.map((order) => (
            <li key={order.number} className="px-4 py-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{order.number}</p>
                  <p className="break-words text-[11px] text-slate-500">
                    {new Date(order.createdAt).toLocaleDateString("bg-BG")} · {order.customerName} · {order.city}
                  </p>
                </div>
                <p className="shrink-0 tabular-nums">{money(order.total)}</p>
              </div>
              <p className="mt-1 text-xs text-slate-600">{order.paymentStatus === "unpaid" ? "Чака плащане" : reportStatus[order.status] ?? order.status}</p>
            </li>
          ))}
        </ul>
        <table className="hidden w-full text-left text-sm md:table">
          <thead className="bg-slate-50 text-[11px] text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">Поръчка</th>
              <th className="px-3 py-2 font-medium">Клиент</th>
              <th className="px-3 py-2 font-medium">Град</th>
              <th className="px-3 py-2 font-medium">Статус</th>
              <th className="px-4 py-2 text-right font-medium">Сума</th>
            </tr>
          </thead>
          <tbody>
            {tableRows.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">Няма поръчки за този период.</td></tr>
            ) : tablePaged.items.map((order) => (
              <tr key={order.number} className="border-t border-slate-100">
                <td className="px-4 py-2.5">
                  <p className="font-medium">{order.number}</p>
                  <p className="text-[11px] text-slate-500">{new Date(order.createdAt).toLocaleDateString("bg-BG")}</p>
                </td>
                <td className="px-3 py-2.5">{order.customerName}</td>
                <td className="px-3 py-2.5 text-slate-600">{order.city}</td>
                <td className="px-3 py-2.5">{order.paymentStatus === "unpaid" ? "Чака плащане" : reportStatus[order.status] ?? order.status}</td>
                <td className="px-4 py-2.5 text-right tabular-nums">{money(order.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager paged={tablePaged} unit="поръчки" />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <article className={card}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-slate-950 sm:text-2xl">{value}</p>
    </article>
  );
}

function promoPhase(item: Promotion) {
  if (!item.isActive) return "paused" as const;
  const now = Date.now();
  if (now < new Date(item.startsAt).getTime()) return "soon" as const;
  if (now > new Date(item.endsAt).getTime()) return "ended" as const;
  return "live" as const;
}

const promoPhaseLabel = {
  live: "Тече сега",
  soon: "Предстои",
  ended: "Изтекла",
  paused: "Спряна",
};

const promoPhaseStyle = {
  live: "bg-teal-50 text-teal-800",
  soon: "bg-sky-50 text-sky-800",
  ended: "bg-slate-100 text-slate-500",
  paused: "bg-rose-50 text-rose-800",
};

function localInput(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function periodLabel(item: Promotion) {
  const format = (iso: string) => new Date(iso).toLocaleString("bg-BG", { dateStyle: "medium", timeStyle: "short" });
  return `${format(item.startsAt)} – ${format(item.endsAt)}`;
}

function scopeText(item: Promotion, products: { id: number; name: string }[]) {
  const ids = item.productIds ?? [];
  if (ids.length === 0) return "Върху всички продукти";
  const names = ids.map((id) => products.find((product) => product.id === id)?.name).filter(Boolean);
  return names.length ? names.join(" · ") : "Избрани продукти";
}

export function Promotions({
  items,
  products,
  onChange,
}: {
  items: Promotion[];
  products: { id: number; name: string; price: number }[];
  onChange: () => Promise<void>;
}) {
  const [draft, setDraft] = useState<Promotion | null>(null);
  const [scope, setScope] = useState<"all" | "picked">("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function blank(): Promotion {
    const start = new Date();
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 14 * 86400000);
    return { id: 0, name: "", description: "", percent: 10, startsAt: start.toISOString(), endsAt: end.toISOString(), isActive: true, productIds: [] };
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    if (new Date(draft.endsAt) <= new Date(draft.startsAt)) {
      setError("Краят трябва да е след началото.");
      return;
    }
    const productIds = scope === "all" ? [] : draft.productIds ?? [];
    if (scope === "picked" && productIds.length === 0) {
      setError("Избери поне един продукт.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const path = draft.id ? `/api/promotions/${draft.id}` : "/api/promotions";
      await api(path, { method: draft.id ? "PUT" : "POST", body: JSON.stringify({ ...draft, productIds }) });
      setDraft(null);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Промоцията не се записа.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item: Promotion) {
    setError("");
    try {
      await api(`/api/promotions/${item.id}`, { method: "PUT", body: JSON.stringify({ ...item, isActive: !item.isActive }) });
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Статусът не се смени.");
    }
  }

  const ordered = [...items].sort((a, b) => {
    const rank = { live: 0, soon: 1, paused: 2, ended: 3 };
    return rank[promoPhase(a)] - rank[promoPhase(b)] || +new Date(b.startsAt) - +new Date(a.startsAt);
  });
  const live = ordered.filter((item) => promoPhase(item) === "live");
  const [promoQuery, setPromoQuery] = useState("");
  const [promoPhaseFilter, setPromoPhaseFilter] = useState<"all" | ReturnType<typeof promoPhase>>("all");
  const promoRows = ordered.filter(
    (item) => (promoPhaseFilter === "all" || promoPhase(item) === promoPhaseFilter) && matches(promoQuery, item.name, item.description, item.percent),
  );
  const promoPaged = usePaged(promoRows, [promoQuery, promoPhaseFilter]);

  function openDraft(item: Promotion) {
    setError("");
    setScope((item.productIds ?? []).length ? "picked" : "all");
    setDraft(item);
  }

  if (draft) {
    const picked = scope === "all" ? products : products.filter((product) => (draft.productIds ?? []).includes(product.id));
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink onClick={() => { setDraft(null); setScope("all"); }}>Всички промоции</BackLink>
        <h1 className="mt-2 text-3xl">{draft.id ? "Редакция" : "Нова промоция"}</h1>
        <form onSubmit={save} className={`mt-5 space-y-5 ${card}`}>
          <label className={fieldLabel}>
            Име
            <input className={field} required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} placeholder="Есенна грижа" />
          </label>
          <label className={fieldLabel}>
            Описание
            <textarea className={field} rows={3} value={draft.description} onChange={(event) => setDraft({ ...draft, description: event.target.value })} placeholder="Какво вижда клиентът" />
          </label>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={fieldLabel}>
              Отстъпка %
              <input className={field} type="number" min={1} max={90} required value={draft.percent} onChange={(event) => setDraft({ ...draft, percent: Number(event.target.value) })} />
            </label>
            <label className={fieldLabel}>
              Начало
              <input className={field} type="datetime-local" required value={localInput(draft.startsAt)} onChange={(event) => setDraft({ ...draft, startsAt: new Date(event.target.value).toISOString() })} />
            </label>
            <label className={fieldLabel}>
              Край
              <input className={field} type="datetime-local" required value={localInput(draft.endsAt)} onChange={(event) => setDraft({ ...draft, endsAt: new Date(event.target.value).toISOString() })} />
            </label>
          </div>
          <Switch checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} label="Промоцията е пусната" hint={draft.isActive ? "Работи в избрания период." : "Спряна. Клиентите не я виждат."} />
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium text-slate-700">Върху кои продукти</legend>
            <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm">
              <input type="radio" name="scope" checked={scope === "all"} onChange={() => { setScope("all"); setDraft({ ...draft, productIds: [] }); }} />
              Всички продукти
            </label>
            <label className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-3 text-sm">
              <input type="radio" name="scope" checked={scope === "picked"} onChange={() => setScope("picked")} />
              Избрани продукти
            </label>
            {scope === "picked" ? (
              <ul className="space-y-1 pl-1">
                {products.map((product) => {
                  const checked = (draft.productIds ?? []).includes(product.id);
                  return (
                    <li key={product.id}>
                      <label className="flex items-center gap-2 px-2 py-1.5 text-sm">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const current = draft.productIds ?? [];
                            setDraft({
                              ...draft,
                              productIds: checked ? current.filter((id) => id !== product.id) : [...current, product.id],
                            });
                          }}
                        />
                        {product.name || "Без име"}
                        <span className="text-slate-400">{product.price.toFixed(2).replace(".", ",")} €</span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </fieldset>
          <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            {picked.length === 0 ? (
              <p>Няма избрани продукти.</p>
            ) : (
              picked.map((product) => {
                const next = Math.round(product.price * (100 - draft.percent)) / 100;
                return (
                  <p key={product.id}>
                    {product.name || "Без име"} {product.price.toFixed(2).replace(".", ",")} € → <span className="font-medium text-slate-950">{next.toFixed(2).replace(".", ",")} €</span>
                  </p>
                );
              })
            )}
          </div>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <SaveRow busy={busy} onCancel={() => setDraft(null)} />
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Промоции" hint={live.length ? `${live.length} ${live.length === 1 ? "тече" : "текат"} в момента. Отстъпката се прилага сама.` : "В момента няма активна промоция."}>
        <button type="button" onClick={() => openDraft(blank())} className={button}>
          Нова промоция
        </button>
      </PageHeader>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {ordered.length === 0 ? (
        <Empty>Няма промоции.</Empty>
      ) : (
        <>
        <div className="mt-5 flex flex-wrap gap-2">
          <SearchBox value={promoQuery} onChange={setPromoQuery} placeholder="Търсене по име" className="min-w-48 flex-1" />
          <FilterSelect
            label="Състояние"
            value={promoPhaseFilter}
            onChange={setPromoPhaseFilter}
            options={[{ id: "all", label: "Всички" }, ...(Object.keys(promoPhaseLabel) as (keyof typeof promoPhaseLabel)[]).map((id) => ({ id, label: promoPhaseLabel[id] }))]}
          />
        </div>
        {promoRows.length === 0 ? <Empty>Няма промоции за този филтър.</Empty> : null}
        <ul className="mt-3 space-y-3">
          {promoPaged.items.map((item) => {
            const phase = promoPhase(item);
            return (
              <li key={item.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-base font-medium text-slate-950">{item.name || "Без име"}</p>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${promoPhaseStyle[phase]}`}>{promoPhaseLabel[phase]}</span>
                    </div>
                    {item.description ? <p className="mt-1 text-sm text-slate-600">{item.description}</p> : null}
                    <p className="mt-2 text-xs text-slate-500">{periodLabel(item)}</p>
                    <p className="mt-1 text-xs text-[#1f6f73]">{scopeText(item, products)}</p>
                  </div>
                  <p className="text-2xl font-semibold tabular-nums tracking-tight text-slate-950">−{item.percent}%</p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button type="button" onClick={() => openDraft({ ...item, productIds: item.productIds ?? [] })} className={btn.secondary}>Редактирай</button>
                  <button type="button" onClick={() => toggle(item)} className={btn.secondary}>{item.isActive ? "Спри" : "Пусни"}</button>
                </div>
              </li>
            );
          })}
        </ul>
        <Pager paged={promoPaged} unit="промоции" />
        </>
      )}
    </div>
  );
}

function codePhase(item: PromoCode) {
  if (!item.isActive) return "paused" as const;
  if (item.expiresAt && Date.now() > new Date(item.expiresAt).getTime()) return "ended" as const;
  if (item.used >= item.maxUses) return "spent" as const;
  return "live" as const;
}

const codePhaseLabel = { live: "Валиден", ended: "Изтекъл", spent: "Изчерпан", paused: "Спрян" };

function CodeIcon({ name, className = "h-4 w-4" }: { name: "ticket" | "check" | "clock" | "ban" | "pause" | "copy" | "edit" | "percent" | "calendar" | "users"; className?: string }) {
  const path: Record<typeof name, string> = {
    ticket: "M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z",
    check: "M5 12.5 9.2 17 19 7",
    clock: "M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    ban: "M6 6l12 12M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z",
    pause: "M9 7v10M15 7v10",
    copy: "M8 8V5.5A1.5 1.5 0 0 1 9.5 4h9A1.5 1.5 0 0 1 20 5.5v9a1.5 1.5 0 0 1-1.5 1.5H16M5.5 8h9A1.5 1.5 0 0 1 16 9.5v9A1.5 1.5 0 0 1 14.5 20h-9A1.5 1.5 0 0 1 4 18.5v-9A1.5 1.5 0 0 1 5.5 8z",
    edit: "M4 20h4l10.2-10.2a1.6 1.6 0 0 0 0-2.3l-1.7-1.7a1.6 1.6 0 0 0-2.3 0L4 16v4z",
    percent: "M7.5 16.5 16.5 7.5M8 8.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4zM16 17.9a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4z",
    calendar: "M7 4v3M17 4v3M5 9h14M6.5 6h11A1.5 1.5 0 0 1 19 7.5v11A1.5 1.5 0 0 1 17.5 20h-11A1.5 1.5 0 0 1 5 18.5v-11A1.5 1.5 0 0 1 6.5 6z",
    users: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4.5 19a4.5 4.5 0 0 1 9 0M16 11.2a2.4 2.4 0 1 0 0-4.4M16.2 19a4.2 4.2 0 0 0-2-3.5",
  };
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d={path[name]} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
const codePhaseStyle = {
  live: "bg-teal-50 text-teal-800",
  ended: "bg-slate-100 text-slate-500",
  spent: "bg-amber-50 text-amber-900",
  paused: "bg-rose-50 text-rose-800",
};

export function Codes({ items, onChange }: { items: PromoCode[]; onChange: () => Promise<void> }) {
  const [draft, setDraft] = useState<PromoCode | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState<number | null>(null);
  const price = useCatalog().price;

  function blank(): PromoCode {
    const end = new Date();
    end.setMonth(end.getMonth() + 2);
    end.setMinutes(0, 0, 0);
    return { id: 0, code: "", percent: 10, used: 0, maxUses: 50, expiresAt: end.toISOString(), isActive: true };
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!draft || busy) return;
    if (!draft.code.trim()) {
      setError("Напиши кода.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const path = draft.id ? `/api/promo-codes/${draft.id}` : "/api/promo-codes";
      await api(path, { method: draft.id ? "PUT" : "POST", body: JSON.stringify({ ...draft, code: draft.code.trim().toUpperCase() }) });
      setDraft(null);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Кодът не се записа.");
    } finally {
      setBusy(false);
    }
  }

  async function toggle(item: PromoCode) {
    setError("");
    try {
      await api(`/api/promo-codes/${item.id}`, { method: "PUT", body: JSON.stringify({ ...item, isActive: !item.isActive }) });
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Статусът не се смени.");
    }
  }

  async function copy(item: PromoCode) {
    try {
      await navigator.clipboard.writeText(item.code);
    } catch {
      const field = document.createElement("textarea");
      field.value = item.code;
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(item.id);
    window.setTimeout(() => setCopied((current) => (current === item.id ? null : current)), 1600);
  }

  const ordered = [...items].sort((a, b) => {
    const rank = { live: 0, paused: 1, spent: 2, ended: 3 };
    return rank[codePhase(a)] - rank[codePhase(b)];
  });
  const live = ordered.filter((item) => codePhase(item) === "live");
  const [codeQuery, setCodeQuery] = useState("");
  const [codePhaseFilter, setCodePhaseFilter] = useState<"all" | ReturnType<typeof codePhase>>("all");
  const codeRows = ordered.filter(
    (item) => (codePhaseFilter === "all" || codePhase(item) === codePhaseFilter) && matches(codeQuery, item.code, item.percent),
  );
  const codePaged = usePaged(codeRows, [codeQuery, codePhaseFilter]);

  if (draft) {
    const next = Math.round(price * (100 - draft.percent)) / 100;
    const left = Math.max(0, draft.maxUses - draft.used);
    return (
      <div className="mx-auto max-w-2xl">
        <BackLink onClick={() => setDraft(null)}>Всички кодове</BackLink>
        <h1 className="mt-2 text-3xl">{draft.id ? draft.code || "Редакция" : "Нов код"}</h1>
        <form onSubmit={save} className={`mt-5 space-y-5 ${card}`}>
          <label className={fieldLabel}>
            Код
            <input className={`${field} font-medium tracking-[0.14em]`} required value={draft.code} onChange={(event) => setDraft({ ...draft, code: event.target.value.toUpperCase() })} placeholder="GRIZHA10" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={fieldLabel}>
              Отстъпка %
              <input className={field} type="number" min={1} max={90} required value={draft.percent} onChange={(event) => setDraft({ ...draft, percent: Number(event.target.value) })} />
            </label>
            <label className={fieldLabel}>
              Валиден до
              <input
                className={field}
                type="datetime-local"
                value={draft.expiresAt ? localInput(draft.expiresAt) : ""}
                onChange={(event) => setDraft({ ...draft, expiresAt: event.target.value ? new Date(event.target.value).toISOString() : null })}
              />
            </label>
          </div>
          {draft.id ? null : (
            <label className={fieldLabel}>
              Колко пъти може да се ползва
              <input className={field} type="number" min={1} required value={draft.maxUses} onChange={(event) => setDraft({ ...draft, maxUses: Number(event.target.value) })} />
            </label>
          )}
          <Switch checked={draft.isActive} onChange={(isActive) => setDraft({ ...draft, isActive })} label="Кодът е активен" hint={draft.isActive ? "Клиентите могат да го ползват." : "Спрян. Няма да се приеме при поръчка."} />
          <div className="grid gap-2 sm:grid-cols-2">
            <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <CodeIcon name="percent" className="h-4 w-4 text-[#1f6f73]" />
              {formatPrice(price)} → <span className="font-medium text-slate-950">{formatPrice(next)}</span>
            </p>
            <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <CodeIcon name="users" className="h-4 w-4 text-[#1f6f73]" />
              {draft.id ? `${draft.used} използвани · ${left} остават` : `Лимит ${draft.maxUses}`}
            </p>
          </div>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <SaveRow busy={busy} onCancel={() => setDraft(null)} />
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Промокодове" hint={live.length ? `${live.length} ${live.length === 1 ? "код е валиден" : "кода са валидни"}. Клиентът въвежда кода при поръчка.` : "В момента няма валиден код."}>
        <button type="button" onClick={() => { setError(""); setDraft(blank()); }} className={button}>
          Нов код
        </button>
      </PageHeader>
      {error ? <Notice tone="error">{error}</Notice> : null}
      {ordered.length === 0 ? (
        <Empty>Няма промокодове.</Empty>
      ) : (
        <>
        <div className="mt-5 flex flex-wrap gap-2">
          <SearchBox value={codeQuery} onChange={setCodeQuery} placeholder="Търсене по код" className="min-w-48 flex-1" />
          <FilterSelect
            label="Състояние"
            value={codePhaseFilter}
            onChange={setCodePhaseFilter}
            options={[{ id: "all", label: "Всички" }, ...(Object.keys(codePhaseLabel) as (keyof typeof codePhaseLabel)[]).map((id) => ({ id, label: codePhaseLabel[id] }))]}
          />
        </div>
        {codeRows.length === 0 ? <Empty>Няма кодове за този филтър.</Empty> : null}
        <ul className="mt-3 space-y-3">
          {codePaged.items.map((item) => {
            const phase = codePhase(item);
            const used = Math.min(item.maxUses, item.used);
            const width = item.maxUses > 0 ? Math.min(100, (used / item.maxUses) * 100) : 0;
            return (
              <li key={item.id} className="rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="flex items-start gap-3">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${phase === "live" ? "bg-teal-50 text-[#1f6f73]" : "bg-slate-100 text-slate-500"}`}>
                    <CodeIcon name="ticket" className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium tracking-[0.12em] text-slate-950">{item.code}</p>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${codePhaseStyle[phase]}`}>
                          <CodeIcon name={phase === "live" ? "check" : phase === "ended" ? "clock" : phase === "spent" ? "ban" : "pause"} className="h-3 w-3" />
                          {codePhaseLabel[phase]}
                        </span>
                      </div>
                      <p className="inline-flex items-center gap-1 text-2xl font-semibold tabular-nums tracking-tight text-slate-950">
                        −{item.percent}%
                      </p>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1.5">
                        <CodeIcon name="calendar" className="h-3.5 w-3.5" />
                        {item.expiresAt ? new Date(item.expiresAt).toLocaleString("bg-BG", { dateStyle: "medium", timeStyle: "short" }) : "Без краен срок"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <CodeIcon name="users" className="h-3.5 w-3.5" />
                        {item.used} от {item.maxUses}
                      </span>
                    </div>
                    <div className="mt-3 h-1.5 max-w-xs overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#1f6f73]" style={{ width: `${width}%` }} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button type="button" onClick={() => { setError(""); setDraft(item); }} className={btn.secondary}>
                        <CodeIcon name="edit" className="h-3.5 w-3.5" />
                        Редактирай
                      </button>
                      <button type="button" onClick={() => copy(item)} className={btn.secondary}>
                        <CodeIcon name="copy" className="h-3.5 w-3.5" />
                        {copied === item.id ? "Копиран" : "Копирай"}
                      </button>
                      <button type="button" onClick={() => toggle(item)} className={btn.secondary}>
                        <CodeIcon name={item.isActive ? "pause" : "check"} className="h-3.5 w-3.5" />
                        {item.isActive ? "Спри" : "Пусни"}
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <Pager paged={codePaged} unit="кода" />
        </>
      )}
    </div>
  );
}

const campaignStatus: Record<string, string> = {
  sent: "изпратено",
  partial: "частично",
  failed: "не тръгна",
  empty: "няма абонати",
  saved: "записано",
};

type MailTemplate = { id: string; group: string; name: string; description: string };
type MailCatalog = { configured: boolean; templates: MailTemplate[] };
type MailPreview = MailTemplate & { subject: string; html: string };

export function Newsletter({
  subscribers,
  campaigns,
  onChange,
}: {
  subscribers: Subscriber[];
  campaigns: EmailCampaign[];
  onChange: () => Promise<void>;
}) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [template, setTemplate] = useState("november-20");
  const [catalog, setCatalog] = useState<MailCatalog | null>(null);
  const [preview, setPreview] = useState<MailPreview | null>(null);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [view, setView] = useState<"write" | "people" | "sent">("write");
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState<Subscriber | null>(null);
  const [subscriberQuery, setSubscriberQuery] = useState("");
  const foundSubscribers = subscribers.filter((person) => matches(subscriberQuery, person.email));
  const subscriberPaged = usePaged(foundSubscribers, subscriberQuery);
  const campaignPaged = usePaged(campaigns);
  const templates = (catalog?.templates ?? []).filter((item) => item.group === "Кампании");
  const selected = templates.find((item) => item.id === template) ?? templates[0];

  useEffect(() => {
    let active = true;
    api<MailCatalog>("/api/emails")
      .then((next) => {
        if (active) setCatalog(next);
      })
      .catch(() => {
        if (active) setCatalog({ configured: false, templates: [] });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setPreview(null);
    api<MailPreview>(`/api/emails/${template}`)
      .then((next) => {
        if (active) setPreview(next);
      })
      .catch(() => {
        if (active) setPreview(null);
      });
    return () => {
      active = false;
    };
  }, [template]);

  async function removeSubscriber(person: Subscriber) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/newsletter/${person.id}`, { method: "DELETE" });
      setLeaving(null);
      setNote(`${person.email} е отписан.`);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Абонатът не се отписа.");
    } finally {
      setBusy(false);
    }
  }

  async function send() {
    setBusy(true);
    setNote("");
    setError("");
    try {
      const campaign = await api<EmailCampaign>("/api/campaigns", {
        method: "POST",
        body: JSON.stringify({ template, subject, body }),
      });
      setAsking(false);
      if (template === "custom") {
        setSubject("");
        setBody("");
      }
      setNote(
        campaign.status === "empty"
          ? "Няма абонати, към които да тръгне писмото."
          : campaign.status === "failed"
            ? "Писмото не тръгна."
            : campaign.status === "partial"
              ? `Изпратено до ${campaign.recipients} от ${subscribers.length} абоната.`
              : `Изпратено до ${campaign.recipients} абоната.`,
      );
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Писмото не тръгна.");
    } finally {
      setBusy(false);
    }
  }

  const label = preview?.subject || subject.trim() || "писмото";

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader title="Бюлетин" hint="Писмата отиват само до хората, записани за бюлетина." />
      <Tabs
        label="Изглед"
        value={view}
        onChange={setView}
        options={[
          { id: "write", label: "Ново писмо" },
          { id: "people", label: "Абонати", count: subscribers.length },
          { id: "sent", label: "Изпратени", count: campaigns.length },
        ]}
        className="mt-5 w-fit"
      />
      {error && !asking && !leaving ? <Notice tone="error">{error}</Notice> : null}

      {view === "write" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setError("");
            setAsking(true);
          }}
          className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]"
        >
          <div className={`grid gap-4 ${card}`}>
            <label className={fieldLabel}>
              Шаблон
              <select className={field} value={template} onChange={(event) => setTemplate(event.target.value)}>
                {(templates.length ? templates : [{ id: "november-20", name: "20% до края на декември" }, { id: "custom", name: "Свой текст" }]).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            {selected ? <p className="text-sm text-slate-500">{selected.description}</p> : null}
            {template === "custom" ? (
              <>
                <label className={fieldLabel}>
                  Тема
                  <input className={field} required value={subject} onChange={(event) => setSubject(event.target.value)} />
                </label>
                <label className={fieldLabel}>
                  Текст
                  <textarea className={field} required rows={8} value={body} onChange={(event) => setBody(event.target.value)} />
                </label>
                <p className="text-sm text-slate-500">Прегледът е примерен. Изпраща се темата и текстът, които напишеш.</p>
              </>
            ) : null}
            {catalog && !catalog.configured ? <Notice tone="warning" className="">Имейлът още не е свързан, затова писмото не може да излезе. Прегледът е готов.</Notice> : null}
            {subscribers.length === 0 ? <p className="text-sm text-slate-500">Още няма абонати.</p> : null}
            <button className={button} type="submit" disabled={busy || !catalog?.configured || subscribers.length === 0}>
              Изпрати до {subscribers.length} {subscribers.length === 1 ? "абонат" : "абоната"}
            </button>
          </div>
          <div className="min-w-0">
            {preview ? (
              <>
                <p className="text-sm text-slate-500">
                  Тема: <span className="font-medium text-slate-950">{preview.subject}</span>
                </p>
                <iframe title={preview.subject} sandbox="" srcDoc={preview.html} className="mt-2 h-[600px] w-full rounded-2xl bg-[#f6f1e8] ring-1 ring-slate-200" />
              </>
            ) : (
              <p className="text-sm text-slate-500">Зарежда се прегледът…</p>
            )}
          </div>
        </form>
      ) : null}

      {view === "people" ? (
        <>
          <SearchBox value={subscriberQuery} onChange={setSubscriberQuery} placeholder="Търсене по имейл" className="mt-4" />
          {foundSubscribers.length === 0 ? (
            <Empty>{subscribers.length === 0 ? "Още няма абонати." : "Няма абонати за това търсене."}</Empty>
          ) : (
            <ul className={`mt-3 ${listCard}`}>
              {subscriberPaged.items.map((person) => (
                <li key={person.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm sm:px-5">
                  <span className="min-w-0 break-all">{person.email}</span>
                  <button type="button" onClick={() => { setError(""); setLeaving(person); }} className={btn.quiet}>
                    Отпиши
                  </button>
                </li>
              ))}
            </ul>
          )}
          <Pager paged={subscriberPaged} unit="абоната" />
        </>
      ) : null}

      {view === "sent" ? (
        campaigns.length === 0 ? (
          <Empty>Още не е изпращано писмо.</Empty>
        ) : (
          <>
            <ul className={`mt-4 ${listCard}`}>
              {campaignPaged.items.map((campaign) => (
                <li key={campaign.id} className="px-4 py-3 text-sm sm:px-5">
                  <p className="font-medium text-slate-950">{campaign.subject}</p>
                  <p className="text-slate-500">
                    {new Date(campaign.createdAt).toLocaleDateString("bg-BG")} · {campaign.recipients} получателя · {campaignStatus[campaign.status] ?? campaign.status}
                  </p>
                </li>
              ))}
            </ul>
            <Pager paged={campaignPaged} unit="писма" />
          </>
        )
      ) : null}

      {asking ? (
        <ConfirmDialog title="Изпращане на писмо" confirmLabel="Изпрати" busyLabel="Изпраща се…" busy={busy} error={error} onCancel={() => { setAsking(false); setError(""); }} onConfirm={send}>
          „{template === "custom" ? subject.trim() : label}“ ще отиде до {subscribers.length} {subscribers.length === 1 ? "абонат" : "абоната"}. Изпратеното не може да се върне.
        </ConfirmDialog>
      ) : null}
      {leaving ? (
        <ConfirmDialog title="Отписване от бюлетина" confirmLabel="Отпиши" danger busy={busy} error={error} onCancel={() => { setLeaving(null); setError(""); }} onConfirm={() => removeSubscriber(leaving)}>
          {leaving.email} повече няма да получава писма.
        </ConfirmDialog>
      ) : null}
      <Toast text={note} onDone={() => setNote("")} />
    </div>
  );
}

export function BannerForm({ banner, onChange }: { banner: SiteBanner; onChange: () => Promise<void> }) {
  const [draft, setDraft] = useState(banner);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const text = draft.text.trim();
  const href = draft.href.trim() || "/karti";
  const visible = draft.isActive && text.length > 0;

  function edit(next: SiteBanner) {
    setDraft(next);
    setSaved(false);
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      await api("/api/banner", { method: "PUT", body: JSON.stringify({ ...draft, text, href }) });
      setDraft({ ...draft, text, href });
      setSaved(true);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Банерът не се запази.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Банер" hint="Тънката лента най-отгоре на сайта. Безплатната доставка с BOX NOW стои в нея и при промоция." />

      <div className="mt-5 overflow-hidden rounded-2xl bg-[#f6f1e8] ring-1 ring-slate-200">
        <div className={`px-4 py-2.5 text-center text-sm ${visible ? "bg-[#1c2830] text-white" : "text-slate-400"}`}>
          {text || "Текстът на банера"}
        </div>
        <p className="px-4 py-3 text-xs text-slate-500">
          {visible
            ? `Посетителят вижда лентата и отива на ${href}.`
            : draft.isActive
              ? "Няма текст — лентата няма да се появи."
              : "Изключен. Сайтът е без лента."}
        </p>
      </div>

      <form onSubmit={save} className={`mt-4 space-y-5 ${card}`}>
        <label className={fieldLabel}>
          Текст
          <textarea
            className={field}
            rows={2}
            maxLength={140}
            value={draft.text}
            onChange={(event) => edit({ ...draft, text: event.target.value })}
            placeholder="Есенна грижа — 10% от комплекта до края на седмицата"
          />
          <span className="mt-1 block text-[11px]">{draft.text.length}/140 · един ред се чете най-добре</span>
        </label>
        <label className={fieldLabel}>
          Къде води натискането
          <input
            className={field}
            value={draft.href}
            onChange={(event) => edit({ ...draft, href: event.target.value })}
            placeholder="/karti"
          />
        </label>
        <Switch checked={draft.isActive} onChange={(isActive) => edit({ ...draft, isActive })} label="Показвай на сайта" hint={draft.isActive ? "Включен" : "Изключен"} />
        <div className="flex flex-wrap items-center gap-3">
          <button className={button} type="submit" disabled={busy}>
            {busy ? "Запис…" : "Запази банера"}
          </button>
          {saved ? <p role="status" className="text-sm text-teal-800">Банерът е запазен.</p> : null}
          {error ? <Notice tone="error">{error}</Notice> : null}
        </div>
      </form>
    </div>
  );
}

function SaveRow({ busy, onCancel }: { busy: boolean; onCancel: () => void }) {
  return (
    <div className="flex gap-3">
      <button className={button} type="submit" disabled={busy}>
        {busy ? "Записва се…" : "Запази"}
      </button>
      <button type="button" onClick={onCancel} className={btn.quiet}>
        Отказ
      </button>
    </div>
  );
}
