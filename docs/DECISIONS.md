# Architectural Decision Records (ADRs) — TLU Geodesy Lab

## ADR-001: Pivot from Android-Native-First to PC/Web-First (Android-Ready)

- **Date:** 2026-12-10
- **Status:** Accepted (supersedes archived Android-native Prompt 00)
- **Context:** The original motivation is an independent educational geodesy toolkit for a student who cannot use the iOS-only app iGeoTrans X Lite. Starting directly with Android-native Kotlin/Gradle/SDK adds heavy setup overhead before validating core geodesy logic on a Windows 11 laptop.
- **Decision:** Build Phase 00–05 as a lightweight TypeScript + React + Vite browser application running on Windows 11 PCs, keeping mathematical logic in pure TypeScript (`src/domain/`, `src/core/`) so Phase 06 can package the existing `dist/` bundle for Android via Capacitor (`vn.khanhtrang.tlugeodesylab`) without rewriting the geodesy engine.
- **Alternatives Considered:** Android-native Kotlin + Jetpack Compose (archived in `SRS/archives/`); Electron/Tauri desktop wrapper (unnecessary installer overhead for Phase 00).
- **Consequences:** Immediate browser usability, fast Vitest verification, zero mobile SDK setup in Phase 00; Android-specific permissions and native hardware accuracy will be tested separately at Phase 06.

## ADR-002: Lightweight Custom Hash Router Instead of External Router Library

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** Phase 00 requires 9 simple destinations (Home + 8 functional modules) with browser Back/Forward support, reliable route refresh, static hosting compatibility, and minimal dependencies.
- **Decision:** Implement a strongly typed hash route registry (`src/app/routes.ts`) and lightweight React hook (`src/app/useHashRoute.ts`) using `window.location.hash` and Vite `base: './'`.
- **Alternatives Considered:** `react-router-dom` (extra dependency weight unnecessary for flat educational routes in Phase 00).
- **Consequences:** Zero additional runtime dependency, trivial unit testability in Node, full compatibility with `vite preview`, static file hosts, and future Capacitor WebView loading.

## ADR-003: Pinned Compatible Toolchain Versions (TypeScript 6.0.3 with ESLint 10 & Vite 8)

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** The local environment runs Node.js `v24.12.0` and npm `11.6.2`. While TypeScript `7.0.2` is available on npm, `typescript-eslint@8.75.0` declares peer dependency `typescript >=4.8.4 <6.1.0`.
- **Decision:** Pin exact mutually compatible stable versions in `package.json`: `react@19.3.1`, `react-dom@19.3.1`, `vite@8.4.2`, `@vitejs/plugin-react@6.3.1`, `typescript@6.0.3`, `vitest@5.1.2`, `eslint@10.16.0`, `typescript-eslint@8.75.0`, with committed `package-lock.json`.
- **Alternatives Considered:** Installing TypeScript `7.0.2` with `--legacy-peer-deps` (rejected to preserve clean, reproducible `npm ci` and verified lint compatibility).
- **Consequences:** Zero peer-dependency warnings, clean `npm ci`, and deterministic builds.

## ADR-004: Local System Fonts and Semantic CSS Without UI Frameworks or CDNs

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** Phase 00 requires fast desktop-first rendering, full Vietnamese Unicode support, Light/Dark/System themes, responsive usability down to 360 px, and zero external runtime requests.
- **Decision:** Use local CSS custom properties (`src/styles/tokens.css`, `src/styles/app.css`), local system font stacks (`Segoe UI`, `system-ui`, etc.), and original inline geometric SVG motifs (`BrandMark`, `FeatureIcon`).
- **Alternatives Considered:** Tailwind CSS, MUI, Ant Design, Google Fonts CDN (rejected to avoid heavy dependencies and external runtime requests in Phase 00).
- **Consequences:** Minimal bundle size, full offline visual consistency, and complete control over accessibility contrast and focus states.

## ADR-005: Explicit Non-Fabrication & No Hardcoded Unverified National Parameters

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** Scientific correctness is a core goal of TLU Geodesy Lab. Exposing mock readings, defaulting missing altitude to `0`, or hardcoding unverified VN-2000 7-parameter constants creates silent educational misconceptions.
- **Decision:** Represent missing altitude/accuracy strictly as `null`; label browser geolocation as `device_browser_geolocation`; enforce `provenance.verified` checks on `Helmert7Parameters`; and return explicit typed `not_implemented` results from Phase 00 stubs.
- **Consequences:** Clear boundary between foundation contracts and future verified calculations.

