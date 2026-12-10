import { transformCoordinates } from './transformService.ts';
import type { NamedGeographicPair } from './axisAdapter.ts';
import type { DatumOperationRecord } from './operationRegistry.ts';

/**
 * Regional 1:1,000,000 sheet grid extent from QCVN 75:2023/BTNMT Appendix F
 * (consolidated in 98/VBHN-BNNMT, 2025).
 * Lower-inclusive / upper-exclusive software boundary policy:
 *   4° N <= latitude < 24° N  (bands B–F)
 *   96° E <= longitude < 120° E (columns 47–50)
 */
export const MAP_SHEET_WINDOW = {
  minLatDeg: 4,
  maxLatDegExclusive: 24,
  minLonDeg: 96,
  maxLonDegExclusive: 120,
  latStepDeg: 4,
  lonStepDeg: 6,
  minBandIndex: 1, // B
  maxBandIndex: 5, // F
  minZoneColumn: 47,
  maxZoneColumn: 50,
} as const;

/**
 * Explicit regional band lettering array (indices 0..5).
 * Only indices 1..5 (B..F) are valid in the regional Appendix F extent.
 */
export const REGIONAL_BAND_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

export const SUPPORTED_BAND_LETTERS = ['B', 'C', 'D', 'E', 'F'] as const;
export const SUPPORTED_ZONE_COLUMNS = [47, 48, 49, 50] as const;

/**
 * Documented educational near-boundary warning threshold in degrees (~11 m in latitude).
 * Not a claimed surveying instrument accuracy.
 */
export const MAP_SHEET_NEAR_BOUNDARY_DEG = 0.0001;

export type MapSheetInputCrs = 'EPSG:4756' | 'EPSG:4326';

export interface SheetCorner {
  readonly label: 'NW' | 'NE' | 'SW' | 'SE';
  readonly labelVi: string;
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
}

export interface SheetBounds {
  readonly minLatDeg: number;
  readonly maxLatDeg: number;
  readonly minLonDeg: number;
  readonly maxLonDeg: number;
  readonly corners: readonly [
    SheetCorner,
    SheetCorner,
    SheetCorner,
    SheetCorner,
  ];
}

export interface AdjoiningSheetInfo {
  readonly relationVi: string;
  readonly nationalId: string;
  readonly internationalId: string;
}

export interface MapSheetIdentificationOutput {
  readonly inputCrsCode: MapSheetInputCrs;
  readonly inputLatitudeDeg: number;
  readonly inputLongitudeDeg: number;
  readonly vn2000LatitudeDeg: number;
  readonly vn2000LongitudeDeg: number;
  readonly datumOperationUsed: DatumOperationRecord | null;
  readonly bandIndex: number;
  readonly bandLetter: (typeof SUPPORTED_BAND_LETTERS)[number];
  readonly zoneColumn: (typeof SUPPORTED_ZONE_COLUMNS)[number];
  readonly nationalId: string;
  readonly internationalId: string;
  readonly combinedLabel: string;
  readonly bounds: SheetBounds;
  readonly onExactLatBoundary: boolean;
  readonly onExactLonBoundary: boolean;
  readonly adjoiningSheets: readonly AdjoiningSheetInfo[];
  readonly nearBoundaryWarnings: readonly string[];
  readonly substitutionStepsVi: readonly string[];
}

export type MapSheetOutcome =
  | { readonly ok: true; readonly value: MapSheetIdentificationOutput }
  | {
      readonly ok: false;
      readonly code: 'invalid_input' | 'out_of_scope' | 'datum_conversion_failed';
      readonly messageVi: string;
    };

export interface MapSheetReverseLookupOutput {
  readonly normalizedInput: string;
  readonly bandLetter: (typeof SUPPORTED_BAND_LETTERS)[number];
  readonly zoneColumn: (typeof SUPPORTED_ZONE_COLUMNS)[number];
  readonly nationalId: string;
  readonly internationalId: string;
  readonly combinedLabel: string;
  readonly bounds: SheetBounds;
  readonly noteVi: string;
}

export type MapSheetReverseLookupOutcome =
  | { readonly ok: true; readonly value: MapSheetReverseLookupOutput }
  | {
      readonly ok: false;
      readonly code: 'malformed_code' | 'out_of_scope';
      readonly messageVi: string;
    };

