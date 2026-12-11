# Validation Report — TLU Geodesy Lab (`v0.0.5`)

**Date:** 2026-12-10  
**Target Version:** `0.0.5` (`Web GIS & Survey Points` — cumulative Phase 02 + Phase 03 + Phase 04 computational & browser verification)  
**Engines Under Test:** Isolated `proj4@2.23.0` (`proj4Adapter.ts`), pure TypeScript small-angle ECEF Helmert kernel (`helmertKernel.ts`), isolated `geographiclib-geodesic@2.2.0` (`geodesicAdapter.ts`), pure TypeScript QCVN 75 / planar / elevation / GIS core (`src/core/geodesy/`, `src/core/gis/`), pure local exchange adapters (`src/data/exchange/`), native IndexedDB storage (`src/platform/storage/`), and isolated OpenLayers `ol@10.11.0` (`src/platform/map/openLayersMapAdapter.ts`)  
**Independent Reference Engine:** Python `pyproj 3.7.2` / `PROJ 9.5.1` (`Transformer` + `Geod(ellps='WGS84')`) + Analytical Spherical Web Mercator (`R = 6378137 m`)  
**Datum Operation:** `EPSG:6960 — VN-2000 to WGS 84 (2)` (`EPSG:9607` Coordinate Frame rotation; normalized to Position Vector for Proj4js `+towgs84` by negating rotations only)

> **Educational-Use & Scientific Limitation Disclaimer:**  
> This report documents **computational equivalence** against independent `pyproj 3.7.2 / PROJ 9.5.1` reference outputs on synthetic test coordinates. Numerical agreement (sub-millimeter to nanometer level) does **not** certify official cadastral compliance, national surveying benchmark accuracy, or field GNSS accuracy. `EPSG:6960` itself carries an EPSG-stated datum transformation accuracy of `1 m` and academic scope. TLU Geodesy Lab is an independent, non-commercial educational project and is not an official software product of Thuyloi University.

---

## 1. Independent 2D Coordinate Transformation Benchmarks (`pyproj 3.7.2 / PROJ 9.5.1`)

All 10 synthetic fixtures were computed externally via `pyproj 3.7.2 / PROJ 9.5.1` (`always_xy=True`, explicitly selecting `WGS 84 (2)` for VN-2000). Inputs are WGS 84 `(lon, lat)` in degrees (`EPSG:4326`). Outputs are `(lon, lat)` in degrees for `EPSG:4756` and `(E, N)` in meters for projected CRS.

| Target CRS | Input (lon, lat) | Observed Output (Lon/E, Lat/N) | Forward Discrepancy | Independent Inverse Max Discrepancy (deg/axis) | Status |
|---|---|---|---:|---:|---|
| `EPSG:4756` | `105.8542, 21.0285` | `105.852317347°, 21.029485989°` | `2.228e-10°` / `1.078e-10°` | `7.508e-9°` | **PASS** |
| `EPSG:5897` | `105.8542, 21.0285` | `588591.944025 m, 2326345.311693 m` | `5.821e-10 m` | `7.285e-9°` | **PASS** |
| `EPSG:9209` | `105.8542, 21.0285` | `536619.887245 m, 2326149.244605 m` | `4.657e-10 m` | `7.285e-9°` | **PASS** |
| `EPSG:3405` | `105.8542, 21.0285` | `588565.363784 m, 2325647.338302 m` | `2.603e-9 m` | `7.285e-9°` | **PASS** |
| `EPSG:3406` | `108.2, 16.1` | `200278.000182 m, 1782143.647295 m` | `4.479e-9 m` | `2.162e-9°` | **PASS** |
| `EPSG:32648` | `105.8542, 21.0285` | `588761.587340 m, 2325539.252354 m` | `2.260e-9 m` | `1.421e-14°` | **PASS** |
| `EPSG:32649` | `108.2, 16.1` | `200471.474351 m, 1782027.664660 m` | `3.812e-9 m` | `2.842e-14°` | **PASS** |
| `EPSG:5897` | `105, 20` | `499804.132538 m, 2212253.622640 m` | `9.895e-10 m` | `7.471e-9°` | **PASS** |
| `EPSG:3405` | `104, 19` | `394550.485464 m, 2101235.545738 m` | `2.835e-9 m` | `7.818e-9°` | **PASS** |
| `EPSG:9209` | `105.5, 20` | `499804.241717 m, 2212254.211867 m` | `4.693e-10 m` | `6.997e-9°` | **PASS** |

