"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Spinner } from "@/components/Loader";
import { api } from "@/lib/session";
import { matches, Pager, SearchBox, usePaged } from "./ListControls";
import { btn, card, Empty, fieldLabel, input, Notice, PageHeader, Tabs } from "./ui";

type CartLine = { productId: number; title: string; price: number; quantity: number };
type CartSession = {
  id: number;
  token: string;
  stage: "opened" | "cart" | "checkout" | "ordered";
  items: CartLine[];
  total: number;
  email?: string | null;
  name?: string | null;
  phone?: string | null;
  city?: string | null;
  orderNumber?: string | null;
  createdAt: string;
  updatedAt: string;
  openedAt?: string | null;
  addedAt?: string | null;
  checkoutAt?: string | null;
  contactAt?: string | null;
  orderedAt?: string | null;
  emailsSent: number;
  emailedAt?: string | null;
  emailOpens: number;
  emailOpenedAt?: string | null;
  emailClickedAt?: string | null;
  testSentAt?: string | null;
  testOpenedAt?: string | null;
  testClickedAt?: string | null;
};

const TEST_TO_KEY = "rosi-admin-test-to";

type Filter = "abandoned" | "open" | "ordered" | "all";

const field = input;
const LIVE_MS = 30 * 60_000;

const ranges = [
  { id: 1, label: "Днес" },
  { id: 7, label: "7 дни" },
  { id: 30, label: "30 дни" },
  { id: 90, label: "90 дни" },
];

const filters: { id: Filter; label: string }[] = [
  { id: "abandoned", label: "Изоставени с имейл" },
  { id: "open", label: "Незавършени" },
  { id: "ordered", label: "Поръчани" },
  { id: "all", label: "Всички" },
];

const stageLabel: Record<CartSession["stage"], string> = {
  opened: "Отвори количката",
  cart: "Добави продукт",
  checkout: "Стигна до поръчка",
  ordered: "Поръча",
};

const stageStyle: Record<CartSession["stage"], string> = {
  opened: "bg-slate-100 text-slate-600",
  cart: "bg-amber-50 text-amber-800",
  checkout: "bg-orange-50 text-orange-800",
  ordered: "bg-emerald-50 text-emerald-800",
};

const money = (value: number) => `${value.toFixed(2).replace(".", ",")} €`;

type CartTemplate = "sale-20" | "saved" | "custom";

const cartTemplates: { id: CartTemplate; name: string; hint: string }[] = [
  {
    id: "sale-20",
    name: "Изоставена количка · −20%",
    hint: "Казва, че количката е оставена и че в момента има 20% намаление. Отстъпката се прилага сама, без код.",
  },
  {
    id: "saved",
    name: "Само напомняне",
    hint: "Количката е запазена. Можеш да добавиш промокод.",
  },
  {
    id: "custom",
    name: "Свой текст",
    hint: "Тема и текст, които напишеш. Бутонът „Продължи поръчката“ се добавя сам.",
  },
];

