import { describe, expect, it } from 'vitest';
import {
  arcsecToRadians,
  ecefToGeodetic,
  EPSG_6960_OPERATION,
  geodeticToEcef,
  normalizeHelmertToPositionVector,
  ppmToScaleFactor,
  radiansToArcsec,
  transformCoordinates,
  transformEcefHelmert,
  type EcefCartesianPoint,
} from '../src/core/geodesy/index.ts';

describe('Helmert 7-parameter normalization (EPSG:6960)', () => {
  it('negates ONLY rotations when normalizing Coordinate Frame to Position Vector for the same direction', () => {
    const raw = EPSG_6960_OPERATION.rawParameters;
    const norm = normalizeHelmertToPositionVector(
      raw,
      EPSG_6960_OPERATION.rotationConvention,
    );

    expect(norm.convention).toBe('position_vector');
    expect(norm.txMeters).toBe(raw.txMeters);
    expect(norm.tyMeters).toBe(raw.tyMeters);
    expect(norm.tzMeters).toBe(raw.tzMeters);
    expect(norm.scalePpm).toBe(raw.scalePpm);

    expect(norm.rxArcsec).toBe(-raw.rxArcsec);
    expect(norm.ryArcsec).toBe(-raw.ryArcsec);
    expect(norm.rzArcsec).toBe(-raw.rzArcsec);

    expect(norm.towgs84String).toBe(
      '+towgs84=-191.90441429,-39.30318279,-111.45032835,0.00928836,-0.01975479,0.00427372,0.252906278',
    );
  });

  it('converts arcseconds/radians and ppm/scale factor accurately and catches unit mistakes', () => {
    const rad = arcsecToRadians(1);
    expect(rad).toBeCloseTo(4.84813681109536e-6, 16);
    expect(radiansToArcsec(rad)).toBeCloseTo(1, 12);
    expect(ppmToScaleFactor(0.252906278)).toBeCloseTo(1.000000252906278, 15);
    expect(ppmToScaleFactor(1)).not.toBe(2); // 1 ppm is 1e-6, not +1
  });
});

