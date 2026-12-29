import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { IconArrow, IconChat, IconMic, IconMountain, IconUsers } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { about, site, siteImages } from "@/lib/content";
import { aboutPageSchema, breadcrumbSchema, pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "За мен",
  description:
    "Росица Неделчева — психолог и психотерапевт. Индивидуални сесии, групова терапия, лекции и ритрийти.",
  path: "/za-men",
  image: "/images/site/rosi-about.webp",
  imageAlt: "Росица Неделчева",
});

const primaryButton =
  "inline-flex h-14 w-full items-center justify-center rounded-full bg-clay px-9 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink sm:w-auto";
const secondaryButton =
  "inline-flex h-14 w-full items-center justify-center rounded-full border border-ink/40 px-8 text-[15px] font-semibold text-ink transition duration-300 hover:border-ink hover:bg-paper/40 sm:w-auto";

const serviceIcons = [IconChat, IconMic, IconUsers, IconMountain];

export default function AboutPage() {
  return (
    <div className="bg-paper pb-11 pt-[4.75rem] text-ink md:pb-24 md:pt-[5.25rem]">
      <JsonLd
        data={[
          aboutPageSchema(),
          breadcrumbSchema([
            { name: "Начало", path: "/" },
            { name: "За мен", path: "/za-men" },
          ]),
        ]}
      />
      <section className="px-3 md:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-6 rounded-3xl bg-card-gold p-3 pb-7 sm:rounded-[2rem] sm:p-8 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] md:gap-12 lg:gap-16 lg:p-12">
          <div className="relative aspect-[5/4] overflow-hidden rounded-2xl bg-paper-2 sm:rounded-3xl md:aspect-[4/5]">
            <Image
              src={siteImages.about}
              alt="Росица Неделчева в кабинета си"
              fill
              preload
              className="object-cover object-[center_20%]"
              sizes="(max-width: 768px) 94vw, 480px"
            />
          </div>
          <div className="px-2 sm:px-0">
            <h1 className="font-display text-[2.35rem] font-medium leading-[1.05] tracking-tight md:text-5xl lg:text-6xl">
              {about.heading}
            </h1>
            <p className="mt-3 text-[17px] font-semibold">{site.tagline}</p>
            <p className="mt-5 max-w-xl text-[17px] leading-relaxed">{about.intro}</p>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed">
              Сега имам щастието да помагам не само на физическо, но и на психично ниво.
            </p>
            <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:gap-3">
              <Link href="/kontakti?tema=sesiya" className={primaryButton}>
                Пишете ми
              </Link>
              <a href="#uslugi" className={secondaryButton}>
                Вижте услугите
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 py-14 md:px-8 md:py-24">
        <div className="mx-auto max-w-4xl text-center">
          <blockquote className="font-display text-[1.75rem] font-medium leading-snug tracking-tight md:text-[2.6rem] md:leading-[1.2]">
            „{about.belief}“
          </blockquote>
          <p className="mx-auto mt-5 max-w-2xl text-[17px] leading-relaxed md:mt-7">{about.triad}</p>
        </div>
      </section>

      <section id="uslugi" className="scroll-mt-28 px-3 md:px-8">
        <div className="mx-auto max-w-7xl rounded-3xl bg-paper-2 px-3 py-8 sm:rounded-[2rem] sm:p-8 lg:p-12">
          <div className="px-2 sm:px-0">
            <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">Услуги</h2>
            <p className="mt-2 text-[17px] leading-relaxed">Изберете услуга, за да ми пишете за нея.</p>
          </div>
          <div className="mt-6 grid gap-3 md:mt-9 md:grid-cols-2 md:gap-5">
            {about.services.map((service, index) => {
              const Icon = serviceIcons[index];
              return (
                <Link
                  key={service.title}
                  href={`/kontakti?tema=${service.contactTopic}`}
                  className="group flex gap-4 rounded-3xl bg-paper p-5 transition duration-300 hover:bg-card-gold sm:gap-5 sm:p-7"
                >
                  <span
                    className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-card-gold transition duration-300 group-hover:bg-paper"
                    aria-hidden
                  >
                    <Icon className="h-8 w-8" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-3">
                      <span className="font-display text-2xl font-medium leading-tight tracking-tight md:text-[1.75rem]">
                        {service.title}
                      </span>
                      <IconArrow className="h-5 w-5 shrink-0 transition duration-300 group-hover:translate-x-1" />
                    </span>
                    <span className="mt-2 block text-base leading-relaxed">{service.text}</span>
                  </span>
                </Link>
              );
            })}
          </div>
          <div className="mt-7 px-2 sm:px-0 md:mt-9">
            <h3 className="text-base font-semibold">Работя и по теми като</h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {about.topics.map((topic) => (
                <li key={topic} className="rounded-full border border-ink/25 px-4 py-2 text-[15px]">
                  {topic}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="mt-3 px-3 text-paper md:mt-6 md:px-8">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 rounded-3xl bg-clay px-5 py-9 sm:rounded-[2rem] sm:px-8 md:flex-row md:items-center md:justify-between md:py-14 lg:px-12">
          <div>
            <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">
              Искате да поговорим?
            </h2>
            <p className="mt-3 max-w-md text-[17px] leading-relaxed text-paper/90">
              Подкрепям хората, избрали пътя към по-дълбокото себепознание.
            </p>
          </div>
          <Link
            href="/kontakti?tema=sesiya"
            className="inline-flex h-14 w-full shrink-0 items-center justify-center rounded-full bg-paper px-10 text-[15px] font-semibold text-ink transition duration-300 hover:bg-card-gold md:w-auto"
          >
            Пишете ми
          </Link>
        </div>
      </section>
    </div>
  );
}
