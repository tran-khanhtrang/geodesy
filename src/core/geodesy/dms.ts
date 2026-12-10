import type {
  DmsAngle,
  DmsCoordinate,
  LatitudeHemisphere,
  LongitudeHemisphere,
} from '../../domain/models/coordinate.ts';
import { NUMERICAL_POLICY } from './constants.ts';
import type { GeodesyResult } from './contracts.ts';

export type GeographicAxis = 'latitude' | 'longitude';

export interface DmsFormatOptions {
  readonly secondsDecimals?: number;
  readonly includeVietnameseDirection?: boolean;
}

export const DEFAULT_DMS_SECONDS_DECIMALS = 3;
export const DEFAULT_DECIMAL_DEGREES_MAX_DIGITS = 7;

/**
 * Fixed synthetic educational coordinate fixture (not any user's real position).
 */
export const EDUCATIONAL_COORDINATE_EXAMPLE = {
  latitudeDeg: 21.0285,
  longitudeDeg: 105.8542,
  expectedLatitudeDms: '21°01′42.600″ N',
  expectedLongitudeDms: '105°51′15.120″ E',
} as const;

const VIETNAMESE_DIRECTION_MAP: Record<
  LatitudeHemisphere | LongitudeHemisphere,
  string
> = {
  N: 'Bắc',
  S: 'Nam',
  E: 'Đông',
  W: 'Tây',
};

/**
 * Normalizes JavaScript negative zero (-0) to +0.
 */
export function normalizeSignedZero(value: number): number {
  return Object.is(value, -0) || value === 0 ? 0 : value;
}

function getAxisBounds(axis: GeographicAxis): { min: number; max: number } {
  return axis === 'latitude'
    ? NUMERICAL_POLICY.latitudeBoundsDeg
    : NUMERICAL_POLICY.longitudeBoundsDeg;
}

function validateSecondsDecimals(secondsDecimals: number): boolean {
  return (
    Number.isInteger(secondsDecimals) &&
    secondsDecimals >= 0 &&
    secondsDecimals <= 6
  );
}

/**
 * Converts a validated decimal-degree latitude or longitude to DMS components.
 *
 * Conventions:
 * - Uses IEEE-754 binary64 arithmetic on absolute angular magnitude.
 * - Rounds total arcseconds at the requested decimal precision BEFORE decomposing
 *   into degrees, minutes, and seconds so output never emits 60″ or 60′.
 * - Zero convention: exact 0, -0, and sub-precision negative values that round to
 *   0°00′00.000″ map canonically to N (latitude) or E (longitude).
 */
export function decimalDegreesToDms(
  decimalDegrees: number,
  axis: 'latitude',
  secondsDecimals?: number,
): GeodesyResult<DmsAngle<LatitudeHemisphere>>;
export function decimalDegreesToDms(
  decimalDegrees: number,
  axis: 'longitude',
  secondsDecimals?: number,
): GeodesyResult<DmsAngle<LongitudeHemisphere>>;
export function decimalDegreesToDms(
  decimalDegrees: number,
  axis: GeographicAxis,
  secondsDecimals: number = DEFAULT_DMS_SECONDS_DECIMALS,
): GeodesyResult<DmsAngle<LatitudeHemisphere | LongitudeHemisphere>> {
  if (!Number.isFinite(decimalDegrees)) {
    return {
      ok: false,
      code: 'invalid_input',
      message: `${axis} must be a finite number.`,
    };
  }

  if (!validateSecondsDecimals(secondsDecimals)) {
    return {
      ok: false,
      code: 'invalid_input',
      message: 'DMS seconds precision must be an integer between 0 and 6.',
    };
  }

  const bounds = getAxisBounds(axis);
  if (decimalDegrees < bounds.min || decimalDegrees > bounds.max) {
    return {
      ok: false,
      code: 'invalid_input',
      message: `${axis} must be within [${bounds.min}, ${bounds.max}] degrees.`,
    };
  }

  const normalized = normalizeSignedZero(decimalDegrees);
  const scale = 10 ** secondsDecimals;
  const scaledPerMinute = 60 * scale;
  const scaledPerDegree = 3600 * scale;

  const totalScaledArcseconds = Math.round(
    Math.abs(normalized) * 3600 * scale,
  );

  const degrees = Math.floor(totalScaledArcseconds / scaledPerDegree);
  const remainderAfterDegrees = totalScaledArcseconds % scaledPerDegree;
  const minutes = Math.floor(remainderAfterDegrees / scaledPerMinute);
  const remainderAfterMinutes = remainderAfterDegrees % scaledPerMinute;
  const seconds = remainderAfterMinutes / scale;

  const isStrictlyNegativeAfterRounding =
    normalized < 0 && totalScaledArcseconds > 0;

  const hemisphere: LatitudeHemisphere | LongitudeHemisphere =
    axis === 'latitude'
      ? isStrictlyNegativeAfterRounding
        ? 'S'
        : 'N'
      : isStrictlyNegativeAfterRounding
        ? 'W'
        : 'E';

  return {
    ok: true,
    value: {
      degrees,
      minutes,
      seconds,
      hemisphere,
    },
  };
}

