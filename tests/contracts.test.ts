import { describe, expect, it } from 'vitest';
import {
  Phase00CoordinateTransformer,
  Phase00HelmertTransformer,
  Phase00SurveyingCalculator,
  WGS84_ELLIPSOID,
} from '../src/core/geodesy/index.ts';
import type {
  CrsDefinition,
  Helmert7Parameters,
} from '../src/domain/models/index.ts';
import { UnavailablePositioningProvider } from '../src/platform/web/unavailablePositioningProvider.ts';

const WGS84_CRS: CrsDefinition = {
  code: 'EPSG:4326',
  name: 'WGS 84 Geographic',
  family: 'WGS84',
  kind: 'geographic',
  datum: {
    code: 'EPSG:6326',
    name: 'WGS 84',
    ellipsoid: WGS84_ELLIPSOID,
    provenance: {
      source: 'EPSG',
      verified: true,
      applicability: 'Global',
    },
  },
  axisOrder: 'lat_lon',
  horizontalUnit: 'degree',
};

describe('Phase 00 explicit non-fabrication contracts', () => {
  it('UnavailablePositioningProvider reports not_implemented without returning fake readings', async () => {
    const provider = new UnavailablePositioningProvider();
    expect(provider.getStatus()).toBe('not_implemented');
    expect(provider.sourceKind).toBe('device_browser_geolocation');

    const result = await provider.getCurrentPosition({
      enableHighAccuracy: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe('not_implemented');
    }
  });

  it('Phase00CoordinateTransformer validates input first and never returns mock coordinates', () => {
    const engine = new Phase00CoordinateTransformer();
    expect(engine.listImplementedCrsCodes()).toEqual([]);

    const invalidResult = engine.transformSingle({
      source: {
        kind: 'geographic',
        value: {
          latitudeDeg: 120,
          longitudeDeg: 105.8,
          crsCode: 'EPSG:4326',
          axisOrder: 'lat_lon',
          unit: 'degree',
          heightMeters: null,
          heightType: 'unknown',
          verticalDatum: null,
        },
      },
      sourceCrs: WGS84_CRS,
      targetCrs: WGS84_CRS,
    });
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) {
      expect(invalidResult.code).toBe('invalid_input');
    }

    const validInputResult = engine.transformSingle({
      source: {
        kind: 'geographic',
        value: {
          latitudeDeg: 21.0,
          longitudeDeg: 105.8,
          crsCode: 'EPSG:4326',
          axisOrder: 'lat_lon',
          unit: 'degree',
          heightMeters: null,
          heightType: 'unknown',
          verticalDatum: null,
        },
      },
      sourceCrs: WGS84_CRS,
      targetCrs: WGS84_CRS,
    });
    expect(validInputResult.ok).toBe(false);
    if (!validInputResult.ok) {
      expect(validInputResult.code).toBe('not_implemented');
    }
  });

  it('Phase00HelmertTransformer rejects unverified parameters explicitly', () => {
    const transformer = new Phase00HelmertTransformer();
    const params: Helmert7Parameters = {
      sourceDatumCode: 'DATUM_A',
      targetDatumCode: 'DATUM_B',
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
        source: 'Unverified note',
        verified: false,
        applicability: 'Test',
      },
    };

    const unverifiedResult = transformer.transform3D(
      { xMeters: 1000, yMeters: 2000, zMeters: 3000, datumCode: 'DATUM_A' },
      params,
    );
    expect(unverifiedResult.ok).toBe(false);
    if (!unverifiedResult.ok) {
      expect(unverifiedResult.code).toBe('unverified_parameters');
    }

    const verifiedResult = transformer.transform3D(
      { xMeters: 1000, yMeters: 2000, zMeters: 3000, datumCode: 'DATUM_A' },
      { ...params, provenance: { ...params.provenance, verified: true } },
    );
    expect(verifiedResult.ok).toBe(false);
    if (!verifiedResult.ok) {
      expect(verifiedResult.code).toBe('not_implemented');
    }
  });

  it('Phase00SurveyingCalculator validates inputs and defers numerical execution to Phase 03', () => {
    const calc = new Phase00SurveyingCalculator();

    const tooFewVertices = calc.computePolygonMetrics([]);
    expect(tooFewVertices.ok).toBe(false);
    if (!tooFewVertices.ok) {
      expect(tooFewVertices.code).toBe('invalid_input');
    }

    const invalidElev = calc.computeElevationDifference(Number.NaN, 12.5);
    expect(invalidElev.ok).toBe(false);
    if (!invalidElev.ok) {
      expect(invalidElev.code).toBe('invalid_input');
    }

    const validElev = calc.computeElevationDifference(10.2, 14.8);
    expect(validElev.ok).toBe(false);
    if (!validElev.ok) {
      expect(validElev.code).toBe('not_implemented');
    }
  });
});
