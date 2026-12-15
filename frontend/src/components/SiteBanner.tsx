"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { product } from "@/lib/content";
import { offerDeadline, useOffers } from "@/lib/offers";
import { publicPath } from "@/lib/public-path";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function Countdown({ endsAt }: { endsAt: string }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (now === null) {
    return <span className="inline-flex items-baseline gap-2 font-medium tabular-nums">00:00:00</span>;
  }

  const left = Math.max(0, new Date(endsAt).getTime() - now);
  const total = Math.floor(left / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const dayLabel = days === 1 ? "ден" : "дни";

  return (
    <span
      className="inline-flex items-baseline gap-2 font-medium tabular-nums"
      aria-label={`Остават ${days} ${dayLabel}, ${hours} часа, ${minutes} минути и ${seconds} секунди`}
    >
      {days > 0 ? <span>{days} {dayLabel}</span> : null}
      <span>{pad(hours)}:{pad(minutes)}:{pad(seconds)}</span>
    </span>
  );
}

export function SiteBanner() {
  const offers = useOffers();
  const offer = offers?.offer ?? null;
  const banner = offers?.banner && offers.banner.text.trim() !== product.priceNote ? offers.banner : null;
  const visible = offers !== null;

  useEffect(() => {
    if (!offers) return;
    document.documentElement.dataset.banner = visible ? "on" : "off";
    if (!visible) document.documentElement.style.removeProperty("--banner-offset");
    return () => {
      document.documentElement.dataset.banner = "off";
      document.documentElement.style.removeProperty("--banner-offset");
    };
  }, [offers, visible]);

  useEffect(() => {
    if (!visible) return;
    const node = document.getElementById("site-banner");
    if (!node) return;
    const apply = () => {
      document.documentElement.style.setProperty("--banner-offset", `${node.getBoundingClientRect().height}px`);
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, offer, banner]);

  if (!visible) return null;

  return (
    <div id="site-banner" className="no-print fixed inset-x-0 top-0 z-[60] bg-[#1c2830] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-2.5 text-center text-[13px] leading-snug">
        {offer ? (
          <Link href="/karti" className="inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 hover:underline">
            <span>−{offer.percent}% до {offerDeadline(offer.endsAt)}</span>
            <Countdown endsAt={offer.endsAt} />
          </Link>
        ) : null}
        {offer ? <span className="text-white/40" aria-hidden>·</span> : null}
        {banner ? (
          <Link href={banner.href || "/karti"} className="hover:underline">
            {banner.text}
          </Link>
        ) : null}
        {banner ? <span className="text-white/40" aria-hidden>·</span> : null}
        <Link href="/karti" className="inline-flex items-center gap-2 hover:underline">
          <img src={publicPath("/images/boxnow-logo.svg")} alt="" className="h-4 w-auto" />
          <span>{product.priceNote}</span>
        </Link>
      </div>
    </div>
  );
}
