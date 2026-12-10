import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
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

describe('Architectural dependency boundaries (Phase 00–02)', () => {
  const pureLayers = [
    join(PROJECT_ROOT, 'src', 'core'),
    join(PROJECT_ROOT, 'src', 'domain'),
  ];

  it('keeps src/core and src/domain free of React, DOM, browser APIs, and platform/UI imports', () => {
    const forbiddenImportPatterns = [
      /from\s+['"]react(?:-dom)?['"]/,
      /from\s+['"][^'"]*\/(?:platform|features|app|shared)\//,
      /from\s+['"]@capacitor\//,
      /from\s+['"](?:ol|@turf\/)/,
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

  it('isolates proj4 strictly inside proj4Adapter.ts and geographiclib-geodesic inside geodesicAdapter.ts', () => {
    const srcFiles = collectTypeScriptFiles(join(PROJECT_ROOT, 'src'));
    const proj4Importers = srcFiles
      .filter((filePath) => {
        const content = readFileSync(filePath, 'utf8');
        return /from\s+['"]proj4['"]/.test(content);
      })
      .map((filePath) =>
        relative(PROJECT_ROOT, filePath).replaceAll('\\', '/'),
      );

    expect(proj4Importers).toEqual(['src/core/geodesy/proj4Adapter.ts']);

    const geodImporters = srcFiles
      .filter((filePath) => {
        const content = readFileSync(filePath, 'utf8');
        return /from\s+['"]geographiclib-geodesic['"]/.test(content);
      })
      .map((filePath) =>
        relative(PROJECT_ROOT, filePath).replaceAll('\\', '/'),
      );

    expect(geodImporters).toEqual(['src/core/geodesy/geodesicAdapter.ts']);
  });

  it('does not include Phase 04+ reserved GIS/PWA/mobile toolchains', () => {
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
      'ol',
      '@turf/turf',
      '@capacitor/core',
      '@capacitor/cli',
      '@capacitor/android',
    ];

    for (const pkgName of forbiddenPackages) {
      expect(allDeps[pkgName]).toBeUndefined();
    }
    expect(allDeps.proj4).toBeDefined();
    expect(allDeps['geographiclib-geodesic']).toBeDefined();
  });
});
