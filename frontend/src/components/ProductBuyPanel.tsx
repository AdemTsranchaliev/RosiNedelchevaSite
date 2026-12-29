"use client";

import Link from "next/link";
import { useState } from "react";
import { FreeBoxNowNote } from "@/components/FreeBoxNowNote";
import { IconFlower, IconHandsHeart, IconLeaf, IconSun, IconTruck } from "@/components/Icons";
import { ReviewSummaryLine } from "@/components/ProductReviews";
import { SalePrice } from "@/components/SalePrice";
import { useCatalog } from "@/lib/catalog";
import { product } from "@/lib/content";
import { useCart } from "./CartProvider";

const points = [
  { icon: IconSun, text: product.highlights[0] },
  { icon: IconLeaf, text: product.highlights[1] },
  { icon: IconFlower, text: product.highlights[2] },
  { icon: IconHandsHeart, text: product.highlights[3] },
];

const boxContents = [
  points[0],
  points[1],
  { icon: IconFlower, text: "Аудиозапис с водени практики, достъпен с QR код" },
];

export function ProductBuyPanel({
  showPrice = false,
  titleLevel = "h2",
  canAdd = false,
  editorial = false,
}: {
  showPrice?: boolean;
  titleLevel?: "h1" | "h2";
  canAdd?: boolean;
  editorial?: boolean;
}) {
  const [quantity, setQuantity] = useState(1);
  const { addItem } = useCart();
  const catalog = useCatalog();
  const Title = titleLevel;

  const list = (
    <ul className={canAdd ? "mt-7 space-y-4" : "mt-5 space-y-3"}>
      {(canAdd ? points : boxContents).map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-3">
          <Icon className="h-11 w-11 shrink-0 text-ink" />
          <span className={`leading-snug text-ink ${canAdd ? "text-sm font-light" : "text-base"}`}>{text}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className={editorial ? "w-full max-w-lg" : canAdd ? "max-w-md" : "w-full"}>
      {canAdd ? (
        <p className={`text-[11px] font-medium uppercase tracking-[0.24em] ${editorial ? "text-accent" : "text-mute"}`}>
          {editorial ? "Терапевтични карти" : "Поръчка"}
        </p>
      ) : null}
      <Title
        className={`font-display tracking-tight text-ink ${canAdd ? "mt-3" : "font-medium"} ${
          editorial
            ? "text-[2.65rem] leading-[0.96] sm:text-5xl lg:text-[3.4rem]"
            : canAdd
              ? "text-3xl leading-[1.05] sm:text-4xl"
              : "text-[2rem] leading-[1.05] sm:text-[2.35rem]"
        }`}
      >
        {canAdd ? product.title : "Какво има в кутията"}
      </Title>
      {editorial ? (
        <p className="mt-4 max-w-md text-[15px] font-light leading-relaxed text-ink-soft">
          {product.subtitle}
        </p>
      ) : null}
      {canAdd ? null : list}
      {showPrice ? (
        <div className={canAdd ? "mt-5" : "mt-6"}>
          <SalePrice
            price={catalog.price}
            className={`font-display leading-none tracking-tight ${editorial ? "text-5xl" : "text-[2.75rem]"}`}
          />
          <div className="mt-3">
            <FreeBoxNowNote />
          </div>
          {canAdd ? <ReviewSummaryLine /> : null}
        </div>
      ) : null}
      {canAdd ? list : null}

      {canAdd ? (
        <div className="mt-8 flex flex-col gap-3 border-t border-line pt-6 min-[420px]:flex-row min-[420px]:items-stretch">
          <div className="flex w-fit items-center border border-ink/20 bg-paper/40">
            <button
              type="button"
              className="h-12 w-11 text-lg text-ink/70 transition hover:text-ink"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              aria-label="Намали"
            >
              −
            </button>
            <span className="w-8 text-center text-sm tabular-nums">{quantity}</span>
            <button
              type="button"
              className="h-12 w-11 text-lg text-ink/70 transition hover:text-ink"
              onClick={() => setQuantity((q) => q + 1)}
              aria-label="Увеличи"
            >
              +
            </button>
          </div>
          <button
            type="button"
            onClick={() => addItem(quantity)}
            className="h-12 w-full bg-clay text-[11px] font-medium uppercase tracking-[0.14em] text-paper transition duration-300 hover:bg-ink min-[420px]:flex-1 min-[420px]:tracking-[0.16em] sm:tracking-[0.2em]"
          >
            Добави в количката
          </button>
        </div>
      ) : (
        <Link
          href="/karti"
          className="mt-6 flex h-14 w-full items-center justify-center rounded-full bg-clay px-8 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink"
        >
          Поръчай
        </Link>
      )}

      <p
        className={`mt-4 flex items-start gap-3 leading-relaxed ${
          canAdd ? "text-xs font-light text-ink-soft" : "text-[15px] text-ink"
        }`}
      >
        <IconTruck className="mt-0.5 h-5 w-5 shrink-0 text-ink" />
        <span>{product.shippingNote}</span>
      </p>
    </div>
  );
}
