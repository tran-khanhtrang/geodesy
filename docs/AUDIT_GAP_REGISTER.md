# Audit Gap Register — Phase 04A (`TLU Geodesy Lab`)

**Baseline Audited:** `main` @ `323b4ba` (`v0.0.5 — Web GIS & Survey Points`, `SP-0005`)  
**Audit Date:** 2026-12-11  
**Post-Remediation Version:** `0.0.5` *(retained honestly per `PROMPT_04A` §11 Release Gate; not promoted to `v0.1.0 — Academic Preview`)*  
**Severity Scale:**
- **`P0`**: Incorrect scientific result, silent data loss/corruption, security/privacy defect, or build/runtime blocker.
- **`P1`**: Missing mandatory feature, broken workflow, invalid source metadata, material regression, or open mandatory release gate.
- **`P2`**: Bounded usability, documentation, runtime hygiene, or maintainability gap.
- **`P3`**: Optional / out-of-scope suggestion.

---

## Summary Counts (Before vs. After Stage C Remediation)

| Priority | Total Identified | Actionable & Closed in Stage C | Remaining Open (External / Owner / Optional / Post-Fix Chrome Visual Check) |
|---|---:|---:|---|
| **P0** | **0** | 0 | **0** |
| **P1** | **6** | **4** (`GAP-001`, `GAP-002`*, `GAP-003`, `GAP-004`) | **2** (`GAP-008` real Windows 11 PC geolocation, `GAP-009` external multi-point `pyproj`/`cct` 3D ECEF) + post-fix Chrome visual check on `GAP-002` (`NOT RUN`) |
| **P2** | **5** | **3** (`GAP-005`, `GAP-006`, `GAP-007`*) | **2** (`GAP-010` optional QGIS & live OSM, `GAP-011` official department title & future release/QR authorization) |
| **P3** | **0** | 0 | **0** |
| **TOTAL** | **11** | **7** | **4 external/owner blockers** (`GAP-008`..`GAP-011`) |

*\*Note on post-fix Chrome QA: Automated post-remediation Chrome QA was `NOT RUN` because Chrome remote debugging (`chrome://inspect/#remote-debugging`) was disabled on the workstation during final verification; all 7 fixes are verified via `typecheck`, `lint`, `95/95` Vitest tests, clean production build (`dist/`), and independent Python 3.11 stdlib checks, while live visual confirmation on `http://localhost:4173/` is included in the Owner Acceptance Checklist.*

---

## Detailed Defect & Gap Log

### `GAP-001` — Observed Version Inconsistency (`v0.0.5` ↔ `v0.0.4`) on `localhost:4173`
- **Priority:** `P1` (`PROMPT_04A` §9.1 — Release & Version Integrity)
- **Initial Status:** `FAIL` (observed across owner preview screenshots; unhardened `vite preview` caching)
- **Root Cause (Reproduced Forensically):**
  1. Static audit of `src/` confirmed `src/app/version.ts` dynamically reads `package.json` (`0.0.5`) with **zero** hardcoded `0.0.4` literals in `src/`, and `dist/assets/index-DLMvr9Ym.js` embedded only `0.0.5 — Web GIS & Survey Points`.
  2. Git & runtime history showed `v0.0.4` (`85cf07b`) was served via `vite preview` on `http://localhost:4173/` immediately prior to `v0.0.5` (`bfb20ab`) starting on the same port `4173`, while `vite.config.ts` specified **no `Cache-Control` headers** on `preview`. An open browser tab / bfcache / cached `index.html` from the earlier `v0.0.4` preview session continued executing the prior bundle (`index-DZ0pujxo.js`), while a fresh tab loaded `v0.0.5`.
- **Stage C Fix & Changed Files:**
  - `vite.config.ts`: added `preview.headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }`.
  - `tests/architecture.test.ts`: added automated regression test asserting `preview.headers['Cache-Control']` and scanning all of `src/` for zero stale hardcoded version strings (`0.0.1`–`0.0.4`).
- **Regression Evidence:** `tests/architecture.test.ts` PASS, `tests/i18n.test.ts` PASS (`APP_VERSION === package.json.version === '0.0.5'`), fresh `npm run build` embeds `0.0.5` only.
- **Final Status:** **FIXED (Automated PASS; owner multi-tab preview refresh check listed in Owner Checklist)**

