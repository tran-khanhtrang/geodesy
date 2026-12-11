import {
  getCrsPreset,
  transformCoordinates,
  type NamedCoordinatePair,
  type NamedGeographicPair,
} from '../geodesy/index.ts';
import type { VerticalHeightType } from '../../domain/models/crs.ts';
import {
  SURVEY_DATA_SCHEMA_VERSION,
  type CanonicalWgs84Position,
  type OriginalCoordinateRecord,
  type SurveyPointCategory,
  type SurveyPointProvenance,
  type SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';

export interface CreateSurveyPointInput {
  readonly id?: string;
  readonly name: string;
  readonly category: SurveyPointCategory;
  readonly description?: string;
  readonly tags?: readonly string[];
  readonly original: OriginalCoordinateRecord;
  readonly heightMeters?: number | null;
  readonly heightType?: VerticalHeightType;
  readonly verticalReference?: string | null;
  readonly horizontalAccuracyMeters?: number | null;
  readonly verticalAccuracyMeters?: number | null;
  readonly observedAtIso?: string | null;
  readonly provenance: SurveyPointProvenance;
  readonly isSyntheticExample?: boolean;
  readonly importedOriginalId?: string | null;
  readonly provenanceNoteVi?: string | null;
  readonly allowEducationalExtrapolation?: boolean;
  readonly nowIso?: string;
}

export interface UpdateSurveyPointInput {
  readonly name: string;
  readonly category: SurveyPointCategory;
  readonly description: string;
  readonly tags: readonly string[];
  readonly original: OriginalCoordinateRecord;
  readonly heightMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalReference: string | null;
  readonly allowEducationalExtrapolation?: boolean;
  readonly nowIso?: string;
}

export type PointFactoryResult =
  | { readonly ok: true; readonly value: SurveyPointRecord }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid_name'
        | 'unsupported_crs'
        | 'invalid_coordinate'
        | 'invalid_metadata'
        | 'transform_failed'
        | 'extrapolation_confirmation_required';
      readonly messageVi: string;
      readonly canAllowExtrapolation?: boolean;
    };

let fallbackIdCounter = 0;

export function generateStableRecordId(prefix: 'pt' | 'geom' | 'ho'): string {
  const cryptoApi = (
    globalThis as unknown as {
      readonly crypto?: { readonly randomUUID?: () => string };
    }
  ).crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `${prefix}_${cryptoApi.randomUUID()}`;
  }
  fallbackIdCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${fallbackIdCounter.toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}

export function normalizeTags(tags?: readonly string[]): readonly string[] {
  if (!tags || tags.length === 0) {
    return [];
  }
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of tags) {
    const trimmed = raw.trim();
    if (trimmed.length === 0 || trimmed.length > 48) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }
  return cleaned;
}

export function originalCoordinatesEqual(
  a: OriginalCoordinateRecord,
  b: OriginalCoordinateRecord,
): boolean {
  if (a.kind !== b.kind || a.crsCode !== b.crsCode) {
    return false;
  }
  if (a.kind === 'geographic' && b.kind === 'geographic') {
    return a.latitudeDeg === b.latitudeDeg && a.longitudeDeg === b.longitudeDeg;
  }
  if (a.kind === 'projected' && b.kind === 'projected') {
    return a.northingM === b.northingM && a.eastingM === b.eastingM;
  }
  return false;
}

