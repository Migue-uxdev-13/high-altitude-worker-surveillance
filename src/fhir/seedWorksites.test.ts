import type { Location, Organization } from 'fhir/r4';
import { describe, expect, it } from 'vitest';
import { isValidRut } from '@/domain/rut';
import { COMPANY_ROLE_SYSTEM, COMPANY_RUT_SYSTEM, WORKSITE_IDENTIFIER_SYSTEM } from './profiles';
import { buildSeedTransaction, SEED_COMPANIES, SEED_WORKSITES } from './seedWorksites';
import { PROJECT_TAG_SYSTEM } from './tags';

describe('worksite seed', () => {
  const b = buildSeedTransaction();
  const orgs = (b.entry ?? []).filter((e) => e.resource?.resourceType === 'Organization');
  const locs = (b.entry ?? []).filter((e) => e.resource?.resourceType === 'Location');

  it('has 4 companies and 5 worksites between 3,000 and 5,600 m, one at 5,500 m or more (FR-001)', () => {
    expect(orgs).toHaveLength(4);
    expect(locs).toHaveLength(5);
    const altitudes = SEED_WORKSITES.map((w) => w.altitude);
    expect(Math.min(...altitudes)).toBeGreaterThanOrEqual(3000);
    expect(Math.max(...altitudes)).toBeLessThanOrEqual(5600);
    expect(altitudes.some((a) => a >= 5500)).toBe(true);
  });

  it('is idempotent: every entry is a conditional create by identifier (FR-002)', () => {
    for (const e of orgs) {
      const o = e.resource as Organization;
      expect(e.request?.ifNoneExist).toBe(
        `identifier=${COMPANY_RUT_SYSTEM}|${o.identifier?.[0]?.value}`,
      );
    }
    for (const e of locs) {
      const l = e.resource as Location;
      expect(e.request?.ifNoneExist).toBe(
        `identifier=${WORKSITE_IDENTIFIER_SYSTEM}|${l.identifier?.[0]?.value}`,
      );
    }
  });

  it('tags everything as seed and uses fictitious valid RUTs with a role', () => {
    for (const e of b.entry ?? [])
      expect(e.resource?.meta?.tag?.[0]).toEqual({ system: PROJECT_TAG_SYSTEM, code: 'seed' });
    for (const c of SEED_COMPANIES) expect(isValidRut(c.rut), c.rut).toBe(true);
    for (const e of orgs)
      expect((e.resource as Organization).type?.[0]?.coding?.[0]?.system).toBe(COMPANY_ROLE_SYSTEM);
  });

  it('links each worksite to its principal company with altitude in metres', () => {
    for (const e of locs) {
      const l = e.resource as Location;
      const principal = orgs.find((o) => o.fullUrl === l.managingOrganization?.reference);
      expect(principal, l.name).toBeDefined();
      expect((principal?.resource as Organization).type?.[0]?.coding?.[0]?.code).toBe('principal');
      expect(l.position?.altitude).toBeGreaterThan(0);
    }
    expect(new Set(locs.map((e) => e.fullUrl)).size).toBe(5);
  });

  it('includes Cima Blanca at 5,600 m for the extreme altitude case (spec 010 FR-004)', () => {
    const cima = locs.find((e) => (e.resource as Location).name === 'Cima Blanca');
    expect((cima?.resource as Location).position?.altitude).toBe(5600);
    expect(cima?.request?.ifNoneExist).toBe(`identifier=${WORKSITE_IDENTIFIER_SYSTEM}|cima-blanca`);
  });
});
