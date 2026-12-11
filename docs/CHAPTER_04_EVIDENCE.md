# Tài liệu minh chứng Chương 4 — TLU Geodesy Lab (`v0.0.5`)

**Dự án:** TLU Geodesy Lab — Phòng thực hành Trắc địa  
**Tác giả:** Trần Khánh Trang (Khanh-Trang Tran)  
**Phiên bản mục tiêu:** `v0.0.5 — Web GIS & Survey Points` (Phase 00–04)  
**Khởi tạo dự án:** 10/12/2026 · **Kiến trúc:** PC-first / Web-first / Android & iOS-ready  
**Lời tri ân học thuật:** *“Chân thành cảm ơn cô Bùi Thị Kiên Trinh và Bộ môn Trắc địa – Bản đồ, với lòng biết ơn và sự trân trọng những kiến thức được truyền dạy.”*  
**Lưu ý kiểm duyệt phát hành:**
- Toàn bộ ví dụ trong tài liệu sử dụng **dữ liệu tổng hợp** (không chứa tọa độ thực của cá nhân).
- **KHÔNG** tự ý phát hành công khai, tạo mã QR hay công bố bàn giao chính thức trước khi chủ dự án phê duyệt.
- Xác nhận lại cách ghi chính thức tên đơn vị (`Bộ môn Trắc địa – Bản đồ`, `Trường Đại học Thủy lợi`) với chủ dự án trước khi phát hành công khai.

---

## 1. Thông tin cấu hình & Chỗ trống chờ chủ dự án phê duyệt

- **Kho Git cục bộ / Remote đã cấu hình (chủ dự án rà soát trước khi công bố rộng rãi):** `https://github.com/tran-khanhtrang/geodesy.git` *(cấu hình cục bộ; không tự tạo Release công khai hay mã QR trước khi chủ dự án phê duyệt)*
- **Đường dẫn bản phát hành (Release URL / Tag):** `[CHỦ DỰ ÁN ĐIỀN SAU KHI PHÊ DUYỆT PHÁT HÀNH]`
- **Mã commit SHA & trạng thái savepoint chốt báo cáo:** `[CHỦ DỰ ÁN ĐIỀN: commit SHA & trạng thái SP-0006 sau khi hoàn tất tự kiểm chứng PC]`
- **Mã QR truy cập ứng dụng / kho mã nguồn:** `[CHỦ DỰ ÁN TẠO & CHÈN SAU KHI PHÊ DUYỆT PHÁT HÀNH CÔNG KHAI]`
- **Danh mục hình minh họa Chương 4 (dữ liệu tổng hợp, chụp trên Windows 11):**
  - Hình 4.1 — Trang Tổng quan (`#/`) & Giới thiệu / Tri ân (`#/about`): `[CHÈN ẢNH]`
  - Hình 4.2 — Định vị & Đổi DD ↔ DMS (`#/positioning`, chế độ thủ công): `[CHÈN ẢNH]`
  - Hình 4.3 — Chuyển đổi tọa độ (`#/coordinate`), Phép chiếu (`#/projection`) & Helmert 7 tham số (`#/helmert`): `[CHÈN ẢNH]`
  - Hình 4.4 — Tính toán trắc địa 5 thẻ (`#/calculator` — mảnh `F-48`, khoảng cách, đa giác, chênh cao, bài toán thuận): `[CHÈN ẢNH]`
  - Hình 4.5 — Bản đồ Web GIS (`#/map` — chế độ không nền cục bộ, lưới mảnh VN-2000 `F-48`, dữ liệu thực hành mẫu): `[CHÈN ẢNH]`
  - Hình 4.6 — Quản lý điểm đo (`#/points` — IndexedDB, bảng điểm/hình học, xem trước nhập/xuất CSV·GeoJSON·KML): `[CHÈN ẢNH]`

---

## 2. Tổng quan trạng thái 8 phân hệ (Phân biệt rõ Đã triển khai / Đã kiểm chứng / Chưa chạy / Hoãn lại)

