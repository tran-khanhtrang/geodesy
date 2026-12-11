import {
  computePlanarDistanceAndAzimuth,
  computePlanarPolygon,
  computeWgs84GeodesicPolygon,
  getCrsPreset,
  solveWgs84GeodesicDirect,
  solveWgs84GeodesicInverse,
  transformCoordinates,
  type NamedProjectedPair,
  type PlanarPointMeters,
  type PolygonOrientation,
  type RegisteredCrsCode,
} from '../geodesy/index.ts';
import {
  SURVEY_DATA_SCHEMA_VERSION,
} from '../../domain/models/surveyPoint.ts';
import type {
  SurveyGeometryKind,
  SurveyGeometryMeasurementMode,
  SurveyGeometryRecord,
  Wgs84LonLat,
} from '../../domain/models/surveyGeometry.ts';
import { normalizeTags } from './pointFactory.ts';
import { parseDecimalDegreeInput } from '../validation/decimalInput.ts';

export interface LineSegmentMeasurement {
  readonly segmentIndex: number;
  readonly lengthMeters: number;
  readonly initialAzimuthDeg: number | null;
}

export interface LineMeasurementSummary {
  readonly kind: 'LineString';
  readonly measurementMode: SurveyGeometryMeasurementMode;
  readonly methodLabelVi: string;
  readonly crsLabelVi: string;
  readonly vertexCount: number;
  readonly totalLengthMeters: number;
  readonly totalLengthKm: number;
  readonly firstSegmentInitialAzimuthDeg: number | null;
  readonly segments: readonly LineSegmentMeasurement[];
  readonly warningsVi: readonly string[];
  readonly notesVi: readonly string[];
}

export interface PolygonMeasurementSummary {
  readonly kind: 'Polygon';
  readonly measurementMode: SurveyGeometryMeasurementMode;
  readonly methodLabelVi: string;
  readonly crsLabelVi: string;
  readonly vertexCount: number;
  readonly perimeterMeters: number;
  readonly perimeterKm: number;
  readonly areaSqM: number;
  readonly signedAreaSqM: number;
  readonly areaHectares: number;
  readonly areaSqKm: number;
  readonly orientation: PolygonOrientation;
  readonly warningsVi: readonly string[];
  readonly notesVi: readonly string[];
}

export type GeometryMeasurementSummary =
  | LineMeasurementSummary
  | PolygonMeasurementSummary;

export type GeometryMeasurementOutcome =
  | { readonly ok: true; readonly value: GeometryMeasurementSummary }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid_geometry'
        | 'unsupported_crs'
        | 'out_of_scope'
        | 'self_intersection'
        | 'transform_failed';
      readonly messageVi: string;
    };

export const SUPPORTED_PLANAR_MEASUREMENT_CRS: readonly RegisteredCrsCode[] = [
  'EPSG:5897',
  'EPSG:9209',
  'EPSG:3405',
  'EPSG:3406',
  'EPSG:32648',
  'EPSG:32649',
] as const;

export function isSupportedPlanarMeasurementCrs(
  code: string | null | undefined,
): code is RegisteredCrsCode {
  if (!code) {
    return false;
  }
  return (SUPPORTED_PLANAR_MEASUREMENT_CRS as readonly string[]).includes(code);
}

/**
 * Normalizes a polygon vertex list to an open ring (strips trailing closing vertex if identical to first).
 */
export function normalizeOpenPolygonRing(
  vertices: readonly Wgs84LonLat[],
): readonly Wgs84LonLat[] {
  if (vertices.length >= 2) {
    const first = vertices[0]!;
    const last = vertices[vertices.length - 1]!;
    if (first[0] === last[0] && first[1] === last[1]) {
      return vertices.slice(0, -1);
    }
  }
  return vertices;
}

function validateWgs84Vertices(
  vertices: readonly Wgs84LonLat[],
): string | null {
  for (let i = 0; i < vertices.length; i += 1) {
    const v = vertices[i]!;
    if (!Number.isFinite(v[0]) || !Number.isFinite(v[1])) {
      return `Đỉnh #${i + 1} chứa giá trị tọa độ không hữu hạn.`;
    }
    if (v[0] < -180 || v[0] > 180 || v[1] < -90 || v[1] > 90) {
      return `Đỉnh #${i + 1} (${v[1]}°, ${v[0]}°) nằm ngoài miền địa lý hợp lệ.`;
    }
  }
  return null;
}

