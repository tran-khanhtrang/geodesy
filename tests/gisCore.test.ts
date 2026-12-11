import { describe, expect, it } from 'vitest';
import {
  circularAngleDiffDeg,
  computeWgs84GeodesicPolygon,
  solveWgs84GeodesicInverse,
} from '../src/core/geodesy/index.ts';
import {
  buildGeodesicUncertaintyCircleWgs84,
  buildSyntheticDemoDataset,
  buildVn2000MapSheetOverlayFeatures,
  classifyWgs84ClickOnVn2000Sheet,
  createSurveyPointRecord,
  DEMO_REFERENCE_CONSTANTS,
  formatWgs84VertexLines,
  measureSurveyGeometry,
  parseWgs84VertexLines,
  updateSurveyGeometryRecord,
  updateSurveyPointRecord,
  WEB_MERCATOR_HALF_WORLD_M,
  WEB_MERCATOR_RADIUS_M,
  webMercatorToWgs84Display,
  wgs84ToWebMercatorDisplay,
} from '../src/core/gis/index.ts';

describe('Phase 04 Pure GIS Core — Web Mercator, Map Sheets, Points & Measurements', () => {
  it('matches analytical spherical Web Mercator (R = 6378137 m) within 1e-6 m and inverse within 1e-9 deg', () => {
    const origin = wgs84ToWebMercatorDisplay(0, 0);
    expect(origin.ok).toBe(true);
    if (origin.ok) {
      expect(origin.value[0]).toBe(0);
      expect(origin.value[1]).toBe(0);
    }

    const posAntimeridian = wgs84ToWebMercatorDisplay(180, 0);
    expect(posAntimeridian.ok).toBe(true);
    if (posAntimeridian.ok) {
      expect(
        Math.abs(posAntimeridian.value[0] - 20037508.342789244),
      ).toBeLessThanOrEqual(1e-6);
      expect(posAntimeridian.value[1]).toBe(0);
      expect(
        Math.abs(posAntimeridian.value[0] - WEB_MERCATOR_HALF_WORLD_M),
      ).toBeLessThanOrEqual(1e-9);
    }

    const negAntimeridian = wgs84ToWebMercatorDisplay(-180, 0);
    expect(negAntimeridian.ok).toBe(true);
    if (negAntimeridian.ok) {
      expect(
        Math.abs(negAntimeridian.value[0] + 20037508.342789244),
      ).toBeLessThanOrEqual(1e-6);
    }

    const testLon = 105.8542;
    const testLat = 21.0285;
    const expectedX = WEB_MERCATOR_RADIUS_M * ((testLon * Math.PI) / 180);
    const expectedY =
      WEB_MERCATOR_RADIUS_M *
      Math.log(Math.tan(Math.PI / 4 + ((testLat * Math.PI) / 180) / 2));

    const fwd = wgs84ToWebMercatorDisplay(testLon, testLat);
    expect(fwd.ok).toBe(true);
    if (fwd.ok) {
      expect(Math.abs(fwd.value[0] - expectedX)).toBeLessThanOrEqual(1e-6);
      expect(Math.abs(fwd.value[1] - expectedY)).toBeLessThanOrEqual(1e-6);

      const inv = webMercatorToWgs84Display(fwd.value[0], fwd.value[1]);
      expect(inv.ok).toBe(true);
      if (inv.ok) {
        expect(Math.abs(inv.value[0] - testLon)).toBeLessThanOrEqual(1e-9);
        expect(Math.abs(inv.value[1] - testLat)).toBeLessThanOrEqual(1e-9);
      }
    }

    // Rejects latitude beyond ±85.05112878° explicitly without altering input
    const beyondPole = wgs84ToWebMercatorDisplay(105.8542, 86);
    expect(beyondPole.ok).toBe(false);
    if (!beyondPole.ok) {
      expect(beyondPole.code).toBe('out_of_mercator_latitude_bounds');
    }

    const nonFinite = wgs84ToWebMercatorDisplay(Number.NaN, 21);
    expect(nonFinite.ok).toBe(false);
  });

  it('builds approximate geodesic uncertainty circles matching true WGS 84 ground radius', () => {
    expect(
      buildGeodesicUncertaintyCircleWgs84(105.8542, 21.0285, null),
    ).toBeNull();
    expect(
      buildGeodesicUncertaintyCircleWgs84(105.8542, 21.0285, 0),
    ).toBeNull();
    expect(
      buildGeodesicUncertaintyCircleWgs84(105.8542, 21.0285, -15),
    ).toBeNull();

    const ring = buildGeodesicUncertaintyCircleWgs84(
      105.8542,
      21.0285,
      1000,
      36,
    );
    expect(ring).not.toBeNull();
    expect(ring!.length).toBe(37);
    for (const [lon, lat] of ring!) {
      const inv = solveWgs84GeodesicInverse(
        { latitudeDeg: 21.0285, longitudeDeg: 105.8542 },
        { latitudeDeg: lat, longitudeDeg: lon },
      );
      expect(inv.ok).toBe(true);
      if (inv.ok) {
        expect(Math.abs(inv.value.distanceMeters - 1000)).toBeLessThanOrEqual(
          1e-4,
        );
      }
    }
  });

  it('creates survey points preserving original CRS/coordinates and invalidates stale accuracy on coordinate edits', () => {
    const vn5897 = createSurveyPointRecord({
      name: 'Điểm kiểm chứng EPSG:5897',
      category: 'sample_point',
      original: {
        kind: 'projected',
        crsCode: 'EPSG:5897',
        northingM: DEMO_REFERENCE_CONSTANTS.vn2000Tm3PointFullPrecision.northingM,
        eastingM: DEMO_REFERENCE_CONSTANTS.vn2000Tm3PointFullPrecision.eastingM,
        unit: 'meter',
        surveyingXYConvention: 'vietnam_x_north_y_east',
      },
      horizontalAccuracyMeters: 12.5,
      observedAtIso: '2026-12-10T10:00:00.000Z',
      provenance: 'browser_geolocation',
    });

    expect(vn5897.ok).toBe(true);
    if (!vn5897.ok) return;
    expect(vn5897.value.original.crsCode).toBe('EPSG:5897');
    expect(vn5897.value.wgs84.operationCode).toBe('EPSG:6960');
    expect(
      Math.abs(
        vn5897.value.wgs84.longitudeDeg - DEMO_REFERENCE_CONSTANTS.pointA.lonDeg,
      ),
    ).toBeLessThanOrEqual(2e-7);
    expect(
      Math.abs(
        vn5897.value.wgs84.latitudeDeg - DEMO_REFERENCE_CONSTANTS.pointA.latDeg,
      ),
    ).toBeLessThanOrEqual(2e-7);

    // Metadata-only edit keeps original provenance & accuracy
    const metaEdit = updateSurveyPointRecord(vn5897.value, {
      name: 'Điểm đã đổi tên',
      category: 'monitoring_station',
      description: 'Cập nhật ghi chú',
      tags: ['test'],
      original: vn5897.value.original,
      heightMeters: null,
      heightType: 'unknown',
      verticalReference: null,
    });
    expect(metaEdit.ok).toBe(true);
    if (metaEdit.ok) {
      expect(metaEdit.value.horizontalAccuracyMeters).toBe(12.5);
      expect(metaEdit.value.observedAtIso).toBe('2026-12-10T10:00:00.000Z');
    }

    // Coordinate edit explicitly invalidates stale device accuracy & provenance
    const coordEdit = updateSurveyPointRecord(vn5897.value, {
      name: 'Điểm đã sửa tọa độ',
      category: 'survey_point',
      description: '',
      tags: [],
      original: {
        kind: 'geographic',
        crsCode: 'EPSG:4326',
        latitudeDeg: 21.05,
        longitudeDeg: 105.9,
        unit: 'degree',
      },
      heightMeters: null,
      heightType: 'unknown',
      verticalReference: null,
    });
    expect(coordEdit.ok).toBe(true);
    if (coordEdit.ok) {
      expect(coordEdit.value.horizontalAccuracyMeters).toBeNull();
      expect(coordEdit.value.observedAtIso).toBeNull();
      expect(coordEdit.value.provenance).toBe('manual_input');
      expect(coordEdit.value.provenanceNoteVi).toContain('hủy');
    }

    // Rejects unsupported / ECEF CRS
    const badCrs = createSurveyPointRecord({
      name: 'Bad ECEF',
      category: 'other',
      original: {
        kind: 'projected',
        crsCode: 'EPSG:4978',
        northingM: 1000,
        eastingM: 2000,
        unit: 'meter',
        surveyingXYConvention: 'vietnam_x_north_y_east',
      },
      provenance: 'manual_input',
    });
    expect(badCrs.ok).toBe(false);
  });

  it('builds 20 VN-2000 1:1,000,000 densified map sheets transformed via EPSG:6960 and classifies WGS 84 clicks accurately', () => {
    const sheets = buildVn2000MapSheetOverlayFeatures();
    expect(sheets).toHaveLength(20); // B..F (5) x 47..50 (4)

    const f48 = sheets.find((s) => s.nationalId === 'F-48');
    expect(f48).toBeDefined();
    expect(f48!.internationalId).toBe('NF-48');
    expect(f48!.sourceCrsCode).toBe('EPSG:4756');
    expect(f48!.operationCode).toBe('EPSG:6960');
    expect(f48!.nativeBoundsVn2000.minLatDeg).toBe(20);
    expect(f48!.nativeBoundsVn2000.maxLatDeg).toBe(24);
    expect(f48!.nativeBoundsVn2000.minLonDeg).toBe(102);
    expect(f48!.nativeBoundsVn2000.maxLonDeg).toBe(108);
    // Densified edges: 24 + 16 + 24 + 16 + 1 closing = 81 vertices
    expect(f48!.transformedRingWgs84.length).toBe(81);
    // Transformed SW corner must differ from raw untransformed WGS 84 (102, 20) due to EPSG:6960 datum shift
    const swTransformed = f48!.transformedRingWgs84[0]!;
    expect(Math.abs(swTransformed[0] - 102)).toBeGreaterThan(1e-4);
    expect(Math.abs(swTransformed[1] - 20)).toBeGreaterThan(1e-4);

    // Click inside Hanoi F-48 in WGS 84 transforms back to EPSG:4756 and classifies F-48
    const clickF48 = classifyWgs84ClickOnVn2000Sheet(105.8542, 21.0285);
    expect(clickF48.result?.nationalId).toBe('F-48');
    expect(clickF48.result?.internationalId).toBe('NF-48');

    // Out-of-scope click north of 24° N is rejected cleanly
    const clickOut = classifyWgs84ClickOnVn2000Sheet(105.0, 24.5);
    expect(clickOut.result).toBeNull();
    expect(clickOut.unsupportedReasonVi).toBeTruthy();
  });

  it('reproduces independent Phase 03 PROJ 9.5.1 fixtures for Demo Line A–B and Demo Polygon and rejects bow-tie / EPSG:3857', () => {
    const demo = buildSyntheticDemoDataset();
    expect(demo.points).toHaveLength(4);
    expect(demo.geometries).toHaveLength(2);

    const lineAB = demo.geometries.find((g) => g.kind === 'LineString')!;
    const lineMeasured = measureSurveyGeometry({
      kind: 'LineString',
      verticesWgs84: lineAB.verticesWgs84,
      measurementMode: 'wgs84_geodesic',
    });
    expect(lineMeasured.ok).toBe(true);
    if (lineMeasured.ok && lineMeasured.value.kind === 'LineString') {
      expect(
        Math.abs(
          lineMeasured.value.totalLengthMeters -
            DEMO_REFERENCE_CONSTANTS.lineABReferenceDistanceM,
        ),
      ).toBeLessThanOrEqual(0.01);
      expect(
        circularAngleDiffDeg(
          lineMeasured.value.firstSegmentInitialAzimuthDeg!,
          DEMO_REFERENCE_CONSTANTS.lineABReferenceInitialAzimuthDeg,
        ),
      ).toBeLessThanOrEqual(1e-6);
    }

    const demoPoly = demo.geometries.find((g) => g.kind === 'Polygon')!;
    const polyMeasured = measureSurveyGeometry({
      kind: 'Polygon',
      verticesWgs84: demoPoly.verticesWgs84,
      measurementMode: 'wgs84_geodesic',
    });
    expect(polyMeasured.ok).toBe(true);
    if (polyMeasured.ok && polyMeasured.value.kind === 'Polygon') {
      expect(
        Math.abs(
          polyMeasured.value.perimeterMeters -
            DEMO_REFERENCE_CONSTANTS.polygonReferencePerimeterM,
        ),
      ).toBeLessThanOrEqual(0.01);
      expect(
        Math.abs(
          polyMeasured.value.areaSqM -
            DEMO_REFERENCE_CONSTANTS.polygonReferenceAreaSqM,
        ),
      ).toBeLessThanOrEqual(0.1);
    }

    // Rejects bow-tie self-intersecting polygon
    const bowTie = measureSurveyGeometry({
      kind: 'Polygon',
      verticesWgs84: [
        [105.0, 21.0],
        [105.01, 21.01],
        [105.0, 21.01],
        [105.01, 21.0],
      ],
      measurementMode: 'wgs84_geodesic',
    });
    expect(bowTie.ok).toBe(false);
    if (!bowTie.ok) {
      expect(bowTie.code).toBe('self_intersection');
    }

    // Rejects planar measurement in EPSG:3857
    const webMercPlanar = measureSurveyGeometry({
      kind: 'LineString',
      verticesWgs84: lineAB.verticesWgs84,
      measurementMode: 'projected_planar',
      planarCrsCode: 'EPSG:3857',
    });
    expect(webMercPlanar.ok).toBe(false);
    if (!webMercPlanar.ok) {
      expect(webMercPlanar.code).toBe('unsupported_crs');
    }

    // Supports explicit planar grid measurement on EPSG:5897
    const vnPlanar = measureSurveyGeometry({
      kind: 'Polygon',
      verticesWgs84: demoPoly.verticesWgs84,
      measurementMode: 'projected_planar',
      planarCrsCode: 'EPSG:5897',
    });
    expect(vnPlanar.ok).toBe(true);
    if (vnPlanar.ok && vnPlanar.value.kind === 'Polygon') {
      expect(vnPlanar.value.methodLabelVi).toContain('EPSG:5897');
      expect(vnPlanar.value.areaSqM).toBeGreaterThan(1_100_000);
    }

    // Cross-module consistency: Phase 04 measureSurveyGeometry matches Phase 03 kernels identically
    const directInv = solveWgs84GeodesicInverse(
      {
        latitudeDeg: DEMO_REFERENCE_CONSTANTS.pointA.latDeg,
        longitudeDeg: DEMO_REFERENCE_CONSTANTS.pointA.lonDeg,
      },
      {
        latitudeDeg: DEMO_REFERENCE_CONSTANTS.pointB.latDeg,
        longitudeDeg: DEMO_REFERENCE_CONSTANTS.pointB.lonDeg,
      },
    );
    expect(directInv.ok).toBe(true);
    if (
      directInv.ok &&
      lineMeasured.ok &&
      lineMeasured.value.kind === 'LineString'
    ) {
      expect(
        Math.abs(
          lineMeasured.value.totalLengthMeters -
            directInv.value.distanceMeters,
        ),
      ).toBeLessThanOrEqual(1e-12);
    }

    const directPoly = computeWgs84GeodesicPolygon(
      demoPoly.verticesWgs84.map(([lon, lat]) => ({
        latitudeDeg: lat,
        longitudeDeg: lon,
      })),
    );
    expect(directPoly.ok).toBe(true);
    if (
      directPoly.ok &&
      polyMeasured.ok &&
      polyMeasured.value.kind === 'Polygon'
    ) {
      expect(
        Math.abs(polyMeasured.value.areaSqM - directPoly.value.areaSqM),
      ).toBeLessThanOrEqual(1e-12);
      expect(
        Math.abs(
          polyMeasured.value.perimeterMeters -
            directPoly.value.perimeterMeters,
        ),
      ).toBeLessThanOrEqual(1e-12);
    }
  });

  it('safely edits saved geometries, parses vertex lines, and preserves existing record on invalid/bow-tie edits', () => {
    const demo = buildSyntheticDemoDataset();
    const origPoly = demo.geometries.find((g) => g.kind === 'Polygon')!;
    const origSnapshot = JSON.stringify(origPoly);

    // Formatting & parsing roundtrip (supports comma, semicolon+decimal-comma, whitespace)
    const formatted = formatWgs84VertexLines(origPoly.verticesWgs84);
    const reparsed = parseWgs84VertexLines(formatted);
    expect(reparsed.ok).toBe(true);
    if (reparsed.ok) {
      expect(reparsed.verticesWgs84).toEqual(origPoly.verticesWgs84);
    }

    const viLocaleLines = parseWgs84VertexLines(
      '21,0000; 105,0000\n21,0000; 105,0100\n21,0100; 105,0100',
    );
    expect(viLocaleLines.ok).toBe(true);
    if (viLocaleLines.ok) {
      expect(viLocaleLines.verticesWgs84).toEqual([
        [105, 21],
        [105.01, 21],
        [105.01, 21.01],
      ]);
    }

    expect(parseWgs84VertexLines('21.0285').ok).toBe(false);
    expect(parseWgs84VertexLines('95.0, 105.0').ok).toBe(false);

    // Metadata-only edit keeps provenance and synthetic badge intact
    const metaOnly = updateSurveyGeometryRecord(origPoly, {
      name: 'Đa giác đã đổi tên',
      description: 'Cập nhật ghi chú học tập',
      tags: ['audit', 'demo'],
      verticesWgs84: origPoly.verticesWgs84,
      measurementMode: 'wgs84_geodesic',
      planarCrsCode: null,
    });
    expect(metaOnly.ok).toBe(true);
    if (metaOnly.ok) {
      expect(metaOnly.verticesChanged).toBe(false);
      expect(metaOnly.value.isSyntheticExample).toBe(true);
      expect(metaOnly.value.provenance).toBe(origPoly.provenance);
    }

    // Vertex edit recomputes metrics and invalidates synthetic flag
    const vertexEdit = updateSurveyGeometryRecord(origPoly, {
      name: 'Đa giác sau chỉnh sửa đỉnh',
      description: 'Mở rộng đỉnh thứ 3',
      tags: ['edited'],
      verticesWgs84: [
        [105.0, 21.0],
        [105.02, 21.0],
        [105.02, 21.01],
        [105.0, 21.01],
      ],
      measurementMode: 'wgs84_geodesic',
      planarCrsCode: null,
    });
    expect(vertexEdit.ok).toBe(true);
    if (vertexEdit.ok && vertexEdit.measurement.kind === 'Polygon') {
      expect(vertexEdit.verticesChanged).toBe(true);
      expect(vertexEdit.value.isSyntheticExample).toBe(false);
      expect(vertexEdit.value.provenance).toBe('map_draw');
      expect(vertexEdit.measurement.areaSqM).toBeGreaterThan(2_200_000);
    }

    // Invalid bow-tie edit is rejected and does NOT mutate existing record
    const bowTieEdit = updateSurveyGeometryRecord(origPoly, {
      name: 'Đa giác tự cắt không hợp lệ',
      description: '',
      tags: [],
      verticesWgs84: [
        [105.0, 21.0],
        [105.01, 21.01],
        [105.0, 21.01],
        [105.01, 21.0],
      ],
      measurementMode: 'wgs84_geodesic',
      planarCrsCode: null,
    });
    expect(bowTieEdit.ok).toBe(false);
    if (!bowTieEdit.ok) {
      expect(bowTieEdit.code).toBe('self_intersection');
    }

    // EPSG:3857 planar edit is rejected
    const badCrsEdit = updateSurveyGeometryRecord(origPoly, {
      name: 'Đo phẳng sai CRS',
      description: '',
      tags: [],
      verticesWgs84: origPoly.verticesWgs84,
      measurementMode: 'projected_planar',
      planarCrsCode: 'EPSG:3857',
    });
    expect(badCrsEdit.ok).toBe(false);
    if (!badCrsEdit.ok) {
      expect(badCrsEdit.code).toBe('unsupported_crs');
    }

    // Original record remains completely untouched
    expect(JSON.stringify(origPoly)).toBe(origSnapshot);
  });
});