export function resolveCanonicalWgs84(
  original: OriginalCoordinateRecord,
  allowEducationalExtrapolation: boolean = false,
):
  | { readonly ok: true; readonly value: CanonicalWgs84Position }
  | {
      readonly ok: false;
      readonly code:
        | 'unsupported_crs'
        | 'invalid_coordinate'
        | 'transform_failed'
        | 'extrapolation_confirmation_required';
      readonly messageVi: string;
      readonly canAllowExtrapolation?: boolean;
    } {
  const preset = getCrsPreset(original.crsCode);
  if (!preset) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi: `Hệ quy chiếu "${original.crsCode}" không nằm trong danh mục được hỗ trợ (Phase 02). ECEF hoặc CRS ngoài danh mục không được dùng làm điểm bản đồ trực tiếp.`,
    };
  }
  if (preset.kind !== original.kind) {
    return {
      ok: false,
      code: 'invalid_coordinate',
      messageVi: `Kiểu tọa độ (${original.kind}) không khớp với hệ quy chiếu ${preset.code} (${preset.kind}).`,
    };
  }

  let pair: NamedCoordinatePair;
  if (original.kind === 'geographic') {
    if (
      !Number.isFinite(original.latitudeDeg) ||
      !Number.isFinite(original.longitudeDeg)
    ) {
      return {
        ok: false,
        code: 'invalid_coordinate',
        messageVi: 'Vĩ độ và kinh độ phải là các giá trị số hữu hạn.',
      };
    }
    pair = {
      kind: 'geographic',
      latitudeDeg: original.latitudeDeg,
      longitudeDeg: original.longitudeDeg,
    };
  } else {
    if (
      !Number.isFinite(original.northingM) ||
      !Number.isFinite(original.eastingM)
    ) {
      return {
        ok: false,
        code: 'invalid_coordinate',
        messageVi: 'Tọa độ phẳng X (Northing) và Y (Easting) phải là số hữu hạn.',
      };
    }
    pair = {
      kind: 'projected',
      northingM: original.northingM,
      eastingM: original.eastingM,
      vietnameseXNorthingM: original.northingM,
      vietnameseYEastingM: original.eastingM,
    };
  }

  const outcome = transformCoordinates({
    sourceCrsCode: preset.code,
    targetCrsCode: 'EPSG:4326',
    input: pair,
    allowEducationalExtrapolation,
  });

  if (!outcome.ok) {
    if (outcome.code === 'extrapolation_confirmation_required') {
      return {
        ok: false,
        code: 'extrapolation_confirmation_required',
        messageVi: outcome.messageVi,
        canAllowExtrapolation: true,
      };
    }
    return {
      ok: false,
      code:
        outcome.code === 'invalid_input'
          ? 'invalid_coordinate'
          : 'transform_failed',
      messageVi: outcome.messageVi,
    };
  }

  const outGeo = outcome.output as NamedGeographicPair;
  const assumptionsVi: string[] = [];
  if (outcome.assumedHeightNoteVi) {
    assumptionsVi.push(outcome.assumedHeightNoteVi);
  }
  if (preset.code !== 'EPSG:4326') {
    assumptionsVi.push(
      `Tọa độ gốc (${preset.code}) được giữ nguyên riêng biệt; tọa độ WGS 84 chỉ dẫn xuất để hiển thị bản đồ và trao đổi chuẩn RFC 7946.`,
    );
  }

  return {
    ok: true,
    value: {
      longitudeDeg: outGeo.longitudeDeg,
      latitudeDeg: outGeo.latitudeDeg,
      crsCode: 'EPSG:4326',
      operationCode: outcome.operationUsed?.operationCode ?? null,
      operationDirection: outcome.operationDirection,
      assumptionsVi,
      warningsVi: outcome.warnings.map((w) => w.messageVi),
    },
  };
}

function validateOptionalNumericMetadata(
  heightMeters: number | null,
  horizontalAccuracyMeters: number | null,
  verticalAccuracyMeters: number | null,
): string | null {
  if (heightMeters !== null && !Number.isFinite(heightMeters)) {
    return 'Độ cao (m) phải là số hữu hạn hoặc để trống.';
  }
  if (
    horizontalAccuracyMeters !== null &&
    (!Number.isFinite(horizontalAccuracyMeters) || horizontalAccuracyMeters < 0)
  ) {
    return 'Sai số ngang báo cáo phải là số không âm hoặc để trống.';
  }
  if (
    verticalAccuracyMeters !== null &&
    (!Number.isFinite(verticalAccuracyMeters) || verticalAccuracyMeters < 0)
  ) {
    return 'Sai số đứng báo cáo phải là số không âm hoặc để trống.';
  }
  return null;
}

/**
 * Authoritative factory for SurveyPointRecord.
 * Validates inputs via Phase 02 CRS registry and transform service, preserving original
 * CRS/coordinates alongside canonical WGS 84 map geometry.
 */
