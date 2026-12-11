import { FEATURE_ROUTES, toHashHref, type RouteId } from '../../app/routes.ts';
import type { MessageCatalog } from '../../shared/i18n/index.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';

interface HomeScreenProps {
  readonly messages: MessageCatalog;
  readonly onNavigate: (routeId: RouteId) => void;
}

export function HomeScreen({ messages, onNavigate }: HomeScreenProps) {
  return (
    <div className="home-screen">
      <section className="hero-card" aria-labelledby="home-hero-heading">
        <div className="hero-card__meta">
          <span className="pill pill--teal">{messages.app.phaseTag}</span>
          <span className="pill pill--outline">
            {messages.app.architectureTag}
          </span>
        </div>
        <h1 id="home-hero-heading" className="hero-card__title">
          {messages.home.heroTitle}
        </h1>
        <p className="hero-card__subtitle">{messages.home.heroSubtitle}</p>
        <p className="hero-card__slogan">
          <strong>{messages.app.sloganEn}</strong> · {messages.app.sloganVi}
        </p>
        <div className="hero-card__disclaimer" role="note">
          {messages.settings.disclaimerValue}
        </div>
      </section>

      <section
        className="modules-section"
        aria-labelledby="home-modules-heading"
      >
        <div className="section-heading">
          <div>
            <h2 id="home-modules-heading" className="section-heading__title">
              {messages.home.modulesSectionTitle}
            </h2>
            <p className="section-heading__hint">
              {messages.home.modulesSectionHint}
            </p>
          </div>
          <span className="section-heading__count">
            {FEATURE_ROUTES.length} phân hệ chức năng
          </span>
        </div>

        <div className="module-grid">
          {FEATURE_ROUTES.map((route) => {
            if (route.id === 'home' || route.id === 'about') {
              return null;
            }
            const feature = messages.features[route.id];
            const isSettings = route.id === 'settings';
            const isPositioning = route.id === 'positioning';
            const isPhase02Validated =
              route.id === 'coordinate' || route.id === 'projection';
            const isHelmert = route.id === 'helmert';
            const isPhase03Module = route.id === 'calculator';
            const isPhase04Module = route.id === 'map' || route.id === 'points';

            const badgeText = isSettings
              ? messages.status.foundationActive
              : isPositioning
                ? messages.status.phase01ImplementedAwaitingOwnerCheck
                : isPhase02Validated
                  ? messages.status.phase02ValidatedActive
                  : isHelmert
                    ? messages.status.phase02HelmertLimited
                    : isPhase03Module
                      ? messages.status.phase03ValidatedActive
                      : isPhase04Module
                        ? messages.status.phase04Active
                        : feature.plannedPhase.split('—')[0]?.trim();

            const badgeClass =
              isSettings ||
              isPositioning ||
              isPhase02Validated ||
              isHelmert ||
              isPhase03Module ||
              isPhase04Module
                ? 'module-card__badge module-card__badge--active'
                : 'module-card__badge';

            return (
              <article key={route.id} className="module-card">
                <a
                  href={toHashHref(route.id)}
                  className="module-card__link"
                  onClick={(event) => {
                    event.preventDefault();
                    onNavigate(route.id);
                  }}
                >
                  <div className="module-card__top">
                    <span className="module-card__icon" aria-hidden="true">
                      <FeatureIcon routeId={route.id} size={22} />
                    </span>
                    <span className={badgeClass}>{badgeText}</span>
                  </div>
                  <h3 className="module-card__title">
                    {route.order}. {feature.title}
                  </h3>
                  <p className="module-card__description">
                    {feature.shortDescription}
                  </p>
                  <span className="module-card__cta">
                    {messages.home.openModuleLabel} →
                  </span>
                </a>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel panel--principles" aria-labelledby="principles-heading">
        <h2 id="principles-heading" className="panel__title">
          {messages.home.principlesTitle}
        </h2>
        <ul className="bullet-list">
          {messages.home.principlesItems.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
