import type { FeatureRouteId } from '../../app/routes.ts';
import type { MessageCatalog } from '../i18n/index.ts';
import { FeatureIcon } from './FeatureIcon.tsx';

interface FeaturePlaceholderPageProps {
  readonly routeId: FeatureRouteId;
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly extraPanel?: React.ReactNode;
}

export function FeaturePlaceholderPage({
  routeId,
  messages,
  onBackHome,
  extraPanel,
}: FeaturePlaceholderPageProps) {
  const copy = messages.features[routeId];

  return (
    <section className="feature-page" aria-labelledby={`heading-${routeId}`}>
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId={routeId} size={24} />
          </span>
          <div>
            <h1 id={`heading-${routeId}`} className="page-title">
              {copy.title}
            </h1>
            <p className="page-subtitle">{copy.shortDescription}</p>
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

      <div className="status-callout" role="status">
        <div className="status-callout__badge">
          {messages.status.plannedBadgePrefix}: {copy.plannedPhase}
        </div>
        <p className="status-callout__headline">
          {messages.status.underDevelopment}
        </p>
        <p className="status-callout__note">{messages.status.noFakeDataNotice}</p>
      </div>

      <div className="detail-grid">
        <article className="panel">
          <h2 className="panel__title">
            {messages.placeholder.educationalPurposeHeading}
          </h2>
          <p className="panel__body">{copy.educationalPurpose}</p>
        </article>

        <article className="panel">
          <h2 className="panel__title">
            {messages.placeholder.foundationContractHeading}
          </h2>
          <p className="panel__body">{copy.phase00ContractSummary}</p>
        </article>

        <article className="panel">
          <h2 className="panel__title">
            {messages.placeholder.plannedCapabilitiesHeading}
          </h2>
          <ul className="bullet-list">
            {copy.plannedCapabilities.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </article>

        <article className="panel panel--accent">
          <h2 className="panel__title">
            {messages.placeholder.scientificNotesHeading}
          </h2>
          <ul className="bullet-list">
            {copy.scientificNotes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </article>
      </div>

      {extraPanel}
    </section>
  );
}
