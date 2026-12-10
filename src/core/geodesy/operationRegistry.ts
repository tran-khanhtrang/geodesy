import type { RotationConvention } from '../../domain/models/helmert.ts';
import type { RegisteredCrsCode, RegisteredDatumCode } from './crsRegistry.ts';

export type RegisteredOperationCode = 'EPSG:6960';

export interface RawHelmert7Values {
  readonly txMeters: number;
  readonly tyMeters: number;
  readonly tzMeters: number;
  readonly rxArcsec: number;
  readonly ryArcsec: number;
  readonly rzArcsec: number;
  readonly scalePpm: number;
}

export interface DatumOperationRecord {
  readonly operationCode: RegisteredOperationCode;
  readonly name: string;
  readonly methodCode: 'EPSG:9607';
  readonly methodName: string;
  readonly rotationConvention: RotationConvention;
  readonly domain: 'geographic_2d';
  readonly sourceCrsCode: RegisteredCrsCode;
  readonly targetCrsCode: RegisteredCrsCode;
  readonly sourceDatum: RegisteredDatumCode;
  readonly targetDatum: RegisteredDatumCode;
  readonly directionLabel: string;
  readonly areaOfUse: string;
  readonly statedAccuracyMeters: number;
  readonly scopeVi: string;
  readonly legalCaveatVi: string;
  readonly sourceUrl: string;
  readonly legalReferenceUrl: string;
  readonly retrievedDate: string;
  readonly rawParameters: RawHelmert7Values;
}

/**
 * Explicit educational datum operation EPSG:6960 — VN-2000 to WGS 84 (2).
 * EPSG operation codes are distinct from CRS codes.
 * Not confused with EPSG:5194 and not certified as official survey compliance.
 */
export const EPSG_6960_OPERATION: DatumOperationRecord = Object.freeze({
  operationCode: 'EPSG:6960',
  name: 'VN-2000 to WGS 84 (2)',
  methodCode: 'EPSG:9607',
  methodName: 'Coordinate Frame rotation (geog2D domain)',
  rotationConvention: 'coordinate_frame',
  domain: 'geographic_2d',
  sourceCrsCode: 'EPSG:4756',
  targetCrsCode: 'EPSG:4326',
  sourceDatum: 'VN2000',
  targetDatum: 'WGS84',
  directionLabel: 'VN-2000 (EPSG:4756) → WGS 84 (EPSG:4326)',
  areaOfUse: 'Vietnam — onshore',
  statedAccuracyMeters: 1.0,
  scopeVi:
    'Phép biến đổi học thuật có thể tái lập theo hồ sơ EPSG:6960 (độ chính xác công bố 1 m, phạm vi học thuật, chưa được EPSG ghi nhận là thông qua chính thức). Không phải chứng nhận tuân thủ đo đạc địa chính chính thức.',
  legalCaveatVi:
    'Cổng thông tin Chính phủ Việt Nam có công bố bộ số liệu trùng khớp về mặt con số trong Quyết định 05/2007/QĐ-BTNMT (27/02/2007). Nguồn văn bản pháp lý đó được tách riêng; ứng dụng KHÔNG khẳng định sự tương đương pháp lý chỉ vì con số giống nhau và chỉ dùng phép biến đổi EPSG:6960 cho mục đích học tập.',
  sourceUrl: 'https://epsg.io/6960',
  legalReferenceUrl: 'https://chinhphu.vn/default.aspx?docid=21337&pageid=27160',
  retrievedDate: '2026-12-10',
  rawParameters: Object.freeze({
    txMeters: -191.90441429,
    tyMeters: -39.30318279,
    tzMeters: -111.45032835,
    rxArcsec: -0.00928836,
    ryArcsec: 0.01975479,
    rzArcsec: -0.00427372,
    scalePpm: 0.252906278,
  }),
});

export const OPERATION_REGISTRY: ReadonlyMap<
  RegisteredOperationCode,
  DatumOperationRecord
> = new Map([[EPSG_6960_OPERATION.operationCode, EPSG_6960_OPERATION]]);
