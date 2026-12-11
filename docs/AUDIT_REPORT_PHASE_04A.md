# Phase 04A Comprehensive Audit & Gap Closure Report (`TLU Geodesy Lab`)

**Project:** TLU Geodesy Lab — Phòng thực hành Trắc địa  
**Codename:** Ỷ Thiên Kiếm — Tổng kiểm định (Phase 04A)  
**Audit Date:** 2026-12-11  
**Baseline Audited:** Branch `main` @ `323b4ba` (`v0.0.5 — Web GIS & Survey Points`, `SP-0005`)  
**Current Version (Retained):** **`0.0.5`** (`v0.0.5 — Web GIS & Survey Points`)  
**Proposed Savepoint:** `SP-0006-TLU-GEODESY-LAB-COMPREHENSIVE-AUDIT`  
**Overall Audit & Release Gate Verdict:** **`PARTIAL / NOT READY` for `v0.1.0 — Academic Preview`** *(all 7 actionable software/doc defects closed; version honestly retained at `0.0.5` pending owner physical Windows 11 PC geolocation, post-fix Chrome visual check, and external multi-point `pyproj`/`cct` 3D ECEF benchmark)*

---

## 1. Baseline Repository Snapshot & Prior Savepoint History

- **Local Toolchain Verified:** Windows 11 · Node.js `v24.12.0` · npm `11.6.2` · Python `3.11.9` (`pyproj` NOT installed; `cct`/`proj` CLI NOT installed; `qgis` NOT installed).
- **Source Prompt Traceability:** **100% Complete** — all 5 original authoritative prompt files (`PROMPT_00_TLU_GEODESY_LAB_WEB_FIRST.md`, `PROMPT_01`, `PROMPT_02`, `PROMPT_03`, `PROMPT_04`), both approved change requests (About/Dedication + single-point PROJ 9.5.1 ECEF benchmark), and `PROMPT_04A` were located and audited in full.
- **Verified Existing Savepoint Tags (Preserved Unmodified):**

| Savepoint Tag | Target Commit SHA | Version | Historical Status | Inherited Open Gates |
|---|---|---|---|---|
| `SP-0001-TLU-GEODESY-LAB-FOUNDATION` | `dedb18d` | `0.0.1` | `VALID` | None |
| `SP-0002-TLU-GEODESY-LAB-PC-GEOLOCATION` | `c83999f` | `0.0.2` | `PARTIAL` | Physical Windows 11 PC geolocation (`REAL PC GEOLOCATION`) |
| `SP-0003-TLU-GEODESY-LAB-COORDINATE-ENGINE` | `d269acb` | `0.0.3` | `PARTIAL` | Inherited Phase 01 PC check; single-point 3D ECEF scope (added at `192210d`); custom TM-3 deferred |
| `SP-0004-TLU-GEODESY-LAB-SURVEYING-CALCULATOR` | `85cf07b` | `0.0.4` | `PARTIAL` | Inherited Phase 01 PC check; owner manual PC walkthrough |
| `SP-0005-TLU-GEODESY-LAB-WEB-GIS` | `bfb20ab` | `0.0.5` | `PARTIAL` | Inherited Phase 01 PC check; owner manual walkthrough; optional QGIS & live OSM checks |

---

## 2. Requirements Coverage Summary (Before vs. After Phase 04A)

Reconciled programmatically from all **75 rows** in [`docs/AUDIT_REQUIREMENTS_MATRIX.md`](AUDIT_REQUIREMENTS_MATRIX.md) (`67` mandatory + `1` conditional + `1` optional + `6` deferred):

| Phase / Scope | Mandatory Total | PASS (Before) | PASS (After) | Fixed in Phase 04A | Remaining Mandatory (`PARTIAL` / `NOT RUN`) | Optional / Conditional | Deferred |
|---|---:|---:|---:|---:|---|---|---|
| **Phase 00 — Foundation** | 9 | 7 | **9** | 2 | **0** | 0 | 1 |
| **Phase 01 — Positioning** | 9 | 8 | **8** | 0 | **1 `NOT RUN`** (`P01-010`: real Windows 11 PC geolocation) | 1 (`PASS`) | 1 |
| **Phase 02 — Coordinate Engine** | 12 | 10 | **11** | 1 | **1 `NOT RUN`** (`P02-012`: external multi-point 3D ECEF `pyproj`/`cct`) | 0 | 2 |
| **Phase 03 — Calculator** | 11 | 10 | **10** | 0 | **1 `PARTIAL`** (`P03-011`: owner manual walkthrough) | 0 | 1 |
| **Phase 04 — Web GIS & Points** | 16 | 12 | **15** | 3 | **1 `PARTIAL`** (`P04-016`: wide map post-fix Chrome check) | 1 (`NOT RUN`) | 1 |
| **Cross-Phase Integration** | 10 | 7 | **9** | 2 | **1 `PARTIAL`** (`INT-009`: post-fix Chrome QA) | 0 | 0 |
| **TOTAL** | **67** | **54** | **62** | **8** | **5** (`3 PARTIAL`, `2 NOT RUN`, `0 FAIL`, `0 MISSING`) | **2** | **6** |