### Summary Residuals by Unit
- **Projected forward (9 fixtures, tolerance `≤ 0.02 m` Euclidean):** Max = **`4.479 × 10⁻⁹ m`**, RMS = **`2.500 × 10⁻⁹ m`** — **PASS**
- **Geographic forward (`EPSG:4326 → EPSG:4756`, tolerance `≤ 2 × 10⁻⁷°` / axis):** `2.228 × 10⁻¹⁰°` lon / `1.078 × 10⁻¹⁰°` lat — **PASS**
- **Independent inverse (10 external PROJ outputs → `EPSG:4326`, tolerance `≤ 2 × 10⁻⁷°` / axis):** Max = **`7.818 × 10⁻⁹°`**, RMS = **`4.963 × 10⁻⁹°`** — **PASS**
- **Round-trip (`EPSG:4326 → target → EPSG:4326`, tolerance `≤ 2 × 10⁻⁷°` / axis):** Max = **`7.818 × 10⁻⁹°`**, RMS = **`4.950 × 10⁻⁹°`** — **PASS**
- **Negative control (unnormalized Coordinate Frame rotation signs in `+towgs84`, `EPSG:5897`):** Discrepancy = **`0.7543 m`** (`> 0.02 m`, error reliably caught) — **PASS**

---

## 2. Independent 3D ECEF Helmert Benchmark (`pyproj 3.7.2 / PROJ 9.5.1`)

### Benchmark Specification
- **Reference engine:** `pyproj 3.7.2` / `PROJ 9.5.1`
- **Operation:** `EPSG:6960 — VN-2000 to WGS 84 (2)`
- **Convention:** Coordinate Frame (`EPSG:9607`)
- **Direction:** `VN-2000 → WGS 84` (forward)
- **Proposed small-angle matching tolerance:** `≤ 0.002 m`
- **Automated regression test:** `tests/helmertKernel.test.ts`

### Input & Comparison Table

| Axis (ECEF) | Input VN-2000 ECEF (m) | Independent PROJ 9.5.1 Output (m) | Application Displayed Output (4 dp, m) | Discrepancy vs 4-dp Reference (m) | Status |
|---|---:|---:|---:|---:|---|
| **X** | `-1626910.9615855746` | `-1627103.6140` | `-1627103.6140` | `0.0000 m` | **PASS** |
| **Y** | `5729407.884609878` | `5729369.8943` | `5729369.8943` | `0.0000 m` | **PASS** |
| **Z** | `2274451.3683186006` | `2274340.5954` | `2274340.5954` | `0.0000 m` | **PASS** |

- Both the raw Coordinate Frame parameterization and normalized Position Vector parameterization produce identical output matching all three displayed coordinates (`-1627103.6140`, `5729369.8943`, `2274340.5954`) with zero discrepancy at 4 decimal places (well within the `0.002 m` tolerance).
- **Explicit Scope Limitation:** This **single** independently verified benchmark confirms point-level agreement of the educational small-angle ECEF Helmert kernel with `PROJ 9.5.1` for `EPSG:6960` in the `VN-2000 → WGS 84` direction. **It does not establish comprehensive 3D CRS validation across elevations, geographic extents, alternative datums, or official surveying accuracy.**

---

## 3. Additional Automated & Browser Checks
- **Automated Vitest suite:** 10 files / 59 tests **PASS** (`tests/helmertKernel.test.ts` includes this independent PROJ 9.5.1 ECEF benchmark alongside identity, pure translation, scale-only, convention equivalence, exact `R⁻¹` round-trip, and `EPSG:4326 ↔ EPSG:4756` pipeline cross-check).
- **Browser UI checks (`http://localhost:4173/`):** Phase 02 screens (`#/coordinate`, `#/projection`, `#/helmert`), Phase 01 manual DMS regression (`#/positioning`), and dedicated About page (`#/about`) verified **PASS** with 0 console errors and 0 external requests.

---

