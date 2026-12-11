import {
  measureSurveyGeometry,
  normalizeOpenPolygonRing,
} from '../../core/gis/geometryMeasurement.ts';
import {
  createSurveyPointRecord,
  generateStableRecordId,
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
  sanitizeImportedText,
  utf8ByteLength,
  type ImportPreviewResult,
  type ImportRejectedItem,
} from './types.ts';

export interface KmlImportOptions {
  readonly fileName?: string;
  readonly existingPoints?: readonly SurveyPointRecord[];
  readonly existingGeometries?: readonly SurveyGeometryRecord[];
  readonly nowIso?: string;
}

function unescapeXmlEntities(input: string): string {
  return input
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&');
}

export function escapeXmlText(input: string): string {
  return input
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/**
 * Strict security pre-check on raw KML XML BEFORE extracting placemarks.
 * Rejects KMZ archives, DOCTYPE/ENTITY (XXE), NetworkLink, GroundOverlay/remote icons,
 * HTML/script payloads, and external URLs so no remote fetch or script execution can ever happen.
 */
function runKmlSecurityPrecheck(rawText: string): string | null {
  if (rawText.startsWith('PK\x03\x04')) {
    return 'Không hỗ trợ tệp nén KMZ; vui lòng giải nén và chọn tệp KML văn bản thuần cục bộ.';
  }
  if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(rawText)) {
    return 'Từ chối tệp KML có chứa khai báo DOCTYPE hoặc ENTITY (bảo vệ chống XXE).';
  }
  const forbiddenTags: readonly [RegExp, string][] = [
    [/<\s*(?:[a-z0-9_-]+:)?NetworkLink\b/i, 'NetworkLink (tài nguyên mạng từ xa)'],
    [/<\s*(?:[a-z0-9_-]+:)?GroundOverlay\b/i, 'GroundOverlay'],
    [/<\s*(?:[a-z0-9_-]+:)?ScreenOverlay\b/i, 'ScreenOverlay'],
    [/<\s*(?:[a-z0-9_-]+:)?PhotoOverlay\b/i, 'PhotoOverlay'],
    [/<\s*(?:[a-z0-9_-]+:)?Icon\b/i, 'Icon / biểu tượng từ xa'],
    [/<\s*(?:[a-z0-9_-]+:)?Link\b/i, 'Link liên kết ngoài'],
    [/<\s*script\b/i, 'thẻ <script>'],
    [/<\s*iframe\b/i, 'thẻ <iframe>'],
    [/<\s*object\b/i, 'thẻ <object>'],
    [/<\s*embed\b/i, 'thẻ <embed>'],
  ];
  for (const [pattern, label] of forbiddenTags) {
    if (pattern.test(rawText)) {
      return `Từ chối tệp KML chứa phần tử không an toàn hoặc ngoài tập con hỗ trợ: ${label}.`;
    }
  }
  if (/(?:javascript|vbscript|data)\s*:/i.test(rawText)) {
    return 'Từ chối tệp KML chứa lược đồ URI không an toàn (javascript:/data:/vbscript:).';
  }
  // Reject external http(s) links inside href or styleUrl tags
  if (
    /<\s*(?:[a-z0-9_-]+:)?(?:href|styleUrl)\b[^>]*>[^<]*https?:\/\//i.test(
      rawText,
    )
  ) {
    return 'Từ chối tệp KML tham chiếu tài nguyên hoặc kiểu dáng từ xa qua HTTP/HTTPS.';
  }
  if (!/<\s*(?:[a-z0-9_-]+:)?kml\b/i.test(rawText) || !/<\/\s*(?:[a-z0-9_-]+:)?kml\s*>/i.test(rawText)) {
    return 'Tệp không có thẻ gốc <kml>...</kml> hợp lệ.';
  }
  return null;
}

function extractSingleTagText(xmlFragment: string, tagName: string): string | null {
  const regex = new RegExp(
    `<\\s*(?:[a-z0-9_-]+:)?${tagName}\\b[^>]*>([\\s\\S]*?)<\\/\\s*(?:[a-z0-9_-]+:)?${tagName}\\s*>`,
    'i',
  );
  const match = regex.exec(xmlFragment);
  if (!match) {
    return null;
  }
  return match[1] ?? '';
}

