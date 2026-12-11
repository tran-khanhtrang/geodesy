import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  DEFAULT_DMS_SECONDS_DECIMALS,
  decimalDegreesToDms,
  EDUCATIONAL_COORDINATE_EXAMPLE,
  formatDecimalDegrees,
  formatDmsAngle,
} from '../../core/geodesy/dms.ts';
import { parseDecimalDegreeInput } from '../../core/validation/decimalInput.ts';
import { generateStableRecordId } from '../../core/gis/pointFactory.ts';
import type { MapHandoffPayload } from '../../domain/models/mapHandoff.ts';
import type {
  PositionErrorCode,
  PositionSnapshot,
} from '../../domain/models/position.ts';
import type { PositioningProvider } from '../../domain/ports/positioning.ts';
import {
  BrowserPositioningProvider,
  DEFAULT_BROWSER_GEOLOCATION_OPTIONS,
} from '../../platform/web/browserPositioningProvider.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';
import {
  formatLocalTimestampWithTimezone,
  formatMetricMeters,
} from './formatters.ts';
import {
  INITIAL_POSITIONING_STATE,
  PositioningRequestController,
  type PositioningControllerState,
} from './positioningController.ts';

interface PositioningScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly provider?: PositioningProvider;
  readonly onHandoffToCoordinate?: (snapshot: PositionSnapshot) => void;
  readonly onHandoffToMap?: (payload: MapHandoffPayload) => void;
}

interface ManualConversionResult {
  readonly latitudeDeg: number;
  readonly longitudeDeg: number;
  readonly latitudeDmsText: string;
  readonly longitudeDmsText: string;
  readonly convertedAtMs: number;
}

interface CopyFeedbackState {
  readonly kind: 'success' | 'error';
  readonly message: string;
}

function getCurrentLocalOriginHint(): string {
  if (typeof window === 'undefined' || !window.location) {
    return 'http://localhost:<cổng-thực-tế>';
  }
  const port = window.location.port;
  return port ? `http://localhost:${port}` : 'http://localhost:<cổng-thực-tế>';
}

function getTroubleshootingGuide(code: PositionErrorCode): {
  readonly title: string;
  readonly guidance: string;
} {
  const localOriginHint = getCurrentLocalOriginHint();

  switch (code) {
    case 'permission_denied':
      return {
        title: 'Quyền truy cập vị trí đã bị từ chối',
        guidance:
          'Hãy kiểm tra quyền vị trí của trang web trong cài đặt trình duyệt (biểu tượng ổ khóa/quyền trang trên thanh địa chỉ) và bật quyền vị trí trong Windows Settings > Privacy & security > Location, sau đó nhấn "Đo lại". Bạn vẫn có thể dùng mục "Nhập tọa độ thủ công" bên dưới.',
      };
    case 'position_unavailable':
      return {
        title: 'Không thể xác định vị trí hiện tại',
        guidance:
          'Hãy kiểm tra dịch vụ định vị của hệ điều hành Windows, kết nối mạng (Wi-Fi) và khả năng hỗ trợ định vị của thiết bị, rồi thử lại hoặc nhập tọa độ thủ công.',
      };
    case 'timeout':
      return {
        title: 'Hết thời gian chờ phản hồi vị trí',
        guidance:
          'Trình duyệt chưa trả về vị trí trong giới hạn timeout của yêu cầu (15 giây sau khi cấp quyền). Hãy nhấn "Đo lại" ở nơi có tín hiệu mạng/định vị tốt hơn hoặc dùng chế độ "Nhập tọa độ thủ công".',
      };
    case 'insecure_context':
      return {
        title: 'Ngữ cảnh trình duyệt không bảo mật',
        guidance: `API định vị trình duyệt yêu cầu ngữ cảnh bảo mật. Hãy mở ứng dụng qua ${localOriginHint} hoặc kết nối HTTPS trên trình duyệt được hỗ trợ (không thay đổi thiết lập bảo mật của trình duyệt).`,
      };
    case 'unsupported_environment':
      return {
        title: 'Trình duyệt không hỗ trợ API định vị',
        guidance: `Trình duyệt hiện tại không cung cấp navigator.geolocation. Hãy mở ứng dụng bằng Microsoft Edge hoặc Google Chrome phiên bản hiện đại qua ${localOriginHint} hoặc HTTPS, hoặc sử dụng chế độ "Nhập tọa độ thủ công".`,
      };
    case 'invalid_response':
      return {
        title: 'Dữ liệu định vị trả về không hợp lệ',
        guidance:
          'Trình duyệt trả về tọa độ hoặc thông số ngoài miền hợp lệ. Ứng dụng không tạo số liệu thay thế; hãy nhấn "Đo lại" hoặc dùng chế độ "Nhập tọa độ thủ công".',
      };
    case 'not_implemented':
      return {
        title: 'Bộ cung cấp định vị chưa sẵn sàng',
        guidance:
          'Bộ cung cấp định vị hiện tại không kích hoạt truy vấn vị trí. Hãy sử dụng chế độ "Nhập tọa độ thủ công".',
      };
  }
}

