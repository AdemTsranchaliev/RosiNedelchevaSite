import Image from "next/image";
import Link from "next/link";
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
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-3.5 w-3.5" aria-hidden>
      <rect x="3.5" y="5" width="17" height="15.5" rx="1.5" />
      <path d="M8 3.5V6.5M16 3.5V6.5M3.5 10h17" />
    </svg>
  );
}

function IconClock() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-3.5 w-3.5" aria-hidden>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v4.5l2.5 1.5" />
    </svg>
  );
}

export function BlogByline({
  date,
  readMinutes,
  size = "sm",
  linked = false,
}: {
  date: string;
  readMinutes: number;
  size?: "sm" | "md";
  linked?: boolean;
}) {
  const large = size === "md";
  const author = (
    <>
      <span className={`relative shrink-0 overflow-hidden rounded-full bg-paper ring-1 ring-ink/10 ${large ? "h-14 w-14" : "h-10 w-10"}`}>
        <Image
          src={siteImages.portraitAlt}
          alt=""
          fill
          className="object-cover object-[center_18%]"
          sizes={large ? "56px" : "40px"}
        />
      </span>
      <span className="min-w-0">
        <span className={`block truncate font-medium tracking-tight text-ink ${large ? "text-base" : "text-[13px]"}`}>
          {site.name}
        </span>
        <span className={`mt-0.5 block truncate font-light text-mute ${large ? "text-[13px]" : "text-[11px]"}`}>
          {site.tagline}
        </span>
      </span>
    </>
  );

  return (
    <div className={`flex min-w-0 flex-col gap-3 ${large ? "sm:flex-row sm:items-center sm:justify-between sm:gap-6" : ""}`}>
      {linked ? (
        <Link href="/za-men" className="flex min-w-0 items-center gap-3 transition hover:text-accent">
          {author}
        </Link>
      ) : (
        <span className="flex min-w-0 items-center gap-3">{author}</span>
      )}
      <p className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 text-ink-soft ${large ? "text-[13px]" : "text-[12px]"}`}>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-accent">
            <IconCalendar />
          </span>
          <time dateTime={date.slice(0, 10)}>{formatBlogDate(date)}</time>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="text-accent">
            <IconClock />
          </span>
          <span>{readMinutes} мин четене</span>
        </span>
      </p>
    </div>
  );
}

function Cover({
  post,
  priority = false,
  sizes,
}: {
  post: PublicPost;
  priority?: boolean;
  sizes: string;
}) {
  return (
    <div className="absolute inset-0 bg-paper">
      {post.image ? (
        <Image
          src={mediaSrc(post.image)}
          alt={post.imageAlt || post.title}
          fill
          priority={priority}
          className="object-cover transition duration-700 motion-safe:group-hover:scale-[1.035]"
          sizes={sizes}
        />
      ) : null}
    </div>
  );
}

export function BlogCard({
  post,
  featured = false,
  index,
  layout = "stack",
  wide = false,
}: {
  post: PublicPost;
  featured?: boolean;
  index?: number;
  layout?: "stack" | "row";
  wide?: boolean;
}) {
  if (featured) return <FeaturedCard post={post} />;
  return <StoryCard post={post} index={index} layout={layout} wide={wide} />;
}

function FeaturedCard({ post }: { post: PublicPost }) {
  return (
    <article>
      <Link
        href={`/blog/${post.slug}`}
        className="group grid bg-paper-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent lg:grid-cols-[minmax(0,1.2fr)_minmax(18rem,0.82fr)]"
      >
        <div className="relative aspect-[4/3] overflow-hidden sm:aspect-[16/10] lg:aspect-auto lg:min-h-[32rem]">
          <Cover
            post={post}
            priority
            sizes="(max-width: 1024px) 100vw, 58vw"
          />
        </div>
        <div className="flex flex-col px-6 py-8 sm:px-10 lg:px-12 lg:py-14">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-accent">Последна статия</p>
          <div className="mt-8 lg:mt-auto lg:pt-12">
            <h2 className="font-display text-[2.05rem] leading-[1.05] tracking-tight text-ink transition duration-300 group-hover:text-accent sm:text-4xl lg:text-[2.75rem]">
              {post.title}
            </h2>
            {post.excerpt ? (
              <p className="mt-5 max-w-md text-[15px] font-light leading-relaxed text-ink-soft">{post.excerpt}</p>
            ) : null}
          </div>
          <div className="mt-8 flex flex-col gap-4 border-t border-ink/10 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <BlogByline date={post.date} readMinutes={post.readMinutes} />
            <span className="inline-flex shrink-0 items-center gap-3 text-[11px] font-medium uppercase tracking-[0.18em] text-ink">
              Прочети
              <span className="h-px w-7 bg-accent transition-all duration-300 group-hover:w-12" />
            </span>
          </div>
        </div>
      </Link>
    </article>
  );
}

function StoryCard({
  post,
  index,
  layout,
  wide,
}: {
  post: PublicPost;
  index?: number;
  layout: "stack" | "row";
  wide: boolean;
}) {
  const row = layout === "row";

  return (
    <article className={wide ? "sm:col-span-2" : "h-full"}>
      <Link
        href={`/blog/${post.slug}`}
        className={`group flex h-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${
          row ? "flex-col gap-6 sm:flex-row sm:items-center sm:gap-12" : "flex-col"
        }`}
      >
        <div
          className={`relative overflow-hidden bg-paper-2 ${
            row ? "aspect-[5/4] sm:aspect-[4/3] sm:w-[min(46%,28rem)] sm:shrink-0" : "aspect-[5/4]"
          }`}
        >
          <Cover post={post} sizes={row ? "(max-width: 640px) 100vw, 28rem" : "(max-width: 640px) 100vw, 40vw"} />
        </div>
        <div className={`flex min-w-0 flex-1 flex-col ${row ? "" : "mt-5"}`}>
          <div className="flex items-start justify-between gap-4">
            <BlogByline date={post.date} readMinutes={post.readMinutes} />
            {index ? (
              <p className="font-display text-lg leading-none tracking-tight text-accent/80">
                {String(index).padStart(2, "0")}
              </p>
            ) : null}
          </div>
          <h2
            className={`mt-3 font-display leading-[1.12] tracking-tight text-ink transition duration-300 group-hover:text-accent ${
              row ? "text-3xl md:text-4xl" : "text-[1.65rem] md:text-[1.85rem]"
            }`}
          >
            {post.title}
          </h2>
          {post.excerpt ? (
            <p className={`mt-3 max-w-lg text-sm font-light leading-relaxed text-ink-soft ${row ? "" : "line-clamp-3"}`}>
              {post.excerpt}
            </p>
          ) : null}
          <p className="mt-auto flex items-center gap-3 pt-5 text-[11px] font-medium uppercase tracking-[0.18em] text-ink">
            Прочети
            <span className="h-px w-6 bg-ink/40 transition-all duration-300 group-hover:w-10 group-hover:bg-accent" />
          </p>
        </div>
      </Link>
    </article>
  );
}
