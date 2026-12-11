/**
 * Pure deterministic guard preventing trailing OpenLayers `singleclick` events
 * (emitted ~250 ms after a drawing-completion `pointerup`, e.g. closing a Polygon
 * by clicking Vertex 1 or closing a LineString by clicking its last vertex) from
 * overriding the newly selected geometry once interaction mode switches back to `pan_select`.
 *
 * How it stays race-free and never swallows genuine user clicks:
 * - `markDrawingCompleted()` arms suppression right on `drawend` / `drawabort`.
 * - Any trailing `singleclick` from that finishing gesture arrives BEFORE any new
 *   `pointerdown` occurs, so `shouldSuppressSingleClick()` consumes and drops it.
 * - As soon as the user performs a NEW explicit `pointerdown` in `pan_select` mode,
 *   `notifyFreshPanSelectPointerDown()` disarms the guard immediately, so the user's
 *   next click is always handled on the very first attempt.
 */
export class DrawTrailingClickGuard {
  private armed = false;

  markDrawingCompleted(): void {
    this.armed = true;
  }

  notifyFreshPanSelectPointerDown(): void {
    this.armed = false;
  }

  shouldSuppressSingleClick(): boolean {
    if (!this.armed) {
      return false;
    }
    this.armed = false;
    return true;
  }

  isArmed(): boolean {
    return this.armed;
  }

  reset(): void {
    this.armed = false;
  }
}
