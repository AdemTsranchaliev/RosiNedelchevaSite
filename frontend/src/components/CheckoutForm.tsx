"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import { formatPrice } from "@/lib/content";
import { useOffers } from "@/lib/offers";
import { publicPath } from "@/lib/public-path";
import { onConsentChange, readTrackingConsent } from "@/lib/consent";
import { demoMode } from "@/lib/demo";
import { nextOrderNumber, saveOrder, savePendingOrder, type OrderCustomer } from "@/lib/order";
import { api } from "@/lib/session";
import { adoptCartToken, cartToken, loadSavedCart, rotateCartToken, trackCart } from "@/lib/cart-tracking";
import { visitIds } from "@/lib/visitor-tracking";
import { marketingAttribution, newEventId, toTrackedItem, trackBeginCheckout } from "@/lib/tracking";
import { Monogram } from "./BrandMark";
import { cartLines, useCart } from "./CartProvider";
import { OfficeLocator, type PickupPoint } from "./OfficeLocator";

const fieldClass =
  "mt-1.5 w-full rounded-lg border bg-paper px-3 py-3 text-base text-ink outline-none transition placeholder:text-mute/70 focus:border-clay";
const DRAFT_KEY = "rosi-checkout-v1";

type Delivery = "address" | "office" | "locker";
type Payment = "card" | "cod";
type Courier = "econt" | "boxnow";

type Draft = {
  name: string;
  phone: string;
  email: string;
  city: string;
  address: string;
  note: string;
  officeCode: string;
  courier: Courier;
  delivery: Delivery;
  payment: Payment;
  promo: string;
};

type Quote = { ok: boolean; message: string; percent: number; total: number };
type ShipQuote = { amount: number; currency: string; description: string; courier: number; codFee: number };
type DeliveryCompare = {
  office: ShipQuote | null;
  address: ShipQuote | null;
  officeMessage?: string | null;
  addressMessage?: string | null;
};
type Office = PickupPoint;
type CityHit = { name: string; postCode: string; region: string };
type FieldName = "name" | "phone" | "email" | "city" | "address" | "office";

function isPickup(delivery: Delivery) {
  return delivery !== "address";
}

function courierDelivery(delivery: Delivery): "address" | "office" {
  return delivery === "address" ? "address" : "office";
}

function isLockerPoint(office: Office) {
  if (office.kind === "aps" || office.kind === "locker") return true;
  const name = office.name.toLocaleLowerCase("bg");
  return name.includes("еконтомат") || name.includes("автомат") || name.includes("locker");
}

function pointMatches(office: Office, delivery: Delivery) {
  return delivery === "locker" ? isLockerPoint(office) : !isLockerPoint(office);
}

function phoneDigits(value: string) {
  let digits = value.replace(/\D/g, "");
  if (digits.startsWith("00359")) digits = digits.slice(5);
  else if (digits.startsWith("359")) digits = digits.slice(3);
  else if (digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 9);
}

const emptyDraft: Draft = {
  name: "",
  phone: "",
  email: "",
  city: "",
  address: "",
  note: "",
  officeCode: "",
  courier: "econt",
  delivery: "address",
  payment: "card",
  promo: "",
};

