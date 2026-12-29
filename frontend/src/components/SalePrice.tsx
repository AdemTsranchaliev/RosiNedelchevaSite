"use client";

import { formatPrice } from "@/lib/content";
import { saleAmount, useOffers } from "@/lib/offers";

export function SalePrice({
  price,
  className,
  onDark = false,
}: {
  price: number;
  className: string;
  onDark?: boolean;
}) {
  const offer = useOffers()?.offer ?? null;
  const sale = offer ? saleAmount(price, offer.percent) : price;

  return (
    <p className={className}>
      {offer ? (
        <span
          className={`mr-3 font-sans text-[0.42em] tracking-normal line-through ${
            onDark ? "text-paper/80 decoration-paper/50" : "font-light text-ink-soft decoration-ink/30"
          }`}
        >
          {formatPrice(price)}
        </span>
      ) : null}
      <span data-catalog-price="">{formatPrice(sale)}</span>
    </p>
  );
}
