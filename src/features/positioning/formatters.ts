export interface FormattedTimestamp {
  readonly localText: string;
  readonly isoText: string;
}

/**
 * Formats an epoch timestamp (ms) into Vietnamese local date/time with explicit timezone.
 * Uses explicit ECMA-402 component options (never combining dateStyle/timeStyle with timeZoneName).
 */
export function formatLocalTimestampWithTimezone(
  timestampMs: number,
): FormattedTimestamp {
  const date = new Date(timestampMs);
  const isoText = date.toISOString();

  try {
    const localText = new Intl.DateTimeFormat('vi-VN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    }).format(date);

    return { localText, isoText };
  } catch {
    return {
      localText: date.toLocaleString('vi-VN'),
      isoText,
    };
  }
}

export function formatMetricMeters(value: number | null): string {
  if (value === null) {
    return 'Không có dữ liệu';
  }
  const rounded = Number(value.toFixed(2));
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  return `${normalized} m`;
}
