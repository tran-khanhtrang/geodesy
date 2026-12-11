import {
  classifyWgs84ClickOnVn2000Sheet,
  type MapSheetClickClassification,
  type MapSheetOverlayFeature,
} from '../../core/gis/index.ts';
import type {
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import type { SurveyPointRecord } from '../../domain/models/surveyPoint.ts';
import type {
  MapFeatureClickHit,
  TemporaryDisplayGeometry,
  TemporaryDisplayPoint,
} from '../../platform/map/mapTypes.ts';

/**
 * Single authoritative discriminated-union selection model for MapScreen's
 * "Thông tin & Kết quả đo" panel and map highlight state.
 * Guarantees that at most one selection category is active at any time.
 */
export type InspectorSelection =
  | { readonly kind: 'none' }
  | { readonly kind: 'saved_point'; readonly id: string }
  | { readonly kind: 'saved_geometry'; readonly id: string }
  | {
      readonly kind: 'temp_point';
      readonly point: SurveyPointRecord;
      readonly tempKind: TemporaryDisplayPoint['kind'];
    }
  | {
      readonly kind: 'temp_geometry';
      readonly geometry: SurveyGeometryRecord;
      readonly sourceKind: TemporaryDisplayGeometry['sourceKind'];
    }
  | { readonly kind: 'current_position' }
  | {
      readonly kind: 'map_sheet';
      readonly sheet: MapSheetOverlayFeature;
      readonly clickInfo: MapSheetClickClassification | null;
    };

/**
 * Derives the highlighted VN-2000 1:1,000,000 map sheet code solely from the
 * single active selection. Eliminates competing `selectedSheetCode` state while
 * keeping the visible map sheet layer untouched.
 */
export function deriveHighlightedSheetCode(
  selection: InspectorSelection,
): string | null {
  return selection.kind === 'map_sheet' ? selection.sheet.nationalId : null;
}

/**
 * Derives the OpenLayers feature highlight key solely from the single active selection.
 */
export function deriveSelectedFeatureKey(
  selection: InspectorSelection,
): string | null {
  switch (selection.kind) {
    case 'saved_point':
      return `saved_point:${selection.id}`;
    case 'saved_geometry':
      return `saved_geometry:${selection.id}`;
    case 'temp_point':
      return `temp_point:${selection.point.id}`;
    case 'temp_geometry':
      return `temp_geometry:${selection.geometry.id}`;
    case 'current_position':
      return 'current_position';
    case 'map_sheet':
    case 'none':
      return null;
  }
}

export interface MapClickResolutionContext {
  readonly tempPoints: readonly {
    readonly record: SurveyPointRecord;
    readonly tempKind: TemporaryDisplayPoint['kind'];
  }[];
  readonly tempGeometries: readonly {
    readonly record: SurveyGeometryRecord;
    readonly sourceKind: TemporaryDisplayGeometry['sourceKind'];
  }[];
  readonly mapSheetById: ReadonlyMap<string, MapSheetOverlayFeature>;
  readonly mapSheetsVisible: boolean;
}

export interface MapClickResolutionOutcome {
  readonly selection: InspectorSelection;
  readonly draftName?: string;
  readonly draftCategory?: SurveyPointRecord['category'];
  readonly draftDescription?: string;
  readonly infoNoticeVi?: string;
}

/**
 * Pure, deterministic resolver for an explicit user map click in `pan_select` mode.
 * Priority policy:
 *   1. Survey / temporary points and browser geolocation marker
 *   2. Temporary or saved geometries (LineString / Polygon)
 *   3. VN-2000 1:1,000,000 map sheets (ONLY when the map sheet layer is enabled)
 *   4. Empty click clears selection cleanly
 */
export function resolveMapClickSelection(
  hit: MapFeatureClickHit,
  wgs84: Wgs84LonLat,
  ctx: MapClickResolutionContext,
): MapClickResolutionOutcome {
  if (hit.hitKind === 'saved_point') {
    return { selection: { kind: 'saved_point', id: hit.id } };
  }
  if (hit.hitKind === 'saved_geometry') {
    return { selection: { kind: 'saved_geometry', id: hit.id } };
  }
  if (hit.hitKind === 'temp_point') {
    const found = ctx.tempPoints.find((t) => t.record.id === hit.id);
    if (found) {
      return {
        selection: {
          kind: 'temp_point',
          point: found.record,
          tempKind: found.tempKind,
        },
        draftName: found.record.name,
        draftCategory: found.record.category,
        draftDescription: found.record.description,
      };
    }
    return { selection: { kind: 'none' } };
  }
  if (hit.hitKind === 'temp_geometry') {
    const found = ctx.tempGeometries.find((t) => t.record.id === hit.id);
    if (found) {
      return {
        selection: {
          kind: 'temp_geometry',
          geometry: found.record,
          sourceKind: found.sourceKind,
        },
        draftName: found.record.name,
        draftDescription: found.record.description,
      };
    }
    return { selection: { kind: 'none' } };
  }
  if (hit.hitKind === 'current_position') {
    return {
      selection: { kind: 'current_position' },
      draftName: 'Vị trí trình duyệt đã lưu',
      draftCategory: 'survey_point',
      draftDescription: '',
    };
  }

  // Background map sheet classification ONLY when map sheets layer is visibly enabled
  if (!ctx.mapSheetsVisible) {
    return { selection: { kind: 'none' } };
  }

  const classification = classifyWgs84ClickOnVn2000Sheet(wgs84[0], wgs84[1]);
  if (classification.result) {
    const sheet = ctx.mapSheetById.get(classification.result.nationalId);
    if (sheet) {
      return {
        selection: {
          kind: 'map_sheet',
          sheet,
          clickInfo: classification,
        },
      };
    }
  }
  if (hit.hitKind === 'map_sheet') {
    const sheet = ctx.mapSheetById.get(hit.nationalId);
    if (sheet) {
      return {
        selection: {
          kind: 'map_sheet',
          sheet,
          clickInfo: classification,
        },
      };
    }
  }

  return {
    selection: { kind: 'none' },
    infoNoticeVi:
      classification.unsupportedReasonVi ??
      `Điểm nhấp (φ ${wgs84[1].toFixed(6)}°, λ ${wgs84[0].toFixed(6)}°) nằm ngoài vùng mảnh bản đồ 1:1.000.000 Phụ lục F (B–F, cột 47–50).`,
  };
}
