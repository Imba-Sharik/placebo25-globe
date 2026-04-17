"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import createGlobe from "cobe";
import { latLngToScreen } from "./projection";

export type GlobeMarker = {
  id: string;
  /** [широта, долгота] — соглашение cobe. */
  location: [number, number];
  size: number;
  name: string;
};

type Props = {
  markers: GlobeMarker[];
  onMarkerClick: (id: string) => void;
  onMarkerHover?: (id: string | null) => void;
};

const HIT_RADIUS_MOUSE = 40;
const HIT_RADIUS_TOUCH = 60;
const AUTO_ROTATE_SPEED = 0.005;

export default function Globe({ markers, onMarkerClick, onMarkerHover }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const onHoverRef = useRef(onMarkerHover);
  useEffect(() => {
    onHoverRef.current = onMarkerHover;
  }, [onMarkerHover]);

  const pointerDown = useRef(false);
  const pointerMoved = useRef(false);
  const pointerX = useRef(0);
  const pointerY = useRef(0);
  const phiRef = useRef(0);
  const thetaRef = useRef(0);
  const scaleRef = useRef(0.28);
  const sizeRef = useRef(0);
  const autoRotating = useRef(true);

  const [tooltip, setTooltip] = useState<{
    name: string;
    x: number;
    y: number;
    clickable: boolean;
  } | null>(null);
  const [firstFrame, setFirstFrame] = useState(false);

  const findMarkerAtPoint = useCallback(
    (
      clientX: number,
      clientY: number,
      rect: DOMRect,
      pointerType: string = "mouse"
    ) => {
      const clickX = clientX - rect.left;
      const clickY = clientY - rect.top;
      const canvasSize = rect.width;
      const hitRadius =
        pointerType === "touch" || pointerType === "pen"
          ? HIT_RADIUS_TOUCH
          : HIT_RADIUS_MOUSE;

      let closest: { marker: GlobeMarker; dist: number } | null = null;

      for (const marker of markers) {
        const pos = latLngToScreen(
          marker.location[0],
          marker.location[1],
          phiRef.current,
          thetaRef.current,
          scaleRef.current,
          canvasSize
        );
        if (!pos) continue;

        const dist = Math.sqrt((clickX - pos.x) ** 2 + (clickY - pos.y) ** 2);
        if (dist < hitRadius && (!closest || dist < closest.dist)) {
          closest = { marker, dist };
        }
      }

      return closest?.marker ?? null;
    },
    [markers]
  );

  useEffect(() => {
    const resize = () => {
      const size = Math.max(window.innerWidth, window.innerHeight);
      sizeRef.current = size;
    };
    resize();
    window.addEventListener("resize", resize);

    let framesRendered = 0;
    const globe = createGlobe(canvasRef.current!, {
      devicePixelRatio: 2,
      width: sizeRef.current * 2,
      height: sizeRef.current * 2,
      phi: 0,
      theta: 0,
      dark: 1,
      diffuse: 1.2,
      mapSamples: 16000,
      mapBrightness: 6,
      baseColor: [0.3, 0.3, 0.3],
      markerColor: [1, 1, 1],
      glowColor: [1, 1, 1],
      // Начальный scale должен совпадать с тем, что выставится в onRender,
      // иначе первый кадр будет с глобусом на весь экран (огромное белое кольцо).
      scale: scaleRef.current,
      markers: markers.map((m) => ({ location: m.location, size: m.size })),
      onRender: (state) => {
        if (autoRotating.current && !pointerDown.current) {
          phiRef.current += AUTO_ROTATE_SPEED;
        }
        state.phi = phiRef.current;
        state.theta = thetaRef.current;
        state.scale = scaleRef.current;
        state.width = sizeRef.current * 2;
        state.height = sizeRef.current * 2;
        framesRendered += 1;
        // Показываем canvas только после второго кадра — первый всё равно
        // может быть неполным (инициализация шейдеров, текстура).
        if (framesRendered === 2) setFirstFrame(true);
      },
    });

    return () => {
      window.removeEventListener("resize", resize);
      globe.destroy();
    };
  }, [markers]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    pointerDown.current = true;
    pointerMoved.current = false;
    pointerX.current = e.clientX;
    pointerY.current = e.clientY;
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (pointerDown.current) {
        const deltaX = e.clientX - pointerX.current;
        const deltaY = e.clientY - pointerY.current;
        if (Math.abs(deltaX) > 3 || Math.abs(deltaY) > 3) {
          pointerMoved.current = true;
          autoRotating.current = false;
        }
        pointerX.current = e.clientX;
        pointerY.current = e.clientY;
        phiRef.current += deltaX / 200;
        thetaRef.current = Math.max(
          -Math.PI / 2,
          Math.min(Math.PI / 2, thetaRef.current + deltaY / 200)
        );
        setTooltip(null);
        return;
      }

      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const marker = findMarkerAtPoint(e.clientX, e.clientY, rect, e.pointerType);

      if (marker) {
        setTooltip({ name: marker.name, x: e.clientX, y: e.clientY, clickable: true });
        if (hoveredIdRef.current !== marker.id) {
          hoveredIdRef.current = marker.id;
          onHoverRef.current?.(marker.id);
        }
      } else {
        setTooltip(null);
        if (hoveredIdRef.current !== null) {
          hoveredIdRef.current = null;
          onHoverRef.current?.(null);
        }
      }
    },
    [findMarkerAtPoint]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (!pointerMoved.current && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const marker = findMarkerAtPoint(e.clientX, e.clientY, rect, e.pointerType);
        if (marker) onMarkerClick(marker.id);
      }
      pointerDown.current = false;
    },
    [findMarkerAtPoint, onMarkerClick]
  );

  return (
    <div
      ref={wrapperRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={() => {
        pointerDown.current = false;
        setTooltip(null);
      }}
      style={{
        position: "fixed",
        inset: 0,
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        background: "#000",
        overflow: "hidden",
        cursor: tooltip?.clickable ? "pointer" : "grab",
        zIndex: 10,
      }}
    >
      <canvas
        ref={canvasRef}
        style={{
          width: "100vmax",
          height: "100vmax",
          pointerEvents: "none",
          opacity: firstFrame ? 1 : 0,
          transition: "opacity 0.15s ease",
        }}
      />
      {tooltip && (
        <div
          style={{
            position: "fixed",
            left: tooltip.x,
            top: tooltip.y - 32,
            transform: "translateX(-50%)",
            color: "#fff",
            fontSize: 13,
            fontFamily: "sans-serif",
            whiteSpace: "nowrap",
            padding: "4px 12px",
            borderRadius: 6,
            background: "rgba(0,0,0,0.8)",
            backdropFilter: "blur(4px)",
            pointerEvents: "none",
            zIndex: 20,
          }}
        >
          {tooltip.name}
        </div>
      )}
    </div>
  );
}
