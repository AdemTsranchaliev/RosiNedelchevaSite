import Image from "next/image";
import Link from "next/link";
import { CardAnatomy } from "@/components/CardAnatomy";
import { CardExplorer } from "@/components/CardExplorer";
import { Faq } from "@/components/Faq";
import { ProductBuyPanel } from "@/components/ProductBuyPanel";
import { ProductGallery } from "@/components/ProductGallery";
import { HomePrice } from "@/components/HomePrice";
import { JsonLd } from "@/components/JsonLd";
import { about, audience, product, sections, site, siteImages } from "@/lib/content";
import { faqSchema, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Справяне с тревожността | Росица Неделчева",
  description:
    "Терапевтични карти „Справяне с тревожността“ — инструмент за самопомощ, самоосъзнаване и вътрешна устойчивост.",
  path: "/",
  image: "/images/site/rosi-hero.webp",
  imageAlt: "Росица Неделчева с терапевтичните карти",
  absoluteTitle: true,
});

const primaryButton =
  "inline-flex h-14 w-full items-center justify-center rounded-full bg-clay px-10 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink sm:w-auto";
const secondaryButton =
  "inline-flex h-14 w-full items-center justify-center rounded-full border border-ink/40 px-8 text-[15px] font-semibold text-ink transition duration-300 hover:border-ink hover:bg-paper/40 sm:w-auto";

const heroCards = [
  {
    src: sections[5].cover,
    className: "hidden w-[22%] -rotate-6 lg:block lg:-bottom-2 lg:-left-5",
  },
  {
    src: sections[0].sample,
    className: "right-3 -bottom-3 w-[23%] rotate-6 sm:w-[27%] lg:right-6 lg:-bottom-4 lg:w-[31%]",
  },
];

const fan = [
  { id: 2, className: "top-5 left-1 z-0 w-[40%] -rotate-6" },
  { id: 1, className: "top-0 left-1/2 z-10 w-[42%] -translate-x-1/2" },
  { id: 4, className: "top-6 right-1 z-0 w-[40%] rotate-6" },
];

