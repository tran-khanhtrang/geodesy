import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  DEFAULT_DMS_SECONDS_DECIMALS,
  decimalDegreesToDms,
  formatAzimuthDms,
  formatDecimalDegrees,
  formatDmsAngle,
  getCrsPreset,
  SUPPORTED_CRS_LIST,
  type RegisteredCrsCode,
} from '../../core/geodesy/index.ts';
import {
  buildSyntheticDemoDataset,
  buildVn2000MapSheetOverlayFeatures,
  createSurveyPointRecord,
  formatWgs84VertexLines,
  generateStableRecordId,
  measureSurveyGeometry,
  normalizeOpenPolygonRing,
  parseWgs84VertexLines,
  SUPPORTED_PLANAR_MEASUREMENT_CRS,
  updateSurveyGeometryRecord,
  updateSurveyPointRecord,
  type GeometryMeasurementOutcome,
} from '../../core/gis/index.ts';
import {
  parseDecimalDegreeInput,
  parseSignedDecimalMeterInput,
} from '../../core/validation/decimalInput.ts';
import {
  parseGeoJsonPreview,
  parseKmlPreview,
  type ImportPreviewResult,
} from '../../data/exchange/index.ts';
import type { MapHandoffPayload } from '../../domain/models/mapHandoff.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import type {
  SurveyGeometryMeasurementMode,
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import {
  SURVEY_DATA_SCHEMA_VERSION,
  SURVEY_POINT_CATEGORY_LABELS_VI,
  SURVEY_POINT_PROVENANCE_LABELS_VI,
  type OriginalCoordinateRecord,
  type SurveyPointCategory,
  type SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';
import type { SurveyStoreState } from '../../app/useSurveyStore.ts';
import {
  OpenLayersMapController,
  type MapFeatureClickHit,
  type MapInteractionMode,
  type MapLayerVisibility,
  type TemporaryDisplayGeometry,
  type TemporaryDisplayPoint,
} from '../../platform/map/index.ts';
import {
  BrowserPositioningProvider,
  DEFAULT_BROWSER_GEOLOCATION_OPTIONS,
} from '../../platform/web/browserPositioningProvider.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';
import {
  formatLocalTimestampWithTimezone,
  formatMetricMeters,
} from '../positioning/formatters.ts';
import {
  deriveHighlightedSheetCode,
  deriveSelectedFeatureKey,
  resolveMapClickSelection,
  type InspectorSelection,
} from './mapSelectionState.ts';

export interface MapScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly store: SurveyStoreState;
  readonly handedOffToMap?: MapHandoffPayload | null;
  readonly onClearMapHandoff?: () => void;
  readonly onNavigateToPoints?: () => void;
}

const INITIAL_LAYER_VISIBILITY: MapLayerVisibility = {
  osmBasemap: false, // STRICT default: zero external requests on load
  graticule: true,
  mapSheets: true,
  currentPosition: true,
  savedPoints: true,
  geometries: true,
  tempAndImported: true,
};

function formatWgs84Readout(coord: Wgs84LonLat): string {
  const latStr = formatDecimalDegrees(
    coord[1],
    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  );
  const lonStr = formatDecimalDegrees(
    coord[0],
    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  );
  return `φ ${latStr}°, λ ${lonStr}°`;
}

function formatDmsPair(latDeg: number, lonDeg: number): string {
  const latDms = decimalDegreesToDms(
    latDeg,
    'latitude',
    DEFAULT_DMS_SECONDS_DECIMALS,
  );
  const lonDms = decimalDegreesToDms(
    lonDeg,
    'longitude',
    DEFAULT_DMS_SECONDS_DECIMALS,
  );
  if (!latDms.ok || !lonDms.ok) {
    return '—';
  }
  return `${formatDmsAngle(latDms.value)} · ${formatDmsAngle(lonDms.value)}`;
}

