import { useMemo, useState } from 'react';
import {
  DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  DEFAULT_DMS_SECONDS_DECIMALS,
  decimalDegreesToDms,
  EDUCATIONAL_COORDINATE_EXAMPLE,
  formatDecimalDegrees,
  formatDmsAngle,
  getCrsPreset,
  SUPPORTED_CRS_LIST,
  transformCoordinates,
  type CoordinateTransformFailure,
  type CoordinateTransformSuccess,
  type NamedCoordinatePair,
  type NamedProjectedPair,
  type RegisteredCrsCode,
} from '../../core/geodesy/index.ts';
import {
  parseDecimalDegreeInput,
  parseSignedDecimalMeterInput,
} from '../../core/validation/decimalInput.ts';
import {
  generateStableRecordId,
  resolveCanonicalWgs84,
} from '../../core/gis/pointFactory.ts';
import type { MapHandoffPayload } from '../../domain/models/mapHandoff.ts';
import type { OriginalCoordinateRecord } from '../../domain/models/surveyPoint.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';
import {
  formatLocalTimestampWithTimezone,
  formatMetricMeters,
} from '../positioning/formatters.ts';

interface CoordinateScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly handedOffPosition?: PositionSnapshot | null;
  readonly onClearHandedOffPosition?: () => void;
  readonly onHandoffToMap?: (payload: MapHandoffPayload) => void;
}

interface ComparisonSummary {
  readonly tm3: CoordinateTransformSuccess;
  readonly utm: CoordinateTransformSuccess;
  readonly tm3Inverse: CoordinateTransformSuccess;
  readonly utmInverse: CoordinateTransformSuccess;
}

interface CopyFeedbackState {
  readonly kind: 'success' | 'error';
  readonly message: string;
}

function formatMeters3(value: number): string {
  const normalized = Object.is(value, -0) ? 0 : value;
  return normalized.toFixed(3);
}

function formatCrsOptionLabel(code: RegisteredCrsCode): string {
  const preset = getCrsPreset(code);
  if (!preset) return code;
  const kindVi = preset.kind === 'geographic' ? 'Địa lý' : 'Phẳng';
  return `${preset.code} — ${preset.name} (${preset.datumCode} · ${kindVi})`;
}

