import { describe, expect, it } from 'vitest';
import { WGS84_ELLIPSOID } from '../src/core/geodesy/constants.ts';
import {
  validateCrsDefinition,
  validateEllipsoid,
  validateGeographicCoordinate,
  validateHelmert7Parameters,
  validatePositionSnapshot,
  validateProjectedCoordinate,
  validateProjectionParameters,
  validateSurveyPoint,
} from '../src/core/validation/index.ts';
import type {
  CrsDefinition,
  Helmert7Parameters,
  PositionSnapshot,
  ProjectionParameters,
  SurveyPoint,
} from '../src/domain/models/index.ts';

const SAMPLE_WGS84_DATUM = {
  code: 'EPSG:6326',
  name: 'World Geodetic System 1984',
  ellipsoid: WGS84_ELLIPSOID,
  provenance: {
    source: 'EPSG / NGA WGS84',
    verified: true,
    applicability: 'Global',
  },
} as const;

const SAMPLE_WGS84_GEOGRAPHIC_CRS: CrsDefinition = {
  code: 'EPSG:4326',
  name: 'WGS 84 Geographic',
  family: 'WGS84',
  kind: 'geographic',
  datum: SAMPLE_WGS84_DATUM,
  axisOrder: 'lat_lon',
  horizontalUnit: 'degree',
};

const SAMPLE_UTM_48N_CRS: CrsDefinition = {
  code: 'EPSG:32648',
  name: 'WGS 84 / UTM zone 48N',
  family: 'UTM',
  kind: 'projected',
  datum: SAMPLE_WGS84_DATUM,
  axisOrder: 'easting_northing',
  horizontalUnit: 'meter',
};

describe('Coordinate and position validation', () => {
  it('accepts valid geographic coordinates including null height', () => {
    const result = validateGeographicCoordinate({
      latitudeDeg: 21.0074,
      longitudeDeg: 105.8247,
      crsCode: 'EPSG:4326',
      axisOrder: 'lat_lon',
      unit: 'degree',
      heightMeters: null,
      heightType: 'unknown',
      verticalDatum: null,
    });
    expect(result.valid).toBe(true);
  });

  it('rejects out-of-range or non-finite geographic coordinates and missing CRS', () => {
    const result = validateGeographicCoordinate({
      latitudeDeg: 95,
      longitudeDeg: Number.NaN,
      crsCode: '   ',
      axisOrder: 'lat_lon',
      unit: 'degree',
      heightMeters: Number.POSITIVE_INFINITY,
      heightType: 'ellipsoidal',
      verticalDatum: null,
    });
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.field)).toEqual([
      'latitudeDeg',
      'longitudeDeg',
      'crsCode',
      'heightMeters',
    ]);
  });

  it('accepts valid projected coordinates with explicit Vietnamese X/Y convention', () => {
    const result = validateProjectedCoordinate({
      eastingMeters: 585650.25,
      northingMeters: 2323100.5,
      crsCode: 'EPSG:32648',
      axisOrder: 'northing_easting',
      surveyingXYConvention: 'vietnam_x_north_y_east',
      unit: 'meter',
      elevationMeters: null,
      heightType: 'unknown',
      verticalDatum: null,
    });
    expect(result.valid).toBe(true);
  });

  it('validates PositionSnapshot preserving null for missing altitude and accuracy', () => {
    const validSnapshot: PositionSnapshot = {
      latitudeDeg: 21.0074,
      longitudeDeg: 105.8247,
      horizontalAccuracyMeters: 15.2,
      altitudeMeters: null,
      altitudeAccuracyMeters: null,
      heightType: 'unknown',
      verticalDatum: null,
      timestampIso: '2026-12-10T04:30:00.000Z',
      source: 'device_browser_geolocation',
      crsCode: 'EPSG:4326',
    };
    expect(validatePositionSnapshot(validSnapshot).valid).toBe(true);

    const invalidSnapshot: PositionSnapshot = {
      ...validSnapshot,
      horizontalAccuracyMeters: -3,
      altitudeAccuracyMeters: -1,
      timestampIso: 'not-a-timestamp',
    };
    const check = validatePositionSnapshot(invalidSnapshot);
    expect(check.valid).toBe(false);
    expect(check.issues.map((i) => i.field)).toEqual([
      'horizontalAccuracyMeters',
      'altitudeAccuracyMeters',
      'timestampIso',
    ]);
  });
});

