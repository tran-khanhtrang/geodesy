import type { FeatureRouteId, RouteId } from '../../app/routes.ts';
import type { ThemePreference } from '../../app/theme.ts';

export type LocaleCode = 'vi' | 'en';

export interface FeatureCopy {
  readonly title: string;
  readonly shortDescription: string;
  readonly educationalPurpose: string;
  readonly plannedPhase: string;
  readonly plannedCapabilities: readonly string[];
  readonly scientificNotes: readonly string[];
  readonly phase00ContractSummary: string;
}

export interface MessageCatalog {
  readonly locale: LocaleCode;
  readonly app: {
    readonly name: string;
    readonly vietnameseName: string;
    readonly fullTitle: string;
    readonly subtitle: string;
    readonly versionBadge: string;
    readonly versionNumber: string;
    readonly sloganEn: string;
    readonly sloganVi: string;
    readonly phaseTag: string;
    readonly architectureTag: string;
  };
  readonly nav: {
    readonly skipToContent: string;
    readonly openMenu: string;
    readonly closeMenu: string;
    readonly primaryNavigationLabel: string;
    readonly homeLabel: string;
    readonly backToHome: string;
    readonly modulesHeading: string;
    readonly unknownRouteBanner: string;
  };
  readonly status: {
    readonly underDevelopment: string;
    readonly foundationActive: string;
    readonly phase01ImplementedAwaitingOwnerCheck: string;
    readonly phase02ValidatedActive: string;
    readonly phase02HelmertLimited: string;
    readonly phase03ValidatedActive: string;
    readonly phase04Active: string;
    readonly plannedBadgePrefix: string;
    readonly noFakeDataNotice: string;
  };
  readonly home: {
    readonly heroTitle: string;
    readonly heroSubtitle: string;
    readonly overviewHeading: string;
    readonly modulesSectionTitle: string;
    readonly modulesSectionHint: string;
    readonly principlesTitle: string;
    readonly principlesItems: readonly string[];
    readonly openModuleLabel: string;
  };
  readonly placeholder: {
    readonly educationalPurposeHeading: string;
    readonly plannedCapabilitiesHeading: string;
    readonly scientificNotesHeading: string;
    readonly foundationContractHeading: string;
    readonly disabledActionLabel: string;
  };
  readonly settings: {
    readonly title: string;
    readonly subtitle: string;
    readonly appearanceHeading: string;
    readonly appearanceDescription: string;
    readonly themeLabels: Record<ThemePreference, string>;
    readonly themeDescriptions: Record<ThemePreference, string>;
    readonly activeThemePrefix: string;
    readonly resolvedLight: string;
    readonly resolvedDark: string;
    readonly storageNote: string;
    readonly localizationHeading: string;
    readonly currentLanguageLabel: string;
    readonly currentLanguageValue: string;
    readonly englishStatusLabel: string;
    readonly futurePreferencesHeading: string;
    readonly futurePreferencesItems: readonly string[];
    readonly aboutHeading: string;
    readonly authorLabel: string;
    readonly authorValue: string;
    readonly inspirationLabel: string;
    readonly inspirationValue: string;
    readonly disclaimerLabel: string;
    readonly disclaimerValue: string;
    readonly sloganLabel: string;
    readonly platformLabel: string;
    readonly platformValue: string;
    readonly licenseLabel: string;
    readonly licenseValue: string;
    readonly openAboutPageLabel: string;
  };
  readonly about: {
    readonly title: string;
    readonly subtitle: string;
    readonly footerLinkLabel: string;
    readonly backToSettings: string;
    readonly dedicationHeading: string;
    readonly dedicationText: string;
    readonly inspirationHeading: string;
    readonly lecturerLabel: string;
    readonly lecturerValue: string;
    readonly courseLabel: string;
    readonly courseValue: string;
    readonly departmentLabel: string;
    readonly departmentValue: string;
    readonly universityLabel: string;
    readonly universityValue: string;
    readonly projectInfoHeading: string;
    readonly applicationLabel: string;
    readonly vietnameseNameLabel: string;
    readonly versionLabel: string;
    readonly authorLabel: string;
    readonly authorValue: string;
    readonly initiationDateLabel: string;
    readonly initiationDateValue: string;
    readonly mottoLabel: string;
    readonly mottoValue: string;
    readonly architectureLabel: string;
    readonly architectureValue: string;
    readonly licenseLabel: string;
    readonly licenseValue: string;
    readonly purposeLabel: string;
    readonly purposeValue: string;
    readonly disclaimerHeading: string;
    readonly disclaimerBody: string;
    readonly logoNotice: string;
  };
  readonly routeTitles: Record<RouteId, string>;
  readonly features: Record<FeatureRouteId, FeatureCopy>;
}
