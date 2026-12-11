import { useMemo, useState } from 'react';
import {
  arcsecToRadians,
  EDUCATIONAL_COORDINATE_EXAMPLE,
  geodeticToEcef,
  normalizeHelmertToPositionVector,
  ppmToScaleFactor,
  transformEcefHelmert,
  type EcefCartesianPoint,
} from '../../core/geodesy/index.ts';
import { EPSG_6960_OPERATION } from '../../core/geodesy/operationRegistry.ts';
import { parseSignedDecimalMeterInput } from '../../core/validation/decimalInput.ts';
import type { RotationConvention } from '../../domain/models/helmert.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';

interface HelmertScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
}

// Synthetic educational ECEF points (explicitly synthetic — NOT field survey or user location):
// 1) WGS 84 ECEF from fixed example (21.0285° N, 105.8542° E, h = 0 m on WGS 84) for inverse direction (WGS 84 -> VN-2000).
const SYNTHETIC_WGS84_ECEF = geodeticToEcef(
  EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg,
  EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg,
  0,
);
// 2) VN-2000 ECEF benchmark matching the independently supplied pyproj 3.7.2 / PROJ 9.5.1 forward (VN-2000 -> WGS 84) case.
const SYNTHETIC_VN2000_ECEF: EcefCartesianPoint = {
  xMeters: -1626910.9615855746,
  yMeters: 5729407.884609878,
  zMeters: 2274451.3683186006,
};

const NORMALIZED_EPSG_6960 = normalizeHelmertToPositionVector(
  EPSG_6960_OPERATION.rawParameters,
  EPSG_6960_OPERATION.rotationConvention,
);

function formatEcefMeters(value: number): string {
  const normalized = Object.is(value, -0) ? 0 : value;
  return normalized.toFixed(4);
}