function since(days: number) {
  if (days === 1) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  return Date.now() - days * 86_400_000;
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

function stamp(iso?: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("bg-BG", { dateStyle: "medium", timeStyle: "short" });
}

function isLive(cart: CartSession) {
  return cart.stage !== "ordered" && Date.now() - new Date(cart.updatedAt).getTime() < LIVE_MS;
}

function hasItems(cart: CartSession) {
  return cart.items.length > 0 || cart.stage !== "opened";
}

function percent(part: number, whole: number) {
  if (whole === 0) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

export function CartsPanel() {
  const [carts, setCarts] = useState<CartSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [days, setDays] = useState(30);
  const [filter, setFilter] = useState<Filter>("abandoned");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<CartSession | null>(null);

  const fetchCarts = useCallback(
    () =>
      api<CartSession[]>("/api/carts?days=90")
        .then((next) => {
          setCarts(next);
          setError("");
        })
        .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Количките не се заредиха."))
        .finally(() => setLoading(false)),
    [],
  );

  function load() {
    setLoading(true);
    void fetchCarts();
  }

  useEffect(() => {
    void fetchCarts();
    const timer = window.setInterval(() => void fetchCarts(), 60_000);
    return () => window.clearInterval(timer);
  }, [fetchCarts]);

  const period = useMemo(() => {
    const from = since(days);
    return carts.filter((cart) => new Date(cart.updatedAt).getTime() >= from);
  }, [carts, days]);

  const funnel = useMemo(() => {
    const opened = period.length;
    const added = period.filter(hasItems).length;
    const checkout = period.filter((cart) => cart.stage === "checkout" || cart.stage === "ordered").length;
    const contact = period.filter((cart) => cart.email).length;
    const ordered = period.filter((cart) => cart.stage === "ordered").length;
    return [
      { label: "Отвориха количка", value: opened },
      { label: "Добавиха продукт", value: added },
      { label: "Стигнаха до поръчка", value: checkout },
      { label: "Въведоха имейл", value: contact },
      { label: "Поръчаха", value: ordered },
    ];
  }, [period]);

  const abandoned = period.filter((cart) => cart.stage !== "ordered" && cart.email && !isLive(cart));
  const live = period.filter(isLive);
  const recovered = period.filter(
    (cart) => cart.stage === "ordered" && cart.emailedAt && cart.orderedAt && cart.orderedAt > cart.emailedAt,
  );
  const lostValue = period
    .filter((cart) => cart.stage !== "ordered" && cart.items.length > 0)
    .reduce((sum, cart) => sum + cart.total, 0);

  const rows = period.filter((cart) => {
    if (filter === "abandoned" && (cart.stage === "ordered" || !cart.email)) return false;
    if (filter === "open" && (cart.stage === "ordered" || !hasItems(cart))) return false;
    if (filter === "ordered" && cart.stage !== "ordered") return false;
    return matches(query, cart.name, cart.email, cart.phone, cart.city, cart.orderNumber);
  });
  const paged = usePaged(rows, [filter, query, days]);

  const top = funnel[0].value;
  const counts: Record<Filter, number> = {
    abandoned: period.filter((cart) => cart.stage !== "ordered" && Boolean(cart.email)).length,
    open: period.filter((cart) => cart.stage !== "ordered" && hasItems(cart)).length,
    ordered: period.filter((cart) => cart.stage === "ordered").length,
    all: period.length,
  };

  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-5">
      <PageHeader title="Колички" hint="Кой е оставил количка, без да поръча. На хората с имейл можеш да пишеш.">
        <Tabs label="Период" value={days} onChange={setDays} options={ranges} />
        <button type="button" onClick={load} className={btn.secondary}>
          {loading ? <Spinner className="h-4 w-4" /> : null}
          Обнови
        </button>
      </PageHeader>

      {error ? <Notice tone="error">{error}</Notice> : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Активни сега" value={String(live.length)} hint="действие през последните 30 мин" />
        <Stat label="Изоставени с имейл" value={String(abandoned.length)} hint="може да им пишеш" />
        <Stat label="Незавършени колички" value={money(lostValue)} hint="стойност на продуктите" />
        <Stat label="Върнати с имейл" value={String(recovered.length)} hint="поръчали след писмо" />
      </div>

      <section className="grid gap-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Търсене по име, имейл, телефон, град, поръчка" />
        <Tabs label="Покажи" value={filter} onChange={setFilter} options={filters.map((item) => ({ ...item, count: counts[item.id] }))} />

        {rows.length === 0 ? (
          <Empty>
            {loading
              ? "Зареждаме…"
              : filter === "abandoned"
                ? "Никой не е оставил имейл без да поръча в този период."
                : "Няма колички за този период."}
          </Empty>
        ) : (
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
            {paged.items.map((cart) => (
              <CartRow key={cart.id} cart={cart} onEmail={() => setSelected(cart)} />
            ))}
          </ul>
        )}
        <Pager paged={paged} unit="колички" className="mt-0" />
      </section>

      <section className={card}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold">Докъде стигат хората</h2>
          <p className="text-xs text-slate-400">Анонимните стъпки се броят само при съгласие за аналитични бисквитки.</p>
        </div>
        <ol className="mt-5 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">
          {funnel.map((step, index) => {
            const previous = index > 0 ? funnel[index - 1].value : 0;
            return (
              <li key={step.label} className="grid content-end gap-2">
                <div className="flex h-16 items-end overflow-hidden rounded-lg bg-slate-50">
                  {step.value > 0 && top > 0 ? (
                    <div
                      className="w-full rounded-t-md bg-[#1f6f73] opacity-85"
                      style={{ height: `${Math.max(8, (step.value / top) * 100)}%` }}
                    />
                  ) : null}
                </div>
                <p className="text-2xl font-semibold tracking-tight tabular-nums">{step.value}</p>
                <p className="text-sm leading-snug text-slate-700">{step.label}</p>
                <p className="text-xs text-slate-400">{index === 0 ? "начало" : previous === 0 ? "—" : `${percent(step.value, previous)} от предишната`}</p>
              </li>
            );
          })}
        </ol>
      </section>

      {selected ? (
        <EmailDialog
          cart={selected}
          onClose={() => setSelected(null)}
          onSent={(updated) => {
            setCarts((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
            setSelected(null);
          }}
        />
      ) : null}
    </div>
  );
}

function MailBadge({ cart }: { cart: CartSession }) {
  if (cart.emailClickedAt) {
    return (
      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700" title={`Кликна ${stamp(cart.emailClickedAt)}`}>
        кликна в писмото
      </span>
    );
  }
  if (cart.emailOpenedAt) {
    return (
      <span className="rounded-full bg-violet-50 px-2 py-0.5 text-xs text-violet-700" title={`Последно отворено ${stamp(cart.emailOpenedAt)}`}>
        отвори писмото{cart.emailOpens > 1 ? ` · ${cart.emailOpens}×` : ""}
      </span>
    );
  }
  return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500">писмото не е отворено</span>;
}

function TestStep({ done, label, at }: { done: boolean; label: string; at?: string | null }) {
  return (
    <li className={`flex items-center gap-2 ${done ? "text-emerald-700" : "text-slate-400"}`}>
      <span className={`grid h-4 w-4 place-items-center rounded-full text-[10px] ${done ? "bg-emerald-600 text-white" : "border border-slate-300"}`}>
        {done ? "✓" : ""}
      </span>
      {label}
      {done && at ? <span className="text-xs text-slate-400">{new Date(at).toLocaleTimeString("bg-BG", { timeStyle: "short" })}</span> : null}
    </li>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className={card}>
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold tracking-tight tabular-nums text-slate-950 sm:text-2xl">{value}</p>
      <p className="mt-1 text-xs text-slate-400">{hint}</p>
    </article>
  );
}

function CartRow({ cart, onEmail }: { cart: CartSession; onEmail: () => void }) {
  const who = cart.name || cart.email || "Анонимен посетител";
  const goods = cart.items.map((item) => `${item.title} × ${item.quantity}`).join(", ");
  const canEmail = Boolean(cart.email) && cart.stage !== "ordered";
  return (
    <li className="grid gap-3 px-4 py-4 sm:grid-cols-[1fr_auto] sm:items-center sm:px-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="truncate font-medium">{who}</p>
          <span className={`rounded-full px-2 py-0.5 text-xs ${stageStyle[cart.stage]}`}>{stageLabel[cart.stage]}</span>
          {isLive(cart) ? <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs text-sky-700">на сайта</span> : null}
          {cart.emailsSent > 0 ? <MailBadge cart={cart} /> : null}
        </div>
        <p className="mt-1 break-all text-sm text-slate-500">
          {[cart.name ? cart.email : null, cart.phone, cart.city].filter(Boolean).join(" · ")}
        </p>
        <p className="mt-1 text-sm text-slate-600">
          {goods || "Празна количка"}
          {cart.total > 0 ? <span className="text-slate-400"> · {money(cart.total)}</span> : null}
        </p>
        <p className="mt-1 text-xs text-slate-400" title={stamp(cart.updatedAt)}>
          Последно {ago(cart.updatedAt)}
          {cart.orderNumber ? ` · поръчка ${cart.orderNumber}` : ""}
          {cart.emailsSent > 0 ? ` · ${cart.emailsSent === 1 ? "1 писмо" : `${cart.emailsSent} писма`}, последно ${ago(cart.emailedAt ?? cart.updatedAt)}` : ""}
        </p>
      </div>
      {canEmail ? (
        <button
          type="button"
          onClick={onEmail}
          className={cart.emailsSent > 0 ? btn.secondary : btn.primary}
        >
          {cart.emailsSent > 0 ? "Пиши пак" : "Изпрати имейл"}
        </button>
      ) : null}
    </li>
  );
}

function EmailDialog({
  cart,
  onClose,
  onSent,
}: {
  cart: CartSession;
  onClose: () => void;
  onSent: (cart: CartSession) => void;
}) {
  const [template, setTemplate] = useState<CartTemplate>("sale-20");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [promoCode, setPromoCode] = useState("GRIZHA15");
  const [preview, setPreview] = useState<{ subject: string; html: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [testTo, setTestTo] = useState(() => {
    try {
      return localStorage.getItem(TEST_TO_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [testing, setTesting] = useState(false);
  const [testState, setTestState] = useState<CartSession | null>(null);
  const [testError, setTestError] = useState("");

  const waitingForTest = Boolean(testState?.testSentAt && !testState.testClickedAt);
  useEffect(() => {
    if (!waitingForTest) return;
    const timer = window.setInterval(() => {
      api<CartSession>(`/api/carts/${cart.id}`)
        .then(setTestState)
        .catch(() => undefined);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [cart.id, waitingForTest]);

  async function sendTest() {
    setTesting(true);
    setTestError("");
    try {
      localStorage.setItem(TEST_TO_KEY, testTo.trim());
    } catch {
      // Only a convenience.
    }
    try {
      const updated = await api<CartSession>(`/api/carts/${cart.id}/test-email`, {
        method: "POST",
        body: JSON.stringify(emailPayload(testTo.trim())),
      });
      setTestState(updated);
    } catch (cause) {
      setTestError(cause instanceof Error ? cause.message : "Тестът не излезе.");
    } finally {
      setTesting(false);
    }
  }

  function emailPayload(to?: string) {
    const sale = template === "sale-20";
    return {
      template,
      to: to || null,
      subject: sale || template === "saved" ? null : subject.trim() || null,
      message: sale || template === "saved" ? null : message.trim() || null,
      promoCode: sale ? null : promoCode.trim() || null,
    };
  }

  useEffect(() => {
    const query = new URLSearchParams({ template });
    if (template === "custom" && subject.trim()) query.set("subject", subject.trim());
    if (template === "custom" && message.trim()) query.set("message", message.trim());
    if (template !== "sale-20" && promoCode.trim()) query.set("promoCode", promoCode.trim());
    let live = true;
    const timer = window.setTimeout(() => {
      api<{ subject: string; html: string }>(`/api/carts/${cart.id}/email?${query.toString()}`)
        .then((next) => {
          if (live) setPreview(next);
        })
        .catch(() => {
          if (live) setPreview(null);
        });
    }, 350);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [cart.id, template, subject, message, promoCode]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function send() {
    setBusy(true);
    setError("");
    try {
      const updated = await api<CartSession>(`/api/carts/${cart.id}/email`, {
        method: "POST",
        body: JSON.stringify(emailPayload()),
      });
      onSent(updated);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Писмото не излезе.");
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/40 p-4">
      <div role="dialog" aria-modal="true" aria-label="Писмо за количката" className="mx-auto grid w-full max-w-4xl gap-4 rounded-2xl bg-white p-5 shadow-xl md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="grid content-start gap-3">
          <div>
            <p className="text-lg font-semibold">Писмо за количката</p>
            <p className="mt-1 break-all text-sm text-slate-500">До {cart.email}</p>
          </div>
          <label className={fieldLabel}>
            Шаблон
            <select className={field} value={template} onChange={(event) => setTemplate(event.target.value as CartTemplate)}>
              {cartTemplates.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-slate-400">{cartTemplates.find((item) => item.id === template)?.hint}</p>
          {template === "custom" ? (
            <>
              <label className={fieldLabel}>
                Тема
                <input
                  className={field}
                  placeholder="Празно = стандартната тема за количката"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                />
              </label>
              <label className={fieldLabel}>
                Текст
                <textarea
                  className={field}
                  rows={5}
                  placeholder="Празно = стандартният текст. Бутонът „Продължи поръчката“ се добавя сам."
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </label>
            </>
          ) : null}
          {template === "sale-20" ? null : (
            <>
              <label className={fieldLabel}>
                Промокод (по желание)
                <input
                  className={`${field} uppercase`}
                  placeholder="напр. GRIZHA15"
                  value={promoCode}
                  onChange={(event) => setPromoCode(event.target.value)}
                />
              </label>
              <p className="text-xs text-slate-400">Кодът трябва да съществува в „Промокодове“, иначе няма да се приеме при поръчка. Не се комбинира с текущото намаление от 20%.</p>
            </>
          )}
          <div className="grid gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-3">
            <p className="text-sm font-medium text-slate-700">Тест преди изпращане</p>
            <p className="text-xs text-slate-500">
              Същото писмо отива до теб с „[Тест]“ в темата. Отварянето и кликът тук не се броят като на клиента.
            </p>
            <div className="flex gap-2">
              <input
                className={field.replace("mt-1.5", "mt-0")}
                type="email"
                placeholder="твоят имейл"
                value={testTo}
                onChange={(event) => setTestTo(event.target.value)}
              />
              <button
                type="button"
                disabled={testing || !testTo.includes("@")}
                onClick={sendTest}
                className={`shrink-0 ${btn.secondary}`}
              >
                {testing ? "Праща…" : "Прати тест"}
              </button>
            </div>
            {testError ? <p className="text-xs text-rose-700">{testError}</p> : null}
            {testState?.testSentAt ? (
              <ul className="grid gap-1 text-sm">
                <TestStep done label="Изпратено" at={testState.testSentAt} />
                <TestStep done={Boolean(testState.testOpenedAt)} label="Отворено" at={testState.testOpenedAt} />
                <TestStep
                  done={Boolean(testState.testClickedAt)}
                  label={template === "sale-20" ? "Кликнато" : "Кликнато, кодът е приложен"}
                  at={testState.testClickedAt}
                />
              </ul>
            ) : null}
            {waitingForTest ? <p className="text-xs text-slate-400">Отвори писмото в пощата си. Отметките се обновяват сами.</p> : null}
          </div>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={onClose} className={btn.quiet}>
              Назад
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={send}
              className={btn.primary}
            >
              {busy ? "Изпраща се…" : "Изпрати"}
            </button>
          </div>
        </div>
        <div className="min-h-[420px] overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
          {preview ? (
            <iframe title="Преглед" srcDoc={preview.html} sandbox="" className="h-full min-h-[420px] w-full bg-white" />
          ) : (
            <div className="grid h-full place-items-center text-sm text-slate-400">Преглед…</div>
          )}
        </div>
      </div>
    </div>
  );
}
