import * as geographiclib from 'geographiclib-geodesic';
import { NUMERICAL_POLICY, WGS84_ELLIPSOID } from './constants.ts';

type GeodesicNamespace = typeof geographiclib.Geodesic;

const resolvedGeodesicModule = geographiclib as unknown as {
  readonly Geodesic?: GeodesicNamespace;
  readonly default?: { readonly Geodesic?: GeodesicNamespace };
};

const GeodesicNs =
  resolvedGeodesicModule.Geodesic ?? resolvedGeodesicModule.default?.Geodesic;

if (!GeodesicNs) {
  throw new Error(
    'Failed to resolve Geodesic namespace from geographiclib-geodesic.',
  );
}

export const WGS84_GEODESIC_MAX_DIRECT_DISTANCE_M = 20_000_000;

export interface Wgs84GeoPoint {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
}

export type GeodesicAzimuthAmbiguityReason =
  | 'coincident_points'
  | 'exact_antipodal'
  | 'pole_conventional';

export interface Wgs84GeodesicInverseOutput {
  readonly distanceMeters: number;
  /** Initial forward azimuth at point A toward B in [0, 360), or null when non-unique/undefined. */
  readonly initialForwardAzimuthDeg: number | null;
  /** Forward azimuth of the geodesic continuing at endpoint B in [0, 360), or null when non-unique/undefined. */
  readonly endpointForwardAzimuthDeg: number | null;
  /** Reverse initial azimuth at point B looking back toward A in [0, 360), or null when non-unique/undefined. */
  readonly reverseInitialAzimuthAtBDeg: number | null;
  readonly ambiguityReason: GeodesicAzimuthAmbiguityReason | null;
  readonly notesVi: readonly string[];
}

export interface Wgs84GeodesicDirectOutput {
  readonly destination: Wgs84GeoPoint;
  readonly initialAzimuthDeg: number;
  readonly distanceMeters: number;
  /** Forward azimuth continuing at destination B in [0, 360). */
  readonly endpointForwardAzimuthDeg: number;
  /** Reverse initial azimuth at destination B back toward origin A in [0, 360). */
  readonly reverseInitialAzimuthAtDestDeg: number;
  readonly notesVi: readonly string[];
}

export interface Wgs84GeodesicPolygonRawOutput {
  readonly signedAreaSqM: number;
  readonly absAreaSqM: number;
  readonly perimeterMeters: number;
}

export type GeodesicEngineResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly code: 'invalid_input' | 'out_of_range'; readonly messageVi: string };

/**
 * Normalizes any finite angle in degrees to [0, 360), avoiding -0 and 360.
 */
export function normalizeAzimuth360(angleDeg: number): number {
  const mod = ((angleDeg % 360) + 360) % 360;
  const normalized = mod === 360 || Object.is(mod, -0) ? 0 : mod;
  return normalized;
}

/**
 * Normalizes longitude to the documented half-open interval [-180, 180).
 */
export function normalizeLongitudeHalfOpen(lonDeg: number): number {
  if (lonDeg >= -180 && lonDeg < 180) {
    return Object.is(lonDeg, -0) ? 0 : lonDeg;
  }
  const shifted = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
  if (shifted === 180) {
    return -180;
  }
  return Object.is(shifted, -0) ? 0 : shifted;
}

/**
 * Smallest circular angular difference in degrees within [0, 180].
 */
export function circularAngleDiffDeg(aDeg: number, bDeg: number): number {
  const diff = Math.abs(normalizeAzimuth360(aDeg) - normalizeAzimuth360(bDeg));
  return diff > 180 ? 360 - diff : diff;
}

function validateWgs84Point(
  point: Wgs84GeoPoint,
  labelVi: string,
): string | null {
  if (!Number.isFinite(point.latitudeDeg) || !Number.isFinite(point.longitudeDeg)) {
    return `Tọa độ ${labelVi} phải là số hữu hạn.`;
  }
  if (
    point.latitudeDeg < NUMERICAL_POLICY.latitudeBoundsDeg.min ||
    point.latitudeDeg > NUMERICAL_POLICY.latitudeBoundsDeg.max
  ) {
    return `Vĩ độ ${labelVi} phải nằm trong khoảng [-90°, 90°].`;
  }
  if (
    point.longitudeDeg < NUMERICAL_POLICY.longitudeBoundsDeg.min ||
    point.longitudeDeg > NUMERICAL_POLICY.longitudeBoundsDeg.max
  ) {
    return `Kinh độ ${labelVi} phải nằm trong khoảng [-180°, 180°].`;
  }
  return null;
}

