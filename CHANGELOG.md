# Changelog

All notable changes to **TLU Geodesy Lab** will be documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
