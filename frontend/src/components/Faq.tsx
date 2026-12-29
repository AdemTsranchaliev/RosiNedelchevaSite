"use client";

import Image from "next/image";
import { useState } from "react";
import { faqs, siteImages } from "@/lib/content";

export function Faq({ wide = false }: { wide?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className="bg-paper px-5 py-11 text-ink md:px-8 md:py-24">
      <div className={`mx-auto grid items-start gap-6 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-20 ${wide ? "max-w-7xl" : "max-w-6xl"}`}>
        <div className="lg:sticky lg:top-28">
          <h2 className="font-display text-4xl font-medium tracking-tight md:text-5xl">Често задавани въпроси</h2>
          <p className="mt-4 hidden max-w-xs text-[17px] leading-relaxed md:block">
            За картите, ползването и аудиозаписа.
          </p>
          <figure className="relative mt-8 hidden aspect-[3/2] overflow-hidden rounded-3xl bg-paper-2 lg:block">
            <Image
              src={siteImages.faq}
              alt="Росица Неделчева в кабинета"
              fill
              className="object-cover object-center"
              sizes="420px"
            />
          </figure>
        </div>
        <div className="space-y-2.5">
          {faqs.map((item, index) => {
            const selected = open === index;
            const panelId = `faq-panel-${index}`;
            return (
              <div key={item.q} className={`rounded-2xl px-5 transition-colors duration-300 sm:px-6 ${selected ? "bg-card-gold/60" : "bg-paper-2"}`}>
                <button
                  type="button"
                  aria-expanded={selected}
                  aria-controls={panelId}
                  onClick={() => setOpen(selected ? null : index)}
                  className="flex w-full items-center justify-between gap-4 py-4 text-left md:py-5"
                >
                  <span
                    className={`text-base font-semibold leading-snug md:text-[17px] transition-colors duration-500 ${
                      selected ? "text-ink" : "text-ink/90"
                    }`}
                  >
                    {item.q}
                  </span>
                  <span
                    className={`faq-mark relative grid h-8 w-8 shrink-0 place-items-center rounded-full border transition-colors duration-500 ${
                      selected ? "border-ink text-ink" : "border-ink/35 text-ink"
                    }`}
                    aria-hidden
                  >
                    <span className="absolute h-px w-3 bg-current" />
                    <span
                      className={`absolute h-3 w-px bg-current transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        selected ? "scale-y-0" : "scale-y-100"
                      }`}
                    />
                  </span>
                </button>
                <div id={panelId} className={`faq-panel ${selected ? "is-open" : ""}`}>
                  <div>
                    <div className="faq-answer max-w-xl space-y-3 pb-6 text-base leading-relaxed sm:pr-12">
                      <p>{item.a}</p>
                      {item.points ? (
                        <ul className="space-y-2">
                          {item.points.map((point) => (
                            <li key={point}>{point}</li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
