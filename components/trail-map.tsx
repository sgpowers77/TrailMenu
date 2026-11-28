"use client";

import {
  Car,
  CircleDollarSign,
  Clock,
  Crosshair,
  Layers,
  Maximize2,
  Minimize2,
  Truck,
  X,
} from "lucide-react";
import { LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { MarkRow } from "@/components/marks";
import {
  difficultyName,
  difficultyOrder,
  fields,
  type Area,
  type Difficulty,
  type Field,
  type Trail,
} from "@/lib/catalog";
import { trailCoordinates, type LngLat } from "@/lib/trail-coordinates";
import "maplibre-gl/dist/maplibre-gl.css";

// Turbopack serves the library from a chunk, so the worker next to that chunk
// 404s. This copy lives in public/ and matches the installed maplibre-gl.
setWorkerUrl("/maplibre-gl-worker.mjs");

type LayerId = "satellite" | "streets" | "terrain";

const layers: Record<LayerId, { label: string; tiles: string; attribution: string }> = {
  satellite: {
    label: "Satellite",
    tiles:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri",
  },
  streets: {
    label: "Streets",
    tiles:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri",
  },
  terrain: {
    label: "Terrain",
    tiles:
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}",
    attribution: "Tiles © Esri",
  },
};

const fieldIcons: Record<Field["id"], typeof Car> = {
  drive: Car,
  vehicle: Truck,
  fee: CircleDollarSign,
  time: Clock,
};

type Pin = {
  trail: Trail;
  area: Area;
  lng: number;
  lat: number;
  mark: Difficulty | null;
};

function lowestDifficulty(ids: Difficulty[]) {
  return difficultyOrder.find((id) => ids.includes(id)) ?? null;
}