describe('CRS, projection, Helmert, and survey point validation', () => {
  it('validates the reference WGS84 ellipsoid and rejects invalid geometry', () => {
    expect(validateEllipsoid(WGS84_ELLIPSOID).valid).toBe(true);

    const invalid = validateEllipsoid({
      ...WGS84_ELLIPSOID,
      semiMajorAxisMeters: -10,
      inverseFlattening: 1,
      provenance: { ...WGS84_ELLIPSOID.provenance, source: '' },
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.issues.map((i) => i.field)).toEqual([
      'semiMajorAxisMeters',
      'inverseFlattening',
      'provenance.source',
    ]);
  });

  it('rejects incompatible axis order and unit combinations in CRS definitions', () => {
    expect(validateCrsDefinition(SAMPLE_WGS84_GEOGRAPHIC_CRS).valid).toBe(true);
    expect(validateCrsDefinition(SAMPLE_UTM_48N_CRS).valid).toBe(true);

    const brokenGeographic: CrsDefinition = {
      ...SAMPLE_WGS84_GEOGRAPHIC_CRS,
      axisOrder: 'easting_northing',
      horizontalUnit: 'meter',
    };
    const check = validateCrsDefinition(brokenGeographic);
    expect(check.valid).toBe(false);
    expect(check.issues.map((i) => i.code)).toEqual([
      'incompatible_axis_order',
      'incompatible_unit',
    ]);
  });

  it('validates projection parameters and rejects invalid scale factor or missing source', () => {
    const validProjection: ProjectionParameters = {
      id: 'utm-48n',
      name: 'WGS 84 / UTM Zone 48N',
      crs: SAMPLE_UTM_48N_CRS,
      method: 'utm',
      centralMeridianDeg: 105,
      latitudeOfOriginDeg: 0,
      zoneWidthDeg: 6,
      zoneNumber: 48,
      scaleFactor: 0.9996,
      falseEastingMeters: 500000,
      falseNorthingMeters: 0,
      axisOrder: 'easting_northing',
      linearUnit: 'meter',
      provenance: {
        source: 'EPSG:32648',
        verified: true,
        applicability: '102°E to 108°E, Northern Hemisphere',
      },
    };
    expect(validateProjectionParameters(validProjection).valid).toBe(true);

    const invalidProjection: ProjectionParameters = {
      ...validProjection,
      crs: SAMPLE_WGS84_GEOGRAPHIC_CRS,
      scaleFactor: 0,
      provenance: { ...validProjection.provenance, source: '' },
    };
    const check = validateProjectionParameters(invalidProjection);
    expect(check.valid).toBe(false);
    expect(check.issues.some((i) => i.field === 'crs.kind')).toBe(true);
    expect(check.issues.some((i) => i.field === 'scaleFactor')).toBe(true);
    expect(check.issues.some((i) => i.field === 'provenance.source')).toBe(true);
  });

  it('enforces verification check on Helmert 7-parameter sets', () => {
    const unverifiedHelmert: Helmert7Parameters = {
      sourceDatumCode: 'VN-2000',
      targetDatumCode: 'WGS84',
      direction: 'forward',
      rotationConvention: 'position_vector',
      tx: 0,
      ty: 0,
      tz: 0,
      translationUnit: 'meter',
      rx: 0,
      ry: 0,
      rz: 0,
      rotationUnit: 'arcsecond',
      scale: 0,
      scaleUnit: 'ppm',
      provenance: {
        source: 'Pending authoritative verification',
        verified: false,
        applicability: 'Draft test fixture only',
      },
    };

    expect(validateHelmert7Parameters(unverifiedHelmert).valid).toBe(true);

    const strictCheck = validateHelmert7Parameters(unverifiedHelmert, {
      requireVerified: true,
    });
    expect(strictCheck.valid).toBe(false);
    expect(strictCheck.issues[0]?.code).toBe('unverified_parameters');
  });

  it('detects CRS mismatch on SurveyPoint', () => {
    const validPoint: SurveyPoint = {
      id: 'PT-001',
      name: 'Mốc thực hành 1',
      coordinate: {
        kind: 'geographic',
        value: {
          latitudeDeg: 21.0074,
          longitudeDeg: 105.8247,
          crsCode: 'EPSG:4326',
          axisOrder: 'lat_lon',
          unit: 'degree',
          heightMeters: null,
          heightType: 'unknown',
          verticalDatum: null,
        },
      },
      horizontalCrsCode: 'EPSG:4326',
      elevationMeters: null,
      heightType: 'unknown',
      verticalDatum: null,
      horizontalAccuracyMeters: 5.0,
      recordedAtIso: '2026-12-10T05:00:00.000Z',
      description: 'Điểm mẫu kiểm thử cấu trúc dữ liệu.',
    };
    expect(validateSurveyPoint(validPoint).valid).toBe(true);

    const mismatchedPoint: SurveyPoint = {
      ...validPoint,
      horizontalCrsCode: 'EPSG:3405',
    };
    const check = validateSurveyPoint(mismatchedPoint);
    expect(check.valid).toBe(false);
    expect(check.issues.some((i) => i.code === 'crs_mismatch')).toBe(true);
  });
});
