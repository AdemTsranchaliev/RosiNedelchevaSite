"use client";

import { useCallback, useEffect, useState } from "react";
import { Spinner } from "@/components/Loader";
import { api } from "@/lib/session";
import { FilterSelect, matches, Pager, SearchBox, usePaged } from "./ListControls";

type Count = { label: string; count: number };
type Stats = {
  visitors: number;
  newVisitors: number;
  returning: number;
  sessions: number;
  pageViews: number;
  sources: Count[];
  pages: Count[];
  days: { day: string; visitors: number; sessions: number }[];
};

type Visitor = {
  id: number;
  firstSeenAt: string;
  lastSeenAt: string;
  visits: number;
  pageViews: number;
  firstSource?: string | null;
  lastSource?: string | null;
  landingPath?: string | null;
  device?: string | null;
  email?: string | null;
  name?: string | null;
  cartStage?: "opened" | "cart" | "checkout" | "ordered" | null;
  orderNumber?: string | null;
};

type VisitEvent = { id: number; session: string; kind: string; path?: string | null; detail?: string | null; source?: string | null; at: string };
type CartLine = { title: string; quantity: number; price: number };
type Cart = { id: number; stage: string; items: CartLine[]; total: number; updatedAt: string; emailsSent: number; orderNumber?: string | null };
type VisitorOrder = { id: number; number: string; total: number; status: string; createdAt: string };
type Detail = { visitor: Visitor; events: VisitEvent[]; carts: Cart[]; orders: VisitorOrder[] };

type Filter = "all" | "returning" | "known" | "cart";

const card = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

const ranges = [
  { id: 1, label: "Днес" },
  { id: 7, label: "7 дни" },
  { id: 30, label: "30 дни" },
  { id: 90, label: "90 дни" },
];

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "Всички" },
  { id: "returning", label: "Върнали се" },
  { id: "known", label: "С имейл" },
  { id: "cart", label: "С количка" },
];

const cartStageLabel: Record<string, string> = {
  opened: "отвори количката",
  cart: "добави в количката",
  checkout: "стигна до поръчка",
  ordered: "поръча",
};

const eventLabel: Record<string, string> = {
  page: "Отвори",
  "cart-open": "Отвори количката",
  "cart-add": "Добави в количката",
  "cart-update": "Промени количката",
  checkout: "Отвори поръчката",
  contact: "Въведе данни в поръчката",
  order: "Поръча",
  email: "Получи писмо",
};

const eventTone: Record<string, string> = {
  page: "bg-slate-300",
  "cart-open": "bg-amber-400",
  "cart-add": "bg-amber-500",
  "cart-update": "bg-amber-300",
  checkout: "bg-orange-500",
  contact: "bg-orange-600",
  order: "bg-emerald-600",
  email: "bg-sky-500",
};

const pageNames: Record<string, string> = {
  "/": "Начало",
  "/karti": "Картите",
  "/porachka": "Поръчка",
  "/porachka/uspeh": "Успешна поръчка",
  "/blog": "Блог",
  "/za-men": "За мен",
  "/kontakti": "Контакти",
  "/dostavka": "Доставка",
  "/vhod": "Вход",
  "/registracia": "Регистрация",
  "/profil": "Профил",
};

const money = (value: number) => `${value.toFixed(2).replace(".", ",")} €`;

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

function pageName(path?: string | null) {
  if (!path) return "";
  const clean = path.length > 1 && path.endsWith("/") ? path.slice(0, -1) : path;
  if (pageNames[clean]) return pageNames[clean];
  if (clean.startsWith("/blog/")) return `Блог · ${clean.slice(6)}`;
  return clean;
}

function ago(iso: string) {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "сега";
  if (minutes < 60) return `преди ${minutes} мин`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `преди ${hours} ч`;
  const days = Math.round(hours / 24);
  return days === 1 ? "вчера" : `преди ${days} дни`;
}

