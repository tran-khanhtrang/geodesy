import { describe, expect, it } from 'vitest';
import {
  circularAngleDiffDeg,
  computeElevationDifference,
  computePlanarDirectPoint,
  computePlanarDistanceAndAzimuth,
  computePlanarPolygon,
  computeWgs84GeodesicPolygon,
  formatAzimuthDms,
  normalizeAzimuth360,
  solveWgs84GeodesicDirect,
  solveWgs84GeodesicInverse,
} from '../src/core/geodesy/index.ts';

describe('Calculator B & E (Geodesic WGS 84) — Independent pyproj 3.7.2 / PROJ 9.5.1 fixtures', () => {
  it('matches all 4 independent PROJ 9.5.1 WGS 84 inverse fixtures within strict tolerances', () => {
    const fixtures: Array<{
      label: string;
      lonA: number;
      latA: number;
      lonB: number;
      latB: number;
      expDistM: number;
      expAziADeg: number;
      expAziBForwardDeg: number;
    }> = [
      {
        label: 'Vietnam local pair',
        lonA: 105.8542,
        latA: 21.0285,
        lonB: 105.9,
        latB: 21.05,
        expDistM: 5322.567939030089,
        expAziADeg: 63.42549773823636,
        expAziBForwardDeg: 63.4419402785328,
      },
      {
        label: 'Equator 1° span',
        lonA: 0,
        latA: 0,
        lonB: 1,
        latB: 0,
        expDistM: 111319.49079327357,
        expAziADeg: 90,
        expAziBForwardDeg: 90,
      },
      {
        label: 'Dateline crossing',
        lonA: 179.9,
        latA: 10,
        lonB: -179.9,
        latB: 10,
        expDistM: 21927.87247793737,
        expAziADeg: 89.9826351650211,
        expAziBForwardDeg: 90.0173648349789,
      },
      {
        label: 'Near-antipodal pair',
        lonA: 0,
        latA: 0,
        lonB: 179.999,
        latB: 0.001,
        expDistM: 20003820.79219665,
        expAziADeg: 0.09486171375751155,
        expAziBForwardDeg: 179.90513828622812,
      },
    ];

    for (const f of fixtures) {
      const res = solveWgs84GeodesicInverse(
        { latitudeDeg: f.latA, longitudeDeg: f.lonA },
        { latitudeDeg: f.latB, longitudeDeg: f.lonB },
      );
      expect(res.ok, f.label).toBe(true);
      if (!res.ok) continue;

      expect(Math.abs(res.value.distanceMeters - f.expDistM)).toBeLessThanOrEqual(
        0.01,
      );
      expect(res.value.initialForwardAzimuthDeg).not.toBeNull();
      expect(res.value.endpointForwardAzimuthDeg).not.toBeNull();
      expect(
        circularAngleDiffDeg(res.value.initialForwardAzimuthDeg!, f.expAziADeg),
      ).toBeLessThanOrEqual(1e-6);
      expect(
        circularAngleDiffDeg(
          res.value.endpointForwardAzimuthDeg!,
          f.expAziBForwardDeg,
        ),
      ).toBeLessThanOrEqual(1e-6);

      // Verify reverse initial azimuth at B is (endpoint forward + 180) mod 360 (distinct from endpoint forward!)
      expect(
        circularAngleDiffDeg(
          res.value.reverseInitialAzimuthAtBDeg!,
          normalizeAzimuth360(f.expAziBForwardDeg + 180),
        ),
      ).toBeLessThanOrEqual(1e-6);
    }
  });

  it('handles coincident points, exact antipodes, and pole endpoints safely', () => {
    const same = solveWgs84GeodesicInverse(
      { latitudeDeg: 21.0285, longitudeDeg: 105.8542 },
      { latitudeDeg: 21.0285, longitudeDeg: 105.8542 },
    );
    expect(same.ok).toBe(true);
    if (same.ok) {
      expect(same.value.distanceMeters).toBe(0);
      expect(same.value.initialForwardAzimuthDeg).toBeNull();
      expect(same.value.ambiguityReason).toBe('coincident_points');
    }

    const antipode = solveWgs84GeodesicInverse(
      { latitudeDeg: 10, longitudeDeg: 20 },
      { latitudeDeg: -10, longitudeDeg: -160 },
    );
    expect(antipode.ok).toBe(true);
    if (antipode.ok) {
      expect(antipode.value.distanceMeters).toBeGreaterThan(19_900_000);
      expect(antipode.value.initialForwardAzimuthDeg).toBeNull();
      expect(antipode.value.ambiguityReason).toBe('exact_antipodal');
    }

    const pole = solveWgs84GeodesicInverse(
      { latitudeDeg: 90, longitudeDeg: 0 },
      { latitudeDeg: 21, longitudeDeg: 105 },
    );
    expect(pole.ok).toBe(true);
    if (pole.ok) {
      expect(pole.value.ambiguityReason).toBe('pole_conventional');
    }
  });

  it('matches the independent PROJ 9.5.1 WGS 84 direct fixture and enforces educational caps', () => {
    const dir = solveWgs84GeodesicDirect(
      { latitudeDeg: 21.0285, longitudeDeg: 105.8542 },
      45,
      1000,
    );
    expect(dir.ok).toBe(true);
    if (dir.ok) {
      expect(
        circularAngleDiffDeg(dir.value.destination.longitudeDeg, 105.86100262119216),
      ).toBeLessThanOrEqual(1e-8);
      expect(
        Math.abs(dir.value.destination.latitudeDeg - 21.034886452939123),
      ).toBeLessThanOrEqual(1e-8);
      expect(
        circularAngleDiffDeg(
          dir.value.endpointForwardAzimuthDeg,
          45.00244135399035,
        ),
      ).toBeLessThanOrEqual(1e-6);
    }

    // Distance 0 returns exact origin
    const zero = solveWgs84GeodesicDirect(
      { latitudeDeg: 21.0285, longitudeDeg: 105.8542 },
      360,
      0,
    );
    expect(zero.ok).toBe(true);
    if (zero.ok) {
      expect(zero.value.destination.latitudeDeg).toBe(21.0285);
      expect(zero.value.destination.longitudeDeg).toBe(105.8542);
      expect(zero.value.initialAzimuthDeg).toBe(0);
    }

    // Reject negative distance and > 20,000 km cap
    expect(
      solveWgs84GeodesicDirect(
        { latitudeDeg: 0, longitudeDeg: 0 },
        90,
        -1,
      ).ok,
    ).toBe(false);
    expect(
      solveWgs84GeodesicDirect(
        { latitudeDeg: 0, longitudeDeg: 0 },
        90,
        20_000_001,
      ).ok,
    ).toBe(false);
  });
});

