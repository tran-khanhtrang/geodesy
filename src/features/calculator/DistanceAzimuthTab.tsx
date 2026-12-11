import { useState } from 'react';
import {
  computePlanarDistanceAndAzimuth,
  formatAzimuthDms,
  solveWgs84GeodesicInverse,
  SUPPORTED_CRS_LIST,
  type PlanarDistanceAzimuthOutput,
  type PlanarFrameCode,
  type Wgs84GeodesicInverseOutput,
} from '../../core/geodesy/index.ts';
import {
  parseDecimalDegreeInput,
  parseSignedDecimalMeterInput,
} from '../../core/validation/decimalInput.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';

interface DistanceAzimuthTabProps {
  readonly handedOffPosition?: PositionSnapshot | null;
}

const PROJECTED_CRS_OPTIONS = SUPPORTED_CRS_LIST.filter(
  (c) => c.kind === 'projected',
);

export function DistanceAzimuthTab({
  handedOffPosition,
}: DistanceAzimuthTabProps) {
  const [mode, setMode] = useState<'planar' | 'geodesic'>('planar');
  const [planarFrame, setPlanarFrame] =
    useState<PlanarFrameCode>('LOCAL_CARTESIAN');

  const [a1, setA1] = useState<string>('');
  const [a2, setA2] = useState<string>('');
  const [b1, setB1] = useState<string>('');
  const [b2, setB2] = useState<string>('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string | null>>(
    {},
  );
  const [planarResult, setPlanarResult] =
    useState<PlanarDistanceAzimuthOutput | null>(null);
  const [geoResult, setGeoResult] =
    useState<Wgs84GeodesicInverseOutput | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  const markStale = () => {
    setCopyMsg(null);
    setCalcError(null);
    if (planarResult || geoResult) setIsStale(true);
  };

  const switchMode = (nextMode: 'planar' | 'geodesic') => {
    setMode(nextMode);
    setA1('');
    setA2('');
    setB1('');
    setB2('');
    setFieldErrors({});
    setPlanarResult(null);
    setGeoResult(null);
    setIsStale(false);
    setCalcError(null);
    setCopyMsg(null);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setCopyMsg(null);
    setCalcError(null);

    if (mode === 'planar') {
      const x1 = parseSignedDecimalMeterInput(a1, 'X_A (Northing)');
      const y1 = parseSignedDecimalMeterInput(a2, 'Y_A (Easting)');
      const x2 = parseSignedDecimalMeterInput(b1, 'X_B (Northing)');
      const y2 = parseSignedDecimalMeterInput(b2, 'Y_B (Easting)');

      setFieldErrors({
        a1: x1.ok ? null : x1.message,
        a2: y1.ok ? null : y1.message,
        b1: x2.ok ? null : x2.message,
        b2: y2.ok ? null : y2.message,
      });

      if (!x1.ok || !y1.ok || !x2.ok || !y2.ok) {
        setPlanarResult(null);
        setIsStale(false);
        return;
      }

      const out = computePlanarDistanceAndAzimuth(
        { northingM: x1.value, eastingM: y1.value },
        { northingM: x2.value, eastingM: y2.value },
        planarFrame,
        planarFrame,
      );
      if (!out.ok) {
        setCalcError(out.messageVi);
        setPlanarResult(null);
        setIsStale(false);
        return;
      }
      setPlanarResult(out.value);
      setGeoResult(null);
      setIsStale(false);
    } else {
      const latA = parseDecimalDegreeInput(a1, 'latitude');
      const lonA = parseDecimalDegreeInput(a2, 'longitude');
      const latB = parseDecimalDegreeInput(b1, 'latitude');
      const lonB = parseDecimalDegreeInput(b2, 'longitude');

      setFieldErrors({
        a1: latA.ok ? null : latA.message,
        a2: lonA.ok ? null : lonA.message,
        b1: latB.ok ? null : latB.message,
        b2: lonB.ok ? null : lonB.message,
      });

      if (!latA.ok || !lonA.ok || !latB.ok || !lonB.ok) {
        setGeoResult(null);
        setIsStale(false);
        return;
      }

      const out = solveWgs84GeodesicInverse(
        { latitudeDeg: latA.value, longitudeDeg: lonA.value },
        { latitudeDeg: latB.value, longitudeDeg: lonB.value },
      );
      if (!out.ok) {
        setCalcError(out.messageVi);
        setGeoResult(null);
        setIsStale(false);
        return;
      }
      setGeoResult(out.value);
      setPlanarResult(null);
      setIsStale(false);
    }
  };

  const handleFillSample = () => {
    setFieldErrors({});
    if (mode === 'planar') {
      setPlanarFrame('LOCAL_CARTESIAN');
      setA1('1000');
      setA2('2000');
      setB1('1030');
      setB2('2040');
    } else {
      setA1('21.0285');
      setA2('105.8542');
      setB1('21.05');
      setB2('105.9');
    }
    markStale();
  };

  const handleLoadPhase01AsA = () => {
    if (!handedOffPosition) return;
    setMode('geodesic');
    setA1(String(handedOffPosition.latitudeDeg));
    setA2(String(handedOffPosition.longitudeDeg));
    setFieldErrors({});
    markStale();
  };

  const handleClear = () => {
    setA1('');
    setA2('');
    setB1('');
    setB2('');
    setFieldErrors({});
    setPlanarResult(null);
    setGeoResult(null);
    setIsStale(false);
    setCalcError(null);
    setCopyMsg(null);
  };

  const handleCopy = async () => {
    let text = '';
    if (planarResult) {
      text = [
        `TLU Geodesy Lab — Khoảng cách & Phương vị phẳng (${planarResult.frameCode})`,
        `Khoảng cách lưới chiếu: ${planarResult.gridDistanceMeters.toFixed(3)} m`,
        `Phương vị thuận (A→B): ${
          planarResult.forwardGridAzimuthDeg !== null
            ? `${planarResult.forwardGridAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(planarResult.forwardGridAzimuthDeg)})`
            : 'Không xác định'
        }`,
        `Phương vị ngược (B→A): ${
          planarResult.reverseGridAzimuthDeg !== null
            ? `${planarResult.reverseGridAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(planarResult.reverseGridAzimuthDeg)})`
            : 'Không xác định'
        }`,
      ].join('\n');
    } else if (geoResult) {
      text = [
        `TLU Geodesy Lab — Khoảng cách & Phương vị trắc địa WGS 84 (GeographicLib)`,
        `Khoảng cách trắc địa: ${geoResult.distanceMeters.toFixed(3)} m`,
        `Phương vị thuận ban đầu tại A: ${
          geoResult.initialForwardAzimuthDeg !== null
            ? `${geoResult.initialForwardAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(geoResult.initialForwardAzimuthDeg)})`
            : 'Không xác định / không duy nhất'
        }`,
        `Phương vị ngược ban đầu tại B (B→A): ${
          geoResult.reverseInitialAzimuthAtBDeg !== null
            ? `${geoResult.reverseInitialAzimuthAtBDeg.toFixed(6)}° (${formatAzimuthDms(geoResult.reverseInitialAzimuthAtBDeg)})`
            : 'Không xác định / không duy nhất'
        }`,
      ].join('\n');
    }
    if (!text) return;
    const res = await copyTextToClipboard(text);
    setCopyMsg(res.ok ? 'Đã sao chép kết quả khoảng cách & phương vị.' : res.reason);
  };

  return (
    <div className="calc-tab-stack">
      <article className="panel">
        <div className="panel__head-row">
          <div>
            <h2 className="panel__title">
              2. Tính khoảng cách và góc phương vị (Bài toán trắc địa nghịch)
            </h2>
            <p className="panel__body">
              Tách biệt hoàn toàn chế độ <strong>phẳng lưới chiếu</strong> (mét,
              X = Bắc, Y = Đông) và chế độ{' '}
              <strong>trắc địa trên ellipsoid WGS 84</strong> (GeographicLib).
              Tuyệt đối không tính khoảng cách Euclid trực tiếp trên độ góc.
            </p>
          </div>
          <div className="mode-toggle" role="group" aria-label="Chọn chế độ tính">
            <button
              type="button"
              className={
                mode === 'planar'
                  ? 'btn btn--primary'
                  : 'btn btn--secondary'
              }
              aria-pressed={mode === 'planar'}
              onClick={() => switchMode('planar')}
            >
              Phẳng (X/Y mét)
            </button>
            <button
              type="button"
              className={
                mode === 'geodesic'
                  ? 'btn btn--primary'
                  : 'btn btn--secondary'
              }
              aria-pressed={mode === 'geodesic'}
              onClick={() => switchMode('geodesic')}
            >
              Ellipsoid WGS 84 (φ/λ)
            </button>
          </div>
        </div>

        <form className="coord-form" onSubmit={handleCalculate} noValidate>
          {mode === 'planar' ? (
            <div className="form-field form-field--narrow">
              <label htmlFor="dist-planar-frame" className="form-field__label">
                Hệ tọa độ phẳng dùng chung cho cả A và B
              </label>
              <select
                id="dist-planar-frame"
                name="distPlanarFrame"
                className="select-input"
                value={planarFrame}
                onChange={(e) => {
                  setPlanarFrame(e.target.value as PlanarFrameCode);
                  markStale();
                }}
              >
                <option value="LOCAL_CARTESIAN">
                  Hệ phẳng Đề-các học tập cục bộ (X = Bắc, Y = Đông, mét)
                </option>
                {PROJECTED_CRS_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div className="example-box">
            <p className="example-box__text">
              {mode === 'planar' ? (
                <>
                  <strong>Ví dụ phẳng học tập (Đề-các cục bộ):</strong> A = (
                  <code>1000</code>, <code>2000</code>), B = (<code>1030</code>,{' '}
                  <code>2040</code>) → d = <code>50.000 m</code>, α ={' '}
                  <code>53.130102°</code>.
                </>
              ) : (
                <>
                  <strong>Ví dụ ellipsoid WGS 84 (tổng hợp):</strong> A = (φ=
                  <code>21.0285°</code>, λ=<code>105.8542°</code>), B = (φ=
                  <code>21.05°</code>, λ=<code>105.9°</code>) → s ≈{' '}
                  <code>5322.568 m</code>, α₁ ≈ <code>63.425498°</code>.
                </>
              )}
            </p>
            <div className="action-row action-row--compact">
              <button
                type="button"
                className="btn btn--ghost"
                onClick={handleFillSample}
              >
                Điền ví dụ
              </button>
              {mode === 'geodesic' && handedOffPosition ? (
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={handleLoadPhase01AsA}
                >
                  Nạp điểm A từ Phase 01
                </button>
              ) : null}
            </div>
          </div>

          <div className="coord-form__grid coord-form__grid--spaced">
            <div className="form-field">
              <label htmlFor="dist-a1" className="form-field__label">
                {mode === 'planar'
                  ? 'Điểm A — X_A (Northing / Bắc, m)'
                  : 'Điểm A — Vĩ độ φ_A (WGS 84, độ)'}
              </label>
              <input
                id="dist-a1"
                name="distA1"
                type="text"
                inputMode="decimal"
                value={a1}
                onChange={(e) => {
                  setA1(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(fieldErrors.a1)}
                className={
                  fieldErrors.a1 ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {fieldErrors.a1 ? (
                <p className="field-error" role="alert">
                  {fieldErrors.a1}
                </p>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="dist-a2" className="form-field__label">
                {mode === 'planar'
                  ? 'Điểm A — Y_A (Easting / Đông, m)'
                  : 'Điểm A — Kinh độ λ_A (WGS 84, độ)'}
              </label>
              <input
                id="dist-a2"
                name="distA2"
                type="text"
                inputMode="decimal"
                value={a2}
                onChange={(e) => {
                  setA2(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(fieldErrors.a2)}
                className={
                  fieldErrors.a2 ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {fieldErrors.a2 ? (
                <p className="field-error" role="alert">
                  {fieldErrors.a2}
                </p>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="dist-b1" className="form-field__label">
                {mode === 'planar'
                  ? 'Điểm B — X_B (Northing / Bắc, m)'
                  : 'Điểm B — Vĩ độ φ_B (WGS 84, độ)'}
              </label>
              <input
                id="dist-b1"
                name="distB1"
                type="text"
                inputMode="decimal"
                value={b1}
                onChange={(e) => {
                  setB1(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(fieldErrors.b1)}
                className={
                  fieldErrors.b1 ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {fieldErrors.b1 ? (
                <p className="field-error" role="alert">
                  {fieldErrors.b1}
                </p>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="dist-b2" className="form-field__label">
                {mode === 'planar'
                  ? 'Điểm B — Y_B (Easting / Đông, m)'
                  : 'Điểm B — Kinh độ λ_B (WGS 84, độ)'}
              </label>
              <input
                id="dist-b2"
                name="distB2"
                type="text"
                inputMode="decimal"
                value={b2}
                onChange={(e) => {
                  setB2(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(fieldErrors.b2)}
                className={
                  fieldErrors.b2 ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {fieldErrors.b2 ? (
                <p className="field-error" role="alert">
                  {fieldErrors.b2}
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
            {(planarResult || geoResult) && !isStale ? (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => void handleCopy()}
              >
                Sao chép kết quả
              </button>
            ) : null}
          </div>
        </form>

        {calcError ? (
          <div className="alert-box alert-box--error" role="alert">
            <p className="alert-box__body">{calcError}</p>
          </div>
        ) : null}

        {copyMsg ? (
          <div className="alert-box alert-box--info" role="status">
            <p className="alert-box__body">{copyMsg}</p>
          </div>
        ) : null}

        {planarResult ? (
          <div
            className={isStale ? 'result-card result-card--stale' : 'result-card'}
          >
            {isStale ? (
              <div className="stale-banner" role="status">
                <strong>Kết quả cũ.</strong> Nhấn &ldquo;Tính toán&rdquo; để cập
                nhật.
              </div>
            ) : null}
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>Hệ quy chiếu phẳng</dt>
                <dd>{planarResult.frameLabelVi}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Số gia tọa độ (ΔX = ΔN, ΔY = ΔE)</dt>
                <dd className="coord-value">
                  ΔX = {planarResult.deltaNorthingM.toFixed(3)} m · ΔY ={' '}
                  {planarResult.deltaEastingM.toFixed(3)} m
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Khoảng cách lưới chiếu (Grid distance)</dt>
                <dd className="coord-value">
                  {planarResult.gridDistanceMeters.toFixed(3)} m (
                  {(planarResult.gridDistanceMeters / 1000).toFixed(6)} km)
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Góc định hướng thuận α(A→B)</dt>
                <dd className="coord-value">
                  {planarResult.forwardGridAzimuthDeg !== null
                    ? `${planarResult.forwardGridAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(planarResult.forwardGridAzimuthDeg)})`
                    : 'Không xác định (hai điểm trùng nhau)'}
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Góc định hướng ngược α(B→A)</dt>
                <dd className="coord-value">
                  {planarResult.reverseGridAzimuthDeg !== null
                    ? `${planarResult.reverseGridAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(planarResult.reverseGridAzimuthDeg)})`
                    : 'Không xác định'}
                </dd>
              </div>
            </dl>
            <ul className="bullet-list bullet-list--spaced">
              {planarResult.caveatsVi.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {geoResult ? (
          <div
            className={isStale ? 'result-card result-card--stale' : 'result-card'}
          >
            {isStale ? (
              <div className="stale-banner" role="status">
                <strong>Kết quả cũ.</strong> Nhấn &ldquo;Tính toán&rdquo; để cập
                nhật.
              </div>
            ) : null}
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>Khoảng cách trắc địa trên WGS 84 (Geodesic distance)</dt>
                <dd className="coord-value">
                  {geoResult.distanceMeters.toFixed(3)} m (
                  {(geoResult.distanceMeters / 1000).toFixed(6)} km)
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Phương vị thuận ban đầu tại A (A→B)</dt>
                <dd className="coord-value">
                  {geoResult.initialForwardAzimuthDeg !== null
                    ? `${geoResult.initialForwardAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(geoResult.initialForwardAzimuthDeg)})`
                    : 'Không xác định / không duy nhất'}
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Phương vị ngược ban đầu tại B (B→A)</dt>
                <dd className="coord-value">
                  {geoResult.reverseInitialAzimuthAtBDeg !== null
                    ? `${geoResult.reverseInitialAzimuthAtBDeg.toFixed(6)}° (${formatAzimuthDms(geoResult.reverseInitialAzimuthAtBDeg)})`
                    : 'Không xác định / không duy nhất'}
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Phương vị tiếp tuyến thuận tại đầu mút B (α₂)</dt>
                <dd className="coord-value">
                  {geoResult.endpointForwardAzimuthDeg !== null
                    ? `${geoResult.endpointForwardAzimuthDeg.toFixed(6)}° (${formatAzimuthDms(geoResult.endpointForwardAzimuthDeg)})`
                    : 'Không xác định / không duy nhất'}
                  <div className="cell-note">
                    Phân biệt α₂ (phương vị thuận đi tiếp qua B) với phương vị
                    ngược từ B về A = (α₂ + 180°) mod 360°.
                  </div>
                </dd>
              </div>
            </dl>
            <ul className="bullet-list bullet-list--spaced">
              {geoResult.notesVi.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </article>
    </div>
  );
}