---

## 3. Root-Cause Findings & Implemented Remediations

Full defect tracking is maintained in [`docs/AUDIT_GAP_REGISTER.md`](AUDIT_GAP_REGISTER.md). Summary of key audit findings:

1. **Observed `v0.0.5` ↔ `v0.0.4` Inconsistency (`GAP-001` — P1, FIXED):**
   - **Forensic Diagnosis:** Zero stale `0.0.4` strings existed in `src/` or `dist/`. Both `v0.0.4` and `v0.0.5` had been previewed sequentially on `http://localhost:4173/` with no HTTP `Cache-Control` headers in `vite.config.ts`, allowing an open tab / bfcache / cached `index.html` to keep serving the prior `v0.0.4` bundle while a fresh tab loaded `v0.0.5`.
   - **Fix:** Added `preview.headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate' }` in `vite.config.ts` and an automated static guard in `tests/architecture.test.ts` verifying preview headers and zero stale hardcoded versions in `src/`.
2. **Narrow Desktop Map Canvas (`GAP-002` — P1, IMPLEMENTED / AWAITING VISUAL CHECK):**
   - **Diagnosis:** `.main-content { max-width: 1120px; }` left >500 px of empty margin on `1920×1080` displays and compressed the OpenLayers canvas to ~`416 px` when both side panels were open.
   - **Fix:** Applied `.main-content--wide` (`max-width: none`) exclusively on `#/map` in `src/app/App.tsx`, slimmed desktop side panels to `272px / 1fr / 296px` with `clamp(540px, 68vh, 760px)` viewport height in `src/styles/app.css`, and added an accessible **Mở rộng bản đồ / Thu gọn bản đồ** toggle (Fullscreen API + CSS `.map-stage--expanded` fallback + `Escape` exit + `controller.updateSize()`) in `src/features/map/MapScreen.tsx`. No scientific code changed.
3. **Missing Deliberate Edit Flow for Saved Geometries & Saved Map Points (`GAP-003` — P1, FIXED):**
   - **Fix:** Implemented pure `updateSurveyGeometryRecord`, `formatWgs84VertexLines`, and `parseWgs84VertexLines` in `src/core/gis/geometryMeasurement.ts`; added inline deliberate **Sửa** / **Sửa hình học** / **Sửa điểm** forms with Cancel & Save to both `PointsScreen.tsx` and `MapScreen.tsx`. Invalid edits (bow-tie self-intersection, missing vertices, `EPSG:3857` planar mode) are rejected cleanly without mutating the saved record; vertex changes recompute metrics and invalidate synthetic/imported provenance flags.
4. **Honest Dashboard Counts & Stale Copy (`GAP-004` — P1, FIXED):**
   - Replaced `8 / 8` with `8 phân hệ chức năng`, separated `Phase 02 — Học thuật (1 mốc ECEF)` from 2D PROJ-verified modules, noted `(Chờ nghiệm thu PC)` on Phase 04 cards, removed stale `"Phase 00"` copy in `src/shared/i18n/vi.ts`, and updated Phase 01 learning copy in `PositioningScreen.tsx`.
5. **Helmert UI Sample Direction Alignment (`GAP-005` — P2, FIXED):**
   - `HelmertScreen.tsx` now fills the VN-2000 ECEF benchmark (`-1626910.9616, 5729407.8846, 2274451.3683`) when `forward` (`VN-2000 → WGS 84`) is selected and the WGS 84 ECEF sample when `inverse` is selected.
6. **Independent Exchange Inspection & Form Accessibility (`GAP-006` — P2, FIXED):**
   - Added missing `name` attributes across all 33 remaining Phase 02–03 form controls (verified `0` missing across `src/features/`).
   - Verified all 4 `samples/` files and freshly generated CSV/GeoJSON/KML exports via independent Python 3.11 stdlib parsers (`csv.DictReader`, `json.load` + RFC 7946 CCW shoelace `area2 = 0.0002 > 0`, `xml.etree.ElementTree` KML 2.2 `clampToGround`).
