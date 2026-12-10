import type {
  CrsDefinition,
  EllipsoidDefinition,
  Helmert7Parameters,
  ProjectionParameters,
  SurveyPoint,
} from '../../domain/models/index.ts';
import { NUMERICAL_POLICY } from '../geodesy/constants.ts';
import {
  isValidIsoTimestamp,
  validateCoordinateValue,
} from './coordinates.ts';
import {
  toValidationResult,
  type ValidationIssue,
  type ValidationResult,
} from './types.ts';

function isNonEmpty(value: string): boolean {
  return value.trim().length > 0;
}

export function validateEllipsoid(
  ellipsoid: EllipsoidDefinition,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isNonEmpty(ellipsoid.code)) {
    issues.push({
      field: 'code',
      code: 'required',
      message: 'Ellipsoid code is required.',
    });
  }

  if (!isNonEmpty(ellipsoid.name)) {
    issues.push({
      field: 'name',
      code: 'required',
      message: 'Ellipsoid name is required.',
    });
  }

  if (
    !Number.isFinite(ellipsoid.semiMajorAxisMeters) ||
    ellipsoid.semiMajorAxisMeters <= 0
  ) {
    issues.push({
      field: 'semiMajorAxisMeters',
      code: 'out_of_range',
      message: 'Semi-major axis (a) must be a positive finite number in meters.',
    });
  }

  if (
    !Number.isFinite(ellipsoid.inverseFlattening) ||
    ellipsoid.inverseFlattening <= 1
  ) {
    issues.push({
      field: 'inverseFlattening',
      code: 'out_of_range',
      message: 'Inverse flattening (1/f) must be a finite number greater than 1.',
    });
  }

  if (!isNonEmpty(ellipsoid.provenance.source)) {
    issues.push({
      field: 'provenance.source',
      code: 'required',
      message: 'Ellipsoid parameter source must be documented.',
    });
  }

  return toValidationResult(issues);
}

export function validateCrsDefinition(crs: CrsDefinition): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isNonEmpty(crs.code)) {
    issues.push({
      field: 'code',
      code: 'required',
      message: 'CRS code is required.',
    });
  }

  if (!isNonEmpty(crs.name)) {
    issues.push({
      field: 'name',
      code: 'required',
      message: 'CRS name is required.',
    });
  }

  const ellipsoidCheck = validateEllipsoid(crs.datum.ellipsoid);
  if (!ellipsoidCheck.valid) {
    issues.push(
      ...ellipsoidCheck.issues.map((issue) => ({
        ...issue,
        field: `datum.ellipsoid.${issue.field}`,
      })),
    );
  }

  if (crs.kind === 'geographic') {
    if (crs.axisOrder !== 'lat_lon' && crs.axisOrder !== 'lon_lat') {
      issues.push({
        field: 'axisOrder',
        code: 'incompatible_axis_order',
        message: 'Geographic CRS must use lat_lon or lon_lat axis order.',
      });
    }
    if (
      crs.horizontalUnit !== 'degree' &&
      crs.horizontalUnit !== 'radian' &&
      crs.horizontalUnit !== 'arcsecond'
    ) {
      issues.push({
        field: 'horizontalUnit',
        code: 'incompatible_unit',
        message: 'Geographic CRS requires an angular horizontal unit.',
      });
    }
  } else if (crs.kind === 'projected') {
    if (
      crs.axisOrder !== 'easting_northing' &&
      crs.axisOrder !== 'northing_easting'
    ) {
      issues.push({
        field: 'axisOrder',
        code: 'incompatible_axis_order',
        message:
          'Projected CRS must use easting_northing or northing_easting axis order.',
      });
    }
    if (crs.horizontalUnit !== 'meter' && crs.horizontalUnit !== 'kilometer') {
      issues.push({
        field: 'horizontalUnit',
        code: 'incompatible_unit',
        message: 'Projected CRS requires a linear horizontal unit.',
      });
    }
  }

  return toValidationResult(issues);
}

export function validateProjectionParameters(
  params: ProjectionParameters,
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isNonEmpty(params.id)) {
    issues.push({
      field: 'id',
      code: 'required',
      message: 'Projection parameter set ID is required.',
    });
  }

  if (params.crs.kind !== 'projected') {
    issues.push({
      field: 'crs.kind',
      code: 'incompatible_axis_order',
      message: 'Projection parameters require a projected CRS definition.',
    });
  }

  const crsCheck = validateCrsDefinition(params.crs);
  if (!crsCheck.valid) {
    issues.push(
      ...crsCheck.issues.map((issue) => ({
        ...issue,
        field: `crs.${issue.field}`,
      })),
    );
  }

  if (
    !Number.isFinite(params.centralMeridianDeg) ||
    params.centralMeridianDeg < NUMERICAL_POLICY.longitudeBoundsDeg.min ||
    params.centralMeridianDeg > NUMERICAL_POLICY.longitudeBoundsDeg.max
  ) {
    issues.push({
      field: 'centralMeridianDeg',
      code: 'out_of_range',
      message: 'Central meridian must be within [-180, 180] degrees.',
    });
  }

  if (
    !Number.isFinite(params.latitudeOfOriginDeg) ||
    params.latitudeOfOriginDeg < NUMERICAL_POLICY.latitudeBoundsDeg.min ||
    params.latitudeOfOriginDeg > NUMERICAL_POLICY.latitudeBoundsDeg.max
  ) {
    issues.push({
      field: 'latitudeOfOriginDeg',
      code: 'out_of_range',
      message: 'Latitude of origin must be within [-90, 90] degrees.',
    });
  }

  if (!Number.isFinite(params.scaleFactor) || params.scaleFactor <= 0) {
    issues.push({
      field: 'scaleFactor',
      code: 'out_of_range',
      message: 'Scale factor must be a positive finite number.',
    });
  }

  if (!Number.isFinite(params.falseEastingMeters)) {
    issues.push({
      field: 'falseEastingMeters',
      code: 'not_finite',
      message: 'False easting must be a finite number in meters.',
    });
  }

  if (!Number.isFinite(params.falseNorthingMeters)) {
    issues.push({
      field: 'falseNorthingMeters',
      code: 'not_finite',
      message: 'False northing must be a finite number in meters.',
    });
  }

  if (!isNonEmpty(params.provenance.source)) {
    issues.push({
      field: 'provenance.source',
      code: 'required',
      message: 'Authoritative source for projection parameters must be recorded.',
    });
  }

  return toValidationResult(issues);
}

