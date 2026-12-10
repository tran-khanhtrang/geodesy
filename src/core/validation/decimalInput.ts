import { NUMERICAL_POLICY } from '../geodesy/constants.ts';
import {
  normalizeSignedZero,
  type GeographicAxis,
} from '../geodesy/dms.ts';

export type DecimalInputErrorCode =
  | 'blank'
  | 'malformed'
  | 'not_finite'
  | 'out_of_range';

export type DecimalInputParseResult =
  | { readonly ok: true; readonly value: number }
  | {
      readonly ok: false;
      readonly code: DecimalInputErrorCode;
      readonly message: string;
    };

/**
 * Strict signed decimal number syntax:
 * - Accepts optional leading '+' or '-'.
 * - Accepts integer or decimal with '.' or unambiguous decimal ','.
 * - Rejects whitespace-only strings, thousand separators (e.g. '1,234.56'),
 *   multiple decimal marks, trailing units/text, scientific notation, and partial parses.
 */
const STRICT_DECIMAL_PATTERN = /^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/;

export function parseDecimalDegreeInput(
  rawInput: string,
  axis: GeographicAxis,
): DecimalInputParseResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      code: 'blank',
      message:
        axis === 'latitude'
          ? 'Vĩ độ không được để trống.'
          : 'Kinh độ không được để trống.',
    };
  }

  if (!STRICT_DECIMAL_PATTERN.test(trimmed)) {
    return {
      ok: false,
      code: 'malformed',
      message:
        'Định dạng số không hợp lệ. Nhập số thập phân (dùng dấu chấm "." hoặc dấu phẩy "," thập phân, không kèm ký tự khác).',
    };
  }

  const normalizedStr = trimmed.replace(',', '.');
  const parsed = Number(normalizedStr);

  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      code: 'not_finite',
      message: 'Giá trị tọa độ phải là số hữu hạn.',
    };
  }

  const bounds =
    axis === 'latitude'
      ? NUMERICAL_POLICY.latitudeBoundsDeg
      : NUMERICAL_POLICY.longitudeBoundsDeg;

  if (parsed < bounds.min || parsed > bounds.max) {
    return {
      ok: false,
      code: 'out_of_range',
      message:
        axis === 'latitude'
          ? 'Vĩ độ phải nằm trong khoảng từ -90 đến 90 độ.'
          : 'Kinh độ phải nằm trong khoảng từ -180 đến 180 độ.',
    };
  }

  return {
    ok: true,
    value: normalizeSignedZero(parsed),
  };
}

/**
 * Strict signed decimal parser for meter values (projected X/Y or ECEF X/Y/Z).
 * Reuses the exact same unambiguous decimal dot/comma grammar as Phase 01.
 */
export function parseSignedDecimalMeterInput(
  rawInput: string,
  fieldLabelVi: string,
): DecimalInputParseResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return {
      ok: false,
      code: 'blank',
      message: `${fieldLabelVi} không được để trống.`,
    };
  }

  if (!STRICT_DECIMAL_PATTERN.test(trimmed)) {
    return {
      ok: false,
      code: 'malformed',
      message: `${fieldLabelVi} không đúng định dạng số thập phân (dùng dấu "." hoặc ",", không kèm đơn vị hay dấu phân tách hàng nghìn).`,
    };
  }

  const parsed = Number(trimmed.replace(',', '.'));
  if (!Number.isFinite(parsed)) {
    return {
      ok: false,
      code: 'not_finite',
      message: `${fieldLabelVi} phải là số hữu hạn.`,
    };
  }

  return {
    ok: true,
    value: normalizeSignedZero(parsed),
  };
}
