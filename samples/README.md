# Dữ liệu thực hành mẫu (Tổng hợp) — TLU Geodesy Lab (`v0.0.5`)

Tất cả tệp trong thư mục `samples/` chỉ chứa **tọa độ học thuật tổng hợp** (không phải mốc đo địa chính thực địa và không phải vị trí cá nhân của người dùng), dùng để thực hành nhập/xuất cục bộ trong mục **5. Bản đồ** và **7. Quản lý điểm đo**.

| Tệp | Định dạng | Hệ quy chiếu | Nội dung |
|---|---|---|---|
| `sample_points_wgs84.csv` | CSV RFC 4180 (`tlu_geodesy_csv_v1`) | `EPSG:4326` | Điểm mẫu A (`21.0285°, 105.8542°`) và Điểm mẫu B (`21.05°, 105.9°`) |
| `sample_points_vn2000_5897.csv` | CSV RFC 4180 (`tlu_geodesy_csv_v1`) | `EPSG:5897` | Điểm mẫu VN-2000 TM-3 KTT 105° (`X = 2326345.311692708 m, Y = 588591.944025231 m`, fixture `PROJ 9.5.1`) |
| `sample_features_wgs84.geojson` | GeoJSON RFC 7946 (2D) | `EPSG:4326` (`[lon, lat]`) | Điểm A, Điểm B, Tuyến mẫu A–B (`5322.568 m`) và Đa giác mẫu `0.01° × 0.01°` (`1 151 091.712 m²`, vòng ngoài CCW) |
| `sample_features_wgs84.kml` | KML 2.2 an toàn (`clampToGround`) | `EPSG:4326` | Điểm A, Điểm B, Tuyến mẫu A–B và Đa giác mẫu `0.01° × 0.01°` (không có link ngoài, không có HTML) |
