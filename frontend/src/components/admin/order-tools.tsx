"use client";

import { useState } from "react";
import { Spinner } from "@/components/Loader";
import type { ProductReview } from "@/components/admin/ReviewsPanel";
import { API_URL } from "@/lib/api";
import { readToken } from "@/lib/session";

/* Общото за поръчките: видове, статуси, плащане, престой в офис и етикети. */

export type OrderLine = { title: string; price: number; quantity: number };
export type OrderEvent = { status: string; note: string; at: string };
export type ShopOrder = {
  id: number;
  number: string;
  customerName: string;
  phone: string;
  email: string;
  isTest?: boolean;
  city: string;
  address: string;
  note: string;
  paymentMethod?: string;
  paymentStatus?: string | null;
  paidAt?: string | null;
  courier?: string;
  deliveryType?: string;
  officeCode?: string | null;
  officeName?: string | null;
  total: number;
  promoCode?: string | null;
  discountPercent?: number;
  status: string;
  trackingCode?: string | null;
  courierStatus?: string | null;
  courierCheckedAt?: string | null;
  courierStaySince?: string | null;
  courierStayUntil?: string | null;
  labelUrl?: string | null;
  createdAt: string;
  items: OrderLine[];
  history?: OrderEvent[];
};

export const testOrderEmail = "admin@rosinedelcheva.com";

export function isTestOrder(order: { isTest?: boolean; email?: string }) {
  return order.isTest === true || order.email?.trim().toLowerCase() === testOrderEmail;
}

export function TestBadge() {
  return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">Тест</span>;
}

export type ReputationCheck = {
  id: number;
  orderId?: number | null;
  name: string;
  email: string;
  phone: string;
  count: number;
  checkedAt: string;
  reports: { id: string; name: string; phone: string; email: string; text: string; date: string; url: string }[];
};

export const statusLabel: Record<string, string> = {
  new: "Нова",
  confirmed: "Потвърдена",
  shipped: "Изпратена",
  completed: "Завършена",
  cancelled: "Отказана",
  unclaimed: "Непотърсена",
  returned: "Върната",
};

export const money = (value: number) => `${value.toFixed(2).replace(".", ",")} €`;

export function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("bg-BG", { dateStyle: "medium", timeStyle: "short" });
}

export type ShipmentView = {
  status: string;
  delivery: string;
  officeCode: string;
  officeName: string;
  cashOnDelivery?: boolean;
  collectedAmount?: number;
  collectedAt?: string | null;
  paidAmount?: number;
  paidAt?: string | null;
  staySince?: string | null;
  stayUntil?: string | null;
};

export type NekorektenView = {
  count: number;
  phone: string;
  checkedAt?: string | null;
  reports: { id: string; name: string; phone: string; email: string; text: string; date: string; url: string }[];
};

export function phoneKey(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.startsWith("00")) return digits.slice(2);
  if (digits.startsWith("0")) return `359${digits.slice(1)}`;
  if (digits.length === 9) return `359${digits}`;
  return digits;
}

export function latestCheck(checks: ReputationCheck[], phone: string) {
  const key = phoneKey(phone);
  if (!key) return null;
  return checks.find((item) => phoneKey(item.phone) === key) ?? null;
}

export function paymentLabel(order: ShopOrder) {
  if (order.paymentMethod === "cod") return "Наложен платеж";
  if (order.paymentStatus === "paid") return "С карта · платено";
  if (order.paymentStatus === "unpaid") return "С карта · чака";
  return "С карта";
}

export function stayDays(since?: string | null, until?: string | null) {
  if (!since) return null;
  const start = new Date(since).getTime();
  if (Number.isNaN(start)) return null;
  const end = until ? new Date(until).getTime() : Date.now();
  if (Number.isNaN(end)) return null;
  return Math.max(0, Math.floor((end - start) / 86_400_000));
}

export function stayText(days: number) {
  if (days === 0) return "днес";
  if (days === 1) return "1 ден престой";
  return `${days} дни престой`;
}

export function paymentInfo(order: ShopOrder, shipment: ShipmentView | null) {
  const cod = order.paymentMethod === "cod";
  const paidAt = shipment?.paidAt || shipment?.collectedAt || "";
  const amount = Math.max(shipment?.paidAmount ?? 0, shipment?.collectedAmount ?? 0);
  if (cod && paidAt && amount > 0) {
    return { method: "Наложен платеж", state: `Минало · ${money(amount)}`, when: stamp(paidAt), passed: true };
  }
  if (cod) return { method: "Наложен платеж", state: "Още не е минало", when: "", passed: false };
  if (order.paymentStatus === "paid") {
    return { method: "С карта", state: `Платено · ${money(order.total)}`, when: order.paidAt ? stamp(order.paidAt) : "", passed: true };
  }
  if (order.paymentStatus === "unpaid") return { method: "С карта", state: "Чака плащане", when: "", passed: false };
  return { method: "С карта", state: "Още не е минало", when: "", passed: false };
}

export const statusColor: Record<string, string> = {
  new: "#3b6ea5",
  confirmed: "#1f7a6b",
  shipped: "#5b6ad6",
  completed: "#314155",
  cancelled: "#b24a5c",
  unclaimed: "#dc2626",
  returned: "#9f1239",
};