/**
 * Isolated GeographicLib WGS 84 geodesic adapter.
 * Uses explicit WGS 84 parameters: a = 6378137 m, f = 1 / 298.257223563.
 * This is the ONLY file in src/ importing `geographiclib-geodesic`.
 */
const WGS84_GEOD = new GeodesicNs.Geodesic(
  WGS84_ELLIPSOID.semiMajorAxisMeters,
  1 / WGS84_ELLIPSOID.inverseFlattening,
);

export function solveWgs84GeodesicInverse(
  from: Wgs84GeoPoint,
  to: Wgs84GeoPoint,
): GeodesicEngineResult<Wgs84GeodesicInverseOutput> {
  const errA = validateWgs84Point(from, 'điểm A');
  if (errA) {
    return { ok: false, code: 'invalid_input', messageVi: errA };
  }
  const errB = validateWgs84Point(to, 'điểm B');
  if (errB) {
    return { ok: false, code: 'invalid_input', messageVi: errB };
  }

  const samePole =
    (Math.abs(from.latitudeDeg) === 90 && from.latitudeDeg === to.latitudeDeg);
  const lonDiff = circularAngleDiffDeg(from.longitudeDeg, to.longitudeDeg);
  const coincident =
    samePole || (from.latitudeDeg === to.latitudeDeg && lonDiff === 0);

  if (coincident) {
    return {
      ok: true,
      value: {
        distanceMeters: 0,
        initialForwardAzimuthDeg: null,
        endpointForwardAzimuthDeg: null,
        reverseInitialAzimuthAtBDeg: null,
        ambiguityReason: 'coincident_points',
        notesVi: [
          'Hai điểm trùng nhau: khoảng cách trắc địa bằng 0 m và góc phương vị không xác định (không quy về 0°).',
        ],
      },
    };
  }

  const raw = WGS84_GEOD.Inverse(
    from.latitudeDeg,
    from.longitudeDeg,
    to.latitudeDeg,
    to.longitudeDeg,
  );
  const distanceMeters = raw.s12 ?? 0;

  const isExactAntipodal =
    Math.abs(from.latitudeDeg + to.latitudeDeg) < 1e-12 &&
    (Math.abs(from.latitudeDeg) === 90 || Math.abs(lonDiff - 180) < 1e-12);

  if (isExactAntipodal) {
    return {
      ok: true,
      value: {
        distanceMeters,
        initialForwardAzimuthDeg: null,
        endpointForwardAzimuthDeg: null,
        reverseInitialAzimuthAtBDeg: null,
        ambiguityReason: 'exact_antipodal',
        notesVi: [
          'Hai điểm đối cực chính xác trên ellipsoid: khoảng cách trắc địa xác định, nhưng đường trắc địa ngắn nhất không duy nhất nên góc phương vị không duy nhất.',
        ],
      },
    };
  }

  const notesVi: string[] = [];
  let ambiguityReason: GeodesicAzimuthAmbiguityReason | null = null;
  if (Math.abs(from.latitudeDeg) === 90 || Math.abs(to.latitudeDeg) === 90) {
    ambiguityReason = 'pole_conventional';
    notesVi.push(
      'Một đầu mút nằm đúng tại cực (±90°): góc phương vị tại cực chỉ mang tính quy ước theo kinh tuyến điểm còn lại, không duy nhất theo hướng Bắc/Nam địa phương.',
    );
  }

  notesVi.push(
    'Tính trên ellipsoid WGS 84 (a = 6 378 137 m, 1/f = 298.257223563, h = 0 m); không tính ảnh hưởng địa hình/độ cao và không lấy hướng Bắc từ la bàn thiết bị.',
  );

  const initialForwardAzimuthDeg = normalizeAzimuth360(raw.azi1 ?? 0);
  const endpointForwardAzimuthDeg = normalizeAzimuth360(raw.azi2 ?? 0);
  const reverseInitialAzimuthAtBDeg = normalizeAzimuth360(
    endpointForwardAzimuthDeg + 180,
  );

  return {
    ok: true,
    value: {
      distanceMeters,
      initialForwardAzimuthDeg,
      endpointForwardAzimuthDeg,
      reverseInitialAzimuthAtBDeg,
      ambiguityReason,
      notesVi,
    },
  };
}

