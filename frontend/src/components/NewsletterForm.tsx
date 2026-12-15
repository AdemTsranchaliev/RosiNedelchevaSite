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
    <p className={`text-[12px] font-light leading-relaxed text-mute ${className}`}>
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
    <section className="border-t border-line bg-paper-2" aria-labelledby="newsletter-title">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-14 md:px-8 md:py-16 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,26rem)] lg:gap-16">
        <div>
          <h2 id="newsletter-title" className="max-w-md font-display text-[2rem] leading-[1.08] tracking-tight text-ink md:text-4xl">
            Бюлетин
          </h2>
          <p className="mt-4 max-w-sm text-sm font-light leading-relaxed text-ink-soft">
            Запишете се и ще ви изпратим на имейла код за 15% отстъпка за картите.
          </p>
        </div>

        {result ? (
          <div className="border-l border-accent/50 pl-5">
            <p className="font-display text-2xl tracking-tight text-ink">{result.sent ? "Кодът е изпратен" : "Записани сте"}</p>
            <NewsletterResult email={result.email} sent={result.sent} />
          </div>
        ) : (
          <form onSubmit={onSubmit} className="w-full max-w-md lg:max-w-none">
            <label htmlFor="newsletter-email" className="text-[11px] font-medium uppercase tracking-[0.16em] text-mute">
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
                className="h-12 min-w-0 flex-1 border-b border-line bg-transparent text-[15px] text-ink outline-none transition placeholder:text-mute/70 focus:border-accent"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex h-12 shrink-0 items-center justify-center bg-clay px-7 text-[11px] font-medium uppercase tracking-[0.2em] text-paper transition hover:bg-ink disabled:opacity-60"
              >
                {busy ? "Запис…" : "Запис"}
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
