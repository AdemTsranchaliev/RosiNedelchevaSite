"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sectionIcons } from "@/components/Icons";
import { howToUseTips, sections } from "@/lib/content";
import { deckCards, type DeckCard } from "@/lib/deck";

function whenToUse(id: number) {
  return howToUseTips.find((tip) => tip.ids.includes(id))?.when;
}

function StepTitle({ number, children }: { number: number; children: ReactNode }) {
  return (
    <h3 className="flex items-center gap-3 text-lg font-semibold leading-snug">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-clay text-[15px] text-paper">
        {number}
      </span>
      {children}
    </h3>
  );
}

/** Showing how the cards work by letting the visitor use one. */
export function CardExplorer() {
  const [sectionId, setSectionId] = useState(sections[0].id);
  const [card, setCard] = useState<DeckCard | null>(null);
  const [flipped, setFlipped] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const panel = useRef<HTMLDivElement>(null);

  const index = sections.findIndex((item) => item.id === sectionId);
  const section = sections[index];
  const cards = deckCards.filter((item) => item.sectionId === sectionId);
  const caution = "caution" in section ? section.caution : undefined;
  const canDraw = !flipped || cards.length > 1;

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function choose(id: number) {
    window.clearTimeout(timer.current);
    setSectionId(id);
    setCard(null);
    setFlipped(false);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "start" }));
    }
  }

  function draw() {
    const options = cards.filter((item) => item.id !== card?.id);
    const next = options[Math.floor(Math.random() * options.length)];
    if (!next) return;
    window.clearTimeout(timer.current);
    if (!flipped) {
      setCard(next);
      setFlipped(true);
      return;
    }
    // Turn the card face down first, so the new one is not seen changing.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFlipped(false);
    timer.current = window.setTimeout(
      () => {
        setCard(next);
        setFlipped(true);
      },
      still ? 0 : 600,
    );
  }

  return (
    <section id="otvori-karta" className="scroll-mt-24 px-3 text-ink md:px-5">
      <div className="mx-auto max-w-7xl rounded-3xl bg-paper-2 px-3 py-9 sm:rounded-[2rem] sm:px-8 md:py-20 lg:px-14">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">
            Виж как се ползват
          </h2>
          <p className="mt-3 text-[17px] leading-relaxed">
            Опитай тук, точно както ще го правиш с истинските карти.
          </p>
        </div>

        <div className="mt-7 grid gap-5 md:mt-14 md:gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:gap-10">
          <div>
            <StepTitle number={1}>Избери от какво имаш нужда</StepTitle>
            <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-1">
              {sections.map((item, itemIndex) => {
                const Icon = sectionIcons[itemIndex];
                const selected = item.id === sectionId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    id={`razdel-${item.id}`}
                    aria-pressed={selected}
                    onClick={() => choose(item.id)}
                    className={`flex flex-col items-start gap-2 rounded-2xl p-3.5 active:scale-[0.98] sm:p-4 text-left transition duration-300 lg:flex-row lg:items-center lg:gap-4 lg:py-3 ${
                      selected ? "bg-clay text-paper" : "bg-paper text-ink hover:bg-card-gold"
                    }`}
                  >
                    <Icon className="h-9 w-9 shrink-0" />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold leading-snug">{item.name}</span>
                      <span className="mt-0.5 hidden text-sm leading-snug lg:block">{whenToUse(item.id)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            ref={panel}
            className="grid scroll-mt-32 items-center gap-6 rounded-3xl px-4 py-5 sm:py-8 transition-colors duration-500 sm:px-8 md:grid-cols-2 md:gap-10 lg:px-10"
            style={{ backgroundColor: section.color }}
          >
            <div>
              <StepTitle number={2}>Изтегли карта</StepTitle>
              <button
                type="button"
                onClick={draw}
                disabled={!canDraw}
                aria-label={flipped ? "Изтегли друга карта" : `Изтегли карта от раздел ${section.name}`}
                className="perspective-card mx-auto mt-4 block aspect-[948/1400] w-full max-w-[min(17rem,calc((100svh-19rem)*0.677))] min-w-[13rem] md:mt-6 md:max-w-[17rem] transition-transform duration-300 enabled:hover:-translate-y-1"
              >
                <span key={sectionId} className={`card-flip block h-full w-full ${flipped ? "is-flipped" : ""}`}>
                  <span className="card-face card-front block">
                    <Image
                      src={section.cover}
                      alt=""
                      fill
                      className="object-cover"
                      sizes="272px"
                    />
                  </span>
                  <span className="card-face card-back block bg-paper-2">
                    {card ? <Image src={card.backImage} alt="" fill className="object-cover" sizes="272px" /> : null}
                  </span>
                </span>
              </button>
              <div className="mt-4 text-center md:mt-6">
                {canDraw ? (
                  <button
                    type="button"
                    onClick={draw}
                    className="inline-flex h-14 w-full max-w-[17rem] items-center justify-center rounded-full bg-clay px-8 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink"
                  >
                    {flipped ? "Друга карта" : "Изтегли карта"}
                  </button>
                ) : (
                  <p className="text-[15px]">Избери друг раздел за нова карта.</p>
                )}
              </div>
            </div>

            <div>
              <div aria-live="polite">
                {flipped && card ? (
                  <div key={card.id} className="animate-fade">
                    <StepTitle number={3}>Дай си време с въпроса</StepTitle>
                    <p className="mt-5 font-display text-[1.75rem] font-medium leading-tight tracking-tight">
                      {card.prompt}
                    </p>
                    <p className="mt-4 text-base leading-relaxed">{card.insight}</p>
                    <p className="mt-4 text-base font-semibold leading-relaxed">{card.invitation}</p>
                    <p className="mt-5 text-[15px] leading-relaxed">Няма правилен или грешен отговор.</p>
                  </div>
                ) : (
                  <div key={sectionId} className="animate-fade">
                    <p className="text-[15px] font-semibold">Раздел {section.id}</p>
                    <p className="mt-2 font-display text-[1.75rem] font-medium leading-tight tracking-tight">
                      {section.name}
                    </p>
                    <p className="mt-4 text-base leading-relaxed">{section.guide}</p>
                  </div>
                )}
              </div>
              {caution ? (
                <p className="mt-5 border-t border-ink/25 pt-4 text-[15px] leading-relaxed">
                  <span className="font-semibold">Важно: </span>
                  {caution}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
