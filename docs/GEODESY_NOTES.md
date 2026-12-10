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

## 4. VN-2000 & Registered Map Projections (Phase 02) `[VERIFIED EDUCATIONAL PRESETS]`

- VN-2000 shares the **WGS 84 ellipsoid** (\(a = 6\,378\,137.0\text{ m}, 1/f = 298.257223563\)) with WGS 84, but uses a **distinct geodetic datum** (`EPSG:6756`). Sharing an ellipsoid does **not** make two datums equivalent.
- Phase 02 registers 8 immutable CRS presets in `src/core/geodesy/crsRegistry.ts` (sources consulted `2026-12-10` via `epsg.io`):
  - Geographic 2D: `EPSG:4326` (WGS 84), `EPSG:4756` (VN-2000)
  - VN-2000 TM-3 (3°, \(k_0 = 0.9999\), \(FE = 500\,000\text{ m}\), \(FN = 0\text{ m}\), \(\varphi_0 = 0^\circ\)): `EPSG:5897` (\(\lambda_0 = 105^\circ\)), `EPSG:9209` (\(\lambda_0 = 105.5^\circ\))
  - VN-2000 UTM (6°, \(k_0 = 0.9996\)): `EPSG:3405` (zone 48N, \(\lambda_0 = 105^\circ\)), `EPSG:3406` (zone 49N, \(\lambda_0 = 111^\circ\))
  - WGS 84 UTM (6°, \(k_0 = 0.9996\)): `EPSG:32648` (zone 48N, \(\lambda_0 = 105^\circ\)), `EPSG:32649` (zone 49N, \(\lambda_0 = 111^\circ\))
- **Guardrails:**
  - Official EPSG projected axis order is `(Easting, Northing)`, whereas Vietnamese surveying notation displays **`X` = Northing (Bắc)** and **`Y` = Easting (Đông)**. Proj4js always receives `[lon, lat]` or `[E, N]` via `axisAdapter.ts`.
  - Do **not** claim a preset is an official provincial cadastral configuration merely because a central meridian matches. Distinguish nominal zone width (`±1.5°` for TM-3, `±3°` for UTM) from official area of use (Vietnam onshore).

---

## 5. 3D Helmert (7-Parameter) Operation `EPSG:6960` `[VERIFIED EDUCATIONAL OPERATION]`

- **Operation:** `EPSG:6960 — VN-2000 to WGS 84 (2)` (`https://epsg.io/6960`, retrieved `2026-12-10`), Method `EPSG:9607` (**Coordinate Frame rotation**, geographic 2D domain), Source `EPSG:4756`, Target `EPSG:4326`, Area: Vietnam onshore, stated accuracy `1 m`, academic scope (not officially adopted per EPSG; distinct from `EPSG:5194`).
- **Separate Legal Provenance Note:** Decision `05/2007/QĐ-BTNMT` (27 Feb 2007, Vietnam government portal) publishes numerically matching values; kept legally separate without asserting official cadastral certification.
- **Raw Coordinate Frame values (VN-2000 → WGS 84):**
  - \(T_x = -191.90441429\text{ m}\), \(T_y = -39.30318279\text{ m}\), \(T_z = -111.45032835\text{ m}\)
  - \(R_x = -0.00928836''\), \(R_y = +0.01975479''\), \(R_z = -0.00427372''\)
  - \(s = +0.252906278\text{ ppm}\) (\(m = 1 + s \cdot 10^{-6}\))
- **Normalization to Proj4js `+towgs84` (Position Vector, verified in `node_modules/proj4/lib/datumUtils.js`):**
  - Changing convention for the **same direction** negates **ONLY** \(R_x, R_y, R_z\):
    `+towgs84=-191.90441429,-39.30318279,-111.45032835,0.00928836,-0.01975479,0.00427372,0.252906278`
  - **2D Height Assumption:** Following the PROJ `push/cart/helmert/inv-cart/pop` pipeline, 2D transformations internally assume ellipsoidal height \(h = 0\text{ m}\) and discard the intermediate ellipsoidal height afterward. Never claim this assumption is a measured elevation or orthometric height.
  - **ECEF Matrix Algebra (`helmertKernel.ts`):** Forward \(X_{\text{target}} = T + (1 + s \cdot 10^{-6}) R X_{\text{source}}\) with Position Vector \(R = \begin{bmatrix}1 & -r_z & r_y \\ r_z & 1 & -r_x \\ -r_y & r_x & 1\end{bmatrix}\) (radians); Inverse solves exact 3×3 matrix inversion \(R^{-1}((X_{\text{target}} - T)/m)\). ECEF `(X, Y, Z)` is geocentric 3D and completely distinct from planar projected `(X, Y)`.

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
