# Multi-Platform Distribution Validation Report (`DISTRIBUTION 00`)

**Project:** TLU Geodesy Lab — Phòng thực hành Trắc địa  
**Branch:** `feature/distribution-foundation` (branched locally from `main` @ `3b9e95c`)  
**Application SemVer (`package.json`):** `0.0.5` *(retained; no version bump for build separation)*  
**Validation Date:** 2026-12-11  
**Toolchain:** Windows 11 · Node.js `v24.12.0` · npm `11.6.2` · Vite `8.4.2` · Vitest `5.1.2` · TypeScript `6.0.3`  
**Savepoint Gate Verdict (`SP-DIST-0001-TLU-GEODESY-LAB-BUILD-ISOLATION`):** **`VALID`** *(Distribution Foundation scope ONLY — scientific `CORE` status remains explicitly **`PARTIAL`** with 5 inherited open gates)*

---

## 1. Baseline vs. Post-Change Shared Verification

| Check / Command | Scope | Exit Code | Observed Result |
|---|---|---:|---|
| `npm run typecheck` | Strict TS (`tsconfig.app.json` + `tsconfig.node.json`) | `0` | **PASS** (0 errors) |
| `npm run lint` | ESLint across `src/`, `tests/`, `vite.config.ts` | `0` | **PASS** (0 errors, 0 warnings) |
| `npm test` | Shared core + UI + distribution Vitest suites | `0` | **PASS** — **16/16 test files, 99/99 tests** (`+4` new tests in `tests/distributionTargets.test.ts`; updated dedication assertion in `tests/i18n.test.ts`) |
| `npm run build:local` | `local-web` → `dist/local/` (`base: '/'`) | `0` | **PASS** (8 files: 7 assets + `build-info.json`) |
| `npm run build:web` | `github-pages` → `dist/web/` (`base: '/geodesy/'`) | `0` | **PASS** (8 files: 7 assets + `build-info.json`) |
| `npm run build:android:web` | `android-web` → `dist/android-web/` (`base: './'`, web bundle ONLY) | `0` | **PASS** (8 files: 7 assets + `build-info.json`) |
| `npx vite build --mode invalid-target` | Negative test: invalid target rejection | `1` | **PASS** — explicit error, zero silent fallback, sibling outputs untouched |
| `npx vite build --mode ios-web` | Negative test: deferred `ios-web` contract rejection | `1` | **PASS** — explicit deferred-contract error, sibling outputs untouched |

---

## 2. Deterministic Sibling Output Isolation Proof (SHA-256)

Executed sequential build order **`local → web → android-web → local`** followed by two intentional failure builds (`invalid-target`, `ios-web`), hashing every file inside `dist/local/`, `dist/web/`, and `dist/android-web/` before and after each step:

| Step | Command | Sibling Integrity Assertion | Result |
|---|---|---|---|
| 1 | `npm run build:local` | Created `dist/local/` (`8` files; `index.html` uses `/assets/...`; lazy `assets/MapScreen-CBYszATo.js`) | **PASS** |
| 2 | `npm run build:web` | Created `dist/web/` (`8` files; `index.html` uses `/geodesy/assets/...`; zero `/assets/` leak; lazy `assets/MapScreen-Bw4EHZX9.js`) · `dist/local/` SHA-256 map **100% identical** | **PASS** |
| 3 | `npm run build:android:web` | Created `dist/android-web/` (`8` files; `index.html` uses `./assets/...`; zero root `/` refs; lazy `assets/MapScreen-C1ASUV6B.js`) · `dist/local/` & `dist/web/` SHA-256 maps **100% identical** | **PASS** |
| 4 | `npm run build:local` (rebuild) | Rebuilt `dist/local/` cleanly · `dist/web/` (`index.html` SHA `796cf30c9890...`) & `dist/android-web/` (`index.html` SHA `85e07b317984...`) **100% identical** | **PASS** |
| 5 | `npx vite build --mode invalid-target` & `--mode ios-web` | Both exited `1` · All 3 sibling output directories (`dist/local/`, `dist/web/`, `dist/android-web/`) **100% untouched** | **PASS** |
| 6 | Metadata & Privacy Scan on all 3 `build-info.json` | Verified exact `targetId`, `assetBase`, `outputPath`, `appVersion: "0.0.5"`, `channelReleaseId: "UNRELEASED"`, `lockfileSha256Short: "13209a76f2c5e5b3"`, `build-info.json` excluded from its own `fileSha256` (no self-referential hash), zero absolute local paths (`T:\` / `C:\`), zero secrets | **PASS** |

---

## 3. Real-Browser Multi-Target Verification (`dist00-verify` Isolated Profile)

All three static previews ran simultaneously on distinct loopback ports (`4173`, `4174`, `4175`) and were verified in real Chrome (synthetic fixtures only; zero geolocation triggered; zero OSM tiles enabled):

| Verification Check | `local-web` (`http://localhost:4173/`) | `github-pages` (`http://localhost:4174/geodesy/`) | `android-web` (`http://localhost:4175/`) |
|---|---|---|---|
| **Home (`#/`) & `favicon.svg`** | **PASS** (`v0.0.5`, `8 phân hệ chức năng`, `200`) | **PASS** (`v0.0.5`, `8 phân hệ chức năng`, `/geodesy/favicon.svg` `200`) | **PASS** (`v0.0.5`, `8 phân hệ chức năng`, `200`) |
| **About (`#/about`) Dedication** | **PASS** (`“Chân thành cảm ơn cô Bùi Thị Kiên Trinh...”`) | **PASS** (identical) | **PASS** (identical) |
| **About Build Identity Panel** | `LOCAL-WEB · UNRELEASED` · `local-web` · `/` · `dist/local/` · `3b9e95c` | `PUBLIC-WEB · UNRELEASED` · `github-pages` · `/geodesy/` · `dist/web/` · `3b9e95c` | `ANDROID · UNRELEASED` · `android-web` · `./` · `dist/android-web/` · `3b9e95c` |
| **Lazy Map Chunk (`#/map`)** | **PASS** (`/assets/MapScreen-CBYszATo.js` `200`, `.css` `200`) | **PASS** (`/geodesy/assets/MapScreen-Bw4EHZX9.js` `200`, `.css` `200`) | **PASS** (`/assets/MapScreen-C1ASUV6B.js` `200`, `.css` `200`) |
| **Deep Hash Reload (`#/map`)** | **PASS** (6/6 assets `200`, 0× `404`) | **PASS** (6/6 assets under `/geodesy/` `200`, 0× `404`) | **PASS** (6/6 assets `200`, 0× `404`) |
| **Demo Line A–B (`#/map`)** | **PASS** (`5322.568 m`, `63.425498°`) | **PASS** (`5322.568 m`, `63.425498°`) | **PASS** (`5322.568 m`, `63.425498°`) |
| **Coordinate (`4326 → 5897`)** | **PASS** (`X=2326345.312 m`, `Y=588591.944 m`) | **PASS** (`X=2326345.312 m`, `Y=588591.944 m`) | **PASS** (`X=2326345.312 m`, `Y=588591.944 m`) |
| **Calculator (`F-48` Sheet)** | **PASS** (`F-48 (NF-48)`) | **PASS** (`F-48 (NF-48)`) | **PASS** (`F-48 (NF-48)`) |
| **All 8 Destinations (`4174/geodesy/`)** | Covered | **PASS** — `#/positioning` (`21°01′42.600″ N`, `105°51′15.120″ E`), `#/coordinate`, `#/projection` (`8 preset`), `#/helmert` (`-1627103.6140, 5729369.8943, 2274340.5954`), `#/map`, `#/calculator`, `#/points`, `#/settings` | Covered |
| **Real IndexedDB Reload & Origin Isolation** | **PASS** — saved `4` pts + `2` geoms, survived reload on `#/map` & `#/points`, cleaned back to `0`/`0` | **PASS** — origin-isolated (`0` pts / `0` geoms) | **PASS** — origin-isolated (`0` pts / `0` geoms) |
| **Console Errors / Warnings** | **`0` errors / `0` warnings** *(confirms `GAP-007` OpenLayers `0×0` fix live!)* | **`0` errors / `0` warnings** | **`0` errors / `0` warnings** |
| **HTTP Failed / 404 / External Requests** | `0` failed / `0` 404 / **`0` external** (`22` local) | `0` failed / `0` 404 / **`0` external** (`22` local) | `0` failed / `0` 404 / **`0` external** (`17` local) |

---

## 4. Per-Target Acceptance Matrix (Separated Evidence Gates)

| Target | `BUILD` | `BROWSER SMOKE` | `DEVICE QA` | `DEPLOYMENT` | `RELEASE` | `SCIENTIFIC CORE` | Notes |
|---|---|---|---|---|---|---|---|
| **`local-web`** (`dist/local/`) | **PASS** | **PASS** (`4173/`, real IndexedDB reload, 0 errors/warnings) | **`NOT RUN`** *(Windows 11 physical PC geolocation `GAP-008` open)* | **N/A** (local) | **`UNRELEASED`** | **`PARTIAL`** (Phase 04A) | Default `npm run build` / `preview` alias |
| **`github-pages`** (`dist/web/`) | **PASS** | **PASS** (`4174/geodesy/`, all 8 routes + lazy map + reload) | **`NOT RUN`** (phone/PC HTTPS check on new build) | **`DEFERRED`** in `DISTRIBUTION 00` *(prior live site on `main@3b9e95c` HTTP 200 untouched)* | **`UNRELEASED`** (branch) | **`PARTIAL`** (Phase 04A) | `deploy-pages.yml` updated compatibly; NOT pushed |
| **`android-web`** (`dist/android-web/`) | **PASS** *(web bundle ONLY — NO APK)* | **PASS** (`4175/`, relative `./` base, 0 errors) | **`NOT RUN`** (no Android WebView / APK yet) | **`DEFERRED`** (`DISTRIBUTION_ANDROID_01`) | **`NOT RELEASED`** | **`PARTIAL`** (Phase 04A) | Browser smoke is NOT Android device validation |
| **`ios-web`** (`dist/ios-web/`) | **`DEFERRED`** (rejected cleanly on Windows) | **`NOT RUN`** | **`NOT RUN`** | **`DEFERRED`** (`DISTRIBUTION_IOS_01`) | **`NOT RELEASED`** | **`PARTIAL`** (Phase 04A) | Contract only |

---

## 5. Workflow Verification & Remaining Open Gates

- **Workflows Checked (`tests/distributionTargets.test.ts` — static & structural validation; NOT executed on GitHub Actions yet because branch has not been pushed):**
  - `.github/workflows/ci-core.yml`: `permissions: { contents: read }`, zero deployment, runs `npm ci`, `typecheck`, `lint`, `test`.
  - `.github/workflows/build-web.yml`: manual `workflow_dispatch` (`ref`, `channel_release_id`), `permissions: { contents: read }`, builds `dist/web/`, verifies `index.html`/`.nojekyll`/`build-info.json`, uploads 14-day artifact only.
  - `.github/workflows/deploy-pages.yml`: preserved existing compatibility while updating build command to `npm run build:web` and artifact path to `./dist/web`.
- **Scientific & Hardware Gates Still Open (NOT Waived by `SP-DIST-0001`):**
  1. Physical Windows 11 PC live geolocation (`GAP-008`).
  2. Independent multi-point external `pyproj`/`cct` 3D ECEF benchmark (`GAP-009`).
  3. Phase 03/04 owner manual walkthrough & optional QGIS/live OSM verification (`GAP-010`).
  4. Physical Android device / Capacitor WebView testing (`DISTRIBUTION_ANDROID_01`) and macOS/iOS TestFlight (`DISTRIBUTION_IOS_01`).
  5. Note: OpenLayers initial-mount warning (`GAP-007`) and Phase 04A Chrome cross-route regression were observed **`0` console errors / `0` console warnings** during this `DISTRIBUTION 00` browser run!

---

## 6. Post-Bugfix Multi-Target Re-Verification (`SP-FIX-GIS-0001-POLYGON-SELECTION`)

After applying the targeted GIS selection-state bugfix (`openLayersMapAdapter.ts`, `drawClickGuard.ts`, `mapTypes.ts`, `mapSelectionState.ts`, `MapScreen.tsx`), re-executed the full sequential sibling-isolation verification (`local → web → android-web → local` + failed `invalid-target` & `ios-web` builds):
- `npm run typecheck`, `npm run lint`, and `npm test` (**17/17 files, 104/104 tests PASS**) exit `0`.
- All three web channels (`dist/local/`, `dist/web/`, `dist/android-web/`) rebuilt cleanly with verified SHA-256 sibling isolation and distinct asset bases (`/`, `/geodesy/`, `./`); no deployment or native packaging was triggered.
