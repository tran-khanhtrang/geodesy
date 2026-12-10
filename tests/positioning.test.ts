import { describe, expect, it } from 'vitest';
import {
  decimalDegreesToDms,
  formatDmsAngle,
} from '../src/core/geodesy/dms.ts';
import { parseDecimalDegreeInput } from '../src/core/validation/decimalInput.ts';
import type {
  PositioningProvider,
  PositionResult,
} from '../src/domain/ports/positioning.ts';
import {
  formatLocalTimestampWithTimezone,
  formatMetricMeters,
} from '../src/features/positioning/formatters.ts';
import { PositioningRequestController } from '../src/features/positioning/positioningController.ts';
import {
  BrowserPositioningProvider,
  DEFAULT_BROWSER_GEOLOCATION_OPTIONS,
  type BrowserGeolocationEnvironment,
  type GeolocationPositionLike,
} from '../src/platform/web/browserPositioningProvider.ts';

// Explicitly synthetic fixture — NOT any real user's coordinates.
const SYNTHETIC_FIXTURE_TIMESTAMP_MS = Date.UTC(2026, 11, 10, 5, 0, 0);

function createFakeEnvironment(
  overrides: Partial<BrowserGeolocationEnvironment>,
): () => BrowserGeolocationEnvironment {
  return () => ({
    isSecureContext: true,
    geolocation: null,
    ...overrides,
  });
}

describe('BrowserPositioningProvider (injected fake browser environments — synthetic fixtures)', () => {
  it('returns validated snapshot with forwarded default options and optional altitude', async () => {
    let capturedOptions:
      | { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number }
      | undefined;

    const syntheticPosition: GeolocationPositionLike = {
      coords: {
        latitude: 21.0285,
        longitude: 105.8542,
        accuracy: 18.5,
        altitude: 14.2,
        altitudeAccuracy: 6.0,
      },
      timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
    };

    const provider = new BrowserPositioningProvider(
      createFakeEnvironment({
        isSecureContext: true,
        geolocation: {
          getCurrentPosition: (success, _error, options) => {
            capturedOptions = options;
            success(syntheticPosition);
          },
        },
      }),
    );

    expect(provider.getStatus()).toBe('ready');

    const result = await provider.getCurrentPosition();
    expect(capturedOptions).toEqual({
      enableHighAccuracy: DEFAULT_BROWSER_GEOLOCATION_OPTIONS.enableHighAccuracy,
      timeout: DEFAULT_BROWSER_GEOLOCATION_OPTIONS.timeoutMs,
      maximumAge: DEFAULT_BROWSER_GEOLOCATION_OPTIONS.maximumAgeMs,
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.snapshot.latitudeDeg).toBe(21.0285);
      expect(result.snapshot.longitudeDeg).toBe(105.8542);
      expect(result.snapshot.horizontalAccuracyMeters).toBe(18.5);
      expect(result.snapshot.altitudeMeters).toBe(14.2);
      expect(result.snapshot.altitudeAccuracyMeters).toBe(6.0);
      expect(result.snapshot.heightType).toBe('ellipsoidal');
      expect(result.snapshot.source).toBe('device_browser_geolocation');
      expect(result.snapshot.timestampMs).toBe(SYNTHETIC_FIXTURE_TIMESTAMP_MS);
    }
  });

  it('keeps missing altitude/altitudeAccuracy as null and preserves genuine zero altitude', async () => {
    const missingAltProvider = new BrowserPositioningProvider(
      createFakeEnvironment({
        geolocation: {
          getCurrentPosition: (success) => {
            success({
              coords: {
                latitude: 21.0285,
                longitude: 105.8542,
                accuracy: 42,
                altitude: null,
                altitudeAccuracy: null,
              },
              timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
            });
          },
        },
      }),
    );

    const missingResult = await missingAltProvider.getCurrentPosition();
    expect(missingResult.ok).toBe(true);
    if (missingResult.ok) {
      expect(missingResult.snapshot.altitudeMeters).toBeNull();
      expect(missingResult.snapshot.altitudeAccuracyMeters).toBeNull();
      expect(missingResult.snapshot.heightType).toBe('unknown');
    }

    const zeroAltProvider = new BrowserPositioningProvider(
      createFakeEnvironment({
        geolocation: {
          getCurrentPosition: (success) => {
            success({
              coords: {
                latitude: 0,
                longitude: 0,
                accuracy: 10,
                altitude: 0,
                altitudeAccuracy: 0,
              },
              timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
            });
          },
        },
      }),
    );

    const zeroResult = await zeroAltProvider.getCurrentPosition();
    expect(zeroResult.ok).toBe(true);
    if (zeroResult.ok) {
      expect(zeroResult.snapshot.altitudeMeters).toBe(0);
      expect(zeroResult.snapshot.altitudeAccuracyMeters).toBe(0);
      expect(zeroResult.snapshot.heightType).toBe('ellipsoidal');
    }
  });

  it('maps permission denied, position unavailable, timeout, unsupported API, and insecure context', async () => {
    const insecureProvider = new BrowserPositioningProvider(
      createFakeEnvironment({
        isSecureContext: false,
        geolocation: { getCurrentPosition: () => {} },
      }),
    );
    expect(insecureProvider.getStatus()).toBe('insecure_context');
    const insecureRes = await insecureProvider.getCurrentPosition();
    expect(insecureRes.ok).toBe(false);
    if (!insecureRes.ok) expect(insecureRes.code).toBe('insecure_context');

    const unsupportedProvider = new BrowserPositioningProvider(
      createFakeEnvironment({ isSecureContext: true, geolocation: null }),
    );
    expect(unsupportedProvider.getStatus()).toBe('unsupported');
    const unsupportedRes = await unsupportedProvider.getCurrentPosition();
    expect(unsupportedRes.ok).toBe(false);
    if (!unsupportedRes.ok) {
      expect(unsupportedRes.code).toBe('unsupported_environment');
    }

    const errorMappings: Array<[number, string]> = [
      [1, 'permission_denied'],
      [2, 'position_unavailable'],
      [3, 'timeout'],
    ];

    for (const [errCode, expectedCode] of errorMappings) {
      const errProvider = new BrowserPositioningProvider(
        createFakeEnvironment({
          geolocation: {
            getCurrentPosition: (_success, error) => {
              error?.({ code: errCode, message: `Simulated error ${errCode}` });
            },
          },
        }),
      );
      const res = await errProvider.getCurrentPosition();
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.code).toBe(expectedCode);
    }
  });

  it('rejects invalid provider payloads without fabricating fallback coordinates', async () => {
    const invalidPayloads: GeolocationPositionLike[] = [
      {
        coords: {
          latitude: 95,
          longitude: 105,
          accuracy: 10,
          altitude: null,
          altitudeAccuracy: null,
        },
        timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
      },
      {
        coords: {
          latitude: Number.NaN,
          longitude: 105,
          accuracy: 10,
          altitude: null,
          altitudeAccuracy: null,
        },
        timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
      },
      {
        coords: {
          latitude: 21,
          longitude: 105,
          accuracy: -5,
          altitude: null,
          altitudeAccuracy: null,
        },
        timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
      },
      {
        coords: {
          latitude: 21,
          longitude: 105,
          accuracy: 10,
          altitude: Number.POSITIVE_INFINITY,
          altitudeAccuracy: null,
        },
        timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
      },
      {
        coords: null,
        timestamp: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
      },
    ];

    for (const payload of invalidPayloads) {
      const provider = new BrowserPositioningProvider(
        createFakeEnvironment({
          geolocation: {
            getCurrentPosition: (success) => success(payload),
          },
        }),
      );
      const res = await provider.getCurrentPosition();
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.code).toBe('invalid_response');
    }
  });
});

