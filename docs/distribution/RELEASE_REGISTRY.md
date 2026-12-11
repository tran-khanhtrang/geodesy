# Multi-Platform Release & Distribution Registry — TLU Geodesy Lab

**Last Updated:** 2026-12-11  
**Authoritative Application SemVer (`package.json`):** `0.0.5` *(not bumped for build-isolation refactoring)*  
**Scientific Core Savepoint:** `SP-0006-TLU-GEODESY-LAB-COMPREHENSIVE-AUDIT` (`6358a1b`, status **`PARTIAL`**)  
**Distribution Foundation Savepoint:** `SP-DIST-0001-TLU-GEODESY-LAB-BUILD-ISOLATION` *(local branch `feature/distribution-foundation`, pending commit — NOT pushed or merged to `main`)*

> **Governance Rule:** A channel build or deployment passing does **not** override or close open scientific validation gates (`GAP-008` real Windows 11 PC geolocation, `GAP-009` independent multi-point `pyproj`/`cct` 3D ECEF benchmark, Phase 03/04 owner manual walkthrough, and post-fix Chrome visual QA). Scientific status and channel status are tracked separately below.

---

## 1. Channel Status Matrix

| Channel | Core SemVer | Channel Release ID | Last Built Commit / Ref | Last Deployed / Released Ref | Build Status | Runtime / Device Status | Deployment / Release Status | Scientific Core Status | Evidence |
|---|---|---|---|---|---|---|---|---|---|
| **`CORE`** | `0.0.5` | `SP-0006` | `feature/distribution-foundation` (local) / `6358a1b` (`main`) | `SP-0006` (`6358a1b`) | **PASS** (`typecheck`, `lint`, `16/16` files, `99/99` tests) | Baseline Chrome QA PASS (`v0.0.5`); physical PC geolocation **`NOT RUN`** | N/A (shared source) | **`PARTIAL`** (62/67 mandatory PASS; 5 gates open) | [`docs/AUDIT_REPORT_PHASE_04A.md`](../AUDIT_REPORT_PHASE_04A.md) |
| **`LOCAL-WEB`** (`dist/local/`, `/`) | `0.0.5` | `UNRELEASED` | `feature/distribution-foundation` (local) | `NOT RELEASED` | **PASS** (isolated `dist/local/`) | Local HTTP preview verified; browser smoke documented in `VALIDATION_REPORT.md` | **NOT APPLICABLE** (local PC build) | Inherited **`PARTIAL`** | [`docs/distribution/VALIDATION_REPORT.md`](VALIDATION_REPORT.md) |
| **`PUBLIC-WEB`** (`dist/web/`, `/geodesy/`) | `0.0.5` | Historical `main@3b9e95c` (pre-isolation) · Local `UNRELEASED` | `feature/distribution-foundation` (local `dist/web/`) | Historical live deploy: `main` @ `3b9e95c` (GitHub Actions Run `#48748582479`, HTTP 200 verified `2026-12-11`) | **PASS** (local isolated `dist/web/`) | Local `/geodesy/` HTTP preview verified; live `3b9e95c` returned HTTP 200 | **DEFERRED in `DISTRIBUTION 00`** *(live site remains on `3b9e95c`; branch NOT pushed/deployed)* | Inherited **`PARTIAL`** | Run `#48748582479` · [`docs/distribution/VALIDATION_REPORT.md`](VALIDATION_REPORT.md) |
| **`ANDROID`** (`dist/android-web/`, `./`) | `0.0.5` | `UNRELEASED` | `feature/distribution-foundation` (local `dist/android-web/` — **web bundle ONLY**) | `NOT RELEASED` (`NO APK/AAB`) | **PASS (Web bundle ONLY)** · Native APK: **`NOT BUILT`** | Browser smoke only (`4175`); Android device QA **`NOT RUN`** | **`DEFERRED`** (`DISTRIBUTION_ANDROID_01`) | Inherited **`PARTIAL`** | [`docs/distribution/VALIDATION_REPORT.md`](VALIDATION_REPORT.md) |
| **`IOS`** (`dist/ios-web/`, `./`) | `0.0.5` | `UNRELEASED` | `NOT BUILT` | `NOT RELEASED` (`NO IPA/TestFlight`) | **`DEFERRED`** (rejected cleanly on build) | **`NOT RUN`** | **`DEFERRED`** (`DISTRIBUTION_IOS_01`) | Inherited **`PARTIAL`** | [`docs/distribution/ARCHITECTURE.md`](ARCHITECTURE.md) |

