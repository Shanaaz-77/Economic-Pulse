/**
 * Authoritative geographic metadata catalog mapping all 37 Official Survey of India
 * vector boundaries in indiaMapSvgData.js to ISO 3166-2:IN codes, administrative levels,
 * and structural discontinuity disclosures (no synthetic economic figures).
 */

import { INDIA_SVG_STATES } from './indiaMapSvgData.js';

const UNION_TERRITORY_IDS = new Set(['an', 'ch', 'dn', 'dd', 'dl', 'jk', 'la', 'ld', 'py']);

const DISPLAY_NAME_OVERRIDES = {
  an: 'Andaman & Nicobar Islands',
  dn: 'Dadra & Nagar Haveli',
  dd: 'Daman & Diu',
  dl: 'Delhi (NCT)',
};

const STRUCTURAL_NOTES = {
  ap: 'Pre-2014 Andhra Pradesh aggregates are structurally discontinuous following the June 2, 2014 Telangana bifurcation.',
  tg: 'Formed on June 2, 2014; comparable state series begin from FY 2014-15 onward.',
  jk: 'Reorganized under the Jammu and Kashmir Reorganisation Act, 2019 (effective October 31, 2019).',
  la: 'Formed as a separate Union Territory on October 31, 2019; pre-2019 history sits inside erstwhile Jammu & Kashmir.',
  dn: 'Merged administratively with Daman & Diu into the single UT of Dadra & Nagar Haveli and Daman & Diu (IN-DH) on January 26, 2020; Survey polygon preserved individually.',
  dd: 'Merged administratively with Dadra & Nagar Haveli into the single UT of Dadra & Nagar Haveli and Daman & Diu (IN-DH) on January 26, 2020; Survey polygon preserved individually.',
};

export const INDIA_STATES_CATALOG = INDIA_SVG_STATES.map((st) => {
  const isUt = UNION_TERRITORY_IDS.has(st.id);
  const name = DISPLAY_NAME_OVERRIDES[st.id] || st.name;
  const isoCode = `IN-${st.code.toUpperCase()}`;
  return {
    id: st.id,
    code: st.code.toUpperCase(),
    regionCode: isoCode,
    name,
    rawSvgName: st.name,
    level: isUt ? 'Union Territory' : 'State',
    isUnionTerritory: isUt,
    centroid: st.centroid,
    path: st.path,
    structuralNote: STRUCTURAL_NOTES[st.id] || null,
  };
});

export const INDIA_STATE_BY_ID = Object.fromEntries(
  INDIA_STATES_CATALOG.map((item) => [item.id, item])
);

export const INDIA_STATE_BY_REGION_CODE = Object.fromEntries(
  INDIA_STATES_CATALOG.map((item) => [item.regionCode, item])
);

export const PRIORITY_DB_STATE_CODES = new Set(['IN-AP', 'IN-TG', 'IN-TN', 'IN-KA', 'IN-MH']);

export function resolveStateIdFromSelection(value) {
  if (!value) return 'mh';
  const normalized = String(value).trim();
  const upper = normalized.toUpperCase();
  const lower = normalized.toLowerCase();
  if (INDIA_STATE_BY_ID[lower]) return lower;
  if (INDIA_STATE_BY_REGION_CODE[upper]) return INDIA_STATE_BY_REGION_CODE[upper].id;
  if (INDIA_STATE_BY_REGION_CODE[`IN-${upper}`]) return INDIA_STATE_BY_REGION_CODE[`IN-${upper}`].id;
  const byName = INDIA_STATES_CATALOG.find((s) => s.name.toLowerCase() === lower);
  return byName ? byName.id : 'mh';
}
