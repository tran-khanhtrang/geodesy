# Geodesy Course Notebook — TLU Geodesy Lab

> **Living Notebook Policy:** This document records geodetic concepts, conventions, formulas, and instructor feedback gathered during study. Every technical claim or parameter must be explicitly labeled **`[VERIFIED]`** (with authoritative source) or **`[UNVERIFIED — COURSE STUDY NOTE]`** until cross-checked against authoritative geodetic references and course materials.

---

## 1. Fundamental Distinctions

### 1.1 Datum Transformation vs. CRS Transformation vs. Map Projection `[VERIFIED]`

- **Reference Ellipsoid:** Mathematical surface of revolution approximating the Earth, defined by semi-major axis \(a\) and inverse flattening \(1/f\).
- **Geodetic Datum:** Realization anchoring an ellipsoid to the Earth (origin, orientation, scale, and epoch). Changing between two datums (e.g., WGS 84 ↔ VN-2000 or HN-72) is a **datum transformation** (often modeled in 3D via a 7-parameter Helmert / Bursa-Wolf model or grid shifts).
- **Map Projection:** Mathematical mapping from curved ellipsoidal coordinates \((\varphi, \lambda)\) to planar coordinates \((E, N)\) on the *same* datum (e.g., Transverse Mercator / UTM / Gauss-Krüger). A map projection alone does **not** change the datum.
- **CRS Transformation:** Full pipeline from a source Coordinate Reference System to a target CRS, which may combine inverse projection, datum transformation, and forward projection.

---

## 2. Reference Ellipsoids

### 2.1 WGS 84 Ellipsoid `[VERIFIED]`

- **Code:** `EPSG:7030`
- **Semi-major axis (\(a\)):** `6 378 137.0 m`
- **Inverse flattening (\(1/f\)):** `298.257223563`
- **Source:** NGA.STND.0036_1.0.0_WGS84 (World Geodetic System 1984).

### 2.2 Krassovsky 1940 (Historical HN-72 Reference) `[UNVERIFIED — COURSE STUDY NOTE]`

- Planned for future HN-72 extension only; defining parameters and transformation relationship to VN-2000 / WGS 84 will be documented and verified from Vietnamese national standards before any implementation in Phase 02+.

---

## 3. Coordinate Systems, Axis Order, and Vietnamese X/Y Conventions `[VERIFIED]`

- **Geographic coordinates:** Latitude \(\varphi\) (`[-90°, +90°]`) and Longitude \(\lambda\) (`[-180°, +180°]`).
  - Geodesy / EPSG:4326 order: `(latitude, longitude)` (`lat_lon`).
  - GeoJSON / GIS / Proj4js default order: `(longitude, latitude)` (`lon_lat`).
- **Projected planar coordinates:**
  - **Vietnamese surveying convention (`vietnam_x_north_y_east`):** **X points North (Northing)** and **Y points East (Easting)**.
  - **Cartesian math & common GIS convention (`math_x_east_y_north`):** **X points East (Easting)** and **Y points North (Northing)**.
- **Engineering rule:** Never accept or display unnamed `(X, Y)` pairs without stating CRS, axis order, surveying X/Y convention, and units.

---

## 4. VN-2000 & Map Projections `[UNVERIFIED — REQUIRES AUTHORITATIVE VERIFICATION BEFORE PHASE 02]`

- VN-2000 uses the WGS 84 ellipsoid with a national datum realization and Transverse Mercator projections in **3-degree** (local/provincial) and **6-degree** (national/UTM-like) zones.
- **Important guardrails:**
  - Do **not** assume all 3° and 6° VN-2000 grids share the same scale factor \(k_0\), central meridian \(\lambda_0\), or false easting/northing.
  - Authoritative legal/technical documents (e.g., Bộ Tài nguyên và Môi trường / MONRE decisions and circulars, EPSG registry entries) and course lecture notes must be verified and cited in `docs/VALIDATION_PLAN.md` before encoding any VN-2000 projection or province presets in Phase 02.

---

## 5. 3D Helmert (7-Parameter) Transformation Conventions `[VERIFIED CONCEPT / PARAMETERS UNVERIFIED]`

A 7-parameter 3D similarity transformation uses:
- Three translations: \(T_x, T_y, T_z\) (typically meters)
- Three rotations: \(R_x, R_y, R_z\) (typically arcseconds or radians)
- One scale change: \(s\) (typically parts per million, `ppm`)

**Critical Sign Convention:**
- **Position Vector (EPSG:9606)** and **Coordinate Frame (EPSG:9607)** use **opposite signs** for \(R_x, R_y, R_z\).
- Mixing conventions introduces large systematic errors. Every `Helmert7Parameters` record in `src/domain/models/helmert.ts` therefore requires explicit `rotationConvention`, `direction`, units, and `provenance`.
- **Phase 00 Policy:** No national 7-parameter transformation constants are hardcoded yet.

---

## 6. Height Systems & Consumer GNSS Altitude `[VERIFIED]`

