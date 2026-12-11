import { lazy, Suspense, useEffect, useState } from 'react';
import type { MapHandoffPayload } from '../domain/models/mapHandoff.ts';
import type { PositionSnapshot } from '../domain/models/position.ts';
import { ROUTES, toHashHref, type RouteId } from './routes.ts';
import {
  resolveTheme,
  type ResolvedTheme,
  type ThemePreference,
} from './theme.ts';
import { useHashRoute } from './useHashRoute.ts';
import { useSurveyStore } from './useSurveyStore.ts';
import {
  loadThemePreference,
  saveThemePreference,
} from '../platform/web/themeStorage.ts';
import { getMessages } from '../shared/i18n/index.ts';
import { BrandMark } from '../shared/components/BrandMark.tsx';
import { FeatureIcon } from '../shared/components/FeatureIcon.tsx';
import { HomeScreen } from '../features/home/HomeScreen.tsx';
import { PositioningScreen } from '../features/positioning/PositioningScreen.tsx';
import { CoordinateScreen } from '../features/coordinate/CoordinateScreen.tsx';
import { ProjectionScreen } from '../features/projection/ProjectionScreen.tsx';
import { HelmertScreen } from '../features/helmert/HelmertScreen.tsx';
import { CalculatorScreen } from '../features/calculator/CalculatorScreen.tsx';
import { PointsScreen } from '../features/points/PointsScreen.tsx';
import { SettingsScreen } from '../features/settings/SettingsScreen.tsx';
import { AboutScreen } from '../features/about/AboutScreen.tsx';

