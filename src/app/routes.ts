export type FeatureRouteId =
  | 'positioning'
  | 'coordinate'
  | 'projection'
  | 'helmert'
  | 'map'
  | 'calculator'
  | 'points'
  | 'settings';

export type RouteId = 'home' | FeatureRouteId | 'about';

export interface RouteDefinition {
  readonly id: RouteId;
  readonly path: string;
  readonly hash: string;
  readonly isFeatureModule: boolean;
  readonly order: number;
}

export const ROUTES: readonly RouteDefinition[] = [
  { id: 'home', path: '/', hash: '#/', isFeatureModule: false, order: 0 },
  {
    id: 'positioning',
    path: '/positioning',
    hash: '#/positioning',
    isFeatureModule: true,
    order: 1,
  },
  {
    id: 'coordinate',
    path: '/coordinate',
    hash: '#/coordinate',
    isFeatureModule: true,
    order: 2,
  },
  {
    id: 'projection',
    path: '/projection',
    hash: '#/projection',
    isFeatureModule: true,
    order: 3,
  },
  {
    id: 'helmert',
    path: '/helmert',
    hash: '#/helmert',
    isFeatureModule: true,
    order: 4,
  },
  {
    id: 'map',
    path: '/map',
    hash: '#/map',
    isFeatureModule: true,
    order: 5,
  },
  {
    id: 'calculator',
    path: '/calculator',
    hash: '#/calculator',
    isFeatureModule: true,
    order: 6,
  },
  {
    id: 'points',
    path: '/points',
    hash: '#/points',
    isFeatureModule: true,
    order: 7,
  },
  {
    id: 'settings',
    path: '/settings',
    hash: '#/settings',
    isFeatureModule: true,
    order: 8,
  },
  {
    id: 'about',
    path: '/about',
    hash: '#/about',
    isFeatureModule: false,
    order: 9,
  },
] as const;

export const FEATURE_ROUTES: readonly RouteDefinition[] = ROUTES.filter(
  (route) => route.isFeatureModule,
);

const PATH_TO_ROUTE = new Map<string, RouteId>(
  ROUTES.map((route) => [route.path, route.id]),
);

const ROUTE_TO_HASH = new Map<RouteId, string>(
  ROUTES.map((route) => [route.id, route.hash]),
);

export function normalizeHashToPath(rawHash: string): string {
  const withoutHash = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const trimmed = withoutHash.trim();
  if (trimmed === '' || trimmed === '/') {
    return '/';
  }
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const withoutTrailingSlash =
    withLeadingSlash.length > 1 && withLeadingSlash.endsWith('/')
      ? withLeadingSlash.slice(0, -1)
      : withLeadingSlash;
  return withoutTrailingSlash.toLowerCase();
}

export interface ParsedRoute {
  readonly routeId: RouteId;
  readonly recognized: boolean;
  readonly normalizedPath: string;
}

export function parseHashRoute(rawHash: string): ParsedRoute {
  const normalizedPath = normalizeHashToPath(rawHash);
  const matched = PATH_TO_ROUTE.get(normalizedPath);
  if (matched !== undefined) {
    return {
      routeId: matched,
      recognized: true,
      normalizedPath,
    };
  }
  return {
    routeId: 'home',
    recognized: false,
    normalizedPath,
  };
}

export function toHashHref(routeId: RouteId): string {
  return ROUTE_TO_HASH.get(routeId) ?? '#/';
}