## ADR-006: Dedicated Repository Directory `tlu-geodesy-lab/` Preserving Workspace `SRS/`

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** The parent workspace `T:\ThuyVan\Code\Geodesy` contains user prompt/archive documents in `SRS/` and had no existing Git repository.
- **Decision:** Scaffold the web project and initialize Git inside `T:\ThuyVan\Code\Geodesy\tlu-geodesy-lab/`, leaving `SRS/` untouched and uncommitted inside the application repo.
- **Consequences:** Clean repository root matching the specified folder/package name `tlu-geodesy-lab` with zero risk of staging unrelated user documents.

## ADR-007: Zero-Dependency DMS Core, Browser Geolocation Provider, and Stale-Callback Guard (Phase 01)

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** Phase 01 upgrades **Định vị (GPS/GNSS)** to call `navigator.geolocation.getCurrentPosition()` on deliberate user click and convert WGS84 decimal degrees to DMS, while keeping `src/core/` and `src/domain/` pure TypeScript and future-portable to Android/Capacitor.
- **Decision:**
  - Implement DD ↔ DMS conversion (`src/core/geodesy/dms.ts`) and strict manual decimal input parsing (`src/core/validation/decimalInput.ts`) in pure TypeScript with zero new npm dependencies, rounding total scaled arcseconds before decomposition so `60″` / `60′` can never appear.
  - Accept unambiguous decimal comma (e.g., `21,0285`) in manual input while rejecting thousand separators (`1,234.56`), blanks, trailing punctuation, and partial parses.
  - Implement `BrowserPositioningProvider` (`src/platform/web/browserPositioningProvider.ts`) behind `PositioningProvider`, with an injectable browser environment interface used strictly in tests, defensive payload validation, and explicit `null` vs `0` altitude handling.
  - Extract `PositioningRequestController` (`src/features/positioning/positioningController.ts`) to prevent duplicate concurrent requests, ignore late callbacks on cancel/unmount, and explicitly mark prior measurements stale if remeasurement fails.
- **Consequences:** No added dependencies; high unit-test coverage without heavy DOM testing libraries; clean drop-in seam for a Phase 06 native Android positioning adapter if required.

## ADR-008: Isolated Proj4js 2.23.0 Adapter, Explicit EPSG:6960 Provenance, and Deferred Custom Central Meridian (Phase 02)

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** Phase 02 requires validated transformations across 8 WGS 84 / VN-2000 / UTM presets, read-only projection and Helmert inspectors, and an educational ECEF 7-parameter kernel, without backend or Python runtime dependencies.
- **Decision:**
  - Install pinned `proj4@2.23.0` (which ships built-in TypeScript declarations, requiring no separate `@types/proj4`), and isolate all `proj4` imports strictly inside `src/core/geodesy/proj4Adapter.ts` behind `ProjEngineAdapter`, enforced by `tests/architecture.test.ts`.
  - Verified directly in `node_modules/proj4/lib/datumUtils.js` that Proj4js `+towgs84` uses Position Vector convention; normalize raw `EPSG:6960` Coordinate Frame rotations by negating only `Rx, Ry, Rz` while keeping `Tx, Ty, Tz, s` unchanged, and omit `+towgs84` for same-datum projection changes so Helmert is never double-applied.
  - Keep `CRS_REGISTRY` and `OPERATION_REGISTRY` strictly separate so EPSG operation codes (`EPSG:6960`) are never accepted as CRS codes.
  - Defer arbitrary custom VN-2000 TM-3 central meridians (`CUSTOM`) in `ProjectionScreen` because local PROJ/pyproj is unavailable on the development machine to generate independent reference fixtures beyond `105°` (`EPSG:5897`) and `105.5°` (`EPSG:9209`).
- **Consequences:** All 10 independent PROJ 9.5.1 fixtures match within `4.48 × 10⁻⁹ m` (projected) and `7.82 × 10⁻⁹°` (inverse); zero unverified outputs exposed; clean architecture preserved for future Android packaging.

