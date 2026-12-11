import { useState } from 'react';
import {
  computePlanarPolygon,
  computeWgs84GeodesicPolygon,
  POLYGON_MAX_VERTICES,
  SUPPORTED_CRS_LIST,
  type PlanarFrameCode,
  type PlanarPointMeters,
  type PolygonMetricsOutput,
  type Wgs84GeoPoint,
} from '../../core/geodesy/index.ts';
import {
  parseDecimalDegreeInput,
  parseSignedDecimalMeterInput,
} from '../../core/validation/decimalInput.ts';
import { copyTextToClipboard } from '../../platform/web/clipboard.ts';

interface VertexRow {
  readonly id: number;
  readonly first: string; // X (Northing) or Latitude
  readonly second: string; // Y (Easting) or Longitude
}

const PROJECTED_CRS_OPTIONS = SUPPORTED_CRS_LIST.filter(
  (c) => c.kind === 'projected',
);

function PlanarPolygonSvg({
  vertices,
}: {
  readonly vertices: readonly PlanarPointMeters[];
}) {
  if (vertices.length < 3) return null;

  const minE = Math.min(...vertices.map((v) => v.eastingM));
  const maxE = Math.max(...vertices.map((v) => v.eastingM));
  const minN = Math.min(...vertices.map((v) => v.northingM));
  const maxN = Math.max(...vertices.map((v) => v.northingM));

  const spanE = Math.max(maxE - minE, 1e-6);
  const spanN = Math.max(maxN - minN, 1e-6);
  const maxSpan = Math.max(spanE, spanN);

  const svgW = 360;
  const svgH = 220;
  const pad = 28;
  const innerW = svgW - pad * 2;
  const innerH = svgH - pad * 2;
  // Equal scale factor in both X (Northing) and Y (Easting) so shapes are undistorted
  const scale = Math.min(innerW / maxSpan, innerH / maxSpan);
  const offsetX = pad + (innerW - spanE * scale) / 2;
  const offsetY = pad + (innerH - spanN * scale) / 2;

  const mapped = vertices.map((v) => ({
    sx: offsetX + (v.eastingM - minE) * scale,
    sy: offsetY + (maxN - v.northingM) * scale,
  }));

  const polyPoints = mapped
    .map((p) => `${p.sx.toFixed(2)},${p.sy.toFixed(2)}`)
    .join(' ');

  return (
    <figure className="schematic-figure">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="schematic-svg schematic-svg--polygon"
        role="img"
        aria-label={`Sơ đồ hình học đa giác phẳng gồm ${vertices.length} đỉnh với tỷ lệ trục X và Y bằng nhau`}
      >
        <polygon points={polyPoints} className="svg-polygon-shape" />
        {mapped.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.sx} cy={p.sy} r={3.5} className="svg-point-dot" />
            <text x={p.sx + 6} y={p.sy - 5} className="svg-tick-label">
              P{idx + 1}
            </text>
          </g>
        ))}
        <text x={svgW - 10} y={18} textAnchor="end" className="svg-tick-label">
          ↑ X (Bắc) · → Y (Đông)
        </text>
      </svg>
      <figcaption className="schematic-caption">
        Sơ đồ hình học cục bộ có tỷ lệ đều hai trục (không phải bản đồ nền).
      </figcaption>
    </figure>
  );
}

let nextRowId = 10;

