"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { FreeBoxNowNote } from "@/components/FreeBoxNowNote";
import { ShippingNote } from "@/components/ShippingNote";
import { formatPrice } from "@/lib/content";
import { saleAmount, useOffers } from "@/lib/offers";
import { useCart } from "./CartProvider";

export function CartDrawer() {
  const { items, count, isOpen, closeCart, total, setQuantity, removeItem } = useCart();
  const offer = useOffers()?.offer ?? null;
  const shownTotal = offer ? saleAmount(total, offer.percent) : total;
  const router = useRouter();

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeCart();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, closeCart]);

  if (!isOpen) return null;

  return (
    <div className="no-print fixed inset-0 z-[80]">
      <button
        type="button"
        className="absolute inset-0 bg-ink/35"
        aria-label="Затвори количката"
        onClick={closeCart}
      />
      <aside className="absolute inset-y-0 right-0 flex w-full max-w-[440px] flex-col bg-paper shadow-[-24px_0_60px_-36px_rgba(78,69,62,0.45)]">
        <div className="flex items-center justify-between border-b border-line px-5 py-5 sm:px-6">
          <div>
            <h2 className="font-display text-3xl font-medium leading-none tracking-tight">Количка</h2>
            <p className="mt-1.5 text-[15px] text-ink-soft">
              {count === 0 ? "Няма артикули" : count === 1 ? "1 артикул" : `${count} артикула`}
            </p>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="grid h-11 w-11 place-items-center rounded-full bg-paper-2 text-ink transition hover:bg-card-gold"
            aria-label="Затвори"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-start justify-center">
              <p className="font-display text-3xl font-medium tracking-tight">Количката е празна</p>
              <p className="mt-3 max-w-xs text-base leading-relaxed">
                Комплектът е една кутия със 100 карти.
              </p>
              <Link
                href="/karti"
                onClick={closeCart}
                className="mt-6 inline-flex h-14 items-center rounded-full bg-clay px-10 text-[15px] font-semibold text-paper transition hover:bg-ink"
              >
                Към картите
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={item.id} className="rounded-3xl bg-paper-2 p-4">
                  <div className="flex items-center gap-4">
                    <div className="relative aspect-[3/2] w-28 shrink-0 overflow-hidden rounded-xl">
                      <Image src={item.image} alt="" fill className="object-cover" sizes="112px" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-[1.4rem] font-medium leading-tight tracking-tight">{item.title}</p>
                      <p className="mt-1 text-[15px]">Кутия със 100 карти</p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="inline-flex h-11 items-center rounded-full border border-ink/40" role="group" aria-label="Брой">
                      <button
                        type="button"
                        className="grid h-11 w-11 place-items-center rounded-full text-lg transition hover:bg-paper"
                        onClick={() => setQuantity(item.id, item.quantity - 1)}
                        aria-label="Намали броя"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-base font-semibold tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        className="grid h-11 w-11 place-items-center rounded-full text-lg transition hover:bg-paper"
                        onClick={() => setQuantity(item.id, item.quantity + 1)}
                        aria-label="Увеличи броя"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      className="h-11 px-2 text-[15px] underline decoration-ink/40 underline-offset-4 transition hover:decoration-ink"
                      onClick={() => removeItem(item.id)}
                    >
                      Премахни
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-line px-5 py-5 sm:px-6">
            <div className="flex items-baseline justify-between">
              <span className="text-base font-semibold">Сума</span>
              <span className="text-right">
                {offer ? <span className="mr-2 font-sans text-[15px] text-ink-soft line-through">{formatPrice(total)}</span> : null}
                <span className="font-display text-[2.25rem] font-medium leading-none tracking-tight">{formatPrice(shownTotal)}</span>
              </span>
            </div>
            {offer ? (
              <p className="mt-2 text-[15px] font-semibold">Отстъпка −{offer.percent}%</p>
            ) : null}
            <div className="mt-3">
              <FreeBoxNowNote />
            </div>
            <ShippingNote className="mt-3" />
            <button
              type="button"
              onClick={() => {
                closeCart();
                router.push("/porachka");
              }}
              className="mt-5 flex h-14 w-full items-center justify-center rounded-full bg-clay text-[15px] font-semibold text-paper transition hover:bg-ink"
            >
              Продължи към поръчката
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
