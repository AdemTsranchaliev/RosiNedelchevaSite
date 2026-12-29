"use client";

import { useEffect, useState } from "react";
import { BlogCard, type PublicPost } from "@/components/BlogCard";
import { JsonLd } from "@/components/JsonLd";
import { Loader } from "@/components/Loader";
import { api } from "@/lib/session";
import { blogSchema, breadcrumbSchema } from "@/lib/seo";

export function BlogIndex() {
  const [posts, setPosts] = useState<PublicPost[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api<PublicPost[]>("/api/blog")
      .then((next) => {
        if (active) setPosts(next);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <div className="bg-paper px-3 pb-11 pt-[4.75rem] text-ink md:px-8 md:pb-24 md:pt-28">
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
      <section className="mx-auto max-w-7xl">
        <header className="px-2 pt-5 sm:px-0 md:pt-0">
          <h1 className="font-display text-[2.6rem] font-medium leading-none tracking-tight md:text-6xl">
            Прозрения и грижа за себе си
          </h1>
          <p className="mt-3 max-w-2xl text-[17px] leading-relaxed">
            Кратки текстове за тревожността, самопомощта и момента, в който е добре да се потърси подкрепа.
          </p>
        </header>

        {failed ? (
          <div role="alert" className="mt-6 rounded-3xl bg-paper-2 px-5 py-8 sm:rounded-[2rem] sm:p-10 md:mt-9">
            <p className="font-display text-2xl font-medium tracking-tight">Статиите не се заредиха</p>
            <p className="mt-2 text-base leading-relaxed">Проверете връзката и опитайте отново.</p>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt((value) => value + 1);
              }}
              className="mt-5 h-12 rounded-full bg-clay px-8 text-[15px] font-semibold text-paper transition duration-300 hover:bg-ink"
            >
              Опитайте пак
            </button>
          </div>
        ) : null}
        {!posts && !failed ? <Loader label="Зареждаме статиите…" className="justify-start" /> : null}
        {posts && posts.length === 0 ? (
          <p className="mt-6 rounded-3xl bg-paper-2 px-5 py-8 text-[17px] sm:p-10 md:mt-9">
            Все още няма публикувани статии.
          </p>
        ) : null}
        {posts && posts.length > 0 ? (
          <div className="mt-6 grid gap-3 md:mt-9 md:grid-cols-2 md:gap-6">
            {posts.map((post, index) => (
              <BlogCard
                key={post.slug}
                post={post}
                featured={index === 0}
                // An even total leaves one card alone on the last row, so it takes the full width.
                wide={index === posts.length - 1 && index > 0 && posts.length % 2 === 0}
              />
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