## 4. Remaining Open Items & Scientific Limitations
1. **Inherited Phase 01 Owner Verification (`REAL PC GEOLOCATION`):** Physical Windows 11 PC live geolocation remains `NOT RUN / OWNER VERIFICATION REQUIRED` (carried forward transparently; overall release savepoint is not marked `VALID` solely from deterministic/simulated checks).
2. **Custom VN-2000 TM-3 Central Meridian (`CUSTOM`):** Intentionally kept disabled/deferred in `ProjectionScreen` because independent PROJ reference fixtures for arbitrary central meridians outside `105°` (`EPSG:5897`) and `105.5°` (`EPSG:9209`) have not been established.
3. **2D Height Assumption:** Cross-datum 2D geographic/projected transformations internally assume ellipsoidal height `h = 0 m` and discard intermediate ellipsoidal height; no orthometric/vertical datum conversion is performed.
4. **Single 3D Benchmark Scope:** Multi-point, multi-elevation, and multi-direction independent 3D ECEF benchmarks would be required before claiming comprehensive 3D validation.

---

## 5. Phase 03 Surveying Calculator Validation (`v0.0.4`)

### 5.1 1:1,000,000 Map Sheet Identification (QCVN 75:2023/BTNMT Appendix F — `tests/mapSheets.test.ts`)
- All **10** reference fixtures (7 supported VN-2000 inputs including `19.999999, 107.999999 → E-48` without pre-rounding and `20, 108 → F-49` with adjoining sheets `E-49, F-48, E-48`; 3 excluded/out-of-scope inputs `24,105`, `21,120`, `0,105`) — **PASS**.
- WGS 84 `(21.0285, 105.8542)` converted explicitly via Phase 02 `EPSG:6960` → VN-2000 `(21.0294860, 105.8523173)` → `F-48 (NF-48)` — **PASS**.
- Reverse sheet code lookup (`B-47`..`F-50`, `NB-47`..`NF-50`) and malformed/out-of-region rejection — **PASS**.

### 5.2 Independent WGS 84 Geodesic Benchmarks (`pyproj 3.7.2 / PROJ 9.5.1 Geod(ellps='WGS84')` vs `geographiclib-geodesic@2.2.0`)

| Quantity / Fixture Set | Tolerance | Observed Max Residual | Status |
|---|---|---:|---|
| Inverse distance (4 cases: local VN, equator 1°, dateline crossing, near-antipodal 20 003 km) | `≤ 0.01 m` | **`0.000e+0 m`** | **PASS** |
| Inverse azimuths (initial at A & endpoint forward at B across 4 cases) | `≤ 1e-6°` circular | **`0.000e+0°`** | **PASS** |
| Direct destination longitude & latitude (`105.8542, 21.0285`, `45°`, `1000 m`) | `≤ 1e-8°` | **`0.000e+0°`** lon / **`0.000e+0°`** lat | **PASS** |
| Direct endpoint forward azimuth (`α₂`) | `≤ 1e-6°` circular | **`5.684 × 10⁻¹⁴°`** | **PASS** |
| Geodesic polygon signed area (`(105,21)..(105,21.01)`, + reversed CW orientation) | `≤ 0.1 m²` | **`0.000e+0 m²`** | **PASS** |
| Geodesic polygon perimeter | `≤ 0.01 m` | **`9.095 × 10⁻¹³ m`** | **PASS** |