### `GAP-002` — Narrow Desktop Map Canvas with Excess Empty Margins (`1366×768` / `1920×1080`)
- **Priority:** `P1` (`PROMPT_04` §10, `PROMPT_04A` §9.2)
- **Initial Status:** `PARTIAL`
- **Root Cause & Reproduction:** `src/styles/app.css:382` constrained `.main-content` to `max-width: 1120px; margin: 0 auto;`, leaving >500 px of empty margins on `1920×1080` monitors and squeezing the OpenLayers map canvas to ~`416 px` wide when both side panels (`300px` + `320px`) were open. No expand/fullscreen control existed.
- **Stage C Fix & Changed Files:**
  - `src/app/App.tsx`: applied `main-content main-content--wide` exclusively when `routeId === 'map'`.
  - `src/styles/app.css`: added `.main-content--wide { max-width: none; padding: 0.95rem 1.25rem 1.5rem; }`, slimmed side panels to `272px minmax(0, 1fr) 296px`, updated desktop canvas height to `clamp(540px, 68vh, 760px)`, and added `.map-stage--expanded` / `:fullscreen` full-viewport rules (preserving stacked responsive layout at `<= 1220px` and `<= 820px`).
  - `src/features/map/MapScreen.tsx`: added accessible **Mở rộng bản đồ / Thu gọn bản đồ** button in toolbar and **Toàn khung / Thu gọn bản đồ** button in top-left map overlay controls (Fullscreen API with graceful CSS `.map-stage--expanded` fallback, `Escape` exit, and `controllerRef.current?.updateSize()` synchronization).
- **Regression Evidence:** `typecheck`, `lint`, `build` PASS; zero scientific changes. Post-fix Chrome multi-viewport pixel measurement (`1920×1080`, `1366×768`, `360×740`) `NOT RUN` (Chrome remote debugging unavailable).
- **Final Status:** **IMPLEMENTED — PARTIAL (Code/CSS/Build complete; awaiting visual check on `1366×768` & `1920×1080`)**

### `GAP-003` — Missing Deliberate Edit Workflow for Saved LineStrings/Polygons & Saved Points on Map
- **Priority:** `P1` (`PROMPT_04` §4, `PROMPT_04A` §8.1 & §8.2)
- **Initial Status:** `PARTIAL`
- **Root Cause & Reproduction:** `PointsScreen` supported editing saved Points, but neither `PointsScreen` nor `MapScreen` provided a deliberate Edit flow for saved `LineString`/`Polygon` records (recomputing metrics, rejecting bow-tie/degenerate edits while keeping existing geometry intact, invalidating synthetic/imported provenance flags when vertices change). `MapScreen` also lacked an Edit button for saved Points.
- **Stage C Fix & Changed Files:**
  - `src/core/gis/geometryMeasurement.ts`: added pure `updateSurveyGeometryRecord`, `formatWgs84VertexLines`, and `parseWgs84VertexLines` (supporting comma, semicolon with Vietnamese decimal comma, and whitespace separators). Validates name, vertices, and geometry via `measureSurveyGeometry`; returns error without mutating the existing record on bow-tie/degenerate/unsupported CRS (`EPSG:3857`) failures; invalidates `isSyntheticExample`/`importedOriginalId` and sets `provenance: 'map_draw'` only when vertices change.
  - `src/features/points/PointsScreen.tsx`: added deliberate **Sửa** button and inline Geometry Editor on the `Đường & Đa giác` tab.
  - `src/features/map/MapScreen.tsx`: added deliberate **Sửa điểm** and **Sửa hình học** inline forms inside the right Inspector panel with Cancel & Save controls.
  - `tests/gisCore.test.ts`: added unit tests verifying vertex parsing roundtrip, metadata-only edit preservation, vertex edit recomputation + provenance invalidation, bow-tie & `EPSG:3857` rejection leaving the original object unmodified, and `< 1e-12` Phase 03 ↔ Phase 04 cross-module measurement identity.
- **Regression Evidence:** `tests/gisCore.test.ts` (6/6 PASS), `typecheck`, `lint`, `build` PASS.
- **Final Status:** **FIXED (Automated PASS)**

### `GAP-004` — Misleading Dashboard `8 / 8` Count & Stale Phase 00/01 Copy
- **Priority:** `P1` (`PROMPT_04A` §4, §5, §9.3)
- **Initial Status:** `FAIL`
- **Root Cause & Reproduction:** `HomeScreen.tsx` rendered `8 / 8` (easily misread as 8/8 validated modules instead of 8 destinations), assigned identical `Phase 02 — Đã kiểm chứng PROJ 9.5.1` to `HelmertScreen` (which only has 1 independent ECEF benchmark), omitted pending owner PC check on Phase 04 badges, left stale Phase 01 learning copy in `PositioningScreen.tsx`, and left `"Phase 00"` copy in `src/shared/i18n/vi.ts`.
- **Stage C Fix & Changed Files:**
  - `src/features/home/HomeScreen.tsx`: replaced `8 / 8` with `8 phân hệ chức năng` and wired distinct honest status badges per module (`phase01ImplementedAwaitingOwnerCheck`, `phase02ValidatedActive`, `phase02HelmertLimited`, `phase03ValidatedActive`, `phase04Active`).
  - `src/shared/i18n/types.ts`, `src/shared/i18n/vi.ts`: added `phase02HelmertLimited: 'Phase 02 — Học thuật (1 mốc ECEF)'`, updated `phase04Active: 'Phase 04 — Web GIS cục bộ (Chờ nghiệm thu PC)'`, removed stale `"Phase 00"` strings.
  - `src/features/positioning/PositioningScreen.tsx`: updated learning note to direct users to `#/coordinate` for VN-2000 & map projections.
  - `tests/i18n.test.ts`: added regression assertions on updated badges and absence of stale Phase 00 copy.