function stamp(iso: string) {
  return new Date(iso).toLocaleString("bg-BG", { dateStyle: "medium", timeStyle: "short" });
}

function time(iso: string) {
  return new Date(iso).toLocaleTimeString("bg-BG", { hour: "2-digit", minute: "2-digit" });
}

function localDay(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function VisitorsPanel() {
  const [days, setDays] = useState(30);
  const [filter, setFilter] = useState<Filter>("all");
  const [stats, setStats] = useState<Stats | null>(null);
  const [visitors, setVisitors] = useState<Visitor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [device, setDevice] = useState("all");
  const [source, setSource] = useState("all");
  const sourceOptions = [...new Set(visitors.map((visitor) => visitor.firstSource).filter((item): item is string => Boolean(item)))].sort();
  const deviceOptions = [...new Set(visitors.map((visitor) => visitor.device).filter((item): item is string => Boolean(item)))].sort();
  const shown = visitors.filter(
    (visitor) =>
      (device === "all" || visitor.device === device) &&
      (source === "all" || visitor.firstSource === source || visitor.lastSource === source) &&
      matches(query, visitor.name, visitor.email, visitor.orderNumber, visitor.landingPath, `№${visitor.id}`),
  );
  const paged = usePaged(shown, [days, filter, query, device, source]);

  const fetchAll = useCallback(
    (range: number, kind: Filter) =>
      Promise.all([
        api<Stats>(`/api/visitors/stats?days=${range}&offset=${new Date().getTimezoneOffset()}`),
        api<Visitor[]>(`/api/visitors?days=${range}&filter=${kind}`),
      ])
        .then(([nextStats, nextVisitors]) => {
          setStats(nextStats);
          setVisitors(nextVisitors);
          setError("");
        })
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Посещенията не се заредиха."))
        .finally(() => setLoading(false)),
    [],
  );

  useEffect(() => {
    void fetchAll(days, filter);
  }, [fetchAll, days, filter]);

  function pick(next: { days?: number; filter?: Filter }) {
    setLoading(true);
    if (next.days !== undefined) setDays(next.days);
    if (next.filter !== undefined) setFilter(next.filter);
  }

  function refresh() {
    setLoading(true);
    void fetchAll(days, filter);
  }

  const sourceMax = Math.max(1, ...(stats?.sources.map((item) => item.count) ?? [1]));
  const pageMax = Math.max(1, ...(stats?.pages.map((item) => item.count) ?? [1]));

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Посетители</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Само посетители, разрешили аналитичните бисквитки. Историята се пази 90 дни.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
            {ranges.map((range) => (
              <button
                key={range.id}
                type="button"
                onClick={() => pick({ days: range.id })}
                className={`h-8 rounded-md px-3 text-sm ${days === range.id ? "bg-slate-900 text-white" : "text-slate-600"}`}
              >
                {range.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={refresh}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
          >
            {loading ? <Spinner className="h-4 w-4" /> : null}
            Обнови
          </button>
        </div>
      </header>

      {error ? <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p> : null}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <Stat label="Уникални посетители" value={stats?.visitors ?? 0} hint="различни браузъри" />
        <Stat label="Нови" value={stats?.newVisitors ?? 0} hint={share(stats?.newVisitors, stats?.visitors, "от посетителите")} />
        <Stat label="Върнали се" value={stats?.returning ?? 0} hint={share(stats?.returning, stats?.visitors, "от посетителите")} />
        <Stat label="Посещения" value={stats?.sessions ?? 0} hint={perVisitor(stats?.sessions, stats?.visitors, "на посетител")} />
        <Stat label="Прегледани страници" value={stats?.pageViews ?? 0} hint={perVisitor(stats?.pageViews, stats?.sessions, "на посещение")} />
      </div>

      {stats && days > 1 ? (
        <section className={card}>
          <h2 className="text-lg font-semibold">Посетители по дни</h2>
          <DailyChart days={days} rows={stats.days} />
        </section>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={card}>
          <h2 className="text-lg font-semibold">Откъде идват</h2>
          <BarList items={stats?.sources ?? []} max={sourceMax} unit="посещения" empty="Още няма посещения." />
        </section>
        <section className={card}>
          <h2 className="text-lg font-semibold">Най-гледани страници</h2>
          <BarList
            items={(stats?.pages ?? []).map((item) => ({ ...item, label: pageName(item.label) }))}
            max={pageMax}
            unit="посетители"
            empty="Още няма посещения."
          />
        </section>
      </div>

      <section className="grid gap-3">
        <div className="flex flex-wrap gap-2">
          {filters.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => pick({ filter: item.id })}
              className={`h-9 rounded-full border px-4 text-sm ${
                filter === item.id ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-600"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <SearchBox value={query} onChange={setQuery} placeholder="Търсене по име, имейл, поръчка или №" className="min-w-56 flex-1" />
          <FilterSelect
            label="Устройство"
            value={device}
            onChange={setDevice}
            options={[{ id: "all", label: "Всички устройства" }, ...deviceOptions.map((id) => ({ id, label: id }))]}
          />
          <FilterSelect
            label="Източник"
            value={source}
            onChange={setSource}
            options={[{ id: "all", label: "Всички източници" }, ...sourceOptions.map((id) => ({ id, label: id }))]}
          />
        </div>
        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-8 text-center text-sm text-slate-500">
            {loading ? "Зареждаме…" : "Няма посетители за този период."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {paged.items.map((visitor) => (
              <li key={visitor.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(visitor.id)}
                  className="grid w-full gap-1 px-4 py-4 text-left hover:bg-slate-50 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5"
                >
                  <span className="min-w-0">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-medium">{visitor.name || visitor.email || `Посетител №${visitor.id}`}</span>
                      {visitor.visits > 1 ? (
                        <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs text-violet-700">върнал се · {visitor.visits} посещения</span>
                      ) : (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">ново</span>
                      )}
                      {visitor.cartStage && visitor.cartStage !== "opened" ? (
                        <span className={`rounded-full px-2 py-0.5 text-xs ${visitor.cartStage === "ordered" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                          {cartStageLabel[visitor.cartStage]}
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block break-all text-sm text-slate-500">
                      {[visitor.name ? visitor.email : null, visitor.device, visitor.firstSource ? `дошъл от ${visitor.firstSource}` : null, plural(visitor.pageViews, "страница", "страници")]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </span>
                  <span className="text-xs text-slate-400" title={stamp(visitor.lastSeenAt)}>
                    {ago(visitor.lastSeenAt)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <Pager paged={paged} unit="посетители" className="mt-0" />
      </section>

      {openId !== null ? <VisitorDrawer id={openId} onClose={() => setOpenId(null)} /> : null}
    </div>
  );
}

function share(part = 0, whole = 0, suffix: string) {
  return whole > 0 ? `${Math.round((part / whole) * 100)}% ${suffix}` : "—";
}

function perVisitor(total = 0, count = 0, suffix: string) {
  return count > 0 ? `${(total / count).toFixed(1).replace(".", ",")} ${suffix}` : "—";
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight tabular-nums">{value.toLocaleString("bg-BG")}</p>
      <p className="mt-1 text-xs text-slate-400">{hint}</p>
    </article>
  );
}

function BarList({ items, max, unit, empty }: { items: Count[]; max: number; unit: string; empty: string }) {
  if (items.length === 0) return <p className="mt-3 text-sm text-slate-500">{empty}</p>;
  const total = items.reduce((sum, item) => sum + item.count, 0) || 1;
  return (
    <ul className="mt-4 grid gap-3">
      {items.map((item) => (
        <li key={item.label} className="grid gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-slate-700">{item.label}</span>
            <span className="shrink-0 tabular-nums text-slate-500" title={`${item.count} ${unit}`}>
              {item.count}
              <span className="ml-1.5 text-slate-400">{Math.round((item.count / total) * 100)}%</span>
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-[#1f6f73]" style={{ width: `${Math.max(2, (item.count / max) * 100)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function niceTop(max: number) {
  if (max <= 4) return Math.max(max, 1);
  const step = 10 ** Math.floor(Math.log10(max));
  for (const factor of [1, 2, 2.5, 5, 10]) {
    if (step * factor >= max) return step * factor;
  }
  return step * 10;
}

function DailyChart({ days, rows }: { days: number; rows: Stats["days"] }) {
  const byDay = new Map(rows.map((row) => [row.day, row]));
  const series = Array.from({ length: days }, (_, index) => {
    const date = new Date();
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - (days - 1 - index));
    const key = localDay(date);
    return {
      key,
      label: date.toLocaleDateString("bg-BG", { day: "numeric", month: "short" }),
      visitors: byDay.get(key)?.visitors ?? 0,
      sessions: byDay.get(key)?.sessions ?? 0,
    };
  });
  const top = niceTop(Math.max(...series.map((item) => item.visitors), 0));
  const ticks = top % 2 === 0 ? [top, top / 2, 0] : [top, 0];
  const every = Math.ceil(series.length / (days > 7 ? 6 : 7));
  const total = series.reduce((sum, item) => sum + item.visitors, 0);

  return (
    <div className="mt-4" role="img" aria-label={`Уникални посетители по дни за последните ${days} дни, общо ${total}`}>
      <div className="grid grid-cols-[2rem_1fr] gap-2">
        <div className="relative h-44 text-right text-[10px] tabular-nums text-slate-400">
          {ticks.map((tick) => (
            <span key={tick} className="absolute right-0 -translate-y-1/2" style={{ top: `${(1 - tick / top) * 100}%` }}>
              {tick}
            </span>
          ))}
        </div>
        <div className="relative h-44">
          {ticks.map((tick) => (
            <div key={tick} className="absolute inset-x-0 border-t border-slate-100" style={{ top: `${(1 - tick / top) * 100}%` }} />
          ))}
          <div className={`relative flex h-full items-end ${days > 40 ? "gap-px" : "gap-1"}`}>
            {series.map((item) => (
              <div key={item.key} className="group relative flex h-full flex-1 items-end" title={`${item.label}: ${item.visitors} посетители · ${item.sessions} посещения`}>
                <div
                  className={`mx-auto w-full max-w-10 rounded-t ${item.visitors > 0 ? "bg-[#1f6f73] group-hover:opacity-80" : "bg-slate-100"}`}
                  style={{ height: item.visitors > 0 ? `${Math.max(3, (item.visitors / top) * 100)}%` : "2px" }}
                />
              </div>
            ))}
          </div>
        </div>
        <div />
        <div className={`flex ${days > 40 ? "gap-px" : "gap-1"} text-[10px] text-slate-400`}>
          {series.map((item, index) => (
            <span key={item.key} className="min-w-0 flex-1 overflow-visible whitespace-nowrap">
              {index % every === 0 ? item.label : ""}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function VisitorDrawer({ id, onClose }: { id: number; onClose: () => void }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api<Detail>(`/api/visitors/${id}`)
      .then((next) => {
        if (live) setDetail(next);
      })
      .catch((cause: unknown) => {
        if (live) setError(cause instanceof Error ? cause.message : "Историята не се зареди.");
      });
    return () => {
      live = false;
    };
  }, [id]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sessions = groupSessions(detail?.events ?? []);
  const visitor = detail?.visitor;

  return (
    <div className="fixed inset-0 z-50">
      <button type="button" aria-label="Затвори" className="absolute inset-0 bg-slate-950/40" onClick={onClose} />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-xl flex-col overflow-hidden bg-white shadow-xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{visitor ? visitor.name || visitor.email || `Посетител №${visitor.id}` : "Посетител"}</p>
            {visitor ? (
              <p className="mt-1 break-all text-sm text-slate-500">
                {[visitor.email, visitor.device, plural(visitor.visits, "посещение", "посещения"), plural(visitor.pageViews, "страница", "страници")]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            ) : null}
          </div>
          <button type="button" onClick={onClose} className="h-9 shrink-0 rounded-lg px-3 text-sm text-slate-600">
            Затвори
          </button>
        </div>
        <div className="grid flex-1 content-start gap-5 overflow-y-auto px-5 py-5">
          {error ? <p className="text-sm text-rose-700">{error}</p> : null}
          {!detail && !error ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Spinner /> Зареждаме…
            </p>
          ) : null}
          {visitor ? (
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <Fact label="Първо посещение" value={stamp(visitor.firstSeenAt)} />
              <Fact label="Последно" value={stamp(visitor.lastSeenAt)} />
              <Fact label="Дошъл първо от" value={visitor.firstSource ?? "—"} />
              <Fact label="Последно от" value={visitor.lastSource ?? "—"} />
              <Fact label="Първа страница" value={pageName(visitor.landingPath) || "—"} />
              <Fact label="Количка" value={visitor.cartStage ? cartStageLabel[visitor.cartStage] : "не е отваряна"} />
            </dl>
          ) : null}

          {detail && detail.orders.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold">Поръчки</h3>
              <ul className="mt-2 grid gap-2">
                {detail.orders.map((order) => (
                  <li key={order.id} className="flex justify-between gap-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                    <span>
                      {order.number} · {stamp(order.createdAt)}
                    </span>
                    <span className="tabular-nums">{money(order.total)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {detail && detail.carts.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold">Колички</h3>
              <ul className="mt-2 grid gap-2">
                {detail.carts.map((cart) => (
                  <li key={cart.id} className="rounded-xl border border-slate-200 px-3 py-2 text-sm">
                    <p className="text-slate-700">
                      {cart.items.map((item) => `${item.title} × ${item.quantity}`).join(", ") || "Празна количка"}
                      {cart.total > 0 ? <span className="text-slate-400"> · {money(cart.total)}</span> : null}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {cartStageLabel[cart.stage] ?? cart.stage} · {ago(cart.updatedAt)}
                      {cart.emailsSent > 0 ? ` · ${cart.emailsSent} писма` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {sessions.length > 0 ? (
            <section>
              <h3 className="text-sm font-semibold">История</h3>
              <ol className="mt-3 grid gap-5">
                {sessions.map((group, index) => (
                  <li key={`${group.session}-${index}`}>
                    <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                      Посещение {sessions.length - index} · {stamp(group.events[group.events.length - 1].at)}
                      {group.source ? ` · от ${group.source}` : ""}
                    </p>
                    <ul className="mt-2 grid gap-2 border-l border-slate-200 pl-4">
                      {group.events.map((event) => (
                        <li key={event.id} className="relative text-sm">
                          <span className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-white ${eventTone[event.kind] ?? "bg-slate-300"}`} />
                          <span className="text-slate-400 tabular-nums">{time(event.at)}</span>{" "}
                          <span className="text-slate-800">{eventLabel[event.kind] ?? event.kind}</span>
                          {event.kind === "page" ? <span className="text-slate-600"> {pageName(event.path)}</span> : null}
                          {event.kind !== "page" && event.detail ? <span className="block text-slate-500">{event.detail}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-slate-800">{value}</dd>
    </div>
  );
}

/** Събитията идват от най-новото; групираме ги по посещение, вътре от най-старото. */
function groupSessions(events: VisitEvent[]) {
  const groups: { session: string; source?: string | null; events: VisitEvent[] }[] = [];
  for (const event of events) {
    const last = groups[groups.length - 1];
    if (last && last.session === event.session) last.events.push(event);
    else groups.push({ session: event.session, events: [event] });
  }
  for (const group of groups) {
    group.events.reverse();
    group.source = group.events.find((event) => event.source)?.source;
  }
  return groups;
}
