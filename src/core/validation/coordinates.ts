import type {
  CoordinateValue,
  GeographicCoordinate,
  PositionSnapshot,
  ProjectedCoordinate,
} from '../../domain/models/index.ts';
import { NUMERICAL_POLICY } from '../geodesy/constants.ts';
import {
  toValidationResult,
  type ValidationIssue,
  type ValidationResult,
} from './types.ts';

function isNonEmptyString(value: string): boolean {
  return value.trim().length > 0;
}

export function isValidIsoTimestamp(value: string): boolean {
  if (!isNonEmptyString(value)) {
    return false;
  }
  return Number.isFinite(Date.parse(value));
}

export function validateGeographicCoordinate(
  coord: GeographicCoordinate,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!Number.isFinite(coord.latitudeDeg)) {
    issues.push({
      field: 'latitudeDeg',
      code: 'not_finite',
      message: 'Latitude must be a finite number.',
    });
  } else if (
    coord.latitudeDeg < NUMERICAL_POLICY.latitudeBoundsDeg.min ||
    coord.latitudeDeg > NUMERICAL_POLICY.latitudeBoundsDeg.max
  ) {
    issues.push({
      field: 'latitudeDeg',
      code: 'out_of_range',
      message: 'Latitude must be within [-90, 90] degrees.',
    });
  }

  if (!Number.isFinite(coord.longitudeDeg)) {
    issues.push({
      field: 'longitudeDeg',
      code: 'not_finite',
      message: 'Longitude must be a finite number.',
    });
  } else if (
    coord.longitudeDeg < NUMERICAL_POLICY.longitudeBoundsDeg.min ||
    coord.longitudeDeg > NUMERICAL_POLICY.longitudeBoundsDeg.max
  ) {
    issues.push({
      field: 'longitudeDeg',
      code: 'out_of_range',
      message: 'Longitude must be within [-180, 180] degrees.',
    });
  }

  if (!isNonEmptyString(coord.crsCode)) {
    issues.push({
      field: 'crsCode',
      code: 'required',
      message: 'Geographic coordinate requires an explicit CRS code.',
    });
  }

  if (coord.heightMeters !== null && !Number.isFinite(coord.heightMeters)) {
    issues.push({
      field: 'heightMeters',
      code: 'not_finite',
      message: 'Height must be null (unavailable) or a finite number.',
    });
  }

  return toValidationResult(issues);
}

export function validateProjectedCoordinate(
  coord: ProjectedCoordinate,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!Number.isFinite(coord.eastingMeters)) {
    issues.push({
      field: 'eastingMeters',
      code: 'not_finite',
      message: 'Easting must be a finite number in meters.',
    });
  }

  if (!Number.isFinite(coord.northingMeters)) {
    issues.push({
      field: 'northingMeters',
      code: 'not_finite',
      message: 'Northing must be a finite number in meters.',
    });
  }

  if (!isNonEmptyString(coord.crsCode)) {
    issues.push({
      field: 'crsCode',
      code: 'required',
      message: 'Projected coordinate requires an explicit CRS code.',
    });
  }

  if (
    coord.elevationMeters !== null &&
    !Number.isFinite(coord.elevationMeters)
  ) {
    issues.push({
      field: 'elevationMeters',
      code: 'not_finite',
      message: 'Elevation must be null (unavailable) or a finite number.',
    });
  }

  return toValidationResult(issues);
}

export function validateCoordinateValue(
  coord: CoordinateValue,
): ValidationResult {
  if (coord.kind === 'geographic') {
    return validateGeographicCoordinate(coord.value);
  }
  return validateProjectedCoordinate(coord.value);
}

export function validatePositionSnapshot(
  snapshot: PositionSnapshot,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  const geoCheck = validateGeographicCoordinate({
    latitudeDeg: snapshot.latitudeDeg,
    longitudeDeg: snapshot.longitudeDeg,
    crsCode: snapshot.crsCode,
    axisOrder: 'lat_lon',
    unit: 'degree',
    heightMeters: snapshot.altitudeMeters,
    heightType: snapshot.heightType,
    verticalDatum: snapshot.verticalDatum,
  });

  if (!geoCheck.valid) {
    issues.push(...geoCheck.issues);
  }

  if (snapshot.horizontalAccuracyMeters !== null) {
    if (!Number.isFinite(snapshot.horizontalAccuracyMeters)) {
      issues.push({
        field: 'horizontalAccuracyMeters',
        code: 'not_finite',
        message: 'Horizontal accuracy must be null or a finite number.',
      });
    } else if (snapshot.horizontalAccuracyMeters < 0) {
      issues.push({
        field: 'horizontalAccuracyMeters',
        code: 'out_of_range',
        message: 'Horizontal accuracy cannot be negative.',
      });
    }
  }

  if (snapshot.altitudeAccuracyMeters !== null) {
    if (!Number.isFinite(snapshot.altitudeAccuracyMeters)) {
      issues.push({
        field: 'altitudeAccuracyMeters',
        code: 'not_finite',
        message: 'Altitude accuracy must be null or a finite number.',
      });
    } else if (snapshot.altitudeAccuracyMeters < 0) {
      issues.push({
        field: 'altitudeAccuracyMeters',
        code: 'out_of_range',
        message: 'Altitude accuracy cannot be negative.',
      });
    }
  }

  if (!isValidIsoTimestamp(snapshot.timestampIso)) {
    issues.push({
      field: 'timestampIso',
      code: 'invalid_timestamp',
      message: 'Position snapshot requires a valid ISO-8601 timestamp.',
    });
  }

  return toValidationResult(issues);
}
