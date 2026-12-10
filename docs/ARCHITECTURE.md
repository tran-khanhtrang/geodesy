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
├── src/
│   ├── domain/             # Pure TS data models & port interfaces (NO React/DOM/browser)
│   │   ├── models/         # CRS, coordinates, projection, Helmert, position, survey points
│   │   └── ports/          # PositioningProvider contract
│   ├── core/               # Pure TS scientific logic, constants, validation, Phase 00 stubs
│   │   ├── geodesy/        # Contracts, WGS84 defining ellipsoid, non-fabricating stubs
│   │   └── validation/     # Strict finite-number, bounds, unit, axis-order & provenance checks
│   ├── platform/
│   │   └── web/            # Browser adapters (safe localStorage theme storage, Phase 00 stub provider)
│   ├── app/                # App shell, hash route registry/hook, theme state resolution
│   ├── features/           # Feature screens (home + 8 functional destinations)
│   ├── shared/             # Reusable UI primitives, original SVG motifs, centralized i18n catalog
│   ├── styles/             # Local CSS design tokens (light/dark) and responsive layout rules
│   └── main.tsx            # React mount entry point
├── tests/                  # Vitest suites (architecture guardrails, validation, contracts, routes, theme, i18n)
└── docs/                   # Architecture, requirements, geodesy notebook, roadmap, validation plan, ADRs
```

## 3. Dependency Rules

Strict one-way dependency rules govern the codebase and are verified automatically in `tests/architecture.test.ts`:

1. **`src/domain/`** depends on nothing outside `src/domain/`. Pure TypeScript types and contracts only.
2. **`src/core/`** may depend only on `src/domain/` and other `src/core/` modules. It must **never** import React, ReactDOM, browser globals (`window`, `document`, `navigator`, `localStorage`, `indexedDB`), `src/platform/`, `src/features/`, or Capacitor.
3. **`src/platform/web/`** implements browser-specific adapters for domain/app ports (currently non-sensitive theme persistence and the Phase 00 `UnavailablePositioningProvider` stub).
4. **`src/features/`** and **`src/app/`** render UI using `src/shared/`, `src/domain/`, `src/core/`, and platform adapters—never embedding core geodetic algorithms inside React components.
5. **No remote runtime dependencies:** zero external font CDNs, map tile requests, analytics, telemetry, backend APIs, or location calls in Phase 00.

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
