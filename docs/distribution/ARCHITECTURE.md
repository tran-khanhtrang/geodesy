# Multi-Platform Distribution Architecture — TLU Geodesy Lab

**Track:** `DISTRIBUTION` (parallel to scientific `CORE`)  
**Baseline Audited:** `main` @ `3b9e95c` (`v0.0.5 — Web GIS & Survey Points`, `SP-0006` on `6358a1b`)  
**Proposed Savepoint:** `SP-DIST-0001-TLU-GEODESY-LAB-BUILD-ISOLATION`  
**Status:** Lightweight web build separation implemented (`local-web`, `github-pages`, `android-web`); native Android/iOS packaging deferred to dedicated future tracks.

---

## 1. Core Architectural Invariants

1. **Single Repository, Single Pure-TypeScript Geodesy Core, Single Shared UI:**
   - Mathematical kernels (`src/domain/`, `src/core/geodesy/`, `src/core/gis/`, `src/core/validation/`, `src/data/exchange/`) remain **100% shared and untouched** across all distribution channels.
   - No duplicated Helmert, CRS (`proj4Adapter.ts`), geodesic (`geodesicAdapter.ts`), QCVN 75 map-sheet, or GIS measurement logic exists for any target.
   - `src/domain/` and `src/core/` contain zero React, DOM, OpenLayers, native runtime, or distribution-target imports (enforced by `tests/architecture.test.ts`).
2. **Channel-Specific Configuration Without Divergent Mathematics:**
   - Different build targets vary **only** in validated asset base (`/` vs `/geodesy/` vs `./`), isolated output directory (`dist/<target>/`), preview port, runtime build-identity metadata (`__TLU_BUILD_META__`, `<outDir>/build-info.json`), and future platform adapters behind existing ports (`PositioningProvider`, `SurveyStoragePort`).
3. **Failure & Release Isolation:**
   - A broken or failed build on one target (e.g., invalid target name, deferred `ios-web`, or future Android Gradle failure) must **never** erase, corrupt, or interrupt sibling web artifacts or live releases.
   - Scientific core regression (`ci-core.yml`) gates new releases consuming that core commit, while channel build/deploy pipelines remain independent.
4. **No Remote-Web Wrapper / No Live Update:**
   - Future Capacitor Android/iOS builds must bundle local static web assets from `dist/android-web/` or `dist/ios-web/` directly inside the native app container. Production native builds must **never** point `server.url` to GitHub Pages or use hot code push / live updates.
   - Offline local calculation and local GIS vector workflows must never introduce external network dependencies; OpenStreetMap raster tiles remain strictly opt-in with privacy disclosure and attribution.

---

## 2. Shared vs. Channel-Specific Component Map

| Layer / Directory | Scope | Distribution Variance |
|---|---|---|
| `src/domain/`, `src/core/`, `src/data/exchange/` | **100% Shared** | Zero target awareness; identical mathematics across PC, Web, Android, iOS |
| `src/features/`, `src/shared/`, `src/styles/` | **Shared UI** | `AboutScreen.tsx` displays concise injected `BUILD_METADATA` (`targetId`, `channelKey`, `gitShaShort`, `gitDirty`, `assetBase`, `scientificCoreStatus`) |
| `src/app/buildTarget.ts` | **Target Registry** | Authoritative contract for `local-web`, `github-pages`, `android-web`, `ios-web`; strict validation (no silent fallback) |
| `src/app/buildMetadata.ts` | **Runtime Identity** | Reads compile-time `__TLU_BUILD_META__` (zero secrets, zero absolute local machine paths) |
| `src/platform/web/`, `src/platform/storage/`, `src/platform/map/` | **Replaceable Adapters** | Reused across web targets; future native bridges added behind `PositioningProvider` / file adapters ONLY when physical-device testing proves WebView insufficient |
| `vite.config.ts` | **Target Build Orchestrator** | Resolves target via `--mode <target>` (or validated `TLU_BUILD_TARGET`), validates isolated `dist/<target>/`, sets `emptyOutDir: true` scoped strictly to that child directory, emits `<outDir>/build-info.json` (non-self-referential SHA-256 manifest) |
| `dist/local/`, `dist/web/`, `dist/android-web/`, `dist/ios-web/` | **Channel Outputs** | Gitignored isolated artifact directories; never overwrite sibling channels |

---

## 3. Authoritative Target Contracts

| Target ID | Channel Key | Intended Use | Vite `base` | Isolated `outDir` | Preview Port & URL (Loopback) | `DISTRIBUTION 00` Status |
|---|---|---|---|---|---|---|
| `local-web` | `LOCAL-WEB` | Windows 11 PC, Chrome/Edge, localhost | `/` | `dist/local/` | `http://localhost:4173/` | **Implemented & verified** |
| `github-pages` | `PUBLIC-WEB` | Public static web under `/geodesy/` subpath | `/geodesy/` | `dist/web/` | `http://localhost:4174/geodesy/` | **Implemented & verified locally** *(no deploy in this track)* |
| `android-web` | `ANDROID` | Embedded web assets for future Capacitor Android `webDir` | `./` | `dist/android-web/` | `http://localhost:4175/` *(browser smoke only — NOT an APK)* | **Web bundle implemented & verified** *(APK deferred)* |
| `ios-web` | `IOS` | Embedded web assets for future Capacitor iOS `webDir` | `./` | `dist/ios-web/` | `http://localhost:4176/` *(deferred)* | **Contract defined; build deferred** *(rejected on build)* |

