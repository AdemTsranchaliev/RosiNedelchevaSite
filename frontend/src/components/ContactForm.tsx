"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { site } from "@/lib/content";
import { api } from "@/lib/session";

const topics = ["Картите", "Сесия", "Събитие", "Друго"] as const;
type Topic = (typeof topics)[number];

const linkedTopics: Record<string, Topic> = { sesiya: "Сесия", sabitie: "Събитие" };

const placeholders: Record<Topic, string> = {
  Картите: "Интересувам се от картите...",
  Сесия: "Бих искал/а да запазя сесия...",
  Събитие: "Интересувам се от събитие...",
  Друго: "Вашето съобщение...",
};

const field =
  "mt-2 w-full border border-ink/35 bg-paper text-base text-ink outline-none transition placeholder:text-ink-soft focus:border-ink focus:ring-2 focus:ring-ink/20";

/** Opens on the topic named in the link, for example from a service on the about page. */
export function ContactFormForTopic() {
  const linked = useSearchParams().get("tema") ?? "";
  return <ContactForm key={linked} initialTopic={linkedTopics[linked]} />;
}

export function ContactForm({ initialTopic = "Картите" }: { initialTopic?: Topic }) {
  const [topic, setTopic] = useState<Topic>(initialTopic);
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "busy" | "sent" | "mail">("idle");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const message = String(data.get("message") ?? "").trim();
    setStatus("idle");

    if (!name || !email || !message) {
      setError("Попълнете име, имейл и съобщение.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Въведете валиден имейл.");
      return;
    }

    setError("");
    setStatus("busy");
    try {
      await api("/api/messages", { method: "POST", body: JSON.stringify({ name, email, topic, message }) });
      form.reset();
      setStatus("sent");
    } catch {
      // The text stays in the form and is also handed to the visitor's own mail app.
      const body = [`Име: ${name}`, `Имейл: ${email}`, `Тема: ${topic}`, "", message].join("\n");
      window.location.href = `${site.emailHref}?subject=${encodeURIComponent(`Запитване — ${topic}`)}&body=${encodeURIComponent(body)}`;
      setStatus("mail");
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      <h2 className="font-display text-3xl font-medium leading-tight tracking-tight md:text-4xl">Запитване</h2>

      <fieldset className="mt-5">
        <legend className="text-[15px] font-semibold">За какво става дума?</legend>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {topics.map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={item === topic}
              onClick={() => setTopic(item)}
              className={`h-12 rounded-full border px-6 text-[15px] font-semibold transition duration-300 ${
                item === topic ? "border-clay bg-clay text-paper" : "border-ink/35 bg-paper text-ink hover:border-ink"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="text-[15px] font-semibold">Име</span>
          <input
            type="text"
            name="name"
            autoComplete="name"
            required
            className={`${field} h-14 rounded-full px-6`}
            placeholder="Вашето име"
          />
        </label>
        <label className="block">
          <span className="text-[15px] font-semibold">Имейл</span>
          <input
            type="email"
            name="email"
            autoComplete="email"
            required
            className={`${field} h-14 rounded-full px-6`}
            placeholder="name@email.com"
          />
        </label>
      </div>

      <label className="mt-5 block">
        <span className="text-[15px] font-semibold">Съобщение</span>
        <textarea
          name="message"
          rows={5}
          required
          className={`${field} block resize-y rounded-3xl px-6 py-4 leading-relaxed`}
          placeholder={placeholders[topic]}
        />
      </label>

      {error ? (
        <p role="alert" className="mt-4 text-[15px] font-semibold text-[#b42318]">
          {error}
        </p>
      ) : null}
      {status === "sent" ? (
        <p role="status" className="mt-4 rounded-2xl bg-card-sage px-5 py-4 text-base leading-relaxed">
          <span className="font-semibold">Съобщението е изпратено.</span> Ще получите отговор на посочения имейл.
        </p>
      ) : null}
      {status === "mail" ? (
        <p role="alert" className="mt-4 rounded-2xl bg-card-blush px-5 py-4 text-base leading-relaxed">
          <span className="font-semibold">Съобщението не се изпрати оттук.</span> Отворихме го във вашата поща, за да го
          изпратите. Ако не се е отворила, пишете на {site.email}.
        </p>
      ) : null}

      <button
        type="submit"
        disabled={status === "busy"}
        className="mt-5 inline-flex h-14 w-full items-center justify-center rounded-full bg-clay px-12 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink disabled:opacity-60 sm:w-auto"
      >
        {status === "busy" ? "Изпращане…" : "Изпрати"}
      </button>
    </form>
  );
}