function buildSheetBounds(bandIndex: number, zoneColumn: number): SheetBounds {
  const minLatDeg = MAP_SHEET_WINDOW.latStepDeg * bandIndex;
  const maxLatDeg = minLatDeg + MAP_SHEET_WINDOW.latStepDeg;
  const minLonDeg = -180 + MAP_SHEET_WINDOW.lonStepDeg * (zoneColumn - 1);
  const maxLonDeg = minLonDeg + MAP_SHEET_WINDOW.lonStepDeg;

  return {
    minLatDeg,
    maxLatDeg,
    minLonDeg,
    maxLonDeg,
    corners: [
      {
        label: 'NW',
        labelVi: 'Tây Bắc (NW)',
        latitudeDeg: maxLatDeg,
        longitudeDeg: minLonDeg,
      },
      {
        label: 'NE',
        labelVi: 'Đông Bắc (NE)',
        latitudeDeg: maxLatDeg,
        longitudeDeg: maxLonDeg,
      },
      {
        label: 'SW',
        labelVi: 'Tây Nam (SW)',
        latitudeDeg: minLatDeg,
        longitudeDeg: minLonDeg,
      },
      {
        label: 'SE',
        labelVi: 'Đông Nam (SE)',
        latitudeDeg: minLatDeg,
        longitudeDeg: maxLonDeg,
      },
    ],
  };
}

function makeSheetIds(bandIndex: number, zoneColumn: number) {
  const letter = REGIONAL_BAND_LETTERS[bandIndex]!;
  return {
    nationalId: `${letter}-${zoneColumn}`,
    internationalId: `N${letter}-${zoneColumn}`,
  };
}

function isSupportedCell(bandIndex: number, zoneColumn: number): boolean {
  return (
    bandIndex >= MAP_SHEET_WINDOW.minBandIndex &&
    bandIndex <= MAP_SHEET_WINDOW.maxBandIndex &&
    zoneColumn >= MAP_SHEET_WINDOW.minZoneColumn &&
    zoneColumn <= MAP_SHEET_WINDOW.maxZoneColumn
  );
}

/**
 * Identifies the 1:1,000,000 map sheet in the regional extent of QCVN 75:2023/BTNMT Appendix F
 * (4° N <= lat < 24° N, 96° E <= lon < 120° E; bands B–F, columns 47–50).
 *
 * Uses VN-2000 geographic angles (EPSG:4756). If WGS 84 (EPSG:4326) is supplied,
 * explicitly converts to EPSG:4756 via the Phase 02 EPSG:6960 engine first.
 */
