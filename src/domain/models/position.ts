import type { VerticalHeightType } from './crs.ts';

/**
 * Web Geolocation does not reliably report whether GPS/GNSS, Wi-Fi, or IP was used.
 * Position records must explicitly distinguish browser/device geolocation from manual entry.
 */
export type PositionSourceKind =
  | 'device_browser_geolocation'
  | 'manual_entry'
  | 'native_gnss_future';

export type PositionErrorCode =
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unsupported_environment'
  | 'insecure_context'
  | 'invalid_response'
  | 'not_implemented';

export interface PositionSnapshot {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  /** Missing accuracy must be null, never 0 by default. */
  readonly horizontalAccuracyMeters: number | null;
  /** Missing altitude must be null, never 0 by default. */
  readonly altitudeMeters: number | null;
  /** Missing altitude accuracy must be null, never 0 by default. */
  readonly altitudeAccuracyMeters: number | null;
  readonly heightType: VerticalHeightType;
  readonly verticalDatum: string | null;
  readonly timestampIso: string;
  /** Raw epoch milliseconds from the provider (e.g. GeolocationPosition.timestamp), when available. */
  readonly timestampMs?: number;
  readonly source: PositionSourceKind;
  readonly crsCode: string;
}
