import { useState } from 'react';
import {
  computePlanarDirectPoint,
  decimalDegreesToDms,
  DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
  DEFAULT_DMS_SECONDS_DECIMALS,
  formatAzimuthDms,
  formatDecimalDegrees,
  formatDmsAngle,
  solveWgs84GeodesicDirect,
  SUPPORTED_CRS_LIST,
  type PlanarDirectOutput,
  type PlanarFrameCode,
  type Wgs84GeodesicDirectOutput,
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
import type { PositionSnapshot } from '../../domain/models/position.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';

interface DirectPointTabProps {
  readonly handedOffPosition?: PositionSnapshot | null;
  readonly onHandoffToMap?: (payload: MapHandoffPayload) => void;
}

const PROJECTED_CRS_OPTIONS = SUPPORTED_CRS_LIST.filter(
  (c) => c.kind === 'projected',
);

export function DirectPointTab({
  handedOffPosition,
  onHandoffToMap,
}: DirectPointTabProps) {
  const [mode, setMode] = useState<'planar' | 'geodesic'>('planar');
  const [planarFrame, setPlanarFrame] =
    useState<PlanarFrameCode>('LOCAL_CARTESIAN');

  const [origin1, setOrigin1] = useState<string>('');
  const [origin2, setOrigin2] = useState<string>('');
  const [distanceInput, setDistanceInput] = useState<string>('');
  const [azimuthInput, setAzimuthInput] = useState<string>('');

  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [planarResult, setPlanarResult] = useState<PlanarDirectOutput | null>(
    null,
  );
  const [geoResult, setGeoResult] = useState<Wgs84GeodesicDirectOutput | null>(
    null,
  );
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
    setOrigin1('');
    setOrigin2('');
    setDistanceInput('');
    setAzimuthInput('');
    setErrors({});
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

    const dRes = parseSignedDecimalMeterInput(distanceInput, 'Khoảng cách d (m)');
    const aRes = parseSignedDecimalMeterInput(azimuthInput, 'Góc phương vị α (°)');

    if (mode === 'planar') {
      const x0 = parseSignedDecimalMeterInput(origin1, 'X₀ (Northing)');
      const y0 = parseSignedDecimalMeterInput(origin2, 'Y₀ (Easting)');

      setErrors({
        origin1: x0.ok ? null : x0.message,
        origin2: y0.ok ? null : y0.message,
        distance: dRes.ok ? null : dRes.message,
        azimuth: aRes.ok ? null : aRes.message,
      });

      if (!x0.ok || !y0.ok || !dRes.ok || !aRes.ok) {
        setPlanarResult(null);
        setIsStale(false);
        return;
      }

      const out = computePlanarDirectPoint(
        { northingM: x0.value, eastingM: y0.value },
        dRes.value,
        aRes.value,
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
      const lat0 = parseDecimalDegreeInput(origin1, 'latitude');
      const lon0 = parseDecimalDegreeInput(origin2, 'longitude');

      setErrors({
        origin1: lat0.ok ? null : lat0.message,
        origin2: lon0.ok ? null : lon0.message,
        distance: dRes.ok ? null : dRes.message,
        azimuth: aRes.ok ? null : aRes.message,
      });

      if (!lat0.ok || !lon0.ok || !dRes.ok || !aRes.ok) {
        setGeoResult(null);
        setIsStale(false);
        return;
      }

      const out = solveWgs84GeodesicDirect(
        { latitudeDeg: lat0.value, longitudeDeg: lon0.value },
        aRes.value,
        dRes.value,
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
    setErrors({});
    if (mode === 'planar') {
      setPlanarFrame('LOCAL_CARTESIAN');
      setOrigin1('1000');
      setOrigin2('2000');
      setDistanceInput('50');
      setAzimuthInput('53.130102354156');
    } else {
      setOrigin1('21.0285');
      setOrigin2('105.8542');
      setDistanceInput('1000');
      setAzimuthInput('45');
    }
    markStale();
  };

  const handleReuseOutputAsOrigin = () => {
    if (planarResult && !isStale) {
      setOrigin1(String(planarResult.destination.northingM));
      setOrigin2(String(planarResult.destination.eastingM));
      setPlanarResult(null);
      setIsStale(false);
    } else if (geoResult && !isStale) {
      setOrigin1(String(geoResult.destination.latitudeDeg));
      setOrigin2(String(geoResult.destination.longitudeDeg));
      setGeoResult(null);
      setIsStale(false);
    }
  };

  const handleLoadPhase01 = () => {
    if (!handedOffPosition) return;
    setMode('geodesic');
    setOrigin1(String(handedOffPosition.latitudeDeg));
    setOrigin2(String(handedOffPosition.longitudeDeg));
    setErrors({});
    markStale();
  };

  const handleClear = () => {
    setOrigin1('');
    setOrigin2('');
    setDistanceInput('');
    setAzimuthInput('');
    setErrors({});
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
        `TLU Geodesy Lab — Bài toán thuận phẳng (${planarResult.frameCode})`,
        `X đích (Northing): ${planarResult.destination.northingM.toFixed(3)} m`,
        `Y đích (Easting): ${planarResult.destination.eastingM.toFixed(3)} m`,
      ].join('\n');
    } else if (geoResult) {
      text = [
        `TLU Geodesy Lab — Bài toán thuận trên ellipsoid WGS 84`,
        `Vĩ độ đích: ${formatDecimalDegrees(geoResult.destination.latitudeDeg, DEFAULT_DECIMAL_DEGREES_MAX_DIGITS)}°`,
        `Kinh độ đích: ${formatDecimalDegrees(geoResult.destination.longitudeDeg, DEFAULT_DECIMAL_DEGREES_MAX_DIGITS)}°`,
      ].join('\n');
    }
    if (!text) return;
    const res = await copyTextToClipboard(text);
    setCopyMsg(res.ok ? 'Đã sao chép tọa độ điểm mới.' : res.reason);
  };

  const geoDestDms = geoResult
    ? (() => {
        const lat = decimalDegreesToDms(
          geoResult.destination.latitudeDeg,
          'latitude',
          DEFAULT_DMS_SECONDS_DECIMALS,
        );
        const lon = decimalDegreesToDms(
          geoResult.destination.longitudeDeg,
          'longitude',
          DEFAULT_DMS_SECONDS_DECIMALS,
        );
        return {
          lat: lat.ok
            ? formatDmsAngle(lat.value, {
                secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
                includeVietnameseDirection: true,
              })
            : '—',
          lon: lon.ok
            ? formatDmsAngle(lon.value, {
                secondsDecimals: DEFAULT_DMS_SECONDS_DECIMALS,
                includeVietnameseDirection: true,
              })
            : '—',
        };
      })()
    : null;

  return (
    <div className="calc-tab-stack">
      <article className="panel">
        <div className="panel__head-row">
          <div>
            <h2 className="panel__title">
              5. Tính tọa độ điểm mới (Bài toán trắc địa thuận)
            </h2>
            <p className="panel__body">
              Từ tọa độ điểm gốc, khoảng cách <code>d ≥ 0</code> (mét) và góc
              phương vị <code>α ∈ [0°, 360°)</code> (cho phép 360° = 0°). Chế độ
              ellipsoid WGS 84 giới hạn khoảng cách học tập tối đa{' '}
              <code>20 000 km</code> và chuẩn hóa kinh độ về{' '}
              <code>[-180°, 180°)</code>.
            </p>
          </div>
          <div className="mode-toggle" role="group" aria-label="Chế độ bài toán thuận">
            <button
              type="button"
              className={
                mode === 'planar' ? 'btn btn--primary' : 'btn btn--secondary'
              }
              aria-pressed={mode === 'planar'}
              onClick={() => switchMode('planar')}
            >
              Phẳng (X/Y mét)
            </button>
            <button
              type="button"
              className={
                mode === 'geodesic' ? 'btn btn--primary' : 'btn btn--secondary'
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
              <label htmlFor="direct-planar-frame" className="form-field__label">
                Hệ tọa độ phẳng
              </label>
              <select
                id="direct-planar-frame"
                name="directPlanarFrame"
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
                  <strong>Ví dụ phẳng:</strong> X₀=<code>1000</code>, Y₀=
                  <code>2000</code>, d=<code>50 m</code>, α=
                  <code>53.130102354156°</code> → X=<code>1030.000 m</code>, Y=
                  <code>2040.000 m</code>.
                </>
              ) : (
                <>
                  <strong>Ví dụ ellipsoid WGS 84:</strong> φ₀=
                  <code>21.0285°</code>, λ₀=<code>105.8542°</code>, α=
                  <code>45°</code>, d=<code>1000 m</code> → φ≈
                  <code>21.0348865°</code>, λ≈<code>105.8610026°</code>.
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
                  onClick={handleLoadPhase01}
                >
                  Nạp điểm gốc từ Phase 01
                </button>
              ) : null}
            </div>
          </div>

          <div className="coord-form__grid coord-form__grid--spaced">
            <div className="form-field">
              <label htmlFor="direct-o1" className="form-field__label">
                {mode === 'planar'
                  ? 'Điểm gốc — X₀ (Northing / Bắc, m)'
                  : 'Điểm gốc — Vĩ độ φ₀ (WGS 84, độ)'}
              </label>
              <input
                id="direct-o1"
                name="directOrigin1"
                type="text"
                inputMode="decimal"
                value={origin1}
                onChange={(e) => {
                  setOrigin1(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(errors.origin1)}
                className={
                  errors.origin1 ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {errors.origin1 ? (
                <p className="field-error" role="alert">
                  {errors.origin1}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="direct-o2" className="form-field__label">
                {mode === 'planar'
                  ? 'Điểm gốc — Y₀ (Easting / Đông, m)'
                  : 'Điểm gốc — Kinh độ λ₀ (WGS 84, độ)'}
              </label>
              <input
                id="direct-o2"
                name="directOrigin2"
                type="text"
                inputMode="decimal"
                value={origin2}
                onChange={(e) => {
                  setOrigin2(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(errors.origin2)}
                className={
                  errors.origin2 ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {errors.origin2 ? (
                <p className="field-error" role="alert">
                  {errors.origin2}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="direct-dist" className="form-field__label">
                Khoảng cách d (mét, d ≥ 0)
              </label>
              <input
                id="direct-dist"
                name="directDistance"
                type="text"
                inputMode="decimal"
                value={distanceInput}
                onChange={(e) => {
                  setDistanceInput(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(errors.distance)}
                className={
                  errors.distance
                    ? 'text-input text-input--invalid'
                    : 'text-input'
                }
              />
              {errors.distance ? (
                <p className="field-error" role="alert">
                  {errors.distance}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="direct-azi" className="form-field__label">
                Góc phương vị / định hướng α (độ, 0 ≤ α ≤ 360)
              </label>
              <input
                id="direct-azi"
                name="directAzimuth"
                type="text"
                inputMode="decimal"
                value={azimuthInput}
                onChange={(e) => {
                  setAzimuthInput(e.target.value);
                  markStale();
                }}
                aria-invalid={Boolean(errors.azimuth)}
                className={
                  errors.azimuth ? 'text-input text-input--invalid' : 'text-input'
                }
              />
              {errors.azimuth ? (
                <p className="field-error" role="alert">
                  {errors.azimuth}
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
              <>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={handleReuseOutputAsOrigin}
                >
                  Dùng điểm mới làm gốc
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => void handleCopy()}
                >
                  Sao chép kết quả
                </button>
                {onHandoffToMap &&
                (geoResult ||
                  (planarResult && planarResult.frameCode !== 'LOCAL_CARTESIAN')) ? (
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => {
                      if (geoResult) {
                        onHandoffToMap({
                          handoffId: generateStableRecordId('ho'),
                          sourceModule: 'calculator_direct',
                          label: `Điểm bài toán thuận (WGS 84, d=${geoResult.distanceMeters.toFixed(1)} m)`,
                          provenance: 'calculator_direct',
                          original: {
                            kind: 'geographic',
                            crsCode: 'EPSG:4326',
                            latitudeDeg: geoResult.destination.latitudeDeg,
                            longitudeDeg: geoResult.destination.longitudeDeg,
                            unit: 'degree',
                          },
                          wgs84: {
                            longitudeDeg: geoResult.destination.longitudeDeg,
                            latitudeDeg: geoResult.destination.latitudeDeg,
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
                            `Chuyển từ Bài toán thuận trên ellipsoid WGS 84 (d = ${geoResult.distanceMeters.toFixed(3)} m, α₁ = ${geoResult.initialAzimuthDeg.toFixed(6)}°).`,
                          ],
                        });
                      } else if (
                        planarResult &&
                        planarResult.frameCode !== 'LOCAL_CARTESIAN'
                      ) {
                        const orig = {
                          kind: 'projected' as const,
                          crsCode: planarResult.frameCode,
                          northingM: planarResult.destination.northingM,
                          eastingM: planarResult.destination.eastingM,
                          unit: 'meter' as const,
                          surveyingXYConvention: 'vietnam_x_north_y_east' as const,
                        };
                        const canonical = resolveCanonicalWgs84(orig);
                        if (!canonical.ok) {
                          setCopyMsg(canonical.messageVi);
                          return;
                        }
                        onHandoffToMap({
                          handoffId: generateStableRecordId('ho'),
                          sourceModule: 'calculator_direct',
                          label: `Điểm bài toán thuận (${planarResult.frameCode})`,
                          provenance: 'calculator_direct',
                          original: orig,
                          wgs84: canonical.value,
                          heightMeters: null,
                          heightType: 'unknown',
                          verticalReference: null,
                          horizontalAccuracyMeters: null,
                          observedAtIso: null,
                          isSyntheticExample: false,
                          notesVi: [
                            `Chuyển từ Bài toán thuận phẳng (${planarResult.frameCode}, d = ${planarResult.gridDistanceMeters.toFixed(3)} m).`,
                          ],
                        });
                      }
                    }}
                  >
                    Đưa lên bản đồ →
                  </button>
                ) : null}
              </>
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
                <dt>Hệ tọa độ phẳng</dt>
                <dd>{planarResult.frameLabelVi}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Số gia tọa độ (ΔX, ΔY)</dt>
                <dd className="coord-value">
                  ΔX = {planarResult.deltaNorthingM.toFixed(3)} m · ΔY ={' '}
                  {planarResult.deltaEastingM.toFixed(3)} m
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>X đích (Northing / Bắc)</dt>
                <dd className="coord-value">
                  {planarResult.destination.northingM.toFixed(3)} m
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Y đích (Easting / Đông)</dt>
                <dd className="coord-value">
                  {planarResult.destination.eastingM.toFixed(3)} m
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

        {geoResult && geoDestDms ? (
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
                <dt>Vĩ độ đích φ (WGS 84)</dt>
                <dd className="coord-value">
                  {formatDecimalDegrees(
                    geoResult.destination.latitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  ° ({geoDestDms.lat})
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Kinh độ đích λ (WGS 84)</dt>
                <dd className="coord-value">
                  {formatDecimalDegrees(
                    geoResult.destination.longitudeDeg,
                    DEFAULT_DECIMAL_DEGREES_MAX_DIGITS,
                  )}
                  ° ({geoDestDms.lon})
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Phương vị thuận tại điểm đích (α₂)</dt>
                <dd className="coord-value">
                  {geoResult.endpointForwardAzimuthDeg.toFixed(6)}° (
                  {formatAzimuthDms(geoResult.endpointForwardAzimuthDeg)})
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Phương vị ngược từ đích về gốc</dt>
                <dd className="coord-value">
                  {geoResult.reverseInitialAzimuthAtDestDeg.toFixed(6)}° (
                  {formatAzimuthDms(geoResult.reverseInitialAzimuthAtDestDeg)})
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