export function CoordinateScreen({
  messages,
  onBackHome,
  handedOffPosition,
  onClearHandedOffPosition,
  onHandoffToMap,
}: CoordinateScreenProps) {
  const [sourceCrsCode, setSourceCrsCode] =
    useState<RegisteredCrsCode>('EPSG:4326');
  const [targetCrsCode, setTargetCrsCode] =
    useState<RegisteredCrsCode>('EPSG:5897');

  // Primary inputs: geographic uses latInput / lonInput; projected uses xNorthingInput / yEastingInput
  const [firstInput, setFirstInput] = useState<string>('');
  const [secondInput, setSecondInput] = useState<string>('');
  const [firstError, setFirstError] = useState<string | null>(null);
  const [secondError, setSecondError] = useState<string | null>(null);

  const [allowExtrapolation, setAllowExtrapolation] = useState<boolean>(false);
  const [lastResult, setLastResult] =
    useState<CoordinateTransformSuccess | null>(null);
  const [resultIsStale, setResultIsStale] = useState<boolean>(false);
  const [transformError, setTransformError] =
    useState<CoordinateTransformFailure | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedbackState | null>(
    null,
  );
  const [loadedHandoffMeta, setLoadedHandoffMeta] =
    useState<PositionSnapshot | null>(null);

  const [comparison, setComparison] = useState<ComparisonSummary | null>(null);

  const sourceCrs = useMemo(
    () => getCrsPreset(sourceCrsCode)!,
    [sourceCrsCode],
  );
  const targetCrs = useMemo(
    () => getCrsPreset(targetCrsCode)!,
    [targetCrsCode],
  );

  const markStaleOnEdit = () => {
    setCopyFeedback(null);
    setTransformError(null);
    if (lastResult) {
      setResultIsStale(true);
    }
  };

  const handleSourceCrsChange = (nextCode: RegisteredCrsCode) => {
    const nextPreset = getCrsPreset(nextCode);
    setSourceCrsCode(nextCode);
    if (nextPreset && nextPreset.kind !== sourceCrs.kind) {
      setFirstInput('');
      setSecondInput('');
    }
    setFirstError(null);
    setSecondError(null);
    setAllowExtrapolation(false);
    setLoadedHandoffMeta(null);
    markStaleOnEdit();
  };

  const handleTargetCrsChange = (nextCode: RegisteredCrsCode) => {
    setTargetCrsCode(nextCode);
    setAllowExtrapolation(false);
    markStaleOnEdit();
  };

  const handleConvert = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCopyFeedback(null);
    setTransformError(null);

    let parsedInput: NamedCoordinatePair;

    if (sourceCrs.kind === 'geographic') {
      const latRes = parseDecimalDegreeInput(firstInput, 'latitude');
      const lonRes = parseDecimalDegreeInput(secondInput, 'longitude');
      setFirstError(latRes.ok ? null : latRes.message);
      setSecondError(lonRes.ok ? null : lonRes.message);
      if (!latRes.ok || !lonRes.ok) {
        setLastResult(null);
        setResultIsStale(false);
        return;
      }
      parsedInput = {
        kind: 'geographic',
        latitudeDeg: latRes.value,
        longitudeDeg: lonRes.value,
      };
    } else {
      const xNorthRes = parseSignedDecimalMeterInput(
        firstInput,
        'Tọa độ X (Northing / Bắc)',
      );
      const yEastRes = parseSignedDecimalMeterInput(
        secondInput,
        'Tọa độ Y (Easting / Đông)',
      );
      setFirstError(xNorthRes.ok ? null : xNorthRes.message);
      setSecondError(yEastRes.ok ? null : yEastRes.message);
      if (!xNorthRes.ok || !yEastRes.ok) {
        setLastResult(null);
        setResultIsStale(false);
        return;
      }
      parsedInput = {
        kind: 'projected',
        northingM: xNorthRes.value,
        eastingM: yEastRes.value,
        vietnameseXNorthingM: xNorthRes.value,
        vietnameseYEastingM: yEastRes.value,
      };
    }

    const outcome = transformCoordinates({
      sourceCrsCode,
      targetCrsCode,
      input: parsedInput,
      allowEducationalExtrapolation: allowExtrapolation,
    });

    if (!outcome.ok) {
      setLastResult(null);
      setResultIsStale(false);
      setTransformError(outcome);
      return;
    }

    setLastResult(outcome);
    setResultIsStale(false);
    setTransformError(null);
  };

  const handleSwapDirection = () => {
    setCopyFeedback(null);
    setFirstError(null);
    setSecondError(null);
    setTransformError(null);
    setAllowExtrapolation(false);

    const prevSource = sourceCrsCode;
    const prevTarget = targetCrsCode;
    setSourceCrsCode(prevTarget);
    setTargetCrsCode(prevSource);

    // Move RAW unrounded output into inputs when a fresh result exists
    if (lastResult && !resultIsStale) {
      if (lastResult.output.kind === 'geographic') {
        setFirstInput(String(lastResult.output.latitudeDeg));
        setSecondInput(String(lastResult.output.longitudeDeg));
      } else {
        setFirstInput(String(lastResult.output.northingM));
        setSecondInput(String(lastResult.output.eastingM));
      }
      setLastResult(null);
      setResultIsStale(false);
      setLoadedHandoffMeta(null);
    } else {
      if (sourceCrs.kind !== targetCrs.kind) {
        setFirstInput('');
        setSecondInput('');
      }
      setLastResult(null);
      setResultIsStale(false);
    }
  };

  const handleFillSample = () => {
    setSourceCrsCode('EPSG:4326');
    setFirstInput(String(EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg));
    setSecondInput(String(EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg));
    setFirstError(null);
    setSecondError(null);
    setTransformError(null);
    setAllowExtrapolation(false);
    setLoadedHandoffMeta(null);
    setCopyFeedback(null);
    if (lastResult) {
      setResultIsStale(true);
    }
  };

  const handleLoadHandoff = () => {
    if (!handedOffPosition) return;
    setSourceCrsCode('EPSG:4326');
    setFirstInput(String(handedOffPosition.latitudeDeg));
    setSecondInput(String(handedOffPosition.longitudeDeg));
    setFirstError(null);
    setSecondError(null);
    setTransformError(null);
    setAllowExtrapolation(false);
    setLoadedHandoffMeta(handedOffPosition);
    setCopyFeedback(null);
    if (lastResult) {
      setResultIsStale(true);
    }
  };

  const handleClear = () => {
    setFirstInput('');
    setSecondInput('');
    setFirstError(null);
    setSecondError(null);
    setAllowExtrapolation(false);
    setLastResult(null);
    setResultIsStale(false);
    setTransformError(null);
    setCopyFeedback(null);
    setLoadedHandoffMeta(null);
  };

  const handleCopyResult = async (result: CoordinateTransformSuccess) => {
    const lines: string[] = [
      `TLU Geodesy Lab — Chuyển đổi tọa độ (${result.sourceCrs.code} → ${result.targetCrs.code})`,
      `Phép biến đổi datum: ${
        result.operationUsed
          ? `${result.operationUsed.operationCode} (${result.operationUsed.name}, ${
              result.operationDirection === 'forward' ? 'Thuận' : 'Nghịch'
            })`
          : 'Không chuyển đổi datum (cùng datum)'
      }`,
    ];

    if (result.output.kind === 'geographic') {
      const latDms = decimalDegreesToDms(
        result.output.latitudeDeg,
        'latitude',
        DEFAULT_DMS_SECONDS_DECIMALS,
      );
      const lonDms = decimalDegreesToDms(
        result.output.longitudeDeg,
        'longitude',
        DEFAULT_DMS_SECONDS_DECIMALS,
      );
      lines.push(
        `Vĩ độ (φ): ${formatDecimalDegrees(result.output.latitudeDeg, DEFAULT_DECIMAL_DEGREES_MAX_DIGITS)}° (${latDms.ok ? formatDmsAngle(latDms.value) : ''})`,
        `Kinh độ (λ): ${formatDecimalDegrees(result.output.longitudeDeg, DEFAULT_DECIMAL_DEGREES_MAX_DIGITS)}° (${lonDms.ok ? formatDmsAngle(lonDms.value) : ''})`,
      );
    } else {
      lines.push(
        `X (Northing / Bắc): ${formatMeters3(result.output.northingM)} m`,
        `Y (Easting / Đông): ${formatMeters3(result.output.eastingM)} m`,
        `[Quy ước trục EPSG chính thức: E=${formatMeters3(result.output.eastingM)} m, N=${formatMeters3(result.output.northingM)} m]`,
      );
    }

    const res = await copyTextToClipboard(lines.join('\n'));
    setCopyFeedback(
      res.ok
        ? { kind: 'success', message: 'Đã sao chép kết quả chuyển đổi.' }
        : { kind: 'error', message: res.reason },
    );
  };

  const handleRunComparison = () => {
    const sampleGeo: NamedCoordinatePair = {
      kind: 'geographic',
      latitudeDeg: EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg,
      longitudeDeg: EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg,
    };

    const tm3 = transformCoordinates({
      sourceCrsCode: 'EPSG:4326',
      targetCrsCode: 'EPSG:5897',
      input: sampleGeo,
    });
    const utm = transformCoordinates({
      sourceCrsCode: 'EPSG:4326',
      targetCrsCode: 'EPSG:3405',
      input: sampleGeo,
    });

    if (!tm3.ok || !utm.ok) {
      return;
    }

    const tm3Inv = transformCoordinates({
      sourceCrsCode: 'EPSG:5897',
      targetCrsCode: 'EPSG:4326',
      input: tm3.output,
    });
    const utmInv = transformCoordinates({
      sourceCrsCode: 'EPSG:3405',
      targetCrsCode: 'EPSG:4326',
      input: utm.output,
    });

    if (tm3Inv.ok && utmInv.ok) {
      setComparison({
        tm3,
        utm,
        tm3Inverse: tm3Inv,
        utmInverse: utmInv,
      });
    }
  };

  const handoffTimeText = handedOffPosition
    ? formatLocalTimestampWithTimezone(
        handedOffPosition.timestampMs ??
          Date.parse(handedOffPosition.timestampIso),
      ).localText
    : null;

  const loadedMetaTimeText = loadedHandoffMeta
    ? formatLocalTimestampWithTimezone(
        loadedHandoffMeta.timestampMs ??
          Date.parse(loadedHandoffMeta.timestampIso),
      ).localText
    : null;

  const outputGeoDms = useMemo(() => {
    if (!lastResult || lastResult.output.kind !== 'geographic') {
      return null;
    }
    const latRes = decimalDegreesToDms(
      lastResult.output.latitudeDeg,
      'latitude',
      DEFAULT_DMS_SECONDS_DECIMALS,
    );
    const lonRes = decimalDegreesToDms(
      lastResult.output.longitudeDeg,
      'longitude',
      DEFAULT_DMS_SECONDS_DECIMALS,
    );
    return {
      lat: latRes.ok
        ? formatDmsAngle(latRes.value, {
            secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
            includeVietnameseDirection: true,
          })
        : '—',
      lon: lonRes.ok
        ? formatDmsAngle(lonRes.value, {
            secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
            includeVietnameseDirection: true,
          })
        : '—',
    };
  }, [lastResult]);

  return (
    <section className="feature-page" aria-labelledby="heading-coordinate">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="coordinate" size={24} />
          </span>
          <div>
            <h1 id="heading-coordinate" className="page-title">
              {messages.features.coordinate.title}
            </h1>
            <p className="page-subtitle">
              {messages.features.coordinate.shortDescription}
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

      {/* Optional in-memory handoff banner from Phase 01 */}
      {handedOffPosition ? (
        <div className="alert-box alert-box--info" role="status">
          <div className="panel__head-row">
            <div>
              <p className="alert-box__title">
                Có tọa độ WGS 84 tạm trong bộ nhớ từ phân hệ Định vị (Phase 01)
              </p>
              <p className="alert-box__body">
                Nguồn: Định vị thiết bị/trình duyệt · Thời điểm:{' '}
                {handoffTimeText} · Sai số ngang báo cáo:{' '}
                {formatMetricMeters(handedOffPosition.horizontalAccuracyMeters)}
                . Độ cao GNSS (nếu có) <strong>không</strong> được đưa vào phép
                chuyển đổi 2D.
              </p>
            </div>
            <div className="action-row action-row--compact">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handleLoadHandoff}
              >
                Nạp tọa độ từ Định vị
              </button>
              {onClearHandedOffPosition ? (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setLoadedHandoffMeta(null);
                    onClearHandedOffPosition();
                  }}
                >
                  Xóa tạm
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {/* Main Coordinate Conversion Card */}
      <article className="panel" aria-labelledby="coord-form-heading">
        <div className="panel__head-row">
          <div>
            <h2 id="coord-form-heading" className="panel__title">
              1. Thiết lập hệ quy chiếu & nhập tọa độ
            </h2>
            <p className="panel__body">
              Tất cả phép tính chạy hoàn toàn cục bộ trên trình duyệt; không tự
              động gọi định vị và không chuyển đổi trước khi bạn nhấn{' '}
              <strong>Chuyển đổi</strong>.
            </p>
          </div>
          <span className="pill pill--teal">EPSG:6960 (Học thuật)</span>
        </div>

        <form className="coord-form" onSubmit={handleConvert} noValidate>
          <div className="coord-form__grid">
            <div className="form-field">
              <label htmlFor="source-crs" className="form-field__label">
                Hệ quy chiếu nguồn (Source CRS)
              </label>
              <select
                id="source-crs"
                name="sourceCrsCode"
                className="select-input"
                value={sourceCrsCode}
                onChange={(e) =>
                  handleSourceCrsChange(e.target.value as RegisteredCrsCode)
                }
              >
                {SUPPORTED_CRS_LIST.map((preset) => (
                  <option key={preset.code} value={preset.code}>
                    {formatCrsOptionLabel(preset.code)}
                  </option>
                ))}
              </select>
              <span className="cell-note">
                Datum: {sourceCrs.datumName} · Trục EPSG:{' '}
                {sourceCrs.officialAxisLabel}
              </span>
            </div>

            <div className="form-field">
              <label htmlFor="target-crs" className="form-field__label">
                Hệ quy chiếu đích (Target CRS)
              </label>
              <select
                id="target-crs"
                name="targetCrsCode"
                className="select-input"
                value={targetCrsCode}
                onChange={(e) =>
                  handleTargetCrsChange(e.target.value as RegisteredCrsCode)
                }
              >
                {SUPPORTED_CRS_LIST.map((preset) => (
                  <option key={preset.code} value={preset.code}>
                    {formatCrsOptionLabel(preset.code)}
                  </option>
                ))}
              </select>
              <span className="cell-note">
                Datum: {targetCrs.datumName} · Trục EPSG:{' '}
                {targetCrs.officialAxisLabel}
              </span>
            </div>
          </div>

          <div className="example-box">
            <p className="example-box__text">
              <strong>Ví dụ học thuật cố định (tọa độ tổng hợp, WGS 84):</strong>{' '}
              Vĩ độ <code>{EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg}°</code>,
              Kinh độ{' '}
              <code>{EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg}°</code>.
            </p>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleFillSample}
            >
              Điền ví dụ mẫu
            </button>
          </div>

          <div className="coord-form__grid coord-form__grid--spaced">
            <div className="form-field">
              <label htmlFor="coord-first-input" className="form-field__label">
                {sourceCrs.kind === 'geographic'
                  ? 'Vĩ độ / Latitude φ (độ thập phân, -90 đến 90°)'
                  : 'X — Northing / Bắc (mét, quy ước trắc địa Việt Nam)'}
              </label>
              <input
                id="coord-first-input"
                name="coordFirstInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={
                  sourceCrs.kind === 'geographic'
                    ? 'Ví dụ: 21.0285'
                    : 'Ví dụ: 2326345.312'
                }
                value={firstInput}
                onChange={(e) => {
                  setFirstInput(e.target.value);
                  if (firstError) setFirstError(null);
                  markStaleOnEdit();
                }}
                aria-invalid={firstError !== null}
                aria-describedby={
                  firstError
                    ? 'coord-input-hint coord-first-error'
                    : 'coord-input-hint'
                }
                className={
                  firstError ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {firstError ? (
                <p id="coord-first-error" className="field-error" role="alert">
                  {firstError}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="coord-second-input" className="form-field__label">
                {sourceCrs.kind === 'geographic'
                  ? 'Kinh độ / Longitude λ (độ thập phân, -180 đến 180°)'
                  : 'Y — Easting / Đông (mét, quy ước trắc địa Việt Nam)'}
              </label>
              <input
                id="coord-second-input"
                name="coordSecondInput"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder={
                  sourceCrs.kind === 'geographic'
                    ? 'Ví dụ: 105.8542'
                    : 'Ví dụ: 588591.944'
                }
                value={secondInput}
                onChange={(e) => {
                  setSecondInput(e.target.value);
                  if (secondError) setSecondError(null);
                  markStaleOnEdit();
                }}
                aria-invalid={secondError !== null}
                aria-describedby={
                  secondError
                    ? 'coord-input-hint coord-second-error'
                    : 'coord-input-hint'
                }
                className={
                  secondError ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {secondError ? (
                <p id="coord-second-error" className="field-error" role="alert">
                  {secondError}
                </p>
              ) : null}
            </div>
          </div>

          <p id="coord-input-hint" className="field-hint">
            Hỗ trợ số thập phân có dấu (<code>.</code> hoặc <code>,</code>),
            không dùng dấu phân tách hàng nghìn. Với hệ tọa độ phẳng, EPSG dùng
            thứ tự (E, N) nhưng giao diện trắc địa Việt Nam ghi rõ{' '}
            <strong>X (Northing/Bắc)</strong> và{' '}
            <strong>Y (Easting/Đông)</strong> để tránh nhầm trục.
          </p>

          {transformError?.canAllowExtrapolation ? (
            <label className="checkbox-row">
              <input
                id="coord-allow-extrapolation"
                name="allowExtrapolation"
                type="checkbox"
                checked={allowExtrapolation}
                onChange={(e) => setAllowExtrapolation(e.target.checked)}
              />
              <span>
                Tôi xác nhận cho phép ngoại suy học tập ngoài vùng múi chiếu
                danh định (chỉ trong miền ổn định số).
              </span>
            </label>
          ) : null}

          <div className="action-row">
            <button type="submit" className="btn btn--primary">
              Chuyển đổi
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleSwapDirection}
            >
              Đảo chiều
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleClear}
            >
              Xóa
            </button>
            {lastResult && !resultIsStale ? (
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleCopyResult(lastResult)}
                >
                  Sao chép kết quả
                </button>
                {onHandoffToMap ? (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      const orig: OriginalCoordinateRecord =
                        lastResult.output.kind === 'geographic'
                          ? {
                              kind: 'geographic',
                              crsCode: lastResult.targetCrs.code,
                              latitudeDeg: lastResult.output.latitudeDeg,
                              longitudeDeg: lastResult.output.longitudeDeg,
                              unit: 'degree',
                            }
                          : {
                              kind: 'projected',
                              crsCode: lastResult.targetCrs.code,
                              northingM: lastResult.output.northingM,
                              eastingM: lastResult.output.eastingM,
                              unit: 'meter',
                              surveyingXYConvention: 'vietnam_x_north_y_east',
                            };
                      const canonical = resolveCanonicalWgs84(
                        orig,
                        allowExtrapolation,
                      );
                      if (!canonical.ok) {
                        setCopyFeedback({
                          kind: 'error',
                          message: canonical.messageVi,
                        });
                        return;
                      }
                      onHandoffToMap({
                        handoffId: generateStableRecordId('ho'),
                        sourceModule: 'coordinate',
                        label: `Kết quả chuyển đổi (${lastResult.sourceCrs.code} → ${lastResult.targetCrs.code})`,
                        provenance: 'coordinate_transform',
                        original: orig,
                        wgs84: {
                          ...canonical.value,
                          operationCode:
                            lastResult.operationUsed?.operationCode ??
                            canonical.value.operationCode,
                          operationDirection:
                            lastResult.operationDirection ??
                            canonical.value.operationDirection,
                          warningsVi: [
                            ...new Set([
                              ...lastResult.warnings.map((w) => w.messageVi),
                              ...canonical.value.warningsVi,
                            ]),
                          ],
                        },
                        heightMeters: null,
                        heightType: 'unknown',
                        verticalReference: null,
                        horizontalAccuracyMeters: null,
                        observedAtIso: null,
                        isSyntheticExample: false,
                        notesVi: [
                          `Chuyển từ màn hình Chuyển đổi tọa độ (${lastResult.sourceCrs.code} → ${lastResult.targetCrs.code}).`,
                          ...(lastResult.assumedHeightNoteVi
                            ? [lastResult.assumedHeightNoteVi]
                            : []),
                        ],
                      });
                    }}
                  >
                    Đưa lên bản đồ →
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </form>

        {transformError ? (
          <div className="alert-box alert-box--error" role="alert">
            <p className="alert-box__title">Không thể thực hiện chuyển đổi</p>
            <p className="alert-box__body">{transformError.messageVi}</p>
          </div>
        ) : null}

        {copyFeedback ? (
          <div
            className={
              copyFeedback.kind === 'success'
                ? 'alert-box alert-box--info'
                : 'alert-box alert-box--warning'
            }
            role="status"
          >
            <p className="alert-box__body">{copyFeedback.message}</p>
          </div>
        ) : null}

        {lastResult ? (
          <div
            className={
              resultIsStale ? 'result-card result-card--stale' : 'result-card'
            }
          >
            {resultIsStale ? (
              <div className="stale-banner" role="status">
                <strong>
                  Kết quả cũ (đầu vào hoặc hệ quy chiếu vừa thay đổi).
                </strong>{' '}
                Nhấn &ldquo;Chuyển đổi&rdquo; để tính lại kết quả mới.
              </div>
            ) : (
              <div className="result-card__header">
                <span className="pill pill--teal">
                  {lastResult.sourceCrs.code} → {lastResult.targetCrs.code}
                </span>
                <span className="result-card__source">
                  {lastResult.operationUsed
                    ? `Phép biến đổi: ${lastResult.operationUsed.operationCode} (${
                        lastResult.operationDirection === 'forward'
                          ? 'Thuận: VN-2000 → WGS 84'
                          : 'Nghịch: WGS 84 → VN-2000'
                      })`
                    : 'Cùng datum — không áp dụng chuyển đổi 7 tham số'}
                </span>
              </div>
            )}

            {lastResult.warnings.length > 0 ? (
              <div className="alert-box alert-box--warning" role="status">
                <p className="alert-box__title">
                  Cảnh báo phạm vi áp dụng / múi chiếu
                </p>
                <ul className="bullet-list">
                  {lastResult.warnings.map((w) => (
                    <li key={`${w.code}-${w.messageVi}`}>{w.messageVi}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <dl className="kv-list kv-list--spaced">
              {lastResult.output.kind === 'projected' ? (
                <>
                  <div className="kv-list__row">
                    <dt>X — Northing / Bắc (m)</dt>
                    <dd className="coord-value">
                      {formatMeters3(lastResult.output.northingM)} m
                    </dd>
                  </div>
                  <div className="kv-list__row">
                    <dt>Y — Easting / Đông (m)</dt>
                    <dd className="coord-value">
                      {formatMeters3(lastResult.output.eastingM)} m
                    </dd>
                  </div>
                  <div className="kv-list__row">
                    <dt>Quy ước trục EPSG (E, N)</dt>
                    <dd>
                      <code>
                        E = {formatMeters3(lastResult.output.eastingM)} m, N ={' '}
                        {formatMeters3(lastResult.output.northingM)} m
                      </code>
                      <div className="cell-note">
                        Hiển thị làm tròn 3 chữ số thập phân (mm); giá trị dấu
                        phẩy động gốc được giữ nguyên bên trong cho phép đảo
                        chiều.
                      </div>
                    </dd>
                  </div>
                </>
              ) : (
                <>
                  <div className="kv-list__row">
                    <dt>Vĩ độ / Latitude φ (độ thập phân)</dt>
                    <dd className="coord-value">
                      {formatDecimalDegrees(
                        lastResult.output.latitudeDeg,
                        DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                      )}
                      °
                    </dd>
                  </div>
                  <div className="kv-list__row">
                    <dt>Kinh độ / Longitude λ (độ thập phân)</dt>
                    <dd className="coord-value">
                      {formatDecimalDegrees(
                        lastResult.output.longitudeDeg,
                        DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                      )}
                      °
                    </dd>
                  </div>
                  {outputGeoDms ? (
                    <>
                      <div className="kv-list__row">
                        <dt>Vĩ độ (Độ–Phút–Giây / DMS)</dt>
                        <dd className="coord-value">{outputGeoDms.lat}</dd>
                      </div>
                      <div className="kv-list__row">
                        <dt>Kinh độ (Độ–Phút–Giây / DMS)</dt>
                        <dd className="coord-value">{outputGeoDms.lon}</dd>
                      </div>
                    </>
                  ) : null}
                </>
              )}

              <div className="kv-list__row">
                <dt>CRS nguồn → CRS đích</dt>
                <dd>
                  <code>{lastResult.sourceCrs.code}</code> ({lastResult.sourceCrs.name})
                  → <code>{lastResult.targetCrs.code}</code> ({lastResult.targetCrs.name})
                </dd>
              </div>

              <div className="kv-list__row">
                <dt>Phép biến đổi datum</dt>
                <dd>
                  {lastResult.operationUsed ? (
                    <>
                      <strong>
                        {lastResult.operationUsed.operationCode} —{' '}
                        {lastResult.operationUsed.name}
                      </strong>{' '}
                      (độ chính xác công bố EPSG:{' '}
                      {lastResult.operationUsed.statedAccuracyMeters} m, phạm vi
                      học thuật)
                    </>
                  ) : (
                    'Không chuyển đổi datum (cùng hệ quy chiếu gốc)'
                  )}
                </dd>
              </div>

              {lastResult.targetCrs.projection ? (
                <div className="kv-list__row">
                  <dt>Tham số phép chiếu đích</dt>
                  <dd>
                    {lastResult.targetCrs.projection.methodLabel} · KTT{' '}
                    {lastResult.targetCrs.projection.centralMeridianDeg}° · k0 ={' '}
                    {lastResult.targetCrs.projection.scaleFactor} · FE ={' '}
                    {lastResult.targetCrs.projection.falseEastingMeters} m · FN
                    = {lastResult.targetCrs.projection.falseNorthingMeters} m
                  </dd>
                </div>
              ) : null}

              {loadedHandoffMeta ? (
                <div className="kv-list__row">
                  <dt>Siêu dữ liệu gốc từ Định vị (Phase 01)</dt>
                  <dd>
                    Nguồn: Định vị thiết bị/trình duyệt · Thời điểm:{' '}
                    {loadedMetaTimeText} · Sai số ngang báo cáo:{' '}
                    {formatMetricMeters(
                      loadedHandoffMeta.horizontalAccuracyMeters,
                    )}{' '}
                    (chỉ giữ làm siêu dữ liệu tham khảo).
                  </dd>
                </div>
              ) : null}
            </dl>

            {lastResult.assumedHeightNoteVi ? (
              <p className="field-hint">{lastResult.assumedHeightNoteVi}</p>
            ) : null}

            <div className="trace-box">
              <h3 className="trace-box__title">Vết tính toán (Calculation Trace)</h3>
              <ol className="trace-list">
                {lastResult.traceSteps.map((step) => (
                  <li key={step.order}>
                    <strong>{step.labelVi}:</strong> {step.detailVi}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ) : null}
      </article>

      {/* Educational Forward/Inverse Comparison: EPSG:5897 vs EPSG:3405 */}
      <article
        className="panel panel--accent"
        aria-labelledby="comparison-heading"
      >
        <div className="panel__head-row">
          <div>
            <h2 id="comparison-heading" className="panel__title">
              2. So sánh học thuật: VN-2000 múi 3° (EPSG:5897) và múi 6°
              (EPSG:3405)
            </h2>
            <p className="panel__body">
              Cùng điểm mẫu WGS 84 cố định (
              <code>{EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg}° N</code>,{' '}
              <code>{EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg}° E</code>),
              cùng kinh tuyến trục <code>105°</code> nhưng khác hệ số biến dạng{' '}
              <code>k0 = 0.9999</code> so với <code>k0 = 0.9996</code>. Chênh
              lệch tọa độ là bản chất của phép chiếu, <strong>không phải</strong>{' '}
              sai số đo thực địa.
            </p>
          </div>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={handleRunComparison}
          >
            Chạy so sánh mẫu (5897 vs 3405)
          </button>
        </div>

        {comparison ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Hệ quy chiếu đích</th>
                  <th>Múi & k0</th>
                  <th>X (Northing / Bắc, m)</th>
                  <th>Y (Easting / Đông, m)</th>
                  <th>Nghịch đảo về WGS 84 (φ, λ)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    <code>EPSG:5897</code>
                  </td>
                  <td>TM-3 (3°), k0 = 0.9999</td>
                  <td className="coord-value">
                    {formatMeters3(
                      (comparison.tm3.output as NamedProjectedPair).northingM,
                    )}
                  </td>
                  <td className="coord-value">
                    {formatMeters3(
                      (comparison.tm3.output as NamedProjectedPair).eastingM,
                    )}
                  </td>
                  <td className="coord-value">
                    {comparison.tm3Inverse.output.kind === 'geographic'
                      ? `${formatDecimalDegrees(comparison.tm3Inverse.output.latitudeDeg)}°, ${formatDecimalDegrees(comparison.tm3Inverse.output.longitudeDeg)}°`
                      : '—'}
                  </td>
                </tr>
                <tr>
                  <td>
                    <code>EPSG:3405</code>
                  </td>
                  <td>UTM 48N (6°), k0 = 0.9996</td>
                  <td className="coord-value">
                    {formatMeters3(
                      (comparison.utm.output as NamedProjectedPair).northingM,
                    )}
                  </td>
                  <td className="coord-value">
                    {formatMeters3(
                      (comparison.utm.output as NamedProjectedPair).eastingM,
                    )}
                  </td>
                  <td className="coord-value">
                    {comparison.utmInverse.output.kind === 'geographic'
                      ? `${formatDecimalDegrees(comparison.utmInverse.output.latitudeDeg)}°, ${formatDecimalDegrees(comparison.utmInverse.output.longitudeDeg)}°`
                      : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
            <p className="field-hint">
              Chênh lệch hình học giữa hai phép chiếu tại điểm mẫu: ΔX ={' '}
              <code>
                {formatMeters3(
                  (comparison.tm3.output as NamedProjectedPair).northingM -
                    (comparison.utm.output as NamedProjectedPair).northingM,
                )}{' '}
                m
              </code>
              , ΔY ={' '}
              <code>
                {formatMeters3(
                  (comparison.tm3.output as NamedProjectedPair).eastingM -
                    (comparison.utm.output as NamedProjectedPair).eastingM,
                )}{' '}
                m
              </code>
              . Sự khác biệt này phản ánh tỷ lệ biến dạng <code>k0</code> của
              múi 3° so với múi 6°, không đại diện cho sai số đo thực địa.
            </p>
          </div>
        ) : null}
      </article>
    </section>
  );
}
