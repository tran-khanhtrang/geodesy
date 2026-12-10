import type { EllipsoidDefinition } from '../../domain/models/crs.ts';
import type { RotationConvention } from '../../domain/models/helmert.ts';
import { WGS84_ELLIPSOID } from './constants.ts';
import type { GeodesyResult } from './contracts.ts';
import type { RawHelmert7Values } from './operationRegistry.ts';

export const ARCSEC_TO_RAD = Math.PI / (180 * 3600);
export const RAD_TO_ARCSEC = (180 * 3600) / Math.PI;
export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;

export function arcsecToRadians(arcsec: number): number {
  return arcsec * ARCSEC_TO_RAD;
}

export function radiansToArcsec(radians: number): number {
  return radians * RAD_TO_ARCSEC;
}

export function ppmToScaleFactor(ppm: number): number {
  return 1 + ppm * 1e-6;
}

export interface NormalizedPositionVectorHelmert {
  readonly convention: 'position_vector';
  readonly txMeters: number;
  readonly tyMeters: number;
  readonly tzMeters: number;
  readonly rxArcsec: number;
  readonly ryArcsec: number;
  readonly rzArcsec: number;
  readonly rxRadians: number;
  readonly ryRadians: number;
  readonly rzRadians: number;
  readonly scalePpm: number;
  readonly scaleFactor: number;
  readonly towgs84String: string;
}

function normalizeZero(value: number): number {
  return Object.is(value, -0) || value === 0 ? 0 : value;
}

/**
 * Normalizes a 7-parameter Helmert set (for the SAME transformation direction)
 * into Proj4js's classic `+towgs84` Position Vector convention.
 *
 * When source convention is `coordinate_frame` (EPSG:9607), ONLY the three
 * rotations (Rx, Ry, Rz) are negated; translations (Tx, Ty, Tz) and scale (ppm)
 * remain unchanged.
 */
export function normalizeHelmertToPositionVector(
  raw: RawHelmert7Values,
  sourceConvention: RotationConvention,
): NormalizedPositionVectorHelmert {
  const rotationSign = sourceConvention === 'coordinate_frame' ? -1 : 1;
  const rxArcsec = normalizeZero(raw.rxArcsec * rotationSign);
  const ryArcsec = normalizeZero(raw.ryArcsec * rotationSign);
  const rzArcsec = normalizeZero(raw.rzArcsec * rotationSign);

  const txMeters = normalizeZero(raw.txMeters);
  const tyMeters = normalizeZero(raw.tyMeters);
  const tzMeters = normalizeZero(raw.tzMeters);
  const scalePpm = normalizeZero(raw.scalePpm);

  const towgs84Values = [
    txMeters,
    tyMeters,
    tzMeters,
    rxArcsec,
    ryArcsec,
    rzArcsec,
    scalePpm,
  ].join(',');

  return {
    convention: 'position_vector',
    txMeters,
    tyMeters,
    tzMeters,
    rxArcsec,
    ryArcsec,
    rzArcsec,
    rxRadians: arcsecToRadians(rxArcsec),
    ryRadians: arcsecToRadians(ryArcsec),
    rzRadians: arcsecToRadians(rzArcsec),
    scalePpm,
    scaleFactor: ppmToScaleFactor(scalePpm),
    towgs84String: `+towgs84=${towgs84Values}`,
  };
}

export type Matrix3x3 = readonly [
  readonly [number, number, number],
  readonly [number, number, number],
  readonly [number, number, number],
];

/**
 * Builds the linearized small-angle 3x3 rotation matrix R:
 * - Position Vector:  [[1, -rz, ry], [rz, 1, -rx], [-ry, rx, 1]]
 * - Coordinate Frame: uses negated rotations, i.e. [[1, rz, -ry], [-rz, 1, rx], [ry, -rx, 1]]
 */
