import { describe, expect, it } from 'vitest';
import { FEATURE_ROUTES, ROUTES } from '../src/app/routes.ts';
import { DEFAULT_LOCALE, getMessages } from '../src/shared/i18n/index.ts';

describe('Vietnamese localization catalog and required identity copy', () => {
  it('provides complete Vietnamese route titles and feature descriptions', () => {
    expect(DEFAULT_LOCALE).toBe('vi');
    const vi = getMessages('vi');

    for (const route of ROUTES) {
      expect(vi.routeTitles[route.id].trim().length).toBeGreaterThan(0);
    }

    for (const featureRoute of FEATURE_ROUTES) {
      if (featureRoute.id === 'home') continue;
      const copy = vi.features[featureRoute.id];
      expect(copy.title.trim().length).toBeGreaterThan(0);
      expect(copy.educationalPurpose.trim().length).toBeGreaterThan(0);
      expect(copy.plannedCapabilities.length).toBeGreaterThan(0);
      expect(copy.scientificNotes.length).toBeGreaterThan(0);
    }
  });

  it('includes mandatory Phase 00 notices, attribution, and independent disclaimer', () => {
    const vi = getMessages('vi');
    expect(vi.app.fullTitle).toBe('TLU Geodesy Lab — Phòng thực hành Trắc địa');
    expect(vi.app.versionBadge).toBe('v0.0.3 — Coordinate Transformation');
    expect(vi.status.underDevelopment).toBe('Chức năng đang được phát triển.');
    expect(vi.settings.authorValue).toContain('Khanh-Trang Tran');
    expect(vi.settings.inspirationValue).toContain('PGS.TS. Bùi Thị Kiên Trinh');
    expect(vi.settings.disclaimerValue).toBe(
      'Dự án học tập cá nhân, không phải sản phẩm chính thức của Trường Đại học Thủy lợi.',
    );
  });
});