7. **OpenLayers Initial-Mount `0×0` Warning (`GAP-007` — P2, FIXED IN CODE):**
   - Deferred initial `map.setTarget()` in `src/platform/map/openLayersMapAdapter.ts` via `requestAnimationFrame` gated on `offsetWidth > 0 && offsetHeight > 0` (cancelled on `dispose()`).

---

## 4. Architecture, Dependency, License & Security Review

- **Architecture Integrity:** Zero new dependencies introduced (`package.json` runtime dependencies unchanged: `react@19.3.1`, `react-dom@19.3.1`, `proj4@2.23.0`, `geographiclib-geodesic@2.2.0`, `ol@10.11.0`). Pure boundary check (`tests/architecture.test.ts`) confirms zero React/DOM/browser/OL imports in `src/domain/` and `src/core/`, strict single-file engine isolation, and zero PWA/Capacitor/Turf dependencies.
- **License Audit (Verified directly from `node_modules/*/package.json`):**
  - Original code: **MIT** (`LICENSE`, Copyright 2026 Khanh-Trang Tran).
  - Runtime dependencies: `react@19.3.1` (**MIT**), `react-dom@19.3.1` (**MIT**), `proj4@2.23.0` (**MIT**), `geographiclib-geodesic@2.2.0` (**MIT**), `ol@10.11.0` (**BSD-2-Clause**).
- **Security & Privacy Audit:**
  - `tests/architecture.test.ts` confirms `0` occurrences of `innerHTML`, `dangerouslySetInnerHTML`, `eval(`, `new Function`, `fetch(`, or `XMLHttpRequest` anywhere in `src/`.
  - `npm audit --offline`: **`found 0 vulnerabilities`** *(note: offline lockfile check only; online npm advisory registry not queried)*.
  - Zero telemetry, zero analytics, zero automatic geolocation requests, zero external requests on load (OSM opt-in only), CSV formula-injection neutralization on text cells preserving negative numbers, GeoJSON prototype-pollution guard, and KML XXE/DOCTYPE/NetworkLink/HTML blocking all verified via automated tests.
  - Zero personal/real coordinates tracked in source, tests, docs, or `samples/`.

---

## 5. Verification Evidence (Strict Separation of Evidence Types)

| Verification Layer | Command / Method | Exit / Result | Scope & Limitations |
|---|---|---|---|
| **TypeScript strict check** | `npm run typecheck` | Exit `0` (**PASS**) | Both `tsconfig.app.json` & `tsconfig.node.json` |
| **ESLint static check** | `npm run lint` | Exit `0` (**PASS**) | `0` errors, `0` warnings |
| **Automated Unit & Regression** | `npm test` (Vitest `5.1.2`) | Exit `0` (**15/15 files, 95/95 tests PASS**) | Includes mocked positioning, mocked IndexedDB, PROJ 9.5.1 static fixtures, Phase 03↔04 `< 1e-12` cross-check, geometry edit/bow-tie preservation, security & preview header checks |
| **Production Build** | `npm run build` (Vite `8.4.2`) | Exit `0` (**PASS**, `2.29s`) | `index-DC5czXD_.js` `722.65 kB` (gzip `208.89 kB`), lazy `MapScreen-oGr99ve3.js` `434.51 kB` (gzip `121.37 kB`), `index-DhI5BOFJ.css` `31.45 kB`, `MapScreen-c_1sG1-7.css` `5.26 kB` |
| **Independent Python Stdlib Check** | Python `3.11.9` (`csv`, `json`, `ElementTree`) | Exit `0` (**PASS**) | Verified all 4 `samples/` + freshly generated CSV/GeoJSON/KML exports. **Not** QGIS validation |
| **Baseline Real-Browser Chrome QA** | Phase 04 Chrome on `http://localhost:4173/` (synthetic data) | **PASS** (baseline `v0.0.5`) | Verified real browser IndexedDB reload (`5` pts + `2` geoms), `0` console errors, `0` external requests, `360×740` mobile |
| **Post-Fix Real-Browser Chrome QA** | Chrome remote debugging on rebuilt `http://localhost:4173/` | **`NOT RUN`** | Chrome remote debugging was disabled on workstation (`DevToolsActivePort` unavailable); visual confirmation of `GAP-002`, `GAP-003`, `GAP-007` moved to Owner Checklist |
| **Physical Windows 11 PC Geolocation** | Owner real browser click without overrides | **`NOT RUN`** (`GAP-008`) | Mandatory owner hardware/permission check |
| **External Multi-Point 3D ECEF PROJ** | `pyproj` / PROJ `cct` CLI | **`NOT RUN`** (`GAP-009`) | Tools not installed on workstation; 1 external PROJ 9.5.1 benchmark + 3-point internal algebraic test pass |
| **Optional QGIS & Live OSM Checks** | External QGIS Desktop / live OSM tiles | **`NOT RUN`** (`GAP-010`) | QGIS not installed; OSM disabled by default |