export function identifyMapSheet1M(
  latitudeDeg: number,
  longitudeDeg: number,
  inputCrsCode: MapSheetInputCrs = 'EPSG:4756',
): MapSheetOutcome {
  if (!Number.isFinite(latitudeDeg) || !Number.isFinite(longitudeDeg)) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: 'Vĩ độ và kinh độ phải là các số hữu hạn.',
    };
  }
  if (latitudeDeg < -90 || latitudeDeg > 90) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: 'Vĩ độ phải nằm trong khoảng [-90°, 90°].',
    };
  }
  if (longitudeDeg < -180 || longitudeDeg > 180) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: 'Kinh độ phải nằm trong khoảng [-180°, 180°].',
    };
  }

  let vnLat = latitudeDeg;
  let vnLon = longitudeDeg;
  let datumOperationUsed: DatumOperationRecord | null = null;

  if (inputCrsCode === 'EPSG:4326') {
    const converted = transformCoordinates({
      sourceCrsCode: 'EPSG:4326',
      targetCrsCode: 'EPSG:4756',
      input: {
        kind: 'geographic',
        latitudeDeg,
        longitudeDeg,
      },
    });
    if (!converted.ok || converted.output.kind !== 'geographic') {
      return {
        ok: false,
        code: 'datum_conversion_failed',
        messageVi:
          'Không thể chuyển đổi tọa độ WGS 84 sang VN-2000 (EPSG:4756); ứng dụng không tự coi WGS 84 tương đương VN-2000.',
      };
    }
    const geo = converted.output as NamedGeographicPair;
    vnLat = geo.latitudeDeg;
    vnLon = geo.longitudeDeg;
    datumOperationUsed = converted.operationUsed;
  }

  // Strictly enforce regional extent (lower-inclusive, upper-exclusive) WITHOUT pre-rounding
  if (
    vnLat < MAP_SHEET_WINDOW.minLatDeg ||
    vnLat >= MAP_SHEET_WINDOW.maxLatDegExclusive ||
    vnLon < MAP_SHEET_WINDOW.minLonDeg ||
    vnLon >= MAP_SHEET_WINDOW.maxLonDegExclusive
  ) {
    const reasons: string[] = [];
    if (vnLat >= MAP_SHEET_WINDOW.maxLatDegExclusive) {
      reasons.push(
        `vĩ độ ${vnLat}° chạm hoặc vượt biên trên loại trừ ${MAP_SHEET_WINDOW.maxLatDegExclusive}° N`,
      );
    } else if (vnLat < MAP_SHEET_WINDOW.minLatDeg) {
      reasons.push(
        `vĩ độ ${vnLat}° nhỏ hơn biên dưới ${MAP_SHEET_WINDOW.minLatDeg}° N`,
      );
    }
    if (vnLon >= MAP_SHEET_WINDOW.maxLonDegExclusive) {
      reasons.push(
        `kinh độ ${vnLon}° chạm hoặc vượt biên trên loại trừ ${MAP_SHEET_WINDOW.maxLonDegExclusive}° E`,
      );
    } else if (vnLon < MAP_SHEET_WINDOW.minLonDeg) {
      reasons.push(
        `kinh độ ${vnLon}° nhỏ hơn biên dưới ${MAP_SHEET_WINDOW.minLonDeg}° E`,
      );
    }
    return {
      ok: false,
      code: 'out_of_scope',
      messageVi: `Không hỗ trợ ngoài vùng lưới khu vực Phụ lục F QCVN 75:2023/BTNMT (4° N ≤ φ < 24° N, 96° E ≤ λ < 120° E; đai B–F, cột 47–50): ${reasons.join('; ')}.`,
    };
  }

  const bandIndex = Math.floor(vnLat / MAP_SHEET_WINDOW.latStepDeg);
  const zoneColumn = Math.floor((vnLon + 180) / MAP_SHEET_WINDOW.lonStepDeg) + 1;

  if (!isSupportedCell(bandIndex, zoneColumn)) {
    return {
      ok: false,
      code: 'out_of_scope',
      messageVi: 'Điểm nằm ngoài các ô mảnh bản đồ được hỗ trợ (B–F, cột 47–50).',
    };
  }

  const bandLetter = REGIONAL_BAND_LETTERS[bandIndex] as (typeof SUPPORTED_BAND_LETTERS)[number];
  const typedZone = zoneColumn as (typeof SUPPORTED_ZONE_COLUMNS)[number];
  const { nationalId, internationalId } = makeSheetIds(bandIndex, zoneColumn);
  const combinedLabel = `${nationalId} (${internationalId})`;
  const bounds = buildSheetBounds(bandIndex, zoneColumn);

  // Exact grid boundary checks (using lower-inclusive policy)
  const onExactLatBoundary = vnLat === bounds.minLatDeg;
  const onExactLonBoundary = vnLon === bounds.minLonDeg;

  const adjoiningSheets: AdjoiningSheetInfo[] = [];
  if (onExactLatBoundary && isSupportedCell(bandIndex - 1, zoneColumn)) {
    const south = makeSheetIds(bandIndex - 1, zoneColumn);
    adjoiningSheets.push({
      relationVi: 'Mảnh giáp biên Nam (vĩ tuyến biên dưới)',
      ...south,
    });
  }
  if (onExactLonBoundary && isSupportedCell(bandIndex, zoneColumn - 1)) {
    const west = makeSheetIds(bandIndex, zoneColumn - 1);
    adjoiningSheets.push({
      relationVi: 'Mảnh giáp biên Tây (kinh tuyến biên trái)',
      ...west,
    });
  }
  if (
    onExactLatBoundary &&
    onExactLonBoundary &&
    isSupportedCell(bandIndex - 1, zoneColumn - 1)
  ) {
    const sw = makeSheetIds(bandIndex - 1, zoneColumn - 1);
    adjoiningSheets.push({
      relationVi: 'Mảnh giáp góc Tây Nam (giao điểm lưới)',
      ...sw,
    });
  }

  const nearBoundaryWarnings: string[] = [];
  const distToSouth = Math.abs(vnLat - bounds.minLatDeg);
  const distToNorth = Math.abs(bounds.maxLatDeg - vnLat);
  const distToWest = Math.abs(vnLon - bounds.minLonDeg);
  const distToEast = Math.abs(bounds.maxLonDeg - vnLon);

  if (onExactLatBoundary || onExactLonBoundary) {
    nearBoundaryWarnings.push(
      'Điểm nằm đúng trên đường biên khung mảnh bản đồ. Phần mềm áp dụng quy ước kỹ thuật nửa mở [biên dưới, biên trên) (bao gồm biên dưới, loại trừ biên trên — đây là quy ước phần mềm, không phải trích dẫn quy phạm) nên xếp vào mảnh hiện tại.',
    );
  } else if (
    distToSouth <= MAP_SHEET_NEAR_BOUNDARY_DEG ||
    distToNorth <= MAP_SHEET_NEAR_BOUNDARY_DEG ||
    distToWest <= MAP_SHEET_NEAR_BOUNDARY_DEG ||
    distToEast <= MAP_SHEET_NEAR_BOUNDARY_DEG
  ) {
    nearBoundaryWarnings.push(
      `Điểm nằm rất gần biên khung mảnh (trong ngưỡng cảnh báo học tập ±${MAP_SHEET_NEAR_BOUNDARY_DEG}° ≈ 11 m). Sai số chuyển đổi datum (EPSG:6960 ~ 1 m) hoặc sai số đo đạc có thể làm thay đổi kết quả phân mảnh.`,
    );
  }

  const substitutionStepsVi: string[] = [];
  if (inputCrsCode === 'EPSG:4326') {
    substitutionStepsVi.push(
      `Bước 0 (Chuyển đổi hệ quy chiếu): WGS 84 (${latitudeDeg}°, ${longitudeDeg}°) → VN-2000 EPSG:4756 (${vnLat.toFixed(7)}°, ${vnLon.toFixed(7)}°) qua phép biến đổi học thuật EPSG:6960 (độ chính xác công bố 1 m).`,
    );
  }
  substitutionStepsVi.push(
    `Bước 1 (Đai vĩ độ 4°): bandIndex = floor(${vnLat} / 4) = ${bandIndex} → ký hiệu đai "${bandLetter}" (mảng khu vực [A, B, C, D, E, F], phạm vi hỗ trợ B–F).`,
    `Bước 2 (Múi kinh độ 6°): zone = floor((${vnLon} + 180) / 6) + 1 = ${zoneColumn} (phạm vi hỗ trợ 47–50).`,
    `Bước 3 (Khung mảnh): φ ∈ [${bounds.minLatDeg}° N, ${bounds.maxLatDeg}° N), λ ∈ [${bounds.minLonDeg}° E, ${bounds.maxLonDeg}° E) → ${combinedLabel}.`,
  );

  return {
    ok: true,
    value: {
      inputCrsCode,
      inputLatitudeDeg: latitudeDeg,
      inputLongitudeDeg: longitudeDeg,
      vn2000LatitudeDeg: vnLat,
      vn2000LongitudeDeg: vnLon,
      datumOperationUsed,
      bandIndex,
      bandLetter,
      zoneColumn: typedZone,
      nationalId,
      internationalId,
      combinedLabel,
      bounds,
      onExactLatBoundary,
      onExactLonBoundary,
      adjoiningSheets,
      nearBoundaryWarnings,
      substitutionStepsVi,
    },
  };
}