export function CheckoutForm() {
  const { items, total, ready, clear, restore } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [hydrated, setHydrated] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [placed, setPlaced] = useState(false);
  const siteOffer = useOffers()?.offer ?? null;
  const [appliedCode, setAppliedCode] = useState("");
  const [discount, setDiscount] = useState(0);
  const [payable, setPayable] = useState<number | null>(null);
  const [promoNote, setPromoNote] = useState("");
  const [quoting, setQuoting] = useState(false);
  const [offices, setOffices] = useState<Office[]>([]);
  const [picked, setPicked] = useState<Office | null>(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [cityHits, setCityHits] = useState<CityHit[]>([]);
  const [cityStatus, setCityStatus] = useState<"idle" | "loading" | "ready">("idle");
  const [settledCity, setSettledCity] = useState("");
  const settledCityRef = useRef("");
  const [streetHits, setStreetHits] = useState<string[]>([]);
  const [streetStatus, setStreetStatus] = useState<"idle" | "loading" | "ready">("idle");
  const [shipping, setShipping] = useState<number | null>(null);
  const [codFee, setCodFee] = useState(0);
  const [shippingNote, setShippingNote] = useState("");
  const [shippingStatus, setShippingStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [accepted, setAccepted] = useState(false);
  const [termsError, setTermsError] = useState("");

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("payment") === "cancelled") {
      setError("Плащането е прекъснато. Нищо не е удържано — можете да опитате отново.");
      url.searchParams.delete("payment");
      const query = url.searchParams.toString();
      window.history.replaceState(null, "", `${url.pathname}${query ? `?${query}` : ""}${url.hash}`);
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    const saved = url.searchParams.get("cart");
    if (!saved) return;
    url.searchParams.delete("cart");
    const query = url.searchParams.toString();
    window.history.replaceState(null, "", `${url.pathname}${query ? `?${query}` : ""}${url.hash}`);
    let live = true;
    loadSavedCart(saved).then((lines) => {
      if (!live || !lines || lines.length === 0) return;
      // A test link from the admin shows the customer's cart without taking it over.
      if (!saved.startsWith("test-")) adoptCartToken(saved);
      restore(lines);
    });
    return () => {
      live = false;
    };
  }, [restore]);

  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (!ready || items.length === 0 || checkoutTracked.current) return;
    checkoutTracked.current = true;
    trackCart("checkout", { items: cartLines(items) });
  }, [ready, items]);

  const sentContact = useRef("");
  useEffect(() => {
    if (!hydrated || !ready || items.length === 0) return;
    const email = draft.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const contact = { email, name: draft.name.trim(), phone: draft.phone.trim(), city: draft.city.trim() };
    const key = JSON.stringify(contact);
    if (key === sentContact.current) return;
    const timer = window.setTimeout(() => {
      sentContact.current = key;
      trackCart("contact", { ...contact, items: cartLines(items) });
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [hydrated, ready, items, draft.email, draft.name, draft.phone, draft.city]);

  useEffect(() => {
    const saved = readDraft();
    const url = new URL(window.location.href);
    const linked = url.searchParams.get("code")?.trim().toUpperCase() ?? "";
    if (linked) {
      url.searchParams.delete("code");
      const query = url.searchParams.toString();
      window.history.replaceState(null, "", `${url.pathname}${query ? `?${query}` : ""}${url.hash}`);
    }
    if (saved) {
      setDraft(saved);
      setAppliedCode(saved.promo.trim());
      if (saved.note) setNoteOpen(true);
    }
    if (linked) {
      setDraft((prev) => ({ ...prev, promo: linked }));
      setAppliedCode(linked);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!siteOffer) return;
    setAppliedCode("");
    setDraft((prev) => (prev.promo ? { ...prev, promo: "" } : prev));
    setPromoNote("");
  }, [siteOffer]);

  useEffect(() => {
    if (!hydrated || !user) return;
    setDraft((prev) => ({
      ...prev,
      name: prev.name || user.name,
      email: prev.email || user.email,
    }));
  }, [hydrated, user]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft, hydrated]);

  useEffect(() => {
    if (!ready || items.length === 0) return;
    const send = () => {
      const consent = readTrackingConsent();
      if (!consent?.analytics && !consent?.marketing) return;
      trackBeginCheckout(items.map(toTrackedItem), payable ?? total);
    };
    send();
    return onConsentChange(send);
  }, [ready, items, payable, total]);

  useEffect(() => {
    if (!ready || items.length === 0) return;
    let cancelled = false;
    if (appliedCode) setQuoting(true);
    api<Quote>("/api/promo/quote", {
      method: "POST",
      body: JSON.stringify({
        subtotal: total,
        code: appliedCode,
        items: cartLines(items),
      }),
    })
      .then((quote) => {
        if (cancelled) return;
        setDiscount(quote.ok ? quote.percent : 0);
        setPayable(quote.ok ? quote.total : total);
        setPromoNote(quote.percent > 0 || appliedCode ? quote.message : "");
      })
      .catch(() => {
        if (cancelled) return;
        setPayable(total);
        if (appliedCode) setPromoNote("Кодът не можа да се провери. Опитайте отново.");
      })
      .finally(() => {
        if (!cancelled) setQuoting(false);
      });
    return () => {
      cancelled = true;
    };
  }, [ready, total, appliedCode, items]);

  useEffect(() => {
    if (draft.courier !== "boxnow" || draft.payment === "card") return;
    setDraft((prev) => (prev.payment === "card" ? prev : { ...prev, payment: "card" }));
  }, [draft.courier, draft.payment]);

  useEffect(() => {
    if (draft.courier === "boxnow" || !isPickup(draft.delivery) || draft.city.trim() !== settledCity || settledCity.length < 2) {
      setOffices([]);
      return;
    }
    const city = settledCity;

    let cancelled = false;
    const handle = window.setTimeout(() => {
      api<Office[]>(`/api/courier/offices?city=${encodeURIComponent(city)}`)
        .then((list) => {
          if (cancelled) return;
          setOffices(list);
          setDraft((prev) => {
            if (prev.officeCode) return prev;
            const fitting = list.filter((office) => pointMatches(office, prev.delivery));
            const next = fitting.length === 1 ? fitting[0].code : "";
            if (!next) return prev;
            return { ...prev, officeCode: next };
          });
        })
        .catch(() => {
          if (!cancelled) setOffices([]);
        });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [draft.courier, draft.delivery, draft.city, settledCity]);

  useEffect(() => {
    const query = draft.city.trim();
    if (query.length < 2) {
      settledCityRef.current = "";
      setSettledCity("");
      setCityHits([]);
      setCityStatus("idle");
      return;
    }
    if (query === settledCityRef.current) {
      setCityStatus("ready");
      return;
    }
    setCityStatus("loading");
    setCityHits([]);
    let cancelled = false;
    const handle = window.setTimeout(() => {
      api<CityHit[]>(`/api/courier/cities?q=${encodeURIComponent(query)}`)
        .then((list) => {
          if (cancelled) return;
          const match = list.some((city) => city.name === query) ? query : "";
          settledCityRef.current = match;
          setSettledCity(match);
          setCityHits(list);
          setCityStatus("ready");
          if (!match) setDraft((prev) => (prev.officeCode ? { ...prev, officeCode: "" } : prev));
        })
        .catch(() => {
          if (cancelled) return;
          settledCityRef.current = "";
          setSettledCity("");
          setCityHits([]);
          setCityStatus("ready");
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [draft.city]);

  useEffect(() => {
    if (draft.delivery !== "address" || draft.city.trim() !== settledCity || /\d/.test(draft.address)) {
      setStreetHits([]);
      setStreetStatus("idle");
      return;
    }
    const query = draft.address.trim();
    if (settledCity.length < 2 || query.length < 2) {
      setStreetHits([]);
      setStreetStatus("idle");
      return;
    }
    setStreetStatus("loading");
    setStreetHits([]);
    let cancelled = false;
    const handle = window.setTimeout(() => {
      api<string[]>(`/api/courier/streets?city=${encodeURIComponent(settledCity)}&q=${encodeURIComponent(query)}`)
        .then((list) => {
          if (cancelled) return;
          setStreetHits(list);
          setStreetStatus("ready");
        })
        .catch(() => {
          if (cancelled) return;
          setStreetHits([]);
          setStreetStatus("ready");
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [draft.delivery, draft.address, settledCity]);

  useEffect(() => {
    if (draft.courier === "boxnow") {
      if (!draft.officeCode) {
        setShipping(null);
        setCodFee(0);
        setShippingNote("");
        setShippingStatus("idle");
        return;
      }
      setShipping(0);
      setCodFee(0);
      setShippingNote("");
      setShippingStatus("ready");
      return;
    }

    const city = draft.city.trim();
    if (city !== settledCity || settledCity.length < 2) {
      setShipping(null);
      setCodFee(0);
      setShippingNote("");
      setShippingStatus("idle");
      return;
    }

    let cancelled = false;
    setShipping(null);
    setCodFee(0);
    setShippingStatus("loading");
    const handle = window.setTimeout(() => {
      const address = /\d/.test(draft.address) ? draft.address.trim() : "";
      api<DeliveryCompare>("/api/courier/compare", {
        method: "POST",
        body: JSON.stringify({
          city,
          deliveryType: courierDelivery(draft.delivery),
          officeCode: draft.officeCode || null,
          address,
          paymentMethod: draft.payment,
          total: payable ?? total,
        }),
      })
        .then((result) => {
          if (cancelled) return;
          const pickup = isPickup(draft.delivery);
          const side = pickup ? result.office : result.address;
          const message = pickup ? result.officeMessage : result.addressMessage;
          if (!side) {
            setShipping(null);
            setCodFee(0);
            setShippingNote(message || "Доставката не се изчисли.");
            setShippingStatus("error");
            return;
          }
          setShipping(side.amount);
          setCodFee(side.codFee);
          setShippingNote("");
          setShippingStatus("ready");
        })
        .catch((cause) => {
          if (cancelled) return;
          setShipping(null);
          setCodFee(0);
          setShippingNote(cause instanceof Error ? cause.message : "Доставката не се изчисли.");
          setShippingStatus("error");
        });
    }, 450);

    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [draft.courier, draft.city, draft.delivery, draft.officeCode, draft.address, draft.payment, payable, total, settledCity, quoteAttempt]);

  function patch(partial: Partial<Draft>) {
    setDraft((prev) => ({ ...prev, ...partial }));
  }

  function applyPromo() {
    setAppliedCode(draft.promo.trim());
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (items.length === 0 || sending) return;

    const customer: OrderCustomer = {
      name: draft.name.trim(),
      phone: phoneDigits(draft.phone) ? `+359 ${phoneDigits(draft.phone)}` : draft.phone.trim(),
      email: draft.email.trim(),
      city: draft.city.trim(),
      address: draft.address.trim(),
      note: draft.note.trim(),
    };
    const pickup = isPickup(draft.delivery);
    const listed = offices.find((item) => item.code === draft.officeCode && pointMatches(item, draft.delivery));
    const office = pickup
      ? listed ?? (picked && picked.code === draft.officeCode && pointMatches(picked, draft.delivery) ? picked : undefined)
      : undefined;
    const place = office ? [office.name, office.address].filter(Boolean).join(" · ") : customer.address;
    const boxnow = draft.courier === "boxnow";
    const shippedAs = boxnow ? "locker" : courierDelivery(draft.delivery);
    const problems = validate(customer, boxnow ? "locker" : draft.delivery, office, boxnow);
    if (!accepted) {
      setTermsError("Приемете условията, за да продължите.");
    }
    if (Object.keys(problems).length > 0 || !accepted) {
      setErrors(problems);
      setError(Object.keys(problems).length > 0 ? "Попълнете отбелязаните полета." : "Приемете условията, за да продължите.");
      const first = Object.keys(problems)[0] ?? "terms";
      document.getElementById(`field-${first}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const number = nextOrderNumber();
    const eventId = newEventId();
    const goods = payable ?? total;
    if (shipping === null) {
      setError(shippingNote || "Изберете адрес или пункт, за да изчислим доставката.");
      return;
    }
    const amount = goods + shipping;
    const visit = visitIds();
    setSending(true);
    setError("");
    setErrors({});
    try {
      const created = await api<{ checkoutUrl?: string | null; number?: string }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({
          number,
          customerName: customer.name,
          phone: customer.phone,
          email: customer.email,
          city: customer.city,
          note: customer.note,
          paymentMethod: boxnow ? "card" : draft.payment,
          courier: boxnow ? "boxnow" : "econt",
          deliveryType: shippedAs,
          officeCode: office?.code ?? null,
          officeName: office?.name ?? null,
          address: place,
          acceptedTerms: true,
          total: amount,
          promoCode: siteOffer ? null : appliedCode || null,
          items: cartLines(items),
          attribution: marketingAttribution(eventId),
          cartToken: cartToken(),
          visitorToken: visit?.visitor ?? null,
          visitSession: visit?.session ?? null,
        }),
      });
      rotateCartToken();
      if (draft.payment === "card") {
        if (!created.checkoutUrl) {
          if (!demoMode) throw new Error("Плащането с карта не се отвори.");
        } else {
          savePendingOrder({
            number: created.number || number,
            createdAt: new Date().toISOString(),
            items,
            total: amount,
            customer: { ...customer, address: place },
            payment: "card",
            courier: boxnow ? "boxnow" : "econt",
            delivery: shippedAs,
            discount,
            shipping,
            eventId,
          });
          window.location.assign(created.checkoutUrl);
          return;
        }
      }
    } catch (cause) {
      setSending(false);
      setError(cause instanceof Error ? cause.message : "Поръчката не се записа. Опитайте отново.");
      return;
    }

    setPlaced(true);
    saveOrder({
      number,
      createdAt: new Date().toISOString(),
      items,
      total: amount,
      customer: {
        ...customer,
        address: place,
      },
      payment: boxnow ? "card" : draft.payment,
      courier: boxnow ? "boxnow" : "econt",
      delivery: shippedAs,
      discount,
      shipping,
      eventId,
    });
    clear();
    router.push("/porachka/uspeh");
  }

  if (!ready || placed) {
    return (
      <div className="bg-paper">
        <CheckoutBar />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="grid min-h-svh place-items-center bg-[#efe6d8] px-6">
        <div className="w-full max-w-sm text-center">
          <Link href="/" aria-label="Росица Неделчева — начало" className="inline-flex">
            <Monogram className="h-14 w-14" />
          </Link>
          <h1 className="mt-6 font-display text-3xl tracking-tight">Количката е празна</h1>
          <p className="mt-3 text-sm font-light leading-relaxed text-ink-soft">Добавете комплекта, за да продължите.</p>
          <Link href="/karti" className="mt-6 inline-flex h-12 items-center rounded-xl bg-clay px-6 text-sm font-semibold text-paper">
            Обратно към картите
          </Link>
        </div>
      </div>
    );
  }

  const goods = cents(payable ?? total);
  const amount = cents(goods + (shipping ?? 0));
  const cityChosen = settledCity.length >= 2 && draft.city.trim() === settledCity;
  const payingByCard = draft.payment === "card";
  const actionLabel = sending
    ? payingByCard
      ? "Към плащане…"
      : "Записваме…"
    : shippingStatus === "loading"
      ? "Смятаме доставката…"
      : "Поръчай";
  const summary = (
    <OrderSummary
      discount={discount}
      subtotal={total}
      goods={goods}
      shipping={shipping}
      codFee={codFee}
      shippingStatus={shippingStatus}
      shippingPending={draft.courier === "boxnow" ? "след автомат" : "след град"}
      promo={draft.promo}
      quoting={quoting}
      promoNote={promoNote}
      hidePromo={Boolean(siteOffer)}
      onPromo={(promo) => patch({ promo })}
      onApply={applyPromo}
    />
  );

  return (
    <div className="min-h-svh bg-[#efe6d8] text-ink">
      <div className="border-b border-line lg:hidden">
        <button
          type="button"
          className="flex min-h-[52px] w-full items-center justify-between gap-3 px-4 py-3 text-left"
          aria-expanded={summaryOpen}
          onClick={() => setSummaryOpen((open) => !open)}
        >
          <span className="inline-flex items-center gap-1 text-sm font-medium text-accent">
            {summaryOpen ? "Скрий обобщението" : "Покажи обобщението"}
            <svg viewBox="0 0 24 24" className={`h-5 w-5 transition ${summaryOpen ? "rotate-180" : ""}`} fill="none" aria-hidden>
              <path d="m6 9 6 6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span className="text-base font-semibold tabular-nums">{formatPrice(amount)}</span>
        </button>
        {summaryOpen ? <div className="px-4 pb-4">{summary}</div> : null}
      </div>

      <div className="mx-auto flex max-w-[1080px] items-start lg:gap-6 lg:px-6 lg:py-7">
        <form
          id="checkout"
          onSubmit={onSubmit}
          noValidate
          className="flex flex-1 justify-center bg-paper px-4 py-6 pb-10 sm:px-6 lg:rounded-[20px] lg:border lg:border-line lg:px-8 lg:py-7"
        >
          <div className="w-full max-w-[520px]">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <Link href="/" aria-label="Росица Неделчева — начало" className="inline-flex">
                <Monogram className="h-11 w-11" />
              </Link>
              <p className="text-xs text-ink-soft">
                <Link href="/karti" className="font-medium text-accent hover:underline">
                  Количка
                </Link>
                <span aria-hidden className="px-1.5 text-mute">
                  ›
                </span>
                <span className="font-medium text-ink">Данни</span>
              </p>
            </div>

            <div className="space-y-6">
          {error ? (
            <p className="text-sm font-medium text-[#b42318]" role="alert">
              {error}
            </p>
          ) : null}

              <section>
                <h2 className="mb-3 text-[15px] font-semibold">Контактни данни</h2>
                <div className="space-y-3">
                  <Field
                    id="checkout-email"
                    label="Имейл"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="name@email.com"
                    value={draft.email}
                    error={errors.email}
                    onChange={(email) => patch({ email })}
                  />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field
                      id="checkout-name"
                      label="Име и фамилия"
                      name="name"
                      autoComplete="name"
                      value={draft.name}
                      error={errors.name}
                      onChange={(name) => patch({ name })}
                    />
                    <Field
                      id="checkout-phone"
                      label="Телефон"
                      name="phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="88 123 4567"
                      prefix="+359"
                      value={phoneDigits(draft.phone)}
                      error={errors.phone}
                      onChange={(phone) => patch({ phone: phoneDigits(phone) ? `+359 ${phoneDigits(phone)}` : "" })}
                    />
                  </div>
                </div>
              </section>

              <section>
                <h2 className="mb-3 text-[15px] font-semibold">Изберете начин за доставка</h2>
                <div className="flex gap-1.5">
                  {([
                    ["econt", "Еконт"],
                    ["boxnow", "BOX NOW"],
                  ] as const).map(([id, label]) => {
                    const selected = draft.courier === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-label={label}
                        aria-pressed={selected}
                        onClick={() => {
                          if (id === draft.courier) return;
                          setPicked(null);
                          patch(
                            id === "boxnow"
                              ? { courier: "boxnow", delivery: "locker", officeCode: "", payment: "card" }
                              : { courier: "econt", delivery: "office", officeCode: "" },
                          );
                          setErrors((prev) => ({ ...prev, office: undefined, address: undefined, city: undefined }));
                        }}
                        className={`flex min-h-16 flex-1 flex-col overflow-hidden rounded-[14px] border ${
                          selected ? "border-clay bg-[#f3eee6]" : "border-line bg-paper"
                        }`}
                      >
                        {id === "boxnow" ? (
                          <span className="bg-[#173B2C] px-1 py-1 text-center text-[10px] font-extrabold leading-none text-white">
                            Безплатна доставка
                          </span>
                        ) : null}
                        <span className="flex flex-1 items-center justify-center px-2 py-2">
                          <img
                            src={publicPath(id === "boxnow" ? "/images/boxnow-logo.svg" : "/images/econt-logo.svg")}
                            alt=""
                            className={id === "boxnow" ? "h-8 w-auto" : "h-6 w-auto"}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
                {draft.courier === "econt" ? (
                  <div className="mt-3 flex gap-1.5">
                    {([
                      ["office", "До офис"],
                      ["locker", "До автомат"],
                      ["address", "До адрес"],
                    ] as const).map(([mode, label]) => {
                      const selected = draft.delivery === mode;
                      return (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => {
                            if (mode === draft.delivery) return;
                            setPicked(null);
                            patch({ delivery: mode, officeCode: "" });
                            setErrors((prev) => ({ ...prev, office: undefined, address: undefined }));
                          }}
                          className={`min-h-10 flex-1 rounded-full border px-2 text-[13px] font-semibold ${
                            selected ? "border-clay bg-clay text-paper" : "border-line bg-paper text-ink"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
                <div className="mt-3 rounded-[14px] border border-line p-3">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <img
                        src={publicPath(draft.courier === "boxnow" ? "/images/boxnow-logo.svg" : "/images/econt-logo.svg")}
                        alt={draft.courier === "boxnow" ? "BOX NOW" : "Еконт"}
                        className={`w-auto shrink-0 ${draft.courier === "boxnow" ? "h-7" : "h-[22px]"}`}
                      />
                      <p className="text-sm font-semibold leading-tight">
                        {draft.courier === "boxnow"
                          ? "До автомат с BOX NOW"
                          : draft.delivery === "locker"
                            ? "До автомат с Еконт"
                            : draft.delivery === "office"
                              ? "До офис с Еконт"
                              : "До адрес с Еконт"}
                      </p>
                    </div>
                    <p className="shrink-0 text-[15px] font-semibold tabular-nums">
                      {draft.courier === "boxnow"
                        ? draft.officeCode
                          ? "Безплатна"
                          : "след автомат"
                        : !cityChosen
                          ? "след град"
                          : shippingStatus === "loading"
                            ? "смятаме…"
                            : shipping != null
                              ? formatPrice(shipping)
                              : "—"}
                    </p>
                  </div>
                  <div className="grid gap-3">
                    {draft.delivery === "address" ? (
                      <>
                        <ComboField
                          label="Град"
                          name="city"
                          autoComplete="address-level2"
                          placeholder="Започнете да пишете"
                          value={draft.city}
                          error={errors.city}
                          status={cityStatus}
                          loadingText="Търсим града…"
                          showEmpty={cityStatus === "ready" && draft.city.trim().length >= 2 && !cityChosen && cityHits.length === 0}
                          onChange={(city) => patch(city.trim() === settledCityRef.current ? { city } : { city, officeCode: "" })}
                          suggestions={cityChosen
                            ? []
                            : cityHits.map((city) => ({
                                key: city.name,
                                title: city.name,
                                detail: [city.region !== city.name ? city.region : "", city.postCode].filter(Boolean).join(" · "),
                              }))}
                          onPick={(city) => {
                            settledCityRef.current = city;
                            setSettledCity(city);
                            setCityStatus("ready");
                            patch({ city });
                          }}
                        />
                        <ComboField
                          label="Адрес"
                          name="address"
                          autoComplete="street-address"
                          placeholder={cityChosen ? "Улица и номер" : "Първо изберете град"}
                          value={draft.address}
                          error={errors.address}
                          disabled={!cityChosen}
                          status={streetStatus}
                          loadingText="Търсим адреса…"
                          showEmpty={streetStatus === "ready" && draft.address.trim().length >= 2 && !/\d/.test(draft.address) && streetHits.length === 0}
                          onChange={(address) => patch({ address })}
                          suggestions={streetHits
                            .filter((street) => street !== draft.address.trim())
                            .map((street) => ({ key: street, title: street }))}
                          onPick={(address) => patch({ address: `${address} ` })}
                        />
                      </>
                    ) : (
                      <OfficeLocator
                        courier={draft.courier}
                        mode={draft.delivery === "locker" ? "locker" : "office"}
                        cityOffices={draft.courier === "boxnow" ? [] : offices}
                        selectedCode={draft.officeCode}
                        selectedOffice={picked}
                        error={errors.office}
                        onSelect={(office) => {
                          const city = office.city || "";
                          settledCityRef.current = city;
                          setSettledCity(city);
                          setCityStatus("ready");
                          setPicked(office);
                          patch({
                            city,
                            officeCode: office.code,
                            delivery: draft.courier === "boxnow" || isLockerPoint(office) ? "locker" : "office",
                          });
                          setErrors((prev) => ({ ...prev, office: undefined, city: undefined }));
                        }}
                      />
                    )}
                  </div>
                </div>
                {shippingStatus === "error" && shippingNote ? (
                  <p className="mt-2 text-xs font-medium text-[#b42318]" role="alert">
                    {shippingNote}{" "}
                    <button type="button" className="font-semibold text-accent underline underline-offset-2" onClick={() => setQuoteAttempt((value) => value + 1)}>
                      Опитайте пак
                    </button>
                  </p>
                ) : null}
                <div className="mt-3">
                  <button
                    type="button"
                    className="text-[13px] font-medium text-accent underline-offset-2 hover:underline"
                    onClick={() => setNoteOpen((open) => !open)}
                  >
                    {noteOpen ? "Скрий бележката" : "Добави бележка за доставка"}
                  </button>
                  {noteOpen ? (
                    <label className="mt-3 block">
                      <span className="text-xs font-medium text-ink-soft">Бележка</span>
                      <textarea
                        name="note"
                        rows={2}
                        value={draft.note}
                        onChange={(event) => patch({ note: event.target.value })}
                        className={`${fieldClass} border-line`}
                        placeholder="По желание"
                      />
                    </label>
                  ) : null}
                </div>
              </section>

              <section>
                <h2 className="mb-3 text-[15px] font-semibold">Начин на плащане</h2>
                <div className="space-y-2">
                  <PayOption
                    selected={draft.payment === "card"}
                    title="Карта"
                    detail="През сигурно плащане"
                    icon="card"
                    onSelect={() => patch({ payment: "card" })}
                  />
                  <PayOption
                    selected={draft.payment === "cod"}
                    disabled={draft.courier === "boxnow"}
                    title="Наложен платеж"
                    detail={draft.courier === "boxnow" ? "Само с карта при BOX NOW. При Еконт може наложен платеж." : "Плащате на куриера"}
                    icon="truck"
                    onSelect={() => patch({ payment: "cod" })}
                  />
                </div>
              </section>

              <section>
                <div id="field-terms" className="mb-4 flex items-start gap-2.5">
                  <input
                    id="checkout-terms"
                    type="checkbox"
                    checked={accepted}
                    aria-invalid={termsError ? true : undefined}
                    aria-describedby={termsError ? "terms-error" : undefined}
                    onChange={(event) => {
                      setAccepted(event.target.checked);
                      if (event.target.checked) setTermsError("");
                    }}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-line accent-clay"
                  />
                  <label htmlFor="checkout-terms" className={`text-[13px] leading-snug ${termsError ? "text-[#b42318]" : "text-ink"}`}>
                    Приемам{" "}
                    <Link href="/obshti-uslovia" target="_blank" className="font-semibold text-accent underline-offset-2 hover:underline">
                      общите условия
                    </Link>
                    ,{" "}
                    <Link href="/poveritelnost" target="_blank" className="font-semibold text-accent underline-offset-2 hover:underline">
                      политиката за поверителност
                    </Link>{" "}
                    и{" "}
                    <Link href="/dostavka" target="_blank" className="font-semibold text-accent underline-offset-2 hover:underline">
                      условията за доставка и връщане
                    </Link>
                    .
                  </label>
                </div>
                {termsError ? (
                  <p id="terms-error" className="mb-3 text-xs font-semibold text-[#b42318]" role="alert">
                    {termsError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={sending || shippingStatus === "loading"}
                  aria-busy={sending || shippingStatus === "loading" || undefined}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-clay text-[15px] font-semibold text-paper transition hover:bg-ink disabled:opacity-60"
                >
                  {sending || shippingStatus === "loading" ? <SpinnerIcon /> : null}
                  {actionLabel}
                </button>
                {payingByCard ? (
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-mute">
                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden>
                      <rect x="5" y="11" width="14" height="9" rx="2" stroke="currentColor" strokeWidth="1.6" />
                      <path d="M8 11V8a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                    Всички плащания са защитени и криптирани
                  </p>
                ) : (
                  <p className="mt-3 text-center text-[11px] text-mute">Плащате на куриера. В сумата влизат доставката и таксата за наложен платеж.</p>
                )}
                <p className="mt-4 text-center">
                  <Link href="/karti" className="text-[13px] font-medium text-accent hover:underline">
                    ‹ Обратно към картите
                  </Link>
                </p>
              </section>
            </div>
          </div>
        </form>

        <aside className="sticky top-7 hidden w-[340px] shrink-0 rounded-[20px] border border-line bg-paper px-5 py-5 lg:block xl:w-[380px]">
          {summary}
        </aside>
      </div>
    </div>
  );
}

export function CheckoutBar({ href = "/karti", label = "Назад" }: { href?: string; label?: string }) {
  return (
    <header className="border-b border-line bg-paper">
      <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-10 lg:px-14">
        <Link href={href} className="inline-flex shrink-0 items-center gap-1.5 text-[12px] uppercase tracking-[0.14em] text-ink">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
            <path d="M15 6 9 12l6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {label}
        </Link>
        <Link href="/" aria-label="Росица Неделчева — начало" className="min-w-0 truncate text-right font-display text-[12px] uppercase tracking-[0.12em] text-ink sm:text-[13px] sm:tracking-[0.16em]">
          Росица Неделчева
        </Link>
      </div>
    </header>
  );
}

function Totals({
  discount,
  subtotal,
  goods,
  shipping,
  codFee,
  shippingStatus,
  shippingPending = "след град",
}: {
  discount: number;
  subtotal: number;
  goods: number;
  shipping: number | null;
  codFee: number;
  shippingStatus: "idle" | "loading" | "ready" | "error";
  shippingPending?: string;
}) {
  const pending = shippingStatus === "loading" ? "смятаме…" : shippingPending;
  const shippingTotal = shipping === null ? null : cents(shipping);
  const fee = shippingTotal === null ? 0 : Math.min(cents(codFee), shippingTotal);
  return (
    <div className="mt-6 space-y-2 border-t border-ink/10 pt-4 text-sm">
      <div className="flex items-baseline justify-between text-ink-soft">
        <span>Междинна сума</span>
        <span className="tabular-nums">{formatPrice(subtotal)}</span>
      </div>
      {discount > 0 ? (
        <div className="flex items-baseline justify-between text-ink-soft">
          <span>Отстъпка −{discount}%</span>
          <span className="tabular-nums">−{formatPrice(cents(subtotal - goods))}</span>
        </div>
      ) : null}
      <div className="flex items-baseline justify-between text-ink-soft">
        <span>Доставка</span>
        <span className="tabular-nums">{shippingStatus === "loading" || shippingTotal === null ? pending : shippingTotal === 0 ? "Безплатна" : formatPrice(shippingTotal)}</span>
      </div>
      {fee > 0 && shippingTotal !== null ? (
        <div className="flex items-baseline justify-between text-mute">
          <span>вкл. такса наложен платеж</span>
          <span className="tabular-nums">{formatPrice(fee)}</span>
        </div>
      ) : null}
      <div className="flex items-baseline justify-between border-t border-ink/10 pt-3">
        <span className="text-[15px] font-semibold">Общо</span>
        <span className="text-[17px] font-semibold tabular-nums">{formatPrice(cents(goods + (shippingTotal ?? 0)))}</span>
      </div>
    </div>
  );
}

function cents(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function PromoField({
  value,
  quoting,
  note,
  onChange,
  onApply,
}: {
  value: string;
  quoting: boolean;
  note: string;
  onChange: (value: string) => void;
  onApply: () => void;
}) {
  return (
    <div>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onApply();
            }
          }}
          placeholder="Промокод"
          aria-label="Промокод"
          spellCheck={false}
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 text-sm uppercase outline-none focus:border-clay"
        />
        <button
          type="button"
          onClick={onApply}
          disabled={quoting}
          className="h-10 shrink-0 rounded-[10px] border border-line bg-paper px-4 text-sm font-semibold text-ink disabled:opacity-60"
        >
          {quoting ? "…" : "Приложи"}
        </button>
      </div>
      {note ? (
        <p className="mt-2 text-sm text-ink-soft" aria-live="polite">
          {note}
        </p>
      ) : null}
    </div>
  );
}

function OrderSummary({
  discount,
  subtotal,
  goods,
  shipping,
  codFee,
  shippingStatus,
  shippingPending,
  promo,
  quoting,
  promoNote,
  hidePromo = false,
  onPromo,
  onApply,
}: {
  discount: number;
  subtotal: number;
  goods: number;
  shipping: number | null;
  codFee: number;
  shippingStatus: "idle" | "loading" | "ready" | "error";
  shippingPending?: string;
  promo: string;
  quoting: boolean;
  promoNote: string;
  hidePromo?: boolean;
  onPromo: (value: string) => void;
  onApply: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-base font-semibold">Вашата поръчка</p>
      <SummaryItems />
      {hidePromo ? null : <PromoField value={promo} quoting={quoting} note={promoNote} onChange={onPromo} onApply={onApply} />}
      <Totals discount={discount} subtotal={subtotal} goods={goods} shipping={shipping} codFee={codFee} shippingStatus={shippingStatus} shippingPending={shippingPending} />
    </div>
  );
}

function SummaryItems() {
  const { items } = useCart();
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-3">
          <div className="relative h-[52px] w-[52px] shrink-0">
            <div className="h-full w-full overflow-hidden rounded-md border border-line bg-paper">
              <Image src={item.image} alt="" fill className="object-contain p-1" sizes="52px" />
            </div>
            <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-ink/85 px-1 text-[11px] font-semibold text-paper">
              {item.quantity}
            </span>
          </div>
          <div className="min-w-0 flex-1 pr-1">
            <p className="text-[13px] font-medium leading-snug">{item.title}</p>
          </div>
          <p className="shrink-0 text-[13px] font-semibold tabular-nums">{formatPrice(item.price * item.quantity)}</p>
        </li>
      ))}
    </ul>
  );
}

function SpinnerIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 animate-spin" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.4" opacity="0.25" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

function FieldSpinner({ label }: { label: string }) {
  return (
    <span className="pointer-events-none absolute bottom-4 right-3 text-mute" role="status">
      <SpinnerIcon />
      <span className="sr-only">{label}</span>
    </span>
  );
}

function ComboField({
  label,
  name,
  autoComplete,
  placeholder,
  value,
  error,
  disabled = false,
  status = "idle",
  loadingText = "Търсим…",
  showEmpty = false,
  suggestions,
  onChange,
  onPick,
}: {
  label: string;
  name: FieldName;
  autoComplete?: string;
  placeholder?: string;
  value: string;
  error?: string;
  disabled?: boolean;
  status?: "idle" | "loading" | "ready";
  loadingText?: string;
  showEmpty?: boolean;
  suggestions: { key: string; title: string; detail?: string }[];
  onChange: (value: string) => void;
  onPick: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const blurTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const loading = status === "loading";
  const hasMenu = loading || suggestions.length > 0 || showEmpty;
  function showMenu() {
    if (blurTimer.current) window.clearTimeout(blurTimer.current);
    setOpen(true);
  }
  useEffect(() => {
    if (document.activeElement === inputRef.current && hasMenu) setOpen(true);
  }, [hasMenu, suggestions, value]);
  return (
    <div className="relative" id={`field-${name}`}>
      <span className="text-xs font-medium text-ink-soft">{label}</span>
      <div className="relative">
        <input
          ref={inputRef}
          name={name}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-busy={loading || undefined}
          aria-expanded={open && hasMenu}
          onPointerDown={showMenu}
          onFocus={showMenu}
          onBlur={() => {
            blurTimer.current = window.setTimeout(() => {
              if (document.activeElement === inputRef.current) return;
              setOpen(false);
            }, 120);
          }}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldClass} ${error ? "border-accent" : "border-line"} disabled:cursor-not-allowed disabled:opacity-60 ${loading ? "pr-10" : ""}`}
        />
        {loading ? <FieldSpinner label={loadingText} /> : null}
        {open && loading ? (
          <p className="absolute left-0 right-0 top-full z-[45] mt-1 flex items-center gap-2 rounded-xl border border-line bg-paper px-3 py-3 text-sm text-ink-soft shadow-[0_18px_40px_-24px_rgba(78,69,62,0.55)]" role="status">
            <SpinnerIcon />
            {loadingText}
          </p>
        ) : null}
        {open && !loading && suggestions.length > 0 ? (
          <ul className="absolute left-0 right-0 top-full z-[45] mt-1 max-h-[min(15rem,40svh)] overflow-auto rounded-xl border border-line bg-paper py-1 shadow-[0_18px_40px_-24px_rgba(78,69,62,0.55)]">
            {suggestions.map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left hover:bg-paper-2"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onPick(item.key);
                    setOpen(false);
                  }}
                >
                  <span className="block text-sm text-ink">{item.title}</span>
                  {item.detail ? <span className="mt-0.5 block text-[12px] font-light text-ink-soft">{item.detail}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {open && !loading && showEmpty ? (
          <p className="absolute left-0 right-0 top-full z-[45] mt-1 rounded-xl border border-line bg-paper px-3 py-3 text-sm text-ink-soft shadow-[0_18px_40px_-24px_rgba(78,69,62,0.55)]">
            Няма съвпадение.
          </p>
        ) : null}
      </div>
      {error ? <span className="mt-1 block text-[12px] text-ink">{error}</span> : null}
      {loading && !open ? (
        <p className="mt-1 text-[12px] text-ink-soft" role="status">
          {loadingText}
        </p>
      ) : null}
      {disabled ? <span className="mt-1 block text-[12px] font-light text-ink-soft">Първо изберете град от списъка.</span> : null}
    </div>
  );
}

function PayOption({
  selected,
  disabled = false,
  title,
  detail,
  icon,
  onSelect,
}: {
  selected: boolean;
  disabled?: boolean;
  title: string;
  detail: string;
  icon: "card" | "truck";
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (!disabled) onSelect();
      }}
      className={`flex min-h-12 w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left disabled:cursor-not-allowed disabled:opacity-60 ${
        selected ? "border-clay bg-[#f3eee6]" : "border-line bg-paper"
      }`}
    >
      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 ${selected ? "border-clay" : "border-ink/25"}`}>
        <span className={`h-1.5 w-1.5 rounded-full bg-clay ${selected ? "opacity-100" : "opacity-0"}`} />
      </span>
      {icon === "card" ? (
        <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] shrink-0 ${selected ? "text-clay" : "text-mute"}`} fill="none" aria-hidden>
          <rect x="3" y="6" width="18" height="12" rx="2" stroke="currentColor" strokeWidth="1.6" />
          <path d="M3 10h18" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className={`h-[18px] w-[18px] shrink-0 ${selected ? "text-clay" : "text-mute"}`} fill="none" aria-hidden>
          <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="7" cy="17.5" r="1.5" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="17" cy="17.5" r="1.5" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      )}
      <span className="min-w-0">
        <span className="block text-sm font-semibold leading-tight">{title}</span>
        <span className="mt-0.5 block text-xs leading-tight text-ink-soft">{detail}</span>
      </span>
    </button>
  );
}

function Field({
  id,
  label,
  name,
  type = "text",
  inputMode,
  autoComplete,
  placeholder,
  prefix,
  className = "",
  value,
  error,
  onChange,
}: {
  id?: string;
  label: string;
  name: FieldName;
  type?: string;
  inputMode?: "tel" | "email" | "text";
  autoComplete?: string;
  placeholder?: string;
  prefix?: string;
  className?: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className={`block ${className}`} id={`field-${name}`}>
      <span className="text-xs font-medium text-ink-soft">{label}</span>
      <span className="relative mt-1.5 block">
        {prefix ? <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base font-semibold text-ink">{prefix}</span> : null}
        <input
          id={id}
          type={type}
          name={name}
          inputMode={inputMode}
          autoComplete={autoComplete}
          placeholder={placeholder}
          value={value}
          spellCheck={type === "email" ? false : undefined}
          autoCapitalize={type === "email" ? "none" : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${name}-error` : undefined}
          onChange={(event) => onChange(event.target.value)}
          className={`${fieldClass} mt-0 ${prefix ? "pl-16" : ""} ${error ? "border-[#b42318]" : "border-line"}`}
        />
      </span>
      {error ? (
        <span id={`${name}-error`} className="mt-1 block text-xs text-[#b42318]">
          {error}
        </span>
      ) : null}
    </label>
  );
}

function validate(customer: OrderCustomer, delivery: Delivery, office: Office | undefined, boxnow = false) {
  const problems: Partial<Record<FieldName, string>> = {};
  if (!customer.name) problems.name = "Напишете име и фамилия.";
  const digits = phoneDigits(customer.phone);
  if (digits.length < 8 || digits.length > 9) problems.phone = "Въведете валиден номер след +359.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) problems.email = "Въведете валиден имейл.";
  if (delivery === "address" && !customer.city) problems.city = "Напишете град.";
  if (delivery === "address" && !customer.address) problems.address = "Напишете адрес.";
  if (delivery === "locker" && !office) problems.office = boxnow ? "Изберете автомат на BOX NOW." : "Изберете еконтомат.";
  if (delivery === "office" && !office) problems.office = "Изберете офис.";
  return problems;
}

function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Draft>;
    return {
      name: text(parsed.name),
      phone: text(parsed.phone),
      email: text(parsed.email),
      city: text(parsed.city),
      address: text(parsed.address),
      note: text(parsed.note),
      officeCode: text(parsed.officeCode),
      courier: parsed.courier === "boxnow" ? "boxnow" : "econt",
      delivery: parsed.courier === "boxnow" ? "locker" : parsed.delivery === "locker" ? "locker" : parsed.delivery === "office" ? "office" : "address",
      payment: parsed.courier === "boxnow" || parsed.payment !== "cod" ? "card" : "cod",
      promo: text(parsed.promo).toUpperCase(),
    };
  } catch {
    return null;
  }
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}