function hasAtLeastNDistinctVertices(
  vertices: readonly Wgs84LonLat[],
  minDistinct: number,
): boolean {
  const unique = new Set<string>();
  for (const [lon, lat] of vertices) {
    unique.add(`${lon},${lat}`);
    if (unique.size >= minDistinct) {
      return true;
    }
  }
  return false;
}

function projectVerticesToPlanar(
  vertices: readonly Wgs84LonLat[],
  crsCode: RegisteredCrsCode,
  allowEducationalExtrapolation: boolean,
):
  | {
      readonly ok: true;
      readonly points: readonly PlanarPointMeters[];
      readonly warningsVi: readonly string[];
    }
  | { readonly ok: false; readonly messageVi: string } {
  const points: PlanarPointMeters[] = [];
  const warningSet = new Set<string>();
  for (let i = 0; i < vertices.length; i += 1) {
    const [lon, lat] = vertices[i]!;
    const tr = transformCoordinates({
      sourceCrsCode: 'EPSG:4326',
      targetCrsCode: crsCode,
      input: { kind: 'geographic', latitudeDeg: lat, longitudeDeg: lon },
      allowEducationalExtrapolation,
    });
    if (!tr.ok) {
      return {
        ok: false,
        messageVi: `Không thể chuyển đỉnh #${i + 1} sang hệ phẳng ${crsCode}: ${tr.messageVi}`,
      };
    }
    const out = tr.output as NamedProjectedPair;
    points.push({ northingM: out.northingM, eastingM: out.eastingM });
    for (const w of tr.warnings) {
      warningSet.add(w.messageVi);
    }
  }
  return { ok: true, points, warningsVi: [...warningSet] };
}

/**
 * Authoritative GIS measurement engine for LineString and simple Polygon features.
 * Reuses Phase 03 WGS 84 geodesic (default) or Phase 02 + Phase 03 same-CRS projected planar
 * calculations. NEVER calculates surveying distances or areas in Web Mercator EPSG:3857.
 */
