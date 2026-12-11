import { useState } from 'react';
import {
  DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  formatDecimalDegrees,
  identifyMapSheet1M,
  lookupMapSheetByCode,
  MAP_SHEET_WINDOW,
  SUPPORTED_BAND_LETTERS,
  SUPPORTED_ZONE_COLUMNS,
  type MapSheetIdentificationOutput,
  type MapSheetInputCrs,
  type MapSheetReverseLookupOutput,
} from '../../core/geodesy/index.ts';
import { parseDecimalDegreeInput } from '../../core/validation/decimalInput.ts';
import {
  generateStableRecordId,
  resolveCanonicalWgs84,
} from '../../core/gis/pointFactory.ts';
import type { MapHandoffPayload } from '../../domain/models/mapHandoff.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';

interface MapSheetTabProps {
  readonly handedOffPosition?: PositionSnapshot | null;
  readonly onHandoffToMap?: (payload: MapHandoffPayload) => void;
}

const BANDS_NORTH_TO_SOUTH = [...SUPPORTED_BAND_LETTERS].reverse(); // F, E, D, C, B

interface SheetGridSvgProps {
  readonly selectedBand: string | null;
  readonly selectedZone: number | null;
  readonly pointLatDeg: number | null;
  readonly pointLonDeg: number | null;
}

/**
 * Lightweight accessible schematic geographic grid (B–F north-up, 47–50 west-to-east).
 * Explicitly NOT a projected conic map or administrative/coastline basemap.
 */
