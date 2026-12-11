import { useMemo, useState } from 'react';
import {
  formatDecimalDegrees,
  getCrsPreset,
  SUPPORTED_CRS_LIST,
  type RegisteredCrsCode,
} from '../../core/geodesy/index.ts';
import {
  buildSyntheticDemoDataset,
  createSurveyPointRecord,
  formatWgs84VertexLines,
  generateStableRecordId,
  measureSurveyGeometry,
  parseWgs84VertexLines,
  SUPPORTED_PLANAR_MEASUREMENT_CRS,
  updateSurveyGeometryRecord,
  updateSurveyPointRecord,
} from '../../core/gis/index.ts';
import {
  parseDecimalDegreeInput,
  parseSignedDecimalMeterInput,
} from '../../core/validation/decimalInput.ts';
import {
  CSV_TEMPLATE_VN2000_5897,
  CSV_TEMPLATE_WGS84,
  exportFeaturesToGeoJson,
  exportFeaturesToKml,
  exportPointsToCsv,
  parseCsvPointsPreview,
  parseGeoJsonPreview,
  parseKmlPreview,
  type CsvDecimalSeparator,
  type CsvDelimiter,
  type ExchangeFormat,
  type ImportPreviewResult,
} from '../../data/exchange/index.ts';
import type { VerticalHeightType } from '../../domain/models/crs.ts';
import type { MapHandoffPayload } from '../../domain/models/mapHandoff.ts';
import {
  SURVEY_GEOMETRY_PROVENANCE_LABELS_VI,
  type SurveyGeometryMeasurementMode,
  type SurveyGeometryRecord,
} from '../../domain/models/surveyGeometry.ts';
import {
  SURVEY_POINT_CATEGORY_LABELS_VI,
  SURVEY_POINT_PROVENANCE_LABELS_VI,
  type OriginalCoordinateRecord,
  type SurveyPointCategory,
  type SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';
import type { SurveyStoreState } from '../../app/useSurveyStore.ts';
import { triggerLocalTextDownload } from '../../platform/web/fileDownload.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';

export interface PointsScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly store: SurveyStoreState;
  readonly onLocateOnMap: (payload: MapHandoffPayload) => void;
}

type SortKey = 'updated_desc' | 'name_asc' | 'name_desc' | 'crs_asc';
type ActiveDatasetTab = 'points' | 'geometries';

const HEIGHT_TYPE_LABELS_VI: Readonly<Record<VerticalHeightType, string>> = {
  unknown: 'Không xác định',
  ellipsoidal: 'Độ cao ellipsoid (h)',
  orthometric: 'Độ cao thủy chuẩn / chính (H)',
  normal: 'Độ cao chuẩn (Hγ)',
  local_gauge: 'Cao độ mốc cục bộ',
};

