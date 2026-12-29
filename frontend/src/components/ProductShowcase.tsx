"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { FreeBoxNowNote } from "@/components/FreeBoxNowNote";
import { HomePrice } from "@/components/HomePrice";
import { IconBag, IconTurn } from "@/components/Icons";
import { ProductOrderPanel } from "@/components/ProductBuyPanel";
import { ProductGallery } from "@/components/ProductGallery";
import { SalePrice } from "@/components/SalePrice";
import { useCatalog } from "@/lib/catalog";
import { onConsentChange, readTrackingConsent } from "@/lib/consent";
import { howToUseTips, product, sections } from "@/lib/content";
import { deckCards } from "@/lib/deck";
import { saleAmount, useOffers } from "@/lib/offers";
import { trackViewItem } from "@/lib/tracking";
import { useCart } from "./CartProvider";

/** Top of the product page: photos on one side, everything needed to order on the other. */
export function ProductShowcase() {
  const viewed = useRef<"open" | "partial" | "done">("open");
  const catalog = useCatalog();
  const offers = useOffers();
  const offer = offers?.offer ?? null;
  const price = offer ? saleAmount(catalog.price, offer.percent) : catalog.price;

  useEffect(() => {
    const send = () => {
      if (viewed.current === "done") return;
      const consent = readTrackingConsent();
      if (!consent?.analytics && !consent?.marketing) return;
      if (viewed.current === "partial" && !consent.marketing) return;
      const pixelOnly = viewed.current === "partial";
      const sentPixel = trackViewItem(
        {
          id: product.id,
          name: product.title,
          price,
          quantity: 1,
        },
        { pixelOnly },
      );
      viewed.current = sentPixel ? "done" : "partial";
    };
    if (!catalog.ready || !offers) return;
    send();
    return onConsentChange(send);
  }, [catalog.ready, offers, price]);

  useEffect(() => {
    if (!catalog.ready || !offers) return;
    const node = document.getElementById("product-jsonld");
    if (!node?.textContent) return;
    try {
      const data = JSON.parse(node.textContent) as { offers?: Record<string, string> };
      data.offers = {
        "@type": "Offer",
        priceCurrency: "EUR",
        price: price.toFixed(2),
        availability: "https://schema.org/InStock",
      };
      node.textContent = JSON.stringify(data);
    } catch {
      /* keep the original schema */
    }
  }, [catalog.ready, offers, price]);

  return (
    <>
      <section id="porachai" className="scroll-mt-20 px-3 pt-[4.75rem] md:px-8 md:pt-28">
        <div className="mx-auto grid max-w-7xl items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
          <div className="min-w-0">
            <ProductGallery lead />
          </div>
          <div className="min-w-0 px-2 sm:px-0">
            <ProductOrderPanel />
          </div>
        </div>
      </section>
      <StickyBuy />
    </>
  );
}

