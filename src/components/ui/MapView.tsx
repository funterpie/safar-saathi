"use client";
// Reusable Leaflet map. Load with: dynamic(() => import("@/components/ui/MapView"), { ssr: false })
import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";

export interface MapMarker { id: string; lat: number; lng: number; color: string; label?: string }

function icon(color: string) {
  return L.divIcon({
    className: "",
    html: `<div style="background:${color};width:20px;height:20px;border-radius:9999px;border:3px solid #fff;box-shadow:0 0 0 2px ${color},0 2px 6px rgba(0,0,0,.4)"></div>`,
    iconSize: [20, 20], iconAnchor: [10, 10],
  });
}

function Fit({ markers }: { markers: MapMarker[] }) {
  const map = useMap();
  const sig = markers.map((m) => `${m.lat.toFixed(4)},${m.lng.toFixed(4)}`).join("|");
  useEffect(() => {
    if (!markers.length) return;
    if (markers.length === 1) map.setView([markers[0].lat, markers[0].lng], 15);
    else map.fitBounds(L.latLngBounds(markers.map((m) => [m.lat, m.lng] as [number, number])), { padding: [48, 48], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, map]);
  return null;
}

export default function MapView({ markers, height = 320 }: { markers: MapMarker[]; height?: number }) {
  return (
    <MapContainer center={[24.8607, 67.0011]} zoom={12} style={{ height, width: "100%" }} className="rounded-2xl">
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        attribution='&copy; OpenStreetMap contributors &copy; CARTO'
      />
      {markers.map((m) => (
        <Marker key={m.id} position={[m.lat, m.lng]} icon={icon(m.color)}>
          {m.label && <Tooltip permanent direction="top" offset={[0, -10]}>{m.label}</Tooltip>}
        </Marker>
      ))}
      <Fit markers={markers} />
    </MapContainer>
  );
}
