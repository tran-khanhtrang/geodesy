import { BUILD_METADATA } from '../../app/buildMetadata.ts';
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

      {/* Concise Truthful Build & Distribution Identity (DISTRIBUTION 00) */}
      <article
        className="panel"
        aria-labelledby="about-build-identity-heading"
      >
        <div className="panel__head-row">
          <h2 id="about-build-identity-heading" className="panel__title">
            Thông tin bản dựng &amp; Kênh phân phối
          </h2>
          <span className="pill pill--outline">
            {BUILD_METADATA.channelKey} · {BUILD_METADATA.channelReleaseId}
          </span>
        </div>
        <dl className="kv-list">
          <div className="kv-list__row">
            <dt>Đích đóng gói (Target ID)</dt>
            <dd>
              <code>{BUILD_METADATA.targetId}</code> —{' '}
              {BUILD_METADATA.targetLabelVi}
            </dd>
          </div>
          <div className="kv-list__row">
            <dt>Phiên bản lõi &amp; Git SHA</dt>
            <dd>
              <code>v{BUILD_METADATA.appVersion}</code> · commit{' '}
              <code>{BUILD_METADATA.gitShaShort}</code>
              {BUILD_METADATA.gitDirty
                ? ' (working tree có thay đổi cục bộ — không phải bản phát hành bất biến)'
                : ''}
              {BUILD_METADATA.isDevServer
                ? ' (máy chủ phát triển dev — không phải sản phẩm đóng gói)'
                : ''}
            </dd>
          </div>
          <div className="kv-list__row">
            <dt>Đường dẫn gốc (Asset base) &amp; Đầu ra</dt>
            <dd>
              <code>{BUILD_METADATA.assetBase}</code> · thư mục cô lập{' '}
              <code>{BUILD_METADATA.outputPath}/</code>
            </dd>
          </div>
          <div className="kv-list__row">
            <dt>Thời điểm dựng (UTC)</dt>
            <dd>
              <code>{BUILD_METADATA.buildTimestampUtc}</code>
            </dd>
          </div>
          <div className="kv-list__row">
            <dt>Trạng thái kiểm định khoa học (Core)</dt>
            <dd>{BUILD_METADATA.scientificCoreStatus}</dd>
          </div>
        </dl>
        <p className="field-hint">
          Bản dựng thành công ở một kênh phân phối không thay thế kiểm định khoa
          học hoặc nghiệm thu thiết bị thật. Dữ liệu cục bộ (IndexedDB) tách
          biệt theo từng nguồn (origin), cổng truy cập và trình duyệt.
        </p>
      </article>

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
