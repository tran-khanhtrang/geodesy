# TLU Geodesy Lab — Phòng thực hành Trắc địa

**Version:** `0.0.2` (`v0.0.2 — Geographic Coordinates`)  
**Author:** Khanh-Trang Tran (Trần Khánh Trang)  
**Architecture:** PC-first / Web-first / Android-ready  
**License:** MIT (for original project code)

> TLU Geodesy Lab is a lightweight web-first toolkit for learning and practicing geodesy. It is an independent educational project initiated in December 2026 by Khanh-Trang Tran, inspired by the Geodesy course taught by Assoc. Prof. Dr. Bui Thi Kien Trinh at Thuyloi University, Vietnam.
>
> The project starts as a PC browser application and is designed for future Android packaging with a shared TypeScript geodesy engine. It connects classroom knowledge with executable, reproducible software. This is a personal educational project, not an official software product of Thuyloi University.
>
> *Learning Geodesy through Software Engineering.*  
> *Học Trắc địa thông qua kỹ nghệ phần mềm.*

---

## Independent Project Disclaimer

- **Dự án học tập cá nhân, không phải sản phẩm chính thức của Trường Đại học Thủy lợi.**
- This toolkit is developed independently for study and practice. It does not copy proprietary code, branding, UI assets, or official university logos, and does not imply institutional endorsement or instructor authorship.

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

## Current Feature Status (Phase 01 — `v0.0.2`)

| # | Module (Vietnamese) | Route | Current Status | Planned / Next Milestone |
|---|---|---|---|---|
| 0 | Tổng quan (Home) | `#/` | **Implemented** (dashboard shell, 8 cards) | Phase 00 (Verified) |
| 1 | Định vị (GPS/GNSS) | `#/positioning` | **Implemented (Phase 01)**: Browser Geolocation (`getCurrentPosition`), DD→DMS, manual entry, error troubleshooting; **awaiting owner real Windows 11 PC location verification** | Real PC owner check (`SP-0002`) |
| 2 | Chuyển đổi tọa độ | `#/coordinate` | Placeholder + CRS/Coordinate models & validation | Phase 02 |
| 3 | Tham số phép chiếu | `#/projection` | Placeholder + Ellipsoid/Projection contracts & validation | Phase 02 |
| 4 | Chuyển đổi 7 tham số | `#/helmert` | Placeholder + Helmert 7-param contract (no hardcoded unverified parameters) | Phase 02 |
| 5 | Bản đồ | `#/map` | Placeholder (no map SDK or remote tiles loaded) | Phase 04 |
| 6 | Tính toán trắc địa | `#/calculator` | Placeholder + `SurveyingCalculator` contract | Phase 03 |
| 7 | Quản lý điểm đo | `#/points` | Placeholder + `SurveyPoint` model & validation | Phase 04 |
| 8 | Cài đặt | `#/settings` | **Partial**: Light/Dark/System theme + About/Disclaimer active; default CRS/units/EN deferred | Phase 00 / Later phases |

- Default UI language: **Vietnamese (`vi`)** with centralized strings in `src/shared/i18n/` prepared for future English localization.
- Browser geolocation is requested **only** after clicking **Lấy vị trí hiện tại**; live readings stay in memory only and are never persisted or transmitted.
- Unimplemented modules display **“Chức năng đang được phát triển.”** and never fabricate coordinates, elevations, or calculation results.

---

## Project Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Web-first architecture, layer boundaries, and future Android path
- [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) — Functional scope, Phase 00 acceptance criteria, and explicit non-goals
- [docs/GEODESY_NOTES.md](docs/GEODESY_NOTES.md) — Living course notebook with explicit verification status
- [docs/ROADMAP.md](docs/ROADMAP.md) — Phases 00–07 and owner approval gates
- [docs/VALIDATION_PLAN.md](docs/VALIDATION_PLAN.md) — Authoritative benchmark & numerical verification plan
- [docs/DECISIONS.md](docs/DECISIONS.md) — Architectural Decision Records (ADRs)
- [CHANGELOG.md](CHANGELOG.md) — Version history

---

## Roadmap Summary

- **Phase 00 (Completed — `SP-0001`):** PC/Web Foundation — Vite + React + strict TypeScript shell, hash routing, Light/Dark/System themes, pure domain/core contracts, tests, and docs.
- **Phase 01 (Implemented — `v0.0.2`, awaiting owner real PC verification):** Geographic Coordinates & PC Browser Geolocation (`navigator.geolocation.getCurrentPosition`, permission/error troubleshooting, manual entry, pure DD↔DMS conversion).
- **Phase 02:** Coordinate Engine (Proj4js, WGS84/VN-2000, projections, Helmert 7-param, independent PROJ/QGIS verification).
- **Phase 03:** Surveying Calculator (geodesic vs planar distance, azimuth vs grid bearing, polygon area/perimeter, elevation difference, 1:1,000,000 map sheets).
- **Phase 04:** Web GIS (OpenLayers map, survey points, IndexedDB, GeoJSON/KML/CSV).
- **Phase 05:** PWA / Mobile Web (installability, offline shell/calculation; offline maps evaluated separately).
- **Phase 06:** Android Packaging via Capacitor (`webDir: dist`, reserved ID `vn.khanhtrang.tlugeodesylab`).
- **Phase 07:** Optional research extensions (hydrology / remote sensing).
