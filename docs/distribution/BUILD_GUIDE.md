# Multi-Platform Build & Preview Guide — TLU Geodesy Lab

**Verified Toolchain:** Windows 11 · Node.js `v24.12.0` (`package.json` engines: `^22.12.0 || >=24.0.0`) · npm `11.6.2`  
**Working Directory:** `tlu-geodesy-lab/`

---

## 1. Clean Installation & Shared Verification

Run all commands in Windows PowerShell from `tlu-geodesy-lab/` (use `npm.cmd` if PowerShell execution policy restricts `npm.ps1`):

```powershell
# Reproducible install from committed package-lock.json
npm ci

# Shared scientific & architectural regression checks (identical across all targets)
npm run typecheck
npm run lint
npm test
```

*(Note on Windows Vitest path casing: ensure your shell working directory uses the canonical drive letter, e.g., `Set-Location 'T:\ThuyVan\Code\Geodesy\tlu-geodesy-lab'`.)*

---

## 2. Channel-Specific Build & Local Preview Commands

All scripts are Windows-native (using Vite `--mode <target>` — zero Bash-only syntax) and bind previews to loopback (`localhost`) on distinct ports with `Cache-Control: no-cache, no-store, must-revalidate`:

| Channel | Build Command | Isolated Output | Preview Command | Local Loopback URL |
|---|---|---|---|---|
| **Local PC Web** *(default alias)* | `npm run build:local` *(or `npm run build`)* | `dist/local/` (`base: '/'`) | `npm run preview:local` *(or `npm run preview`)* | `http://localhost:4173/` |
| **GitHub Pages** | `npm run build:web` | `dist/web/` (`base: '/geodesy/'`) | `npm run preview:web` | `http://localhost:4174/geodesy/` |
| **Android Embedded Web** *(web assets ONLY — NOT an APK)* | `npm run build:android:web` | `dist/android-web/` (`base: './'`) | `npm run preview:android:web` | `http://localhost:4175/` *(browser smoke only)* |
| **Development Server** *(NOT a release artifact)* | — | In-memory | `npm run dev` | `http://localhost:5173/` |

### Reserved Native Commands (Deferred)
- `build:android` and `build:ios` are intentionally **reserved** for future Capacitor tracks (`DISTRIBUTION_ANDROID_01` / `DISTRIBUTION_IOS_01`) and are **not** stubbed as fake passing commands.
- Attempting to build an invalid target (e.g., `npx vite build --mode bogus`) or the deferred `ios-web` contract (`npx vite build --mode ios-web`) fails immediately with a non-zero exit code without touching any sibling `dist/<target>/` directory.

---

## 3. Isolated Output Structure & Metadata

Building all three web channels sequentially produces three strictly isolated directories under `dist/`:

```text
dist/
├── local/
│   ├── index.html          # asset refs: /assets/...
│   ├── favicon.svg
│   ├── .nojekyll
│   ├── build-info.json     # targetId: "local-web", non-self-referential fileSha256
│   └── assets/
├── web/
│   ├── index.html          # asset refs: /geodesy/assets/...
│   ├── favicon.svg
│   ├── .nojekyll           # disables GitHub Pages Jekyll processing
│   ├── build-info.json     # targetId: "github-pages", non-self-referential fileSha256
│   └── assets/
└── android-web/
    ├── index.html          # asset refs: ./assets/... (zero root-relative / links)
    ├── favicon.svg
    ├── .nojekyll
    ├── build-info.json     # targetId: "android-web", non-self-referential fileSha256
    └── assets/
```

- **Sequential vs. Parallel Builds:** On a single local checkout, run target builds **sequentially** (`build:local` → `build:web` → `build:android:web`). For parallel execution across channels, run each target in a separate Git worktree or separate CI job so Node/Vite caches and temporary directories never contend.
- **No `file://` Shortcut:** Do **not** double-click `dist/*/index.html` directly over `file://`. ES modules, CORS module loading, IndexedDB origin scoping, and W3C Geolocation secure-context checks require serving via HTTP (`npm run preview:*`) or HTTPS (GitHub Pages / native Capacitor WebView scheme).

---

## 4. Future Native Prerequisites (Not Required Today)

- **Future Android (`DISTRIBUTION_ANDROID_01`):** JDK 17/21, Android SDK + Build-Tools, Gradle, Capacitor CLI/Android (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`), and a physical Android test device (USB debugging). Build flow will be: `npm run build:android:web` → `npx cap sync android` → Gradle assembleDebug (or owner-approved signed release).
- **Future iOS (`DISTRIBUTION_IOS_01`):** macOS with Xcode, CocoaPods/SPM, Apple Developer account provisioning/signing, and TestFlight. Cannot be compiled on Windows 11.

---

## 5. Troubleshooting

- **Stale Version in Open Browser Tab:** All `preview:*` servers send `Cache-Control: no-cache, no-store, must-revalidate`. If an old tab stayed open across preview restarts, press `Ctrl+Shift+R` or open a fresh tab.
- **Data Missing Between `dev` and `preview` Ports:** `localhost:5173`, `localhost:4173`, `localhost:4174`, and `localhost:4175` are distinct browser origins with separate IndexedDB databases. Export points/geometries (GeoJSON/CSV/KML) in `#/points` to move data intentionally between origins.
- **GitHub Pages Subpath 404 on Local Preview:** When running `npm run preview:web`, always open **`http://localhost:4174/geodesy/`** (with `/geodesy/`), not `http://localhost:4174/`.
