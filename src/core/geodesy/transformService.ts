import { NUMERICAL_POLICY } from './constants.ts';
import type {
  NamedCoordinatePair,
  NamedGeographicPair,
  NamedProjectedPair,
} from './axisAdapter.ts';
import { fromProj4Tuple, toProj4Tuple } from './axisAdapter.ts';
import {
  getCrsPreset,
  type CrsPreset,
  type RegisteredCrsCode,
} from './crsRegistry.ts';
import {
  EPSG_6960_OPERATION,
  type DatumOperationRecord,
} from './operationRegistry.ts';
import {
  buildProj4Definition,
  defaultProjEngineAdapter,
  type ProjEngineAdapter,
} from './proj4Adapter.ts';

export type TransformWarningCode =
  | 'outside_official_area_source'
  | 'outside_official_area_target'
  | 'outside_nominal_zone_source'
  | 'outside_nominal_zone_target'
  | 'educational_extrapolation_confirmed';

export interface TransformWarning {
  readonly code: TransformWarningCode;
  readonly messageVi: string;
}

export interface TransformTraceStep {
  readonly order: number;
  readonly labelVi: string;
  readonly detailVi: string;
}

export type TransformFailureCode =
  | 'unsupported_crs'
  | 'invalid_input'
  | 'extrapolation_confirmation_required'
  | 'numerically_unsafe_domain'
  | 'engine_error';

export interface CoordinateTransformInputRequest {
  readonly sourceCrsCode: string;
  readonly targetCrsCode: string;
  readonly input: NamedCoordinatePair;
  /**
   * Must be explicitly confirmed by the user when transforming points outside
   * a projected CRS nominal zone / VN-2000 area that remain within numerically stable limits.
   */
  readonly allowEducationalExtrapolation?: boolean;
}

export interface CoordinateTransformSuccess {
  readonly ok: true;
  readonly sourceCrs: CrsPreset;
  readonly targetCrs: CrsPreset;
  readonly input: NamedCoordinatePair;
  readonly output: NamedCoordinatePair;
  readonly operationUsed: DatumOperationRecord | null;
  readonly operationDirection: 'forward' | 'inverse' | null;
  readonly intermediateSourceGeo: NamedGeographicPair | null;
  readonly intermediateTargetGeo: NamedGeographicPair | null;
  readonly warnings: readonly TransformWarning[];
  readonly traceSteps: readonly TransformTraceStep[];
  readonly assumedHeightNoteVi: string | null;
}

export interface CoordinateTransformFailure {
  readonly ok: false;
  readonly code: TransformFailureCode;
  readonly messageVi: string;
  readonly canAllowExtrapolation?: boolean;
}

export type CoordinateTransformOutcome =
  | CoordinateTransformSuccess
  | CoordinateTransformFailure;

// Maximum safe offset from a Transverse Mercator central meridian before
// polynomial series distortion becomes unsuitable even for educational extrapolation.
const TM_HARD_MAX_LON_OFFSET_DEG = 20;
const TM_HARD_MAX_ABS_LAT_DEG = 84;

function isWithinGeographicBounds(
  lonDeg: number,
  latDeg: number,
  bounds: {
    readonly minLonDeg: number;
    readonly maxLonDeg: number;
    readonly minLatDeg: number;
    readonly maxLatDeg: number;
  },
): boolean {
  return (
    lonDeg >= bounds.minLonDeg &&
    lonDeg <= bounds.maxLonDeg &&
    latDeg >= bounds.minLatDeg &&
    latDeg <= bounds.maxLatDeg
  );
}

