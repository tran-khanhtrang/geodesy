# Architecture — TLU Geodesy Lab

## 1. Web-First Rationale

TLU Geodesy Lab begins as a lightweight PC browser application built with **TypeScript (strict mode)**, **React**, and **Vite** instead of an Android-native Kotlin project. Starting web-first provides:

- Immediate local execution on Windows 11 laptops and desktops without requiring Android Studio, JDK, Gradle, or Android SDK setup in Phase 00.
- Fast iteration and deterministic verification of mathematical geodesy code using Vitest on Node.js.
- Direct reuse of the tested TypeScript geodesy core and compiled web bundle (`dist/`) when packaging for Android with Capacitor in Phase 06.

## 2. Directory and Layer Boundaries

```text
tlu-geodesy-lab/
├── public/                 # Local static assets only (favicon.svg)
├── samples/                # Safe synthetic CSV / GeoJSON / KML practice files
├── src/
│   ├── domain/             # Pure TS data models & port interfaces (NO React/DOM/browser/ol)
│   │   ├── models/         # CRS, coordinates, projection, Helmert, position, surveyPoint, surveyGeometry, mapHandoff
│   │   └── ports/          # PositioningProvider & SurveyStoragePort contracts
│   ├── core/               # Pure TS scientific logic, constants, validation (NO React/DOM/browser/ol)
│   │   ├── geodesy/        # Isolated proj4Adapter, geodesicAdapter, CRS/op registries, DMS, Helmert, calculators
│   │   ├── gis/            # Analytical Web Mercator boundary, pointFactory, mapSheetOverlay, geometryMeasurement, demoFixtures
│   │   └── validation/     # Strict finite-number, bounds, decimal parsing, unit & provenance checks
│   ├── data/
│   │   └── exchange/       # Pure TS local RFC 4180 CSV, RFC 7946 GeoJSON & allowlisted KML 2.2 adapters
│   ├── platform/
│   │   ├── map/            # Strictly isolated OpenLayers adapter (src/platform/map/openLayersMapAdapter.ts)
│   │   ├── storage/        # Native IndexedDB adapter + transparent MemorySurveyStorage fallback
│   │   └── web/            # Browser adapters (Geolocation, clipboard, file download, themeStorage)
│   ├── app/                # App shell, hash route registry/hook, shared useSurveyStore, lazy MapScreen, theme
│   ├── features/           # Feature screens (home + 8 active destinations + dedicated About page)
│   ├── shared/             # Reusable UI primitives, original SVG motifs, centralized i18n catalog
│   ├── styles/             # Local CSS design tokens (light/dark) and responsive layout rules
│   └── main.tsx            # React mount entry point
├── tests/                  # Vitest suites (15 files: architecture, geodesy, GIS core, exchange, storage, UI contracts)
└── docs/                   # User guide, architecture, requirements, geodesy notes, roadmap, validation, Chapter 4 evidence, ADRs
```

## 3. Dependency Rules

Strict one-way dependency rules govern the codebase and are verified automatically in `tests/architecture.test.ts`:

1. **`src/domain/`** depends on nothing outside `src/domain/`. Pure TypeScript types and contracts only.
2. **`src/core/`** may depend only on `src/domain/` and other `src/core/` modules. It must **never** import React, ReactDOM, OpenLayers (`ol`), browser globals (`window`, `document`, `navigator`, `localStorage`, `indexedDB`), `src/platform/`, `src/features/`, or Capacitor.
3. **Strict third-party engine isolation:**
   - `proj4@2.23.0` is imported **only** in `src/core/geodesy/proj4Adapter.ts`.
   - `geographiclib-geodesic@2.2.0` is imported **only** in `src/core/geodesy/geodesicAdapter.ts`.
   - `ol@10.11.0` (OpenLayers) is imported **only** in `src/platform/map/openLayersMapAdapter.ts`, and `MapScreen` is lazy-loaded via `React.lazy` so non-map screens do not pay the map bundle cost upfront.
4. **Display vs. Calculation Separation:** `EPSG:3857` (Web Mercator) is strictly confined to the map rendering boundary (`src/core/gis/webMercator.ts` + `src/platform/map/openLayersMapAdapter.ts`). Persisted geometries stay in canonical WGS 84 `[lon, lat]` alongside original CRS/coordinates, and all distances/areas/sheet lookups execute via Phase 02/03 pure geodesy services.
5. **No default remote runtime calls:** zero external fonts, analytics, backend APIs, or map tiles load on page startup. Online OpenStreetMap raster tiles are strictly opt-in after an explicit privacy notice.

## 4. Navigation and Static Hosting Compatibility

- Client-side navigation uses hash routes (`#/`, `#/positioning`, `#/coordinate`, `#/projection`, `#/helmert`, `#/map`, `#/calculator`, `#/points`, `#/settings`) paired with Vite `base: './'`.
- Hash routing ensures browser reload (`F5`), Back/Forward history, static file hosting (GitHub Pages / Vercel), and future Capacitor WebView loading work reliably without server-side URL rewriting.

## 5. Theme and Localization Architecture

- **Themes:** Pure preference parsing and resolution (`src/app/theme.ts`) map `'light' | 'dark' | 'system'` to `data-theme="light" | "dark"` on `<html>`. Only the non-sensitive preference key `tlu-geodesy-lab.theme` is persisted via `src/platform/web/themeStorage.ts`.
- **Localization:** All user-facing strings are centralized in `src/shared/i18n/vi.ts` against a strongly typed `MessageCatalog` interface (`src/shared/i18n/types.ts`). Vietnamese (`vi`) is active by default; English (`en`) can be added cleanly in a later phase by supplying an `en.ts` catalog.

## 6. Future Android Packaging Path (Phase 06 — Documented Only)

No Android SDK, JDK, Gradle, Capacitor packages, or `android/` folder are installed in Phase 00. At Phase 06:

- Capacitor will point `webDir` directly to Vite's existing production build directory (`dist/`).
- Reserved Android application ID: `vn.khanhtrang.tlugeodesylab`.
- The tested TypeScript engine in `src/core/` and `src/domain/` will be reused directly without rewriting geodetic algorithms in Kotlin.
- A native Android `PositioningProvider` adapter may implement `src/domain/ports/positioning.ts` if WebView geolocation proves insufficient on target devices, validated independently for Android permissions and real hardware accuracy.
- Origin-dependent storage, file import/export, offline caching, and Android lifecycle behavior will be audited explicitly at Phase 06.
