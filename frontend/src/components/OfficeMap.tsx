"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { publicPath } from "@/lib/public-path";
import type { PickupPoint } from "./OfficeLocator";

type GeoPoint = { type: string; coordinates: [number, number] };
type MapFeature = { geometry: GeoPoint; layer?: { id: string }; properties?: Record<string, unknown> };
type GeoSource = { setData(data: unknown): void; getClusterExpansionZoom(id: number): Promise<number> };
type MapHandle = {
  addControl(control: unknown, position: string): void;
  addImage(id: string, data: ImageData, options: { pixelRatio: number }): void;
  addSource(id: string, source: Record<string, unknown>): void;
  addLayer(layer: Record<string, unknown>): void;
  getLayer(id: string): unknown;
  getSource(id: string): unknown;
  getCanvas(): HTMLCanvasElement;
  on(event: string, listener: (event: { point: { x: number; y: number } }) => void): void;
  resize(): void;
  remove(): void;
  jumpTo(camera: { center: [number, number]; zoom: number }): void;
  fitBounds(bounds: unknown, options: Record<string, unknown>): void;
  easeTo(camera: { center: [number, number]; zoom: number; duration: number }): void;
  queryRenderedFeatures(point: { x: number; y: number }, options: { layers: string[] }): MapFeature[];
};
type Bounds = { extend(coord: [number, number]): Bounds };
type PopupHandle = { setLngLat(coord: [number, number]): PopupHandle; setDOMContent(node: HTMLElement): PopupHandle; addTo(map: MapHandle): void; remove(): void };
type MapLibreApi = {
  Map: new (options: Record<string, unknown>) => MapHandle;
  NavigationControl: new (options: { showCompass: boolean }) => unknown;
  Popup: new (options: Record<string, unknown>) => PopupHandle;
  LngLatBounds: new (a: [number, number], b: [number, number]) => Bounds;
};

const MAP_URL = "https://cdn.jsdelivr.net/npm/maplibre-gl@6.16.0/dist/maplibre-gl.mjs";
const MAP_CSS = "https://cdn.jsdelivr.net/npm/maplibre-gl@6.16.0/dist/maplibre-gl.css";

let mapLibreTask: Promise<MapLibreApi> | null = null;

function loadMapLibre() {
  const ready = (window as unknown as { maplibregl?: MapLibreApi }).maplibregl;
  if (ready) return Promise.resolve(ready);
  if (mapLibreTask) return mapLibreTask;
  mapLibreTask = new Promise((resolve, reject) => {
    if (!document.querySelector("link[data-maplibre]")) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = MAP_CSS;
      link.dataset.maplibre = "1";
      document.head.append(link);
    }
    const script = document.createElement("script");
    script.type = "module";
    script.textContent = `import * as maplibregl from ${JSON.stringify(MAP_URL)}; window.maplibregl = maplibregl; window.dispatchEvent(new Event("maplibre-ready"));`;
    window.addEventListener("maplibre-ready", () => resolve((window as unknown as { maplibregl: MapLibreApi }).maplibregl), { once: true });
    script.onerror = () => reject(new Error("Картата не се зареди."));
    document.head.append(script);
  });
  return mapLibreTask;
}

function isLocker(office: PickupPoint) {
  if (office.kind === "aps" || office.kind === "locker") return true;
  const name = office.name.toLocaleLowerCase("bg");
  return name.includes("еконтомат") || name.includes("автомат") || name.includes("locker");
}

function isSource(source: unknown): source is GeoSource {
  return !!source && typeof (source as GeoSource).setData === "function";
}

const markImage = typeof window === "undefined" ? null : new Image();
if (markImage) markImage.src = publicPath("/images/econt-mark.png");

function whenMarkReady() {
  if (!markImage) return Promise.resolve(null);
  if (markImage.complete && markImage.naturalWidth > 0) return Promise.resolve(markImage);
  return new Promise<HTMLImageElement>((resolve) => {
    markImage.addEventListener("load", () => resolve(markImage), { once: true });
  });
}

