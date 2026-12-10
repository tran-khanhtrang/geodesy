import { getCrsPreset, type RegisteredCrsCode } from './crsRegistry.ts';
import { normalizeAzimuth360 } from './geodesicAdapter.ts';
import { DEG_TO_RAD, RAD_TO_DEG } from './helmertKernel.ts';

export type PlanarFrameCode = RegisteredCrsCode | 'LOCAL_CARTESIAN';

export interface PlanarPointMeters {
  /** Vietnamese X = Northing (North / Bắc) in meters. */
  readonly northingM: number;
  /** Vietnamese Y = Easting (East / Đông) in meters. */
  readonly eastingM: number;
}

export interface PlanarDistanceAzimuthOutput {
  readonly frameCode: PlanarFrameCode;
  readonly frameLabelVi: string;
  readonly deltaNorthingM: number;
  readonly deltaEastingM: number;
  readonly gridDistanceMeters: number;
  /** Grid azimuth in [0, 360) degrees, or null when points are coincident. */
  readonly forwardGridAzimuthDeg: number | null;
  /** Reverse grid azimuth (forward + 180) mod 360, or null when coincident. */
  readonly reverseGridAzimuthDeg: number | null;
  readonly isCoincident: boolean;
  readonly caveatsVi: readonly string[];
}

export interface PlanarDirectOutput {
  readonly frameCode: PlanarFrameCode;
  readonly frameLabelVi: string;
  readonly origin: PlanarPointMeters;
  readonly destination: PlanarPointMeters;
  readonly deltaNorthingM: number;
  readonly deltaEastingM: number;
  readonly gridDistanceMeters: number;
  readonly gridAzimuthDeg: number;
  readonly caveatsVi: readonly string[];
}

export type PlanarSurveyOutcome<T> =
  | { readonly ok: true; readonly value: T }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid_input'
        | 'unsupported_crs'
        | 'crs_mismatch'
        | 'out_of_range';
      readonly messageVi: string;
    };

/**
 * Formats a non-directional azimuth/bearing angle in [0, 360) as DMS WITHOUT N/S/E/W suffixes.
 * Pre-rounds total scaled arcseconds before decomposition so 60″ or 60′ is never emitted,
 * and wraps 360°00′00.000″ cleanly to 0°00′00.000″.
 */
export function formatAzimuthDms(
  angleDeg: number,
  secondsDecimals: number = 3,
): string {
  const normalized = normalizeAzimuth360(angleDeg);
  const scale = 10 ** secondsDecimals;
  const scaledPerMinute = 60 * scale;
  const scaledPerDegree = 3600 * scale;
  const scaledFullCircle = 360 * scaledPerDegree;

  let totalScaled = Math.round(normalized * 3600 * scale);
  if (totalScaled >= scaledFullCircle) {
    totalScaled -= scaledFullCircle;
  }

  const degrees = Math.floor(totalScaled / scaledPerDegree);
  const remAfterDeg = totalScaled % scaledPerDegree;
  const minutes = Math.floor(remAfterDeg / scaledPerMinute);
  const remAfterMin = remAfterDeg % scaledPerMinute;
  const seconds = remAfterMin / scale;

  const paddedMin = String(minutes).padStart(2, '0');
  const fixedSec = seconds.toFixed(secondsDecimals);
  const [secInt = '0', secFrac] = fixedSec.split('.');
  const paddedSec = secInt.padStart(2, '0');
  const secStr = secFrac !== undefined ? `${paddedSec}.${secFrac}` : paddedSec;

  return `${degrees}°${paddedMin}′${secStr}″`;
}

export function validatePlanarFrame(
  frameCode: string,
): { readonly ok: true; readonly labelVi: string } | { readonly ok: false; readonly messageVi: string } {
  if (frameCode === 'LOCAL_CARTESIAN') {
    return {
      ok: true,
      labelVi:
        'Hệ phẳng Đề-các học tập cục bộ (X = Bắc, Y = Đông, mét — không phải mốc VN-2000)',
    };
  }
  const preset = getCrsPreset(frameCode);
  if (!preset) {
    return {
      ok: false,
      messageVi: `Hệ quy chiếu "${frameCode}" không tồn tại trong danh mục CRS đã đăng ký.`,
    };
  }
  if (preset.kind !== 'projected') {
    return {
      ok: false,
      messageVi: `${preset.code} (${preset.name}) là hệ tọa độ địa lý (độ); tuyệt đối không tính khoảng cách Euclid phẳng trên độ góc.`,
    };
  }
  return {
    ok: true,
    labelVi: `${preset.code} — ${preset.name}`,
  };
}

