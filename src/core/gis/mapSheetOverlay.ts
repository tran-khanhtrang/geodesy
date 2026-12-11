import {
  getCrsPreset,
  identifyMapSheet1M,
  lookupMapSheetByCode,
  SUPPORTED_BAND_LETTERS,
  SUPPORTED_ZONE_COLUMNS,
  transformCoordinates,
  type MapSheetIdentificationOutput,
  type NamedGeographicPair,
  type SheetBounds,
} from '../geodesy/index.ts';
import type { Wgs84LonLat } from '../../domain/models/surveyGeometry.ts';

/** Documented densification step (<= 0.25°) along VN-2000 EPSG:4756 geographic sheet edges. */
export const MAP_SHEET_EDGE_DENSIFY_STEP_DEG = 0.25;

export interface MapSheetOverlayFeature {
  readonly nationalId: string;
  readonly internationalId: string;
  readonly combinedLabel: string;
  readonly bandLetter: (typeof SUPPORTED_BAND_LETTERS)[number];
  readonly zoneColumn: (typeof SUPPORTED_ZONE_COLUMNS)[number];
  readonly sourceCrsCode: 'EPSG:4756';
  readonly nativeBoundsVn2000: SheetBounds;
  /**
   * Closed outer ring in canonical WGS 84 [lon, lat], derived by sampling EPSG:4756 edges
   * at MAP_SHEET_EDGE_DENSIFY_STEP_DEG and explicitly transforming through Phase 02 EPSG:6960.
   */
  readonly transformedRingWgs84: readonly Wgs84LonLat[];
  /** Label anchor in WGS 84 [lon, lat], explicitly transformed from the VN-2000 sheet center. */
  readonly labelCenterWgs84: Wgs84LonLat;
  /** True when the sheet overlaps EPSG:4756 official Vietnam onshore area-of-use; false for educational regional extension. */
  readonly intersectsOfficialOnshoreArea: boolean;
  readonly operationCode: string;
  readonly scopeNoteVi: string;
}

export interface MapSheetClickClassification {
  readonly clickedWgs84: Wgs84LonLat;
  readonly transformedVn2000: {
    readonly latitudeDeg: number;
    readonly longitudeDeg: number;
  };
  readonly operationCode: string;
  readonly result: MapSheetIdentificationOutput | null;
  readonly unsupportedReasonVi: string | null;
  readonly warningsVi: readonly string[];
}

function sampleLinear(start: number, end: number, step: number): number[] {
  const count = Math.max(1, Math.round(Math.abs(end - start) / step));
  const values: number[] = [];
  for (let i = 0; i < count; i += 1) {
    values.push(start + ((end - start) * i) / count);
  }
  return values;
}

function transformVn2000PointToWgs84(
  latDeg: number,
  lonDeg: number,
): Wgs84LonLat | null {
  const res = transformCoordinates({
    sourceCrsCode: 'EPSG:4756',
    targetCrsCode: 'EPSG:4326',
    input: {
      kind: 'geographic',
      latitudeDeg: latDeg,
      longitudeDeg: lonDeg,
    },
  });
  if (!res.ok) {
    return null;
  }
  const geo = res.output as NamedGeographicPair;
  return [geo.longitudeDeg, geo.latitudeDeg];
}

function boundsIntersectOnshoreArea(bounds: SheetBounds): boolean {
  const preset = getCrsPreset('EPSG:4756');
  if (!preset) {
    return false;
  }
  const a = preset.officialAreaOfUse;
  return (
    bounds.maxLonDeg >= a.minLonDeg &&
    bounds.minLonDeg <= a.maxLonDeg &&
    bounds.maxLatDeg >= a.minLatDeg &&
    bounds.minLatDeg <= a.maxLatDeg
  );
}

let cachedOverlayFeatures: readonly MapSheetOverlayFeature[] | null = null;

/**
 * Builds the 20 VN-2000 1:1,000,000 map-sheet overlay frames (bands B–F, columns 47–50),
 * strictly matching the Phase 03 QCVN 75:2023/BTNMT Appendix F scope.
 * Every edge vertex is defined in EPSG:4756 and explicitly transformed via Phase 02 EPSG:6960
 * into WGS 84 [lon, lat] (never drawn as untransformed WGS 84 rectangles).
 */
