"use client";

import Link from "next/link";
import { useState } from "react";
import { FreeBoxNowNote } from "@/components/FreeBoxNowNote";
import { IconBag, IconCards, IconFlower, IconHeadphones, IconLeaf, IconSections, IconSun, IconTruck } from "@/components/Icons";
import { ReviewSummaryLine } from "@/components/ProductReviews";
import { SalePrice } from "@/components/SalePrice";
import { useCatalog } from "@/lib/catalog";
import { product } from "@/lib/content";
import { useCart } from "./CartProvider";

const boxContents = [
  { icon: IconSun, text: product.highlights[0] },
  { icon: IconLeaf, text: product.highlights[1] },
  { icon: IconFlower, text: "Аудиозапис с водени практики, достъпен с QR код" },
];

const facts = [
  { icon: IconCards, lead: "100", detail: "карти" },
  { icon: IconSections, lead: "6", detail: "раздела" },
  { icon: IconHeadphones, lead: "Аудио", detail: "практики с QR код" },
];

const primaryButton =
  "flex h-14 w-full items-center justify-center rounded-full bg-clay px-8 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink";

function BoxContents({ className }: { className: string }) {
  return (
    <ul className={`space-y-3 ${className}`}>
      {boxContents.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-3">
          <Icon className="h-11 w-11 shrink-0 text-ink" />
          <span className="text-base leading-snug text-ink">{text}</span>
        </li>
      ))}
    </ul>
  );
}

function ShippingNote() {
  return (
    <p className="mt-4 flex items-start gap-3 text-[15px] leading-relaxed text-ink">
      <IconTruck className="mt-0.5 h-5 w-5 shrink-0" />
      <span>{product.shippingNote}</span>
    </p>
  );
}

/** What is in the box, with a link to the product page. */
export function ProductBuyPanel() {
  const catalog = useCatalog();

  return (
    <div className="w-full">
      <h2 className="font-display text-[2rem] font-medium leading-[1.05] tracking-tight text-ink sm:text-[2.35rem]">
        Какво има в кутията
      </h2>
      <BoxContents className="mt-5" />
      <SalePrice
        price={catalog.price}
        className="mt-6 font-display text-[2.75rem] leading-none tracking-tight"
      />
      <div className="mt-3">
        <FreeBoxNowNote />
      </div>
      <Link href="/karti" className={`mt-6 ${primaryButton}`}>
        Поръчай
      </Link>
      <ShippingNote />
    </div>
  );
}

/** Title, price and the add-to-cart button of the product page. */
export function ProductOrderPanel() {
  const [quantity, setQuantity] = useState(1);
  const { addItem } = useCart();
  const catalog = useCatalog();
  const stepButton =
    "grid h-full w-12 place-items-center rounded-full text-xl text-ink transition hover:bg-paper-2 disabled:opacity-35 disabled:hover:bg-transparent";

  return (
    <div className="w-full">
      <h1 className="font-display text-[2.5rem] font-medium leading-none tracking-tight text-ink sm:text-5xl lg:text-[3.4rem]">
        {product.title}
      </h1>
      <p className="mt-3 text-[17px] leading-relaxed text-ink sm:mt-4">
        <span className="font-semibold">Комплект от 100 терапевтични карти.</span> Теглиш карта, отговаряш на
        въпроса и разбираш тревожността си по-добре.
      </p>
      <ReviewSummaryLine />

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">
        <SalePrice
          price={catalog.price}
          className="font-display text-[2.75rem] font-medium leading-none tracking-tight"
        />
        <FreeBoxNowNote />
      </div>

      <div id="kupi" className="mt-5 flex gap-3">
        <div className="flex h-14 shrink-0 items-center rounded-full border border-ink/40" role="group" aria-label="Брой">
          <button
            type="button"
            className={stepButton}
            disabled={quantity === 1}
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="Намали броя"
          >
            −
          </button>
          <span className="w-6 text-center text-base font-semibold tabular-nums" aria-live="polite">
            {quantity}
          </span>
          <button
            type="button"
            className={stepButton}
            onClick={() => setQuantity((q) => q + 1)}
            aria-label="Увеличи броя"
          >
            +
          </button>
        </div>
        <button type="button" onClick={() => addItem(quantity)} className={`${primaryButton} min-w-0 gap-2.5 !px-4`}>
          <IconBag className="h-6 w-6 shrink-0" />
          Добави в количката
        </button>
      </div>
      <ShippingNote />

      <ul className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-3" aria-label="Какво има в кутията">
        {facts.map(({ icon: Icon, lead, detail }) => (
          <li key={lead} className="rounded-2xl bg-paper-2 px-2 py-4 text-center">
            <Icon className="mx-auto mb-2.5 h-8 w-8 text-accent" />
            <span className="block font-display text-[1.75rem] font-medium leading-none tracking-tight [font-variant-numeric:lining-nums] sm:text-4xl">
              {lead}
            </span>
            <span className="mt-2 block text-sm leading-tight sm:text-[15px]">{detail}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
