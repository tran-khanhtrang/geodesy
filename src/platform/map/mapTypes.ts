import type { MapSheetOverlayFeature } from '../../core/gis/index.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import type {
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import type { SurveyPointRecord } from '../../domain/models/surveyPoint.ts';

export type MapInteractionMode =
  | 'pan_select'
  | 'draw_point'
  | 'draw_line'
  | 'draw_polygon';

export interface MapLayerVisibility {
  readonly osmBasemap: boolean;
  readonly graticule: boolean;
  readonly mapSheets: boolean;
  readonly currentPosition: boolean;
  readonly savedPoints: boolean;
  readonly geometries: boolean;
  readonly tempAndImported: boolean;
}

export interface TemporaryDisplayPoint {
  readonly id: string;
  readonly label: string;
  readonly wgs84: Wgs84LonLat;
  readonly kind: 'map_click' | 'handoff' | 'demo_preview' | 'import_preview';
}

export interface TemporaryDisplayGeometry {
  readonly id: string;
  readonly label: string;
  readonly kind: 'LineString' | 'Polygon';
  readonly verticesWgs84: readonly Wgs84LonLat[];
  readonly sourceKind: 'draft_draw' | 'demo_preview' | 'import_preview';
}

export interface MapVectorDataSync {
  readonly mapSheets: readonly MapSheetOverlayFeature[];
  readonly selectedSheetCode: string | null;
  readonly currentPosition: PositionSnapshot | null;
  readonly savedPoints: readonly SurveyPointRecord[];
  readonly savedGeometries: readonly SurveyGeometryRecord[];
  readonly tempPoints: readonly TemporaryDisplayPoint[];
  readonly tempGeometries: readonly TemporaryDisplayGeometry[];
  readonly selectedFeatureKey: string | null;
}

export type MapFeatureClickHit =
  | { readonly hitKind: 'saved_point'; readonly id: string }
  | { readonly hitKind: 'saved_geometry'; readonly id: string }
  | { readonly hitKind: 'temp_point'; readonly id: string }
  | { readonly hitKind: 'temp_geometry'; readonly id: string }
  | { readonly hitKind: 'current_position' }
  | { readonly hitKind: 'map_sheet'; readonly nationalId: string }
  | { readonly hitKind: 'empty' };

export interface OpenLayersMapCallbacks {
  readonly onPointerMoveWgs84?: (coord: Wgs84LonLat | null) => void;
  readonly onMapSelectClick?: (
    hit: MapFeatureClickHit,
    wgs84: Wgs84LonLat,
  ) => void;
  readonly onDrawPointClick?: (wgs84: Wgs84LonLat) => void;
  readonly onDrawGeometryFinished?: (
    kind: 'LineString' | 'Polygon',
    verticesWgs84: readonly Wgs84LonLat[],
  ) => void;
  readonly onDrawSketchCountChange?: (vertexCount: number) => void;
  readonly onTileLoadError?: () => void;
  readonly onOutOfMercatorBounds?: (skippedLabels: readonly string[]) => void;
}