export interface HelmertValidationOptions {
  readonly requireVerified?: boolean;
}

export function validateHelmert7Parameters(
  params: Helmert7Parameters,
  options: HelmertValidationOptions = {},
): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isNonEmpty(params.sourceDatumCode)) {
    issues.push({
      field: 'sourceDatumCode',
      code: 'required',
      message: 'Source datum code is required.',
    });
  }

  if (!isNonEmpty(params.targetDatumCode)) {
    issues.push({
      field: 'targetDatumCode',
      code: 'required',
      message: 'Target datum code is required.',
    });
  }

  const numericFields: Array<
    [
      keyof Pick<
        Helmert7Parameters,
        'tx' | 'ty' | 'tz' | 'rx' | 'ry' | 'rz' | 'scale'
      >,
      number,
    ]
  > = [
    ['tx', params.tx],
    ['ty', params.ty],
    ['tz', params.tz],
    ['rx', params.rx],
    ['ry', params.ry],
    ['rz', params.rz],
    ['scale', params.scale],
  ];

  for (const [field, value] of numericFields) {
    if (!Number.isFinite(value)) {
      issues.push({
        field,
        code: 'not_finite',
        message: `Helmert parameter ${field} must be a finite number.`,
      });
    }
  }

  if (!isNonEmpty(params.provenance.source)) {
    issues.push({
      field: 'provenance.source',
      code: 'required',
      message: 'Helmert parameter provenance source must be documented.',
    });
  }

  if (!isNonEmpty(params.provenance.applicability)) {
    issues.push({
      field: 'provenance.applicability',
      code: 'required',
      message: 'Helmert parameter applicability region/scope must be documented.',
    });
  }

  if (options.requireVerified && !params.provenance.verified) {
    issues.push({
      field: 'provenance.verified',
      code: 'unverified_parameters',
      message:
        'Unverified Helmert parameters cannot be used without authoritative verification.',
    });
  }

  return toValidationResult(issues);
}

export function validateSurveyPoint(point: SurveyPoint): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isNonEmpty(point.id)) {
    issues.push({
      field: 'id',
      code: 'required',
      message: 'Survey point identifier is required.',
    });
  }

  if (!isNonEmpty(point.name)) {
    issues.push({
      field: 'name',
      code: 'required',
      message: 'Survey point name is required.',
    });
  }

  if (!isNonEmpty(point.horizontalCrsCode)) {
    issues.push({
      field: 'horizontalCrsCode',
      code: 'required',
      message: 'Survey point requires an explicit horizontal CRS code.',
    });
  }

  const coordCheck = validateCoordinateValue(point.coordinate);
  if (!coordCheck.valid) {
    issues.push(
      ...coordCheck.issues.map((issue) => ({
        ...issue,
        field: `coordinate.${issue.field}`,
      })),
    );
  }

  const coordCrs = point.coordinate.value.crsCode;
  if (
    isNonEmpty(point.horizontalCrsCode) &&
    isNonEmpty(coordCrs) &&
    point.horizontalCrsCode !== coordCrs
  ) {
    issues.push({
      field: 'horizontalCrsCode',
      code: 'crs_mismatch',
      message: `Survey point CRS (${point.horizontalCrsCode}) does not match coordinate CRS (${coordCrs}).`,
    });
  }

  if (point.elevationMeters !== null && !Number.isFinite(point.elevationMeters)) {
    issues.push({
      field: 'elevationMeters',
      code: 'not_finite',
      message: 'Elevation must be null (unavailable) or a finite number.',
    });
  }

  if (point.horizontalAccuracyMeters !== null) {
    if (!Number.isFinite(point.horizontalAccuracyMeters)) {
      issues.push({
        field: 'horizontalAccuracyMeters',
        code: 'not_finite',
        message: 'Accuracy must be null or a finite number.',
      });
    } else if (point.horizontalAccuracyMeters < 0) {
      issues.push({
        field: 'horizontalAccuracyMeters',
        code: 'out_of_range',
        message: 'Accuracy cannot be negative.',
      });
    }
  }

  if (!isValidIsoTimestamp(point.recordedAtIso)) {
    issues.push({
      field: 'recordedAtIso',
      code: 'invalid_timestamp',
      message: 'Survey point requires a valid ISO-8601 timestamp.',
    });
  }

  return toValidationResult(issues);
}
