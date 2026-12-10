import type {
  PositionErrorCode,
  PositionSnapshot,
} from '../../domain/models/position.ts';
import type {
  PositioningProvider,
  PositionRequestOptions,
} from '../../domain/ports/positioning.ts';

export type PositioningFlowStatus = 'idle' | 'loading' | 'success' | 'error';

export interface PositioningErrorState {
  readonly code: PositionErrorCode;
  readonly detail: string;
}

export interface PositioningControllerState {
  readonly status: PositioningFlowStatus;
  readonly snapshot: PositionSnapshot | null;
  /**
   * True when a remeasurement failed after an earlier reading succeeded.
   * Ensures UI never silently presents a previous position as a fresh measurement.
   */
  readonly isSnapshotStale: boolean;
  readonly error: PositioningErrorState | null;
  readonly hasAttempted: boolean;
}

export type PositioningStateListener = (
  state: PositioningControllerState,
) => void;

export const INITIAL_POSITIONING_STATE: PositioningControllerState = {
  status: 'idle',
  snapshot: null,
  isSnapshotStale: false,
  error: null,
  hasAttempted: false,
};

/**
 * Manages deliberate browser geolocation requests safely:
 * - Never triggers a request on construction.
 * - Prevents duplicate simultaneous requests while loading.
 * - Ignores late callbacks after cancellation or unmount disposal.
 * - Explicitly marks any earlier snapshot as stale when a remeasurement fails.
 */
export class PositioningRequestController {
  private state: PositioningControllerState = INITIAL_POSITIONING_STATE;
  private activeRequestId = 0;
  private disposed = false;
  private readonly provider: PositioningProvider;
  private readonly listener?: PositioningStateListener;

  constructor(
    provider: PositioningProvider,
    listener?: PositioningStateListener,
  ) {
    this.provider = provider;
    this.listener = listener;
  }

  getState(): PositioningControllerState {
    return this.state;
  }

  private emit(next: PositioningControllerState): void {
    this.state = next;
    this.listener?.(next);
  }

  async requestCurrentPosition(
    options?: PositionRequestOptions,
  ): Promise<boolean> {
    if (this.disposed || this.state.status === 'loading') {
      return false;
    }

    const requestId = ++this.activeRequestId;
    this.emit({
      ...this.state,
      status: 'loading',
      error: null,
      hasAttempted: true,
    });

    const result = await this.provider.getCurrentPosition(options);

    if (this.disposed || requestId !== this.activeRequestId) {
      return false;
    }

    if (result.ok) {
      this.emit({
        status: 'success',
        snapshot: result.snapshot,
        isSnapshotStale: false,
        error: null,
        hasAttempted: true,
      });
      return true;
    }

    this.emit({
      status: 'error',
      snapshot: this.state.snapshot,
      isSnapshotStale: this.state.snapshot !== null,
      error: {
        code: result.code,
        detail: result.message,
      },
      hasAttempted: true,
    });
    return false;
  }

  cancelActiveRequest(): void {
    if (this.disposed || this.state.status !== 'loading') {
      return;
    }
    this.activeRequestId += 1;
    this.emit({
      ...this.state,
      status: this.state.snapshot ? 'success' : 'idle',
      isSnapshotStale: this.state.snapshot !== null ? this.state.isSnapshotStale : false,
    });
  }

  clearStaleSnapshot(): void {
    if (this.disposed) {
      return;
    }
    this.emit({
      ...this.state,
      snapshot: null,
      isSnapshotStale: false,
      status: this.state.error ? 'error' : 'idle',
    });
  }

  dispose(): void {
    this.disposed = true;
    this.activeRequestId += 1;
  }
}
