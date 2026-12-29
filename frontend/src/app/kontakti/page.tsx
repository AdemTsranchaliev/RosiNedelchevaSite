import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { ContactForm, ContactFormForTopic } from "@/components/ContactForm";
import { IconMail } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { SocialIcon } from "@/components/SocialIcon";
import { site, siteImages, socials } from "@/lib/content";
import { breadcrumbSchema, contactPageSchema, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Контакти",
  description:
    "Свържете се с Росица Неделчева — имейл, Instagram, Facebook и TikTok, или оставете запитване за картите и терапията.",
  path: "/kontakti",
  image: "/images/site/rosi-desk.webp",
  imageAlt: "Росица Неделчева",
});

export default function ContactPage() {
  return (
    <div className="bg-paper px-3 pb-11 pt-[4.75rem] text-ink md:px-8 md:pb-24 md:pt-28">
      <JsonLd
        data={[
          contactPageSchema(),
          breadcrumbSchema([
            { name: "Начало", path: "/" },
            { name: "Контакти", path: "/kontakti" },
          ]),
        ]}
      />
      <section className="mx-auto max-w-7xl">
        <div className="px-2 pt-5 sm:px-0 md:pt-0">
          <h1 className="font-display text-[2.6rem] font-medium leading-none tracking-tight md:text-6xl">Свържете се</h1>
          <p className="mt-3 max-w-xl text-[17px] leading-relaxed">
            За картите, индивидуални сесии или събития. Оставете запитване или ми пишете направо.
          </p>
        </div>

        <div className="mt-6 grid gap-3 md:mt-9 md:gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          <div className="rounded-3xl bg-paper-2 px-5 py-7 sm:rounded-[2rem] sm:p-8 lg:p-12">
            <Suspense fallback={<ContactForm />}>
              <ContactFormForTopic />
            </Suspense>
          </div>

          <aside className="flex flex-col gap-5 rounded-3xl bg-card-gold p-3 pb-6 sm:rounded-[2rem] sm:p-8">
            <div className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-paper-2 lg:aspect-auto lg:min-h-64 lg:flex-1">
              <Image
                src={siteImages.portrait}
                alt="Росица Неделчева"
                fill
                className="object-cover object-[center_18%]"
                sizes="(max-width: 1024px) 94vw, 480px"
              />
            </div>
            <div className="px-2 sm:px-0">
              <h2 className="font-display text-3xl font-medium leading-tight tracking-tight">{site.name}</h2>
              <p className="mt-1 text-[17px]">{site.tagline}</p>
              <a
                href={site.emailHref}
                className="mt-5 flex min-h-14 items-center justify-center gap-2.5 rounded-full bg-paper px-4 text-[15px] font-semibold transition duration-300 hover:bg-clay hover:text-paper"
              >
                <IconMail className="h-6 w-6 shrink-0" />
                <span className="min-w-0 break-words">{site.email}</span>
              </a>
              <ul className="mt-3 grid grid-cols-3 gap-2">
                {socials.map((item) => (
                  <li key={item.id}>
                    <a
                      href={item.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col items-center gap-1.5 rounded-2xl bg-paper/55 px-1 py-3 text-sm font-medium transition duration-300 hover:bg-paper"
                    >
                      <SocialIcon id={item.id} className="h-6 w-6" />
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
