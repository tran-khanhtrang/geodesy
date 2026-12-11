import { SURVEY_DATA_SCHEMA_VERSION } from './surveyPoint.ts';

/** Canonical RFC 7946 WGS 84 geographic vertex tuple: [longitudeDeg, latitudeDeg]. */
export type Wgs84LonLat = readonly [longitudeDeg: number, latitudeDeg: number];

export type SurveyGeometryKind = 'LineString' | 'Polygon';

export type SurveyGeometryMeasurementMode =
  | 'wgs84_geodesic'
  | 'projected_planar';

export type SurveyGeometryProvenance =
  | 'synthetic_example'
  | 'map_draw'
  | 'imported_geojson'
  | 'imported_kml';

export const SURVEY_GEOMETRY_PROVENANCE_LABELS_VI: Readonly<
  Record<SurveyGeometryProvenance, string>
> = {
  synthetic_example: 'Dữ liệu thực hành mẫu (tổng hợp)',
  map_draw: 'Vẽ trực tiếp trên bản đồ',
  imported_geojson: 'Nhập từ tệp GeoJSON cục bộ',
  imported_kml: 'Nhập từ tệp KML cục bộ (tập con an toàn)',
};

export interface SurveyGeometryRecord {
  readonly schemaVersion: typeof SURVEY_DATA_SCHEMA_VERSION;
  readonly id: string;
  readonly name: string;
  readonly kind: SurveyGeometryKind;
  readonly description: string;
  readonly tags: readonly string[];
  /**
   * Canonical geographic WGS 84 vertices ([longitudeDeg, latitudeDeg]).
   * For Polygon, stored as open ring (>= 3 distinct vertices); ring closure is
   * handled explicitly at measurement and exchange boundaries.
   */
  readonly verticesWgs84: readonly Wgs84LonLat[];
  readonly measurementMode: SurveyGeometryMeasurementMode;
  /** Required only when measurementMode === 'projected_planar'; must be a Phase 02 projected CRS. */
  readonly planarCrsCode: string | null;
  readonly provenance: SurveyGeometryProvenance;
  readonly isSyntheticExample: boolean;
  readonly importedOriginalId: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
}
