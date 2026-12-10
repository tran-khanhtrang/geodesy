import packageConfig from '../../package.json';

/**
 * Dynamic application version sourced directly from package.json.
 * Keeps UI badges, About page, and Settings synchronized with a single source of truth.
 */
export const APP_VERSION: string = packageConfig.version;

export const APP_RELEASE_LABEL = 'Coordinate Transformation';

export const APP_VERSION_DISPLAY = `v${APP_VERSION}`;

export const APP_VERSION_BADGE = `v${APP_VERSION} — ${APP_RELEASE_LABEL}`;