export function buildSmallAngleRotationMatrix(
  rxRadians: number,
  ryRadians: number,
  rzRadians: number,
  convention: RotationConvention,
): Matrix3x3 {
  const sign = convention === 'coordinate_frame' ? -1 : 1;
  const rx = rxRadians * sign;
  const ry = ryRadians * sign;
  const rz = rzRadians * sign;

  return [
    [1, -rz, ry],
    [rz, 1, -rx],
    [-ry, rx, 1],
  ];
}

function invertMatrix3x3(m: Matrix3x3): Matrix3x3 | null {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;

  const c00 = e * i - f * h;
  const c01 = -(d * i - f * g);
  const c02 = d * h - e * g;

  const c10 = -(b * i - c * h);
  const c11 = a * i - c * g;
  const c12 = -(a * h - b * g);

  const c20 = b * f - c * e;
  const c21 = -(a * f - c * d);
  const c22 = a * e - b * d;

  const det = a * c00 + b * c01 + c * c02;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-15) {
    return null;
  }

  return [
    [c00 / det, c10 / det, c20 / det],
    [c01 / det, c11 / det, c21 / det],
    [c02 / det, c12 / det, c22 / det],
  ];
}

export interface EcefCartesianPoint {
  readonly xMeters: number;
  readonly yMeters: number;
  readonly zMeters: number;
}

export interface EcefHelmertParameters extends RawHelmert7Values {
  readonly convention: RotationConvention;
}

/**
 * Educational static small-angle 7-parameter Helmert kernel in geocentric ECEF X, Y, Z (m).
 *
 * Forward:  X_target = T + (1 + s * 1e-6) * R * X_source
 * Inverse:  X_source = R^{-1} * ((X_target - T) / (1 + s * 1e-6))
 *           Uses exact 3x3 matrix inversion, NOT naive negation of all seven parameters.
 */
export function transformEcefHelmert(
  point: EcefCartesianPoint,
  params: EcefHelmertParameters,
  direction: 'forward' | 'inverse',
): GeodesyResult<EcefCartesianPoint> {
  if (
    !Number.isFinite(point.xMeters) ||
    !Number.isFinite(point.yMeters) ||
    !Number.isFinite(point.zMeters)
  ) {
    return {
      ok: false,
      code: 'invalid_input',
      message: 'Tọa độ địa tâm ECEF (X, Y, Z) phải là các số hữu hạn (mét).',
    };
  }

  const numericParams = [
    params.txMeters,
    params.tyMeters,
    params.tzMeters,
    params.rxArcsec,
    params.ryArcsec,
    params.rzArcsec,
    params.scalePpm,
  ];
  if (numericParams.some((v) => !Number.isFinite(v))) {
    return {
      ok: false,
      code: 'invalid_input',
      message: 'Tất cả 7 tham số Helmert phải là các số hữu hạn.',
    };
  }

  const scaleFactor = ppmToScaleFactor(params.scalePpm);
  if (!Number.isFinite(scaleFactor) || scaleFactor <= 0) {
    return {
      ok: false,
      code: 'invalid_input',
      message: 'Hệ số tỷ lệ (1 + s·10⁻⁶) phải dương và hữu hạn.',
    };
  }

  const R = buildSmallAngleRotationMatrix(
    arcsecToRadians(params.rxArcsec),
    arcsecToRadians(params.ryArcsec),
    arcsecToRadians(params.rzArcsec),
    params.convention,
  );

  if (direction === 'forward') {
    const rx =
      R[0][0] * point.xMeters +
      R[0][1] * point.yMeters +
      R[0][2] * point.zMeters;
    const ry =
      R[1][0] * point.xMeters +
      R[1][1] * point.yMeters +
      R[1][2] * point.zMeters;
    const rz =
      R[2][0] * point.xMeters +
      R[2][1] * point.yMeters +
      R[2][2] * point.zMeters;

    return {
      ok: true,
      value: {
        xMeters: params.txMeters + scaleFactor * rx,
        yMeters: params.tyMeters + scaleFactor * ry,
        zMeters: params.tzMeters + scaleFactor * rz,
      },
    };
  }

  const Rinv = invertMatrix3x3(R);
  if (!Rinv) {
    return {
      ok: false,
      code: 'invalid_input',
      message: 'Ma trận quay Helmert suy biến, không thể nghịch đảo.',
    };
  }

  const dx = (point.xMeters - params.txMeters) / scaleFactor;
  const dy = (point.yMeters - params.tyMeters) / scaleFactor;
  const dz = (point.zMeters - params.tzMeters) / scaleFactor;

  return {
    ok: true,
    value: {
      xMeters: Rinv[0][0] * dx + Rinv[0][1] * dy + Rinv[0][2] * dz,
      yMeters: Rinv[1][0] * dx + Rinv[1][1] * dy + Rinv[1][2] * dz,
      zMeters: Rinv[2][0] * dx + Rinv[2][1] * dy + Rinv[2][2] * dz,
    },
  };
}