function extractPlainTextOrRejectHtml(
  rawInner: string | null,
  fieldLabel: string,
): { readonly ok: true; readonly text: string } | { readonly ok: false; readonly reasonVi: string } {
  if (rawInner === null) {
    return { ok: true, text: '' };
  }
  let inner = rawInner.trim();
  const cdataMatch = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(inner);
  if (cdataMatch) {
    inner = cdataMatch[1] ?? '';
  } else {
    inner = unescapeXmlEntities(inner);
  }
  // Reject HTML markup / inline event handlers inside plain text descriptions
  if (
    /<\/?\s*(?:html|body|script|iframe|img|a|div|span|p|table|svg|style|form|input|object|embed)\b/i.test(
      inner,
    ) ||
    /\bon(?:error|load|click|mouseover)\s*=/i.test(inner)
  ) {
    return {
      ok: false,
      reasonVi: `Trường ${fieldLabel} chứa mã HTML hoặc thuộc tính kịch bản — chỉ chấp nhận văn bản thuần.`,
    };
  }
  return { ok: true, text: sanitizeImportedText(inner, 500) };
}

function extractExtendedDataMap(placemarkXml: string): Record<string, string> {
  const result: Record<string, string> = Object.create(null) as Record<
    string,
    string
  >;
  const dataRegex =
    /<\s*(?:[a-z0-9_-]+:)?Data\b[^>]*\bname\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/\s*(?:[a-z0-9_-]+:)?Data\s*>/gi;
  let match: RegExpExecArray | null = dataRegex.exec(placemarkXml);
  while (match !== null) {
    const key = match[1]?.trim() ?? '';
    const inner = match[2] ?? '';
    const valRaw = extractSingleTagText(inner, 'value');
    if (
      key &&
      key !== '__proto__' &&
      key !== 'constructor' &&
      key !== 'prototype' &&
      valRaw !== null
    ) {
      result[key] = sanitizeImportedText(unescapeXmlEntities(valRaw), 200);
    }
    match = dataRegex.exec(placemarkXml);
  }
  return result;
}

function parseKmlCoordinatesText(
  coordsText: string,
):
  | {
      readonly ok: true;
      readonly coords: readonly Wgs84LonLat[];
      readonly hasAltitude: boolean;
    }
  | { readonly ok: false; readonly reasonVi: string } {
  const tokens = coordsText
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  if (tokens.length === 0) {
    return { ok: false, reasonVi: 'Thẻ <coordinates> trống.' };
  }

  const coords: Wgs84LonLat[] = [];
  let hasAltitude = false;

  for (const token of tokens) {
    const parts = token.split(',');
    if (parts.length < 2 || parts.length > 3) {
      return {
        ok: false,
        reasonVi: `Cặp tọa độ KML "${token}" không đúng định dạng lon,lat[,alt].`,
      };
    }
    const lon = Number(parts[0]);
    const lat = Number(parts[1]);
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) {
      return {
        ok: false,
        reasonVi: `Tọa độ KML "${token}" chứa giá trị không phải số hữu hạn.`,
      };
    }
    if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      return {
        ok: false,
        reasonVi: `Tọa độ KML [${lon}, ${lat}] nằm ngoài miền WGS 84 [-180..180, -90..90].`,
      };
    }
    if (parts.length === 3 && parts[2]!.trim().length > 0) {
      const alt = Number(parts[2]);
      if (!Number.isFinite(alt)) {
        return {
          ok: false,
          reasonVi: `Giá trị cao độ KML trong "${token}" không phải số hữu hạn.`,
        };
      }
      hasAltitude = true;
    }
    coords.push([lon, lat]);
  }

  return { ok: true, coords, hasAltitude };
}

