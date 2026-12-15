import { API_URL } from "@/lib/api";
import { demoMode } from "@/lib/demo";
import { visitIds } from "@/lib/visitor-tracking";

/**
 * Пътят на количката за админа (Колички): отворена → с продукт → поръчка → поръчано.
 * Всяка количка има анонимен ключ в браузъра; имейлът се записва чак когато човекът го въведе в поръчката.
 * Без съгласие за аналитика стигат до сървъра само данните, въведени в поръчката (за писмото за незавършена поръчка).
 */

const TOKEN_KEY = "rosi-cart-id";

export type CartEventName = "open" | "add" | "update" | "checkout" | "contact";

export type CartEventLine = { productId: number; title: string; price: number; quantity: number };

export type CartEventPayload = {
  items?: CartEventLine[];
  email?: string;
  name?: string;
  phone?: string;
  city?: string;
};

function newToken() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().replace(/-/g, "");
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

export function cartToken() {
  try {
    const existing = localStorage.getItem(TOKEN_KEY);
    if (existing && /^[A-Za-z0-9_-]{16,64}$/.test(existing)) return existing;
    const created = newToken();
    localStorage.setItem(TOKEN_KEY, created);
    return created;
  } catch {
    return null;
  }
}

export function adoptCartToken(token: string) {
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // Without storage the restored cart is tracked under a fresh key.
  }
}

/** След поръчка следващата количка е нова. */
export function rotateCartToken() {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // A blocked store keeps the old key; the server ignores events on an ordered cart.
  }
}

export function trackCart(event: CartEventName, payload: CartEventPayload = {}) {
  if (demoMode || typeof window === "undefined") return;
  const visit = visitIds();
  if (!visit && event !== "contact") return;
  const token = cartToken();
  if (!token) return;
  fetch(`${API_URL}/api/carts/track`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, event, ...visit, ...payload }),
    keepalive: true,
  }).catch(() => {
    // Statistics only; the shop works without it.
  });
}

export async function loadSavedCart(token: string) {
  if (demoMode || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return null;
  try {
    const response = await fetch(`${API_URL}/api/carts/restore/${encodeURIComponent(token)}`);
    if (!response.ok) return null;
    const body = (await response.json()) as { items?: { productId: number; title: string; quantity: number }[] };
    return body.items ?? null;
  } catch {
    return null;
  }
}
