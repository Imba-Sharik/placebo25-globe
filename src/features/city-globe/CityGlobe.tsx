"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Globe, { type GlobeMarker } from "./Globe";
import MapCircle from "./MapCircle";
import { LOCATIONS } from "./locations";

// Задержка между стартом каждой следующей карты при staggered preload.
const STAGGER_MS = 700;

/**
 * Интерактивный 3D-глобус с маркерами городов. Клик по маркеру раскрывает
 * круглую карту выбранного города. Карты для всех городов предзагружаются
 * в фоне (с staggered задержкой), плюс при наведении на маркер соответствующая
 * карта подключается немедленно — к моменту клика видимая часть уже нарисована.
 */
export default function CityGlobe() {
  const [selectedId, setSelectedId] = useState<string>(LOCATIONS[0].id);
  const [showGlobe, setShowGlobe] = useState(true);
  const [mountedIds, setMountedIds] = useState<Set<string>>(
    () => new Set([LOCATIONS[0].id])
  );

  const addMounted = useCallback((id: string) => {
    setMountedIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  useEffect(() => {
    const rest = LOCATIONS.filter((l) => l.id !== LOCATIONS[0].id);
    const timers: ReturnType<typeof setTimeout>[] = [];
    rest.forEach((l, i) => {
      timers.push(setTimeout(() => addMounted(l.id), (i + 1) * STAGGER_MS));
    });
    return () => timers.forEach(clearTimeout);
  }, [addMounted]);

  const globeMarkers: GlobeMarker[] = useMemo(
    () =>
      LOCATIONS.map((l) => ({
        id: l.id,
        // Globe ожидает [широта, долгота], а в LOCATIONS хранится [долгота, широта] для ymaps3.
        location: [l.center[1], l.center[0]],
        size: 0.08,
        name: l.name,
      })),
    []
  );

  const handleGlobeMarkerClick = useCallback(
    (id: string) => {
      addMounted(id);
      setSelectedId(id);
      setShowGlobe(false);
    },
    [addMounted]
  );

  const handleGlobeMarkerHover = useCallback(
    (id: string | null) => {
      if (id) addMounted(id);
    },
    [addMounted]
  );

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#000",
        color: "#fff",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          position: "relative",
          // Совпадает с визуальным размером глобуса (cobe scale: 0.28 от canvas 100vmax).
          width: "28vmax",
          height: "28vmax",
          visibility: showGlobe ? "hidden" : "visible",
        }}
      >
        {LOCATIONS.filter((loc) => mountedIds.has(loc.id)).map((loc) => {
          const active = loc.id === selectedId;
          return (
            <div
              key={loc.id}
              style={{
                position: "absolute",
                inset: 0,
                opacity: active ? 1 : 0,
                pointerEvents: active ? "auto" : "none",
                transition: "opacity 0.2s ease",
              }}
            >
              <MapCircle center={loc.center} zoom={loc.zoom} />
            </div>
          );
        })}
      </div>
      {showGlobe && (
        <Globe
          markers={globeMarkers}
          onMarkerClick={handleGlobeMarkerClick}
          onMarkerHover={handleGlobeMarkerHover}
        />
      )}
      {!showGlobe && (
        <button
          onClick={() => setShowGlobe(true)}
          style={{
            position: "fixed",
            top: 24,
            left: 24,
            background: "rgba(255,255,255,0.1)",
            border: "1px solid rgba(255,255,255,0.2)",
            color: "#fff",
            padding: "8px 16px",
            borderRadius: 8,
            cursor: "pointer",
            fontSize: 14,
            zIndex: 20,
          }}
        >
          ← К глобусу
        </button>
      )}
    </div>
  );
}