describe('Calculator B & E (Planar) — Analytical fixtures & negative controls', () => {
  it('matches all analytical planar distance, cardinal azimuth, coincident, and direct fixtures (tol <= 1e-8)', () => {
    const ab = computePlanarDistanceAndAzimuth(
      { northingM: 1000, eastingM: 2000 },
      { northingM: 1030, eastingM: 2040 },
      'LOCAL_CARTESIAN',
    );
    expect(ab.ok).toBe(true);
    if (ab.ok) {
      expect(Math.abs(ab.value.gridDistanceMeters - 50)).toBeLessThanOrEqual(1e-8);
      expect(
        Math.abs(ab.value.forwardGridAzimuthDeg! - 53.130102354156),
      ).toBeLessThanOrEqual(1e-8);
      expect(
        Math.abs(ab.value.reverseGridAzimuthDeg! - 233.130102354156),
      ).toBeLessThanOrEqual(1e-8);

      // Negative control: swapping X/Y would give atan2(30, 40) ≈ 36.869898° instead of 53.130102°
      expect(Math.abs(ab.value.forwardGridAzimuthDeg! - 36.869898)).toBeGreaterThan(
        10,
      );
    }

    const cardinals: Array<[number, number, number]> = [
      [10, 0, 0], // North
      [0, 10, 90], // East
      [-10, 0, 180], // South
      [0, -10, 270], // West
    ];
    for (const [xB, yB, expectedAzi] of cardinals) {
      const r = computePlanarDistanceAndAzimuth(
        { northingM: 0, eastingM: 0 },
        { northingM: xB, eastingM: yB },
        'LOCAL_CARTESIAN',
      );
      expect(r.ok).toBe(true);
      if (r.ok) {
        expect(Math.abs(r.value.gridDistanceMeters - 10)).toBeLessThanOrEqual(1e-8);
        expect(
          circularAngleDiffDeg(r.value.forwardGridAzimuthDeg!, expectedAzi),
        ).toBeLessThanOrEqual(1e-8);
      }
    }

    const coincident = computePlanarDistanceAndAzimuth(
      { northingM: 0, eastingM: 0 },
      { northingM: 0, eastingM: 0 },
      'LOCAL_CARTESIAN',
    );
    expect(coincident.ok).toBe(true);
    if (coincident.ok) {
      expect(coincident.value.gridDistanceMeters).toBe(0);
      expect(coincident.value.forwardGridAzimuthDeg).toBeNull();
      expect(coincident.value.isCoincident).toBe(true);
    }

    // Direct planar fixture
    const dir = computePlanarDirectPoint(
      { northingM: 1000, eastingM: 2000 },
      50,
      53.130102354156,
      'LOCAL_CARTESIAN',
    );
    expect(dir.ok).toBe(true);
    if (dir.ok) {
      expect(Math.abs(dir.value.destination.northingM - 1030)).toBeLessThanOrEqual(
        1e-8,
      );
      expect(Math.abs(dir.value.destination.eastingM - 2040)).toBeLessThanOrEqual(
        1e-8,
      );
    }
  });

  it('formats azimuth DMS cleanly without N/S/E/W hemisphere suffixes and enforces CRS separation', () => {
    const dms = formatAzimuthDms(53.130102354156);
    expect(dms).toBe('53°07′48.368″');
    expect(/[NSEW]/.test(dms)).toBe(false);
    expect(formatAzimuthDms(359.9999999)).toBe('0°00′00.000″');

    // Negative controls: reject geographic CRS and cross-CRS mixing in planar mode
    expect(
      computePlanarDistanceAndAzimuth(
        { northingM: 21, eastingM: 105 },
        { northingM: 22, eastingM: 106 },
        'EPSG:4326',
      ).ok,
    ).toBe(false);

    const mixed = computePlanarDistanceAndAzimuth(
      { northingM: 2326345, eastingM: 588591 },
      { northingM: 2325647, eastingM: 588565 },
      'EPSG:5897',
      'EPSG:3405',
    );
    expect(mixed.ok).toBe(false);
    if (!mixed.ok) expect(mixed.code).toBe('crs_mismatch');
  });
});