## ADR-009: Isolated `geographiclib-geodesic@2.2.0` Adapter & Strict Surveying Calculator Guardrails (Phase 03)

- **Date:** 2026-12-10
- **Status:** Accepted
- **Context:** Phase 03 activates **6. Tính toán trắc địa** with five educational calculators requiring robust ellipsoidal geodesics (including dateline crossing and near-antipodal stability), QCVN 75:2023/BTNMT 1:1,000,000 map-sheet identification, planar/geodesic polygon checks, and strict vertical-reference safety.
- **Decision:**
  - Install pinned `geographiclib-geodesic@2.2.0` (MIT license, bundled `.d.ts`) as the sole new runtime dependency and isolate it strictly inside `src/core/geodesy/geodesicAdapter.ts` (enforced by `tests/architecture.test.ts`), rejecting Haversine approximations and heavy GIS suites (`Turf.js`).
  - Limit 1:1,000,000 map-sheet classification explicitly to QCVN 75 Appendix F's regional extent (`4° N <= φ < 24° N`, `96° E <= λ < 120° E`, bands `B–F`, columns `47–50`) with a documented lower-inclusive/upper-exclusive software policy, no pre-rounding, and mandatory Phase 02 `EPSG:6960` conversion for WGS 84 inputs.
  - Stabilize planar Shoelace area via origin shifting and Kahan compensated summation, reject self-intersecting/collinear/duplicate rings, cap local WGS 84 geodesic polygons to `|φ| <= 60°` and `2° × 2°` span without antimeridian crossing, and require explicit shared-vertical-reference confirmation for elevation differences.
- **Consequences:** All 6 PROJ 9.5.1 geodesic fixtures match to machine precision (`0` to `9.1 × 10⁻¹³ m` / `5.7 × 10⁻¹⁴°`); zero unvalidated edge cases silently produce misleading survey results.


## ADR-010: Isolated OpenLayers (`ol`), Native IndexedDB, and Zero-Dependency Safe Local Exchange Adapters (Phase 04)

