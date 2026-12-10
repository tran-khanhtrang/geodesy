import type { ResolvedTheme, ThemePreference } from '../../app/theme.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';

interface SettingsScreenProps {
  readonly messages: MessageCatalog;
  readonly themePreference: ThemePreference;
  readonly resolvedTheme: ResolvedTheme;
  readonly onThemeChange: (preference: ThemePreference) => void;
  readonly onBackHome: () => void;
  readonly onOpenAbout: () => void;
}

const THEME_OPTIONS: readonly ThemePreference[] = ['light', 'dark', 'system'];

export function SettingsScreen({
  messages,
  themePreference,
  resolvedTheme,
  onThemeChange,
  onBackHome,
  onOpenAbout,
}: SettingsScreenProps) {
  const { settings, app, status } = messages;

  return (
    <section className="feature-page" aria-labelledby="heading-settings">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="settings" size={24} />
          </span>
          <div>
            <h1 id="heading-settings" className="page-title">
              {settings.title}
            </h1>
            <p className="page-subtitle">{settings.subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={onBackHome}
        >
          ← {messages.nav.backToHome}
        </button>
      </div>

      <div className="settings-stack">
        <article className="panel" aria-labelledby="settings-appearance-heading">
          <div className="panel__head-row">
            <div>
              <h2 id="settings-appearance-heading" className="panel__title">
                {settings.appearanceHeading}
              </h2>
              <p className="panel__body">{settings.appearanceDescription}</p>
            </div>
            <span className="pill pill--teal">
              {settings.activeThemePrefix}{' '}
              {resolvedTheme === 'dark'
                ? settings.resolvedDark
                : settings.resolvedLight}
            </span>
          </div>

          <div
            className="theme-selector"
            role="radiogroup"
            aria-label={settings.appearanceHeading}
          >
            {THEME_OPTIONS.map((option) => {
              const selected = themePreference === option;
              return (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  className={
                    selected
                      ? 'theme-option theme-option--selected'
                      : 'theme-option'
                  }
                  onClick={() => onThemeChange(option)}
                >
                  <span className="theme-option__label">
                    {settings.themeLabels[option]}
                  </span>
                  <span className="theme-option__desc">
                    {settings.themeDescriptions[option]}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="field-hint">{settings.storageNote}</p>
        </article>

        <div className="detail-grid">
          <article className="panel" aria-labelledby="settings-i18n-heading">
            <h2 id="settings-i18n-heading" className="panel__title">
              {settings.localizationHeading}
            </h2>
            <dl className="kv-list">
              <div className="kv-list__row">
                <dt>{settings.currentLanguageLabel}</dt>
                <dd>
                  <strong>{settings.currentLanguageValue}</strong>
                </dd>
              </div>
              <div className="kv-list__row">
                <dt>English (en)</dt>
                <dd>{settings.englishStatusLabel}</dd>
              </div>
            </dl>
          </article>

          <article className="panel" aria-labelledby="settings-future-heading">
            <div className="panel__head-row">
              <h2 id="settings-future-heading" className="panel__title">
                {settings.futurePreferencesHeading}
              </h2>
            </div>
            <p className="inline-notice">{status.underDevelopment}</p>
            <ul className="bullet-list">
              {settings.futurePreferencesItems.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        </div>

        <article
          className="panel panel--about"
          aria-labelledby="settings-about-heading"
        >
          <div className="panel__head-row">
            <div>
              <h2 id="settings-about-heading" className="panel__title">
                {settings.aboutHeading}
              </h2>
              <p className="about-banner">
                <strong>{app.fullTitle}</strong> · {app.subtitle}
              </p>
            </div>
            <span className="pill pill--outline">{app.versionBadge}</span>
          </div>

          <dl className="kv-list">
            <div className="kv-list__row">
              <dt>{settings.authorLabel}</dt>
              <dd>{settings.authorValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{settings.inspirationLabel}</dt>
              <dd>{settings.inspirationValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{settings.disclaimerLabel}</dt>
              <dd>
                <strong>{settings.disclaimerValue}</strong>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>{settings.sloganLabel}</dt>
              <dd>
                {app.sloganEn} — {app.sloganVi}
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>{settings.platformLabel}</dt>
              <dd>{settings.platformValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{settings.licenseLabel}</dt>
              <dd>{settings.licenseValue}</dd>
            </div>
          </dl>

          <div className="action-row">
            <a
              href="#/about"
              className="btn btn--primary btn--link"
              onClick={(event) => {
                event.preventDefault();
                onOpenAbout();
              }}
            >
              {settings.openAboutPageLabel}
            </a>
          </div>
        </article>
      </div>
    </section>
  );
}
