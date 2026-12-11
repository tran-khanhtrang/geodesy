import { useMemo, useState } from 'react';
import {
  getCrsPreset,
  SUPPORTED_CRS_LIST,
  type RegisteredCrsCode,
} from '../../core/geodesy/crsRegistry.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';

interface ProjectionScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
}

const PROJECTED_PRESETS = SUPPORTED_CRS_LIST.filter(
  (preset) => preset.kind === 'projected',
);

export function ProjectionScreen({
  messages,
  onBackHome,
}: ProjectionScreenProps) {
  const [selectedCode, setSelectedCode] =
    useState<RegisteredCrsCode>('EPSG:5897');

  const selectedPreset = useMemo(
    () => getCrsPreset(selectedCode) ?? SUPPORTED_CRS_LIST[0]!,
    [selectedCode],
  );

  return (
    <section className="feature-page" aria-labelledby="heading-projection">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="projection" size={24} />
          </span>
          <div>
            <h1 id="heading-projection" className="page-title">
              {messages.features.projection.title}
            </h1>
            <p className="page-subtitle">
              {messages.features.projection.shortDescription}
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

      {/* 1. Read-only CRS & Projection Preset Inspector */}
      <article className="panel" aria-labelledby="proj-inspector-heading">
        <div className="panel__head-row">
          <div>
            <h2 id="proj-inspector-heading" className="panel__title">
              1. Tra cứu tham số hệ quy chiếu & phép chiếu (Chỉ đọc)
            </h2>
            <p className="panel__body">
              Các preset EPSG là bất biến (không cho chỉnh sửa tùy tiện trực
              tiếp lên mã EPSG) nhằm giữ đúng nguồn gốc khoa học và khả năng đối
              chứng.
            </p>
          </div>
          <span className="pill pill--teal">
            {SUPPORTED_CRS_LIST.length} preset đã xác minh
          </span>
        </div>

        <div className="form-field form-field--narrow">
          <label htmlFor="projection-preset-select" className="form-field__label">
            Chọn hệ quy chiếu cần xem tham số
          </label>
          <select
            id="projection-preset-select"
            name="projectionPresetCode"
            className="select-input"
            value={selectedCode}
            onChange={(e) =>
              setSelectedCode(e.target.value as RegisteredCrsCode)
            }
          >
            {SUPPORTED_CRS_LIST.map((preset) => (
              <option key={preset.code} value={preset.code}>
                {preset.code} — {preset.shortLabelVi}
              </option>
            ))}
          </select>
        </div>

        <div className="result-card">
          <dl className="kv-list">
            <div className="kv-list__row">
              <dt>Mã EPSG & Tên chuẩn</dt>
              <dd>
                <strong>
                  <code>{selectedPreset.code}</code> — {selectedPreset.name}
                </strong>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Loại hệ quy chiếu & Datum</dt>
              <dd>
                {selectedPreset.kind === 'geographic'
                  ? 'Hệ tọa độ địa lý 2D'
                  : 'Hệ tọa độ phẳng chiếu bản đồ'}{' '}
                · {selectedPreset.datumName}
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Ellipsoid quy chiếu</dt>
              <dd>
                {selectedPreset.ellipsoid.name} ({selectedPreset.ellipsoid.code}
                ): <code>a = {selectedPreset.ellipsoid.semiMajorAxisMeters} m</code>
                , <code>1/f = {selectedPreset.ellipsoid.inverseFlattening}</code>
              </dd>
            </div>
            {selectedPreset.projection ? (
              <>
                <div className="kv-list__row">
                  <dt>Phương pháp chiếu & Múi</dt>
                  <dd>
                    {selectedPreset.projection.methodLabel} ·{' '}
                    {selectedPreset.projection.zoneLabel}
                  </dd>
                </div>
                <div className="kv-list__row">
                  <dt>Kinh tuyến trục (λ₀) & Vĩ độ gốc (φ₀)</dt>
                  <dd className="coord-value">
                    λ₀ = {selectedPreset.projection.centralMeridianDeg}° E · φ₀
                    = {selectedPreset.projection.latitudeOfOriginDeg}°
                  </dd>
                </div>
                <div className="kv-list__row">
                  <dt>Hệ số tỷ lệ biến dạng (k₀)</dt>
                  <dd className="coord-value">
                    {selectedPreset.projection.scaleFactor}
                  </dd>
                </div>
                <div className="kv-list__row">
                  <dt>Tọa độ giả (False Easting / Northing)</dt>
                  <dd className="coord-value">
                    FE = {selectedPreset.projection.falseEastingMeters} m · FN ={' '}
                    {selectedPreset.projection.falseNorthingMeters} m
                  </dd>
                </div>
              </>
            ) : (
              <div className="kv-list__row">
                <dt>Phép chiếu</dt>
                <dd>Không áp dụng (hệ tọa độ góc địa lý trên ellipsoid)</dd>
              </div>
            )}
            <div className="kv-list__row">
              <dt>Đơn vị & Thứ tự trục</dt>
              <dd>
                Đơn vị: <code>{selectedPreset.unit}</code> ·{' '}
                {selectedPreset.officialAxisLabel}
                <div className="cell-note">
                  {selectedPreset.vietnameseDisplayNote}
                </div>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Vùng áp dụng chính thức</dt>
              <dd>{selectedPreset.officialAreaOfUse.descriptionVi}</dd>
            </div>
            {selectedPreset.nominalZoneExtent ? (
              <div className="kv-list__row">
                <dt>Dải múi danh định (khác vùng áp dụng)</dt>
                <dd>{selectedPreset.nominalZoneExtent.descriptionVi}</dd>
              </div>
            ) : null}
            <div className="kv-list__row">
              <dt>Nguồn tham chiếu & Lưu ý pháp lý</dt>
              <dd>
                <code>{selectedPreset.sourceUrl}</code> (tra cứu:{' '}
                {selectedPreset.retrievedDate})
                <div className="cell-note">
                  {selectedPreset.cadastralDisclaimerVi}
                </div>
              </dd>
            </div>
          </dl>
        </div>
      </article>

      {/* 2. Side-by-Side Comparison Table: 3° TM vs 6° UTM */}
      <article className="panel" aria-labelledby="proj-compare-heading">
        <h2 id="proj-compare-heading" className="panel__title">
          2. Bảng so sánh các phép chiếu múi 3° (TM-3) và múi 6° (UTM)
        </h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Mã EPSG</th>
                <th>Datum</th>
                <th>Loại múi</th>
                <th>KTT (λ₀)</th>
                <th>k₀</th>
                <th>FE / FN (m)</th>
                <th>Dải múi danh định</th>
              </tr>
            </thead>
            <tbody>
              {PROJECTED_PRESETS.map((preset) => (
                <tr key={preset.code}>
                  <td>
                    <code>{preset.code}</code>
                  </td>
                  <td>{preset.datumCode}</td>
                  <td>{preset.projection?.zoneWidthDeg}°</td>
                  <td className="coord-value">
                    {preset.projection?.centralMeridianDeg}° E
                  </td>
                  <td className="coord-value">
                    {preset.projection?.scaleFactor}
                  </td>
                  <td className="coord-value">
                    {preset.projection?.falseEastingMeters} /{' '}
                    {preset.projection?.falseNorthingMeters}
                  </td>
                  <td>
                    {preset.nominalZoneExtent
                      ? `${preset.nominalZoneExtent.minLonDeg}°E–${preset.nominalZoneExtent.maxLonDeg}°E`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>

      {/* 3. Custom VN-2000 TM-3 Central Meridian (Explicitly Deferred per Validation Gate) */}
      <article className="panel" aria-labelledby="proj-custom-heading">
        <div className="panel__head-row">
          <h2 id="proj-custom-heading" className="panel__title">
            3. Tùy chỉnh kinh tuyến trục VN-2000 TM-3 (Mã nội bộ CUSTOM)
          </h2>
          <span className="pill pill--outline">Tạm hoãn — Chờ đối chứng PROJ</span>
        </div>
        <div className="status-callout" role="status">
          <p className="status-callout__headline">
            Chức năng đang được phát triển (tạm khóa để bảo toàn nguyên tắc kiểm
            chứng độc lập).
          </p>
          <p className="status-callout__note">
            Theo quy định khoa học của dự án, tùy chỉnh kinh tuyến trục tự do
            (mã nội bộ <code>CUSTOM</code>, k₀=0.9999, φ₀=0°, FE=500000 m, FN=0
            m) chỉ được kích hoạt khi có bộ đối chứng độc lập sinh từ PROJ cho
            từng kinh tuyến tùy chỉnh. Môi trường phát triển hiện tại chưa có
            PROJ/pyproj cục bộ nên chỉ mở các preset đã đối chứng (105° —{' '}
            <code>EPSG:5897</code> và 105.5° — <code>EPSG:9209</code>); không
            xuất kết quả chưa được kiểm thử độc lập và không cung cấp bảng tra
            tỉnh/thành khi chưa xác minh đầy đủ văn bản nguồn.
          </p>
        </div>
      </article>

      {/* 4. Concise Vietnamese Educational Notes */}
      <article
        className="panel panel--accent"
        aria-labelledby="proj-notes-heading"
      >
        <h2 id="proj-notes-heading" className="panel__title">
          4. Ghi chú học thuật về phép chiếu bản đồ
        </h2>
        <ul className="bullet-list">
          <li>
            <strong>Hệ quy chiếu (Datum) khác phép chiếu (Projection):</strong>{' '}
            WGS 84 và VN-2000 dùng chung ellipsoid WGS 84 nhưng là hai datum
            khác nhau. Phép chiếu Transverse Mercator chỉ trải bề mặt cong của
            một datum lên mặt phẳng, không tự đổi datum.
          </li>
          <li>
            <strong>Hệ số tỷ lệ biến dạng k₀:</strong> Múi 3° dùng{' '}
            <code>k₀ = 0.9999</code> để giảm sai số biến dạng chiều dài phục vụ
            đo vẽ tỷ lệ lớn; múi 6° UTM dùng <code>k₀ = 0.9996</code> cho dải
            kinh độ rộng gấp đôi. Điểm nằm ngoài múi danh định sẽ chịu biến dạng
            tăng nhanh.
          </li>
          <li>
            <strong>False Easting (FE = 500 000 m):</strong> Cộng thêm 500 km
            vào tọa độ Đông tính từ kinh tuyến trục giúp tọa độ Y (Easting) luôn
            dương trong phạm vi múi chiếu.
          </li>
          <li>
            <strong>Quy ước trục X/Y:</strong> Trong chuẩn EPSG, các hệ chiếu
            trên dùng thứ tự <code>(Easting, Northing)</code>, nhưng trong trắc
            địa Việt Nam <code>X</code> chỉ hướng Bắc (Northing) và{' '}
            <code>Y</code> chỉ hướng Đông (Easting). Tọa độ phẳng luôn phụ thuộc
            chặt chẽ vào CRS đã chọn — không thể so sánh trực tiếp cặp (X, Y)
            nếu khác hệ quy chiếu.
          </li>
        </ul>
      </article>
    </section>
  );
}
