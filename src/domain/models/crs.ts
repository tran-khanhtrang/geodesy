export type CrsKind = 'geographic' | 'projected' | 'geocentric';

export type SupportedCrsFamily = 'WGS84' | 'VN2000' | 'UTM' | 'HN72' | 'CUSTOM';

export type GeographicAxisOrder = 'lat_lon' | 'lon_lat';

export type ProjectedAxisOrder = 'easting_northing' | 'northing_easting';

export type AxisOrder = GeographicAxisOrder | ProjectedAxisOrder;

export type AngularUnit = 'degree' | 'radian' | 'arcsecond';

export type LinearUnit = 'meter' | 'kilometer';

export type ScaleUnit = 'ppm' | 'unitless';

export type HorizontalUnit = AngularUnit | LinearUnit;

/**
 * Distinguishes physical and geometric height definitions.
 * Consumer device GNSS altitude must never be silently treated as national vertical datum elevation.
 */
export type VerticalHeightType =
  | 'ellipsoidal'
  | 'orthometric'
  | 'normal'
  | 'local_gauge'
  | 'unknown';

export interface ParameterProvenance {
  readonly source: string;
  readonly verified: boolean;
  readonly applicability: string;
  readonly referenceEpoch?: string;
  readonly notes?: string;
}

export interface EllipsoidDefinition {
  readonly code: string;
  readonly name: string;
  readonly semiMajorAxisMeters: number;
  readonly inverseFlattening: number;
  readonly provenance: ParameterProvenance;
}

export interface DatumDefinition {
  readonly code: string;
  readonly name: string;
  readonly ellipsoid: EllipsoidDefinition;
  readonly referenceEpoch?: string;
  readonly provenance: ParameterProvenance;
}

export interface CrsDefinition {
  readonly code: string;
  readonly name: string;
  readonly family: SupportedCrsFamily;
  readonly kind: CrsKind;
  readonly datum: DatumDefinition;
  readonly axisOrder: AxisOrder;
  readonly horizontalUnit: HorizontalUnit;
  readonly verticalDatum?: string;
  readonly notes?: string;
}