- **Ellipsoidal height (\(h\)):** Geometric distance along the ellipsoid normal above the reference ellipsoid (e.g., WGS 84).
- **Orthometric height (\(H\)) / Normal height (\(H^\gamma\)):** Gravity-related height above the geoid or quasigeoid (approximated by mean sea level / national leveling datum, such as Hòn Dấu in Vietnam `[UNVERIFIED DETAIL — VERIFY NATIONAL DATUM DEFINITION IN COURSE]`).
- **Approximate relationship:** \(h \approx H + N\) (where \(N\) is geoid undulation).
- **Local gauge elevation (mốc thủy chuẩn cục bộ):** Height relative to a local engineering benchmark.
- **Consumer Device Warning:** Smartphone and PC browser geolocation altitude (when present at all) may be coarse, unavailable (`null`), or referenced to WGS 84 ellipsoidal height or an undisclosed OS geoid model. It must **never** be presented as a verified national vertical datum elevation, and missing altitude must remain `null` (unavailable), never `0`.

---

## 7. Surveying Calculations & Map Sheet Nomenclature `[UNVERIFIED — FORMULAS TO BE VERIFIED BEFORE PHASE 03]`

- **Distance:** Distinguish ellipsoidal geodesic distance (curved surface, e.g., Vincenty/Karney) from planar projected distance (subject to map projection scale distortion).
- **Azimuth vs. Grid Bearing:** Distinguish true/geodetic azimuth (relative to true geodetic North) from grid bearing (relative to grid North; differs by meridian convergence \(\gamma\)).
- **1:1,000,000 International Map Sheet System:** Standard latitude bands (`4°`, letters `A–V` from Equator with `N`/`S` hemisphere) and longitude columns (`6°`, numbered `1–60` starting from `180°W`). Exact boundary conventions and Vietnamese national topographic subdivision rules (`1:500,000` down to `1:10,000`) will be verified against course lecture notes before Phase 03.

---

## 8. Precision vs. Accuracy & IEEE-754 Numerical Policy `[VERIFIED]`

- **Numerical precision:** JavaScript/TypeScript `number` uses IEEE-754 binary64 (53 bits of significand, ~15–17 significant decimal digits), which is sufficient for standard surveying and geodetic calculations when numerically stable formulations are used.
- **Measurement accuracy:** Determined by instrument, observation geometry, datum realization, and environment (e.g., browser IP/Wi-Fi geolocation may have tens to thousands of meters of error even if displayed with 7 decimal places).
- Never imply high accuracy by displaying excessive decimal digits without reporting actual uncertainty or accuracy bounds.

---

## 9. Decimal Degrees ↔ DMS Conversion & Web Geolocation Semantics (Phase 01) `[VERIFIED]`

### 9.1 DMS Decomposition and Carry-Over Algorithm (`src/core/geodesy/dms.ts`)
- Input bounds: latitude \(\varphi \in [-90^\circ, +90^\circ]\), longitude \(\lambda \in [-180^\circ, +180^\circ]\); non-finite values are rejected before computation.
- To prevent floating-point carry glitches such as emitting `60.000″` or `60′`, the algorithm computes total scaled arcseconds on the absolute magnitude **before** decomposition:
  $$\text{totalScaled} = \operatorname{round}\!\left(|\theta| \times 3600 \times 10^{p}\right)$$
  with \(p = 3\) (millisecond of arc, \(0.001'' \approx 0.03\text{ m}\) at the equator), then performs integer division/modulo by \(3600 \cdot 10^p\) (degrees), \(60 \cdot 10^p\) (minutes), and \(10^p\) (seconds).
- **Zero & Negative-Zero Convention:** Exact `0`, `-0`, and tiny negative values whose rounded magnitude is identically `0°00′00.000″` map canonically to **`N`** (latitude) and **`E`** (longitude). Strictly negative values after rounding map to **`S`** / **`W`**.
- **Display Resolution:** Decimal degrees display up to 7 decimal places (`0.0000001° ≈ 0.011 m` at equator) and DMS seconds to 3 decimal places while preserving raw `number` values internally. Display resolution is **not** measurement accuracy.

### 9.2 Browser Geolocation API Semantics & Limitations
- **Source opacity:** W3C `navigator.geolocation.getCurrentPosition()` does **not** report whether a reading came from GNSS satellites, Wi-Fi positioning, cellular triangulation, or IP geolocation. Results are always labeled *"Định vị thiết bị/trình duyệt (phương pháp định vị không xác định)"*.
- **Horizontal accuracy (`coords.accuracy`):** Represents the browser/OS-estimated horizontal radius in meters at a **95% confidence level** as specified by the W3C Geolocation API, not an independently verified surveying residual.
- **Altitude (`coords.altitude` / `coords.altitudeAccuracy`):** When present, represents meters relative to the **WGS 84 reference ellipsoid** per W3C spec (not Vietnamese national orthometric/thủy chuẩn height or VN-2000 elevation). When omitted (`null`/`undefined`), it must remain `null` (*"Không có dữ liệu"*), while a genuine `0 m` reading is preserved as `0 m`.
- **Options (`enableHighAccuracy: true`, `timeout: 15000`, `maximumAge: 0`):** `enableHighAccuracy` is only a hint, not a hardware guarantee; `timeout` does not necessarily include time spent waiting for the user to respond to the browser's permission prompt.
