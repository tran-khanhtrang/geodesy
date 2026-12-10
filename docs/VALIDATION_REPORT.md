# Validation Report — TLU Geodesy Lab (`v0.0.4`)

**Date:** 2026-12-10  
**Target Version:** `0.0.4` (`Surveying Calculator` — cumulative Phase 02 + Phase 03 computational verification)  
**Engines Under Test:** Isolated `proj4@2.23.0` (`src/core/geodesy/proj4Adapter.ts`), pure TypeScript small-angle ECEF Helmert kernel (`src/core/geodesy/helmertKernel.ts`), isolated `geographiclib-geodesic@2.2.0` (`src/core/geodesy/geodesicAdapter.ts`), and pure TypeScript QCVN 75 / planar / elevation modules (`mapSheets.ts`, `planarSurvey.ts`, `polygonSurvey.ts`, `elevationDifference.ts`)  
**Independent Reference Engine:** Python `pyproj 3.7.2` / `PROJ 9.5.1` (`Transformer` + `Geod(ellps='WGS84')`)  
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
