import {
  computeWgs84GeodesicPolygonRaw,
  type Wgs84GeoPoint,
} from './geodesicAdapter.ts';
import {
  validatePlanarFrame,
  validatePlanarPointInFrame,
  type PlanarFrameCode,
  type PlanarPointMeters,
} from './planarSurvey.ts';

export const POLYGON_MIN_VERTICES = 3;
export const POLYGON_MAX_VERTICES = 200;
export const GEODESIC_POLYGON_MAX_ABS_LAT_DEG = 60;
export const GEODESIC_POLYGON_MAX_SPAN_DEG = 2;

export type PolygonOrientation = 'ccw' | 'cw';

export interface PolygonMetricsOutput {
  readonly mode: 'planar' | 'wgs84_geodesic';
  readonly frameLabelVi: string;
  readonly vertexCount: number;
  readonly hadExplicitClosingVertex: boolean;
  readonly areaSqM: number;
  readonly signedAreaSqM: number;
  readonly areaHectares: number;
  readonly areaSqKm: number;
  readonly perimeterMeters: number;
  readonly perimeterKm: number;
  readonly orientation: PolygonOrientation;
  readonly edgeLengthsMeters?: readonly number[];
  readonly notesVi: readonly string[];
}

export type PolygonOutcome =
  | { readonly ok: true; readonly value: PolygonMetricsOutput }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid_input'
        | 'too_few_vertices'
        | 'too_many_vertices'
        | 'duplicate_vertex'
        | 'self_intersection'
        | 'zero_area'
        | 'out_of_scope'
        | 'unsupported_crs';
      readonly messageVi: string;
    };

interface Point2D {
  readonly x: number; // Easting or Longitude
  readonly y: number; // Northing or Latitude
}

function pointsEqual(a: Point2D, b: Point2D): boolean {
  return a.x === b.x && a.y === b.y;
}

function normalizeSimpleRing<T>(
  rawVertices: readonly T[],
  toPoint: (v: T) => Point2D,
):
  | {
      readonly ok: true;
      readonly ring: readonly T[];
      readonly hadExplicitClosingVertex: boolean;
    }
  | {
      readonly ok: false;
      readonly code:
        | 'too_few_vertices'
        | 'too_many_vertices'
        | 'duplicate_vertex';
      readonly messageVi: string;
    } {
  if (rawVertices.length < POLYGON_MIN_VERTICES) {
    return {
      ok: false,
      code: 'too_few_vertices',
      messageVi: `Đa giác cần tối thiểu ${POLYGON_MIN_VERTICES} đỉnh phân biệt.`,
    };
  }

  let ring = [...rawVertices];
  let hadExplicitClosingVertex = false;

  if (
    ring.length >= 2 &&
    pointsEqual(toPoint(ring[0]!), toPoint(ring[ring.length - 1]!))
  ) {
    ring = ring.slice(0, -1);
    hadExplicitClosingVertex = true;
  }

  if (ring.length < POLYGON_MIN_VERTICES) {
    return {
      ok: false,
      code: 'too_few_vertices',
      messageVi: `Sau khi chuẩn hóa điểm khép vòng, đa giác còn ít hơn ${POLYGON_MIN_VERTICES} đỉnh phân biệt.`,
    };
  }

  if (ring.length > POLYGON_MAX_VERTICES) {
    return {
      ok: false,
      code: 'too_many_vertices',
      messageVi: `Số đỉnh tối đa được hỗ trợ là ${POLYGON_MAX_VERTICES} đỉnh.`,
    };
  }

  // Reject adjacent duplicates and repeated non-closing vertices
  for (let i = 0; i < ring.length; i += 1) {
    const pI = toPoint(ring[i]!);
    const next = toPoint(ring[(i + 1) % ring.length]!);
    if (pointsEqual(pI, next)) {
      return {
        ok: false,
        code: 'duplicate_vertex',
        messageVi: `Phát hiện hai đỉnh liên tiếp trùng nhau tại đỉnh số ${i + 1}.`,
      };
    }
    for (let j = i + 1; j < ring.length; j += 1) {
      if (pointsEqual(pI, toPoint(ring[j]!))) {
        return {
          ok: false,
          code: 'duplicate_vertex',
          messageVi: `Phát hiện đỉnh trùng lặp (đỉnh ${i + 1} và đỉnh ${j + 1}); đa giác đơn không cho phép lặp đỉnh ngoài điểm khép vòng.`,
        };
      }
    }
  }

  return { ok: true, ring, hadExplicitClosingVertex };
}

