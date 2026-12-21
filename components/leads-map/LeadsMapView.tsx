'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useOutbound } from '@/components/OutboundProvider';
import BrandIcon from '@/components/BrandIcon';
import { useToast } from '@/components/ui/toast';
import MapLeadSheet from './MapLeadSheet';
import GoogleUsageDialog from './GoogleUsageDialog';
import { GoogleMapsUsageSummary } from '@/lib/google-maps-usage-store';
import { DiscoveredMapLead, GooglePlacesSkuTier, Lead, MapSearchZone } from '@/lib/types';
import {
  Circle,
  Columns2,
  Download,
  ExternalLink,
  Gauge,
  Globe,
  History,
  List,
  Loader2,
  Mail,
  Map as MapIcon,
  MapPin,
  Phone,
  Search,
  SlidersHorizontal,
  Square,
  Star,
} from 'lucide-react';

const OsmMapCanvas = dynamic(() => import('./OsmMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[280px] rounded-xl border border-[#e2e8f0] bg-slate-50 flex items-center justify-center text-xs text-[#64748b]">
      Loading OpenStreetMap...
    </div>
  ),
});

const GoogleMapCanvas = dynamic(() => import('./GoogleMapCanvas'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full min-h-[280px] rounded-xl border border-[#e2e8f0] bg-slate-50 flex items-center justify-center text-xs text-[#64748b]">
      Loading Google Maps JS API...
    </div>
  ),
});

const EGOSTIX_CATEGORIES = [
  'All Egostix ICPs',
  'Real Estate',
  'Cafes',
  'Garden Nurseries',
  'High-End Salons',
  'Photo & Wedding Studios',
];

const EXELTH_CATEGORIES = ['Healthcare & Clinics'];