export function PointsScreen({
  messages,
  onBackHome,
  store,
  onLocateOnMap,
}: PointsScreenProps) {
  const [activeTab, setActiveTab] = useState<ActiveDatasetTab>('points');

  // Filter / search / sort state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<
    'all' | SurveyPointCategory
  >('all');
  const [sortBy, setSortBy] = useState<SortKey>('updated_desc');

  // Multi-selection state
  const [selectedPointIds, setSelectedPointIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [selectedGeometryIds, setSelectedGeometryIds] = useState<
    ReadonlySet<string>
  >(() => new Set());

  // Status feedback
  const [statusNotice, setStatusNotice] = useState<{
    readonly kind: 'success' | 'error' | 'info';
    readonly text: string;
  } | null>(null);

  // Create / Edit point form
  const [editorOpen, setEditorOpen] = useState<boolean>(false);
  const [editingPoint, setEditingPoint] = useState<SurveyPointRecord | null>(
    null,
  );
  const [formName, setFormName] = useState<string>('');
  const [formCategory, setFormCategory] =
    useState<SurveyPointCategory>('survey_point');
  const [formCrsCode, setFormCrsCode] =
    useState<RegisteredCrsCode>('EPSG:4326');
  const [formFirstCoord, setFormFirstCoord] = useState<string>('');
  const [formSecondCoord, setFormSecondCoord] = useState<string>('');
  const [formHeight, setFormHeight] = useState<string>('');
  const [formHeightType, setFormHeightType] =
    useState<VerticalHeightType>('unknown');
  const [formVerticalRef, setFormVerticalRef] = useState<string>('');
  const [formTags, setFormTags] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formAllowExtrap, setFormAllowExtrap] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formNeedsExtrapConfirm, setFormNeedsExtrapConfirm] =
    useState<boolean>(false);

  // Edit geometry form (LineString / Polygon)
  const [editingGeometry, setEditingGeometry] =
    useState<SurveyGeometryRecord | null>(null);
  const [geomFormName, setGeomFormName] = useState<string>('');
  const [geomFormDesc, setGeomFormDesc] = useState<string>('');
  const [geomFormTags, setGeomFormTags] = useState<string>('');
  const [geomFormMode, setGeomFormMode] =
    useState<SurveyGeometryMeasurementMode>('wgs84_geodesic');
  const [geomFormPlanarCrs, setGeomFormPlanarCrs] =
    useState<RegisteredCrsCode>('EPSG:5897');
  const [geomFormVerticesText, setGeomFormVerticesText] = useState<string>('');
  const [geomFormError, setGeomFormError] = useState<string | null>(null);

  // Confirmations
  const [confirmDeletePointId, setConfirmDeletePointId] = useState<
    string | null
  >(null);
  const [confirmDeleteGeomId, setConfirmDeleteGeomId] = useState<string | null>(
    null,
  );
  const [confirmClearAll, setConfirmClearAll] = useState<boolean>(false);
  const [demoPreviewPending, setDemoPreviewPending] = useState<boolean>(false);

  // Import / Export drawer
  const [exchangeOpen, setExchangeOpen] = useState<boolean>(false);
  const [csvDelimiter, setCsvDelimiter] = useState<CsvDelimiter>(',');
  const [csvDecimalSep, setCsvDecimalSep] = useState<CsvDecimalSeparator>('.');
  const [csvFallbackCrs, setCsvFallbackCrs] = useState<string>('');
  const [importPreview, setImportPreview] =
    useState<ImportPreviewResult | null>(null);
  const [confirmImportSpecial, setConfirmImportSpecial] =
    useState<boolean>(false);

  const [exportFormat, setExportFormat] = useState<ExchangeFormat>('geojson');
  const [exportScope, setExportScope] = useState<'all' | 'selected'>('all');

  const formCrsPreset = useMemo(
    () => getCrsPreset(formCrsCode)!,
    [formCrsCode],
  );

  // Filtered and sorted points
  const filteredPoints = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = store.points.filter((pt) => {
      if (categoryFilter !== 'all' && pt.category !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      return (
        pt.name.toLowerCase().includes(q) ||
        pt.description.toLowerCase().includes(q) ||
        pt.original.crsCode.toLowerCase().includes(q) ||
        pt.tags.some((t) => t.toLowerCase().includes(q)) ||
        SURVEY_POINT_PROVENANCE_LABELS_VI[pt.provenance]
          .toLowerCase()
          .includes(q)
      );
    });

    return [...list].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name, 'vi');
        case 'name_desc':
          return b.name.localeCompare(a.name, 'vi');
        case 'crs_asc':
          return a.original.crsCode.localeCompare(b.original.crsCode);
        case 'updated_desc':
        default:
          return b.updatedAtIso.localeCompare(a.updatedAtIso);
      }
    });
  }, [store.points, searchQuery, categoryFilter, sortBy]);

  const openCreateForm = () => {
    setEditingPoint(null);
    setFormName('');
    setFormCategory('survey_point');
    setFormCrsCode('EPSG:4326');
    setFormFirstCoord('');
    setFormSecondCoord('');
    setFormHeight('');
    setFormHeightType('unknown');
    setFormVerticalRef('');
    setFormTags('');
    setFormDescription('');
    setFormAllowExtrap(false);
    setFormNeedsExtrapConfirm(false);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditForm = (pt: SurveyPointRecord) => {
    setEditingPoint(pt);
    setFormName(pt.name);
    setFormCategory(pt.category);
    const crs = getCrsPreset(pt.original.crsCode)?.code ?? 'EPSG:4326';
    setFormCrsCode(crs);
    if (pt.original.kind === 'geographic') {
      setFormFirstCoord(String(pt.original.latitudeDeg));
      setFormSecondCoord(String(pt.original.longitudeDeg));
    } else {
      setFormFirstCoord(String(pt.original.northingM));
      setFormSecondCoord(String(pt.original.eastingM));
    }
    setFormHeight(pt.heightMeters !== null ? String(pt.heightMeters) : '');
    setFormHeightType(pt.heightType);
    setFormVerticalRef(pt.verticalReference ?? '');
    setFormTags(pt.tags.join(', '));
    setFormDescription(pt.description);
    setFormAllowExtrap(false);
    setFormNeedsExtrapConfirm(false);
    setFormError(null);
    setEditorOpen(true);
  };

  const handleSavePointForm = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setFormNeedsExtrapConfirm(false);

    let original: OriginalCoordinateRecord;
    if (formCrsPreset.kind === 'geographic') {
      const latRes = parseDecimalDegreeInput(formFirstCoord, 'latitude');
      const lonRes = parseDecimalDegreeInput(formSecondCoord, 'longitude');
      if (!latRes.ok) {
        setFormError(`Vĩ độ (φ): ${latRes.message}`);
        return;
      }
      if (!lonRes.ok) {
        setFormError(`Kinh độ (λ): ${lonRes.message}`);
        return;
      }
      original = {
        kind: 'geographic',
        crsCode: formCrsPreset.code,
        latitudeDeg: latRes.value,
        longitudeDeg: lonRes.value,
        unit: 'degree',
      };
    } else {
      const xRes = parseSignedDecimalMeterInput(
        formFirstCoord,
        'X (Northing / Bắc)',
      );
      const yRes = parseSignedDecimalMeterInput(
        formSecondCoord,
        'Y (Easting / Đông)',
      );
      if (!xRes.ok) {
        setFormError(xRes.message);
        return;
      }
      if (!yRes.ok) {
        setFormError(yRes.message);
        return;
      }
      original = {
        kind: 'projected',
        crsCode: formCrsPreset.code,
        northingM: xRes.value,
        eastingM: yRes.value,
        unit: 'meter',
        surveyingXYConvention: 'vietnam_x_north_y_east',
      };
    }

    let parsedHeight: number | null = null;
    if (formHeight.trim().length > 0) {
      const hRes = parseSignedDecimalMeterInput(formHeight, 'Độ cao (m)');
      if (!hRes.ok) {
        setFormError(hRes.message);
        return;
      }
      parsedHeight = hRes.value;
    }

    const tags = formTags
      .split(/[,;|]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const built = editingPoint
      ? updateSurveyPointRecord(editingPoint, {
          name: formName,
          category: formCategory,
          description: formDescription,
          tags,
          original,
          heightMeters: parsedHeight,
          heightType: parsedHeight === null ? 'unknown' : formHeightType,
          verticalReference: parsedHeight === null ? null : formVerticalRef,
          allowEducationalExtrapolation: formAllowExtrap,
        })
      : createSurveyPointRecord({
          name: formName,
          category: formCategory,
          description: formDescription,
          tags,
          original,
          heightMeters: parsedHeight,
          heightType: parsedHeight === null ? 'unknown' : formHeightType,
          verticalReference: parsedHeight === null ? null : formVerticalRef,
          provenance: 'manual_input',
          isSyntheticExample: false,
          allowEducationalExtrapolation: formAllowExtrap,
        });

    if (!built.ok) {
      setFormError(built.messageVi);
      if (built.canAllowExtrapolation) {
        setFormNeedsExtrapConfirm(true);
      }
      return;
    }

    const outcome = await store.savePoint(built.value);
    if (!outcome.ok) {
      setFormError(outcome.messageVi);
      return;
    }

    setEditorOpen(false);
    setEditingPoint(null);
    setStatusNotice({
      kind: 'success',
      text: editingPoint
        ? `Đã cập nhật điểm đo "${built.value.name}".`
        : `Đã lưu điểm đo mới "${built.value.name}" vào bộ lưu trữ cục bộ.`,
    });
  };

  const openEditGeometryForm = (geom: SurveyGeometryRecord) => {
    setEditingGeometry(geom);
    setGeomFormName(geom.name);
    setGeomFormDesc(geom.description);
    setGeomFormTags(geom.tags.join(', '));
    setGeomFormMode(geom.measurementMode);
    setGeomFormPlanarCrs(
      (geom.planarCrsCode as RegisteredCrsCode | null) ?? 'EPSG:5897',
    );
    setGeomFormVerticesText(formatWgs84VertexLines(geom.verticesWgs84));
    setGeomFormError(null);
    setConfirmDeleteGeomId(null);
  };

  const handleSaveGeometryForm = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingGeometry) {
      return;
    }
    setGeomFormError(null);
    const parsedVerts = parseWgs84VertexLines(geomFormVerticesText);
    if (!parsedVerts.ok) {
      setGeomFormError(parsedVerts.messageVi);
      return;
    }
    const tags = geomFormTags
      .split(/[,;|]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const updated = updateSurveyGeometryRecord(editingGeometry, {
      name: geomFormName,
      description: geomFormDesc,
      tags,
      verticesWgs84: parsedVerts.verticesWgs84,
      measurementMode: geomFormMode,
      planarCrsCode:
        geomFormMode === 'projected_planar' ? geomFormPlanarCrs : null,
    });
    if (!updated.ok) {
      setGeomFormError(
        `Không thể lưu sửa đổi (hình học cũ được bảo toàn nguyên vẹn): ${updated.messageVi}`,
      );
      return;
    }
    const outcome = await store.saveGeometry(updated.value);
    if (!outcome.ok) {
      setGeomFormError(outcome.messageVi);
      return;
    }
    setEditingGeometry(null);
    setStatusNotice({
      kind: 'success',
      text: `Đã cập nhật ${updated.value.kind === 'LineString' ? 'đường đo' : 'đa giác'} "${updated.value.name}" và tính lại thông số đo.`,
    });
  };

  const handleConfirmSaveDemoDataset = async () => {
    const nowIso = new Date().toISOString();
    const demo = buildSyntheticDemoDataset(nowIso);
    const freshPoints = demo.points.map((p) => ({
      ...p,
      id: generateStableRecordId('pt'),
    }));
    const freshGeoms = demo.geometries.map((g) => ({
      ...g,
      id: generateStableRecordId('geom'),
    }));
    const outcome = await store.importBatchAtomic(freshPoints, freshGeoms);
    setDemoPreviewPending(false);
    if (outcome.ok) {
      setStatusNotice({
        kind: 'success',
        text: `Đã nạp và lưu ${freshPoints.length} điểm cùng ${freshGeoms.length} đường/đa giác thực hành mẫu tổng hợp (với ID mới, không ghi đè dữ liệu hiện có).`,
      });
    } else {
      setStatusNotice({ kind: 'error', text: outcome.messageVi });
    }
  };

  const handleFileImportChange = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) {
      return;
    }
    const lower = file.name.toLowerCase();
    const rawText = await file.text();

    let preview: ImportPreviewResult;
    if (lower.endsWith('.csv')) {
      preview = parseCsvPointsPreview(rawText, {
        fileName: file.name,
        delimiter: csvDelimiter,
        decimalSeparator: csvDecimalSep,
        fallbackCrsCode: csvFallbackCrs || null,
        existingPoints: store.points,
      });
    } else if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
      preview = parseGeoJsonPreview(rawText, {
        fileName: file.name,
        existingPoints: store.points,
        existingGeometries: store.geometries,
      });
    } else if (lower.endsWith('.kml')) {
      preview = parseKmlPreview(rawText, {
        fileName: file.name,
        existingPoints: store.points,
        existingGeometries: store.geometries,
      });
    } else {
      setStatusNotice({
        kind: 'error',
        text: 'Chỉ hỗ trợ nhập tệp định dạng .csv, .geojson/.json hoặc .kml cục bộ.',
      });
      return;
    }

    setImportPreview(preview);
    setConfirmImportSpecial(false);
  };

  const handleCommitImport = async () => {
    if (!importPreview || !importPreview.ok) {
      return;
    }
    const needsConfirm =
      importPreview.rejectedItems.length > 0 ||
      importPreview.hasIgnoredZCoordinates;
    if (needsConfirm && !confirmImportSpecial) {
      setStatusNotice({
        kind: 'error',
        text: 'Vui lòng đánh dấu xác nhận trước khi nhập lô có mục bị từ chối hoặc có thành phần cao độ Z bị bỏ qua.',
      });
      return;
    }

    const outcome = await store.importBatchAtomic(
      importPreview.acceptedPoints,
      importPreview.acceptedGeometries,
    );
    if (outcome.ok) {
      setStatusNotice({
        kind: 'success',
        text: `Đã nhập nguyên tử ${importPreview.acceptedPoints.length} điểm và ${importPreview.acceptedGeometries.length} đối tượng đường/đa giác từ "${importPreview.fileName}" (cấp ID mới, không ghi đè bản ghi cũ).`,
      });
      setImportPreview(null);
    } else {
      setStatusNotice({ kind: 'error', text: outcome.messageVi });
    }
  };

  // Compute export selection summary
  const exportTargets = useMemo(() => {
    const pts =
      exportScope === 'selected'
        ? store.points.filter((p) => selectedPointIds.has(p.id))
        : store.points;
    const geoms =
      exportScope === 'selected'
        ? store.geometries.filter((g) => selectedGeometryIds.has(g.id))
        : store.geometries;
    return { points: pts, geometries: geoms };
  }, [
    exportScope,
    store.points,
    store.geometries,
    selectedPointIds,
    selectedGeometryIds,
  ]);

  const handleRunExport = () => {
    const { points: pts, geometries: geoms } = exportTargets;
    const stamp = new Date().toISOString().slice(0, 10);

    if (exportFormat === 'csv') {
      if (pts.length === 0) {
        setStatusNotice({
          kind: 'error',
          text: 'Không có điểm đo nào để xuất CSV (đường và đa giác không bị trải phẳng sang CSV điểm; hãy dùng GeoJSON hoặc KML).',
        });
        return;
      }
      const csvText = exportPointsToCsv(pts, ',');
      const res = triggerLocalTextDownload(
        `tlu-geodesy-points-${stamp}.csv`,
        csvText,
        'text/csv;charset=utf-8',
      );
      setStatusNotice({
        kind: res.ok ? 'success' : 'error',
        text: res.ok
          ? `Đã tải xuống tệp ${res.filename} (${pts.length} điểm đo, đầy đủ chữ số thập phân).`
          : res.messageVi,
      });
      return;
    }

    if (pts.length === 0 && geoms.length === 0) {
      setStatusNotice({
        kind: 'error',
        text: 'Không có đối tượng nào trong phạm vi xuất đã chọn.',
      });
      return;
    }

    if (exportFormat === 'geojson') {
      const geojsonText = exportFeaturesToGeoJson(pts, geoms);
      const res = triggerLocalTextDownload(
        `tlu-geodesy-features-${stamp}.geojson`,
        geojsonText,
        'application/geo+json;charset=utf-8',
      );
      setStatusNotice({
        kind: res.ok ? 'success' : 'error',
        text: res.ok
          ? `Đã tải xuống tệp ${res.filename} (${pts.length} điểm, ${geoms.length} đường/đa giác — chuẩn RFC 7946 WGS 84 2D).`
          : res.messageVi,
      });
      return;
    }

    const kmlText = exportFeaturesToKml(pts, geoms);
    const res = triggerLocalTextDownload(
      `tlu-geodesy-features-${stamp}.kml`,
      kmlText,
      'application/vnd.google-earth.kml+xml;charset=utf-8',
    );
    setStatusNotice({
      kind: res.ok ? 'success' : 'error',
      text: res.ok
        ? `Đã tải xuống tệp ${res.filename} (${pts.length} điểm, ${geoms.length} đường/đa giác — KML 2.2 2D clampToGround).`
        : res.messageVi,
    });
  };

  const handleToggleSelectPoint = (id: string) => {
    setSelectedPointIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleSelectAllVisiblePoints = () => {
    const visibleIds = filteredPoints.map((p) => p.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedPointIds.has(id));
    if (allSelected) {
      setSelectedPointIds(new Set());
    } else {
      setSelectedPointIds(new Set(visibleIds));
    }
  };

  const handleToggleSelectGeometry = (id: string) => {
    setSelectedGeometryIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleClearAllConfirmed = async () => {
    const outcome = await store.clearAll();
    setConfirmClearAll(false);
    setSelectedPointIds(new Set());
    setSelectedGeometryIds(new Set());
    if (outcome.ok) {
      setStatusNotice({
        kind: 'info',
        text: 'Đã xóa toàn bộ điểm đo và đường/đa giác trong cơ sở dữ liệu cục bộ (không ảnh hưởng thiết lập giao diện).',
      });
    } else {
      setStatusNotice({ kind: 'error', text: outcome.messageVi });
    }
  };

  const handleLocatePoint = (pt: SurveyPointRecord) => {
    onLocateOnMap({
      handoffId: generateStableRecordId('ho'),
      sourceModule: 'points_locate',
      label: pt.name,
      provenance: pt.provenance,
      original: pt.original,
      wgs84: pt.wgs84,
      heightMeters: pt.heightMeters,
      heightType: pt.heightType,
      verticalReference: pt.verticalReference,
      horizontalAccuracyMeters: pt.horizontalAccuracyMeters,
      observedAtIso: pt.observedAtIso,
      isSyntheticExample: pt.isSyntheticExample,
      notesVi: pt.description ? [pt.description] : [],
      existingSavedRecordId: pt.id,
      existingSavedRecordType: 'point',
    });
  };

  const handleLocateGeometry = (geom: SurveyGeometryRecord) => {
    const first = geom.verticesWgs84[0] ?? [105.8542, 21.0285];
    onLocateOnMap({
      handoffId: generateStableRecordId('ho'),
      sourceModule: 'points_locate',
      label: geom.name,
      provenance: 'manual_input',
      original: {
        kind: 'geographic',
        crsCode: 'EPSG:4326',
        latitudeDeg: first[1],
        longitudeDeg: first[0],
        unit: 'degree',
      },
      wgs84: {
        longitudeDeg: first[0],
        latitudeDeg: first[1],
        crsCode: 'EPSG:4326',
        operationCode: null,
        operationDirection: null,
        assumptionsVi: [],
        warningsVi: [],
      },
      heightMeters: null,
      heightType: 'unknown',
      verticalReference: null,
      horizontalAccuracyMeters: null,
      observedAtIso: null,
      isSyntheticExample: geom.isSyntheticExample,
      notesVi: geom.description ? [geom.description] : [],
      existingSavedRecordId: geom.id,
      existingSavedRecordType: 'geometry',
    });
  };

  return (
    <section
      className="feature-page"
      aria-labelledby="heading-points"
    >
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="points" size={24} />
          </span>
          <div>
            <h1 id="heading-points" className="page-title">
              {messages.features.points.title}
            </h1>
            <p className="page-subtitle">
              Lưu trữ điểm đo và đường/đa giác cục bộ trên trình duyệt
              (IndexedDB), đồng bộ trực tiếp với Bản đồ, hỗ trợ nhập/xuất CSV,
              GeoJSON và KML an toàn.
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={onBackHome}
        >
          ← {messages.nav.backToHome}
        </button>
      </div>

      {/* Data Ownership & Storage Mode Notice */}
      <div
        className={
          store.backendKind === 'memory_fallback'
            ? 'alert alert--warning'
            : 'alert alert--info'
        }
        role="status"
      >
        <div>
          <strong>
            {store.backendKind === 'persistent_local_db'
              ? 'Lưu trữ cục bộ IndexedDB đang hoạt động'
              : 'Chế độ dự phòng bộ nhớ phiên (KHÔNG lưu lâu dài)'}
          </strong>
          {' — '}
          Dữ liệu thuộc riêng trình duyệt và cổng truy cập hiện tại (lưu ý cổng{' '}
          <code>dev</code> và cổng <code>preview</code> dùng kho dữ liệu độc
          lập), có thể bị xóa khi dọn bộ nhớ trình duyệt và không tự động đồng bộ
          lên máy chủ. Hãy chủ động <strong>Xuất tệp</strong> để sao lưu.
        </div>
      </div>

      {statusNotice ? (
        <div
          className={
            statusNotice.kind === 'error'
              ? 'alert alert--error'
              : statusNotice.kind === 'success'
                ? 'alert alert--success'
                : 'alert alert--info'
          }
          role={statusNotice.kind === 'error' ? 'alert' : 'status'}
        >
          <span>{statusNotice.text}</span>
          <button
            type="button"
            className="btn btn--ghost btn--xs"
            onClick={() => setStatusNotice(null)}
          >
            Đóng
          </button>
        </div>
      ) : null}

      {/* Primary Action Toolbar */}
      <div className="points-toolbar">
        <button
          type="button"
          className="btn btn--primary"
          onClick={openCreateForm}
        >
          + Tạo điểm đo mới
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => setDemoPreviewPending((v) => !v)}
        >
          Nạp dữ liệu thực hành mẫu
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          aria-expanded={exchangeOpen}
          onClick={() => setExchangeOpen((v) => !v)}
        >
          {exchangeOpen ? 'Ẩn Nhập / Xuất tệp' : 'Nhập / Xuất (CSV · GeoJSON · KML)'}
        </button>
        {store.points.length > 0 || store.geometries.length > 0 ? (
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setConfirmClearAll(true)}
          >
            Xóa toàn bộ dữ liệu đo...
          </button>
        ) : null}
      </div>

      {/* Explicit Confirmation: Load Demo Dataset */}
      {demoPreviewPending ? (
        <div className="panel panel--accent" role="region" aria-label="Xác nhận nạp dữ liệu thực hành mẫu">
          <h2 className="panel__title">Xác nhận nạp dữ liệu thực hành mẫu (tổng hợp)</h2>
          <p className="panel__body">
            Bộ mẫu học tập gồm 4 điểm tổng hợp (Điểm A WGS 84, Điểm B WGS 84,
            Điểm VN-2000 <code>EPSG:5897</code> và Điểm VN-2000 địa lý{' '}
            <code>EPSG:4756</code> mảnh F-48), tuyến A–B và đa giác chuẩn PROJ
            9.5.1. Dữ liệu sẽ được lưu với ID mới và gắn nhãn rõ là{' '}
            <strong>Dữ liệu thực hành mẫu (tổng hợp)</strong>.
          </p>
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => void handleConfirmSaveDemoDataset()}
            >
              Xác nhận lưu bộ mẫu
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setDemoPreviewPending(false)}
            >
              Hủy
            </button>
          </div>
        </div>
      ) : null}

      {/* Explicit Confirmation: Clear All Survey Records */}
      {confirmClearAll ? (
        <div className="alert alert--error" role="alert">
          <div>
            <strong>Xác nhận xóa toàn bộ dữ liệu đo cục bộ?</strong> Thao tác sẽ
            xóa {store.points.length} điểm đo và {store.geometries.length}{' '}
            đường/đa giác trong IndexedDB (không ảnh hưởng thiết lập giao diện
            Sáng/Tối).
          </div>
          <div className="inline-actions">
            <button
              type="button"
              className="btn btn--danger btn--sm"
              onClick={() => void handleClearAllConfirmed()}
            >
              Xóa toàn bộ
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => setConfirmClearAll(false)}
            >
              Hủy
            </button>
          </div>
        </div>
      ) : null}

      {/* CREATE / EDIT POINT FORM */}
      {editorOpen ? (
        <article className="panel" aria-labelledby="point-editor-heading">
          <div className="panel__head-row">
            <h2 id="point-editor-heading" className="panel__title">
              {editingPoint
                ? `Chỉnh sửa điểm đo: ${editingPoint.name}`
                : 'Tạo điểm đo mới'}
            </h2>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setEditorOpen(false);
                setEditingPoint(null);
              }}
            >
              Đóng
            </button>
          </div>
          {editingPoint ? (
            <p className="field-hint">
              Lưu ý toàn vẹn nguồn gốc: nếu bạn thay đổi tọa độ hoặc hệ quy chiếu,
              ứng dụng sẽ tính lại vị trí WGS 84 qua Phase 02 và hủy thông số sai
              số/thời điểm đo thiết bị cũ để tránh dữ liệu cũ không khớp.
            </p>
          ) : null}

          <form className="points-form" onSubmit={(e) => void handleSavePointForm(e)}>
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="pt-form-name" className="form-label">
                  Tên điểm đo *
                </label>
                <input
                  id="pt-form-name"
                  name="pointName"
                  type="text"
                  required
                  className="form-input"
                  placeholder="VD: Mốc khảo sát ĐHTL-01"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="pt-form-cat" className="form-label">
                  Phân loại
                </label>
                <select
                  id="pt-form-cat"
                  name="pointCategory"
                  className="form-input"
                  value={formCategory}
                  onChange={(e) =>
                    setFormCategory(e.target.value as SurveyPointCategory)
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
            </div>

            <div className="form-grid-3">
              <div className="form-field">
                <label htmlFor="pt-form-crs" className="form-label">
                  Hệ quy chiếu gốc (Phase 02) *
                </label>
                <select
                  id="pt-form-crs"
                  name="pointCrs"
                  className="form-input"
                  value={formCrsCode}
                  onChange={(e) => {
                    setFormCrsCode(e.target.value as RegisteredCrsCode);
                    setFormError(null);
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
                <label htmlFor="pt-form-first" className="form-label">
                  {formCrsPreset.kind === 'geographic'
                    ? 'Vĩ độ φ (độ thập phân) *'
                    : 'X — Northing / Bắc (m) *'}
                </label>
                <input
                  id="pt-form-first"
                  name="pointFirstCoord"
                  type="text"
                  inputMode="decimal"
                  required
                  className="form-input"
                  placeholder={
                    formCrsPreset.kind === 'geographic'
                      ? '21.0285'
                      : '2326345.312'
                  }
                  value={formFirstCoord}
                  onChange={(e) => setFormFirstCoord(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="pt-form-second" className="form-label">
                  {formCrsPreset.kind === 'geographic'
                    ? 'Kinh độ λ (độ thập phân) *'
                    : 'Y — Easting / Đông (m) *'}
                </label>
                <input
                  id="pt-form-second"
                  name="pointSecondCoord"
                  type="text"
                  inputMode="decimal"
                  required
                  className="form-input"
                  placeholder={
                    formCrsPreset.kind === 'geographic'
                      ? '105.8542'
                      : '588591.944'
                  }
                  value={formSecondCoord}
                  onChange={(e) => setFormSecondCoord(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-3">
              <div className="form-field">
                <label htmlFor="pt-form-height" className="form-label">
                  Độ cao (m — để trống nếu không đo)
                </label>
                <input
                  id="pt-form-height"
                  name="pointHeight"
                  type="text"
                  inputMode="decimal"
                  className="form-input"
                  placeholder="Để trống nếu không có"
                  value={formHeight}
                  onChange={(e) => setFormHeight(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="pt-form-htype" className="form-label">
                  Loại độ cao
                </label>
                <select
                  id="pt-form-htype"
                  name="pointHeightType"
                  className="form-input"
                  value={formHeightType}
                  onChange={(e) =>
                    setFormHeightType(e.target.value as VerticalHeightType)
                  }
                >
                  {Object.entries(HEIGHT_TYPE_LABELS_VI).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="pt-form-vref" className="form-label">
                  Hệ quy chiếu đứng / Mốc cao độ
                </label>
                <input
                  id="pt-form-vref"
                  name="pointVerticalRef"
                  type="text"
                  className="form-input"
                  placeholder="VD: Mốc thủy chuẩn cục bộ"
                  value={formVerticalRef}
                  onChange={(e) => setFormVerticalRef(e.target.value)}
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="pt-form-tags" className="form-label">
                  Thẻ (ngăn cách bằng dấu phẩy)
                </label>
                <input
                  id="pt-form-tags"
                  name="pointTags"
                  type="text"
                  className="form-input"
                  placeholder="VD: thực-tập, khu-A"
                  value={formTags}
                  onChange={(e) => setFormTags(e.target.value)}
                />
              </div>
              <div className="form-field">
                <label htmlFor="pt-form-desc" className="form-label">
                  Mô tả / Ghi chú
                </label>
                <input
                  id="pt-form-desc"
                  name="pointDescription"
                  type="text"
                  className="form-input"
                  placeholder="Ghi chú ngắn về điểm đo"
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                />
              </div>
            </div>

            {formNeedsExtrapConfirm ? (
              <label className="checkbox-inline">
                <input
                  id="pt-form-extrap"
                  name="allowExtrap"
                  type="checkbox"
                  checked={formAllowExtrap}
                  onChange={(e) => setFormAllowExtrap(e.target.checked)}
                />
                <span>
                  Cho phép ngoại suy học tập ngoài múi danh định (trong miền ổn
                  định số)
                </span>
              </label>
            ) : null}

            {formError ? (
              <p className="field-error" role="alert">
                {formError}
              </p>
            ) : null}

            <div className="inline-actions">
              <button type="submit" className="btn btn--primary">
                {editingPoint ? 'Lưu thay đổi' : 'Lưu điểm đo'}
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => {
                  setEditorOpen(false);
                  setEditingPoint(null);
                }}
              >
                Hủy
              </button>
            </div>
          </form>
        </article>
      ) : null}

      {/* IMPORT / EXPORT PANEL */}
      {exchangeOpen ? (
        <div className="exchange-grid">
          {/* IMPORT CARD */}
          <article className="panel" aria-labelledby="import-heading">
            <h2 id="import-heading" className="panel__title">
              Nhập dữ liệu cục bộ (CSV · GeoJSON · KML)
            </h2>
            <p className="field-hint">
              Xử lý 100% trong trình duyệt (≤ 5 MB, ≤ 2 000 đối tượng, ≤ 20 000
              đỉnh). Chính sách trùng lặp mặc định: luôn cấp ID mới, không ghi đè
              bản ghi cũ.
            </p>

            <div className="inline-actions">
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() =>
                  triggerLocalTextDownload(
                    'tlu-template-wgs84.csv',
                    CSV_TEMPLATE_WGS84,
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Tải mẫu CSV WGS 84
              </button>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() =>
                  triggerLocalTextDownload(
                    'tlu-template-vn2000-5897.csv',
                    CSV_TEMPLATE_VN2000_5897,
                    'text/csv;charset=utf-8',
                  )
                }
              >
                Tải mẫu CSV VN-2000 (EPSG:5897)
              </button>
            </div>

            <div className="form-grid-3">
              <div className="form-field">
                <label htmlFor="csv-delim" className="form-label">
                  Dấu tách cột CSV
                </label>
                <select
                  id="csv-delim"
                  name="csvDelimiter"
                  className="form-input"
                  value={csvDelimiter}
                  onChange={(e) =>
                    setCsvDelimiter(e.target.value as CsvDelimiter)
                  }
                >
                  <option value=",">Dấu phẩy (,) — chuẩn RFC 4180</option>
                  <option value=";">Dấu chấm phẩy (;)</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="csv-dec" className="form-label">
                  Dấu thập phân CSV
                </label>
                <select
                  id="csv-dec"
                  name="csvDecimalSep"
                  className="form-input"
                  value={csvDecimalSep}
                  onChange={(e) =>
                    setCsvDecimalSep(e.target.value as CsvDecimalSeparator)
                  }
                >
                  <option value=".">Dấu chấm (.) — chuẩn máy tính</option>
                  <option value=",">Dấu phẩy (,) — cần tách cột bằng ;</option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="csv-fallback-crs" className="form-label">
                  CRS mặc định nếu CSV thiếu cột crs
                </label>
                <select
                  id="csv-fallback-crs"
                  name="csvFallbackCrs"
                  className="form-input"
                  value={csvFallbackCrs}
                  onChange={(e) => setCsvFallbackCrs(e.target.value)}
                >
                  <option value="">Bắt buộc có cột crs (không đoán)</option>
                  {SUPPORTED_CRS_LIST.map((preset) => (
                    <option key={preset.code} value={preset.code}>
                      {preset.code} — {preset.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="btn btn--secondary file-picker-btn">
              Chọn tệp .csv / .geojson / .kml để xem trước
              <input
                id="points-import-file"
                name="pointsImportFile"
                type="file"
                accept=".csv,.geojson,.json,.kml"
                className="sr-only"
                onChange={(e) => void handleFileImportChange(e)}
              />
            </label>

            {importPreview ? (
              <div className="import-preview-card" role="region" aria-label="Bản xem trước nhập tệp">
                <p>
                  <strong>{importPreview.fileName}</strong> (
                  {importPreview.format.toUpperCase()} ·{' '}
                  {(importPreview.fileSizeBytes / 1024).toFixed(1)} KB)
                </p>
                <p>Hệ quy chiếu đề xuất: {importPreview.proposedCrsSummaryVi}</p>
                <p>
                  Hợp lệ:{' '}
                  <strong>{importPreview.acceptedPoints.length}</strong> điểm,{' '}
                  <strong>{importPreview.acceptedGeometries.length}</strong>{' '}
                  đường/đa giác ({importPreview.totalVertexCount} đỉnh) · Bị từ
                  chối: <strong>{importPreview.rejectedItems.length}</strong>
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
                {importPreview.duplicateWarningsVi.slice(0, 5).map((w) => (
                  <p key={w} className="field-hint">
                    ℹ {w}
                  </p>
                ))}
                {importPreview.rejectedItems.length > 0 ? (
                  <ul className="compact-list">
                    {importPreview.rejectedItems.slice(0, 6).map((item) => (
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
                      id="points-confirm-import-special"
                      name="confirmImportSpecial"
                      type="checkbox"
                      checked={confirmImportSpecial}
                      onChange={(e) =>
                        setConfirmImportSpecial(e.target.checked)
                      }
                    />
                    <span>
                      Tôi xác nhận bỏ qua các dòng/đối tượng bị lỗi hoặc cao độ Z
                      chưa kiểm chứng và nhập các mục hợp lệ.
                    </span>
                  </label>
                ) : null}
                <div className="inline-actions">
                  {importPreview.ok ? (
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => void handleCommitImport()}
                    >
                      Xác nhận lưu lô nhập
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setImportPreview(null)}
                  >
                    Hủy xem trước
                  </button>
                </div>
              </div>
            ) : null}
          </article>

          {/* EXPORT CARD */}
          <article className="panel" aria-labelledby="export-heading">
            <h2 id="export-heading" className="panel__title">
              Xuất dữ liệu cục bộ
            </h2>
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="exp-format" className="form-label">
                  Định dạng xuất
                </label>
                <select
                  id="exp-format"
                  name="exportFormat"
                  className="form-input"
                  value={exportFormat}
                  onChange={(e) =>
                    setExportFormat(e.target.value as ExchangeFormat)
                  }
                >
                  <option value="geojson">
                    GeoJSON (RFC 7946 — Điểm, Đường &amp; Đa giác)
                  </option>
                  <option value="kml">
                    KML 2.2 an toàn (2D clampToGround — Điểm, Đường &amp; Đa giác)
                  </option>
                  <option value="csv">
                    CSV chuẩn RFC 4180 (Chỉ Điểm đo — giữ tọa độ gốc &amp; WGS 84)
                  </option>
                </select>
              </div>
              <div className="form-field">
                <label htmlFor="exp-scope" className="form-label">
                  Phạm vi dữ liệu xuất
                </label>
                <select
                  id="exp-scope"
                  name="exportScope"
                  className="form-input"
                  value={exportScope}
                  onChange={(e) =>
                    setExportScope(e.target.value as 'all' | 'selected')
                  }
                >
                  <option value="all">
                    Toàn bộ ({store.points.length} điểm, {store.geometries.length}{' '}
                    đường/đa giác)
                  </option>
                  <option value="selected">
                    Chỉ mục đang chọn ({selectedPointIds.size} điểm,{' '}
                    {selectedGeometryIds.size} đường/đa giác)
                  </option>
                </select>
              </div>
            </div>

            <div className="export-preview-box" role="note">
              <p>
                <strong>Tóm tắt trước khi tải xuống:</strong>{' '}
                {exportFormat === 'csv'
                  ? `${exportTargets.points.length} điểm đo (không trải phẳng đường/đa giác sang CSV)`
                  : `${exportTargets.points.length} điểm đo & ${exportTargets.geometries.length} đường/đa giác`}
              </p>
              <p>
                <strong>Hệ quy chiếu xuất:</strong>{' '}
                {exportFormat === 'csv'
                  ? 'Giữ nguyên tọa độ gốc + kèm tọa độ WGS 84 (EPSG:4326, chuyển đổi học thuật EPSG:6960 nếu nguồn là VN-2000). Ô văn bản được bảo vệ chống formula injection.'
                  : exportFormat === 'geojson'
                    ? 'WGS 84 (EPSG:4326) 2D [kinh độ, vĩ độ] theo RFC 7946 (vòng ngoài Polygon ngược chiều kim đồng hồ); tọa độ gốc lưu trong properties.'
                    : 'WGS 84 (EPSG:4326) 2D clampToGround phục vụ hiển thị (không ngụ ý hệ cao độ quốc gia; một số siêu dữ liệu mở rộng lưu trong ExtendedData).'}
              </p>
              <p className="field-hint">
                Lưu ý quyền riêng tư: Tệp xuất có thể chứa tọa độ vị trí chi tiết
                và chỉ được tạo cục bộ khi bạn nhấn nút bên dưới.
              </p>
            </div>

            <button
              type="button"
              className="btn btn--primary"
              onClick={handleRunExport}
            >
              Tải xuống tệp {exportFormat.toUpperCase()}
            </button>
          </article>
        </div>
      ) : null}

      {/* DATASET SUB-TABS: Points vs LineStrings/Polygons */}
      <div className="calc-tablist" role="tablist" aria-label="Phân loại bảng dữ liệu cục bộ">
        <button
          id="tab-saved-points"
          type="button"
          role="tab"
          aria-selected={activeTab === 'points'}
          className={
            activeTab === 'points' ? 'calc-tab calc-tab--active' : 'calc-tab'
          }
          onClick={() => setActiveTab('points')}
        >
          Điểm đo ({store.points.length})
        </button>
        <button
          id="tab-saved-geometries"
          type="button"
          role="tab"
          aria-selected={activeTab === 'geometries'}
          className={
            activeTab === 'geometries'
              ? 'calc-tab calc-tab--active'
              : 'calc-tab'
          }
          onClick={() => setActiveTab('geometries')}
        >
          Đường &amp; Đa giác ({store.geometries.length})
        </button>
      </div>

      {/* POINTS LIST TAB */}
      {activeTab === 'points' ? (
        <article className="panel" aria-label="Danh sách điểm đo cục bộ">
          <div className="filter-bar">
            <div className="form-field">
              <label htmlFor="pts-search" className="form-label">
                Tìm kiếm điểm đo
              </label>
              <input
                id="pts-search"
                name="pointsSearch"
                type="search"
                className="form-input"
                placeholder="Tìm theo tên, mã CRS, thẻ, ghi chú..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="form-field">
              <label htmlFor="pts-cat-filter" className="form-label">
                Lọc phân loại
              </label>
              <select
                id="pts-cat-filter"
                name="pointsCategoryFilter"
                className="form-input"
                value={categoryFilter}
                onChange={(e) =>
                  setCategoryFilter(
                    e.target.value as 'all' | SurveyPointCategory,
                  )
                }
              >
                <option value="all">Tất cả phân loại</option>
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
              <label htmlFor="pts-sort" className="form-label">
                Sắp xếp
              </label>
              <select
                id="pts-sort"
                name="pointsSort"
                className="form-input"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
              >
                <option value="updated_desc">Mới cập nhật nhất</option>
                <option value="name_asc">Tên A → Z</option>
                <option value="name_desc">Tên Z → A</option>
                <option value="crs_asc">Hệ quy chiếu gốc</option>
              </select>
            </div>
          </div>

          {store.loading ? (
            <p className="field-hint">Đang tải dữ liệu cục bộ...</p>
          ) : filteredPoints.length === 0 ? (
            <div className="empty-state">
              <p>
                {store.points.length === 0
                  ? 'Chưa có điểm đo nào được lưu cục bộ. Hãy nhấn "+ Tạo điểm đo mới", "Nạp dữ liệu thực hành mẫu", hoặc vẽ/nhập điểm trên màn hình 5. Bản đồ.'
                  : 'Không tìm thấy điểm đo phù hợp với bộ lọc hiện tại.'}
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>
                      <input
                        id="select-all-points"
                        name="selectAllPoints"
                        type="checkbox"
                        aria-label="Chọn tất cả điểm đang hiển thị"
                        checked={
                          filteredPoints.length > 0 &&
                          filteredPoints.every((p) => selectedPointIds.has(p.id))
                        }
                        onChange={handleToggleSelectAllVisiblePoints}
                      />
                    </th>
                    <th>Tên &amp; Nguồn gốc</th>
                    <th>Tọa độ gốc (CRS)</th>
                    <th>WGS 84 (Bản đồ)</th>
                    <th>Cao độ / Sai số</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPoints.map((pt) => (
                    <tr key={pt.id}>
                      <td>
                        <input
                          id={`select-pt-${pt.id}`}
                          name={`selectPt_${pt.id}`}
                          type="checkbox"
                          aria-label={`Chọn điểm ${pt.name}`}
                          checked={selectedPointIds.has(pt.id)}
                          onChange={() => handleToggleSelectPoint(pt.id)}
                        />
                      </td>
                      <td>
                        <strong>{pt.name}</strong>
                        <div className="cell-badges">
                          <span className="pill pill--outline">
                            {SURVEY_POINT_CATEGORY_LABELS_VI[pt.category]}
                          </span>
                          {pt.isSyntheticExample ? (
                            <span className="pill pill--teal">Mẫu tổng hợp</span>
                          ) : null}
                        </div>
                        <div className="field-hint">
                          {SURVEY_POINT_PROVENANCE_LABELS_VI[pt.provenance]}
                        </div>
                        {pt.tags.length > 0 ? (
                          <div className="field-hint">
                            Thẻ: {pt.tags.join(', ')}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        <code>{pt.original.crsCode}</code>
                        <div className="mono-small">
                          {pt.original.kind === 'geographic'
                            ? `φ=${formatDecimalDegrees(pt.original.latitudeDeg, 6)}°, λ=${formatDecimalDegrees(pt.original.longitudeDeg, 6)}°`
                            : `X=${pt.original.northingM.toFixed(3)} m, Y=${pt.original.eastingM.toFixed(3)} m`}
                        </div>
                      </td>
                      <td className="mono-small">
                        φ={formatDecimalDegrees(pt.wgs84.latitudeDeg, 6)}°
                        <br />
                        λ={formatDecimalDegrees(pt.wgs84.longitudeDeg, 6)}°
                        {pt.wgs84.operationCode ? (
                          <div className="field-hint">
                            qua {pt.wgs84.operationCode}
                          </div>
                        ) : null}
                      </td>
                      <td>
                        {pt.heightMeters !== null
                          ? `${pt.heightMeters.toFixed(3)} m (${pt.heightType})`
                          : 'Cao độ: —'}
                        <div className="field-hint">
                          {pt.horizontalAccuracyMeters !== null
                            ? `Sai số ngang: ±${pt.horizontalAccuracyMeters.toFixed(1)} m`
                            : 'Sai số: —'}
                        </div>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="btn btn--secondary btn--xs"
                            onClick={() => handleLocatePoint(pt)}
                          >
                            Xem bản đồ
                          </button>
                          <button
                            type="button"
                            className="btn btn--ghost btn--xs"
                            onClick={() => openEditForm(pt)}
                          >
                            Sửa
                          </button>
                          {confirmDeletePointId === pt.id ? (
                            <>
                              <button
                                type="button"
                                className="btn btn--danger btn--xs"
                                onClick={async () => {
                                  const res = await store.deletePoint(pt.id);
                                  setConfirmDeletePointId(null);
                                  setStatusNotice({
                                    kind: res.ok ? 'info' : 'error',
                                    text: res.ok
                                      ? `Đã xóa điểm "${pt.name}".`
                                      : res.messageVi,
                                  });
                                }}
                              >
                                Xác nhận
                              </button>
                              <button
                                type="button"
                                className="btn btn--ghost btn--xs"
                                onClick={() => setConfirmDeletePointId(null)}
                              >
                                Hủy
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="btn btn--ghost btn--xs"
                              onClick={() => setConfirmDeletePointId(pt.id)}
                            >
                              Xóa
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </article>
      ) : (
        /* GEOMETRIES LIST TAB */
        <article className="panel" aria-label="Danh sách đường và đa giác đã lưu">
          {editingGeometry ? (
            <form
              className="save-box"
              style={{ marginBottom: '0.9rem' }}
              onSubmit={(e) => void handleSaveGeometryForm(e)}
            >
              <div className="panel__head-row">
                <h2 className="panel__title">
                  Chỉnh sửa{' '}
                  {editingGeometry.kind === 'LineString'
                    ? 'đường đo'
                    : 'đa giác'}
                  : {editingGeometry.name}
                </h2>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => {
                    setEditingGeometry(null);
                    setGeomFormError(null);
                  }}
                >
                  Đóng
                </button>
              </div>
              <p className="field-hint">
                Mọi chỉnh sửa đỉnh đều được kiểm tra hợp lệ hình học (từ chối đa
                giác tự cắt / thiếu đỉnh) và tính lại theo công cụ Phase 03. Nếu
                hủy hoặc không hợp lệ, hình học cũ được giữ nguyên.
              </p>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="geom-form-name" className="form-label">
                    Tên đối tượng *
                  </label>
                  <input
                    id="geom-form-name"
                    name="geometryName"
                    type="text"
                    required
                    className="form-input"
                    value={geomFormName}
                    onChange={(e) => setGeomFormName(e.target.value)}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="geom-form-tags" className="form-label">
                    Thẻ (ngăn cách dấu phẩy)
                  </label>
                  <input
                    id="geom-form-tags"
                    name="geometryTags"
                    type="text"
                    className="form-input"
                    value={geomFormTags}
                    onChange={(e) => setGeomFormTags(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <label htmlFor="geom-form-mode" className="form-label">
                    Phương pháp đo
                  </label>
                  <select
                    id="geom-form-mode"
                    name="geometryMeasurementMode"
                    className="form-input"
                    value={geomFormMode}
                    onChange={(e) =>
                      setGeomFormMode(
                        e.target.value as SurveyGeometryMeasurementMode,
                      )
                    }
                  >
                    <option value="wgs84_geodesic">
                      Ellipsoid WGS 84 (GeographicLib — mặc định)
                    </option>
                    <option value="projected_planar">
                      Lưới chiếu phẳng 2D (CRS Phase 02)
                    </option>
                  </select>
                </div>
                {geomFormMode === 'projected_planar' ? (
                  <div className="form-field">
                    <label htmlFor="geom-form-crs" className="form-label">
                      Hệ tọa độ phẳng đo
                    </label>
                    <select
                      id="geom-form-crs"
                      name="geometryPlanarCrs"
                      className="form-input"
                      value={geomFormPlanarCrs}
                      onChange={(e) =>
                        setGeomFormPlanarCrs(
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
                ) : (
                  <div className="form-field">
                    <label htmlFor="geom-form-desc" className="form-label">
                      Mô tả / Ghi chú
                    </label>
                    <input
                      id="geom-form-desc"
                      name="geometryDescription"
                      type="text"
                      className="form-input"
                      value={geomFormDesc}
                      onChange={(e) => setGeomFormDesc(e.target.value)}
                    />
                  </div>
                )}
              </div>
              {geomFormMode === 'projected_planar' ? (
                <div className="form-field">
                  <label htmlFor="geom-form-desc-planar" className="form-label">
                    Mô tả / Ghi chú
                  </label>
                  <input
                    id="geom-form-desc-planar"
                    name="geometryDescriptionPlanar"
                    type="text"
                    className="form-input"
                    value={geomFormDesc}
                    onChange={(e) => setGeomFormDesc(e.target.value)}
                  />
                </div>
              ) : null}
              <div className="form-field">
                <label htmlFor="geom-form-vertices" className="form-label">
                  Danh sách đỉnh WGS 84 (mỗi dòng 1 đỉnh: vĩ độ φ, kinh độ λ)
                </label>
                <textarea
                  id="geom-form-vertices"
                  name="geometryVertices"
                  rows={5}
                  className="form-input textarea-mono"
                  value={geomFormVerticesText}
                  onChange={(e) => setGeomFormVerticesText(e.target.value)}
                />
              </div>
              {geomFormError ? (
                <p className="field-error" role="alert">
                  {geomFormError}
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
                    setEditingGeometry(null);
                    setGeomFormError(null);
                  }}
                >
                  Hủy
                </button>
              </div>
            </form>
          ) : null}
          {store.geometries.length === 0 ? (
            <div className="empty-state">
              <p>
                Chưa có đường (LineString) hoặc đa giác (Polygon) nào được lưu.
                Hãy vẽ trên màn hình <strong>5. Bản đồ</strong>, nạp dữ liệu thực
                hành mẫu hoặc nhập GeoJSON/KML.
              </p>
            </div>
          ) : (
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Chọn</th>
                    <th>Tên &amp; Loại hình học</th>
                    <th>Số đỉnh &amp; Nguồn</th>
                    <th>Kết quả đo (Phase 03)</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {store.geometries.map((geom) => {
                    const measured = measureSurveyGeometry({
                      kind: geom.kind,
                      verticesWgs84: geom.verticesWgs84,
                      measurementMode: geom.measurementMode,
                      planarCrsCode: geom.planarCrsCode,
                    });
                    return (
                      <tr key={geom.id}>
                        <td>
                          <input
                            id={`select-geom-${geom.id}`}
                            name={`selectGeom_${geom.id}`}
                            type="checkbox"
                            aria-label={`Chọn đối tượng ${geom.name}`}
                            checked={selectedGeometryIds.has(geom.id)}
                            onChange={() => handleToggleSelectGeometry(geom.id)}
                          />
                        </td>
                        <td>
                          <strong>{geom.name}</strong>
                          <div className="cell-badges">
                            <span className="pill pill--outline">
                              {geom.kind === 'LineString'
                                ? 'Đường (LineString)'
                                : 'Đa giác (Polygon)'}
                            </span>
                            {geom.isSyntheticExample ? (
                              <span className="pill pill--teal">Mẫu tổng hợp</span>
                            ) : null}
                          </div>
                        </td>
                        <td>
                          {geom.verticesWgs84.length} đỉnh
                          <div className="field-hint">
                            {SURVEY_GEOMETRY_PROVENANCE_LABELS_VI[geom.provenance]}
                          </div>
                        </td>
                        <td>
                          {measured.ok ? (
                            measured.value.kind === 'LineString' ? (
                              <div>
                                <strong>
                                  {measured.value.totalLengthMeters.toFixed(3)} m
                                </strong>
                                <div className="field-hint">
                                  {measured.value.methodLabelVi}
                                </div>
                              </div>
                            ) : (
                              <div>
                                <strong>
                                  {measured.value.areaSqM.toFixed(3)} m²
                                </strong>{' '}
                                · CV {measured.value.perimeterMeters.toFixed(3)} m
                                <div className="field-hint">
                                  {measured.value.methodLabelVi}
                                </div>
                              </div>
                            )
                          ) : (
                            <span className="field-error">
                              {measured.messageVi}
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn btn--secondary btn--xs"
                              onClick={() => handleLocateGeometry(geom)}
                            >
                              Xem bản đồ
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--xs"
                              onClick={() => openEditGeometryForm(geom)}
                            >
                              Sửa
                            </button>
                            {confirmDeleteGeomId === geom.id ? (
                              <>
                                <button
                                  type="button"
                                  className="btn btn--danger btn--xs"
                                  onClick={async () => {
                                    const res = await store.deleteGeometry(
                                      geom.id,
                                    );
                                    setConfirmDeleteGeomId(null);
                                    setStatusNotice({
                                      kind: res.ok ? 'info' : 'error',
                                      text: res.ok
                                        ? `Đã xóa "${geom.name}".`
                                        : res.messageVi,
                                    });
                                  }}
                                >
                                  Xác nhận
                                </button>
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--xs"
                                  onClick={() => setConfirmDeleteGeomId(null)}
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                className="btn btn--ghost btn--xs"
                                onClick={() => setConfirmDeleteGeomId(geom.id)}
                              >
                                Xóa
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>
      )}
    </section>
  );
}
