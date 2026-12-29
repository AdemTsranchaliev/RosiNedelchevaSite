"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BlogBody } from "@/components/BlogBody";
import { BlogByline, type PublicPost } from "@/components/BlogCard";
import { IconArrow } from "@/components/Icons";
import { JsonLd } from "@/components/JsonLd";
import { Loader } from "@/components/Loader";
import { product, site } from "@/lib/content";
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
      .catch(() => {
        if (active) setError("Статията не се зареди. Проверете връзката и опитайте отново.");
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
              <h1 className="font-display text-4xl font-medium tracking-tight">Не можем да покажем статията</h1>
              <p className="mt-4 text-[17px]">{error}</p>
              <Link href="/blog" className="mt-6 inline-flex h-14 items-center rounded-full bg-clay px-9 text-[15px] font-semibold text-paper transition hover:bg-ink">
                Към блога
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
    <div className="bg-paper pb-11 pt-[4.75rem] text-ink md:pb-24 md:pt-28">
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
        <header className="px-5 pt-3 md:px-8 md:pt-0">
          <div className="mx-auto max-w-3xl">
            <Link href="/blog" className="inline-flex h-11 items-center gap-2 text-[15px] font-semibold">
              <IconArrow className="h-5 w-5 rotate-180" />
              Всички статии
            </Link>
            <h1 className="mt-3 font-display text-[2.5rem] font-medium leading-[1.05] tracking-tight md:text-6xl">
              {post.title}
            </h1>
            {post.excerpt ? <p className="mt-4 text-lg leading-relaxed md:text-xl">{post.excerpt}</p> : null}
            <div className="mt-6 border-t border-ink/15 pt-5">
              <BlogByline date={post.date} readMinutes={post.readMinutes} />
            </div>
          </div>
        </header>

        {post.image ? (
          <figure className="mt-7 px-3 md:mt-10 md:px-8">
            <div className="relative mx-auto aspect-[3/2] max-w-5xl overflow-hidden rounded-3xl bg-paper-2 sm:rounded-[2rem]">
              <Image
                src={mediaSrc(post.image)}
                alt={post.imageAlt || post.title}
                fill
                priority
                className="object-cover object-[center_20%]"
                sizes="(max-width: 1024px) 100vw, 1024px"
              />
            </div>
          </figure>
        ) : null}

        <div className="px-5 py-9 md:px-8 md:py-14">
          <div className="mx-auto max-w-2xl">
            <BlogBody body={post.body} />
          </div>
        </div>

        <aside className="px-3 md:px-8">
          <div className="mx-auto flex max-w-5xl flex-col gap-5 rounded-3xl bg-card-gold px-5 py-7 sm:rounded-[2rem] sm:p-8 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="font-display text-3xl font-medium leading-tight tracking-tight">{product.title}</h2>
              <p className="mt-2 max-w-lg text-[17px] leading-relaxed">
                Комплект от 100 терапевтични карти с въпроси, насоки и техники.
              </p>
            </div>
            <Link
              href="/karti"
              className="inline-flex h-14 shrink-0 items-center justify-center rounded-full bg-clay px-9 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink"
            >
              Вижте картите
            </Link>
          </div>
        </aside>

        {(previous || next) && (
          <nav aria-label="Други статии" className="mt-3 px-3 md:mt-6 md:px-8">
            <div className={`mx-auto grid max-w-5xl gap-3 md:gap-6 ${previous && next ? "sm:grid-cols-2" : ""}`}>
              {previous ? <PostStep post={previous} label="Предишна статия" /> : null}
              {next ? <PostStep post={next} label="Следваща статия" /> : null}
            </div>
          </nav>
        )}
      </article>
    </div>
  );
}

function PostStep({ post, label }: { post: PublicPost; label: string }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="flex items-center gap-4 rounded-3xl bg-paper-2 p-4 transition duration-300 hover:bg-card-gold/60 sm:p-5"
    >
      <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-paper">
        {post.image ? <Image src={mediaSrc(post.image)} alt="" fill className="object-cover object-[center_20%]" sizes="80px" /> : null}
      </span>
      <span className="min-w-0">
        <span className="text-[15px] font-semibold">{label}</span>
        <span className="mt-1 block font-display text-xl font-medium leading-snug tracking-tight md:text-2xl">
          {post.title}
        </span>
      </span>
    </Link>
  );
}