function pinImage(mark: CanvasImageSource | null, kind: "office" | "locker", selected: boolean, letter = "") {
  const ratio = 2;
  const width = 40;
  const height = 50;
  const canvas = document.createElement("canvas");
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const ctx = canvas.getContext("2d");
  if (!ctx) return new ImageData(1, 1);
  ctx.scale(ratio, ratio);
  const ring = letter ? (selected ? "#173B2C" : "#44D62C") : selected ? "#5e5148" : kind === "locker" ? "#E39F76" : "#234182";
  ctx.beginPath();
  ctx.moveTo(14, 30);
  ctx.lineTo(20, 48);
  ctx.lineTo(26, 30);
  ctx.closePath();
  ctx.fillStyle = ring;
  ctx.fill();
  ctx.save();
  ctx.shadowColor = "rgba(28, 35, 30, 0.28)";
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  ctx.beginPath();
  ctx.arc(20, 18, 16, 0, Math.PI * 2);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(20, 18, 15, 0, Math.PI * 2);
  ctx.strokeStyle = ring;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(20, 18, 12, 0, Math.PI * 2);
  ctx.clip();
  if (letter) {
    ctx.fillStyle = "#173B2C";
    ctx.font = "700 15px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(letter, 20, 19);
  } else if (mark) {
    ctx.drawImage(mark, 8, 6, 24, 24);
  }
  ctx.restore();
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function officeCollection(points: PickupPoint[], selectedCode: string) {
  return {
    type: "FeatureCollection" as const,
    features: points.flatMap((office) => {
      if (office.latitude == null || office.longitude == null) return [];
      return [
        {
          type: "Feature" as const,
          geometry: { type: "Point" as const, coordinates: [office.longitude, office.latitude] as [number, number] },
          properties: {
            code: office.code,
            name: office.name,
            address: office.address ?? "",
            selected: office.code === selectedCode ? 1 : 0,
            kind: isLocker(office) ? "locker" : "office",
          },
        },
      ];
    }),
  };
}

function placeMap(map: MapHandle, Bounds: MapLibreApi["LngLatBounds"], points: PickupPoint[]) {
  const canvas = map.getCanvas();
  if (canvas.clientWidth < 40 || canvas.clientHeight < 40) return false;
  const coords = points.flatMap((office) =>
    office.longitude == null || office.latitude == null ? [] : [[office.longitude, office.latitude] as [number, number]],
  );
  if (coords.length === 0) {
    map.jumpTo({ center: [25.4, 42.7], zoom: 6.3 });
    return false;
  }
  const bounds = coords.reduce((box, coord) => box.extend(coord), new Bounds(coords[0], coords[0]));
  const side = Math.max(20, Math.round(Math.min(40, canvas.clientWidth * 0.04)));
  map.fitBounds(bounds, {
    padding: { top: 92, right: side, bottom: side + 28, left: side },
    maxZoom: coords.length === 1 ? 14 : 12,
    duration: 0,
  });
  return true;
}

const pinLayout = {
  "icon-image": [
    "case",
    ["all", ["==", ["get", "selected"], 1], ["==", ["get", "kind"], "locker"]],
    "mark-locker-on",
    ["==", ["get", "selected"], 1],
    "mark-office-on",
    ["==", ["get", "kind"], "locker"],
    "mark-locker",
    "mark-office",
  ],
  "icon-size": 0.92,
  "icon-anchor": "bottom",
  "icon-allow-overlap": true,
  "icon-ignore-placement": true,
};

export function OfficeMap({
  brand = "econt",
  points,
  loading,
  failed,
  selectedCode,
  onClose,
  onSelect,
}: {
  brand?: "econt" | "boxnow";
  points: PickupPoint[];
  loading: boolean;
  failed: boolean;
  selectedCode: string;
  onClose: () => void;
  onSelect: (office: PickupPoint) => void;
}) {
  const [mapNode, setMapNode] = useState<HTMLDivElement | null>(null);
  const [mapError, setMapError] = useState("");
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const pointsRef = useRef(points);
  pointsRef.current = points;
  const selectedRef = useRef(selectedCode);
  selectedRef.current = selectedCode;
  const movedRef = useRef(false);
  const fittedRef = useRef(false);
  const readyRef = useRef(false);
  const mapRef = useRef<MapHandle | null>(null);
  const boundsRef = useRef<MapLibreApi["LngLatBounds"] | null>(null);
  const located = points.filter((office) => office.latitude != null && office.longitude != null);
  const officeCount = located.filter((office) => !isLocker(office)).length;
  const lockerCount = located.length - officeCount;

  useEffect(() => {
    if (!mapNode) return;
    const observer = new ResizeObserver(() => mapRef.current?.resize());
    observer.observe(mapNode);
    return () => observer.disconnect();
  }, [mapNode]);

  useEffect(() => {
    if (!mapNode) return;
    let removed = false;
    movedRef.current = false;
    fittedRef.current = false;
    readyRef.current = false;
    const holder = document.createElement("div");
    holder.style.width = "100%";
    holder.style.height = "100%";
    mapNode.replaceChildren(holder);
    let map: MapHandle | null = null;
    let popup: PopupHandle | null = null;

    void loadMapLibre()
      .then(async (ml) => {
        if (removed) return;
        boundsRef.current = ml.LngLatBounds;
        map = new ml.Map({
          container: holder,
          style: "https://tiles.openfreemap.org/styles/positron",
          center: [25.4, 42.7],
          zoom: 6.3,
          minZoom: 4.5,
          maxZoom: 17,
          attributionControl: { compact: true },
        });
        mapRef.current = map;
        map.addControl(new ml.NavigationControl({ showCompass: false }), "top-right");
        popup = new ml.Popup({ closeButton: false, closeOnClick: false, offset: 14, maxWidth: "240px" });
        let hovered = "";
        const active = map;
        const tip = popup;
        const writePoints = () => {
          const others = pointsRef.current.filter((office) => office.code !== selectedRef.current);
          const chosen = pointsRef.current.filter((office) => office.code === selectedRef.current);
          const offices = active.getSource("offices");
          const selected = active.getSource("selected");
          if (isSource(offices)) offices.setData(officeCollection(others, ""));
          if (isSource(selected)) selected.setData(officeCollection(chosen, selectedRef.current));
        };
        active.on("dragstart", () => {
          movedRef.current = true;
        });
        active.on("load", () => {
          const ready = brand === "boxnow" ? Promise.resolve(null) : whenMarkReady();
          void ready.then((mark) => {
            if (removed || (brand !== "boxnow" && !mark) || active.getLayer("clusters")) return;
            const letter = brand === "boxnow" ? "B" : "";
            active.addImage("mark-office", pinImage(mark, "office", false, letter), { pixelRatio: 2 });
            active.addImage("mark-office-on", pinImage(mark, "office", true, letter), { pixelRatio: 2 });
            active.addImage("mark-locker", pinImage(mark, "locker", false, letter), { pixelRatio: 2 });
            active.addImage("mark-locker-on", pinImage(mark, "locker", true, letter), { pixelRatio: 2 });
            active.addSource("offices", { type: "geojson", data: officeCollection([], ""), cluster: true, clusterRadius: 48, clusterMaxZoom: 13 });
            active.addSource("selected", { type: "geojson", data: officeCollection([], "") });
            active.addLayer({
              id: "clusters",
              type: "circle",
              source: "offices",
              filter: ["has", "point_count"],
              paint: {
                "circle-color": "#234182",
                "circle-radius": ["step", ["get", "point_count"], 16, 15, 20, 40, 25],
                "circle-stroke-width": 3,
                "circle-stroke-color": "#ffffff",
              },
            });
            active.addLayer({
              id: "cluster-count",
              type: "symbol",
              source: "offices",
              filter: ["has", "point_count"],
              layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 13 },
              paint: { "text-color": "#ffffff" },
            });
            active.addLayer({ id: "pins", type: "symbol", source: "offices", filter: ["!", ["has", "point_count"]], layout: pinLayout });
            active.addLayer({ id: "selected", type: "symbol", source: "selected", layout: pinLayout });
            active.on("click", (event) => {
              const hit = active.queryRenderedFeatures(event.point, { layers: ["clusters", "pins", "selected"] })[0];
              if (!hit || hit.geometry.type !== "Point") return;
              if (hit.layer?.id === "clusters") {
                const source = active.getSource("offices");
                const clusterId = Number(hit.properties?.cluster_id);
                if (!isSource(source) || !Number.isFinite(clusterId)) return;
                const [lng, lat] = hit.geometry.coordinates;
                void source.getClusterExpansionZoom(clusterId).then((zoom) => {
                  if (removed) return;
                  active.easeTo({ center: [lng, lat], zoom, duration: 400 });
                });
                return;
              }
              const office = pointsRef.current.find((item) => item.code === String(hit.properties?.code ?? ""));
              if (office) onSelectRef.current(office);
            });
            active.on("mouseout", () => {
              hovered = "";
              active.getCanvas().style.cursor = "";
              tip.remove();
            });
            active.on("mousemove", (event) => {
              const hits = active.queryRenderedFeatures(event.point, { layers: ["clusters", "pins", "selected"] });
              active.getCanvas().style.cursor = hits.length > 0 ? "pointer" : "";
              const feature = hits.find((item) => item.layer?.id !== "clusters" && item.geometry.type === "Point");
              const code = String(feature?.properties?.code ?? "");
              if (!feature || feature.geometry.type !== "Point" || code === hovered) {
                if (!feature) {
                  hovered = "";
                  tip.remove();
                }
                return;
              }
              hovered = code;
              const [lng, lat] = feature.geometry.coordinates;
              const root = document.createElement("div");
              const title = document.createElement("div");
              title.textContent = String(feature.properties?.name ?? "");
              title.style.cssText = "font: 700 13px/1.35 sans-serif; color: #4e453e;";
              root.append(title);
              const address = String(feature.properties?.address ?? "");
              if (address) {
                const line = document.createElement("div");
                line.textContent = address;
                line.style.cssText = "margin-top: 2px; font: 400 12px/1.35 sans-serif; color: #6d6258;";
                root.append(line);
              }
              tip.setLngLat([lng, lat]).setDOMContent(root).addTo(active);
            });
            writePoints();
            readyRef.current = true;
            active.resize();
            const Bounds = boundsRef.current;
            if (Bounds && !movedRef.current && placeMap(active, Bounds, pointsRef.current)) fittedRef.current = true;
          });
        });
      })
      .catch(() => {
        if (!removed) setMapError("Картата не се зареди.");
      });

    return () => {
      removed = true;
      readyRef.current = false;
      popup?.remove();
      map?.remove();
      holder.remove();
      mapRef.current = null;
    };
  }, [mapNode, brand]);

  useEffect(() => {
    const map = mapRef.current;
    const Bounds = boundsRef.current;
    if (!map || !Bounds || !readyRef.current) return;
    const others = points.filter((office) => office.code !== selectedCode);
    const chosen = points.filter((office) => office.code === selectedCode);
    const offices = map.getSource("offices");
    const selected = map.getSource("selected");
    if (isSource(offices)) offices.setData(officeCollection(others, ""));
    if (isSource(selected)) selected.setData(officeCollection(chosen, selectedCode));
    if (!movedRef.current && !fittedRef.current && placeMap(map, Bounds, points)) fittedRef.current = true;
  }, [points, selectedCode]);

  return createPortal(
    <div className="fixed inset-0 z-[80] flex items-stretch justify-center bg-ink/40 p-0 sm:items-center sm:p-4">
      <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-[#e7eef2] sm:h-[min(860px,92dvh)] sm:max-w-5xl sm:rounded-[20px]">
        <div ref={setMapNode} className="absolute inset-0 [&_.maplibregl-ctrl-top-right]:right-2.5 [&_.maplibregl-ctrl-top-right]:top-[78px] [&_.maplibregl-popup-content]:rounded-xl [&_.maplibregl-popup-content]:px-2.5 [&_.maplibregl-popup-content]:py-2" />
        <div className="absolute left-3 right-3 top-3 z-10 flex items-center gap-3 rounded-2xl bg-paper/95 px-3 py-2 shadow-[0_10px_28px_rgba(78,69,62,0.16)]">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-semibold leading-tight">Избери място за получаване</p>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink-soft">
              {brand === "boxnow" ? (
                <span className="inline-flex items-center gap-1">
                  <img src={publicPath("/images/boxnow-logo.svg")} alt="" className="h-4 w-auto object-contain" />
                  {located.length > 0 ? `${located.length} автомата` : "До автомат"}
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1">
                    <img src={publicPath("/images/econt-mark.png")} alt="" className="h-4 w-4 object-contain" />
                    {located.length > 0 ? `${officeCount} офиса` : "До офис"}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="h-3.5 w-3.5 rounded-full border-2 border-[#E39F76] bg-paper" />
                    {located.length > 0 ? `${lockerCount} автомата` : "До автомат"}
                  </span>
                </>
              )}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Затвори картата" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden>
              <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        {located.length === 0 || mapError ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <p className="rounded-xl bg-paper/95 px-3 py-2 text-sm text-ink-soft">
              {mapError || (failed ? "Картата не се зареди." : loading ? "смятаме…" : "Няма такава точка.")}
            </p>
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
