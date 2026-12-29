"use client";

import { SalePrice } from "@/components/SalePrice";
import { useCatalog } from "@/lib/catalog";
import { product } from "@/lib/content";

export function HomePrice({ onDark = false }: { onDark?: boolean }) {
  const { price } = useCatalog();

  return (
    <div className="flex items-center gap-x-4 sm:items-baseline sm:gap-x-5">
      <SalePrice
        price={price}
        onDark={onDark}
        className="font-display shrink-0 whitespace-nowrap text-[2.25rem] font-medium leading-none tracking-tight sm:text-[2.5rem]"
      />
      <p className="max-w-[9.5rem] text-sm font-medium leading-tight sm:max-w-none sm:text-[15px]">{product.priceNote}</p>
    </div>
  );
}