---

## 6. Owner Acceptance Checklist (Windows 11 PC — Safe Isolated Steps)

Run locally from `tlu-geodesy-lab/`:
```powershell
npm ci
npm run build
npm run preview
```
Open **`http://localhost:4173/`** in Microsoft Edge or Google Chrome (fresh tab / profile):

1. **Version & Dashboard Check (`GAP-001`, `GAP-004`):** Confirm `v0.0.5 — Web GIS & Survey Points` across `#/`, `#/map`, `#/points`, `#/about`, after `F5` reload, and in a second tab; confirm dashboard shows `8 phân hệ chức năng` and honest per-module badges.
2. **Physical Windows 11 PC Geolocation (`GAP-008` — Mandatory Gate):**
   - Open `#/positioning`. Confirm **no** permission popup appeared automatically.
   - Click **Lấy vị trí hiện tại** and grant Windows/browser permission.
   - Verify success state (coordinates, DMS, reported horizontal accuracy, timestamp) — record PASS/FAIL only (**do NOT commit or share personal coordinates**).
3. **Desktop Wide Map Layout & Expand Toggle (`GAP-002`, `GAP-007`):**
   - Open `#/map` on `1366×768` and/or `1920×1080`. Confirm generous map canvas width, clean panel collapse (**Ẩn bảng lớp** / **Ẩn chi tiết**), **Mở rộng bản đồ / Thu gọn bản đồ** (`Esc` exits cleanly), and `0` console errors/warnings in DevTools.
4. **Saved Geometry Edit, Bow-Tie Rejection & Real IndexedDB Reload (`GAP-003`):**
   - Click **Nạp dữ liệu thực hành mẫu** → **Lưu bộ mẫu vào máy**.
   - On `#/points` → tab **Đường & Đa giác** → click **Sửa** on the demo polygon → enter bow-tie vertices (`21.0, 105.0` / `21.01, 105.01` / `21.01, 105.0` / `21.0, 105.01`) → confirm rejection without altering the saved area (`1151091.712 m²`).
   - Edit name/vertices validly → save → press **`F5` reload** on `http://localhost:4173/#/points` → confirm saved points & edited geometry persist cleanly.
5. **Optional Checks (`GAP-009`, `GAP-010`, `GAP-011`):**
   - Optional: enable OpenStreetMap after reading privacy notice to smoke-test live tiles.
   - Optional: export GeoJSON/KML/CSV from `#/points` and open in QGIS Desktop.
   - Optional (for `v0.1.0` full 3D ECEF sign-off): execute multi-point `pyproj`/`cct` verification script in an environment with PROJ installed.
   - Academic wording review: confirm exact department wording (`Bộ môn Trắc địa – Bản đồ`, `Trường Đại học Thủy lợi`) and future GitHub Release URL / QR authorization before any public release.

---

## 7. Final Release Gate Decision

- **Per-Phase Verdicts:**
  - **Phase 00 (Foundation):** **`VALID`** (`9/9` mandatory PASS)
  - **Phase 01 (PC Geolocation):** **`PARTIAL`** (`8/9` mandatory PASS; `REAL PC GEOLOCATION` awaiting owner)
  - **Phase 02 (Coordinate Engine):** **`PARTIAL`** (`11/12` mandatory PASS; external multi-point 3D ECEF `NOT RUN`, single PROJ 9.5.1 ECEF benchmark PASS)
  - **Phase 03 (Surveying Calculator):** **`PARTIAL`** (`10/11` mandatory PASS; owner manual walkthrough open)
  - **Phase 04 (Web GIS & Points):** **`PARTIAL`** (`15/16` mandatory PASS; post-fix Chrome visual check of wide layout awaiting Chrome/owner)
  - **Cross-Phase Integration:** **`PARTIAL`** (`9/10` mandatory PASS; post-fix Chrome QA `NOT RUN`)
- **Overall Verdict:** **`PARTIAL / NOT READY` for `v0.1.0 — Academic Preview`**.
- **Version Policy Applied:** Retained **`v0.0.5 — Web GIS & Survey Points`** (`package.json: "0.0.5"`). Do **not** advance to Phase 05 (PWA), Phase 06 (Capacitor/Android), or Phase 07 until the owner completes the checklist above and explicitly authorizes the next phase.
