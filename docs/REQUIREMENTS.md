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

| Module | Current Implementation (Phase 00–02) | Deferred Scope |
|---|---|---|
| **Home (`#/`)** | Header, identity summary, 8 navigable cards with honest status badges, scientific principles summary | — |
| **1. Định vị (GPS/GNSS)** | **Phase 01 implemented:** Deliberate browser `getCurrentPosition`, DD/DMS, reported accuracy/altitude (`null` → "Không có dữ liệu"), Vietnamese troubleshooting, offline manual entry, optional in-memory handoff to Coordinate screen | Continuous watch tracking; owner real Windows 11 PC location verification |
| **2. Chuyển đổi tọa độ** | **Phase 02 implemented:** 8 immutable EPSG presets (`4326, 4756, 5897, 9209, 3405, 3406, 32648, 32649`), explicit `EPSG:6960` educational datum operation, Vietnamese X(Northing)/Y(Easting) display, forward/inverse, stale invalidation, applicability/zone warnings, extrapolation guard, calculation trace, `5897` vs `3405` comparison | HN-72, global CRS catalog, vertical datum transforms, batch CSV import/export |
| **3. Tham số phép chiếu** | **Phase 02 implemented:** Read-only preset inspector, 3° TM vs 6° UTM comparison table, Vietnamese educational notes | Custom VN-2000 TM-3 central meridian (`CUSTOM`) deferred until local PROJ reference fixtures exist; verified provincial mapping table |
| **4. Chuyển đổi 7 tham số** | **Phase 02 implemented:** Read-only side-by-side raw `EPSG:6960` (Coordinate Frame) vs normalized Proj4js `+towgs84` (Position Vector) inspector + educational ECEF 3D small-angle calculator with exact 3×3 matrix inversion | Custom national 7-param presets, standalone 3D PROJ CLI verification fixture |
| **5. Bản đồ** | Placeholder screen (no map library or remote tiles) | OpenLayers canvas, markers/polylines/polygons, GeoJSON/KML, offline assessment (Phase 04) |
| **6. Tính toán trắc địa** | **Phase 03 implemented (5 tabs):** (1) 1:1,000,000 map sheet identification (`B–F / 47–50`, QCVN 75:2023 Appendix F + schematic SVG + reverse code lookup), (2) planar & WGS 84 geodesic distance/azimuth, (3) planar simple polygon (origin-shifted Kahan Shoelace + self-intersection rejection + local equal-unit SVG) & local WGS 84 geodesic polygon, (4) shared-reference elevation difference, (5) planar & WGS 84 geodesic direct point calculation | 1:500,000 and smaller scale map sheets; terrain/slope/levelling network adjustments; global/antimeridian geodesic polygons |
| **7. Quản lý điểm đo** | Placeholder screen, `SurveyPoint` model & CRS-consistency validation | Local IndexedDB CRUD, CSV/KML/GeoJSON import/export (Phase 04) |
| **8. Cài đặt** | Working Light/Dark/System theme switcher, i18n readiness info, About & independent disclaimer | English translation toggle, default CRS/projection/unit settings (Later phases) |

## 3. Phase 00 Acceptance Criteria

- Reproducible npm installation with committed `package-lock.json`.
- `npm run typecheck`, `npm run lint`, and `npm test` pass with zero errors.
- `npm run build` produces production static output in `dist/`.
- Local dev (`npm run dev`) and production preview (`npm run preview`) servers start on `localhost`.
- Browser verification confirms rendering, Vietnamese text, all 8 destinations + Back/Home navigation, hash route refresh, Light/Dark theme switching, and responsive layout across desktop (`1366×768`, `1920×1080`) and narrow (`360px`) viewports without horizontal overflow.
- All unimplemented capabilities visibly show **“Chức năng đang được phát triển.”** and never output fake measurements or calculations.
- `src/core/` and `src/domain/` contain zero React, DOM, browser API, or mobile SDK dependencies.

## 4. Explicit Non-Goals for Phase 00–03

The following remain excluded through Phase 03:

- 1:500,000 or smaller scale map sheet subdivisions, official topographic map production, or national sovereignty/coverage claims.
- Terrain distance corrections, geoid height models, levelling loop closures, or cadastral parcel certification.
- Web GIS map tiles (`OpenLayers`), Turf.js, IndexedDB survey point database, CSV/KML/GeoJSON file import/export (Phase 04).
- PWA/Service Worker offline installation (Phase 05), Capacitor/Android/iOS native packaging (Phase 06), backend servers, login, telemetry, or AI integration.