export function createSurveyPointRecord(
  input: CreateSurveyPointInput,
): PointFactoryResult {
  const trimmedName = input.name.trim();
  if (trimmedName.length === 0 || trimmedName.length > 120) {
    return {
      ok: false,
      code: 'invalid_name',
      messageVi: 'Tên điểm đo không được để trống và không vượt quá 120 ký tự.',
    };
  }

  const heightMeters = input.heightMeters ?? null;
  const horizontalAccuracyMeters = input.horizontalAccuracyMeters ?? null;
  const verticalAccuracyMeters = input.verticalAccuracyMeters ?? null;
  const metaError = validateOptionalNumericMetadata(
    heightMeters,
    horizontalAccuracyMeters,
    verticalAccuracyMeters,
  );
  if (metaError) {
    return {
      ok: false,
      code: 'invalid_metadata',
      messageVi: metaError,
    };
  }

  const canonical = resolveCanonicalWgs84(
    input.original,
    input.allowEducationalExtrapolation ?? false,
  );
  if (!canonical.ok) {
    return canonical;
  }

  const nowIso = input.nowIso ?? new Date().toISOString();
  const heightType: VerticalHeightType =
    heightMeters === null ? 'unknown' : (input.heightType ?? 'unknown');
  const verticalReference =
    heightMeters === null
      ? null
      : (input.verticalReference?.trim() || null);

  return {
    ok: true,
    value: {
      schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
      id: input.id ?? generateStableRecordId('pt'),
      name: trimmedName,
      category: input.category,
      description: (input.description ?? '').trim(),
      tags: normalizeTags(input.tags),
      original: input.original,
      wgs84: canonical.value,
      heightMeters,
      heightType,
      verticalReference,
      horizontalAccuracyMeters,
      verticalAccuracyMeters,
      observedAtIso: input.observedAtIso ?? null,
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
      provenance: input.provenance,
      isSyntheticExample: input.isSyntheticExample ?? false,
      importedOriginalId: input.importedOriginalId ?? null,
      provenanceNoteVi: input.provenanceNoteVi ?? null,
    },
  };
}

/**
 * Updates an existing SurveyPointRecord safely.
 * If the coordinates or CRS changed, recomputes canonical WGS 84 via Phase 02 and explicitly
 * invalidates stale device/observation accuracy and provenance rather than keeping outdated facts.
 */
export function updateSurveyPointRecord(
  existing: SurveyPointRecord,
  patch: UpdateSurveyPointInput,
): PointFactoryResult {
  const trimmedName = patch.name.trim();
  if (trimmedName.length === 0 || trimmedName.length > 120) {
    return {
      ok: false,
      code: 'invalid_name',
      messageVi: 'Tên điểm đo không được để trống và không vượt quá 120 ký tự.',
    };
  }

  const coordsChanged = !originalCoordinatesEqual(
    existing.original,
    patch.original,
  );

  const metaError = validateOptionalNumericMetadata(
    patch.heightMeters,
    coordsChanged ? null : existing.horizontalAccuracyMeters,
    coordsChanged ? null : existing.verticalAccuracyMeters,
  );
  if (metaError) {
    return {
      ok: false,
      code: 'invalid_metadata',
      messageVi: metaError,
    };
  }

  const canonical = resolveCanonicalWgs84(
    patch.original,
    patch.allowEducationalExtrapolation ?? false,
  );
  if (!canonical.ok) {
    return canonical;
  }

  const nowIso = patch.nowIso ?? new Date().toISOString();
  const heightType: VerticalHeightType =
    patch.heightMeters === null ? 'unknown' : patch.heightType;
  const verticalReference =
    patch.heightMeters === null
      ? null
      : (patch.verticalReference?.trim() || null);

  return {
    ok: true,
    value: {
      ...existing,
      name: trimmedName,
      category: patch.category,
      description: patch.description.trim(),
      tags: normalizeTags(patch.tags),
      original: patch.original,
      wgs84: canonical.value,
      heightMeters: patch.heightMeters,
      heightType,
      verticalReference,
      // Explicitly invalidate device/source measurement metadata if user edited coordinates
      horizontalAccuracyMeters: coordsChanged
        ? null
        : existing.horizontalAccuracyMeters,
      verticalAccuracyMeters: coordsChanged
        ? null
        : existing.verticalAccuracyMeters,
      observedAtIso: coordsChanged ? null : existing.observedAtIso,
      provenance: coordsChanged ? 'manual_input' : existing.provenance,
      isSyntheticExample: coordsChanged ? false : existing.isSyntheticExample,
      provenanceNoteVi: coordsChanged
        ? `Tọa độ đã được chỉnh sửa thủ công lúc ${nowIso}; thông số sai số/nguồn đo cũ đã được hủy để tránh dữ liệu cũ.`
        : existing.provenanceNoteVi,
      updatedAtIso: nowIso,
    },
  };
}
