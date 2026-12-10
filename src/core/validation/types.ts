export type ValidationCode =
  | 'required'
  | 'not_finite'
  | 'out_of_range'
  | 'incompatible_unit'
  | 'incompatible_axis_order'
  | 'crs_mismatch'
  | 'invalid_timestamp'
  | 'unverified_parameters';

export interface ValidationIssue {
  readonly field: string;
  readonly code: ValidationCode;
  readonly message: string;
}

export type ValidationResult =
  | { readonly valid: true; readonly issues: readonly [] }
  | { readonly valid: false; readonly issues: readonly ValidationIssue[] };

export function toValidationResult(issues: ValidationIssue[]): ValidationResult {
  if (issues.length === 0) {
    return { valid: true, issues: [] };
  }
  return { valid: false, issues };
}