| # | Phân hệ | Tuyến | Đã triển khai | Đã kiểm chứng (Tự động & Chrome dữ liệu tổng hợp) | Chưa chạy / Tồn đọng |
|---|---|---|---|---|---|
| 1 | **Định vị (GPS/GNSS)** | `#/positioning` | Định vị trình duyệt chủ động, DD↔DMS, nhập thủ công, chuyển điểm sang Tọa độ & Bản đồ | Bộ test DMS & provider mô phỏng **PASS**; Chrome thủ công **PASS** | **Định vị thật trên PC Windows 11 (`REAL PC GEOLOCATION`) — Chờ chủ dự án kiểm tra** |
| 2 | **Chuyển đổi tọa độ** | `#/coordinate` | 8 preset EPSG, `EPSG:6960`, 2 chiều, nhật ký bước, so sánh `5897` vs `3405`, Đưa lên bản đồ | 10 fixture `PROJ 9.5.1` (lệch phẳng max `4.479e-9 m`) **PASS** | Phạm vi học thuật (`EPSG:6960` có độ chính xác công bố `1 m`) |
| 3 | **Tham số phép chiếu** | `#/projection` | Tra cứu 8 preset, bảng so sánh múi 3° vs 6° | Kiểm thử tự động + Chrome **PASS** | Kinh tuyến trục tùy chỉnh `CUSTOM` **Hoãn lại** (chờ đối chứng PROJ) |
| 4 | **Chuyển đổi 7 tham số** | `#/helmert` | Đối chiếu `EPSG:6960` (`Coordinate Frame`) vs `+towgs84` (`Position Vector`), máy tính ECEF 3D, nút điền mẫu khớp chiều biến đổi | 1 mốc ECEF `PROJ 9.5.1` khớp `0.0000 m` (4 chữ số) + kiểm tra nhất quán đại số nội bộ 3 điểm Việt Nam **PASS** | Chưa chạy đối chứng đa điểm ECEF bằng `pyproj`/`cct` bên ngoài (công cụ chưa cài trên máy) |
| 5 | **Bản đồ Web GIS** | `#/map` | OpenLayers (`ol@10.11.0`) tải lười, chế độ không nền mặc định, bật OSM tùy chọn có cảnh báo quyền riêng tư, 7 lớp độc lập, khung rộng toàn màn hình desktop + nút **Mở rộng bản đồ**, lưới mảnh VN-2000 `B–F × 47–50` làm dày `0.25°`, chấm/vẽ/sửa điểm & hình học đo trên WGS 84 hoặc lưới chiếu Phase 02, nạp mẫu thực hành | Web Mercator giải tích (`0.000e+0 m`), lưới mảnh, đo tuyến/đa giác khớp Phase 03 & `PROJ 9.5.1` (`< 1e-12`), sửa hình học + từ chối bow-tie **PASS** | Kiểm thử trực quan Chrome sau sửa giao diện rộng, OSM trực tuyến thật tùy chọn & thao tác thủ công chủ dự án trên PC |
| 6 | **Tính toán trắc địa** | `#/calculator` | 5 thẻ: Danh pháp QCVN 75 (`B–F × 47–50`), Khoảng cách–Phương vị, Chu vi–Diện tích, Chênh cao, Bài toán thuận + Đưa lên bản đồ | 10 mẫu QCVN 75, 6 mẫu `PROJ 9.5.1` geodesic (`0.000e+0 m`), 12 mẫu giải tích phẳng **PASS** | Tỷ lệ nhỏ hơn 1:1.000.000, hiệu chỉnh địa hình, đa giác qua đổi ngày **Hoãn lại**; tự kiểm tra thủ công PC |
| 7 | **Quản lý điểm đo** | `#/points` | Lưu cục bộ IndexedDB (+ fallback bộ nhớ), bảng Điểm & Đường/Đa giác tách riêng có chỉnh sửa cả Điểm lẫn Đường/Đa giác, tìm/lọc/sắp xếp, xem trên bản đồ, nhập/xuất CSV·GeoJSON·KML cục bộ | 10 bài test trao đổi tệp + kiểm tra độc lập bằng Python 3.11 stdlib (`csv`/`json`/CCW/`ElementTree`) + 4 bài test storage + kiểm chứng tải lại trang IndexedDB thật trên Chrome **PASS** | Kiểm tra chéo tệp xuất trên **QGIS: `NOT RUN`** (chưa cài QGIS trên máy phát triển) |
| 8 | **Cài đặt & Giới thiệu** | `#/settings`, `#/about` | Giao diện Sáng/Tối/Theo hệ thống, phiên bản động từ `package.json`, trang Giới thiệu & Lời tri ân | Unit test + Chrome **PASS** | Đa ngôn ngữ tiếng Anh & cấu hình CRS mặc định **Hoãn lại** |

---

## 3. Các ví dụ tái lập chuẩn & Bảng sai số đối chiếu (Dữ liệu tổng hợp)

Chạy ứng dụng cục bộ tại `tlu-geodesy-lab/`:

```powershell
npm ci
npm run build
npm run preview
```

