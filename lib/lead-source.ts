import { Lead, LeadSourceOrigin } from './types';

export function inferLeadSource(lead: Partial<Lead>): LeadSourceOrigin {
  if (
    lead.leadSource === 'excel_csv' ||
    lead.leadSource === 'osm_map' ||
    lead.leadSource === 'google_maps' ||
    lead.leadSource === 'manual'
  ) {
    return lead.leadSource;
  }

  const notes = String(lead.sourceNotes || '').toLowerCase();
  const file = String(lead.importFileName || '').toLowerCase();

  if (notes.includes('imported from google maps') || file.startsWith('google maps')) {
    return 'google_maps';
  }
  if (notes.includes('imported from openstreetmap') || file.startsWith('openstreetmap')) {
    return 'osm_map';
  }
  if (/\.(xlsx|xls|csv)$/i.test(file) || Boolean(lead.sheetName?.trim())) {
    return 'excel_csv';
  }

  return 'manual';
}

export function normalizeLegacyLeadOrigin(lead: Lead): Lead {
  const source = inferLeadSource(lead);
  let nextFileName = lead.importFileName;

  if ((!nextFileName || nextFileName === 'Manual Import') && source === 'google_maps') {
    const areaHint = lead.locality?.split(',').slice(-3, -2)[0]?.trim() || 'Map Zone';
    nextFileName = `Google Maps · ${areaHint}`;
  } else if ((!nextFileName || nextFileName === 'Manual Import') && source === 'osm_map') {
    const areaHint = lead.locality?.split(',').slice(-2, -1)[0]?.trim() || 'Map Zone';
    nextFileName = `OpenStreetMap · ${areaHint}`;
  }

  let nextLat = lead.mapLat;
  let nextLng = lead.mapLng;
  if ((nextLat === undefined || nextLng === undefined) && lead.sourceNotes) {
    const m = lead.sourceNotes.match(/\((-?\d+\.\d+),\s*(-?\d+\.\d+)\)/);
    if (m) {
      nextLat = Number(m[1]);
      nextLng = Number(m[2]);
    }
  }

  return {
    ...lead,
    leadSource: source,
    importFileName: nextFileName,
    ...(nextLat !== undefined ? { mapLat: nextLat } : {}),
    ...(nextLng !== undefined ? { mapLng: nextLng } : {}),
  };
}

export interface LeadOriginMeta {
  origin: LeadSourceOrigin;
  label: string;
  shortLabel: string;
  badgeClass: string;
}

export function getLeadOriginMeta(lead: Partial<Lead>): LeadOriginMeta {
  const origin = inferLeadSource(lead);
  switch (origin) {
    case 'excel_csv':
      return {
        origin,
        label: 'Excel / CSV',
        shortLabel: 'Excel',
        badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'osm_map':
      return {
        origin,
        label: 'OpenStreetMap',
        shortLabel: 'OSM',
        badgeClass: 'bg-indigo-50 text-indigo-800 border-indigo-200',
      };
    case 'google_maps':
      return {
        origin,
        label: 'Google Maps',
        shortLabel: 'G-Maps',
        badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
      };
    default:
      return {
        origin: 'manual',
        label: 'Manual Entry',
        shortLabel: 'Manual',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
      };
  }
}
