import {
  SURVEY_DATA_SCHEMA_VERSION,
  type SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';
import type {
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import { createSurveyPointRecord } from './pointFactory.ts';

/**
 * Independent Phase 02/03/04 synthetic educational demonstration fixtures.
 * All coordinates are synthetic instructional benchmarks (NOT actual surveyed stations
 * or user geolocation).
 */
export const DEMO_REFERENCE_CONSTANTS = {
  pointA: { lonDeg: 105.8542, latDeg: 21.0285 },
  pointB: { lonDeg: 105.9, latDeg: 21.05 },
  lineABReferenceDistanceM: 5322.567939030089,
  lineABReferenceInitialAzimuthDeg: 63.42549773823636,
  polygonVerticesWgs84: [
    [105, 21],
    [105.01, 21],
    [105.01, 21.01],
    [105, 21.01],
  ] as readonly Wgs84LonLat[],
  polygonReferencePerimeterM: 4293.680606215407,
  polygonReferenceAreaSqM: 1151091.712020874,
  /**
   * Full-precision independent pyproj 3.7.2 / PROJ 9.5.1 fixture for EPSG:5897
   * corresponding to Point A (WGS 84 105.8542, 21.0285) via EPSG:6960 (from Phase 02 tests).
   */
  vn2000Tm3PointFullPrecision: {
    crsCode: 'EPSG:5897' as const,
    northingM: 2326345.311692708,
    eastingM: 588591.944025231,
  },
  /** VN-2000 geographic sample (lat=21.0285, lon=105.8542) -> sheet F-48 (NF-48). */
  vn2000GeoF48Sample: {
    crsCode: 'EPSG:4756' as const,
    latitudeDeg: 21.0285,
    longitudeDeg: 105.8542,
  },
} as const;

export interface SyntheticDemoBundle {
  readonly points: readonly SurveyPointRecord[];
  readonly geometries: readonly SurveyGeometryRecord[];
}

/**
 * Builds the reproducible synthetic educational practice dataset (Prompt 04 Section 8).
 * Returned with deterministic demo IDs when previewing temporarily; callers assign fresh
 * unique IDs if saving copies so user records are never overwritten silently.
 */
export function buildSyntheticDemoDataset(
  nowIso: string = '2026-12-10T00:00:00.000Z',
): SyntheticDemoBundle {
  const ptA = createSurveyPointRecord({
    id: 'demo_pt_a_wgs84',
    name: 'Điểm mẫu A (Hà Nội — WGS 84)',
    category: 'sample_point',
    description:
      'Điểm thực hành tổng hợp chuẩn WGS 84 tại khu vực Hà Nội (không phải mốc đo thực địa).',
    tags: ['mẫu-học-tập', 'wgs84', 'F-48'],
    original: {
      kind: 'geographic',
      crsCode: 'EPSG:4326',
      latitudeDeg: DEMO_REFERENCE_CONSTANTS.pointA.latDeg,
      longitudeDeg: DEMO_REFERENCE_CONSTANTS.pointA.lonDeg,
      unit: 'degree',
    },
    provenance: 'synthetic_example',
    isSyntheticExample: true,
    provenanceNoteVi:
      'Dữ liệu mẫu tổng hợp dùng cho bài thực hành Phase 03/04.',
    nowIso,
  });

  const ptB = createSurveyPointRecord({
    id: 'demo_pt_b_wgs84',
    name: 'Điểm mẫu B (WGS 84)',
    category: 'sample_point',
    description:
      'Điểm thực hành tổng hợp WGS 84 dùng tạo tuyến A–B (khoảng cách đối chiếu PROJ 9.5.1: 5322.568 m).',
    tags: ['mẫu-học-tập', 'wgs84'],
    original: {
      kind: 'geographic',
      crsCode: 'EPSG:4326',
      latitudeDeg: DEMO_REFERENCE_CONSTANTS.pointB.latDeg,
      longitudeDeg: DEMO_REFERENCE_CONSTANTS.pointB.lonDeg,
      unit: 'degree',
    },
    provenance: 'synthetic_example',
    isSyntheticExample: true,
    provenanceNoteVi:
      'Dữ liệu mẫu tổng hợp dùng cho bài thực hành khoảng cách/phương vị WGS 84.',
    nowIso,
  });

  const ptVnTm3 = createSurveyPointRecord({
    id: 'demo_pt_vn2000_5897',
    name: 'Điểm mẫu VN-2000 TM-3 (EPSG:5897)',
    category: 'sample_point',
    description:
      'Mẫu tọa độ phẳng VN-2000 múi 3° KTT 105° (EPSG:5897, dữ liệu đầy đủ chữ số từ fixture PROJ 9.5.1 Phase 02 tương ứng Điểm A qua EPSG:6960).',
    tags: ['mẫu-học-tập', 'vn-2000', 'EPSG:5897'],
    original: {
      kind: 'projected',
      crsCode: DEMO_REFERENCE_CONSTANTS.vn2000Tm3PointFullPrecision.crsCode,
      northingM: DEMO_REFERENCE_CONSTANTS.vn2000Tm3PointFullPrecision.northingM,
      eastingM: DEMO_REFERENCE_CONSTANTS.vn2000Tm3PointFullPrecision.eastingM,
      unit: 'meter',
      surveyingXYConvention: 'vietnam_x_north_y_east',
    },
    provenance: 'synthetic_example',
    isSyntheticExample: true,
    provenanceNoteVi:
      'Fixture độc lập pyproj 3.7.2 / PROJ 9.5.1 (Phase 02): X=2326345.311692708 m, Y=588591.944025231 m.',
    nowIso,
  });

  const ptVnGeoF48 = createSurveyPointRecord({
    id: 'demo_pt_vn2000_4756_f48',
    name: 'Điểm mẫu VN-2000 Địa lý F-48 (EPSG:4756)',
    category: 'sample_point',
    description:
      'Cùng giá trị số φ=21.0285°, λ=105.8542° nhưng trên datum VN-2000 (EPSG:4756) — minh họa sự lệch vị trí so với WGS 84 Điểm A do dịch chuyển datum EPSG:6960 và mảnh bản đồ F-48 (NF-48).',
    tags: ['mẫu-học-tập', 'vn-2000', 'EPSG:4756', 'F-48'],
    original: {
      kind: 'geographic',
      crsCode: DEMO_REFERENCE_CONSTANTS.vn2000GeoF48Sample.crsCode,
      latitudeDeg: DEMO_REFERENCE_CONSTANTS.vn2000GeoF48Sample.latitudeDeg,
      longitudeDeg: DEMO_REFERENCE_CONSTANTS.vn2000GeoF48Sample.longitudeDeg,
      unit: 'degree',
    },
    provenance: 'synthetic_example',
    isSyntheticExample: true,
    provenanceNoteVi:
      'Mẫu minh họa mảnh 1:1.000.000 F-48 (NF-48), khung gốc VN-2000 [20°, 24°) N × [102°, 108°) E.',
    nowIso,
  });

  const points: SurveyPointRecord[] = [];
  for (const res of [ptA, ptB, ptVnTm3, ptVnGeoF48]) {
    if (res.ok) {
      points.push(res.value);
    }
  }

  const lineAB: SurveyGeometryRecord = {
    schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
    id: 'demo_line_ab',
    name: 'Tuyến mẫu A–B (WGS 84)',
    kind: 'LineString',
    description:
      'Đoạn tuyến trắc địa chuẩn đối chiếu PROJ 9.5.1 (chiều dài 5322.568 m, phương vị ban đầu 63.425498°).',
    tags: ['mẫu-học-tập', 'tuyến-trắc-địa'],
    verticesWgs84: [
      [
        DEMO_REFERENCE_CONSTANTS.pointA.lonDeg,
        DEMO_REFERENCE_CONSTANTS.pointA.latDeg,
      ],
      [
        DEMO_REFERENCE_CONSTANTS.pointB.lonDeg,
        DEMO_REFERENCE_CONSTANTS.pointB.latDeg,
      ],
    ],
    measurementMode: 'wgs84_geodesic',
    planarCrsCode: null,
    provenance: 'synthetic_example',
    isSyntheticExample: true,
    importedOriginalId: null,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  const polySample: SurveyGeometryRecord = {
    schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
    id: 'demo_polygon_wgs84',
    name: 'Khu vực mẫu 0.01° × 0.01° (WGS 84)',
    kind: 'Polygon',
    description:
      'Đa giác trắc địa chuẩn đối chiếu PROJ 9.5.1 (chu vi 4293.681 m, diện tích 1 151 091.712 m²).',
    tags: ['mẫu-học-tập', 'đa-giác-trắc-địa'],
    verticesWgs84: DEMO_REFERENCE_CONSTANTS.polygonVerticesWgs84,
    measurementMode: 'wgs84_geodesic',
    planarCrsCode: null,
    provenance: 'synthetic_example',
    isSyntheticExample: true,
    importedOriginalId: null,
    createdAtIso: nowIso,
    updatedAtIso: nowIso,
  };

  return {
    points,
    geometries: [lineAB, polySample],
  };
}
