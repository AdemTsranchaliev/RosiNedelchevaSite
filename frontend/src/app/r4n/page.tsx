import type { Metadata } from "next";
import { KitAudio } from "@/components/KitAudio";
import { product, site } from "@/lib/content";
import { privateMetadata } from "@/lib/seo";

export const metadata: Metadata = privateMetadata("Аудио", `Аудио към комплекта „${product.title}“.`);

const notes = [
  { lead: "01", text: "Намери тихо място и слушай записа докрай." },
  {
    lead: "02",
    text: "Остани свързан/а с тялото си. Забелязвай дишането, допира на стъпалата до земята и усещанията в тялото, без да се опитваш да ги променяш.",
  },
  { lead: "03", text: "Дай си време и продължи със собствено темпо, без да бързаш." },
];

export default function KitAudioPage() {
  return (
    <div className="relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-paper pt-16 md:pt-[4.25rem]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-16 bottom-0 bg-[radial-gradient(circle_at_center,var(--card-gold)_0%,transparent_62%)] opacity-80 md:top-[4.25rem]"
      />
      <section className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-5 py-6">
        <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-accent">Към комплекта</p>
        <h1 className="mt-3 font-display text-5xl leading-none tracking-tight sm:text-6xl">Слушай</h1>
        <p className="mt-4 max-w-xs text-center text-sm font-light leading-relaxed text-ink-soft">
          Няколко спокойни минути с „{product.title}“.
        </p>

        <KitAudio />

        <ol className="mt-6 w-full space-y-2">
          {notes.map((note) => (
            <li key={note.lead} className="flex items-start gap-3 text-sm font-light leading-relaxed text-ink-soft">
              <span className="mt-0.5 font-display text-base leading-none tracking-tight text-ink/70">{note.lead}</span>
              <span>{note.text}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-[11px] tracking-[0.16em] text-mute">
          {site.name}
          <span className="font-light"> · {site.tagline}</span>
        </p>
      </section>
    </div>
  );
}
