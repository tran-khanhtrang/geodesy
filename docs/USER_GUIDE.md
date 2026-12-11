# Hướng dẫn sử dụng — TLU Geodesy Lab (`v0.0.5`)

**TLU Geodesy Lab — Phòng thực hành Trắc địa** là ứng dụng web giáo dục chạy cục bộ trên trình duyệt PC (Windows/macOS/Linux) và tương thích màn hình hẹp.

---

## 1. Khởi chạy cục bộ

```powershell
cd tlu-geodesy-lab
npm ci
npm run build
npm run preview
```

Mở đường dẫn cục bộ do Vite in ra (mặc định `http://localhost:4173/`) trên Edge hoặc Chrome.

---

## 2. Tổng quan 8 phân hệ chức năng

1. **Định vị & Đổi DMS (`#/positioning`):** Lấy vị trí từ trình duyệt theo yêu cầu chủ động (không tự chạy khi mở trang), nhập tọa độ thủ công đổi DD ↔ DMS và chuyển điểm sang **Chuyển đổi tọa độ** hoặc **Bản đồ**.
2. **Chuyển đổi tọa độ (`#/coordinate`):** Chuyển 2 chiều giữa WGS 84 (`EPSG:4326`, UTM `32648`/`32649`) và VN-2000 (`EPSG:4756`, TM-3 `5897`/`9209`, UTM `3405`/`3406`) qua phép biến đổi học thuật `EPSG:6960`; hỗ trợ **Đưa lên bản đồ**.
3. **Phép chiếu bản đồ (`#/projection`):** Tra cứu và so sánh thông số phép chiếu múi 3° (TM-3) và múi 6° (UTM).
4. **Chuyển đổi 7 tham số (`#/helmert`):** Đối chiếu quy ước dấu góc quay (`Coordinate Frame` vs `Position Vector`) và máy tính hạt nhân Helmert 3D địa tâm ECEF.
5. **Bản đồ (`#/map`):**
   - Mặc định chạy ở chế độ **Không nền — chỉ dữ liệu cục bộ** (`0` kết nối mạng ngoài).
   - Có 7 lớp bật/tắt độc lập: nền trực tuyến OpenStreetMap (chỉ bật sau khi đọc thông báo quyền riêng tư và xác nhận), lưới kinh vĩ tuyến WGS 84, lưới mảnh bản đồ VN-2000 1:1.000.000 (`B–F × 47–50`), vị trí trình duyệt tạm, điểm đo đã lưu, đường/đa giác đã lưu và lớp tạm/mẫu/nhập khẩu.
   - Nhấn **Nạp dữ liệu thực hành mẫu** để xem thử bộ dữ liệu chuẩn tổng hợp (4 điểm, tuyến A–B, đa giác `0.01° × 0.01°`, mảnh `F-48`).
   - Chọn chế độ **Di chuyển / Chọn**, **Chấm điểm**, **Vẽ đường** hoặc **Vẽ đa giác** (nhấn `Esc` để hủy vẽ). Đo khoảng cách/diện tích mặc định trên **ellipsoid WGS 84** hoặc tùy chọn **lưới chiếu phẳng Phase 02** (tuyệt đối không đo trên `EPSG:3857`).
   - Hỗ trợ **ẩn/hiện hai bảng bên**, nút **Mở rộng bản đồ / Thu gọn bản đồ** (chế độ toàn khung có phím `Esc` thoát) trên màn hình PC, và chỉnh sửa trực tiếp (**Sửa điểm**, **Sửa hình học**) đối với điểm đo hoặc đường/đa giác đã lưu ngay tại bảng chi tiết.
6. **Tính toán trắc địa (`#/calculator`):** 5 thẻ gồm Danh pháp mảnh 1:1.000.000 (QCVN 75), Khoảng cách & Phương vị, Chu vi & Diện tích, Chênh cao, và Bài toán thuận; hỗ trợ **Đưa lên bản đồ** đối với kết quả tương thích.
7. **Quản lý điểm đo (`#/points`):**
   - Lưu trữ cục bộ trong **IndexedDB** của trình duyệt (đồng bộ trực tiếp với Bản đồ).
   - Tạo, tìm kiếm, lọc phân loại, sắp xếp, chỉnh sửa cả **Điểm đo** lẫn **Đường & Đa giác** (tự động tính lại thông số đo và từ chối đa giác tự cắt mà không làm hỏng dữ liệu cũ), xóa có xác nhận và định vị trên bản đồ.
   - **Nhập / Xuất cục bộ:** tải mẫu CSV, nhập xem trước `.csv` / `.geojson` / `.kml` (tối đa `5 MB`, `2 000` đối tượng, `20 000` đỉnh; không ghi đè dữ liệu cũ), và xuất tệp cục bộ theo định dạng đã chọn.
8. **Cài đặt & Giới thiệu (`#/settings`, `#/about`):** Chọn giao diện Sáng / Tối / Theo hệ thống và xem thông tin học thuật, tri ân và tuyên bố miễn trừ trách nhiệm.

---

## 3. Lưu ý quyền riêng tư, lưu trữ và phạm vi khoa học

- **Lưu trữ cục bộ:** Dữ liệu trong IndexedDB gắn riêng với từng trình duyệt và từng cổng (`localhost:5173` của `dev` tách biệt với `localhost:4173` của `preview`). Không xem bộ nhớ trình duyệt là bản sao lưu vĩnh viễn — hãy xuất tệp định kỳ để sao lưu.
- **Bản đồ trực tuyến OpenStreetMap:** Tắt mặc định. Khi chủ động bật, trình duyệt gửi yêu cầu mảnh bản đồ tới `tile.openstreetmap.org`; dữ liệu điểm đo cục bộ không được tải lên.
- **Phạm vi học thuật:** Phần mềm phục vụ học tập và nghiên cứu kỹ nghệ phần mềm trắc địa, không thay thế kiểm định đo đạc địa chính hay công cụ pháp lý.
