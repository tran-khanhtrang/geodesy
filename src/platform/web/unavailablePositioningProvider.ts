import type {
  PositioningProvider,
  PositioningProviderStatus,
  PositionRequestOptions,
  PositionResult,
} from '../../domain/ports/positioning.ts';

/**
 * Phase 00 web positioning placeholder.
 * Deliberately does NOT call `navigator.geolocation` or trigger browser permission prompts.
 */
export class UnavailablePositioningProvider implements PositioningProvider {
  readonly providerId = 'web-phase-00-unavailable';
  readonly sourceKind = 'device_browser_geolocation' as const;

  getStatus(): PositioningProviderStatus {
    return 'not_implemented';
  }

  async getCurrentPosition(
    _options?: PositionRequestOptions,
  ): Promise<PositionResult> {
    return {
      ok: false,
      code: 'not_implemented',
      message:
        'Web Geolocation is deferred to Phase 01. No permission prompt or location query is performed in Phase 00.',
    };
  }
}
