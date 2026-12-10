import { describe, expect, it } from 'vitest';
import {
  decimalDegreesToDms,
  dmsToDecimalDegrees,
  EDUCATIONAL_COORDINATE_EXAMPLE,
  formatDecimalDegrees,
  formatDmsAngle,
  geographicPairToDms,
} from '../src/core/geodesy/dms.ts';
import { parseDecimalDegreeInput } from '../src/core/validation/decimalInput.ts';

describe('Decimal degrees to DMS pure core conversion (synthetic test vectors)', () => {
  it('converts the fixed educational example coordinates accurately', () => {
    const lat = decimalDegreesToDms(
      EDUCATIONAL_COORDINATE_EXAMPLE.latitudeDeg,
      'latitude',
    );
    expect(lat.ok).toBe(true);
    if (lat.ok) {
      expect(lat.value.degrees).toBe(21);
      expect(lat.value.minutes).toBe(1);
      expect(lat.value.seconds).toBeCloseTo(42.6, 6);
      expect(lat.value.hemisphere).toBe('N');
      expect(formatDmsAngle(lat.value)).toBe('21°01′42.600″ N');
      expect(
        formatDmsAngle(lat.value, { includeVietnameseDirection: true }),
      ).toBe('21°01′42.600″ N (Bắc)');
    }

    const lon = decimalDegreesToDms(
      EDUCATIONAL_COORDINATE_EXAMPLE.longitudeDeg,
      'longitude',
    );
    expect(lon.ok).toBe(true);
    if (lon.ok) {
      expect(lon.value.degrees).toBe(105);
      expect(lon.value.minutes).toBe(51);
      expect(lon.value.seconds).toBeCloseTo(15.12, 6);
      expect(lon.value.hemisphere).toBe('E');
      expect(formatDmsAngle(lon.value)).toBe('105°51′15.120″ E');
      expect(
        formatDmsAngle(lon.value, { includeVietnameseDirection: true }),
      ).toBe('105°51′15.120″ E (Đông)');
    }
  });

  it('derives southern and western hemispheres from negative coordinates', () => {
    const southLat = decimalDegreesToDms(-21.0285, 'latitude');
    expect(southLat.ok).toBe(true);
    if (southLat.ok) {
      expect(southLat.value.degrees).toBe(21);
      expect(southLat.value.minutes).toBe(1);
      expect(southLat.value.seconds).toBeCloseTo(42.6, 6);
      expect(southLat.value.hemisphere).toBe('S');
      expect(formatDmsAngle(southLat.value)).toBe('21°01′42.600″ S');
    }

    const westLon = decimalDegreesToDms(-105.8542, 'longitude');
    expect(westLon.ok).toBe(true);
    if (westLon.ok) {
      expect(westLon.value.degrees).toBe(105);
      expect(westLon.value.minutes).toBe(51);
      expect(westLon.value.seconds).toBeCloseTo(15.12, 6);
      expect(westLon.value.hemisphere).toBe('W');
      expect(formatDmsAngle(westLon.value)).toBe('105°51′15.120″ W');
    }
  });

  it('handles zero, negative zero, and near-zero values deterministically', () => {
    const zeroLat = decimalDegreesToDms(0, 'latitude');
    const negZeroLat = decimalDegreesToDms(-0, 'latitude');
    const zeroLon = decimalDegreesToDms(0, 'longitude');
    const negZeroLon = decimalDegreesToDms(-0, 'longitude');

    expect(zeroLat.ok && formatDmsAngle(zeroLat.value)).toBe('0°00′00.000″ N');
    expect(negZeroLat.ok && formatDmsAngle(negZeroLat.value)).toBe(
      '0°00′00.000″ N',
    );
    expect(zeroLon.ok && formatDmsAngle(zeroLon.value)).toBe('0°00′00.000″ E');
    expect(negZeroLon.ok && formatDmsAngle(negZeroLon.value)).toBe(
      '0°00′00.000″ E',
    );

    // Sub-precision negative value (-0.000036″) rounds to canonical zero hemisphere (N/E)
    const subPrecisionNegLat = decimalDegreesToDms(-0.00000001, 'latitude');
    expect(
      subPrecisionNegLat.ok && formatDmsAngle(subPrecisionNegLat.value),
    ).toBe('0°00′00.000″ N');

    // Non-zero negative value after rounding (-0.00072″ -> 0.001″) stays S/W
    const smallNegLat = decimalDegreesToDms(-0.0000002, 'latitude');
    expect(smallNegLat.ok && formatDmsAngle(smallNegLat.value)).toBe(
      '0°00′00.001″ S',
    );

    const smallNegLon = decimalDegreesToDms(-0.0000002, 'longitude');
    expect(smallNegLon.ok && formatDmsAngle(smallNegLon.value)).toBe(
      '0°00′00.001″ W',
    );
  });

  it('accepts valid poles and antimeridian endpoints and rejects out-of-range inputs', () => {
    const northPole = decimalDegreesToDms(90, 'latitude');
    const southPole = decimalDegreesToDms(-90, 'latitude');
    const eastAnti = decimalDegreesToDms(180, 'longitude');
    const westAnti = decimalDegreesToDms(-180, 'longitude');

    expect(northPole.ok && formatDmsAngle(northPole.value)).toBe(
      '90°00′00.000″ N',
    );
    expect(southPole.ok && formatDmsAngle(southPole.value)).toBe(
      '90°00′00.000″ S',
    );
    expect(eastAnti.ok && formatDmsAngle(eastAnti.value)).toBe(
      '180°00′00.000″ E',
    );
    expect(westAnti.ok && formatDmsAngle(westAnti.value)).toBe(
      '180°00′00.000″ W',
    );

    // Near-pole value rounds cleanly to 90°00′00.000″ N without overflow
    const nearPole = decimalDegreesToDms(89.99999999, 'latitude');
    expect(nearPole.ok && formatDmsAngle(nearPole.value)).toBe(
      '90°00′00.000″ N',
    );

    expect(decimalDegreesToDms(90.0001, 'latitude').ok).toBe(false);
    expect(decimalDegreesToDms(-90.0001, 'latitude').ok).toBe(false);
    expect(decimalDegreesToDms(180.0001, 'longitude').ok).toBe(false);
    expect(decimalDegreesToDms(-180.0001, 'longitude').ok).toBe(false);
    expect(decimalDegreesToDms(Number.NaN, 'latitude').ok).toBe(false);
    expect(decimalDegreesToDms(Number.POSITIVE_INFINITY, 'longitude').ok).toBe(
      false,
    );
  });

  it('carries over rounded seconds and minutes so 60″ or 60′ is never emitted', () => {
    const input12DegCarry = 12 + 59 / 60 + 59.9996 / 3600;
    const result = decimalDegreesToDms(input12DegCarry, 'latitude', 3);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.degrees).toBe(13);
      expect(result.value.minutes).toBe(0);
      expect(result.value.seconds).toBe(0);
      expect(result.value.hemisphere).toBe('N');
      expect(formatDmsAngle(result.value)).toBe('13°00′00.000″ N');
    }

    const minuteCarry = 21 + 59.9996 / 3600;
    const minResult = decimalDegreesToDms(minuteCarry, 'latitude', 3);
    expect(minResult.ok).toBe(true);
    if (minResult.ok) {
      expect(minResult.value.degrees).toBe(21);
      expect(minResult.value.minutes).toBe(1);
      expect(minResult.value.seconds).toBe(0);
      expect(formatDmsAngle(minResult.value)).toBe('21°01′00.000″ N');
    }
  });

  it('supports reverse DMS-to-decimal conversion with validation and precision-consistent round-trip', () => {
    const pair = geographicPairToDms(21.0285, -105.8542, 'EPSG:4326', 3);
    expect(pair.ok).toBe(true);
    if (pair.ok) {
      const revLat = dmsToDecimalDegrees(pair.value.latitude, 'latitude');
      const revLon = dmsToDecimalDegrees(pair.value.longitude, 'longitude');
      expect(revLat.ok).toBe(true);
      expect(revLon.ok).toBe(true);
      if (revLat.ok && revLon.ok) {
        // 0.001″ equals ~2.78e-7°; round-trip error must stay well below 1e-6°
        expect(Math.abs(revLat.value - 21.0285)).toBeLessThan(1e-6);
        expect(Math.abs(revLon.value - -105.8542)).toBeLessThan(1e-6);
      }
    }

    expect(
      dmsToDecimalDegrees(
        { degrees: 90, minutes: 0, seconds: 0.001, hemisphere: 'N' },
        'latitude',
      ).ok,
    ).toBe(false);

    expect(
      dmsToDecimalDegrees(
        { degrees: 21, minutes: 60, seconds: 0, hemisphere: 'N' },
        'latitude',
      ).ok,
    ).toBe(false);

    expect(
      dmsToDecimalDegrees(
        { degrees: 21, minutes: 10, seconds: 60, hemisphere: 'N' },
        'latitude',
      ).ok,
    ).toBe(false);
  });

  it('formats decimal degrees cleanly up to 7 fractional digits without -0 or scientific notation', () => {
    expect(formatDecimalDegrees(21.0285)).toBe('21.0285');
    expect(formatDecimalDegrees(21.028512345)).toBe('21.0285123');
    expect(formatDecimalDegrees(-0)).toBe('0');
    expect(formatDecimalDegrees(-0.00000001)).toBe('0');
    expect(formatDecimalDegrees(0.0000001)).toBe('0.0000001');
  });
});

