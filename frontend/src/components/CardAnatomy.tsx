import Image from "next/image";
import { publicPath } from "@/lib/public-path";

const parts = [
  {
    title: "Въпрос",
    text: "Насочва вниманието ти към една конкретна мисъл, емоция или навик.",
    top: "31%",
  },
  {
    title: "Насока",
    text: "Обяснява накратко как темата е свързана с тревожността.",
    top: "54%",
  },
  {
    title: "Покана",
    text: "Подсказва какво да забележиш у себе си или какво малко действие да опиташ.",
    top: "78%",
  },
];

const marker =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full bg-clay text-[15px] font-semibold text-paper";

export function CardAnatomy() {
  return (
    <section id="kakvo-e" className="scroll-mt-20 bg-paper px-5 py-11 text-ink md:px-8 md:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-7 md:grid-cols-2 md:gap-16">
        <div className="md:order-2">
          <h2 className="font-display text-4xl font-medium leading-tight tracking-tight md:text-5xl">
            Какво има на всяка карта
          </h2>
          <p className="mt-4 max-w-lg text-[17px] leading-relaxed">
            Терапевтичната карта е кратко упражнение, което правиш сам, в удобно за теб време.
          </p>
          <ol className="mt-8 hidden space-y-7 md:block">
            <Parts />
          </ol>
        </div>

        <div className="rounded-3xl bg-paper-2 px-8 py-7 md:order-1 md:py-14">
          <div className="relative mx-auto aspect-[948/1400] w-full max-w-[15rem] md:max-w-[21rem]">
            <Image
              src={publicPath("/images/cards/section-2-card-1.webp")}
              alt="Карта с въпроса „Колко често се сравняваш с другите?“, кратка насока и покана за наблюдение"
              fill
              className="rounded-2xl object-cover shadow-[0_30px_50px_-30px_rgba(78,69,62,0.7)]"
              sizes="(max-width: 768px) 272px, 480px"
            />
            {parts.map((part, index) => (
              <span
                key={part.title}
                aria-hidden
                className={`${marker} absolute -left-4 -translate-y-1/2 ring-4 ring-paper-2`}
                style={{ top: part.top }}
              >
                {index + 1}
              </span>
            ))}
          </div>
        </div>

        <ol className="space-y-4 md:hidden">
          <Parts />
        </ol>
      </div>
    </section>
  );
}

function Parts() {
  return parts.map((part, index) => (
    <li key={part.title} className="flex gap-4">
      <span className={marker} aria-hidden>
        {index + 1}
      </span>
      <div>
        <h3 className="text-lg font-semibold leading-9">{part.title}</h3>
        <p className="max-w-md text-[17px] leading-relaxed">{part.text}</p>
      </div>
    </li>
  ));
}
