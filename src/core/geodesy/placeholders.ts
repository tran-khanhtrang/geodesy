import type {
  CoordinateValue,
  GeographicCoordinate,
  Helmert7Parameters,
  ProjectedCoordinate,
} from '../../domain/models/index.ts';
import type {
  AzimuthKind,
  AzimuthResult,
  Cartesian3DPoint,
  CoordinateTransformer,
  CoordinateTransformRequest,
  DistanceComputationMethod,
  DistanceResult,
  GeodesyResult,
  HelmertTransformer,
  MapSheetIdentification,
  MapSheetStandard,
  PolygonMetricsResult,
  SurveyingCalculator,
} from './contracts.ts';
import {
  validateCoordinateValue,
  validateCrsDefinition,
  validateHelmert7Parameters,
  validateProjectionParameters,
} from '../validation/index.ts';

function notImplemented<T>(featureName: string, plannedPhase: string): GeodesyResult<T> {
  return {
    ok: false,
    code: 'not_implemented',
    message: `${featureName} is not implemented in Phase 00 (planned for ${plannedPhase}).`,
  };
}

/**
 * Phase 00 coordinate transformer stub.
 * Validates inputs explicitly and refuses to fabricate numerical outputs.
 */
export class Phase00CoordinateTransformer implements CoordinateTransformer {
  readonly engineId = 'phase-00-stub-coordinate-transformer';

  listImplementedCrsCodes(): readonly string[] {
    return [];
  }

  transformSingle(
    request: CoordinateTransformRequest,
  ): GeodesyResult<CoordinateValue> {
    const coordCheck = validateCoordinateValue(request.source);
    if (!coordCheck.valid) {
      return {
        ok: false,
        code: 'invalid_input',
        message: coordCheck.issues.map((i) => `${i.field}: ${i.message}`).join('; '),
      };
    }

    const sourceCrsCheck = validateCrsDefinition(request.sourceCrs);
    if (!sourceCrsCheck.valid) {
      return {
        ok: false,
        code: 'invalid_input',
        message: sourceCrsCheck.issues.map((i) => `${i.field}: ${i.message}`).join('; '),
      };
    }

    const targetCrsCheck = validateCrsDefinition(request.targetCrs);
    if (!targetCrsCheck.valid) {
      return {
        ok: false,
        code: 'invalid_input',
        message: targetCrsCheck.issues.map((i) => `${i.field}: ${i.message}`).join('; '),
      };
    }

    if (request.projection !== undefined) {
      const projectionCheck = validateProjectionParameters(request.projection);
      if (!projectionCheck.valid) {
        return {
          ok: false,
          code: 'missing_parameters',
          message: projectionCheck.issues.map((i) => `${i.field}: ${i.message}`).join('; '),
        };
      }
    }

    return notImplemented('Coordinate transformation', 'Phase 02');
  }
}

/**
 * Phase 00 Helmert 7-parameter stub.
 * Validates inputs and provenance explicitly; never substitutes unverified parameters.
 */
export class Phase00HelmertTransformer implements HelmertTransformer {
  readonly engineId = 'phase-00-stub-helmert-transformer';

  transform3D(
    point: Cartesian3DPoint,
    parameters: Helmert7Parameters,
  ): GeodesyResult<Cartesian3DPoint> {
    if (
      !Number.isFinite(point.xMeters) ||
      !Number.isFinite(point.yMeters) ||
      !Number.isFinite(point.zMeters) ||
      point.datumCode.trim().length === 0
    ) {
      return {
        ok: false,
        code: 'invalid_input',
        message: 'Cartesian 3D point requires finite X, Y, Z values and a datum code.',
      };
    }

    const paramCheck = validateHelmert7Parameters(parameters, {
      requireVerified: true,
    });
    if (!paramCheck.valid) {
      const hasUnverified = paramCheck.issues.some(
        (issue) => issue.code === 'unverified_parameters',
      );
      return {
        ok: false,
        code: hasUnverified ? 'unverified_parameters' : 'invalid_input',
        message: paramCheck.issues.map((i) => `${i.field}: ${i.message}`).join('; '),
      };
    }

    return notImplemented('Helmert 7-parameter transformation', 'Phase 02');
  }
}

/**
 * Phase 00 surveying calculator stub.
 * Rejects invalid inputs and returns explicit not_implemented errors.
 */
export class Phase00SurveyingCalculator implements SurveyingCalculator {
  readonly calculatorId = 'phase-00-stub-surveying-calculator';

  computeDistance(
    from: CoordinateValue,
    to: CoordinateValue,
    _method: DistanceComputationMethod,
  ): GeodesyResult<DistanceResult> {
    const fromCheck = validateCoordinateValue(from);
    const toCheck = validateCoordinateValue(to);
    if (!fromCheck.valid || !toCheck.valid) {
      return {
        ok: false,
        code: 'invalid_input',
        message: 'Both endpoint coordinates must be valid before computing distance.',
      };
    }
    return notImplemented('Distance calculation', 'Phase 03');
  }

  computeAzimuth(
    from: CoordinateValue,
    to: CoordinateValue,
    _kind: AzimuthKind,
  ): GeodesyResult<AzimuthResult> {
    const fromCheck = validateCoordinateValue(from);
    const toCheck = validateCoordinateValue(to);
    if (!fromCheck.valid || !toCheck.valid) {
      return {
        ok: false,
        code: 'invalid_input',
        message: 'Both endpoint coordinates must be valid before computing azimuth.',
      };
    }
    return notImplemented('Azimuth calculation', 'Phase 03');
  }

  computePolygonMetrics(
    vertices: readonly ProjectedCoordinate[],
  ): GeodesyResult<PolygonMetricsResult> {
    if (vertices.length < 3) {
      return {
        ok: false,
        code: 'invalid_input',
        message: 'A polygon requires at least 3 vertices.',
      };
    }
    return notImplemented('Polygon perimeter and area calculation', 'Phase 03');
  }

  computeElevationDifference(
    fromElevationMeters: number,
    toElevationMeters: number,
  ): GeodesyResult<number> {
    if (
      !Number.isFinite(fromElevationMeters) ||
      !Number.isFinite(toElevationMeters)
    ) {
      return {
        ok: false,
        code: 'invalid_input',
        message: 'Elevations must be finite numbers.',
      };
    }
    return notImplemented('Elevation difference calculation', 'Phase 03');
  }

  identifyMapSheet(
    point: GeographicCoordinate,
    _standard: MapSheetStandard,
  ): GeodesyResult<MapSheetIdentification> {
    const check = validateCoordinateValue({ kind: 'geographic', value: point });
    if (!check.valid) {
      return {
        ok: false,
        code: 'invalid_input',
        message: 'Geographic coordinate must be valid before map sheet identification.',
      };
    }
    return notImplemented('Map sheet nomenclature identification', 'Phase 03');
  }
}
