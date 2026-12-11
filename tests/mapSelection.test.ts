import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildSyntheticDemoDataset,
  buildVn2000MapSheetOverlayFeatures,
  measureSurveyGeometry,
  normalizeOpenPolygonRing,
} from '../src/core/gis/index.ts';
import {
  deriveHighlightedSheetCode,
  deriveSelectedFeatureKey,
  resolveMapClickSelection,
  type InspectorSelection,
} from '../src/features/map/mapSelectionState.ts';
import { DrawTrailingClickGuard } from '../src/platform/map/drawClickGuard.ts';

const PROJECT_ROOT = resolve(import.meta.dirname, '..');

describe('GIS Selection State & Trailing-Click Regression (SP-FIX-GIS-0001)', () => {
  const mapSheets = buildVn2000MapSheetOverlayFeatures();
  const mapSheetById = new Map(mapSheets.map((s) => [s.nationalId, s]));
  const f48Sheet = mapSheetById.get('F-48')!;
  const demo = buildSyntheticDemoDataset();
  const demoPolygon = demo.geometries.find((g) => g.kind === 'Polygon')!;
  const demoLine = demo.geometries.find((g) => g.kind === 'LineString')!;
  const demoPoint = demo.points[0]!;

  it('TC-01 / TC-04: reproduces & prevents trailing singleclick after Polygon/LineString drawend from overwriting selection with F-48', () => {
    const guard = new DrawTrailingClickGuard();

    // 1. User selects F-48 map sheet
    let selection: InspectorSelection = {
      kind: 'map_sheet',
      sheet: f48Sheet,
      clickInfo: null,
    };
    expect(deriveHighlightedSheetCode(selection)).toBe('F-48');
    expect(deriveSelectedFeatureKey(selection)).toBeNull();

    // 2. User finishes drawing a valid Polygon inside F-48 by clicking Vertex 1 -> drawend fires
    guard.markDrawingCompleted();
    selection = {
      kind: 'temp_geometry',
      geometry: demoPolygon,
      sourceKind: 'draft_draw',
    };
    // Previous F-48 map-sheet selection must immediately clear without hiding mapSheets layer
    expect(deriveHighlightedSheetCode(selection)).toBeNull();
    expect(deriveSelectedFeatureKey(selection)).toBe(
      `temp_geometry:${demoPolygon.id}`,
    );

    // 3. ~250 ms later, OpenLayers emits a trailing singleclick from Vertex 1 closure
    //    WITHOUT any new user pointerdown -> MUST be suppressed!
    const suppressed = guard.shouldSuppressSingleClick();
    expect(suppressed).toBe(true);
    expect(selection.kind).toBe('temp_geometry');
    if (selection.kind === 'temp_geometry') {
      expect(selection.geometry.kind).toBe('Polygon');
      const openRing = normalizeOpenPolygonRing(selection.geometry.verticesWgs84);
      const measured = measureSurveyGeometry({
        kind: 'Polygon',
        verticesWgs84: openRing,
        measurementMode: 'wgs84_geodesic',
      });
      expect(measured.ok).toBe(true);
      if (measured.ok && measured.value.kind === 'Polygon') {
        expect(measured.value.vertexCount).toBe(4);
        expect(measured.value.areaSqM).toBeGreaterThan(1_150_000);
        expect(measured.value.perimeterMeters).toBeGreaterThan(4_290);
      }
    }

    // 4. Subsequent explicit user click (pointerdown in pan_select -> singleclick on F-48) works immediately!
    guard.notifyFreshPanSelectPointerDown();
    expect(guard.shouldSuppressSingleClick()).toBe(false);
    const next = resolveMapClickSelection(
      { hitKind: 'map_sheet', nationalId: 'F-48' },
      [105.8542, 21.0285],
      {
        tempPoints: [],
        tempGeometries: [{ record: demoPolygon, sourceKind: 'draft_draw' }],
        mapSheetById,
        mapSheetsVisible: true,
      },
    );
    expect(next.selection.kind).toBe('map_sheet');
    expect(deriveHighlightedSheetCode(next.selection)).toBe('F-48');
  });

  it('TC-01 / TC-03: allows immediate explicit user click after double-click or button finish (no swallowed click)', () => {
    const guard = new DrawTrailingClickGuard();

    // Finish via toolbar "Hoàn tất" button or double-click (no trailing singleclick fires)
    guard.markDrawingCompleted();
    expect(guard.isArmed()).toBe(true);

    // User immediately clicks another feature -> fresh pointerdown disarms guard
    guard.notifyFreshPanSelectPointerDown();
    expect(guard.isArmed()).toBe(false);
    expect(guard.shouldSuppressSingleClick()).toBe(false);
  });

  it('TC-02: never selects F-48 on empty click when map sheet layer is disabled', () => {
    const res = resolveMapClickSelection(
      { hitKind: 'empty' },
      [105.8542, 21.0285],
      {
        tempPoints: [],
        tempGeometries: [{ record: demoPolygon, sourceKind: 'draft_draw' }],
        mapSheetById,
        mapSheetsVisible: false,
      },
    );
    expect(res.selection.kind).toBe('none');
    expect(deriveHighlightedSheetCode(res.selection)).toBeNull();
  });

  it('TC-05: sequentially switches across Map Sheet -> Point -> LineString -> Polygon -> Browser Geolocation with single active selection', () => {
    const ctx = {
      tempPoints: [{ record: demoPoint, tempKind: 'demo_preview' as const }],
      tempGeometries: [
        { record: demoLine, sourceKind: 'draft_draw' as const },
        { record: demoPolygon, sourceKind: 'draft_draw' as const },
      ],
      mapSheetById,
      mapSheetsVisible: true,
    };

    const s1 = resolveMapClickSelection(
      { hitKind: 'map_sheet', nationalId: 'F-48' },
      [105.8542, 21.0285],
      ctx,
    ).selection;
    expect(s1.kind).toBe('map_sheet');
    expect(deriveHighlightedSheetCode(s1)).toBe('F-48');
    expect(deriveSelectedFeatureKey(s1)).toBeNull();

    const s2 = resolveMapClickSelection(
      { hitKind: 'temp_point', id: demoPoint.id },
      [105.8542, 21.0285],
      ctx,
    ).selection;
    expect(s2.kind).toBe('temp_point');
    expect(deriveHighlightedSheetCode(s2)).toBeNull();
    expect(deriveSelectedFeatureKey(s2)).toBe(`temp_point:${demoPoint.id}`);

    const s3 = resolveMapClickSelection(
      { hitKind: 'temp_geometry', id: demoLine.id },
      [105.87, 21.03],
      ctx,
    ).selection;
    expect(s3.kind).toBe('temp_geometry');
    expect(deriveHighlightedSheetCode(s3)).toBeNull();
    expect(deriveSelectedFeatureKey(s3)).toBe(`temp_geometry:${demoLine.id}`);

    const s4 = resolveMapClickSelection(
      { hitKind: 'temp_geometry', id: demoPolygon.id },
      [105.005, 21.005],
      ctx,
    ).selection;
    expect(s4.kind).toBe('temp_geometry');
    expect(deriveHighlightedSheetCode(s4)).toBeNull();
    expect(deriveSelectedFeatureKey(s4)).toBe(
      `temp_geometry:${demoPolygon.id}`,
    );

    const s5 = resolveMapClickSelection(
      { hitKind: 'current_position' },
      [105.8542, 21.0285],
      ctx,
    ).selection;
    expect(s5.kind).toBe('current_position');
    expect(deriveHighlightedSheetCode(s5)).toBeNull();
    expect(deriveSelectedFeatureKey(s5)).toBe('current_position');
  });

  it('enforces stopClick: true on OpenLayers Draw interaction and trailing-click guard wiring', () => {
    const adapterSrc = readFileSync(
      join(PROJECT_ROOT, 'src', 'platform', 'map', 'openLayersMapAdapter.ts'),
      'utf8',
    );
    expect(adapterSrc).toContain('stopClick: true');
    expect(adapterSrc).toContain('drawClickGuard.markDrawingCompleted()');
    expect(adapterSrc).toContain('drawClickGuard.shouldSuppressSingleClick()');
    expect(adapterSrc).toContain('drawClickGuard.notifyFreshPanSelectPointerDown()');
  });
});
