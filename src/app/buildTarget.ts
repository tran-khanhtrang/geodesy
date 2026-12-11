/**
 * Authoritative multi-platform distribution target contracts (DISTRIBUTION 00).
 * Pure TypeScript module (zero Node/DOM/React imports) shared by Vite build config,
 * UI build-identity display, and automated distribution tests.
 */

export const BUILD_TARGET_IDS = [
  'local-web',
  'github-pages',
  'android-web',
  'ios-web',
] as const;

export type BuildTargetId = (typeof BUILD_TARGET_IDS)[number];

export type ChannelRegistryKey = 'LOCAL-WEB' | 'PUBLIC-WEB' | 'ANDROID' | 'IOS';

export interface DistributionTargetSpec {
  readonly id: BuildTargetId;
  readonly channelKey: ChannelRegistryKey;
  readonly labelVi: string;
  readonly intendedUse: string;
  readonly assetBase: string;
  readonly outDir: string;
  readonly previewPort: number;
  readonly previewPath: string;
  readonly status: 'implemented' | 'deferred_contract';
  readonly isEmbeddedBundle: boolean;
}

export const DISTRIBUTION_TARGETS: Readonly<
  Record<BuildTargetId, DistributionTargetSpec>
> = {
  'local-web': {
    id: 'local-web',
    channelKey: 'LOCAL-WEB',
    labelVi: 'Web cục bộ (PC Windows / localhost)',
    intendedUse: 'Windows PC, Chrome/Edge, local static preview',
    assetBase: '/',
    outDir: 'dist/local',
    previewPort: 4173,
    previewPath: '/',
    status: 'implemented',
    isEmbeddedBundle: false,
  },
  'github-pages': {
    id: 'github-pages',
    channelKey: 'PUBLIC-WEB',
    labelVi: 'GitHub Pages (/geodesy/)',
    intendedUse: 'Public static web hosted under repository subpath /geodesy/',
    assetBase: '/geodesy/',
    outDir: 'dist/web',
    previewPort: 4174,
    previewPath: '/geodesy/',
    status: 'implemented',
    isEmbeddedBundle: false,
  },
  'android-web': {
    id: 'android-web',
    channelKey: 'ANDROID',
    labelVi: 'Gói Web nhúng Android (chưa phải APK)',
    intendedUse:
      'Embedded local web bundle for future Capacitor Android webDir (NOT an installable APK)',
    assetBase: './',
    outDir: 'dist/android-web',
    previewPort: 4175,
    previewPath: '/',
    status: 'implemented',
    isEmbeddedBundle: true,
  },
  'ios-web': {
    id: 'ios-web',
    channelKey: 'IOS',
    labelVi: 'Gói Web nhúng iOS (hợp đồng tương lai)',
    intendedUse:
      'Deferred embedded web bundle contract for future Capacitor iOS / TestFlight (no Windows build)',
    assetBase: './',
    outDir: 'dist/ios-web',
    previewPort: 4176,
    previewPath: '/',
    status: 'deferred_contract',
    isEmbeddedBundle: true,
  },
};

export function isValidBuildTargetId(value: string): value is BuildTargetId {
  return (BUILD_TARGET_IDS as readonly string[]).includes(value);
}

/**
 * Validates and resolves the active distribution target.
 * Never falls back silently on invalid/unknown target names.
 */
export function resolveBuildTargetId(options: {
  readonly mode?: string;
  readonly explicitEnvTarget?: string;
  readonly command?: 'serve' | 'build';
}): BuildTargetId {
  const envTarget = options.explicitEnvTarget?.trim();
  if (envTarget && envTarget.length > 0) {
    if (!isValidBuildTargetId(envTarget)) {
      throw new Error(
        `Invalid build target "${envTarget}" in TLU_BUILD_TARGET. Valid targets: ${BUILD_TARGET_IDS.join(', ')}.`,
      );
    }
    return envTarget;
  }

  const mode = options.mode?.trim() ?? '';
  if (isValidBuildTargetId(mode)) {
    return mode;
  }

  // Compatibility defaults for standard Vite / Vitest commands only
  if (mode === 'test') {
    return 'local-web';
  }
  if (mode === 'development' && options.command === 'serve') {
    return 'local-web';
  }
  if (mode === 'production' || mode === '') {
    return 'local-web';
  }

  throw new Error(
    `Invalid Vite mode / build target "${mode}". Valid targets: ${BUILD_TARGET_IDS.join(', ')} (or standard Vite modes "development"/"production"/"test").`,
  );
}

/**
 * Ensures the target is currently buildable in DISTRIBUTION 00 (rejects deferred contracts like ios-web).
 */
export function assertBuildableWebTarget(
  targetId: BuildTargetId,
): DistributionTargetSpec {
  const spec = DISTRIBUTION_TARGETS[targetId];
  if (spec.status !== 'implemented') {
    throw new Error(
      `Target "${targetId}" is a deferred contract (${spec.intendedUse}) and is not built in DISTRIBUTION 00.`,
    );
  }
  return spec;
}

const ISOLATED_DIST_SUBDIR_PATTERN = /^dist\/[a-z0-9][a-z0-9-]*$/;

/**
 * Guards against wiping the parent dist/ folder or writing outside dist/<target>.
 */
export function assertSafeIsolatedOutDir(outDir: string): void {
  const normalized = outDir.replaceAll('\\', '/');
  if (
    !ISOLATED_DIST_SUBDIR_PATTERN.test(normalized) ||
    normalized.includes('..')
  ) {
    throw new Error(
      `Unsafe output directory "${outDir}". Every distribution target must output to a direct isolated subdirectory under "dist/<target>".`,
    );
  }
}
