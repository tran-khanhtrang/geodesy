# TLU Geodesy Lab — Phòng thực hành Trắc địa

**Version:** `0.0.4` (`v0.0.4 — Surveying Calculator`, dynamically loaded from `package.json`)  
**Author:** Trần Khánh Trang (Khanh-Trang Tran)  
**Initiated:** 10/12/2026  
**Architecture:** PC-first / Web-first / Mobile-ready  
**License:** MIT (intended license for original project code)  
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

## Current Feature Status (Phase 03 — `v0.0.4`)

| # | Module (Vietnamese) | Route | Current Status | Planned / Next Milestone |
|---|---|---|---|---|
| 0 | Tổng quan (Home) | `#/` | **Implemented** (dashboard shell, 8 cards) | Phase 00 (Verified) |
| 1 | Định vị (GPS/GNSS) | `#/positioning` | **Implemented (Phase 01)**: Browser Geolocation, DD→DMS, manual entry, optional in-memory handoff; **outstanding owner check: real Windows 11 PC location** | Real PC owner check (inherited from `SP-0002`) |
| 2 | Chuyển đổi tọa độ | `#/coordinate` | **Implemented (Phase 02)**: 8 EPSG presets, `EPSG:6960` educational datum operation, forward/inverse, trace, `5897` vs `3405` comparison; verified vs 10 PROJ 9.5.1 fixtures | Phase 02 PASS |
| 3 | Tham số phép chiếu | `#/projection` | **Implemented (Phase 02)**: Read-only inspector for 8 presets, 3° TM vs 6° UTM comparison; `CUSTOM` central meridian deferred pending PROJ fixtures | Custom CM deferred |
| 4 | Chuyển đổi 7 tham số | `#/helmert` | **Implemented (Phase 02)**: Raw `EPSG:6960` vs normalized `+towgs84` inspector + educational ECEF 3D calculator | 1 independent PROJ 9.5.1 ECEF benchmark verified (limited single-point scope) |
| 5 | Bản đồ | `#/map` | Placeholder (no map SDK or remote tiles loaded) | Phase 04 |
| 6 | Tính toán trắc địa | `#/calculator` | **Implemented (Phase 03)**: 5 tabs — 1:1,000,000 map sheets (QCVN 75:2023 Appendix F + schematic SVG), planar/WGS 84 distance & azimuth (`geographiclib-geodesic@2.2.0`), planar/geodesic polygon area & perimeter, shared-reference elevation difference, planar/WGS 84 direct point | Phase 03 computational & Chrome UI PASS |
| 7 | Quản lý điểm đo | `#/points` | Placeholder + `SurveyPoint` model & validation | Phase 04 |
| 8 | Cài đặt | `#/settings` | **Partial**: Light/Dark/System theme + link to dedicated About page (`#/about`); default CRS/units/EN deferred | Phase 00 / Later phases |
| — | Giới thiệu & Lời tri ân (About) | `#/about` | **Implemented**: Dedicated About page accessible from Settings and Footer, dynamic version from `package.json`, academic dedication & non-endorsement disclaimer | Verified |

- Default UI language: **Vietnamese (`vi`)** with centralized strings in `src/shared/i18n/` prepared for future English localization.
- All coordinate transformations (`proj4@2.23.0`) and ellipsoidal geodesics (`geographiclib-geodesic@2.2.0`) run **locally in the browser** behind pure core adapters (zero backend, zero runtime network calls, zero telemetry).
- Unimplemented modules display **“Chức năng đang được phát triển.”** and never fabricate coordinates, elevations, or calculation results.

---

## Project Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Web-first architecture, layer boundaries, and future Android path
- [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) — Functional scope, Phase 00 acceptance criteria, and explicit non-goals
- [docs/GEODESY_NOTES.md](docs/GEODESY_NOTES.md) — Living course notebook with explicit verification status
- [docs/ROADMAP.md](docs/ROADMAP.md) — Phases 00–07 and owner approval gates
- [docs/VALIDATION_PLAN.md](docs/VALIDATION_PLAN.md) — Authoritative benchmark & numerical verification plan
- [docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md) — Observed Phase 02–03 PROJ 9.5.1 validation report & limitations
- [docs/CHAPTER_04_EVIDENCE.md](docs/CHAPTER_04_EVIDENCE.md) — Vietnamese reproducible examples and Chapter 4 report evidence guide
- [docs/DECISIONS.md](docs/DECISIONS.md) — Architectural Decision Records (ADRs)
- [CHANGELOG.md](CHANGELOG.md) — Version history

---

## Roadmap Summary

- **Phase 00 (Completed — `SP-0001` `VALID`):** PC/Web Foundation — Vite + React + strict TypeScript shell, hash routing, Light/Dark/System themes, pure domain/core contracts, tests, and docs.
- **Phase 01 (Implemented — `v0.0.2`, `SP-0002` `PARTIAL`):** Geographic Coordinates & PC Browser Geolocation (awaiting owner real Windows 11 PC location verification).
- **Phase 02 (Implemented — `v0.0.3`, `SP-0003` `PARTIAL`):** Coordinate Engine — pinned `proj4@2.23.0` isolated behind adapter, 8 CRS presets, `EPSG:6960` educational datum operation, Projection & Helmert inspectors + educational ECEF calculator; 10 2D fixtures and 1 3D ECEF benchmark verified against PROJ 9.5.1 (overall savepoint remains `PARTIAL` while inherited Phase 01 real PC geolocation check remains open, and the single 3D benchmark does not establish comprehensive 3D validation).
- **Phase 03 (Implemented — `v0.0.4`, `SP-0004` `PARTIAL`):** Surveying Calculator — 5 operational tabs (QCVN 75 1:1,000,000 map sheets, planar & WGS 84 geodesic distance/azimuth via isolated `geographiclib-geodesic@2.2.0`, planar/geodesic polygon perimeter & area, shared-reference elevation difference, planar/WGS 84 direct point); computational checks PASS (overall savepoint remains `PARTIAL` while inherited Phase 01 real PC check and owner manual checks remain open).
- **Phase 04:** Web GIS (OpenLayers map, survey points, IndexedDB, GeoJSON/KML/CSV).
- **Phase 05:** PWA / Mobile Web (installability, offline shell/calculation; offline maps evaluated separately).
- **Phase 06:** Android Packaging via Capacitor (`webDir: dist`, reserved ID `vn.khanhtrang.tlugeodesylab`).
- **Phase 07:** Optional research extensions (hydrology / remote sensing).
