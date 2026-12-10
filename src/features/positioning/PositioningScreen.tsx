import { FeaturePlaceholderPage } from '../../shared/components/FeaturePlaceholderPage.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';
import { UnavailablePositioningProvider } from '../../platform/web/unavailablePositioningProvider.ts';

interface FeatureScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
}

const phase00Provider = new UnavailablePositioningProvider();

export function PositioningScreen({
  messages,
  onBackHome,
}: FeatureScreenProps) {
  return (
    <FeaturePlaceholderPage
      routeId="positioning"
      messages={messages}
      onBackHome={onBackHome}
      extraPanel={
        <article className="panel panel--meta" aria-label="Trạng thái bộ cung cấp định vị">
          <h2 className="panel__title">Trạng thái dịch vụ định vị (Phase 00)</h2>
          <dl className="kv-list">
            <div className="kv-list__row">
              <dt>Provider ID</dt>
              <dd>
                <code>{phase00Provider.providerId}</code>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Trạng thái hợp đồng</dt>
              <dd>
                <code>{phase00Provider.getStatus()}</code>
              </dd>
            </div>
            <div className="kv-list__row">
              <dt>Yêu cầu quyền trình duyệt</dt>
              <dd>Không kích hoạt trong Phase 00 (không gọi navigator.geolocation)</dd>
            </div>
          </dl>
        </article>
      }
    />
  );
}