| Bài toán / Dữ liệu tổng hợp | Nguồn chuẩn đối chiếu | Giá trị chuẩn | Kết quả thực tế | Sai số tối đa | Trạng thái |
|---|---|---:|---:|---:|---|
| `EPSG:4326 (105.8542, 21.0285)` → `EPSG:5897` | `pyproj 3.7.2 / PROJ 9.5.1` | `E=588591.944025 m, N=2326345.311693 m` | `E=588591.944025 m, N=2326345.311693 m` | `5.821e-10 m` | **PASS** |
| ECEF `VN-2000 → WGS 84` (`EPSG:6960`) | `pyproj 3.7.2 / PROJ 9.5.1` | `(-1627103.6140, 5729369.8943, 2274340.5954) m` | Khớp cả 3 trục tới 4 chữ số | `0.0000 m` | **PASS** *(1 điểm)* |
| Danh pháp `VN-2000 (21.0285, 105.8542)` | QCVN 75:2023/BTNMT Phụ lục F | `F-48 (NF-48)`, `20–24° N, 102–108° E` | `F-48 (NF-48)`, `20–24° N, 102–108° E` | `0` | **PASS** |
| Tuyến mẫu A–B (`105.8542,21.0285 → 105.9,21.05`) | `pyproj Geod(WGS84)` | `5322.567939 m`, `63.425498°` | `5322.567939 m`, `63.425498°` | `0.000e+0 m` / `0.000e+0°` | **PASS** |
| Đa giác mẫu `(105,21)..(105,21.01)` | `pyproj Geod(WGS84)` | `CV=4293.680606 m`, `DT=1151091.712021 m²` | `CV=4293.680606 m`, `DT=1151091.712021 m²` | `9.095e-13 m` / `0.000e+0 m²` | **PASS** |
| Web Mercator hiển thị `(180, 0)` (`R=6378137 m`) | Công thức giải tích | `x=20037508.342789244 m, y=0` | `x=20037508.342789244 m, y=0` | `0.000e+0 m` | **PASS** |
| Phẳng `A(1000,2000) → B(1030,2040)` & HCN `100×60 m` | Giải tích phẳng | `50 m`, `53.130102°`, `6000 m²`, `320 m` | Khớp tới `< 1e-12` | `< 1e-12` | **PASS** |

- Tệp dữ liệu thực hành mẫu sẵn dùng để thử nhập/xuất cục bộ nằm tại thư mục `samples/` (`sample_points_wgs84.csv`, `sample_points_vn2000_5897.csv`, `sample_features_wgs84.geojson`, `sample_features_wgs84.kml`).

---

## 4. Nguồn tham chiếu & Giấy phép bên thứ ba

- **QCVN 75:2023/BTNMT** (hợp nhất `98/VBHN-BNNMT`, 2025), mục II 1.1–1.4 & Phụ lục F.
- **EPSG Registry:** `EPSG:4326`, `EPSG:4756`, `EPSG:5897`, `EPSG:9209`, `EPSG:3405`, `EPSG:3406`, `EPSG:32648`, `EPSG:32649`, `EPSG:6960` (học thuật).
- **Chuẩn trao đổi & Web GIS:** RFC 4180 (CSV), RFC 7946 (GeoJSON), OGC KML 2.2, W3C Geolocation API, MDN IndexedDB API, OpenStreetMap Tile Usage Policy (`https://operations.osmfoundation.org/policies/tiles/`).
- **Giấy phép:** Mã nguồn gốc dự án định hướng **MIT**. Thư viện bên thứ ba giữ nguyên giấy phép gốc: `react`/`react-dom` (MIT), `proj4@2.23.0` (MIT), `geographiclib-geodesic@2.2.0` (MIT), `ol@10.11.0` (BSD-2-Clause).

---

## 5. Danh mục kiểm tra chuẩn bị bàn giao học thuật (Tùy chọn — chờ chủ dự án quyết định)

Chỉ thực hiện bàn giao/phát hành sau khi chủ dự án hoàn tất tự kiểm tra trên PC Windows 11 và phê duyệt:
- [ ] `README.md` & `docs/USER_GUIDE.md` đã rà soát đúng tên đơn vị (`Bộ môn Trắc địa – Bản đồ`, `Trường Đại học Thủy lợi`).
- [ ] Mã nguồn đầy đủ kèm `package-lock.json` (`npm ci` tái lập sạch, không chứa dữ liệu cá nhân hay tọa độ thực).
- [ ] Ghi nhận đầy đủ giấy phép mã nguồn gốc (MIT) và thư viện bên thứ ba (`ol` BSD-2-Clause, `proj4` MIT, `geographiclib-geodesic` MIT).
- [ ] Báo cáo kiểm chứng `docs/VALIDATION_REPORT.md`, hồ sơ tổng kiểm định Phase 04A (`docs/AUDIT_REQUIREMENTS_MATRIX.md`, `docs/AUDIT_GAP_REGISTER.md`, `docs/AUDIT_REPORT_PHASE_04A.md`) và minh chứng `docs/CHAPTER_04_EVIDENCE.md` đã điền đủ ảnh chụp, commit SHA và ghi chú phạm vi học thuật.
- [ ] Thư mục dữ liệu thực hành tổng hợp `samples/` (CSV, GeoJSON, KML).
- [ ] Lệnh đóng gói và chạy thử tái lập (`npm ci && npm run typecheck && npm run lint && npm test && npm run build && npm run preview`).
