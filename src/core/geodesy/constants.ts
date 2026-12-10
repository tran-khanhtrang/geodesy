import type { EllipsoidDefinition } from '../../domain/models/crs.ts';

/**
 * Numerical precision policy for Phase 00+.
 * Standard JavaScript/TypeScript `number` uses IEEE-754 binary64 (~15–17 significant decimal digits).
 * Never conflate display precision with measurement accuracy.
 */
export const NUMERICAL_POLICY = {
  floatingPointFormat: 'IEEE-754 binary64',
  latitudeBoundsDeg: { min: -90, max: 90 },
  longitudeBoundsDeg: { min: -180, max: 180 },
} as const;

/**
 * Standard WGS 84 reference ellipsoid definition (defining parameters only).
 * National datum transformation parameters (e.g., VN-2000 7-parameter sets)
 * are intentionally NOT hardcoded in Phase 00 until authoritative provenance
 * and verification benchmarks are established in Phase 02.
 */
export const WGS84_ELLIPSOID: EllipsoidDefinition = {
  code: 'EPSG:7030',
  name: 'WGS 84',
  semiMajorAxisMeters: 6378137.0,
  inverseFlattening: 298.257223563,
  provenance: {
    source: 'NGA.STND.0036_1.0.0_WGS84 (World Geodetic System 1984)',
    verified: true,
    applicability: 'Global geodetic reference ellipsoid',
  },
};