function MapSheetSchematicSvg({
  selectedBand,
  selectedZone,
  pointLatDeg,
  pointLonDeg,
}: SheetGridSvgProps) {
  const padLeft = 56;
  const padTop = 30;
  const cellW = 92;
  const cellH = 44;
  const gridW = cellW * SUPPORTED_ZONE_COLUMNS.length;
  const gridH = cellH * BANDS_NORTH_TO_SOUTH.length;
  const svgW = padLeft + gridW + 44;
  const svgH = padTop + gridH + 34;

  const pointCoords =
    pointLatDeg !== null &&
    pointLonDeg !== null &&
    pointLatDeg >= MAP_SHEET_WINDOW.minLatDeg &&
    pointLatDeg < MAP_SHEET_WINDOW.maxLatDegExclusive &&
    pointLonDeg >= MAP_SHEET_WINDOW.minLonDeg &&
    pointLonDeg < MAP_SHEET_WINDOW.maxLonDegExclusive
      ? {
          cx:
            padLeft +
            ((pointLonDeg - MAP_SHEET_WINDOW.minLonDeg) /
              (MAP_SHEET_WINDOW.maxLonDegExclusive -
                MAP_SHEET_WINDOW.minLonDeg)) *
              gridW,
          cy:
            padTop +
            ((MAP_SHEET_WINDOW.maxLatDegExclusive - pointLatDeg) /
              (MAP_SHEET_WINDOW.maxLatDegExclusive -
                MAP_SHEET_WINDOW.minLatDeg)) *
              gridH,
        }
      : null;

  return (
    <figure className="schematic-figure">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="schematic-svg"
        role="img"
        aria-label={
          selectedBand && selectedZone
            ? `Sơ đồ lưới địa lý 1:1.000.000 vùng đai B đến F, cột 47 đến 50; đang chọn ô ${selectedBand}-${selectedZone}`
            : 'Sơ đồ lưới địa lý 1:1.000.000 vùng đai B đến F, cột 47 đến 50'
        }
      >
        {/* Top column labels (47..50) */}
        {SUPPORTED_ZONE_COLUMNS.map((col, ci) => (
          <text
            key={col}
            x={padLeft + ci * cellW + cellW / 2}
            y={padTop - 10}
            textAnchor="middle"
            className="svg-axis-label"
          >
            Cột {col}
          </text>
        ))}

        {/* Grid cells */}
        {BANDS_NORTH_TO_SOUTH.map((band, ri) => (
          <g key={band}>
            <text
              x={padLeft - 12}
              y={padTop + ri * cellH + cellH / 2 + 4}
              textAnchor="end"
              className="svg-axis-label"
            >
              Đai {band}
            </text>
            {SUPPORTED_ZONE_COLUMNS.map((col, ci) => {
              const isSelected = selectedBand === band && selectedZone === col;
              return (
                <g key={`${band}-${col}`}>
                  <rect
                    x={padLeft + ci * cellW}
                    y={padTop + ri * cellH}
                    width={cellW}
                    height={cellH}
                    className={
                      isSelected ? 'svg-cell svg-cell--selected' : 'svg-cell'
                    }
                  />
                  <text
                    x={padLeft + ci * cellW + cellW / 2}
                    y={padTop + ri * cellH + cellH / 2 + 4}
                    textAnchor="middle"
                    className={
                      isSelected
                        ? 'svg-cell-label svg-cell-label--selected'
                        : 'svg-cell-label'
                    }
                  >
                    {band}-{col}
                  </text>
                </g>
              );
            })}
          </g>
        ))}

        {/* Latitude ticks along right edge */}
        {[24, 20, 16, 12, 8, 4].map((latTick, i) => (
          <text
            key={latTick}
            x={padLeft + gridW + 4}
            y={padTop + i * cellH + 4}
            textAnchor="start"
            className="svg-tick-label"
          >
            {latTick}°N
          </text>
        ))}

        {/* Longitude ticks along bottom edge */}
        {[96, 102, 108, 114, 120].map((lonTick, i) => (
          <text
            key={lonTick}
            x={padLeft + i * cellW}
            y={padTop + gridH + 18}
            textAnchor="middle"
            className="svg-tick-label"
          >
            {lonTick}°E
          </text>
        ))}

        {/* Plotted point marker */}
        {pointCoords ? (
          <g>
            <circle
              cx={pointCoords.cx}
              cy={pointCoords.cy}
              r={5.5}
              className="svg-point-halo"
            />
            <circle
              cx={pointCoords.cx}
              cy={pointCoords.cy}
              r={3.2}
              className="svg-point-dot"
            />
          </g>
        ) : null}
      </svg>
      <figcaption className="schematic-caption">
        Sơ đồ lưới địa lý minh họa vùng Phụ lục F (đai B–F từ Nam lên Bắc, cột
        47–50 từ Tây sang Đông; không phải bản đồ chiếu hình nón đồng góc thực,
        không vẽ đường bờ biển hay ranh giới hành chính).
      </figcaption>
    </figure>
  );
}