- **Routing & Assets:** All targets use hash routing (`#/`, `#/positioning`, `#/coordinate`, `#/projection`, `#/helmert`, `#/map`, `#/calculator`, `#/points`, `#/settings`, `#/about`) and relative public references (`./favicon.svg`). `public/.nojekyll` is copied into every target so GitHub Pages disables Jekyll processing cleanly.
- **Dev Server vs. Release Artifact:** `npm run dev` (`localhost:5173`) is a live development server and is explicitly labeled `DEV_SERVER_NOT_RELEASE`; opening `index.html` over `file://` is **not** equivalent to static HTTP preview (ES modules, IndexedDB origin scoping, and geolocation secure-context rules require HTTP/HTTPS).

---

## 4. Storage Isolation, Privacy & Backup Boundaries

- **Strict Origin & Container Isolation:** Browser IndexedDB (`tlu_geodesy_lab_survey_db`) and `localStorage` theme preferences are isolated per **origin** (`scheme + host + port`), browser profile, and future native WebView container:
  - `http://localhost:5173` (`dev`), `http://localhost:4173` (`local-web`), `http://localhost:4174` (`github-pages` local preview), `http://localhost:4175` (`android-web` local preview), `https://tran-khanhtrang.github.io` (public Pages), and a future Capacitor Android/iOS container are **completely separate storage buckets**.
- **No Silent Migration or Sync:** Sharing one TypeScript core does **not** synchronize user data across channels or origins. No automatic deletion, cross-origin migration, or remote upload ever occurs.
- **Backup & Exchange Caveats:** Users back up or move data explicitly via local export/import in `#/points` (CSV RFC 4180, GeoJSON RFC 7946, restricted KML 2.2):
  - **CSV** exports **Points only** (LineStrings/Polygons are never flattened into CSV) and preserves original CRS/coordinates plus WGS 84.
  - **GeoJSON** exports Points, LineStrings, and simple Polygons in 2D WGS 84 `[lon, lat]` (storing original CRS/coordinates in `properties`); 3D Z values are explicitly discarded or require confirmation on import.
  - **KML 2.2** exports 2D `clampToGround` display geometry (extended metadata in `ExtendedData`; vertical datum semantics are not preserved as official elevations).
  - Do **not** assume lossless round-trip across arbitrary external GIS tools without checking these format boundaries.
- **Privacy Guarantee:** Build metadata and CI artifacts never embed personal coordinates, signing secrets, tokens, or absolute local machine paths (`C:\...` / `T:\...`).

---

## 5. Future Native Packaging Contracts (Documented Only — Not Implemented Yet)

### Android (`DISTRIBUTION_ANDROID_01` — Future)
- **Wrapper:** Capacitor with reserved Application ID `vn.khanhtrang.tlugeodesylab`.
- **Web Bundle Source:** `webDir: 'dist/android-web'` (built via `npm run build:android:web` before `cap sync android`).
- **Strict Rules:** Locally bundled assets only (zero production `server.url`); debug APK for testing only; release keystore/signing requires separate owner approval and **zero signing secrets in Git**; record APK/AAB path, SHA-256 checksum, signing type (`debug`/`release`), and monotonically increasing `versionCode`.
- **Adapters:** Reuse existing `BrowserPositioningProvider` / IndexedDB / exchange adapters first; add native Capacitor Geolocation / Filesystem bridges only if physical Android device testing proves WebView insufficient.

### iOS (`DISTRIBUTION_IOS_01` — Future)
- **Wrapper:** Capacitor with matching Bundle ID subject to owner confirmation (`vn.khanhtrang.tlugeodesylab` or owner Apple Developer namespace).
- **Web Bundle Source:** `webDir: 'dist/ios-web'` (future macOS/Xcode or approved cloud build; no iOS build expected on Windows).
- **Strict Rules:** Apple provisioning/signing, monotonically increasing `CFBundleVersion`, and TestFlight distribution require separate owner authorization.
- **Config Serialization Guard:** Because Capacitor reads a top-level config (`capacitor.config.ts`), future Android and iOS sync jobs must select `webDir` dynamically by target (or execute in isolated CI jobs/worktrees) so Android never consumes `dist/ios-web/` and iOS never consumes `dist/android-web/`.
- **PWA Independence:** Phase 05 PWA (Manifest + Service Worker) is optional and orthogonal — **not** a prerequisite for Android or iOS Capacitor packaging.

---

## 6. CI/CD Pipeline Separation & Failure Boundaries

| Workflow File | Responsibility | Trigger | Permissions | Deployment? |
|---|---|---|---|---|
| `.github/workflows/ci-core.yml` | **Core CI:** `npm ci`, `typecheck`, `lint`, shared `npm test` | `push` (`main`, `feature/**`), `pull_request` (`main`), `workflow_dispatch` | `contents: read` | **No** |
| `.github/workflows/build-web.yml` | **Web Channel Build:** builds `github-pages` (`dist/web/`) from an explicit Git `ref`, verifies `index.html`/`.nojekyll`/`build-info.json`, uploads 14-day CI artifact | `workflow_dispatch` (manual `ref` + `channel_release_id`) | `contents: read` | **No (Artifact only)** |
| `.github/workflows/deploy-pages.yml` | **Existing Pages Deploy (Preserved Compatibility):** builds `npm run build:web` (`dist/web/`) and deploys to GitHub Pages | Existing `push` on `main` + `workflow_dispatch` *(preserved on branch so merging never breaks live Pages; proposed transition to manual/immutable-tag trigger in `DISTRIBUTION_WEB_01`)* | `contents: read`, `pages: write`, `id-token: write` | Yes *(only when run on `main` — NOT triggered by `feature/distribution-foundation`)* |
| Future `build-android.yml` | Android debug/release APK/AAB build | Manual / `android-*` tag | Minimal read/artifact | No web deploy |
| Future `build-ios.yml` | iOS archive / TestFlight | Manual / `ios-*` tag (macOS runner) | Minimal read/artifact | No web deploy |