*(PROJ and GeographicLib share Karney's geodesic mathematics; this verifies independent runtime implementation equivalence, not surveyed ground benchmarks.)*

### 5.3 Analytical Planar & Elevation Fixtures (`tests/surveyingCalculators.test.ts`, tolerance `≤ 1e-8`)
- All **12** analytical fixtures (planar distance/azimuth `50 m / 53.130102354156°`, N/E/S/W cardinals, coincident undefined azimuth, rectangle `6000 m² / 320 m`, translated large-coordinate rectangle `X=2,300,000 m / Y=500,000 m`, triangle `6 m² / 12 m`, concave polygon `75 m² / 40 m`, bow-tie self-intersection rejection, direct planar `1030 / 2040 m`, elevation `+0.775 m / -0.775 m`) and negative controls (X/Y swap, geographic CRS in planar mode, cross-CRS mix, mixed vertical datum) — **PASS**.
- **Full automated suite:** 12 files / **73 tests PASS** (`npm test`).

### 5.4 Live Chrome QA on Production Preview (`http://localhost:4173/`, Synthetic Inputs Only)
- Verified all 5 `#/calculator` tabs (VN-2000 & WGS 84 map sheets, planar & WGS 84 inverse distance/azimuth, stale-result notice, coincident undefined azimuth, planar & WGS 84 polygon + bow-tie rejection, shared vs unconfirmed/mixed elevation, planar & WGS 84 direct coordinate), direct reload on `#/calculator`, Phase 01 manual DMS (`#/positioning`, without clicking real geolocation), Phase 02 `#/helmert`, `#/about` dynamic `v0.0.4`, Dark theme, and `360×740` mobile layout — **PASS**.
- **Runtime telemetry:** `0` console errors, `0` uncaught exceptions, `0` failed network requests, `0` external requests outside `http://localhost:4173/`.
- **Savepoint Governance Status (`SP-0004-TLU-GEODESY-LAB-SURVEYING-CALCULATOR`):** **`PARTIAL`** — Phase 03 automated computation & browser QA checks **PASS**, while inherited Phase 01 physical Windows 11 PC geolocation (`REAL PC GEOLOCATION`) and Phase 03 manual owner PC walkthrough remain open for owner sign-off.

---

## 6. Phase 04 Web GIS, Local Storage & Exchange Validation (`v0.0.5`)

### 6.1 Pure GIS Core & Display Projection Residuals (`tests/gisCore.test.ts`)

| Check / Fixture | Tolerance | Observed Max Residual | Status |
|---|---|---:|---|
| Analytical Web Mercator (`R = 6378137 m`: `(0,0)`, `(±180,0)`, Hanoi `(105.8542, 21.0285)`) | `≤ 1e-6 m` | **`0.000e+0 m`** (exact double equality) | **PASS** |
| Analytical Web Mercator inverse roundtrip (`EPSG:3857 → EPSG:4326`) | `≤ 1e-9°` | **`< 1e-13°`** | **PASS** |
| Geodesic uncertainty circle (`r = 1000 m`, 36 segments via Phase 03 `solveWgs84GeodesicDirect`) | `≤ 1e-4 m` | **`< 1e-6 m`** | **PASS** |
| Demo Line A–B (`(105.8542,21.0285) → (105.9,21.05)`) vs PROJ 9.5.1 | `≤ 0.01 m` / `≤ 1e-6°` | **`0.000e+0 m`** / **`0.000e+0°`** | **PASS** |
| Demo Polygon (`(105,21)..(105,21.01)`) vs PROJ 9.5.1 | `≤ 0.01 m` / `≤ 0.1 m²` | **`9.095e-13 m`** / **`0.000e+0 m²`** | **PASS** |
| Demo VN-2000 TM-3 `EPSG:5897` full-precision PROJ fixture → WGS 84 via `EPSG:6960` | `≤ 2e-7°` | **`< 8e-9°`** | **PASS** |
| VN-2000 1:1M sheet overlay (20 sheets `B–F × 47–50`, `0.25°` densified, `EPSG:6960` shift, click classify `F-48`) | Exact code & boundary | Verified (`81` vertices/sheet, `F-48` exact) | **PASS** |
| Negative controls (bow-tie polygon, `EPSG:3857` planar measure, `|lat| > 85.0511°`, ECEF point, provenance invalidation on coord edit) | Explicit rejection / invalidation | All rejected / invalidated cleanly | **PASS** |

### 6.2 Local Exchange & Storage Tests (`tests/exchangeAdapters.test.ts`, `tests/storageAdapter.test.ts`)
- **CSV RFC 4180 (`4` suites):** BOM, quoting, embedded newlines, Vietnamese UTF-8, template import, app-native roundtrip, duplicate-ID warnings, formula-injection escaping (`=`, `+`, `-`, `@`, `\t`) on text cells without altering negative numeric coordinates (`-21.0285`, `-105.8542`, `-12.345`), missing CRS / ambiguous separator rejection — **PASS**.
- **GeoJSON RFC 7946 (`3` suites):** CCW exterior ring export, roundtrip, legacy non-WGS84 `crs` / holes / `Multi*` / `null` / prototype pollution / `> 5 MB` rejection, Z-coordinate confirmation flag — **PASS**.
- **Restricted KML 2.2 (`3` suites):** Escaped XML 2D `clampToGround` roundtrip, rejection of `DOCTYPE`/`ENTITY` (XXE), `KMZ`, `NetworkLink`, remote icons, HTML/script in `<description>`, `<innerBoundaryIs>` holes, and explicit altitude warning — **PASS**.
- **Mocked / Unit Storage (`4` suites — separate from real browser IndexedDB QA):** `MemorySurveyStorage` CRUD + atomic rollback, deterministic non-destructive `applySurveyDbSchemaMigration` (`v0 → v1 → v2`), corrupted-record filtering, blocked-upgrade error mapping — **PASS**.
- **Full automated Vitest suite:** **15/15 files, 92/92 tests PASS**.

### 6.3 Real-Browser Chrome Verification vs. Not-Run Optional Checks
- **Real-Browser Chrome QA (`http://localhost:4173/`, isolated context, synthetic inputs only):** **PASS**
  - Verified Home (`v0.0.5`, 8 active cards), lazy-loaded `#/map` (`MapScreen-*.js` + `.css`) with **0 external network requests**, OSM opt-in privacy disclosure declined cleanly, synthetic demo Line A–B (`5322.568 m`, `63.425498°`), VN-2000 `F-48 (NF-48)` sheet inspector (`EPSG:4756`, `EPSG:6960`, 4 native corners), manual `EPSG:5897` input, atomic save to real browser IndexedDB, `#/points` real **full-reload IndexedDB persistence (`5` points + `2` geometries surviving reload)**, search/edit/delete with confirmation, Import/Export UI, `Xem bản đồ` locate sync, `#/coordinate → #/map` temporary handoff, `#/positioning` manual DMS (no geolocation triggered), `#/helmert` ECEF, `#/calculator` `F-48`, `#/about` dynamic `v0.0.5` & dedication, Dark theme, and `360×740` narrow mobile stacked layout.
  - Runtime telemetry: **`0` console errors**, **`0` uncaught exceptions**, **`0` failed network requests**, **`0` external network requests**.
- **Optional Live OpenStreetMap Tile Smoke Test:** Not auto-fetched in automated tests (OSM disabled by default to preserve zero-network guarantee; owner may optionally enable after reviewing privacy disclosure).
- **Optional Independent QGIS Cross-Application Inspection:** **`NOT RUN`** (QGIS not installed in current development environment; sample/exported `.geojson`, `.kml`, and `.csv` files are provided for independent QGIS inspection by the owner).
- **Inherited Open Gates:** Physical Windows 11 PC geolocation (`REAL PC GEOLOCATION` from Phase 01), single-point 3D ECEF benchmark scope (Phase 02), and manual owner PC walkthrough remain open (`SP-0005` status: **`PARTIAL`**).

---

## 7. Phase 04A Comprehensive Audit & Regression Addendum (`2026-12-11`, `v0.0.5` Retained)

- **Full Automated Regression Suite:** `npm run typecheck`, `npm run lint`, `npm test` (**15/15 files, 95/95 tests PASS**, `+3` new audit regression tests), `npm run build` (`dist/` clean), and `npm audit --offline` (**`0 vulnerabilities`**, offline lockfile scope) all exit `0`.
- **New Phase 04A Scientific & Structural Checks:**
  1. **Phase 03 ↔ Phase 04 Direct Measurement Identity (`tests/gisCore.test.ts`):** Verified `measureSurveyGeometry` matches Phase 03 `solveWgs84GeodesicInverse` and `computeWgs84GeodesicPolygon` on Demo Line A–B and Demo Polygon within **`≤ 1e-12`** (identical kernel reuse).
  2. **Saved Geometry Edit Integrity (`tests/gisCore.test.ts`):** Verified `updateSurveyGeometryRecord` & `parseWgs84VertexLines` recompute length/area accurately, invalidate synthetic/imported provenance flags on vertex changes, and reject bow-tie self-intersections / `EPSG:3857` planar edits while preserving the original saved record untouched.
  3. **3-Point Internal Helmert Algebraic & Horizontal `proj4` Consistency (`tests/helmertKernel.test.ts`):** Verified `Coordinate Frame` vs normalized `Position Vector` (`< 1e-12 m`), `forward ↔ inverse` roundtrip (`< 1e-9 m`), and horizontal agreement with `proj4` (`< 2e-7°`) across 3 distributed Vietnam synthetic points (Northern, Central, Southern). **Explicit Limitation:** This is an internal algebraic/proj4 consistency check ONLY — external multi-point `pyproj`/`cct` 3D ECEF execution remains **`NOT RUN`** (`pyproj` and `cct`/`proj` CLI are not installed on this workstation), and the single-point `PROJ 9.5.1` 3D ECEF disclaimer remains in effect.
  4. **Independent Python `3.11.9` Stdlib Structural Inspection of Exchange Formats:** Independently parsed all 4 `samples/` files AND freshly generated live CSV (`4` points preserving `EPSG:4326`/`EPSG:5897`/`EPSG:4756`), GeoJSON (`6` features, closed RFC 7946 CCW polygon ring `area2 = 0.0002 > 0`), and KML 2.2 (`6` Placemarks, strict XML well-formedness, `clampToGround` only) via Python `csv.DictReader`, `json.load`, and `xml.etree.ElementTree` — **PASS**. *(Explicitly distinct from QGIS manual inspection, which remains `NOT RUN`.)*
  5. **Static Security & Preview Cache Regression (`tests/architecture.test.ts`):** Verified `vite.config.ts` sets `Cache-Control: no-cache, no-store, must-revalidate` on `preview.headers`, zero stale hardcoded versions (`0.0.1`–`0.0.4`) in `src/`, and zero `innerHTML`/`dangerouslySetInnerHTML`/`eval`/`new Function`/`fetch`/`XMLHttpRequest` in `src/`.
- **Post-Remediation Chrome QA & Release Gate Status:** Automated post-fix Chrome QA was **`NOT RUN`** (Chrome remote debugging unavailable during final run; prior Phase 04 baseline Chrome QA passed). Combined with open `REAL PC GEOLOCATION` (`GAP-008`) and external multi-point 3D ECEF (`GAP-009`), the Phase 04A verdict is **`PARTIAL / NOT READY`** (`v0.0.5` retained, `SP-0006` status **`PARTIAL`**).

---

## 8. GIS Selection State & Measurement Panel Bugfix Verification (`2026-12-11`, `SP-FIX-GIS-0001-POLYGON-SELECTION`)

- **Confirmed Root Cause (Reproduced Before Fix on `http://localhost:4173/#/map`):**
  1. `OpenLayersMapController` created `new Draw({ source, type })` without `stopClick: true` (`openLayersMapAdapter.ts:563`). When closing a Polygon by single-clicking Vertex 1 (or closing a LineString by single-clicking its final vertex), `Draw.handleUpEvent` fired `drawend` at `t = 0 ms` without calling `event.preventDefault()`. `MapScreen` switched `mode` to `'pan_select'` (~5 ms) and rendered the status banner (shifting the map vertically), and at `t ≈ 250 ms` OpenLayers' `MapBrowserEventHandler` fired the unprevented trailing `singleclick`, causing `handleSingleClick` to overwrite the newly drawn Polygon selection with `Mảnh F-48 (NF-48)` (or underlying features).
  2. `selectedSheetCode` was stored as a separate competing `useState` alongside `selection` and was not cleared by `onDrawGeometryFinished`.
  3. `onMapSelectClick` classified empty clicks into `Mảnh F-48` even when `layers.mapSheets` was disabled.
- **Fix Summary:** Enabled `stopClick: true` on OpenLayers `Draw`, added `DrawTrailingClickGuard` (`src/platform/map/drawClickGuard.ts`, cleared on next genuine `pan_select` `pointerdown`), extracted single-source selection state helpers (`src/features/map/mapSelectionState.ts` + `src/platform/map/mapTypes.ts`), gated map-sheet click classification on `layers.mapSheets`, and displayed explicit geometry validation status + temporary-geometry Edit/Zoom/Discard/Save controls in `MapScreen.tsx`. Zero scientific algorithms modified.
- **Automated Regression Suite (`TC-12`):** `npm run typecheck`, `npm run lint`, and `npm test` (**17/17 files, 104/104 tests PASS**, including 5 new tests in `tests/mapSelection.test.ts`).
- **Live Real-Browser Chrome Verification (`http://localhost:4173/#/map`, synthetic inputs only, `0` console errors):**
  - **`TC-01`–`TC-11` ALL PASS** (including TC-01 Polygon after F-48 with 900 ms wait, TC-02 disabled map sheets, TC-03 overlapping saved polygon, TC-04 LineString single-click finish, TC-05 sequential switching excluding physical geolocation, TC-06 save + reload persistence, TC-07 edit recomputation, TC-08 cancel drawing, TC-09 bow-tie rejection, TC-10 OSM + map-sheet layer preservation, and TC-11 emulated `360×740` mobile viewport — distinct from physical mobile device testing).
- **Inherited Scientific Open Gates Preserved:** Physical Windows 11 PC geolocation (`GAP-008`), independent multi-point `pyproj`/`cct` 3D ECEF benchmark (`GAP-009`), and physical mobile device testing remain open (`v0.0.5` retained).
