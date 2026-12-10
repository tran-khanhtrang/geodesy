import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const PROJECT_ROOT = resolve(import.meta.dirname, '..');

function collectTypeScriptFiles(dir: string): string[] {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTypeScriptFiles(fullPath));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      files.push(fullPath);
    }
  }
  return files;
}

describe('Phase 00 architectural dependency boundaries', () => {
  const pureLayers = [
    join(PROJECT_ROOT, 'src', 'core'),
    join(PROJECT_ROOT, 'src', 'domain'),
  ];

  it('keeps src/core and src/domain free of React, DOM, browser APIs, and platform/UI imports', () => {
    const forbiddenImportPatterns = [
      /from\s+['"]react(?:-dom)?['"]/,
      /from\s+['"][^'"]*\/(?:platform|features|app|shared)\//,
      /from\s+['"]@capacitor\//,
      /from\s+['"](?:proj4|ol|@turf\/)/,
    ];
    const forbiddenGlobalPatterns = [
      /\bwindow\b/,
      /\bdocument\b/,
      /\blocalStorage\b/,
      /\bnavigator\b/,
      /\bindexedDB\b/,
    ];

    for (const layerDir of pureLayers) {
      const files = collectTypeScriptFiles(layerDir);
      expect(files.length).toBeGreaterThan(0);

      for (const filePath of files) {
        const content = readFileSync(filePath, 'utf8');
        for (const pattern of forbiddenImportPatterns) {
          expect(
            pattern.test(content),
            `Forbidden import ${pattern} found in ${filePath}`,
          ).toBe(false);
        }
        for (const pattern of forbiddenGlobalPatterns) {
          expect(
            pattern.test(content),
            `Forbidden browser global ${pattern} found in ${filePath}`,
          ).toBe(false);
        }
      }
    }
  });

  it('does not include mobile/GIS/reserved Phase 01+ toolchains in Phase 00', () => {
    expect(existsSync(join(PROJECT_ROOT, 'android'))).toBe(false);

    const pkg = JSON.parse(
      readFileSync(join(PROJECT_ROOT, 'package.json'), 'utf8'),
    ) as {
      dependencies?: Record<string, string>;
      devDependencies?: Record<string, string>;
    };

    const allDeps = {
      ...pkg.dependencies,
      ...pkg.devDependencies,
    };

    const forbiddenPackages = [
      'proj4',
      'ol',
      '@turf/turf',
      '@capacitor/core',
      '@capacitor/cli',
      '@capacitor/android',
    ];

    for (const pkgName of forbiddenPackages) {
      expect(allDeps[pkgName]).toBeUndefined();
    }
  });
});