function spreadPins(pins: Pin[]) {
  const groups = new Map<string, Pin[]>();
  for (const pin of pins) {
    const key = `${pin.lat.toFixed(4)},${pin.lng.toFixed(4)}`;
    const group = groups.get(key);
    if (group) group.push(pin);
    else groups.set(key, [pin]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const radius = 0.0018;
    group.forEach((pin, index) => {
      const angle = (Math.PI * 2 * index) / group.length - Math.PI / 2;
      const latScale = Math.cos((pin.lat * Math.PI) / 180) || 1;
      pin.lat += Math.sin(angle) * radius;
      pin.lng += (Math.cos(angle) * radius) / latScale;
    });
  }
  return pins;
}

function bubbleSide(x: number, width: number) {
  return x > width * 0.55 ? "left" : "right";
}

export function TrailMap({ areas }: { areas: Area[] }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const mapNodeRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const userMarkerRef = useRef<Marker | null>(null);
  const [ready, setReady] = useState(false);
  const [layer, setLayer] = useState<LayerId>("satellite");
  const [layersOpen, setLayersOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [locateNote, setLocateNote] = useState<string | null>(null);
  const [frameSize, setFrameSize] = useState({ width: 800, height: 500 });

  const pins = useMemo(() => {
    const next: Pin[] = [];
    for (const area of areas) {
      for (const trail of area.trails) {
        const point = trailCoordinates[trail.slug];
        if (!point) continue;
        next.push({
          trail,
          area,
          lng: point.lng,
          lat: point.lat,
          mark: lowestDifficulty(trail.difficulty),
        });
      }
    }
    return spreadPins(next);
  }, [areas]);

  const selectedPin = pins.find((pin) => pin.trail.slug === selected) ?? null;

  useEffect(() => {
    const node = mapNodeRef.current;
    if (!node || mapRef.current) return;
    const map = new MapLibreMap({
      container: node,
      attributionControl: { compact: true },
      style: {
        version: 8,
        sources: {
          base: {
            type: "raster",
            tiles: [layers.satellite.tiles],
            tileSize: 256,
            attribution: layers.satellite.attribution,
          },
        },
        layers: [{ id: "base", type: "raster", source: "base" }],
      },
      center: [-106.7, 32.35],
      zoom: 8,
      maxZoom: 17,
    });
    map.on("load", () => setReady(true));
    map.on("click", () => {
      setSelected(null);
      setLayersOpen(false);
    });
    mapRef.current = map;
    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      userMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const style = layers[layer];
    if (map.getLayer("base")) map.removeLayer("base");
    if (map.getSource("base")) map.removeSource("base");
    map.addSource("base", {
      type: "raster",
      tiles: [style.tiles],
      tileSize: 256,
      attribution: style.attribution,
    });
    map.addLayer({ id: "base", type: "raster", source: "base" });
  }, [layer, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = pins.map((pin) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "trail-pin";
      button.setAttribute(
        "aria-label",
        `${pin.trail.name}${pin.mark ? `, ${difficultyName(pin.mark)}` : ""}`,
      );
      button.innerHTML = glyphMarkup(pin.mark, false);
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        setLayersOpen(false);
        setSelected((current) => (current === pin.trail.slug ? null : pin.trail.slug));
      });
      const marker = new Marker({ element: button, anchor: "center" })
        .setLngLat([pin.lng, pin.lat])
        .addTo(map);
      return marker;
    });
    if (pins.length > 0) {
      const bounds = new LngLatBounds();
      pins.forEach((pin) => bounds.extend([pin.lng, pin.lat]));
      map.fitBounds(bounds, { padding: 56, maxZoom: 12, duration: 0 });
    }
  }, [pins, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((marker, index) => {
      const pin = pins[index];
      const button = marker.getElement();
      const selectedPin = pin.trail.slug === selected;
      button.replaceChildren();
      button.dataset.selected = selectedPin ? "true" : "false";
      const host = document.createElement("span");
      host.innerHTML = glyphMarkup(pin.mark, selectedPin);
      button.append(host);
    });
  }, [pins, selected]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedPin) {
      setAnchor(null);
      return;
    }
    const place = () => {
      const point = map.project([selectedPin.lng, selectedPin.lat]);
      setAnchor({ x: point.x, y: point.y });
      const frame = frameRef.current;
      if (frame) {
        setFrameSize({ width: frame.clientWidth, height: frame.clientHeight });
      }
    };
    place();
    map.on("move", place);
    return () => {
      map.off("move", place);
    };
  }, [selectedPin]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelected(null);
    };
    const onFullscreen = () => {
      setFullscreen(document.fullscreenElement === frameRef.current);
      mapRef.current?.resize();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, []);

  function applyLayer(next: LayerId) {
    setLayer(next);
    setLayersOpen(false);
  }

  function locate() {
    const map = mapRef.current;
    if (!map || !navigator.geolocation) {
      setLocateNote("Location is unavailable in this browser.");
      return;
    }
    setLocateNote(null);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point: LngLat = {
          lng: position.coords.longitude,
          lat: position.coords.latitude,
        };
        map.flyTo({ center: [point.lng, point.lat], zoom: Math.max(map.getZoom(), 12) });
        userMarkerRef.current?.remove();
        const dot = document.createElement("div");
        dot.className = "trail-user-dot";
        userMarkerRef.current = new Marker({ element: dot })
          .setLngLat([point.lng, point.lat])
          .addTo(map);
      },
      () => setLocateNote("Location is turned off."),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 },
    );
  }

  async function toggleFullscreen() {
    const frame = frameRef.current;
    if (!frame) return;
    if (document.fullscreenElement === frame) {
      await document.exitFullscreen();
    } else {
      await frame.requestFullscreen();
    }
    mapRef.current?.resize();
  }

  const side = anchor ? bubbleSide(anchor.x, frameSize.width) : "left";

  return (
    <div
      ref={frameRef}
      className="relative mt-4 h-[min(72vh,640px)] min-h-[420px] overflow-hidden border border-white/15 bg-[#141416]"
    >
      <div ref={mapNodeRef} className="h-full w-full" />
      {pins.length === 0 ? (
        <p className="absolute inset-x-0 top-6 text-center text-sm text-white/70">
          No trails in the deck match.
        </p>
      ) : null}

      {selectedPin && anchor ? (
        <div
          role="dialog"
          aria-label={selectedPin.trail.name}
          className="absolute z-20 w-[min(18rem,calc(100%-1.5rem))] border border-white/20 bg-[#141416] text-white shadow-lg"
          style={popupStyle(anchor, side, frameSize)}
          onClick={(event) => event.stopPropagation()}
        >
          <div
            className={`absolute top-1/2 size-3 -translate-y-1/2 rotate-45 border-white/20 bg-[#141416] ${
              side === "left"
                ? "right-0 translate-x-1/2 border-t border-r"
                : "left-0 -translate-x-1/2 border-b border-l"
            }`}
          />
          <div className="relative p-3">
            <button
              type="button"
              className="absolute top-2 right-2 text-white/50 hover:text-white"
              aria-label="Close"
              onClick={() => setSelected(null)}
            >
              <X className="size-3.5" />
            </button>
            {selectedPin.trail.kicker ? (
              <p className="pr-5 text-[10px] tracking-[0.16em] text-white/50 uppercase">
                {selectedPin.trail.kicker}
              </p>
            ) : null}
            <a
              href={`/trails/${selectedPin.trail.slug}/`}
              className="mt-1 block pr-5 text-base leading-tight font-semibold underline decoration-white/30 underline-offset-4 hover:decoration-white"
            >
              {selectedPin.trail.name}
            </a>
            {selectedPin.trail.difficulty.length > 0 ? (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <MarkRow ids={selectedPin.trail.difficulty} size={14} />
                <span className="text-[10px] tracking-[0.14em] text-white/55 uppercase">
                  {selectedPin.trail.difficulty.map(difficultyName).join(" · ")}
                </span>
              </div>
            ) : null}
            <ul className="mt-3 space-y-1.5">
              {fields.flatMap((field) => {
                const value = selectedPin.trail[field.id];
                if (!value) return [];
                const Icon = fieldIcons[field.id];
                return [
                  <li key={field.id} className="flex items-start gap-2 text-sm leading-snug">
                    <Icon className="mt-0.5 size-3.5 shrink-0 text-white/70" aria-hidden />
                    <span>{value}</span>
                  </li>,
                ];
              })}
            </ul>
          </div>
        </div>
      ) : null}

      <div className="absolute right-3 bottom-3 z-30">
        {layersOpen ? (
          <div className="absolute right-0 bottom-11 border border-white/20 bg-[#141416] p-1 text-sm">
            {(Object.keys(layers) as LayerId[]).map((id) => (
              <button
                key={id}
                type="button"
                className={`block w-full px-3 py-1.5 text-left ${
                  layer === id ? "bg-white text-[#141416]" : "text-white hover:bg-white/10"
                }`}
                onClick={() => applyLayer(id)}
              >
                {layers[id].label}
              </button>
            ))}
          </div>
        ) : null}
        <div className="flex gap-1">
          <MapButton
            label="Map layers"
            pressed={layersOpen}
            onClick={() => setLayersOpen((open) => !open)}
          >
            <Layers />
          </MapButton>
          <MapButton
            label={locateNote ?? "Center on my position"}
            onClick={locate}
          >
            <Crosshair />
          </MapButton>
          <MapButton
            label={fullscreen ? "Exit full screen" : "Full screen"}
            onClick={() => void toggleFullscreen()}
          >
            {fullscreen ? <Minimize2 /> : <Maximize2 />}
          </MapButton>
        </div>
      </div>
      <style>{`
        .trail-pin {
          display: grid;
          place-items: center;
          border: 0;
          padding: 0;
          background: transparent;
          cursor: pointer;
        }
        .trail-user-dot {
          width: 14px;
          height: 14px;
          border-radius: 999px;
          background: #ffffff;
          border: 2px solid #141416;
          box-shadow: 0 0 0 2px #ffffff;
        }
        .maplibregl-ctrl-logo { display: none; }
        .maplibregl-ctrl-top-right { top: 8px; right: 8px; }
        .maplibregl-ctrl-bottom-left { bottom: 8px; }
        .maplibregl-ctrl-attrib {
          background: rgba(20, 20, 22, 0.72) !important;
          color: rgba(255, 255, 255, 0.7) !important;
          font-size: 10px;
        }
        .maplibregl-ctrl-attrib a { color: white !important; }
      `}</style>
    </div>
  );
}

