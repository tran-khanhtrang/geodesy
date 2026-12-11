import {
  measureSurveyGeometry,
  normalizeOpenPolygonRing,
} from '../../core/gis/geometryMeasurement.ts';
import {
  createSurveyPointRecord,
  generateStableRecordId,
  normalizeTags,
} from '../../core/gis/pointFactory.ts';
import {
  SURVEY_DATA_SCHEMA_VERSION,
  type SurveyPointCategory,
  type SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';
import type {
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import {
  analyzeImportDuplicates,
  checkFileByteSizeLimit,
  EXCHANGE_LIMITS,
  getSafeObjectProperty,
  sanitizeImportedText,
  utf8ByteLength,
  type ImportPreviewResult,
  type ImportRejectedItem,
} from './types.ts';

export const TLU_GEOJSON_SCHEMA_VERSION = 'tlu_geodesy_geojson_v1';

export interface GeoJsonImportOptions {
  readonly fileName?: string;
  readonly existingPoints?: readonly SurveyPointRecord[];
  readonly existingGeometries?: readonly SurveyGeometryRecord[];
  readonly nowIso?: string;
}

function isLegacyNonWgs84Crs(crsField: unknown): string | null {
  if (crsField === undefined || crsField === null) {
    return null;
  }
  if (typeof crsField !== 'object') {
    return 'Trường `crs` không hợp lệ trong GeoJSON (RFC 7946 chỉ cho phép tọa độ địa lý WGS 84 [lon, lat]).';
  }
  const props = getSafeObjectProperty(
    crsField as Record<string, unknown>,
    'properties',
  );
  const nameRaw =
    props && typeof props === 'object'
      ? getSafeObjectProperty(props as Record<string, unknown>, 'name')
      : undefined;
  const name = typeof nameRaw === 'string' ? nameRaw.trim().toUpperCase() : '';
  const allowedWgs84LegacyNames = new Set([
    'URN:OGC:DEF:CRS:OGC:1.3:CRS84',
    'EPSG:4326',
    'URN:OGC:DEF:CRS:EPSG::4326',
  ]);
  if (!name || !allowedWgs84LegacyNames.has(name)) {
    return `GeoJSON khai báo trường \`crs\` cũ không tương thích RFC 7946 ("${name || 'không rõ'}"). Hãy chuyển dữ liệu sang WGS 84 (EPSG:4326, [kinh độ, vĩ độ]) trước khi nhập.`;
  }
  return null;
}

function parsePosition2D(
  pos: unknown,
):
  | { readonly ok: true; readonly coord: Wgs84LonLat; readonly hasZ: boolean }
  | { readonly ok: false; readonly reasonVi: string } {
  if (!Array.isArray(pos) || pos.length < 2) {
    return {
      ok: false,
      reasonVi: 'Vị trí GeoJSON phải là mảng [kinh độ, vĩ độ].',
    };
  }
  const lon = pos[0];
  const lat = pos[1];
  if (
    typeof lon !== 'number' ||
    typeof lat !== 'number' ||
    !Number.isFinite(lon) ||
    !Number.isFinite(lat)
  ) {
    return {
      ok: false,
      reasonVi: 'Tọa độ GeoJSON chứa giá trị không phải số hữu hạn.',
    };
  }
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    return {
      ok: false,
      reasonVi: `Tọa độ [${lon}, ${lat}] nằm ngoài miền WGS 84 [-180..180, -90..90] (có thể tệp đang ở hệ tọa độ phẳng mét hoặc bị tráo trục).`,
    };
  }
  let hasZ = false;
  if (pos.length > 2) {
    if (typeof pos[2] !== 'number' || !Number.isFinite(pos[2])) {
      return {
        ok: false,
        reasonVi: 'Thành phần tọa độ thứ 3 (Z) không phải số hữu hạn.',
      };
    }
    hasZ = true;
  }
  return { ok: true, coord: [lon, lat], hasZ };
}

function readSafeStringProp(
  props: Record<string, unknown>,
  key: string,
  maxLen: number = 300,
): string {
  const val = getSafeObjectProperty(props, key);
  if (typeof val === 'string') {
    return sanitizeImportedText(val, maxLen);
  }
  if (typeof val === 'number' && Number.isFinite(val)) {
    return String(val);
  }
  return '';
}

function readSafeCategory(props: Record<string, unknown>): SurveyPointCategory {
  const raw = readSafeStringProp(props, 'category', 40).toLowerCase();
  if (
    raw === 'survey_point' ||
    raw === 'monitoring_station' ||
    raw === 'sample_point' ||
    raw === 'other'
  ) {
    return raw;
  }
  return 'other';
}

function readSafeTags(props: Record<string, unknown>): readonly string[] {
  const raw = getSafeObjectProperty(props, 'tags');
  if (Array.isArray(raw)) {
    return normalizeTags(
      raw.filter((item): item is string => typeof item === 'string'),
    );
  }
  if (typeof raw === 'string') {
    return normalizeTags(raw.split(/[;,|]/));
  }
  return [];
}

/**
 * Computes signed 2D shoelace area in (lon, lat) space purely for RFC 7946 exterior ring winding
 * (RFC 7946 Section 3.1.6 requires counterclockwise exterior ring on export).
 */
function signedRingOrientation2D(openRing: readonly Wgs84LonLat[]): number {
  let sum = 0;
  for (let i = 0; i < openRing.length; i += 1) {
    const a = openRing[i]!;
    const b = openRing[(i + 1) % openRing.length]!;
    sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}

/**
 * Parses and validates local RFC 7946 GeoJSON (FeatureCollection or single Feature)
 * with Point, LineString, and simple Polygon (no holes, no Multi*, no legacy non-WGS84 crs).
 */
export function parseGeoJsonPreview(
  rawText: string,
  options: GeoJsonImportOptions = {},
): ImportPreviewResult {
  const fileName = options.fileName ?? 'import.geojson';
  const fileSizeBytes = utf8ByteLength(rawText);

  const sizeError = checkFileByteSizeLimit(fileSizeBytes);
  if (sizeError) {
    return {
      ok: false,
      format: 'geojson',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Vượt giới hạn kích thước',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: sizeError,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch (err) {
    return {
      ok: false,
      format: 'geojson',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Lỗi cú pháp JSON',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi:
        err instanceof Error
          ? `Tệp GeoJSON không phải JSON hợp lệ: ${err.message}`
          : 'Tệp GeoJSON không phải JSON hợp lệ.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      format: 'geojson',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Không hợp lệ',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: 'Đối tượng gốc GeoJSON phải là FeatureCollection hoặc Feature.',
    };
  }

  const root = parsed as Record<string, unknown>;
  const rootCrsError = isLegacyNonWgs84Crs(getSafeObjectProperty(root, 'crs'));
  if (rootCrsError) {
    return {
      ok: false,
      format: 'geojson',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'CRS không hợp lệ',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: rootCrsError,
    };
  }

  const rootType = getSafeObjectProperty(root, 'type');
  let rawFeatures: unknown[];
  if (rootType === 'FeatureCollection') {
    const feats = getSafeObjectProperty(root, 'features');
    if (!Array.isArray(feats)) {
      return {
        ok: false,
        format: 'geojson',
        fileName,
        fileSizeBytes,
        proposedCrsSummaryVi: 'Lỗi cấu trúc',
        acceptedPoints: [],
        acceptedGeometries: [],
        rejectedItems: [],
        warningsVi: [],
        duplicateWarningsVi: [],
        totalVertexCount: 0,
        hasIgnoredZCoordinates: false,
        fatalErrorVi: 'FeatureCollection phải có mảng `features`.',
      };
    }
    rawFeatures = feats;
  } else if (rootType === 'Feature') {
    rawFeatures = [root];
  } else {
    return {
      ok: false,
      format: 'geojson',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Không hỗ trợ',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: `Loại đối tượng GeoJSON "${String(rootType)}" không được hỗ trợ. Chỉ hỗ trợ FeatureCollection hoặc Feature (Point, LineString, Polygon đơn).`,
    };
  }

  if (rawFeatures.length > EXCHANGE_LIMITS.maxFeatures) {
    return {
      ok: false,
      format: 'geojson',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Vượt giới hạn đối tượng',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: `Số đối tượng (${rawFeatures.length}) vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxFeatures} đối tượng/tệp.`,
    };
  }

  const acceptedPoints: SurveyPointRecord[] = [];
  const acceptedGeometries: SurveyGeometryRecord[] = [];
  const rejectedItems: ImportRejectedItem[] = [];
  const warningsSet = new Set<string>();
  let totalVertexCount = 0;
  let hasIgnoredZCoordinates = false;
  const nowIso = options.nowIso ?? new Date().toISOString();

  for (let idx = 0; idx < rawFeatures.length; idx += 1) {
    const label = `Đối tượng #${idx + 1}`;
    const featRaw = rawFeatures[idx];
    if (!featRaw || typeof featRaw !== 'object' || Array.isArray(featRaw)) {
      rejectedItems.push({ indexLabel: label, reasonVi: 'Feature không hợp lệ.' });
      continue;
    }
    const feat = featRaw as Record<string, unknown>;
    const featCrsErr = isLegacyNonWgs84Crs(getSafeObjectProperty(feat, 'crs'));
    if (featCrsErr) {
      rejectedItems.push({ indexLabel: label, reasonVi: featCrsErr });
      continue;
    }

    const geometryRaw = getSafeObjectProperty(feat, 'geometry');
    if (
      !geometryRaw ||
      typeof geometryRaw !== 'object' ||
      Array.isArray(geometryRaw)
    ) {
      rejectedItems.push({
        indexLabel: label,
        reasonVi: 'Hình học trống (`geometry: null`) không được nhập.',
      });
      continue;
    }
    const geometry = geometryRaw as Record<string, unknown>;
    const geomType = getSafeObjectProperty(geometry, 'type');
    const coordsRaw = getSafeObjectProperty(geometry, 'coordinates');

    const propsRaw = getSafeObjectProperty(feat, 'properties');
    const props: Record<string, unknown> =
      propsRaw && typeof propsRaw === 'object' && !Array.isArray(propsRaw)
        ? (propsRaw as Record<string, unknown>)
        : {};

    const rawId = getSafeObjectProperty(feat, 'id');
    const importedOriginalId =
      typeof rawId === 'string' || typeof rawId === 'number'
        ? sanitizeImportedText(String(rawId), 120)
        : readSafeStringProp(props, 'source_id', 120) || null;

    const featureName =
      readSafeStringProp(props, 'name', 120) ||
      readSafeStringProp(props, 'title', 120) ||
      `${String(geomType)} #${idx + 1}`;
    const description = readSafeStringProp(props, 'description', 500);
    const tags = readSafeTags(props);

    if (geomType === 'Point') {
      totalVertexCount += 1;
      if (totalVertexCount > EXCHANGE_LIMITS.maxTotalVertices) {
        return {
          ok: false,
          format: 'geojson',
          fileName,
          fileSizeBytes,
          proposedCrsSummaryVi: 'Vượt giới hạn số đỉnh',
          acceptedPoints: [],
          acceptedGeometries: [],
          rejectedItems: [],
          warningsVi: [],
          duplicateWarningsVi: [],
          totalVertexCount,
          hasIgnoredZCoordinates,
          fatalErrorVi: `Tổng số đỉnh vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxTotalVertices} đỉnh/tệp.`,
        };
      }
      const pos = parsePosition2D(coordsRaw);
      if (!pos.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: pos.reasonVi });
        continue;
      }
      if (pos.hasZ) {
        hasIgnoredZCoordinates = true;
        warningsSet.add(
          'Tệp GeoJSON có chứa tọa độ thành phần thứ 3 (Z). Thành phần Z sẽ bị bỏ qua để không gán nhầm hệ cao độ chưa kiểm chứng.',
        );
      }

      const pt = createSurveyPointRecord({
        id: generateStableRecordId('pt'),
        name: featureName,
        category: readSafeCategory(props),
        description,
        tags,
        original: {
          kind: 'geographic',
          crsCode: 'EPSG:4326',
          latitudeDeg: pos.coord[1],
          longitudeDeg: pos.coord[0],
          unit: 'degree',
        },
        provenance: 'imported_geojson',
        isSyntheticExample: false,
        importedOriginalId,
        provenanceNoteVi: `Nhập cục bộ từ GeoJSON RFC 7946 "${fileName}" (${label}).`,
        nowIso,
      });
      if (!pt.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: pt.messageVi });
        continue;
      }
      acceptedPoints.push(pt.value);
      continue;
    }

    if (geomType === 'LineString') {
      if (!Array.isArray(coordsRaw) || coordsRaw.length < 2) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: 'LineString cần tối thiểu 2 đỉnh.',
        });
        continue;
      }
      totalVertexCount += coordsRaw.length;
      if (totalVertexCount > EXCHANGE_LIMITS.maxTotalVertices) {
        return {
          ok: false,
          format: 'geojson',
          fileName,
          fileSizeBytes,
          proposedCrsSummaryVi: 'Vượt giới hạn số đỉnh',
          acceptedPoints: [],
          acceptedGeometries: [],
          rejectedItems: [],
          warningsVi: [],
          duplicateWarningsVi: [],
          totalVertexCount,
          hasIgnoredZCoordinates,
          fatalErrorVi: `Tổng số đỉnh vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxTotalVertices} đỉnh/tệp.`,
        };
      }

      const vertices: Wgs84LonLat[] = [];
      let badReason: string | null = null;
      let sawZ = false;
      let sawNoZ = false;
      for (const item of coordsRaw) {
        const pos = parsePosition2D(item);
        if (!pos.ok) {
          badReason = pos.reasonVi;
          break;
        }
        if (pos.hasZ) sawZ = true;
        else sawNoZ = true;
        vertices.push(pos.coord);
      }
      if (badReason) {
        rejectedItems.push({ indexLabel: label, reasonVi: badReason });
        continue;
      }
      if (sawZ && sawNoZ) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: 'LineString trộn lẫn đỉnh 2D và 3D (mixed dimensions).',
        });
        continue;
      }
      if (sawZ) {
        hasIgnoredZCoordinates = true;
        warningsSet.add(
          'Tệp GeoJSON có chứa tọa độ thành phần thứ 3 (Z). Thành phần Z sẽ bị bỏ qua để không gán nhầm hệ cao độ chưa kiểm chứng.',
        );
      }

      const check = measureSurveyGeometry({
        kind: 'LineString',
        verticesWgs84: vertices,
        measurementMode: 'wgs84_geodesic',
      });
      if (!check.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: check.messageVi });
        continue;
      }

      acceptedGeometries.push({
        schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
        id: generateStableRecordId('geom'),
        name: featureName,
        kind: 'LineString',
        description,
        tags,
        verticesWgs84: vertices,
        measurementMode: 'wgs84_geodesic',
        planarCrsCode: null,
        provenance: 'imported_geojson',
        isSyntheticExample: false,
        importedOriginalId,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });
      continue;
    }

    if (geomType === 'Polygon') {
      if (!Array.isArray(coordsRaw) || coordsRaw.length === 0) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: 'Polygon không có vòng bao ngoài.',
        });
        continue;
      }
      if (coordsRaw.length > 1) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi:
            'Không hỗ trợ Polygon có lỗ thủng (inner rings / holes); chỉ hỗ trợ đa giác đơn 1 vòng ngoài.',
        });
        continue;
      }
      const outerRaw = coordsRaw[0];
      if (!Array.isArray(outerRaw) || outerRaw.length < 4) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi:
            'Vòng ngoài Polygon GeoJSON cần ít nhất 4 vị trí (tối thiểu 3 đỉnh phân biệt và khép về đỉnh đầu).',
        });
        continue;
      }
      totalVertexCount += outerRaw.length;
      if (totalVertexCount > EXCHANGE_LIMITS.maxTotalVertices) {
        return {
          ok: false,
          format: 'geojson',
          fileName,
          fileSizeBytes,
          proposedCrsSummaryVi: 'Vượt giới hạn số đỉnh',
          acceptedPoints: [],
          acceptedGeometries: [],
          rejectedItems: [],
          warningsVi: [],
          duplicateWarningsVi: [],
          totalVertexCount,
          hasIgnoredZCoordinates,
          fatalErrorVi: `Tổng số đỉnh vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxTotalVertices} đỉnh/tệp.`,
        };
      }

      const rawRing: Wgs84LonLat[] = [];
      let badReason: string | null = null;
      let sawZ = false;
      let sawNoZ = false;
      for (const item of outerRaw) {
        const pos = parsePosition2D(item);
        if (!pos.ok) {
          badReason = pos.reasonVi;
          break;
        }
        if (pos.hasZ) sawZ = true;
        else sawNoZ = true;
        rawRing.push(pos.coord);
      }
      if (badReason) {
        rejectedItems.push({ indexLabel: label, reasonVi: badReason });
        continue;
      }
      if (sawZ && sawNoZ) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: 'Polygon trộn lẫn đỉnh 2D và 3D (mixed dimensions).',
        });
        continue;
      }
      if (sawZ) {
        hasIgnoredZCoordinates = true;
        warningsSet.add(
          'Tệp GeoJSON có chứa tọa độ thành phần thứ 3 (Z). Thành phần Z sẽ bị bỏ qua để không gán nhầm hệ cao độ chưa kiểm chứng.',
        );
      }

      const first = rawRing[0]!;
      const last = rawRing[rawRing.length - 1]!;
      if (first[0] !== last[0] || first[1] !== last[1]) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi:
            'Vòng Polygon GeoJSON chưa khép kín (đỉnh cuối phải trùng đỉnh đầu theo RFC 7946).',
        });
        continue;
      }

      const openRing = normalizeOpenPolygonRing(rawRing);
      const check = measureSurveyGeometry({
        kind: 'Polygon',
        verticesWgs84: openRing,
        measurementMode: 'wgs84_geodesic',
      });
      if (!check.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: check.messageVi });
        continue;
      }

      acceptedGeometries.push({
        schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
        id: generateStableRecordId('geom'),
        name: featureName,
        kind: 'Polygon',
        description,
        tags,
        verticesWgs84: openRing,
        measurementMode: 'wgs84_geodesic',
        planarCrsCode: null,
        provenance: 'imported_geojson',
        isSyntheticExample: false,
        importedOriginalId,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });
      continue;
    }

    rejectedItems.push({
      indexLabel: label,
      reasonVi: `Loại hình học "${String(geomType)}" không được hỗ trợ ở Phase 04 (không hỗ trợ Multi* hoặc GeometryCollection).`,
    });
  }

  const duplicateWarningsVi = analyzeImportDuplicates(
    acceptedPoints,
    acceptedGeometries,
    options.existingPoints ?? [],
    options.existingGeometries ?? [],
  );

  return {
    ok: acceptedPoints.length > 0 || acceptedGeometries.length > 0,
    format: 'geojson',
    fileName,
    fileSizeBytes,
    proposedCrsSummaryVi: 'EPSG:4326 — WGS 84 (RFC 7946 [kinh độ, vĩ độ])',
    acceptedPoints,
    acceptedGeometries,
    rejectedItems,
    warningsVi: [...warningsSet],
    duplicateWarningsVi,
    totalVertexCount,
    hasIgnoredZCoordinates,
    fatalErrorVi:
      acceptedPoints.length === 0 && acceptedGeometries.length === 0
        ? 'Không có đối tượng hợp lệ nào trong tệp GeoJSON.'
        : undefined,
  };
}

