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

| Module | Current Implementation (Phase 00–01) | Deferred Scope |
|---|---|---|
| **Home (`#/`)** | Header, identity summary, 8 navigable cards with honest status badges, scientific principles summary | — |
| **1. Định vị (GPS/GNSS)** | **Phase 01 implemented:** Deliberate browser `getCurrentPosition` (`enableHighAccuracy: true`, `timeout: 15000`, `maximumAge: 0`), DD (≤7 decimals) & DMS (3-decimal seconds), reported accuracy/altitude (`null` → "Không có dữ liệu"), local timestamp + timezone, stale-reading guard, Vietnamese troubleshooting, offline manual DD→DMS entry, optional user-clicked copy | Continuous watch tracking (later phase if needed); real Windows 11 physical PC verification by project owner |
| **2. Chuyển đổi tọa độ** | Placeholder screen, `GeographicCoordinate`, `ProjectedCoordinate`, `DmsCoordinate`, `CrsDefinition`, DD↔DMS pure core | Proj4js WGS84/VN-2000/UTM/HN72 conversions (Phase 02) |
| **3. Tham số phép chiếu** | Placeholder screen, `EllipsoidDefinition`, `DatumDefinition`, `ProjectionParameters`, validation | Verified 3°/6° zone & province parameter tables (Phase 02) |
| **4. Chuyển đổi 7 tham số** | Placeholder screen, `Helmert7Parameters`, rotation convention & provenance validation | Numerical Bursa-Wolf / Helmert 3D transformation with verified parameters (Phase 02) |
| **5. Bản đồ** | Placeholder screen (no map library or remote tiles) | OpenLayers canvas, markers/polylines/polygons, GeoJSON/KML, offline assessment (Phase 04) |
| **6. Tính toán trắc địa** | Placeholder screen, `SurveyingCalculator` contract separating geodesic/planar & azimuth/bearing | Numerical calculators & 1:1,000,000 map sheet nomenclature (Phase 03) |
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

## 4. Explicit Non-Goals for Phase 00–01

The following remain excluded through Phase 01:

- Continuous `watchPosition` or background location tracking.
- Persisting or transmitting real user coordinates to storage or external servers.
- Numerical VN-2000 / UTM coordinate transformation, map projection, Helmert 7-parameter, or surveying calculations (Phases 02–03).
- Hardcoding unverified VN-2000 national or provincial transformation parameters.
- Installing Proj4js, OpenLayers, Turf.js, IndexedDB wrappers, PWA/Service Worker tooling, Capacitor, Android SDK, JDK, or Gradle.
- Backend servers, accounts, authentication, cloud storage, analytics, advertising, telemetry, AI services, or paid APIs.
- Copying official university logos, iGeoTrans X Lite UI layouts, or proprietary assets.