function cross2D(o: Point2D, a: Point2D, b: Point2D): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function onSegment(p: Point2D, q: Point2D, r: Point2D, eps: number): boolean {
  return (
    q.x <= Math.max(p.x, r.x) + eps &&
    q.x >= Math.min(p.x, r.x) - eps &&
    q.y <= Math.max(p.y, r.y) + eps &&
    q.y >= Math.min(p.y, r.y) - eps
  );
}

/**
 * Checks whether two closed segments (p1-p2) and (q1-q2) intersect,
 * including proper crossings, endpoint touches, and collinear overlaps.
 */
function segmentsIntersect(
  p1: Point2D,
  p2: Point2D,
  q1: Point2D,
  q2: Point2D,
): boolean {
  const scale = Math.max(
    1,
    Math.hypot(p2.x - p1.x, p2.y - p1.y),
    Math.hypot(q2.x - q1.x, q2.y - q1.y),
  );
  const eps = 1e-12 * scale * scale;
  const boxEps = 1e-12 * scale;

  const d1 = cross2D(p1, p2, q1);
  const d2 = cross2D(p1, p2, q2);
  const d3 = cross2D(q1, q2, p1);
  const d4 = cross2D(q1, q2, p2);

  if (
    ((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) &&
    ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))
  ) {
    return true;
  }

  if (Math.abs(d1) <= eps && onSegment(p1, q1, p2, boxEps)) return true;
  if (Math.abs(d2) <= eps && onSegment(p1, q2, p2, boxEps)) return true;
  if (Math.abs(d3) <= eps && onSegment(q1, p1, q2, boxEps)) return true;
  if (Math.abs(d4) <= eps && onSegment(q1, p2, q2, boxEps)) return true;

  return false;
}

/**
 * Checks non-adjacent edges for self-intersection or collinear overlap,
 * plus checks adjacent edges for exact 180-degree backtracking overlap.
 */
