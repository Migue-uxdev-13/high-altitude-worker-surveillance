import type { Bundle, BundleEntry, Location, Organization } from 'fhir/r4';
import {
  COMPANY_ROLE_SYSTEM,
  COMPANY_ROLES,
  COMPANY_RUT_SYSTEM,
  WORKSITE_IDENTIFIER_SYSTEM,
  type CompanyRole,
} from './profiles';
import { projectTag } from './tags';

/**
 * Fictitious companies and worksites loaded by `npm run seed` (spec 006 research R4, spec 010).
 * Idempotent: every entry is a conditional create by identifier. Names, RUTs and coordinates are
 * invented (constitution VI). The worksite above 5,500 m exercises the SEREMI notice (D18).
 */

export interface SeedCompany {
  key: string;
  name: string;
  rut: string;
  role: CompanyRole;
}
export interface SeedWorksite {
  key: string;
  name: string;
  altitude: number;
  latitude: number;
  longitude: number;
  principal: string;
}

export const SEED_COMPANIES: readonly SeedCompany[] = [
  { key: 'minera-altiplano', name: 'Minera Altiplano', rut: '76100001-2', role: 'principal' },
  {
    key: 'minera-del-salar',
    name: 'Compañía Minera del Salar',
    rut: '76100002-0',
    role: 'principal',
  },
  { key: 'servicios-andinos', name: 'Servicios Andinos', rut: '77200003-0', role: 'contractor' },
  { key: 'transportes-puna', name: 'Transportes Puna', rut: '77200004-9', role: 'contractor' },
];

export const SEED_WORKSITES: readonly SeedWorksite[] = [
  {
    key: 'pampa-norte',
    name: 'Pampa Norte',
    altitude: 3100,
    latitude: -21.5123,
    longitude: -69.1045,
    principal: 'minera-altiplano',
  },
  {
    key: 'cerro-alto',
    name: 'Cerro Alto',
    altitude: 4200,
    latitude: -21.0412,
    longitude: -68.2531,
    principal: 'minera-altiplano',
  },
  {
    key: 'salar-blanco',
    name: 'Salar Blanco',
    altitude: 3800,
    latitude: -20.9876,
    longitude: -68.6012,
    principal: 'minera-del-salar',
  },
  {
    key: 'cumbre-andina',
    name: 'Cumbre Andina',
    altitude: 5520,
    latitude: -21.7834,
    longitude: -68.1427,
    principal: 'minera-del-salar',
  },
  {
    // Extreme altitude case of the brief §8 (spec 010 FR-004)
    key: 'cima-blanca',
    name: 'Cima Blanca',
    altitude: 5600,
    latitude: -21.8521,
    longitude: -68.0913,
    principal: 'minera-del-salar',
  },
];

/** Stable fake UUID per key, so references inside the transaction resolve. */
function uuidFor(key: string): string {
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hex = h.toString(16).padStart(8, '0');
  return `${hex}-0000-4000-8000-${hex.padStart(12, '0')}`;
}

const orgUrl = (key: string) => `urn:uuid:${uuidFor(`org-${key}`)}`;

export function seedOrganization(c: SeedCompany): Organization {
  return {
    resourceType: 'Organization',
    meta: { tag: [projectTag('seed')] },
    identifier: [{ system: COMPANY_RUT_SYSTEM, value: c.rut }],
    active: true,
    type: [
      { coding: [{ system: COMPANY_ROLE_SYSTEM, code: c.role, display: COMPANY_ROLES[c.role] }] },
    ],
    name: c.name,
  };
}

export function seedLocation(w: SeedWorksite): Location {
  return {
    resourceType: 'Location',
    meta: { tag: [projectTag('seed')] },
    identifier: [{ system: WORKSITE_IDENTIFIER_SYSTEM, value: w.key }],
    status: 'active',
    mode: 'instance',
    name: w.name,
    physicalType: {
      coding: [
        {
          system: 'http://terminology.hl7.org/CodeSystem/location-physical-type',
          code: 'si',
          display: 'Site',
        },
      ],
    },
    // Altitude in metres (WGS84/KML semantics, fhir-modeling-decisions.md §B)
    position: { latitude: w.latitude, longitude: w.longitude, altitude: w.altitude },
    managingOrganization: { reference: orgUrl(w.principal) },
  };
}

/** One transaction: companies first (worksites reference them), all conditional creates. */
export function buildSeedTransaction(): Bundle {
  const companies: BundleEntry[] = SEED_COMPANIES.map((c) => ({
    fullUrl: orgUrl(c.key),
    resource: seedOrganization(c),
    request: {
      method: 'POST',
      url: 'Organization',
      ifNoneExist: `identifier=${COMPANY_RUT_SYSTEM}|${c.rut}`,
    },
  }));
  const worksites: BundleEntry[] = SEED_WORKSITES.map((w) => ({
    fullUrl: `urn:uuid:${uuidFor(`loc-${w.key}`)}`,
    resource: seedLocation(w),
    request: {
      method: 'POST',
      url: 'Location',
      ifNoneExist: `identifier=${WORKSITE_IDENTIFIER_SYSTEM}|${w.key}`,
    },
  }));
  return { resourceType: 'Bundle', type: 'transaction', entry: [...companies, ...worksites] };
}
