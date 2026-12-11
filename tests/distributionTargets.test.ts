import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { BUILD_METADATA } from '../src/app/buildMetadata.ts';
import {
  assertBuildableWebTarget,
  assertSafeIsolatedOutDir,
  BUILD_TARGET_IDS,
  DISTRIBUTION_TARGETS,
  isValidBuildTargetId,
  resolveBuildTargetId,
} from '../src/app/buildTarget.ts';

const PROJECT_ROOT = resolve(import.meta.dirname, '..');

describe('Distribution target contracts & build isolation (DISTRIBUTION 00)', () => {
  it('defines exact isolated output directories, asset bases, and distinct preview ports for all 4 targets', () => {
    expect(BUILD_TARGET_IDS).toEqual([
      'local-web',
      'github-pages',
      'android-web',
      'ios-web',
    ]);

    expect(DISTRIBUTION_TARGETS['local-web'].assetBase).toBe('/');
    expect(DISTRIBUTION_TARGETS['local-web'].outDir).toBe('dist/local');

    expect(DISTRIBUTION_TARGETS['github-pages'].assetBase).toBe('/geodesy/');
    expect(DISTRIBUTION_TARGETS['github-pages'].outDir).toBe('dist/web');

    expect(DISTRIBUTION_TARGETS['android-web'].assetBase).toBe('./');
    expect(DISTRIBUTION_TARGETS['android-web'].outDir).toBe('dist/android-web');

    expect(DISTRIBUTION_TARGETS['ios-web'].assetBase).toBe('./');
    expect(DISTRIBUTION_TARGETS['ios-web'].outDir).toBe('dist/ios-web');
    expect(DISTRIBUTION_TARGETS['ios-web'].status).toBe('deferred_contract');

    // Distinct isolated output directories and preview ports
    const outDirs = BUILD_TARGET_IDS.map((id) => DISTRIBUTION_TARGETS[id].outDir);
    const ports = BUILD_TARGET_IDS.map(
      (id) => DISTRIBUTION_TARGETS[id].previewPort,
    );
    expect(new Set(outDirs).size).toBe(BUILD_TARGET_IDS.length);
    expect(new Set(ports).size).toBe(BUILD_TARGET_IDS.length);

    for (const outDir of outDirs) {
      expect(() => assertSafeIsolatedOutDir(outDir)).not.toThrow();
    }
  });

  it('rejects invalid target names and deferred native-only contracts without silent fallbacks', () => {
    expect(isValidBuildTargetId('local-web')).toBe(true);
    expect(isValidBuildTargetId('bogus-channel')).toBe(false);

    expect(resolveBuildTargetId({ mode: 'local-web', command: 'build' })).toBe(
      'local-web',
    );
    expect(
      resolveBuildTargetId({ mode: 'github-pages', command: 'build' }),
    ).toBe('github-pages');
    expect(resolveBuildTargetId({ mode: 'android-web', command: 'build' })).toBe(
      'android-web',
    );
    expect(
      resolveBuildTargetId({ mode: 'production', command: 'build' }),
    ).toBe('local-web');
    expect(resolveBuildTargetId({ mode: 'test', command: 'serve' })).toBe(
      'local-web',
    );

    expect(() =>
      resolveBuildTargetId({ mode: 'invalid-target', command: 'build' }),
    ).toThrow(/Invalid Vite mode \/ build target/);

    expect(() =>
      resolveBuildTargetId({
        mode: 'local-web',
        explicitEnvTarget: 'not-a-target',
        command: 'build',
      }),
    ).toThrow(/Invalid build target/);

    // Deferred ios-web contract cannot be built on Windows in DISTRIBUTION 00
    expect(() => assertBuildableWebTarget('ios-web')).toThrow(/deferred contract/);

    // Unsafe cleanup paths rejected
    expect(() => assertSafeIsolatedOutDir('dist')).toThrow(/Unsafe output directory/);
    expect(() => assertSafeIsolatedOutDir('dist/')).toThrow(/Unsafe output directory/);
    expect(() => assertSafeIsolatedOutDir('dist/../src')).toThrow(/Unsafe output directory/);
    expect(() => assertSafeIsolatedOutDir('public')).toThrow(/Unsafe output directory/);
  });

  it('exposes Windows-compatible target npm scripts and reserves native build names without fake stubs', () => {
    const pkg = JSON.parse(
      readFileSync(join(PROJECT_ROOT, 'package.json'), 'utf8'),
    ) as { version: string; scripts: Record<string, string> };

    const requiredScripts = [
      'dev',
      'build',
      'preview',
      'build:local',
      'preview:local',
      'build:web',
      'preview:web',
      'build:android:web',
      'preview:android:web',
      'typecheck',
      'lint',
      'test',
    ];
    for (const name of requiredScripts) {
      expect(pkg.scripts[name], `Missing script "${name}"`).toBeTruthy();
      // Ensure Windows compatibility (no Bash-only inline env assignments like FOO=bar)
      expect(pkg.scripts[name]).not.toMatch(/^[A-Z0-9_]+=/);
    }

    // Native APK/IPA script names stay reserved until actual toolchains are implemented
    expect(pkg.scripts['build:android']).toBeUndefined();
    expect(pkg.scripts['build:ios']).toBeUndefined();

    // Runtime build identity stays synchronized with package.json & leaks no local machine paths
    expect(BUILD_METADATA.appVersion).toBe(pkg.version);
    expect(BUILD_METADATA.outputPath).not.toMatch(/^[A-Za-z]:\\/);
    expect(BUILD_METADATA.isImmutableRelease).toBe(false);
  });

  it('keeps Core CI and Web Build workflows least-privileged and separated from Pages deployment', () => {
    const ciCore = readFileSync(
      join(PROJECT_ROOT, '.github', 'workflows', 'ci-core.yml'),
      'utf8',
    );
    const buildWeb = readFileSync(
      join(PROJECT_ROOT, '.github', 'workflows', 'build-web.yml'),
      'utf8',
    );
    const deployPages = readFileSync(
      join(PROJECT_ROOT, '.github', 'workflows', 'deploy-pages.yml'),
      'utf8',
    );

    expect(ciCore).toContain('contents: read');
    expect(ciCore).not.toContain('deploy-pages');
    expect(ciCore).not.toContain('pages: write');

    expect(buildWeb).toContain('workflow_dispatch:');
    expect(buildWeb).toContain('contents: read');
    expect(buildWeb).toContain('npm run build:web');
    expect(buildWeb).toContain('dist/web/');
    expect(buildWeb).not.toContain('deploy-pages');
    expect(buildWeb).not.toContain('pages: write');

    // Existing deploy-pages workflow stays aligned with isolated dist/web output
    expect(deployPages).toContain('npm run build:web');
    expect(deployPages).toContain("path: './dist/web'");
  });
});
