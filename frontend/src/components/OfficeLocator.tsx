"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { publicPath } from "@/lib/public-path";
import { api } from "@/lib/session";

export type PickupPoint = {
  code: string;
  name: string;
  kind?: string;
  address?: string;
  city?: string;
  hours?: string;
  latitude?: number | null;
  longitude?: number | null;
};

const OfficeMap = dynamic(() => import("./OfficeMap").then((mod) => mod.OfficeMap), { ssr: false });

type LocatorCourier = "econt" | "boxnow";

const locatorCache: Partial<Record<LocatorCourier, PickupPoint[]>> = {};
const locatorTask: Partial<Record<LocatorCourier, Promise<PickupPoint[]>>> = {};

function loadLocator(courier: LocatorCourier) {
  const cached = locatorCache[courier];
  if (cached) return Promise.resolve(cached);
  const pending = locatorTask[courier];
  if (pending) return pending;
  const path = courier === "boxnow" ? "/api/courier/boxnow/locator" : "/api/courier/locator";
  const task = api<PickupPoint[]>(path)
    .then((list) => {
      locatorCache[courier] = list;
      return list;
    })
    .catch((error) => {
      delete locatorTask[courier];
      throw error;
    });
  locatorTask[courier] = task;
  return task;
}

function isLocker(office: PickupPoint) {
  if (office.kind === "aps" || office.kind === "locker") return true;
  const name = office.name.toLocaleLowerCase("bg");
  return name.includes("еконтомат") || name.includes("автомат") || name.includes("locker");
}

function matchesMode(office: PickupPoint, mode: "office" | "locker") {
  return mode === "locker" ? isLocker(office) : !isLocker(office);
}