export function validatePlanarPointInFrame(
  point: PlanarPointMeters,
  frameCode: PlanarFrameCode,
  labelVi: string,
): string | null {
  if (!Number.isFinite(point.northingM) || !Number.isFinite(point.eastingM)) {
    return `Tọa độ phẳng ${labelVi} (X, Y) phải là số hữu hạn (mét).`;
  }
  if (frameCode !== 'LOCAL_CARTESIAN') {
    const preset = getCrsPreset(frameCode);
    const domain = preset?.safeProjectedDomain;
    if (
      domain &&
      (point.eastingM < domain.minEastingMeters ||
        point.eastingM > domain.maxEastingMeters ||
        point.northingM < domain.minNorthingMeters ||
        point.northingM > domain.maxNorthingMeters)
    ) {
      return `Tọa độ ${labelVi} nằm ngoài miền ổn định phẳng của ${frameCode}. Hãy kiểm tra đơn vị mét và thứ tự X (Northing/Bắc), Y (Easting/Đông).`;
    }
  }
  return null;
}

/**
 * Calculator B (Planar mode): grid distance and grid azimuth between two points
 * in a single projected CRS or explicit educational local Cartesian frame.
 */
export function computePlanarDistanceAndAzimuth(
  pointA: PlanarPointMeters,
  pointB: PlanarPointMeters,
  frameCodeA: PlanarFrameCode,
  frameCodeB: PlanarFrameCode = frameCodeA,
): PlanarSurveyOutcome<PlanarDistanceAzimuthOutput> {
  if (frameCodeA !== frameCodeB) {
    return {
      ok: false,
      code: 'crs_mismatch',
      messageVi: `Không được trộn hai hệ tọa độ phẳng khác nhau (${frameCodeA} và ${frameCodeB}). Hãy quy hai điểm về cùng một CRS trước khi tính.`,
    };
  }

  const frameCheck = validatePlanarFrame(frameCodeA);
  if (!frameCheck.ok) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi: frameCheck.messageVi,
    };
  }

  const errA = validatePlanarPointInFrame(pointA, frameCodeA, 'điểm A');
  if (errA) {
    return { ok: false, code: 'invalid_input', messageVi: errA };
  }
  const errB = validatePlanarPointInFrame(pointB, frameCodeA, 'điểm B');
  if (errB) {
    return { ok: false, code: 'invalid_input', messageVi: errB };
  }

  const deltaNorthingM = pointB.northingM - pointA.northingM;
  const deltaEastingM = pointB.eastingM - pointA.eastingM;
  const gridDistanceMeters = Math.hypot(deltaNorthingM, deltaEastingM);

  const caveatsVi: string[] = [
    'Khoảng cách lưới chiếu phẳng (grid distance) khác khoảng cách địa hình thực tế và chịu ảnh hưởng hệ số biến dạng phép chiếu (k). Ứng dụng không tự chế hiệu chỉnh tỷ lệ hay độ cao.',
    'Góc định hướng lưới chiếu (grid azimuth/bearing) tính theo hướng Bắc lưới chiếu, khác góc phương vị thực/trắc địa một lượng bằng độ hội tụ kinh tuyến (γ).',
  ];

  if (deltaNorthingM === 0 && deltaEastingM === 0) {
    return {
      ok: true,
      value: {
        frameCode: frameCodeA,
        frameLabelVi: frameCheck.labelVi,
        deltaNorthingM: 0,
        deltaEastingM: 0,
        gridDistanceMeters: 0,
        forwardGridAzimuthDeg: null,
        reverseGridAzimuthDeg: null,
        isCoincident: true,
        caveatsVi: [
          'Hai điểm trùng nhau (ΔX = 0, ΔY = 0): khoảng cách bằng 0 m và góc định hướng không xác định (không quy về 0°).',
          ...caveatsVi,
        ],
      },
    };
  }

  const forwardGridAzimuthDeg = normalizeAzimuth360(
    Math.atan2(deltaEastingM, deltaNorthingM) * RAD_TO_DEG,
  );
  const reverseGridAzimuthDeg = normalizeAzimuth360(forwardGridAzimuthDeg + 180);

  return {
    ok: true,
    value: {
      frameCode: frameCodeA,
      frameLabelVi: frameCheck.labelVi,
      deltaNorthingM: Object.is(deltaNorthingM, -0) ? 0 : deltaNorthingM,
      deltaEastingM: Object.is(deltaEastingM, -0) ? 0 : deltaEastingM,
      gridDistanceMeters,
      forwardGridAzimuthDeg,
      reverseGridAzimuthDeg,
      isCoincident: false,
      caveatsVi,
    },
  };
}