function buildSnapshotDmsStrings(snapshot: PositionSnapshot): {
  readonly latDms: string;
  readonly lonDms: string;
} {
  const latResult = decimalDegreesToDms(
    snapshot.latitudeDeg,
    'latitude',
    DEFAULT_DMS_SECONDS_DECIMALS,
  );
  const lonResult = decimalDegreesToDms(
    snapshot.longitudeDeg,
    'longitude',
    DEFAULT_DMS_SECONDS_DECIMALS,
  );

  return {
    latDms: latResult.ok
      ? formatDmsAngle(latResult.value, {
          secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
          includeVietnameseDirection: true,
        })
      : 'Không thể quy đổi',
    lonDms: lonResult.ok
      ? formatDmsAngle(lonResult.value, {
          secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
          includeVietnameseDirection: true,
        })
      : 'Không thể quy đổi',
  };
}

export function PositioningScreen({
  messages,
  onBackHome,
  provider,
  onHandoffToCoordinate,
  onHandoffToMap,
}: PositioningScreenProps) {
  const effectiveProvider = useMemo(
    () => provider ?? new BrowserPositioningProvider(),
    [provider],
  );
  const providerStatus = effectiveProvider.getStatus();

  const [geoState, setGeoState] = useState<PositioningControllerState>(
    INITIAL_POSITIONING_STATE,
  );
  const controllerRef = useRef<PositioningRequestController | null>(null);

  useEffect(() => {
    const controller = new PositioningRequestController(
      effectiveProvider,
      (nextState) => {
        setGeoState(nextState);
      },
    );
    controllerRef.current = controller;

    return () => {
      controller.dispose();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [effectiveProvider]);

  const [browserCopyFeedback, setBrowserCopyFeedback] =
    useState<CopyFeedbackState | null>(null);

  // Manual entry state (intentionally blank — never prefilled as a live position)
  const [manualLatInput, setManualLatInput] = useState<string>('');
  const [manualLonInput, setManualLonInput] = useState<string>('');
  const [manualLatError, setManualLatError] = useState<string | null>(null);
  const [manualLonError, setManualLonError] = useState<string | null>(null);
  const [manualResult, setManualResult] =
    useState<ManualConversionResult | null>(null);
  const [manualCopyFeedback, setManualCopyFeedback] =
    useState<CopyFeedbackState | null>(null);

  const handleRequestLocation = () => {
    setBrowserCopyFeedback(null);
    void controllerRef.current?.requestCurrentPosition(
      DEFAULT_BROWSER_GEOLOCATION_OPTIONS,
    );
  };

  const handleCancelRequest = () => {
    controllerRef.current?.cancelActiveRequest();
  };

  const handleClearStaleSnapshot = () => {
    setBrowserCopyFeedback(null);
    controllerRef.current?.clearStaleSnapshot();
  };

  const handleCopyBrowserPosition = async (snapshot: PositionSnapshot) => {
    const dms = buildSnapshotDmsStrings(snapshot);
    const latDec = formatDecimalDegrees(
      snapshot.latitudeDeg,
      DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
    );
    const lonDec = formatDecimalDegrees(
      snapshot.longitudeDeg,
      DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
    );
    const payload = [
      `WGS84: ${latDec}°, ${lonDec}°`,
      `DMS: ${dms.latDms} | ${dms.lonDms}`,
      `Sai số ngang báo cáo: ${formatMetricMeters(snapshot.horizontalAccuracyMeters)}`,
      `Nguồn: Định vị thiết bị/trình duyệt (phương pháp định vị không xác định)`,
      `Thời điểm: ${snapshot.timestampIso}`,
    ].join('\n');

    const copyOutcome = await copyTextToClipboard(payload);
    setBrowserCopyFeedback(
      copyOutcome.ok
        ? {
            kind: 'success',
            message: 'Đã sao chép tọa độ định vị vào bộ nhớ tạm.',
          }
        : { kind: 'error', message: copyOutcome.reason },
    );
  };

  const handleManualConvert = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setManualCopyFeedback(null);

    const latParsed = parseDecimalDegreeInput(manualLatInput, 'latitude');
    const lonParsed = parseDecimalDegreeInput(manualLonInput, 'longitude');

    setManualLatError(latParsed.ok ? null : latParsed.message);
    setManualLonError(lonParsed.ok ? null : lonParsed.message);

    if (!latParsed.ok || !lonParsed.ok) {
      setManualResult(null);
      return;
    }

    const latDms = decimalDegreesToDms(
      latParsed.value,
      'latitude',
      DEFAULT_DMS_SECONDS_DECIMALS,
    );
    const lonDms = decimalDegreesToDms(
      lonParsed.value,
      'longitude',
      DEFAULT_DMS_SECONDS_DECIMALS,
    );

    if (!latDms.ok || !lonDms.ok) {
      setManualLatError(latDms.ok ? null : latDms.message);
      setManualLonError(lonDms.ok ? null : lonDms.message);
      setManualResult(null);
      return;
    }

    setManualResult({
      latitudeDeg: latParsed.value,
      longitudeDeg: lonParsed.value,
      latitudeDmsText: formatDmsAngle(latDms.value, {
        secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
        includeVietnameseDirection: true,
      }),
      longitudeDmsText: formatDmsAngle(lonDms.value, {
        secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
        includeVietnameseDirection: true,
      }),
      convertedAtMs: Date.now(),
    });
  };

  const handleFillEducationalExample = () => {
    setManualLatInput(String(EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg));
    setManualLonInput(String(EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg));
    setManualLatError(null);
    setManualLonError(null);
    setManualCopyFeedback(null);
  };

  const handleResetManual = () => {
    setManualLatInput('');
    setManualLonInput('');
    setManualLatError(null);
    setManualLonError(null);
    setManualResult(null);
    setManualCopyFeedback(null);
  };

  const handleCopyManualResult = async (result: ManualConversionResult) => {
    const latDec = formatDecimalDegrees(
      result.latitudeDeg,
      DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
    );
    const lonDec = formatDecimalDegrees(
      result.longitudeDeg,
      DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
    );
    const payload = [
      `WGS84 (Nhập thủ công — không phải kết quả định vị): ${latDec}°, ${lonDec}°`,
      `DMS: ${result.latitudeDmsText} | ${result.longitudeDmsText}`,
    ].join('\n');

    const copyOutcome = await copyTextToClipboard(payload);
    setManualCopyFeedback(
      copyOutcome.ok
        ? {
            kind: 'success',
            message: 'Đã sao chép tọa độ nhập thủ công vào bộ nhớ tạm.',
          }
        : { kind: 'error', message: copyOutcome.reason },
    );
  };

  const isLoading = geoState.status === 'loading';
  const primaryButtonLabel = isLoading
    ? 'Đang lấy vị trí...'
    : geoState.hasAttempted
      ? 'Đo lại'
      : 'Lấy vị trí hiện tại';

  const snapshot = geoState.snapshot;
  const snapshotDms = snapshot ? buildSnapshotDmsStrings(snapshot) : null;
  const snapshotTime = snapshot
    ? formatLocalTimestampWithTimezone(
        snapshot.timestampMs ?? Date.parse(snapshot.timestampIso),
      )
    : null;

  const manualConvertedTime = manualResult
    ? formatLocalTimestampWithTimezone(manualResult.convertedAtMs)
    : null;

  const errorGuide = geoState.error
    ? getTroubleshootingGuide(geoState.error.code)
    : null;

  const preflightEnvironmentGuide =
    !geoState.error &&
    (providerStatus === 'insecure_context' || providerStatus === 'unsupported')
      ? getTroubleshootingGuide(
          providerStatus === 'insecure_context'
            ? 'insecure_context'
            : 'unsupported_environment',
        )
      : null;

  return (
    <section className="feature-page" aria-labelledby="heading-positioning">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="positioning" size={24} />
          </span>
          <div>
            <h1 id="heading-positioning" className="page-title">
              {messages.features.positioning.title}
            </h1>
            <p className="page-subtitle">
              {messages.features.positioning.shortDescription}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={onBackHome}
        >
          ← {messages.nav.backToHome}
        </button>
      </div>

      {/* Section A: Real Device / Browser Geolocation */}
      <article
        className="panel panel--positioning"
        aria-labelledby="browser-geo-heading"
      >
        <div className="panel__head-row">
          <div>
            <h2 id="browser-geo-heading" className="panel__title">
              1. Định vị thiết bị / trình duyệt (Web Geolocation)
            </h2>
            <p className="panel__body">
              Ứng dụng chỉ yêu cầu quyền vị trí khi bạn chủ động nhấn nút bên
              dưới. Dữ liệu chỉ giữ tạm trong bộ nhớ trình duyệt và không gửi ra
              máy chủ ngoài.
            </p>
          </div>
          <span className="pill pill--teal">WGS84 (EPSG:4326)</span>
        </div>

        <div className="action-row">
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleRequestLocation}
            disabled={isLoading}
            aria-busy={isLoading}
          >
            {primaryButtonLabel}
          </button>

          {isLoading ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleCancelRequest}
            >
              Hủy chờ
            </button>
          ) : null}

          {snapshot && !isLoading ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => void handleCopyBrowserPosition(snapshot)}
            >
              Sao chép tọa độ
            </button>
          ) : null}

          {snapshot && !isLoading && !geoState.isSnapshotStale && onHandoffToCoordinate ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() => onHandoffToCoordinate(snapshot)}
            >
              Chuyển sang Chuyển đổi tọa độ →
            </button>
          ) : null}

          {snapshot && !isLoading && !geoState.isSnapshotStale && onHandoffToMap ? (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={() =>
                onHandoffToMap({
                  handoffId: generateStableRecordId('ho'),
                  sourceModule: 'positioning',
                  label: 'Vị trí trình duyệt (từ Định vị)',
                  provenance: 'browser_geolocation',
                  original: {
                    kind: 'geographic',
                    crsCode: 'EPSG:4326',
                    latitudeDeg: snapshot.latitudeDeg,
                    longitudeDeg: snapshot.longitudeDeg,
                    unit: 'degree',
                  },
                  wgs84: {
                    longitudeDeg: snapshot.longitudeDeg,
                    latitudeDeg: snapshot.latitudeDeg,
                    crsCode: 'EPSG:4326',
                    operationCode: null,
                    operationDirection: null,
                    assumptionsVi: [],
                    warningsVi: [],
                  },
                  heightMeters: snapshot.altitudeMeters,
                  heightType: snapshot.heightType,
                  verticalReference: snapshot.verticalDatum,
                  horizontalAccuracyMeters: snapshot.horizontalAccuracyMeters,
                  observedAtIso: snapshot.timestampIso,
                  isSyntheticExample: false,
                  notesVi: [
                    'Chuyển tạm thời từ màn hình Định vị (chưa tự lưu). Nguồn: trình duyệt/hệ điều hành, không phải GNSS chuyên dụng.',
                  ],
                })
              }
            >
              Đưa lên bản đồ →
            </button>
          ) : null}
        </div>

        <p className="field-hint">
          Tùy chọn yêu cầu: <code>enableHighAccuracy: true</code>,{' '}
          <code>timeout: 15000 ms</code>, <code>maximumAge: 0</code>. Độ chính
          xác cao chỉ là đề nghị tới trình duyệt/hệ điều hành (không đảm bảo),
          và thời gian chờ 15 giây không nhất thiết tính thời gian bạn thao tác
          trên hộp thoại cấp quyền.
        </p>

        {isLoading ? (
          <div className="status-callout" role="status" aria-live="polite">
            <p className="status-callout__headline">
              Đang chờ phản hồi vị trí từ trình duyệt...
            </p>
            <p className="status-callout__note">
              Nếu hộp thoại cấp quyền vị trí xuất hiện trên trình duyệt, hãy
              chọn Cho phép (Allow) để tiếp tục, hoặc nhấn &ldquo;Hủy chờ&rdquo;
              nếu muốn dừng.
            </p>
          </div>
        ) : null}

        {preflightEnvironmentGuide ? (
          <div className="alert-box alert-box--warning" role="status">
            <p className="alert-box__title">{preflightEnvironmentGuide.title}</p>
            <p className="alert-box__body">
              {preflightEnvironmentGuide.guidance}
            </p>
          </div>
        ) : null}

        {errorGuide ? (
          <div className="alert-box alert-box--error" role="alert">
            <p className="alert-box__title">{errorGuide.title}</p>
            <p className="alert-box__body">{errorGuide.guidance}</p>
          </div>
        ) : null}

        {browserCopyFeedback ? (
          <div
            className={
              browserCopyFeedback.kind === 'success'
                ? 'alert-box alert-box--info'
                : 'alert-box alert-box--warning'
            }
            role="status"
            aria-live="polite"
          >
            <p className="alert-box__body">{browserCopyFeedback.message}</p>
          </div>
        ) : null}

        {snapshot && snapshotDms && snapshotTime ? (
          <div
            className={
              geoState.isSnapshotStale
                ? 'result-card result-card--stale'
                : 'result-card'
            }
          >
            {geoState.isSnapshotStale ? (
              <div className="stale-banner" role="status">
                <div>
                  <strong>
                    Kết quả đo trước đó (đã cũ — lần đo lại mới nhất thất bại).
                  </strong>{' '}
                  Thời điểm gốc: {snapshotTime.localText}. Không xem đây là vị
                  trí vừa đo mới.
                </div>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={handleClearStaleSnapshot}
                >
                  Xóa kết quả cũ
                </button>
              </div>
            ) : (
              <div className="result-card__header">
                <span className="pill pill--teal">
                  Đã nhận vị trí từ trình duyệt
                </span>
                <span className="result-card__source">
                  Nguồn: Định vị thiết bị/trình duyệt (phương pháp định vị không
                  xác định)
                </span>
              </div>
            )}

            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>Vĩ độ / Latitude (WGS84, độ thập phân)</dt>
                <dd className="coord-value">
                  {formatDecimalDegrees(
                    snapshot.latitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  °
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Kinh độ / Longitude (WGS84, độ thập phân)</dt>
                <dd className="coord-value">
                  {formatDecimalDegrees(
                    snapshot.longitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  °
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Vĩ độ (Độ–Phút–Giây / DMS)</dt>
                <dd className="coord-value">{snapshotDms.latDms}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Kinh độ (Độ–Phút–Giây / DMS)</dt>
                <dd className="coord-value">{snapshotDms.lonDms}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Sai số ngang do trình duyệt báo cáo (m)</dt>
                <dd>
                  <strong>
                    {formatMetricMeters(snapshot.horizontalAccuracyMeters)}
                  </strong>
                  <div className="cell-note">
                    Bán kính ước lượng theo mức tin cậy 95% do API trình duyệt
                    công bố, không phải sai số đo kiểm độc lập và không xác nhận
                    tín hiệu từ vệ tinh GPS.
                  </div>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>
                  Độ cao ellipsoid WGS84 do thiết bị/trình duyệt cung cấp (m)
                </dt>
                <dd>
                  <strong>{formatMetricMeters(snapshot.altitudeMeters)}</strong>
                  <div className="cell-note">
                    Không phải độ cao thủy chuẩn, cao độ hệ VN-2000 hay mốc cao
                    độ đã kiểm định. Giá trị thiếu được hiển thị là &ldquo;Không
                    có dữ liệu&rdquo;, không thay bằng 0.
                  </div>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Sai số độ cao (m)</dt>
                <dd>{formatMetricMeters(snapshot.altitudeAccuracyMeters)}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Thời điểm lấy vị trí</dt>
                <dd>
                  <div>{snapshotTime.localText}</div>
                  <div className="cell-note">
                    UTC (ISO-8601): <code>{snapshotTime.isoText}</code>
                  </div>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Nguồn</dt>
                <dd>
                  Định vị thiết bị/trình duyệt (phương pháp định vị không xác
                  định)
                </dd>
              </div>
            </dl>

            <p className="field-hint">
              Lưu ý biểu diễn số: Vĩ độ/kinh độ hiển thị tối đa 7 chữ số thập
              phân và giây DMS tới 3 chữ số (giá trị số gốc được giữ nguyên bên
              trong). Số chữ số hiển thị không đồng nghĩa với độ chính xác đo
              thực tế.
            </p>
          </div>
        ) : null}
      </article>

      {/* Section B: Manual Coordinate Entry */}
      <article
        className="panel"
        aria-labelledby="manual-coordinate-heading"
      >
        <div className="panel__head-row">
          <div>
            <h2 id="manual-coordinate-heading" className="panel__title">
              2. Nhập tọa độ thủ công (Dự phòng & Học tập)
            </h2>
            <p className="panel__body">
              Hoạt động hoàn toàn độc lập trên trình duyệt, không cần quyền vị
              trí, không cần mạng sau khi đã tải ứng dụng.
            </p>
          </div>
          <span className="pill pill--outline">Độ thập phân → DMS</span>
        </div>

        <div className="example-box">
          <p className="example-box__text">
            <strong>Ví dụ học thuật cố định (không phải vị trí của bạn):</strong>{' '}
            Vĩ độ <code>{EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg}°</code>,
            Kinh độ <code>{EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg}°</code>{' '}
            → <code>{EDUCATIONAL_COORDINATE_EXAMPLE.expectedLatitudeDms}</code>,{' '}
            <code>{EDUCATIONAL_COORDINATE_EXAMPLE.expectedLongitudeDms}</code>.
          </p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleFillEducationalExample}
          >
            Điền ví dụ mẫu
          </button>
        </div>

        <form className="coord-form" onSubmit={handleManualConvert} noValidate>
          <div className="coord-form__grid">
            <div className="form-field">
              <label htmlFor="manual-lat" className="form-field__label">
                Vĩ độ / Latitude (WGS84, độ thập phân — phạm vi -90 đến 90°)
              </label>
              <input
                id="manual-lat"
                name="latitude"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ví dụ: 21.0285 hoặc -21.0285"
                value={manualLatInput}
                onChange={(e) => {
                  setManualLatInput(e.target.value);
                  if (manualLatError) setManualLatError(null);
                }}
                aria-invalid={manualLatError !== null}
                aria-describedby={
                  manualLatError
                    ? 'manual-format-hint manual-lat-error'
                    : 'manual-format-hint'
                }
                className={
                  manualLatError
                    ? 'text-input text-input--invalid'
                    : 'text-input'
                }
              />
              {manualLatError ? (
                <p id="manual-lat-error" className="field-error" role="alert">
                  {manualLatError}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="manual-lon" className="form-field__label">
                Kinh độ / Longitude (WGS84, độ thập phân — phạm vi -180 đến
                180°)
              </label>
              <input
                id="manual-lon"
                name="longitude"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ví dụ: 105.8542 hoặc -105.8542"
                value={manualLonInput}
                onChange={(e) => {
                  setManualLonInput(e.target.value);
                  if (manualLonError) setManualLonError(null);
                }}
                aria-invalid={manualLonError !== null}
                aria-describedby={
                  manualLonError
                    ? 'manual-format-hint manual-lon-error'
                    : 'manual-format-hint'
                }
                className={
                  manualLonError
                    ? 'text-input text-input--invalid'
                    : 'text-input'
                }
              />
              {manualLonError ? (
                <p id="manual-lon-error" className="field-error" role="alert">
                  {manualLonError}
                </p>
              ) : null}
            </div>
          </div>

          <p id="manual-format-hint" className="field-hint">
            Định dạng hỗ trợ: số thập phân có dấu (<code>+</code>/<code>-</code>
            ), dấu chấm (<code>.</code>) hoặc dấu phẩy (<code>,</code>) thập
            phân; không dùng dấu phân tách hàng nghìn và không để trống. Giá trị
            0° quy ước bán cầu Bắc (N) / Đông (E).
          </p>

          <div className="action-row">
            <button type="submit" className="btn btn--primary">
              Chuyển sang độ–phút–giây
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleResetManual}
            >
              Xóa
            </button>
            {manualResult ? (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => void handleCopyManualResult(manualResult)}
              >
                Sao chép tọa độ
              </button>
            ) : null}
          </div>
        </form>

        {manualCopyFeedback ? (
          <div
            className={
              manualCopyFeedback.kind === 'success'
                ? 'alert-box alert-box--info'
                : 'alert-box alert-box--warning'
            }
            role="status"
            aria-live="polite"
          >
            <p className="alert-box__body">{manualCopyFeedback.message}</p>
          </div>
        ) : null}

        {manualResult && manualConvertedTime ? (
          <div className="result-card result-card--manual">
            <div className="result-card__header">
              <span className="pill pill--outline">
                Nhập thủ công — không phải kết quả định vị
              </span>
              {onHandoffToMap ? (
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() =>
                    onHandoffToMap({
                      handoffId: generateStableRecordId('ho'),
                      sourceModule: 'positioning',
                      label: `Tọa độ thủ công (${manualResult.latitudeDeg.toFixed(4)}°, ${manualResult.longitudeDeg.toFixed(4)}°)`,
                      provenance: 'manual_input',
                      original: {
                        kind: 'geographic',
                        crsCode: 'EPSG:4326',
                        latitudeDeg: manualResult.latitudeDeg,
                        longitudeDeg: manualResult.longitudeDeg,
                        unit: 'degree',
                      },
                      wgs84: {
                        longitudeDeg: manualResult.longitudeDeg,
                        latitudeDeg: manualResult.latitudeDeg,
                        crsCode: 'EPSG:4326',
                        operationCode: null,
                        operationDirection: null,
                        assumptionsVi: [],
                        warningsVi: [],
                      },
                      heightMeters: null,
                      heightType: 'unknown',
                      verticalReference: null,
                      horizontalAccuracyMeters: null,
                      observedAtIso: null,
                      isSyntheticExample: false,
                      notesVi: [
                        'Chuyển từ mục Nhập tọa độ thủ công (Phase 01) — không phải đo định vị thiết bị.',
                      ],
                    })
                  }
                >
                  Đưa lên bản đồ →
                </button>
              ) : null}
            </div>
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>Nguồn</dt>
                <dd>
                  <strong>Nhập thủ công — không phải kết quả định vị</strong>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Vĩ độ / Latitude (WGS84, độ thập phân)</dt>
                <dd className="coord-value">
                  {formatDecimalDegrees(
                    manualResult.latitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  °
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Kinh độ / Longitude (WGS84, độ thập phân)</dt>
                <dd className="coord-value">
                  {formatDecimalDegrees(
                    manualResult.longitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  °
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Vĩ độ (Độ–Phút–Giây / DMS)</dt>
                <dd className="coord-value">{manualResult.latitudeDmsText}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Kinh độ (Độ–Phút–Giây / DMS)</dt>
                <dd className="coord-value">{manualResult.longitudeDmsText}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Thời điểm quy đổi cục bộ</dt>
                <dd>
                  {manualConvertedTime.localText}{' '}
                  <span className="cell-note">
                    (không phải thời điểm đo định vị; không có sai số hay độ cao
                    thiết bị)
                  </span>
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </article>

      {/* Section C: Concise Learning Note */}
      <article
        className="panel panel--accent"
        aria-labelledby="geo-learning-note-heading"
      >
        <h2 id="geo-learning-note-heading" className="panel__title">
          Ghi chú học thuật
        </h2>
        <ul className="bullet-list">
          <li>
            Vĩ độ và kinh độ WGS84 là <strong>tọa độ góc</strong> (đơn vị độ,
            phút, giây), không phải khoảng cách phẳng tính bằng mét.
          </li>
          <li>
            Định vị trên máy tính xách tay/PC qua trình duyệt thường dựa vào
            Wi-Fi, mạng hoặc dịch vụ định vị hệ điều hành, không đảm bảo sử dụng
            tín hiệu vệ tinh GNSS.
          </li>
          <li>
            Màn hình Định vị xuất tọa độ địa lý WGS 84 (φ, λ); để chuyển sang
            VN-2000 hoặc phép chiếu TM-3/UTM, hãy nhấn nút{' '}
            <strong>Chuyển sang Chuyển đổi tọa độ →</strong> hoặc mở mục{' '}
            <strong>2. Chuyển đổi tọa độ</strong>.
          </li>
        </ul>
      </article>
    </section>
  );
}
