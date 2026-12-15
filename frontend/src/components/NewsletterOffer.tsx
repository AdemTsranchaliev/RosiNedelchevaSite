"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "@/components/CartProvider";
import { NewsletterConsent, NewsletterResult, OFFER_KEY, OFFER_SUBSCRIBED, subscribeToNewsletter } from "@/components/NewsletterForm";
import { useConsentState } from "@/lib/use-consent";

const SHOW_DELAY_MS = 6000;
const DISMISS_DAYS = 14;

function offerDue() {
  try {
    const saved = localStorage.getItem(OFFER_KEY);
    if (!saved) return true;
    if (saved === OFFER_SUBSCRIBED) return false;
    return Date.now() - Number(saved) > DISMISS_DAYS * 86_400_000;
  } catch {
    return false;
  }
}

function rememberDismissal() {
  try {
    if (localStorage.getItem(OFFER_KEY) !== OFFER_SUBSCRIBED) localStorage.setItem(OFFER_KEY, String(Date.now()));
  } catch {
    // Without storage the offer simply comes back on the next visit.
  }
}

export function NewsletterOffer() {
  const dialog = useRef<HTMLDialogElement>(null);
  const cookieChoice = useConsentState();
  const { isOpen: cartOpen } = useCart();
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ email: string; sent: boolean } | null>(null);
  const waitingForCookies = cookieChoice === null || cookieChoice === "pending";

  useEffect(() => {
    if (waitingForCookies || cartOpen || !offerDue()) return;
    const id = window.setTimeout(() => {
      if (!dialog.current || dialog.current.open) return;
      dialog.current.showModal();
      dialog.current.focus({ preventScroll: true });
    }, SHOW_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [waitingForCookies, cartOpen]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNote("");
    try {
      setResult({ email: email.trim(), sent: await subscribeToNewsletter(email) });
    } catch {
      setNote("Не успяхме да ви запишем. Проверете имейла и опитайте отново.");
    }
    setBusy(false);
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="offer-title"
      tabIndex={-1}
      onClose={rememberDismissal}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current?.close();
      }}
      className="offer-dialog no-print m-auto w-[calc(100vw-2rem)] max-w-[26rem] bg-paper text-ink shadow-[0_32px_70px_-28px_rgba(78,69,62,0.7)] outline-none backdrop:bg-ink/55 sm:max-w-[46rem]"
    >
      <div className="relative grid sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <button
          type="button"
          onClick={() => dialog.current?.close()}
          aria-label="Затвори"
          className="absolute right-1 top-1 z-10 grid h-11 w-11 place-items-center text-paper/80 transition hover:text-paper sm:text-mute sm:hover:text-ink"
        >
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
            <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.4" />
          </svg>
        </button>

        <div className="relative flex flex-col items-center justify-center overflow-hidden bg-clay px-6 py-7 text-center text-paper sm:py-14 [@media(max-height:680px)]:py-3">
          <span aria-hidden className="absolute -left-20 -top-20 h-56 w-56 rounded-full border border-paper/15" />
          <span aria-hidden className="absolute -bottom-28 -right-16 h-72 w-72 rounded-full border border-paper/15" />
          <p className="relative text-[11px] font-medium uppercase tracking-[0.3em] text-paper/80 [@media(max-height:680px)]:hidden">Подарък за вас</p>
          <p className="relative mt-2 flex items-start justify-center font-display leading-none sm:mt-4 [font-variant-numeric:lining-nums]">
            <span className="text-[6.5rem] tracking-tight sm:text-[9.5rem]">15</span>
            <span className="mt-3 text-[2.75rem] sm:mt-5 sm:text-[4rem]">%</span>
          </p>
          <p className="relative mt-1 font-display text-2xl tracking-wide sm:mt-3 sm:text-3xl">отстъпка</p>
        </div>

        <div className="flex flex-col justify-center p-6 sm:p-9 [@media(max-height:680px)]:p-5">
          {result ? (
            <>
              <h2 id="offer-title" className="font-display text-3xl leading-[1.1] tracking-tight sm:text-[2.25rem]">
                {result.sent ? "Кодът е изпратен" : "Записани сте"}
              </h2>
              <NewsletterResult email={result.email} sent={result.sent} />
              <button
                type="button"
                onClick={() => dialog.current?.close()}
                className="mt-6 inline-flex h-12 w-full items-center justify-center bg-clay px-7 text-[11px] font-medium uppercase tracking-[0.2em] text-paper transition hover:bg-ink"
              >
                Разбрах
              </button>
            </>
          ) : (
            <>
              <h2 id="offer-title" className="font-display text-3xl leading-[1.1] tracking-tight sm:text-[2.25rem]">
                Вземете своя код
              </h2>
              <p className="mt-3 text-sm font-light leading-relaxed text-ink-soft">
                Оставете имейла си и ще ви изпратим код за 15% отстъпка от терапевтичните карти.
              </p>
              <form onSubmit={onSubmit} className="mt-4 sm:mt-5">
                <label htmlFor="offer-email" className="text-[11px] font-medium uppercase tracking-[0.16em] text-mute">
                  Имейл
                </label>
                <input
                  id="offer-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@email.com"
                  className="mt-1 h-12 w-full border-b border-line bg-transparent text-[16px] text-ink outline-none transition placeholder:text-mute/70 focus:border-accent"
                />
                {note ? (
                  <p className="mt-3 text-sm font-light text-ink" role="alert">
                    {note}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={busy}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center bg-clay px-7 text-[11px] font-medium uppercase tracking-[0.2em] text-paper transition hover:bg-ink disabled:opacity-60"
                >
                  {busy ? "Изпращане…" : "Искам 15% отстъпка"}
                </button>
                <NewsletterConsent className="mt-3" />
              </form>
            </>
          )}
        </div>
      </div>
    </dialog>
  );
}
