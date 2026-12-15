import type { Metadata } from "next";
import { BlogIndex } from "@/components/BlogIndex";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Блог",
  description: "Статии за тревожност, самопомощ и психотерапия от Росица Неделчева.",
  path: "/blog",
});

export default function BlogPage() {
  return <BlogIndex />;
}
