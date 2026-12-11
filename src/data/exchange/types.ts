import type { SurveyGeometryRecord } from '../../domain/models/surveyGeometry.ts';
import type { SurveyPointRecord } from '../../domain/models/surveyPoint.ts';

export type ExchangeFormat = 'csv' | 'geojson' | 'kml';

/** Conservative safety limits to prevent browser UI freezes on oversized imports. */
export const EXCHANGE_LIMITS = {
  maxFileBytes: 5 * 1024 * 1024, // 5 MB
  maxFeatures: 2000,
  maxTotalVertices: 20000,
} as const;

export interface ImportRejectedItem {
  readonly indexLabel: string;
  readonly reasonVi: string;
}

export interface ImportPreviewResult {
  readonly ok: boolean;
  readonly format: ExchangeFormat;
  readonly fileName: string;
  readonly fileSizeBytes: number;
  readonly proposedCrsSummaryVi: string;
  readonly acceptedPoints: readonly SurveyPointRecord[];
  readonly acceptedGeometries: readonly SurveyGeometryRecord[];
  readonly rejectedItems: readonly ImportRejectedItem[];
  readonly warningsVi: readonly string[];
  readonly duplicateWarningsVi: readonly string[];
  readonly totalVertexCount: number;
  readonly hasIgnoredZCoordinates: boolean;
  readonly fatalErrorVi?: string;
}

export function utf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length * 2;
}

export function checkFileByteSizeLimit(
  textOrBytes: string | number,
): string | null {
  const bytes =
    typeof textOrBytes === 'number' ? textOrBytes : utf8ByteLength(textOrBytes);
  if (bytes > EXCHANGE_LIMITS.maxFileBytes) {
    const mb = (bytes / (1024 * 1024)).toFixed(2);
    return `Kích thước tệp (${mb} MB) vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxFileBytes / (1024 * 1024)} MB. Hãy chia nhỏ tệp trước khi nhập để tránh treo trình duyệt.`;
  }
  return null;
}

export function sanitizeImportedText(raw: string, maxLength: number = 500): string {
  // Strip NUL and C0 control chars except tab/newline
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const code = raw.charCodeAt(i);
    if (
      code === 0x09 ||
      code === 0x0a ||
      code === 0x0d ||
      (code >= 0x20 && code !== 0x7f)
    ) {
      out += raw[i]!;
    }
  }
  const trimmed = out.trim();
  return trimmed.length > maxLength ? trimmed.slice(0, maxLength) : trimmed;
}

/**
 * Safe property accessor preventing prototype-pollution keys (__proto__, constructor, prototype).
 */
export function getSafeObjectProperty(
  record: Record<string, unknown>,
  key: string,
): unknown {
  if (
    key === '__proto__' ||
    key === 'constructor' ||
    key === 'prototype'
  ) {
    return undefined;
  }
  return Object.prototype.hasOwnProperty.call(record, key)
    ? record[key]
    : undefined;
}

const DUPLICATE_COORD_TOLERANCE_DEG = 1e-7; // ~1 cm

/**
 * Analyzes incoming points & geometries against existing local records.
 * Default duplicate policy: ALWAYS assign fresh new IDs on import (never silently overwrite),
 * preserve importedOriginalId, and emit clear warnings for matching names or near-identical coordinates.
 */
export function analyzeImportDuplicates(
  incomingPoints: readonly SurveyPointRecord[],
  incomingGeometries: readonly SurveyGeometryRecord[],
  existingPoints: readonly SurveyPointRecord[],
  existingGeometries: readonly SurveyGeometryRecord[],
): readonly string[] {
  const warnings: string[] = [];
  const existingPointNames = new Set(
    existingPoints.map((p) => p.name.trim().toLowerCase()),
  );
  const existingGeomNames = new Set(
    existingGeometries.map((g) => g.name.trim().toLowerCase()),
  );

  for (const pt of incomingPoints) {
    const nameMatched = existingPointNames.has(pt.name.trim().toLowerCase());
    const coordMatched = existingPoints.some(
      (ep) =>
        Math.abs(ep.wgs84.longitudeDeg - pt.wgs84.longitudeDeg) <=
          DUPLICATE_COORD_TOLERANCE_DEG &&
        Math.abs(ep.wgs84.latitudeDeg - pt.wgs84.latitudeDeg) <=
          DUPLICATE_COORD_TOLERANCE_DEG,
    );
    if (nameMatched || coordMatched) {
      const reasons = [
        nameMatched ? 'trùng tên' : null,
        coordMatched ? 'gần trùng tọa độ WGS 84 (≤ 1e-7°)' : null,
      ]
        .filter(Boolean)
        .join(' & ');
      warnings.push(
        `Điểm "${pt.name}" ${reasons} với bản ghi hiện có — sẽ được cấp ID mới (không ghi đè dữ liệu cũ).`,
      );
    }
  }

  for (const geom of incomingGeometries) {
    if (existingGeomNames.has(geom.name.trim().toLowerCase())) {
      warnings.push(
        `Đối tượng "${geom.name}" (${geom.kind}) trùng tên với bản ghi hiện có — sẽ được cấp ID mới (không ghi đè dữ liệu cũ).`,
      );
    }
  }

  return warnings;
}
