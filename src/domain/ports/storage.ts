import type { SurveyGeometryRecord } from '../models/surveyGeometry.ts';
import type { SurveyPointRecord } from '../models/surveyPoint.ts';

export type StorageBackendKind = 'persistent_local_db' | 'memory_fallback';

export interface SurveyDatasetSnapshot {
  readonly points: readonly SurveyPointRecord[];
  readonly geometries: readonly SurveyGeometryRecord[];
}

export interface StorageLoadResult {
  readonly ok: boolean;
  readonly backend: StorageBackendKind;
  readonly dataset: SurveyDatasetSnapshot;
  readonly warningsVi: readonly string[];
  readonly errorVi?: string;
}

export type StorageWriteOutcome =
  | { readonly ok: true; readonly backend: StorageBackendKind }
  | {
      readonly ok: false;
      readonly backend: StorageBackendKind;
      readonly code:
        | 'unavailable'
        | 'quota_exceeded'
        | 'blocked'
        | 'transaction_error'
        | 'corrupted_data';
      readonly messageVi: string;
    };

export interface SurveyStoragePort {
  readonly backendKind: StorageBackendKind;
  loadAll(): Promise<StorageLoadResult>;
  savePoint(point: SurveyPointRecord): Promise<StorageWriteOutcome>;
  deletePoint(id: string): Promise<StorageWriteOutcome>;
  saveGeometry(geometry: SurveyGeometryRecord): Promise<StorageWriteOutcome>;
  deleteGeometry(id: string): Promise<StorageWriteOutcome>;
  importBatchAtomic(
    points: readonly SurveyPointRecord[],
    geometries: readonly SurveyGeometryRecord[],
  ): Promise<StorageWriteOutcome>;
  clearAll(): Promise<StorageWriteOutcome>;
}
