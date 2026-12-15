"use client";

import { formatPrice } from "@/lib/content";
import { saleAmount, useOffers } from "@/lib/offers";

export function SalePrice({ price, className }: { price: number; className: string }) {
  const offer = useOffers()?.offer ?? null;
  const sale = offer ? saleAmount(price, offer.percent) : price;

  return (
    <p className={className}>
      {offer ? (
        <span className="mr-3 font-sans text-[0.42em] font-light tracking-normal text-ink-soft line-through decoration-ink/30">
          {formatPrice(price)}
        </span>
      ) : null}
      <span data-catalog-price="">{formatPrice(sale)}</span>
    </p>
  );
}
