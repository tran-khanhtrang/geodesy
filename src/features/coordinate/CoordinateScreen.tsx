import { FeaturePlaceholderPage } from '../../shared/components/FeaturePlaceholderPage.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';

interface FeatureScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
}

export function CoordinateScreen({
  messages,
  onBackHome,
}: FeatureScreenProps) {
  return (
    <FeaturePlaceholderPage
      routeId="coordinate"
      messages={messages}
      onBackHome={onBackHome}
    />
  );
}
