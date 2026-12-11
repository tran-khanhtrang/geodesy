import { useState } from 'react';
import type { MapHandoffPayload } from '../../domain/models/mapHandoff.ts';
import type { PositionSnapshot } from '../../domain/models/position.ts';
import { FeatureIcon } from '../../shared/components/FeatureIcon.tsx';
import type { MessageCatalog } from '../../shared/i18n/index.ts';
import { DirectPointTab } from './DirectPointTab.tsx';
import { DistanceAzimuthTab } from './DistanceAzimuthTab.tsx';
import { ElevationTab } from './ElevationTab.tsx';
import { MapSheetTab } from './MapSheetTab.tsx';
import { PolygonTab } from './PolygonTab.tsx';

type CalculatorTabId =
  | 'map_sheet'
  | 'distance_azimuth'
  | 'polygon'
  | 'elevation'
  | 'direct_point';

interface CalculatorScreenProps {
  readonly messages: MessageCatalog;
  readonly onBackHome: () => void;
  readonly handedOffPosition?: PositionSnapshot | null;
  readonly onHandoffToMap?: (payload: MapHandoffPayload) => void;
}

const CALCULATOR_TABS: readonly {
  readonly id: CalculatorTabId;
  readonly labelVi: string;
}[] = [
  { id: 'map_sheet', labelVi: '1. Danh pháp mảnh bản đồ' },
  { id: 'distance_azimuth', labelVi: '2. Khoảng cách và phương vị' },
  { id: 'polygon', labelVi: '3. Chu vi và diện tích' },
  { id: 'elevation', labelVi: '4. Chênh cao' },
  { id: 'direct_point', labelVi: '5. Tính tọa độ điểm mới' },
];

export function CalculatorScreen({
  messages,
  onBackHome,
  handedOffPosition,
  onHandoffToMap,
}: CalculatorScreenProps) {
  const [activeTab, setActiveTab] = useState<CalculatorTabId>('map_sheet');

  return (
    <section className="feature-page" aria-labelledby="heading-calculator">
      <div className="feature-page__header">
        <div className="feature-page__title-row">
          <span className="feature-page__icon" aria-hidden="true">
            <FeatureIcon routeId="calculator" size={24} />
          </span>
          <div>
            <h1 id="heading-calculator" className="page-title">
              {messages.features.calculator.title}
            </h1>
            <p className="page-subtitle">
              {messages.features.calculator.shortDescription}
            </p>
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

      <div
        className="calc-tablist"
        role="tablist"
        aria-label="Các công cụ tính toán trắc địa"
      >
        {CALCULATOR_TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              className={
                selected ? 'calc-tab calc-tab--active' : 'calc-tab'
              }
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.labelVi}
            </button>
          );
        })}
      </div>

      <div
        id={`panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${activeTab}`}
      >
        {activeTab === 'map_sheet' ? (
          <MapSheetTab
            handedOffPosition={handedOffPosition}
            onHandoffToMap={onHandoffToMap}
          />
        ) : null}
        {activeTab === 'distance_azimuth' ? (
          <DistanceAzimuthTab handedOffPosition={handedOffPosition} />
        ) : null}
        {activeTab === 'polygon' ? <PolygonTab /> : null}
        {activeTab === 'elevation' ? <ElevationTab /> : null}
        {activeTab === 'direct_point' ? (
          <DirectPointTab
            handedOffPosition={handedOffPosition}
            onHandoffToMap={onHandoffToMap}
          />
        ) : null}
      </div>
    </section>
  );
}