/**
 * Pure geodetic (lonDeg, latDeg, ellipsoidalHeightM) -> ECEF Cartesian (X, Y, Z)
 * on the specified ellipsoid (default WGS 84).
 * Useful for educational ECEF examples and independent 2D fixture cross-checks.
 */
export function geodeticToEcef(
  longitudeDeg: number,
  latitudeDeg: number,
  heightMeters: number = 0,
  ellipsoid: EllipsoidDefinition = WGS84_ELLIPSOID,
): EcefCartesianPoint {
  const a = ellipsoid.semiMajorAxisMeters;
  const f = 1 / ellipsoid.inverseFlattening;
  const e2 = 2 * f - f * f;

  const phi = latitudeDeg * DEG_TO_RAD;
  const lam = longitudeDeg * DEG_TO_RAD;
  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const N = a / Math.sqrt(1 - e2 * sinPhi * sinPhi);

  return {
    xMeters: (N + heightMeters) * cosPhi * Math.cos(lam),
    yMeters: (N + heightMeters) * cosPhi * Math.sin(lam),
    zMeters: (N * (1 - e2) + heightMeters) * sinPhi,
  };
}

/**
 * Pure ECEF Cartesian (X, Y, Z) -> geodetic (lonDeg, latDeg, heightMeters)
 * via iterative Bowring/geocentric convergence on the specified ellipsoid.
 */
export function ecefToGeodetic(
  point: EcefCartesianPoint,
  ellipsoid: EllipsoidDefinition = WGS84_ELLIPSOID,
): {
  readonly longitudeDeg: number;
  readonly latitudeDeg: number;
  readonly heightMeters: number;
} {
  const a = ellipsoid.semiMajorAxisMeters;
  const f = 1 / ellipsoid.inverseFlattening;
  const e2 = 2 * f - f * f;

  const p = Math.hypot(point.xMeters, point.yMeters);
  const lam = Math.atan2(point.yMeters, point.xMeters);

  if (p < 1e-12) {
    const latSign = point.zMeters >= 0 ? 1 : -1;
    const b = a * (1 - f);
    return {
      longitudeDeg: 0,
      latitudeDeg: latSign * 90,
      heightMeters: Math.abs(point.zMeters) - b,
    };
  }

  let phi = Math.atan2(point.zMeters, p * (1 - e2));
  let h = 0;
  for (let i = 0; i < 15; i += 1) {
    const sinPhi = Math.sin(phi);
    const cosPhi = Math.cos(phi);
    const N = a / Math.sqrt(1 - e2 * sinPhi * sinPhi);
    h = p / cosPhi - N;
    const nextPhi = Math.atan2(point.zMeters, p * (1 - (e2 * N) / (N + h)));
    if (Math.abs(nextPhi - phi) < 1e-14) {
      phi = nextPhi;
      break;
    }
    phi = nextPhi;
  }

  return {
    longitudeDeg: lam * RAD_TO_DEG,
    latitudeDeg: phi * RAD_TO_DEG,
    heightMeters: h,
  };
}
