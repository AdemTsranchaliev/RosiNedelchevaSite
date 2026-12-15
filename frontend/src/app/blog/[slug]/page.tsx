import type { Metadata } from "next";
import { BlogArticle } from "@/components/BlogArticle";
import { blogPosts } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";

type Props = {
  params: Promise<{ slug: string }>;
};

export function generateStaticParams() {
  return [...blogPosts.map((post) => ({ slug: post.slug })), { slug: "demo" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = blogPosts.find((item) => item.slug === slug);
  if (!post) {
    return pageMetadata({
      title: "Статия",
      description: "Статия от блога на Росица Неделчева.",
      path: "/blog",
    });
  }

  return pageMetadata({
    title: post.title,
    description: post.excerpt,
    path: `/blog/${post.slug}`,
    image: post.image,
    imageAlt: post.imageAlt,
    type: "article",
    publishedTime: post.date,
  });
}

export default function BlogPostPage() {
  return <BlogArticle />;
}
