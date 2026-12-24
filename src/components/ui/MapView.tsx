"use client";
// Reusable Leaflet map. Load with: dynamic(() => import("@/components/ui/MapView"), { ssr: false })
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";

/** label: permanent text next to the dot. hover: text shown only on hover/tap. small: a quiet station dot. */
export interface MapMarker { id: string; lat: number; lng: number; color: string; label?: string; hover?: string; small?: boolean }
/** A road line, coords as [lat, lng]. Split a route into several lines to colour parts by traffic. */
export interface MapLine { id: string; coords: [number, number][]; color: string; weight?: number; opacity?: number; dashed?: boolean }

function icon(color: string, small?: boolean) {
  const d = small ? 10 : 20;
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};width:${d}px;height:${d}px;border-radius:9999px;border:${small ? 2 : 3}px solid #fff;box-shadow:0 0 0 ${small ? 1 : 2}px ${color},0 2px 6px rgba(0,0,0,.4)"></div>`,
    iconSize: [d, d], iconAnchor: [d / 2, d / 2],
  });
}

function Fit({ markers, lines, fitKey }: { markers: MapMarker[]; lines: MapLine[]; fitKey?: string }) {
  const map = useMap();
  // by default refit when marker positions change; pass fitKey to refit ONLY when it changes (so a moving bus does not reset the user's pan/zoom)
  const sig = fitKey ?? markers.map((m) => `${m.lat.toFixed(4)},${m.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    const pts: [number, number][] = [...markers.map((m) => [m.lat, m.lng] as [number, number]), ...lines.flatMap((l) => l.coords)];
    if (!pts.length) return;
    if (pts.length === 1) map.setView(pts[0], 15);
    else map.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, map]);
  return null;
}

export default function MapView({ markers, lines = [], height = 320, fitKey }: { markers: MapMarker[]; lines?: MapLine[]; height?: number; fitKey?: string }) {
  return (
    <MapContainer center={[24.8607, 67.0011]} zoom={12} style={{ height, width: "100%" }} className="rounded-2xl">
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        attribution='&copy; OpenStreetMap contributors &copy; CARTO'
      />
      {lines.map((l) => (
        <Polyline key={l.id} positions={l.coords} pathOptions={{ color: l.color, weight: l.weight ?? 6, opacity: l.opacity ?? 0.9, dashArray: l.dashed ? "8 8" : undefined, lineCap: "round" }} />
      ))}
      {markers.map((m) => (
        <Marker key={m.id} position={[m.lat, m.lng]} icon={icon(m.color, m.small)} zIndexOffset={m.small ? 0 : 500}>
          {m.label && <Tooltip permanent direction="top" offset={[0, -10]}>{m.label}</Tooltip>}
          {!m.label && m.hover && <Tooltip direction="top" offset={[0, -6]}>{m.hover}</Tooltip>}
        </Marker>
      ))}
      <Fit markers={markers} lines={lines} fitKey={fitKey} />
    </MapContainer>
  );
}