/**
 * Serializes points and supported simple lines/polygons to RFC 7946 GeoJSON (2D WGS 84 [lon, lat]).
 * Enforces RFC 7946 counterclockwise exterior ring winding for Polygon export.
 */
export function exportFeaturesToGeoJson(
  points: readonly SurveyPointRecord[],
  geometries: readonly SurveyGeometryRecord[],
): string {
  const features: Array<Record<string, unknown>> = [];

  for (const pt of points) {
    features.push({
      type: 'Feature',
      id: pt.id,
      geometry: {
        type: 'Point',
        coordinates: [pt.wgs84.longitudeDeg, pt.wgs84.latitudeDeg],
      },
      properties: {
        schema_version: TLU_GEOJSON_SCHEMA_VERSION,
        source_id: pt.id,
        name: pt.name,
        category: pt.category,
        description: pt.description,
        tags: [...pt.tags],
        original_crs: pt.original.crsCode,
        original_coordinates:
          pt.original.kind === 'geographic'
            ? {
                kind: 'geographic',
                latitude_deg: pt.original.latitudeDeg,
                longitude_deg: pt.original.longitudeDeg,
              }
            : {
                kind: 'projected',
                northing_m: pt.original.northingM,
                easting_m: pt.original.eastingM,
                axis_convention: pt.original.surveyingXYConvention,
              },
        datum_operation: pt.wgs84.operationCode,
        height_m: pt.heightMeters,
        height_type: pt.heightMeters === null ? null : pt.heightType,
        vertical_reference: pt.verticalReference,
        horizontal_accuracy_m: pt.horizontalAccuracyMeters,
        observed_at_iso: pt.observedAtIso,
        provenance: pt.provenance,
        is_synthetic_example: pt.isSyntheticExample,
        geometry_dimension_note:
          '2D RFC 7946 WGS 84 [lon, lat]; height metadata (if any) kept in properties only without vertical datum conversion.',
      },
    });
  }

  for (const geom of geometries) {
    if (geom.kind === 'LineString') {
      features.push({
        type: 'Feature',
        id: geom.id,
        geometry: {
          type: 'LineString',
          coordinates: geom.verticesWgs84.map(([lon, lat]) => [lon, lat]),
        },
        properties: {
          schema_version: TLU_GEOJSON_SCHEMA_VERSION,
          source_id: geom.id,
          name: geom.name,
          description: geom.description,
          tags: [...geom.tags],
          measurement_mode: geom.measurementMode,
          planar_crs: geom.planarCrsCode,
          provenance: geom.provenance,
          is_synthetic_example: geom.isSyntheticExample,
        },
      });
    } else {
      const openRing = normalizeOpenPolygonRing(geom.verticesWgs84);
      // Enforce RFC 7946 counterclockwise exterior ring winding (signed area > 0 in lon/lat)
      const ccwOpen =
        signedRingOrientation2D(openRing) < 0
          ? [...openRing].reverse()
          : [...openRing];
      const closedRing = [...ccwOpen, ccwOpen[0]!].map(([lon, lat]) => [
        lon,
        lat,
      ]);

      features.push({
        type: 'Feature',
        id: geom.id,
        geometry: {
          type: 'Polygon',
          coordinates: [closedRing],
        },
        properties: {
          schema_version: TLU_GEOJSON_SCHEMA_VERSION,
          source_id: geom.id,
          name: geom.name,
          description: geom.description,
          tags: [...geom.tags],
          measurement_mode: geom.measurementMode,
          planar_crs: geom.planarCrsCode,
          provenance: geom.provenance,
          is_synthetic_example: geom.isSyntheticExample,
          ring_winding_policy: 'RFC 7946 exterior ring counterclockwise (2D)',
        },
      });
    }
  }

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      features,
    },
    null,
    2,
  );
}
