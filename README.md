# TLU Geodesy Lab — Phòng thực hành Trắc địa

**Version:** `0.0.5` (`v0.0.5 — Web GIS & Survey Points`, dynamically loaded from `package.json`)  
**Author:** Trần Khánh Trang (Khanh-Trang Tran)  
**Initiated:** 10/12/2026  
**Architecture:** PC-first / Web-first / Android & iOS-ready  
**License:** MIT (for original project code; see [Third-Party Dependency Notices](#third-party-dependency-notices))  
**Purpose:** Independent, non-commercial educational software  
**Repository:** https://github.com/tran-khanhtrang/geodesy

> TLU Geodesy Lab is a lightweight web-first toolkit for learning and practicing geodesy. It is an independent, non-commercial educational project initiated on 10/12/2026 by Trần Khánh Trang (Khanh-Trang Tran), inspired by the Geodesy course taught by Assoc. Prof. Dr. Bui Thi Kien Trinh (PGS.TS. Bùi Thị Kiên Trinh), Department of Geodesy and Cartography (Bộ môn Trắc địa – Bản đồ), Thuyloi University (Trường Đại học Thủy lợi), Vietnam.
>
> The project starts as a PC browser application and is designed for future mobile packaging with a shared pure-TypeScript geodesy engine. It connects classroom knowledge with executable, reproducible software. This is a personal educational project, not an official software product of Thuyloi University.
>
> *Learning Geodesy through Software Engineering.*  
> *Học Trắc địa thông qua kỹ nghệ phần mềm.*

---

## Academic Dedication — Lời tri ân học thuật

> *“Chân thành cảm ơn cô Bùi Thị Kiên Trinh và Bộ môn Trắc địa – Bản đồ, với lòng biết ơn và sự trân trọng những kiến thức được truyền dạy.”*

- **Lecturer:** PGS.TS. Bùi Thị Kiên Trinh
- **Course:** Trắc địa (Geodesy)
- **Department:** Bộ môn Trắc địa – Bản đồ
- **University:** Trường Đại học Thủy lợi (Thuyloi University)

---

## Independent Project & Scientific Disclaimer

- **Dự án học tập cá nhân độc lập, phi thương mại — không phải sản phẩm chính thức của Trường Đại học Thủy lợi.**
- This toolkit is developed independently for study and practice. It does **not** imply official university endorsement or lecturer participation in software development, and does **not** use official university logos or copy proprietary code, branding, or UI assets.
- **Educational Scope Only:** Computational agreement against `pyproj 3.7.2 / PROJ 9.5.1` verifies numerical equivalence on synthetic inputs and does **not** certify official cadastral compliance, national surveying accuracy, or field GNSS accuracy (`EPSG:6960` carries an EPSG-stated 1 m datum accuracy).

---

## Key Capabilities & Scientific Safeguards (`v0.0.5`)

- **All 8 core destinations active** in a clean Vietnamese-first (`vi`) Light/Dark/System responsive UI (`1440px` desktop down to `360px` mobile), plus a dedicated About & Academic Dedication page (`#/about`).
- **Pure TypeScript mathematical core (`src/domain/`, `src/core/`):** Zero React, DOM, browser API, or OpenLayers imports; third-party engines are strictly isolated behind adapters (`proj4Adapter.ts`, `geodesicAdapter.ts`, `openLayersMapAdapter.ts`).
- **Privacy & Local-First by Default:** Zero backend, zero telemetry, zero automatic geolocation prompts on load, and **zero external network requests** when opening the app or the Map screen (`Không nền — chỉ dữ liệu cục bộ` by default; online OpenStreetMap tiles require explicit user opt-in after privacy disclosure).
- **Strict Display vs. Surveying Separation:** `EPSG:3857` (Web Mercator) is confined strictly to map rendering (`±85.05112878°` bounds); all distances, azimuths, perimeters, and areas compute on the WGS 84 ellipsoid (`geographiclib-geodesic`) or explicitly converted Phase 02 projected CRSs — never in Web Mercator.
- **Safe Local Persistence & Interchange:** Native browser IndexedDB (`tlu_geodesy_lab_survey_db`) with non-destructive schema migration, atomic batch imports, and memory fallback, plus zero-dependency local RFC 4180 CSV (spreadsheet formula-injection protection without altering negative numbers), RFC 7946 GeoJSON (CCW exterior rings), and allowlisted KML 2.2 (blocking XXE, `NetworkLink`, remote icons, KMZ, and HTML/scripts).

---

## Prerequisites (Windows 11 PC / Desktop Browser)

Verified local toolchain (Phases 00–04):

- **OS:** Windows 11 (or any desktop OS running a modern Chromium/Edge/Firefox browser)
- **Node.js:** `^22.12.0 || >=24.0.0` (verified on Node.js `v24.12.0`)
- **npm:** `11.x` (verified on npm `11.6.2`)
- **Browser:** Microsoft Edge or Google Chrome (modern desktop browser)
- **Android SDK / JDK / Gradle / Capacitor:** **NOT required** for Web Phases 00–04 (deferred to Phase 06).

---

## Quick Start (PowerShell)

Clone the repository and run all commands from the project root:

```powershell
git clone https://github.com/tran-khanhtrang/geodesy.git
cd geodesy

node --version
npm --version

# Clean reproducible install using the committed lockfile
npm ci

# Static type checking, linting, and automated unit tests (16 files / 99 tests)
npm run typecheck
npm run lint
npm test

# Channel-isolated production builds (see docs/distribution/BUILD_GUIDE.md)
npm run build:local         # local-web -> dist/local/ (alias: npm run build)
npm run build:web           # github-pages (/geodesy/) -> dist/web/
npm run build:android:web   # android-web (./, web bundle only) -> dist/android-web/

# Local development server (localhost only, default http://localhost:5173/)
npm run dev

# Local production preview servers (loopback only, distinct ports)
npm run preview:local       # http://localhost:4173/ (alias: npm run preview)
npm run preview:web         # http://localhost:4174/geodesy/
npm run preview:android:web # http://localhost:4175/ (browser smoke only)
```

> If Windows PowerShell execution policy restricts `npm`, substitute `npm.cmd` (e.g., `npm.cmd ci`, `npm.cmd run preview`) without altering system execution policy.

### GitHub Pages Static Deployment & QR Code

- **Workflow:** `.github/workflows/deploy-pages.yml` (runs `npm ci`, `typecheck`, `lint`, `test`, `build`, and deploys `dist/` with `public/.nojekyll` via `actions/deploy-pages@v4`).
- **Expected HTTPS URL:** `https://tran-khanhtrang.github.io/geodesy/` *(active after enabling **Settings → Pages → Source: GitHub Actions** on the repository; requires Public visibility on free GitHub personal accounts or GitHub Pro/Education for Private repos)*.
- **Verified QR Code Assets (decoded via OpenCV to exact URL above):**
  - [docs/qr/tlu-geodesy-lab-pages-qr.png](docs/qr/tlu-geodesy-lab-pages-qr.png) (`820×820 px`, high-DPI print-ready PNG)
  - [docs/qr/tlu-geodesy-lab-pages-qr.svg](docs/qr/tlu-geodesy-lab-pages-qr.svg) (vector SVG)

---

## Current Feature Status (Phase 04 — `v0.0.5`)

| # | Module (Vietnamese) | Route | Current Status | Notes / Open Gates |
|---|---|---|---|---|
| 0 | Tổng quan (Home) | `#/` | **Implemented** (dashboard shell, 8 cards) | Phase 00 (Verified) |
| 1 | Định vị (GPS/GNSS) | `#/positioning` | **Implemented (Phase 01 + 04 handoff):** Browser Geolocation, DD↔DMS, manual entry, in-memory handoff to Coordinate & Map | **Open owner check:** physical Windows 11 PC location (`REAL PC GEOLOCATION`, inherited from `SP-0002`) |
| 2 | Chuyển đổi tọa độ | `#/coordinate` | **Implemented (Phase 02 + 04 handoff):** 8 EPSG presets, `EPSG:6960`, forward/inverse, step trace, `5897` vs `3405` comparison, **Đưa lên bản đồ** | Verified vs 10 `PROJ 9.5.1` fixtures |
| 3 | Tham số phép chiếu | `#/projection` | **Implemented (Phase 02):** Read-only inspector for 8 presets, 3° TM vs 6° UTM comparison | Custom CM (`CUSTOM`) deferred pending PROJ fixtures |
| 4 | Chuyển đổi 7 tham số | `#/helmert` | **Implemented (Phase 02):** Raw `EPSG:6960` (`Coordinate Frame`) vs normalized `+towgs84` (`Position Vector`) inspector + educational ECEF 3D calculator | 1 independent `PROJ 9.5.1` ECEF benchmark verified (single-point scope) |
| 5 | Bản đồ | `#/map` | **Implemented (Phase 04):** Lazy-loaded OpenLayers (`ol@10.11.0`) local-first map (zero network by default), opt-in OSM with privacy notice & attribution, 7 toggleable layers, densified VN-2000 1:1,000,000 sheet overlay (`B–F × 47–50` via `EPSG:6960`), point/line/polygon drawing & Phase 03 WGS 84 / projected measurements, synthetic demo preview | Owner PC walkthrough & optional live OSM check open |
| 6 | Tính toán trắc địa | `#/calculator` | **Implemented (Phase 03 + 04 handoff):** 5 tabs — 1:1,000,000 map sheets (QCVN 75:2023 Appendix F + schematic SVG + reverse lookup), planar/WGS 84 distance & azimuth, planar/geodesic polygon, shared-reference elevation, planar/WGS 84 direct point + **Đưa lên bản đồ** | Verified vs `PROJ 9.5.1` & analytical fixtures |
| 7 | Quản lý điểm đo | `#/points` | **Implemented (Phase 04):** Local IndexedDB storage (`tlu_geodesy_lab_survey_db` + memory fallback), CRUD, search/filter/sort, locate on map, separate point & geometry stores, local CSV (RFC 4180), GeoJSON (RFC 7946), and restricted KML 2.2 import/export | Real-browser reload persistence verified; optional QGIS cross-check `NOT RUN` |
| 8 | Cài đặt | `#/settings` | **Partial:** Light/Dark/System theme + link to dedicated About page (`#/about`); default CRS/units/English UI deferred | Later phases |
| — | Giới thiệu & Lời tri ân (About) | `#/about` | **Implemented:** Dedicated About page accessible from Settings and Footer, dynamic version from `package.json`, academic dedication & disclaimer | Verified |

---

## Verification Summary & Open Gates (`v0.0.5` — Phase 04A Audited)

- **Automated Checks:** `npm run typecheck`, `npm run lint`, `npm test` (**15 test files / 95 tests PASS**), `npm run build`, and `npm audit --offline` (`0` vulnerabilities) all exit `0`.
- **Independent Reference Agreement:**
  - Phase 02 2D transformations vs `pyproj 3.7.2 / PROJ 9.5.1`: max projected residual `4.479e-9 m`, max inverse residual `7.818e-9°`.
  - Phase 02 3D ECEF `EPSG:6960` (`VN-2000 → WGS 84`): exact 4-decimal match (`0.0000 m`, single-point scope; plus 3-point internal algebraic/proj4 consistency check).
  - Phase 03/04 WGS 84 geodesics vs `pyproj Geod(WGS84)`: `0.000e+0 m` inverse distance / polygon area residuals, `9.095e-13 m` polygon perimeter residual, `< 1e-12` Phase 03 ↔ Phase 04 identity.
  - Phase 04 analytical Web Mercator (`R = 6378137 m`): `0.000e+0 m` forward residual, `< 1e-13°` inverse roundtrip.
  - Phase 04A independent Python 3.11 stdlib inspection (`csv`, `json` + RFC 7946 CCW shoelace, `xml.etree.ElementTree`) of `samples/` & freshly exported CSV/GeoJSON/KML: **PASS** *(distinct from QGIS, which remains `NOT RUN`)*.
- **Real-Browser Chrome QA:** Baseline Phase 04 Chrome QA on `http://localhost:4173/` (synthetic inputs only) **PASS** (`0` console errors, `0` failed requests, `0` external requests, real IndexedDB reload persistence verified); post-remediation Chrome visual check after Phase 04A layout/edit fixes is **`NOT RUN`** (Chrome remote debugging disabled) and included in the Owner Acceptance Checklist.
- **Transparently Disclosed Open Items (`SP-0006` status: `PARTIAL`, retaining `v0.0.5`):**
  1. Physical Windows 11 PC live geolocation check (`REAL PC GEOLOCATION` — inherited from Phase 01).
  2. External multi-point `pyproj` / PROJ `cct` 3D ECEF benchmark (`pyproj`/`cct` not installed on workstation).
  3. Owner Windows 11 walkthrough & post-fix visual confirmation of wide `#/map` layout and saved geometry editing on `http://localhost:4173/`.
  4. Optional independent QGIS inspection & optional live OpenStreetMap tile smoke test (`NOT RUN`).

---

## Synthetic Practice Sample Files (`samples/`)

Safe synthetic educational files (no personal or surveyed field coordinates) are ready for local import practice in `#/map` and `#/points`:

- [samples/README.md](samples/README.md) — Overview of sample files
- [samples/sample_points_wgs84.csv](samples/sample_points_wgs84.csv) — WGS 84 synthetic Points A & B
- [samples/sample_points_vn2000_5897.csv](samples/sample_points_vn2000_5897.csv) — VN-2000 TM-3 (`EPSG:5897`) PROJ 9.5.1 fixture
- [samples/sample_features_wgs84.geojson](samples/sample_features_wgs84.geojson) — RFC 7946 Points, Line A–B & Polygon
- [samples/sample_features_wgs84.kml](samples/sample_features_wgs84.kml) — Restricted KML 2.2 2D `clampToGround` sample

---

## Third-Party Dependency Notices

Original source code in this repository is intended under the **MIT License**. Runtime third-party libraries remain under their own licenses and are **not** relicensed:

- `react@19.3.1`, `react-dom@19.3.1` — MIT
- `proj4@2.23.0` — MIT
- `geographiclib-geodesic@2.2.0` — MIT
- `ol@10.11.0` (OpenLayers) — **BSD-2-Clause** (© OpenLayers contributors)

---

## Project Documentation

- [docs/USER_GUIDE.md](docs/USER_GUIDE.md) — Concise Vietnamese user guide for all 8 modules
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Web-first architecture, layer boundaries, and future Android path
- [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) — Functional scope, acceptance criteria, and explicit non-goals
- [docs/GEODESY_NOTES.md](docs/GEODESY_NOTES.md) — Living course notebook with explicit verification status
- [docs/ROADMAP.md](docs/ROADMAP.md) — Phases 00–07 and owner approval gates
- [docs/VALIDATION_PLAN.md](docs/VALIDATION_PLAN.md) — Authoritative benchmark & numerical verification plan
- [docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md) — Observed Phase 02–04A verification report & limitations
- [docs/AUDIT_REQUIREMENTS_MATRIX.md](docs/AUDIT_REQUIREMENTS_MATRIX.md) — Phase 04A exhaustive requirements traceability matrix (75 rows)
- [docs/AUDIT_GAP_REGISTER.md](docs/AUDIT_GAP_REGISTER.md) — Phase 04A defect register (`GAP-001`–`GAP-011`) & resolutions
- [docs/AUDIT_REPORT_PHASE_04A.md](docs/AUDIT_REPORT_PHASE_04A.md) — Phase 04A comprehensive audit report, owner checklist & release gate decision
- [docs/distribution/ARCHITECTURE.md](docs/distribution/ARCHITECTURE.md) — Multi-platform build & distribution isolation architecture (`DISTRIBUTION 00`)
- [docs/distribution/BUILD_GUIDE.md](docs/distribution/BUILD_GUIDE.md) — Windows PC channel build & local preview guide (`local-web`, `github-pages`, `android-web`)
- [docs/distribution/RELEASE_REGISTRY.md](docs/distribution/RELEASE_REGISTRY.md) — Per-channel release state, immutable-ref policy & rollback procedure
- [docs/distribution/VALIDATION_REPORT.md](docs/distribution/VALIDATION_REPORT.md) — Multi-target isolation, SHA-256 & multi-port Chrome smoke verification report
- [docs/CHAPTER_04_EVIDENCE.md](docs/CHAPTER_04_EVIDENCE.md) — Vietnamese reproducible examples, Chapter 4 report evidence guide & handover checklist
- [docs/DECISIONS.md](docs/DECISIONS.md) — Architectural Decision Records (ADRs)
- [CHANGELOG.md](CHANGELOG.md) — Version history

---

## Roadmap Summary

- **Phase 00 (Completed — `SP-0001` `VALID`):** PC/Web Foundation.
- **Phase 01 (Implemented — `v0.0.2`, `SP-0002` `PARTIAL`):** Geographic Coordinates & PC Browser Geolocation (awaiting owner real Windows 11 PC location verification).
- **Phase 02 (Implemented — `v0.0.3`, `SP-0003` `PARTIAL`):** Coordinate Engine (`proj4@2.23.0`, 8 CRS presets, `EPSG:6960`, PROJ 9.5.1 2D + single-point 3D ECEF verification).
- **Phase 03 (Implemented — `v0.0.4`, `SP-0004` `PARTIAL`):** Surveying Calculator (5 operational tabs, QCVN 75 1:1M sheets, `geographiclib-geodesic@2.2.0`).
- **Phase 04 (Implemented — `v0.0.5`, `SP-0005` `PARTIAL`):** Web GIS & Survey Points (`ol@10.11.0`, local-only default map + opt-in OSM, VN-2000 1:1M sheet overlay, IndexedDB persistence, CSV/GeoJSON/KML local import/export, cross-module handoffs).
- **Phase 04A (Audited — `v0.0.5` retained, `SP-0006` `PARTIAL`):** Comprehensive Audit & Gap Closure (7 actionable defects closed, 15/15 test suites / 95/95 tests PASS, full-width `#/map` + expand toggle, saved geometry editing, honest badges, no-cache preview headers; `v0.1.0 — Academic Preview` held until owner acceptance & multi-point 3D ECEF gates pass).
- **Phase 05:** PWA / Mobile Web (installability, offline shell/calculation; offline maps evaluated separately).
- **Phase 06:** Android Packaging via Capacitor (`webDir: dist`, reserved ID `vn.khanhtrang.tlugeodesylab`).
- **Phase 07:** Optional research extensions (hydrology / remote sensing).
