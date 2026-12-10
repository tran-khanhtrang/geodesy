import { validatePositionSnapshot } from '../../core/validation/coordinates.ts';
import type {
  PositionErrorCode,
  PositionSnapshot,
} from '../../domain/models/position.ts';
import type {
  PositioningProvider,
  PositioningProviderStatus,
  PositionRequestOptions,
  PositionResult,
} from '../../domain/ports/positioning.ts';

export const DEFAULT_BROWSER_GEOLOCATION_OPTIONS: Required<PositionRequestOptions> =
  {
    enableHighAccuracy: true,
    timeoutMs: 15_000,
    maximumAgeMs: 0,
  };

export interface GeolocationCoordinatesLike {
  readonly latitude: number;
  readonly longitude: number;
  readonly accuracy: number | null | undefined;
  readonly altitude: number | null | undefined;
  readonly altitudeAccuracy: number | null | undefined;
}

export interface GeolocationPositionLike {
  readonly coords: GeolocationCoordinatesLike | null | undefined;
  readonly timestamp: number;
}

export interface GeolocationPositionErrorLike {
  readonly code: number;
  readonly message?: string;
}

export interface GeolocationApiLike {
  getCurrentPosition(
    successCallback: (position: GeolocationPositionLike) => void,
    errorCallback?: (error: GeolocationPositionErrorLike) => void,
    options?: {
      enableHighAccuracy?: boolean;
      timeout?: number;
      maximumAge?: number;
    },
  ): void;
}

export interface BrowserGeolocationEnvironment {
  readonly isSecureContext: boolean;
  readonly geolocation: GeolocationApiLike | null;
}

interface BrowserGlobalScope {
  readonly isSecureContext?: boolean;
  readonly navigator?: {
    readonly geolocation?: GeolocationApiLike;
  };
}

function readDefaultBrowserEnvironment(): BrowserGeolocationEnvironment {
  const scope = globalThis as unknown as BrowserGlobalScope;
  const geolocation =
    scope.navigator?.geolocation &&
    typeof scope.navigator.geolocation.getCurrentPosition === 'function'
      ? scope.navigator.geolocation
      : null;

  return {
    isSecureContext: Boolean(scope.isSecureContext),
    geolocation,
  };
}

function parseOptionalNullableMetric(
  value: number | null | undefined,
  allowNegative: boolean,
): { readonly ok: true; readonly value: number | null } | { readonly ok: false } {
  if (value === null || value === undefined) {
    return { ok: true, value: null };
  }
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return { ok: false };
  }
  if (!allowNegative && value < 0) {
    return { ok: false };
  }
  return { ok: true, value: Object.is(value, -0) ? 0 : value };
}

function mapGeolocationErrorCode(code: number): PositionErrorCode {
  switch (code) {
    case 1:
      return 'permission_denied';
    case 2:
      return 'position_unavailable';
    case 3:
      return 'timeout';
    default:
      return 'invalid_response';
  }
}

/**
 * Web Geolocation implementation of PositioningProvider.
 * Never requests location automatically — only when `getCurrentPosition()` is called
 * in response to deliberate user interaction.
 */
export class BrowserPositioningProvider implements PositioningProvider {
  readonly providerId = 'web-browser-geolocation';
  readonly sourceKind = 'device_browser_geolocation' as const;

  private readonly getEnvironment: () => BrowserGeolocationEnvironment;

  constructor(
    environmentProvider: () => BrowserGeolocationEnvironment = readDefaultBrowserEnvironment,
  ) {
    this.getEnvironment = environmentProvider;
  }

  getStatus(): PositioningProviderStatus {
    const env = this.getEnvironment();
    if (!env.isSecureContext) {
      return 'insecure_context';
    }
    if (!env.geolocation) {
      return 'unsupported';
    }
    return 'ready';
  }

