import { APP_VERSION, APP_VERSION_DISPLAY } from '../../app/version.ts';
import { BrandMark } from '../../shared/components/BrandMark.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';

interface AboutScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly onOpenSettings: () => void;
}

export function AboutScreen({
  messages,
  onBackHome,
  onOpenSettings,
}: AboutScreenProps) {
  const { about, app } = messages;

  return (
    <section className="feature-page" aria-labelledby="heading-about">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <BrandMark size={44} />
          <div>
            <h1 id="heading-about" className="page-title">
              {about.title}
            </h1>
            <p className="page-subtitle">{about.subtitle}</p>
          </div>
        </div>
        <div className="action-row action-row--compact">
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onOpenSettings}
          >
            ← {about.backToSettings}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            onClick={onBackHome}
          >
            ← {messages.nav.backToHome}
          </button>
        </div>
      </div>

      {/* Dedicated Academic Dedication Card */}
      <article
        className="dedication-card"
        aria-labelledby="about-dedication-heading"
      >
        <div className="dedication-card__header">
          <span className="pill pill--teal">{about.dedicationHeading}</span>
          <span className="pill pill--outline">{app.versionBadge}</span>
        </div>
        <blockquote id="about-dedication-heading" className="dedication-card__quote">
          “{about.dedicationText}”
        </blockquote>
        <p className="dedication-card__motto">
          <strong>{about.mottoValue}</strong> · {app.sloganVi}
        </p>
      </article>

      <div className="detail-grid">
        {/* Academic Inspiration Card */}
        <article
          className="panel panel--accent"
          aria-labelledby="about-inspiration-heading"
        >
          <h2 id="about-inspiration-heading" className="panel__title">
            {about.inspirationHeading}
          </h2>
          <dl className="kv-list">
            <div className="kv-list__row">
              <dt>{about.lecturerLabel}</dt>
              <dd>
                <strong>{about.lecturerValue}</strong>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.courseLabel}</dt>
              <dd>{about.courseValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.departmentLabel}</dt>
              <dd>{about.departmentValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.universityLabel}</dt>
              <dd>{about.universityValue}</dd>
            </div>
          </dl>
        </article>

        {/* Project Information Card */}
        <article
          className="panel panel--about"
          aria-labelledby="about-project-heading"
        >
          <h2 id="about-project-heading" className="panel__title">
            {about.projectInfoHeading}
          </h2>
          <dl className="kv-list">
            <div className="kv-list__row">
              <dt>{about.applicationLabel}</dt>
              <dd>
                <strong>{app.name}</strong>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.vietnameseNameLabel}</dt>
              <dd>{app.vietnameseName}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.versionLabel}</dt>
              <dd>
                <code>{APP_VERSION_DISPLAY}</code> ({app.versionBadge} · nguồn
                cấu hình <code>package.json: {APP_VERSION}</code>)
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.authorLabel}</dt>
              <dd>{about.authorValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.initiationDateLabel}</dt>
              <dd>{about.initiationDateValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.mottoLabel}</dt>
              <dd>{about.mottoValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.architectureLabel}</dt>
              <dd>{about.architectureValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.licenseLabel}</dt>
              <dd>{about.licenseValue}</dd>
            </div>
            <div className="kv-list__row">
              <dt>{about.purposeLabel}</dt>
              <dd>{about.purposeValue}</dd>
            </div>
          </dl>
        </article>
      </div>

      {/* Explicit Non-Endorsement & Logo Notice */}
      <article
        className="panel"
        aria-labelledby="about-disclaimer-heading"
      >
        <h2 id="about-disclaimer-heading" className="panel__title">
          {about.disclaimerHeading}
        </h2>
        <p className="panel__body">
          <strong>{about.disclaimerBody}</strong>
        </p>
        <p className="field-hint">{about.logoNotice}</p>
      </article>
    </section>
  );
}