function CardFan() {
  return (
    <div className="relative mx-auto hidden h-72 w-full max-w-sm md:block" aria-hidden>
      {fan.map((item) => {
        const section = sections.find((entry) => entry.id === item.id);
        const src = section && "sample" in section ? section.sample : undefined;
        if (!src) return null;
        return (
          <div
            key={item.id}
            className={`absolute overflow-hidden rounded-xl shadow-[0_22px_40px_-24px_rgba(20,16,12,0.85)] ring-1 ring-paper/30 ${item.className}`}
          >
            <div className="relative aspect-[2/3]">
              <Image src={src} alt="" fill className="object-cover" sizes="180px" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="scroll-rise bg-paper">
      <JsonLd data={faqSchema()} />
      <section className="overflow-hidden bg-paper px-3 pt-[4.75rem] text-ink md:px-5 md:pt-[5.25rem]">
        <div className="mx-auto grid max-w-7xl items-center gap-4 rounded-3xl bg-card-gold px-3 pt-3 pb-6 sm:gap-6 sm:rounded-[2rem] sm:px-8 sm:pt-8 md:gap-12 md:py-12 lg:min-h-[calc(100svh-9.5rem)] lg:px-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="lg:order-2">
            <div className="relative lg:pb-16">
              <div className="relative aspect-[2.1/1] overflow-hidden rounded-2xl sm:rounded-3xl sm:aspect-[3/2] lg:aspect-[5/4]">
                <Image
                  src={product.imagePackage}
                  alt="Кутията с терапевтични карти „Справяне с тревожността“"
                  fill
                  priority
                  className="object-cover"
                  sizes="(max-width: 1024px) 100vw, 50vw"
                />
              </div>
              {heroCards.map((card) => (
                <div
                  key={card.src}
                  className={`absolute aspect-[948/1400] overflow-hidden rounded-xl shadow-[0_24px_40px_-20px_rgba(30,22,16,0.75)] lg:rounded-2xl ${card.className}`}
                >
                  <Image src={card.src} alt="" fill className="object-cover" sizes="240px" />
                </div>
              ))}
            </div>
          </div>

          <div className="px-2 sm:px-0">
            <p className="animate-rise font-display text-[1.35rem] leading-snug tracking-tight sm:text-[2rem]">
              Когато изгубиш себе си...
            </p>
            <h1 className="animate-rise d1 mt-1 font-display text-[clamp(2.2rem,10.6vw,2.75rem)] font-medium leading-none tracking-tight sm:mt-4 sm:text-6xl xl:text-[4.5rem]">
              {product.title}
            </h1>
            <p className="animate-rise d2 mt-3 max-w-lg text-base leading-normal sm:mt-5 sm:text-xl sm:leading-relaxed">
              <span className="font-semibold">Комплект от 100 терапевтични карти.</span> Теглиш карта,
              отговаряш на въпроса и разбираш тревожността си по-добре.
            </p>
            <div className="animate-rise d2 mt-3.5 sm:mt-7">
              <HomePrice />
            </div>
            <div className="animate-rise d3 mt-3.5 flex flex-col gap-2.5 sm:gap-3 sm:mt-6 sm:flex-row">
              <Link href="/karti" className={primaryButton}>
                Поръчай
              </Link>
              <a href="#otvori-karta" className={secondaryButton}>
                Опитай с една карта
              </a>
            </div>
            <div className="animate-rise d3 mt-5 flex items-center sm:mt-7 gap-4">
              <Image
                src={siteImages.portraitAlt}
                alt=""
                width={56}
                height={56}
                className="h-14 w-14 shrink-0 rounded-full object-cover object-[center_18%]"
                sizes="56px"
              />
              <p className="text-[15px] leading-snug">
                Създадени от <span className="font-semibold">{site.name}</span>,
                <br />
                психолог и психотерапевт
              </p>
            </div>
          </div>
        </div>
      </section>

      <CardAnatomy />

      <CardExplorer />

      <section id="porachai" className="scroll-mt-20 bg-paper px-5 py-11 md:px-8 md:py-24">
        <div className="mx-auto max-w-6xl">
          <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1.12fr)_minmax(17.5rem,22rem)] md:gap-10 lg:gap-16">
            <ProductGallery />
            <ProductBuyPanel showPrice />
          </div>
          <div className="mt-11 md:mt-20">
            <h2 className="font-display text-3xl font-medium tracking-tight md:text-4xl">За кого са картите</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-2 md:gap-6">
              {audience.map((item, index) => (
                <div key={item.title} className={`rounded-3xl p-5 sm:p-8 ${index === 0 ? "bg-card-taupe" : "bg-card-sage"}`}>
                  <h3 className="font-display text-2xl font-medium leading-tight tracking-tight">{item.title}</h3>
                  <p className="mt-3 text-base leading-relaxed">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="bg-paper px-3 text-ink md:px-5">
        <div className="mx-auto grid max-w-7xl rounded-[2rem] bg-card-gold px-4 pt-4 pb-7 sm:p-8 lg:p-14 items-center gap-8 md:grid-cols-2 md:gap-16">
          <div className="relative aspect-[5/4] overflow-hidden rounded-3xl md:aspect-[4/5]">
            <Image
              src={siteImages.portrait}
              alt="Росица Неделчева"
              fill
              className="object-cover object-[center_22%]"
              sizes="(max-width: 768px) 100vw, 48vw"
            />
          </div>
          <div>
            <p className="text-[15px] font-semibold">Кой създаде картите</p>
            <h2 className="mt-2 font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">
              {site.name}
            </h2>
            <p className="mt-2 text-[17px]">{site.tagline}</p>
            <p className="mt-6 max-w-lg text-[17px] leading-relaxed">
              Картите са базирани на професионалния ѝ опит в темата за справянето с тревожността.
              Води сесии на живо и онлайн.
            </p>
            <blockquote className="mt-7 max-w-lg border-l-2 border-ink/30 pl-5 font-display text-2xl leading-snug tracking-tight">
              „{about.belief}“
            </blockquote>
            <div className="mt-8">
              <Link href="/za-men" className={secondaryButton}>
                Повече за мен
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Faq />

      <section className="bg-paper px-3 pb-11 text-paper md:px-5 md:pb-24">
        <div className="mx-auto grid max-w-7xl overflow-hidden rounded-[2rem] bg-clay px-5 py-9 sm:px-8 md:py-16 lg:px-14 items-center gap-10 md:grid-cols-[minmax(0,1fr)_minmax(17rem,24rem)] md:gap-14">
          <div>
            <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">
              {product.title}
            </h2>
            <p className="mt-3 text-[17px] leading-relaxed text-paper/90">100 карти в 6 раздела</p>
            <div className="mt-6">
              <HomePrice onDark />
            </div>
            <Link
              href="/karti"
              className="mt-7 inline-flex h-14 w-full items-center justify-center rounded-full bg-paper px-10 text-[15px] font-semibold text-ink transition duration-300 hover:bg-card-gold sm:w-auto"
            >
              Поръчай
            </Link>
          </div>
          <CardFan />
        </div>
      </section>
    </div>
  );
}
