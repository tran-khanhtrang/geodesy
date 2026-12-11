import { APP_VERSION } from './version.ts';
import {
  DISTRIBUTION_TARGETS,
  type BuildTargetId,
  type ChannelRegistryKey,
} from './buildTarget.ts';

/**
 * Concise, truthful build identity injected at build time via Vite `define`.
 * Contains zero secrets, zero absolute local machine paths, and zero personal location data.
 */
export interface BuildIdentityMetadata {
  readonly targetId: BuildTargetId;
  readonly channelKey: ChannelRegistryKey;
  readonly targetLabelVi: string;
  readonly appVersion: string;
  readonly channelReleaseId: string;
  readonly gitShaShort: string;
  readonly gitDirty: boolean;
  readonly isDevServer: boolean;
  readonly isImmutableRelease: boolean;
  readonly buildTimestampUtc: string;
  readonly outputPath: string;
  readonly assetBase: string;
  readonly scientificCoreStatus: string;
  readonly distributionStatus: string;
}

declare const __TLU_BUILD_META__: BuildIdentityMetadata | undefined;

const FALLBACK_BUILD_META: BuildIdentityMetadata = {
  targetId: 'local-web',
  channelKey: 'LOCAL-WEB',
  targetLabelVi: DISTRIBUTION_TARGETS['local-web'].labelVi,
  appVersion: APP_VERSION,
  channelReleaseId: 'UNRELEASED',
  gitShaShort: 'local',
  gitDirty: true,
  isDevServer: true,
  isImmutableRelease: false,
  buildTimestampUtc: 'runtime-fallback',
  outputPath: DISTRIBUTION_TARGETS['local-web'].outDir,
  assetBase: DISTRIBUTION_TARGETS['local-web'].assetBase,
  scientificCoreStatus: 'PARTIAL — Phase 04A (còn 5 cổng kiểm định mở)',
  distributionStatus: 'DEV_OR_TEST_RUNTIME',
};

export const BUILD_METADATA: BuildIdentityMetadata =
  typeof __TLU_BUILD_META__ !== 'undefined'
    ? __TLU_BUILD_META__
    : FALLBACK_BUILD_META;
