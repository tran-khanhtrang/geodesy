import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FEATURE_ROUTES, ROUTES } from '../src/app/routes.ts';
import { APP_VERSION } from '../src/app/version.ts';
import { DEFAULT_LOCALE, getMessages } from '../src/shared/i18n/index.ts';

describe('Vietnamese localization catalog and required identity copy', () => {
  it('provides complete Vietnamese route titles and feature descriptions', () => {
    expect(DEFAULT_LOCALE).toBe('vi');
    const vi = getMessages('vi');

    for (const route of ROUTES) {
      expect(vi.routeTitles[route.id].trim().length).toBeGreaterThan(0);
    }

    for (const featureRoute of FEATURE_ROUTES) {
      if (featureRoute.id === 'home' || featureRoute.id === 'about') continue;
      const copy = vi.features[featureRoute.id];
      expect(copy.title.trim().length).toBeGreaterThan(0);
      expect(copy.educationalPurpose.trim().length).toBeGreaterThan(0);
      expect(copy.plannedCapabilities.length).toBeGreaterThan(0);
      expect(copy.scientificNotes.length).toBeGreaterThan(0);
    }
  });

  it('loads application version dynamically from package.json and includes mandatory attribution, dedication, and disclaimer', () => {
    const pkg = JSON.parse(
      readFileSync(
        resolve(import.meta.dirname, '..', 'package.json'),
        'utf8',
      ),
    ) as { version: string };

    const vi = getMessages('vi');
    expect(APP_VERSION).toBe(pkg.version);
    expect(vi.app.versionNumber).toBe(pkg.version);
    expect(vi.app.versionBadge).toBe(
      `v${pkg.version} — Web GIS & Survey Points`,
    );
    expect(vi.app.fullTitle).toBe('TLU Geodesy Lab — Phòng thực hành Trắc địa');
    expect(vi.status.underDevelopment).toBe('Chức năng đang được phát triển.');
    expect(vi.settings.authorValue).toContain('Khanh-Trang Tran');
    expect(vi.settings.inspirationValue).toContain('PGS.TS. Bùi Thị Kiên Trinh');
    expect(vi.settings.disclaimerValue).toBe(
      'Dự án học tập cá nhân, không phải sản phẩm chính thức của Trường Đại học Thủy lợi.',
    );

    // About page & academic dedication verification
    expect(vi.about.dedicationText).toBe(
      'Chân thành cảm ơn cô Bùi Thị Kiên Trinh và Bộ môn Trắc địa – Bản đồ, với lòng biết ơn và sự trân trọng những kiến thức được truyền dạy.',
    );
    expect(vi.about.lecturerValue).toBe('PGS.TS. Bùi Thị Kiên Trinh');
    expect(vi.about.courseValue).toBe('Trắc địa (Geodesy)');
    expect(vi.about.departmentValue).toBe('Bộ môn Trắc địa – Bản đồ');
    expect(vi.about.universityValue).toBe(
      'Trường Đại học Thủy lợi (Thuyloi University)',
    );
    expect(vi.about.initiationDateValue).toBe('10/12/2026');
    expect(vi.about.architectureValue).toBe('PC-first / Web-first / Mobile-ready');
    expect(vi.about.licenseValue).toBe('MIT');

    // Phase 04A honest dashboard labels & no stale Phase 00 copy
    expect(vi.home.modulesSectionHint).not.toContain('Phase 00');
    expect(vi.status.phase02HelmertLimited).toContain('1 mốc ECEF');
    expect(vi.status.phase04Active).toContain('Chờ nghiệm thu PC');
    expect(vi.settings.platformValue).toContain('Phase 06');
  });
});