describe('Calculator C — Planar & WGS 84 Geodesic Polygon Perimeter & Area', () => {
  it('matches rectangle, translated large-coordinate rectangle, triangle, concave, and closing-point fixtures', () => {
    const rect = computePlanarPolygon(
      [
        { northingM: 0, eastingM: 0 },
        { northingM: 0, eastingM: 100 },
        { northingM: 60, eastingM: 100 },
        { northingM: 60, eastingM: 0 },
      ],
      'LOCAL_CARTESIAN',
    );
    expect(rect.ok).toBe(true);
    if (rect.ok) {
      expect(Math.abs(rect.value.areaSqM - 6000)).toBeLessThanOrEqual(1e-8);
      expect(Math.abs(rect.value.areaHectares - 0.6)).toBeLessThanOrEqual(1e-8);
      expect(Math.abs(rect.value.perimeterMeters - 320)).toBeLessThanOrEqual(1e-8);
    }

    // Large UTM/VN-2000 offset stability check (shifted origin + Kahan summation)
    const translated = computePlanarPolygon(
      [
        { northingM: 2_300_000, eastingM: 500_000 },
        { northingM: 2_300_000, eastingM: 500_100 },
        { northingM: 2_300_060, eastingM: 500_100 },
        { northingM: 2_300_060, eastingM: 500_000 },
      ],
      'EPSG:5897',
    );
    expect(translated.ok).toBe(true);
    if (translated.ok) {
      expect(Math.abs(translated.value.areaSqM - 6000)).toBeLessThanOrEqual(1e-8);
      expect(Math.abs(translated.value.perimeterMeters - 320)).toBeLessThanOrEqual(
        1e-8,
      );
    }

    const tri = computePlanarPolygon(
      [
        { northingM: 0, eastingM: 0 },
        { northingM: 0, eastingM: 4 },
        { northingM: 3, eastingM: 0 },
        { northingM: 0, eastingM: 0 }, // explicit closing vertex normalized
      ],
      'LOCAL_CARTESIAN',
    );
    expect(tri.ok).toBe(true);
    if (tri.ok) {
      expect(tri.value.hadExplicitClosingVertex).toBe(true);
      expect(tri.value.vertexCount).toBe(3);
      expect(Math.abs(tri.value.areaSqM - 6)).toBeLessThanOrEqual(1e-8);
      expect(Math.abs(tri.value.perimeterMeters - 12)).toBeLessThanOrEqual(1e-8);
    }

    // Concave L-shape: 10x10 minus 5x5 cutout = 75 m², perimeter = 40 m
    const concave = computePlanarPolygon(
      [
        { northingM: 0, eastingM: 0 },
        { northingM: 0, eastingM: 10 },
        { northingM: 5, eastingM: 10 },
        { northingM: 5, eastingM: 5 },
        { northingM: 10, eastingM: 5 },
        { northingM: 10, eastingM: 0 },
      ],
      'LOCAL_CARTESIAN',
    );
    expect(concave.ok).toBe(true);
    if (concave.ok) {
      expect(Math.abs(concave.value.areaSqM - 75)).toBeLessThanOrEqual(1e-8);
      expect(Math.abs(concave.value.perimeterMeters - 40)).toBeLessThanOrEqual(1e-8);
    }
  });

  it('rejects bow-tie self-intersections, duplicates, degenerate zero-area, and too-few vertices', () => {
    const bowtie = computePlanarPolygon(
      [
        { northingM: 0, eastingM: 0 },
        { northingM: 10, eastingM: 10 },
        { northingM: 0, eastingM: 10 },
        { northingM: 10, eastingM: 0 },
      ],
      'LOCAL_CARTESIAN',
    );
    expect(bowtie.ok).toBe(false);
    if (!bowtie.ok) expect(bowtie.code).toBe('self_intersection');

    const collinear = computePlanarPolygon(
      [
        { northingM: 0, eastingM: 0 },
        { northingM: 5, eastingM: 5 },
        { northingM: 10, eastingM: 10 },
      ],
      'LOCAL_CARTESIAN',
    );
    expect(collinear.ok).toBe(false);

    const dup = computePlanarPolygon(
      [
        { northingM: 0, eastingM: 0 },
        { northingM: 0, eastingM: 0 },
        { northingM: 0, eastingM: 10 },
        { northingM: 10, eastingM: 0 },
      ],
      'LOCAL_CARTESIAN',
    );
    expect(dup.ok).toBe(false);
    if (!dup.ok) expect(dup.code).toBe('duplicate_vertex');

    expect(
      computePlanarPolygon(
        [
          { northingM: 0, eastingM: 0 },
          { northingM: 10, eastingM: 0 },
        ],
        'LOCAL_CARTESIAN',
      ).ok,
    ).toBe(false);
  });

  it('matches the independent PROJ 9.5.1 WGS 84 geodesic polygon fixture, orientation reversal, and local-scope guards', () => {
    const ccw = computeWgs84GeodesicPolygon([
      { latitudeDeg: 21, longitudeDeg: 105 },
      { latitudeDeg: 21, longitudeDeg: 105.01 },
      { latitudeDeg: 21.01, longitudeDeg: 105.01 },
      { latitudeDeg: 21.01, longitudeDeg: 105 },
    ]);
    expect(ccw.ok).toBe(true);
    if (ccw.ok) {
      expect(
        Math.abs(ccw.value.signedAreaSqM - 1151091.712020874),
      ).toBeLessThanOrEqual(0.1);
      expect(
        Math.abs(ccw.value.perimeterMeters - 4293.680606215407),
      ).toBeLessThanOrEqual(0.01);
      expect(ccw.value.orientation).toBe('ccw');
    }

    const cw = computeWgs84GeodesicPolygon([
      { latitudeDeg: 21, longitudeDeg: 105 },
      { latitudeDeg: 21.01, longitudeDeg: 105 },
      { latitudeDeg: 21.01, longitudeDeg: 105.01 },
      { latitudeDeg: 21, longitudeDeg: 105.01 },
    ]);
    expect(cw.ok).toBe(true);
    if (cw.ok && ccw.ok) {
      expect(cw.value.orientation).toBe('cw');
      expect(cw.value.signedAreaSqM).toBeCloseTo(-ccw.value.signedAreaSqM, 3);
      expect(cw.value.areaSqM).toBeCloseTo(ccw.value.areaSqM, 3);
      expect(cw.value.perimeterMeters).toBeCloseTo(ccw.value.perimeterMeters, 6);
    }

    // Scope guards: |lat| > 60°, span > 2°, antimeridian crossing, bow-tie rejected
    expect(
      computeWgs84GeodesicPolygon([
        { latitudeDeg: 65, longitudeDeg: 10 },
        { latitudeDeg: 65, longitudeDeg: 10.1 },
        { latitudeDeg: 65.1, longitudeDeg: 10 },
      ]).ok,
    ).toBe(false);

    expect(
      computeWgs84GeodesicPolygon([
        { latitudeDeg: 20, longitudeDeg: 105 },
        { latitudeDeg: 20, longitudeDeg: 108 },
        { latitudeDeg: 21, longitudeDeg: 105 },
      ]).ok,
    ).toBe(false);

    expect(
      computeWgs84GeodesicPolygon([
        { latitudeDeg: 10, longitudeDeg: 179.9 },
        { latitudeDeg: 10, longitudeDeg: -179.9 },
        { latitudeDeg: 10.1, longitudeDeg: 179.9 },
      ]).ok,
    ).toBe(false);
  });
});

