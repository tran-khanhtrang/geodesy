# Changelog

All notable changes to **TLU Geodesy Lab** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.5] — 2026-12-10 (Phase 04 — Web GIS & Survey Points)

### Bugfix — GIS Selection State & Measurement Panel (2026-12-11, `SP-FIX-GIS-0001-POLYGON-SELECTION`)

- **Fixed Polygon / Single-Click Draw-End Selection Override (`openLayersMapAdapter.ts`, `drawClickGuard.ts`):** Added `stopClick: true` to OpenLayers `Draw` interactions and a deterministic `DrawTrailingClickGuard` (armed on `drawend`/`drawabort`, disarmed immediately on the next fresh `pan_select` `pointerdown`) so delayed ~250 ms OpenLayers `singleclick` events from closing a Polygon at Vertex 1 (or single-clicking a LineString's final vertex) can no longer overwrite the newly drawn geometry with background `Mảnh F-48` or underlying features.
- **Unified Selection Model (`mapSelectionState.ts`, `MapScreen.tsx`):** Removed competing `selectedSheetCode` state in favor of deriving both `selectedSheetCode` and `selectedFeatureKey` from the single `InspectorSelection` discriminated union; prevented empty background clicks from selecting VN-2000 map sheets when the map sheet layer is disabled (`TC-02`).
- **Measurement Panel Completeness (`MapScreen.tsx`):** Added explicit geometry validation status (`Trạng thái hình học: Hợp lệ (đa giác đơn, không tự cắt)` / `Hợp lệ (đường đo ≥ 2 đỉnh phân biệt)`), explicit open-ring vertex count note (`không tính đỉnh khép vòng lặp`), and full `Sửa hình học` / `Thu phóng` / `Hủy / Xóa tạm` / `Lưu đường/đa giác` controls for temporary drawn geometries.
- **Regression Verification:** Added `tests/mapSelection.test.ts` (**17 files / 104 tests PASS**) and verified `TC-01` through `TC-12` in live Chrome (`0` console errors; desktop `1366×768` + emulated mobile `360×740`) plus all 3 isolated distribution builds (`local-web`, `github-pages`, `android-web`). Scientific algorithms unchanged; `v0.0.5` retained.

### Distribution Foundation (`DISTRIBUTION 00` — 2026-12-11, Branch `feature/distribution-foundation`, `v0.0.5` Retained)

- **Isolated Multi-Target Build Configuration:** Added pure target contract registry (`src/app/buildTarget.ts`) and compile-time build identity (`src/app/buildMetadata.ts`), refactoring `vite.config.ts` to build strictly isolated directories (`dist/local/` base `/`, `dist/web/` base `/geodesy/`, `dist/android-web/` base `./`; deferred `ios-web` contract rejected cleanly on build) with explicit invalid-target rejection, target-scoped `emptyOutDir`, and non-self-referential `<outDir>/build-info.json` SHA-256 manifests.
- **Windows-Compatible Channel Scripts:** Added `build:local`, `preview:local` (`4173`), `build:web`, `preview:web` (`4174/geodesy/`), `build:android:web`, `preview:android:web` (`4175`), preserving `build`/`preview` compatibility aliases and reserving `build:android` / `build:ios` for future native tracks.
- **Truthful Build Identity & Dedication Wording Update:** Added concise **Thông tin bản dựng & Kênh phân phối** panel to `AboutScreen.tsx` (zero secrets or local paths) and updated the Vietnamese academic thank-you wording per owner request (`“Chân thành cảm ơn cô Bùi Thị Kiên Trinh và Bộ môn Trắc địa – Bản đồ...”`) across UI, tests, `README.md`, and `docs/CHAPTER_04_EVIDENCE.md`.
- **Separated CI/CD Workflows:** Added least-privilege `.github/workflows/ci-core.yml` (shared regression only) and `.github/workflows/build-web.yml` (manual artifact-only web build from explicit ref); updated `.github/workflows/deploy-pages.yml` compatibly to build `npm run build:web` and upload `./dist/web`.
- **Tests & Documentation:** Added `tests/distributionTargets.test.ts` (**16 files / 99 tests PASS**), proved SHA-256 sibling isolation + 3-port live Chrome smoke verification (`0` console errors, `0` warnings, `0` 404s, `0` external requests), and added `docs/distribution/` (`ARCHITECTURE.md`, `BUILD_GUIDE.md`, `RELEASE_REGISTRY.md`, `VALIDATION_REPORT.md`) + `ADR-012`.

### Audit & Gap Closure (2026-12-11 — Phase 04A, `v0.0.5` Retained Pending Release Gate)

- **Preview Cache Hardening (`GAP-001`):** Added `preview.headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }` in `vite.config.ts` to prevent stale `v0.0.4`/`v0.0.5` bundle mixing across open browser tabs on `localhost:4173`, plus static regression assertions in `tests/architecture.test.ts`.
- **Wide Desktop GIS Layout & Expand Toggle (`GAP-002`):** Applied `.main-content--wide` (`max-width: none`) exclusively on `#/map` (`src/app/App.tsx`), slimmed side panels (`272px / 1fr / 296px`) with responsive desktop viewport height (`clamp(540px, 68vh, 760px)`), and added an accessible **Mở rộng bản đồ / Thu gọn bản đồ** toggle (Fullscreen API + CSS `.map-stage--expanded` fallback + `Escape` exit + `updateSize()`) in `MapScreen.tsx`.
- **Deliberate Edit Flow for Saved Geometries & Saved Map Points (`GAP-003`):** Implemented pure `updateSurveyGeometryRecord`, `formatWgs84VertexLines`, and `parseWgs84VertexLines` in `src/core/gis/geometryMeasurement.ts`, wired inline **Sửa** / **Sửa hình học** / **Sửa điểm** forms in `PointsScreen.tsx` and `MapScreen.tsx` with metric recomputation, provenance invalidation on vertex edits, and intact preservation on Cancel or bow-tie/degenerate/`EPSG:3857` rejection.
- **Honest Dashboard Labels & Copy Cleanup (`GAP-004`, `GAP-005`):** Replaced `8 / 8` with `8 phân hệ chức năng` in `HomeScreen.tsx`, separated `Phase 02 — Học thuật (1 mốc ECEF)` and `Phase 04 — Web GIS cục bộ (Chờ nghiệm thu PC)` status badges, cleaned stale Phase 00/01 copy (`vi.ts`, `PositioningScreen.tsx`), and aligned `HelmertScreen.tsx` sample insertion to match the active direction (`forward` VN-2000 vs `inverse` WGS 84).
- **Accessibility, Runtime Hygiene & Regression Tests (`GAP-006`, `GAP-007`):** Added missing `name` attributes across all 33 remaining Phase 02–03 form controls; deferred initial OpenLayers `map.setTarget()` via `requestAnimationFrame` gated on non-zero dimensions in `openLayersMapAdapter.ts`; expanded Vitest regression suite to **15 files / 95 tests PASS**; verified CSV/GeoJSON/KML independently via Python 3.11 stdlib (`csv`, `json`, `xml.etree.ElementTree`); added `docs/AUDIT_REQUIREMENTS_MATRIX.md`, `docs/AUDIT_GAP_REGISTER.md`, and `docs/AUDIT_REPORT_PHASE_04A.md` (ADR-011).
- **Release Gate Honesty:** Retained version **`0.0.5`** (`PARTIAL / NOT READY` for `v0.1.0 — Academic Preview`) pending owner physical Windows 11 PC geolocation (`REAL PC GEOLOCATION`), post-fix Chrome visual confirmation, and external multi-point `pyproj`/`cct` 3D ECEF checks.

### Added

- Installed pinned `ol@10.11.0` (OpenLayers, BSD-2-Clause license), strictly isolated inside `src/platform/map/openLayersMapAdapter.ts` and lazy-loaded via `React.lazy` on `#/map`.
- Extended versioned domain models (`SURVEY_DATA_SCHEMA_VERSION = 1`) in `src/domain/models/surveyPoint.ts`, `surveyGeometry.ts`, `mapHandoff.ts`, and `src/domain/ports/storage.ts`, preserving Phase 00 `SurveyPoint` validation compatibility while separating point records (`SurveyPointRecord`) from line/polygon records (`SurveyGeometryRecord`).
- Implemented pure GIS core (`src/core/gis/` — zero React/DOM/OpenLayers):
  - `webMercator.ts`: analytical spherical Web Mercator (`R = 6378137 m`, `±85.05112878°` display bounds) and geodesic uncertainty ring builder using Phase 03 `solveWgs84GeodesicDirect`.
  - `pointFactory.ts`: authoritative point creation/editing via Phase 02 `transformCoordinates`, preserving original CRS/coordinates and explicitly invalidating stale accuracy/provenance when coordinates are manually edited.
  - `mapSheetOverlay.ts`: 20 VN-2000 1:1,000,000 sheet frames (`B–F × 47–50`) with `0.25°` edge densification transformed explicitly through `EPSG:6960`, plus WGS 84 map-click classification via inverse `EPSG:6960` + Phase 03 `identifyMapSheet1M`.
  - `geometryMeasurement.ts`: WGS 84 geodesic (default) and optional same-CRS Phase 02 projected planar measurements (rejecting `EPSG:3857` and bow-tie self-intersections), plus display-only geodesic path densification.
  - `demoFixtures.ts`: reproducible Section 8 synthetic educational dataset (Points A & B, Line A–B, 0.01°×0.01° Polygon, full-precision PROJ 9.5.1 `EPSG:5897` point, and `EPSG:4756` F-48 sample).
- Implemented native IndexedDB storage adapter (`src/platform/storage/indexedDbStore.ts`) with deterministic non-destructive schema migration, atomic batch transactions, corrupted-record filtering, and transparent `MemorySurveyStorage` fallback, wired via shared hook `src/app/useSurveyStore.ts`.
- Implemented zero-dependency local data exchange adapters (`src/data/exchange/`): RFC 4180 CSV (spreadsheet formula-injection protection on text cells without corrupting negative numbers, downloadable WGS 84 & VN-2000 templates), RFC 7946 GeoJSON (CCW exterior ring winding, prototype-pollution guards, legacy CRS / holes / Multi* rejection), and strict allowlisted KML 2.2 (blocking XXE/DOCTYPE/NetworkLink/HTML/KMZ/remote icons, 2D `clampToGround` export).
- Activated **5. Bản đồ** (`#/map`, local-only default canvas with 0 external requests, opt-in OpenStreetMap with privacy disclosure & copyright attribution, 7 toggleable layers, exclusive Pan/Select/Point/Line/Polygon drawing with `Esc` cancel & undo, synthetic demo preview) and **7. Quản lý điểm đo** (`#/points`, search/filter/sort, CRUD, locate on map, separate point & geometry tabs, local import preview & export).
- Added explicit in-memory **Đưa lên bản đồ** handoffs from Phase 01 (`PositioningScreen`), Phase 02 (`CoordinateScreen`), and Phase 03 (`MapSheetTab`, `DirectPointTab`).
- Added safe synthetic sample files in `samples/`, Vietnamese `docs/USER_GUIDE.md`, and unit tests (`tests/gisCore.test.ts`, `tests/exchangeAdapters.test.ts`, `tests/storageAdapter.test.ts`, updated `tests/architecture.test.ts`).

## [0.0.4] — 2026-12-10 (Phase 03 — Surveying Calculator)

### Added

- Installed pinned `geographiclib-geodesic@2.2.0` (MIT license, bundled TypeScript declarations) isolated strictly inside `src/core/geodesy/geodesicAdapter.ts`.
- Implemented five pure surveying calculator core modules:
  - `src/core/geodesy/mapSheets.ts`: 1:1,000,000 map sheet identification (`B–F`, `47–50` per QCVN 75:2023/BTNMT Appendix F; VN-2000 direct + explicit WGS 84→VN-2000 conversion via Phase 02 `EPSG:6960`, exact boundary adjoining sheets, `0.0001°` near-boundary warning, reverse code lookup).
  - `src/core/geodesy/geodesicAdapter.ts`: WGS 84 ellipsoidal inverse, direct (20 000 km educational cap, `[-180, 180)` longitude normalization), and polygon geodesic solver with coincident/antipodal/pole safeguards.
  - `src/core/geodesy/planarSurvey.ts`: Projected CRS / local Cartesian distance, grid azimuth (`formatAzimuthDms` without N/S/E/W suffixes), direct point calculation, and cross-CRS/geographic rejection.
  - `src/core/geodesy/polygonSurvey.ts`: Planar simple polygon (shifted origin + Kahan summation, self-intersection & collinear overlap rejection, closing-vertex normalization) and local WGS 84 geodesic polygon (`|φ| ≤ 60°`, `≤ 2°` span, no antimeridian crossing).
  - `src/core/geodesy/elevationDifference.ts`: `ΔH = H_B − H_A` requiring explicit shared vertical reference selection and confirmation.
- Activated **6. Tính toán trắc địa** (`CalculatorScreen.tsx` + 5 dedicated tab components) with accessible SVG schematics (1:1,000,000 regional grid `B–F × 47–50` and equal-unit planar polygon schematic), strict Phase 01/02 decimal validation, stale-result invalidation, optional Phase 01 in-memory handoff, and deliberate clipboard copy.
- Added `tests/mapSheets.test.ts` and `tests/surveyingCalculators.test.ts` covering all 10 map-sheet fixtures, 6 independent `pyproj 3.7.2 / PROJ 9.5.1` geodesic fixtures (`0.000e+0 m` max inverse distance error, `0.000e+0 m²` geodesic polygon area error), 12 analytical planar/elevation fixtures, and negative controls.
- Created `docs/CHAPTER_04_EVIDENCE.md` and updated `docs/GEODESY_NOTES.md`, `docs/VALIDATION_PLAN.md`, `docs/VALIDATION_REPORT.md`, `docs/REQUIREMENTS.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md` (ADR-009), and `README.md`.

## [0.0.3] — 2026-12-10 (Phase 02 — Coordinate Transformation Engine)

### Added (Change Request — About Page & Academic Dedication)

- Added dedicated About & Academic Dedication page (`#/about`, `src/features/about/AboutScreen.tsx`), accessible from both **Cài đặt** (`#/settings`) and the persistent application footer.
- Loaded application version dynamically from `package.json` via `src/app/version.ts` (single source of truth for topbar, sidebar, footer, Settings, and About page) without adding dependencies or modifying any scientific algorithms.
- Added the Vietnamese academic dedication to PGS.TS. Bùi Thị Kiên Trinh and Bộ môn Trắc địa – Bản đồ (Trường Đại học Thủy lợi), full project metadata (initiation date `10/12/2026`, `PC-first / Web-first / Mobile-ready`, MIT, non-commercial educational purpose), and explicit non-endorsement / no-official-logo disclaimer in both the About page and `README.md`.
- Added regression unit tests covering `#/about` routing, dynamic version synchronization with `package.json`, and dedication/disclaimer strings.

### Added (Phase 02 — Coordinate Engine)

- Installed pinned `proj4@2.23.0` (with bundled TypeScript definitions) isolated strictly behind `ProjEngineAdapter` in `src/core/geodesy/proj4Adapter.ts`.
- Implemented immutable typed CRS registry (`src/core/geodesy/crsRegistry.ts`) for 8 presets (`EPSG:4326`, `EPSG:4756`, `EPSG:5897`, `EPSG:9209`, `EPSG:3405`, `EPSG:3406`, `EPSG:32648`, `EPSG:32649`) and separate datum operation registry (`src/core/geodesy/operationRegistry.ts`) for `EPSG:6960 — VN-2000 to WGS 84 (2)` (Coordinate Frame, EPSG:9607) with explicit provenance and separate legal note for Decision `05/2007/QĐ-BTNMT`.
- Implemented pure axis adapter (`src/core/geodesy/axisAdapter.ts`), Helmert normalization & educational 3D ECEF small-angle calculator with exact 3×3 matrix inversion (`src/core/geodesy/helmertKernel.ts`), and validated transformation orchestrator (`src/core/geodesy/transformService.ts`) handling same-CRS identity, same-datum non-Helmert projections, cross-datum `EPSG:6960` transforms, applicability/nominal-zone warnings, extrapolation confirmation guard, and calculation traces.
- Upgraded **Chuyển đổi tọa độ** (`CoordinateScreen.tsx`) with dynamic geographic/projected inputs (Vietnamese X=Northing / Y=Easting labels), forward/inverse raw-precision swap, stale-result invalidation, `EPSG:5897` vs `EPSG:3405` comparison, copy action, and optional explicit in-memory handoff from Phase 01 Positioning (metadata only; never passing altitude into 2D conversions).
- Upgraded **Tham số phép chiếu** (`ProjectionScreen.tsx`) with read-only preset inspector, 3° TM vs 6° UTM comparison table, Vietnamese educational notes, and explicitly deferred `CUSTOM` central meridian notice.
- Upgraded **Chuyển đổi 7 tham số** (`HelmertScreen.tsx`) with side-by-side raw `EPSG:6960` vs normalized Proj4js `+towgs84` inspector and educational ECEF `(X, Y, Z)` calculator.
- Added `tests/coordinateEngine.test.ts` and `tests/helmertKernel.test.ts` validating all 10 independent `pyproj 3.7.2 / PROJ 9.5.1` fixtures (max projected residual `4.479e-9 m`, max inverse residual `7.818e-9°`), negative-control unnormalized rotation sign test (`0.7543 m` error caught), and ECEF matrix algebra.

### Verification & Open Items

- Added independently verified `pyproj 3.7.2 / PROJ 9.5.1` 3D ECEF `EPSG:6960` (`VN-2000 → WGS 84`) benchmark to `tests/helmertKernel.test.ts`, created `docs/VALIDATION_REPORT.md`, and updated `docs/VALIDATION_PLAN.md` (exact match to 4 decimals: `X = -1627103.6140 m`, `Y = 5729369.8943 m`, `Z = 2274340.5954 m`; no transformation algorithms modified).
- Phase 02 automated unit tests (10 files / 59 tests), typecheck, lint, production build, and live Chrome verification PASS.
- Scientific limitations & open items preserved explicitly: (1) this single 3D ECEF benchmark does not establish comprehensive 3D validation or official surveying accuracy; (2) custom VN-2000 TM-3 central meridian (`CUSTOM`) remains disabled pending independent PROJ reference fixtures; (3) inherited Phase 01 owner physical Windows 11 PC geolocation check remains open.

## [0.0.2] — 2026-12-10 (Phase 01 — Geographic Coordinates)

### Added

- Implemented pure TypeScript decimal-degrees ↔ DMS conversion and formatting in `src/core/geodesy/dms.ts` (pre-rounding carry-over preventing `60″`/`60′`, deterministic zero/`-0` N/E hemisphere convention, 7-decimal degree display, 3-decimal arcsecond display, Vietnamese direction labels, and validated reverse DMS conversion).
- Added strict manual decimal degree input parser in `src/core/validation/decimalInput.ts` (accepting signed decimals and unambiguous decimal comma; rejecting blanks, thousand separators, malformed text, non-finite values, and out-of-range coordinates).
- Implemented `BrowserPositioningProvider` (`src/platform/web/browserPositioningProvider.ts`) wrapping `navigator.geolocation.getCurrentPosition()` (`enableHighAccuracy: true`, `timeout: 15000`, `maximumAge: 0`) with runtime secure-context/API checks, defensive payload validation, W3C error mapping, and strict `null` vs genuine `0` altitude preservation.
- Added `PositioningRequestController` (`src/features/positioning/positioningController.ts`) for deliberate user-initiated requests, duplicate-request prevention, stale-measurement labeling on failed remeasurement, and late-callback cancellation on unmount/navigation.
- Upgraded **Định vị (GPS/GNSS)** (`src/features/positioning/PositioningScreen.tsx`) with live browser positioning UI, distinct Vietnamese troubleshooting guidance, separated offline **Nhập tọa độ thủ công** mode with fixed educational example (`21.0285°`, `105.8542°`), optional user-triggered clipboard copy, and concise geodetic learning notes.
- Added comprehensive Vitest suites in `tests/dms.test.ts` and `tests/positioning.test.ts` using synthetic fixtures and injected test providers.
- Updated `README.md`, `docs/ROADMAP.md`, `docs/REQUIREMENTS.md`, `docs/GEODESY_NOTES.md`, `docs/VALIDATION_PLAN.md`, and `docs/DECISIONS.md` (ADR-007).

### Verification Note

- Automated unit tests, build, and simulated browser UI checks are verified in Phase 01; physical Windows 11 PC real-location testing requires deliberate permission grant by the project owner (`REAL PC GEOLOCATION = NOT RUN / OWNER VERIFICATION REQUIRED`).

## [0.0.1] — 2026-12-10 (Phase 00 — Foundation Release)

### Added

- Initialized PC-first / Web-first / Android-ready foundation in `tlu-geodesy-lab/` using TypeScript (`6.0.3`, strict mode), React (`19.3.1`), Vite (`8.4.2`), Vitest (`5.1.2`), and ESLint (`10.16.0`).
- Implemented pure TypeScript domain models (`src/domain/models/`) for CRS, ellipsoids, datums, geographic/projected/DMS coordinates, projection parameters, 7-parameter Helmert transformations, position snapshots, and survey points, plus the `PositioningProvider` port (`src/domain/ports/`).
- Implemented pure validation helpers (`src/core/validation/`) and explicit non-fabricating Phase 00 stubs (`src/core/geodesy/`), preserving `null` for unavailable altitude/accuracy and rejecting unverified Helmert parameters.
- Built desktop-first responsive UI with hash routing (`#/` and eight functional destinations), original geometric deep-blue/white/teal visual identity, Vietnamese-first centralized i18n catalog (`src/shared/i18n/vi.ts`), accessible Light/Dark/System theme switching (`localStorage` preference only), and About/Disclaimer screen.
- Added six Vitest foundation suites covering architectural layer boundaries, coordinate/parameter validation, non-fabrication contracts, hash routing, theme resolution, and localization completeness.
- Added project documentation (`README.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS.md`, `docs/GEODESY_NOTES.md`, `docs/ROADMAP.md`, `docs/VALIDATION_PLAN.md`, `docs/DECISIONS.md`, and MIT `LICENSE`).

### Deferred (Out of Scope for Phase 00)

- Live browser geolocation (`navigator.geolocation`), coordinate transformations (Proj4js), surveying calculations, map visualization (OpenLayers), local survey storage (IndexedDB), PWA/Service Worker, and Android packaging (Capacitor).
