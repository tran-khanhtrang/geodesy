# Requirements — TLU Geodesy Lab

> **Scope Note:** Proposed functional capabilities reflect the author's independent study plan inspired by the Geodesy course at Thuyloi University. They are **not** an instructor-approved or institutional software specification.

## 1. Phase 00 Objectives

Deliver a clean, runnable, desktop-first Web foundation (`v0.0.1`) that establishes:

- Project identity, Vietnamese-first UI, and independent educational disclaimer.
- Navigation between Home and all eight planned functional destinations with working Back/Home and route refresh behavior.
- Functional Light / Dark / System theme support.
- Pure TypeScript domain models, validation helpers, and explicit non-fabricating contracts in `src/domain/` and `src/core/`.
- Automated type checking, linting, unit tests, static build (`dist/`), and complete technical documentation.

## 2. Functional Modules Overview

| Module | Current Implementation (Phase 00–04) | Deferred Scope |
|---|---|---|
| **Home (`#/`)** | Header, identity summary, 8 navigable cards with honest status badges, scientific principles summary | — |
| **1. Định vị (GPS/GNSS)** | **Phase 01 + 04 handoff:** Deliberate browser `getCurrentPosition`, DD/DMS, reported accuracy/altitude (`null` → "Không có dữ liệu"), Vietnamese troubleshooting, offline manual entry, in-memory handoff to Coordinate & Map | Continuous watch tracking; owner real Windows 11 PC location verification |
| **2. Chuyển đổi tọa độ** | **Phase 02 + 04 handoff:** 8 immutable EPSG presets (`4326, 4756, 5897, 9209, 3405, 3406, 32648, 32649`), explicit `EPSG:6960` educational datum operation, Vietnamese X(Northing)/Y(Easting) display, forward/inverse, stale invalidation, warnings, extrapolation guard, trace, `5897` vs `3405` comparison, **Đưa lên bản đồ** | HN-72, global CRS catalog, vertical datum transforms |
| **3. Tham số phép chiếu** | **Phase 02 implemented:** Read-only preset inspector, 3° TM vs 6° UTM comparison table, Vietnamese educational notes | Custom VN-2000 TM-3 central meridian (`CUSTOM`) deferred until local PROJ reference fixtures exist; verified provincial mapping table |
| **4. Chuyển đổi 7 tham số** | **Phase 02 implemented:** Read-only side-by-side raw `EPSG:6960` (Coordinate Frame) vs normalized Proj4js `+towgs84` (Position Vector) inspector + educational ECEF 3D small-angle calculator with exact 3×3 matrix inversion | Custom national 7-param presets; multi-point 3D ECEF validation suite |
| **5. Bản đồ** | **Phase 04 implemented (lazy-loaded OpenLayers `ol@10.11.0`):** Local-only default canvas (zero external requests), opt-in OpenStreetMap raster tiles with privacy disclosure & copyright attribution, 7 toggleable layers, densified VN-2000 1:1,000,000 sheet overlay (`B–F × 47–50` via `EPSG:6960`), exclusive Pan/Select/Point/Line/Polygon drawing (`Esc` cancel, undo), Phase 03 WGS 84 / projected measurements (never `EPSG:3857`), manual CRS point entry, synthetic demo preview, quick GeoJSON/KML import | Satellite imagery, routing, geocoding, WMS/WFS, DEM, offline tile packs, 3D scenes, topology snapping |
| **6. Tính toán trắc địa** | **Phase 03 + 04 handoff (5 tabs):** 1:1,000,000 map sheets (QCVN 75:2023 Appendix F + schematic SVG + reverse lookup), planar/WGS 84 distance & azimuth, planar/geodesic polygon area & perimeter, shared-reference elevation difference, planar/WGS 84 direct point + **Đưa lên bản đồ** | 1:500,000 and smaller scale map sheets; terrain/slope/levelling network adjustments; global/antimeridian geodesic polygons |
| **7. Quản lý điểm đo** | **Phase 04 implemented:** Native IndexedDB persistence (`tlu_geodesy_lab_survey_db` + memory fallback), versioned `SurveyPointRecord` & separate `SurveyGeometryRecord`, search/filter/sort, CRUD with provenance invalidation on coordinate edits, locate on map, local RFC 4180 CSV (formula-injection protected), RFC 7946 GeoJSON, and restricted KML 2.2 import/export | Multi-project sync, user accounts, cloud storage, server APIs |
| **8. Cài đặt & Giới thiệu** | Light/Dark/System theme switcher, i18n readiness info, dedicated About & Academic Dedication page (`#/about`) with dynamic version | English translation toggle, default CRS/projection/unit settings (Later phases) |

## 3. Phase 00 Acceptance Criteria

- Reproducible npm installation with committed `package-lock.json`.
- `npm run typecheck`, `npm run lint`, and `npm test` pass with zero errors.
- `npm run build` produces production static output in `dist/`.
- Local dev (`npm run dev`) and production preview (`npm run preview`) servers start on `localhost`.
- Browser verification confirms rendering, Vietnamese text, all 8 destinations + Back/Home navigation, hash route refresh, Light/Dark theme switching, and responsive layout across desktop (`1366×768`, `1920×1080`) and narrow (`360px`) viewports without horizontal overflow.
- All unimplemented capabilities visibly show **“Chức năng đang được phát triển.”** and never output fake measurements or calculations.
- `src/core/` and `src/domain/` contain zero React, DOM, browser API, or mobile SDK dependencies.

## 4. Explicit Non-Goals for Phase 00–04

The following remain excluded through Phase 04:

- 1:500,000 or smaller scale map sheet subdivisions, official topographic map production, administrative boundaries/coastlines, or national sovereignty claims.
- Terrain distance corrections, geoid height models, levelling loop closures, or cadastral parcel certification.
- Satellite imagery, geocoding, routing, WMS/WFS, DEM, offline tile databases, Turf.js, or 3D scenes.
- PWA/Service Worker offline installation (Phase 05), Capacitor/Android/iOS native packaging (Phase 06), backend servers, user accounts, cloud sync, telemetry, or AI integration.
