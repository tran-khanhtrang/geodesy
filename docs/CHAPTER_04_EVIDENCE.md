# Tài liệu minh chứng Chương 4 — TLU Geodesy Lab (`v0.0.4`)

**Dự án:** TLU Geodesy Lab — Phòng thực hành Trắc địa  
**Tác giả:** Trần Khánh Trang (Khanh-Trang Tran)  
**Phiên bản mục tiêu:** `v0.0.4 — Surveying Calculator` (Phase 03)  
**Lưu ý kiểm duyệt phát hành:**
- Tài liệu này tổng hợp các ví dụ tính toán có thể tái lập bằng dữ liệu tổng hợp phục vụ báo cáo Chương 4 (học phần Trắc địa — Trường Đại học Thủy lợi).
- **KHÔNG** đưa tọa độ vị trí thực của cá nhân vào ảnh chụp hay tài liệu báo cáo.
- **KHÔNG** tự ý phát hành công khai hay tạo mã QR trước khi chủ dự án phê duyệt chính thức.
- Kiểm tra lại cách ghi chính thức tên đơn vị (`Bộ môn Trắc địa – Bản đồ`, `Trường Đại học Thủy lợi`) với chủ dự án trước khi phát hành công khai.

---

## 1. Thông tin cấu hình & chỗ trống chờ chủ dự án hoàn thiện

- **Kho Git cục bộ / Remote hiện có (chủ dự án rà soát trước khi công bố):** `https://github.com/tran-khanhtrang/geodesy.git` *(chưa tự ý đẩy bản Phase 03 lên remote)*
- **Đường dẫn bản phát hành (Release URL):** `[CHỦ DỰ ÁN ĐIỀN SAU KHI PHÊ DUYỆT PHÁT HÀNH]`
- **Mã commit / savepoint chốt báo cáo:** `[CHỦ DỰ ÁN ĐIỀN: commit hash & trạng thái SP-0004 sau khi tự kiểm chứng PC]`
- **Mã QR truy cập ứng dụng/bản phát hành:** `[CHỦ DỰ ÁN TẠO & CHÈN SAU KHI PHÊ DUYỆT PHÁT HÀNH CÔNG KHAI]`
- **Ảnh chụp màn hình thực tế trên Windows 11:**
  - Hình 4.1 (Tổng quan & Giới thiệu `#/about`): `[CHÈN ẢNH CHỤP MÀN HÌNH]`
  - Hình 4.2 (Danh pháp mảnh bản đồ 1:1.000.000 + sơ đồ lưới): `[CHÈN ẢNH CHỤP MÀN HÌNH]`
  - Hình 4.3 (Khoảng cách & phương vị phẳng / WGS 84): `[CHÈN ẢNH CHỤP MÀN HÌNH]`
  - Hình 4.4 (Chu vi & diện tích đa giác + sơ đồ phẳng): `[CHÈN ẢNH CHỤP MÀN HÌNH]`
  - Hình 4.5 (Chênh cao & Bài toán thuận): `[CHÈN ẢNH CHỤP MÀN HÌNH]`

---

## 2. Kịch bản tái lập các ví dụ tính toán chuẩn (Dữ liệu tổng hợp)

Chạy ứng dụng cục bộ tại thư mục `tlu-geodesy-lab/`:

```powershell
npm ci
npm run build
npm run preview
```

Mở URL cục bộ thực tế Vite hiển thị (mặc định `http://localhost:4173/`) trong Edge hoặc Chrome và vào mục **6. Tính toán trắc địa** (`#/calculator`).

### Ví dụ 1 — Danh pháp mảnh bản đồ 1:1.000.000 (QCVN 75:2023/BTNMT, Phụ lục F)
- **Thao tác A (VN-2000 trực tiếp `EPSG:4756`):** Nhập `φ = 21.0285°`, `λ = 105.8542°` → nhấn **Tính toán**.
  - **Kết quả kỳ vọng & thực tế:** `F-48 (NF-48)`, khung `20°–24° N`, `102°–108° E`.
- **Thao tác B (WGS 84 `EPSG:4326` có chuyển đổi datum tường minh):** Chọn `EPSG:4326`, nhập `φ = 21.0285°`, `λ = 105.8542°` → nhấn **Tính toán**.
  - **Kết quả kỳ vọng & thực tế:** Chuyển qua `EPSG:6960` ra VN-2000 `φ ≈ 21.0294860°`, `λ ≈ 105.8523173°` → mảnh `F-48 (NF-48)`.