/**
 * Converts a geographic latitude/longitude pair to a structured DmsCoordinate.
 */
export function geographicPairToDms(
  latitudeDeg: number,
  longitudeDeg: number,
  crsCode: string = 'EPSG:4326',
  secondsDecimals: number = DEFAULT_DMS_SECONDS_DECIMALS,
): GeodesyResult<DmsCoordinate> {
  if (crsCode.trim().length === 0) {
    return {
      ok: false,
      code: 'invalid_input',
      message: 'CRS code is required for DMS coordinate conversion.',
    };
  }

  const latResult = decimalDegreesToDms(
    latitudeDeg,
    'latitude',
    secondsDecimals,
  );
  if (!latResult.ok) {
    return latResult;
  }

  const lonResult = decimalDegreesToDms(
    longitudeDeg,
    'longitude',
    secondsDecimals,
  );
  if (!lonResult.ok) {
    return lonResult;
  }

  return {
    ok: true,
    value: {
      latitude: latResult.value,
      longitude: lonResult.value,
      crsCode,
    },
  };
}

/**
 * Pure reverse conversion from structured DMS components to signed decimal degrees.
 * Validates explicit hemisphere, integer degrees/minutes, minute/second ranges, and endpoints.
 */
export function dmsToDecimalDegrees(
  dms: DmsAngle<LatitudeHemisphere>,
  axis: 'latitude',
): GeodesyResult<number>;
export function dmsToDecimalDegrees(
  dms: DmsAngle<LongitudeHemisphere>,
  axis: 'longitude',
): GeodesyResult<number>;
export function dmsToDecimalDegrees(
  dms: DmsAngle<LatitudeHemisphere | LongitudeHemisphere>,
  axis: GeographicAxis,
): GeodesyResult<number> {
  if (
    !Number.isInteger(dms.degrees) ||
    dms.degrees < 0 ||
    !Number.isInteger(dms.minutes) ||
    dms.minutes < 0 ||
    dms.minutes >= 60 ||
    !Number.isFinite(dms.seconds) ||
    dms.seconds < 0 ||
    dms.seconds >= 60
  ) {
    return {
      ok: false,
      code: 'invalid_input',
      message:
        'DMS requires non-negative integer degrees, minutes in [0, 59], and finite seconds in [0, 60).',
    };
  }

  const validHemispheres =
    axis === 'latitude' ? ['N', 'S'] : ['E', 'W'];
  if (!validHemispheres.includes(dms.hemisphere)) {
    return {
      ok: false,
      code: 'invalid_input',
      message: `Invalid hemisphere "${dms.hemisphere}" for ${axis}.`,
    };
  }

  const maxMagnitude = axis === 'latitude' ? 90 : 180;
  const magnitude = dms.degrees + dms.minutes / 60 + dms.seconds / 3600;
  if (magnitude > maxMagnitude) {
    return {
      ok: false,
      code: 'invalid_input',
      message: `${axis} DMS magnitude exceeds maximum ${maxMagnitude}°.`,
    };
  }

  const sign = dms.hemisphere === 'S' || dms.hemisphere === 'W' ? -1 : 1;
  return {
    ok: true,
    value: normalizeSignedZero(sign * magnitude),
  };
}

/**
 * Formats DMS components into canonical string form, e.g.:
 * `21°01′42.600″ N` or `21°01′42.600″ N (Bắc)`.
 */
export function formatDmsAngle(
  dms: DmsAngle<LatitudeHemisphere | LongitudeHemisphere>,
  options: DmsFormatOptions = {},
): string {
  const secondsDecimals =
    options.secondsDecimals ?? DEFAULT_DMS_SECONDS_DECIMALS;
  const paddedMinutes = String(dms.minutes).padStart(2, '0');

  const fixedSeconds = dms.seconds.toFixed(secondsDecimals);
  const [secIntPart = '0', secFracPart] = fixedSeconds.split('.');
  const paddedSecInt = secIntPart.padStart(2, '0');
  const formattedSeconds =
    secFracPart !== undefined ? `${paddedSecInt}.${secFracPart}` : paddedSecInt;

  const base = `${dms.degrees}°${paddedMinutes}′${formattedSeconds}″ ${dms.hemisphere}`;
  if (options.includeVietnameseDirection) {
    return `${base} (${VIETNAMESE_DIRECTION_MAP[dms.hemisphere]})`;
  }
  return base;
}

/**
 * Formats decimal degrees with up to `maxDecimals` fractional digits (default 7)
 * without scientific notation and without negative zero.
 */
export function formatDecimalDegrees(
  value: number,
  maxDecimals: number = DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
): string {
  const normalized = normalizeSignedZero(value);
  const fixed = normalized.toFixed(maxDecimals);
  const trimmed = fixed.includes('.')
    ? fixed.replace(/\.?0+$/, '')
    : fixed;
  return trimmed === '-0' ? '0' : trimmed;
}
