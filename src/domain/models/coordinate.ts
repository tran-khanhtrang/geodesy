import type {
  GeographicAxisOrder,
  ProjectedAxisOrder,
  VerticalHeightType,
} from './crs.ts';

export type LatitudeHemisphere = 'N' | 'S';

export type LongitudeHemisphere = 'E' | 'W';

export interface DmsAngle<THemisphere extends string> {
  readonly degrees: number;
  readonly minutes: number;
  readonly seconds: number;
  readonly hemisphere: THemisphere;
}

export interface DmsCoordinate {
  readonly latitude: DmsAngle<LatitudeHemisphere>;
  readonly longitude: DmsAngle<LongitudeHemisphere>;
  readonly crsCode: string;
}

export interface GeographicCoordinate {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly crsCode: string;
  readonly axisOrder: GeographicAxisOrder;
  readonly unit: 'degree';
  readonly heightMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalDatum: string | null;
}

/**
 * Explicit planar X/Y convention.
 * Vietnamese surveying commonly maps X to North (Northing) and Y to East (Easting),
 * whereas Cartesian math and many GIS tools map X to East and Y to North.
 */
export type SurveyingXYConvention =
  | 'vietnam_x_north_y_east'
  | 'math_x_east_y_north';

export interface ProjectedCoordinate {
  readonly eastingMeters: number;
  readonly northingMeters: number;
  readonly crsCode: string;
  readonly axisOrder: ProjectedAxisOrder;
  readonly surveyingXYConvention: SurveyingXYConvention;
  readonly unit: 'meter';
  readonly elevationMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalDatum: string | null;
}

export type CoordinateValue =
  | { readonly kind: 'geographic'; readonly value: GeographicCoordinate }
  | { readonly kind: 'projected'; readonly value: ProjectedCoordinate };