export function solveWgs84GeodesicDirect(
  start: Wgs84GeoPoint,
  azimuthDeg: number,
  distanceMeters: number,
): GeodesicEngineResult<Wgs84GeodesicDirectOutput> {
  const errStart = validateWgs84Point(start, 'điểm gốc');
  if (errStart) {
    return { ok: false, code: 'invalid_input', messageVi: errStart };
  }
  if (!Number.isFinite(azimuthDeg) || azimuthDeg < 0 || azimuthDeg > 360) {
    return {
      ok: false,
      code: 'out_of_range',
      messageVi:
        'Góc phương vị ban đầu phải nằm trong khoảng [0°, 360°] (360° được chuẩn hóa về 0°).',
    };
  }
  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    return {
      ok: false,
      code: 'out_of_range',
      messageVi: 'Khoảng cách trắc địa phải là số hữu hạn không âm (d ≥ 0 m).',
    };
  }
  if (distanceMeters > WGS84_GEODESIC_MAX_DIRECT_DISTANCE_M) {
    return {
      ok: false,
      code: 'out_of_range',
      messageVi:
        'Phạm vi học tập của bài toán thuận trên ellipsoid giới hạn khoảng cách tối đa 20 000 km (20 000 000 m).',
    };
  }

  const normalizedAzimuth = azimuthDeg === 360 ? 0 : normalizeAzimuth360(azimuthDeg);

  if (distanceMeters === 0) {
    return {
      ok: true,
      value: {
        destination: {
          latitudeDeg: Object.is(start.latitudeDeg, -0) ? 0 : start.latitudeDeg,
          longitudeDeg: normalizeLongitudeHalfOpen(start.longitudeDeg),
        },
        initialAzimuthDeg: normalizedAzimuth,
        distanceMeters: 0,
        endpointForwardAzimuthDeg: normalizedAzimuth,
        reverseInitialAzimuthAtDestDeg: normalizeAzimuth360(
          normalizedAzimuth + 180,
        ),
        notesVi: [
          'Khoảng cách d = 0 m: điểm đích trùng nguyên điểm xuất phát.',
        ],
      },
    };
  }

  const raw = WGS84_GEOD.Direct(
    start.latitudeDeg,
    start.longitudeDeg,
    normalizedAzimuth,
    distanceMeters,
  );

  const destLat = Object.is(raw.lat2 ?? start.latitudeDeg, -0)
    ? 0
    : (raw.lat2 ?? start.latitudeDeg);
  const destLon = normalizeLongitudeHalfOpen(raw.lon2 ?? start.longitudeDeg);
  const endpointForwardAzimuthDeg = normalizeAzimuth360(raw.azi2 ?? 0);

  return {
    ok: true,
    value: {
      destination: {
        latitudeDeg: destLat,
        longitudeDeg: destLon,
      },
      initialAzimuthDeg: normalizedAzimuth,
      distanceMeters,
      endpointForwardAzimuthDeg,
      reverseInitialAzimuthAtDestDeg: normalizeAzimuth360(
        endpointForwardAzimuthDeg + 180,
      ),
      notesVi: [
        'Bài toán trắc địa thuận trên ellipsoid WGS 84 (GeographicLib), kinh độ kết quả chuẩn hóa vào nửa khoảng [-180°, 180°).',
      ],
    },
  };
}

export function computeWgs84GeodesicPolygonRaw(
  vertices: readonly Wgs84GeoPoint[],
): Wgs84GeodesicPolygonRawOutput {
  const poly = WGS84_GEOD.Polygon(false);
  for (const v of vertices) {
    poly.AddPoint(v.latitudeDeg, v.longitudeDeg);
  }
  const computed = poly.Compute(false, true);
  const signedAreaSqM = computed.area ?? 0;
  return {
    signedAreaSqM: Object.is(signedAreaSqM, -0) ? 0 : signedAreaSqM,
    absAreaSqM: Math.abs(signedAreaSqM),
    perimeterMeters: computed.perimeter,
  };
}