const SHEET_CODE_PATTERN = /^(N)?([A-Z])-(\d{1,2})$/;

/**
 * Reverse lookup: maps an exact supported 1:1,000,000 sheet code (e.g. `F-48` or `NF-48`)
 * to its geographic bounding frame (NOT an exact point).
 */
export function lookupMapSheetByCode(
  rawCode: string,
): MapSheetReverseLookupOutcome {
  const normalized = rawCode.trim().toUpperCase();
  if (normalized.length === 0) {
    return {
      ok: false,
      code: 'malformed_code',
      messageVi: 'Mã mảnh bản đồ không được để trống (ví dụ: F-48 hoặc NF-48).',
    };
  }

  const match = SHEET_CODE_PATTERN.exec(normalized);
  if (!match) {
    return {
      ok: false,
      code: 'malformed_code',
      messageVi:
        'Định dạng mã mảnh không hợp lệ. Nhập mã quốc gia (B-47 đến F-50) hoặc mã quốc tế (NB-47 đến NF-50).',
    };
  }

  const letter = match[2]!;
  const zoneNum = Number(match[3]);

  const bandIndex = REGIONAL_BAND_LETTERS.indexOf(
    letter as (typeof REGIONAL_BAND_LETTERS)[number],
  );
  if (!isSupportedCell(bandIndex, zoneNum)) {
    return {
      ok: false,
      code: 'out_of_scope',
      messageVi: `Mã mảnh "${normalized}" nằm ngoài phạm vi khu vực hỗ trợ (đai B–F, cột 47–50 theo Phụ lục F QCVN 75:2023/BTNMT).`,
    };
  }

  const bandLetter = letter as (typeof SUPPORTED_BAND_LETTERS)[number];
  const zoneColumn = zoneNum as (typeof SUPPORTED_ZONE_COLUMNS)[number];
  const { nationalId, internationalId } = makeSheetIds(bandIndex, zoneColumn);
  const bounds = buildSheetBounds(bandIndex, zoneColumn);

  return {
    ok: true,
    value: {
      normalizedInput: normalized,
      bandLetter,
      zoneColumn,
      nationalId,
      internationalId,
      combinedLabel: `${nationalId} (${internationalId})`,
      bounds,
      noteVi:
        'Tra cứu ngược chỉ xác định khung giới hạn địa lý của mảnh bản đồ (4 góc khung), không xác định tọa độ của một điểm cụ thể bên trong mảnh.',
    },
  };
}