function validateInputValues(
  crs: CrsPreset,
  input: NamedCoordinatePair,
): CoordinateTransformFailure | null {
  if (crs.kind !== input.kind) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: `Loại tọa độ đầu vào (${input.kind}) không khớp với hệ quy chiếu nguồn ${crs.code} (${crs.kind}).`,
    };
  }

  if (input.kind === 'geographic') {
    if (
      !Number.isFinite(input.latitudeDeg) ||
      !Number.isFinite(input.longitudeDeg)
    ) {
      return {
        ok: false,
        code: 'invalid_input',
        messageVi: 'Vĩ độ và kinh độ phải là các số hữu hạn.',
      };
    }
    if (
      input.latitudeDeg < NUMERICAL_POLICY.latitudeBoundsDeg.min ||
      input.latitudeDeg > NUMERICAL_POLICY.latitudeBoundsDeg.max
    ) {
      return {
        ok: false,
        code: 'invalid_input',
        messageVi: 'Vĩ độ phải nằm trong khoảng [-90°, 90°].',
      };
    }
    if (
      input.longitudeDeg < NUMERICAL_POLICY.longitudeBoundsDeg.min ||
      input.longitudeDeg > NUMERICAL_POLICY.longitudeBoundsDeg.max
    ) {
      return {
        ok: false,
        code: 'invalid_input',
        messageVi: 'Kinh độ phải nằm trong khoảng [-180°, 180°].',
      };
    }
    return null;
  }

  if (!Number.isFinite(input.eastingM) || !Number.isFinite(input.northingM)) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: 'Tọa độ phẳng X (Northing) và Y (Easting) phải là số hữu hạn.',
    };
  }

  if (crs.safeProjectedDomain) {
    const d = crs.safeProjectedDomain;
    if (
      input.eastingM < d.minEastingMeters ||
      input.eastingM > d.maxEastingMeters ||
      input.northingM < d.minNorthingMeters ||
      input.northingM > d.maxNorthingMeters
    ) {
      return {
        ok: false,
        code: 'numerically_unsafe_domain',
        messageVi: `Tọa độ phẳng nằm ngoài miền ổn định số của phép chiếu Transverse Mercator (${crs.code}). Hãy kiểm tra lại đơn vị mét và thứ tự X (Northing) / Y (Easting).`,
      };
    }
  }

  return null;
}

function checkProjectedStability(
  geo: NamedGeographicPair,
  crs: CrsPreset,
): {
  readonly unsafeMessage: string | null;
  readonly farOutsideZone: boolean;
} {
  if (!crs.projection) {
    return { unsafeMessage: null, farOutsideZone: false };
  }

  const absLat = Math.abs(geo.latitudeDeg);
  if (absLat > TM_HARD_MAX_ABS_LAT_DEG) {
    return {
      unsafeMessage: `Vĩ độ ${geo.latitudeDeg.toFixed(4)}° vượt quá giới hạn an toàn ±${TM_HARD_MAX_ABS_LAT_DEG}° cho phép chiếu Transverse Mercator (${crs.code}).`,
      farOutsideZone: true,
    };
  }

  const lonDiff = Math.abs(geo.longitudeDeg - crs.projection.centralMeridianDeg);
  const wrappedLonDiff = Math.min(lonDiff, 360 - lonDiff);

  if (wrappedLonDiff > TM_HARD_MAX_LON_OFFSET_DEG) {
    return {
      unsafeMessage: `Kinh độ ${geo.longitudeDeg.toFixed(4)}° cách kinh tuyến trục ${crs.projection.centralMeridianDeg}° của ${crs.code} tới ${wrappedLonDiff.toFixed(2)}° (vượt ngưỡng an toàn số ${TM_HARD_MAX_LON_OFFSET_DEG}°).`,
      farOutsideZone: true,
    };
  }

  const halfZone = crs.projection.zoneWidthDeg / 2;
  // Require explicit educational extrapolation confirmation beyond 2x half-zone (i.e. > 3° from TM-3 CM or > 6° from UTM CM)
  return {
    unsafeMessage: null,
    farOutsideZone: wrappedLonDiff > halfZone * 2,
  };
}

