import type {
  EllipsoidDefinition,
  GeographicAxisOrder,
  ProjectedAxisOrder,
} from '../../domain/models/crs.ts';
import { WGS84_ELLIPSOID } from './constants.ts';

export type RegisteredCrsCode =
  | 'EPSG:4326'
  | 'EPSG:4756'
  | 'EPSG:5897'
  | 'EPSG:9209'
  | 'EPSG:3405'
  | 'EPSG:3406'
  | 'EPSG:32648'
  | 'EPSG:32649';

export type RegisteredDatumCode = 'WGS84' | 'VN2000';

export interface GeographicBounds {
  readonly minLonDeg: number;
  readonly maxLonDeg: number;
  readonly minLatDeg: number;
  readonly maxLatDeg: number;
  readonly descriptionVi: string;
}

export interface NominalZoneExtent {
  readonly minLonDeg: number;
  readonly maxLonDeg: number;
  readonly widthDeg: 3 | 6;
  readonly descriptionVi: string;
}

export interface ProjectionSpec {
  readonly method: 'transverse_mercator';
  readonly methodLabel: string;
  readonly centralMeridianDeg: number;
  readonly latitudeOfOriginDeg: number;
  readonly scaleFactor: number;
  readonly falseEastingMeters: number;
  readonly falseNorthingMeters: number;
  readonly zoneWidthDeg: 3 | 6;
  readonly zoneLabel: string;
  readonly utmZoneNumber?: 48 | 49;
}

export interface SafeProjectedDomain {
  readonly minEastingMeters: number;
  readonly maxEastingMeters: number;
  readonly minNorthingMeters: number;
  readonly maxNorthingMeters: number;
}

export interface CrsPreset {
  readonly code: RegisteredCrsCode;
  readonly name: string;
  readonly shortLabelVi: string;
  readonly datumCode: RegisteredDatumCode;
  readonly datumName: string;
  readonly ellipsoid: EllipsoidDefinition;
  readonly kind: 'geographic' | 'projected';
  readonly officialAxisOrder: GeographicAxisOrder | ProjectedAxisOrder;
  readonly officialAxisLabel: string;
  readonly vietnameseDisplayNote: string;
  readonly unit: 'degree' | 'meter';
  readonly projection: ProjectionSpec | null;
  readonly officialAreaOfUse: GeographicBounds;
  readonly nominalZoneExtent: NominalZoneExtent | null;
  readonly safeProjectedDomain: SafeProjectedDomain | null;
  readonly sourceUrl: string;
  readonly retrievedDate: string;
  readonly cadastralDisclaimerVi: string;
}

const RETRIEVED_DATE = '2026-12-10';

const VIETNAM_ONSHORE_BOUNDS: GeographicBounds = {
  minLonDeg: 102.14,
  maxLonDeg: 109.46,
  minLatDeg: 8.33,
  maxLatDeg: 23.4,
  descriptionVi: 'Việt Nam — phần đất liền (khoảng 102.14°E–109.46°E, 8.33°N–23.40°N)',
};

const TM_SAFE_PROJECTED_DOMAIN: SafeProjectedDomain = {
  minEastingMeters: -1_500_000,
  maxEastingMeters: 2_500_000,
  minNorthingMeters: -10_000_000,
  maxNorthingMeters: 10_000_000,
};

