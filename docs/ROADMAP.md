# Roadmap — TLU Geodesy Lab

## 1. Phased Delivery Plan

| Phase | Name | Scope | Gate / Status |
|---|---|---|---|
| **00** | **PC/Web Foundation** | Local PC browser app, Vite + React + strict TS, hash navigation, Light/Dark/System themes, pure domain/core contracts, validation & foundation tests, docs | **Completed & Verified** (`v0.0.1`, `SP-0001`) |
| **01** | **Geographic Coordinates** | Real browser positioning (`navigator.geolocation.getCurrentPosition`), permission & error handling, manual coordinate entry, DD↔DMS conversion and validation | **Implemented (`v0.0.2`)** — `SP-0002` `PARTIAL` (real Windows 11 PC check carried forward) |
| **02** | **Coordinate Engine** | Isolated `proj4@2.23.0`, 8 WGS84/VN-2000/UTM presets, `EPSG:6960` educational datum operation, Projection & Helmert inspectors + ECEF kernel, PROJ 9.5.1 2D & single-point 3D ECEF benchmark verification | **Implemented (`v0.0.3`)** — `SP-0003` `PARTIAL` (computational checks PASS; inherited Phase 01 real PC check open; single 3D benchmark is limited scope) |
| **03** | **Surveying Calculator** | 5-tab calculator: QCVN 75 1:1,000,000 map sheets (`B–F / 47–50`), planar & WGS 84 geodesic distance/azimuth (`geographiclib-geodesic@2.2.0`), planar/geodesic polygons, shared-reference elevation difference, direct point calculation | **Implemented (`v0.0.4`)** — `SP-0004` `PARTIAL` (Phase 03 computational & Chrome UI checks PASS; inherited Phase 01 real PC check & owner manual demo open) |
| **04** | **Web GIS & Survey Points** | Lazy-loaded OpenLayers (`ol@10.11.0`) local-first map + opt-in OSM, VN-2000 1:1M sheet overlay, point/line/polygon drawing & Phase 03 measurements, native IndexedDB persistence, local CSV/GeoJSON/KML import/export, cross-module handoffs | **Implemented (`v0.0.5`)** — `SP-0005` `PARTIAL` (automated & synthetic Chrome QA; inherited Phase 01 real PC check, owner walkthrough, optional live OSM/QGIS checks open) |
| **04A** | **Comprehensive Audit & Gap Closure** | Full Phase 00–04 traceability audit, `preview` no-cache hardening, full-width desktop `#/map` + expand toggle, deliberate Edit flow for saved geometries/points, honest dashboard badges, direction-matched Helmert sample, independent Python stdlib exchange check, static security & regression tests (`15/15` files, `95/95` tests) | **Audited (`v0.0.5` retained)** — `SP-0006` `PARTIAL` (all actionable defects closed; `v0.1.0 — Academic Preview` held pending owner Windows 11 PC geolocation & multi-point external 3D ECEF gate) |
| **DIST-00** | **Multi-Platform Distribution Foundation** *(Parallel Track)* | Single-core isolated web targets (`local-web` → `dist/local/`, `github-pages` → `dist/web/`, `android-web` → `dist/android-web/`, deferred `ios-web` contract), per-target `build-info.json` + About build identity, separated `ci-core.yml` / `build-web.yml` workflows, release registry & rollback policy | **Implemented (`v0.0.5` retained, branch `feature/distribution-foundation`)** — `SP-DIST-0001` **`VALID`** *(distribution scope only; scientific `CORE` gates remain `PARTIAL`)* |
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
