# Validation Plan — TLU Geodesy Lab

> **Current Status (Phase 03 — `v0.0.4`):** Phase 01 DMS/geolocation, Phase 02 2D + single-point 3D ECEF `pyproj 3.7.2 / PROJ 9.5.1` validation, and Phase 03 Surveying Calculator validation (10 QCVN 75 map-sheet fixtures, 6 PROJ 9.5.1 WGS 84 geodesic fixtures, 12 analytical planar/elevation fixtures, and negative controls — **12 test files / 73 tests**) are active and **PASS** (full tables in `docs/VALIDATION_REPORT.md`). Explicit limitations remain: (1) inherited Phase 01 owner physical Windows 11 PC real geolocation check remains open; (2) single 3D ECEF benchmark does not establish comprehensive 3D validation; (3) custom VN-2000 TM-3 central meridian (`CUSTOM`) remains deferred; (4) map sheet support covers only 1:1,000,000 regional window `B–F / 47–50` and geodesic polygon screening is local (`≤ 2°`, `|φ| ≤ 60°`).

## 1. Validation Principles

1. **Independent Ground Truth:** Round-trip agreement (forward → inverse ≈ original) is necessary to detect algebraic/inversion bugs, but **never sufficient** to prove absolute correctness (both directions can share the same sign or parameter error).
2. **Explicit Provenance:** Every ellipsoid, projection preset, and 7-parameter Helmert set must cite its authoritative source, applicability domain, units, rotation convention, and verification status before enabling calculations.
3. **Define Tolerances First:** Numerical acceptance tolerances must be agreed and documented per calculation class *before* implementing the algorithm.
4. **No Silent Substitution:** Missing, unsupported, or unverified parameters must fail explicitly with typed errors.

## 2. Authoritative Reference Benchmarks (Planned for Phases 01–03)

- **Coordinate Reference Systems & Projections:**
  - PROJ (`cs2cs` / `projinfo`) and QGIS reference outputs using explicitly logged EPSG codes and PROJ pipelines.
  - Authoritative Vietnamese national regulations and technical specifications for VN-2000 (MONRE / Cục Đo đạc, Bản đồ và Thông tin địa lý Việt Nam) once verified and cited.
- **Geodesic Calculations:**
  - Charles Karney's GeographicLib test dataset (`GeodTest.dat`) or PROJ `geod` reference values for ellipsoidal geodesic distance and azimuth.
- **Course Exercises:**
  - Verified worked examples from the Geodesy course taught at Thuyloi University (recorded in `docs/GEODESY_NOTES.md` with explicit verification status).

## 3. Planned Verification Categories & Target Tolerance Policy

*(Exact numerical thresholds to be ratified with the project owner at the start of each phase.)*

| Phase | Feature Area | Required Test Vectors | Draft Tolerance Policy (To Ratify) |
|---|---|---|---|
| **01** | DD ↔ DMS conversion & coordinate parsing | Boundary angles (`0°`, `±90°`, `±180°`), `59.9999"` carry-over rounding, negative zero (`-0° 30' 00"`), invalid inputs | Exact carry-over rules; angular round-trip `< 1e-9°` (sub-millimeter on Earth) |
| **02** | WGS 84 ↔ UTM / Transverse Mercator / VN-2000 | Forward & inverse against PROJ/QGIS across multiple latitudes and zone boundaries (3° and 6° zones), explicit axis-order tests (`lat_lon` vs `lon_lat`, Vietnamese X=N/Y=E vs GIS X=E/Y=N) | Planar coordinate agreement vs PROJ/QGIS (target `≤ 1 mm` for identical parameter pipeline) |
| **02** | 3D Helmert (7-parameter) | Both Position Vector (`EPSG:9606`) and Coordinate Frame (`EPSG:9607`) sign-convention checks; forward vs inverse; unit conversions (meters, arcseconds/radians, ppm) | Agreement vs PROJ Helmert pipeline (target `≤ 1 mm` in 3D Cartesian coordinates) |
| **03** | Surveying Calculator | Geodesic vs planar distance comparison, true azimuth vs grid bearing, polygon orientation (CW/CCW) & shoelace area, elevation difference signs, 1:1,000,000 map sheet edge/meridian boundary points | Planar calculations within `1e-9` relative / `1e-6 m`; geodesic vs GeographicLib within agreed phase tolerance |

## 4. Automated Verification Scope & Observed Phase 02 Residuals (Active in Phase 00–02)

Automated verification runs via Vitest (`npm test`, 10 files / 58 tests) using strictly synthetic test vectors (no real user coordinates):

### 4.1 Phase 02 PROJ 9.5.1 Numerical Equivalence Summary (`tests/coordinateEngine.test.ts`, `tests/helmertKernel.test.ts`)