- **Thao tác C (Kiểm tra biên & ngoài vùng):**
  - `φ = 19.999999°`, `λ = 107.999999°` → `E-48 (NE-48)` kèm cảnh báo gần biên (không làm tròn trước khi phân mảnh).
  - `φ = 20°`, `λ = 108°` → `F-49 (NF-49)` kèm danh sách mảnh giáp biên (`E-49`, `F-48`, `E-48`).
  - `φ = 24°`, `λ = 105°` → từ chối (`Không hỗ trợ` do loại trừ biên trên).

### Ví dụ 2 — Khoảng cách và phương vị (Bài toán nghịch)
- **Chế độ phẳng (Hệ Đề-các học tập cục bộ, X = Bắc, Y = Đông):**
  - `A = (1000, 2000)`, `B = (1030, 2040)` → Khoảng cách `50.000 m`, phương vị thuận `53.130102°` (`53°07′48.368″`), phương vị ngược `233.130102°` (`233°07′48.368″`).
  - Điểm trùng `A = (0, 0)`, `B = (0, 0)` → `0.000 m`, phương vị **Không xác định** (không quy về `0°`).
- **Chế độ ellipsoid WGS 84 (GeographicLib):**
  - `A = (21.0285°, 105.8542°)`, `B = (21.05°, 105.9°)` → Khoảng cách trắc địa `5322.568 m`, phương vị thuận ban đầu tại A `63.425498°` (`63°25′31.792″`), đối chiếu khớp `pyproj 3.7.2 / PROJ 9.5.1` tới `0.000e+0 m`.

### Ví dụ 3 — Chu vi và diện tích đa giác
- **Chế độ phẳng (hình chữ nhật 100 × 60 m):**
  - 4 đỉnh `(0,0), (0,100), (60,100), (60,0)` → Diện tích `6000.000 m²` (`0.600000 ha`), chu vi `320.000 m`, hiển thị sơ đồ hình học tỷ lệ đều.
  - Thử đa giác tự cắt dạng nơ `(0,0), (10,10), (0,10), (10,0)` → hệ thống từ chối kèm thông báo lỗi rõ ràng.
- **Chế độ ellipsoid WGS 84 (GeographicLib PolygonArea):**
  - 4 đỉnh `(21,105), (21,105.01), (21.01,105.01), (21.01,105)` → Diện tích `1151091.712 m²`, chu vi `4293.681 m` (khớp `pyproj 3.7.2 / PROJ 9.5.1`).

### Ví dụ 4 — Chênh cao (`ΔH = H_B − H_A`)
- Chọn cùng hệ mốc cục bộ, đánh dấu xác nhận cùng hệ độ cao, nhập `H_A = 12.350 m`, `H_B = 13.125 m` → `ΔH = +0.775 m` (Điểm B cao hơn điểm A).
- Thử chọn `Khác hệ độ cao hoặc không xác định` hoặc bỏ xác nhận → hệ thống từ chối tính.

### Ví dụ 5 — Tính tọa độ điểm mới (Bài toán thuận)
- **Chế độ phẳng:** `X₀ = 1000`, `Y₀ = 2000`, `d = 50 m`, `α = 53.130102354156°` → `X = 1030.000 m`, `Y = 2040.000 m`.
- **Chế độ ellipsoid WGS 84:** `φ₀ = 21.0285°`, `λ₀ = 105.8542°`, `α = 45°`, `d = 1000 m` → `φ = 21.0348865°`, `λ = 105.8610026°`, `α₂ = 45.002441°`.

---

## 3. Lưu ý phạm vi khoa học & tuyên bố học thuật
- TLU Geodesy Lab là phần mềm giáo dục cá nhân, độc lập, phi thương mại — **không phải** sản phẩm chính thức của Trường Đại học Thủy lợi và không thay thế thẩm định đo đạc địa chính.
- Kiểm chứng số học ở tài liệu này đối chiếu với `pyproj 3.7.2 / PROJ 9.5.1` và các bài toán giải tích tổng hợp; không thay thế việc kiểm tra định vị thực tế trên PC Windows 11 của chủ dự án (Phase 01).