export function MapScreen({
  messages,
  onBackHome,
  store,
  handedOffToMap,
  onClearMapHandoff,
  onNavigateToPoints,
}: MapScreenProps) {
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapStageRef = useRef<HTMLDivElement | null>(null);
  const enteredNativeFullscreenRef = useRef<boolean>(false);
  const controllerRef = useRef<OpenLayersMapController | null>(null);
  const posProviderRef = useRef<BrowserPositioningProvider | null>(null);

  const [mapInitError, setMapInitError] = useState<string | null>(null);
  const [tileErrorNotice, setTileErrorNotice] = useState<string | null>(null);
  const [outOfBoundsNotice, setOutOfBoundsNotice] = useState<readonly string[]>(
    [],
  );

  // Panels collapsible state & map expanded/fullscreen state
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
  const [mapExpanded, setMapExpanded] = useState<boolean>(false);

  // Layer visibility & OSM explicit opt-in disclosure
  const [layers, setLayers] = useState<MapLayerVisibility>(
    INITIAL_LAYER_VISIBILITY,
  );
  const [osmConsentPending, setOsmConsentPending] = useState<boolean>(false);

  // Interaction & sketch state
  const [mode, setMode] = useState<MapInteractionMode>('pan_select');
  const [sketchVertexCount, setSketchVertexCount] = useState<number>(0);
  const [cursorWgs84, setCursorWgs84] = useState<Wgs84LonLat | null>(null);

  // Measurement mode (default: WGS 84 Geodesic; optional: Phase 02 projected planar — NEVER EPSG:3857)
  const [measurementMode, setMeasurementMode] =
    useState<SurveyGeometryMeasurementMode>('wgs84_geodesic');
  const [planarCrsCode, setPlanarCrsCode] =
    useState<RegisteredCrsCode>('EPSG:5897');

  // Temporary states (never persisted until explicit Save)
  const [currentPosition, setCurrentPosition] =
    useState<PositionSnapshot | null>(null);
  const [posLoading, setPosLoading] = useState<boolean>(false);
  const [posErrorVi, setPosErrorVi] = useState<string | null>(null);

  const [tempPoints, setTempPoints] = useState<
    readonly {
      readonly record: SurveyPointRecord;
      readonly tempKind: TemporaryDisplayPoint['kind'];
    }[]
  >([]);
  const [tempGeometries, setTempGeometries] = useState<
    readonly {
      readonly record: SurveyGeometryRecord;
      readonly sourceKind: TemporaryDisplayGeometry['sourceKind'];
    }[]
  >([]);
  const [demoPreviewLoaded, setDemoPreviewLoaded] = useState<boolean>(false);

  // Single authoritative selection state & status notices
  const [selection, setSelection] = useState<InspectorSelection>({
    kind: 'none',
  });
  const [statusMessage, setStatusMessage] = useState<{
    readonly kind: 'success' | 'error' | 'info';
    readonly text: string;
  } | null>(null);

  // Manual point input form
  const [manualCrsCode, setManualCrsCode] =
    useState<RegisteredCrsCode>('EPSG:4326');
  const [manualName, setManualName] = useState<string>('');
  const [manualFirst, setManualFirst] = useState<string>('');
  const [manualSecond, setManualSecond] = useState<string>('');
  const [manualZoomOnAdd, setManualZoomOnAdd] = useState<boolean>(true);
  const [manualError, setManualError] = useState<string | null>(null);

  // Save draft form inside inspector
  const [draftNameInput, setDraftNameInput] = useState<string>('');
  const [draftCategoryInput, setDraftCategoryInput] =
    useState<SurveyPointCategory>('survey_point');
  const [draftDescInput, setDraftDescInput] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Deliberate Edit forms for saved points and saved geometries in Inspector
  const [editingSavedPointId, setEditingSavedPointId] = useState<string | null>(
    null,
  );
  const [editPtName, setEditPtName] = useState<string>('');
  const [editPtCategory, setEditPtCategory] =
    useState<SurveyPointCategory>('survey_point');
  const [editPtCrs, setEditPtCrs] = useState<RegisteredCrsCode>('EPSG:4326');
  const [editPtFirst, setEditPtFirst] = useState<string>('');
  const [editPtSecond, setEditPtSecond] = useState<string>('');
  const [editPtDesc, setEditPtDesc] = useState<string>('');
  const [editPtError, setEditPtError] = useState<string | null>(null);

  const [editingSavedGeomId, setEditingSavedGeomId] = useState<string | null>(
    null,
  );
  const [editingTempGeomId, setEditingTempGeomId] = useState<string | null>(
    null,
  );
  const [editGeomName, setEditGeomName] = useState<string>('');
  const [editGeomDesc, setEditGeomDesc] = useState<string>('');
  const [editGeomMode, setEditGeomMode] =
    useState<SurveyGeometryMeasurementMode>('wgs84_geodesic');
  const [editGeomPlanarCrs, setEditGeomPlanarCrs] =
    useState<RegisteredCrsCode>('EPSG:5897');
  const [editGeomVerticesText, setEditGeomVerticesText] = useState<string>('');
  const [editGeomError, setEditGeomError] = useState<string | null>(null);

  // Quick vector import preview (GeoJSON / KML)
  const [importPreview, setImportPreview] =
    useState<ImportPreviewResult | null>(null);
  const [confirmImportOptions, setConfirmImportOptions] =
    useState<boolean>(false);

  // Build authoritative VN-2000 1:1,000,000 sheet overlay once
  const mapSheets = useMemo(() => buildVn2000MapSheetOverlayFeatures(), []);
  const mapSheetById = useMemo(
    () => new Map(mapSheets.map((s) => [s.nationalId, s])),
    [mapSheets],
  );

  // Keep latest mutable refs for OpenLayers event callbacks without recreating the Map instance
  const latestDataRef = useRef({
    savedPoints: store.points,
    savedGeometries: store.geometries,
    tempPoints,
    tempGeometries,
    mapSheetById,
    mapSheetsVisible: layers.mapSheets,
    measurementMode,
    planarCrsCode,
  });

  useEffect(() => {
    latestDataRef.current = {
      savedPoints: store.points,
      savedGeometries: store.geometries,
      tempPoints,
      tempGeometries,
      mapSheetById,
      mapSheetsVisible: layers.mapSheets,
      measurementMode,
      planarCrsCode,
    };
  }, [
    store.points,
    store.geometries,
    tempPoints,
    tempGeometries,
    mapSheetById,
    layers.mapSheets,
    measurementMode,
    planarCrsCode,
  ]);

  // Mount OpenLayers map once and clean up on unmount
  useEffect(() => {
    const host = mapHostRef.current;
    if (!host) {
      return;
    }
    try {
      const controller = new OpenLayersMapController(
        host,
        {
          onPointerMoveWgs84: (coord) => setCursorWgs84(coord),
          onTileLoadError: () => {
            setTileErrorNotice(
              'Không thể tải mảnh nền OpenStreetMap (có thể đang ngoại tuyến hoặc mạng bị chặn). Các lớp dữ liệu cục bộ, danh pháp và công cụ đo vẫn hoạt động bình thường.',
            );
          },
          onOutOfMercatorBounds: (skipped) => setOutOfBoundsNotice(skipped),
          onMapSelectClick: (hit: MapFeatureClickHit, wgs84: Wgs84LonLat) => {
            const snap = latestDataRef.current;
            setConfirmDeleteId(null);
            setEditingSavedPointId(null);
            setEditingSavedGeomId(null);
            setEditingTempGeomId(null);

            const resolved = resolveMapClickSelection(hit, wgs84, {
              tempPoints: snap.tempPoints,
              tempGeometries: snap.tempGeometries,
              mapSheetById: snap.mapSheetById,
              mapSheetsVisible: snap.mapSheetsVisible,
            });
            setSelection(resolved.selection);
            if (resolved.selection.kind !== 'none') {
              setRightPanelOpen(true);
            }
            if (resolved.draftName !== undefined) {
              setDraftNameInput(resolved.draftName);
            }
            if (resolved.draftCategory !== undefined) {
              setDraftCategoryInput(resolved.draftCategory);
            }
            if (resolved.draftDescription !== undefined) {
              setDraftDescInput(resolved.draftDescription);
            }
            if (resolved.infoNoticeVi) {
              setStatusMessage({
                kind: 'info',
                text: resolved.infoNoticeVi,
              });
            }
          },
          onDrawPointClick: (wgs84: Wgs84LonLat) => {
            const created = createSurveyPointRecord({
              id: generateStableRecordId('pt'),
              name: `Điểm chấm bản đồ (${wgs84[1].toFixed(4)}°, ${wgs84[0].toFixed(4)}°)`,
              category: 'survey_point',
              description:
                'Tạo từ cú nhấp trên bản đồ (WGS 84); không phải tọa độ đo GNSS/GPS.',
              original: {
                kind: 'geographic',
                crsCode: 'EPSG:4326',
                latitudeDeg: wgs84[1],
                longitudeDeg: wgs84[0],
                unit: 'degree',
              },
              provenance: 'map_click',
              isSyntheticExample: false,
              provenanceNoteVi:
                'Tọa độ lấy từ thao tác chấm điểm trên bản đồ (không có sai số thiết bị GPS).',
            });
            if (!created.ok) {
              setStatusMessage({ kind: 'error', text: created.messageVi });
              return;
            }
            setTempPoints((prev) => [
              ...prev.filter((item) => item.tempKind !== 'map_click'),
              { record: created.value, tempKind: 'map_click' },
            ]);
            setSelection({
              kind: 'temp_point',
              point: created.value,
              tempKind: 'map_click',
            });
            setDraftNameInput(created.value.name);
            setDraftCategoryInput('survey_point');
            setDraftDescInput(created.value.description);
            setRightPanelOpen(true);
            setMode('pan_select');
            setStatusMessage({
              kind: 'info',
              text: 'Đã tạo điểm tạm thời từ bản đồ (chưa lưu). Nhấn "Lưu điểm đo" ở bảng chi tiết nếu muốn lưu vào máy.',
            });
          },
          onDrawGeometryFinished: (kind, verticesWgs84) => {
            const snap = latestDataRef.current;
            const normalizedVertices =
              kind === 'Polygon'
                ? normalizeOpenPolygonRing(verticesWgs84)
                : verticesWgs84;
            const validation = measureSurveyGeometry({
              kind,
              verticesWgs84: normalizedVertices,
              measurementMode: snap.measurementMode,
              planarCrsCode:
                snap.measurementMode === 'projected_planar'
                  ? snap.planarCrsCode
                  : null,
            });
            if (!validation.ok) {
              setStatusMessage({
                kind: 'error',
                text: `Hình học vừa vẽ không hợp lệ nên bị từ chối: ${validation.messageVi}`,
              });
              setMode('pan_select');
              return;
            }

            const nowIso = new Date().toISOString();
            const draftGeom: SurveyGeometryRecord = {
              schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
              id: generateStableRecordId('geom'),
              name:
                kind === 'LineString'
                  ? 'Tuyến đo tạm trên bản đồ'
                  : 'Đa giác đo tạm trên bản đồ',
              kind,
              description: '',
              tags: [],
              verticesWgs84: normalizedVertices,
              measurementMode: snap.measurementMode,
              planarCrsCode:
                snap.measurementMode === 'projected_planar'
                  ? snap.planarCrsCode
                  : null,
              provenance: 'map_draw',
              isSyntheticExample: false,
              importedOriginalId: null,
              createdAtIso: nowIso,
              updatedAtIso: nowIso,
            };

            setConfirmDeleteId(null);
            setEditingSavedPointId(null);
            setEditingSavedGeomId(null);
            setEditingTempGeomId(null);
            setTempGeometries((prev) => [
              ...prev.filter((g) => g.sourceKind !== 'draft_draw'),
              { record: draftGeom, sourceKind: 'draft_draw' },
            ]);
            setSelection({
              kind: 'temp_geometry',
              geometry: draftGeom,
              sourceKind: 'draft_draw',
            });
            setDraftNameInput(draftGeom.name);
            setDraftDescInput('');
            setRightPanelOpen(true);
            setMode('pan_select');
            setStatusMessage({
              kind: 'success',
              text:
                kind === 'LineString'
                  ? 'Đã hoàn tất vẽ tuyến đo tạm. Kiểm tra kết quả đo và nhấn "Lưu đường/đa giác" nếu muốn lưu.'
                  : 'Đã hoàn tất vẽ đa giác tạm. Kiểm tra diện tích/chu vi và nhấn "Lưu đường/đa giác" nếu muốn lưu.',
            });
          },
          onDrawSketchCountChange: (count) => setSketchVertexCount(count),
        },
        INITIAL_LAYER_VISIBILITY,
      );
      controllerRef.current = controller;
      return () => {
        controller.dispose();
        controllerRef.current = null;
      };
    } catch (error) {
      const msg =
        error instanceof Error
          ? `Không thể khởi tạo khung vẽ bản đồ OpenLayers: ${error.message}`
          : 'Không thể khởi tạo khung vẽ bản đồ trong trình duyệt hiện tại.';
      queueMicrotask(() => setMapInitError(msg));
      return undefined;
    }
  }, []);

  // Sync layer visibility to OpenLayers controller
  useEffect(() => {
    controllerRef.current?.setLayerVisibility(layers);
  }, [layers]);

  // Sync interaction mode
  useEffect(() => {
    controllerRef.current?.setInteractionMode(mode);
  }, [mode]);

  // Esc cancels active drawing mode
  useEffect(() => {
    if (mode === 'pan_select') {
      return;
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        controllerRef.current?.cancelCurrentSketch();
        setMode('pan_select');
        setStatusMessage({
          kind: 'info',
          text: 'Đã hủy thao tác vẽ và trở về chế độ Di chuyển / Chọn.',
        });
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode]);

  // Update canvas size when panels expand/collapse or expanded map mode toggles
  useEffect(() => {
    const timer = window.setTimeout(() => {
      controllerRef.current?.updateSize();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [leftPanelOpen, rightPanelOpen, mapExpanded]);

  // Sync native browser Fullscreen exit (e.g., browser Esc) & Escape fallback for CSS expanded mode
  useEffect(() => {
    const handleFullscreenChange = () => {
      const stage = mapStageRef.current;
      if (document.fullscreenElement === stage) {
        enteredNativeFullscreenRef.current = true;
      } else if (enteredNativeFullscreenRef.current) {
        enteredNativeFullscreenRef.current = false;
        setMapExpanded(false);
      }
      window.setTimeout(() => controllerRef.current?.updateSize(), 60);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    if (!mapExpanded || mode !== 'pan_select') {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.fullscreenElement === mapStageRef.current) {
          void document.exitFullscreen().catch(() => {});
        }
        enteredNativeFullscreenRef.current = false;
        setMapExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mapExpanded, mode]);

  const handleToggleMapExpanded = useCallback(() => {
    if (mapExpanded) {
      if (document.fullscreenElement === mapStageRef.current) {
        void document.exitFullscreen().catch(() => {});
      }
      enteredNativeFullscreenRef.current = false;
      setMapExpanded(false);
      return;
    }
    setMapExpanded(true);
    const stage = mapStageRef.current;
    if (stage && typeof stage.requestFullscreen === 'function') {
      void stage.requestFullscreen().catch(() => {
        // Safe fallback: CSS .map-stage--expanded already expands the map cleanly.
      });
    }
  }, [mapExpanded]);

  // Derive map highlights strictly from the single authoritative selection state
  const selectedSheetCode = useMemo(
    () => deriveHighlightedSheetCode(selection),
    [selection],
  );
  const selectedFeatureKey = useMemo(
    () => deriveSelectedFeatureKey(selection),
    [selection],
  );

  // Sync all vector data into OpenLayers layers
  useEffect(() => {
    const controller = controllerRef.current;
    if (!controller) {
      return;
    }
    const displayTempPoints: TemporaryDisplayPoint[] = tempPoints.map((t) => ({
      id: t.record.id,
      label: t.record.name,
      wgs84: [t.record.wgs84.longitudeDeg, t.record.wgs84.latitudeDeg],
      kind: t.tempKind,
    }));
    const displayTempGeometries: TemporaryDisplayGeometry[] =
      tempGeometries.map((g) => ({
        id: g.record.id,
        label: g.record.name,
        kind: g.record.kind,
        verticesWgs84: g.record.verticesWgs84,
        sourceKind: g.sourceKind,
      }));

    controller.syncFeatures({
      mapSheets,
      selectedSheetCode,
      currentPosition,
      savedPoints: store.points,
      savedGeometries: store.geometries,
      tempPoints: displayTempPoints,
      tempGeometries: displayTempGeometries,
      selectedFeatureKey,
    });
  }, [
    mapSheets,
    selectedSheetCode,
    currentPosition,
    store.points,
    store.geometries,
    tempPoints,
    tempGeometries,
    selectedFeatureKey,
  ]);

  // Handle incoming cross-module handoff ("Đưa lên bản đồ" or "Xem trên bản đồ")
  const processedHandoffIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (
      !handedOffToMap ||
      processedHandoffIdRef.current === handedOffToMap.handoffId
    ) {
      return;
    }
    const payload = handedOffToMap;
    processedHandoffIdRef.current = payload.handoffId;

    const timer = window.setTimeout(() => {
      if (payload.existingSavedRecordId) {
        if (payload.existingSavedRecordType === 'geometry') {
          const geom = store.geometries.find(
            (g) => g.id === payload.existingSavedRecordId,
          );
          if (geom) {
            setSelection({ kind: 'saved_geometry', id: geom.id });
            setRightPanelOpen(true);
            controllerRef.current?.focusWgs84Vertices(geom.verticesWgs84);
          }
        } else {
          const pt = store.points.find(
            (p) => p.id === payload.existingSavedRecordId,
          );
          if (pt) {
            setSelection({ kind: 'saved_point', id: pt.id });
            setRightPanelOpen(true);
            controllerRef.current?.focusWgs84Point(
              [pt.wgs84.longitudeDeg, pt.wgs84.latitudeDeg],
              14,
            );
          }
        }
        onClearMapHandoff?.();
        return;
      }

      const nowIso = new Date().toISOString();
      const record: SurveyPointRecord = {
        schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
        id: generateStableRecordId('pt'),
        name: payload.label,
        category: payload.isSyntheticExample ? 'sample_point' : 'survey_point',
        description: payload.notesVi.join(' '),
        tags: ['chuyển-mô-đun'],
        original: payload.original,
        wgs84: payload.wgs84,
        heightMeters: payload.heightMeters,
        heightType: payload.heightType,
        verticalReference: payload.verticalReference,
        horizontalAccuracyMeters: payload.horizontalAccuracyMeters,
        verticalAccuracyMeters: null,
        observedAtIso: payload.observedAtIso,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
        provenance: payload.provenance,
        isSyntheticExample: payload.isSyntheticExample,
        importedOriginalId: null,
        provenanceNoteVi: `Đưa lên bản đồ từ mô-đun ${payload.sourceModule} (tạm thời, chưa tự lưu).`,
      };

      setTempPoints((prev) => [
        ...prev.filter((p) => p.tempKind !== 'handoff'),
        { record, tempKind: 'handoff' },
      ]);
      setSelection({ kind: 'temp_point', point: record, tempKind: 'handoff' });
      setDraftNameInput(record.name);
      setDraftCategoryInput(record.category);
      setDraftDescInput(record.description);
      setRightPanelOpen(true);

      if (payload.highlightSheetCode) {
        setLayers((prev) => ({ ...prev, mapSheets: true }));
      }

      const focused = controllerRef.current?.focusWgs84Point(
        [record.wgs84.longitudeDeg, record.wgs84.latitudeDeg],
        payload.highlightSheetCode ? 8 : 14,
      );
      setStatusMessage({
        kind: 'info',
        text: focused
          ? `Đã đưa "${record.name}" lên bản đồ ở dạng tạm thời (chưa lưu). Nhấn "Lưu điểm đo" nếu bạn muốn lưu cục bộ.`
          : `Đã nạp "${record.name}" nhưng vĩ độ nằm ngoài giới hạn hiển thị Web Mercator (±85.0511°).`,
      });
      onClearMapHandoff?.();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [handedOffToMap, onClearMapHandoff, store.geometries, store.points]);

  // Explicit "Lấy vị trí hiện tại" reusing Phase 01 provider (NEVER called automatically)
  const handleRequestBrowserLocation = useCallback(async () => {
    setPosLoading(true);
    setPosErrorVi(null);
    if (!posProviderRef.current) {
      posProviderRef.current = new BrowserPositioningProvider();
    }
    const result = await posProviderRef.current.getCurrentPosition(
      DEFAULT_BROWSER_GEOLOCATION_OPTIONS,
    );
    setPosLoading(false);

    if (!result.ok) {
      setPosErrorVi(result.message);
      return;
    }

    setCurrentPosition(result.snapshot);
    setLayers((prev) => ({ ...prev, currentPosition: true }));
    setSelection({ kind: 'current_position' });
    setDraftNameInput('Vị trí trình duyệt (chủ động lưu)');
    setDraftCategoryInput('survey_point');
    setDraftDescInput(
      'Lưu chủ động từ Geolocation trình duyệt (không phải trạm đo GNSS chuyên dụng).',
    );
    setRightPanelOpen(true);
    controllerRef.current?.focusWgs84Point(
      [result.snapshot.longitudeDeg, result.snapshot.latitudeDeg],
      14,
    );
    setStatusMessage({
      kind: 'info',
      text: 'Đã nhận vị trí tạm thời từ trình duyệt (chưa lưu vào bộ nhớ cục bộ). Vòng sai số là bán kính trắc địa ước lượng theo độ chính xác trình duyệt báo cáo.',
    });
  }, []);

  // Load synthetic Section 8 practice dataset into temporary preview (not auto-saved)
  const handleLoadSyntheticDemo = () => {
    const bundle = buildSyntheticDemoDataset();
    setTempPoints((prev) => [
      ...prev.filter((p) => p.tempKind !== 'demo_preview'),
      ...bundle.points.map((record) => ({
        record,
        tempKind: 'demo_preview' as const,
      })),
    ]);
    setTempGeometries((prev) => [
      ...prev.filter((g) => g.sourceKind !== 'demo_preview'),
      ...bundle.geometries.map((record) => ({
        record,
        sourceKind: 'demo_preview' as const,
      })),
    ]);
    setDemoPreviewLoaded(true);
    setLayers((prev) => ({
      ...prev,
      mapSheets: true,
      tempAndImported: true,
    }));
    const lineAB = bundle.geometries[0];
    if (lineAB) {
      setSelection({
        kind: 'temp_geometry',
        geometry: lineAB,
        sourceKind: 'demo_preview',
      });
      setDraftNameInput(lineAB.name);
      setDraftDescInput(lineAB.description);
    }
    setRightPanelOpen(true);
    const allCoords: Wgs84LonLat[] = [
      ...bundle.points.map(
        (p) => [p.wgs84.longitudeDeg, p.wgs84.latitudeDeg] as Wgs84LonLat,
      ),
      ...bundle.geometries.flatMap((g) => g.verticesWgs84),
    ];
    controllerRef.current?.focusWgs84Vertices(allCoords);
    setStatusMessage({
      kind: 'info',
      text: 'Đã nạp bộ dữ liệu thực hành mẫu tổng hợp (4 điểm, 1 tuyến A–B, 1 đa giác + nổi bật mảnh F-48) ở chế độ XEM THỬ TẠM THỜI (chưa lưu vào máy).',
    });
  };

  const handleSaveDemoBundle = async () => {
    const nowIso = new Date().toISOString();
    const demoPts = tempPoints
      .filter((t) => t.tempKind === 'demo_preview')
      .map((t) => ({
        ...t.record,
        id: generateStableRecordId('pt'),
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      }));
    const demoGeoms = tempGeometries
      .filter((g) => g.sourceKind === 'demo_preview')
      .map((g) => ({
        ...g.record,
        id: generateStableRecordId('geom'),
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      }));
    if (demoPts.length === 0 && demoGeoms.length === 0) {
      return;
    }
    const outcome = await store.importBatchAtomic(demoPts, demoGeoms);
    if (outcome.ok) {
      setTempPoints((prev) => prev.filter((p) => p.tempKind !== 'demo_preview'));
      setTempGeometries((prev) =>
        prev.filter((g) => g.sourceKind !== 'demo_preview'),
      );
      setDemoPreviewLoaded(false);
      setSelection(
        demoPts[0]
          ? { kind: 'saved_point', id: demoPts[0].id }
          : { kind: 'none' },
      );
      setStatusMessage({
        kind: 'success',
        text: `Đã lưu nguyên tử ${demoPts.length} điểm và ${demoGeoms.length} đường/đa giác mẫu vào cơ sở dữ liệu cục bộ (với ID mới, không ghi đè dữ liệu cũ).`,
      });
    } else {
      setStatusMessage({ kind: 'error', text: outcome.messageVi });
    }
  };

  const handleClearTempPreview = () => {
    setTempPoints([]);
    setTempGeometries([]);
    setDemoPreviewLoaded(false);
    setImportPreview(null);
    if (
      selection.kind === 'temp_point' ||
      selection.kind === 'temp_geometry'
    ) {
      setSelection({ kind: 'none' });
    }
    setStatusMessage({
      kind: 'info',
      text: 'Đã xóa toàn bộ đối tượng tạm thời / bản xem thử trên bản đồ.',
    });
  };

  // Manual point input via Phase 02 registry/adapter
  const manualCrsPreset = useMemo(
    () => getCrsPreset(manualCrsCode)!,
    [manualCrsCode],
  );

  const handleManualAddPoint = (event: React.FormEvent) => {
    event.preventDefault();
    setManualError(null);

    let original: OriginalCoordinateRecord;
    if (manualCrsPreset.kind === 'geographic') {
      const latRes = parseDecimalDegreeInput(manualFirst, 'latitude');
      const lonRes = parseDecimalDegreeInput(manualSecond, 'longitude');
      if (!latRes.ok) {
        setManualError(`Vĩ độ (φ): ${latRes.message}`);
        return;
      }
      if (!lonRes.ok) {
        setManualError(`Kinh độ (λ): ${lonRes.message}`);
        return;
      }
      original = {
        kind: 'geographic',
        crsCode: manualCrsPreset.code,
        latitudeDeg: latRes.value,
        longitudeDeg: lonRes.value,
        unit: 'degree',
      };
    } else {
      const xRes = parseSignedDecimalMeterInput(
        manualFirst,
        'X (Northing / Bắc)',
      );
      const yRes = parseSignedDecimalMeterInput(
        manualSecond,
        'Y (Easting / Đông)',
      );
      if (!xRes.ok) {
        setManualError(xRes.message);
        return;
      }
      if (!yRes.ok) {
        setManualError(yRes.message);
        return;
      }
      original = {
        kind: 'projected',
        crsCode: manualCrsPreset.code,
        northingM: xRes.value,
        eastingM: yRes.value,
        unit: 'meter',
        surveyingXYConvention: 'vietnam_x_north_y_east',
      };
    }

    const ptName =
      manualName.trim() || `Điểm nhập thủ công (${manualCrsPreset.code})`;
    const created = createSurveyPointRecord({
      name: ptName,
      category: 'survey_point',
      description: `Nhập thủ công trực tiếp trên Bản đồ từ ${manualCrsPreset.code}.`,
      original,
      provenance: 'manual_input',
      isSyntheticExample: false,
    });
    if (!created.ok) {
      setManualError(created.messageVi);
      return;
    }

    setTempPoints((prev) => [
      ...prev,
      { record: created.value, tempKind: 'map_click' },
    ]);
    setSelection({
      kind: 'temp_point',
      point: created.value,
      tempKind: 'map_click',
    });
    setDraftNameInput(created.value.name);
    setDraftCategoryInput('survey_point');
    setDraftDescInput(created.value.description);
    setRightPanelOpen(true);

    if (manualZoomOnAdd) {
      const okFocus = controllerRef.current?.focusWgs84Point(
        [created.value.wgs84.longitudeDeg, created.value.wgs84.latitudeDeg],
        14,
      );
      if (!okFocus) {
        setStatusMessage({
          kind: 'error',
          text: 'Điểm hợp lệ nhưng vĩ độ vượt giới hạn hiển thị Web Mercator (±85.0511°).',
        });
        return;
      }
    }

    setStatusMessage({
      kind: 'success',
      text: `Đã đưa điểm "${created.value.name}" lên bản đồ (tạm thời). Nhấn "Lưu điểm đo" ở bảng chi tiết để lưu vào máy.`,
    });
  };

  // Quick vector import (GeoJSON / KML) on Map screen
  const handleMapVectorFileSelect = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    const lowerName = file.name.toLowerCase();
    const isKml = lowerName.endsWith('.kml');
    const isGeoJson =
      lowerName.endsWith('.geojson') || lowerName.endsWith('.json');
    if (!isKml && !isGeoJson) {
      setStatusMessage({
        kind: 'error',
        text: 'Trên màn hình Bản đồ hỗ trợ nhập nhanh tệp .geojson/.json hoặc .kml. Để nhập CSV điểm đo, mở mục 7. Quản lý điểm đo.',
      });
      return;
    }
    const rawText = await file.text();
    const preview = isKml
      ? parseKmlPreview(rawText, {
          fileName: file.name,
          existingPoints: store.points,
          existingGeometries: store.geometries,
        })
      : parseGeoJsonPreview(rawText, {
          fileName: file.name,
          existingPoints: store.points,
          existingGeometries: store.geometries,
        });

    setImportPreview(preview);
    setConfirmImportOptions(false);

    if (preview.ok) {
      setTempPoints((prev) => [
        ...prev.filter((p) => p.tempKind !== 'import_preview'),
        ...preview.acceptedPoints.map((record) => ({
          record,
          tempKind: 'import_preview' as const,
        })),
      ]);
      setTempGeometries((prev) => [
        ...prev.filter((g) => g.sourceKind !== 'import_preview'),
        ...preview.acceptedGeometries.map((record) => ({
          record,
          sourceKind: 'import_preview' as const,
        })),
      ]);
      const allVertices: Wgs84LonLat[] = [
        ...preview.acceptedPoints.map(
          (p) => [p.wgs84.longitudeDeg, p.wgs84.latitudeDeg] as Wgs84LonLat,
        ),
        ...preview.acceptedGeometries.flatMap((g) => g.verticesWgs84),
      ];
      if (allVertices.length > 0) {
        controllerRef.current?.focusWgs84Vertices(allVertices);
      }
    }
  };

  const handleCommitMapImport = async () => {
    if (!importPreview || !importPreview.ok) {
      return;
    }
    const needsConfirm =
      importPreview.rejectedItems.length > 0 ||
      importPreview.hasIgnoredZCoordinates;
    if (needsConfirm && !confirmImportOptions) {
      setStatusMessage({
        kind: 'error',
        text: 'Vui lòng đánh dấu xác nhận các mục bị bỏ qua / bỏ qua cao độ Z trước khi lưu lô nhập.',
      });
      return;
    }
    const outcome = await store.importBatchAtomic(
      importPreview.acceptedPoints,
      importPreview.acceptedGeometries,
    );
    if (outcome.ok) {
      setTempPoints((prev) =>
        prev.filter((p) => p.tempKind !== 'import_preview'),
      );
      setTempGeometries((prev) =>
        prev.filter((g) => g.sourceKind !== 'import_preview'),
      );
      setStatusMessage({
        kind: 'success',
        text: `Đã lưu cục bộ ${importPreview.acceptedPoints.length} điểm và ${importPreview.acceptedGeometries.length} đối tượng đường/đa giác từ "${importPreview.fileName}".`,
      });
      setImportPreview(null);
    } else {
      setStatusMessage({ kind: 'error', text: outcome.messageVi });
    }
  };

  // Resolve active selected point or geometry
  const selectedSavedPoint =
    selection.kind === 'saved_point'
      ? (store.points.find((p) => p.id === selection.id) ?? null)
      : null;
  const selectedSavedGeometry =
    selection.kind === 'saved_geometry'
      ? (store.geometries.find((g) => g.id === selection.id) ?? null)
      : null;

  const activeInspectedPoint: SurveyPointRecord | null =
    selectedSavedPoint ??
    (selection.kind === 'temp_point' ? selection.point : null);
  const activeInspectedGeometry: SurveyGeometryRecord | null =
    selectedSavedGeometry ??
    (selection.kind === 'temp_geometry' ? selection.geometry : null);

  // Live measurement for currently inspected LineString or Polygon
  const activeMeasurement: GeometryMeasurementOutcome | null = useMemo(() => {
    if (!activeInspectedGeometry) {
      return null;
    }
    return measureSurveyGeometry({
      kind: activeInspectedGeometry.kind,
      verticesWgs84: activeInspectedGeometry.verticesWgs84,
      measurementMode,
      planarCrsCode:
        measurementMode === 'projected_planar' ? planarCrsCode : null,
    });
  }, [activeInspectedGeometry, measurementMode, planarCrsCode]);

  // Save temporary point / live position / temporary geometry into persistent IndexedDB store
  const handleSaveInspectedPoint = async () => {
    const cleanName = draftNameInput.trim();
    if (!cleanName) {
      setStatusMessage({
        kind: 'error',
        text: 'Vui lòng nhập tên điểm trước khi lưu.',
      });
      return;
    }

    let candidate: SurveyPointRecord | null = null;
    const nowIso = new Date().toISOString();

    if (selection.kind === 'current_position' && currentPosition) {
      const created = createSurveyPointRecord({
        id: generateStableRecordId('pt'),
        name: cleanName,
        category: draftCategoryInput,
        description:
          draftDescInput.trim() ||
          'Vị trí trình duyệt được người dùng chủ động lưu cục bộ.',
        original: {
          kind: 'geographic',
          crsCode: 'EPSG:4326',
          latitudeDeg: currentPosition.latitudeDeg,
          longitudeDeg: currentPosition.longitudeDeg,
          unit: 'degree',
        },
        heightMeters: currentPosition.altitudeMeters,
        heightType: currentPosition.heightType,
        verticalReference: currentPosition.verticalDatum,
        horizontalAccuracyMeters: currentPosition.horizontalAccuracyMeters,
        verticalAccuracyMeters: currentPosition.altitudeAccuracyMeters,
        observedAtIso: currentPosition.timestampIso,
        provenance: 'browser_geolocation',
        isSyntheticExample: false,
        provenanceNoteVi:
          'Người dùng chủ động lưu vị trí trình duyệt (không phải trạm GNSS chuyên dụng).',
        nowIso,
      });
      if (!created.ok) {
        setStatusMessage({ kind: 'error', text: created.messageVi });
        return;
      }
      candidate = created.value;
    } else if (selection.kind === 'temp_point') {
      candidate = {
        ...selection.point,
        id: generateStableRecordId('pt'),
        name: cleanName,
        category: draftCategoryInput,
        description: draftDescInput.trim(),
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      };
    }

    if (!candidate) {
      return;
    }

    const outcome = await store.savePoint(candidate);
    if (outcome.ok) {
      if (selection.kind === 'temp_point') {
        const oldId = selection.point.id;
        setTempPoints((prev) => prev.filter((t) => t.record.id !== oldId));
      }
      setSelection({ kind: 'saved_point', id: candidate.id });
      setStatusMessage({
        kind: 'success',
        text: `Đã lưu điểm "${candidate.name}" vào Quản lý điểm đo cục bộ.`,
      });
    } else {
      setStatusMessage({ kind: 'error', text: outcome.messageVi });
    }
  };

  const handleSaveInspectedGeometry = async () => {
    if (selection.kind !== 'temp_geometry') {
      return;
    }
    const cleanName = draftNameInput.trim();
    if (!cleanName) {
      setStatusMessage({
        kind: 'error',
        text: 'Vui lòng nhập tên đường/đa giác trước khi lưu.',
      });
      return;
    }
    const validation = measureSurveyGeometry({
      kind: selection.geometry.kind,
      verticesWgs84: selection.geometry.verticesWgs84,
      measurementMode,
      planarCrsCode:
        measurementMode === 'projected_planar' ? planarCrsCode : null,
    });
    if (!validation.ok) {
      setStatusMessage({
        kind: 'error',
        text: `Không thể lưu hình học không hợp lệ: ${validation.messageVi}`,
      });
      return;
    }
    const nowIso = new Date().toISOString();
    const toSave: SurveyGeometryRecord = {
      ...selection.geometry,
      id: generateStableRecordId('geom'),
      name: cleanName,
      description: draftDescInput.trim(),
      measurementMode,
      planarCrsCode:
        measurementMode === 'projected_planar' ? planarCrsCode : null,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
    const outcome = await store.saveGeometry(toSave);
    if (outcome.ok) {
      const oldId = selection.geometry.id;
      setEditingTempGeomId(null);
      setTempGeometries((prev) => prev.filter((g) => g.record.id !== oldId));
      setSelection({ kind: 'saved_geometry', id: toSave.id });
      setStatusMessage({
        kind: 'success',
        text: `Đã lưu ${toSave.kind === 'LineString' ? 'đường đo' : 'đa giác'} "${toSave.name}" vào cơ sở dữ liệu cục bộ.`,
      });
    } else {
      setStatusMessage({ kind: 'error', text: outcome.messageVi });
    }
  };

  const handleConfirmDeleteSaved = async (
    kind: 'point' | 'geometry',
    id: string,
    label: string,
  ) => {
    const outcome =
      kind === 'point'
        ? await store.deletePoint(id)
        : await store.deleteGeometry(id);
    setConfirmDeleteId(null);
    setEditingSavedPointId(null);
    setEditingSavedGeomId(null);
    if (outcome.ok) {
      setSelection({ kind: 'none' });
      setStatusMessage({
        kind: 'info',
        text: `Đã xóa "${label}" khỏi bộ lưu trữ cục bộ.`,
      });
    } else {
      setStatusMessage({ kind: 'error', text: outcome.messageVi });
    }
  };

  const openEditSavedPoint = (pt: SurveyPointRecord) => {
    setEditingSavedPointId(pt.id);
    setConfirmDeleteId(null);
    setEditPtName(pt.name);
    setEditPtCategory(pt.category);
    const crs = getCrsPreset(pt.original.crsCode)?.code ?? 'EPSG:4326';
    setEditPtCrs(crs);
    if (pt.original.kind === 'geographic') {
      setEditPtFirst(String(pt.original.latitudeDeg));
      setEditPtSecond(String(pt.original.longitudeDeg));
    } else {
      setEditPtFirst(String(pt.original.northingM));
      setEditPtSecond(String(pt.original.eastingM));
    }
    setEditPtDesc(pt.description);
    setEditPtError(null);
  };

  const handleSaveEditedPoint = async (
    existing: SurveyPointRecord,
    event: React.FormEvent,
  ) => {
    event.preventDefault();
    setEditPtError(null);
    const preset = getCrsPreset(editPtCrs)!;
    let original: OriginalCoordinateRecord;
    if (preset.kind === 'geographic') {
      const latRes = parseDecimalDegreeInput(editPtFirst, 'latitude');
      const lonRes = parseDecimalDegreeInput(editPtSecond, 'longitude');
      if (!latRes.ok) {
        setEditPtError(`Vĩ độ (φ): ${latRes.message}`);
        return;
      }
      if (!lonRes.ok) {
        setEditPtError(`Kinh độ (λ): ${lonRes.message}`);
        return;
      }
      original = {
        kind: 'geographic',
        crsCode: preset.code,
        latitudeDeg: latRes.value,
        longitudeDeg: lonRes.value,
        unit: 'degree',
      };
    } else {
      const xRes = parseSignedDecimalMeterInput(
        editPtFirst,
        'X (Northing / Bắc)',
      );
      const yRes = parseSignedDecimalMeterInput(
        editPtSecond,
        'Y (Easting / Đông)',
      );
      if (!xRes.ok) {
        setEditPtError(xRes.message);
        return;
      }
      if (!yRes.ok) {
        setEditPtError(yRes.message);
        return;
      }
      original = {
        kind: 'projected',
        crsCode: preset.code,
        northingM: xRes.value,
        eastingM: yRes.value,
        unit: 'meter',
        surveyingXYConvention: 'vietnam_x_north_y_east',
      };
    }

    const updated = updateSurveyPointRecord(existing, {
      name: editPtName,
      category: editPtCategory,
      description: editPtDesc,
      tags: existing.tags,
      original,
      heightMeters: existing.heightMeters,
      heightType: existing.heightType,
      verticalReference: existing.verticalReference,
    });
    if (!updated.ok) {
      setEditPtError(updated.messageVi);
      return;
    }
    const outcome = await store.savePoint(updated.value);
    if (!outcome.ok) {
      setEditPtError(outcome.messageVi);
      return;
    }
    setEditingSavedPointId(null);
    setStatusMessage({
      kind: 'success',
      text: `Đã cập nhật điểm đo "${updated.value.name}" trong bộ lưu trữ cục bộ.`,
    });
  };

  const openEditTempGeometry = (geom: SurveyGeometryRecord) => {
    setEditingTempGeomId(geom.id);
    setEditingSavedGeomId(null);
    setConfirmDeleteId(null);
    setEditGeomName(draftNameInput.trim() || geom.name);
    setEditGeomDesc(draftDescInput || geom.description);
    setEditGeomMode(measurementMode);
    setEditGeomPlanarCrs(planarCrsCode);
    setEditGeomVerticesText(formatWgs84VertexLines(geom.verticesWgs84));
    setEditGeomError(null);
  };

  const handleSaveEditedTempGeometry = (
    existing: SurveyGeometryRecord,
    sourceKind: TemporaryDisplayGeometry['sourceKind'],
    event: React.FormEvent,
  ) => {
    event.preventDefault();
    setEditGeomError(null);
    const parsedVerts = parseWgs84VertexLines(editGeomVerticesText);
    if (!parsedVerts.ok) {
      setEditGeomError(parsedVerts.messageVi);
      return;
    }
    const updated = updateSurveyGeometryRecord(existing, {
      name: editGeomName,
      description: editGeomDesc,
      tags: existing.tags,
      verticesWgs84: parsedVerts.verticesWgs84,
      measurementMode: editGeomMode,
      planarCrsCode:
        editGeomMode === 'projected_planar' ? editGeomPlanarCrs : null,
    });
    if (!updated.ok) {
      setEditGeomError(
        `Không thể cập nhật hình học tạm (giữ nguyên đỉnh cũ): ${updated.messageVi}`,
      );
      return;
    }
    setTempGeometries((prev) =>
      prev.map((item) =>
        item.record.id === existing.id
          ? { ...item, record: updated.value }
          : item,
      ),
    );
    setSelection({
      kind: 'temp_geometry',
      geometry: updated.value,
      sourceKind,
    });
    setDraftNameInput(updated.value.name);
    setDraftDescInput(updated.value.description);
    setMeasurementMode(updated.value.measurementMode);
    if (updated.value.planarCrsCode) {
      setPlanarCrsCode(updated.value.planarCrsCode as RegisteredCrsCode);
    }
    setEditingTempGeomId(null);
    setStatusMessage({
      kind: 'success',
      text: `Đã cập nhật ${updated.value.kind === 'LineString' ? 'đường đo tạm' : 'đa giác tạm'} "${updated.value.name}" và tính lại thông số đo.`,
    });
  };

  const handleDiscardTempGeometry = (id: string, label: string) => {
    setTempGeometries((prev) => prev.filter((g) => g.record.id !== id));
    setEditingTempGeomId(null);
    setSelection({ kind: 'none' });
    setStatusMessage({
      kind: 'info',
      text: `Đã hủy đối tượng tạm "${label}".`,
    });
  };

  const openEditSavedGeometry = (geom: SurveyGeometryRecord) => {
    setEditingSavedGeomId(geom.id);
    setConfirmDeleteId(null);
    setEditGeomName(geom.name);
    setEditGeomDesc(geom.description);
    setEditGeomMode(geom.measurementMode);
    setEditGeomPlanarCrs(
      (geom.planarCrsCode as RegisteredCrsCode | null) ?? 'EPSG:5897',
    );
    setEditGeomVerticesText(formatWgs84VertexLines(geom.verticesWgs84));
    setEditGeomError(null);
  };

  const handleSaveEditedGeometry = async (
    existing: SurveyGeometryRecord,
    event: React.FormEvent,
  ) => {
    event.preventDefault();
    setEditGeomError(null);
    const parsedVerts = parseWgs84VertexLines(editGeomVerticesText);
    if (!parsedVerts.ok) {
      setEditGeomError(parsedVerts.messageVi);
      return;
    }
    const updated = updateSurveyGeometryRecord(existing, {
      name: editGeomName,
      description: editGeomDesc,
      tags: existing.tags,
      verticesWgs84: parsedVerts.verticesWgs84,
      measurementMode: editGeomMode,
      planarCrsCode:
        editGeomMode === 'projected_planar' ? editGeomPlanarCrs : null,
    });
    if (!updated.ok) {
      setEditGeomError(
        `Không thể lưu sửa đổi (hình học cũ vẫn được giữ nguyên): ${updated.messageVi}`,
      );
      return;
    }
    const outcome = await store.saveGeometry(updated.value);
    if (!outcome.ok) {
      setEditGeomError(outcome.messageVi);
      return;
    }
    setEditingSavedGeomId(null);
    setMeasurementMode(updated.value.measurementMode);
    if (updated.value.planarCrsCode) {
      setPlanarCrsCode(updated.value.planarCrsCode as RegisteredCrsCode);
    }
    setStatusMessage({
      kind: 'success',
      text: `Đã cập nhật ${updated.value.kind === 'LineString' ? 'đường đo' : 'đa giác'} "${updated.value.name}" và tính lại kết quả đo.`,
    });
  };

  const handleZoomToSelection = () => {
    if (activeInspectedPoint) {
      controllerRef.current?.focusWgs84Point(
        [
          activeInspectedPoint.wgs84.longitudeDeg,
          activeInspectedPoint.wgs84.latitudeDeg,
        ],
        15,
      );
      return;
    }
    if (activeInspectedGeometry) {
      controllerRef.current?.focusWgs84Vertices(
        activeInspectedGeometry.verticesWgs84,
      );
      return;
    }
    if (selection.kind === 'current_position' && currentPosition) {
      controllerRef.current?.focusWgs84Point(
        [currentPosition.longitudeDeg, currentPosition.latitudeDeg],
        15,
      );
      return;
    }
    if (selection.kind === 'map_sheet') {
      controllerRef.current?.focusWgs84Vertices(
        selection.sheet.transformedRingWgs84,
      );
    }
  };

  const handleInspectF48Sheet = () => {
    const f48 = mapSheetById.get('F-48');
    if (!f48) return;
    setLayers((prev) => ({ ...prev, mapSheets: true }));
    setConfirmDeleteId(null);
    setEditingSavedPointId(null);
    setEditingSavedGeomId(null);
    setEditingTempGeomId(null);
    setSelection({ kind: 'map_sheet', sheet: f48, clickInfo: null });
    setRightPanelOpen(true);
    controllerRef.current?.focusWgs84Vertices(f48.transformedRingWgs84);
  };

  const handleCopyPointCoords = async (pt: SurveyPointRecord) => {
    const lines = [
      `Điểm: ${pt.name}`,
      `WGS 84 (EPSG:4326): φ = ${pt.wgs84.latitudeDeg}, λ = ${pt.wgs84.longitudeDeg}`,
      pt.original.kind === 'geographic'
        ? `Gốc (${pt.original.crsCode}): φ = ${pt.original.latitudeDeg}, λ = ${pt.original.longitudeDeg}`
        : `Gốc (${pt.original.crsCode}): X(Bắc) = ${pt.original.northingM} m, Y(Đông) = ${pt.original.eastingM} m`,
    ];
    const copied = await copyTextToClipboard(lines.join('\n'));
    setStatusMessage({
      kind: copied.ok ? 'success' : 'error',
      text: copied.ok
        ? 'Đã sao chép tọa độ điểm vào bộ nhớ tạm.'
        : copied.reason,
    });
  };

  const toggleLayer = (key: keyof MapLayerVisibility) => {
    if (key === 'osmBasemap') {
      if (layers.osmBasemap) {
        setLayers((prev) => ({ ...prev, osmBasemap: false }));
        setOsmConsentPending(false);
        setTileErrorNotice(null);
      } else {
        setOsmConsentPending(true);
      }
      return;
    }
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <section className="feature-page map-page" aria-labelledby="heading-map">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="map" size={24} />
          </span>
          <div>
            <h1 id="heading-map" className="page-title">
              {messages.features.map.title}
            </h1>
            <p className="page-subtitle">
              Bản đồ Web GIS cục bộ (OpenLayers) — hiển thị trên EPSG:3857, tính
              toán trên WGS 84 / VN-2000 chuẩn Phase 02 &amp; 03.
            </p>
          </div>
        </div>
        <div className="header-actions-row">
          {onNavigateToPoints ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={onNavigateToPoints}
            >
              7. Quản lý điểm đo ({store.points.length})
            </button>
          ) : null}
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onBackHome}
          >
            ← {messages.nav.backToHome}
          </button>
        </div>
      </div>

      {/* Storage backend warning when falling back to memory */}
      {store.backendKind === 'memory_fallback' ? (
        <div className="alert alert--warning" role="alert">
          <strong>Chế độ lưu tạm trong bộ nhớ phiên:</strong>{' '}
          {store.storageWarningsVi[0] ??
            'IndexedDB không khả dụng — dữ liệu sẽ mất khi tải lại trang.'}
        </div>
      ) : null}

      {/* Top mode & action toolbar */}
      <div className="map-toolbar" role="toolbar" aria-label="Công cụ bản đồ">
        <div className="map-toolbar__group" role="group" aria-label="Chế độ tương tác">
          <button
            type="button"
            className={
              mode === 'pan_select'
                ? 'btn btn--primary btn--sm'
                : 'btn btn--secondary btn--sm'
            }
            aria-pressed={mode === 'pan_select'}
            onClick={() => setMode('pan_select')}
          >
            Di chuyển / Chọn
          </button>
          <button
            type="button"
            className={
              mode === 'draw_point'
                ? 'btn btn--primary btn--sm'
                : 'btn btn--secondary btn--sm'
            }
            aria-pressed={mode === 'draw_point'}
            onClick={() => setMode('draw_point')}
          >
            Chấm điểm
          </button>
          <button
            type="button"
            className={
              mode === 'draw_line'
                ? 'btn btn--primary btn--sm'
                : 'btn btn--secondary btn--sm'
            }
            aria-pressed={mode === 'draw_line'}
            onClick={() => setMode('draw_line')}
          >
            Vẽ đường
          </button>
          <button
            type="button"
            className={
              mode === 'draw_polygon'
                ? 'btn btn--primary btn--sm'
                : 'btn btn--secondary btn--sm'
            }
            aria-pressed={mode === 'draw_polygon'}
            onClick={() => setMode('draw_polygon')}
          >
            Vẽ đa giác
          </button>
        </div>

        {mode === 'draw_line' || mode === 'draw_polygon' ? (
          <div className="map-toolbar__group map-toolbar__sketch" role="status">
            <span className="pill pill--teal">
              Đang vẽ {mode === 'draw_line' ? 'đường' : 'đa giác'} ({sketchVertexCount} đỉnh)
            </span>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              disabled={
                mode === 'draw_line'
                  ? sketchVertexCount < 2
                  : sketchVertexCount < 3
              }
              onClick={() => controllerRef.current?.finishCurrentSketch()}
            >
              Hoàn tất
            </button>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={sketchVertexCount < 1}
              onClick={() => controllerRef.current?.undoLastSketchVertex()}
            >
              Hoàn tác đỉnh
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                controllerRef.current?.cancelCurrentSketch();
                setMode('pan_select');
              }}
            >
              Hủy (Esc)
            </button>
          </div>
        ) : null}

        <div className="map-toolbar__group">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={handleLoadSyntheticDemo}
          >
            Nạp dữ liệu thực hành mẫu
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={handleInspectF48Sheet}
          >
            Mảnh F-48 Hà Nội
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={posLoading}
            onClick={() => void handleRequestBrowserLocation()}
          >
            {posLoading ? 'Đang lấy vị trí...' : 'Lấy vị trí hiện tại'}
          </button>
          {tempPoints.length > 0 || tempGeometries.length > 0 ? (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleClearTempPreview}
            >
              Xóa lớp tạm
            </button>
          ) : null}
        </div>

        <div className="map-toolbar__group map-toolbar__toggles">
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-expanded={leftPanelOpen}
            onClick={() => setLeftPanelOpen((open) => !open)}
          >
            {leftPanelOpen ? 'Ẩn bảng lớp' : 'Hiện bảng lớp'}
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            aria-expanded={rightPanelOpen}
            onClick={() => setRightPanelOpen((open) => !open)}
          >
            {rightPanelOpen ? 'Ẩn chi tiết' : 'Hiện chi tiết'}
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            aria-pressed={mapExpanded}
            onClick={handleToggleMapExpanded}
          >
            {mapExpanded ? 'Thu gọn bản đồ' : 'Mở rộng bản đồ'}
          </button>
        </div>
      </div>

      {/* Explicit Demo Preview Bar */}
      {demoPreviewLoaded ? (
        <div className="map-demo-banner" role="status">
          <div>
            <strong>Chế độ xem thử dữ liệu thực hành mẫu (tổng hợp):</strong> 4
            điểm, tuyến A–B và đa giác chuẩn PROJ 9.5.1 đang hiển thị tạm thời.
          </div>
          <div className="map-demo-banner__actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void handleSaveDemoBundle()}
            >
              Lưu bộ mẫu vào máy
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={handleClearTempPreview}
            >
              Đóng xem thử
            </button>
          </div>
        </div>
      ) : null}

      {/* Status / error / tile / bounds banners */}
      {statusMessage ? (
        <div
          className={
            statusMessage.kind === 'error'
              ? 'alert alert--error'
              : statusMessage.kind === 'success'
                ? 'alert alert--success'
                : 'alert alert--info'
          }
          role={statusMessage.kind === 'error' ? 'alert' : 'status'}
        >
          <span>{statusMessage.text}</span>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => setStatusMessage(null)}
          >
            Đóng
          </button>
        </div>
      ) : null}

      {posErrorVi ? (
        <div className="alert alert--warning" role="alert">
          <strong>Định vị trình duyệt không khả dụng:</strong> {posErrorVi} Bạn
          vẫn có thể nhập tọa độ thủ công hoặc chấm điểm trên bản đồ.
        </div>
      ) : null}

      {tileErrorNotice ? (
        <div className="alert alert--warning" role="status">
          {tileErrorNotice}
        </div>
      ) : null}

      {outOfBoundsNotice.length > 0 ? (
        <div className="alert alert--warning" role="status">
          <strong>Giới hạn hiển thị Web Mercator (±85.0511°):</strong> Không thể
          vẽ trực tiếp lên nền EPSG:3857 đối với:{' '}
          {outOfBoundsNotice.join(', ')}. Tọa độ gốc vẫn được bảo toàn nguyên vẹn.
        </div>
      ) : null}

      {/* Main 3-column workbench */}
      <div
        className={`map-workbench${leftPanelOpen ? '' : ' map-workbench--no-left'}${rightPanelOpen ? '' : ' map-workbench--no-right'}`}
      >
        {/* LEFT PANEL: Layers, Manual Point, Measurement CRS, Quick Vector Import */}
        {leftPanelOpen ? (
          <aside className="map-side-panel" aria-label="Bảng điều khiển lớp và công cụ">
            <section className="panel panel--compact">
              <h2 className="panel__title">Lớp bản đồ &amp; Chú giải</h2>
              <p className="field-hint">
                Mặc định <strong>Không nền — chỉ dữ liệu cục bộ</strong> (0 kết
                nối mạng ngoài khi mở trang).
              </p>

              <ul className="layer-list">
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-osm"
                      name="layerOsm"
                      type="checkbox"
                      checked={layers.osmBasemap}
                      onChange={() => toggleLayer('osmBasemap')}
                    />
                    <span className="legend-swatch legend-swatch--osm" />
                    <span>OpenStreetMap (trực tuyến — tùy chọn)</span>
                  </label>
                </li>
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-graticule"
                      name="layerGraticule"
                      type="checkbox"
                      checked={layers.graticule}
                      onChange={() => toggleLayer('graticule')}
                    />
                    <span className="legend-swatch legend-swatch--graticule" />
                    <span>Lưới kinh vĩ tuyến WGS 84 (minh họa)</span>
                  </label>
                </li>
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-sheets"
                      name="layerSheets"
                      type="checkbox"
                      checked={layers.mapSheets}
                      onChange={() => toggleLayer('mapSheets')}
                    />
                    <span className="legend-swatch legend-swatch--sheet" />
                    <span>Lưới mảnh VN-2000 1:1.000.000 (B–F × 47–50)</span>
                  </label>
                </li>
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-curpos"
                      name="layerCurPos"
                      type="checkbox"
                      checked={layers.currentPosition}
                      onChange={() => toggleLayer('currentPosition')}
                    />
                    <span className="legend-swatch legend-swatch--pos" />
                    <span>Vị trí trình duyệt tạm &amp; vòng sai số</span>
                  </label>
                </li>
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-saved-pts"
                      name="layerSavedPts"
                      type="checkbox"
                      checked={layers.savedPoints}
                      onChange={() => toggleLayer('savedPoints')}
                    />
                    <span className="legend-swatch legend-swatch--saved-pt" />
                    <span>Điểm đo đã lưu ({store.points.length})</span>
                  </label>
                </li>
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-geoms"
                      name="layerGeoms"
                      type="checkbox"
                      checked={layers.geometries}
                      onChange={() => toggleLayer('geometries')}
                    />
                    <span className="legend-swatch legend-swatch--geom" />
                    <span>Đường &amp; Đa giác đã lưu ({store.geometries.length})</span>
                  </label>
                </li>
                <li className="layer-item">
                  <label className="layer-toggle">
                    <input
                      id="layer-temp"
                      name="layerTemp"
                      type="checkbox"
                      checked={layers.tempAndImported}
                      onChange={() => toggleLayer('tempAndImported')}
                    />
                    <span className="legend-swatch legend-swatch--temp" />
                    <span>
                      Tạm thời / Mẫu / Nhập khẩu (
                      {tempPoints.length + tempGeometries.length})
                    </span>
                  </label>
                </li>
              </ul>

              {osmConsentPending ? (
                <div className="osm-consent-box" role="region" aria-label="Xác nhận bật bản đồ nền trực tuyến">
                  <p>
                    <strong>Lưu ý quyền riêng tư OpenStreetMap:</strong> Khi bật
                    nền trực tuyến, trình duyệt sẽ gửi yêu cầu tải mảnh bản đồ tới{' '}
                    <code>tile.openstreetmap.org</code> (tiết lộ vùng bản đồ đang
                    xem và thông tin mạng cho máy chủ OSM). Dữ liệu điểm đo cục bộ
                    của bạn <strong>không</strong> bị tải lên.
                  </p>
                  <div className="osm-consent-box__actions">
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => {
                        setLayers((prev) => ({ ...prev, osmBasemap: true }));
                        setOsmConsentPending(false);
                      }}
                    >
                      Tôi hiểu — Bật OSM
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => setOsmConsentPending(false)}
                    >
                      Giữ chế độ không nền
                    </button>
                  </div>
                </div>
              ) : null}
            </section>

            {/* Measurement method selection */}
            <section className="panel panel--compact">
              <h2 className="panel__title">Phương pháp đo đường &amp; đa giác</h2>
              <div className="form-field">
                <label htmlFor="map-measure-mode" className="form-label">
                  Chế độ tính toán (không đo trên EPSG:3857)
                </label>
                <select
                  id="map-measure-mode"
                  name="measurementMode"
                  className="form-input"
                  value={measurementMode}
                  onChange={(e) =>
                    setMeasurementMode(
                      e.target.value as SurveyGeometryMeasurementMode,
                    )
                  }
                >
                  <option value="wgs84_geodesic">
                    Ellipsoid WGS 84 (GeographicLib — mặc định)
                  </option>
                  <option value="projected_planar">
                    Lưới chiếu phẳng 2D (chọn CRS Phase 02)
                  </option>
                </select>
              </div>
              {measurementMode === 'projected_planar' ? (
                <div className="form-field">
                  <label htmlFor="map-measure-crs" className="form-label">
                    Hệ tọa độ phẳng đo lưới chiếu
                  </label>
                  <select
                    id="map-measure-crs"
                    name="planarCrsCode"
                    className="form-input"
                    value={planarCrsCode}
                    onChange={(e) =>
                      setPlanarCrsCode(e.target.value as RegisteredCrsCode)
                    }
                  >
                    {SUPPORTED_PLANAR_MEASUREMENT_CRS.map((code) => {
                      const preset = getCrsPreset(code);
                      return (
                        <option key={code} value={code}>
                          {code} — {preset?.name ?? code}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}
            </section>

            {/* Manual point entry */}
            <section className="panel panel--compact">
              <h2 className="panel__title">Đưa điểm thủ công lên bản đồ</h2>
              <form className="compact-form" onSubmit={handleManualAddPoint}>
                <div className="form-field">
                  <label htmlFor="map-manual-crs" className="form-label">
                    Hệ quy chiếu đầu vào
                  </label>
                  <select
                    id="map-manual-crs"
                    name="manualCrsCode"
                    className="form-input"
                    value={manualCrsCode}
                    onChange={(e) => {
                      setManualCrsCode(e.target.value as RegisteredCrsCode);
                      setManualError(null);
                    }}
                  >
                    {SUPPORTED_CRS_LIST.map((preset) => (
                      <option key={preset.code} value={preset.code}>
                        {preset.code} — {preset.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-field">
                  <label htmlFor="map-manual-name" className="form-label">
                    Tên điểm (tùy chọn)
                  </label>
                  <input
                    id="map-manual-name"
                    name="manualName"
                    type="text"
                    className="form-input"
                    placeholder="VD: Mốc thử nghiệm 01"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="map-manual-first" className="form-label">
                    {manualCrsPreset.kind === 'geographic'
                      ? 'Vĩ độ φ (độ thập phân, -90..90)'
                      : 'X — Northing / Bắc (m)'}
                  </label>
                  <input
                    id="map-manual-first"
                    name="manualFirst"
                    type="text"
                    inputMode="decimal"
                    className="form-input"
                    placeholder={
                      manualCrsPreset.kind === 'geographic'
                        ? '21.0285'
                        : '2326345.312'
                    }
                    value={manualFirst}
                    onChange={(e) => setManualFirst(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="map-manual-second" className="form-label">
                    {manualCrsPreset.kind === 'geographic'
                      ? 'Kinh độ λ (độ thập phân, -180..180)'
                      : 'Y — Easting / Đông (m)'}
                  </label>
                  <input
                    id="map-manual-second"
                    name="manualSecond"
                    type="text"
                    inputMode="decimal"
                    className="form-input"
                    placeholder={
                      manualCrsPreset.kind === 'geographic'
                        ? '105.8542'
                        : '588591.944'
                    }
                    value={manualSecond}
                    onChange={(e) => setManualSecond(e.target.value)}
                  />
                </div>
                <label className="checkbox-inline">
                  <input
                    id="map-manual-zoom"
                    name="manualZoomOnAdd"
                    type="checkbox"
                    checked={manualZoomOnAdd}
                    onChange={(e) => setManualZoomOnAdd(e.target.checked)}
                  />
                  <span>Tự động thu phóng tới điểm</span>
                </label>
                {manualError ? (
                  <p className="field-error" role="alert">
                    {manualError}
                  </p>
                ) : null}
                <button type="submit" className="btn btn--primary btn--sm">
                  Thêm điểm tạm lên bản đồ
                </button>
              </form>
            </section>

            {/* Quick local GeoJSON / KML import */}
            <section className="panel panel--compact">
              <h2 className="panel__title">Nhập nhanh GeoJSON / KML</h2>
              <p className="field-hint">
                Đọc cục bộ trong trình duyệt (≤ 5 MB, ≤ 2 000 đối tượng). Không
                tải tệp lên mạng.
              </p>
              <label className="btn btn--secondary btn--sm file-picker-btn">
                Chọn tệp .geojson / .kml
                <input
                  id="map-vector-import-file"
                  name="mapVectorImportFile"
                  type="file"
                  accept=".geojson,.json,.kml"
                  className="sr-only"
                  onChange={(e) => void handleMapVectorFileSelect(e)}
                />
              </label>

              {importPreview ? (
                <div className="import-preview-card" role="region" aria-label="Xem trước tệp nhập">
                  <p>
                    <strong>{importPreview.fileName}</strong> (
                    {importPreview.format.toUpperCase()} ·{' '}
                    {(importPreview.fileSizeBytes / 1024).toFixed(1)} KB)
                  </p>
                  <p>CRS: {importPreview.proposedCrsSummaryVi}</p>
                  <p>
                    Hợp lệ: <strong>{importPreview.acceptedPoints.length}</strong>{' '}
                    điểm,{' '}
                    <strong>{importPreview.acceptedGeometries.length}</strong>{' '}
                    đường/đa giác · Từ chối:{' '}
                    <strong>{importPreview.rejectedItems.length}</strong>
                  </p>
                  {importPreview.fatalErrorVi ? (
                    <p className="field-error" role="alert">
                      {importPreview.fatalErrorVi}
                    </p>
                  ) : null}
                  {importPreview.warningsVi.map((w) => (
                    <p key={w} className="field-hint">
                      ⚠ {w}
                    </p>
                  ))}
                  {importPreview.duplicateWarningsVi.slice(0, 3).map((w) => (
                    <p key={w} className="field-hint">
                      ℹ {w}
                    </p>
                  ))}
                  {importPreview.rejectedItems.length > 0 ? (
                    <ul className="compact-list">
                      {importPreview.rejectedItems.slice(0, 4).map((item) => (
                        <li key={`${item.indexLabel}-${item.reasonVi}`}>
                          {item.indexLabel}: {item.reasonVi}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                  {importPreview.ok &&
                  (importPreview.rejectedItems.length > 0 ||
                    importPreview.hasIgnoredZCoordinates) ? (
                    <label className="checkbox-inline">
                      <input
                        id="map-confirm-import"
                        name="confirmImportOptions"
                        type="checkbox"
                        checked={confirmImportOptions}
                        onChange={(e) =>
                          setConfirmImportOptions(e.target.checked)
                        }
                      />
                      <span>
                        Xác nhận bỏ qua mục lỗi / cao độ Z chưa kiểm chứng và lưu
                        các đối tượng hợp lệ
                      </span>
                    </label>
                  ) : null}
                  <div className="inline-actions">
                    {importPreview.ok ? (
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => void handleCommitMapImport()}
                      >
                        Lưu vào máy
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => {
                        setImportPreview(null);
                        setTempPoints((prev) =>
                          prev.filter((p) => p.tempKind !== 'import_preview'),
                        );
                        setTempGeometries((prev) =>
                          prev.filter((g) => g.sourceKind !== 'import_preview'),
                        );
                      }}
                    >
                      Hủy nhập
                    </button>
                  </div>
                </div>
              ) : null}
            </section>
          </aside>
        ) : null}

        {/* CENTER DOMINANT MAP CANVAS */}
        <div
          ref={mapStageRef}
          className={
            mapExpanded ? 'map-stage map-stage--expanded' : 'map-stage'
          }
        >
          {mapInitError ? (
            <div className="alert alert--error" role="alert">
              {mapInitError}
            </div>
          ) : null}

          <div className="map-canvas-shell">
            <div className="map-canvas-viewport">
              <div
                ref={mapHostRef}
                className="map-canvas"
                aria-label="Khung bản đồ Web GIS OpenLayers"
              />

              {/* Top-left floating map controls */}
              <div className="map-overlay-controls" role="group" aria-label="Điều khiển thu phóng">
                <button
                  type="button"
                  className="map-ctrl-btn"
                  aria-label="Phóng to"
                  title="Phóng to"
                  onClick={() => controllerRef.current?.zoomIn()}
                >
                  +
                </button>
                <button
                  type="button"
                  className="map-ctrl-btn"
                  aria-label="Thu nhỏ"
                  title="Thu nhỏ"
                  onClick={() => controllerRef.current?.zoomOut()}
                >
                  −
                </button>
                <button
                  type="button"
                  className="map-ctrl-btn map-ctrl-btn--text"
                  title="Về vùng mẫu giáo dục Hà Nội"
                  onClick={() => controllerRef.current?.resetToHanoiDemoView()}
                >
                  Hà Nội (mẫu)
                </button>
                <button
                  type="button"
                  className="map-ctrl-btn map-ctrl-btn--text"
                  title="Thu phóng vừa dữ liệu đang hiện"
                  onClick={() => controllerRef.current?.fitToVisibleData()}
                >
                  Vừa dữ liệu
                </button>
                {selection.kind !== 'none' ? (
                  <button
                    type="button"
                    className="map-ctrl-btn map-ctrl-btn--text"
                    title="Thu phóng tới đối tượng đang chọn"
                    onClick={handleZoomToSelection}
                  >
                    Tới mục chọn
                  </button>
                ) : null}
                <button
                  type="button"
                  className="map-ctrl-btn map-ctrl-btn--text"
                  aria-pressed={mapExpanded}
                  title={
                    mapExpanded
                      ? 'Thu gọn bản đồ về giao diện làm việc (Esc)'
                      : 'Mở rộng bản đồ toàn màn hình'
                  }
                  onClick={handleToggleMapExpanded}
                >
                  {mapExpanded ? 'Thu gọn bản đồ' : 'Toàn khung'}
                </button>
              </div>

              {/* Top-right compact North arrow */}
              <div className="map-overlay-north" aria-label="Hướng Bắc lên trên">
                <span className="north-badge">↑ B</span>
              </div>
            </div>

            {/* Dedicated bottom status bar outside canvas viewport — never overlaps ScaleLine */}
            <div className="map-overlay-statusbar">
              <span className="map-coord-readout">
                WGS 84 (hiển thị EPSG:3857):{' '}
                {cursorWgs84 ? formatWgs84Readout(cursorWgs84) : 'Di chuột trên bản đồ'}
              </span>
              {layers.osmBasemap ? (
                <span className="map-osm-attribution">
                  Nền OSM · Khung mẫu Hà Nội ·{' '}
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    © OpenStreetMap contributors
                  </a>
                </span>
              ) : (
                <span className="map-osm-attribution">
                  Không nền (cục bộ) · Khung mẫu Hà Nội · Thước tỷ lệ mang tính tham khảo
                </span>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLLAPSIBLE INSPECTOR PANEL */}
        {rightPanelOpen ? (
          <aside className="map-inspector-panel" aria-label="Thông tin đối tượng và đo đạc">
            <section className="panel panel--compact">
              <h2 className="panel__title">Thông tin &amp; Kết quả đo</h2>

              {selection.kind === 'none' ? (
                <div className="empty-state">
                  <p>
                    Chưa chọn đối tượng nào. Bạn có thể nhấp vào điểm, đường, đa
                    giác, ô mảnh bản đồ VN-2000 trên bản đồ, hoặc nhấn{' '}
                    <strong>Nạp dữ liệu thực hành mẫu</strong> để bắt đầu.
                  </p>
                  <p className="field-hint">
                    Lưu ý khoa học: bản đồ dùng EPSG:3857 chỉ để vẽ; mọi khoảng
                    cách và diện tích đều tính trên ellipsoid WGS 84 hoặc lưới
                    chiếu Phase 02.
                  </p>
                </div>
              ) : null}

              {/* POINT INSPECTOR (Saved or Temporary) */}
              {activeInspectedPoint ? (
                <div className="inspector-body">
                  <div className="inspector-badges">
                    <span
                      className={
                        selection.kind === 'saved_point'
                          ? 'pill pill--teal'
                          : 'pill pill--outline'
                      }
                    >
                      {selection.kind === 'saved_point'
                        ? 'Đã lưu cục bộ'
                        : 'Tạm thời (chưa lưu)'}
                    </span>
                    {activeInspectedPoint.isSyntheticExample ? (
                      <span className="pill pill--outline">Dữ liệu mẫu tổng hợp</span>
                    ) : null}
                  </div>

                  <h3 className="inspector-heading">
                    {activeInspectedPoint.name}
                  </h3>
                  <dl className="kv-list">
                    <dt>Nguồn gốc</dt>
                    <dd>
                      {
                        SURVEY_POINT_PROVENANCE_LABELS_VI[
                          activeInspectedPoint.provenance
                        ]
                      }
                    </dd>
                    <dt>Phân loại</dt>
                    <dd>
                      {
                        SURVEY_POINT_CATEGORY_LABELS_VI[
                          activeInspectedPoint.category
                        ]
                      }
                    </dd>
                    <dt>Hệ tọa độ gốc</dt>
                    <dd>{activeInspectedPoint.original.crsCode}</dd>
                    <dt>Tọa độ gốc</dt>
                    <dd>
                      {activeInspectedPoint.original.kind === 'geographic'
                        ? `φ = ${formatDecimalDegrees(activeInspectedPoint.original.latitudeDeg, 7)}°, λ = ${formatDecimalDegrees(activeInspectedPoint.original.longitudeDeg, 7)}°`
                        : `X (Bắc) = ${activeInspectedPoint.original.northingM.toFixed(3)} m · Y (Đông) = ${activeInspectedPoint.original.eastingM.toFixed(3)} m`}
                    </dd>
                    <dt>Vị trí bản đồ WGS 84</dt>
                    <dd>
                      φ ={' '}
                      {formatDecimalDegrees(
                        activeInspectedPoint.wgs84.latitudeDeg,
                        7,
                      )}
                      °, λ ={' '}
                      {formatDecimalDegrees(
                        activeInspectedPoint.wgs84.longitudeDeg,
                        7,
                      )}
                      °
                      <div className="field-hint">
                        {formatDmsPair(
                          activeInspectedPoint.wgs84.latitudeDeg,
                          activeInspectedPoint.wgs84.longitudeDeg,
                        )}
                      </div>
                    </dd>
                    {activeInspectedPoint.wgs84.operationCode ? (
                      <>
                        <dt>Phép biến đổi datum</dt>
                        <dd>
                          {activeInspectedPoint.wgs84.operationCode} (học thuật,
                          độ chính xác công bố 1 m)
                        </dd>
                      </>
                    ) : null}
                    {activeInspectedPoint.heightMeters !== null ? (
                      <>
                        <dt>Độ cao</dt>
                        <dd>
                          {activeInspectedPoint.heightMeters.toFixed(3)} m (
                          {activeInspectedPoint.heightType}
                          {activeInspectedPoint.verticalReference
                            ? ` · ${activeInspectedPoint.verticalReference}`
                            : ''}
                          )
                        </dd>
                      </>
                    ) : null}
                    {activeInspectedPoint.horizontalAccuracyMeters !== null ? (
                      <>
                        <dt>Sai số ngang báo cáo</dt>
                        <dd>
                          ±
                          {formatMetricMeters(
                            activeInspectedPoint.horizontalAccuracyMeters,
                          )}
                        </dd>
                      </>
                    ) : null}
                    {activeInspectedPoint.observedAtIso ? (
                      <>
                        <dt>Thời điểm ghi nhận</dt>
                        <dd>{activeInspectedPoint.observedAtIso}</dd>
                      </>
                    ) : null}
                    {activeInspectedPoint.description ? (
                      <>
                        <dt>Mô tả</dt>
                        <dd>{activeInspectedPoint.description}</dd>
                      </>
                    ) : null}
                  </dl>

                  {activeInspectedPoint.wgs84.warningsVi.length > 0 ? (
                    <div className="alert alert--warning" role="note">
                      {activeInspectedPoint.wgs84.warningsVi.map((w) => (
                        <div key={w}>⚠ {w}</div>
                      ))}
                    </div>
                  ) : null}

                  <div className="inline-actions">
                    <button
                      type="button"
                      className="btn btn--secondary btn--sm"
                      onClick={() => void handleCopyPointCoords(activeInspectedPoint)}
                    >
                      Sao chép tọa độ
                    </button>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={handleZoomToSelection}
                    >
                      Thu phóng
                    </button>
                    {selection.kind === 'saved_point' && selectedSavedPoint ? (
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() => openEditSavedPoint(selectedSavedPoint)}
                      >
                        Sửa điểm
                      </button>
                    ) : null}
                  </div>

                  {selection.kind === 'saved_point' &&
                  selectedSavedPoint &&
                  editingSavedPointId === selectedSavedPoint.id ? (
                    <form
                      className="save-box"
                      onSubmit={(e) =>
                        void handleSaveEditedPoint(selectedSavedPoint, e)
                      }
                    >
                      <h4 className="save-box__title">Chỉnh sửa điểm đã lưu</h4>
                      <div className="form-field">
                        <label htmlFor="map-edit-pt-name" className="form-label">
                          Tên điểm *
                        </label>
                        <input
                          id="map-edit-pt-name"
                          name="editSavedPointName"
                          type="text"
                          required
                          className="form-input"
                          value={editPtName}
                          onChange={(e) => setEditPtName(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-pt-cat" className="form-label">
                          Phân loại
                        </label>
                        <select
                          id="map-edit-pt-cat"
                          name="editSavedPointCategory"
                          className="form-input"
                          value={editPtCategory}
                          onChange={(e) =>
                            setEditPtCategory(
                              e.target.value as SurveyPointCategory,
                            )
                          }
                        >
                          {Object.entries(SURVEY_POINT_CATEGORY_LABELS_VI).map(
                            ([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-pt-crs" className="form-label">
                          Hệ quy chiếu gốc
                        </label>
                        <select
                          id="map-edit-pt-crs"
                          name="editSavedPointCrs"
                          className="form-input"
                          value={editPtCrs}
                          onChange={(e) =>
                            setEditPtCrs(e.target.value as RegisteredCrsCode)
                          }
                        >
                          {SUPPORTED_CRS_LIST.map((preset) => (
                            <option key={preset.code} value={preset.code}>
                              {preset.code} — {preset.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-pt-first" className="form-label">
                          {getCrsPreset(editPtCrs)?.kind === 'geographic'
                            ? 'Vĩ độ φ (độ)'
                            : 'X — Northing / Bắc (m)'}
                        </label>
                        <input
                          id="map-edit-pt-first"
                          name="editSavedPointFirst"
                          type="text"
                          inputMode="decimal"
                          className="form-input"
                          value={editPtFirst}
                          onChange={(e) => setEditPtFirst(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-pt-second" className="form-label">
                          {getCrsPreset(editPtCrs)?.kind === 'geographic'
                            ? 'Kinh độ λ (độ)'
                            : 'Y — Easting / Đông (m)'}
                        </label>
                        <input
                          id="map-edit-pt-second"
                          name="editSavedPointSecond"
                          type="text"
                          inputMode="decimal"
                          className="form-input"
                          value={editPtSecond}
                          onChange={(e) => setEditPtSecond(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-pt-desc" className="form-label">
                          Ghi chú
                        </label>
                        <input
                          id="map-edit-pt-desc"
                          name="editSavedPointDesc"
                          type="text"
                          className="form-input"
                          value={editPtDesc}
                          onChange={(e) => setEditPtDesc(e.target.value)}
                        />
                      </div>
                      {editPtError ? (
                        <p className="field-error" role="alert">
                          {editPtError}
                        </p>
                      ) : null}
                      <div className="inline-actions">
                        <button type="submit" className="btn btn--primary btn--sm">
                          Lưu thay đổi
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => {
                            setEditingSavedPointId(null);
                            setEditPtError(null);
                          }}
                        >
                          Hủy
                        </button>
                      </div>
                    </form>
                  ) : null}

                  {selection.kind === 'temp_point' ? (
                    <div className="save-box">
                      <h4 className="save-box__title">
                        Lưu điểm vào Quản lý điểm đo
                      </h4>
                      <div className="form-field">
                        <label htmlFor="insp-pt-name" className="form-label">
                          Tên điểm
                        </label>
                        <input
                          id="insp-pt-name"
                          name="draftPointName"
                          type="text"
                          className="form-input"
                          value={draftNameInput}
                          onChange={(e) => setDraftNameInput(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="insp-pt-cat" className="form-label">
                          Phân loại
                        </label>
                        <select
                          id="insp-pt-cat"
                          name="draftPointCategory"
                          className="form-input"
                          value={draftCategoryInput}
                          onChange={(e) =>
                            setDraftCategoryInput(
                              e.target.value as SurveyPointCategory,
                            )
                          }
                        >
                          {Object.entries(SURVEY_POINT_CATEGORY_LABELS_VI).map(
                            ([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ),
                          )}
                        </select>
                      </div>
                      <div className="form-field">
                        <label htmlFor="insp-pt-desc" className="form-label">
                          Ghi chú
                        </label>
                        <input
                          id="insp-pt-desc"
                          name="draftPointDesc"
                          type="text"
                          className="form-input"
                          value={draftDescInput}
                          onChange={(e) => setDraftDescInput(e.target.value)}
                        />
                      </div>
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => void handleSaveInspectedPoint()}
                      >
                        Lưu điểm đo
                      </button>
                    </div>
                  ) : (
                    <div className="danger-zone-inline">
                      {confirmDeleteId === activeInspectedPoint.id ? (
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            onClick={() =>
                              void handleConfirmDeleteSaved(
                                'point',
                                activeInspectedPoint.id,
                                activeInspectedPoint.name,
                              )
                            }
                          >
                            Xác nhận xóa điểm
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() =>
                            setConfirmDeleteId(activeInspectedPoint.id)
                          }
                        >
                          Xóa điểm đã lưu...
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : null}

              {/* LIVE BROWSER POSITION INSPECTOR */}
              {selection.kind === 'current_position' && currentPosition ? (
                <div className="inspector-body">
                  <div className="inspector-badges">
                    <span className="pill pill--outline">
                      Tạm thời (chưa lưu)
                    </span>
                    <span className="pill pill--outline">
                      Định vị trình duyệt (không phải GNSS chuyên dụng)
                    </span>
                  </div>
                  <h3 className="inspector-heading">Vị trí hiện tại tạm thời</h3>
                  <dl className="kv-list">
                    <dt>WGS 84 (EPSG:4326)</dt>
                    <dd>
                      φ ={' '}
                      {formatDecimalDegrees(currentPosition.latitudeDeg, 7)}°, λ
                      = {formatDecimalDegrees(currentPosition.longitudeDeg, 7)}°
                    </dd>
                    <dt>Sai số ngang trình duyệt báo</dt>
                    <dd>
                      {currentPosition.horizontalAccuracyMeters !== null
                        ? `±${formatMetricMeters(currentPosition.horizontalAccuracyMeters)} (vòng sai số ước lượng, không phải ranh giới đo đạc)`
                        : 'Không xác định (không vẽ vòng sai số)'}
                    </dd>
                    <dt>Độ cao trả về</dt>
                    <dd>
                      {currentPosition.altitudeMeters !== null
                        ? `${currentPosition.altitudeMeters.toFixed(2)} m (${currentPosition.heightType})`
                        : 'Không có (null — không gán bằng 0)'}
                    </dd>
                    <dt>Thời điểm trả về</dt>
                    <dd>
                      {
                        formatLocalTimestampWithTimezone(
                          currentPosition.timestampMs ??
                            Date.parse(currentPosition.timestampIso),
                        ).localText
                      }
                    </dd>
                  </dl>
                  <div className="save-box">
                    <h4 className="save-box__title">
                      Chủ động lưu vị trí này vào máy
                    </h4>
                    <p className="field-hint">
                      Vị trí chỉ được lưu cục bộ khi bạn nhấn nút bên dưới.
                    </p>
                    <div className="form-field">
                      <label htmlFor="insp-pos-name" className="form-label">
                        Tên điểm
                      </label>
                      <input
                        id="insp-pos-name"
                        name="posSaveName"
                        type="text"
                        className="form-input"
                        value={draftNameInput}
                        onChange={(e) => setDraftNameInput(e.target.value)}
                      />
                    </div>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void handleSaveInspectedPoint()}
                    >
                      Xác nhận lưu điểm vị trí
                    </button>
                  </div>
                </div>
              ) : null}

              {/* GEOMETRY INSPECTOR (LineString / Polygon + Live Phase 03 Measurement) */}
              {activeInspectedGeometry ? (
                <div className="inspector-body">
                  <div className="inspector-badges">
                    <span
                      className={
                        selection.kind === 'saved_geometry'
                          ? 'pill pill--teal'
                          : 'pill pill--outline'
                      }
                    >
                      {selection.kind === 'saved_geometry'
                        ? 'Đã lưu cục bộ'
                        : 'Tạm thời (chưa lưu)'}
                    </span>
                    <span className="pill pill--outline">
                      {activeInspectedGeometry.kind === 'LineString'
                        ? 'Đường (LineString)'
                        : 'Đa giác (Polygon)'}
                    </span>
                  </div>

                  <h3 className="inspector-heading">
                    {activeInspectedGeometry.name}
                  </h3>

                  {activeMeasurement && activeMeasurement.ok ? (
                    <dl className="kv-list">
                      <dt>Phương pháp đo</dt>
                      <dd>{activeMeasurement.value.methodLabelVi}</dd>
                      <dt>Hệ quy chiếu tính</dt>
                      <dd>{activeMeasurement.value.crsLabelVi}</dd>
                      <dt>Trạng thái hình học</dt>
                      <dd>
                        {activeMeasurement.value.kind === 'Polygon'
                          ? 'Hợp lệ (đa giác đơn, không tự cắt)'
                          : 'Hợp lệ (đường đo ≥ 2 đỉnh phân biệt)'}
                      </dd>
                      <dt>Số đỉnh</dt>
                      <dd>
                        {activeMeasurement.value.kind === 'Polygon'
                          ? `${activeMeasurement.value.vertexCount} (không tính đỉnh khép vòng lặp)`
                          : activeMeasurement.value.vertexCount}
                      </dd>

                      {activeMeasurement.value.kind === 'LineString' ? (
                        <>
                          <dt>Tổng chiều dài</dt>
                          <dd>
                            <strong>
                              {activeMeasurement.value.totalLengthMeters.toFixed(
                                3,
                              )}{' '}
                              m
                            </strong>{' '}
                            ({activeMeasurement.value.totalLengthKm.toFixed(6)}{' '}
                            km)
                          </dd>
                          <dt>Phương vị ban đầu đoạn 1</dt>
                          <dd>
                            {activeMeasurement.value
                              .firstSegmentInitialAzimuthDeg !== null
                              ? `${activeMeasurement.value.firstSegmentInitialAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(activeMeasurement.value.firstSegmentInitialAzimuthDeg)})`
                              : 'Không xác định'}
                          </dd>
                        </>
                      ) : (
                        <>
                          <dt>Diện tích</dt>
                          <dd>
                            <strong>
                              {activeMeasurement.value.areaSqM.toFixed(3)} m²
                            </strong>
                            <div className="field-hint">
                              {activeMeasurement.value.areaHectares.toFixed(6)}{' '}
                              ha · {activeMeasurement.value.areaSqKm.toFixed(6)}{' '}
                              km²
                            </div>
                          </dd>
                          <dt>Chu vi</dt>
                          <dd>
                            <strong>
                              {activeMeasurement.value.perimeterMeters.toFixed(3)}{' '}
                              m
                            </strong>{' '}
                            ({activeMeasurement.value.perimeterKm.toFixed(6)} km)
                          </dd>
                          <dt>Chiều đỉnh</dt>
                          <dd>
                            {activeMeasurement.value.orientation === 'ccw'
                              ? 'Ngược chiều kim đồng hồ (CCW)'
                              : 'Thuận chiều kim đồng hồ (CW)'}
                          </dd>
                        </>
                      )}
                    </dl>
                  ) : activeMeasurement && !activeMeasurement.ok ? (
                    <div className="alert alert--error" role="alert">
                      {activeMeasurement.messageVi}
                    </div>
                  ) : null}

                  {activeMeasurement &&
                  activeMeasurement.ok &&
                  activeMeasurement.value.warningsVi.length > 0 ? (
                    <div className="alert alert--warning" role="note">
                      {activeMeasurement.value.warningsVi.map((w) => (
                        <div key={w}>⚠ {w}</div>
                      ))}
                    </div>
                  ) : null}

                  {activeMeasurement &&
                  activeMeasurement.ok &&
                  activeMeasurement.value.notesVi.length > 0 ? (
                    <p className="field-hint">
                      {activeMeasurement.value.notesVi[0]}
                    </p>
                  ) : null}

                  {selection.kind === 'saved_geometry' && selectedSavedGeometry ? (
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="btn btn--secondary btn--sm"
                        onClick={() =>
                          openEditSavedGeometry(selectedSavedGeometry)
                        }
                      >
                        Sửa hình học
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={handleZoomToSelection}
                      >
                        Thu phóng
                      </button>
                    </div>
                  ) : null}

                  {selection.kind === 'saved_geometry' &&
                  selectedSavedGeometry &&
                  editingSavedGeomId === selectedSavedGeometry.id ? (
                    <form
                      className="save-box"
                      onSubmit={(e) =>
                        void handleSaveEditedGeometry(selectedSavedGeometry, e)
                      }
                    >
                      <h4 className="save-box__title">
                        Chỉnh sửa{' '}
                        {selectedSavedGeometry.kind === 'LineString'
                          ? 'đường đo'
                          : 'đa giác'}{' '}
                        đã lưu
                      </h4>
                      <div className="form-field">
                        <label htmlFor="map-edit-geom-name" className="form-label">
                          Tên đối tượng *
                        </label>
                        <input
                          id="map-edit-geom-name"
                          name="editSavedGeomName"
                          type="text"
                          required
                          className="form-input"
                          value={editGeomName}
                          onChange={(e) => setEditGeomName(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-geom-desc" className="form-label">
                          Mô tả
                        </label>
                        <input
                          id="map-edit-geom-desc"
                          name="editSavedGeomDesc"
                          type="text"
                          className="form-input"
                          value={editGeomDesc}
                          onChange={(e) => setEditGeomDesc(e.target.value)}
                        />
                      </div>
                      <div className="form-field">
                        <label htmlFor="map-edit-geom-mode" className="form-label">
                          Phương pháp đo lưu kèm
                        </label>
                        <select
                          id="map-edit-geom-mode"
                          name="editSavedGeomMode"
                          className="form-input"
                          value={editGeomMode}
                          onChange={(e) =>
                            setEditGeomMode(
                              e.target.value as SurveyGeometryMeasurementMode,
                            )
                          }
                        >
                          <option value="wgs84_geodesic">
                            Ellipsoid WGS 84 (GeographicLib)
                          </option>
                          <option value="projected_planar">
                            Lưới chiếu phẳng 2D (Phase 02)
                          </option>
                        </select>
                      </div>
                      {editGeomMode === 'projected_planar' ? (
                        <div className="form-field">
                          <label
                            htmlFor="map-edit-geom-crs"
                            className="form-label"
                          >
                            Hệ tọa độ phẳng đo
                          </label>
                          <select
                            id="map-edit-geom-crs"
                            name="editSavedGeomPlanarCrs"
                            className="form-input"
                            value={editGeomPlanarCrs}
                            onChange={(e) =>
                              setEditGeomPlanarCrs(
                                e.target.value as RegisteredCrsCode,
                              )
                            }
                          >
                            {SUPPORTED_PLANAR_MEASUREMENT_CRS.map((code) => {
                              const preset = getCrsPreset(code);
                              return (
                                <option key={code} value={code}>
                                  {code} — {preset?.name ?? code}
                                </option>
                              );
                            })}
                          </select>
                        </div>
                      ) : null}
                      <div className="form-field">
                        <label
                          htmlFor="map-edit-geom-verts"
                          className="form-label"
                        >
                          Danh sách đỉnh WGS 84 (mỗi dòng: φ, λ)
                        </label>
                        <textarea
                          id="map-edit-geom-verts"
                          name="editSavedGeomVertices"
                          rows={4}
                          className="form-input textarea-mono"
                          value={editGeomVerticesText}
                          onChange={(e) =>
                            setEditGeomVerticesText(e.target.value)
                          }
                        />
                        <p className="field-hint">
                          Nếu đỉnh tạo đa giác tự cắt (bow-tie) hoặc thiếu đỉnh,
                          hệ thống sẽ từ chối và giữ nguyên hình học cũ.
                        </p>
                      </div>
                      {editGeomError ? (
                        <p className="field-error" role="alert">
                          {editGeomError}
                        </p>
                      ) : null}
                      <div className="inline-actions">
                        <button type="submit" className="btn btn--primary btn--sm">
                          Lưu thay đổi
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => {
                            setEditingSavedGeomId(null);
                            setEditGeomError(null);
                          }}
                        >
                          Hủy
                        </button>
                      </div>
                    </form>
                  ) : null}

                  {selection.kind === 'temp_geometry' ? (
                    <>
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() =>
                            openEditTempGeometry(selection.geometry)
                          }
                        >
                          Sửa hình học
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={handleZoomToSelection}
                        >
                          Thu phóng
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() =>
                            handleDiscardTempGeometry(
                              selection.geometry.id,
                              selection.geometry.name,
                            )
                          }
                        >
                          Hủy / Xóa tạm
                        </button>
                      </div>

                      {editingTempGeomId === selection.geometry.id ? (
                        <form
                          className="save-box"
                          onSubmit={(e) =>
                            handleSaveEditedTempGeometry(
                              selection.geometry,
                              selection.sourceKind,
                              e,
                            )
                          }
                        >
                          <h4 className="save-box__title">
                            Chỉnh sửa{' '}
                            {selection.geometry.kind === 'LineString'
                              ? 'đường tạm'
                              : 'đa giác tạm'}
                          </h4>
                          <div className="form-field">
                            <label
                              htmlFor="map-edit-temp-geom-name"
                              className="form-label"
                            >
                              Tên đối tượng *
                            </label>
                            <input
                              id="map-edit-temp-geom-name"
                              name="editTempGeomName"
                              type="text"
                              required
                              className="form-input"
                              value={editGeomName}
                              onChange={(e) => setEditGeomName(e.target.value)}
                            />
                          </div>
                          <div className="form-field">
                            <label
                              htmlFor="map-edit-temp-geom-verts"
                              className="form-label"
                            >
                              Danh sách đỉnh WGS 84 (mỗi dòng: φ, λ)
                            </label>
                            <textarea
                              id="map-edit-temp-geom-verts"
                              name="editTempGeomVertices"
                              rows={4}
                              className="form-input textarea-mono"
                              value={editGeomVerticesText}
                              onChange={(e) =>
                                setEditGeomVerticesText(e.target.value)
                              }
                            />
                          </div>
                          {editGeomError ? (
                            <p className="field-error" role="alert">
                              {editGeomError}
                            </p>
                          ) : null}
                          <div className="inline-actions">
                            <button
                              type="submit"
                              className="btn btn--primary btn--sm"
                            >
                              Cập nhật đỉnh
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--sm"
                              onClick={() => {
                                setEditingTempGeomId(null);
                                setEditGeomError(null);
                              }}
                            >
                              Hủy
                            </button>
                          </div>
                        </form>
                      ) : null}

                      <div className="save-box">
                        <h4 className="save-box__title">
                          Lưu {activeInspectedGeometry.kind === 'LineString' ? 'đường' : 'đa giác'} vào máy
                        </h4>
                        <div className="form-field">
                          <label htmlFor="insp-geom-name" className="form-label">
                            Tên đối tượng
                          </label>
                          <input
                            id="insp-geom-name"
                            name="draftGeomName"
                            type="text"
                            className="form-input"
                            value={draftNameInput}
                            onChange={(e) => setDraftNameInput(e.target.value)}
                          />
                        </div>
                        <div className="form-field">
                          <label htmlFor="insp-geom-desc" className="form-label">
                            Mô tả
                          </label>
                          <input
                            id="insp-geom-desc"
                            name="draftGeomDesc"
                            type="text"
                            className="form-input"
                            value={draftDescInput}
                            onChange={(e) => setDraftDescInput(e.target.value)}
                          />
                        </div>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => void handleSaveInspectedGeometry()}
                        >
                          Lưu đường/đa giác
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="danger-zone-inline">
                      {confirmDeleteId === activeInspectedGeometry.id ? (
                        <div className="inline-actions">
                          <button
                            type="button"
                            className="btn btn--danger btn--sm"
                            onClick={() =>
                              void handleConfirmDeleteSaved(
                                'geometry',
                                activeInspectedGeometry.id,
                                activeInspectedGeometry.name,
                              )
                            }
                          >
                            Xác nhận xóa đối tượng
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--sm"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() =>
                            setConfirmDeleteId(activeInspectedGeometry.id)
                          }
                        >
                          Xóa đối tượng đã lưu...
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : null}

              {/* VN-2000 MAP SHEET INSPECTOR */}
              {selection.kind === 'map_sheet' ? (
                <div className="inspector-body">
                  <div className="inspector-badges">
                    <span className="pill pill--teal">
                      Mảnh 1:1.000.000 VN-2000
                    </span>
                    <span className="pill pill--outline">
                      QCVN 75:2023/BTNMT Phụ lục F
                    </span>
                  </div>
                  <h3 className="inspector-heading">
                    Mảnh {selection.sheet.combinedLabel}
                  </h3>
                  <dl className="kv-list">
                    <dt>CRS định nghĩa gốc</dt>
                    <dd>{selection.sheet.sourceCrsCode} (VN-2000 địa lý)</dd>
                    <dt>Phép chuyển hiển thị</dt>
                    <dd>
                      {selection.sheet.operationCode} (làm dày cạnh 0.25° → WGS
                      84 → EPSG:3857)
                    </dd>
                    <dt>4 góc khung gốc (VN-2000)</dt>
                    <dd>
                      <ul className="compact-list">
                        {selection.sheet.nativeBoundsVn2000.corners.map((c) => (
                          <li key={c.label}>
                            <strong>{c.label}</strong> ({c.labelVi}):{' '}
                            {c.latitudeDeg}° N, {c.longitudeDeg}° E
                          </li>
                        ))}
                      </ul>
                    </dd>
                    {selection.clickInfo ? (
                      <>
                        <dt>Điểm nhấp (WGS 84 → VN-2000)</dt>
                        <dd>
                          WGS 84: {formatWgs84Readout(selection.clickInfo.clickedWgs84)}
                          <div className="field-hint">
                            VN-2000 ({selection.clickInfo.operationCode}): φ ={' '}
                            {selection.clickInfo.transformedVn2000.latitudeDeg.toFixed(
                              6,
                            )}
                            °, λ ={' '}
                            {selection.clickInfo.transformedVn2000.longitudeDeg.toFixed(
                              6,
                            )}
                            °
                          </div>
                        </dd>
                      </>
                    ) : null}
                  </dl>
                  <p className="field-hint">{selection.sheet.scopeNoteVi}</p>
                  {selection.clickInfo &&
                  selection.clickInfo.warningsVi.length > 0 ? (
                    <div className="alert alert--warning" role="note">
                      {selection.clickInfo.warningsVi.map((w) => (
                        <div key={w}>⚠ {w}</div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </section>
          </aside>
        ) : null}
      </div>
    </section>
  );
}

export default MapScreen;