const LazyMapScreen = lazy(() => import('../features/map/MapScreen.tsx'));

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function App() {
  const messages = getMessages('vi');
  const { routeId, recognized, navigate, goBackOrHome } = useHashRoute();

  const [themePreference, setThemePreference] = useState<ThemePreference>(
    loadThemePreference,
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(
    getSystemPrefersDark,
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  // Strictly in-memory handoffs (never auto-persisted).
  const [handedOffPosition, setHandedOffPosition] =
    useState<PositionSnapshot | null>(null);
  const [handedOffToMap, setHandedOffToMap] =
    useState<MapHandoffPayload | null>(null);
  const surveyStore = useSurveyStore();

  const resolvedTheme: ResolvedTheme = resolveTheme(
    themePreference,
    systemPrefersDark,
  );

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
    document.documentElement.style.colorScheme = resolvedTheme;
  }, [resolvedTheme]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) {
      return;
    }
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
    };
  }, []);

  useEffect(() => {
    const routeTitle = messages.routeTitles[routeId];
    document.title =
      routeId === 'home'
        ? messages.app.fullTitle
        : `${routeTitle} — ${messages.app.name}`;
  }, [routeId, messages]);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleThemeChange = (nextPreference: ThemePreference) => {
    setThemePreference(nextPreference);
    saveThemePreference(nextPreference);
  };

  const handleNavigate = (target: RouteId) => {
    navigate(target);
    setMobileMenuOpen(false);
  };

  const cycleQuickTheme = () => {
    const order: readonly ThemePreference[] = ['light', 'dark', 'system'];
    const currentIndex = order.indexOf(themePreference);
    const next = order[(currentIndex + 1) % order.length] ?? 'system';
    handleThemeChange(next);
  };

  const handleHandoffToMap = (payload: MapHandoffPayload) => {
    setHandedOffToMap(payload);
    handleNavigate('map');
  };

  const renderScreen = () => {
    switch (routeId) {
      case 'home':
        return <HomeScreen messages={messages} onNavigate={handleNavigate} />;
      case 'positioning':
        return (
          <PositioningScreen
            messages={messages}
            onBackHome={goBackOrHome}
            onHandoffToCoordinate={(snapshot) => {
              setHandedOffPosition(snapshot);
              handleNavigate('coordinate');
            }}
            onHandoffToMap={handleHandoffToMap}
          />
        );
      case 'coordinate':
        return (
          <CoordinateScreen
            messages={messages}
            onBackHome={goBackOrHome}
            handedOffPosition={handedOffPosition}
            onClearHandedOffPosition={() => setHandedOffPosition(null)}
            onHandoffToMap={handleHandoffToMap}
          />
        );
      case 'projection':
        return (
          <ProjectionScreen messages={messages} onBackHome={goBackOrHome} />
        );
      case 'helmert':
        return <HelmertScreen messages={messages} onBackHome={goBackOrHome} />;
      case 'map':
        return (
          <Suspense
            fallback={
              <div className="panel" role="status">
                Đang tải phân hệ Bản đồ OpenLayers cục bộ...
              </div>
            }
          >
            <LazyMapScreen
              messages={messages}
              onBackHome={goBackOrHome}
              store={surveyStore}
              handedOffToMap={handedOffToMap}
              onClearMapHandoff={() => setHandedOffToMap(null)}
              onNavigateToPoints={() => handleNavigate('points')}
            />
          </Suspense>
        );
      case 'calculator':
        return (
          <CalculatorScreen
            messages={messages}
            onBackHome={goBackOrHome}
            handedOffPosition={handedOffPosition}
            onHandoffToMap={handleHandoffToMap}
          />
        );
      case 'points':
        return (
          <PointsScreen
            messages={messages}
            onBackHome={goBackOrHome}
            store={surveyStore}
            onLocateOnMap={handleHandoffToMap}
          />
        );
      case 'settings':
        return (
          <SettingsScreen
            messages={messages}
            themePreference={themePreference}
            resolvedTheme={resolvedTheme}
            onThemeChange={handleThemeChange}
            onBackHome={goBackOrHome}
            onOpenAbout={() => handleNavigate('about')}
          />
        );
      case 'about':
        return (
          <AboutScreen
            messages={messages}
            onBackHome={goBackOrHome}
            onOpenSettings={() => handleNavigate('settings')}
          />
        );
    }
  };

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        {messages.nav.skipToContent}
      </a>

      {mobileMenuOpen ? (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
        />
      ) : null}

      <aside
        id="primary-sidebar"
        className={mobileMenuOpen ? 'sidebar sidebar--open' : 'sidebar'}
        aria-label={messages.nav.primaryNavigationLabel}
      >
        <div className="sidebar__brand">
          <a
            href={toHashHref('home')}
            className="brand-link"
            onClick={(event) => {
              event.preventDefault();
              handleNavigate('home');
            }}
          >
            <BrandMark size={38} />
            <div className="brand-link__text">
              <span className="brand-link__name">{messages.app.name}</span>
              <span className="brand-link__vi">
                {messages.app.vietnameseName}
              </span>
            </div>
          </a>
          <button
            type="button"
            className="sidebar__close-btn"
            aria-label={messages.nav.closeMenu}
            onClick={() => setMobileMenuOpen(false)}
          >
            ✕
          </button>
        </div>

        <nav className="sidebar__nav" aria-label={messages.nav.primaryNavigationLabel}>
          <ul className="nav-list">
            {ROUTES.filter(
              (route) => route.id === 'home' || route.isFeatureModule,
            ).map((route) => {
              const isActive = route.id === routeId;
              const label =
                route.id === 'home'
                  ? messages.nav.homeLabel
                  : `${route.order}. ${messages.routeTitles[route.id]}`;
              return (
                <li key={route.id} className="nav-list__item">
                  {route.order === 1 ? (
                    <div className="nav-section-label">
                      {messages.nav.modulesHeading}
                    </div>
                  ) : null}
                  <a
                    href={route.hash}
                    aria-current={isActive ? 'page' : undefined}
                    className={
                      isActive ? 'nav-link nav-link--active' : 'nav-link'
                    }
                    onClick={(event) => {
                      event.preventDefault();
                      handleNavigate(route.id);
                    }}
                  >
                    <span className="nav-link__icon" aria-hidden="true">
                      <FeatureIcon routeId={route.id} size={18} />
                    </span>
                    <span className="nav-link__label">{label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sidebar__footer">
          <span className="sidebar__version">{messages.app.versionBadge}</span>
          <span className="sidebar__sub">{messages.app.subtitle}</span>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar__left">
            <button
              type="button"
              className="menu-toggle"
              aria-label={
                mobileMenuOpen ? messages.nav.closeMenu : messages.nav.openMenu
              }
              aria-expanded={mobileMenuOpen}
              aria-controls="primary-sidebar"
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              <span aria-hidden="true">☰</span>
            </button>

            <div className="topbar__identity">
              <span className="topbar__title">{messages.app.fullTitle}</span>
              <span className="topbar__badge">{messages.app.versionBadge}</span>
            </div>
          </div>

          <div className="topbar__actions">
            {routeId !== 'home' ? (
              <button
                type="button"
                className="btn btn--ghost"
                onClick={goBackOrHome}
              >
                {messages.nav.homeLabel}
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn--theme"
              onClick={cycleQuickTheme}
              title={messages.settings.appearanceHeading}
            >
              {messages.settings.themeLabels[themePreference]}
            </button>
          </div>
        </header>

        <main
          id="main-content"
          className={
            routeId === 'map'
              ? 'main-content main-content--wide'
              : 'main-content'
          }
          tabIndex={-1}
        >
          {!recognized ? (
            <div className="route-warning" role="status">
              {messages.nav.unknownRouteBanner}
            </div>
          ) : null}
          {renderScreen()}
        </main>

        <footer className="app-footer">
          <div className="app-footer__left">
            <span>
              {messages.app.name} ({messages.app.versionBadge})
            </span>
            <a
              href={toHashHref('about')}
              className={
                routeId === 'about'
                  ? 'footer-link footer-link--active'
                  : 'footer-link'
              }
              aria-current={routeId === 'about' ? 'page' : undefined}
              onClick={(event) => {
                event.preventDefault();
                handleNavigate('about');
              }}
            >
              {messages.about.footerLinkLabel}
            </a>
          </div>
          <span>{messages.settings.disclaimerValue}</span>
        </footer>
      </div>
    </div>
  );
}