describe('Strict manual decimal degree input parser', () => {
  it('accepts signed decimals, zero, and unambiguous decimal comma', () => {
    expect(parseDecimalDegreeInput('21.0285', 'latitude')).toEqual({
      ok: true,
      value: 21.0285,
    });
    expect(parseDecimalDegreeInput(' -105,8542 ', 'longitude')).toEqual({
      ok: true,
      value: -105.8542,
    });
    expect(parseDecimalDegreeInput('0', 'latitude')).toEqual({
      ok: true,
      value: 0,
    });
    expect(parseDecimalDegreeInput('-0', 'longitude')).toEqual({
      ok: true,
      value: 0,
    });
    expect(parseDecimalDegreeInput('+90', 'latitude')).toEqual({
      ok: true,
      value: 90,
    });
    expect(parseDecimalDegreeInput('-180', 'longitude')).toEqual({
      ok: true,
      value: -180,
    });
  });

  it('rejects blanks, malformed text, partial parses, and out-of-range numbers', () => {
    const blank = parseDecimalDegreeInput('   ', 'latitude');
    expect(blank.ok).toBe(false);
    if (!blank.ok) expect(blank.code).toBe('blank');

    const malformedCases = [
      'NaN',
      'Infinity',
      '21.02abc',
      '1,234.56',
      '21,02,85',
      '21.',
      '.',
      '12°30′',
      '1e2',
    ];
    for (const raw of malformedCases) {
      const res = parseDecimalDegreeInput(raw, 'latitude');
      expect(res.ok, `Expected "${raw}" to be rejected`).toBe(false);
      if (!res.ok) expect(res.code).toBe('malformed');
    }

    const latOutOfRange = parseDecimalDegreeInput('90.0001', 'latitude');
    expect(latOutOfRange.ok).toBe(false);
    if (!latOutOfRange.ok) expect(latOutOfRange.code).toBe('out_of_range');

    const lonOutOfRange = parseDecimalDegreeInput('-180.0001', 'longitude');
    expect(lonOutOfRange.ok).toBe(false);
    if (!lonOutOfRange.ok) expect(lonOutOfRange.code).toBe('out_of_range');
  });
});
