import {
  solveWgs84GeodesicDirect,
  WGS84_ELLIPSOID,
} from '../geodesy/index.ts';
import type { Wgs84LonLat } from '../../domain/models/surveyGeometry.ts';

/**
 * Spherical Web Mercator (EPSG:3857) display-projection constants.
 * Used strictly at the map visualization boundary — NEVER for surveying measurements
 * or persisted coordinate storage.
 */
export const WEB_MERCATOR_RADIUS_M = WGS84_ELLIPSOID.semiMajorAxisMeters; // 6378137 m
export const WEB_MERCATOR_HALF_WORLD_M = Math.PI * WEB_MERCATOR_RADIUS_M; // 20037508.342789244 m
export const WEB_MERCATOR_MAX_LAT_DEG =
  ((2 * Math.atan(Math.exp(Math.PI)) - Math.PI / 2) * 180) / Math.PI; // ~85.05112877980659°

export const HANOI_DEMO_CENTER_WGS84: Wgs84LonLat = [105.8542, 21.0285];

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

export type WebMercatorCoord = readonly [xMeters: number, yMeters: number];

export type WebMercatorProjectionResult<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly code: 'invalid_coordinate' | 'out_of_mercator_latitude_bounds';
      readonly messageVi: string;
    };

/**
 * Analytical spherical Web Mercator projection (EPSG:4326 -> EPSG:3857) for map display only.
 * Longitude endpoint policy: closed interval [-180°, +180°] inclusive so lon = +180° maps to
 * +20037508.342789244 m and lon = -180° maps to -20037508.342789244 m without wrapping.
 * Latitude beyond ±85.05112878° is rejected explicitly without altering stored coordinates.
 */
export function wgs84ToWebMercatorDisplay(
  longitudeDeg: number,
  latitudeDeg: number,
): WebMercatorProjectionResult<WebMercatorCoord> {
  if (!Number.isFinite(longitudeDeg) || !Number.isFinite(latitudeDeg)) {
    return {
      ok: false,
      code: 'invalid_coordinate',
      messageVi: 'Kinh độ và vĩ độ hiển thị phải là số hữu hạn.',
    };
  }
  if (longitudeDeg < -180 || longitudeDeg > 180) {
    return {
      ok: false,
      code: 'invalid_coordinate',
      messageVi: `Kinh độ ${longitudeDeg}° nằm ngoài khoảng [-180°, 180°].`,
    };
  }
  if (latitudeDeg < -90 || latitudeDeg > 90) {
    return {
      ok: false,
      code: 'invalid_coordinate',
      messageVi: `Vĩ độ ${latitudeDeg}° nằm ngoài khoảng [-90°, 90°].`,
    };
  }
  if (Math.abs(latitudeDeg) > WEB_MERCATOR_MAX_LAT_DEG) {
    return {
      ok: false,
      code: 'out_of_mercator_latitude_bounds',
      messageVi: `Vĩ độ ${latitudeDeg.toFixed(6)}° vượt giới hạn hiển thị phép chiếu Web Mercator EPSG:3857 (±${WEB_MERCATOR_MAX_LAT_DEG.toFixed(8)}°). Tọa độ gốc vẫn được giữ nguyên nhưng không thể vẽ trực tiếp trên nền EPSG:3857.`,
    };
  }

  const lambdaRad = longitudeDeg * DEG_TO_RAD;
  const phiRad = latitudeDeg * DEG_TO_RAD;
  const x = longitudeDeg === 0 ? 0 : WEB_MERCATOR_RADIUS_M * lambdaRad;
  const y =
    latitudeDeg === 0
      ? 0
      : WEB_MERCATOR_RADIUS_M * Math.log(Math.tan(Math.PI / 4 + phiRad / 2));

  return {
    ok: true,
    value: [Object.is(x, -0) ? 0 : x, Object.is(y, -0) ? 0 : y],
  };
}

/**
 * Analytical inverse spherical Web Mercator projection (EPSG:3857 -> EPSG:4326) for map click / pointer readout.
 */
export function webMercatorToWgs84Display(
  xMeters: number,
  yMeters: number,
): WebMercatorProjectionResult<Wgs84LonLat> {
  if (!Number.isFinite(xMeters) || !Number.isFinite(yMeters)) {
    return {
      ok: false,
      code: 'invalid_coordinate',
      messageVi: 'Tọa độ hiển thị EPSG:3857 không hữu hạn.',
    };
  }

  let lonDeg = (xMeters / WEB_MERCATOR_RADIUS_M) * RAD_TO_DEG;
  // Normalize scrolled world copies back into [-180, 180]
  if (lonDeg > 180 || lonDeg < -180) {
    const wrapped = ((((lonDeg + 180) % 360) + 360) % 360) - 180;
    lonDeg = wrapped === -180 && xMeters > 0 ? 180 : wrapped;
  }

  const latRad = 2 * Math.atan(Math.exp(yMeters / WEB_MERCATOR_RADIUS_M)) - Math.PI / 2;
  const latDeg = latRad * RAD_TO_DEG;

  if (!Number.isFinite(lonDeg) || !Number.isFinite(latDeg)) {
    return {
      ok: false,
      code: 'invalid_coordinate',
      messageVi: 'Không thể quy đổi ngược tọa độ hiển thị sang WGS 84.',
    };
  }

  return {
    ok: true,
    value: [Object.is(lonDeg, -0) ? 0 : lonDeg, Object.is(latDeg, -0) ? 0 : latDeg],
  };
}

export const MAX_UNCERTAINTY_CIRCLE_RADIUS_M = 500_000;

/**
 * Generates an approximate geodesic uncertainty ring in WGS 84 [lon, lat] around a reported point
 * using Phase 03 WGS 84 direct geodesic solver (GeographicLib).
 * Avoids using a naive EPSG:3857 radius as ground metres (which distorts by 1/cos(lat)).
 * Returns null if accuracy is missing, non-positive, non-finite, or exceeds safe display bounds.
 */
export function buildGeodesicUncertaintyCircleWgs84(
  longitudeDeg: number,
  latitudeDeg: number,
  horizontalAccuracyMeters: number | null,
  segmentCount: number = 64,
): readonly Wgs84LonLat[] | null {
  if (
    horizontalAccuracyMeters === null ||
    !Number.isFinite(horizontalAccuracyMeters) ||
    horizontalAccuracyMeters <= 0 ||
    horizontalAccuracyMeters > MAX_UNCERTAINTY_CIRCLE_RADIUS_M
  ) {
    return null;
  }
  if (
    !Number.isFinite(longitudeDeg) ||
    !Number.isFinite(latitudeDeg) ||
    Math.abs(latitudeDeg) > WEB_MERCATOR_MAX_LAT_DEG
  ) {
    return null;
  }

  const steps = Math.max(16, Math.min(128, Math.floor(segmentCount)));
  const ring: Wgs84LonLat[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const azDeg = (i * 360) / steps;
    const solved = solveWgs84GeodesicDirect(
      { latitudeDeg, longitudeDeg },
      azDeg,
      horizontalAccuracyMeters,
    );
    if (!solved.ok) {
      return null;
    }
    if (Math.abs(solved.value.destination.latitudeDeg) > WEB_MERCATOR_MAX_LAT_DEG) {
      return null;
    }
    ring.push([
      solved.value.destination.longitudeDeg,
      solved.value.destination.latitudeDeg,
    ]);
  }
  return ring;
}
