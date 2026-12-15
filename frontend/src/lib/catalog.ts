"use client";

import { useEffect, useState } from "react";
import { product } from "@/lib/content";
import { api } from "@/lib/session";

declare global {
  interface Window {
    __CATALOG_PRICE?: number;
  }
}

type CatalogProduct = {
  id: number;
  name: string;
  price: number;
  isActive: boolean;
};

export type CatalogPrice = {
  price: number;
  productId: number;
  ready: boolean;
};

let cached: CatalogPrice | null = null;
let pending: Promise<CatalogPrice | null> | null = null;

export function loadCatalog(): Promise<CatalogPrice | null> {
  if (cached) return Promise.resolve(cached);
  if (!pending) {
    pending = api<CatalogProduct[]>("/api/products", {}, false)
      .then((list) => {
        const item = list.find((row) => row.isActive) ?? list[0];
        if (!item || !Number.isFinite(item.price)) return null;
        cached = { price: item.price, productId: item.id, ready: true };
        return cached;
      })
      .catch(() => null);
  }
  return pending;
}

function readInjectedPrice() {
  if (typeof window === "undefined") return null;
  const value = window.__CATALOG_PRICE;
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function useCatalog(): CatalogPrice {
  const [value, setValue] = useState<CatalogPrice>(() => {
    const injected = readInjectedPrice();
    return {
      price: injected ?? product.price,
      productId: 1,
      ready: injected !== null,
    };
  });

  useEffect(() => {
    let live = true;
    loadCatalog().then((item) => {
      if (live && item) setValue(item);
    });
    return () => {
      live = false;
    };
  }, []);

  return value;
}