export function measureSurveyGeometry(params: {
  readonly kind: SurveyGeometryKind;
  readonly verticesWgs84: readonly Wgs84LonLat[];
  readonly measurementMode?: SurveyGeometryMeasurementMode;
  readonly planarCrsCode?: string | null;
  readonly allowEducationalExtrapolation?: boolean;
}): GeometryMeasurementOutcome {
  const mode: SurveyGeometryMeasurementMode =
    params.measurementMode ?? 'wgs84_geodesic';
  const rawErr = validateWgs84Vertices(params.verticesWgs84);
  if (rawErr) {
    return { ok: false, code: 'invalid_geometry', messageVi: rawErr };
  }

  if (params.kind === 'LineString') {
    if (
      params.verticesWgs84.length < 2 ||
      !hasAtLeastNDistinctVertices(params.verticesWgs84, 2)
    ) {
      return {
        ok: false,
        code: 'invalid_geometry',
        messageVi: 'Đường đo (LineString) cần tối thiểu 2 đỉnh phân biệt.',
      };
    }

    if (mode === 'wgs84_geodesic') {
      const segments: LineSegmentMeasurement[] = [];
      let totalMeters = 0;
      const notesSet = new Set<string>([
        'Độ dài trắc địa 2D trên ellipsoid WGS 84 (GeographicLib / Karney); không phải khoảng cách nghiêng mặt đất hay có hiệu chỉnh địa hình.',
      ]);

      for (let i = 0; i < params.verticesWgs84.length - 1; i += 1) {
        const a = params.verticesWgs84[i]!;
        const b = params.verticesWgs84[i + 1]!;
        const inv = solveWgs84GeodesicInverse(
          { latitudeDeg: a[1], longitudeDeg: a[0] },
          { latitudeDeg: b[1], longitudeDeg: b[0] },
        );
        if (!inv.ok) {
          return {
            ok: false,
            code: 'invalid_geometry',
            messageVi: inv.messageVi,
          };
        }
        totalMeters += inv.value.distanceMeters;
        segments.push({
          segmentIndex: i + 1,
          lengthMeters: inv.value.distanceMeters,
          initialAzimuthDeg: inv.value.initialForwardAzimuthDeg,
        });
        for (const n of inv.value.notesVi) {
          notesSet.add(n);
        }
      }

      return {
        ok: true,
        value: {
          kind: 'LineString',
          measurementMode: 'wgs84_geodesic',
          methodLabelVi: 'Trắc địa trên ellipsoid WGS 84 (GeographicLib)',
          crsLabelVi: 'EPSG:4326 — WGS 84 (địa lý)',
          vertexCount: params.verticesWgs84.length,
          totalLengthMeters: totalMeters,
          totalLengthKm: totalMeters / 1000,
          firstSegmentInitialAzimuthDeg:
            segments[0]?.initialAzimuthDeg ?? null,
          segments,
          warningsVi: [],
          notesVi: [...notesSet],
        },
      };
    }

    // Optional planar projected mode (NEVER EPSG:3857)
    if (!isSupportedPlanarMeasurementCrs(params.planarCrsCode)) {
      return {
        ok: false,
        code: 'unsupported_crs',
        messageVi:
          'Đo phẳng bắt buộc chọn một hệ tọa độ phẳng chiếu được hỗ trợ ở Phase 02 (VN-2000 TM-3/UTM hoặc WGS 84 UTM). Không hỗ trợ đo phẳng trong EPSG:3857.',
      };
    }
    const preset = getCrsPreset(params.planarCrsCode)!;
    const projected = projectVerticesToPlanar(
      params.verticesWgs84,
      preset.code,
      params.allowEducationalExtrapolation ?? false,
    );
    if (!projected.ok) {
      return {
        ok: false,
        code: 'transform_failed',
        messageVi: projected.messageVi,
      };
    }

    const segments: LineSegmentMeasurement[] = [];
    let totalMeters = 0;
    for (let i = 0; i < projected.points.length - 1; i += 1) {
      const segRes = computePlanarDistanceAndAzimuth(
        projected.points[i]!,
        projected.points[i + 1]!,
        preset.code,
      );
      if (!segRes.ok) {
        return {
          ok: false,
          code: 'invalid_geometry',
          messageVi: segRes.messageVi,
        };
      }
      totalMeters += segRes.value.gridDistanceMeters;
      segments.push({
        segmentIndex: i + 1,
        lengthMeters: segRes.value.gridDistanceMeters,
        initialAzimuthDeg: segRes.value.forwardGridAzimuthDeg,
      });
    }

    return {
      ok: true,
      value: {
        kind: 'LineString',
        measurementMode: 'projected_planar',
        methodLabelVi: `Khoảng cách lưới chiếu phẳng (${preset.code})`,
        crsLabelVi: `${preset.code} — ${preset.name}`,
        vertexCount: params.verticesWgs84.length,
        totalLengthMeters: totalMeters,
        totalLengthKm: totalMeters / 1000,
        firstSegmentInitialAzimuthDeg: segments[0]?.initialAzimuthDeg ?? null,
        segments,
        warningsVi: projected.warningsVi,
        notesVi: [
          'Đây là chiều dài lưới chiếu phẳng 2D (grid distance) và góc định hướng lưới chiếu (grid azimuth), không phải khoảng cách mặt đất hay phương vị trắc địa thật.',
        ],
      },
    };
  }

  // Polygon measurement
  const openRing = normalizeOpenPolygonRing(params.verticesWgs84);
  if (openRing.length < 3 || !hasAtLeastNDistinctVertices(openRing, 3)) {
    return {
      ok: false,
      code: 'invalid_geometry',
      messageVi: 'Đa giác (Polygon) cần tối thiểu 3 đỉnh phân biệt.',
    };
  }

  if (mode === 'wgs84_geodesic') {
    const polyRes = computeWgs84GeodesicPolygon(
      openRing.map(([lon, lat]) => ({ latitudeDeg: lat, longitudeDeg: lon })),
    );
    if (!polyRes.ok) {
      return {
        ok: false,
        code:
          polyRes.code === 'self_intersection'
            ? 'self_intersection'
            : polyRes.code === 'out_of_scope'
              ? 'out_of_scope'
              : 'invalid_geometry',
        messageVi: polyRes.messageVi,
      };
    }

    return {
      ok: true,
      value: {
        kind: 'Polygon',
        measurementMode: 'wgs84_geodesic',
        methodLabelVi: 'Đa giác trắc địa trên ellipsoid WGS 84 (GeographicLib)',
        crsLabelVi: 'EPSG:4326 — WGS 84 (địa lý)',
        vertexCount: polyRes.value.vertexCount,
        perimeterMeters: polyRes.value.perimeterMeters,
        perimeterKm: polyRes.value.perimeterKm,
        areaSqM: polyRes.value.areaSqM,
        signedAreaSqM: polyRes.value.signedAreaSqM,
        areaHectares: polyRes.value.areaHectares,
        areaSqKm: polyRes.value.areaSqKm,
        orientation: polyRes.value.orientation,
        warningsVi: [],
        notesVi: polyRes.value.notesVi,
      },
    };
  }

  if (!isSupportedPlanarMeasurementCrs(params.planarCrsCode)) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi:
        'Đo diện tích/chu vi phẳng bắt buộc chọn một hệ tọa độ phẳng chiếu được hỗ trợ ở Phase 02. Không hỗ trợ đo phẳng trong EPSG:3857.',
    };
  }

  const preset = getCrsPreset(params.planarCrsCode)!;
  const projected = projectVerticesToPlanar(
    openRing,
    preset.code,
    params.allowEducationalExtrapolation ?? false,
  );
  if (!projected.ok) {
    return {
      ok: false,
      code: 'transform_failed',
      messageVi: projected.messageVi,
    };
  }

  const planarPoly = computePlanarPolygon(projected.points, preset.code);
  if (!planarPoly.ok) {
    return {
      ok: false,
      code:
        planarPoly.code === 'self_intersection'
          ? 'self_intersection'
          : 'invalid_geometry',
      messageVi: planarPoly.messageVi,
    };
  }

  return {
    ok: true,
    value: {
      kind: 'Polygon',
      measurementMode: 'projected_planar',
      methodLabelVi: `Chu vi & diện tích lưới chiếu phẳng (${preset.code})`,
      crsLabelVi: `${preset.code} — ${preset.name}`,
      vertexCount: planarPoly.value.vertexCount,
      perimeterMeters: planarPoly.value.perimeterMeters,
      perimeterKm: planarPoly.value.perimeterKm,
      areaSqM: planarPoly.value.areaSqM,
      signedAreaSqM: planarPoly.value.signedAreaSqM,
      areaHectares: planarPoly.value.areaHectares,
      areaSqKm: planarPoly.value.areaSqKm,
      orientation: planarPoly.value.orientation,
      warningsVi: projected.warningsVi,
      notesVi: planarPoly.value.notesVi,
    },
  };
}

