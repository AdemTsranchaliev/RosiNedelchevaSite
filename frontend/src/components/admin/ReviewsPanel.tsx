"use client";

import { useState } from "react";
import { mediaSrc } from "@/lib/public-path";
import { api } from "@/lib/session";
import { FilterSelect, Pager, SearchBox, usePaged } from "./ListControls";
import { btn, Empty, Notice, PageHeader, Tabs } from "./ui";

export type ProductReview = {
  id: number;
  productId: number;
  orderId: number;
  orderNumber: string;
  email: string;
  authorName: string;
  city: string;
  rating: number;
  body: string;
  images: string[];
  status: string;
  createdAt: string;
};

const statusLabel: Record<string, string> = {
  pending: "Чака",
  published: "Публикувано",
  hidden: "Скрито",
};

type Filter = "all" | "pending" | "published" | "hidden";

function stamp(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("bg-BG", { dateStyle: "medium", timeStyle: "short" });
}

function stars(rating: number) {
  const filled = Math.max(0, Math.min(5, rating));
  return `${"★".repeat(filled)}${"☆".repeat(5 - filled)}`;
}

export function ReviewsPanel({
  reviews,
  products,
  onChange,
  onOpenOrder,
}: {
  reviews: ProductReview[];
  products: { id: number; name: string }[];
  onChange: () => Promise<void>;
  onOpenOrder: (orderId: number) => void;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>(() => (reviews.some((item) => item.status === "pending") ? "pending" : "all"));
  const [ratingFilter, setRatingFilter] = useState<"all" | "5" | "4" | "low">("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");

  const pending = reviews.filter((item) => item.status === "pending").length;
  const published = reviews.filter((item) => item.status === "published").length;
  const needle = query.trim().toLowerCase();
  const visible = reviews.filter((item) => {
    if (filter !== "all" && item.status !== filter) return false;
    if (ratingFilter === "5" && item.rating !== 5) return false;
    if (ratingFilter === "4" && item.rating !== 4) return false;
    if (ratingFilter === "low" && item.rating > 3) return false;
    if (!needle) return true;
    return `${item.authorName} ${item.city} ${item.email} ${item.orderNumber} ${item.body}`.toLowerCase().includes(needle);
  });
  const paged = usePaged(visible, [filter, ratingFilter, needle]);

  async function setStatus(id: number, status: string) {
    setBusyId(id);
    setError("");
    try {
      await api(`/api/reviews/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await onChange();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Статусът не се смени.");
    } finally {
      setBusyId(null);
    }
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "Всички", count: reviews.length },
    { id: "pending", label: "Чакат", count: pending },
    { id: "published", label: "Публикувани", count: published },
    { id: "hidden", label: "Скрити", count: reviews.length - pending - published },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader title="Ревюта" hint="Одобри отзив, за да се появи при продукта, или го скрий." />

      <div className="mt-5 flex flex-col gap-2 lg:flex-row">
        <Tabs label="Показвай" value={filter} onChange={setFilter} options={filters} />
        <SearchBox value={query} onChange={setQuery} placeholder="Име, имейл или поръчка" className="flex-1" />
        <FilterSelect
          label="Оценка"
          value={ratingFilter}
          onChange={setRatingFilter}
          options={[
            { id: "all", label: "Всички оценки" },
            { id: "5", label: "5 звезди" },
            { id: "4", label: "4 звезди" },
            { id: "low", label: "3 и по-малко" },
          ]}
        />
      </div>
      {error ? <Notice tone="error">{error}</Notice> : null}

      {reviews.length === 0 ? (
        <Empty>Все още няма ревюта.</Empty>
      ) : visible.length === 0 ? (
        <Empty>{filter === "pending" && !needle ? "Няма ревюта за одобрение." : "Няма ревюта за този избор."}</Empty>
      ) : (
        <ul className="mt-4 divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-200">
          {paged.items.map((review) => {
            const busy = busyId === review.id;
            return (
              <li key={review.id} className="flex flex-col gap-4 px-4 py-4 sm:px-5">
                <div className="min-w-0">
                  <p className="font-medium text-slate-950">
                    {review.authorName || "Без име"}
                    {review.city ? <span className="font-normal text-slate-500"> · {review.city}</span> : null}
                  </p>
                  <p className="mt-0.5 break-all text-sm text-slate-500">
                    {products.find((product) => product.id === review.productId)?.name || "Продукт"} · {review.email} · {stamp(review.createdAt)}
                  </p>
                  <p className="mt-1 text-sm">
                    <span className="tracking-wide text-amber-500" aria-hidden>{stars(review.rating)}</span>
                    <span className="ml-2 text-slate-700">{review.rating} от 5</span>
                    <span className={`ml-2 rounded-full px-2.5 py-1 text-xs font-medium ${review.status === "published" ? "bg-teal-50 text-teal-800" : review.status === "pending" ? "bg-amber-50 text-amber-800" : "bg-slate-100 text-slate-500"}`}>
                      {statusLabel[review.status] ?? review.status}
                    </span>
                  </p>
                  {review.body ? <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{review.body}</p> : null}
                  {review.images.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {review.images.map((image) => (
                        <a key={image} href={mediaSrc(image)} target="_blank" rel="noreferrer" className="h-14 w-14 overflow-hidden rounded-lg bg-slate-100">
                          <img src={mediaSrc(image)} alt="" className="h-full w-full object-cover" />
                        </a>
                      ))}
                    </div>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2">
                  {review.status !== "published" ? (
                    <button type="button" disabled={busy} onClick={() => setStatus(review.id, "published")} className={btn.primary}>
                      Публикувай
                    </button>
                  ) : null}
                  {review.status !== "hidden" ? (
                    <button type="button" disabled={busy} onClick={() => setStatus(review.id, "hidden")} className={btn.secondary}>
                      Скрий
                    </button>
                  ) : null}
                  {review.status === "published" ? (
                    <a href={`/karti#revyu-${review.id}`} target="_blank" rel="noreferrer" className={btn.secondary}>
                      Виж в продукта
                    </a>
                  ) : null}
                  <button type="button" onClick={() => onOpenOrder(review.orderId)} className={btn.quiet}>
                    Поръчка {review.orderNumber || `#${review.orderId}`}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <Pager paged={paged} unit="ревюта" />
    </div>
  );
}
