import type { CoordinateValue } from './coordinate.ts';
import type { VerticalHeightType } from './crs.ts';

export interface SurveyPoint {
  readonly id: string;
  readonly name: string;
  readonly coordinate: CoordinateValue;
  readonly horizontalCrsCode: string;
  readonly elevationMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalDatum: string | null;
  readonly horizontalAccuracyMeters: number | null;
  readonly recordedAtIso: string;
  readonly description: string;
}