export function MapSheetTab({
  handedOffPosition,
  onHandoffToMap,
}: MapSheetTabProps) {
  const [inputCrs, setInputCrs] = useState<MapSheetInputCrs>('EPSG:4756');
  const [latInput, setLatInput] = useState<string>('');
  const [lonInput, setLonInput] = useState<string>('');
  const [latError, setLatError] = useState<string | null>(null);
  const [lonError, setLonError] = useState<string | null>(null);

  const [result, setResult] = useState<MapSheetIdentificationOutput | null>(
    null,
  );
  const [isStale, setIsStale] = useState<boolean>(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  // Optional reverse lookup by sheet code
  const [codeInput, setCodeInput] = useState<string>('');
  const [reverseResult, setReverseResult] =
    useState<MapSheetReverseLookupOutput | null>(null);
  const [reverseError, setReverseError] = useState<string | null>(null);

  const markStale = () => {
    setCopyMsg(null);
    setCalcError(null);
    if (result) setIsStale(true);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setCopyMsg(null);
    setCalcError(null);

    const latRes = parseDecimalDegreeInput(latInput, 'latitude');
    const lonRes = parseDecimalDegreeInput(lonInput, 'longitude');
    setLatError(latRes.ok ? null : latRes.message);
    setLonError(lonRes.ok ? null : lonRes.message);

    if (!latRes.ok || !lonRes.ok) {
      setResult(null);
      setIsStale(false);
      return;
    }

    const out = identifyMapSheet1M(latRes.value, lonRes.value, inputCrs);
    if (!out.ok) {
      setCalcError(out.messageVi);
      setResult(null);
      setIsStale(false);
      return;
    }

    setResult(out.value);
    setIsStale(false);
    setReverseResult(null);
    setReverseError(null);
  };

  const handleFillSample = () => {
    setLatInput('21.0285');
    setLonInput('105.8542');
    setLatError(null);
    setLonError(null);
    markStale();
  };

  const handleLoadPhase01 = () => {
    if (!handedOffPosition) return;
    setInputCrs('EPSG:4326');
    setLatInput(String(handedOffPosition.latitudeDeg));
    setLonInput(String(handedOffPosition.longitudeDeg));
    setLatError(null);
    setLonError(null);
    markStale();
  };

  const handleClear = () => {
    setLatInput('');
    setLonInput('');
    setLatError(null);
    setLonError(null);
    setResult(null);
    setIsStale(false);
    setCalcError(null);
    setCopyMsg(null);
  };

  const handleCopy = async () => {
    if (!result) return;
    const text = [
      `TLU Geodesy Lab — Danh pháp mảnh bản đồ 1:1.000.000`,
      `Mã mảnh: ${result.combinedLabel}`,
      `Khung vĩ độ: ${result.bounds.minLatDeg}° N – ${result.bounds.maxLatDeg}° N`,
      `Khung kinh độ: ${result.bounds.minLonDeg}° E – ${result.bounds.maxLonDeg}° E`,
      `Hệ đầu vào: ${result.inputCrsCode} (φ=${result.inputLatitudeDeg}°, λ=${result.inputLongitudeDeg}°)`,
      `Tọa độ VN-2000 dùng phân mảnh: φ=${formatDecimalDegrees(result.vn2000LatitudeDeg, DEFAULT_DECIMAL_DEGREES_MAX_DIGITS)}°, λ=${formatDecimalDegrees(result.vn2000LongitudeDeg, DEFAULT_DECIMAL_DEGREES_MAX_DIGITS)}°`,
    ].join('\n');
    const res = await copyTextToClipboard(text);
    setCopyMsg(res.ok ? 'Đã sao chép kết quả danh pháp mảnh bản đồ.' : res.reason);
  };

  const handleReverseLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setReverseError(null);
    const out = lookupMapSheetByCode(codeInput);
    if (!out.ok) {
      setReverseError(out.messageVi);
      setReverseResult(null);
      return;
    }
    setReverseResult(out.value);
  };

  const activeBand = result
    ? result.bandLetter
    : (reverseResult?.bandLetter ?? null);
  const activeZone = result
    ? result.zoneColumn
    : (reverseResult?.zoneColumn ?? null);

  return (
    <div className="calc-tab-stack">
      <article className="panel">
        <div className="panel__head-row">
          <div>
            <h2 className="panel__title">
              1. Xác định danh pháp mảnh bản đồ tỷ lệ 1:1.000.000
            </h2>
            <p className="panel__body">
              Tham chiếu <strong>QCVN 75:2023/BTNMT</strong> (mục II 1.1, 1.2,
              1.4 và Phụ lục F; hợp nhất tại <strong>98/VBHN-BNNMT</strong>,
              2025). Phạm vi khu vực học tập: <code>4° N ≤ φ &lt; 24° N</code>,{' '}
              <code>96° E ≤ λ &lt; 120° E</code> (đai <strong>B–F</strong>, cột{' '}
              <strong>47–50</strong>). Không hỗ trợ mảnh tỷ lệ 1:500.000 hay nhỏ
              hơn ở giai đoạn này.
            </p>
          </div>
          <span className="pill pill--teal">QCVN 75:2023 (1:1.000.000)</span>
        </div>

        <form className="coord-form" onSubmit={handleCalculate} noValidate>
          <div className="form-field form-field--narrow">
            <label htmlFor="sheet-crs-select" className="form-field__label">
              Hệ tọa độ địa lý đầu vào
            </label>
            <select
              id="sheet-crs-select"
              name="mapSheetInputCrs"
              className="select-input"
              value={inputCrs}
              onChange={(e) => {
                setInputCrs(e.target.value as MapSheetInputCrs);
                markStale();
              }}
            >
              <option value="EPSG:4756">
                EPSG:4756 — VN-2000 địa lý 2D (tính trực tiếp theo QCVN 75)
              </option>
              <option value="EPSG:4326">
                EPSG:4326 — WGS 84 địa lý 2D (tự đổi sang VN-2000 qua EPSG:6960)
              </option>
            </select>
          </div>

          <div className="example-box">
            <p className="example-box__text">
              <strong>Ví dụ học thuật cố định (tọa độ tổng hợp):</strong> φ ={' '}
              <code>21.0285°</code>, λ = <code>105.8542°</code> → mảnh{' '}
              <code>F-48 (NF-48)</code>, khung <code>20–24° N / 102–108° E</code>.
            </p>
            <div className="action-row action-row--compact">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleFillSample}
              >
                Điền ví dụ
              </button>
              {handedOffPosition ? (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={handleLoadPhase01}
                >
                  Nạp tọa độ Phase 01 (WGS 84)
                </button>
              ) : null}
            </div>
          </div>

          <div className="coord-form__grid coord-form__grid--spaced">
            <div className="form-field">
              <label htmlFor="sheet-lat" className="form-field__label">
                Vĩ độ φ (độ thập phân, 4 ≤ φ &lt; 24° N)
              </label>
              <input
                id="sheet-lat"
                name="mapSheetLat"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ví dụ: 21.0285"
                value={latInput}
                onChange={(e) => {
                  setLatInput(e.target.value);
                  if (latError) setLatError(null);
                  markStale();
                }}
                aria-invalid={latError !== null}
                className={
                  latError ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {latError ? (
                <p className="field-error" role="alert">
                  {latError}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="sheet-lon" className="form-field__label">
                Kinh độ λ (độ thập phân, 96 ≤ λ &lt; 120° E)
              </label>
              <input
                id="sheet-lon"
                name="mapSheetLon"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ví dụ: 105.8542"
                value={lonInput}
                onChange={(e) => {
                  setLonInput(e.target.value);
                  if (lonError) setLonError(null);
                  markStale();
                }}
                aria-invalid={lonError !== null}
                className={
                  lonError ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {lonError ? (
                <p className="field-error" role="alert">
                  {lonError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="action-row">
            <button type="submit" className="btn btn--primary">
              Tính toán
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleClear}
            >
              Xóa
            </button>
            {result && !isStale ? (
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleCopy()}
                >
                  Sao chép kết quả
                </button>
                {onHandoffToMap ? (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      const orig = {
                        kind: 'geographic' as const,
                        crsCode: result.inputCrsCode,
                        latitudeDeg: result.inputLatitudeDeg,
                        longitudeDeg: result.inputLongitudeDeg,
                        unit: 'degree' as const,
                      };
                      const canonical = resolveCanonicalWgs84(orig);
                      if (!canonical.ok) {
                        setCopyMsg(canonical.messageVi);
                        return;
                      }
                      onHandoffToMap({
                        handoffId: generateStableRecordId('ho'),
                        sourceModule: 'calculator_map_sheet',
                        label: `Điểm mảnh ${result.combinedLabel} (${result.inputCrsCode})`,
                        provenance: 'coordinate_transform',
                        original: orig,
                        wgs84: canonical.value,
                        heightMeters: null,
                        heightType: 'unknown',
                        verticalReference: null,
                        horizontalAccuracyMeters: null,
                        observedAtIso: null,
                        isSyntheticExample: false,
                        notesVi: [
                          `Mảnh 1:1.000.000 ${result.combinedLabel} (QCVN 75:2023/BTNMT Phụ lục F, khung VN-2000 ${result.bounds.minLatDeg}°–${result.bounds.maxLatDeg}° N, ${result.bounds.minLonDeg}°–${result.bounds.maxLonDeg}° E).`,
                        ],
                        highlightSheetCode: result.nationalId,
                      });
                    }}
                  >
                    Đưa lên bản đồ ({result.nationalId}) →
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        </form>

        {calcError ? (
          <div className="alert-box alert-box--error" role="alert">
            <p className="alert-box__title">Không thể xác định mảnh bản đồ</p>
            <p className="alert-box__body">{calcError}</p>
          </div>
        ) : null}

        {copyMsg ? (
          <div className="alert-box alert-box--info" role="status">
            <p className="alert-box__body">{copyMsg}</p>
          </div>
        ) : null}

        {result ? (
          <div
            className={isStale ? 'result-card result-card--stale' : 'result-card'}
          >
            {isStale ? (
              <div className="stale-banner" role="status">
                <strong>Kết quả cũ.</strong> Nhấn &ldquo;Tính toán&rdquo; để cập
                nhật theo tọa độ mới.
              </div>
            ) : (
              <div className="result-card__header">
                <span className="pill pill--teal">
                  Mảnh bản đồ: {result.combinedLabel}
                </span>
                <span className="result-card__source">
                  Khung: {result.bounds.minLatDeg}°–{result.bounds.maxLatDeg}° N
                  · {result.bounds.minLonDeg}°–{result.bounds.maxLonDeg}° E
                </span>
              </div>
            )}

            {result.nearBoundaryWarnings.length > 0 ? (
              <div className="alert-box alert-box--warning" role="status">
                <p className="alert-box__title">Cảnh báo biên khung mảnh</p>
                <ul className="bullet-list">
                  {result.nearBoundaryWarnings.map((w) => (
                    <li key={w}>{w}</li>
                  ))}
                </ul>
              </div>
            ) : null}

            <dl className="kv-list kv-list--spaced">
              <div className="kv-list__row">
                <dt>Danh pháp gộp</dt>
                <dd className="coord-value">{result.combinedLabel}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Ký hiệu quốc gia / quốc tế</dt>
                <dd>
                  Quốc gia: <code>{result.nationalId}</code> · Quốc tế:{' '}
                  <code>{result.internationalId}</code>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Tọa độ đầu vào ({result.inputCrsCode})</dt>
                <dd className="coord-value">
                  φ ={' '}
                  {formatDecimalDegrees(
                    result.inputLatitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  °, λ ={' '}
                  {formatDecimalDegrees(
                    result.inputLongitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  °
                </dd>
              </div>
              {result.datumOperationUsed ? (
                <div className="kv-list__row">
                  <dt>Tọa độ VN-2000 (EPSG:4756) sau chuyển đổi</dt>
                  <dd>
                    <span className="coord-value">
                      φ ={' '}
                      {formatDecimalDegrees(
                        result.vn2000LatitudeDeg,
                        DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                      )}
                      °, λ ={' '}
                      {formatDecimalDegrees(
                        result.vn2000LongitudeDeg,
                        DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                      )}
                      °
                    </span>
                    <div className="cell-note">
                      Chuyển qua phép biến đổi học thuật{' '}
                      <code>{result.datumOperationUsed.operationCode}</code> (độ
                      chính xác công bố 1 m; không khẳng định hiệu lực địa chính
                      chính thức).
                    </div>
                  </dd>
                </div>
              ) : null}
              <div className="kv-list__row">
                <dt>4 góc khung mảnh</dt>
                <dd>
                  <ul className="bullet-list">
                    {result.bounds.corners.map((c) => (
                      <li key={c.label}>
                        <strong>{c.labelVi}:</strong> {c.latitudeDeg}° N,{' '}
                        {c.longitudeDeg}° E
                      </li>
                    ))}
                  </ul>
                </dd>
              </div>
              {result.adjoiningSheets.length > 0 ? (
                <div className="kv-list__row">
                  <dt>Mảnh tiếp giáp trên biên</dt>
                  <dd>
                    <ul className="bullet-list">
                      {result.adjoiningSheets.map((adj) => (
                        <li key={adj.nationalId}>
                          {adj.relationVi}:{' '}
                          <code>
                            {adj.nationalId} ({adj.internationalId})
                          </code>
                        </li>
                      ))}
                    </ul>
                  </dd>
                </div>
              ) : null}
            </dl>

            <div className="trace-box">
              <h3 className="trace-box__title">Các bước thế số</h3>
              <ol className="trace-list">
                {result.substitutionStepsVi.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            </div>
          </div>
        ) : null}

        <MapSheetSchematicSvg
          selectedBand={activeBand}
          selectedZone={activeZone}
          pointLatDeg={result ? result.vn2000LatitudeDeg : null}
          pointLonDeg={result ? result.vn2000LongitudeDeg : null}
        />
      </article>

      {/* Optional Reverse Lookup by Sheet Code */}
      <article className="panel">
        <h2 className="panel__title">
          Tra cứu ngược khung mảnh từ mã mảnh (tùy chọn)
        </h2>
        <p className="panel__body">
          Nhập chính xác mã quốc gia (<code>B-47</code>–<code>F-50</code>) hoặc
          quốc tế (<code>NB-47</code>–<code>NF-50</code>) để xem 4 góc khung.
          Tra cứu ngược chỉ trả về phạm vi khung mảnh, không trả về tọa độ một
          điểm cụ thể.
        </p>
        <form
          className="inline-lookup-form"
          onSubmit={handleReverseLookup}
          noValidate
        >
          <label htmlFor="reverse-sheet-code" className="form-field__label">
            Mã mảnh 1:1.000.000
          </label>
          <div className="action-row">
            <input
              id="reverse-sheet-code"
              name="reverseSheetCode"
              type="text"
              placeholder="Ví dụ: F-48 hoặc NF-48"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                setReverseError(null);
              }}
              className="text-input text-input--compact"
            />
            <button type="submit" className="btn btn--secondary">
              Tra cứu khung
            </button>
          </div>
        </form>
        {reverseError ? (
          <p className="field-error" role="alert">
            {reverseError}
          </p>
        ) : null}
        {reverseResult ? (
          <div className="result-card">
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>Mã mảnh</dt>
                <dd className="coord-value">{reverseResult.combinedLabel}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Khung giới hạn</dt>
                <dd className="coord-value">
                  {reverseResult.bounds.minLatDeg}° N –{' '}
                  {reverseResult.bounds.maxLatDeg}° N ·{' '}
                  {reverseResult.bounds.minLonDeg}° E –{' '}
                  {reverseResult.bounds.maxLonDeg}° E
                </dd>
              </div>
            </dl>
            <p className="field-hint">{reverseResult.noteVi}</p>
          </div>
        ) : null}
      </article>

      <article className="panel panel--accent">
        <h2 className="panel__title">Lưu ý khoa học về bản đồ 1:1.000.000</h2>
        <ul className="bullet-list">
          <li>
            Theo mục II 1.2 QCVN 75:2023/BTNMT, bản đồ nền địa lý quốc gia tỷ lệ
            1:1.000.000 sử dụng{' '}
            <strong>phép chiếu hình nón đồng góc hai vĩ tuyến chuẩn</strong>{' '}
            (11° N và 21° N, kinh tuyến trục 108° E, vĩ tuyến gốc 4° N). Việc
            chia cột kinh độ 6° <strong>không</strong> đồng nghĩa bản đồ
            1:1.000.000 dùng phép chiếu UTM/TM hay hệ lưới MGRS.
          </li>
          <li>
            Khung khu vực Phụ lục F (4°–24° N, 96°–120° E) bao gồm cả vùng biển
            và lân cận; việc một điểm rơi vào lưới học tập này không hàm ý phạm
            vi hành chính hay sự tồn tại của mảnh bản đồ đã xuất bản.
          </li>
        </ul>
      </article>
    </div>
  );
}