export function buildVn2000MapSheetOverlayFeatures(
  stepDeg: number = MAP_SHEET_EDGE_DENSIFY_STEP_DEG,
): readonly MapSheetOverlayFeature[] {
  if (stepDeg === MAP_SHEET_EDGE_DENSIFY_STEP_DEG && cachedOverlayFeatures) {
    return cachedOverlayFeatures;
  }

  const effectiveStep = Math.min(Math.max(stepDeg, 0.05), 0.25);
  const features: MapSheetOverlayFeature[] = [];

  for (const band of SUPPORTED_BAND_LETTERS) {
    for (const col of SUPPORTED_ZONE_COLUMNS) {
      const lookup = lookupMapSheetByCode(`${band}-${col}`);
      if (!lookup.ok) {
        continue;
      }
      const { bounds, nationalId, internationalId, combinedLabel } = lookup.value;
      const vn2000EdgeSamples: Array<readonly [lat: number, lon: number]> = [];

      // Bottom edge: SW -> SE (minLat, minLon -> maxLon)
      for (const lon of sampleLinear(
        bounds.minLonDeg,
        bounds.maxLonDeg,
        effectiveStep,
      )) {
        vn2000EdgeSamples.push([bounds.minLatDeg, lon]);
      }
      // Right edge: SE -> NE (minLat -> maxLat, maxLon)
      for (const lat of sampleLinear(
        bounds.minLatDeg,
        bounds.maxLatDeg,
        effectiveStep,
      )) {
        vn2000EdgeSamples.push([lat, bounds.maxLonDeg]);
      }
      // Top edge: NE -> NW (maxLat, maxLon -> minLon)
      for (const lon of sampleLinear(
        bounds.maxLonDeg,
        bounds.minLonDeg,
        effectiveStep,
      )) {
        vn2000EdgeSamples.push([bounds.maxLatDeg, lon]);
      }
      // Left edge: NW -> SW (maxLat -> minLat, minLon)
      for (const lat of sampleLinear(
        bounds.maxLatDeg,
        bounds.minLatDeg,
        effectiveStep,
      )) {
        vn2000EdgeSamples.push([lat, bounds.minLonDeg]);
      }

      const ringWgs84: Wgs84LonLat[] = [];
      let valid = true;
      for (const [lat, lon] of vn2000EdgeSamples) {
        const pt = transformVn2000PointToWgs84(lat, lon);
        if (!pt) {
          valid = false;
          break;
        }
        ringWgs84.push(pt);
      }

      if (!valid || ringWgs84.length < 4) {
        continue;
      }
      // Explicitly close ring
      ringWgs84.push(ringWgs84[0]!);

      const centerWgs84 = transformVn2000PointToWgs84(
        (bounds.minLatDeg + bounds.maxLatDeg) / 2,
        (bounds.minLonDeg + bounds.maxLonDeg) / 2,
      );
      if (!centerWgs84) {
        continue;
      }

      const intersectsOnshore = boundsIntersectOnshoreArea(bounds);
      features.push({
        nationalId,
        internationalId,
        combinedLabel,
        bandLetter: band,
        zoneColumn: col,
        sourceCrsCode: 'EPSG:4756',
        nativeBoundsVn2000: bounds,
        transformedRingWgs84: ringWgs84,
        labelCenterWgs84: centerWgs84,
        intersectsOfficialOnshoreArea: intersectsOnshore,
        operationCode: 'EPSG:6960',
        scopeNoteVi: intersectsOnshore
          ? 'Khung mảnh định nghĩa gốc trên VN-2000 (EPSG:4756), làm dày cạnh mỗi 0.25° và chuyển sang WGS 84 qua phép biến đổi học thuật EPSG:6960. Không thay thế bản đồ in chính thức hay ranh giới hành chính.'
          : 'Mảnh thuộc lưới khu vực Phụ lục F QCVN 75:2023/BTNMT nhưng nằm ngoài phần đất liền chính thức của EPSG:4756/EPSG:6960; phép chuyển sang WGS 84 chỉ mang tính minh họa mở rộng học tập.',
      });
    }
  }

  if (stepDeg === MAP_SHEET_EDGE_DENSIFY_STEP_DEG) {
    cachedOverlayFeatures = features;
  }
  return features;
}

/**
 * Classifies a clicked WGS 84 map coordinate into the VN-2000 1:1,000,000 sheet grid
 * by explicitly transforming WGS 84 -> VN-2000 (EPSG:4756) via Phase 02 EPSG:6960 and
 * invoking Phase 03 identifyMapSheet1M. Never classifies using screen pixel rectangles.
 */
export function classifyWgs84ClickOnVn2000Sheet(
  wgs84LonDeg: number,
  wgs84LatDeg: number,
): MapSheetClickClassification {
  const inverseToVn2000 = transformCoordinates({
    sourceCrsCode: 'EPSG:4326',
    targetCrsCode: 'EPSG:4756',
    input: {
      kind: 'geographic',
      latitudeDeg: wgs84LatDeg,
      longitudeDeg: wgs84LonDeg,
    },
  });

  if (!inverseToVn2000.ok) {
    return {
      clickedWgs84: [wgs84LonDeg, wgs84LatDeg],
      transformedVn2000: { latitudeDeg: Number.NaN, longitudeDeg: Number.NaN },
      operationCode: 'EPSG:6960',
      result: null,
      unsupportedReasonVi: inverseToVn2000.messageVi,
      warningsVi: [],
    };
  }

  const vnGeo = inverseToVn2000.output as NamedGeographicPair;
  const sheetRes = identifyMapSheet1M(
    vnGeo.latitudeDeg,
    vnGeo.longitudeDeg,
    'EPSG:4756',
  );

  const warningsVi = inverseToVn2000.warnings.map((w) => w.messageVi);

  if (!sheetRes.ok) {
    return {
      clickedWgs84: [wgs84LonDeg, wgs84LatDeg],
      transformedVn2000: {
        latitudeDeg: vnGeo.latitudeDeg,
        longitudeDeg: vnGeo.longitudeDeg,
      },
      operationCode: 'EPSG:6960',
      result: null,
      unsupportedReasonVi: sheetRes.messageVi,
      warningsVi,
    };
  }

  return {
    clickedWgs84: [wgs84LonDeg, wgs84LatDeg],
    transformedVn2000: {
      latitudeDeg: vnGeo.latitudeDeg,
      longitudeDeg: vnGeo.longitudeDeg,
    },
    operationCode: 'EPSG:6960',
    result: sheetRes.value,
    unsupportedReasonVi: null,
    warningsVi: [...warningsVi, ...sheetRes.value.nearBoundaryWarnings],
  };
}
