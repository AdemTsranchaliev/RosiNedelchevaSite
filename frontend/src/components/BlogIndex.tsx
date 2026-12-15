"use client";

import { useEffect, useState } from "react";
import { BlogCard, type PublicPost } from "@/components/BlogCard";
import { JsonLd } from "@/components/JsonLd";
import { Loader } from "@/components/Loader";
import { api } from "@/lib/session";
import { blogSchema, breadcrumbSchema } from "@/lib/seo";

export function BlogIndex() {
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api<PublicPost[]>("/api/blog")
      .then((next) => {
        if (active) setPosts(next);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Статиите не се заредиха.");
      });
    return () => {
      active = false;
    };
  }, []);

  const featured = posts?.[0];
  const rest = posts?.slice(1) ?? [];

  return (
    <div className="bg-paper pt-20">
      {posts ? (
        <JsonLd
          data={[
            blogSchema(posts),
            breadcrumbSchema([
              { name: "Начало", path: "/" },
              { name: "Блог", path: "/blog" },
            ]),
          ]}
        />
      ) : null}
      <section className="px-5 pb-20 pt-12 md:px-8 md:pb-28 md:pt-16">
        <div className="mx-auto max-w-6xl">
          <header className="grid items-end gap-8 border-b border-line pb-10 md:grid-cols-[minmax(0,1.4fr)_minmax(16rem,0.72fr)] md:gap-16 md:pb-12">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.24em] text-accent">Блог</p>
              <h1 className="mt-5 max-w-3xl font-display text-[2.7rem] leading-[0.98] tracking-tight sm:text-6xl lg:text-[4.15rem]">
                Прозрения и грижа
                <br />
                за себе си
              </h1>
            </div>
            <div className="md:pb-1">
              <p className="max-w-sm text-[15px] font-light leading-relaxed text-ink-soft">
                Кратки текстове за тревожността, самопомощта и момента, в който е добре да се потърси подкрепа.
              </p>
              {posts && posts.length > 0 ? (
                <p className="mt-6 flex items-baseline gap-3">
                  <span className="font-display text-4xl leading-none tracking-tight">
                    {String(posts.length).padStart(2, "0")}
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-[0.18em] text-mute">
                    {posts.length === 1 ? "статия" : "статии"}
                  </span>
                </p>
              ) : null}
            </div>
          </header>

          {error ? <p className="mt-10 text-sm text-accent">{error}</p> : null}
          {!posts && !error ? <Loader label="Зареждаме статиите…" className="justify-start" /> : null}
          {posts && posts.length === 0 ? (
            <p className="mt-12 max-w-md text-[15px] font-light leading-relaxed text-ink-soft">
              Все още няма публикувани статии.
            </p>
          ) : null}
          {featured ? (
            <div className="mt-10 md:mt-14">
              <BlogCard post={featured} featured />
            </div>
          ) : null}
          {rest.length > 0 ? (
            <div className="mt-16 md:mt-24">
              <h2 className="border-b border-line pb-4 font-display text-3xl tracking-tight md:text-[2.4rem]">Още от блога</h2>
              <div className={rest.length === 1 ? "mt-8" : "mt-10 grid gap-x-10 gap-y-14 sm:grid-cols-2"}>
                {rest.map((post, index) => {
                  const wide = rest.length === 1 || (rest.length % 2 === 1 && index === rest.length - 1);
                  return (
                    <BlogCard
                      key={post.slug}
                      post={post}
                      index={index + 2}
                      layout={wide ? "row" : "stack"}
                      wide={wide && rest.length > 1}
                    />
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