function collectApplicabilityWarnings(
  geo: NamedGeographicPair,
  crs: CrsPreset,
  role: 'source' | 'target',
): TransformWarning[] {
  const warnings: TransformWarning[] = [];
  const roleLabel = role === 'source' ? 'nguồn' : 'đích';

  if (
    crs.code !== 'EPSG:4326' &&
    !isWithinGeographicBounds(
      geo.longitudeDeg,
      geo.latitudeDeg,
      crs.officialAreaOfUse,
    )
  ) {
    warnings.push({
      code:
        role === 'source'
          ? 'outside_official_area_source'
          : 'outside_official_area_target',
      messageVi: `Điểm nằm ngoài vùng áp dụng chính thức của CRS ${roleLabel} ${crs.code} (${crs.officialAreaOfUse.descriptionVi}).`,
    });
  }

  if (
    crs.nominalZoneExtent &&
    (geo.longitudeDeg < crs.nominalZoneExtent.minLonDeg ||
      geo.longitudeDeg > crs.nominalZoneExtent.maxLonDeg)
  ) {
    warnings.push({
      code:
        role === 'source'
          ? 'outside_nominal_zone_source'
          : 'outside_nominal_zone_target',
      messageVi: `Điểm nằm ngoài dải múi danh định của CRS ${roleLabel} ${crs.code} (${crs.nominalZoneExtent.descriptionVi}); biến dạng chiều dài phép chiếu tăng nhanh khi xa kinh tuyến trục.`,
    });
  }

  return warnings;
}

/**
 * Validated coordinate transformation engine for Phase 02.
 *
 * - Separates same-CRS identity, same-datum projection, and cross-datum EPSG:6960 transforms.
 * - Never silently swaps axes or double-applies Helmert.
 * - Keeps 2D height assumption (h = 0 m) explicit and discards intermediate height.
 */
