import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageLoader } from "@/components/Loader";
import { privateMetadata } from "@/lib/seo";

export const metadata: Metadata = privateMetadata("Админ");

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<PageLoader admin label="Зареждаме данните…" />}>
      <AdminShell />
      {children}
    </Suspense>
  );
}
