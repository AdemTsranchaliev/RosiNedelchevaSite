"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import type { EmailCampaign, PromoCode, Promotion, SiteBanner, Subscriber } from "@/components/admin/MarketingPanels";
import type { ShopProduct } from "@/components/admin/ProductEditor";
import type { ProductReview } from "@/components/admin/ReviewsPanel";
import { dayKey, isLate, isTestOrder, money, recentDays, stamp, StatusBadge, statusColor, statusLabel, type ShopOrder } from "@/components/admin/order-tools";
import { card, listCard, PageHeader } from "@/components/admin/ui";

const LOW_STOCK = 15;

function counted(order: ShopOrder) {
  return order.status !== "cancelled" && order.paymentStatus !== "unpaid";
}

function revenueBetween(orders: ShopOrder[], startDaysAgo: number, endDaysAgo: number) {
  const now = Date.now();
  return orders
    .filter((order) => {
      const age = (now - new Date(order.createdAt).getTime()) / 86_400_000;
      return counted(order) && age >= endDaysAgo && age < startDaysAgo;
    })
    .reduce((sum, order) => sum + order.total, 0);
}

export function OverviewPanel({
  orders,
  products,
  reviews,
  subscribers,
  codes,
  campaigns,
  banner,
  promotion,
}: {
  orders: ShopOrder[];
  products: ShopProduct[];
  reviews: ProductReview[];
  subscribers: Subscriber[];
  codes: PromoCode[];
  campaigns: EmailCampaign[];
  banner: SiteBanner;
  promotion: Promotion | null;
}) {
  const real = orders.filter((order) => !isTestOrder(order));
  const paid = real.filter(counted);
  const revenue = paid.reduce((sum, order) => sum + order.total, 0);
  const week = revenueBetween(real, 7, 0);
  const previousWeek = revenueBetween(real, 14, 7);
  const delta = previousWeek === 0 ? null : Math.round(((week - previousWeek) / previousWeek) * 100);
  const units = paid.reduce((sum, order) => sum + order.items.reduce((count, item) => count + item.quantity, 0), 0);
  const latest = [...real].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)).slice(0, 5);
  const cities = [...paid.reduce((map, order) => map.set(order.city, (map.get(order.city) ?? 0) + order.total), new Map<string, number>())]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const today = new Date().toLocaleDateString("bg-BG", { weekday: "long", day: "numeric", month: "long" });

  const count = (test: (order: ShopOrder) => boolean) => real.filter(test).length;
  const tasks = [
    { count: count((order) => order.status === "new" && order.paymentStatus !== "unpaid"), one: "нова поръчка за потвърждаване", many: "нови поръчки за потвърждаване", href: "/admin/porachki?status=new" },
    { count: count((order) => order.status === "confirmed" && !order.trackingCode), one: "поръчка чака товарителница", many: "поръчки чакат товарителница", href: "/admin/porachki?status=confirmed" },
    { count: count((order) => order.status === "confirmed" && Boolean(order.trackingCode)), one: "пратка за предаване на куриера", many: "пратки за предаване на куриера", href: "/admin/porachki?status=confirmed" },
    { count: count(isLate), one: "пратка стои в офиса 5 или повече дни", many: "пратки стоят в офиса 5 или повече дни", href: "/admin/porachki?status=shipped", urgent: true },
    { count: count((order) => order.status === "unclaimed"), one: "непотърсена пратка", many: "непотърсени пратки", href: "/admin/porachki?status=unclaimed", urgent: true },
    { count: reviews.filter((item) => item.status === "pending").length, one: "отзив чака одобрение", many: "отзива чакат одобрение", href: "/admin/revyuta" },
    { count: products.filter((item) => item.isActive && item.stock < LOW_STOCK).length, one: "продукт с малка наличност", many: "продукта с малка наличност", href: "/admin/produkti", urgent: true },
  ].filter((task) => task.count > 0);

  const activeCodes = codes.filter((code) => code.isActive && code.used < code.maxUses && (!code.expiresAt || new Date(code.expiresAt) > new Date()));
  const site: { label: string; value: string; href: string }[] = [
    { label: "Промоция", value: promotion ? `${promotion.name} · −${promotion.percent}%` : "няма", href: "/admin/promocii" },
    { label: "Банер", value: banner.isActive && banner.text ? banner.text : "скрит", href: "/admin/baner" },
    { label: "Валидни кодове", value: activeCodes.length ? activeCodes.map((code) => code.code).join(", ") : "няма", href: "/admin/promokodove" },
    { label: "Абонати", value: `${subscribers.length} · ${campaigns.length} изпратени писма`, href: "/admin/byuletin" },
    ...products.filter((product) => product.isActive).map((product) => ({ label: product.name, value: `${product.stock} бр. налични`, href: "/admin/produkti" })),
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Табло" hint={<span className="inline-block first-letter:uppercase">{today}</span>} />

      <section className="mt-5" aria-labelledby="tasks-title">
        <h2 id="tasks-title" className="text-base font-semibold">За вършене</h2>
        {tasks.length === 0 ? (
          <p className={`mt-2 ${card} text-sm text-slate-600`}>Всичко е свършено. Няма какво да чака.</p>
        ) : (
          <ul className={`mt-2 ${listCard}`}>
            {tasks.map((task) => (
              <li key={task.many}>
                <Link href={task.href} className="flex min-h-14 items-center gap-4 px-4 py-2.5 hover:bg-slate-50 sm:px-5">
                  <span className={`grid h-9 min-w-9 place-items-center rounded-full px-2 text-sm font-semibold tabular-nums ${task.urgent ? "bg-rose-50 text-rose-700" : "bg-slate-100 text-slate-950"}`}>{task.count}</span>
                  <span className="flex-1 text-sm font-medium text-slate-950">{task.count === 1 ? task.one : task.many}</span>
                  <span className="text-slate-500" aria-hidden>→</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Figure label="Последните 7 дни" value={money(week)} hint={delta === null ? `предишните 7: ${money(previousWeek)}` : `${delta > 0 ? "+" : ""}${delta}% спрямо предишните 7`} />
        <Figure label="Последните 30 дни" value={money(revenueBetween(real, 30, 0))} hint="без отказани" />
        <Figure label="Средна поръчка" value={money(paid.length ? revenue / paid.length : 0)} hint={`${units} продадени комплекта`} />
        <Figure label="Оборот общо" value={money(revenue)} hint={`${paid.length} поръчки`} />
      </dl>

      <div className="mt-4 grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid gap-4">
          <section>
            <SectionTitle href="/admin/porachki" link="Всички">Последни поръчки</SectionTitle>
            {latest.length === 0 ? (
              <p className={`mt-2 ${card} text-sm text-slate-500`}>Още няма поръчки.</p>
            ) : (
              <ul className={`mt-2 ${listCard}`}>
                {latest.map((order) => (
                  <li key={order.id}>
                    <Link href={`/admin/porachki?order=${order.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-slate-50 sm:grid-cols-[minmax(0,1fr)_9rem_5.5rem] sm:px-5">
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-950">{order.customerName}</span>
                        <span className="block text-xs text-slate-500">{order.city} · {stamp(order.createdAt)}</span>
                      </span>
                      <span className="justify-self-end sm:order-last sm:col-start-3">
                        <span className="text-sm font-medium tabular-nums text-slate-950">{money(order.total)}</span>
                      </span>
                      <span className="sm:col-start-2 sm:row-start-1"><StatusBadge status={order.status} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className={card}>
            <h2 className="text-base font-semibold">Оборот по дни</h2>
            <p className="text-xs text-slate-500">Последните 30 дни, без отказани</p>
            <RevenueChart orders={real} />
          </section>
        </div>

        <div className="grid gap-4">
          <section>
            <SectionTitle>В момента на сайта</SectionTitle>
            <ul className={`mt-2 ${listCard}`}>
              {site.map((item, index) => (
                <li key={`${item.label}-${index}`}>
                  <Link href={item.href} className="flex min-h-11 items-center justify-between gap-4 px-4 py-2.5 text-sm hover:bg-slate-50">
                    <span className="min-w-0 text-slate-500">{item.label}</span>
                    <span className="min-w-0 text-right font-medium text-slate-950">{item.value}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
          <section className={card}>
            <h2 className="text-base font-semibold">Поръчки по статус</h2>
            <ul className="mt-2">
              {Object.keys(statusLabel).map((status) => {
                const amount = count((order) => order.status === status);
                return amount === 0 ? null : (
                  <li key={status}>
                    <Link href={`/admin/porachki?status=${status}`} className="-mx-2 flex min-h-9 items-center gap-2.5 rounded-lg px-2 text-sm text-slate-700 hover:bg-slate-50">
                      <span className="h-2 w-2 rounded-full" style={{ background: statusColor[status] }} aria-hidden />
                      {statusLabel[status]}
                      <span className="ml-auto font-medium tabular-nums text-slate-950">{amount}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
          {cities.length > 0 ? (
            <section className={card}>
              <h2 className="text-base font-semibold">Оборот по град</h2>
              <ul className="mt-3 space-y-3">
                {cities.map(([city, value]) => (
                  <li key={city}>
                    <span className="flex justify-between gap-3 text-sm">
                      <span className="text-slate-700">{city}</span>
                      <span className="tabular-nums text-slate-950">{money(value)}</span>
                    </span>
                    <span className="mt-1 block h-1.5 rounded-full bg-slate-100">
                      <span className="block h-1.5 rounded-full bg-[#1f6f73]" style={{ width: `${(value / cities[0][1]) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ children, href, link }: { children: ReactNode; href?: string; link?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-base font-semibold">{children}</h2>
      {href ? <Link href={href} className="text-sm text-slate-600 underline decoration-slate-300 underline-offset-4">{link}</Link> : null}
    </div>
  );
}

function Figure({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className={card}>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight text-slate-950 sm:text-2xl">{value}</dd>
      <dd className="mt-0.5 text-xs text-slate-500">{hint}</dd>
    </div>
  );
}

function RevenueChart({ orders }: { orders: ShopOrder[] }) {
  const days = recentDays(30).map((day) => ({
    ...day,
    value: orders.filter((order) => counted(order) && dayKey(order.createdAt) === day.key).reduce((sum, order) => sum + order.total, 0),
  }));
  const max = Math.max(...days.map((day) => day.value), 1);
  return (
    <div className="mt-4" role="img" aria-label={`Оборот за последните 30 дни, най-много ${money(max)} за ден`}>
      <div className="relative flex h-40 items-end gap-[3px] border-b border-slate-200 sm:gap-1.5">
        <span className="absolute left-0 top-0 text-xs tabular-nums text-slate-500">{Math.round(max)} €</span>
        {days.map((day) => (
          <span key={day.key} title={`${day.label}: ${money(day.value)}`} className="flex h-full flex-1 items-end pt-6 hover:opacity-70">
            <span className="block w-full rounded-t bg-[#1f6f73]" style={{ height: day.value > 0 ? `${Math.max(3, (day.value / max) * 100)}%` : 0 }} />
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-xs tabular-nums text-slate-500">
        <span>{days[0].label}</span>
        <span>{days[15].label}</span>
        <span>днес</span>
      </div>
    </div>
  );
}
