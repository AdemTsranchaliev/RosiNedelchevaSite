import { API_URL } from "@/lib/api";
import { readTrackingConsent } from "@/lib/consent";
import { demoMode } from "@/lib/demo";
import { readRole } from "@/lib/session";

/**
 * Собствена статистика за посещенията (админ → Посетители).
 * Работи само със съгласие за аналитични бисквитки; при оттегляне ключът се трие тук и на сървъра.
 */

const VISITOR_KEY = "rn-visitor";
const SESSION_KEY = "rn-visit";
const SESSION_IDLE_MS = 30 * 60_000;
const TOKEN = /^[A-Za-z0-9_-]{16,64}$/;

type StoredSession = { id: string; at: number };

function newToken() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID().replace(/-/g, "");
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
}

function allowed() {
  return !demoMode && typeof window !== "undefined" && Boolean(readTrackingConsent()?.analytics) && readRole() !== "Admin";
}

function visitorId() {
  try {
    const existing = localStorage.getItem(VISITOR_KEY);
    if (existing && TOKEN.test(existing)) return existing;
    const created = newToken();
    localStorage.setItem(VISITOR_KEY, created);
    return created;
  } catch {
    return null;
  }
}

function session(): { id: string; fresh: boolean } | null {
  try {
    const now = Date.now();
    const raw = sessionStorage.getItem(SESSION_KEY);
    const saved = raw ? (JSON.parse(raw) as StoredSession) : null;
    const fresh = !saved || !TOKEN.test(saved.id) || now - saved.at > SESSION_IDLE_MS;
    const id = fresh ? newToken() : saved.id;
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, at: now }));
    return { id, fresh };
  } catch {
    return null;
  }
}

/** Ключовете на посетителя за количката и поръчката, само при съгласие. */
export function visitIds() {
  if (!allowed()) return null;
  const visitor = visitorId();
  const current = session();
  if (!visitor || !current) return null;
  return { visitor, session: current.id };
}

export function trackVisit() {
  if (!allowed()) return;
  const visitor = visitorId();
  const current = session();
  if (!visitor || !current) return;
  const params = new URLSearchParams(window.location.search);
  const body = {
    visitor,
    session: current.id,
    path: window.location.pathname,
    title: document.title,
    ...(current.fresh
      ? {
          referrer: document.referrer || null,
          utmSource: params.get("utm_source"),
          utmMedium: params.get("utm_medium"),
          utmCampaign: params.get("utm_campaign"),
          fbclid: params.has("fbclid"),
          gclid: params.has("gclid"),
        }
      : {}),
  };
  fetch(`${API_URL}/api/visits`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {
    // Statistics only.
  });
}

/** При отказ от аналитика: трие ключа в браузъра и историята на сървъра. */
export function forgetVisitor() {
  if (demoMode || typeof window === "undefined") return;
  let visitor: string | null = null;
  try {
    visitor = localStorage.getItem(VISITOR_KEY);
    localStorage.removeItem(VISITOR_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    return;
  }
  if (!visitor || !TOKEN.test(visitor)) return;
  fetch(`${API_URL}/api/visits/forget`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ visitor }),
    keepalive: true,
  }).catch(() => {
    // The server copy expires after 90 days anyway.
  });
}
