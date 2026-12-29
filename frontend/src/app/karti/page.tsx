import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Faq } from "@/components/Faq";
import { IconCards, IconClock, IconMedical, IconNotebook, IconPerson, IconSections } from "@/components/Icons";
import { ProductReviews } from "@/components/ProductReviews";
import { ClosingBuy, ProductShowcase, SectionBrowser } from "@/components/ProductShowcase";
import { JsonLd } from "@/components/JsonLd";
import { audience, importantWarnings, site, siteImages } from "@/lib/content";
import { breadcrumbSchema, faqSchema, pageMetadata, productSchema } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Терапевтични карти за тревожност",
  description:
    "Поръчай комплекта от 100 карти в 6 раздела, създаден от психолог Росица Неделчева. За самопомощ и за работа в терапевтичната практика.",
  path: "/karti",
  image: "/images/site/rosi-cards-desk.webp",
  imageAlt: "Росица Неделчева с терапевтичните карти",
});

const steps = [
  {
    icon: IconSections,
    title: "Избери раздел",
    text: "Според това, от което имаш нужда в момента. Може и да минеш през картите подред.",
  },
  {
    icon: IconCards,
    title: "Изтегли карта",
    text: "На нея има въпрос, кратка насока и покана какво да забележиш или опиташ.",
  },
  {
    icon: IconClock,
    title: "Дай си време",
    text: "Остани с въпроса, без да бързаш. Няма правилен или грешен отговор.",
  },
];

const audienceIcons = [IconPerson, IconNotebook];

export default function ProductPage() {
  return (
    <div className="bg-paper text-ink">
      <JsonLd
        id="product-jsonld"
        data={productSchema()}
      />
      <JsonLd
        data={[
          faqSchema(),
          breadcrumbSchema([
            { name: "Начало", path: "/" },
            { name: "Карти", path: "/karti" },
          ]),
        ]}
      />
      <ProductShowcase />
      <SectionBrowser />

      <section className="mt-14 px-5 md:mt-24 md:px-8">
        <div className="mx-auto grid max-w-7xl items-center gap-7 md:grid-cols-2 md:gap-14">
          <div className="relative hidden aspect-[3/2] overflow-hidden rounded-3xl bg-paper-2 md:block">
            <Image
              src={siteImages.cardsDetail}
              alt="Росица Неделчева държи карти от комплекта"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 92vw, 612px"
            />
          </div>
          <div>
            <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">
              Как се ползват
            </h2>
            <ol className="mt-6 space-y-5 md:mt-8 md:space-y-7">
              {steps.map(({ icon: Icon, title, text }, index) => (
                <li key={title} className="flex gap-4 md:gap-5">
                  <span
                    className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-card-gold"
                    aria-hidden
                  >
                    <Icon className="h-8 w-8" />
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold leading-snug">
                      {index + 1}. {title}
                    </h3>
                    <p className="mt-1 max-w-md text-[17px] leading-relaxed">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="mt-14 px-3 md:mt-24 md:px-8">
        <div className="mx-auto grid max-w-7xl gap-3 md:gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <div className="grid items-center gap-6 rounded-3xl bg-card-gold p-4 pb-7 sm:rounded-[2rem] sm:p-8 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)] md:gap-10">
            <div className="relative aspect-[3/2] overflow-hidden rounded-2xl md:aspect-[4/5]">
              <Image
                src={siteImages.withCards}
                alt={`${site.name} с терапевтичните карти`}
                fill
                className="object-cover object-[center_22%] md:object-[center_16%]"
                sizes="(max-width: 768px) 92vw, 360px"
              />
            </div>
            <div className="px-1 sm:px-0">
              <p className="text-[15px] font-semibold">Кой създаде картите</p>
              <h2 className="mt-2 font-display text-4xl font-medium leading-tight tracking-tight">{site.name}</h2>
              <p className="mt-1 text-[17px]">{site.tagline}</p>
              <p className="mt-4 text-[17px] leading-relaxed">
                Картите носят въпроси и техники от терапевтичния процес. Помагат тревожността да се разбира
                постепенно, с по-малко интензивност и повече вътрешна стабилност.
              </p>
              <Link
                href="/za-men"
                className="mt-6 inline-flex h-14 w-full items-center justify-center rounded-full border border-ink/40 px-8 text-[15px] font-semibold transition duration-300 hover:border-ink hover:bg-paper/40 sm:w-auto"
              >
                Повече за мен
              </Link>
            </div>
          </div>
          <div className="grid gap-3 md:grid-cols-2 md:gap-6 lg:grid-cols-1">
            {audience.map((item, index) => {
              const Icon = audienceIcons[index];
              return (
                <div
                  key={item.title}
                  className={`flex flex-col justify-center rounded-3xl p-5 sm:rounded-[2rem] sm:p-8 ${
                    index === 0 ? "bg-card-taupe" : "bg-card-sage"
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-paper/60" aria-hidden>
                      <Icon className="h-8 w-8" />
                    </span>
                    <h2 className="font-display text-[1.75rem] font-medium leading-tight tracking-tight">{item.title}</h2>
                  </div>
                  <p className="mt-4 text-[17px] leading-relaxed">{item.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ProductReviews />
      <Faq wide />

      <section className="px-3 md:px-8">
        <div className="mx-auto grid max-w-7xl gap-5 rounded-3xl border border-ink/20 px-5 py-7 sm:rounded-[2rem] sm:p-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-14 lg:p-12">
          <div>
            <div className="flex items-start gap-4 lg:block">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-card-blush lg:mb-4" aria-hidden>
                <IconMedical className="h-8 w-8" />
              </span>
              <h2 className="font-display text-2xl font-medium leading-tight tracking-tight md:text-3xl">
                Картите не заместват терапия или медицинска помощ
              </h2>
            </div>
            <p className="mt-4 text-base font-semibold leading-relaxed">
              При внезапна силна болка в гърдите, тежък задух, припадък или други необичайни физически симптоми
              потърси незабавна медицинска помощ.
            </p>
          </div>
          <div>
            <p className="text-base leading-relaxed">Препоръчително е да потърсиш професионална помощ, ако:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-base leading-snug marker:text-accent">
              {importantWarnings.map((item) => (
                <li key={item}>{item.replace(/[;.]$/, "")}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <ClosingBuy />
    </div>
  );
}
