import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import {
  assertBuildableWebTarget,
  assertSafeIsolatedOutDir,
  DISTRIBUTION_TARGETS,
  resolveBuildTargetId,
  type BuildTargetId,
} from './src/app/buildTarget.ts';

interface PackageJsonShape {
  readonly version: string;
}

function readAppVersion(projectRoot: string): string {
  const pkg = JSON.parse(
    readFileSync(join(projectRoot, 'package.json'), 'utf8'),
  ) as PackageJsonShape;
  return pkg.version;
}

function readLockfileSha256Short(projectRoot: string): string {
  const lockPath = join(projectRoot, 'package-lock.json');
  if (!existsSync(lockPath)) {
    return 'missing';
  }
  return createHash('sha256')
    .update(readFileSync(lockPath))
    .digest('hex')
    .slice(0, 16);
}

function readGitMetadata(projectRoot: string): {
  readonly shaFull: string;
  readonly shaShort: string;
  readonly dirty: boolean;
} {
  try {
    const shaFull = execSync('git rev-parse HEAD', {
      cwd: projectRoot,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
    const statusOut = execSync('git status --porcelain', {
      cwd: projectRoot,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
      .toString('utf8')
      .trim();
    return {
      shaFull,
      shaShort: shaFull.slice(0, 7),
      dirty: statusOut.length > 0,
    };
  } catch {
    return {
      shaFull: 'unknown',
      shaShort: 'unknown',
      dirty: true,
    };
  }
}

function collectFilesRecursively(dir: string): string[] {
  if (!existsSync(dir)) {
    return [];
  }
  const results: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursively(full));
    } else {
      results.push(full);
    }
  }
  return results.sort();
}

function createTargetBuildInfoPlugin(params: {
  readonly projectRoot: string;
  readonly outDirRelative: string;
  readonly metadata: Record<string, unknown>;
  readonly gitShaFull: string;
  readonly lockfileSha256Short: string;
}): Plugin {
  return {
    name: 'tlu-target-build-info',
    apply: 'build',
    closeBundle() {
      const absDistParent = resolve(params.projectRoot, 'dist');
      const absOutDir = resolve(params.projectRoot, params.outDirRelative);
      if (!absOutDir.startsWith(`${absDistParent}${sep}`)) {
        throw new Error(
          `Refusing to emit build-info.json outside isolated dist/<target>: ${params.outDirRelative}`,
        );
      }

      // Compute SHA-256 of every generated artifact file EXCEPT build-info.json itself (no self-referential hash)
      const fileSha256: Record<string, string> = {};
      for (const filePath of collectFilesRecursively(absOutDir)) {
        const relPath = relative(absOutDir, filePath).replaceAll('\\', '/');
        if (relPath === 'build-info.json') {
          continue;
        }
        fileSha256[relPath] = createHash('sha256')
          .update(readFileSync(filePath))
          .digest('hex');
      }

      const payload = {
        ...params.metadata,
        gitShaFull: params.gitShaFull,
        nodeVersion: process.version,
        lockfileSha256Short: params.lockfileSha256Short,
        fileCount: Object.keys(fileSha256).length,
        fileSha256,
      };

      writeFileSync(
        join(absOutDir, 'build-info.json'),
        `${JSON.stringify(payload, null, 2)}\n`,
        'utf8',
      );
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const projectRoot = resolve(import.meta.dirname);
  const targetId: BuildTargetId = resolveBuildTargetId({
    mode,
    explicitEnvTarget: process.env.TLU_BUILD_TARGET,
    command,
  });

  const targetSpec =
    command === 'build'
      ? assertBuildableWebTarget(targetId)
      : DISTRIBUTION_TARGETS[targetId];

  assertSafeIsolatedOutDir(targetSpec.outDir);

  const absDistParent = resolve(projectRoot, 'dist');
  const absOutDir = resolve(projectRoot, targetSpec.outDir);
  if (!absOutDir.startsWith(`${absDistParent}${sep}`)) {
    throw new Error(
      `Resolved outDir "${targetSpec.outDir}" escapes isolated dist/ directory.`,
    );
  }

  const appVersion = readAppVersion(projectRoot);
  const gitMeta = readGitMetadata(projectRoot);
  const isDevServer = command === 'serve' && mode === 'development';
  const channelReleaseId =
    process.env.TLU_CHANNEL_RELEASE_ID?.trim() || 'UNRELEASED';
  const isImmutableRelease =
    !isDevServer && !gitMeta.dirty && channelReleaseId !== 'UNRELEASED';
  const buildTimestampUtc = new Date().toISOString();

  const buildIdentity = {
    targetId: targetSpec.id,
    channelKey: targetSpec.channelKey,
    targetLabelVi: targetSpec.labelVi,
    appVersion,
    channelReleaseId,
    gitShaShort: gitMeta.shaShort,
    gitDirty: gitMeta.dirty,
    isDevServer,
    isImmutableRelease,
    buildTimestampUtc,
    outputPath: targetSpec.outDir,
    assetBase: targetSpec.assetBase,
    scientificCoreStatus: 'PARTIAL — Phase 04A (còn 5 cổng kiểm định mở)',
    distributionStatus: isDevServer
      ? 'DEV_SERVER_NOT_RELEASE'
      : isImmutableRelease
        ? 'IMMUTABLE_CANDIDATE'
        : 'LOCAL_BUILD_UNRELEASED',
  } as const;

  return {
    base: targetSpec.assetBase,
    plugins: [
      react(),
      createTargetBuildInfoPlugin({
        projectRoot,
        outDirRelative: targetSpec.outDir,
        metadata: buildIdentity,
        gitShaFull: gitMeta.shaFull,
        lockfileSha256Short: readLockfileSha256Short(projectRoot),
      }),
    ],
    define: {
      __TLU_BUILD_META__: JSON.stringify(buildIdentity),
    },
    build: {
      outDir: targetSpec.outDir,
      // Cleans ONLY this target's isolated directory (dist/<target>), never sibling directories
      emptyOutDir: true,
    },
    server: {
      host: 'localhost',
      port: 5173,
      strictPort: false,
    },
    preview: {
      host: 'localhost',
      port: targetSpec.previewPort,
      strictPort: false,
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    },
    test: {
      include: ['tests/**/*.test.ts'],
      environment: 'node',
    },
  };
});
