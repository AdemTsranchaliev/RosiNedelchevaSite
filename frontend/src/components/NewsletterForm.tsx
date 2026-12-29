"use client";

import Link from "next/link";
import { useState } from "react";
import { site } from "@/lib/content";
import { api } from "@/lib/session";

export const OFFER_KEY = "rn-newsletter-offer";
export const OFFER_SUBSCRIBED = "subscribed";

export async function subscribeToNewsletter(email: string) {
  const { sent } = await api<{ sent: boolean }>("/api/newsletter", { method: "POST", body: JSON.stringify({ email }) });
  try {
    localStorage.setItem(OFFER_KEY, OFFER_SUBSCRIBED);
  } catch {
    // The subscription is saved even if the browser blocks storage.
  }
  return sent;
}

export function NewsletterResult({ email, sent }: { email: string; sent: boolean }) {
  if (!sent) {
    return (
      <p className="mt-3 break-words text-sm font-light leading-relaxed text-ink-soft">
        Записахме <span className="font-medium text-ink">{email}</span>, но писмото с кода не успя да тръгне. Пишете ни на{" "}
        <a href={site.emailHref} className="underline underline-offset-2 transition hover:text-ink">
          {site.email}
        </a>{" "}
        и ще ви го изпратим.
      </p>
    );
  }

  return (
    <div className="mt-3 break-words text-sm font-light leading-relaxed text-ink-soft">
      <p>
        Изпратихме код за 15% отстъпка на <span className="font-medium text-ink">{email}</span>.
      </p>
      <p className="mt-2">Писмото е от „Росица Неделчева“. Ако не го виждате до няколко минути, проверете папките „Спам“ и „Промоции“.</p>
    </div>
  );
}

export function NewsletterConsent({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[13px] leading-relaxed text-ink-soft ${className}`}>
      С изпращането на имейла се съгласявате да получавате маркетингови съобщения по имейл. Може да се отпишете по всяко време с линка в писмата.{" "}
      <Link href="/poveritelnost" className="underline underline-offset-2 transition hover:text-ink">
        Поверителност
      </Link>
    </p>
  );
}

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [result, setResult] = useState<{ email: string; sent: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNote("");
    try {
      setResult({ email: email.trim(), sent: await subscribeToNewsletter(email) });
    } catch {
      setBusy(false);
      setNote("Въведете валиден имейл.");
      return;
    }
    setBusy(false);
    setEmail("");
  }

  return (
    <section className="border-t border-line bg-card-gold/50" aria-labelledby="newsletter-title">
      <div className="mx-auto grid max-w-6xl items-center gap-5 px-5 py-10 sm:gap-8 md:px-8 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,26rem)] lg:gap-16">
        <div>
          <h2 id="newsletter-title" className="max-w-md font-display text-4xl font-medium leading-tight tracking-tight text-ink">
            15% отстъпка по имейл
          </h2>
          <p className="mt-3 max-w-md text-[17px] leading-relaxed text-ink">
            Запишете се за бюлетина и ще ви изпратим код за отстъпка за картите.
          </p>
        </div>

        {result ? (
          <div className="border-l border-accent/50 pl-5">
            <p className="font-display text-2xl tracking-tight text-ink">{result.sent ? "Кодът е изпратен" : "Записани сте"}</p>
            <NewsletterResult email={result.email} sent={result.sent} />
          </div>
        ) : (
          <form onSubmit={onSubmit} className="w-full max-w-md lg:max-w-none">
            <label htmlFor="newsletter-email" className="text-[15px] font-semibold text-ink">
              Имейл
            </label>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end">
              <input
                id="newsletter-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="name@email.com"
                className="h-14 min-w-0 shrink-0 rounded-full border border-ink/35 bg-paper px-6 text-base text-ink outline-none transition placeholder:text-ink-soft focus:border-ink focus:ring-2 focus:ring-ink/20 sm:flex-1 sm:shrink"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-14 shrink-0 items-center justify-center rounded-full bg-clay px-8 text-[15px] font-semibold text-paper transition hover:bg-ink disabled:opacity-60"
              >
                {busy ? "Изпращане…" : "Изпрати ми код"}
              </button>
            </div>
            {note ? (
              <p className="mt-3 text-sm font-light text-ink" role="alert">
                {note}
              </p>
            ) : (
              <NewsletterConsent className="mt-3" />
            )}
          </form>
        )}
      </div>
    </section>
  );
}
