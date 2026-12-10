# Validation Plan — TLU Geodesy Lab

> **Current Status (Phase 01 — `v0.0.2`):** Pure decimal-degrees ↔ DMS conversion, strict manual coordinate parsing, and browser geolocation contract handling are implemented and unit-tested with synthetic fixtures. No CRS/datum/projection transformations or surveying calculators (Phases 02–03) are implemented yet. Real physical Windows 11 PC geolocation must be verified directly by the project owner without geolocation overrides.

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

## 4. Automated Verification Scope (Active in Phase 00–01)

Automated verification runs via Vitest (`npm test`) using strictly synthetic test vectors (no real user coordinates):

- **Architectural boundary checks** (`tests/architecture.test.ts`): Pure TypeScript enforcement for `src/core/` and `src/domain/`, zero mobile/GIS SDKs.
- **Domain input & provenance validation** (`tests/validation.test.ts`): Geographic/projected coordinate bounds, finite-number checks, `null` preservation for unavailable altitude/accuracy, CRS unit/axis compatibility, projection validity, Helmert verification requirement, SurveyPoint CRS consistency.
- **Phase 01 DMS & decimal parsing checks** (`tests/dms.test.ts`): Fixed educational fixture (`21.0285°` → `21°01′42.600″ N`, `105.8542°` → `105°51′15.120″ E`), negative hemispheres, zero / `-0` / near-zero canonical behavior, poles `±90°` & antimeridian `±180°`, carry-over (`12°59′59.9996″` → `13°00′00.000″`), reverse DMS round-trip `< 1e-6°`, and strict manual decimal parsing (including decimal comma vs rejecting blanks/malformed text).
- **Phase 01 browser provider & lifecycle checks** (`tests/positioning.test.ts`): Injected fake environments ONLY in tests covering valid snapshots, `null` vs genuine `0` altitude preservation, W3C error codes (`permission_denied`, `position_unavailable`, `timeout`), `insecure_context`, `unsupported_environment`, malformed payload rejection, duplicate-request guard, stale remeasurement labeling, and late-callback ignoring on cancel/dispose.
- **Non-fabrication contract checks** (`tests/contracts.test.ts`): Phase 02–03 stubs fail explicitly with `invalid_input`, `unverified_parameters`, or `not_implemented`.
- **Navigation, theme, and i18n checks** (`tests/routes.test.ts`, `tests/theme.test.ts`, `tests/i18n.test.ts`).