describe('Educational ECEF 3D small-angle Helmert kernel', () => {
  const samplePoint: EcefCartesianPoint = geodeticToEcef(105.8542, 21.0285, 0);

  it('satisfies identity, pure translation, and scale-only properties', () => {
    const identity = transformEcefHelmert(
      samplePoint,
      {
        txMeters: 0,
        tyMeters: 0,
        tzMeters: 0,
        rxArcsec: 0,
        ryArcsec: 0,
        rzArcsec: 0,
        scalePpm: 0,
        convention: 'position_vector',
      },
      'forward',
    );
    expect(identity.ok).toBe(true);
    if (identity.ok) {
      expect(identity.value).toEqual(samplePoint);
    }

    const translated = transformEcefHelmert(
      samplePoint,
      {
        txMeters: -100,
        tyMeters: 25.5,
        tzMeters: -50.25,
        rxArcsec: 0,
        ryArcsec: 0,
        rzArcsec: 0,
        scalePpm: 0,
        convention: 'coordinate_frame',
      },
      'forward',
    );
    expect(translated.ok).toBe(true);
    if (translated.ok) {
      expect(translated.value.xMeters).toBeCloseTo(samplePoint.xMeters - 100, 9);
      expect(translated.value.yMeters).toBeCloseTo(samplePoint.yMeters + 25.5, 9);
      expect(translated.value.zMeters).toBeCloseTo(samplePoint.zMeters - 50.25, 9);
    }

    const scaled = transformEcefHelmert(
      samplePoint,
      {
        txMeters: 0,
        tyMeters: 0,
        tzMeters: 0,
        rxArcsec: 0,
        ryArcsec: 0,
        rzArcsec: 0,
        scalePpm: 10,
        convention: 'position_vector',
      },
      'forward',
    );
    expect(scaled.ok).toBe(true);
    if (scaled.ok) {
      expect(scaled.value.xMeters).toBeCloseTo(samplePoint.xMeters * 1.00001, 6);
      expect(scaled.value.yMeters).toBeCloseTo(samplePoint.yMeters * 1.00001, 6);
      expect(scaled.value.zMeters).toBeCloseTo(samplePoint.zMeters * 1.00001, 6);
    }
  });

  it('produces identical physical results for Coordinate Frame and normalized Position Vector', () => {
    const raw = EPSG_6960_OPERATION.rawParameters;
    const norm = normalizeHelmertToPositionVector(raw, 'coordinate_frame');

    for (const direction of ['forward', 'inverse'] as const) {
      const cf = transformEcefHelmert(
        samplePoint,
        { ...raw, convention: 'coordinate_frame' },
        direction,
      );
      const pv = transformEcefHelmert(
        samplePoint,
        {
          txMeters: norm.txMeters,
          tyMeters: norm.tyMeters,
          tzMeters: norm.tzMeters,
          rxArcsec: norm.rxArcsec,
          ryArcsec: norm.ryArcsec,
          rzArcsec: norm.rzArcsec,
          scalePpm: norm.scalePpm,
          convention: 'position_vector',
        },
        direction,
      );

      expect(cf.ok && pv.ok).toBe(true);
      if (cf.ok && pv.ok) {
        expect(Math.abs(cf.value.xMeters - pv.value.xMeters)).toBeLessThan(1e-12);
        expect(Math.abs(cf.value.yMeters - pv.value.yMeters)).toBeLessThan(1e-12);
        expect(Math.abs(cf.value.zMeters - pv.value.zMeters)).toBeLessThan(1e-12);
      }
    }
  });

  it('achieves exact matrix-inversion round-trip (< 1e-9 m) for forward <-> inverse', () => {
    const params = {
      ...EPSG_6960_OPERATION.rawParameters,
      convention: 'coordinate_frame' as const,
    };

    const fwd = transformEcefHelmert(samplePoint, params, 'forward');
    expect(fwd.ok).toBe(true);
    if (!fwd.ok) return;

    const inv = transformEcefHelmert(fwd.value, params, 'inverse');
    expect(inv.ok).toBe(true);
    if (!inv.ok) return;

    const residual = Math.hypot(
      inv.value.xMeters - samplePoint.xMeters,
      inv.value.yMeters - samplePoint.yMeters,
      inv.value.zMeters - samplePoint.zMeters,
    );
    expect(residual).toBeLessThan(1e-9);
  });

  it('agrees with the independent PROJ 9.5.1 EPSG:4326 -> EPSG:4756 fixture via geodetic <-> ECEF pipeline', () => {
    const wgsEcef = geodeticToEcef(105.8542, 21.0285, 0);
    // EPSG:6960 forward is VN-2000 -> WGS 84, so WGS 84 -> VN-2000 is inverse
    const vnEcef = transformEcefHelmert(
      wgsEcef,
      {
        ...EPSG_6960_OPERATION.rawParameters,
        convention: 'coordinate_frame',
      },
      'inverse',
    );
    expect(vnEcef.ok).toBe(true);
    if (!vnEcef.ok) return;

    const vnGeo = ecefToGeodetic(vnEcef.value);
    // Independent PROJ 9.5.1 reference: lon = 105.852317347, lat = 21.029485989
    expect(Math.abs(vnGeo.longitudeDeg - 105.852317347)).toBeLessThanOrEqual(
      2e-7,
    );
    expect(Math.abs(vnGeo.latitudeDeg - 21.029485989)).toBeLessThanOrEqual(
      2e-7,
    );
  });

  it('matches the independently verified pyproj 3.7.2 / PROJ 9.5.1 EPSG:6960 ECEF benchmark (VN-2000 -> WGS84)', () => {
    // Independent reference engine: pyproj 3.7.2 / PROJ 9.5.1, EPSG:6960, Coordinate Frame
    // Direction: VN-2000 -> WGS84 (single synthetic benchmark; does not constitute comprehensive 3D validation)
    const vn2000Input: EcefCartesianPoint = {
      xMeters: -1626910.9615855746,
      yMeters: 5729407.884609878,
      zMeters: 2274451.3683186006,
    };
    const expectedProjOutput: EcefCartesianPoint = {
      xMeters: -1627103.614,
      yMeters: 5729369.8943,
      zMeters: 2274340.5954,
    };

    const cfResult = transformEcefHelmert(
      vn2000Input,
      {
        ...EPSG_6960_OPERATION.rawParameters,
        convention: 'coordinate_frame',
      },
      'forward',
    );
    expect(cfResult.ok).toBe(true);
    if (!cfResult.ok) return;

    const euclideanDiffM = Math.hypot(
      cfResult.value.xMeters - expectedProjOutput.xMeters,
      cfResult.value.yMeters - expectedProjOutput.yMeters,
      cfResult.value.zMeters - expectedProjOutput.zMeters,
    );
    expect(euclideanDiffM).toBeLessThanOrEqual(0.002);
    expect(cfResult.value.xMeters.toFixed(4)).toBe('-1627103.6140');
    expect(cfResult.value.yMeters.toFixed(4)).toBe('5729369.8943');
    expect(cfResult.value.zMeters.toFixed(4)).toBe('2274340.5954');

    // Also verify normalized Position Vector yields identical 4-decimal output
    const norm = normalizeHelmertToPositionVector(
      EPSG_6960_OPERATION.rawParameters,
      'coordinate_frame',
    );
    const pvResult = transformEcefHelmert(
      vn2000Input,
      {
        txMeters: norm.txMeters,
        tyMeters: norm.tyMeters,
        tzMeters: norm.tzMeters,
        rxArcsec: norm.rxArcsec,
        ryArcsec: norm.ryArcsec,
        rzArcsec: norm.rzArcsec,
        scalePpm: norm.scalePpm,
        convention: 'position_vector',
      },
      'forward',
    );
    expect(pvResult.ok).toBe(true);
    if (pvResult.ok) {
      expect(pvResult.value.xMeters.toFixed(4)).toBe('-1627103.6140');
      expect(pvResult.value.yMeters.toFixed(4)).toBe('5729369.8943');
      expect(pvResult.value.zMeters.toFixed(4)).toBe('2274340.5954');
    }
  });

  it('rejects non-finite ECEF inputs and non-positive scale factors', () => {
    const badPoint = transformEcefHelmert(
      { xMeters: Number.NaN, yMeters: 0, zMeters: 0 },
      { ...EPSG_6960_OPERATION.rawParameters, convention: 'coordinate_frame' },
      'forward',
    );
    expect(badPoint.ok).toBe(false);

    const badScale = transformEcefHelmert(
      samplePoint,
      {
        ...EPSG_6960_OPERATION.rawParameters,
        scalePpm: -2_000_000,
        convention: 'coordinate_frame',
      },
      'forward',
    );
    expect(badScale.ok).toBe(false);
  });

  it('maintains internal algebraic, roundtrip, and horizontal proj4 consistency across 3 distributed Vietnam synthetic points', () => {
    // Note: Internal algebraic & proj4 consistency test ONLY — does NOT substitute for
    // independent external multi-point pyproj/cct 3D ECEF benchmark verification.
    const distributedPoints = [
      { label: 'Bắc (Hà Nội mẫu)', lonDeg: 105.8542, latDeg: 21.0285, hM: 0 },
      { label: 'Trung (Đà Nẵng mẫu)', lonDeg: 108.2022, latDeg: 16.0544, hM: 25 },
      { label: 'Nam (TP.HCM mẫu)', lonDeg: 106.7009, latDeg: 10.7769, hM: 12 },
    ] as const;

    const raw = EPSG_6960_OPERATION.rawParameters;
    const norm = normalizeHelmertToPositionVector(raw, 'coordinate_frame');

    for (const pt of distributedPoints) {
      const wgsEcef = geodeticToEcef(pt.lonDeg, pt.latDeg, pt.hM);
      const vnEcefCf = transformEcefHelmert(
        wgsEcef,
        { ...raw, convention: 'coordinate_frame' },
        'inverse',
      );
      const vnEcefPv = transformEcefHelmert(
        wgsEcef,
        {
          txMeters: norm.txMeters,
          tyMeters: norm.tyMeters,
          tzMeters: norm.tzMeters,
          rxArcsec: norm.rxArcsec,
          ryArcsec: norm.ryArcsec,
          rzArcsec: norm.rzArcsec,
          scalePpm: norm.scalePpm,
          convention: 'position_vector',
        },
        'inverse',
      );
      expect(vnEcefCf.ok && vnEcefPv.ok).toBe(true);
      if (!vnEcefCf.ok || !vnEcefPv.ok) continue;

      // CF vs PV equivalence (< 1e-12 m)
      expect(
        Math.hypot(
          vnEcefCf.value.xMeters - vnEcefPv.value.xMeters,
          vnEcefCf.value.yMeters - vnEcefPv.value.yMeters,
          vnEcefCf.value.zMeters - vnEcefPv.value.zMeters,
        ),
      ).toBeLessThan(1e-12);

      // Exact roundtrip (< 1e-9 m)
      const backWgs = transformEcefHelmert(
        vnEcefCf.value,
        { ...raw, convention: 'coordinate_frame' },
        'forward',
      );
      expect(backWgs.ok).toBe(true);
      if (backWgs.ok) {
        expect(
          Math.hypot(
            backWgs.value.xMeters - wgsEcef.xMeters,
            backWgs.value.yMeters - wgsEcef.yMeters,
            backWgs.value.zMeters - wgsEcef.zMeters,
          ),
        ).toBeLessThan(1e-9);
      }

      // Horizontal consistency against proj4 EPSG:4326 -> EPSG:4756
      const vnGeo = ecefToGeodetic(vnEcefCf.value);
      const proj4Res = transformCoordinates({
        sourceCrsCode: 'EPSG:4326',
        targetCrsCode: 'EPSG:4756',
        input: { kind: 'geographic', latitudeDeg: pt.latDeg, longitudeDeg: pt.lonDeg },
      });
      expect(proj4Res.ok).toBe(true);
      if (proj4Res.ok && proj4Res.output.kind === 'geographic') {
        expect(
          Math.abs(vnGeo.latitudeDeg - proj4Res.output.latitudeDeg),
        ).toBeLessThanOrEqual(2e-7);
        expect(
          Math.abs(vnGeo.longitudeDeg - proj4Res.output.longitudeDeg),
        ).toBeLessThanOrEqual(2e-7);
      }
    }
  });
});
