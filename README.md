# TLU Geodesy Lab — Phòng thực hành Trắc địa

**Version:** `0.0.5` (`v0.0.5 — Web GIS & Survey Points`, dynamically loaded from `package.json`)  
**Author:** Trần Khánh Trang (Khanh-Trang Tran)  
**Initiated:** 10/12/2026  
**Architecture:** PC-first / Web-first / Mobile-ready  
**License:** MIT (for original project code; see Third-Party Notices below)  
**Purpose:** Independent, non-commercial educational software

> TLU Geodesy Lab is a lightweight web-first toolkit for learning and practicing geodesy. It is an independent, non-commercial educational project initiated on 10/12/2026 by Trần Khánh Trang (Khanh-Trang Tran), inspired by the Geodesy course taught by Assoc. Prof. Dr. Bui Thi Kien Trinh (PGS.TS. Bùi Thị Kiên Trinh), Department of Geodesy and Cartography (Bộ môn Trắc địa – Bản đồ), Thuyloi University (Trường Đại học Thủy lợi), Vietnam.
>
> The project starts as a PC browser application and is designed for future mobile packaging with a shared TypeScript geodesy engine. It connects classroom knowledge with executable, reproducible software. This is a personal educational project, not an official software product of Thuyloi University.
>
> *Learning Geodesy through Software Engineering.*  
> *Học Trắc địa thông qua kỹ nghệ phần mềm.*

---

## Academic Dedication — Lời tri ân học thuật

> *“Kính tặng cô Bùi Thị Kiên Trinh và Bộ môn Trắc địa – Bản đồ, với lòng biết ơn và sự trân trọng những kiến thức được truyền dạy.”*

- **Lecturer:** PGS.TS. Bùi Thị Kiên Trinh
- **Course:** Trắc địa (Geodesy)
- **Department:** Bộ môn Trắc địa – Bản đồ
- **University:** Trường Đại học Thủy lợi (Thuyloi University)

---

## Independent Project Disclaimer

- **Dự án học tập cá nhân độc lập, phi thương mại — không phải sản phẩm chính thức của Trường Đại học Thủy lợi.**
- This toolkit is developed independently for study and practice. It does **not** imply official university endorsement or lecturer participation in software development, and does **not** use official university logos or copy proprietary code, branding, or UI assets.

---

## Prerequisites (Windows 11 PC)

Verified local toolchain for Phase 00:

- **OS:** Windows 11 (or any desktop OS running a modern Chromium/Edge/Firefox browser)
- **Node.js:** `^22.12.0 || >=24.0.0` (verified on Node.js `v24.12.0`)
- **npm:** `11.x` (verified on npm `11.6.2`)
- **Browser:** Microsoft Edge or Google Chrome (modern desktop browser)
- **Android SDK / JDK / Gradle / Capacitor:** **NOT required** in Phase 00 (deferred to Phase 06).

---

## Quick Start (PowerShell)

Run all commands from the `tlu-geodesy-lab/` directory:

```powershell
node --version
npm --version

# Clean reproducible install using the committed lockfile
npm ci

# Static type checking, linting, and unit tests
npm run typecheck
npm run lint
npm test

# Production static web build (outputs dist/)
npm run build

# Local development server (localhost only, default http://localhost:5173)
npm run dev

# Local production preview server (localhost only, default http://localhost:4173)
npm run preview
```

> If Windows PowerShell execution policy restricts `npm`, substitute `npm.cmd` (e.g., `npm.cmd ci`, `npm.cmd run dev`) without altering system execution policy.

---

## Current Feature Status (Phase 04 — `v0.0.5`)

