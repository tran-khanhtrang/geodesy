import type { CrsPreset } from './crsRegistry.ts';

export interface NamedGeographicPair {
  readonly kind: 'geographic';
  readonly longitudeDeg: number;
  readonly latitudeDeg: number;
}

export interface NamedProjectedPair {
  readonly kind: 'projected';
  readonly eastingM: number;
  readonly northingM: number;
  /** Vietnamese surveying convention: X = Northing (North / Bắc). */
  readonly vietnameseXNorthingM: number;
  /** Vietnamese surveying convention: Y = Easting (East / Đông). */
  readonly vietnameseYEastingM: number;
}

export type NamedCoordinatePair = NamedGeographicPair | NamedProjectedPair;

/**
 * Converts named domain coordinates into Proj4js tuple order:
 * ALWAYS [longitudeDeg, latitudeDeg] for geographic CRS
 * and [eastingM, northingM] for projected CRS, regardless of official EPSG axis order
 * or Vietnamese X=North / Y=East display notation.
 */
export function toProj4Tuple(
  input: NamedCoordinatePair,
): readonly [number, number] {
  if (input.kind === 'geographic') {
    return [input.longitudeDeg, input.latitudeDeg];
  }
  return [input.eastingM, input.northingM];
}

/**
 * Converts a Proj4js output tuple ([lon, lat] or [E, N]) back into explicit
 * named coordinates, explicitly attaching Vietnamese X=Northing / Y=Easting fields.
 */
export function fromProj4Tuple(
  tuple: readonly [number, number],
  targetCrs: CrsPreset,
): NamedCoordinatePair {
  const [first, second] = tuple;
  if (targetCrs.kind === 'geographic') {
    return {
      kind: 'geographic',
      longitudeDeg: Object.is(first, -0) ? 0 : first,
      latitudeDeg: Object.is(second, -0) ? 0 : second,
    };
  }
  const eastingM = Object.is(first, -0) ? 0 : first;
  const northingM = Object.is(second, -0) ? 0 : second;
  return {
    kind: 'projected',
    eastingM,
    northingM,
    vietnameseXNorthingM: northingM,
    vietnameseYEastingM: eastingM,
  };
}