function popupStyle(
  anchor: { x: number; y: number },
  side: "left" | "right",
  frame: { width: number; height: number },
) {
  const width = frame.width;
  const height = frame.height;
  const bubble = Math.min(288, width - 24);
  const left =
    side === "left"
      ? Math.max(8, anchor.x - bubble - 18)
      : Math.min(width - bubble - 8, anchor.x + 18);
  const top = Math.min(Math.max(8, anchor.y - 92), Math.max(8, height - 220));
  return { left, top, width: bubble };
}

function glyphMarkup(id: Difficulty | null, selected: boolean) {
  const stroke = selected ? 4 : 2.5;
  if (id === "easy") {
    return `<svg viewBox="0 0 64 64" width="28" height="28"><circle cx="32" cy="32" r="26" fill="#3bbc21" stroke="#fff" stroke-width="${stroke}"/></svg>`;
  }
  if (id === "moderate") {
    return `<svg viewBox="0 0 64 64" width="28" height="28"><rect x="8" y="8" width="48" height="48" fill="#004aad" stroke="#fff" stroke-width="${stroke}"/></svg>`;
  }
  if (id === "hard") {
    return `<svg viewBox="0 0 64 64" width="28" height="28"><polygon points="32,6 58,32 32,58 6,32" fill="#141416" stroke="#fff" stroke-width="${stroke}"/></svg>`;
  }
  if (id === "expert") {
    return `<svg viewBox="0 0 86 64" width="36" height="28"><polygon points="24,6 44,32 24,58 4,32" fill="#141416" stroke="#fff" stroke-width="${stroke}"/><polygon points="50,6 70,32 50,58 30,32" fill="#141416" stroke="#fff" stroke-width="${stroke}"/></svg>`;
  }
  return `<svg viewBox="0 0 64 64" width="24" height="24"><circle cx="32" cy="32" r="22" fill="#141416" stroke="#fff" stroke-width="${stroke}"/></svg>`;
}

function MapButton({
  label,
  children,
  pressed,
  disabled,
  onClick,
}: {
  label: string;
  children: ReactNode;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="grid size-9 place-items-center border border-white/25 bg-[#141416] text-white hover:bg-white hover:text-[#141416] disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:size-4"
    >
      {children}
    </button>
  );
}