function normalizeCategory(raw: string | undefined): SurveyPointCategory {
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

/**
 * Restricted allowlisted local KML parser (pure TS, no remote fetch, no HTML rendering).
 * Supports Document/Folder/Placemark with Point, LineString, and simple Polygon (outerBoundaryIs only).
 */
export function parseKmlPreview(
  rawText: string,
  options: KmlImportOptions = {},
): ImportPreviewResult {
  const fileName = options.fileName ?? 'import.kml';
  const fileSizeBytes = utf8ByteLength(rawText);

  const sizeError = checkFileByteSizeLimit(fileSizeBytes);
  if (sizeError) {
    return {
      ok: false,
      format: 'kml',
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

  const securityError = runKmlSecurityPrecheck(rawText);
  if (securityError) {
    return {
      ok: false,
      format: 'kml',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Từ chối bảo mật KML',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: securityError,
    };
  }

  const placemarkRegex =
    /<\s*(?:[a-z0-9_-]+:)?Placemark\b[^>]*>([\s\S]*?)<\/\s*(?:[a-z0-9_-]+:)?Placemark\s*>/gi;
  const placemarks: string[] = [];
  let m: RegExpExecArray | null = placemarkRegex.exec(rawText);
  while (m !== null) {
    placemarks.push(m[1] ?? '');
    m = placemarkRegex.exec(rawText);
  }

  if (placemarks.length === 0) {
    return {
      ok: false,
      format: 'kml',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Không tìm thấy Placemark',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi:
        'Tệp KML không chứa thẻ <Placemark> hợp lệ nào trong tập con được hỗ trợ.',
    };
  }

  if (placemarks.length > EXCHANGE_LIMITS.maxFeatures) {
    return {
      ok: false,
      format: 'kml',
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
      fatalErrorVi: `Số Placemark (${placemarks.length}) vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxFeatures} đối tượng/tệp.`,
    };
  }

  const acceptedPoints: SurveyPointRecord[] = [];
  const acceptedGeometries: SurveyGeometryRecord[] = [];
  const rejectedItems: ImportRejectedItem[] = [];
  const warningsSet = new Set<string>();
  let totalVertexCount = 0;
  let hasIgnoredZCoordinates = false;
  const nowIso = options.nowIso ?? new Date().toISOString();

  for (let i = 0; i < placemarks.length; i += 1) {
    const pmXml = placemarks[i]!;
    const label = `Placemark #${i + 1}`;

    if (/<\s*(?:[a-z0-9_-]+:)?MultiGeometry\b/i.test(pmXml)) {
      rejectedItems.push({
        indexLabel: label,
        reasonVi: 'Không hỗ trợ MultiGeometry trong tập con KML an toàn.',
      });
      continue;
    }

    const nameCheck = extractPlainTextOrRejectHtml(
      extractSingleTagText(pmXml, 'name'),
      '<name>',
    );
    if (!nameCheck.ok) {
      rejectedItems.push({ indexLabel: label, reasonVi: nameCheck.reasonVi });
      continue;
    }
    const descCheck = extractPlainTextOrRejectHtml(
      extractSingleTagText(pmXml, 'description'),
      '<description>',
    );
    if (!descCheck.ok) {
      rejectedItems.push({ indexLabel: label, reasonVi: descCheck.reasonVi });
      continue;
    }

    const extData = extractExtendedDataMap(pmXml);
    const name = nameCheck.text || `Placemark #${i + 1}`;
    const description = descCheck.text;
    const importedOriginalId = extData.source_id || null;
    const tags = extData.tags
      ? extData.tags
          .split(/[;|]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const altMode =
      extractSingleTagText(pmXml, 'altitudeMode')?.trim() ?? 'clampToGround';

    const pointXml = extractSingleTagText(pmXml, 'Point');
    const lineXml = extractSingleTagText(pmXml, 'LineString');
    const polyXml = extractSingleTagText(pmXml, 'Polygon');

    if (pointXml !== null) {
      const coordsRaw = extractSingleTagText(pointXml, 'coordinates');
      if (!coordsRaw) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: '<Point> thiếu thẻ <coordinates>.',
        });
        continue;
      }
      const parsedCoords = parseKmlCoordinatesText(coordsRaw);
      if (!parsedCoords.ok || parsedCoords.coords.length !== 1) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: !parsedCoords.ok
            ? parsedCoords.reasonVi
            : '<Point> phải có đúng 1 cặp tọa độ.',
        });
        continue;
      }
      totalVertexCount += 1;
      if (parsedCoords.hasAltitude) {
        hasIgnoredZCoordinates = true;
        warningsSet.add(
          `Tệp KML có giá trị cao độ thứ 3 (altitudeMode=${altMode}). Cao độ KML bị bỏ qua và KHÔNG được đồng nhất với độ cao thủy chuẩn quốc gia hay độ cao ellipsoid GNSS.`,
        );
      }

      const [lon, lat] = parsedCoords.coords[0]!;
      const created = createSurveyPointRecord({
        id: generateStableRecordId('pt'),
        name,
        category: normalizeCategory(extData.category),
        description,
        tags,
        original: {
          kind: 'geographic',
          crsCode: 'EPSG:4326',
          latitudeDeg: lat,
          longitudeDeg: lon,
          unit: 'degree',
        },
        provenance: 'imported_kml',
        isSyntheticExample: false,
        importedOriginalId,
        provenanceNoteVi: `Nhập cục bộ từ KML an toàn "${fileName}" (${label}).`,
        nowIso,
      });
      if (!created.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: created.messageVi });
        continue;
      }
      acceptedPoints.push(created.value);
      continue;
    }

    if (lineXml !== null) {
      const coordsRaw = extractSingleTagText(lineXml, 'coordinates');
      if (!coordsRaw) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: '<LineString> thiếu thẻ <coordinates>.',
        });
        continue;
      }
      const parsedCoords = parseKmlCoordinatesText(coordsRaw);
      if (!parsedCoords.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: parsedCoords.reasonVi });
        continue;
      }
      totalVertexCount += parsedCoords.coords.length;
      if (totalVertexCount > EXCHANGE_LIMITS.maxTotalVertices) {
        return {
          ok: false,
          format: 'kml',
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
      if (parsedCoords.hasAltitude) {
        hasIgnoredZCoordinates = true;
        warningsSet.add(
          `Tệp KML có giá trị cao độ thứ 3 (altitudeMode=${altMode}). Cao độ KML bị bỏ qua và không dùng làm hệ cao độ trắc địa.`,
        );
      }
      const check = measureSurveyGeometry({
        kind: 'LineString',
        verticesWgs84: parsedCoords.coords,
        measurementMode: 'wgs84_geodesic',
      });
      if (!check.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: check.messageVi });
        continue;
      }
      acceptedGeometries.push({
        schemaVersion: SURVEY_DATA_SCHEMA_VERSION,
        id: generateStableRecordId('geom'),
        name,
        kind: 'LineString',
        description,
        tags,
        verticesWgs84: parsedCoords.coords,
        measurementMode: 'wgs84_geodesic',
        planarCrsCode: null,
        provenance: 'imported_kml',
        isSyntheticExample: false,
        importedOriginalId,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });
      continue;
    }

    if (polyXml !== null) {
      if (/<\s*(?:[a-z0-9_-]+:)?innerBoundaryIs\b/i.test(polyXml)) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi:
            'Không hỗ trợ Polygon KML có lỗ thủng (<innerBoundaryIs>); chỉ hỗ trợ đa giác đơn.',
        });
        continue;
      }
      const outerXml = extractSingleTagText(polyXml, 'outerBoundaryIs');
      const coordsRaw = outerXml
        ? extractSingleTagText(outerXml, 'coordinates')
        : null;
      if (!coordsRaw) {
        rejectedItems.push({
          indexLabel: label,
          reasonVi: '<Polygon> thiếu <outerBoundaryIs>/<LinearRing>/<coordinates>.',
        });
        continue;
      }
      const parsedCoords = parseKmlCoordinatesText(coordsRaw);
      if (!parsedCoords.ok) {
        rejectedItems.push({ indexLabel: label, reasonVi: parsedCoords.reasonVi });
        continue;
      }
      totalVertexCount += parsedCoords.coords.length;
      if (totalVertexCount > EXCHANGE_LIMITS.maxTotalVertices) {
        return {
          ok: false,
          format: 'kml',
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
      if (parsedCoords.hasAltitude) {
        hasIgnoredZCoordinates = true;
        warningsSet.add(
          `Tệp KML có giá trị cao độ thứ 3 (altitudeMode=${altMode}). Cao độ KML bị bỏ qua và không dùng làm hệ cao độ trắc địa.`,
        );
      }
      const openRing = normalizeOpenPolygonRing(parsedCoords.coords);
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
        name,
        kind: 'Polygon',
        description,
        tags,
        verticesWgs84: openRing,
        measurementMode: 'wgs84_geodesic',
        planarCrsCode: null,
        provenance: 'imported_kml',
        isSyntheticExample: false,
        importedOriginalId,
        createdAtIso: nowIso,
        updatedAtIso: nowIso,
      });
      continue;
    }

    rejectedItems.push({
      indexLabel: label,
      reasonVi:
        'Placemark không chứa hình học được hỗ trợ (Point, LineString, Polygon đơn).',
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
    format: 'kml',
    fileName,
    fileSizeBytes,
    proposedCrsSummaryVi: 'EPSG:4326 — WGS 84 (KML 2.2 tập con cục bộ an toàn)',
    acceptedPoints,
    acceptedGeometries,
    rejectedItems,
    warningsVi: [...warningsSet],
    duplicateWarningsVi,
    totalVertexCount,
    hasIgnoredZCoordinates,
    fatalErrorVi:
      acceptedPoints.length === 0 && acceptedGeometries.length === 0
        ? 'Không có Placemark hợp lệ nào trong tệp KML.'
        : undefined,
  };
}