export default function LeadsMapView() {
  const { activeBrand, leads: pipelineLeads, commitImportedLeads } = useOutbound();
  const toast = useToast();

  // Workspace view mode: Map | Split | List
  const [layoutMode, setLayoutMode] = useState<'map' | 'split' | 'list'>('split');

  // Left rail controls (WHAT / WHERE / SOURCE)
  const [category, setCategory] = useState<string>(
    activeBrand === 'exelth' ? 'Healthcare & Clinics' : 'All Egostix ICPs'
  );
  const [source, setSource] = useState<'osm' | 'google_maps'>('osm');
  const [skuTier, setSkuTier] = useState<GooglePlacesSkuTier>('enterprise');
  const [keyword, setKeyword] = useState('');
  const [googleMapsConfigured, setGoogleMapsConfigured] = useState(false);
  const [usageSummary, setUsageSummary] = useState<GoogleMapsUsageSummary | null>(null);
  const [usageDialogOpen, setUsageDialogOpen] = useState(false);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);

  const [cityQuery, setCityQuery] = useState('Kolkata, India');
  const [geoSuggestions, setGeoSuggestions] = useState<
    Array<{ shortName: string; displayName: string; lat: number; lng: number }>
  >([]);
  const [searchingCity, setSearchingCity] = useState(false);
  const [center, setCenter] = useState<[number, number]>([22.5726, 88.3639]);
  const [shapeType, setShapeType] = useState<'circle' | 'rectangle'>('rectangle');
  const [radiusMeters, setRadiusMeters] = useState(1500);
  const [customBounds, setCustomBounds] = useState<{
    south: number;
    west: number;
    north: number;
    east: number;
  } | null>(null);

  // Top bar filters
  const [textFilter, setTextFilter] = useState('');
  const [hideDuplicates, setHideDuplicates] = useState(false);
  const [minRatingFour, setMinRatingFour] = useState(false);
  const [onlyOpenNow, setOnlyOpenNow] = useState(false);

  // Results, History & Right-Side Sheet
  const [zones, setZones] = useState<MapSearchZone[]>([]);
  const [discovered, setDiscovered] = useState<DiscoveredMapLead[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [scanning, setScanning] = useState(false);
  const [importing, setImporting] = useState(false);
  const [activeSheetLead, setActiveSheetLead] = useState<DiscoveredMapLead | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  useEffect(() => {
    if (activeBrand === 'exelth') {
      setCategory('Healthcare & Clinics');
    } else if (category === 'Healthcare & Clinics') {
      setCategory('All Egostix ICPs');
    }
  }, [activeBrand, category]);

  useEffect(() => {
    fetch('/api/leads-map/sources')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setGoogleMapsConfigured(Boolean(d.googleMapsConfigured));
      })
      .catch(() => {});

    fetch('/api/leads-map/usage')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.usage) setUsageSummary(d.usage);
      })
      .catch(() => {});
  }, []);

  const handleGoogleMapLoaded = useCallback(() => {
    fetch('/api/leads-map/usage', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'increment', metric: 'map_load', count: 1 }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (d.ok && d.usage) setUsageSummary(d.usage);
      })
      .catch(() => {});
  }, []);

  const loadZones = useCallback(async () => {
    try {
      const res = await fetch(`/api/leads-map/zones?brand_id=${activeBrand}`);
      const data = await res.json();
      if (data.ok && Array.isArray(data.zones)) {
        setZones(data.zones);
      }
    } catch {}
  }, [activeBrand]);

  useEffect(() => {
    void loadZones();
  }, [loadZones]);

  const selectedBounds = useMemo(() => {
    if (shapeType !== 'rectangle') return null;
    if (customBounds) return customBounds;
    const latDelta = radiusMeters / 111320;
    const lngDelta = radiusMeters / (111320 * Math.cos((center[0] * Math.PI) / 180));
    return {
      south: center[0] - latDelta,
      west: center[1] - lngDelta,
      north: center[0] + latDelta,
      east: center[1] + lngDelta,
    };
  }, [shapeType, customBounds, center, radiusMeters]);

  const reverseSyncAreaName = useCallback(async (lat: number, lng: number) => {
    try {
      const res = await fetch(`/api/leads-map/geocode?lat=${lat}&lng=${lng}`);
      const data = await res.json();
      if (res.ok && data.ok && data.shortName) {
        setCityQuery(String(data.shortName));
        setGeoSuggestions([]);
      }
    } catch {}
  }, []);

  const handleMapSelectCenter = useCallback(
    (lat: number, lng: number) => {
      setCenter([lat, lng]);
      setCustomBounds(null);
      void reverseSyncAreaName(lat, lng);
    },
    [reverseSyncAreaName]
  );

  const handleMapCustomBounds = useCallback(
    (bounds: { south: number; west: number; north: number; east: number }, cLat: number, cLng: number) => {
      setShapeType('rectangle');
      setCustomBounds(bounds);
      setCenter([cLat, cLng]);
      const halfHeightM = ((bounds.north - bounds.south) * 111320) / 2;
      const halfWidthM =
        ((bounds.east - bounds.west) * 111320 * Math.cos((cLat * Math.PI) / 180)) / 2;
      const avgHalfM = Math.round(Math.max(halfHeightM, halfWidthM));
      setRadiusMeters(Math.min(5000, Math.max(500, Math.round(avgHalfM / 250) * 250)));
      void reverseSyncAreaName(cLat, cLng);
    },
    [reverseSyncAreaName]
  );

  const handleMapSelectCircle = useCallback(
    (lat: number, lng: number, radius: number) => {
      setShapeType('circle');
      setCustomBounds(null);
      setCenter([lat, lng]);
      setRadiusMeters(radius);
      void reverseSyncAreaName(lat, lng);
    },
    [reverseSyncAreaName]
  );

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cityQuery.trim()) return;
    setSearchingCity(true);
    try {
      const res = await fetch(
        `/api/leads-map/geocode?q=${encodeURIComponent(cityQuery.trim())}&source=${source}`
      );
      const data = await res.json();
      if (res.ok && data.ok && Array.isArray(data.results) && data.results.length > 0) {
        const hit = data.results[0];
        setCenter([Number(hit.lat), Number(hit.lng)]);
        setCustomBounds(null);
        setCityQuery(hit.shortName || cityQuery.trim());
        setGeoSuggestions(data.results.length > 1 ? data.results.slice(0, 5) : []);
        toast.info('Map centered', hit.displayName);
      } else {
        setGeoSuggestions([]);
        toast.warning('Location not found', `Could not find "${cityQuery}". Try adding state/country.`);
      }
    } catch {
      toast.error('Geocoding failed', 'Unable to reach geocoding service.');
    } finally {
      setSearchingCity(false);
    }
  };

  const handleScanZone = async () => {
    setScanning(true);
    setGeoSuggestions([]);
    try {
      const res = await fetch('/api/leads-map/discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source,
          sku_tier: source === 'google_maps' ? skuTier : undefined,
          keyword: source === 'google_maps' && keyword.trim() ? keyword.trim() : undefined,
          brand_id: activeBrand,
          area_name: cityQuery.trim(),
          category,
          shape_type: shapeType,
          center_lat: center[0],
          center_lng: center[1],
          radius_meters: radiusMeters,
          bounds: selectedBounds,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || `Server error (${res.status})`);
      }
      if (data.usage) {
        setUsageSummary(data.usage);
      }
      if (data.zone?.areaName) {
        setCityQuery(data.zone.areaName);
      }
      const list: DiscoveredMapLead[] = data.leads || [];
      setDiscovered(list);
      setSelectedIds(new Set(list.filter((l) => !l.isDuplicate).map((l) => l.id)));
      const dupCount = list.filter((l) => l.isDuplicate).length;
      if (list.length === 0) {
        toast.warning('No businesses found', 'Try increasing the radius or switching category.');
      } else {
        toast.success(
          `Found ${list.length} leads`,
          `${list.length - dupCount} new · ${dupCount} already in Pipeline`
        );
      }
      await loadZones();
    } catch (err) {
      toast.error(
        'Area scan failed',
        err instanceof Error ? err.message : 'Discovery API unavailable. Try again.'
      );
    } finally {
      setScanning(false);
    }
  };

  const importLeadsList = async (toImport: DiscoveredMapLead[]) => {
    if (toImport.length === 0) return;
    setImporting(true);
    try {
      const batchId = globalThis.crypto.randomUUID();
      const importedAt = new Date().toISOString();
      const areaLabel = cityQuery.split(',')[0]?.trim() || 'Map Zone';
      const sourceLabel = source === 'google_maps' ? 'Google Maps' : 'OpenStreetMap';
      const mappedLeads: Lead[] = toImport.map((l) => {
        const origin =
          l.source === 'google_maps' || source === 'google_maps' ? 'google_maps' : 'osm_map';
        return {
          id: globalThis.crypto.randomUUID(),
          cin: '',
          companyName: l.companyName,
          founderName: 'Founder',
          email: l.email || '',
          domain: l.website
            ? l.website.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0]
            : undefined,
          phone: l.phone,
          website: l.website,
          locality: l.locality || cityQuery,
          rawCategory: l.rawCategory,
          sourceNotes: `Imported from ${origin === 'google_maps' ? 'Google Maps' : 'OpenStreetMap'} (${l.lat.toFixed(4)}, ${l.lng.toFixed(4)})`,
          contactChannel: l.email ? 'email_ready' : 'social_dm_only',
          crmStage: 'new',
          leadSource: origin,
          googleRating: l.rating,
          googleReviewsCount: l.userRatingCount,
          googleMapsUri: l.googleMapsUri,
          mapLat: l.lat,
          mapLng: l.lng,
          importBatchId: batchId,
          importFileName: `${sourceLabel} · ${areaLabel}`,
          importedAt,
          industry: l.industry,
          brandId: l.brandId,
          nicCode: l.brandId === 'exelth' ? '86909' : '62011',
          stateCode: 'WB',
          rocName: l.locality || areaLabel,
          authorizedCapital: 0,
          capitalTier: '<10L',
          score: l.score,
          status: 'pending',
          touchStage: 1,
        };
      });

      await commitImportedLeads(mappedLeads);
      toast.success(
        `Imported ${mappedLeads.length} lead(s) to Pipeline`,
        `Tagged as ${sourceLabel} · ${areaLabel} & synced with Supabase.`,
        { label: 'View in Pipeline →', href: '/pipeline' }
      );
      const importedSet = new Set(toImport.map((x) => x.id));
      setDiscovered((prev) =>
        prev.map((l) => (importedSet.has(l.id) ? { ...l, isDuplicate: true } : l))
      );
      setActiveSheetLead((prev) =>
        prev && importedSet.has(prev.id) ? { ...prev, isDuplicate: true } : prev
      );
      setSelectedIds((prev) => {
        const next = new Set(prev);
        importedSet.forEach((id) => next.delete(id));
        return next;
      });
    } catch (err) {
      toast.error('Import failed', err instanceof Error ? err.message : 'Could not import leads.');
    } finally {
      setImporting(false);
    }
  };

  const handleImportSelected = async () => {
    const toImport = discovered.filter((l) => selectedIds.has(l.id) && !l.isDuplicate);
    await importLeadsList(toImport);
  };

  const filteredLeads = useMemo(() => {
    const q = textFilter.trim().toLowerCase();
    return discovered.filter((l) => {
      if (hideDuplicates && l.isDuplicate) return false;
      if (source === 'google_maps') {
        if (minRatingFour && (typeof l.rating !== 'number' || l.rating < 4.0)) return false;
        if (onlyOpenNow && l.openNow !== true) return false;
      }
      if (q) {
        const hay = `${l.companyName} ${l.email || ''} ${l.phone || ''} ${l.website || ''} ${l.locality || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [discovered, textFilter, hideDuplicates, source, minRatingFour, onlyOpenNow]);

  const showGoogleRatingColumn =
    source === 'google_maps' || filteredLeads.some((l) => typeof l.rating === 'number');

  const handleSelectHistoryZone = (z: MapSearchZone) => {
    setCenter([z.centerLat, z.centerLng]);
    if (z.radiusMeters) setRadiusMeters(z.radiusMeters);
    setShapeType(z.shapeType);
    setCustomBounds(z.bounds || null);
    if (z.category) setCategory(z.category);
    if (z.areaName) setCityQuery(z.areaName);
    if (z.source === 'google_maps' || z.source === 'osm') {
      setSource(z.source);
    }
    if (z.skuTier) setSkuTier(z.skuTier);
    if (z.keyword !== undefined) setKeyword(z.keyword || '');
    setGeoSuggestions([]);

    if (Array.isArray(z.cachedLeads) && z.cachedLeads.length > 0) {
      const existingNames = new Set(
        pipelineLeads.map((p) => p.companyName.toLowerCase().trim()).filter(Boolean)
      );
      const restored = z.cachedLeads.map((l) => ({
        ...l,
        isDuplicate: l.isDuplicate || existingNames.has(l.companyName.toLowerCase().trim()),
      }));
      setDiscovered(restored);
      setSelectedIds(new Set(restored.filter((l) => !l.isDuplicate).map((l) => l.id)));
      toast.info('Loaded cached leads', `${restored.length} leads from ${z.areaName || z.category}`);
    } else {
      toast.info('Zone centered', `${z.areaName || z.category} — click Search this area to refresh`);
    }
  };

  const openLeadSheet = (lead: DiscoveredMapLead) => {
    setActiveSheetLead(lead);
    setSheetOpen(true);
  };

  const categories = activeBrand === 'exelth' ? EXELTH_CATEGORIES : EGOSTIX_CATEGORIES;
  const { widthKm, heightKm } = useMemo(() => {
    if (shapeType === 'rectangle' && selectedBounds) {
      const hKm = (selectedBounds.north - selectedBounds.south) * 111.32;
      const wKm =
        (selectedBounds.east - selectedBounds.west) *
        111.32 *
        Math.cos((center[0] * Math.PI) / 180);
      return {
        widthKm: Math.max(0.1, wKm).toFixed(1),
        heightKm: Math.max(0.1, hKm).toFixed(1),
      };
    }
    const dim = ((radiusMeters * 2) / 1000).toFixed(1);
    return { widthKm: dim, heightKm: dim };
  }, [shapeType, selectedBounds, center, radiusMeters]);

  return (
    <div className="w-full h-full flex flex-col lg:flex-row gap-3 min-h-[calc(100vh-5.5rem)]">
      {/* Mobile / Tablet Collapsible Lead Finder Trigger */}
      <div className="lg:hidden flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <MapPin className="h-4 w-4 text-[#2563eb] shrink-0" />
          <span className="text-xs font-bold text-[#0f172a]">Lead Finder</span>
          <span className="text-[11px] text-[#64748b] truncate">· {cityQuery}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setMobileRailOpen((v) => !v)}
          className="h-7 text-[11px] px-2.5 shrink-0"
        >
          <SlidersHorizontal className="h-3 w-3 mr-1" />
          {mobileRailOpen ? 'Hide Filters' : 'Filters & Search'}
        </Button>
      </div>

      {/* LEFT CONTROL RAIL */}
      <aside
        className={`${
          mobileRailOpen ? 'flex' : 'hidden lg:flex'
        } w-full lg:w-72 shrink-0 rounded-xl border border-[#e2e8f0] bg-white p-3.5 flex-col gap-3 lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto`}
      >
        <div className="shrink-0 flex items-center justify-between border-b border-[#f1f5f9] pb-2.5">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-[#2563eb]" />
            <span className="text-sm font-bold text-[#0f172a]">Lead Finder</span>
          </div>
          <Badge variant="outline" className="text-[10px] flex items-center gap-1">
            <BrandIcon brandId={activeBrand} size={11} />
            {activeBrand === 'exelth' ? 'Exelth' : 'Egostix'}
          </Badge>
        </div>

        {/* WHAT (shadcn/ui Select) */}
        <div className="shrink-0 space-y-1.5">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            What
          </label>
          <Select
            value={category}
            onValueChange={setCategory}
            disabled={activeBrand === 'exelth'}
          >
            <SelectTrigger>
              <SelectValue placeholder="Choose ICP category..." />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {source === 'google_maps' && (
            <div className="pt-1 space-y-1">
              <label className="text-[10px] font-semibold text-[#475569]">
                Custom Keyword (Places Text Search)
              </label>
              <Input
                className="h-8 text-xs"
                placeholder='e.g. "dermatology clinic"'
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* WHERE */}
        <div className="shrink-0 space-y-2">
          <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
            Where
          </label>
          <form onSubmit={handleCitySearch} className="flex gap-1.5">
            <Input
              className="h-9 text-xs"
              placeholder="City or town (e.g. Bidhannagar)..."
              value={cityQuery}
              onChange={(e) => setCityQuery(e.target.value)}
            />
            <Button
              type="submit"
              variant="outline"
              size="sm"
              disabled={searchingCity}
              className="h-9 px-3 text-xs"
            >
              {searchingCity ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Go'}
            </Button>
          </form>

          {geoSuggestions.length > 1 && (
            <div className="rounded-lg border border-blue-200 bg-blue-50/50 p-1.5 space-y-1">
              <div className="text-[10px] font-semibold text-[#1e40af] px-1">
                Confirm exact match ({geoSuggestions.length}):
              </div>
              {geoSuggestions.map((hit, idx) => (
                <button
                  key={`${hit.lat}-${hit.lng}-${idx}`}
                  type="button"
                  onClick={() => {
                    setCenter([hit.lat, hit.lng]);
                    setCustomBounds(null);
                    setCityQuery(hit.shortName);
                    setGeoSuggestions([]);
                    toast.info('Map centered', hit.displayName);
                  }}
                  className="w-full text-left rounded px-2 py-1 text-[11px] hover:bg-white text-[#0f172a] transition-colors"
                >
                  <div className="font-semibold truncate">{hit.shortName}</div>
                  <div className="text-[10px] text-[#64748b] truncate">{hit.displayName}</div>
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-[11px] text-[#475569]">
            <span>
              {shapeType === 'rectangle'
                ? `Rectangle · ${widthKm} × ${heightKm} km`
                : `Circle · ${(radiusMeters / 1000).toFixed(1)} km`}
            </span>
            <div className="inline-flex rounded-md border border-[#e2e8f0] bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setShapeType('rectangle')}
                title="Rectangle zone"
                className={`p-1 rounded ${
                  shapeType === 'rectangle' ? 'bg-white text-[#2563eb] shadow-2xs' : 'text-[#64748b]'
                }`}
              >
                <Square className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setShapeType('circle');
                  setCustomBounds(null);
                }}
                title="Circle zone"
                className={`p-1 rounded ${
                  shapeType === 'circle' ? 'bg-white text-[#2563eb] shadow-2xs' : 'text-[#64748b]'
                }`}
              >
                <Circle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <input
            type="range"
            min={500}
            max={5000}
            step={250}
            value={radiusMeters}
            onChange={(e) => {
              setRadiusMeters(Number(e.target.value));
              setCustomBounds(null);
            }}
            className={`w-full ${activeBrand === 'exelth' ? 'accent-emerald-600' : 'accent-[#2563eb]'}`}
          />
        </div>

        {/* SOURCE (shadcn/ui Select: OpenStreetMap + Google Maps) */}
        <div className="shrink-0 space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-bold uppercase tracking-wider text-[#64748b]">
              Source
            </label>
            {source === 'google_maps' && (
              <Badge
                variant="outline"
                className={
                  googleMapsConfigured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 text-[9px]'
                    : 'bg-amber-50 text-amber-700 border-amber-200 text-[9px]'
                }
              >
                {googleMapsConfigured ? 'API Key Ready' : 'Needs .env Key'}
              </Badge>
            )}
          </div>
          <Select
            value={source}
            onValueChange={(v) => {
              const next = v as 'osm' | 'google_maps';
              setSource(next);
              if (next === 'osm') {
                setMinRatingFour(false);
                setOnlyOpenNow(false);
              }
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="osm">OpenStreetMap (Free)</SelectItem>
              <SelectItem value="google_maps">Google Maps (Places + JS UI)</SelectItem>
            </SelectContent>
          </Select>

          {source === 'osm' ? (
            <p className="text-[10px] text-[#64748b] leading-relaxed">
              Free OpenStreetMap (Overpass) — zero API quota burned. Shows contacts contributors added.
            </p>
          ) : (
            <div className="space-y-2.5 pt-1">
              {/* SKU Tier Toggle */}
              <div className="space-y-1">
                <label className="text-[10px] font-semibold text-[#475569]">
                  Places API SKU Tier
                </label>
                <Select
                  value={skuTier}
                  onValueChange={(v) => setSkuTier(v as GooglePlacesSkuTier)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <span>
                      {skuTier === 'enterprise'
                        ? 'Enterprise (Phone, Web, Rating · 1k/mo)'
                        : 'Pro (Name, Address, Coords · 5k/mo)'}
                    </span>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="enterprise">
                      Enterprise (Phone, Web, Rating · 1k/mo)
                    </SelectItem>
                    <SelectItem value="pro">
                      Pro (Name, Address, Coords · 5k/mo)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Shared API Key Credit & Quota Meter */}
              {usageSummary && (() => {
                const activeSku =
                  skuTier === 'pro' ? usageSummary.pro : usageSummary.enterprise;
                const pct = Math.min(
                  100,
                  Math.round((activeSku.totalBurned / activeSku.freeCap) * 100)
                );
                const mapPct = Math.min(
                  100,
                  Math.round(
                    (usageSummary.mapLoads.totalBurned / usageSummary.mapLoads.freeCap) * 100
                  )
                );
                return (
                  <div className="rounded-lg border border-[#e2e8f0] bg-slate-50/80 p-2.5 space-y-2 text-[10px]">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#0f172a] inline-flex items-center gap-1">
                        <Gauge className="h-3 w-3 text-[#2563eb]" />
                        {skuTier === 'pro' ? 'Places Pro' : 'Places Enterprise'} Credits
                      </span>
                      <span className="font-mono font-semibold text-[#0f172a]">
                        {activeSku.remainingFree} left
                      </span>
                    </div>
                    <Progress value={pct} />
                    <div className="flex items-center justify-between text-[#64748b]">
                      <span>
                        Burned: {activeSku.totalBurned}/{activeSku.freeCap}
                        {activeSku.externalOffset > 0
                          ? ` (${activeSku.appCalls} app + ${activeSku.externalOffset} other)`
                          : ''}
                      </span>
                      {activeSku.overageCalls > 0 && (
                        <span className="text-rose-600 font-semibold">
                          +${activeSku.estimatedOverageUsd.toFixed(2)}
                        </span>
                      )}
                    </div>

                    <div className="pt-1 border-t border-[#e2e8f0]/80 space-y-1">
                      <div className="flex items-center justify-between text-[#475569]">
                        <span>Dynamic Map Loads</span>
                        <span className="font-mono">
                          {usageSummary.mapLoads.totalBurned}/{usageSummary.mapLoads.freeCap}
                        </span>
                      </div>
                      <Progress value={mapPct} />
                    </div>

                    <button
                      type="button"
                      onClick={() => setUsageDialogOpen(true)}
                      className="w-full mt-1 inline-flex items-center justify-center gap-1 rounded border border-[#e2e8f0] bg-white px-2 py-1 text-[10px] font-medium text-[#334155] hover:bg-slate-50 transition-colors"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      Adjust Other App Usage
                    </button>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Primary CTA with Loading Spinner */}
        <Button
          onClick={handleScanZone}
          disabled={scanning}
          className={`shrink-0 w-full h-9 text-white text-xs font-semibold ${
            activeBrand === 'exelth'
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-[#2563eb] hover:bg-[#1d4ed8]'
          }`}
        >
          {scanning ? (
            <>
              <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              Scanning {source === 'google_maps' ? 'Google Maps' : 'OpenStreetMap'}...
            </>
          ) : (
            <>
              <Search className="h-3.5 w-3.5 mr-1.5" />
              Search this area
            </>
          )}
        </Button>

        {/* SEARCHES (History) */}
        <div className="shrink-0 space-y-2 pt-2 border-t border-[#f1f5f9]">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#64748b] flex items-center gap-1.5">
            <History className="h-3 w-3" />
            Searches ({zones.length})
          </div>
          <div className="min-h-[150px] max-h-[240px] overflow-y-auto space-y-1.5 pr-1">
            {zones.length === 0 ? (
              <p className="text-[11px] text-[#94a3b8]">No past searches yet.</p>
            ) : (
              zones.slice(0, 12).map((z) => {
                const isGoogle =
                  z.source === 'google_maps' ||
                  z.cachedLeads?.some((l) => l.source === 'google_maps' || l.id.startsWith('gmaps-'));
                return (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => handleSelectHistoryZone(z)}
                    className="w-full text-left rounded-lg border border-[#e2e8f0] bg-slate-50/70 px-2.5 py-2 hover:bg-slate-100 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5 text-[11px]">
                      <span className="font-semibold text-[#0f172a] truncate">
                        {z.areaName ? `${z.areaName} · ${z.category}` : z.category}
                      </span>
                      <span className="font-mono text-[10px] text-[#64748b] shrink-0">
                        {z.foundCount}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-1.5 text-[10px] text-[#64748b]">
                      <div className="inline-flex items-center gap-1 min-w-0">
                        <span
                          className={`inline-flex items-center rounded px-1.5 py-0.5 text-[9px] font-semibold border ${
                            isGoogle
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                          }`}
                        >
                          {isGoogle ? 'Google Maps' : 'OSM'}
                        </span>
                        {isGoogle && z.skuTier && (
                          <span className="text-[9px] uppercase font-medium text-[#64748b]">
                            {z.skuTier}
                          </span>
                        )}
                      </div>
                      <span className="truncate">
                        {z.shapeType} · {new Date(z.searchedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </aside>

      {/* RIGHT WORKSPACE: Full-Height Map + Leads Table */}
      <div className="flex-1 min-w-0 flex flex-col gap-3 h-full">
        {/* Top Filter & View Switcher Bar */}
        <div className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="h-3.5 w-3.5 text-[#94a3b8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                className="h-8 pl-8 text-xs"
                placeholder="Filter discovered leads..."
                value={textFilter}
                onChange={(e) => setTextFilter(e.target.value)}
              />
            </div>

            <button
              type="button"
              onClick={() => setHideDuplicates((v) => !v)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                hideDuplicates
                  ? 'bg-[#0f172a] border-[#0f172a] text-white'
                  : 'bg-white border-[#e2e8f0] text-[#475569] hover:bg-slate-50'
              }`}
            >
              New only
            </button>

            {source === 'google_maps' && (
              <>
                <button
                  type="button"
                  onClick={() => setMinRatingFour((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                    minRatingFour
                      ? 'bg-amber-500 border-amber-600 text-white'
                      : 'bg-white border-[#e2e8f0] text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  <Star className="h-3 w-3" />
                  4.0+ Rating
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyOpenNow((v) => !v)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap ${
                    onlyOpenNow
                      ? 'bg-emerald-600 border-emerald-700 text-white'
                      : 'bg-white border-[#e2e8f0] text-[#475569] hover:bg-slate-50'
                  }`}
                >
                  Open now
                </button>
              </>
            )}
          </div>

          {/* Map | Split | List Switcher */}
          <div className="inline-flex rounded-lg border border-[#e2e8f0] bg-slate-50 p-0.5 shrink-0">
            {(
              [
                { id: 'map', label: 'Map', icon: MapIcon },
                { id: 'split', label: 'Split', icon: Columns2 },
                { id: 'list', label: 'List', icon: List },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setLayoutMode(m.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                    layoutMode === m.id
                      ? 'bg-white text-[#0f172a] shadow-2xs'
                      : 'text-[#64748b] hover:text-[#0f172a]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Map Canvas + Loading Overlay */}
        {layoutMode !== 'list' && (
          <div className={`relative ${layoutMode === 'map' ? 'flex-1 min-h-[460px]' : 'h-[46%] min-h-[280px]'}`}>
            {source === 'google_maps' ? (
              <GoogleMapCanvas
                activeBrand={activeBrand}
                center={center}
                shapeType={shapeType}
                radiusMeters={radiusMeters}
                selectedBounds={selectedBounds}
                zones={zones}
                discoveredLeads={filteredLeads}
                heightClass="h-full"
                onMapLoaded={handleGoogleMapLoaded}
                onSelectCenter={handleMapSelectCenter}
                onCustomBounds={handleMapCustomBounds}
                onSelectCircle={handleMapSelectCircle}
              />
            ) : (
              <OsmMapCanvas
                activeBrand={activeBrand}
                center={center}
                shapeType={shapeType}
                radiusMeters={radiusMeters}
                selectedBounds={selectedBounds}
                zones={zones}
                discoveredLeads={filteredLeads}
                heightClass="h-full"
                onSelectCenter={handleMapSelectCenter}
                onCustomBounds={handleMapCustomBounds}
                onSelectCircle={handleMapSelectCircle}
              />
            )}

            {scanning && (
              <div className="absolute inset-0 z-[500] rounded-xl bg-white/70 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2">
                <Loader2 className="h-7 w-7 animate-spin text-[#2563eb]" />
                <p className="text-xs font-semibold text-[#0f172a]">
                  Scanning {source === 'google_maps' ? 'Google Maps Places' : 'OpenStreetMap'}...
                </p>
                <p className="text-[11px] text-[#64748b]">
                  Filtering by {category} &amp; checking Pipeline duplicates
                </p>
              </div>
            )}
          </div>
        )}

        {/* Scored Results Table (Double-click or Right-click to open right-side Sheet) */}
        {layoutMode !== 'map' && (
          <div className="flex-1 min-h-[220px] rounded-xl border border-[#e2e8f0] bg-white overflow-hidden flex flex-col">
            <div className="px-4 py-2 border-b border-[#f1f5f9] flex flex-wrap items-center justify-between gap-2 bg-[#f8fafc] shrink-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-[#0f172a]">
                  {filteredLeads.length} leads
                </span>
                <span className="text-[#64748b]">
                  · Double-click or right-click any row to inspect
                </span>
              </div>
              <Button
                size="sm"
                disabled={importing || selectedIds.size === 0}
                onClick={handleImportSelected}
                className="h-8 text-xs whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5 mr-1.5" />
                {importing ? 'Importing...' : `Import Selected (${selectedIds.size})`}
              </Button>
            </div>

            <div className="flex-1 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-8">
                      <input
                        type="checkbox"
                        aria-label="Select all new leads"
                        checked={
                          filteredLeads.some((l) => !l.isDuplicate) &&
                          filteredLeads
                            .filter((l) => !l.isDuplicate)
                            .every((l) => selectedIds.has(l.id))
                        }
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedIds(
                              new Set(filteredLeads.filter((l) => !l.isDuplicate).map((l) => l.id))
                            );
                          } else {
                            setSelectedIds(new Set());
                          }
                        }}
                        className="rounded border-slate-300"
                      />
                    </TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Contact</TableHead>
                    <TableHead>Website</TableHead>
                    {showGoogleRatingColumn && <TableHead>Rating</TableHead>}
                    <TableHead className="w-28">Score</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {scanning ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <TableRow key={i}>
                        <TableCell><Skeleton className="h-4 w-4" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-44" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                        <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                        {showGoogleRatingColumn && (
                          <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                        )}
                        <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                        <TableCell><Skeleton className="h-5 w-14 rounded-full" /></TableCell>
                      </TableRow>
                    ))
                  ) : filteredLeads.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={showGoogleRatingColumn ? 7 : 6}
                        className="text-center py-10 text-xs text-[#64748b]"
                      >
                        Click <strong>Search this area</strong> on the left to discover businesses.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredLeads.map((lead) => (
                      <TableRow
                        key={lead.id}
                        onDoubleClick={() => openLeadSheet(lead)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          openLeadSheet(lead);
                        }}
                        className="cursor-pointer hover:bg-slate-50/90 transition-colors"
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            disabled={lead.isDuplicate}
                            checked={selectedIds.has(lead.id)}
                            onChange={(e) => {
                              const next = new Set(selectedIds);
                              if (e.target.checked) next.add(lead.id);
                              else next.delete(lead.id);
                              setSelectedIds(next);
                            }}
                            className="rounded border-slate-300"
                          />
                        </TableCell>
                        <TableCell>
                          <div className="font-semibold text-xs text-[#0f172a]">
                            {lead.companyName}
                          </div>
                          <div className="text-[11px] text-[#64748b]">
                            {lead.rawCategory} {lead.locality ? `· ${lead.locality}` : ''}
                          </div>
                        </TableCell>
                        <TableCell className="text-[11px] space-y-0.5">
                          {lead.email && (
                            <div className="flex items-center gap-1 text-emerald-700 font-mono">
                              <Mail className="h-3 w-3 shrink-0" />
                              {lead.email}
                            </div>
                          )}
                          {lead.phone && (
                            <div className="flex items-center gap-1 text-[#334155] font-mono">
                              <Phone className="h-3 w-3 shrink-0" />
                              {lead.phone}
                            </div>
                          )}
                          {!lead.email && !lead.phone && (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-[11px]" onClick={(e) => e.stopPropagation()}>
                          {lead.website ? (
                            <a
                              href={lead.website}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-[#2563eb] hover:underline max-w-[160px] truncate"
                            >
                              <Globe className="h-3 w-3 shrink-0" />
                              <span className="truncate">{lead.website.replace(/^https?:\/\//, '')}</span>
                              <ExternalLink className="h-2.5 w-2.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        {showGoogleRatingColumn && (
                          <TableCell className="text-[11px] whitespace-nowrap">
                            {typeof lead.rating === 'number' ? (
                              <div className="flex items-center gap-1.5">
                                <span className="inline-flex items-center gap-0.5 font-semibold text-amber-600">
                                  <Star className="h-3 w-3 fill-amber-400 text-amber-500" />
                                  {lead.rating.toFixed(1)}
                                </span>
                                {typeof lead.userRatingCount === 'number' && (
                                  <span className="text-[#64748b] text-[10px]">
                                    ({lead.userRatingCount})
                                  </span>
                                )}
                                {typeof lead.openNow === 'boolean' && (
                                  <span
                                    className={`text-[10px] font-medium ${
                                      lead.openNow ? 'text-emerald-600' : 'text-rose-500'
                                    }`}
                                  >
                                    · {lead.openNow ? 'Open' : 'Closed'}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </TableCell>
                        )}
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Progress value={lead.score} className="w-14" />
                            <span className="text-[11px] font-mono font-semibold text-[#0f172a]">
                              {lead.score}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          {lead.isDuplicate ? (
                            <Badge
                              variant="outline"
                              className="bg-violet-50 text-violet-700 border-violet-200 text-[10px] whitespace-nowrap"
                            >
                              In Pipeline
                            </Badge>
                          ) : (
                            <Badge
                              variant="outline"
                              className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] whitespace-nowrap"
                            >
                              New
                            </Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        )}
      </div>

      {/* Right-Side Lead Profile Sheet */}
      <MapLeadSheet
        lead={activeSheetLead}
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        importing={importing}
        onImportLead={(l) => void importLeadsList([l])}
      />

      {/* Shared Google Maps Usage & Offset Dialog */}
      <GoogleUsageDialog
        open={usageDialogOpen}
        onOpenChange={setUsageDialogOpen}
        usage={usageSummary}
        onSaved={(next) => {
          setUsageSummary(next);
          toast.success('Shared usage updated', 'Google Maps quota ledger synced.');
        }}
      />
    </div>
  );
}
