import type { CoordinateValue } from './coordinate.ts';
import type { VerticalHeightType } from './crs.ts';

/**
 * Legacy Phase 00 contract model preserved for backward compatibility with
 * Phase 00 coordinate/parameter validators (tests/validation.test.ts).
 */
export interface SurveyPoint {
  readonly id: string;
  readonly name: string;
  readonly coordinate: CoordinateValue;
  readonly horizontalCrsCode: string;
  readonly elevationMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalDatum: string | null;
  readonly horizontalAccuracyMeters: number | null;
  readonly recordedAtIso: string;
  readonly description: string;
}

export const SURVEY_DATA_SCHEMA_VERSION = 1 as const;

export type SurveyPointCategory =
  | 'survey_point'
  | 'monitoring_station'
  | 'sample_point'
  | 'other';

export const SURVEY_POINT_CATEGORY_LABELS_VI: Readonly<
  Record<SurveyPointCategory, string>
> = {
  survey_point: 'Điểm khảo sát',
  monitoring_station: 'Trạm quan trắc',
  sample_point: 'Điểm mẫu',
  other: 'Khác',
};

export type SurveyPointProvenance =
  | 'synthetic_example'
  | 'manual_input'
  | 'map_click'
  | 'browser_geolocation'
  | 'coordinate_transform'
  | 'calculator_direct'
  | 'imported_csv'
  | 'imported_geojson'
  | 'imported_kml';

export const SURVEY_POINT_PROVENANCE_LABELS_VI: Readonly<
  Record<SurveyPointProvenance, string>
> = {
  synthetic_example: 'Dữ liệu thực hành mẫu (tổng hợp)',
  manual_input: 'Nhập tọa độ thủ công',
  map_click: 'Chọn trực tiếp trên bản đồ (không phải đo GPS)',
  browser_geolocation: 'Định vị trình duyệt (chủ động lưu)',
  coordinate_transform: 'Chuyển từ công cụ đổi hệ tọa độ (Phase 02)',
  calculator_direct: 'Chuyển từ bài toán thuận (Phase 03)',
  imported_csv: 'Nhập từ tệp CSV cục bộ',
  imported_geojson: 'Nhập từ tệp GeoJSON cục bộ',
  imported_kml: 'Nhập từ tệp KML cục bộ (tập con an toàn)',
};

export type OriginalCoordinateRecord =
  | {
      readonly kind: 'geographic';
      readonly crsCode: string;
      readonly latitudeDeg: number;
      readonly longitudeDeg: number;
      readonly unit: 'degree';
    }
  | {
      readonly kind: 'projected';
      readonly crsCode: string;
      readonly northingM: number;
      readonly eastingM: number;
      readonly unit: 'meter';
      readonly surveyingXYConvention: 'vietnam_x_north_y_east';
    };

export interface CanonicalWgs84Position {
  readonly longitudeDeg: number;
  readonly latitudeDeg: number;
  readonly crsCode: 'EPSG:4326';
  readonly operationCode: string | null;
  readonly operationDirection: 'forward' | 'inverse' | null;
  readonly assumptionsVi: readonly string[];
  readonly warningsVi: readonly string[];
}

export interface SurveyPointRecord {
  readonly schemaVersion: typeof SURVEY_DATA_SCHEMA_VERSION;
  readonly id: string;
  readonly name: string;
  readonly category: SurveyPointCategory;
  readonly description: string;
  readonly tags: readonly string[];
  readonly original: OriginalCoordinateRecord;
  readonly wgs84: CanonicalWgs84Position;
  readonly heightMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalReference: string | null;
  readonly horizontalAccuracyMeters: number | null;
  readonly verticalAccuracyMeters: number | null;
  readonly observedAtIso: string | null;
  readonly createdAtIso: string;
  readonly updatedAtIso: string;
  readonly provenance: SurveyPointProvenance;
  readonly isSyntheticExample: boolean;
  readonly importedOriginalId: string | null;
  readonly provenanceNoteVi: string | null;
}