- **Regression Evidence:** `tests/i18n.test.ts` (2/2 PASS), `typecheck`, `lint`, `build` PASS.
- **Final Status:** **FIXED (Automated PASS)**

### `GAP-005` — Helmert ECEF UI Sample Forced Inverse Direction Regardless of Selected Direction
- **Priority:** `P2` (`PROMPT_04A` §6.2)
- **Initial Status:** `PARTIAL`
- **Root Cause & Reproduction:** `src/features/helmert/HelmertScreen.tsx:127-131` always forced `setDirection('inverse')` and filled the WGS 84 ECEF sample even when the user selected `forward` (`VN-2000 → WGS 84`) to reproduce the independent `PROJ 9.5.1` VN-2000 ECEF benchmark.
- **Stage C Fix & Changed Files:**
  - `src/features/helmert/HelmertScreen.tsx`: added `SYNTHETIC_VN2000_ECEF` (`-1626910.9615855746, 5729407.884609878, 2274451.3683186006`) so `handleFillSyntheticSample()` fills the datum-matched sample for the currently active direction (`forward` → VN-2000 benchmark; `inverse` → WGS 84 sample) with dynamic button/example labeling.
- **Regression Evidence:** `tests/helmertKernel.test.ts` (9/9 PASS), `typecheck`, `lint`, `build` PASS.
- **Final Status:** **FIXED (Automated PASS)**

### `GAP-006` — Independent Separate-Language Exchange Inspection & Missing Form `name` Attributes
- **Priority:** `P2` (`PROMPT_04A` §8.3, §4)
- **Initial Status:** `PARTIAL`
- **Root Cause & Reproduction:** Exported CSV/GeoJSON/KML files had only been tested via TypeScript roundtrip tests, and 33 form inputs/selects/textareas across 8 Phase 02–03 components lacked `name` attributes (triggering DevTools accessibility advisories).
- **Stage C Fix & Changed Files:**
  - Added `name` attributes across all 8 Phase 02–03 components (`CoordinateScreen.tsx`, `HelmertScreen.tsx`, `ProjectionScreen.tsx`, `DirectPointTab.tsx`, `DistanceAzimuthTab.tsx`, `ElevationTab.tsx`, `MapSheetTab.tsx`, `PolygonTab.tsx`); automated Python scanner confirmed **`0` missing `name` attributes** across all of `src/features/`.
  - Executed independent Python 3.11 stdlib verification (`csv.DictReader`, `json.load` + RFC 7946 CCW shoelace check, `xml.etree.ElementTree`) on all 4 `samples/` files AND freshly generated live exports from `exportPointsToCsv` (`4` points), `exportFeaturesToGeoJson` (`6` features, CCW `area2 = 0.0002 > 0`), and `exportFeaturesToKml` (`6` Placemarks, `clampToGround` only) — all **PASS**. *(Explicitly separated from QGIS cross-check, which remains `NOT RUN`.)*
- **Final Status:** **FIXED (Automated & Independent Python Stdlib PASS)**

### `GAP-007` — OpenLayers Initial-Mount `0×0` Container Console Warning
- **Priority:** `P2` (`PROMPT_04A` §8.1, §11)
- **Initial Status:** `PARTIAL`
- **Root Cause & Reproduction:** OpenLayers `ol/Map.js` logged a harmless `[warn] No map visible because the map container's width or height are 0.` when `new Map({ target })` evaluated before layout CSS settled on `#/map` mount.
- **Stage C Fix & Changed Files:**
  - `src/platform/map/openLayersMapAdapter.ts`: constructed `new Map({ target: undefined })` and deferred initial `setTarget(targetElement)` via `requestAnimationFrame` gated on `offsetWidth > 0 && offsetHeight > 0` (cleanly cancelled on `dispose()`).
- **Regression Evidence:** `typecheck`, `lint`, `build` PASS; post-fix Chrome console check `NOT RUN` (Chrome remote debugging unavailable).
- **Final Status:** **FIXED IN CODE (Awaiting live Chrome console re-check)**

