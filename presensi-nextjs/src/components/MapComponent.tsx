"use client";

import { useEffect, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Plus, Minus, LocateFixed, Maximize2, Layers, MapPin } from 'lucide-react';

// Create a modern custom pulsing pin icon so it never fails if external PNG CDNs fail
const createPulseIcon = (isInside: boolean) => {
  const color = isInside ? '#10b981' : '#ef4444';
  const shadowColor = isInside ? 'rgba(16, 185, 129, 0.4)' : 'rgba(239, 68, 68, 0.4)';
  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="position: relative; width: 34px; height: 34px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
        <span style="position: absolute; width: 100%; height: 100%; border-radius: 9999px; background: ${color}; opacity: 0.35; animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
        <div style="width: 24px; height: 24px; border-radius: 9999px; background: ${color}; border: 3px solid #ffffff; box-shadow: 0 4px 12px ${shadowColor}; display: flex; align-items: center; justify-content: center;">
          <div style="width: 7px; height: 7px; border-radius: 9999px; background: #ffffff;"></div>
        </div>
      </div>
    `,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18]
  });
};

const createOfficeIcon = () => {
  return L.divIcon({
    className: 'custom-office-pin',
    html: `
      <div style="position: relative; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; cursor: pointer;">
        <div style="width: 24px; height: 24px; border-radius: 8px; background: #0284c7; border: 2.5px solid #ffffff; box-shadow: 0 4px 10px rgba(2, 132, 199, 0.4); display: flex; align-items: center; justify-content: center; color: white; font-size: 11px; font-weight: bold;">
          🏢
        </div>
      </div>
    `,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -16]
  });
};

interface MapProps {
  locationCoords: { lat: number; lng: number };
  officeLocation?: { lat: number; lng: number; radius: number } | null;
  radiusColor?: string;
  showPopup?: boolean;
}

const TILE_STREETS = {
  url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '&copy; OpenStreetMap'
};

const TILE_SATELLITE = {
  url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  attribution: '&copy; Esri &mdash; World Imagery'
};

export default function MapComponent({
  locationCoords,
  officeLocation,
  radiusColor = '#007AFF',
  showPopup = false,
}: MapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const officeMarkerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);

  const [mapType, setMapType] = useState<'streets' | 'satellite'>('streets');
  const [currentZoom, setCurrentZoom] = useState<number>(16);

  useEffect(() => {
    if (!containerRef.current) return;

    // Safety: clean up any existing leaflet container
    if ((containerRef.current as any)._leaflet_id) {
      delete (containerRef.current as any)._leaflet_id;
    }
    if (mapRef.current) {
      try {
        mapRef.current.remove();
      } catch (_) {}
      mapRef.current = null;
    }

    try {
      const isInside = radiusColor === '#10b981' || radiusColor === '#34C759';
      const customPin = createPulseIcon(isInside);

      // FULL INTERACTIVE MAP with dragging, touchZoom, and scrollWheelZoom enabled
      const map = L.map(containerRef.current, {
        center: [locationCoords.lat, locationCoords.lng],
        zoom: 16,
        zoomControl: false, // We use our modern styled custom controls
        dragging: true,
        scrollWheelZoom: true,
        touchZoom: true,
        doubleClickZoom: true,
      });

      // Default Streets Tile Layer
      const tileLayer = L.tileLayer(TILE_STREETS.url, {
        maxZoom: 19,
        attribution: TILE_STREETS.attribution
      }).addTo(map);
      tileLayerRef.current = tileLayer;

      // Track zoom level in state
      map.on('zoomend', () => {
        setCurrentZoom(map.getZoom());
      });

      // User Marker
      const marker = L.marker([locationCoords.lat, locationCoords.lng], { icon: customPin }).addTo(map);
      marker.bindPopup(`
        <div style="font-family: sans-serif; padding: 2px;">
          <b style="color: #0284c7; font-size: 13px;">📍 Lokasi Anda Saat Ini</b><br/>
          <span style="font-size: 11px; color: #475569;">${locationCoords.lat.toFixed(5)}, ${locationCoords.lng.toFixed(5)}</span>
        </div>
      `);
      if (showPopup) {
        marker.openPopup();
      }
      markerRef.current = marker;

      // Office Circle & Marker
      if (officeLocation) {
        const circle = L.circle([officeLocation.lat, officeLocation.lng], {
          color: radiusColor,
          fillColor: radiusColor,
          fillOpacity: 0.22,
          weight: 2,
          radius: officeLocation.radius,
        }).addTo(map);
        circle.bindPopup(`
          <div style="font-family: sans-serif; padding: 2px;">
            <b style="color: #0f172a; font-size: 12px;">🏢 Area Kantor Presensi</b><br/>
            <span style="font-size: 11px; color: #64748b;">Radius Valid: <b>${officeLocation.radius} meter</b></span>
          </div>
        `);
        circleRef.current = circle;

        const officeMarker = L.marker([officeLocation.lat, officeLocation.lng], { icon: createOfficeIcon() }).addTo(map);
        officeMarker.bindPopup(`
          <div style="font-family: sans-serif; padding: 2px;">
            <b style="color: #0284c7; font-size: 12px;">🏢 Titik Pusat Kantor</b><br/>
            <span style="font-size: 11px; color: #64748b;">${officeLocation.lat.toFixed(5)}, ${officeLocation.lng.toFixed(5)}</span>
          </div>
        `);
        officeMarkerRef.current = officeMarker;
      }

      // Continuous ResizeObserver to completely eliminate any gray unrendered tile glitches
      const ro = new ResizeObserver(() => {
        if (mapRef.current) {
          try {
            mapRef.current.invalidateSize({ pan: false });
          } catch (_) {}
        }
      });
      if (containerRef.current) {
        ro.observe(containerRef.current);
      }

      // Invalidate size immediately and with staged timers for hydration/transitions
      map.invalidateSize();
      const t1 = setTimeout(() => { try { map.invalidateSize({ pan: false }); } catch (_) {} }, 100);
      const t2 = setTimeout(() => { try { map.invalidateSize({ pan: false }); } catch (_) {} }, 350);
      const t3 = setTimeout(() => { try { map.invalidateSize({ pan: false }); } catch (_) {} }, 800);
      const t4 = setTimeout(() => { try { map.invalidateSize({ pan: false }); } catch (_) {} }, 1500);

      mapRef.current = map;

      return () => {
        ro.disconnect();
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
        clearTimeout(t4);
        if (mapRef.current) {
          try {
            mapRef.current.remove();
          } catch (_) {}
          mapRef.current = null;
          markerRef.current = null;
          officeMarkerRef.current = null;
          circleRef.current = null;
          tileLayerRef.current = null;
        }
      };
    } catch (e) {
      console.warn("Leaflet init error:", e);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update position if coords change
  useEffect(() => {
    if (!mapRef.current) return;
    try {
      if (markerRef.current) {
        markerRef.current.setLatLng([locationCoords.lat, locationCoords.lng]);
      }
      mapRef.current.invalidateSize();
    } catch (_) {}
  }, [locationCoords.lat, locationCoords.lng]);

  // Update circle and office marker
  useEffect(() => {
    if (!mapRef.current || !officeLocation) return;
    try {
      if (circleRef.current) {
        circleRef.current.setLatLng([officeLocation.lat, officeLocation.lng]);
        circleRef.current.setRadius(officeLocation.radius);
        circleRef.current.setStyle({ color: radiusColor, fillColor: radiusColor });
      }
      if (officeMarkerRef.current) {
        officeMarkerRef.current.setLatLng([officeLocation.lat, officeLocation.lng]);
      }
      if (markerRef.current) {
        const isInside = radiusColor === '#10b981' || radiusColor === '#34C759';
        markerRef.current.setIcon(createPulseIcon(isInside));
      }
    } catch (_) {}
  }, [officeLocation, radiusColor]);

  // Control handlers
  const handleZoomIn = () => {
    if (!mapRef.current) return;
    mapRef.current.zoomIn();
  };

  const handleZoomOut = () => {
    if (!mapRef.current) return;
    mapRef.current.zoomOut();
  };

  const handleRecenter = () => {
    if (!mapRef.current) return;
    mapRef.current.flyTo([locationCoords.lat, locationCoords.lng], 17, {
      duration: 0.8
    });
  };

  const handleFitOfficeAndMe = () => {
    if (!mapRef.current) return;
    if (officeLocation) {
      const bounds = L.latLngBounds([
        [locationCoords.lat, locationCoords.lng],
        [officeLocation.lat, officeLocation.lng]
      ]);
      mapRef.current.fitBounds(bounds, {
        padding: [45, 45],
        maxZoom: 17
      });
    } else {
      handleRecenter();
    }
  };

  const toggleMapLayer = () => {
    if (!mapRef.current || !tileLayerRef.current) return;
    const nextType = mapType === 'streets' ? 'satellite' : 'streets';
    setMapType(nextType);

    mapRef.current.removeLayer(tileLayerRef.current);
    const newConfig = nextType === 'satellite' ? TILE_SATELLITE : TILE_STREETS;
    const newLayer = L.tileLayer(newConfig.url, {
      maxZoom: 19,
      attribution: newConfig.attribution
    }).addTo(mapRef.current);
    tileLayerRef.current = newLayer;
  };

  return (
    <div className="relative w-full h-full min-h-[220px]">
      {/* Map Leaflet Canvas */}
      <div 
        ref={containerRef} 
        className="w-full h-full absolute inset-0 z-0"
      />

      {/* Floating Controls Overlay (Top Right: Zoom & Locate) */}
      <div className="absolute top-2.5 right-2.5 z-[400] flex flex-col gap-1.5 pointer-events-auto">
        {/* Zoom In Button */}
        <button
          type="button"
          onClick={handleZoomIn}
          title="Perbesar Peta (Zoom In)"
          className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700/80 shadow-md backdrop-blur-md flex items-center justify-center hover:bg-cyan-50 dark:hover:bg-cyan-950/60 hover:text-cyan-600 dark:hover:text-cyan-400 transition-all active:scale-95"
        >
          <Plus size={16} className="stroke-[2.5]" />
        </button>

        {/* Zoom Out Button */}
        <button
          type="button"
          onClick={handleZoomOut}
          title="Perkecil Peta (Zoom Out)"
          className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900/90 text-slate-700 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700/80 shadow-md backdrop-blur-md flex items-center justify-center hover:bg-cyan-50 dark:hover:bg-cyan-950/60 hover:text-cyan-600 dark:hover:text-cyan-400 transition-all active:scale-95"
        >
          <Minus size={16} className="stroke-[2.5]" />
        </button>

        {/* Re-center to User GPS */}
        <button
          type="button"
          onClick={handleRecenter}
          title="Pusatkan ke Lokasi Saya"
          className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900/90 text-cyan-600 dark:text-cyan-400 border border-slate-200/90 dark:border-slate-700/80 shadow-md backdrop-blur-md flex items-center justify-center hover:bg-cyan-100 dark:hover:bg-cyan-950/90 transition-all active:scale-95 mt-1"
        >
          <LocateFixed size={16} className="stroke-[2.5]" />
        </button>

        {/* Fit Both Office & User */}
        {officeLocation && (
          <button
            type="button"
            onClick={handleFitOfficeAndMe}
            title="Tampilkan Kantor & Lokasi Anda Sekaligus"
            className="w-8 h-8 rounded-xl bg-white/90 dark:bg-slate-900/90 text-indigo-600 dark:text-indigo-400 border border-slate-200/90 dark:border-slate-700/80 shadow-md backdrop-blur-md flex items-center justify-center hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-all active:scale-95"
          >
            <Maximize2 size={14} className="stroke-[2.5]" />
          </button>
        )}
      </div>

      {/* Floating Controls Overlay (Top Left: Layer Switcher) */}
      <div className="absolute top-2.5 left-2.5 z-[400] pointer-events-auto">
        <button
          type="button"
          onClick={toggleMapLayer}
          title={mapType === 'streets' ? "Beralih ke Citra Satelit" : "Beralih ke Peta Jalan"}
          className="px-2.5 py-1.5 rounded-xl bg-white/95 dark:bg-slate-900/95 text-slate-800 dark:text-slate-200 border border-slate-200/90 dark:border-slate-700/80 shadow-md backdrop-blur-md flex items-center gap-1.5 text-xs font-bold hover:text-cyan-600 dark:hover:text-cyan-400 transition-all active:scale-95"
        >
          <Layers size={14} className={mapType === 'satellite' ? "text-amber-400" : "text-cyan-500"} />
          <span>{mapType === 'satellite' ? 'Satelit' : 'Jalan'}</span>
        </button>
      </div>

      {/* Bottom Floating Hint / Zoom level indicator */}
      <div className="absolute bottom-1.5 left-2 z-[400] pointer-events-none opacity-75">
        <span className="text-[10px] font-mono bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded-md border border-slate-200/70 dark:border-slate-700/70 backdrop-blur-xs">
          Zoom: {currentZoom}x
        </span>
      </div>
    </div>
  );
}