describe('PositioningRequestController lifecycle and safeguards', () => {
  it('never requests location on creation and prevents duplicate simultaneous requests', async () => {
    let callCount = 0;
    let resolvePending: ((result: PositionResult) => void) | null = null;

    const fakeProvider: PositioningProvider = {
      providerId: 'synthetic-test-provider',
      sourceKind: 'device_browser_geolocation',
      getStatus: () => 'ready',
      getCurrentPosition: () => {
        callCount += 1;
        return new Promise<PositionResult>((resolve) => {
          resolvePending = resolve;
        });
      },
    };

    const controller = new PositioningRequestController(fakeProvider);
    // No automatic call on mount/instantiation
    expect(callCount).toBe(0);
    expect(controller.getState().status).toBe('idle');

    const first = controller.requestCurrentPosition();
    const duplicate = controller.requestCurrentPosition();

    expect(callCount).toBe(1);
    expect(controller.getState().status).toBe('loading');
    expect(await duplicate).toBe(false);

    resolvePending!({
      ok: true,
      snapshot: {
        latitudeDeg: 21.0285,
        longitudeDeg: 105.8542,
        horizontalAccuracyMeters: 20,
        altitudeMeters: null,
        altitudeAccuracyMeters: null,
        heightType: 'unknown',
        verticalDatum: null,
        timestampIso: new Date(SYNTHETIC_FIXTURE_TIMESTAMP_MS).toISOString(),
        timestampMs: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
        source: 'device_browser_geolocation',
        crsCode: 'EPSG:4326',
      },
    });

    expect(await first).toBe(true);
    expect(controller.getState().status).toBe('success');
    expect(controller.getState().isSnapshotStale).toBe(false);
  });

  it('marks prior snapshot as stale when a subsequent remeasurement fails', async () => {
    let attempt = 0;
    const fakeProvider: PositioningProvider = {
      providerId: 'synthetic-test-provider',
      sourceKind: 'device_browser_geolocation',
      getStatus: () => 'ready',
      getCurrentPosition: async () => {
        attempt += 1;
        if (attempt === 1) {
          return {
            ok: true,
            snapshot: {
              latitudeDeg: 21.0285,
              longitudeDeg: 105.8542,
              horizontalAccuracyMeters: 15,
              altitudeMeters: null,
              altitudeAccuracyMeters: null,
              heightType: 'unknown',
              verticalDatum: null,
              timestampIso: new Date(
                SYNTHETIC_FIXTURE_TIMESTAMP_MS,
              ).toISOString(),
              timestampMs: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
              source: 'device_browser_geolocation',
              crsCode: 'EPSG:4326',
            },
          };
        }
        return {
          ok: false,
          code: 'timeout',
          message: 'Timed out on remeasurement',
        };
      },
    };

    const controller = new PositioningRequestController(fakeProvider);
    await controller.requestCurrentPosition();
    expect(controller.getState().status).toBe('success');
    expect(controller.getState().isSnapshotStale).toBe(false);

    await controller.requestCurrentPosition();
    expect(controller.getState().status).toBe('error');
    expect(controller.getState().error?.code).toBe('timeout');
    expect(controller.getState().snapshot).not.toBeNull();
    expect(controller.getState().isSnapshotStale).toBe(true);

    controller.clearStaleSnapshot();
    expect(controller.getState().snapshot).toBeNull();
    expect(controller.getState().isSnapshotStale).toBe(false);
  });

  it('ignores late callbacks after cancel or dispose (unmount/navigation)', async () => {
    let resolveLate: ((result: PositionResult) => void) | null = null;
    const fakeProvider: PositioningProvider = {
      providerId: 'synthetic-test-provider',
      sourceKind: 'device_browser_geolocation',
      getStatus: () => 'ready',
      getCurrentPosition: () =>
        new Promise<PositionResult>((resolve) => {
          resolveLate = resolve;
        }),
    };

    const stateUpdates: string[] = [];
    const controller = new PositioningRequestController(fakeProvider, (s) => {
      stateUpdates.push(s.status);
    });

    const pending = controller.requestCurrentPosition();
    controller.dispose();

    resolveLate!({
      ok: true,
      snapshot: {
        latitudeDeg: 21.0285,
        longitudeDeg: 105.8542,
        horizontalAccuracyMeters: 10,
        altitudeMeters: null,
        altitudeAccuracyMeters: null,
        heightType: 'unknown',
        verticalDatum: null,
        timestampIso: new Date(SYNTHETIC_FIXTURE_TIMESTAMP_MS).toISOString(),
        timestampMs: SYNTHETIC_FIXTURE_TIMESTAMP_MS,
        source: 'device_browser_geolocation',
        crsCode: 'EPSG:4326',
      },
    });

    expect(await pending).toBe(false);
    expect(controller.getState().snapshot).toBeNull();
    expect(stateUpdates).toEqual(['loading']);
  });

  it('keeps manual coordinate conversion completely independent of browser geolocation', () => {
    const lat = parseDecimalDegreeInput('21.0285', 'latitude');
    const lon = parseDecimalDegreeInput('105.8542', 'longitude');
    expect(lat.ok && lon.ok).toBe(true);
    if (lat.ok && lon.ok) {
      const latDms = decimalDegreesToDms(lat.value, 'latitude');
      const lonDms = decimalDegreesToDms(lon.value, 'longitude');
      expect(latDms.ok && formatDmsAngle(latDms.value)).toBe('21°01′42.600″ N');
      expect(lonDms.ok && formatDmsAngle(lonDms.value)).toBe(
        '105°51′15.120″ E',
      );
    }
  });

  it('formats local timestamps with timezone (ECMA-402 safe) and preserves null vs 0 meters', () => {
    const formatted = formatLocalTimestampWithTimezone(
      SYNTHETIC_FIXTURE_TIMESTAMP_MS,
    );
    expect(formatted.isoText).toBe('2026-12-10T05:00:00.000Z');
    expect(formatted.localText.trim().length).toBeGreaterThan(0);

    expect(formatMetricMeters(null)).toBe('Không có dữ liệu');
    expect(formatMetricMeters(0)).toBe('0 m');
    expect(formatMetricMeters(-0)).toBe('0 m');
    expect(formatMetricMeters(18.546)).toBe('18.55 m');
  });
});