function hasSelfIntersectionOrOverlap(points: readonly Point2D[]): boolean {
  const n = points.length;
  // Shift coordinates to first vertex to preserve precision on large UTM/VN-2000 values
  const ox = points[0]!.x;
  const oy = points[0]!.y;
  const shifted = points.map((p) => ({ x: p.x - ox, y: p.y - oy }));

  for (let i = 0; i < n; i += 1) {
    const a1 = shifted[i]!;
    const a2 = shifted[(i + 1) % n]!;

    // Check adjacent backtracking (collinear fold-back)
    const a3 = shifted[(i + 2) % n]!;
    const crossAdj = cross2D(a1, a2, a3);
    const scaleAdj = Math.max(
      1,
      Math.hypot(a2.x - a1.x, a2.y - a1.y),
      Math.hypot(a3.x - a2.x, a3.y - a2.y),
    );
    if (Math.abs(crossAdj) <= 1e-12 * scaleAdj * scaleAdj) {
      const dot =
        (a2.x - a1.x) * (a3.x - a2.x) + (a2.y - a1.y) * (a3.y - a2.y);
      if (dot < 0) {
        return true;
      }
    }

    // Check non-adjacent pairs
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) {
        continue; // adjacent closing edge shares vertex 0
      }
      const b1 = shifted[j]!;
      const b2 = shifted[(j + 1) % n]!;
      if (segmentsIntersect(a1, a2, b1, b2)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Calculator C (Planar mode): simple polygon perimeter and area using shifted origin
 * and Kahan compensated summation for numerical stability on large coordinates.
 */
export function computePlanarPolygon(
  vertices: readonly PlanarPointMeters[],
  frameCode: PlanarFrameCode,
): PolygonOutcome {
  const frameCheck = validatePlanarFrame(frameCode);
  if (!frameCheck.ok) {
    return {
      ok: false,
      code: 'unsupported_crs',
      messageVi: frameCheck.messageVi,
    };
  }

  for (let i = 0; i < vertices.length; i += 1) {
    const err = validatePlanarPointInFrame(
      vertices[i]!,
      frameCode,
      `đỉnh ${i + 1}`,
    );
    if (err) {
      return { ok: false, code: 'invalid_input', messageVi: err };
    }
  }

  const normalized = normalizeSimpleRing(vertices, (v) => ({
    x: v.eastingM,
    y: v.northingM,
  }));
  if (!normalized.ok) {
    return normalized;
  }

  const ring = normalized.ring;
  const pts2D: Point2D[] = ring.map((v) => ({ x: v.eastingM, y: v.northingM }));

  if (hasSelfIntersectionOrOverlap(pts2D)) {
    return {
      ok: false,
      code: 'self_intersection',
      messageVi:
        'Đa giác tự cắt hoặc có cạnh chồng chập (ví dụ dạng nơ/bow-tie). Không tính diện tích thửa cho đa giác tự cắt.',
    };
  }

  // Origin shift + Kahan summation for Shoelace formula
  const e0 = ring[0]!.eastingM;
  const n0 = ring[0]!.northingM;
  let sumTwiceArea = 0;
  let areaComp = 0;
  let perimeterMeters = 0;
  let perimComp = 0;
  const edgeLengthsMeters: number[] = [];

  for (let i = 0; i < ring.length; i += 1) {
    const curr = ring[i]!;
    const next = ring[(i + 1) % ring.length]!;
    const ei = curr.eastingM - e0;
    const ni = curr.northingM - n0;
    const ej = next.eastingM - e0;
    const nj = next.northingM - n0;

    // Shoelace term (E_i * N_{i+1} - E_{i+1} * N_i)
    const term = ei * nj - ej * ni;
    const yArea = term - areaComp;
    const tArea = sumTwiceArea + yArea;
    areaComp = tArea - sumTwiceArea - yArea;
    sumTwiceArea = tArea;

    const edgeLen = Math.hypot(
      next.eastingM - curr.eastingM,
      next.northingM - curr.northingM,
    );
    edgeLengthsMeters.push(edgeLen);
    const yPerim = edgeLen - perimComp;
    const tPerim = perimeterMeters + yPerim;
    perimComp = tPerim - perimeterMeters - yPerim;
    perimeterMeters = tPerim;
  }

  const signedAreaSqM = 0.5 * sumTwiceArea;
  const areaSqM = Math.abs(signedAreaSqM);

  if (!Number.isFinite(areaSqM) || areaSqM <= 1e-12) {
    return {
      ok: false,
      code: 'zero_area',
      messageVi:
        'Đa giác suy biến có diện tích bằng 0 (các đỉnh thẳng hàng). Hãy kiểm tra lại danh sách đỉnh.',
    };
  }

  return {
    ok: true,
    value: {
      mode: 'planar',
      frameLabelVi: frameCheck.labelVi,
      vertexCount: ring.length,
      hadExplicitClosingVertex: normalized.hadExplicitClosingVertex,
      areaSqM,
      signedAreaSqM,
      areaHectares: areaSqM / 10_000,
      areaSqKm: areaSqM / 1_000_000,
      perimeterMeters,
      perimeterKm: perimeterMeters / 1_000,
      orientation: signedAreaSqM >= 0 ? 'ccw' : 'cw',
      edgeLengthsMeters,
      notesVi: [
        'Công thức Shoelace (Gauss) trên mặt phẳng có dịch gốc tọa độ và cộng bù Kahan; tự động khép cạnh từ đỉnh cuối về đỉnh đầu.',
        'Diện tích phẳng lưới chiếu chưa hiệu chỉnh biến dạng tỷ lệ phép chiếu sang diện tích trên ellipsoid hay địa hình thực.',
      ],
    },
  };
}

/**
 * Calculator C (WGS 84 Geodesic mode): educational local geodesic polygon area & perimeter
 * via GeographicLib PolygonArea. Never computes m² directly from angular shoelace.
 */
export function computeWgs84GeodesicPolygon(
  vertices: readonly Wgs84GeoPoint[],
): PolygonOutcome {
  for (let i = 0; i < vertices.length; i += 1) {
    const v = vertices[i]!;
    if (!Number.isFinite(v.latitudeDeg) || !Number.isFinite(v.longitudeDeg)) {
      return {
        ok: false,
        code: 'invalid_input',
        messageVi: `Tọa độ địa lý đỉnh ${i + 1} phải là số hữu hạn.`,
      };
    }
    if (v.latitudeDeg < -90 || v.latitudeDeg > 90) {
      return {
        ok: false,
        code: 'invalid_input',
        messageVi: `Vĩ độ đỉnh ${i + 1} phải nằm trong [-90°, 90°].`,
      };
    }
    if (v.longitudeDeg < -180 || v.longitudeDeg > 180) {
      return {
        ok: false,
        code: 'invalid_input',
        messageVi: `Kinh độ đỉnh ${i + 1} phải nằm trong [-180°, 180°].`,
      };
    }
    if (Math.abs(v.latitudeDeg) > GEODESIC_POLYGON_MAX_ABS_LAT_DEG) {
      return {
        ok: false,
        code: 'out_of_scope',
        messageVi: `Chế độ đa giác cầu học tập chỉ hỗ trợ vĩ độ trong khoảng ±${GEODESIC_POLYGON_MAX_ABS_LAT_DEG}° (đỉnh ${i + 1} có φ = ${v.latitudeDeg}°).`,
      };
    }
  }

  const normalized = normalizeSimpleRing(vertices, (v) => ({
    x: v.longitudeDeg,
    y: v.latitudeDeg,
  }));
  if (!normalized.ok) {
    return normalized;
  }

  const ring = normalized.ring;

  // Check antimeridian crossing and educational local span <= 2° each
  let minLat = ring[0]!.latitudeDeg;
  let maxLat = ring[0]!.latitudeDeg;
  let minLon = ring[0]!.longitudeDeg;
  let maxLon = ring[0]!.longitudeDeg;

  for (let i = 0; i < ring.length; i += 1) {
    const curr = ring[i]!;
    const next = ring[(i + 1) % ring.length]!;
    if (Math.abs(next.longitudeDeg - curr.longitudeDeg) > 180) {
      return {
        ok: false,
        code: 'out_of_scope',
        messageVi:
          'Chế độ đa giác cầu học tập không hỗ trợ đa giác cắt kinh tuyến đổi ngày (±180°).',
      };
    }
    minLat = Math.min(minLat, curr.latitudeDeg);
    maxLat = Math.max(maxLat, curr.latitudeDeg);
    minLon = Math.min(minLon, curr.longitudeDeg);
    maxLon = Math.max(maxLon, curr.longitudeDeg);
  }

  if (
    maxLat - minLat > GEODESIC_POLYGON_MAX_SPAN_DEG ||
    maxLon - minLon > GEODESIC_POLYGON_MAX_SPAN_DEG
  ) {
    return {
      ok: false,
      code: 'out_of_scope',
      messageVi: `Chế độ đa giác cầu học tập giới hạn vùng cục bộ có biên độ vĩ độ và kinh độ tối đa ${GEODESIC_POLYGON_MAX_SPAN_DEG}° mỗi chiều (hiện tại: Δφ = ${(maxLat - minLat).toFixed(4)}°, Δλ = ${(maxLon - minLon).toFixed(4)}°).`,
    };
  }

  // Preliminary lon/lat topology screening (explicitly documented as preliminary screening only)
  const lonLatPts: Point2D[] = ring.map((v) => ({
    x: v.longitudeDeg,
    y: v.latitudeDeg,
  }));
  if (hasSelfIntersectionOrOverlap(lonLatPts)) {
    return {
      ok: false,
      code: 'self_intersection',
      messageVi:
        'Sàng lọc sơ bộ trên lưới (kinh độ, vĩ độ) phát hiện đa giác có khả năng tự cắt hoặc chồng cạnh; từ chối tính diện tích thửa.',
    };
  }

  const raw = computeWgs84GeodesicPolygonRaw(ring);
  if (!Number.isFinite(raw.absAreaSqM) || raw.absAreaSqM <= 1e-6) {
    return {
      ok: false,
      code: 'zero_area',
      messageVi:
        'Đa giác cầu suy biến có diện tích xấp xỉ 0 m². Hãy kiểm tra lại danh sách đỉnh.',
    };
  }

  return {
    ok: true,
    value: {
      mode: 'wgs84_geodesic',
      frameLabelVi: 'WGS 84 (EPSG:4326) — Đa giác cạnh trắc địa trên ellipsoid',
      vertexCount: ring.length,
      hadExplicitClosingVertex: normalized.hadExplicitClosingVertex,
      areaSqM: raw.absAreaSqM,
      signedAreaSqM: raw.signedAreaSqM,
      areaHectares: raw.absAreaSqM / 10_000,
      areaSqKm: raw.absAreaSqM / 1_000_000,
      perimeterMeters: raw.perimeterMeters,
      perimeterKm: raw.perimeterMeters / 1_000,
      orientation: raw.signedAreaSqM >= 0 ? 'ccw' : 'cw',
      notesVi: [
        'Tính bằng GeographicLib PolygonArea trên ellipsoid WGS 84 (cạnh trắc địa, không tính m² từ công thức Shoelace trên độ góc).',
        'Sàng lọc tự cắt sử dụng kiểm tra tô-pô sơ bộ trên mặt phẳng (kinh độ, vĩ độ) cho vùng cục bộ ≤ 2° và không chứng nhận tuyệt đối tô-pô cạnh trắc địa hay diện tích địa chính pháp lý.',
      ],
    },
  };
}