---

## 2. Independent Savepoint & Channel Tagging Track

All existing core savepoints (`SP-0001` through `SP-0006`) remain untouched and immutable. Distribution milestones use a dedicated parallel track:

- `SP-DIST-0001-TLU-GEODESY-LAB-BUILD-ISOLATION` — multi-platform build isolation foundation (local branch `feature/distribution-foundation`).
- `SP-WEB-0001...` — reserved for future explicitly approved public web releases (`DISTRIBUTION_WEB_01`).
- `SP-ANDROID-0001...` — reserved for future Android APK/AAB checkpoints (`DISTRIBUTION_ANDROID_01`).
- `SP-IOS-0001...` — reserved for future iOS/TestFlight checkpoints (`DISTRIBUTION_IOS_01`).

---

## 3. Immutable-Ref Deployment & Rollback Policy

### Artifact Retention vs. Permanent Release Assets
- **GitHub Actions CI artifacts** (e.g., `build-web.yml` `retention-days: 14`) are **short-term inspection artifacts**, NOT permanent release storage.
- For any future approved release, publish or archive the immutable commit SHA/tag, `build-info.json` manifest, and binary/archive SHA-256 checksum inside a dedicated Release record (e.g., GitHub Release asset or signed tag notes). Never rely solely on mutable `main` to reproduce an older release.

### Proposed Transition for `.github/workflows/deploy-pages.yml`
- On `main`, the existing `deploy-pages.yml` currently triggers on `push: [main]` and `workflow_dispatch`. In `DISTRIBUTION 00`, this trigger was preserved (not silently disabled) while updating the build step on `feature/distribution-foundation` to `npm run build:web` (`dist/web/`).
- **Recommended hardening in `DISTRIBUTION_WEB_01`:** change `deploy-pages.yml` trigger to `workflow_dispatch` accepting an explicit immutable `ref` / `SP-WEB-*` tag (or GitHub Release publication event), so merging to `main` never auto-publishes an unreviewed web bundle.

### Channel-Specific Rollback Procedure
1. **Public Web (`PUBLIC-WEB`):**
   - Identify the last known-good immutable commit SHA or `SP-WEB-*` tag from this registry.
   - Re-run the authorized web deployment workflow targeting that immutable SHA/tag (do **NOT** `git reset --hard` or force-push `main`).
   - Verify HTTP 200 on `https://tran-khanhtrang.github.io/geodesy/` and verify `About → Thông tin bản dựng` shows the restored commit SHA.
   - **Data note:** Existing IndexedDB records on user browsers (`SURVEY_DATA_SCHEMA_VERSION = 1`) remain intact on the same origin; never roll back across a breaking IndexedDB schema upgrade without keeping forward-compatible read handling and reminding users to export GeoJSON/CSV backups first.
2. **Future Android (`ANDROID`):**
   - Android does not allow downgrading an installed app over a higher `versionCode`. Rollback requires checking out the previously approved core commit SHA, building a fresh `dist/android-web/`, incrementing `versionCode`, signing, and publishing the recovery build. User local data inside the app container is preserved only across compatible schema versions; export backups remain the user's safeguard.
3. **Future iOS (`IOS`):**
   - TestFlight / App Store rollback requires submitting a new build with a monotonically increased `CFBundleVersion` compiled from the previously approved immutable core commit SHA.
