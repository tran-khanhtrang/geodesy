import { describe, expect, it } from 'vitest';
import {
  identifyMapSheet1M,
  lookupMapSheetByCode,
} from '../src/core/geodesy/mapSheets.ts';

describe('Calculator A — 1:1,000,000 Map Sheet Identification (QCVN 75:2023 Appendix F)', () => {
  it('matches all 7 in-region VN-2000 reference fixtures exactly without pre-rounding', () => {
    const supportedCases: Array<{
      lat: number;
      lon: number;
      national: string;
      international: string;
      bounds: [number, number, number, number];
    }> = [
      {
        lat: 21.0285,
        lon: 105.8542,
        national: 'F-48',
        international: 'NF-48',
        bounds: [20, 24, 102, 108],
      },
      {
        lat: 19,
        lon: 105.6,
        national: 'E-48',
        international: 'NE-48',
        bounds: [16, 20, 102, 108],
      },
      {
        lat: 16.1,
        lon: 108.2,
        national: 'E-49',
        international: 'NE-49',
        bounds: [16, 20, 108, 114],
      },
      {
        lat: 10.8,
        lon: 106.7,
        national: 'C-48',
        international: 'NC-48',
        bounds: [8, 12, 102, 108],
      },
      {
        lat: 19.999999,
        lon: 107.999999,
        national: 'E-48',
        international: 'NE-48',
        bounds: [16, 20, 102, 108],
      },
      {
        lat: 20,
        lon: 108,
        national: 'F-49',
        international: 'NF-49',
        bounds: [20, 24, 108, 114],
      },
      {
        lat: 4,
        lon: 96,
        national: 'B-47',
        international: 'NB-47',
        bounds: [4, 8, 96, 102],
      },
    ];

    for (const c of supportedCases) {
      const res = identifyMapSheet1M(c.lat, c.lon, 'EPSG:4756');
      expect(res.ok, `Expected valid sheet for (${c.lat}, ${c.lon})`).toBe(true);
      if (!res.ok) continue;

      expect(res.value.nationalId).toBe(c.national);
      expect(res.value.internationalId).toBe(c.international);
      expect(res.value.combinedLabel).toBe(`${c.national} (${c.international})`);
      expect([
        res.value.bounds.minLatDeg,
        res.value.bounds.maxLatDeg,
        res.value.bounds.minLonDeg,
        res.value.bounds.maxLonDeg,
      ]).toEqual(c.bounds);
    }
  });

  it('rejects upper-edge excluded and out-of-region coordinates cleanly', () => {
    const unsupported: Array<[number, number]> = [
      [24, 105], // upper latitude excluded
      [21, 120], // upper longitude excluded
      [0, 105], // outside region (< 4° N)
      [-10, 105], // southern hemisphere negative control
      [21, 95.999], // west of 96° E
    ];

    for (const [lat, lon] of unsupported) {
      const res = identifyMapSheet1M(lat, lon, 'EPSG:4756');
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.code).toBe('out_of_scope');
      }
    }

    expect(identifyMapSheet1M(Number.NaN, 105, 'EPSG:4756').ok).toBe(false);
    expect(identifyMapSheet1M(95, 105, 'EPSG:4756').ok).toBe(false);
  });

  it('identifies adjoining sheets on exact grid boundaries and warns near boundaries', () => {
    const onCorner = identifyMapSheet1M(20, 108, 'EPSG:4756');
    expect(onCorner.ok).toBe(true);
    if (onCorner.ok) {
      expect(onCorner.value.nationalId).toBe('F-49');
      expect(onCorner.value.onExactLatBoundary).toBe(true);
      expect(onCorner.value.onExactLonBoundary).toBe(true);
      expect(
        onCorner.value.adjoiningSheets.map((s) => s.nationalId),
      ).toEqual(['E-49', 'F-48', 'E-48']);
      expect(onCorner.value.nearBoundaryWarnings.length).toBeGreaterThan(0);
    }

    const nearEdge = identifyMapSheet1M(19.999999, 107.999999, 'EPSG:4756');
    expect(nearEdge.ok).toBe(true);
    if (nearEdge.ok) {
      expect(nearEdge.value.nationalId).toBe('E-48');
      expect(nearEdge.value.nearBoundaryWarnings.length).toBeGreaterThan(0);
    }
  });

  it('converts WGS 84 inputs explicitly to VN-2000 via Phase 02 EPSG:6960 before classifying', () => {
    const res = identifyMapSheet1M(21.0285, 105.8542, 'EPSG:4326');
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.nationalId).toBe('F-48');
      expect(res.value.internationalId).toBe('NF-48');
      expect(res.value.datumOperationUsed?.operationCode).toBe('EPSG:6960');
      // Converted VN-2000 angles must differ from raw WGS 84 angles (not silently treated as equal)
      expect(res.value.vn2000LatitudeDeg).not.toBe(21.0285);
      expect(res.value.vn2000LongitudeDeg).not.toBe(105.8542);
      expect(Math.abs(res.value.vn2000LatitudeDeg - 21.029485989)).toBeLessThan(
        2e-7,
      );
      expect(Math.abs(res.value.vn2000LongitudeDeg - 105.852317347)).toBeLessThan(
        2e-7,
      );
    }
  });

  it('supports reverse lookup for supported B–F / 47–50 codes and rejects malformed or out-of-region codes', () => {
    const f48 = lookupMapSheetByCode('f-48');
    expect(f48.ok).toBe(true);
    if (f48.ok) {
      expect(f48.value.combinedLabel).toBe('F-48 (NF-48)');
      expect(f48.value.bounds.minLatDeg).toBe(20);
      expect(f48.value.bounds.maxLatDeg).toBe(24);
      expect(f48.value.bounds.minLonDeg).toBe(102);
      expect(f48.value.bounds.maxLonDeg).toBe(108);
    }

    const nb47 = lookupMapSheetByCode('NB-47');
    expect(nb47.ok).toBe(true);
    if (nb47.ok) {
      expect(nb47.value.nationalId).toBe('B-47');
      expect(nb47.value.bounds.minLatDeg).toBe(4);
      expect(nb47.value.bounds.minLonDeg).toBe(96);
    }

    const badCodes = [
      '',
      '48Q',
      'F48',
      'SF-48',
      'I-48',
      'O-48',
      'A-48',
      'G-48',
      'F-46',
      'F-51',
    ];
    for (const bad of badCodes) {
      expect(lookupMapSheetByCode(bad).ok, `Expected "${bad}" to fail`).toBe(
        false,
      );
    }
  });
});
