'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  Circle,
  InfoWindow,
  Map,
  Marker,
  Rectangle,
  useApiIsLoaded,
  useMap,
} from '@vis.gl/react-google-maps';
import { BrandId, DiscoveredMapLead, MapSearchZone } from '@/lib/types';

interface BoundsBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

interface GoogleMapCanvasProps {
  activeBrand: BrandId;
  center: [number, number];
  shapeType: 'circle' | 'rectangle';
  radiusMeters: number;
  selectedBounds: BoundsBox | null;
  zones: MapSearchZone[];
  discoveredLeads: DiscoveredMapLead[];
  heightClass?: string;
  onSelectCenter: (lat: number, lng: number) => void;
  onCustomBounds?: (bounds: BoundsBox, centerLat: number, centerLng: number) => void;
  onSelectCircle?: (lat: number, lng: number, radiusMeters: number) => void;
  onMapLoaded?: () => void;
}

function getPinColor(lead: DiscoveredMapLead): string {
  if (lead.isDuplicate) return '#8b5cf6';
  if (lead.email) return '#10b981';
  if (lead.website) return '#2563eb';
  if (lead.phone) return '#f59e0b';
  return '#94a3b8';
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function InnerGoogleMap({
  activeBrand,
  center,
  shapeType,
  radiusMeters,
  selectedBounds,
  zones,
  discoveredLeads,
  onSelectCenter,
  onCustomBounds,
  onSelectCircle,
  onMapLoaded,
}: GoogleMapCanvasProps) {
  const map = useMap();
  const apiIsLoaded = useApiIsLoaded();
  const [drawMode, setDrawMode] = useState(false);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid' | 'terrain'>('roadmap');
  const [activeLead, setActiveLead] = useState<DiscoveredMapLead | null>(null);
  const [dragStart, setDragStart] = useState<{ lat: number; lng: number } | null>(null);
  const [dragCurrent, setDragCurrent] = useState<{ lat: number; lng: number } | null>(null);

  const overlayRef = useRef<google.maps.OverlayView | null>(null);
  const drawSurfaceRef = useRef<HTMLDivElement | null>(null);
  const reportedLoadRef = useRef(false);

  const shapeStroke = activeBrand === 'exelth' ? '#059669' : '#2563eb';
  const shapeFill = activeBrand === 'exelth' ? '#10b981' : '#3b82f6';

  // Register a lightweight OverlayView so container pixels convert cleanly to LatLng during drag-draw
  useEffect(() => {
    if (!map || !apiIsLoaded || typeof google === 'undefined' || !google.maps?.OverlayView) {
      return;
    }

    if (!reportedLoadRef.current) {
      reportedLoadRef.current = true;
      onMapLoaded?.();
    }

    const overlay = new google.maps.OverlayView();
    overlay.draw = () => {};
    overlay.setMap(map);
    overlayRef.current = overlay;

    return () => {
      overlay.setMap(null);
      overlayRef.current = null;
    };
  }, [map, apiIsLoaded, onMapLoaded]);

  const symbolCirclePath =
    apiIsLoaded && typeof google !== 'undefined' ? google.maps?.SymbolPath?.CIRCLE : undefined;
  useEffect(() => {
    if (!map) return;
    map.panTo({ lat: center[0], lng: center[1] });
  }, [map, center]);

  // Sync mapTypeId cleanly
  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapTypeId);
  }, [map, mapTypeId]);

  const pixelToLatLng = useCallback(
    (clientX: number, clientY: number): { lat: number; lng: number } | null => {
      const surface = drawSurfaceRef.current;
      const projection = overlayRef.current?.getProjection();
      if (!surface || !projection || typeof google === 'undefined') return null;
      const rect = surface.getBoundingClientRect();
      const point = new google.maps.Point(clientX - rect.left, clientY - rect.top);
      const latLng = projection.fromContainerPixelToLatLng(point);
      if (!latLng) return null;
      return { lat: latLng.lat(), lng: latLng.lng() };
    },
    []
  );

  const previewRect = useMemo(() => {
    if (!dragStart || !dragCurrent || shapeType !== 'rectangle') return null;
    return {
      south: Math.min(dragStart.lat, dragCurrent.lat),
      north: Math.max(dragStart.lat, dragCurrent.lat),
      west: Math.min(dragStart.lng, dragCurrent.lng),
      east: Math.max(dragStart.lng, dragCurrent.lng),
    };
  }, [dragStart, dragCurrent, shapeType]);

  const previewRadius = useMemo(() => {
    if (!dragStart || !dragCurrent || shapeType !== 'circle') return null;
    return Math.min(
      5000,
      Math.max(200, Math.round(haversineMeters(dragStart.lat, dragStart.lng, dragCurrent.lat, dragCurrent.lng)))
    );
  }, [dragStart, dragCurrent, shapeType]);

  const handleSurfaceMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawMode) return;
    const pt = pixelToLatLng(e.clientX, e.clientY);
    if (!pt) return;
    setDragStart(pt);
    setDragCurrent(pt);
  };

  const handleSurfaceMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawMode || !dragStart) return;
    const pt = pixelToLatLng(e.clientX, e.clientY);
    if (pt) setDragCurrent(pt);
  };

  const handleSurfaceMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!drawMode || !dragStart) return;
    const endPt = pixelToLatLng(e.clientX, e.clientY) || dragCurrent || dragStart;

    if (shapeType === 'rectangle') {
      const south = Math.min(dragStart.lat, endPt.lat);
      const north = Math.max(dragStart.lat, endPt.lat);
      const west = Math.min(dragStart.lng, endPt.lng);
      const east = Math.max(dragStart.lng, endPt.lng);
      if (Math.abs(north - south) > 0.0005 && Math.abs(east - west) > 0.0005) {
        onCustomBounds?.(
          { south, west, north, east },
          (south + north) / 2,
          (west + east) / 2
        );
      }
    } else {
      const dist = Math.min(
        5000,
        Math.max(200, Math.round(haversineMeters(dragStart.lat, dragStart.lng, endPt.lat, endPt.lng)))
      );
      onSelectCircle?.(dragStart.lat, dragStart.lng, dist);
    }

    setDragStart(null);
    setDragCurrent(null);
    setDrawMode(false);
  };

  return (
    <>
      <Map
        defaultCenter={{ lat: center[0], lng: center[1] }}
        defaultZoom={13}
        gestureHandling={drawMode ? 'none' : 'greedy'}
        disableDefaultUI={false}
        streetViewControl={true}
        fullscreenControl={true}
        mapTypeControl={false}
        onClick={(e) => {
          if (!drawMode && e.detail.latLng) {
            setActiveLead(null);
            onSelectCenter(e.detail.latLng.lat, e.detail.latLng.lng);
          }
        }}
        style={{ width: '100%', height: '100%' }}
      >
        {/* Historical scanned zones */}
        {zones.map((z) =>
          z.shapeType === 'rectangle' && z.bounds ? (
            <Rectangle
              key={`hist-r-${z.id}`}
              bounds={z.bounds}
              strokeColor="#64748b"
              strokeOpacity={0.65}
              strokeWeight={1}
              fillColor="#64748b"
              fillOpacity={0.04}
              clickable={false}
            />
          ) : (
            <Circle
              key={`hist-c-${z.id}`}
              center={{ lat: z.centerLat, lng: z.centerLng }}
              radius={z.radiusMeters || 1500}
              strokeColor="#64748b"
              strokeOpacity={0.65}
              strokeWeight={1}
              fillColor="#64748b"
              fillOpacity={0.04}
              clickable={false}
            />
          )
        )}

        {/* Active Search Zone */}
        {shapeType === 'rectangle' && selectedBounds ? (
          <Rectangle
            bounds={selectedBounds}
            strokeColor={shapeStroke}
            strokeOpacity={0.95}
            strokeWeight={2}
            fillColor={shapeFill}
            fillOpacity={0.16}
            clickable={false}
          />
        ) : (
          <Circle
            center={{ lat: center[0], lng: center[1] }}
            radius={radiusMeters}
            strokeColor={shapeStroke}
            strokeOpacity={0.95}
            strokeWeight={2}
            fillColor={shapeFill}
            fillOpacity={0.16}
            clickable={false}
          />
        )}

        {/* Live Drag-Draw Preview */}
        {previewRect && (
          <Rectangle
            bounds={previewRect}
            strokeColor={shapeStroke}
            strokeOpacity={0.9}
            strokeWeight={2}
            fillColor={shapeFill}
            fillOpacity={0.24}
            clickable={false}
          />
        )}
        {dragStart && previewRadius !== null && (
          <Circle
            center={dragStart}
            radius={previewRadius}
            strokeColor={shapeStroke}
            strokeOpacity={0.9}
            strokeWeight={2}
            fillColor={shapeFill}
            fillOpacity={0.24}
            clickable={false}
          />
        )}

        {/* Draggable Zone Center Handle */}
        <Marker
          position={{ lat: center[0], lng: center[1] }}
          draggable={true}
          title="Drag to move search zone"
          icon={
            symbolCirclePath !== undefined
              ? {
                  path: symbolCirclePath,
                  scale: 8,
                  fillColor: shapeStroke,
                  fillOpacity: 1,
                  strokeColor: '#ffffff',
                  strokeWeight: 2.5,
                }
              : undefined
          }
          onDragEnd={(e) => {
            if (e.latLng) {
              onSelectCenter(e.latLng.lat(), e.latLng.lng());
            }
          }}
        />

        {/* Discovered Google Maps Pins */}
        {discoveredLeads.map((lead) => (
          <Marker
            key={lead.id}
            position={{ lat: lead.lat, lng: lead.lng }}
            title={`${lead.companyName} (Score ${lead.score})`}
            icon={
              symbolCirclePath !== undefined
                ? {
                    path: symbolCirclePath,
                    scale: 7,
                    fillColor: getPinColor(lead),
                    fillOpacity: 0.94,
                    strokeColor: '#ffffff',
                    strokeWeight: 1.5,
                  }
                : undefined
            }
            onClick={() => setActiveLead(lead)}
          />
        ))}

        {activeLead && (
          <InfoWindow
            position={{ lat: activeLead.lat, lng: activeLead.lng }}
            onCloseClick={() => setActiveLead(null)}
          >
            <div className="min-w-[190px] max-w-[240px] space-y-1 text-xs text-[#0f172a]">
              <div className="font-bold text-[13px]">{activeLead.companyName}</div>
              <div className="text-[11px] text-[#64748b]">
                {activeLead.rawCategory} · Score {activeLead.score}
              </div>
              {typeof activeLead.rating === 'number' && (
                <div className="text-[11px] font-medium text-amber-600">
                  ★ {activeLead.rating.toFixed(1)}
                  {typeof activeLead.userRatingCount === 'number'
                    ? ` (${activeLead.userRatingCount} reviews)`
                    : ''}
                  {typeof activeLead.openNow === 'boolean' && (
                    <span
                      className={`ml-1.5 font-semibold ${
                        activeLead.openNow ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                    >
                      · {activeLead.openNow ? 'Open' : 'Closed'}
                    </span>
                  )}
                </div>
              )}
              {activeLead.phone && <div>📞 {activeLead.phone}</div>}
              {activeLead.website && (
                <div>
                  <a
                    href={activeLead.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#2563eb] hover:underline"
                  >
                    Website ↗
                  </a>
                </div>
              )}
              {activeLead.googleMapsUri && (
                <div>
                  <a
                    href={activeLead.googleMapsUri}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-600 font-medium hover:underline"
                  >
                    View on Google Maps ↗
                  </a>
                </div>
              )}
            </div>
          </InfoWindow>
        )}
      </Map>

      {/* Transparent Draw Surface when Draw Mode is active */}
      {drawMode && (
        <div
          ref={drawSurfaceRef}
          onMouseDown={handleSurfaceMouseDown}
          onMouseMove={handleSurfaceMouseMove}
          onMouseUp={handleSurfaceMouseUp}
          className="absolute inset-0 z-[350] cursor-crosshair bg-slate-900/5"
        />
      )}

      {/* Top-Left Map Type Switcher (Google Maps Exclusive: Roadmap / Satellite Hybrid / Terrain) */}
      <div className="absolute top-3 left-3 z-[400] flex items-center rounded-lg border border-[#e2e8f0] bg-white/95 p-0.5 shadow-md text-[11px]">
        {(['roadmap', 'hybrid', 'terrain'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setMapTypeId(t)}
            className={`px-2.5 py-1 rounded-md font-medium capitalize transition-colors ${
              mapTypeId === t
                ? 'bg-[#0f172a] text-white'
                : 'text-[#475569] hover:text-[#0f172a]'
            }`}
          >
            {t === 'hybrid' ? 'Satellite' : t}
          </button>
        ))}
      </div>

      {/* Top-Right Draw Zone Toggle */}
      <button
        type="button"
        onClick={() => {
          setDragStart(null);
          setDragCurrent(null);
          setDrawMode((v) => !v);
        }}
        className={`absolute top-12 left-3 sm:top-3 sm:left-auto sm:right-14 z-[400] rounded-lg border px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-md transition-colors ${
          drawMode
            ? activeBrand === 'exelth'
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : 'bg-[#2563eb] border-[#1d4ed8] text-white'
            : 'bg-white/95 border-[#e2e8f0] text-[#0f172a] hover:bg-slate-50'
        }`}
      >
        {drawMode
          ? previewRadius !== null
            ? `Release (${(previewRadius / 1000).toFixed(1)} km)`
            : `Drag on map (${shapeType})...`
          : `Draw ${shapeType === 'rectangle' ? 'Rectangle' : 'Circle'}`}
      </button>

      {/* Bottom-Left Pin Legend */}
      <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-1.5rem)] flex flex-wrap items-center gap-1.5 sm:gap-2.5 rounded-lg border border-[#e2e8f0] bg-white/95 backdrop-blur-xs px-2.5 py-1 sm:px-3 sm:py-1.5 text-[10px] sm:text-[11px] shadow-md">
        <span className="font-semibold text-[#0f172a] border-r border-[#e2e8f0] pr-2.5">
          {discoveredLeads.length} on Google Maps
        </span>
        <span className="inline-flex items-center gap-1 text-[#334155]">
          <span className="h-2 w-2 rounded-full bg-[#10b981]" /> Email
        </span>
        <span className="inline-flex items-center gap-1 text-[#334155]">
          <span className="h-2 w-2 rounded-full bg-[#2563eb]" /> Website
        </span>
        <span className="inline-flex items-center gap-1 text-[#334155]">
          <span className="h-2 w-2 rounded-full bg-[#f59e0b]" /> Phone only
        </span>
        <span className="inline-flex items-center gap-1 text-[#334155]">
          <span className="h-2 w-2 rounded-full bg-[#94a3b8]" /> No contact
        </span>
        <span className="inline-flex items-center gap-1 text-[#334155]">
          <span className="h-2 w-2 rounded-full bg-[#8b5cf6]" /> In Pipeline
        </span>
      </div>
    </>
  );
}

export default function GoogleMapCanvas(props: GoogleMapCanvasProps) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || '';
  const { heightClass = 'h-[340px]' } = props;

  if (!apiKey || apiKey.includes('your_')) {
    return (
      <div
        className={`w-full ${heightClass} rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col items-center justify-center p-6 text-center`}
      >
        <p className="text-sm font-semibold text-amber-900">
          NEXT_PUBLIC_GOOGLE_MAPS_API_KEY is not configured
        </p>
        <p className="text-xs text-amber-700 mt-1 max-w-md">
          Add your Google Maps API key to <code>.env.local</code> and restart the dev server to use
          Google Maps JS API &amp; Places discovery.
        </p>
      </div>
    );
  }

  return (
    <div className={`relative w-full ${heightClass} rounded-xl border border-[#e2e8f0] overflow-hidden`}>
      <APIProvider apiKey={apiKey}>
        <InnerGoogleMap {...props} />
      </APIProvider>
    </div>
  );
}