/**
 * Calculator E (Planar mode): direct point calculation from origin (X0, Y0),
 * grid distance d >= 0, and grid azimuth alpha in [0, 360] (360 normalized to 0).
 */
export function computePlanarDirectPoint(
  origin: PlanarPointMeters,
  distanceMeters: number,
  azimuthDeg: number,
  frameCode: PlanarFrameCode,
): PlanarSurveyOutcome<PlanarDirectOutput> {
  const frameCheck = validatePlanarFrame(frameCode);
  if (!frameCheck.ok) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi: frameCheck.messageVi,
    };
  }

  const errOrigin = validatePlanarPointInFrame(origin, frameCode, 'điểm gốc');
  if (errOrigin) {
    return { ok: false, code: 'invalid_input', messageVi: errOrigin };
  }

  if (!Number.isFinite(distanceMeters) || distanceMeters < 0) {
    return {
      ok: false,
      code: 'out_of_range',
      messageVi: 'Khoảng cách phẳng d phải là số hữu hạn không âm (d ≥ 0 m).',
    };
  }

  if (!Number.isFinite(azimuthDeg) || azimuthDeg < 0 || azimuthDeg > 360) {
    return {
      ok: false,
      code: 'out_of_range',
      messageVi:
        'Góc định hướng lưới chiếu phải nằm trong khoảng [0°, 360°] (360° được chuẩn hóa về 0°).',
    };
  }

  const normalizedAzimuth = azimuthDeg === 360 ? 0 : normalizeAzimuth360(azimuthDeg);

  if (distanceMeters === 0) {
    return {
      ok: true,
      value: {
        frameCode,
        frameLabelVi: frameCheck.labelVi,
        origin,
        destination: {
          northingM: Object.is(origin.northingM, -0) ? 0 : origin.northingM,
          eastingM: Object.is(origin.eastingM, -0) ? 0 : origin.eastingM,
        },
        deltaNorthingM: 0,
        deltaEastingM: 0,
        gridDistanceMeters: 0,
        gridAzimuthDeg: normalizedAzimuth,
        caveatsVi: [
          'Khoảng cách d = 0 m: điểm mới trùng nguyên điểm xuất phát.',
        ],
      },
    };
  }

  const rad = normalizedAzimuth * DEG_TO_RAD;
  const deltaNorthingM = distanceMeters * Math.cos(rad);
  const deltaEastingM = distanceMeters * Math.sin(rad);
  const destination: PlanarPointMeters = {
    northingM: origin.northingM + deltaNorthingM,
    eastingM: origin.eastingM + deltaEastingM,
  };

  const errDest = validatePlanarPointInFrame(
    destination,
    frameCode,
    'điểm đích',
  );
  if (errDest) {
    return { ok: false, code: 'out_of_range', messageVi: errDest };
  }

  return {
    ok: true,
    value: {
      frameCode,
      frameLabelVi: frameCheck.labelVi,
      origin,
      destination,
      deltaNorthingM: Object.is(deltaNorthingM, -0) ? 0 : deltaNorthingM,
      deltaEastingM: Object.is(deltaEastingM, -0) ? 0 : deltaEastingM,
      gridDistanceMeters: distanceMeters,
      gridAzimuthDeg: normalizedAzimuth,
      caveatsVi: [
        'Công thức phẳng: ΔX (ΔN) = d·cos(α), ΔY (ΔE) = d·sin(α) trong cùng hệ tọa độ phẳng; giữ nguyên giá trị chính xác kép bên trong.',
      ],
    },
  };
}