export function PolygonTab() {
  const [mode, setMode] = useState<'planar' | 'geodesic'>('planar');
  const [planarFrame, setPlanarFrame] =
    useState<PlanarFrameCode>('LOCAL_CARTESIAN');

  const [rows, setRows] = useState<VertexRow[]>([
    { id: 1, first: '', second: '' },
    { id: 2, first: '', second: '' },
    { id: 3, first: '', second: '' },
  ]);
  const [pasteText, setPasteText] = useState<string>('');
  const [result, setResult] = useState<PolygonMetricsOutput | null>(null);
  const [renderedPlanarVerts, setRenderedPlanarVerts] = useState<
    readonly PlanarPointMeters[]
  >([]);
  const [isStale, setIsStale] = useState<boolean>(false);
  const [calcError, setCalcError] = useState<string | null>(null);
  const [copyMsg, setCopyMsg] = useState<string | null>(null);

  const markStale = () => {
    setCopyMsg(null);
    setCalcError(null);
    if (result) setIsStale(true);
  };

  const switchMode = (nextMode: 'planar' | 'geodesic') => {
    setMode(nextMode);
    setRows([
      { id: ++nextRowId, first: '', second: '' },
      { id: ++nextRowId, first: '', second: '' },
      { id: ++nextRowId, first: '', second: '' },
    ]);
    setResult(null);
    setRenderedPlanarVerts([]);
    setIsStale(false);
    setCalcError(null);
    setCopyMsg(null);
  };

  const handleAddRow = () => {
    if (rows.length >= POLYGON_MAX_VERTICES) return;
    setRows((prev) => [...prev, { id: ++nextRowId, first: '', second: '' }]);
    markStale();
  };

  const handleRemoveRow = (id: number) => {
    if (rows.length <= 3) return;
    setRows((prev) => prev.filter((r) => r.id !== id));
    markStale();
  };

  const handleRowChange = (
    id: number,
    field: 'first' | 'second',
    val: string,
  ) => {
    setRows((prev) =>
      prev.map((r) => (r.id === id ? { ...r, [field]: val } : r)),
    );
    markStale();
  };

  const handlePasteVertices = () => {
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length < 3 || lines.length > POLYGON_MAX_VERTICES) {
      setCalcError(
        `Dán dữ liệu cần từ 3 đến ${POLYGON_MAX_VERTICES} dòng (mỗi dòng 2 số cách nhau bởi phím Tab hoặc dấu chấm phẩy ";").`,
      );
      return;
    }
    const parsedRows: VertexRow[] = [];
    for (let i = 0; i < lines.length; i += 1) {
      const parts = lines[i]!.split(/[\t;]+/).map((p) => p.trim());
      if (parts.length !== 2) {
        setCalcError(
          `Dòng ${i + 1} không đúng định dạng 2 cột phân tách bằng Tab hoặc ";".`,
        );
        return;
      }
      parsedRows.push({ id: ++nextRowId, first: parts[0]!, second: parts[1]! });
    }
    setRows(parsedRows);
    setPasteText('');
    setCalcError(null);
    markStale();
  };

  const handleFillSample = () => {
    if (mode === 'planar') {
      setPlanarFrame('LOCAL_CARTESIAN');
      setRows([
        { id: ++nextRowId, first: '0', second: '0' },
        { id: ++nextRowId, first: '0', second: '100' },
        { id: ++nextRowId, first: '60', second: '100' },
        { id: ++nextRowId, first: '60', second: '0' },
      ]);
    } else {
      setRows([
        { id: ++nextRowId, first: '21', second: '105' },
        { id: ++nextRowId, first: '21', second: '105.01' },
        { id: ++nextRowId, first: '21.01', second: '105.01' },
        { id: ++nextRowId, first: '21.01', second: '105' },
      ]);
    }
    markStale();
  };

  const handleClear = () => {
    setRows([
      { id: ++nextRowId, first: '', second: '' },
      { id: ++nextRowId, first: '', second: '' },
      { id: ++nextRowId, first: '', second: '' },
    ]);
    setResult(null);
    setRenderedPlanarVerts([]);
    setIsStale(false);
    setCalcError(null);
    setCopyMsg(null);
  };

  const handleCalculate = (e: React.FormEvent) => {
    e.preventDefault();
    setCopyMsg(null);
    setCalcError(null);

    if (mode === 'planar') {
      const verts: PlanarPointMeters[] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const xRes = parseSignedDecimalMeterInput(
          rows[i]!.first,
          `Đỉnh ${i + 1} — X (Northing)`,
        );
        if (!xRes.ok) {
          setCalcError(xRes.message);
          setResult(null);
          return;
        }
        const yRes = parseSignedDecimalMeterInput(
          rows[i]!.second,
          `Đỉnh ${i + 1} — Y (Easting)`,
        );
        if (!yRes.ok) {
          setCalcError(yRes.message);
          setResult(null);
          return;
        }
        verts.push({ northingM: xRes.value, eastingM: yRes.value });
      }
      const out = computePlanarPolygon(verts, planarFrame);
      if (!out.ok) {
        setCalcError(out.messageVi);
        setResult(null);
        setRenderedPlanarVerts([]);
        setIsStale(false);
        return;
      }
      setResult(out.value);
      setRenderedPlanarVerts(
        out.value.hadExplicitClosingVertex ? verts.slice(0, -1) : verts,
      );
      setIsStale(false);
    } else {
      const verts: Wgs84GeoPoint[] = [];
      for (let i = 0; i < rows.length; i += 1) {
        const latRes = parseDecimalDegreeInput(rows[i]!.first, 'latitude');
        if (!latRes.ok) {
          setCalcError(`Đỉnh ${i + 1} — ${latRes.message}`);
          setResult(null);
          return;
        }
        const lonRes = parseDecimalDegreeInput(rows[i]!.second, 'longitude');
        if (!lonRes.ok) {
          setCalcError(`Đỉnh ${i + 1} — ${lonRes.message}`);
          setResult(null);
          return;
        }
        verts.push({ latitudeDeg: latRes.value, longitudeDeg: lonRes.value });
      }
      const out = computeWgs84GeodesicPolygon(verts);
      if (!out.ok) {
        setCalcError(out.messageVi);
        setResult(null);
        setRenderedPlanarVerts([]);
        setIsStale(false);
        return;
      }
      setResult(out.value);
      setRenderedPlanarVerts([]);
      setIsStale(false);
    }
  };

  const handleCopy = async () => {
    if (!result) return;
    const text = [
      `TLU Geodesy Lab — Chu vi & Diện tích đa giác (${result.frameLabelVi})`,
      `Số đỉnh: ${result.vertexCount}`,
      `Diện tích: ${result.areaSqM.toFixed(3)} m² (${result.areaHectares.toFixed(6)} ha | ${result.areaSqKm.toFixed(6)} km²)`,
      `Chu vi: ${result.perimeterMeters.toFixed(3)} m (${result.perimeterKm.toFixed(6)} km)`,
      `Chiều vòng đỉnh: ${result.orientation === 'ccw' ? 'Ngược chiều kim đồng hồ (CCW)' : 'Cùng chiều kim đồng hồ (CW)'}`,
    ].join('\n');
    const res = await copyTextToClipboard(text);
    setCopyMsg(res.ok ? 'Đã sao chép kết quả đa giác.' : res.reason);
  };

  return (
    <div className="calc-tab-stack">
      <article className="panel">
        <div className="panel__head-row">
          <div>
            <h2 className="panel__title">3. Tính chu vi và diện tích đa giác</h2>
            <p className="panel__body">
              Yêu cầu tối thiểu 3 đỉnh phân biệt (tối đa {POLYGON_MAX_VERTICES}{' '}
              đỉnh), tự động khép vòng và kiểm tra tự cắt. Chế độ WGS 84 dùng{' '}
              <strong>GeographicLib PolygonArea</strong> trong phạm vi cục bộ
              (|φ| ≤ 60°, biên độ ≤ 2°), không dùng công thức Shoelace trên độ
              góc.
            </p>
          </div>
          <div className="mode-toggle" role="group" aria-label="Chế độ đa giác">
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
              <label htmlFor="poly-planar-frame" className="form-field__label">
                Hệ tọa độ phẳng áp dụng cho toàn bộ đỉnh
              </label>
              <select
                id="poly-planar-frame"
                name="polygonPlanarFrame"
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
                  <strong>Ví dụ hình chữ nhật 100 × 60 m (Đề-các cục bộ):</strong>{' '}
                  (0,0), (0,100), (60,100), (60,0) → Diện tích{' '}
                  <code>6000.000 m²</code> (<code>0.6 ha</code>), Chu vi{' '}
                  <code>320.000 m</code>.
                </>
              ) : (
                <>
                  <strong>Ví dụ ô lưới WGS 84 cục bộ (0.01° × 0.01°):</strong>{' '}
                  (21,105), (21,105.01), (21.01,105.01), (21.01,105) → Diện tích
                  trắc địa ≈ <code>1 151 091.712 m²</code>.
                </>
              )}
            </p>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={handleFillSample}
            >
              Điền ví dụ
            </button>
          </div>

          <div className="vertex-list">
            <div className="vertex-row vertex-row--header">
              <span>#</span>
              <span>
                {mode === 'planar'
                  ? 'X — Northing / Bắc (m)'
                  : 'Vĩ độ φ (WGS 84, độ)'}
              </span>
              <span>
                {mode === 'planar'
                  ? 'Y — Easting / Đông (m)'
                  : 'Kinh độ λ (WGS 84, độ)'}
              </span>
              <span>Thao tác</span>
            </div>
            {rows.map((row, idx) => (
              <div key={row.id} className="vertex-row">
                <span className="vertex-row__index">P{idx + 1}</span>
                <input
                  id={`poly-v-${row.id}-first`}
                  name={`polyVertexFirst_${idx + 1}`}
                  type="text"
                  inputMode="decimal"
                  aria-label={`Đỉnh ${idx + 1} ${mode === 'planar' ? 'X Northing' : 'Vĩ độ'}`}
                  value={row.first}
                  onChange={(e) =>
                    handleRowChange(row.id, 'first', e.target.value)
                  }
                  className="text-input"
                />
                <input
                  id={`poly-v-${row.id}-second`}
                  name={`polyVertexSecond_${idx + 1}`}
                  type="text"
                  inputMode="decimal"
                  aria-label={`Đỉnh ${idx + 1} ${mode === 'planar' ? 'Y Easting' : 'Kinh độ'}`}
                  value={row.second}
                  onChange={(e) =>
                    handleRowChange(row.id, 'second', e.target.value)
                  }
                  className="text-input"
                />
                <button
                  type="button"
                  className="btn btn--ghost"
                  disabled={rows.length <= 3}
                  onClick={() => handleRemoveRow(row.id)}
                  aria-label={`Xóa đỉnh ${idx + 1}`}
                >
                  Xóa
                </button>
              </div>
            ))}
          </div>

          <div className="action-row">
            <button
              type="button"
              className="btn btn--secondary"
              disabled={rows.length >= POLYGON_MAX_VERTICES}
              onClick={handleAddRow}
            >
              + Thêm đỉnh
            </button>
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

        <details className="paste-details">
          <summary>Dán nhanh danh sách đỉnh (Tab hoặc &ldquo;;&rdquo;)</summary>
          <div className="paste-details__body">
            <textarea
              id="poly-paste-vertices"
              name="polygonPasteVertices"
              rows={4}
              className="text-input"
              placeholder={
                mode === 'planar'
                  ? '0\t0\n0\t100\n60\t100\n60\t0'
                  : '21\t105\n21\t105.01\n21.01\t105.01\n21.01\t105'
              }
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
            />
            <div className="action-row">
              <button
                type="button"
                className="btn btn--secondary"
                onClick={handlePasteVertices}
              >
                Nạp các đỉnh đã dán
              </button>
            </div>
          </div>
        </details>

        {calcError ? (
          <div className="alert-box alert-box--error" role="alert">
            <p className="alert-box__title">Không thể tính đa giác</p>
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
                <dt>Chế độ & Hệ tọa độ</dt>
                <dd>{result.frameLabelVi}</dd>
              </div>
              <div className="kv-list__row">
                <dt>Số đỉnh phân biệt</dt>
                <dd>
                  {result.vertexCount} đỉnh{' '}
                  {result.hadExplicitClosingVertex
                    ? '(đã tự động chuẩn hóa 1 điểm khép vòng trùng điểm đầu)'
                    : '(đã tự động khép cạnh về đỉnh P1)'}
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Diện tích</dt>
                <dd className="coord-value">
                  {result.areaSqM.toFixed(3)} m² ·{' '}
                  {result.areaHectares.toFixed(6)} ha ·{' '}
                  {result.areaSqKm.toFixed(6)} km²
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Chu vi (kể cả cạnh khép vòng)</dt>
                <dd className="coord-value">
                  {result.perimeterMeters.toFixed(3)} m (
                  {result.perimeterKm.toFixed(6)} km)
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>Diện tích có dấu & Chiều vòng đỉnh</dt>
                <dd>
                  <code>{result.signedAreaSqM.toFixed(3)} m²</code> ·{' '}
                  {result.orientation === 'ccw'
                    ? 'Ngược chiều kim đồng hồ (CCW)'
                    : 'Cùng chiều kim đồng hồ (CW)'}
                </dd>
              </div>
            </dl>
            <ul className="bullet-list bullet-list--spaced">
              {result.notesVi.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
            {mode === 'planar' && renderedPlanarVerts.length >= 3 ? (
              <PlanarPolygonSvg vertices={renderedPlanarVerts} />
            ) : null}
          </div>
        ) : null}
      </article>
    </div>
  );
}