/**
 * Optional display-only geodesic edge densification for rendering long segments on EPSG:3857
 * without altering stored canonical vertices or calculation outputs.
 */
export function densifyGeodesicPathForDisplay(
  verticesWgs84: readonly Wgs84LonLat[],
  closeRing: boolean,
  maxSegmentLengthM: number = 25_000,
): readonly Wgs84LonLat[] {
  if (verticesWgs84.length < 2) {
    return verticesWgs84;
  }
  const source: Wgs84LonLat[] = closeRing
    ? [...normalizeOpenPolygonRing(verticesWgs84), verticesWgs84[0]!]
    : [...verticesWgs84];

  const out: Wgs84LonLat[] = [source[0]!];
  for (let i = 0; i < source.length - 1; i += 1) {
    const a = source[i]!;
    const b = source[i + 1]!;
    const inv = solveWgs84GeodesicInverse(
      { latitudeDeg: a[1], longitudeDeg: a[0] },
      { latitudeDeg: b[1], longitudeDeg: b[0] },
    );
    if (
      inv.ok &&
      inv.value.distanceMeters > maxSegmentLengthM &&
      inv.value.initialForwardAzimuthDeg !== null
    ) {
      const steps = Math.min(
        64,
        Math.ceil(inv.value.distanceMeters / maxSegmentLengthM),
      );
      for (let s = 1; s < steps; s += 1) {
        const d = (inv.value.distanceMeters * s) / steps;
        const mid = solveWgs84GeodesicDirect(
          { latitudeDeg: a[1], longitudeDeg: a[0] },
          inv.value.initialForwardAzimuthDeg,
          d,
        );
        if (mid.ok) {
          out.push([mid.value.destination.longitudeDeg, mid.value.destination.latitudeDeg]);
        }
      }
    }
    out.push(b);
  }
  return out;
}

export interface UpdateSurveyGeometryInput {
  readonly name: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly verticesWgs84: readonly Wgs84LonLat[];
  readonly measurementMode: SurveyGeometryMeasurementMode;
  readonly planarCrsCode: string | null;
  readonly allowEducationalExtrapolation?: boolean;
  readonly nowIso?: string;
}

export type GeometryUpdateOutcome =
  | {
      readonly ok: true;
      readonly value: SurveyGeometryRecord;
      readonly measurement: GeometryMeasurementSummary;
      readonly verticesChanged: boolean;
    }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid_name'
        | 'invalid_geometry'
        | 'unsupported_crs'
        | 'out_of_scope'
        | 'self_intersection'
        | 'transform_failed';
      readonly messageVi: string;
    };

function vertexListsEqual(
  a: readonly Wgs84LonLat[],
  b: readonly Wgs84LonLat[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]![0] !== b[i]![0] || a[i]![1] !== b[i]![1]) {
      return false;
    }
  }
  return true;
}

