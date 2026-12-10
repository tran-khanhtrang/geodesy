import { describe, expect, it } from 'vitest';
import {
  FEATURE_ROUTES,
  parseHashRoute,
  ROUTES,
  toHashHref,
} from '../src/app/routes.ts';

describe('Hash routing and 8-module navigation registry', () => {
  it('defines home plus exactly eight ordered feature destinations', () => {
    expect(FEATURE_ROUTES).toHaveLength(8);
    expect(FEATURE_ROUTES.map((r) => r.id)).toEqual([
      'positioning',
      'coordinate',
      'projection',
      'helmert',
      'map',
      'calculator',
      'points',
      'settings',
    ]);
    expect(FEATURE_ROUTES.map((r) => r.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it('round-trips every registered route through toHashHref and parseHashRoute', () => {
    for (const route of ROUTES) {
      const parsed = parseHashRoute(toHashHref(route.id));
      expect(parsed.routeId).toBe(route.id);
      expect(parsed.recognized).toBe(true);
      expect(parsed.normalizedPath).toBe(route.path);
    }
  });

  it('handles empty, trailing-slash, mixed-case, and unknown hash routes safely', () => {
    expect(parseHashRoute('')).toEqual({
      routeId: 'home',
      recognized: true,
      normalizedPath: '/',
    });
    expect(parseHashRoute('#/Map/')).toEqual({
      routeId: 'map',
      recognized: true,
      normalizedPath: '/map',
    });
    expect(parseHashRoute('#/unknown-screen')).toEqual({
      routeId: 'home',
      recognized: false,
      normalizedPath: '/unknown-screen',
    });
    expect(parseHashRoute('#/about')).toEqual({
      routeId: 'about',
      recognized: true,
      normalizedPath: '/about',
    });
  });
});
