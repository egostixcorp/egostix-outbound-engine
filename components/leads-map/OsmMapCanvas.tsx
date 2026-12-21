'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { BrandId, DiscoveredMapLead, MapSearchZone } from '@/lib/types';

interface BoundsBox {
  south: number;
  west: number;
  north: number;
  east: number;
}

interface OsmMapCanvasProps {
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
}

function getPinColor(lead: DiscoveredMapLead): string {
  if (lead.isDuplicate) return '#8b5cf6'; // Violet: Already in Pipeline
  if (lead.email) return '#10b981'; // Emerald: Has Email
  if (lead.website) return '#2563eb'; // Blue: Website
  if (lead.phone) return '#f59e0b'; // Amber: Phone only
  return '#94a3b8'; // Slate: No contact
}

export default function OsmMapCanvas({
  activeBrand,
  center,
  shapeType,
  radiusMeters,
  selectedBounds,
  zones,
  discoveredLeads,
  heightClass = 'h-[340px]',
  onSelectCenter,
  onCustomBounds,
  onSelectCircle,
}: OsmMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const previewLayerRef = useRef<L.LayerGroup | null>(null);
  const [drawMode, setDrawMode] = useState(false);

  // Keep latest callbacks/props in refs for Leaflet event listeners
  const drawModeRef = useRef(drawMode);
  const shapeTypeRef = useRef(shapeType);
  const activeBrandRef = useRef(activeBrand);
  const onSelectCenterRef = useRef(onSelectCenter);
  const onCustomBoundsRef = useRef(onCustomBounds);
  const onSelectCircleRef = useRef(onSelectCircle);

  drawModeRef.current = drawMode;
  shapeTypeRef.current = shapeType;
  activeBrandRef.current = activeBrand;
  onSelectCenterRef.current = onSelectCenter;
  onCustomBoundsRef.current = onCustomBounds;
  onSelectCircleRef.current = onSelectCircle;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center,
      zoom: 13,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    const previewGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;
    previewLayerRef.current = previewGroup;

    let drawing = false;
    let startLatLng: L.LatLng | null = null;

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!drawModeRef.current) {
        onSelectCenterRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    map.on('mousedown', (e: L.LeafletMouseEvent) => {
      if (!drawModeRef.current) return;
      drawing = true;
      startLatLng = e.latlng;
      previewGroup.clearLayers();
    });

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      if (!drawing || !startLatLng) return;
      previewGroup.clearLayers();
      const stroke = activeBrandRef.current === 'exelth' ? '#059669' : '#2563eb';
      const fill = activeBrandRef.current === 'exelth' ? '#10b981' : '#3b82f6';

      if (shapeTypeRef.current === 'rectangle') {
        L.rectangle(
          [
            [startLatLng.lat, startLatLng.lng],
            [e.latlng.lat, e.latlng.lng],
          ],
          {
          color: stroke,
          weight: 2,
          dashArray: '5 5',
          fillColor: fill,
          fillOpacity: 0.2,
        }).addTo(previewGroup);
      } else {
        const dist = Math.min(5000, Math.max(200, Math.round(map.distance(startLatLng, e.latlng))));
        L.circle(startLatLng, {
          radius: dist,
          color: stroke,
          weight: 2,
          dashArray: '5 5',
          fillColor: fill,
          fillOpacity: 0.2,
        }).addTo(previewGroup);
      }
    });

    map.on('mouseup', (e: L.LeafletMouseEvent) => {
      if (!drawing || !startLatLng) return;
      drawing = false;
      previewGroup.clearLayers();

      if (shapeTypeRef.current === 'rectangle') {
        const south = Math.min(startLatLng.lat, e.latlng.lat);
        const north = Math.max(startLatLng.lat, e.latlng.lat);
        const west = Math.min(startLatLng.lng, e.latlng.lng);
        const east = Math.max(startLatLng.lng, e.latlng.lng);
        if (Math.abs(north - south) > 0.0005 && Math.abs(east - west) > 0.0005) {
          onCustomBoundsRef.current?.(
            { south, west, north, east },
            (south + north) / 2,
            (west + east) / 2
          );
        }
      } else {
        const dist = Math.min(5000, Math.max(200, Math.round(map.distance(startLatLng, e.latlng))));
        onSelectCircleRef.current?.(startLatLng.lat, startLatLng.lng, dist);
      }

      startLatLng = null;
      setDrawMode(false);
    });

    const timer = setTimeout(() => map.invalidateSize(), 120);
    const observer = new ResizeObserver(() => {
      map.invalidateSize();
    });
    observer.observe(containerRef.current);

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
      previewLayerRef.current = null;
    };
  }, []);

  // Toggle map panning & crosshair cursor when Draw Mode changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (drawMode) {
      map.dragging.disable();
      map.getContainer().style.cursor = 'crosshair';
    } else {
      map.dragging.enable();
      map.getContainer().style.cursor = '';
    }
  }, [drawMode]);

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setView(center, mapRef.current.getZoom());
    }
  }, [center]);

  useEffect(() => {
    if (mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 150);
    }
  }, [heightClass]);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    for (const z of zones) {
      if (z.shapeType === 'rectangle' && z.bounds) {
        L.rectangle(
          [
            [z.bounds.south, z.bounds.west],
            [z.bounds.north, z.bounds.east],
          ],
          { color: '#64748b', weight: 1, dashArray: '4 4', fillOpacity: 0.04 }
        )
          .bindPopup(`Scanned: ${z.category} (${z.foundCount} found)`)
          .addTo(group);
      } else {
        L.circle([z.centerLat, z.centerLng], {
          radius: z.radiusMeters || 1500,
          color: '#64748b',
          weight: 1,
          dashArray: '4 4',
          fillOpacity: 0.04,
        })
          .bindPopup(`Scanned: ${z.category} (${z.foundCount} found)`)
          .addTo(group);
      }
    }

    const shapeStroke = activeBrand === 'exelth' ? '#059669' : '#2563eb';
    const shapeFill = activeBrand === 'exelth' ? '#10b981' : '#3b82f6';

    if (shapeType === 'rectangle' && selectedBounds) {
      L.rectangle(
        [
          [selectedBounds.south, selectedBounds.west],
          [selectedBounds.north, selectedBounds.east],
        ],
        { color: shapeStroke, weight: 2, fillColor: shapeFill, fillOpacity: 0.16 }
      ).addTo(group);
    } else {
      L.circle(center, {
        radius: radiusMeters,
        color: shapeStroke,
        weight: 2,
        fillColor: shapeFill,
        fillOpacity: 0.16,
      }).addTo(group);
    }

    // Draggable Center Handle to move Circle or Rectangle anywhere
    const handleIcon = L.divIcon({
      className: 'custom-drag-handle',
      html: `<div style="width:16px;height:16px;border-radius:9999px;background:${shapeStroke};border:2.5px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);cursor:grab;"></div>`,
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });

    const dragMarker = L.marker(center, {
      icon: handleIcon,
      draggable: true,
      title: 'Drag to move zone',
    }).addTo(group);

    dragMarker.on('dragend', () => {
      const pos = dragMarker.getLatLng();
      onSelectCenterRef.current(pos.lat, pos.lng);
    });

    for (const lead of discoveredLeads) {
      const color = getPinColor(lead);
      L.circleMarker([lead.lat, lead.lng], {
        radius: 7,
        color: '#ffffff',
        weight: 1.5,
        fillColor: color,
        fillOpacity: 0.92,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.4;">
            <strong>${lead.companyName}</strong><br/>
            <span style="color:#64748b;">${lead.rawCategory} · Score ${lead.score}</span><br/>
            ${lead.email ? `<span>✉️ ${lead.email}</span><br/>` : ''}
            ${lead.phone ? `<span>📞 ${lead.phone}</span><br/>` : ''}
            ${lead.website ? `<a href="${lead.website}" target="_blank" style="color:#2563eb;">Website ↗</a><br/>` : ''}
            ${lead.isDuplicate ? '<span style="color:#7c3aed;font-weight:600;">Already in Pipeline</span>' : '<span style="color:#059669;font-weight:600;">New Lead</span>'}
          </div>`
        )
        .addTo(group);
    }
  }, [activeBrand, center, shapeType, radiusMeters, selectedBounds, zones, discoveredLeads]);

  return (
    <div className={`relative w-full ${heightClass} rounded-xl border border-[#e2e8f0] overflow-hidden`}>
      <div ref={containerRef} className="w-full h-full z-0" />

      {/* Top-Right Draw Zone Toggle */}
      <button
        type="button"
        onClick={() => setDrawMode((v) => !v)}
        className={`absolute top-3 right-3 z-[400] rounded-lg border px-3 py-1.5 text-xs font-semibold shadow-md transition-colors ${
          drawMode
            ? activeBrand === 'exelth'
              ? 'bg-emerald-600 border-emerald-700 text-white'
              : 'bg-[#2563eb] border-[#1d4ed8] text-white'
            : 'bg-white/95 border-[#e2e8f0] text-[#0f172a] hover:bg-slate-50'
        }`}
      >
        {drawMode
          ? `Drag on map (${shapeType})...`
          : `Draw ${shapeType === 'rectangle' ? 'Rectangle' : 'Circle'}`}
      </button>

      {/* Floating Bottom-Left Legend Pill */}
      <div className="absolute bottom-3 left-3 z-[400] max-w-[calc(100%-1.5rem)] flex flex-wrap items-center gap-1.5 sm:gap-2.5 rounded-lg border border-[#e2e8f0] bg-white/95 backdrop-blur-xs px-2.5 py-1 sm:px-3 sm:py-1.5 text-[10px] sm:text-[11px] shadow-md">
        <span className="font-semibold text-[#0f172a] border-r border-[#e2e8f0] pr-2.5">
          {discoveredLeads.length} on map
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
    </div>
  );
}