---

## Remaining Open External / Owner / Optional Blockers (Honest Escalation)

### `GAP-008` — Physical Windows 11 PC Live Geolocation (`REAL PC GEOLOCATION`) & Owner Manual Walkthrough
- **Priority:** `P1` (Mandatory Owner Gate — inherited from `SP-0002`, `SP-0004`, `SP-0005`)
- **Status:** **`NOT RUN / BLOCKED (OWNER ACTION REQUIRED)`**
- **Reason:** Requires the project owner to physically click **Lấy vị trí hiện tại** on Windows 11 Edge/Chrome without browser overrides or automated permission bypasses, and personally confirm manual desktop walkthrough & post-fix UI on `http://localhost:4173/`.
- **Release Gate Impact:** Blocks promoting to `v0.1.0 — Academic Preview`. Overall audit verdict stays **`PARTIAL / NOT READY`**, retaining **`v0.0.5`**.

### `GAP-009` — External Multi-Point 3D ECEF Benchmark Execution (`pyproj` / PROJ `cct`)
- **Priority:** `P1` (Independent Scientific Gate — `PROMPT_02` §8.2, `PROMPT_04A` §6.3)
- **Status:** **`NOT RUN / BLOCKED (EXTERNAL TOOL UNAVAILABLE)`**
- **Reason:** Workstation has Python `3.11.9` without `pyproj` (`ModuleNotFoundError: No module named 'pyproj'`) and no `cct`/`proj` CLI binary. The single previously supplied `pyproj 3.7.2 / PROJ 9.5.1` 3D ECEF benchmark (`VN-2000 → WGS 84`, exact 4-dp match) remains verified in `tests/helmertKernel.test.ts`, plus a new 3-point internal algebraic + roundtrip + horizontal `proj4` consistency test was added (clearly disclosed as internal consistency only, NOT independent external 3D PROJ validation). The single-point limitation warning and badge `Phase 02 — Học thuật (1 mốc ECEF)` remain in place.
- **Release Gate Impact:** Contributes to **`PARTIAL / NOT READY`** verdict.

### `GAP-010` — Optional QGIS Cross-Application Inspection & Optional Live OpenStreetMap Tile Check
- **Priority:** `P2` (Optional — `PROMPT_04` §8/§9, `PROMPT_04A` §8.1/§8.3)
- **Status:** **`NOT RUN`**
- **Reason:** QGIS is not installed on the workstation; online OSM tiles are deliberately disabled by default to uphold the zero-external-network guarantee during automated checks. Separate Python 3.11 stdlib structural inspection was executed and passed (`GAP-006`), without mislabeling it as QGIS validation.

### `GAP-011` — Official Department Wording & Future Public Release / QR Authorization
- **Priority:** `P2` (Academic Governance — `PROMPT_04A` §10)
- **Status:** **`NOT RUN (OWNER APPROVAL REQUIRED)`**
- **Reason:** Confirmation of the official department title (`Bộ môn Trắc địa – Bản đồ`, `Trường Đại học Thủy lợi`) and approval of any future public GitHub Release URL / QR code rest strictly with the project owner. Placeholders are preserved in `docs/CHAPTER_04_EVIDENCE.md`.

### `GAP-012` — Polygon Draw Completion Selection Overwritten by Trailing `singleclick` / `Mảnh F-48` (`SP-FIX-GIS-0001`)
- **Priority:** `P1` (Phase 04 Web GIS Interactive Workflow Defect)
- **Initial Status:** `FAIL` (Reproduced live on `http://localhost:4173/#/map` before fix)
- **Root Cause:** `OpenLayersMapController` initialized `Draw` without `stopClick: true`, allowing OpenLayers' ~250 ms delayed `singleclick` after Vertex-1 polygon closure (and single-click LineString completion) to fire in `pan_select` mode and overwrite the newly drawn geometry with `Mảnh F-48` (compounded by separate `selectedSheetCode` state and unconditional empty-click sheet classification).
- **Fix & Changed Files:** `src/platform/map/openLayersMapAdapter.ts` (`stopClick: true` + `DrawTrailingClickGuard`), `src/platform/map/drawClickGuard.ts`, `src/platform/map/mapTypes.ts`, `src/features/map/mapSelectionState.ts`, `src/features/map/MapScreen.tsx`, `tests/mapSelection.test.ts`.
- **Verification:** **17/17 files, 104/104 tests PASS**; live Chrome verification **`TC-01`–`TC-11` PASS** (`0` console errors); all 3 isolated distribution targets (`local-web`, `github-pages`, `android-web`) rebuilt & verified cleanly.
- **Final Status:** **FIXED (`SP-FIX-GIS-0001-POLYGON-SELECTION` — PASS)**