| # | Module (Vietnamese) | Route | Current Status | Notes / Open Gates |
|---|---|---|---|---|
| 0 | Tổng quan (Home) | `#/` | **Implemented** (dashboard shell, 8 cards) | Phase 00 (Verified) |
| 1 | Định vị (GPS/GNSS) | `#/positioning` | **Implemented (Phase 01 + 04 handoff)**: Browser Geolocation, DD→DMS, manual entry, in-memory handoff to Coordinate & Map | **Open owner check:** real Windows 11 PC location (inherited from `SP-0002`) |
| 2 | Chuyển đổi tọa độ | `#/coordinate` | **Implemented (Phase 02 + 04 handoff)**: 8 EPSG presets, `EPSG:6960`, forward/inverse, trace, `5897` vs `3405` comparison, **Đưa lên bản đồ** | Verified vs 10 PROJ 9.5.1 fixtures |
| 3 | Tham số phép chiếu | `#/projection` | **Implemented (Phase 02)**: Read-only inspector for 8 presets, 3° TM vs 6° UTM comparison | Custom CM (`CUSTOM`) deferred pending PROJ fixtures |
| 4 | Chuyển đổi 7 tham số | `#/helmert` | **Implemented (Phase 02)**: Raw `EPSG:6960` vs normalized `+towgs84` inspector + educational ECEF 3D calculator | 1 independent PROJ 9.5.1 ECEF benchmark (single-point scope) |
| 5 | Bản đồ | `#/map` | **Implemented (Phase 04)**: Lazy-loaded OpenLayers (`ol@10.11.0`) local-first map (zero network by default), opt-in OSM with privacy notice & attribution, 7 toggleable layers, VN-2000 1:1,000,000 sheet overlay (`B–F × 47–50` via `EPSG:6960`), point/line/polygon drawing & Phase 03 WGS 84 / projected measurements, synthetic demo preview | Owner PC walkthrough & optional OSM live check |
| 6 | Tính toán trắc địa | `#/calculator` | **Implemented (Phase 03 + 04 handoff)**: 5 tabs (QCVN 75 1:1M map sheets, planar/WGS 84 distance & azimuth, planar/geodesic polygon, shared-reference elevation, planar/WGS 84 direct point) + **Đưa lên bản đồ** | Verified vs PROJ 9.5.1 & analytical fixtures |
| 7 | Quản lý điểm đo | `#/points` | **Implemented (Phase 04)**: Local IndexedDB storage (`tlu_geodesy_lab_survey_db` + memory fallback), CRUD, search/filter/sort, locate on map, separate point & geometry stores, local CSV (RFC 4180 + formula-injection protection), GeoJSON (RFC 7946), and restricted KML 2.2 import/export | Real-browser reload persistence verified; optional QGIS cross-check `NOT RUN` |
| 8 | Cài đặt | `#/settings` | **Partial**: Light/Dark/System theme + link to dedicated About page (`#/about`); default CRS/units/EN deferred | Later phases |
| — | Giới thiệu & Lời tri ân (About) | `#/about` | **Implemented**: Dedicated About page accessible from Settings and Footer, dynamic version from `package.json`, academic dedication & non-endorsement disclaimer | Verified |

- Default UI language: **Vietnamese (`vi`)** with centralized strings in `src/shared/i18n/`.
- All geodetic calculations (`proj4@2.23.0` MIT, `geographiclib-geodesic@2.2.0` MIT), map rendering (`ol@10.11.0` BSD-2-Clause), local IndexedDB storage, and CSV/GeoJSON/KML parsing run **locally in the browser** with zero backend and zero external network requests by default (online OpenStreetMap tiles are strictly opt-in).
- Safe synthetic sample files for local import practice live in [samples/](samples/README.md).

## Third-Party Dependency Notices

Original source code in this repository is intended under the **MIT License**. Runtime third-party libraries remain under their own licenses and are NOT relicensed:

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
- [docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md) — Observed Phase 02–04 verification report & limitations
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
- **Recommended Next Step:** Focused stabilization & release-readiness audit before PWA/Android packaging.
- **Phase 05:** PWA / Mobile Web (installability, offline shell/calculation; offline maps evaluated separately).
- **Phase 06:** Android Packaging via Capacitor (`webDir: dist`, reserved ID `vn.khanhtrang.tlugeodesylab`).
- **Phase 07:** Optional research extensions (hydrology / remote sensing).