export function HelmertScreen({ messages, onBackHome }: HelmertScreenProps) {
  const raw = EPSG_6960_OPERATION.rawParameters;

  const [direction, setDirection] = useState<'forward' | 'inverse'>('inverse');
  const [convention, setConvention] =
    useState<RotationConvention>('coordinate_frame');

  const [xInput, setXInput] = useState<string>('');
  const [yInput, setYInput] = useState<string>('');
  const [zInput, setZInput] = useState<string>('');
  const [xError, setXError] = useState<string | null>(null);
  const [yError, setYError] = useState<string | null>(null);
  const [zError, setZError] = useState<string | null>(null);

  const [ecefResult, setEcefResult] = useState<EcefCartesianPoint | null>(null);
  const [resultIsStale, setResultIsStale] = useState<boolean>(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [copyMessage, setCopyMessage] = useState<string | null>(null);

  const activeParamsForConvention = useMemo(() => {
    if (convention === 'coordinate_frame') {
      return {
        ...raw,
        convention: 'coordinate_frame' as const,
      };
    }
    return {
      txMeters: NORMALIZED_EPSG_6960.txMeters,
      tyMeters: NORMALIZED_EPSG_6960.tyMeters,
      tzMeters: NORMALIZED_EPSG_6960.tzMeters,
      rxArcsec: NORMALIZED_EPSG_6960.rxArcsec,
      ryArcsec: NORMALIZED_EPSG_6960.ryArcsec,
      rzArcsec: NORMALIZED_EPSG_6960.rzArcsec,
      scalePpm: NORMALIZED_EPSG_6960.scalePpm,
      convention: 'position_vector' as const,
    };
  }, [convention, raw]);

  const markStale = () => {
    setCopyMessage(null);
    setCalcError(null);
    if (ecefResult) {
      setResultIsStale(true);
    }
  };

  const handleCalculateEcef = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCopyMessage(null);
    setCalcError(null);

    const xRes = parseSignedDecimalMeterInput(xInput, 'ECEF X (m)');
    const yRes = parseSignedDecimalMeterInput(yInput, 'ECEF Y (m)');
    const zRes = parseSignedDecimalMeterInput(zInput, 'ECEF Z (m)');

    setXError(xRes.ok ? null : xRes.message);
    setYError(yRes.ok ? null : yRes.message);
    setZError(zRes.ok ? null : zRes.message);

    if (!xRes.ok || !yRes.ok || !zRes.ok) {
      setEcefResult(null);
      setResultIsStale(false);
      return;
    }

    const res = transformEcefHelmert(
      {
        xMeters: xRes.value,
        yMeters: yRes.value,
        zMeters: zRes.value,
      },
      activeParamsForConvention,
      direction,
    );

    if (!res.ok) {
      setCalcError(res.message);
      setEcefResult(null);
      setResultIsStale(false);
      return;
    }

    setEcefResult(res.value);
    setResultIsStale(false);
  };

  const activeSamplePoint =
    direction === 'forward' ? SYNTHETIC_VN2000_ECEF : SYNTHETIC_WGS84_ECEF;
  const activeSampleDatumLabel =
    direction === 'forward'
      ? 'VN-2000 (chiều thuận VN-2000 → WGS 84, khớp mốc đối chiếu PROJ 9.5.1)'
      : 'WGS 84 (chiều nghịch WGS 84 → VN-2000, từ 21.0285° N, 105.8542° E, h = 0 m)';

  const handleFillSyntheticSample = () => {
    setXInput(activeSamplePoint.xMeters.toFixed(4));
    setYInput(activeSamplePoint.yMeters.toFixed(4));
    setZInput(activeSamplePoint.zMeters.toFixed(4));
    setXError(null);
    setYError(null);
    setZError(null);
    setCalcError(null);
    setCopyMessage(null);
    if (ecefResult) {
      setResultIsStale(true);
    }
  };

  const handleReverseEcef = () => {
    setDirection((prev) => (prev === 'forward' ? 'inverse' : 'forward'));
    if (ecefResult && !resultIsStale) {
      setXInput(String(ecefResult.xMeters));
      setYInput(String(ecefResult.yMeters));
      setZInput(String(ecefResult.zMeters));
    }
    setEcefResult(null);
    setResultIsStale(false);
    setCalcError(null);
    setCopyMessage(null);
  };

  const handleClearEcef = () => {
    setXInput('');
    setYInput('');
    setZInput('');
    setXError(null);
    setYError(null);
    setZError(null);
    setEcefResult(null);
    setResultIsStale(false);
    setCalcError(null);
    setCopyMessage(null);
  };

  const handleCopyEcef = async (result: EcefCartesianPoint) => {
    const dirLabel =
      direction === 'forward'
        ? 'Thuận (VN-2000 → WGS 84)'
        : 'Nghịch (WGS 84 → VN-2000)';
    const text = [
      `TLU Geodesy Lab — Helmert 7 tham số ECEF (EPSG:6960, ${dirLabel})`,
      `X = ${formatEcefMeters(result.xMeters)} m`,
      `Y = ${formatEcefMeters(result.yMeters)} m`,
      `Z = ${formatEcefMeters(result.zMeters)} m`,
    ].join('\n');
    const copyRes = await copyTextToClipboard(text);
    setCopyMessage(
      copyRes.ok ? 'Đã sao chép tọa độ ECEF (X, Y, Z).' : copyRes.reason,
    );
  };

  return (
    <section className="feature-page" aria-labelledby="heading-helmert">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="helmert" size={24} />
          </span>
          <div>
            <h1 id="heading-helmert" className="page-title">
              {messages.features.helmert.title}
            </h1>
            <p className="page-subtitle">
              {messages.features.helmert.shortDescription}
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

      {/* 1. Side-by-Side Read-Only Inspector: Raw EPSG:6960 vs Normalized Proj4js */}
      <article className="panel" aria-labelledby="helmert-inspector-heading">
        <div className="panel__head-row">
          <div>
            <h2 id="helmert-inspector-heading" className="panel__title">
              1. Đối chiếu tham số gốc EPSG:6960 và tham số chuẩn hóa Proj4js
              (Chỉ đọc)
            </h2>
            <p className="panel__body">
              Đổi quy ước quay giữa <strong>Coordinate Frame</strong> (EPSG:9607)
              và <strong>Position Vector</strong> (<code>+towgs84</code> của
              Proj4js) cho <strong>cùng một chiều biến đổi</strong> chỉ đảo dấu
              ba góc quay <code>Rx, Ry, Rz</code> — giữ nguyên{' '}
              <code>Tx, Ty, Tz</code> và <code>s (ppm)</code>. Đổi quy ước quay{' '}
              <strong>khác hoàn toàn</strong> với đảo chiều phép biến đổi.
            </p>
          </div>
          <span className="pill pill--teal">
            {EPSG_6960_OPERATION.operationCode} — {EPSG_6960_OPERATION.name}
          </span>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Tham số</th>
                <th>
                  Gốc EPSG:6960 (Coordinate Frame · EPSG:9607)
                </th>
                <th>
                  Chuẩn hóa Proj4js (Position Vector · +towgs84)
                </th>
                <th>Giá trị SI / Hệ số không thứ nguyên</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Tx</strong> (tịnh tiến trục X)
                </td>
                <td className="coord-value">{raw.txMeters} m</td>
                <td className="coord-value">{NORMALIZED_EPSG_6960.txMeters} m</td>
                <td>Giữ nguyên khi đổi quy ước quay</td>
              </tr>
              <tr>
                <td>
                  <strong>Ty</strong> (tịnh tiến trục Y)
                </td>
                <td className="coord-value">{raw.tyMeters} m</td>
                <td className="coord-value">{NORMALIZED_EPSG_6960.tyMeters} m</td>
                <td>Giữ nguyên khi đổi quy ước quay</td>
              </tr>
              <tr>
                <td>
                  <strong>Tz</strong> (tịnh tiến trục Z)
                </td>
                <td className="coord-value">{raw.tzMeters} m</td>
                <td className="coord-value">{NORMALIZED_EPSG_6960.tzMeters} m</td>
                <td>Giữ nguyên khi đổi quy ước quay</td>
              </tr>
              <tr className="row--highlight">
                <td>
                  <strong>Rx</strong> (góc quay quanh X)
                </td>
                <td className="coord-value">{raw.rxArcsec}″</td>
                <td className="coord-value">
                  +{NORMALIZED_EPSG_6960.rxArcsec}″ (đảo dấu)
                </td>
                <td className="coord-value">
                  {arcsecToRadians(NORMALIZED_EPSG_6960.rxArcsec).toExponential(
                    6,
                  )}{' '}
                  rad
                </td>
              </tr>
              <tr className="row--highlight">
                <td>
                  <strong>Ry</strong> (góc quay quanh Y)
                </td>
                <td className="coord-value">+{raw.ryArcsec}″</td>
                <td className="coord-value">
                  {NORMALIZED_EPSG_6960.ryArcsec}″ (đảo dấu)
                </td>
                <td className="coord-value">
                  {arcsecToRadians(NORMALIZED_EPSG_6960.ryArcsec).toExponential(
                    6,
                  )}{' '}
                  rad
                </td>
              </tr>
              <tr className="row--highlight">
                <td>
                  <strong>Rz</strong> (góc quay quanh Z)
                </td>
                <td className="coord-value">{raw.rzArcsec}″</td>
                <td className="coord-value">
                  +{NORMALIZED_EPSG_6960.rzArcsec}″ (đảo dấu)
                </td>
                <td className="coord-value">
                  {arcsecToRadians(NORMALIZED_EPSG_6960.rzArcsec).toExponential(
                    6,
                  )}{' '}
                  rad
                </td>
              </tr>
              <tr>
                <td>
                  <strong>s</strong> (tỷ lệ)
                </td>
                <td className="coord-value">+{raw.scalePpm} ppm</td>
                <td className="coord-value">
                  +{NORMALIZED_EPSG_6960.scalePpm} ppm
                </td>
                <td className="coord-value">
                  1 + s·10⁻⁶ = {ppmToScaleFactor(raw.scalePpm).toFixed(12)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="result-card">
          <dl className="kv-list">
            <div className="kv-list__row">
              <dt>Chuỗi +towgs84 đã kiểm chứng</dt>
              <dd>
                <code>{NORMALIZED_EPSG_6960.towgs84String}</code>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Nguồn → Đích & Chiều gốc</dt>
              <dd>{EPSG_6960_OPERATION.directionLabel}</dd>
            </div>
            <div className="kv-list__row">
              <dt>Khu vực & Độ chính xác EPSG</dt>
              <dd>
                {EPSG_6960_OPERATION.areaOfUse} · Độ chính xác công bố:{' '}
                {EPSG_6960_OPERATION.statedAccuracyMeters} m (không phải phép
                biến đổi EPSG:5194)
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Phạm vi học thuật</dt>
              <dd>{EPSG_6960_OPERATION.scopeVi}</dd>
            </div>
            <div className="kv-list__row">
              <dt>Tách bạch nguồn pháp lý</dt>
              <dd>{EPSG_6960_OPERATION.legalCaveatVi}</dd>
            </div>
            <div className="kv-list__row">
              <dt>Nguồn tra cứu</dt>
              <dd>
                <code>{EPSG_6960_OPERATION.sourceUrl}</code> (tra cứu:{' '}
                {EPSG_6960_OPERATION.retrievedDate})
              </dd>
            </div>
          </dl>
        </div>
      </article>

      {/* 2. Educational Geocentric Cartesian ECEF X, Y, Z Calculator */}
      <article className="panel" aria-labelledby="helmert-ecef-heading">
        <div className="panel__head-row">
          <div>
            <h2 id="helmert-ecef-heading" className="panel__title">
              2. Máy tính học thuật hạt nhân Helmert 7 tham số trong hệ địa tâm
              ECEF (X, Y, Z — mét)
            </h2>
            <p className="panel__body">
              Minh họa lõi đại số tuyến tính góc nhỏ 3D{' '}
              <code>X_đích = T + (1 + s·10⁻⁶)·R·X_nguồn</code> (chiều nghịch
              giải nghịch đảo ma trận 3×3 <code>R⁻¹</code> chính xác, không đổi
              dấu đơn thuần). Đây <strong>không phải</strong> chuyển đổi tọa độ
              phẳng X/Y, <strong>không phải</strong> chuyển hệ độ cao thủy chuẩn
              và <strong>không phải</strong> phép biến đổi CRS 3D được chứng
              nhận chính thức.
            </p>
          </div>
          <span className="pill pill--outline">Địa tâm 3D (ECEF X, Y, Z)</span>
        </div>

        <div className="alert-box alert-box--warning" role="status">
          <p className="alert-box__title">Lưu ý phạm vi kiểm chứng hạt nhân ECEF</p>
          <p className="alert-box__body">
            Hạt nhân ECEF đã được kiểm thử đại số ma trận, đồng nhất giữa hai
            quy ước quay, kiểm chéo qua bộ mẫu 2D độc lập PROJ 9.5.1 (
            <code>EPSG:4326 ↔ EPSG:4756</code>) và khớp 1 điểm chuẩn 3D ECEF
            độc lập sinh từ <code>pyproj 3.7.2 / PROJ 9.5.1</code> (
            <code>EPSG:6960</code>, chiều <code>VN-2000 → WGS 84</code>). Một
            điểm đối chứng đơn lẻ này <strong>không</strong> đồng nghĩa với kiểm
            chứng 3D toàn diện hay độ chính xác đo đạc chính thức — chỉ sử dụng
            cho mục đích học tập.
          </p>
        </div>

        <div className="example-box">
          <p className="example-box__text">
            <strong>Điểm ECEF mẫu tổng hợp ({activeSampleDatumLabel}):</strong>{' '}
            X = <code>{activeSamplePoint.xMeters.toFixed(4)} m</code>, Y ={' '}
            <code>{activeSamplePoint.yMeters.toFixed(4)} m</code>, Z ={' '}
            <code>{activeSamplePoint.zMeters.toFixed(4)} m</code>.
          </p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleFillSyntheticSample}
          >
            Điền điểm ECEF mẫu ({direction === 'forward' ? 'VN-2000' : 'WGS 84'})
          </button>
        </div>

        <form className="coord-form" onSubmit={handleCalculateEcef} noValidate>
          <div className="coord-form__grid">
            <div className="form-field">
              <label htmlFor="ecef-direction" className="form-field__label">
                Chiều biến đổi
              </label>
              <select
                id="ecef-direction"
                name="ecefDirection"
                className="select-input"
                value={direction}
                onChange={(e) => {
                  setDirection(e.target.value as 'forward' | 'inverse');
                  markStale();
                }}
              >
                <option value="forward">
                  Thuận: VN-2000 → WGS 84 (áp dụng T + m·R·X)
                </option>
                <option value="inverse">
                  Nghịch: WGS 84 → VN-2000 (giải R⁻¹·(X − T)/m)
                </option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="ecef-convention" className="form-field__label">
                Biểu diễn quy ước tham số (cùng phép biến đổi vật lý)
              </label>
              <select
                id="ecef-convention"
                name="ecefConvention"
                className="select-input"
                value={convention}
                onChange={(e) => {
                  setConvention(e.target.value as RotationConvention);
                  markStale();
                }}
              >
                <option value="coordinate_frame">
                  Coordinate Frame (tham số gốc EPSG:6960)
                </option>
                <option value="position_vector">
                  Position Vector (tham số chuẩn hóa +towgs84)
                </option>
              </select>
            </div>
          </div>

          <div className="ecef-grid">
            <div className="form-field">
              <label htmlFor="ecef-x" className="form-field__label">
                ECEF X (m)
              </label>
              <input
                id="ecef-x"
                name="ecefX"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="-1626835.7290"
                value={xInput}
                onChange={(e) => {
                  setXInput(e.target.value);
                  if (xError) setXError(null);
                  markStale();
                }}
                aria-invalid={xError !== null}
                className={xError ? 'text-input text-input--invalid' : 'text-input'}
              />
              {xError ? (
                <p className="field-error" role="alert">
                  {xError}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="ecef-y" className="form-field__label">
                ECEF Y (m)
              </label>
              <input
                id="ecef-y"
                name="ecefY"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="5728228.1980"
                value={yInput}
                onChange={(e) => {
                  setYInput(e.target.value);
                  if (yError) setYError(null);
                  markStale();
                }}
                aria-invalid={yError !== null}
                className={yError ? 'text-input text-input--invalid' : 'text-input'}
              />
              {yError ? (
                <p className="field-error" role="alert">
                  {yError}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="ecef-z" className="form-field__label">
                ECEF Z (m)
              </label>
              <input
                id="ecef-z"
                name="ecefZ"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                placeholder="2274568.4230"
                value={zInput}
                onChange={(e) => {
                  setZInput(e.target.value);
                  if (zError) setZError(null);
                  markStale();
                }}
                aria-invalid={zError !== null}
                className={zError ? 'text-input text-input--invalid' : 'text-input'}
              />
              {zError ? (
                <p className="field-error" role="alert">
                  {zError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="action-row">
            <button type="submit" className="btn btn--primary">
              Tính toán ECEF
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleReverseEcef}
            >
              Đảo chiều
            </button>
            <button
              type="button"
              className="btn btn--secondary"
              onClick={handleClearEcef}
            >
              Xóa
            </button>
            {ecefResult && !resultIsStale ? (
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => void handleCopyEcef(ecefResult)}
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

        {copyMessage ? (
          <div className="alert-box alert-box--info" role="status">
            <p className="alert-box__body">{copyMessage}</p>
          </div>
        ) : null}

        {ecefResult ? (
          <div
            className={
              resultIsStale ? 'result-card result-card--stale' : 'result-card'
            }
          >
            {resultIsStale ? (
              <div className="stale-banner" role="status">
                <strong>Kết quả cũ.</strong> Nhấn &ldquo;Tính toán ECEF&rdquo;
                để cập nhật theo đầu vào mới.
              </div>
            ) : (
              <div className="result-card__header">
                <span className="pill pill--teal">
                  {direction === 'forward'
                    ? 'Thuận: VN-2000 → WGS 84'
                    : 'Nghịch: WGS 84 → VN-2000'}
                </span>
                <span className="result-card__source">
                  Quy ước đang dùng:{' '}
                  {convention === 'coordinate_frame'
                    ? 'Coordinate Frame (EPSG:9607)'
                    : 'Position Vector (+towgs84)'}
                </span>
              </div>
            )}
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>ECEF X đích (m)</dt>
                <dd className="coord-value">
                  {formatEcefMeters(ecefResult.xMeters)} m
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>ECEF Y đích (m)</dt>
                <dd className="coord-value">
                  {formatEcefMeters(ecefResult.yMeters)} m
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>ECEF Z đích (m)</dt>
                <dd className="coord-value">
                  {formatEcefMeters(ecefResult.zMeters)} m
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </article>
    </section>
  );
}
