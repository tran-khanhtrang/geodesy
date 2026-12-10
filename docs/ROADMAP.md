# Roadmap — TLU Geodesy Lab

## 1. Phased Delivery Plan

| Phase | Name | Scope | Gate / Status |
|---|---|---|---|
| **00** | **PC/Web Foundation** | Local PC browser app, Vite + React + strict TS, hash navigation, Light/Dark/System themes, pure domain/core contracts, validation & foundation tests, docs | **Completed & Verified** (`v0.0.1`, `SP-0001`) |
| **01** | **Geographic Coordinates** | Real browser positioning (`navigator.geolocation.getCurrentPosition`), permission & error handling, manual coordinate entry, DD↔DMS conversion and validation | **Implemented (`v0.0.2`)** — `SP-0002` `PARTIAL` pending owner real Windows 11 PC verification |
| **02** | **Coordinate Engine** | Proj4js integration, verified WGS84 / VN-2000 / UTM parameters, projections, 7-parameter Helmert transformation, independent PROJ/QGIS verification | Pending owner approval |
| **03** | **Surveying Calculator** | Geodesic vs. planar distance, true azimuth vs. grid bearing, polygon area/perimeter, elevation difference, 1:1,000,000 map-sheet nomenclature | Pending owner approval |
| **04** | **Web GIS** | OpenLayers map canvas, survey points management, IndexedDB persistence, GeoJSON/KML/CSV import/export | Pending owner approval |
| **05** | **PWA / Mobile Web** | Web App Manifest, Service Worker for offline shell/calculations, mobile web UX; offline basemap feasibility & licensing assessed separately | Pending owner approval (reorderable with Phase 06) |
| **06** | **Android Packaging** | Capacitor integration using `dist/`, Android SDK/Gradle setup, Android location permissions/adapter if needed, shared-core tests, debug APK and device testing | Pending owner approval (reorderable with Phase 05) |
| **07** | **Research Extensions** | Optional hydrology and remote-sensing field survey utilities (outside core geodesy course requirements) | Optional / Future |

## 2. Approval Gates

- **Phase 00 STOP Gate:** Execution halts after Phase 00 verification and reporting. No subsequent phase may begin without a separate prompt and explicit project-owner approval.
- **Pre-Algorithm Verification Gate (Before Phase 02 & Phase 03):** Numerical tolerances, authoritative sources, and benchmark fixtures in `docs/VALIDATION_PLAN.md` must be finalized before exposing any calculation feature in the UI.
- **Reordering Note:** Phase 05 (PWA) is useful for mobile web offline usage but is **not** a technical prerequisite for Phase 06 (Capacitor Android packaging). The owner may choose to execute Phase 06 before Phase 05.

## 3. Future Android Migration Constraints (Phase 06 Reference)

- Reuse Vite's production output (`dist/`) as Capacitor's `webDir`.
- Reserve Android application ID `vn.khanhtrang.tlugeodesylab`.
- Select compatible Capacitor, JDK, Gradle, and Android SDK versions at Phase 06 rather than pre-pinning them today.
- Reuse the tested TypeScript `src/domain/` and `src/core/` engine directly; do not fork or rewrite mathematical algorithms in Kotlin unnecessarily.
- Implement a native positioning adapter conforming to `PositioningProvider` only if WebView geolocation is insufficient, and validate Android permissions and real device accuracy independently of PC browser tests.
- Audit origin-dependent storage (IndexedDB/localStorage), file import/export, network security, offline assets, and Android lifecycle explicitly at packaging time; do not assume desktop browser caches transfer to Android.
