import 'ol/ol.css';
import Feature from 'ol/Feature.js';
import Map from 'ol/Map.js';
import View from 'ol/View.js';
import type { Coordinate } from 'ol/coordinate.js';
import { extend as extendExtent, isEmpty as isEmptyExtent } from 'ol/extent.js';
import LineString from 'ol/geom/LineString.js';
import Point from 'ol/geom/Point.js';
import Polygon from 'ol/geom/Polygon.js';
import Draw from 'ol/interaction/Draw.js';
import { defaults as defaultInteractions } from 'ol/interaction/defaults.js';
import Graticule from 'ol/layer/Graticule.js';
import TileLayer from 'ol/layer/Tile.js';
import VectorLayer from 'ol/layer/Vector.js';
import ScaleLine from 'ol/control/ScaleLine.js';
import OSM from 'ol/source/OSM.js';
import VectorSource from 'ol/source/Vector.js';
import CircleStyle from 'ol/style/Circle.js';
import Fill from 'ol/style/Fill.js';
import Stroke from 'ol/style/Stroke.js';
import Style from 'ol/style/Style.js';
import Text from 'ol/style/Text.js';
import type { MapBrowserEvent } from 'ol';
import type {
  MapSheetOverlayFeature,
  WebMercatorCoord,
} from '../../core/gis/index.ts';
import {
  buildGeodesicUncertaintyCircleWgs84,
  densifyGeodesicPathForDisplay,
  HANOI_DEMO_CENTER_WGS84,
  webMercatorToWgs84Display,
  wgs84ToWebMercatorDisplay,
} from '../../core/gis/index.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import type {
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import type {
  SurveyPointCategory,
  SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';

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

const CATEGORY_COLORS: Readonly<Record<SurveyPointCategory, string>> = {
  survey_point: '#0f4c81',
  monitoring_station: '#0b7a75',
  sample_point: '#c26d18',
  other: '#5b5f73',
};

function projectWgs84ToMercator(lon: number, lat: number): WebMercatorCoord | null {
  const res = wgs84ToWebMercatorDisplay(lon, lat);
  return res.ok ? res.value : null;
}

function projectPathToMercator(
  path: readonly Wgs84LonLat[],
): Coordinate[] | null {
  const coords: Coordinate[] = [];
  for (const [lon, lat] of path) {
    const projected = projectWgs84ToMercator(lon, lat);
    if (!projected) {
      return null;
    }
    coords.push([projected[0], projected[1]]);
  }
  return coords;
}

function createPointStyle(
  fillColor: string,
  label: string,
  selected: boolean,
  dashed: boolean = false,
): Style {
  return new Style({
    image: new CircleStyle({
      radius: selected ? 8 : 6,
      fill: new Fill({ color: fillColor }),
      stroke: new Stroke({
        color: selected ? '#f59e0b' : '#ffffff',
        width: selected ? 3 : 2,
        lineDash: dashed ? [3, 3] : undefined,
      }),
    }),
    text: label
      ? new Text({
          text: label.length > 26 ? `${label.slice(0, 25)}…` : label,
          offsetY: -15,
          font: '600 12px "Segoe UI", system-ui, sans-serif',
          fill: new Fill({ color: '#0f172a' }),
          stroke: new Stroke({ color: 'rgba(255,255,255,0.92)', width: 3 }),
        })
      : undefined,
  });
}

function createLineStyle(
  color: string,
  selected: boolean,
  dashed: boolean,
  label?: string,
): Style {
  return new Style({
    stroke: new Stroke({
      color: selected ? '#d97706' : color,
      width: selected ? 4 : 2.8,
      lineDash: dashed ? [8, 6] : undefined,
    }),
    text: label
      ? new Text({
          text: label,
          placement: 'line',
          font: '600 11px "Segoe UI", system-ui, sans-serif',
          fill: new Fill({ color: '#0f172a' }),
          stroke: new Stroke({ color: 'rgba(255,255,255,0.9)', width: 3 }),
        })
      : undefined,
  });
}

function createPolygonStyle(
  strokeColor: string,
  fillColor: string,
  selected: boolean,
  dashed: boolean,
  label?: string,
): Style {
  return new Style({
    stroke: new Stroke({
      color: selected ? '#d97706' : strokeColor,
      width: selected ? 3 : 2,
      lineDash: dashed ? [6, 5] : undefined,
    }),
    fill: new Fill({
      color: selected ? 'rgba(217, 119, 6, 0.22)' : fillColor,
    }),
    text: label
      ? new Text({
          text: label,
          font: '600 12px "Segoe UI", system-ui, sans-serif',
          fill: new Fill({ color: '#0f172a' }),
          stroke: new Stroke({ color: 'rgba(255,255,255,0.9)', width: 3 }),
        })
      : undefined,
  });
}

/**
 * Isolated OpenLayers map adapter (strictly confined to src/platform/map/).
 * - Defaults to local-only vector canvas with zero external tile requests.
 * - Mounts OSM TileSource ONLY after explicit opt-in via setOsmBasemapEnabled(true).
 * - Converts explicitly at the EPSG:4326 <-> EPSG:3857 boundary via core/gis/webMercator.
 */
export class OpenLayersMapController {
  private readonly map: Map;
  private readonly targetElement: HTMLElement;
  private readonly callbacks: OpenLayersMapCallbacks;
  private readonly resizeObserver: ResizeObserver | null;
  private targetAttached = false;
  private attachRafId: number | null = null;

  private readonly osmLayer: TileLayer<OSM>;
  private readonly graticuleLayer: Graticule;
  private readonly mapSheetsSource: VectorSource;
  private readonly mapSheetsLayer: VectorLayer<VectorSource>;
  private readonly currentPosSource: VectorSource;
  private readonly currentPosLayer: VectorLayer<VectorSource>;
  private readonly savedPointsSource: VectorSource;
  private readonly savedPointsLayer: VectorLayer<VectorSource>;
  private readonly geometriesSource: VectorSource;
  private readonly geometriesLayer: VectorLayer<VectorSource>;
  private readonly tempSource: VectorSource;
  private readonly tempLayer: VectorLayer<VectorSource>;
  private readonly sketchSource: VectorSource;
  private readonly sketchLayer: VectorLayer<VectorSource>;

  private osmSource: OSM | null = null;
  private activeMode: MapInteractionMode = 'pan_select';
  private activeDraw: Draw | null = null;
  private disposed = false;

  constructor(
    targetElement: HTMLElement,
    callbacks: OpenLayersMapCallbacks,
    initialVisibility: MapLayerVisibility,
  ) {
    this.targetElement = targetElement;
    this.callbacks = callbacks;

    // 1. Optional online OSM layer — NO source attached until user explicitly opts in!
    this.osmLayer = new TileLayer({
      visible: false,
      zIndex: 0,
    });

    // 2. WGS 84 Graticule (display aid for local vector mode)
    this.graticuleLayer = new Graticule({
      strokeStyle: new Stroke({
        color: 'rgba(15, 76, 129, 0.22)',
        width: 1,
        lineDash: [3, 4],
      }),
      showLabels: true,
      wrapX: false,
      visible: initialVisibility.graticule,
      zIndex: 1,
    });

    // 3. VN-2000 1:1,000,000 map sheets overlay
    this.mapSheetsSource = new VectorSource();
    this.mapSheetsLayer = new VectorLayer({
      source: this.mapSheetsSource,
      visible: initialVisibility.mapSheets,
      zIndex: 2,
    });

    // 4. Temporary current position + geodesic uncertainty ring
    this.currentPosSource = new VectorSource();
    this.currentPosLayer = new VectorLayer({
      source: this.currentPosSource,
      visible: initialVisibility.currentPosition,
      zIndex: 5,
    });

    // 5. Saved geometries (LineString / Polygon)
    this.geometriesSource = new VectorSource();
    this.geometriesLayer = new VectorLayer({
      source: this.geometriesSource,
      visible: initialVisibility.geometries,
      zIndex: 3,
    });

    // 6. Temporary / demo / import preview layer
    this.tempSource = new VectorSource();
    this.tempLayer = new VectorLayer({
      source: this.tempSource,
      visible: initialVisibility.tempAndImported,
      zIndex: 4,
    });

    // 7. Saved survey points (topmost selectable symbols)
    this.savedPointsSource = new VectorSource();
    this.savedPointsLayer = new VectorLayer({
      source: this.savedPointsSource,
      visible: initialVisibility.savedPoints,
      zIndex: 6,
    });

    // Active drawing sketch layer
    this.sketchSource = new VectorSource();
    this.sketchLayer = new VectorLayer({
      source: this.sketchSource,
      zIndex: 7,
      style: new Style({
        stroke: new Stroke({
          color: '#0b7a75',
          width: 2.5,
          lineDash: [6, 4],
        }),
        fill: new Fill({ color: 'rgba(11, 122, 117, 0.16)' }),
        image: new CircleStyle({
          radius: 5,
          fill: new Fill({ color: '#0b7a75' }),
          stroke: new Stroke({ color: '#ffffff', width: 2 }),
        }),
      }),
    });

    const initialCenter = projectWgs84ToMercator(
      HANOI_DEMO_CENTER_WGS84[0],
      HANOI_DEMO_CENTER_WGS84[1],
    ) ?? [0, 0];

    // Always construct detached first and attach inside requestAnimationFrame after CSS layout settles
    // to prevent OpenLayers from warning on transient 0x0 container dimensions during initial mount.
    this.map = new Map({
      target: undefined,
      layers: [
        this.osmLayer,
        this.graticuleLayer,
        this.mapSheetsLayer,
        this.geometriesLayer,
        this.tempLayer,
        this.currentPosLayer,
        this.savedPointsLayer,
        this.sketchLayer,
      ],
      interactions: defaultInteractions({
        altShiftDragRotate: false,
        pinchRotate: false, // Keep north-up orientation cleanly
      }),
      controls: [
        new ScaleLine({
          units: 'metric',
          bar: false,
          minWidth: 90,
        }),
      ],
      view: new View({
        projection: 'EPSG:3857',
        center: [initialCenter[0], initialCenter[1]],
        zoom: 11,
        minZoom: 2,
        maxZoom: 19,
        constrainRotation: 1,
      }),
    });
    this.targetAttached = false;

    this.map.on('pointermove', this.handlePointerMove);
    this.map.on('singleclick', this.handleSingleClick);

    const tryAttachTarget = () => {
      if (this.disposed || this.targetAttached) {
        return;
      }
      if (
        targetElement.offsetWidth > 0 &&
        targetElement.offsetHeight > 0
      ) {
        this.map.setTarget(targetElement);
        this.targetAttached = true;
      }
    };

    if (typeof requestAnimationFrame === 'function') {
      this.attachRafId = requestAnimationFrame(() => {
        this.attachRafId = null;
        tryAttachTarget();
      });
    } else {
      tryAttachTarget();
    }

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        if (
          !this.disposed &&
          targetElement.offsetWidth > 0 &&
          targetElement.offsetHeight > 0
        ) {
          if (!this.targetAttached) {
            this.map.setTarget(targetElement);
            this.targetAttached = true;
          } else {
            this.map.updateSize();
          }
        }
      });
      this.resizeObserver.observe(targetElement);
    } else {
      this.resizeObserver = null;
    }
  }

  private readonly handlePointerMove = (event: MapBrowserEvent): void => {
    if (event.dragging || this.disposed) {
      return;
    }
    const coord = event.coordinate;
    const x = coord[0];
    const y = coord[1];
    if (x === undefined || y === undefined) {
      this.callbacks.onPointerMoveWgs84?.(null);
      return;
    }
    const geo = webMercatorToWgs84Display(x, y);
    this.callbacks.onPointerMoveWgs84?.(geo.ok ? geo.value : null);
  };

  private readonly handleSingleClick = (event: MapBrowserEvent): void => {
    if (this.disposed) {
      return;
    }
    const coord = event.coordinate;
    const x = coord[0];
    const y = coord[1];
    if (x === undefined || y === undefined) {
      return;
    }
    const geo = webMercatorToWgs84Display(x, y);
    if (!geo.ok) {
      return;
    }

    if (this.activeMode === 'draw_point') {
      this.callbacks.onDrawPointClick?.(geo.value);
      return;
    }

    if (this.activeMode !== 'pan_select') {
      return;
    }

    // Prioritize clickable survey features over background map-sheet polygons
    let bestHit: MapFeatureClickHit = { hitKind: 'empty' };
    let sheetFallback: MapFeatureClickHit | null = null;

    this.map.forEachFeatureAtPixel(
      event.pixel,
      (feature) => {
        const metaKind = feature.get('tluHitKind') as string | undefined;
        const metaId = feature.get('tluFeatureId') as string | undefined;
        if (!metaKind) {
          return undefined;
        }
        if (metaKind === 'saved_point' && metaId) {
          bestHit = { hitKind: 'saved_point', id: metaId };
          return true;
        }
        if (metaKind === 'temp_point' && metaId) {
          bestHit = { hitKind: 'temp_point', id: metaId };
          return true;
        }
        if (metaKind === 'current_position') {
          bestHit = { hitKind: 'current_position' };
          return true;
        }
        if (metaKind === 'saved_geometry' && metaId && bestHit.hitKind === 'empty') {
          bestHit = { hitKind: 'saved_geometry', id: metaId };
          return undefined;
        }
        if (metaKind === 'temp_geometry' && metaId && bestHit.hitKind === 'empty') {
          bestHit = { hitKind: 'temp_geometry', id: metaId };
          return undefined;
        }
        if (metaKind === 'map_sheet' && metaId && !sheetFallback) {
          sheetFallback = { hitKind: 'map_sheet', nationalId: metaId };
          return undefined;
        }
        return undefined;
      },
      { hitTolerance: 6 },
    );

    const finalHit =
      bestHit.hitKind !== 'empty' ? bestHit : (sheetFallback ?? bestHit);
    this.callbacks.onMapSelectClick?.(finalHit, geo.value);
  };

  setOsmBasemapEnabled(enabled: boolean): void {
    if (this.disposed) {
      return;
    }
    if (enabled) {
      if (!this.osmSource) {
        // Official OpenStreetMap standard tile policy: standard URL, normal referrer/cache, no prefetch/bulk.
        this.osmSource = new OSM({
          attributions:
            '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>',
          maxZoom: 19,
        });
        this.osmSource.on('tileloaderror', () => {
          if (!this.disposed) {
            this.callbacks.onTileLoadError?.();
          }
        });
      }
      this.osmLayer.setSource(this.osmSource);
      this.osmLayer.setVisible(true);
    } else {
      this.osmLayer.setVisible(false);
      this.osmLayer.setSource(null);
    }
  }

  setLayerVisibility(visibility: MapLayerVisibility): void {
    if (this.disposed) {
      return;
    }
    this.setOsmBasemapEnabled(visibility.osmBasemap);
    this.graticuleLayer.setVisible(visibility.graticule);
    this.mapSheetsLayer.setVisible(visibility.mapSheets);
    this.currentPosLayer.setVisible(visibility.currentPosition);
    this.savedPointsLayer.setVisible(visibility.savedPoints);
    this.geometriesLayer.setVisible(visibility.geometries);
    this.tempLayer.setVisible(visibility.tempAndImported);
  }

  setInteractionMode(mode: MapInteractionMode): void {
    if (this.disposed) {
      return;
    }
    if (this.activeDraw) {
      this.map.removeInteraction(this.activeDraw);
      this.activeDraw = null;
    }
    this.sketchSource.clear();
    this.callbacks.onDrawSketchCountChange?.(0);
    this.activeMode = mode;

    if (mode === 'draw_line' || mode === 'draw_polygon') {
      const geomType = mode === 'draw_line' ? 'LineString' : 'Polygon';
      const draw = new Draw({
        source: this.sketchSource,
        type: geomType,
      });

      draw.on('drawstart', (evt) => {
        const geom = evt.feature.getGeometry();
        if (!geom) {
          return;
        }
        geom.on('change', () => {
          if (geom instanceof LineString) {
            this.callbacks.onDrawSketchCountChange?.(
              Math.max(0, geom.getCoordinates().length - 1),
            );
          } else if (geom instanceof Polygon) {
            const ring = geom.getCoordinates()[0] ?? [];
            this.callbacks.onDrawSketchCountChange?.(
              Math.max(0, ring.length - 2),
            );
          }
        });
      });

      draw.on('drawend', (evt) => {
        const geom = evt.feature.getGeometry();
        this.sketchSource.clear();
        this.callbacks.onDrawSketchCountChange?.(0);

        if (geom instanceof LineString) {
          const rawCoords = geom.getCoordinates();
          const wgsVertices: Wgs84LonLat[] = [];
          for (const c of rawCoords) {
            const x = c[0];
            const y = c[1];
            if (x === undefined || y === undefined) continue;
            const g = webMercatorToWgs84Display(x, y);
            if (g.ok) wgsVertices.push(g.value);
          }
          this.callbacks.onDrawGeometryFinished?.('LineString', wgsVertices);
        } else if (geom instanceof Polygon) {
          const ring = geom.getCoordinates()[0] ?? [];
          const wgsVertices: Wgs84LonLat[] = [];
          for (const c of ring) {
            const x = c[0];
            const y = c[1];
            if (x === undefined || y === undefined) continue;
            const g = webMercatorToWgs84Display(x, y);
            if (g.ok) wgsVertices.push(g.value);
          }
          this.callbacks.onDrawGeometryFinished?.('Polygon', wgsVertices);
        }
      });

      draw.on('drawabort', () => {
        this.sketchSource.clear();
        this.callbacks.onDrawSketchCountChange?.(0);
      });

      this.activeDraw = draw;
      this.map.addInteraction(draw);
    }
  }

  finishCurrentSketch(): void {
    if (this.activeDraw) {
      this.activeDraw.finishDrawing();
    }
  }

  undoLastSketchVertex(): void {
    if (this.activeDraw) {
      this.activeDraw.removeLastPoint();
    }
  }

  cancelCurrentSketch(): void {
    if (this.activeDraw) {
      this.activeDraw.abortDrawing();
    }
    this.sketchSource.clear();
    this.callbacks.onDrawSketchCountChange?.(0);
  }

  syncFeatures(data: MapVectorDataSync): void {
    if (this.disposed) {
      return;
    }

    const outOfBoundsLabels: string[] = [];

    // 1. VN-2000 1:1,000,000 map sheets
    this.mapSheetsSource.clear();
    for (const sheet of data.mapSheets) {
      const mercatorRing = projectPathToMercator(sheet.transformedRingWgs84);
      if (!mercatorRing) {
        continue;
      }
      const isSelected = data.selectedSheetCode === sheet.nationalId;
      const feat = new Feature({
        geometry: new Polygon([mercatorRing]),
      });
      feat.set('tluHitKind', 'map_sheet');
      feat.set('tluFeatureId', sheet.nationalId);
      feat.setStyle(
        new Style({
          stroke: new Stroke({
            color: isSelected
              ? '#0b7a75'
              : sheet.intersectsOfficialOnshoreArea
                ? 'rgba(15, 76, 129, 0.72)'
                : 'rgba(100, 116, 139, 0.55)',
            width: isSelected ? 2.8 : 1.4,
            lineDash: sheet.intersectsOfficialOnshoreArea ? undefined : [5, 5],
          }),
          fill: new Fill({
            color: isSelected
              ? 'rgba(11, 122, 117, 0.16)'
              : 'rgba(15, 76, 129, 0.03)',
          }),
          text: new Text({
            text: `${sheet.nationalId} (${sheet.internationalId})`,
            font: isSelected
              ? '700 12px "Segoe UI", system-ui, sans-serif'
              : '600 11px "Segoe UI", system-ui, sans-serif',
            fill: new Fill({
              color: isSelected ? '#0b5d59' : '#1e3a5f',
            }),
            stroke: new Stroke({ color: 'rgba(255,255,255,0.88)', width: 3 }),
          }),
        }),
      );
      this.mapSheetsSource.addFeature(feat);
    }

    // 2. Temporary current position + approximate geodesic uncertainty circle
    this.currentPosSource.clear();
    if (data.currentPosition) {
      const pos = data.currentPosition;
      const centerMerc = projectWgs84ToMercator(
        pos.longitudeDeg,
        pos.latitudeDeg,
      );
      if (centerMerc) {
        const ringWgs = buildGeodesicUncertaintyCircleWgs84(
          pos.longitudeDeg,
          pos.latitudeDeg,
          pos.horizontalAccuracyMeters,
          64,
        );
        if (ringWgs) {
          const ringMerc = projectPathToMercator(ringWgs);
          if (ringMerc) {
            const circleFeat = new Feature({
              geometry: new Polygon([ringMerc]),
            });
            circleFeat.set('tluHitKind', 'current_position');
            circleFeat.setStyle(
              new Style({
                stroke: new Stroke({
                  color: 'rgba(37, 99, 235, 0.8)',
                  width: 1.8,
                  lineDash: [5, 4],
                }),
                fill: new Fill({ color: 'rgba(37, 99, 235, 0.14)' }),
              }),
            );
            this.currentPosSource.addFeature(circleFeat);
          }
        }
        const ptFeat = new Feature({
          geometry: new Point([centerMerc[0], centerMerc[1]]),
        });
        ptFeat.set('tluHitKind', 'current_position');
        ptFeat.setStyle(
          createPointStyle(
            '#2563eb',
            'Vị trí trình duyệt (tạm)',
            data.selectedFeatureKey === 'current_position',
          ),
        );
        this.currentPosSource.addFeature(ptFeat);
      } else {
        outOfBoundsLabels.push('Vị trí trình duyệt hiện tại');
      }
    }

    // 3. Saved survey points
    this.savedPointsSource.clear();
    for (const pt of data.savedPoints) {
      const merc = projectWgs84ToMercator(
        pt.wgs84.longitudeDeg,
        pt.wgs84.latitudeDeg,
      );
      if (!merc) {
        outOfBoundsLabels.push(pt.name);
        continue;
      }
      const feat = new Feature({
        geometry: new Point([merc[0], merc[1]]),
      });
      feat.set('tluHitKind', 'saved_point');
      feat.set('tluFeatureId', pt.id);
      const isSelected = data.selectedFeatureKey === `saved_point:${pt.id}`;
      feat.setStyle(
        createPointStyle(CATEGORY_COLORS[pt.category], pt.name, isSelected),
      );
      this.savedPointsSource.addFeature(feat);
    }

    // 4. Saved geometries (LineString / Polygon)
    this.geometriesSource.clear();
    for (const geom of data.savedGeometries) {
      const isSelected = data.selectedFeatureKey === `saved_geometry:${geom.id}`;
      const displayPath = densifyGeodesicPathForDisplay(
        geom.verticesWgs84,
        geom.kind === 'Polygon',
      );
      const mercPath = projectPathToMercator(displayPath);
      if (!mercPath) {
        outOfBoundsLabels.push(geom.name);
        continue;
      }
      const olGeom =
        geom.kind === 'LineString'
          ? new LineString(mercPath)
          : new Polygon([mercPath]);
      const feat = new Feature({ geometry: olGeom });
      feat.set('tluHitKind', 'saved_geometry');
      feat.set('tluFeatureId', geom.id);
      feat.setStyle(
        geom.kind === 'LineString'
          ? createLineStyle('#0f4c81', isSelected, false, geom.name)
          : createPolygonStyle(
              '#0b7a75',
              'rgba(11, 122, 117, 0.16)',
              isSelected,
              false,
              geom.name,
            ),
      );
      this.geometriesSource.addFeature(feat);
    }

    // 5. Temporary / Demo / Import preview features
    this.tempSource.clear();
    for (const pt of data.tempPoints) {
      const merc = projectWgs84ToMercator(pt.wgs84[0], pt.wgs84[1]);
      if (!merc) {
        outOfBoundsLabels.push(pt.label);
        continue;
      }
      const feat = new Feature({ geometry: new Point([merc[0], merc[1]]) });
      feat.set('tluHitKind', 'temp_point');
      feat.set('tluFeatureId', pt.id);
      const isSelected = data.selectedFeatureKey === `temp_point:${pt.id}`;
      const color =
        pt.kind === 'handoff'
          ? '#7c3aed'
          : pt.kind === 'demo_preview'
            ? '#d97706'
            : pt.kind === 'import_preview'
              ? '#059669'
              : '#dc2626';
      feat.setStyle(createPointStyle(color, pt.label, isSelected, true));
      this.tempSource.addFeature(feat);
    }

    for (const geom of data.tempGeometries) {
      const isSelected = data.selectedFeatureKey === `temp_geometry:${geom.id}`;
      const displayPath = densifyGeodesicPathForDisplay(
        geom.verticesWgs84,
        geom.kind === 'Polygon',
      );
      const mercPath = projectPathToMercator(displayPath);
      if (!mercPath) {
        outOfBoundsLabels.push(geom.label);
        continue;
      }
      const olGeom =
        geom.kind === 'LineString'
          ? new LineString(mercPath)
          : new Polygon([mercPath]);
      const feat = new Feature({ geometry: olGeom });
      feat.set('tluHitKind', 'temp_geometry');
      feat.set('tluFeatureId', geom.id);
      const color =
        geom.sourceKind === 'demo_preview'
          ? '#d97706'
          : geom.sourceKind === 'import_preview'
            ? '#059669'
            : '#be185d';
      feat.setStyle(
        geom.kind === 'LineString'
          ? createLineStyle(color, isSelected, true, geom.label)
          : createPolygonStyle(
              color,
              'rgba(217, 119, 6, 0.14)',
              isSelected,
              true,
              geom.label,
            ),
      );
      this.tempSource.addFeature(feat);
    }

    this.callbacks.onOutOfMercatorBounds?.(outOfBoundsLabels);
  }

  zoomIn(): void {
    const view = this.map.getView();
    const z = view.getZoom() ?? 10;
    view.animate({ zoom: Math.min(19, z + 1), duration: 180 });
  }

  zoomOut(): void {
    const view = this.map.getView();
    const z = view.getZoom() ?? 10;
    view.animate({ zoom: Math.max(2, z - 1), duration: 180 });
  }

  resetToHanoiDemoView(): void {
    const center = projectWgs84ToMercator(
      HANOI_DEMO_CENTER_WGS84[0],
      HANOI_DEMO_CENTER_WGS84[1],
    );
    if (!center) return;
    this.map.getView().animate({
      center: [center[0], center[1]],
      zoom: 11,
      duration: 240,
    });
  }

  focusWgs84Point(coord: Wgs84LonLat, zoom: number = 14): boolean {
    const merc = projectWgs84ToMercator(coord[0], coord[1]);
    if (!merc) {
      return false;
    }
    this.map.getView().animate({
      center: [merc[0], merc[1]],
      zoom,
      duration: 240,
    });
    return true;
  }

  focusWgs84Vertices(vertices: readonly Wgs84LonLat[]): boolean {
    const mercPath = projectPathToMercator(vertices);
    if (!mercPath || mercPath.length === 0) {
      return false;
    }
    if (mercPath.length === 1) {
      this.map.getView().animate({
        center: mercPath[0],
        zoom: 14,
        duration: 240,
      });
      return true;
    }
    const line = new LineString(mercPath);
    const extent = line.getExtent();
    if (isEmptyExtent(extent)) {
      return false;
    }
    this.map.getView().fit(extent, {
      padding: [48, 48, 48, 48],
      maxZoom: 16,
      duration: 240,
    });
    return true;
  }

  fitToVisibleData(): boolean {
    const combined: [number, number, number, number] = [
      Infinity,
      Infinity,
      -Infinity,
      -Infinity,
    ];
    const dataSources: Array<readonly [VectorLayer<VectorSource>, VectorSource]> =
      [
        [this.savedPointsLayer, this.savedPointsSource],
        [this.geometriesLayer, this.geometriesSource],
        [this.tempLayer, this.tempSource],
        [this.currentPosLayer, this.currentPosSource],
      ];

    for (const [layer, source] of dataSources) {
      if (layer.getVisible() && source.getFeatures().length > 0) {
        const ext = source.getExtent();
        if (ext) {
          extendExtent(combined, ext);
        }
      }
    }

    if (isEmptyExtent(combined)) {
      // Fallback to visible map sheets if no survey data exists yet
      if (
        this.mapSheetsLayer.getVisible() &&
        this.mapSheetsSource.getFeatures().length > 0
      ) {
        const ext = this.mapSheetsSource.getExtent();
        if (ext) {
          extendExtent(combined, ext);
        }
      }
    }

    if (isEmptyExtent(combined)) {
      this.resetToHanoiDemoView();
      return false;
    }

    this.map.getView().fit(combined, {
      padding: [44, 44, 44, 44],
      maxZoom: 15,
      duration: 240,
    });
    return true;
  }

  updateSize(): void {
    if (
      !this.disposed &&
      this.targetElement.offsetWidth > 0 &&
      this.targetElement.offsetHeight > 0
    ) {
      if (!this.targetAttached) {
        this.map.setTarget(this.targetElement);
        this.targetAttached = true;
      } else {
        this.map.updateSize();
      }
    }
  }

  dispose(): void {
    this.disposed = true;
    if (this.attachRafId !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this.attachRafId);
      this.attachRafId = null;
    }
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
    if (this.activeDraw) {
      this.map.removeInteraction(this.activeDraw);
      this.activeDraw = null;
    }
    this.map.un('pointermove', this.handlePointerMove);
    this.map.un('singleclick', this.handleSingleClick);
    this.osmLayer.setSource(null);
    this.map.setTarget(undefined);
    this.map.dispose();
  }
}
