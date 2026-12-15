"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { Header } from "./Header";

const Footer = dynamic(() => import("./Footer").then((mod) => mod.Footer));
const SiteBanner = dynamic(() => import("./SiteBanner").then((mod) => mod.SiteBanner));
const NewsletterOffer = dynamic(() => import("./NewsletterOffer").then((mod) => mod.NewsletterOffer), { ssr: false });

function isTextField(node: EventTarget | null): node is HTMLInputElement | HTMLTextAreaElement {
  if (node instanceof HTMLTextAreaElement) return !node.disabled;
  if (!(node instanceof HTMLInputElement) || node.disabled) return false;
  return ["text", "email", "tel", "password", "search", "url", "number", ""].includes(node.type);
}

function textFieldFrom(target: EventTarget | null) {
  if (!(target instanceof Element)) return null;
  if (isTextField(target)) return target;
  const label = target.closest("label");
  if (label instanceof HTMLLabelElement && isTextField(label.control)) return label.control;
  return null;
}

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const checkout = pathname.startsWith("/porachka");
  const admin = pathname.startsWith("/admin");
  const login = pathname.startsWith("/vhod");
  const listen = pathname === "/r4n" || pathname.startsWith("/r4n/");
  const focused = admin || checkout;
  const noOffer = ["/poveritelnost", "/obshti-uslovia", "/otpisvane"].some((path) => pathname.startsWith(path));

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      const field = textFieldFrom(event.target);
      if (!field || document.activeElement === field) return;

      const rect = field.getBoundingClientRect();
      const fullyVisible = rect.top >= 8 && rect.bottom <= window.innerHeight - 8;
      if (!fullyVisible) {
        const root = document.documentElement;
        root.style.scrollBehavior = "auto";
        window.setTimeout(() => root.style.removeProperty("scroll-behavior"), 0);
        return;
      }

      event.preventDefault();
      field.focus({ preventScroll: true });
    }

    document.addEventListener("pointerdown", onPointerDown, true);
    return () => document.removeEventListener("pointerdown", onPointerDown, true);
  }, []);

  return (
    <>
      {focused || listen ? null : <SiteBanner />}
      {focused ? null : <Header />}
      <main className="flex-1">{children}</main>
      {focused || login || listen ? null : <Footer />}
      {focused || login || listen || noOffer ? null : <NewsletterOffer />}
    </>
  );
}
