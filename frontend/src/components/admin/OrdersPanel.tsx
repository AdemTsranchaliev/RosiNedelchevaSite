"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Spinner } from "@/components/Loader";
import type { ProductReview } from "@/components/admin/ReviewsPanel";
import { FilterSelect, matches, Pager, SearchBox, usePaged } from "@/components/admin/ListControls";
import {
  CourierNote,
  inOffice,
  isBoxNow,
  isLate,
  isTestOrder,
  LabelButton,
  latestCheck,
  money,
  officeReminded,
  orderHasReview,
  orderTimeline,
  paymentInfo,
  paymentLabel,
  reviewReminded,
  shipmentTrack,
  stamp,
  StatusBadge,
  statusColor,
  statusFlow,
  StatusGlyph,
  statusLabel,
  statusMoves,
  TestBadge,
  testOrderEmail,
  waybillLocked,
  type NekorektenView,
  type ReputationCheck,
  type ShipmentView,
  type ShopOrder,
} from "@/components/admin/order-tools";
import { BackLink, btn, card, ConfirmDialog, Empty, input, listCard, Notice, PageHeader, Tabs, Toast } from "@/components/admin/ui";
import { api } from "@/lib/session";

/** Действията, които искат потвърждение. Един прозорец обслужва и списъка, и самата поръчка. */
type Action =
  | { kind: "status"; order: ShopOrder; status: string; label: string }
  | { kind: "office" | "review" | "waybill" | "delete-waybill" | "delete-order"; order: ShopOrder };

type Props = {
  orders: ShopOrder[];
  checks: ReputationCheck[];
  reviews: ProductReview[];
  onChange: () => Promise<void>;
};

const tabLabel: Record<string, string> = {
  all: "Всички",
  new: "Нови",
  confirmed: "Потвърдени",
  shipped: "Изпратени",
  completed: "Завършени",
  unclaimed: "Непотърсени",
  returned: "Върнати",
  cancelled: "Отказани",
  test: "Тестови",
};

function inTab(order: ShopOrder, tab: string) {
  if (tab === "test") return isTestOrder(order);
  if (tab === "all") return order.status !== "cancelled";
  return order.status === tab;
}

const failure: Record<Action["kind"], string> = {
  status: "Статусът не се записа.",
  office: "Напомнянето не се изпрати.",
  review: "Напомнянето за отзив не се изпрати.",
  waybill: "Товарителницата не се създаде.",
  "delete-waybill": "Товарителницата не се изтри.",
  "delete-order": "Тестовата поръчка не се изтри.",
};

