import { useCallback, useEffect, useState } from 'react';
import {
  parseHashRoute,
  toHashHref,
  type ParsedRoute,
  type RouteId,
} from './routes.ts';

function readCurrentRoute(): ParsedRoute {
  if (typeof window === 'undefined') {
    return { routeId: 'home', recognized: true, normalizedPath: '/' };
  }
  return parseHashRoute(window.location.hash);
}

export interface HashNavigationState {
  readonly routeId: RouteId;
  readonly recognized: boolean;
  readonly normalizedPath: string;
  navigate: (target: RouteId) => void;
  goBackOrHome: () => void;
}

export function useHashRoute(): HashNavigationState {
  const [parsed, setParsed] = useState<ParsedRoute>(readCurrentRoute);

  useEffect(() => {
    if (window.location.hash === '') {
      window.history.replaceState(null, '', '#/');
    }

    const handleHashChange = () => {
      setParsed(readCurrentRoute());
    };

    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  const navigate = useCallback((target: RouteId) => {
    const targetHash = toHashHref(target);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    } else {
      setParsed(parseHashRoute(targetHash));
    }
  }, []);

  const goBackOrHome = useCallback(() => {
    if (parsed.routeId === 'home') {
      return;
    }
    navigate('home');
  }, [navigate, parsed.routeId]);

  return {
    routeId: parsed.routeId,
    recognized: parsed.recognized,
    normalizedPath: parsed.normalizedPath,
    navigate,
    goBackOrHome,
  };
}
