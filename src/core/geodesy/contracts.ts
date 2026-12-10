import type {
  CoordinateValue,
  CrsDefinition,
  GeographicCoordinate,
  Helmert7Parameters,
  ProjectedCoordinate,
  ProjectionParameters,
} from '../../domain/models/index.ts';

export type GeodesyOperationErrorCode =
  | 'not_implemented'
  | 'invalid_input'
  | 'unsupported_crs'
  | 'missing_parameters'
  | 'unverified_parameters';

export type GeodesyResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly code: GeodesyOperationErrorCode;
      readonly message: string;
    };

export interface CoordinateTransformRequest {
  readonly source: CoordinateValue;
  readonly sourceCrs: CrsDefinition;
  readonly targetCrs: CrsDefinition;
  readonly projection?: ProjectionParameters;
}

export interface CoordinateTransformer {
  readonly engineId: string;
  listImplementedCrsCodes(): readonly string[];
  transformSingle(
    request: CoordinateTransformRequest,
  ): GeodesyResult<CoordinateValue>;
}

export interface Cartesian3DPoint {
  readonly xMeters: number;
  readonly yMeters: number;
  readonly zMeters: number;
  readonly datumCode: string;
}

export interface HelmertTransformer {
  readonly engineId: string;
  transform3D(
    point: Cartesian3DPoint,
    parameters: Helmert7Parameters,
  ): GeodesyResult<Cartesian3DPoint>;
}

/**
 * Distinguishes ellipsoidal geodesic distance from planar projected distance.
 */
export type DistanceComputationMethod =
  | 'ellipsoidal_geodesic'
  | 'planar_projected';

/**
 * Distinguishes true/geodetic azimuth from planar grid bearing.
 */
export type AzimuthKind = 'true_geodetic_azimuth' | 'grid_bearing';

export type MapSheetStandard = 'international_1m' | 'vn_national_topographic';

export interface DistanceResult {
  readonly distanceMeters: number;
  readonly method: DistanceComputationMethod;
  readonly crsCode: string;
}

export interface AzimuthResult {
  readonly azimuthDeg: number;
  readonly kind: AzimuthKind;
  readonly crsCode: string;
}

export interface PolygonMetricsResult {
  readonly perimeterMeters: number;
  readonly areaSquareMeters: number;
  readonly method: DistanceComputationMethod;
  readonly crsCode: string;
}

export interface MapSheetIdentification {
  readonly sheetCode: string;
  readonly scaleDenominator: number;
  readonly standard: MapSheetStandard;
}

export interface SurveyingCalculator {
  readonly calculatorId: string;
  computeDistance(
    from: CoordinateValue,
    to: CoordinateValue,
    method: DistanceComputationMethod,
  ): GeodesyResult<DistanceResult>;
  computeAzimuth(
    from: CoordinateValue,
    to: CoordinateValue,
    kind: AzimuthKind,
  ): GeodesyResult<AzimuthResult>;
  computePolygonMetrics(
    vertices: readonly ProjectedCoordinate[],
  ): GeodesyResult<PolygonMetricsResult>;
  computeElevationDifference(
    fromElevationMeters: number,
    toElevationMeters: number,
  ): GeodesyResult<number>;
  identifyMapSheet(
    point: GeographicCoordinate,
    standard: MapSheetStandard,
  ): GeodesyResult<MapSheetIdentification>;
}
