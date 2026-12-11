import type { VerticalHeightType } from './crs.ts';
import type {
  CanonicalWgs84Position,
  OriginalCoordinateRecord,
  SurveyPointProvenance,
} from './surveyPoint.ts';

export type MapHandoffSourceModule =
  | 'positioning'
  | 'coordinate'
  | 'projection'
  | 'calculator_direct'
  | 'calculator_map_sheet'
  | 'points_locate';

export interface MapHandoffPayload {
  readonly handoffId: string;
  readonly sourceModule: MapHandoffSourceModule;
  readonly label: string;
  readonly provenance: SurveyPointProvenance;
  readonly original: OriginalCoordinateRecord;
  readonly wgs84: CanonicalWgs84Position;
  readonly heightMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalReference: string | null;
  readonly horizontalAccuracyMeters: number | null;
  readonly observedAtIso: string | null;
  readonly isSyntheticExample: boolean;
  readonly notesVi: readonly string[];
  /** Set when locating an already-saved record from Quản lý điểm đo. */
  readonly existingSavedRecordId?: string;
  readonly existingSavedRecordType?: 'point' | 'geometry';
  /** Optional map-sheet national code (e.g. 'F-48') to highlight when jumping from MapSheetTab. */
  readonly highlightSheetCode?: string;
}