  getCurrentPosition(
    options?: PositionRequestOptions,
  ): Promise<PositionResult> {
    const env = this.getEnvironment();

    if (!env.isSecureContext) {
      return Promise.resolve({
        ok: false,
        code: 'insecure_context',
        message:
          'Browser Geolocation requires a secure context (HTTPS or localhost).',
      });
    }

    if (!env.geolocation) {
      return Promise.resolve({
        ok: false,
        code: 'unsupported_environment',
        message: 'Browser Geolocation API is unavailable in this environment.',
      });
    }

    const effectiveOptions = {
      enableHighAccuracy:
        options?.enableHighAccuracy ??
        DEFAULT_BROWSER_GEOLOCATION_OPTIONS.enableHighAccuracy,
      timeout:
        options?.timeoutMs ?? DEFAULT_BROWSER_GEOLOCATION_OPTIONS.timeoutMs,
      maximumAge:
        options?.maximumAgeMs ??
        DEFAULT_BROWSER_GEOLOCATION_OPTIONS.maximumAgeMs,
    };

    const geolocationApi = env.geolocation;

    return new Promise<PositionResult>((resolve) => {
      let settled = false;
      const finish = (result: PositionResult) => {
        if (settled) {
          return;
        }
        settled = true;
        resolve(result);
      };

      try {
        geolocationApi.getCurrentPosition(
          (rawPosition) => {
            finish(normalizeBrowserPosition(rawPosition));
          },
          (rawError) => {
            const code =
              rawError && typeof rawError.code === 'number'
                ? mapGeolocationErrorCode(rawError.code)
                : 'invalid_response';
            finish({
              ok: false,
              code,
              message:
                rawError &&
                typeof rawError.message === 'string' &&
                rawError.message.trim().length > 0
                  ? rawError.message
                  : `Geolocation failed with error code ${String(rawError?.code ?? 'unknown')}.`,
            });
          },
          effectiveOptions,
        );
      } catch (err) {
        finish({
          ok: false,
          code: 'invalid_response',
          message:
            err instanceof Error
              ? err.message
              : 'Unexpected exception while invoking Browser Geolocation API.',
        });
      }
    });
  }
}

export function normalizeBrowserPosition(
  rawPosition: GeolocationPositionLike | null | undefined,
): PositionResult {
  if (!rawPosition || !rawPosition.coords) {
    return {
      ok: false,
      code: 'invalid_response',
      message: 'Browser geolocation returned a payload without coordinates.',
    };
  }

  const { coords, timestamp } = rawPosition;

  if (
    typeof coords.latitude !== 'number' ||
    typeof coords.longitude !== 'number' ||
    !Number.isFinite(coords.latitude) ||
    !Number.isFinite(coords.longitude)
  ) {
    return {
      ok: false,
      code: 'invalid_response',
      message: 'Browser geolocation returned non-finite latitude or longitude.',
    };
  }

  if (typeof timestamp !== 'number' || !Number.isFinite(timestamp)) {
    return {
      ok: false,
      code: 'invalid_response',
      message: 'Browser geolocation returned an invalid timestamp.',
    };
  }

  const timestampDate = new Date(timestamp);
  if (!Number.isFinite(timestampDate.getTime())) {
    return {
      ok: false,
      code: 'invalid_response',
      message: 'Browser geolocation timestamp could not be converted to ISO time.',
    };
  }

  const accuracyCheck = parseOptionalNullableMetric(coords.accuracy, false);
  const altitudeCheck = parseOptionalNullableMetric(coords.altitude, true);
  const altitudeAccuracyCheck = parseOptionalNullableMetric(
    coords.altitudeAccuracy,
    false,
  );

  if (!accuracyCheck.ok || !altitudeCheck.ok || !altitudeAccuracyCheck.ok) {
    return {
      ok: false,
      code: 'invalid_response',
      message:
        'Browser geolocation returned malformed accuracy or altitude values.',
    };
  }

  const snapshot: PositionSnapshot = {
    latitudeDeg: Object.is(coords.latitude, -0) ? 0 : coords.latitude,
    longitudeDeg: Object.is(coords.longitude, -0) ? 0 : coords.longitude,
    horizontalAccuracyMeters: accuracyCheck.value,
    altitudeMeters: altitudeCheck.value,
    altitudeAccuracyMeters: altitudeAccuracyCheck.value,
    heightType: altitudeCheck.value !== null ? 'ellipsoidal' : 'unknown',
    verticalDatum:
      altitudeCheck.value !== null
        ? 'WGS84 ellipsoid (device/browser reported)'
        : null,
    timestampIso: timestampDate.toISOString(),
    timestampMs: timestamp,
    source: 'device_browser_geolocation',
    crsCode: 'EPSG:4326',
  };

  const validation = validatePositionSnapshot(snapshot);
  if (!validation.valid) {
    return {
      ok: false,
      code: 'invalid_response',
      message: validation.issues
        .map((issue) => `${issue.field}: ${issue.message}`)
        .join('; '),
    };
  }

  return { ok: true, snapshot };
}