describe('Calculator D — Elevation Difference', () => {
  it('computes ΔH = H_B − H_A accurately and enforces explicit same-vertical-reference confirmation', () => {
    const pos = computeElevationDifference({
      heightAMeters: 12.35,
      heightBMeters: 13.125,
      verticalReference: 'same_local_benchmark',
      confirmedSameVerticalReference: true,
    });
    expect(pos.ok).toBe(true);
    if (pos.ok) {
      expect(Math.abs(pos.value.deltaHMeters - 0.775)).toBeLessThanOrEqual(1e-8);
      expect(pos.value.relation).toBe('b_higher');
    }

    const neg = computeElevationDifference({
      heightAMeters: 13.125,
      heightBMeters: 12.35,
      verticalReference: 'same_orthometric_datum',
      confirmedSameVerticalReference: true,
    });
    expect(neg.ok).toBe(true);
    if (neg.ok) {
      expect(Math.abs(neg.value.deltaHMeters - -0.775)).toBeLessThanOrEqual(1e-8);
      expect(neg.value.relation).toBe('b_lower');
    }

    const zero = computeElevationDifference({
      heightAMeters: 0,
      heightBMeters: 0,
      verticalReference: 'same_ellipsoidal_reference',
      confirmedSameVerticalReference: true,
    });
    expect(zero.ok).toBe(true);
    if (zero.ok) {
      expect(zero.value.deltaHMeters).toBe(0);
      expect(zero.value.relation).toBe('equal');
    }

    // Refuse mixed/unknown or unconfirmed vertical reference
    const mixed = computeElevationDifference({
      heightAMeters: 12.35,
      heightBMeters: 13.125,
      verticalReference: 'mixed_or_unknown',
      confirmedSameVerticalReference: true,
    });
    expect(mixed.ok).toBe(false);
    if (!mixed.ok) expect(mixed.code).toBe('mixed_or_unknown_reference');

    const unconfirmed = computeElevationDifference({
      heightAMeters: 12.35,
      heightBMeters: 13.125,
      verticalReference: 'same_local_benchmark',
      confirmedSameVerticalReference: false,
    });
    expect(unconfirmed.ok).toBe(false);
    if (!unconfirmed.ok) expect(unconfirmed.code).toBe('confirmation_required');
  });
});
