import Image from "next/image";
import Link from "next/link";
import { IconArrow } from "@/components/Icons";
import { site, siteImages } from "@/lib/content";
import { mediaSrc } from "@/lib/public-path";

export type PublicPost = {
  slug: string;
  title: string;
  excerpt: string;
  date: string;
  readMinutes: number;
  image: string;
  imageAlt: string;
  body: string;
};

export function formatBlogDate(value: string) {
  const day = value.slice(0, 10);
  const date = new Date(`${day}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("bg-BG", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

function IconCalendar() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4 shrink-0" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M8 3.5V6.5M16 3.5V6.5M3.5 10h17" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4 shrink-0" aria-hidden>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.5l2.5 1.5" />
    </svg>
  );
}

function PostMeta({ date, readMinutes }: { date: string; readMinutes: number }) {
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[15px]">
      <span className="inline-flex items-center gap-1.5">
        <IconCalendar />
        <time dateTime={date.slice(0, 10)}>{formatBlogDate(date)}</time>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <IconClock />
        {readMinutes} мин четене
      </span>
    </p>
  );
}

export function BlogByline({ date, readMinutes }: { date: string; readMinutes: number }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <Link href="/za-men" className="flex min-w-0 items-center gap-3">
        <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-paper">
          <Image src={siteImages.portraitAlt} alt="" fill className="object-cover object-[center_18%]" sizes="56px" />
        </span>
        <span className="min-w-0">
          <span className="block text-base font-semibold">{site.name}</span>
          <span className="block text-[15px]">{site.tagline}</span>
        </span>
      </Link>
      <PostMeta date={date} readMinutes={readMinutes} />
    </div>
  );
}

/** One post. The newest one and a card left alone on its row lie across the full width. */
export function BlogCard({
  post,
  featured = false,
  wide = false,
}: {
  post: PublicPost;
  featured?: boolean;
  wide?: boolean;
}) {
  const across = featured || wide;

  return (
    <article className={across ? "md:col-span-2" : ""}>
      <Link
        href={`/blog/${post.slug}`}
        className={`group grid h-full gap-5 rounded-3xl p-3 pb-6 transition duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink sm:rounded-[2rem] sm:p-6 ${
          featured ? "bg-card-gold" : "bg-paper-2 hover:bg-card-gold/60"
        } ${across ? "md:grid-cols-2 md:items-center md:gap-10" : "content-start"}`}
      >
        <div className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-paper">
          {post.image ? (
            <Image
              src={mediaSrc(post.image)}
              alt={post.imageAlt || post.title}
              fill
              priority={featured}
              className="object-cover object-[center_20%] transition duration-700 motion-safe:group-hover:scale-[1.03]"
              sizes="(max-width: 768px) 94vw, 600px"
            />
          ) : null}
        </div>
        <div className="flex flex-col px-2 sm:px-1">
          <PostMeta date={post.date} readMinutes={post.readMinutes} />
          <h2
            className={`mt-3 font-display font-medium leading-[1.1] tracking-tight ${
              featured ? "text-[2rem] md:text-5xl" : "text-[1.75rem] md:text-[2rem]"
            }`}
          >
            {post.title}
          </h2>
          {post.excerpt ? <p className="mt-3 max-w-lg text-[17px] leading-relaxed">{post.excerpt}</p> : null}
          <p className="mt-4 inline-flex items-center gap-2 text-[15px] font-semibold">
            Прочети
            <IconArrow className="h-5 w-5 transition duration-300 group-hover:translate-x-1" />
          </p>
        </div>
      </Link>
    </article>
  );
}
