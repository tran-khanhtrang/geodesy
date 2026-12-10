import type {
  CrsDefinition,
  LinearUnit,
  ParameterProvenance,
  ProjectedAxisOrder,
} from './crs.ts';

export type ProjectionMethod =
  | 'transverse_mercator'
  | 'utm'
  | 'gauss_kruger'
  | 'other';

export type ZoneWidthDegrees = 3 | 6;

export interface ProjectionParameters {
  readonly id: string;
  readonly name: string;
  readonly crs: CrsDefinition;
  readonly method: ProjectionMethod;
  readonly centralMeridianDeg: number;
  readonly latitudeOfOriginDeg: number;
  readonly zoneWidthDeg: ZoneWidthDegrees | null;
  readonly zoneNumber: number | null;
  readonly scaleFactor: number;
  readonly falseEastingMeters: number;
  readonly falseNorthingMeters: number;
  readonly axisOrder: ProjectedAxisOrder;
  readonly linearUnit: LinearUnit;
  readonly provenance: ParameterProvenance;
}
