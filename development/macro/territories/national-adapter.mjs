/**
 * Explicit adapter from the owner-approved territory registry to the national
 * macro simulator. A production caller must provide a reviewed baseline for
 * every one of the 296 districts. This adapter never infers population,
 * economic scale or electoral assignment from territory names or stations.
 */
import { createNationalState } from '../national.mjs';
import { createDistrictRegions } from './registry.mjs';

export const NATIONAL_TERRITORY_ADAPTER_SCHEMA = 'xile-national-territory/1';

export function createApprovedTerritoryNationalState({ baseline, ...options } = {}) {
  if (baseline === undefined || baseline === null) throw new TypeError('approved territory baseline is required');
  const regions = createDistrictRegions({ baseline });
  return createNationalState({ ...options, territoryMode: 'approved-district', districtBaseline: baseline, regions });
}