export function dayKey(iso: string) {
  const date = new Date(iso);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function recentDays(count: number) {
  const days: { key: string; label: string }[] = [];
  const now = new Date();
  for (let index = count - 1; index >= 0; index -= 1) {
    const date = new Date(now);
    date.setDate(now.getDate() - index);
    days.push({
      key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
      label: `${date.getDate()}.${date.getMonth() + 1}`,
    });
  }
  return days;
}

export const statusFlow = ["new", "confirmed", "shipped", "completed"] as const;

export function statusMoves(status: string) {
  if (status === "new") return { primary: { status: "confirmed", label: "Потвърди" }, more: [{ status: "cancelled", label: "Откажи" }] };
  if (status === "confirmed") return { primary: { status: "shipped", label: "Маркирай като изпратена" }, more: [{ status: "cancelled", label: "Откажи" }] };
  if (status === "shipped") return { primary: { status: "completed", label: "Завърши" }, more: [{ status: "unclaimed", label: "Непотърсена" }, { status: "returned", label: "Върната" }] };
  if (status === "unclaimed") return { primary: { status: "returned", label: "Върната" }, more: [{ status: "completed", label: "Завърши" }] };
  return { primary: null, more: [] as { status: string; label: string }[] };
}

export function isBoxNow(order: { courier?: string | null }) {
  return order.courier === "boxnow";
}

function econtTrack(code: string) {
  return `https://www.econt.com/services/track-shipment/${encodeURIComponent(code)}`;
}

export function shipmentTrack(order: { courier?: string | null; trackingCode?: string | null }) {
  const code = order.trackingCode?.trim();
  if (!code) return undefined;
  return isBoxNow(order) ? `https://boxnow.bg/en/track?id=${encodeURIComponent(code)}` : econtTrack(code);
}

async function openBoxNowLabel(id: number) {
  const token = readToken();
  const response = await fetch(`${API_URL}/api/courier/orders/${id}/label/file`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) {
    let message = "Стикерът от BOX NOW не се отвори.";
    try {
      const body = (await response.json()) as { message?: string };
      if (body.message) message = body.message;
    } catch {
      /* The response is not JSON. */
    }
    throw new Error(message);
  }
  const url = URL.createObjectURL(await response.blob());
  window.open(url, "_blank", "noopener");
}

export function officeReminded(order: ShopOrder) {
  return order.history?.some((event) => event.note.includes("в офис на куриер")) ?? false;
}

export function reviewReminded(order: ShopOrder) {
  return order.history?.some((event) => event.note.includes("напомняне за отзив")) ?? false;
}

export function waybillLocked(order: ShopOrder) {
  return order.status === "shipped" || order.status === "completed" || order.status === "unclaimed" || order.status === "returned";
}

export function orderHasReview(reviews: ProductReview[], orderId: number) {
  return reviews.some((item) => item.orderId === orderId);
}


export function orderTimeline(order: ShopOrder): OrderEvent[] {
  if (order.history && order.history.length > 0) return order.history;
  const created = { status: "new", note: "Получена поръчка", at: order.createdAt };
  if (order.status === "new") return [created];
  return [created, { status: order.status, note: "", at: order.createdAt }];
}

const statusIcon: Record<string, string> = {
  new: "M4 6h16v12H4z M4 6l8 7 8-7",
  confirmed: "M5 12l4 4 10-10",
  shipped: "M3 15h11V8H3z M14 11h4l3 4v3h-7z M7 18a2 2 0 100-4 2 2 0 000 4z M18 18a2 2 0 100-4 2 2 0 000 4z",
  completed: "M12 3l2.2 4.6L19 8.2l-3.5 3.4.8 4.9L12 14.8 7.7 16.5l.8-4.9L5 8.2l4.8-.6z",
  cancelled: "M6 6l12 12 M18 6L6 18",
  unclaimed: "M12 8v5 M12 16h.01 M12 3a9 9 0 100 18 9 9 0 000-18z",
  returned: "M4 12a8 8 0 101.5-4.7 M4 4v5h5",
};

export function StatusGlyph({ status, className = "h-4 w-4" }: { status: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d={statusIcon[status] ?? statusIcon.new} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Статусите са в мек цвят, за да не се бият с бутоните. */
export function StatusBadge({ status, className = "" }: { status: string; className?: string }) {
  const color = statusColor[status] ?? "#64748b";
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${className}`}
      style={{ background: `color-mix(in srgb, ${color} 13%, white)`, color: `color-mix(in srgb, ${color} 82%, black)` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {statusLabel[status] ?? status}
    </span>
  );
}

export function inOffice(order: ShopOrder) {
  return order.status === "shipped" && Boolean(order.courierStatus?.toLowerCase().includes("офис"));
}

/** Непотърсена пратка се връща на 7-ия ден, затова след 5 дни трябва внимание. */
export function isLate(order: ShopOrder) {
  return inOffice(order) && (stayDays(order.courierStaySince, order.courierStayUntil) ?? 0) >= 5;
}

export function CourierNote({ status, since, until }: { status?: string | null; since?: string | null; until?: string | null }) {
  if (!status) return null;
  const days = stayDays(since, until);
  const late = status.toLowerCase().includes("офис") && (days ?? 0) >= 5;
  return (
    <span className={`text-xs ${late ? "font-medium text-rose-700" : "text-slate-500"}`}>
      {status}
      {days !== null ? ` · ${stayText(days)}` : ""}
    </span>
  );
}

export function LabelButton({ order, className, onError }: { order: ShopOrder; className: string; onError: (message: string) => void }) {
  const [opening, setOpening] = useState(false);
  if (!order.trackingCode) return null;
  if (isBoxNow(order)) {
    return (
      <button
        type="button"
        disabled={opening}
        className={className}
        onClick={() => {
          setOpening(true);
          openBoxNowLabel(order.id)
            .catch((cause: unknown) => onError(cause instanceof Error ? cause.message : "Стикерът не се отвори."))
            .finally(() => setOpening(false));
        }}
      >
        {opening ? <Spinner /> : null}
        Отвори етикета
      </button>
    );
  }
  if (!order.labelUrl) return null;
  return (
    <a href={order.labelUrl} target="_blank" rel="noreferrer" className={className}>
      Отвори етикета
    </a>
  );
}