function distanceKm(lat: number, lng: number, office: PickupPoint) {
  if (office.latitude == null || office.longitude == null) return Number.POSITIVE_INFINITY;
  const toRad = (value: number) => (value * Math.PI) / 180;
  const dLat = toRad(office.latitude - lat);
  const dLng = toRad(office.longitude - lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat)) * Math.cos(toRad(office.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

export function OfficeLocator({
  courier = "econt",
  mode,
  cityOffices,
  selectedCode,
  selectedOffice,
  error,
  onSelect,
}: {
  courier?: LocatorCourier;
  mode: "office" | "locker";
  cityOffices: PickupPoint[];
  selectedCode: string;
  selectedOffice?: PickupPoint | null;
  error?: string;
  onSelect: (office: PickupPoint) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [browsing, setBrowsing] = useState(false);
  const [hits, setHits] = useState<PickupPoint[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [attempt, setAttempt] = useState(0);
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null);
  const [geoNote, setGeoNote] = useState("");
  const [mapOpen, setMapOpen] = useState(false);
  const [mapPoints, setMapPoints] = useState<PickupPoint[]>([]);
  const [mapStatus, setMapStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    setHits([]);
    setQuery("");
    setMapPoints([]);
    setMapStatus("idle");
    setMapOpen(false);
  }, [courier]);

  useEffect(() => {
    const wanted = query.trim();
    if (wanted.length < 2) {
      setHits([]);
      setStatus("idle");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    const handle = window.setTimeout(() => {
      api<PickupPoint[]>(`${courier === "boxnow" ? "/api/courier/boxnow/offices" : "/api/courier/offices"}?q=${encodeURIComponent(wanted)}`)
        .then((list) => {
          if (cancelled) return;
          setHits(list);
          setStatus("ready");
        })
        .catch(() => {
          if (cancelled) return;
          setHits([]);
          setStatus("error");
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [query, attempt, courier]);

  const searching = query.trim().length >= 2;
  const pool = (searching ? hits : cityOffices).filter((office) => matchesMode(office, mode));
  const ranked = origin
    ? [...pool].sort((a, b) => distanceKm(origin.lat, origin.lng, a) - distanceKm(origin.lat, origin.lng, b))
    : pool;
  const selected =
    ranked.find((office) => office.code === selectedCode) ??
    cityOffices.find((office) => office.code === selectedCode) ??
    hits.find((office) => office.code === selectedCode) ??
    (selectedOffice?.code === selectedCode ? selectedOffice : null);
  const visible = ranked.filter((office) => office.code !== selectedCode).slice(0, 30);

  function openMap() {
    setMapOpen(true);
    if (mapPoints.length > 0 || mapStatus === "loading") return;
    setMapStatus("loading");
    loadLocator(courier)
      .then((list) => {
        setMapPoints(list);
        setMapStatus("ready");
      })
      .catch(() => setMapStatus("error"));
  }

  function findMe() {
    setGeoNote("");
    if (!navigator.geolocation) {
      setGeoNote("Местоположението е блокирано. Разреши го от браузъра и опитай пак.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const here = { lat: position.coords.latitude, lng: position.coords.longitude };
        setOrigin(here);
        loadLocator(courier)
          .then((list) => {
            const nearest = list
              .filter((office) => matchesMode(office, mode) && office.latitude != null && office.longitude != null)
              .sort((a, b) => distanceKm(here.lat, here.lng, a) - distanceKm(here.lat, here.lng, b))[0];
            if (!nearest) {
              setGeoNote("Няма координати, за да намерим най-близката точка.");
              return;
            }
            choose(nearest);
          })
          .catch(() => setGeoNote(courier === "boxnow" ? "BOX NOW не отговори. Опитай пак." : "Еконт не отговори. Опитай пак."));
      },
      () => setGeoNote("Местоположението е блокирано. Разреши го от браузъра и опитай пак."),
      { enableHighAccuracy: false, timeout: 8000 },
    );
  }

  function choose(office: PickupPoint) {
    onSelect(office);
    setQuery("");
    setBrowsing(false);
  }

  function startChange() {
    setBrowsing(true);
    inputRef.current?.focus();
  }

  const showList = !selected || searching || browsing;

  return (
    <div id="field-office" className="space-y-2">
      <div className="relative">
        <svg viewBox="0 0 24 24" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-mute" fill="none" aria-hidden>
          <circle cx="11" cy="11" r="6" stroke="currentColor" strokeWidth="1.6" />
          <path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <input
          ref={inputRef}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={courier === "boxnow" ? "Напиши град или автомат" : "Напиши град, офис или адрес"}
          aria-invalid={error ? true : undefined}
          className={`h-11 w-full rounded-[10px] border bg-paper pl-9 pr-3 text-base text-ink outline-none placeholder:text-mute/70 focus:border-clay ${
            error && !selectedCode ? "border-[#b42318]" : "border-line"
          }`}
        />
      </div>
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={findMe} className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.6" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          Намери ме
        </button>
        <button type="button" onClick={openMap} className="inline-flex items-center gap-1 text-[13px] font-semibold text-accent">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden>
            <path d="M9 4.5 3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5l-6-2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M9 4.5v13M15 6.5v13" stroke="currentColor" strokeWidth="1.6" />
          </svg>
          Вижте на картата
        </button>
      </div>
      {geoNote ? <p className="text-xs font-medium text-[#b42318]">{geoNote}</p> : null}
      {error && !selectedCode ? <p className="text-xs text-[#b42318]">{error}</p> : null}
      {selected ? <SelectedPoint office={selected} onChange={startChange} /> : null}
      {showList ? <div className="max-h-[280px] space-y-1.5 overflow-auto">
        {searching && status === "loading" ? <p className="text-[13px] text-ink-soft">Търсим…</p> : null}
        {status === "error" ? (
          <button type="button" className="text-[13px] font-semibold text-accent underline underline-offset-2" onClick={() => setAttempt((value) => value + 1)}>
            {courier === "boxnow" ? "BOX NOW не отговори. Опитай пак." : "Еконт не отговори. Опитай пак."}
          </button>
        ) : null}
        {!searching && cityOffices.length === 0 ? (
          <p className="text-[13px] leading-snug text-ink-soft">{courier === "boxnow" ? "Пиши град или автомат." : "Пиши град, офис или адрес."}</p>
        ) : null}
        {searching && status === "ready" && visible.length === 0 && !selected ? (
          <p className="text-[13px] text-ink-soft">Няма такава точка.</p>
        ) : null}
        {visible.map((office) => (
          <PointRow
            key={office.code}
            courier={courier}
            office={office}
            selected={false}
            distance={origin ? distanceKm(origin.lat, origin.lng, office) : null}
            onSelect={() => choose(office)}
          />
        ))}
      </div> : null}
      {mapOpen ? (
        <OfficeMap
          brand={courier}
          points={mapPoints}
          loading={mapStatus === "loading"}
          failed={mapStatus === "error"}
          selectedCode={selectedCode}
          onClose={() => setMapOpen(false)}
          onSelect={(office) => {
            choose(office);
            setMapOpen(false);
          }}
        />
      ) : null}
    </div>
  );
}

function SelectedPoint({ office, onChange }: { office: PickupPoint; onChange: () => void }) {
  const place = [office.city, office.address].filter(Boolean).join(", ");
  return (
    <div className="rounded-2xl border-2 border-clay bg-[#f3eee6] px-3.5 py-3" role="status">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-clay text-paper" aria-hidden>
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none">
            <path d="m6 12 4 4 8-8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-clay">{isLocker(office) ? "Избран автомат" : "Избран офис"}</p>
          <p className="mt-0.5 text-sm font-semibold leading-snug text-ink">{office.name}</p>
          {place ? <p className="mt-0.5 text-xs leading-snug text-ink-soft">{place}</p> : null}
          {office.hours ? <p className="mt-1 text-xs leading-snug text-mute">{office.hours}</p> : null}
        </div>
      </div>
      <button type="button" onClick={onChange} className="mt-2 text-[13px] font-semibold text-accent">
        Смени
      </button>
    </div>
  );
}

function PointRow({
  courier = "econt",
  office,
  selected,
  distance,
  onSelect,
}: {
  courier?: LocatorCourier;
  office: PickupPoint;
  selected: boolean;
  distance: number | null;
  onSelect: () => void;
}) {
  const km = distance != null && Number.isFinite(distance) ? `${new Intl.NumberFormat("bg", { maximumFractionDigits: 1 }).format(distance)} km` : null;
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`flex w-full items-start gap-2 rounded-xl border px-3 py-2 text-left ${
        selected ? "border-clay bg-[#f3eee6]" : "border-line bg-paper"
      }`}
    >
      <img
        src={publicPath(courier === "boxnow" ? "/images/boxnow-logo.svg" : "/images/econt-mark.png")}
        alt=""
        className={`mt-0.5 shrink-0 object-contain ${courier === "boxnow" ? "h-6 w-10" : "h-7 w-7"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold leading-snug">{office.name}</span>
        {office.address || office.city ? (
          <span className="mt-0.5 block text-xs leading-snug text-ink-soft">{[office.city, office.address].filter(Boolean).join(", ")}</span>
        ) : null}
      </span>
      {km ? <span className="shrink-0 text-xs text-mute">{km}</span> : null}
    </button>
  );
}