export const SUPPORTED_CRS_LIST: readonly CrsPreset[] = Object.freeze([
  {
    code: 'EPSG:4326',
    name: 'WGS 84',
    shortLabelVi: 'WGS 84 — Tọa độ địa lý 2D',
    datumCode: 'WGS84',
    datumName: 'World Geodetic System 1984 (EPSG:6326)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'geographic',
    officialAxisOrder: 'lat_lon',
    officialAxisLabel: 'Vĩ độ (φ), Kinh độ (λ) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Nhập/hiển thị tường minh Vĩ độ (φ) và Kinh độ (λ) theo độ thập phân và DMS.',
    unit: 'degree',
    projection: null,
    officialAreaOfUse: {
      minLonDeg: -180,
      maxLonDeg: 180,
      minLatDeg: -90,
      maxLatDeg: 90,
      descriptionVi: 'Toàn cầu (-180° đến 180°, -90° đến 90°)',
    },
    nominalZoneExtent: null,
    safeProjectedDomain: null,
    sourceUrl: 'https://epsg.io/4326',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Hệ tọa độ địa lý toàn cầu WGS 84; dùng chung ellipsoid với VN-2000 nhưng khác datum nên không tương đương trực tiếp.',
  },
  {
    code: 'EPSG:4756',
    name: 'VN-2000',
    shortLabelVi: 'VN-2000 — Tọa độ địa lý 2D',
    datumCode: 'VN2000',
    datumName: 'Vietnam 2000 (EPSG:6756)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'geographic',
    officialAxisOrder: 'lat_lon',
    officialAxisLabel: 'Vĩ độ (φ), Kinh độ (λ) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Hệ tọa độ địa lý trên datum VN-2000 (cùng ellipsoid WGS 84 nhưng khác hệ quy chiếu).',
    unit: 'degree',
    projection: null,
    officialAreaOfUse: VIETNAM_ONSHORE_BOUNDS,
    nominalZoneExtent: null,
    safeProjectedDomain: null,
    sourceUrl: 'https://epsg.io/4756',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Preset học tập dựa trên hồ sơ EPSG:4756; chuyển đổi sang/từ WGS 84 sử dụng phép biến đổi học thuật EPSG:6960.',
  },
  {
    code: 'EPSG:5897',
    name: 'VN-2000 / TM-3 zone 482',
    shortLabelVi: 'VN-2000 / TM-3 múi 482 (KTT 105°, k0=0.9999)',
    datumCode: 'VN2000',
    datumName: 'Vietnam 2000 (EPSG:6756)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'projected',
    officialAxisOrder: 'easting_northing',
    officialAxisLabel: 'Easting (E), Northing (N) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Ký hiệu trắc địa Việt Nam hiển thị X = Northing (Bắc), Y = Easting (Đông); tuyệt đối không tự ý tráo trục.',
    unit: 'meter',
    projection: {
      method: 'transverse_mercator',
      methodLabel: 'Transverse Mercator (múi 3°)',
      centralMeridianDeg: 105,
      latitudeOfOriginDeg: 0,
      scaleFactor: 0.9999,
      falseEastingMeters: 500_000,
      falseNorthingMeters: 0,
      zoneWidthDeg: 3,
      zoneLabel: 'Múi 3° (482, KTT 105°E)',
    },
    officialAreaOfUse: {
      minLonDeg: 103.5,
      maxLonDeg: 106.5,
      minLatDeg: 8.33,
      maxLatDeg: 23.4,
      descriptionVi: 'Việt Nam — đất liền, dải múi 3° quanh kinh tuyến 105°E (103.5°E–106.5°E)',
    },
    nominalZoneExtent: {
      minLonDeg: 103.5,
      maxLonDeg: 106.5,
      widthDeg: 3,
      descriptionVi: 'Múi danh định 3° quanh 105°E (±1.5°: 103.5°E đến 106.5°E)',
    },
    safeProjectedDomain: TM_SAFE_PROJECTED_DOMAIN,
    sourceUrl: 'https://epsg.io/5897',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Preset học tập theo EPSG:5897; không khẳng định đây là cấu hình địa chính chính thức của một tỉnh cụ thể chỉ vì trùng kinh tuyến trục.',
  },
  {
    code: 'EPSG:9209',
    name: 'VN-2000 / TM-3 105-30',
    shortLabelVi: 'VN-2000 / TM-3 105-30 (KTT 105.5°, k0=0.9999)',
    datumCode: 'VN2000',
    datumName: 'Vietnam 2000 (EPSG:6756)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'projected',
    officialAxisOrder: 'easting_northing',
    officialAxisLabel: 'Easting (E), Northing (N) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Ký hiệu trắc địa Việt Nam hiển thị X = Northing (Bắc), Y = Easting (Đông); tuyệt đối không tự ý tráo trục.',
    unit: 'meter',
    projection: {
      method: 'transverse_mercator',
      methodLabel: 'Transverse Mercator (múi 3°)',
      centralMeridianDeg: 105.5,
      latitudeOfOriginDeg: 0,
      scaleFactor: 0.9999,
      falseEastingMeters: 500_000,
      falseNorthingMeters: 0,
      zoneWidthDeg: 3,
      zoneLabel: 'Múi 3° (KTT 105°30′E = 105.5°)',
    },
    officialAreaOfUse: {
      minLonDeg: 104.0,
      maxLonDeg: 107.0,
      minLatDeg: 8.33,
      maxLatDeg: 23.4,
      descriptionVi: 'Việt Nam — đất liền, vùng quanh kinh tuyến trục 105°30′E (104.0°E–107.0°E)',
    },
    nominalZoneExtent: {
      minLonDeg: 104.0,
      maxLonDeg: 107.0,
      widthDeg: 3,
      descriptionVi: 'Múi danh định 3° quanh 105.5°E (±1.5°: 104.0°E đến 107.0°E)',
    },
    safeProjectedDomain: TM_SAFE_PROJECTED_DOMAIN,
    sourceUrl: 'https://epsg.io/9209',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Preset học tập theo EPSG:9209; không khẳng định đây là cấu hình địa chính chính thức của một tỉnh/thành cụ thể chỉ vì trùng kinh tuyến trục 105°30′.',
  },
  {
    code: 'EPSG:3405',
    name: 'VN-2000 / UTM zone 48N',
    shortLabelVi: 'VN-2000 / UTM múi 48N (KTT 105°, k0=0.9996)',
    datumCode: 'VN2000',
    datumName: 'Vietnam 2000 (EPSG:6756)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'projected',
    officialAxisOrder: 'easting_northing',
    officialAxisLabel: 'Easting (E), Northing (N) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Ký hiệu trắc địa Việt Nam hiển thị X = Northing (Bắc), Y = Easting (Đông); tuyệt đối không tự ý tráo trục.',
    unit: 'meter',
    projection: {
      method: 'transverse_mercator',
      methodLabel: 'Transverse Mercator / UTM (múi 6°)',
      centralMeridianDeg: 105,
      latitudeOfOriginDeg: 0,
      scaleFactor: 0.9996,
      falseEastingMeters: 500_000,
      falseNorthingMeters: 0,
      zoneWidthDeg: 6,
      zoneLabel: 'UTM múi 48N (6°, KTT 105°E)',
      utmZoneNumber: 48,
    },
    officialAreaOfUse: {
      minLonDeg: 102.14,
      maxLonDeg: 108.0,
      minLatDeg: 8.33,
      maxLatDeg: 23.4,
      descriptionVi: 'Việt Nam — đất liền phía tây kinh tuyến 108°E (102.14°E–108.00°E)',
    },
    nominalZoneExtent: {
      minLonDeg: 102.0,
      maxLonDeg: 108.0,
      widthDeg: 6,
      descriptionVi: 'Múi danh định 6° UTM 48N quanh 105°E (±3°: 102.0°E đến 108.0°E)',
    },
    safeProjectedDomain: TM_SAFE_PROJECTED_DOMAIN,
    sourceUrl: 'https://epsg.io/3405',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Preset học tập theo EPSG:3405 (VN-2000 múi 6° 48N); không thay thế thẩm định pháp lý bản đồ chuyên ngành.',
  },
  {
    code: 'EPSG:3406',
    name: 'VN-2000 / UTM zone 49N',
    shortLabelVi: 'VN-2000 / UTM múi 49N (KTT 111°, k0=0.9996)',
    datumCode: 'VN2000',
    datumName: 'Vietnam 2000 (EPSG:6756)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'projected',
    officialAxisOrder: 'easting_northing',
    officialAxisLabel: 'Easting (E), Northing (N) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Ký hiệu trắc địa Việt Nam hiển thị X = Northing (Bắc), Y = Easting (Đông); tuyệt đối không tự ý tráo trục.',
    unit: 'meter',
    projection: {
      method: 'transverse_mercator',
      methodLabel: 'Transverse Mercator / UTM (múi 6°)',
      centralMeridianDeg: 111,
      latitudeOfOriginDeg: 0,
      scaleFactor: 0.9996,
      falseEastingMeters: 500_000,
      falseNorthingMeters: 0,
      zoneWidthDeg: 6,
      zoneLabel: 'UTM múi 49N (6°, KTT 111°E)',
      utmZoneNumber: 49,
    },
    officialAreaOfUse: {
      minLonDeg: 108.0,
      maxLonDeg: 109.46,
      minLatDeg: 8.33,
      maxLatDeg: 23.4,
      descriptionVi: 'Việt Nam — đất liền phía đông kinh tuyến 108°E (108.00°E–109.46°E)',
    },
    nominalZoneExtent: {
      minLonDeg: 108.0,
      maxLonDeg: 114.0,
      widthDeg: 6,
      descriptionVi: 'Múi danh định 6° UTM 49N quanh 111°E (±3°: 108.0°E đến 114.0°E)',
    },
    safeProjectedDomain: TM_SAFE_PROJECTED_DOMAIN,
    sourceUrl: 'https://epsg.io/3406',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Preset học tập theo EPSG:3406 (VN-2000 múi 6° 49N); lưu ý vùng áp dụng chính thức đất liền Việt Nam hẹp hơn dải danh định 108°E–114°E.',
  },
  {
    code: 'EPSG:32648',
    name: 'WGS 84 / UTM zone 48N',
    shortLabelVi: 'WGS 84 / UTM múi 48N (KTT 105°, k0=0.9996)',
    datumCode: 'WGS84',
    datumName: 'World Geodetic System 1984 (EPSG:6326)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'projected',
    officialAxisOrder: 'easting_northing',
    officialAxisLabel: 'Easting (E), Northing (N) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Hiển thị tường minh X (Northing/Bắc) và Y (Easting/Đông) cùng nhãn E, N chuẩn UTM.',
    unit: 'meter',
    projection: {
      method: 'transverse_mercator',
      methodLabel: 'Transverse Mercator / UTM (múi 6°)',
      centralMeridianDeg: 105,
      latitudeOfOriginDeg: 0,
      scaleFactor: 0.9996,
      falseEastingMeters: 500_000,
      falseNorthingMeters: 0,
      zoneWidthDeg: 6,
      zoneLabel: 'UTM múi 48N (6°, KTT 105°E)',
      utmZoneNumber: 48,
    },
    officialAreaOfUse: {
      minLonDeg: 102.0,
      maxLonDeg: 108.0,
      minLatDeg: 0.0,
      maxLatDeg: 84.0,
      descriptionVi: 'Bắc bán cầu giữa 102°E và 108°E (0°N–84°N)',
    },
    nominalZoneExtent: {
      minLonDeg: 102.0,
      maxLonDeg: 108.0,
      widthDeg: 6,
      descriptionVi: 'Múi danh định 6° UTM 48N quanh 105°E (±3°: 102.0°E đến 108.0°E)',
    },
    safeProjectedDomain: TM_SAFE_PROJECTED_DOMAIN,
    sourceUrl: 'https://epsg.io/32648',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Hệ tọa độ phẳng UTM trên datum WGS 84; chuyển từ EPSG:4326 sang EPSG:32648 chỉ là phép chiếu, không chuyển datum.',
  },
  {
    code: 'EPSG:32649',
    name: 'WGS 84 / UTM zone 49N',
    shortLabelVi: 'WGS 84 / UTM múi 49N (KTT 111°, k0=0.9996)',
    datumCode: 'WGS84',
    datumName: 'World Geodetic System 1984 (EPSG:6326)',
    ellipsoid: WGS84_ELLIPSOID,
    kind: 'projected',
    officialAxisOrder: 'easting_northing',
    officialAxisLabel: 'Easting (E), Northing (N) [EPSG chính thức]',
    vietnameseDisplayNote:
      'Hiển thị tường minh X (Northing/Bắc) và Y (Easting/Đông) cùng nhãn E, N chuẩn UTM.',
    unit: 'meter',
    projection: {
      method: 'transverse_mercator',
      methodLabel: 'Transverse Mercator / UTM (múi 6°)',
      centralMeridianDeg: 111,
      latitudeOfOriginDeg: 0,
      scaleFactor: 0.9996,
      falseEastingMeters: 500_000,
      falseNorthingMeters: 0,
      zoneWidthDeg: 6,
      zoneLabel: 'UTM múi 49N (6°, KTT 111°E)',
      utmZoneNumber: 49,
    },
    officialAreaOfUse: {
      minLonDeg: 108.0,
      maxLonDeg: 114.0,
      minLatDeg: 0.0,
      maxLatDeg: 84.0,
      descriptionVi: 'Bắc bán cầu giữa 108°E và 114°E (0°N–84°N)',
    },
    nominalZoneExtent: {
      minLonDeg: 108.0,
      maxLonDeg: 114.0,
      widthDeg: 6,
      descriptionVi: 'Múi danh định 6° UTM 49N quanh 111°E (±3°: 108.0°E đến 114.0°E)',
    },
    safeProjectedDomain: TM_SAFE_PROJECTED_DOMAIN,
    sourceUrl: 'https://epsg.io/32649',
    retrievedDate: RETRIEVED_DATE,
    cadastralDisclaimerVi:
      'Hệ tọa độ phẳng UTM trên datum WGS 84; chuyển từ EPSG:4326 sang EPSG:32649 chỉ là phép chiếu, không chuyển datum.',
  },
]);

export const CRS_REGISTRY: ReadonlyMap<RegisteredCrsCode, CrsPreset> = new Map(
  SUPPORTED_CRS_LIST.map((preset) => [preset.code, preset]),
);

export function isRegisteredCrsCode(code: string): code is RegisteredCrsCode {
  return CRS_REGISTRY.has(code as RegisteredCrsCode);
}

export function getCrsPreset(code: string): CrsPreset | null {
  if (!isRegisteredCrsCode(code)) {
    return null;
  }
  return CRS_REGISTRY.get(code) ?? null;
}
