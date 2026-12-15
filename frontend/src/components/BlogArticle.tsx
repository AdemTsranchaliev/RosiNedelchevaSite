"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BlogBody } from "@/components/BlogBody";
import { BlogByline, type PublicPost } from "@/components/BlogCard";
import { JsonLd } from "@/components/JsonLd";
import { Loader } from "@/components/Loader";
import { site } from "@/lib/content";
import { mediaSrc } from "@/lib/public-path";
import { api } from "@/lib/session";
import { absoluteUrl, articleSchema, breadcrumbSchema } from "@/lib/seo";

function blogSlug(param: string | string[] | undefined) {
  const fromParam = Array.isArray(param) ? param[0] : param ?? "";
  if (typeof window === "undefined") return fromParam === "demo" ? "" : fromParam;
  const parts = window.location.pathname.split("/").filter(Boolean);
  const index = parts.lastIndexOf("blog");
  const fromUrl = index >= 0 ? decodeURIComponent(parts[index + 1] ?? "") : "";
  if (fromUrl && fromUrl !== "demo") return fromUrl;
  return fromParam === "demo" ? "" : fromParam;
}

export function BlogArticle() {
  const params = useParams<{ slug: string }>();
  const [slug, setSlug] = useState("");
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const current = blogSlug(params.slug);
    setSlug(current);
    if (!current) return;
    let active = true;
    api<PublicPost[]>("/api/blog")
      .then((next) => {
        if (!active) return;
        setPosts(next);
        if (!next.some((item) => item.slug === current)) setError("Статията не е намерена.");
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Статията не се зареди.");
      });
    return () => {
      active = false;
    };
  }, [params.slug]);

  const index = posts?.findIndex((item) => item.slug === slug) ?? -1;
  const post = index >= 0 ? posts?.[index] : undefined;
  const previous = index > 0 ? posts?.[index - 1] : null;
  const next = posts && index >= 0 && index < posts.length - 1 ? posts[index + 1] : null;

  useEffect(() => {
    if (!post) return;
    document.title = `${post.title} | ${site.name}`;
    const canonical = absoluteUrl(`/blog/${post.slug}`);
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = canonical;
  }, [post]);

  if (!post) {
    return (
      <div className="bg-paper px-5 pb-20 pt-28 md:px-8">
        <div className="mx-auto max-w-3xl">
          {error ? (
            <>
              <h1 className="font-display text-4xl tracking-tight">Статията липсва</h1>
              <p className="mt-4 text-[15px] font-light text-ink-soft">{error}</p>
              <Link href="/blog" className="mt-8 inline-flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.2em] text-ink">
                <span className="h-px w-6 bg-accent" />
                Блог
              </Link>
            </>
          ) : (
            <Loader label="Зареждаме статията…" className="justify-start" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-paper pt-20">
      <JsonLd
        data={[
          articleSchema(post),
          breadcrumbSchema([
            { name: "Начало", path: "/" },
            { name: "Блог", path: "/blog" },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        ]}
      />
      <article>
        <header className="px-5 pb-10 pt-12 md:px-8 md:pb-12 md:pt-16">
          <div className="mx-auto max-w-3xl">
            <Link
              href="/blog"
              className="inline-flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.18em] text-mute transition hover:text-ink"
            >
              <span className="h-px w-6 bg-accent" />
              Блог
            </Link>
            <h1 className="mt-8 font-display text-[2.45rem] leading-[1.02] tracking-tight sm:text-5xl md:text-[3.4rem]">
              {post.title}
            </h1>
            <div className="mt-8 border border-line bg-paper-2/80 px-4 py-4 sm:px-5">
              <BlogByline date={post.date} readMinutes={post.readMinutes} size="md" linked />
            </div>
          </div>
        </header>

        {post.image ? (
          <figure className="px-5 md:px-8">
            <div className="relative mx-auto aspect-[4/3] max-w-6xl overflow-hidden bg-paper-2 sm:aspect-[16/9]">
              <Image
                src={mediaSrc(post.image)}
                alt={post.imageAlt || post.title}
                fill
                priority
                className="object-cover"
                sizes="(max-width: 1152px) 100vw, 1152px"
              />
            </div>
          </figure>
        ) : null}

        <div className="mx-auto max-w-2xl px-5 py-12 md:px-8 md:py-16">
          {post.excerpt ? (
            <p className="font-display text-[1.55rem] leading-snug tracking-tight text-ink md:text-[1.85rem]">{post.excerpt}</p>
          ) : null}
          <div className={post.excerpt ? "mt-8 border-t border-line pt-8" : ""}>
            <BlogBody body={post.body} />
          </div>
        </div>

        {(previous || next) && (
          <nav aria-label="Други статии" className="border-t border-line bg-paper-2">
            <div className={`mx-auto grid max-w-6xl ${previous && next ? "sm:grid-cols-2" : ""}`}>
              {previous ? <PostStep post={previous} label="Предишна" /> : null}
              {next ? <PostStep post={next} label="Следваща" align={previous ? "end" : "start"} divided={!!previous} /> : null}
            </div>
          </nav>
        )}
      </article>
    </div>
  );
}

function PostStep({
  post,
  label,
  align = "start",
  divided = false,
}: {
  post: PublicPost;
  label: string;
  align?: "start" | "end";
  divided?: boolean;
}) {
  const end = align === "end";

  return (
    <Link
      href={`/blog/${post.slug}`}
      className={`group flex items-center gap-5 border-line px-5 py-8 transition duration-300 hover:bg-paper md:px-8 ${
        end ? "sm:flex-row-reverse sm:border-l sm:text-right" : ""
      } ${divided ? "border-t sm:border-t-0" : ""}`}
    >
      <span className="relative h-[4.5rem] w-[4.5rem] shrink-0 overflow-hidden bg-paper sm:h-20 sm:w-20">
        {post.image ? (
          <Image
            src={mediaSrc(post.image)}
            alt=""
            fill
            className="object-cover transition duration-500 motion-safe:group-hover:scale-105"
            sizes="80px"
          />
        ) : null}
      </span>
      <span className="min-w-0">
        <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-mute">{label}</span>
        <span className="mt-2 block font-display text-xl leading-snug tracking-tight text-ink transition group-hover:text-accent md:text-2xl">
          {post.title}
        </span>
      </span>
    </Link>
  );
}