/**
 * Safely validates and updates a saved LineString or Polygon record.
 * - Preserves the existing record completely on any validation failure (bow-tie, degenerate, unsupported CRS).
 * - Recomputes metrics via Phase 03/04 engines.
 * - Explicitly invalidates synthetic/imported provenance flags when vertices are edited.
 */
export function updateSurveyGeometryRecord(
  existing: SurveyGeometryRecord,
  patch: UpdateSurveyGeometryInput,
): GeometryUpdateOutcome {
  const cleanName = patch.name.trim();
  if (cleanName.length === 0 || cleanName.length > 120) {
    return {
      ok: false,
      code: 'invalid_name',
      messageVi: 'Tên đối tượng hình học không được để trống và không vượt quá 120 ký tự.',
    };
  }

  const normalizedVertices =
    existing.kind === 'Polygon'
      ? normalizeOpenPolygonRing(patch.verticesWgs84)
      : patch.verticesWgs84;

  const effectivePlanarCrs =
    patch.measurementMode === 'projected_planar' ? patch.planarCrsCode : null;

  const measured = measureSurveyGeometry({
    kind: existing.kind,
    verticesWgs84: normalizedVertices,
    measurementMode: patch.measurementMode,
    planarCrsCode: effectivePlanarCrs,
    allowEducationalExtrapolation: patch.allowEducationalExtrapolation,
  });

  if (!measured.ok) {
    return measured;
  }

  const verticesChanged = !vertexListsEqual(
    existing.verticesWgs84,
    normalizedVertices,
  );
  const nowIso = patch.nowIso ?? new Date().toISOString();

  return {
    ok: true,
    verticesChanged,
    measurement: measured.value,
    value: {
      ...existing,
      schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
      name: cleanName,
      description: patch.description.trim(),
      tags: normalizeTags(patch.tags),
      verticesWgs84: normalizedVertices,
      measurementMode: patch.measurementMode,
      planarCrsCode: effectivePlanarCrs,
      provenance: verticesChanged ? 'map_draw' : existing.provenance,
      isSyntheticExample: verticesChanged ? false : existing.isSyntheticExample,
      importedOriginalId: verticesChanged ? null : existing.importedOriginalId,
      updatedAtIso: nowIso,
    },
  };
}

/**
 * Formats WGS 84 vertices for editable text display: one vertex per line in
 * surveying geographic order `latitudeDeg, longitudeDeg` (φ, λ).
 */
export function formatWgs84VertexLines(
  verticesWgs84: readonly Wgs84LonLat[],
): string {
  return verticesWgs84.map(([lon, lat]) => `${lat}, ${lon}`).join('\n');
}

export type ParseVertexLinesOutcome =
  | { readonly ok: true; readonly verticesWgs84: readonly Wgs84LonLat[] }
  | { readonly ok: false; readonly messageVi: string };

/**
 * Parses lines of `latitudeDeg, longitudeDeg` (separated by comma, semicolon, tab, or whitespace)
 * into WGS 84 `[lon, lat]` tuples for geometry editing.
 */
export function parseWgs84VertexLines(raw: string): ParseVertexLinesOutcome {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length === 0) {
    return {
      ok: false,
      messageVi: 'Vui lòng nhập danh sách đỉnh (mỗi dòng 1 cặp vĩ độ φ, kinh độ λ).',
    };
  }

  const parsed: Wgs84LonLat[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]!;
    const rawParts =
      line.includes(';') || line.includes('\t')
        ? line.split(/[;\t]+/)
        : line.includes(',')
          ? line.split(/\s*,\s*/)
          : line.split(/\s+/);
    const parts = rawParts
      .map((p) => p.trim())
      .filter((p) => p.length > 0);
    if (parts.length !== 2) {
      return {
        ok: false,
        messageVi: `Dòng ${i + 1} ("${line}") phải gồm đúng 2 số: vĩ độ φ và kinh độ λ (ngăn cách bởi dấu phẩy, chấm phẩy hoặc khoảng trắng).`,
      };
    }
    const latRes = parseDecimalDegreeInput(parts[0]!, 'latitude');
    if (!latRes.ok) {
      return {
        ok: false,
        messageVi: `Dòng ${i + 1} — Vĩ độ φ: ${latRes.message}`,
      };
    }
    const lonRes = parseDecimalDegreeInput(parts[1]!, 'longitude');
    if (!lonRes.ok) {
      return {
        ok: false,
        messageVi: `Dòng ${i + 1} — Kinh độ λ: ${lonRes.message}`,
      };
    }
    parsed.push([lonRes.value, latRes.value]);
  }

  return { ok: true, verticesWgs84: parsed };
}