- **Status:** Accepted (`v0.0.5`)
- **Context:** Phase 04 activates **5. Bản đồ** and **7. Quản lý điểm đo** while preserving pure TypeScript mathematical isolation, zero default external network traffic, browser persistence across reloads, and strict safety against untrusted CSV/GeoJSON/KML inputs.
- **Decision:**
  1. Install only `ol@10.11.0` (BSD-2-Clause), isolate it strictly inside `src/platform/map/openLayersMapAdapter.ts`, and lazy-load `MapScreen` via `React.lazy`. Default to local vector canvas (`osmBasemap = false`, `source = null`) with explicit user privacy consent before mounting official OSM raster tiles.
  2. Perform explicit `EPSG:4326 ↔ EPSG:3857` display boundary conversion via analytical `src/core/gis/webMercator.ts` (`R = 6378137 m`, `±85.05112878°`), never calculating distances/areas in `EPSG:3857` and never invoking hidden OpenLayers/Proj4js datum transforms.
  3. Implement native IndexedDB persistence (`IndexedDbSurveyStorage`) behind `SurveyStoragePort` with deterministic non-destructive schema migration (`v1`), atomic batch transactions resolving strictly on `tx.oncomplete`, and transparent `MemorySurveyStorage` fallback.
  4. Implement zero-dependency pure TypeScript RFC 4180 CSV (with spreadsheet formula-injection protection on text cells only), RFC 7946 GeoJSON (prototype-pollution safe, CCW polygon export), and a strict allowlisted KML 2.2 subset (never feeding untrusted XML into OpenLayers' KML loader, blocking `DOCTYPE`/`ENTITY`/`NetworkLink`/HTML/KMZ/remote resources).
- **Consequences:** Bundle stays lightweight with OpenLayers code-split to the Map chunk; non-map routes incur zero GIS overhead; all exchange parsers run identically in Node Vitest suites and the browser with zero external network calls.

---

## ADR-011 — Phase 04A Audit Remediation, Preview Cache Policy & Honest Release Gate (`2026-12-11`)

- **Context:** Phase 04A comprehensive audit (`PROMPT_04A`) identified 7 safely actionable defects (`GAP-001`..`GAP-007`: preview cache headers behind observed `v0.0.5`/`v0.0.4` tab mismatch, narrow desktop `#/map` canvas, missing deliberate Edit flow for saved geometries/points on Map and Points, misleading `8 / 8` dashboard label and stale Phase 00/01 copy, Helmert sample direction mismatch, independent parser inspection + missing form `name` attributes, and OpenLayers initial `0×0` mount warning) alongside 4 external/owner blockers (`GAP-008` real Windows 11 PC geolocation, `GAP-009` external multi-point `pyproj`/`cct` 3D ECEF, `GAP-010` optional QGIS/OSM, `GAP-011` official dept wording/release approval).
- **Decision:**
  1. Add `preview.headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }` to `vite.config.ts` and enforce zero stale version literals in `src/` via `tests/architecture.test.ts`.
  2. Apply bounded full-width CSS (`.main-content--wide`), slimmer side panels (`272px / 1fr / 296px`), and an accessible Fullscreen API + CSS overlay expand toggle (`.map-stage--expanded`) exclusively on `#/map` without changing any scientific algorithms or adding UI frameworks.
  3. Add pure `updateSurveyGeometryRecord` + `parseWgs84VertexLines` in `src/core/gis/geometryMeasurement.ts` and expose deliberate Edit/Cancel/Save workflows for saved geometries (both `PointsScreen` and `MapScreen`) and saved points (`MapScreen`), preserving existing geometries untouched on cancellation or invalid/bow-tie edits.
  4. Defer initial OpenLayers `map.setTarget()` to `requestAnimationFrame` gated on non-zero viewport dimensions in `openLayersMapAdapter.ts` (cancelled on `dispose()`).
  5. Enforce `PROMPT_04A` §11 Release Gate strictly: **retain version `0.0.5`** and record verdict **`PARTIAL / NOT READY`** rather than prematurely bumping to `v0.1.0 — Academic Preview` while `GAP-008` (physical PC geolocation) and `GAP-009` (multi-point external PROJ 3D ECEF) remain open.
- **Consequences:** All safely actionable audit defects are closed cleanly with zero new dependencies and 95 passing automated tests, while release governance remains 100% honest and transparent.

---

## ADR-012 — Multi-Platform Build & Distribution Isolation (`DISTRIBUTION 00`, `2026-12-11`)

- **Context:** TLU Geodesy Lab must support independent distribution channels (local PC web, GitHub Pages under `/geodesy/`, future Capacitor Android APK/AAB, and future Capacitor iOS/TestFlight) from one shared TypeScript core and UI without letting one channel overwrite, corrupt, or block another channel's build or live release.
- **Decision:**
  1. Introduce a pure authoritative target registry (`src/app/buildTarget.ts`) defining `local-web` (`dist/local/`, base `/`, port `4173`), `github-pages` (`dist/web/`, base `/geodesy/`, port `4174`), `android-web` (`dist/android-web/`, base `./`, port `4175`), and deferred contract `ios-web` (`dist/ios-web/`, base `./`, port `4176`). Reject invalid targets and deferred build targets explicitly with zero silent fallbacks.
  2. Select build targets cross-platform via Vite `--mode <target>` (Windows-native npm scripts: `build:local`, `build:web`, `build:android:web`, plus matching `preview:*` scripts; `build`/`preview` preserved as `local-web` aliases; `build:android` and `build:ios` reserved without fake exit-0 stubs).
  3. Restrict `emptyOutDir: true` strictly to the validated `dist/<target>/` subdirectory, emit target-specific `<outDir>/build-info.json` with a non-self-referential `fileSha256` manifest, and inject concise truthful `BUILD_METADATA` into `AboutScreen.tsx` without absolute paths or secrets.
  4. Separate CI/CD responsibilities: add least-privilege `ci-core.yml` (shared regression only) and `build-web.yml` (manual artifact-only build from explicit ref), while updating `deploy-pages.yml` compatibly to build `npm run build:web` and upload `./dist/web`.
  5. Maintain an independent savepoint track (`SP-DIST-0001...`) and retain application SemVer `0.0.5` without waiving inherited scientific `PARTIAL` gates.
- **Consequences:** All three web channels build and preview simultaneously in full isolation (verified by SHA-256 sibling snapshots and 3-port live Chrome smoke testing with `0` console errors/warnings/404s), zero new npm dependencies are added, and core mathematical code stays 100% unchanged.