/**
 * Serializes points and simple lines/polygons to well-formed escaped KML 2.2.
 * Uses 2D clampToGround (visualization only; no unverified vertical datum implied).
 */
export function exportFeaturesToKml(
  points: readonly SurveyPointRecord[],
  geometries: readonly SurveyGeometryRecord[],
  documentName: string = 'TLU Geodesy Lab Export',
): string {
  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeXmlText(documentName)}</name>`,
    '    <description>Xuất 2D WGS 84 (clampToGround — chỉ phục vụ hiển thị; không ngụ ý hệ cao độ quốc gia).</description>',
  ];

  for (const pt of points) {
    lines.push('    <Placemark>');
    lines.push(`      <name>${escapeXmlText(pt.name)}</name>`);
    if (pt.description) {
      lines.push(
        `      <description>${escapeXmlText(pt.description)}</description>`,
      );
    }
    lines.push('      <ExtendedData>');
    lines.push(
      `        <Data name="source_id"><value>${escapeXmlText(pt.id)}</value></Data>`,
    );
    lines.push(
      `        <Data name="category"><value>${escapeXmlText(pt.category)}</value></Data>`,
    );
    lines.push(
      `        <Data name="original_crs"><value>${escapeXmlText(pt.original.crsCode)}</value></Data>`,
    );
    lines.push(
      `        <Data name="provenance"><value>${escapeXmlText(pt.provenance)}</value></Data>`,
    );
    if (pt.tags.length > 0) {
      lines.push(
        `        <Data name="tags"><value>${escapeXmlText(pt.tags.join(';'))}</value></Data>`,
      );
    }
    lines.push('      </ExtendedData>');
    lines.push('      <Point>');
    lines.push('        <altitudeMode>clampToGround</altitudeMode>');
    lines.push(
      `        <coordinates>${pt.wgs84.longitudeDeg},${pt.wgs84.latitudeDeg}</coordinates>`,
    );
    lines.push('      </Point>');
    lines.push('    </Placemark>');
  }

  for (const geom of geometries) {
    lines.push('    <Placemark>');
    lines.push(`      <name>${escapeXmlText(geom.name)}</name>`);
    if (geom.description) {
      lines.push(
        `      <description>${escapeXmlText(geom.description)}</description>`,
      );
    }
    lines.push('      <ExtendedData>');
    lines.push(
      `        <Data name="source_id"><value>${escapeXmlText(geom.id)}</value></Data>`,
    );
    lines.push(
      `        <Data name="provenance"><value>${escapeXmlText(geom.provenance)}</value></Data>`,
    );
    if (geom.tags.length > 0) {
      lines.push(
        `        <Data name="tags"><value>${escapeXmlText(geom.tags.join(';'))}</value></Data>`,
      );
    }
    lines.push('      </ExtendedData>');

    if (geom.kind === 'LineString') {
      const coordStr = geom.verticesWgs84
        .map(([lon, lat]) => `${lon},${lat}`)
        .join(' ');
      lines.push('      <LineString>');
      lines.push('        <altitudeMode>clampToGround</altitudeMode>');
      lines.push(`        <coordinates>${coordStr}</coordinates>`);
      lines.push('      </LineString>');
    } else {
      const openRing = normalizeOpenPolygonRing(geom.verticesWgs84);
      const closed = [...openRing, openRing[0]!];
      const coordStr = closed.map(([lon, lat]) => `${lon},${lat}`).join(' ');
      lines.push('      <Polygon>');
      lines.push('        <altitudeMode>clampToGround</altitudeMode>');
      lines.push('        <outerBoundaryIs>');
      lines.push('          <LinearRing>');
      lines.push(`            <coordinates>${coordStr}</coordinates>`);
      lines.push('          </LinearRing>');
      lines.push('        </outerBoundaryIs>');
      lines.push('      </Polygon>');
    }
    lines.push('    </Placemark>');
  }

  lines.push('  </Document>');
  lines.push('</kml>');
  return lines.join('\n');
}