export function OrdersPanel({ orders, checks, reviews, onChange }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const requestedTab = params.get("status") ?? "all";
  const tab = requestedTab in tabLabel ? requestedTab : "all";
  const selectedId = Number(params.get("order")) || null;
  const selected = orders.find((order) => order.id === selectedId) ?? null;

  const [query, setQuery] = useState("");
  const [payment, setPayment] = useState<"all" | "cod" | "paid" | "unpaid">("all");
  const [period, setPeriod] = useState<"all" | "7" | "30" | "90">("all");
  const [periodStart, setPeriodStart] = useState(0);
  const [action, setAction] = useState<Action | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Отворената поръчка и табът са в адреса, за да работи бутонът „Назад“ на браузъра.
  function address(nextTab: string, orderId?: number) {
    const next = new URLSearchParams();
    if (nextTab !== "all") next.set("status", nextTab);
    if (orderId) next.set("order", String(orderId));
    const search = next.toString();
    return search ? `${pathname}?${search}` : pathname;
  }

  function ask(next: Action) {
    setError("");
    setAction(next);
  }

  async function run(note: string) {
    if (!action || busy) return;
    const { order } = action;
    setBusy(true);
    setError("");
    try {
      let done = "";
      if (action.kind === "status") {
        await api(`/api/orders/${order.id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: action.status, note, trackingCode: order.trackingCode ?? "" }),
        });
        done = `${order.number}: ${statusLabel[action.status].toLowerCase()}.`;
      } else if (action.kind === "office") {
        await api(`/api/orders/${order.id}/office-reminder`, { method: "POST" });
        done = `Напомнянето е изпратено до ${order.email}.`;
      } else if (action.kind === "review") {
        await api(`/api/orders/${order.id}/review-reminder`, { method: "POST" });
        done = `Молбата за отзив е изпратена до ${order.email}.`;
      } else if (action.kind === "waybill") {
        await api(`/api/courier/orders/${order.id}/label`, { method: "POST" });
        done = `Товарителницата за ${order.number} е създадена.`;
      } else if (action.kind === "delete-waybill") {
        await api(`/api/courier/orders/${order.id}/label`, { method: "DELETE" });
        done = "Товарителницата е изтрита.";
      } else {
        await api(`/api/orders/${order.id}`, { method: "DELETE" });
        done = "Тестовата поръчка е изтрита.";
        router.replace(address(tab));
      }
      setAction(null);
      setToast(done);
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failure[action.kind]);
    } finally {
      setBusy(false);
    }
  }

  const unclaimedPeople = new Set(
    orders.filter((order) => order.status === "unclaimed" && !isTestOrder(order)).map((order) => order.email.toLowerCase()),
  );
  const flagged = (order: ShopOrder) => unclaimedPeople.has(order.email.toLowerCase()) || (latestCheck(checks, order.phone)?.count ?? 0) > 0;

  const found = orders.filter((order) => {
    if (payment === "cod" && order.paymentMethod !== "cod") return false;
    if (payment === "paid" && (order.paymentMethod === "cod" || order.paymentStatus !== "paid")) return false;
    if (payment === "unpaid" && (order.paymentMethod === "cod" || order.paymentStatus === "paid")) return false;
    if (periodStart && new Date(order.createdAt).getTime() < periodStart) return false;
    return matches(query, order.number, order.customerName, order.city, order.phone, order.email, order.trackingCode);
  });
  const visible = found.filter((order) => inTab(order, tab));
  const listTotal = visible.reduce((sum, order) => sum + order.total, 0);
  const paged = usePaged(visible, [tab, query, payment, period]);
  const tabs = Object.keys(tabLabel)
    .map((id) => ({ id, label: tabLabel[id], count: found.filter((order) => inTab(order, id)).length }))
    .filter((item) => item.id === "all" || statusFlow.includes(item.id as (typeof statusFlow)[number]) || item.count > 0 || item.id === tab);
  const filtered = query !== "" || payment !== "all" || period !== "all";

  const dialog = action ? (
    <ActionDialog
      key={`${action.kind}-${action.order.id}`}
      action={action}
      busy={busy}
      error={error}
      onCancel={() => {
        setAction(null);
        setError("");
      }}
      onConfirm={run}
    />
  ) : null;

  if (selected) {
    return (
      <>
        <OrderDetail
          key={`${selected.id}-${selected.trackingCode ?? ""}`}
          order={selected}
          checks={checks}
          review={reviews.find((item) => item.orderId === selected.id) ?? null}
          flagged={flagged(selected)}
          onBack={() => router.push(address(tab))}
          onAsk={ask}
          onChange={onChange}
          onDone={setToast}
        />
        {dialog}
        <Toast text={toast} onDone={() => setToast("")} />
      </>
    );
  }

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Поръчки" hint="Бутонът към всяка поръчка е следващата стъпка. Натисни името, за да видиш всичко за нея." />
      <Tabs label="Статус" value={tab} onChange={(next) => router.replace(address(next), { scroll: false })} options={tabs} className="mt-5" />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
        <SearchBox value={query} onChange={setQuery} placeholder="Номер, име, град, телефон или имейл" className="col-span-2 sm:flex-1" />
        <FilterSelect
          label="Плащане"
          value={payment}
          onChange={setPayment}
          options={[
            { id: "all", label: "Всички плащания" },
            { id: "cod", label: "Наложен платеж" },
            { id: "paid", label: "Карта · платено" },
            { id: "unpaid", label: "Карта · чака" },
          ]}
        />
        <FilterSelect
          label="Период"
          value={period}
          onChange={(next) => {
            setPeriod(next);
            setPeriodStart(next === "all" ? 0 : Date.now() - Number(next) * 86_400_000);
          }}
          options={[
            { id: "all", label: "Цялото време" },
            { id: "7", label: "Последните 7 дни" },
            { id: "30", label: "Последните 30 дни" },
            { id: "90", label: "Последните 90 дни" },
          ]}
        />
      </div>
      {tab === "test" ? <Notice>Поръчките от {testOrderEmail} са тестови. Не влизат в оборота и в отчета за НАП.</Notice> : null}

      {visible.length === 0 ? (
        <Empty>{filtered ? "Няма поръчки за това търсене." : "Тук няма поръчки."}</Empty>
      ) : (
        <>
          <p className="mt-4 text-sm text-slate-500">
            {visible.length} {visible.length === 1 ? "поръчка" : "поръчки"} за <span className="font-medium tabular-nums text-slate-950">{money(listTotal)}</span>
          </p>
          <ul className={`mt-2 ${listCard}`}>
            {paged.items.map((order) => (
              <OrderRow
                key={order.id}
                order={order}
                flagged={flagged(order)}
                reviewed={orderHasReview(reviews, order.id)}
                onOpen={() => router.push(address(tab, order.id))}
                onAsk={ask}
              />
            ))}
          </ul>
        </>
      )}
      <Pager paged={paged} unit="поръчки" />
      {dialog}
      <Toast text={toast} onDone={() => setToast("")} />
    </div>
  );
}

/** Само следващата стъпка. Останалото е вътре в поръчката. */
function nextStep(order: ShopOrder, reviewed: boolean): { label: string; action: Action; strong: boolean } | null {
  if (order.status === "new") {
    if (order.paymentStatus === "unpaid") return null;
    return { label: "Потвърди", action: { kind: "status", order, status: "confirmed", label: "Потвърди" }, strong: true };
  }
  if (order.status === "confirmed") {
    return order.trackingCode
      ? { label: "Изпратена е", action: { kind: "status", order, status: "shipped", label: "Маркирай като изпратена" }, strong: true }
      : { label: "Товарителница", action: { kind: "waybill", order }, strong: true };
  }
  if (order.status === "unclaimed") return { label: "Върната е", action: { kind: "status", order, status: "returned", label: "Върната" }, strong: false };
  if (inOffice(order)) return { label: officeReminded(order) ? "Напомни пак" : "Напомни за офиса", action: { kind: "office", order }, strong: isLate(order) };
  if (order.status === "completed" && !isTestOrder(order) && !reviewed && !reviewReminded(order)) {
    return { label: "Поискай отзив", action: { kind: "review", order }, strong: false };
  }
  return null;
}

function OrderRow({ order, flagged, reviewed, onOpen, onAsk }: { order: ShopOrder; flagged: boolean; reviewed: boolean; onOpen: () => void; onAsk: (action: Action) => void }) {
  const step = nextStep(order, reviewed);
  return (
    <li className="flex flex-col gap-3 px-4 py-3.5 transition hover:bg-slate-50 md:flex-row md:items-center md:px-5">
      <button
        type="button"
        onClick={onOpen}
        className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 text-left md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_minmax(0,1.3fr)_5.5rem] md:items-center"
      >
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-medium text-slate-950">
            <span className="min-w-0 break-words">{order.customerName}</span>
            {isTestOrder(order) ? <TestBadge /> : null}
          </span>
          <span className="mt-0.5 block text-xs text-slate-500">
            {order.number} · {stamp(order.createdAt)}
          </span>
          {flagged ? <span className="mt-0.5 block text-xs font-medium text-rose-700">Внимание: непотърсена пратка или сигнал</span> : null}
        </span>
        <span className="row-start-2 min-w-0 text-sm text-slate-600 md:row-start-auto">
          {order.city}
          <span className="block text-xs text-slate-500">{paymentLabel(order)}</span>
        </span>
        <span className="row-start-2 flex flex-col items-end gap-1 text-right md:row-start-auto md:items-start md:text-left">
          <StatusBadge status={order.status} />
          <CourierNote status={order.courierStatus} since={order.courierStaySince} until={order.courierStayUntil} />
        </span>
        <span className="col-start-2 row-start-1 text-right font-medium tabular-nums text-slate-950 md:col-start-auto md:row-start-auto">{money(order.total)}</span>
      </button>
      <span className={`shrink-0 md:block md:w-44 ${step ? "" : "hidden"}`}>
        {step ? (
          <button type="button" onClick={() => onAsk(step.action)} className={`${step.strong ? btn.primary : btn.secondary} w-full`}>
            {step.label}
          </button>
        ) : null}
      </span>
    </li>
  );
}

function ActionDialog({ action, busy, error, onCancel, onConfirm }: { action: Action; busy: boolean; error: string; onCancel: () => void; onConfirm: (note: string) => void }) {
  const [note, setNote] = useState("");
  const { order } = action;
  const shared = { busy, error, onCancel, onConfirm: () => onConfirm(note.trim()) };

  if (action.kind === "status") {
    const returned = action.status === "returned";
    return (
      <ConfirmDialog
        {...shared}
        title={`${order.number}: ${statusLabel[action.status].toLowerCase()}`}
        confirmLabel={action.label}
        busyLabel="Записва се…"
        danger={action.status === "cancelled"}
        disabled={returned && !note.trim()}
      >
        <p>
          {order.customerName} ще получи имейл за новия статус.
          {action.status === "completed" ? " Ще получи и покана за отзив." : ""}
        </p>
        <label className="mt-4 block font-medium text-slate-700">
          {returned ? "Причина за връщането" : "Бележка в историята (по желание)"}
          <textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} className={input} />
        </label>
        {returned ? <p className="mt-1.5 text-xs text-slate-500">Задължителна е. Клиентът я вижда в имейла.</p> : null}
      </ConfirmDialog>
    );
  }
  if (action.kind === "waybill") {
    return (
      <ConfirmDialog {...shared} title="Създаване на товарителница" confirmLabel={isBoxNow(order) ? "Създай в BOX NOW" : "Създай в Еконт"} busyLabel="Създава се…">
        <p>
          {order.number} · {order.customerName}, {order.city}, {order.address}
        </p>
        <p className="mt-2">
          {isBoxNow(order)
            ? "Доставката за клиента е безплатна и е платена с карта. Стикерът се пуска към склада на BOX NOW."
            : "Клиентът получава SMS. Ако не потърси пратката 7 дни, Еконт я връща и двете доставки са за твоя сметка."}
        </p>
      </ConfirmDialog>
    );
  }
  if (action.kind === "office") {
    return (
      <ConfirmDialog {...shared} title="Напомняне за офиса" confirmLabel="Изпрати имейла" busyLabel="Изпраща се…">
        {order.customerName} ще получи имейл на {order.email}, че поръчка {order.number} е в офис на куриер.
        {officeReminded(order) ? " Такова напомняне вече е изпращано." : ""}
      </ConfirmDialog>
    );
  }
  if (action.kind === "review") {
    return (
      <ConfirmDialog {...shared} title="Молба за отзив" confirmLabel="Изпрати имейла" busyLabel="Изпраща се…">
        {order.customerName} ще получи имейл на {order.email} с молба да остави отзив за поръчка {order.number}.
        {reviewReminded(order) ? " Такава молба вече е изпращана." : ""}
      </ConfirmDialog>
    );
  }
  if (action.kind === "delete-waybill") {
    return (
      <ConfirmDialog {...shared} title="Изтриване на товарителница" confirmLabel="Изтрий" busyLabel="Изтрива се…" danger>
        Товарителница {order.trackingCode} ще бъде изтрита в {isBoxNow(order) ? "BOX NOW" : "Еконт"} и махната от поръчката.
      </ConfirmDialog>
    );
  }
  return (
    <ConfirmDialog {...shared} title="Изтриване на тестова поръчка" confirmLabel="Изтрий" busyLabel="Изтрива се…" danger>
      Поръчка {order.number} от {order.email} ще бъде махната. Ако има товарителница, тя се отказва.
    </ConfirmDialog>
  );
}

function stepText(order: ShopOrder, reviewed: boolean) {
  if (order.status === "new") {
    return order.paymentStatus === "unpaid" ? "Плащането с карта още не е минало. Изчакай го, преди да потвърдиш." : "Провери данните и потвърди поръчката.";
  }
  if (order.status === "confirmed") {
    return order.trackingCode ? "Разпечатай етикета, предай пратката на куриера и я отбележи като изпратена." : "Създай товарителница, за да подготвиш пратката.";
  }
  if (order.status === "shipped") {
    if (isLate(order)) return "Пратката стои дълго в офиса. Напомни на клиента, преди да се върне.";
    if (inOffice(order)) return "Пратката чака клиента в офиса.";
    return "Пратката пътува. Когато клиентът я вземе, завърши поръчката.";
  }
  if (order.status === "unclaimed") return "Клиентът не е потърсил пратката. Когато се върне при теб, отбележи я като върната.";
  if (order.status === "completed") return reviewed ? "Поръчката е завършена и има отзив." : "Поръчката е завършена.";
  return "Поръчката е приключила.";
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-sm font-medium text-slate-950">{children}</dd>
    </div>
  );
}

const textLink = "underline decoration-slate-300 underline-offset-4 hover:decoration-slate-900";

function OrderDetail({
  order,
  checks,
  review,
  flagged,
  onBack,
  onAsk,
  onChange,
  onDone,
}: {
  order: ShopOrder;
  checks: ReputationCheck[];
  review: ProductReview | null;
  flagged: boolean;
  onBack: () => void;
  onAsk: (action: Action) => void;
  onChange: () => Promise<void>;
  onDone: (text: string) => void;
}) {
  const [tracking, setTracking] = useState(order.trackingCode ?? "");
  const [shipment, setShipment] = useState<ShipmentView | null>(null);
  const [freshCheck, setFreshCheck] = useState<NekorektenView | null>(null);
  const [working, setWorking] = useState<"" | "track" | "reputation" | "tracking">("");
  const [error, setError] = useState("");

  const saved = latestCheck(checks, order.phone);
  const reputation: NekorektenView | null = freshCheck ?? saved;
  const test = isTestOrder(order);
  const subtotal = order.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const step = statusFlow.indexOf(order.status as (typeof statusFlow)[number]);
  const moves = statusMoves(order.status);
  const pay = paymentInfo(order, shipment);
  const canAskReview = order.status === "completed" && !test && !review;
  const toOffice = order.deliveryType === "office" || shipment?.delivery === "До офис";
  const delivery = isBoxNow(order)
    ? `BOX NOW ${order.officeName || order.officeCode || ""}`.trim()
    : toOffice
      ? `Еконт, офис ${order.officeName || shipment?.officeName || order.officeCode || shipment?.officeCode || ""}`.trim()
      : "Еконт, до адрес";
  const needsWaybill = order.status === "confirmed" && !order.trackingCode;

  async function work(kind: typeof working, job: () => Promise<void>, fallback: string) {
    setWorking(kind);
    setError("");
    try {
      await job();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : fallback);
    } finally {
      setWorking("");
    }
  }

  const checkShipment = () =>
    work(
      "track",
      async () => {
        setShipment(await api<ShipmentView>(`/api/courier/orders/${order.id}/track`));
        await onChange();
        onDone("Статусът от Еконт е обновен.");
      },
      "Еконт не върна статус.",
    );

  const checkReputation = () =>
    work(
      "reputation",
      async () => {
        setFreshCheck(await api<NekorektenView>(`/api/orders/${order.id}/nekorekten`));
        await onChange();
      },
      "Некоректен не върна резултат.",
    );

  const saveTracking = () =>
    work(
      "tracking",
      async () => {
        await api(`/api/orders/${order.id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: order.status, note: "", trackingCode: tracking.trim() }),
        });
        await onChange();
        onDone("Номерът на товарителницата е записан.");
      },
      "Товарителницата не се записа.",
    );

  const primaryMove = moves.primary ? (
    <button
      type="button"
      onClick={() => onAsk({ kind: "status", order, status: moves.primary.status, label: moves.primary.label })}
      className={needsWaybill || (inOffice(order) && isLate(order)) ? btn.secondary : btn.primary}
    >
      {moves.primary.label}
    </button>
  ) : null;

  return (
    <div className="mx-auto max-w-5xl">
      <BackLink onClick={onBack}>Всички поръчки</BackLink>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2">
        <h1 className="text-3xl">{order.number}</h1>
        <StatusBadge status={order.status} />
        {test ? <TestBadge /> : null}
        <p className="ml-auto text-2xl font-semibold tabular-nums tracking-tight text-slate-950">{money(order.total)}</p>
      </div>
      <p className="mt-1 text-sm text-slate-500">
        Поръчана на {stamp(order.createdAt)}
        {test ? " · не влиза в оборота и в отчета за НАП" : ""}
      </p>
      {error ? <Notice tone="error">{error}</Notice> : null}

      <section className={`mt-5 ${card}`} aria-label="Следваща стъпка">
        {step >= 0 ? (
          <ol className="mb-5 grid grid-cols-4 gap-1.5">
            {statusFlow.map((status, index) => (
              <li key={status} aria-current={index === step ? "step" : undefined}>
                <span className={`block h-1.5 rounded-full ${index <= step ? "" : "bg-slate-100"}`} style={index <= step ? { background: statusColor[order.status] } : undefined} />
                <span className={`mt-1.5 block text-xs ${index === step ? "font-semibold text-slate-950" : "text-slate-500"}`}>{statusLabel[status]}</span>
              </li>
            ))}
          </ol>
        ) : null}
        <p className="font-medium text-slate-950">{stepText(order, Boolean(review))}</p>
        <div className="mt-4 flex flex-col gap-2 empty:hidden sm:flex-row sm:flex-wrap">
          {needsWaybill ? (
            <button type="button" onClick={() => onAsk({ kind: "waybill", order })} className={btn.primary}>
              {isBoxNow(order) ? "Създай в BOX NOW" : "Създай в Еконт"}
            </button>
          ) : null}
          {inOffice(order) ? (
            <button type="button" onClick={() => onAsk({ kind: "office", order })} className={isLate(order) ? btn.primary : btn.secondary}>
              Напомни за офиса
            </button>
          ) : null}
          {primaryMove}
          {order.status === "confirmed" ? <LabelButton order={order} className={btn.secondary} onError={setError} /> : null}
          {canAskReview ? (
            <button type="button" onClick={() => onAsk({ kind: "review", order })} className={btn.secondary}>
              {reviewReminded(order) ? "Поискай отзив пак" : "Поискай отзив"}
            </button>
          ) : null}
          {moves.more.map((move) => (
            <button
              key={move.status}
              type="button"
              onClick={() => onAsk({ kind: "status", order, status: move.status, label: move.status === "cancelled" ? "Откажи поръчката" : move.label })}
              className={`${btn.quiet} sm:first-of-type:ml-auto`}
            >
              {move.status === "cancelled" ? "Откажи поръчката" : move.label}
            </button>
          ))}
        </div>
      </section>

      {order.note ? (
        <Notice tone="warning">
          <span className="font-semibold">Коментар от клиента:</span> {order.note}
        </Notice>
      ) : null}

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <section className={card}>
            <h2 className="text-base font-semibold">Клиент и доставка</h2>
            {flagged ? <Notice tone="error" className="mt-3">Този клиент има непотърсена пратка или сигнал в Некоректен.</Notice> : null}
            <dl className="mt-2 divide-y divide-slate-100">
              <Row label="Получател">{order.customerName}</Row>
              <Row label="Телефон">
                <a href={`tel:${order.phone}`} className={textLink}>{order.phone}</a>
              </Row>
              <Row label="Имейл">
                <a href={`mailto:${order.email}`} className={`break-all ${textLink}`}>{order.email}</a>
              </Row>
              <Row label="Доставка">{delivery}</Row>
              <Row label="Адрес">{[order.city, order.address].filter(Boolean).join(", ")}</Row>
              <Row label="Плащане">
                {pay.method}
                <span className={`block font-normal ${pay.passed ? "text-teal-800" : "text-amber-800"}`}>
                  {pay.state}
                  {pay.when ? ` · ${pay.when}` : ""}
                </span>
              </Row>
            </dl>
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold">Продукти</h2>
            <ul className="mt-2 divide-y divide-slate-100 text-sm">
              {order.items.map((item) => (
                <li key={item.title} className="flex justify-between gap-4 py-2.5">
                  <span className="min-w-0 break-words">
                    {item.title} <span className="text-slate-500">× {item.quantity}</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{money(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1 border-t border-slate-200 pt-3 text-sm">
              {order.discountPercent ? (
                <>
                  <p className="flex justify-between text-slate-500">
                    <span>Междинна сума</span>
                    <span className="tabular-nums">{money(subtotal)}</span>
                  </p>
                  <p className="flex justify-between text-slate-500">
                    <span>
                      Отстъпка {order.discountPercent}%{order.promoCode ? ` · ${order.promoCode}` : ""}
                    </span>
                    <span className="tabular-nums">−{money(subtotal - order.total)}</span>
                  </p>
                </>
              ) : null}
              <p className="flex justify-between font-semibold text-slate-950">
                <span>Общо</span>
                <span className="tabular-nums">{money(order.total)}</span>
              </p>
            </div>
          </section>

          {review ? <OrderReview review={review} /> : null}
        </div>

        <div className="grid gap-4">
          <section className={card}>
            <h2 className="text-base font-semibold">Пратка</h2>
            {order.trackingCode ? (
              <>
                <p className="mt-2 text-sm">
                  <a href={shipmentTrack(order)} target="_blank" rel="noreferrer" className={`font-medium text-slate-950 ${textLink}`}>
                    {order.trackingCode}
                  </a>
                </p>
                {isBoxNow(order) ? null : (
                  <p className="mt-1">
                    <CourierNote
                      status={shipment?.status || order.courierStatus || "Още не е проверена в Еконт"}
                      since={shipment?.staySince || order.courierStaySince}
                      until={shipment?.stayUntil || order.courierStayUntil}
                    />
                  </p>
                )}
                <div className="mt-4 grid gap-2">
                  {isBoxNow(order) ? null : (
                    <button type="button" disabled={working !== ""} onClick={checkShipment} className={btn.secondary}>
                      {working === "track" ? <Spinner /> : null}
                      {working === "track" ? "Проверява се…" : "Провери в Еконт"}
                    </button>
                  )}
                  {order.status === "confirmed" ? null : <LabelButton order={order} className={btn.secondary} onError={setError} />}
                  {inOffice(order) ? null : (
                    <button type="button" onClick={() => onAsk({ kind: "office", order })} className={btn.secondary}>
                      Напомни, че е в офис
                    </button>
                  )}
                  {waybillLocked(order) ? null : (
                    <button type="button" onClick={() => onAsk({ kind: "delete-waybill", order })} className={btn.dangerQuiet}>
                      Изтрий товарителницата
                    </button>
                  )}
                </div>
                {waybillLocked(order) ? <p className="mt-3 text-xs text-slate-500">Пратката е изпратена. Товарителницата не се трие.</p> : null}
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-slate-500">Още няма товарителница.</p>
                {needsWaybill ? null : (
                  <button type="button" onClick={() => onAsk({ kind: "waybill", order })} className={`mt-3 w-full ${btn.secondary}`}>
                    {isBoxNow(order) ? "Създай в BOX NOW" : "Създай в Еконт"}
                  </button>
                )}
              </>
            )}
            <details className="mt-4 border-t border-slate-100 pt-3">
              <summary className="cursor-pointer py-1 text-sm text-slate-600">Въведи номер ръчно</summary>
              <label className="mt-2 block text-sm font-medium text-slate-700">
                Номер на товарителница
                <input value={tracking} onChange={(event) => setTracking(event.target.value)} className={input} />
              </label>
              {order.status === "new" ? null : <p className="mt-2 text-xs text-slate-500">При запис клиентът получава отново имейла за текущия статус.</p>}
              <button type="button" disabled={working !== "" || !tracking.trim() || tracking.trim() === order.trackingCode} onClick={saveTracking} className={`mt-3 w-full ${btn.secondary}`}>
                {working === "tracking" ? "Записва се…" : "Запази номера"}
              </button>
            </details>
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold">Некоректен</h2>
            {reputation ? (
              reputation.count === 0 ? (
                <p className="mt-2 text-sm text-teal-800">
                  Няма сигнали за {reputation.phone || order.phone}.
                  {reputation.checkedAt ? <span className="block text-xs text-slate-500">Проверено {stamp(reputation.checkedAt)}</span> : null}
                </p>
              ) : (
                <>
                  <p className="mt-2 text-sm font-medium text-rose-700">
                    {reputation.count === 1 ? "1 сигнал" : `${reputation.count} сигнала`} за {reputation.phone}
                  </p>
                  <ul className="mt-2 grid gap-2">
                    {reputation.reports.map((report) => (
                      <li key={report.id || report.url}>
                        <a href={report.url} target="_blank" rel="noreferrer" className="block rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-800">
                          <span className="font-medium">
                            {report.name || "Сигнал"}
                            {report.date ? ` · ${report.date}` : ""}
                          </span>
                          {report.text ? <span className="mt-1 block text-xs text-slate-600">{report.text}</span> : null}
                        </a>
                      </li>
                    ))}
                  </ul>
                </>
              )
            ) : (
              <>
                <p className="mt-1 text-sm text-slate-500">Провери дали има сигнали за телефона.</p>
                <button type="button" disabled={working !== "" || !order.phone} onClick={checkReputation} className={`mt-3 w-full ${btn.secondary}`}>
                  {working === "reputation" ? <Spinner /> : null}
                  {working === "reputation" ? "Проверява се…" : "Провери телефона"}
                </button>
              </>
            )}
          </section>

          <section className={card}>
            <h2 className="text-base font-semibold">История</h2>
            <ol className="mt-3 space-y-4">
              {[...orderTimeline(order)].reverse().map((event, index) => (
                <li key={`${event.at}-${index}`} className="flex gap-3 text-sm">
                  <span className="mt-0.5" style={{ color: statusColor[event.status] }}>
                    <StatusGlyph status={event.status} />
                  </span>
                  <span className="min-w-0">
                    <span className="font-medium text-slate-950">{statusLabel[event.status] ?? event.status}</span>
                    <span className="block text-xs text-slate-500">{stamp(event.at)}</span>
                    {event.note ? <span className="mt-0.5 block break-words text-slate-600">{event.note}</span> : null}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          {test ? (
            <button type="button" onClick={() => onAsk({ kind: "delete-order", order })} className={btn.dangerQuiet}>
              Изтрий тестовата поръчка
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function OrderReview({ review }: { review: ProductReview }) {
  const published = review.status === "published";
  return (
    <section className={card}>
      <h2 className="text-base font-semibold">Отзив · {review.rating} от 5</h2>
      <p className="mt-1 text-sm text-slate-500">
        {review.authorName}
        {review.city ? `, ${review.city}` : ""} · {published ? "публикуван" : review.status === "hidden" ? "скрит" : "чака одобрение"}
      </p>
      {review.body ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">{review.body}</p> : null}
      {published ? (
        <a href={`/karti#revyu-${review.id}`} target="_blank" rel="noreferrer" className={`mt-3 ${btn.secondary}`}>
          Виж в продукта
        </a>
      ) : null}
    </section>
  );
}