| Verification Set | Tolerance | Observed Max Residual | Observed RMS Residual | Status |
|---|---|---|---|---|
| Projected forward (9 fixtures: `5897, 9209, 3405, 3406, 32648, 32649`) | `≤ 0.02 m` Euclidean | **`4.479 × 10⁻⁹ m`** | **`2.500 × 10⁻⁹ m`** | **PASS** |
| Geographic forward (`EPSG:4326 → EPSG:4756`) | `≤ 2 × 10⁻⁷°` / axis | **`2.228 × 10⁻¹⁰°`** lon / **`1.078 × 10⁻¹⁰°`** lat | — (1 fixture) | **PASS** |
| Independent inverse (all 10 external PROJ outputs → `EPSG:4326`) | `≤ 2 × 10⁻⁷°` / axis | **`7.818 × 10⁻⁹°`** | **`4.963 × 10⁻⁹°`** | **PASS** |
| Forward → Inverse round-trip across Vietnam domain | `≤ 2 × 10⁻⁷°` / axis | **`7.818 × 10⁻⁹°`** | **`4.950 × 10⁻⁹°`** | **PASS** |
| Negative control (unnormalized Coordinate Frame signs in `+towgs84`, `5897`) | Must FAIL `0.02 m` | **`0.7543 m`** (caught!) | — | **PASS** |
| ECEF kernel cross-check via `geodeticToEcef(h=0) → inv EPSG:6960 → ecefToGeodetic` vs PROJ `4756` | `≤ 2 × 10⁻⁷°` / axis | **`2.227 × 10⁻¹⁰°`** lon / **`1.081 × 10⁻¹⁰°`** lat | — | **PASS** |
| Independent `pyproj 3.7.2 / PROJ 9.5.1` 3D ECEF benchmark (`EPSG:6960`, `VN-2000 → WGS 84`, single point) | `≤ 0.002 m` | **`0.0000 m`** (matches all 3 displayed coordinates to 4 dp: `-1627103.6140, 5729369.8943, 2274340.5954`) | — (1 point; limited scope) | **PASS** *(single-point benchmark only; not comprehensive 3D validation)* |

*(These tolerances verify computational equivalence against PROJ 9.5.1, NOT physical surveying benchmark accuracy or EPSG:6960's stated 1 m datum accuracy.)*

### 4.2 Full Test Suite Inventory
- **Architectural boundary checks** (`tests/architecture.test.ts`): Pure TypeScript enforcement for `src/core/` and `src/domain/`, strict isolation of `proj4` inside `src/core/geodesy/proj4Adapter.ts`, zero Phase 03+ GIS/mobile SDKs.
- **Domain input & provenance validation** (`tests/validation.test.ts`): Bounds, finite checks, `null` preservation, CRS compatibility, Helmert verification requirement, SurveyPoint CRS consistency.
- **Phase 01 DMS & positioning checks** (`tests/dms.test.ts`, `tests/positioning.test.ts`): DD↔DMS carry-over, strict parsing, browser provider error mappings, duplicate/stale/cancel safeguards, ECMA-402 timestamp formatting.
- **Phase 02 coordinate & Helmert checks** (`tests/coordinateEngine.test.ts`, `tests/helmertKernel.test.ts`): All 10 PROJ 9.5.1 forward/inverse fixtures, round-trip, negative-control sign check, same-datum non-Helmert verification, axis order, applicability/zone warnings, extrapolation guard, ECEF algebra & exact matrix inverse.
- **Non-fabrication, navigation, theme, and i18n checks** (`tests/contracts.test.ts`, `tests/routes.test.ts`, `tests/theme.test.ts`, `tests/i18n.test.ts`).


---

## 5. Phase 04 Web GIS, Storage & Interchange Verification Plan (`v0.0.5`)

- **Analytical Web Mercator Display Adapter (`tests/gisCore.test.ts`):**
  - Independent spherical formula `R = 6378137 m`, `x = R·λ(rad)`, `y = R·ln(tan(π/4 + φ(rad)/2))`.
  - Endpoints `(0, 0) → (0, 0)` and `(±180, 0) → (±20037508.342789244, 0)`.
  - Tolerance: `≤ 1e-6 m` forward against analytical inputs, `≤ 1e-9°` inverse roundtrip; explicit rejection beyond `±85.05112878°` without altering stored coordinates.
- **Map Sheet Overlay & Geometry Measurements (`tests/gisCore.test.ts`):**
  - 20 VN-2000 1:1M sheets (`B–F × 47–50`) densified at `0.25°` and transformed explicitly via Phase 02 `EPSG:6960`; WGS 84 click classification routed through inverse `EPSG:6960` + Phase 03 `identifyMapSheet1M`.
  - Demo Line A–B and Demo Polygon verified against existing Phase 03 `pyproj 3.7.2 / PROJ 9.5.1` tolerances (`≤ 0.01 m`, `≤ 1e-6°`, `≤ 0.1 m²`); bow-tie self-intersection and `EPSG:3857` planar measurements explicitly rejected.
- **Local Exchange Security & Roundtrip (`tests/exchangeAdapters.test.ts`):**
  - CSV RFC 4180 (quotes, embedded newlines, Vietnamese UTF-8, BOM, explicit delimiter/decimal, formula-injection escaping on text cells only, duplicate ID policy).
  - GeoJSON RFC 7946 (CCW exterior ring export, roundtrip, legacy CRS / holes / Multi* / null / prototype pollution / Z confirmation / 5 MB limit).
  - Restricted KML 2.2 (roundtrip, XXE/DOCTYPE/ENTITY/KMZ/NetworkLink/remote icon/HTML-in-description/holes rejection, `clampToGround` altitude semantics).
- **Storage Persistence & Migration (`tests/storageAdapter.test.ts` + Real Browser Chrome QA):**
  - Unit/mock tests cover `MemorySurveyStorage`, deterministic non-destructive schema migration (`v0 → v1 → v2`), corrupted-record filtering, and blocked-upgrade error handling.
  - Real-browser Chrome QA verifies genuine **IndexedDB persistence across `F5` reload on the same origin** (`http://localhost:4173/`), zero default external network requests, zero automatic GPS prompts, offline/local operation, Dark theme, and `360px` narrow viewport layout.
  - Optional independent QGIS cross-application check is explicitly disclosed as `NOT RUN` unless performed on a workstation with QGIS installed.
