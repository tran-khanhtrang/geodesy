import { getCrsPreset } from '../../core/geodesy/index.ts';
import {
  createSurveyPointRecord,
  generateStableRecordId,
} from '../../core/gis/pointFactory.ts';
import type { VerticalHeightType } from '../../domain/models/crs.ts';
import type {
  OriginalCoordinateRecord,
  SurveyPointCategory,
  SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';
import {
  analyzeImportDuplicates,
  checkFileByteSizeLimit,
  EXCHANGE_LIMITS,
  sanitizeImportedText,
  utf8ByteLength,
  type ImportPreviewResult,
  type ImportRejectedItem,
} from './types.ts';

export const TLU_CSV_SCHEMA_VERSION = 'tlu_geodesy_csv_v1';

export type CsvDelimiter = ',' | ';';
export type CsvDecimalSeparator = '.' | ',';

export interface CsvImportOptions {
  readonly fileName?: string;
  readonly delimiter?: CsvDelimiter;
  readonly decimalSeparator?: CsvDecimalSeparator;
  /** Optional explicit CRS chosen by the user when the CSV omits a per-row `crs` column. */
  readonly fallbackCrsCode?: string | null;
  readonly allowEducationalExtrapolation?: boolean;
  readonly existingPoints?: readonly SurveyPointRecord[];
  readonly nowIso?: string;
}

export const CSV_TEMPLATE_WGS84 = [
  'schema_version,source_id,name,crs,latitude_deg,longitude_deg,height_m,height_type,vertical_reference,category,tags,description',
  `${TLU_CSV_SCHEMA_VERSION},demo_csv_a,Điểm mẫu A (WGS 84),EPSG:4326,21.0285,105.8542,,,,sample_point,mẫu-học-tập;wgs84,Điểm thực hành tổng hợp tại Hà Nội (không phải mốc đo thật)`,
  `${TLU_CSV_SCHEMA_VERSION},demo_csv_b,Điểm mẫu B (WGS 84),EPSG:4326,21.05,105.9,,,,sample_point,mẫu-học-tập;wgs84,Điểm thực hành tổng hợp tuyến A-B`,
].join('\r\n');

export const CSV_TEMPLATE_VN2000_5897 = [
  'schema_version,source_id,name,crs,northing_m,easting_m,height_m,height_type,vertical_reference,category,tags,description',
  `${TLU_CSV_SCHEMA_VERSION},demo_csv_vn1,Điểm mẫu VN-2000 TM-3 (X=Bắc Y=Đông),EPSG:5897,2326345.311692708,588591.944025231,,,,sample_point,mẫu-học-tập;vn-2000,Mẫu thực hành tổng hợp EPSG:5897 (tương ứng Điểm A qua EPSG:6960)`,
].join('\r\n');

/**
 * RFC 4180-compatible CSV state-machine parser.
 * Handles UTF-8 BOM, quoted fields, doubled quotes (""), embedded newlines inside quotes,
 * and configurable single-character delimiter (never uses naive split(',')).
 */
export function parseRfc4180Csv(
  rawText: string,
  delimiter: CsvDelimiter = ',',
): { readonly ok: true; readonly rows: string[][] } | { readonly ok: false; readonly messageVi: string } {
  const text = rawText.startsWith('\uFEFF') ? rawText.slice(1) : rawText;
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  let fieldStarted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        const next = text[i + 1];
        if (next === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && !fieldStarted) {
      inQuotes = true;
      fieldStarted = true;
      continue;
    }

    if (ch === delimiter) {
      row.push(field);
      field = '';
      fieldStarted = false;
      continue;
    }

    if (ch === '\r') {
      if (text[i + 1] === '\n') {
        i += 1;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      fieldStarted = false;
      continue;
    }

    if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      fieldStarted = false;
      continue;
    }

    field += ch;
    fieldStarted = true;
  }

  if (inQuotes) {
    return {
      ok: false,
      messageVi:
        'Tệp CSV có dấu ngoặc kép (") mở nhưng không được đóng đúng chuẩn RFC 4180.',
    };
  }

  if (fieldStarted || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop trailing blank lines
  const nonEmptyRows = rows.filter(
    (r) => !(r.length === 1 && r[0]!.trim() === ''),
  );

  return { ok: true, rows: nonEmptyRows };
}

function parseExplicitDecimalNumber(
  raw: string,
  decimalSeparator: CsvDecimalSeparator,
): number | null {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (decimalSeparator === '.') {
    // Reject ambiguous comma when decimal point is explicitly selected
    if (trimmed.includes(',')) {
      return Number.NaN;
    }
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
      return Number.NaN;
    }
    return Number(trimmed);
  }
  // Explicit decimal comma mode (requires semicolon delimiter to avoid ambiguity)
  if (trimmed.includes('.')) {
    return Number.NaN;
  }
  if (!/^[+-]?(?:\d+,?\d*|,\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    return Number.NaN;
  }
  return Number(trimmed.replace(',', '.'));
}

function normalizeCategory(raw: string): SurveyPointCategory {
  const lower = raw.trim().toLowerCase();
  if (
    lower === 'survey_point' ||
    lower === 'điểm khảo sát' ||
    lower === 'diem khao sat'
  ) {
    return 'survey_point';
  }
  if (
    lower === 'monitoring_station' ||
    lower === 'trạm quan trắc' ||
    lower === 'tram quan trac'
  ) {
    return 'monitoring_station';
  }
  if (
    lower === 'sample_point' ||
    lower === 'điểm mẫu' ||
    lower === 'diem mau'
  ) {
    return 'sample_point';
  }
  return 'other';
}

function normalizeHeightType(raw: string): VerticalHeightType {
  const lower = raw.trim().toLowerCase();
  if (
    lower === 'ellipsoidal' ||
    lower === 'orthometric' ||
    lower === 'normal' ||
    lower === 'local_gauge'
  ) {
    return lower;
  }
  return 'unknown';
}

/**
 * Protects untrusted TEXT cells against spreadsheet formula injection (=, +, -, @, leading control whitespace)
 * by prefixing a single quote `'`. Never call this on numeric coordinate cells so negative coordinates
 * (e.g. -21.0285 or -1627103.614) remain valid IEEE-754 numbers.
 */
export function sanitizeCsvTextCellForSpreadsheet(value: string): string {
  const clean = value;
  if (clean.length === 0) {
    return '';
  }
  const leadingTrimmed = clean.replace(/^[\t\r\n ]+/, '');
  const firstRaw = clean[0]!;
  const firstLogical = leadingTrimmed[0] ?? '';
  if (
    firstRaw === '\t' ||
    firstRaw === '\r' ||
    firstRaw === '\n' ||
    firstLogical === '=' ||
    firstLogical === '+' ||
    firstLogical === '-' ||
    firstLogical === '@'
  ) {
    return `'${clean}`;
  }
  return clean;
}

function encodeCsvCell(value: string, delimiter: CsvDelimiter = ','): string {
  if (
    value.includes('"') ||
    value.includes(delimiter) ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}

function formatFullPrecisionNumberCell(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return '';
  }
  const normalized = Object.is(value, -0) ? 0 : value;
  return String(normalized);
}

/**
 * Parses and validates a local CSV file into a preview of SurveyPointRecord entries.
 * Never guesses CRS from numeric magnitude and never overwrites existing IDs.
 */
export function parseCsvPointsPreview(
  rawText: string,
  options: CsvImportOptions = {},
): ImportPreviewResult {
  const fileName = options.fileName ?? 'import.csv';
  const fileSizeBytes = utf8ByteLength(rawText);
  const delimiter: CsvDelimiter = options.delimiter ?? ',';
  const decimalSeparator: CsvDecimalSeparator =
    options.decimalSeparator ?? '.';

  if (delimiter === ',' && decimalSeparator === ',') {
    return {
      ok: false,
      format: 'csv',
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
      fatalErrorVi:
        'Không thể dùng đồng thời dấu phẩy (,) làm dấu phân tách cột và dấu thập phân. Hãy chọn dấu chấm phẩy (;) khi dùng dấu phẩy thập phân.',
    };
  }

  const sizeError = checkFileByteSizeLimit(fileSizeBytes);
  if (sizeError) {
    return {
      ok: false,
      format: 'csv',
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

  const parsed = parseRfc4180Csv(rawText, delimiter);
  if (!parsed.ok) {
    return {
      ok: false,
      format: 'csv',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Lỗi cú pháp CSV',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: parsed.messageVi,
    };
  }

  if (parsed.rows.length < 2) {
    return {
      ok: false,
      format: 'csv',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Tệp trống',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: 'Tệp CSV cần ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu.',
    };
  }

  const dataRowCount = parsed.rows.length - 1;
  if (dataRowCount > EXCHANGE_LIMITS.maxFeatures) {
    return {
      ok: false,
      format: 'csv',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Vượt giới hạn số dòng',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi: `Số dòng dữ liệu (${dataRowCount}) vượt giới hạn an toàn ${EXCHANGE_LIMITS.maxFeatures} bản ghi/tệp.`,
    };
  }

  const headers = parsed.rows[0]!.map((h) => h.trim().toLowerCase());
  const colIndex = (aliases: readonly string[]): number => {
    for (const alias of aliases) {
      const idx = headers.indexOf(alias);
      if (idx !== -1) {
        return idx;
      }
    }
    return -1;
  };

  const nameIdx = colIndex(['name', 'ten', 'point_name']);
  const crsIdx = colIndex(['crs', 'crs_code', 'original_crs']);
  const latIdx = colIndex(['latitude_deg', 'lat_deg', 'latitude', 'lat']);
  const lonIdx = colIndex(['longitude_deg', 'lon_deg', 'longitude', 'lon']);
  const northingIdx = colIndex(['northing_m', 'x_northing_m', 'northing']);
  const eastingIdx = colIndex(['easting_m', 'y_easting_m', 'easting']);
  const heightIdx = colIndex(['height_m', 'elevation_m', 'altitude_m']);
  const heightTypeIdx = colIndex(['height_type']);
  const vertRefIdx = colIndex(['vertical_reference', 'vertical_datum']);
  const accIdx = colIndex(['horizontal_accuracy_m', 'accuracy_m']);
  const catIdx = colIndex(['category']);
  const tagsIdx = colIndex(['tags']);
  const descIdx = colIndex(['description', 'note']);
  const sourceIdIdx = colIndex(['source_id', 'id', 'original_id']);
  const observedAtIdx = colIndex(['observed_at_iso']);

  const hasGeoCols = latIdx !== -1 && lonIdx !== -1;
  const hasProjCols = northingIdx !== -1 && eastingIdx !== -1;
  if (nameIdx === -1 || (!hasGeoCols && !hasProjCols)) {
    return {
      ok: false,
      format: 'csv',
      fileName,
      fileSizeBytes,
      proposedCrsSummaryVi: 'Thiếu cột bắt buộc',
      acceptedPoints: [],
      acceptedGeometries: [],
      rejectedItems: [],
      warningsVi: [],
      duplicateWarningsVi: [],
      totalVertexCount: 0,
      hasIgnoredZCoordinates: false,
      fatalErrorVi:
        'Tiêu đề CSV thiếu cột bắt buộc. Cần có cột `name` và cặp (`latitude_deg`, `longitude_deg`) hoặc (`northing_m`, `easting_m`). Không chấp nhận tên cột X/Y mơ hồ không rõ trục.',
    };
  }

  const acceptedPoints: SurveyPointRecord[] = [];
  const rejectedItems: ImportRejectedItem[] = [];
  const warningsSet = new Set<string>();
  const usedCrsCodes = new Set<string>();

  for (let r = 1; r < parsed.rows.length; r += 1) {
    const row = parsed.rows[r]!;
    const rowLabel = `Dòng ${r + 1}`;
    const cell = (idx: number): string => (idx >= 0 && idx < row.length ? row[idx]! : '');

    const rawName = sanitizeImportedText(cell(nameIdx), 120);
    if (!rawName) {
      rejectedItems.push({
        indexLabel: rowLabel,
        reasonVi: 'Thiếu tên điểm (`name`).',
      });
      continue;
    }

    const rowCrsRaw = cell(crsIdx).trim().toUpperCase();
    const effectiveCrsCode =
      rowCrsRaw || (options.fallbackCrsCode?.trim().toUpperCase() ?? '');
    if (!effectiveCrsCode) {
      rejectedItems.push({
        indexLabel: rowLabel,
        reasonVi:
          'Thiếu mã hệ quy chiếu (`crs`) trên dòng dữ liệu và chưa chọn CRS mặc định khi nhập (ứng dụng không tự đoán CRS theo độ lớn số).',
      });
      continue;
    }

    const preset = getCrsPreset(effectiveCrsCode);
    if (!preset) {
      rejectedItems.push({
        indexLabel: rowLabel,
        reasonVi: `Hệ quy chiếu "${effectiveCrsCode}" không nằm trong danh mục hỗ trợ (Phase 02).`,
      });
      continue;
    }

    let original: OriginalCoordinateRecord;
    if (preset.kind === 'geographic') {
      if (!hasGeoCols) {
        rejectedItems.push({
          indexLabel: rowLabel,
          reasonVi: `CRS ${preset.code} là hệ địa lý nhưng tệp CSV thiếu cột latitude_deg/longitude_deg.`,
        });
        continue;
      }
      const latVal = parseExplicitDecimalNumber(cell(latIdx), decimalSeparator);
      const lonVal = parseExplicitDecimalNumber(cell(lonIdx), decimalSeparator);
      if (
        latVal === null ||
        lonVal === null ||
        !Number.isFinite(latVal) ||
        !Number.isFinite(lonVal)
      ) {
        rejectedItems.push({
          indexLabel: rowLabel,
          reasonVi:
            'Vĩ độ (`latitude_deg`) hoặc kinh độ (`longitude_deg`) trống hoặc không đúng định dạng số.',
        });
        continue;
      }
      original = {
        kind: 'geographic',
        crsCode: preset.code,
        latitudeDeg: latVal,
        longitudeDeg: lonVal,
        unit: 'degree',
      };
    } else {
      if (!hasProjCols) {
        rejectedItems.push({
          indexLabel: rowLabel,
          reasonVi: `CRS ${preset.code} là hệ phẳng chiếu nhưng tệp CSV thiếu cột northing_m/easting_m.`,
        });
        continue;
      }
      const northingVal = parseExplicitDecimalNumber(
        cell(northingIdx),
        decimalSeparator,
      );
      const eastingVal = parseExplicitDecimalNumber(
        cell(eastingIdx),
        decimalSeparator,
      );
      if (
        northingVal === null ||
        eastingVal === null ||
        !Number.isFinite(northingVal) ||
        !Number.isFinite(eastingVal)
      ) {
        rejectedItems.push({
          indexLabel: rowLabel,
          reasonVi:
            'Tọa độ phẳng `northing_m` (X Bắc) hoặc `easting_m` (Y Đông) trống hoặc không hợp lệ.',
        });
        continue;
      }
      original = {
        kind: 'projected',
        crsCode: preset.code,
        northingM: northingVal,
        eastingM: eastingVal,
        unit: 'meter',
        surveyingXYConvention: 'vietnam_x_north_y_east',
      };
    }

    const heightParsed =
      heightIdx !== -1
        ? parseExplicitDecimalNumber(cell(heightIdx), decimalSeparator)
        : null;
    if (heightParsed !== null && !Number.isFinite(heightParsed)) {
      rejectedItems.push({
        indexLabel: rowLabel,
        reasonVi: 'Giá trị độ cao (`height_m`) không phải số hợp lệ.',
      });
      continue;
    }

    const accParsed =
      accIdx !== -1
        ? parseExplicitDecimalNumber(cell(accIdx), decimalSeparator)
        : null;
    if (accParsed !== null && (!Number.isFinite(accParsed) || accParsed < 0)) {
      rejectedItems.push({
        indexLabel: rowLabel,
        reasonVi: 'Giá trị sai số ngang (`horizontal_accuracy_m`) không hợp lệ.',
      });
      continue;
    }

    const rawTags = cell(tagsIdx)
      .split(/[;|]/)
      .map((t) => sanitizeImportedText(t, 48))
      .filter((t) => t.length > 0);

    const created = createSurveyPointRecord({
      id: generateStableRecordId('pt'),
      name: rawName,
      category: normalizeCategory(cell(catIdx)),
      description: sanitizeImportedText(cell(descIdx), 500),
      tags: rawTags,
      original,
      heightMeters: heightParsed,
      heightType:
        heightParsed === null
          ? 'unknown'
          : normalizeHeightType(cell(heightTypeIdx)),
      verticalReference:
        heightParsed === null
          ? null
          : sanitizeImportedText(cell(vertRefIdx), 120) || null,
      horizontalAccuracyMeters: accParsed,
      observedAtIso: sanitizeImportedText(cell(observedAtIdx), 64) || null,
      provenance: 'imported_csv',
      isSyntheticExample: false,
      importedOriginalId: sanitizeImportedText(cell(sourceIdIdx), 120) || null,
      provenanceNoteVi: `Nhập cục bộ từ tệp CSV "${fileName}" (${rowLabel}).`,
      allowEducationalExtrapolation: options.allowEducationalExtrapolation,
      nowIso: options.nowIso,
    });

    if (!created.ok) {
      rejectedItems.push({
        indexLabel: rowLabel,
        reasonVi: created.messageVi,
      });
      continue;
    }

    usedCrsCodes.add(preset.code);
    for (const w of created.value.wgs84.warningsVi) {
      warningsSet.add(w);
    }
    acceptedPoints.push(created.value);
  }

  const duplicateWarningsVi = analyzeImportDuplicates(
    acceptedPoints,
    [],
    options.existingPoints ?? [],
    [],
  );

  return {
    ok: acceptedPoints.length > 0,
    format: 'csv',
    fileName,
    fileSizeBytes,
    proposedCrsSummaryVi:
      usedCrsCodes.size > 0
        ? [...usedCrsCodes].join(', ')
        : (options.fallbackCrsCode ?? 'Không xác định'),
    acceptedPoints,
    acceptedGeometries: [],
    rejectedItems,
    warningsVi: [...warningsSet],
    duplicateWarningsVi,
    totalVertexCount: acceptedPoints.length,
    hasIgnoredZCoordinates: false,
    fatalErrorVi:
      acceptedPoints.length === 0
        ? 'Không có dòng điểm hợp lệ nào trong tệp CSV để nhập.'
        : undefined,
  };
}

/**
 * Serializes SurveyPointRecord entries into app-native RFC 4180 UTF-8 CSV (full precision).
 * Escapes untrusted TEXT cells against spreadsheet formula injection (=, +, -, @, control prefix)
 * WITHOUT corrupting legitimate negative numeric coordinate cells.
 * Never flattens lines or polygons into point CSV.
 */
export function exportPointsToCsv(
  points: readonly SurveyPointRecord[],
  delimiter: CsvDelimiter = ',',
): string {
  const header = [
    'schema_version',
    'source_id',
    'name',
    'crs',
    'original_kind',
    'latitude_deg',
    'longitude_deg',
    'northing_m',
    'easting_m',
    'wgs84_lat_deg',
    'wgs84_lon_deg',
    'datum_operation',
    'height_m',
    'height_type',
    'vertical_reference',
    'horizontal_accuracy_m',
    'observed_at_iso',
    'category',
    'tags',
    'description',
    'provenance',
    'is_synthetic_example',
  ];

  const lines: string[] = [header.join(delimiter)];

  for (const pt of points) {
    const isGeo = pt.original.kind === 'geographic';
    const cells = [
      TLU_CSV_SCHEMA_VERSION,
      encodeCsvCell(sanitizeCsvTextCellForSpreadsheet(pt.id), delimiter),
      encodeCsvCell(sanitizeCsvTextCellForSpreadsheet(pt.name), delimiter),
      encodeCsvCell(pt.original.crsCode, delimiter),
      pt.original.kind,
      formatFullPrecisionNumberCell(isGeo ? pt.original.latitudeDeg : null),
      formatFullPrecisionNumberCell(isGeo ? pt.original.longitudeDeg : null),
      formatFullPrecisionNumberCell(!isGeo ? pt.original.northingM : null),
      formatFullPrecisionNumberCell(!isGeo ? pt.original.eastingM : null),
      formatFullPrecisionNumberCell(pt.wgs84.latitudeDeg),
      formatFullPrecisionNumberCell(pt.wgs84.longitudeDeg),
      encodeCsvCell(pt.wgs84.operationCode ?? '', delimiter),
      formatFullPrecisionNumberCell(pt.heightMeters),
      encodeCsvCell(pt.heightMeters === null ? '' : pt.heightType, delimiter),
      encodeCsvCell(
        sanitizeCsvTextCellForSpreadsheet(pt.verticalReference ?? ''),
        delimiter,
      ),
      formatFullPrecisionNumberCell(pt.horizontalAccuracyMeters),
      encodeCsvCell(pt.observedAtIso ?? '', delimiter),
      encodeCsvCell(pt.category, delimiter),
      encodeCsvCell(
        sanitizeCsvTextCellForSpreadsheet(pt.tags.join(';')),
        delimiter,
      ),
      encodeCsvCell(
        sanitizeCsvTextCellForSpreadsheet(pt.description),
        delimiter,
      ),
      encodeCsvCell(pt.provenance, delimiter),
      pt.isSyntheticExample ? 'true' : 'false',
    ];
    lines.push(cells.join(delimiter));
  }

  return lines.join('\r\n');
}
