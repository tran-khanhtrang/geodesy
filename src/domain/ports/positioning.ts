import type {
  PositionErrorCode,
  PositionSnapshot,
  PositionSourceKind,
} from '../models/position.ts';

export type PositioningProviderStatus =
  | 'not_implemented'
  | 'ready'
  | 'unsupported'
  | 'insecure_context';

export interface PositionRequestOptions {
  readonly enableHighAccuracy?: boolean;
  readonly timeoutMs?: number;
  readonly maximumAgeMs?: number;
}

export type PositionResult =
  | { readonly ok: true; readonly snapshot: PositionSnapshot }
  | {
      readonly ok: false;
      readonly code: PositionErrorCode;
      readonly message: string;
    };

/**
 * Platform-independent positioning contract.
 * Implemented by a non-requesting stub in Phase 00, Web Geolocation in Phase 01,
 * and an optional Capacitor/Android adapter in Phase 06.
 */
export interface PositioningProvider {
  readonly providerId: string;
  readonly sourceKind: PositionSourceKind;
  getStatus(): PositioningProviderStatus;
  getCurrentPosition(options?: PositionRequestOptions): Promise<PositionResult>;
}