export function transformCoordinates(
  request: CoordinateTransformInputRequest,
  adapter: ProjEngineAdapter = defaultProjEngineAdapter,
): CoordinateTransformOutcome {
  const sourceCrs = getCrsPreset(request.sourceCrsCode);
  if (!sourceCrs) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi: `Hệ quy chiếu nguồn "${request.sourceCrsCode}" không nằm trong danh mục được hỗ trợ ở Phase 02.`,
    };
  }

  const targetCrs = getCrsPreset(request.targetCrsCode);
  if (!targetCrs) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi: `Hệ quy chiếu đích "${request.targetCrsCode}" không nằm trong danh mục được hỗ trợ ở Phase 02.`,
    };
  }

  const inputError = validateInputValues(sourceCrs, request.input);
  if (inputError) {
    return inputError;
  }

  const sourceGeoCrsCode: RegisteredCrsCode =
    sourceCrs.datumCode === 'WGS84' ? 'EPSG:4326' : 'EPSG:4756';
  const targetGeoCrsCode: RegisteredCrsCode =
    targetCrs.datumCode === 'WGS84' ? 'EPSG:4326' : 'EPSG:4756';
  const sourceGeoCrs = getCrsPreset(sourceGeoCrsCode)!;
  const targetGeoCrs = getCrsPreset(targetGeoCrsCode)!;

  try {
    // 1. Obtain geographic coordinates on source datum (exact input if geographic, unprojected if projected)
    let sourceGeo: NamedGeographicPair;
    if (request.input.kind === 'geographic') {
      sourceGeo = request.input;
    } else {
      const srcProjNoDatum = buildProj4Definition(sourceCrs, false);
      const srcGeoNoDatum = buildProj4Definition(sourceGeoCrs, false);
      const unprojTuple = adapter.transformPair(
        srcProjNoDatum,
        srcGeoNoDatum,
        toProj4Tuple(request.input),
      );
      if (
        !Number.isFinite(unprojTuple[0]) ||
        !Number.isFinite(unprojTuple[1])
      ) {
        return {
          ok: false,
          code: 'numerically_unsafe_domain',
          messageVi:
            'Không thể giải ngược tọa độ phẳng sang tọa độ địa lý (kết quả không hữu hạn).',
        };
      }
      sourceGeo = fromProj4Tuple(
        unprojTuple,
        sourceGeoCrs,
      ) as NamedGeographicPair;
    }

    // 2. Stability & extrapolation checks on source and target projected domains
    const srcStability = checkProjectedStability(sourceGeo, sourceCrs);
    if (srcStability.unsafeMessage) {
      return {
        ok: false,
        code: 'numerically_unsafe_domain',
        messageVi: srcStability.unsafeMessage,
      };
    }

    const crossDatum = sourceCrs.datumCode !== targetCrs.datumCode;
    const operationUsed = crossDatum ? EPSG_6960_OPERATION : null;
    const operationDirection: 'forward' | 'inverse' | null = crossDatum
      ? sourceCrs.datumCode === 'VN2000'
        ? 'forward'
        : 'inverse'
      : null;

    // 3. Same-CRS identity
    if (sourceCrs.code === targetCrs.code) {
      const warnings = collectApplicabilityWarnings(
        sourceGeo,
        sourceCrs,
        'source',
      );
      return {
        ok: true,
        sourceCrs,
        targetCrs,
        input: request.input,
        output: request.input,
        operationUsed: null,
        operationDirection: null,
        intermediateSourceGeo:
          sourceCrs.kind === 'projected' ? sourceGeo : null,
        intermediateTargetGeo: null,
        warnings,
        traceSteps: [
          {
            order: 1,
            labelVi: 'Nhận dạng đồng nhất hệ quy chiếu',
            detailVi: `Nguồn và đích đều là ${sourceCrs.code} — giữ nguyên tọa độ đầu vào, không áp dụng chuyển đổi datum hay phép chiếu.`,
          },
        ],
        assumedHeightNoteVi: null,
      };
    }

    // 4. Compute geographic point on target datum (for stability/warning & trace)
    let targetGeo: NamedGeographicPair;
    if (!crossDatum) {
      targetGeo = sourceGeo;
    } else {
      const srcGeoDef = buildProj4Definition(sourceGeoCrs, true);
      const tgtGeoDef = buildProj4Definition(targetGeoCrs, true);
      const shiftedTuple = adapter.transformPair(
        srcGeoDef,
        tgtGeoDef,
        toProj4Tuple(sourceGeo),
      );
      if (
        !Number.isFinite(shiftedTuple[0]) ||
        !Number.isFinite(shiftedTuple[1])
      ) {
        return {
          ok: false,
          code: 'engine_error',
          messageVi: 'Chuyển đổi datum trả về tọa độ không hữu hạn.',
        };
      }
      targetGeo = fromProj4Tuple(
        shiftedTuple,
        targetGeoCrs,
      ) as NamedGeographicPair;
    }

    const tgtStability = checkProjectedStability(targetGeo, targetCrs);
    if (tgtStability.unsafeMessage) {
      return {
        ok: false,
        code: 'numerically_unsafe_domain',
        messageVi: tgtStability.unsafeMessage,
      };
    }

    const needsExtrapolationConfirmation =
      srcStability.farOutsideZone || tgtStability.farOutsideZone;

    if (
      needsExtrapolationConfirmation &&
      !request.allowEducationalExtrapolation
    ) {
      return {
        ok: false,
        code: 'extrapolation_confirmation_required',
        canAllowExtrapolation: true,
        messageVi:
          'Điểm nằm xa dải múi chiếu danh định (lệch kinh tuyến trục lớn hơn 2 lần nửa bề rộng múi). Đánh dấu xác nhận "Cho phép ngoại suy học tập" nếu bạn vẫn muốn tính thử trong miền ổn định số.',
      };
    }

    // 5. Authoritative coordinate computation via isolated adapter
    const sourceDef = buildProj4Definition(sourceCrs, crossDatum);
    const targetDef = buildProj4Definition(targetCrs, crossDatum);
    const outputTuple = adapter.transformPair(
      sourceDef,
      targetDef,
      toProj4Tuple(request.input),
    );

    if (!Number.isFinite(outputTuple[0]) || !Number.isFinite(outputTuple[1])) {
      return {
        ok: false,
        code: 'engine_error',
        messageVi: 'Bộ tính toán trả về giá trị không hữu hạn.',
      };
    }

    const output = fromProj4Tuple(outputTuple, targetCrs);

    // 6. Collect applicability/zone warnings
    const warnings: TransformWarning[] = [
      ...collectApplicabilityWarnings(sourceGeo, sourceCrs, 'source'),
      ...collectApplicabilityWarnings(targetGeo, targetCrs, 'target'),
    ];
    if (needsExtrapolationConfirmation && request.allowEducationalExtrapolation) {
      warnings.push({
        code: 'educational_extrapolation_confirmed',
        messageVi:
          'Kết quả được tính ở chế độ ngoại suy học tập ngoài vùng múi danh định — không dùng cho mục đích đo đạc thực tế.',
      });
    }

    // 7. Build explicit ordered calculation trace
    const traceSteps: TransformTraceStep[] = [];
    let stepOrder = 1;

    if (sourceCrs.kind === 'projected') {
      traceSteps.push({
        order: stepOrder++,
        labelVi: `Giải chiếu ngược (${sourceCrs.code} → ${sourceGeoCrs.code})`,
        detailVi: `Chuyển tọa độ phẳng (E, N) sang tọa độ địa lý trên cùng datum ${sourceCrs.datumCode}: φ=${sourceGeo.latitudeDeg.toFixed(7)}°, λ=${sourceGeo.longitudeDeg.toFixed(7)}°.`,
      });
    }

    if (crossDatum && operationUsed && operationDirection) {
      const dirText =
        operationDirection === 'forward'
          ? 'Chiều thuận: VN-2000 → WGS 84'
          : 'Chiều nghịch: WGS 84 → VN-2000 (phép nghịch đảo thực, không chỉ đổi dấu 7 tham số)';
      traceSteps.push({
        order: stepOrder++,
        labelVi: `Chuyển đổi datum 7 tham số (${operationUsed.operationCode} — ${operationUsed.name})`,
        detailVi: `${dirText}; quy ước gốc Coordinate Frame (EPSG:9607) được chuẩn hóa sang Position Vector (+towgs84) của Proj4js, giả định nội bộ h=0 m và loại bỏ độ cao trung gian. Tọa độ địa lý đích: φ=${targetGeo.latitudeDeg.toFixed(7)}°, λ=${targetGeo.longitudeDeg.toFixed(7)}°.`,
      });
    } else {
      traceSteps.push({
        order: stepOrder++,
        labelVi: 'Kiểm tra datum',
        detailVi: `Cùng datum ${sourceCrs.datumCode} — không thực hiện chuyển đổi 7 tham số Helmert.`,
      });
    }

    if (targetCrs.kind === 'projected') {
      const projOut = output as NamedProjectedPair;
      traceSteps.push({
        order: stepOrder++,
        labelVi: `Chiếu thuận (${targetGeoCrs.code} → ${targetCrs.code})`,
        detailVi: `Phép chiếu ${targetCrs.projection?.methodLabel}, KTT ${targetCrs.projection?.centralMeridianDeg}°, k0=${targetCrs.projection?.scaleFactor}, FE=${targetCrs.projection?.falseEastingMeters} m → X(Bắc)=${projOut.northingM.toFixed(3)} m, Y(Đông)=${projOut.eastingM.toFixed(3)} m.`,
      });
    }

    return {
      ok: true,
      sourceCrs,
      targetCrs,
      input: request.input,
      output,
      operationUsed,
      operationDirection,
      intermediateSourceGeo: sourceCrs.kind === 'projected' ? sourceGeo : null,
      intermediateTargetGeo:
        crossDatum && targetCrs.kind === 'projected' ? targetGeo : null,
      warnings,
      traceSteps,
      assumedHeightNoteVi: crossDatum
        ? 'Phép biến đổi 2D giả định nội bộ độ cao ellipsoid h = 0 m khi vắng mặt cao độ và hủy độ cao trung gian sau chuyển đổi (không sử dụng độ cao GNSS Phase 01 và không tạo độ cao thủy chuẩn).'
        : null,
    };
  } catch (error) {
    return {
      ok: false,
      code: 'engine_error',
      messageVi:
        error instanceof Error
          ? `Lỗi trong động cơ tính toán: ${error.message}`
          : 'Đã xảy ra lỗi không mong muốn trong quá trình chuyển đổi tọa độ.',
    };
  }
}