/** The six sections. Picking a cover shows what it is for and turns over a card from it. */
export function SectionBrowser() {
  const [active, setActive] = useState(0);
  const [cardIndex, setCardIndex] = useState(0);
  const current = sections[active];
  const caution = "caution" in current ? current.caution : undefined;
  const when = howToUseTips.find((tip) => tip.ids.includes(current.id))?.when;
  const cards = deckCards.filter((item) => item.sectionId === current.id);
  const card = cards[cardIndex];

  function choose(index: number) {
    setActive(index);
    setCardIndex(0);
  }

  return (
    <section id="vatre" className="mt-14 scroll-mt-28 px-3 md:mt-24 md:px-8">
      <div
        className="mx-auto max-w-7xl rounded-3xl py-7 transition-colors duration-500 sm:rounded-[2rem] md:py-12"
        style={{ backgroundColor: current.color }}
      >
        <div className="px-5 sm:px-8 lg:px-12">
          <h2 className="font-display text-[2rem] font-medium leading-[1.1] tracking-tight md:text-5xl md:leading-tight">
            Избери раздел, обърни карта
          </h2>
          <p className="mt-2 text-[17px] leading-relaxed">Шест раздела, всеки за различен момент.</p>
        </div>

        <div className="mt-5 grid gap-6 md:mt-9 md:grid-cols-[17rem_minmax(0,1fr)] md:gap-x-10 md:px-8 lg:px-12 xl:grid-cols-[minmax(0,23rem)_17rem_minmax(0,1fr)] xl:items-center xl:gap-x-12">
          {/* One swipeable row on a phone, so the card below stays in view. */}
          <div
            className="flex snap-x scroll-px-5 gap-2.5 overflow-x-auto px-5 pt-1 pb-6 -mb-4 [scrollbar-width:none] sm:px-8 md:col-span-2 md:grid md:grid-cols-6 md:mb-0 md:overflow-visible md:p-0 lg:gap-4 xl:col-span-1 xl:grid-cols-3 [&::-webkit-scrollbar]:hidden"
            role="group"
            aria-label="Раздели"
          >
            {sections.map((section, index) => (
              <button
                key={section.id}
                type="button"
                aria-pressed={index === active}
                aria-label={`Раздел ${section.id}: ${section.name}`}
                onClick={(event) => {
                  choose(index);
                  event.currentTarget.scrollIntoView({ block: "nearest", inline: "center" });
                }}
                className={`relative aspect-[948/1400] w-[5.75rem] shrink-0 snap-start overflow-hidden rounded-xl transition duration-300 motion-reduce:transition-none md:w-auto ${
                  index === active
                    ? "ring-[3px] ring-clay"
                    : "shadow-[0_12px_22px_-14px_rgba(30,22,16,0.7)] hover:-translate-y-1"
                }`}
              >
                <Image src={section.cover} alt="" fill className="object-cover" sizes="180px" />
              </button>
            ))}
          </div>

          <div className="mx-auto w-full max-w-[16rem] md:max-w-none">
            <div className="perspective-card aspect-[948/1400]">
              {/* A new key replays the turn, so every card opens from its cover. */}
              <div key={card.id} className="card-flip card-opens h-full w-full">
                <div className="card-face card-front">
                  <Image src={current.cover} alt="" fill className="object-cover" sizes="272px" />
                </div>
                <div className="card-face card-back">
                  <Image
                    src={card.backImage}
                    alt={`${card.prompt} ${card.insight} ${card.invitation}`}
                    fill
                    className="object-cover"
                    sizes="272px"
                  />
                </div>
              </div>
            </div>
            {cards.length > 1 ? (
              <button
                type="button"
                onClick={() => setCardIndex((cardIndex + 1) % cards.length)}
                className="mt-4 flex h-12 w-full items-center justify-center gap-2.5 rounded-full bg-clay text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink"
              >
                <IconTurn className="h-5 w-5" />
                Друга карта
              </button>
            ) : null}
          </div>

          <div key={current.id} className="animate-fade px-5 sm:px-8 md:self-center md:px-0" aria-live="polite">
            {when ? <p className="text-[15px] font-semibold">{when}</p> : null}
            <h3 className="mt-1.5 font-display text-[1.75rem] font-medium leading-tight tracking-tight lg:text-[2rem]">
              {current.name}
            </h3>
            <p className="mt-3 text-base leading-relaxed">{current.summary}</p>
            {caution ? (
              <p className="mt-4 border-t border-ink/25 pt-4 text-[15px] leading-relaxed">
                <span className="font-semibold">Важно: </span>
                {caution}
              </p>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Closing invitation to order, for those who read to the end. */
export function ClosingBuy() {
  const { addItem } = useCart();

  return (
    <section id="kupi-krai" className="mt-4 px-3 pb-11 text-paper md:mt-6 md:px-8 md:pb-24">
      <div className="mx-auto flex max-w-7xl flex-col gap-7 rounded-3xl bg-clay px-5 py-9 sm:rounded-[2rem] sm:px-8 md:flex-row md:items-center md:justify-between md:py-14 lg:px-14">
        <div>
          <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">{product.title}</h2>
          <div className="mt-5">
            <HomePrice onDark />
          </div>
        </div>
        <button
          type="button"
          onClick={() => addItem(1)}
          className="flex h-14 w-full shrink-0 items-center justify-center gap-2.5 rounded-full bg-paper px-10 text-[15px] font-semibold text-ink transition duration-300 hover:bg-card-gold md:w-auto"
        >
          <IconBag className="h-6 w-6" />
          Добави в количката
        </button>
      </div>
    </section>
  );
}

/** Keeps the order button at hand on small screens while neither of the page's own buttons is in reach. */
function StickyBuy() {
  const { addItem } = useCart();
  const catalog = useCatalog();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const top = document.getElementById("kupi");
    const end = document.getElementById("kupi-krai");
    if (!top || !end) return;
    let topSeen = true;
    let endReached = false;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === top) topSeen = entry.isIntersecting;
        else endReached = entry.isIntersecting || entry.boundingClientRect.top < 0;
      }
      setVisible(!topSeen && !endReached);
    });
    observer.observe(top);
    observer.observe(end);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] backdrop-blur-md transition duration-300 lg:hidden ${
        visible ? "translate-y-0" : "pointer-events-none translate-y-full"
      }`}
      aria-hidden={!visible}
      inert={visible ? undefined : true}
    >
      <div className="mx-auto flex max-w-lg items-center justify-between gap-4">
        <div>
          <SalePrice price={catalog.price} className="font-display text-2xl font-medium leading-none tracking-tight" />
          <div className="mt-1">
            <FreeBoxNowNote compact />
          </div>
        </div>
        <button
          type="button"
          onClick={() => addItem(1)}
          className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-clay px-6 text-[15px] font-semibold text-paper transition hover:bg-ink"
        >
          <IconBag className="h-5 w-5" />
          Добави
        </button>
      </div>
    </div>
  );
}
