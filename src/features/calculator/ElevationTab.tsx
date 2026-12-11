import { useState } from 'react';
import {
  computeElevationDifference,
  VERTICAL_REFERENCE_OPTIONS,
  type ElevationDifferenceOutput,
  type VerticalReferenceKind,
} from '../../core/geodesy/index.ts';
import { parseSignedDecimalMeterInput } from '../../core/validation/decimalInput.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';

export function ElevationTab() {
  const [heightA, setHeightA] = useState<string>('');
  const [heightB, setHeightB] = useState<string>('');
  const [verticalRef, setVerticalRef] = useState<VerticalReferenceKind>(
    'same_local_benchmark',
  );
  const [confirmedSameRef, setConfirmedSameRef] = useState<boolean>(false);

  const [errA, setErrA] = useState<string | null>(null);
  const [errB, setErrB] = useState<string | null>(null);
  const [result, setResult] = useState<ElevationDifferenceOutput | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  const markStale = () => {
    setCopyMsg(null);
    setCalcError(null);
    if (result) setIsStale(true);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setCopyMsg(null);
    setCalcError(null);

    const parsedA = parseSignedDecimalMeterInput(heightA, 'Cao độ H_A (m)');
    const parsedB = parseSignedDecimalMeterInput(heightB, 'Cao độ H_B (m)');
    setErrA(parsedA.ok ? null : parsedA.message);
    setErrB(parsedB.ok ? null : parsedB.message);

    if (!parsedA.ok || !parsedB.ok) {
      setResult(null);
      setIsStale(false);
      return;
    }

    const out = computeElevationDifference({
      heightAMeters: parsedA.value,
      heightBMeters: parsedB.value,
      verticalReference: verticalRef,
      confirmedSameVerticalReference: confirmedSameRef,
    });
    if (!out.ok) {
      setCalcError(out.messageVi);
      setResult(null);
      setIsStale(false);
      return;
    }

    setResult(out.value);
    setIsStale(false);
  };

  const handleFillSample = () => {
    setHeightA('12.350');
    setHeightB('13.125');
    setVerticalRef('same_local_benchmark');
    setConfirmedSameRef(true);
    setErrA(null);
    setErrB(null);
    markStale();
  };

  const handleClear = () => {
    setHeightA('');
    setHeightB('');
    setConfirmedSameRef(false);
    setErrA(null);
    setErrB(null);
    setResult(null);
    setIsStale(false);
    setCalcError(null);
    setCopyMsg(null);
  };

  const handleCopy = async () => {
    if (!result) return;
    const sign = result.deltaHMeters > 0 ? '+' : '';
    const text = [
      `TLU Geodesy Lab — Chênh cao ΔH = H_B − H_A`,
      `Hệ độ cao dùng chung: ${result.verticalReferenceLabelVi}`,
      `H_A = ${result.heightAMeters.toFixed(3)} m | H_B = ${result.heightBMeters.toFixed(3)} m`,
      `ΔH = ${sign}${result.deltaHMeters.toFixed(3)} m (${result.relationLabelVi})`,
    ].join('\n');
    const res = await copyTextToClipboard(text);
    setCopyMsg(res.ok ? 'Đã sao chép kết quả chênh cao.' : res.reason);
  };

  return (
    <div className="calc-tab-stack">
      <article className="panel">
        <h2 className="panel__title">4. Tính chênh cao giữa hai điểm (ΔH)</h2>
        <p className="panel__body">
          Công thức số học <code>ΔH = H_B − H_A</code> (mét). Bắt buộc hai điểm
          A và B phải thuộc <strong>cùng một hệ quy chiếu độ cao</strong>; từ
          chối trộn lẫn độ cao ellipsoid (GNSS) với độ cao thủy chuẩn quốc gia
          hoặc mốc cục bộ chưa quy đổi.
        </p>

        <div className="example-box">
          <p className="example-box__text">
            <strong>Ví dụ mẫu (cùng hệ mốc cục bộ):</strong> H_A ={' '}
            <code>12.350 m</code>, H_B = <code>13.125 m</code> → ΔH ={' '}
            <code>+0.775 m</code> (B cao hơn A).
          </p>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={handleFillSample}
          >
            Điền ví dụ
          </button>
        </div>

        <form className="coord-form" onSubmit={handleCalculate} noValidate>
          <div className="form-field form-field--narrow">
            <label htmlFor="elev-ref" className="form-field__label">
              Hệ quy chiếu độ cao dùng chung
            </label>
            <select
              id="elev-ref"
              name="elevationVerticalRef"
              className="select-input"
              value={verticalRef}
              onChange={(e) => {
                setVerticalRef(e.target.value as VerticalReferenceKind);
                markStale();
              }}
            >
              {VERTICAL_REFERENCE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.labelVi}
                </option>
              ))}
            </select>
          </div>

          <div className="coord-form__grid coord-form__grid--spaced">
            <div className="form-field">
              <label htmlFor="elev-ha" className="form-field__label">
                Cao độ điểm A — H_A (m)
              </label>
              <input
                id="elev-ha"
                name="elevationHeightA"
                type="text"
                inputMode="decimal"
                placeholder="Ví dụ: 12.350"
                value={heightA}
                onChange={(e) => {
                  setHeightA(e.target.value);
                  if (errA) setErrA(null);
                  markStale();
                }}
                aria-invalid={errA !== null}
                className={errA ? 'text-input text-input--invalid' : 'text-input'}
              />
              {errA ? (
                <p className="field-error" role="alert">
                  {errA}
                </p>
              ) : null}
            </div>

            <div className="form-field">
              <label htmlFor="elev-hb" className="form-field__label">
                Cao độ điểm B — H_B (m)
              </label>
              <input
                id="elev-hb"
                name="elevationHeightB"
                type="text"
                inputMode="decimal"
                placeholder="Ví dụ: 13.125"
                value={heightB}
                onChange={(e) => {
                  setHeightB(e.target.value);
                  if (errB) setErrB(null);
                  markStale();
                }}
                aria-invalid={errB !== null}
                className={errB ? 'text-input text-input--invalid' : 'text-input'}
              />
              {errB ? (
                <p className="field-error" role="alert">
                  {errB}
                </p>
              ) : null}
            </div>
          </div>

          <label className="checkbox-row">
            <input
              id="elev-confirm-same-ref"
              name="elevationConfirmSameRef"
              type="checkbox"
              checked={confirmedSameRef}
              onChange={(e) => {
                setConfirmedSameRef(e.target.checked);
                markStale();
              }}
            />
            <span>
              Tôi xác nhận H_A và H_B được đo/quy chiếu trong cùng một hệ độ cao
              đã chọn ở trên.
            </span>
          </label>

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

        {result ? (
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
                <dt>Chênh cao ΔH = H_B − H_A</dt>
                <dd className="coord-value">
                  {result.deltaHMeters > 0 ? '+' : ''}
                  {result.deltaHMeters.toFixed(3)} m
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Quan hệ cao độ</dt>
                <dd>
                  <strong>{result.relationLabelVi}</strong>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Hệ quy chiếu độ cao dùng chung</dt>
                <dd>{result.verticalReferenceLabelVi}</dd>
              </div>
            </dl>
            <p className="field-hint">{result.noteVi}</p>
          </div>
        ) : null}
      </article>
    </div>
  );
}
