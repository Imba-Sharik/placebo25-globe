"use client";

import { useEffect, useRef, useState } from "react";
import { loadYmaps3, DEFAULT_LANG } from "./ymaps-loader";

type Props = {
  /** Центр карты в формате ymaps3: [долгота, широта]. */
  center?: [number, number];
  zoom?: number;
};

export default function MapCircle({
  center = [37.6173, 55.7558],
  zoom = 11,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let destroyed = false;
    let map: { destroy: () => void } | null = null;

    loadYmaps3(DEFAULT_LANG)
      .then(({ ymaps3, customization }) => {
        if (destroyed) return;

        const { YMap, YMapDefaultSchemeLayer, YMapDefaultFeaturesLayer } = ymaps3;

        const instance = new YMap(container, {
          location: { center, zoom },
          mode: "vector",
          locale: DEFAULT_LANG,
        });

        if (destroyed) {
          instance.destroy();
          return;
        }

        instance.addChild(new YMapDefaultSchemeLayer({ theme: "dark", customization }));
        instance.addChild(new YMapDefaultFeaturesLayer({}));
        map = instance;

        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (!destroyed) setReady(true);
          })
        );
      })
      .catch((e: Error) => {
        if (!destroyed) setError(e.message || String(e));
      });

    return () => {
      destroyed = true;
      if (map) {
        map.destroy();
        map = null;
      }
    };
    // center/zoom фиксируются при создании карты — чтобы сменить их, ремонтируем
    // компонент через key снаружи.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        borderRadius: "50%",
        // В em, чтобы glow масштабировался пропорционально размеру круга.
        boxShadow:
          "0 0 4em 1.3em rgba(255,255,255,0.08), 0 0 8em 2.6em rgba(255,255,255,0.04)",
        overflow: "hidden",
        position: "relative",
        background: "#1a1a1a",
        fontSize: "min(1.5vmax, 24px)",
      }}
    >
      {error && <MapError message={error} />}
      <div
        ref={containerRef}
        style={{
          width: "120%",
          height: "120%",
          position: "absolute",
          top: "-10%",
          left: "-10%",
        }}
      />
      {!ready && !error && <MapSpinner />}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          boxShadow:
            "inset 0 0 2em 1.3em rgba(255,255,255,0.4), inset 0 0 8em 2.6em rgba(255,255,255,0.07)",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}

function MapSpinner() {
  return (
    <>
      <style>{`
        @keyframes ymaps-spin { to { transform: rotate(360deg); } }
      `}</style>
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          pointerEvents: "none",
          zIndex: 2,
        }}
      >
        <div
          style={{
            width: "2em",
            height: "2em",
            border: "0.15em solid rgba(255,255,255,0.15)",
            borderTopColor: "rgba(255,255,255,0.65)",
            borderRadius: "50%",
            animation: "ymaps-spin 0.9s linear infinite",
          }}
        />
      </div>
    </>
  );
}

function MapError({ message }: { message: string }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2em",
        textAlign: "center",
        color: "#ff8888",
        fontSize: "0.85em",
        lineHeight: 1.4,
        zIndex: 3,
      }}
    >
      {message}
    </div>
  );
}
