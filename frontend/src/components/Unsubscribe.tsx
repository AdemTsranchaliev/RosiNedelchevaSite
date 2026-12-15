"use client";

import Link from "next/link";
import { useState } from "react";
import { OFFER_KEY, OFFER_SUBSCRIBED } from "@/components/NewsletterForm";
import { site } from "@/lib/content";
import { api } from "@/lib/session";

type State = "ready" | "busy" | "done" | "failed";

export function Unsubscribe() {
  const [state, setState] = useState<State>("ready");

  async function confirm() {
    setState("busy");
    try {
      const token = new URLSearchParams(window.location.search).get("t");
      await api("/api/newsletter/unsubscribe", { method: "POST", body: JSON.stringify({ token }) }, false);
    } catch {
      setState("failed");
      return;
    }
    try {
      localStorage.setItem(OFFER_KEY, OFFER_SUBSCRIBED);
    } catch {
      // The address is already removed; only the offer may show again.
    }
    setState("done");
  }

  return (
    <section className="mx-auto max-w-xl px-5 pb-24 pt-36 md:px-8 md:pt-44">
      <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-accent">Бюлетин</p>
      {state === "done" ? (
        <>
          <h1 className="mt-3 font-display text-4xl leading-[1.1] tracking-tight text-ink md:text-5xl">Отписахте се</h1>
          <p className="mt-4 text-[15px] font-light leading-relaxed text-ink-soft">
            Премахнахме имейла ви от бюлетина и повече няма да получавате маркетингови съобщения.
          </p>
          <Link href="/" className="mt-8 inline-flex h-12 items-center justify-center bg-clay px-7 text-[11px] font-medium uppercase tracking-[0.2em] text-paper transition hover:bg-ink">
            Към началото
          </Link>
        </>
      ) : state === "failed" ? (
        <>
          <h1 className="mt-3 font-display text-4xl leading-[1.1] tracking-tight text-ink md:text-5xl">Не успяхме да ви отпишем</h1>
          <p className="mt-4 text-[15px] font-light leading-relaxed text-ink-soft">
            Линкът може да е непълен. Отворете го отново от писмото или ни пишете на{" "}
            <a href={site.emailHref} className="underline underline-offset-2 transition hover:text-ink">
              {site.email}
            </a>{" "}
            и ще го направим ние.
          </p>
        </>
      ) : (
        <>
          <h1 className="mt-3 font-display text-4xl leading-[1.1] tracking-tight text-ink md:text-5xl">Отписване от бюлетина</h1>
          <p className="mt-4 text-[15px] font-light leading-relaxed text-ink-soft">
            Потвърдете и повече няма да ви изпращаме маркетингови съобщения. Писмата за вече направени поръчки ще продължат да идват.
          </p>
          <button
            type="button"
            onClick={confirm}
            disabled={state === "busy"}
            className="mt-8 inline-flex h-12 items-center justify-center bg-clay px-7 text-[11px] font-medium uppercase tracking-[0.2em] text-paper transition hover:bg-ink disabled:opacity-60"
          >
            {state === "busy" ? "Отписване…" : "Отпиши ме"}
          </button>
        </>
      )}
    </section>
  );
}
