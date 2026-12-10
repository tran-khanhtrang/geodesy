# Changelog

All notable changes to **TLU Geodesy Lab** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.2] — 2026-12-10 (Phase 01 — Geographic Coordinates)

### Added

- Implemented pure TypeScript decimal-degrees ↔ DMS conversion and formatting in `src/core/geodesy/dms.ts` (pre-rounding carry-over preventing `60″`/`60′`, deterministic zero/`-0` N/E hemisphere convention, 7-decimal degree display, 3-decimal arcsecond display, Vietnamese direction labels, and validated reverse DMS conversion).
- Added strict manual decimal degree input parser in `src/core/validation/decimalInput.ts` (accepting signed decimals and unambiguous decimal comma; rejecting blanks, thousand separators, malformed text, non-finite values, and out-of-range coordinates).
- Implemented `BrowserPositioningProvider` (`src/platform/web/browserPositioningProvider.ts`) wrapping `navigator.geolocation.getCurrentPosition()` (`enableHighAccuracy: true`, `timeout: 15000`, `maximumAge: 0`) with runtime secure-context/API checks, defensive payload validation, W3C error mapping, and strict `null` vs genuine `0` altitude preservation.
- Added `PositioningRequestController` (`src/features/positioning/positioningController.ts`) for deliberate user-initiated requests, duplicate-request prevention, stale-measurement labeling on failed remeasurement, and late-callback cancellation on unmount/navigation.
- Upgraded **Định vị (GPS/GNSS)** (`src/features/positioning/PositioningScreen.tsx`) with live browser positioning UI, distinct Vietnamese troubleshooting guidance, separated offline **Nhập tọa độ thủ công** mode with fixed educational example (`21.0285°`, `105.8542°`), optional user-triggered clipboard copy, and concise geodetic learning notes.
- Added comprehensive Vitest suites in `tests/dms.test.ts` and `tests/positioning.test.ts` using synthetic fixtures and injected test providers.
- Updated `README.md`, `docs/ROADMAP.md`, `docs/REQUIREMENTS.md`, `docs/GEODESY_NOTES.md`, `docs/VALIDATION_PLAN.md`, and `docs/DECISIONS.md` (ADR-007).

### Verification Note

- Automated unit tests, build, and simulated browser UI checks are verified in Phase 01; physical Windows 11 PC real-location testing requires deliberate permission grant by the project owner (`REAL PC GEOLOCATION = NOT RUN / OWNER VERIFICATION REQUIRED`).

## [0.0.1] — 2026-12-10 (Phase 00 — Foundation Release)

### Added

- Initialized PC-first / Web-first / Android-ready foundation in `tlu-geodesy-lab/` using TypeScript (`6.0.3`, strict mode), React (`19.3.1`), Vite (`8.4.2`), Vitest (`5.1.2`), and ESLint (`10.16.0`).
- Implemented pure TypeScript domain models (`src/domain/models/`) for CRS, ellipsoids, datums, geographic/projected/DMS coordinates, projection parameters, 7-parameter Helmert transformations, position snapshots, and survey points, plus the `PositioningProvider` port (`src/domain/ports/`).
- Implemented pure validation helpers (`src/core/validation/`) and explicit non-fabricating Phase 00 stubs (`src/core/geodesy/`), preserving `null` for unavailable altitude/accuracy and rejecting unverified Helmert parameters.
- Built desktop-first responsive UI with hash routing (`#/` and eight functional destinations), original geometric deep-blue/white/teal visual identity, Vietnamese-first centralized i18n catalog (`src/shared/i18n/vi.ts`), accessible Light/Dark/System theme switching (`localStorage` preference only), and About/Disclaimer screen.
- Added six Vitest foundation suites covering architectural layer boundaries, coordinate/parameter validation, non-fabrication contracts, hash routing, theme resolution, and localization completeness.
- Added project documentation (`README.md`, `docs/ARCHITECTURE.md`, `docs/REQUIREMENTS.md`, `docs/GEODESY_NOTES.md`, `docs/ROADMAP.md`, `docs/VALIDATION_PLAN.md`, `docs/DECISIONS.md`, and MIT `LICENSE`).

### Deferred (Out of Scope for Phase 00)

- Live browser geolocation (`navigator.geolocation`), coordinate transformations (Proj4js), surveying calculations, map visualization (OpenLayers), local survey storage (IndexedDB), PWA/Service Worker, and Android packaging (Capacitor).
