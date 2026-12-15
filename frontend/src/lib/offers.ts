"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/session";

export type Offer = {
  percent: number;
  name: string;
  endsAt: string;
};

type Offers = {
  offer: Offer | null;
  banner: { text: string; href: string } | null;
};

type Payload = {
  promotion?: {
    name?: string;
    percent?: number;
    startsAt?: string;
    endsAt?: string;
    isActive?: boolean;
  } | null;
  banner?: { text?: string; href?: string; isActive?: boolean } | null;
};

let cached: Offers | null = null;
let pending: Promise<Offers> | null = null;

function readOffer(item: Payload["promotion"]): Offer | null {
  if (!item?.isActive || !item.endsAt || !item.percent || item.percent <= 0) return null;
  const start = item.startsAt ? new Date(item.startsAt).getTime() : 0;
  const end = new Date(item.endsAt).getTime();
  const now = Date.now();
  if (!Number.isFinite(end) || end <= now || start > now) return null;
  return { percent: item.percent, name: item.name || "Отстъпка", endsAt: item.endsAt };
}

function readOffers(data: Payload): Offers {
  const text = data.banner?.text?.trim() ?? "";
  return {
    offer: readOffer(data.promotion),
    banner: data.banner?.isActive && text ? { text, href: data.banner.href || "/karti" } : null,
  };
}

export function loadOffers(): Promise<Offers> {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = api<Payload>("/api/offers", {}, false)
      .then((data) => {
        cached = readOffers(data ?? {});
        return cached;
      })
      .catch(() => {
        cached = { offer: null, banner: null };
        return cached;
      });
  }
  return pending;
}

export function useOffers() {
  const [offers, setOffers] = useState<Offers | null>(null);

  useEffect(() => {
    let live = true;
    loadOffers().then((next) => {
      if (live) setOffers(next);
    });
    return () => {
      live = false;
    };
  }, []);

  return offers;
}

export function saleAmount(price: number, percent: number) {
  return Math.round(price * (100 - percent)) / 100;
}

const months = ["януари", "февруари", "март", "април", "май", "юни", "юли", "август", "септември", "октомври", "ноември", "декември"];

export function offerDeadline(endsAt: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Sofia",
  }).formatToParts(new Date(endsAt));
  const day = parts.find((part) => part.type === "day")?.value ?? "";
  const month = Number(parts.find((part) => part.type === "month")?.value ?? "1");
  return `${day} ${months[month - 1] ?? ""}`.trim();
}
