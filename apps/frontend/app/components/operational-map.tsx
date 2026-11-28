"use client";

import { useEffect } from "react";
import { CircleMarker, ImageOverlay, MapContainer, Popup, Tooltip, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

export type OperationalPoint = {
  id: string;
  kind: "device" | "node";
  title: string;
  subtitle: string;
  x: number;
  y: number;
  tone: "ok" | "warning" | "critical";
};

export type MinePlanId = "esperanza" | "sur" | "roble" | "generico";

type Pt = [number, number];

const toneColor = {
  ok: "#2f6f73",
  warning: "#b08a27",
  critical: "#a54848"
};

function pathOf(points: Pt[]) {
  return points
    .map(([x, y], index) => `${index === 0 ? "M" : "L"}${(x * 10).toFixed(1)} ${(y * 10).toFixed(1)}`)
    .join(" ");
}

function drift(points: Pt[], width = 26) {
  const d = pathOf(points);
  const floor = Math.max(8, width - 12);
  return `<path d="${d}" fill="none" stroke="#243036" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#f7fbfb" stroke-width="${floor}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function room(x: number, y: number, rx: number, ry: number) {
  return `<ellipse cx="${(x * 10).toFixed(1)}" cy="${(y * 10).toFixed(1)}" rx="${rx}" ry="${ry}" fill="#d5e4e2" stroke="#243036" stroke-width="8"/>`;
}

function label(x: number, y: number, text: string, size = 18) {
  return `<text x="${(x * 10).toFixed(1)}" y="${(y * 10).toFixed(1)}" fill="#1f3a40" stroke="#f4f8f8" stroke-width="5" paint-order="stroke" font-family="Arial, sans-serif" font-size="${size}" font-weight="700">${text}</text>`;
}

function sheet(id: string, tint: string, hatch: string, body: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 1000">
    <defs>
      <pattern id="${id}" width="36" height="36" patternUnits="userSpaceOnUse">${hatch}</pattern>
    </defs>
    <rect width="1000" height="1000" fill="${tint}"/>
    <rect width="1000" height="1000" fill="url(#${id})"/>
    ${body}
    <rect x="16" y="16" width="968" height="968" fill="none" stroke="#9aafb6" stroke-width="3"/>
  </svg>`;
}

function northArrow() {
  return `<g fill="#1f3a40" font-family="Arial, sans-serif" font-size="18" font-weight="700">
    <path d="M930 70 L942 108 L930 98 L918 108 Z" fill="#243036"/>
    <text x="922" y="62">N</text>
  </g>`;
}

// Las labores principales pasan por las coordenadas ya guardadas.
// Si el trazo se aparta de esos puntos, los marcadores quedan en roca.
const plans: Record<MinePlanId, string> = {
  esperanza: sheet(
    "rock-esperanza",
    "#e7eef0",
    `<path d="M0 36H36" fill="none" stroke="#d5e0e4" stroke-width="1"/>`,
    `${room(12, 18, 34, 26)}${room(78, 66, 40, 30)}
    ${drift([[12, 18], [33, 45], [51, 68], [78, 66]], 30)}
    ${drift([[33, 45], [50, 34], [61.4, 38.2], [69, 22], [87, 45]], 24)}
    ${drift([[12, 18], [30, 12]], 16)}
    ${drift([[51, 68], [51, 86]], 16)}
    ${drift([[69, 22], [69, 12], [86, 12]], 16)}
    ${drift([[78, 66], [92, 76]], 16)}
    ${label(16, 14, "Bocamina")}
    ${label(24, 40, "Rampa")}
    ${label(55, 78, "Nv inferior")}
    ${label(72, 16, "Nv superior")}
    ${label(18, 93, "Esperanza Norte  ·  acceso corto", 22)}
    ${northArrow()}`
  ),
  sur: sheet(
    "rock-sur",
    "#e8eee6",
    `<path d="M0 36 L36 0" fill="none" stroke="#d3ddd4" stroke-width="1"/>`,
    `${room(12, 18, 32, 24)}${room(78, 78, 42, 28)}
    ${drift([[12, 18], [12, 33], [23, 48], [34, 63], [32, 76], [45, 78]], 28)}
    ${drift([[45, 78], [56, 63], [67, 48], [50, 34]], 24)}
    ${drift([[50, 34], [84, 44]], 22)}
    ${drift([[45, 78], [78, 78], [78, 66]], 24)}
    ${drift([[34, 63], [56, 63]], 16)}
    ${drift([[23, 48], [8, 48]], 14)}
    ${drift([[84, 44], [93, 28]], 16)}
    ${drift([[78, 66], [92, 66]], 16)}
    ${label(16, 14, "Bocamina")}
    ${label(16, 58, "Rampa")}
    ${label(58, 52, "Retorno")}
    ${label(58, 86, "Nivel fondo")}
    ${label(58, 30, "Ventilacion")}
    ${label(18, 94, "San Rafael Sur  ·  rampa en zigzag", 22)}
    ${northArrow()}`
  ),
  roble: sheet(
    "rock-roble",
    "#dfe7ea",
    `<path d="M0 18H36M18 0V36" fill="none" stroke="#c5d2d6" stroke-width="1"/>`,
    `${room(8, 7, 36, 26)}${room(52, 92, 46, 32)}${room(72, 74, 48, 30)}${room(36, 18, 40, 26)}${room(84, 47, 34, 26)}
    ${drift([[10, 24], [40, 24]], 16)}
    ${drift([[14, 36], [34, 36]], 14)}
    ${drift([[21, 46], [48, 46]], 16)}
    ${drift([[22, 60], [60, 60]], 16)}
    ${drift([[8, 72], [26, 72]], 14)}
    ${drift([[66, 76], [66, 90], [80, 90]], 16)}
    ${drift([[79, 67], [94, 67]], 14)}
    ${drift([[68, 22], [68, 12], [84, 12]], 14)}
    ${drift([[37, 24], [37, 14], [26, 14]], 14)}
    ${drift([
      [8, 7], [10, 24], [14, 36], [21, 46], [22, 60], [26, 72], [34, 76], [49, 76], [51, 79], [52, 88], [50, 97],
      [27, 35], [37, 24], [45, 16], [49, 8],
      [49, 76], [66, 76], [79, 67], [84, 47], [82, 34], [68, 22], [61, 25], [56, 37], [54, 49]
    ], 22)}
    ${Array.from({ length: 16 }, (_, index) => {
      const y = 12 + index * 4;
      return `<line x1="474" y1="${y * 10}" x2="506" y2="${y * 10}" stroke="#243036" stroke-width="3"/>`;
    }).join("")}
    ${label(16, 5, "Bocamina")}
    ${label(41, 22, "Nv 1")}
    ${label(41, 43, "Nv 2")}
    ${label(8, 68, "Nv 3")}
    ${label(36, 52, "Chimenea")}
    ${label(57, 96, "Bombeo")}
    ${label(78, 80, "Refugio")}
    ${label(54, 6, "Frente norte")}
    ${label(70, 42, "Lazo este")}
    ${label(16, 96, "El Roble  ·  cuatro niveles", 22)}
    ${northArrow()}`
  ),
  generico: sheet(
    "rock-generico",
    "#e7eef0",
    `<path d="M0 0H36V36" fill="none" stroke="#d5e0e4" stroke-width="1"/>`,
    `${drift([[18, 22], [82, 22]], 22)}
    ${drift([[18, 50], [82, 50]], 22)}
    ${drift([[18, 78], [82, 78]], 22)}
    ${drift([[18, 22], [18, 78]], 20)}
    ${drift([[82, 22], [82, 78]], 16)}
    ${drift([[50, 22], [50, 78]], 14)}
    ${label(28, 18, "Nivel alto")}
    ${label(28, 46, "Nivel medio")}
    ${label(28, 74, "Nivel bajo")}
    ${label(24, 92, "Plano de referencia", 22)}
    ${northArrow()}`
  )
};

const planUrls = Object.fromEntries(
  Object.entries(plans).map(([id, svg]) => [id, `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`])
) as Record<MinePlanId, string>;

function FitPlan() {
  const map = useMap();

  useEffect(() => {
    const bounds = L.latLngBounds([0, 0], [100, 100]);
    const fit = () => {
      map.invalidateSize();
      const size = map.getSize();
      if (size.x < 40 || size.y < 40) return;
      const zoom = map.getBoundsZoom(bounds, false, L.point(24, 24));
      map.setView(bounds.getCenter(), zoom, { animate: false });
    };
    fit();
    map.whenReady(fit);
    map.setMaxBounds(bounds.pad(0.45));
    const timer = window.setTimeout(fit, 250);
    return () => window.clearTimeout(timer);
  }, [map]);

  return null;
}

export default function OperationalMap({ points, plan }: { points: OperationalPoint[]; plan: MinePlanId }) {
  return (
    <MapContainer
      key={plan}
      crs={L.CRS.Simple}
      center={[50, 50]}
      zoom={0}
      minZoom={-1}
      maxZoom={3}
      zoomSnap={0.25}
      scrollWheelZoom
      attributionControl={false}
      className="operational-map"
      style={{ height: 560, width: "100%", background: "#e7eef0" }}
    >
      <FitPlan />
      <ImageOverlay url={planUrls[plan]} bounds={[[0, 0], [100, 100]]} />
      {points.map((point) => (
        <CircleMarker
          key={point.id}
          center={[100 - point.y, point.x]}
          radius={point.kind === "node" ? 7 : 10}
          pathOptions={{
            color: "#ffffff",
            weight: 2,
            fillColor: toneColor[point.tone],
            fillOpacity: 0.95,
            className: point.tone === "ok" ? "mg-marker" : "mg-marker mg-marker-live"
          }}
        >
          <Tooltip direction="top" offset={[0, -6]} opacity={1}>
            {point.title}
          </Tooltip>
          <Popup>
            <div className="mg-popup">
              <strong>{point.title}</strong>
              <p>{point.subtitle}</p>
            </div>
          </Popup>
        </CircleMarker>
      ))}
    </MapContainer>
  );
}
