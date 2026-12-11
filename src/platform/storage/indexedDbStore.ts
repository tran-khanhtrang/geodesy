import type { SurveyGeometryRecord } from '../../domain/models/surveyGeometry.ts';
import {
  SURVEY_DATA_SCHEMA_VERSION,
  type SurveyPointRecord,
} from '../../domain/models/surveyPoint.ts';
import type {
  StorageBackendKind,
  StorageLoadResult,
  StorageWriteOutcome,
  SurveyStoragePort,
} from '../../domain/ports/storage.ts';

export const SURVEY_IDB_NAME = 'tlu_geodesy_lab_survey_db';
export const SURVEY_IDB_VERSION = 1;
export const POINTS_OBJECT_STORE = 'survey_points';
export const GEOMETRIES_OBJECT_STORE = 'survey_geometries';

/** Minimal structural IndexedDB types compatible with both DOM and Node tsconfig targets. */
export interface MigratableDbLike {
  readonly objectStoreNames: { contains(name: string): boolean };
  createObjectStore(name: string, options: { keyPath: string }): unknown;
}

export interface IdbRequestLike<T = unknown> {
  readonly result: T;
  readonly error: unknown;
  onsuccess: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
}

export interface IdbObjectStoreLike {
  getAll(): IdbRequestLike<unknown[]>;
  put(value: unknown): IdbRequestLike;
  delete(key: string): IdbRequestLike;
  clear(): IdbRequestLike;
}

export interface IdbTransactionLike {
  readonly error: unknown;
  oncomplete: ((event: unknown) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onabort: ((event: unknown) => void) | null;
  objectStore(name: string): IdbObjectStoreLike;
  abort(): void;
}

export interface IdbDatabaseLike extends MigratableDbLike {
  onversionchange: ((event: unknown) => void) | null;
  transaction(
    storeNames: string[],
    mode: 'readonly' | 'readwrite',
  ): IdbTransactionLike;
  close(): void;
}

export interface IdbOpenDbRequestLike extends IdbRequestLike<IdbDatabaseLike> {
  onupgradeneeded:
    | ((event: { readonly oldVersion: number; readonly newVersion: number | null }) => void)
    | null;
  onblocked: ((event: unknown) => void) | null;
}

export interface IdbFactoryLike {
  open(name: string, version?: number): IdbOpenDbRequestLike;
}

/**
 * Deterministic non-destructive IndexedDB schema migration.
 * Never wipes existing object stores during upgrades.
 */
export function applySurveyDbSchemaMigration(
  db: MigratableDbLike,
  oldVersion: number,
  _newVersion: number | null,
): void {
  if (oldVersion < 1) {
    if (!db.objectStoreNames.contains(POINTS_OBJECT_STORE)) {
      db.createObjectStore(POINTS_OBJECT_STORE, { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains(GEOMETRIES_OBJECT_STORE)) {
      db.createObjectStore(GEOMETRIES_OBJECT_STORE, { keyPath: 'id' });
    }
  } else {
    // Preserve all existing stores and records across future schema versions
    if (!db.objectStoreNames.contains(POINTS_OBJECT_STORE)) {
      db.createObjectStore(POINTS_OBJECT_STORE, { keyPath: 'id' });
    }
    if (!db.objectStoreNames.contains(GEOMETRIES_OBJECT_STORE)) {
      db.createObjectStore(GEOMETRIES_OBJECT_STORE, { keyPath: 'id' });
    }
  }
}

export function isValidSurveyPointRecord(
  candidate: unknown,
): candidate is SurveyPointRecord {
  if (!candidate || typeof candidate !== 'object') {
    return false;
  }
  const obj = candidate as Record<string, unknown>;
  if (
    obj.schemaVersion !== SURVEY_DATA_SCHEMA_VERSION ||
    typeof obj.id !== 'string' ||
    obj.id.length === 0 ||
    typeof obj.name !== 'string' ||
    obj.name.length === 0 ||
    typeof obj.createdAtIso !== 'string' ||
    typeof obj.updatedAtIso !== 'string'
  ) {
    return false;
  }

  const orig = obj.original as Record<string, unknown> | undefined;
  const wgs = obj.wgs84 as Record<string, unknown> | undefined;
  if (!orig || typeof orig !== 'object' || !wgs || typeof wgs !== 'object') {
    return false;
  }

  if (
    wgs.crsCode !== 'EPSG:4326' ||
    typeof wgs.longitudeDeg !== 'number' ||
    !Number.isFinite(wgs.longitudeDeg) ||
    typeof wgs.latitudeDeg !== 'number' ||
    !Number.isFinite(wgs.latitudeDeg)
  ) {
    return false;
  }

  if (orig.kind === 'geographic') {
    return (
      typeof orig.crsCode === 'string' &&
      typeof orig.latitudeDeg === 'number' &&
      Number.isFinite(orig.latitudeDeg) &&
      typeof orig.longitudeDeg === 'number' &&
      Number.isFinite(orig.longitudeDeg)
    );
  }
  if (orig.kind === 'projected') {
    return (
      typeof orig.crsCode === 'string' &&
      typeof orig.northingM === 'number' &&
      Number.isFinite(orig.northingM) &&
      typeof orig.eastingM === 'number' &&
      Number.isFinite(orig.eastingM)
    );
  }
  return false;
}

export function isValidSurveyGeometryRecord(
  candidate: unknown,
): candidate is SurveyGeometryRecord {
  if (!candidate || typeof candidate !== 'object') {
    return false;
  }
  const obj = candidate as Record<string, unknown>;
  if (
    obj.schemaVersion !== SURVEY_DATA_SCHEMA_VERSION ||
    typeof obj.id !== 'string' ||
    obj.id.length === 0 ||
    typeof obj.name !== 'string' ||
    obj.name.length === 0 ||
    (obj.kind !== 'LineString' && obj.kind !== 'Polygon') ||
    !Array.isArray(obj.verticesWgs84)
  ) {
    return false;
  }
  const minCount = obj.kind === 'LineString' ? 2 : 3;
  if (obj.verticesWgs84.length < minCount) {
    return false;
  }
  for (const v of obj.verticesWgs84) {
    if (
      !Array.isArray(v) ||
      v.length < 2 ||
      typeof v[0] !== 'number' ||
      !Number.isFinite(v[0]) ||
      typeof v[1] !== 'number' ||
      !Number.isFinite(v[1])
    ) {
      return false;
    }
  }
  return true;
}

function mapDomStorageError(
  error: unknown,
  backend: StorageBackendKind,
): StorageWriteOutcome {
  const errName =
    error instanceof Error || (error && typeof error === 'object' && 'name' in error)
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  const errMsg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
        ? error
        : 'Lỗi giao dịch lưu trữ cục bộ.';

  if (errName === 'QuotaExceededError') {
    return {
      ok: false,
      backend,
      code: 'quota_exceeded',
      messageVi:
        'Dung lượng lưu trữ trình duyệt (IndexedDB) đã đầy. Hãy xuất sao lưu dữ liệu và xóa bớt bản ghi không cần thiết.',
    };
  }
  if (errName === 'BlockedError') {
    return {
      ok: false,
      backend,
      code: 'blocked',
      messageVi:
        'Cơ sở dữ liệu cục bộ đang bị khóa bởi một tab khác của ứng dụng. Hãy đóng các tab trùng lặp rồi thử lại.',
    };
  }
  return {
    ok: false,
    backend,
    code: 'transaction_error',
    messageVi: `Không thể ghi dữ liệu cục bộ (giao dịch chưa hoàn tất): ${errMsg}`,
  };
}

/**
 * In-memory fallback storage used only when IndexedDB is unavailable or fails to open.
 * Always reports backendKind = 'memory_fallback' so the UI displays a persistent warning
 * that records are NOT saved across page reloads.
 */
export class MemorySurveyStorage implements SurveyStoragePort {
  readonly backendKind: StorageBackendKind = 'memory_fallback';
  private readonly points = new Map<string, SurveyPointRecord>();
  private readonly geometries = new Map<string, SurveyGeometryRecord>();
  private readonly fallbackReasonVi: string;

  constructor(
    fallbackReasonVi: string = 'IndexedDB không khả dụng trong môi trường trình duyệt hiện tại. Dữ liệu chỉ lưu tạm trong bộ nhớ phiên này và sẽ mất khi tải lại trang.',
  ) {
    this.fallbackReasonVi = fallbackReasonVi;
  }

  async loadAll(): Promise<StorageLoadResult> {
    return {
      ok: true,
      backend: this.backendKind,
      dataset: {
        points: [...this.points.values()],
        geometries: [...this.geometries.values()],
      },
      warningsVi: [this.fallbackReasonVi],
    };
  }

  async savePoint(point: SurveyPointRecord): Promise<StorageWriteOutcome> {
    this.points.set(point.id, point);
    return { ok: true, backend: this.backendKind };
  }

  async deletePoint(id: string): Promise<StorageWriteOutcome> {
    this.points.delete(id);
    return { ok: true, backend: this.backendKind };
  }

  async saveGeometry(
    geometry: SurveyGeometryRecord,
  ): Promise<StorageWriteOutcome> {
    this.geometries.set(geometry.id, geometry);
    return { ok: true, backend: this.backendKind };
  }

  async deleteGeometry(id: string): Promise<StorageWriteOutcome> {
    this.geometries.delete(id);
    return { ok: true, backend: this.backendKind };
  }

  async importBatchAtomic(
    points: readonly SurveyPointRecord[],
    geometries: readonly SurveyGeometryRecord[],
  ): Promise<StorageWriteOutcome> {
    // Validate entire batch before mutating map so batch remains atomic
    for (const pt of points) {
      if (!isValidSurveyPointRecord(pt)) {
        return {
          ok: false,
          backend: this.backendKind,
          code: 'corrupted_data',
          messageVi: 'Lô nhập chứa bản ghi điểm không hợp lệ — đã hủy toàn bộ lô.',
        };
      }
    }
    for (const geom of geometries) {
      if (!isValidSurveyGeometryRecord(geom)) {
        return {
          ok: false,
          backend: this.backendKind,
          code: 'corrupted_data',
          messageVi:
            'Lô nhập chứa bản ghi hình học không hợp lệ — đã hủy toàn bộ lô.',
        };
      }
    }
    for (const pt of points) {
      this.points.set(pt.id, pt);
    }
    for (const geom of geometries) {
      this.geometries.set(geom.id, geom);
    }
    return { ok: true, backend: this.backendKind };
  }

  async clearAll(): Promise<StorageWriteOutcome> {
    this.points.clear();
    this.geometries.clear();
    return { ok: true, backend: this.backendKind };
  }
}

/**
 * Native browser IndexedDB storage adapter for TLU Geodesy Lab survey records.
 * - Uses explicit versioned schema & deterministic migration.
 * - Resolves writes strictly on transaction.oncomplete (never prematurely).
 * - Only clears TLU Geodesy Lab survey object stores on clearAll().
 */
export class IndexedDbSurveyStorage implements SurveyStoragePort {
  readonly backendKind: StorageBackendKind = 'persistent_local_db';
  private readonly dbName: string;
  private readonly dbVersion: number;
  private readonly idbFactory: IdbFactoryLike;
  private dbPromise: Promise<IdbDatabaseLike> | null = null;

  constructor(
    idbFactory: IdbFactoryLike,
    dbName: string = SURVEY_IDB_NAME,
    dbVersion: number = SURVEY_IDB_VERSION,
  ) {
    this.idbFactory = idbFactory;
    this.dbName = dbName;
    this.dbVersion = dbVersion;
  }

  private openDb(): Promise<IdbDatabaseLike> {
    if (this.dbPromise) {
      return this.dbPromise;
    }
    this.dbPromise = new Promise<IdbDatabaseLike>((resolve, reject) => {
      let request: IdbOpenDbRequestLike;
      try {
        request = this.idbFactory.open(this.dbName, this.dbVersion);
      } catch (err) {
        this.dbPromise = null;
        reject(err);
        return;
      }

      request.onupgradeneeded = (event) => {
        const db = request.result;
        applySurveyDbSchemaMigration(db, event.oldVersion, event.newVersion);
      };

      request.onblocked = () => {
        this.dbPromise = null;
        const blockedError = new Error(
          'IndexedDB upgrade blocked by another open tab.',
        );
        blockedError.name = 'BlockedError';
        reject(blockedError);
      };

      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error ?? new Error('Failed to open IndexedDB.'));
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          this.dbPromise = null;
        };
        resolve(db);
      };
    });
    return this.dbPromise;
  }

  async loadAll(): Promise<StorageLoadResult> {
    try {
      const db = await this.openDb();
      const { rawPoints, rawGeometries } = await new Promise<{
        rawPoints: unknown[];
        rawGeometries: unknown[];
      }>((resolve, reject) => {
        const tx = db.transaction(
          [POINTS_OBJECT_STORE, GEOMETRIES_OBJECT_STORE],
          'readonly',
        );
        const ptReq = tx.objectStore(POINTS_OBJECT_STORE).getAll();
        const geomReq = tx.objectStore(GEOMETRIES_OBJECT_STORE).getAll();

        let pointsResult: unknown[] = [];
        let geometriesResult: unknown[] = [];

        ptReq.onsuccess = () => {
          pointsResult = Array.isArray(ptReq.result) ? ptReq.result : [];
        };
        geomReq.onsuccess = () => {
          geometriesResult = Array.isArray(geomReq.result) ? geomReq.result : [];
        };

        tx.oncomplete = () => {
          resolve({
            rawPoints: pointsResult,
            rawGeometries: geometriesResult,
          });
        };
        tx.onerror = () => {
          reject(tx.error ?? new Error('Read transaction failed.'));
        };
        tx.onabort = () => {
          reject(tx.error ?? new Error('Read transaction aborted.'));
        };
      });

      const warningsVi: string[] = [];
      const points: SurveyPointRecord[] = [];
      let skippedPoints = 0;
      for (const item of rawPoints) {
        if (isValidSurveyPointRecord(item)) {
          points.push(item);
        } else {
          skippedPoints += 1;
        }
      }
      if (skippedPoints > 0) {
        warningsVi.push(
          `Đã bỏ qua ${skippedPoints} bản ghi điểm đo bị hỏng định dạng trong cơ sở dữ liệu cục bộ để đảm bảo an toàn tính toán.`,
        );
      }

      const geometries: SurveyGeometryRecord[] = [];
      let skippedGeometries = 0;
      for (const item of rawGeometries) {
        if (isValidSurveyGeometryRecord(item)) {
          geometries.push(item);
        } else {
          skippedGeometries += 1;
        }
      }
      if (skippedGeometries > 0) {
        warningsVi.push(
          `Đã bỏ qua ${skippedGeometries} đối tượng đường/đa giác bị hỏng định dạng trong cơ sở dữ liệu cục bộ.`,
        );
      }

      return {
        ok: true,
        backend: this.backendKind,
        dataset: { points, geometries },
        warningsVi,
      };
    } catch (error) {
      const mapped = mapDomStorageError(error, this.backendKind);
      return {
        ok: false,
        backend: this.backendKind,
        dataset: { points: [], geometries: [] },
        warningsVi: [],
        errorVi: mapped.ok ? undefined : mapped.messageVi,
      };
    }
  }

  private async runWriteTransaction(
    storeNames: readonly string[],
    mutate: (tx: IdbTransactionLike) => void,
  ): Promise<StorageWriteOutcome> {
    try {
      const db = await this.openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction([...storeNames], 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () =>
          reject(tx.error ?? new Error('Write transaction error.'));
        tx.onabort = () =>
          reject(tx.error ?? new Error('Write transaction aborted.'));

        try {
          mutate(tx);
        } catch (err) {
          try {
            tx.abort();
          } catch {
            // ignore abort error
          }
          reject(err);
        }
      });
      return { ok: true, backend: this.backendKind };
    } catch (error) {
      return mapDomStorageError(error, this.backendKind);
    }
  }

  async savePoint(point: SurveyPointRecord): Promise<StorageWriteOutcome> {
    if (!isValidSurveyPointRecord(point)) {
      return {
        ok: false,
        backend: this.backendKind,
        code: 'corrupted_data',
        messageVi: 'Bản ghi điểm đo không hợp lệ nên không được lưu.',
      };
    }
    return this.runWriteTransaction([POINTS_OBJECT_STORE], (tx) => {
      tx.objectStore(POINTS_OBJECT_STORE).put(point);
    });
  }

  async deletePoint(id: string): Promise<StorageWriteOutcome> {
    return this.runWriteTransaction([POINTS_OBJECT_STORE], (tx) => {
      tx.objectStore(POINTS_OBJECT_STORE).delete(id);
    });
  }

  async saveGeometry(
    geometry: SurveyGeometryRecord,
  ): Promise<StorageWriteOutcome> {
    if (!isValidSurveyGeometryRecord(geometry)) {
      return {
        ok: false,
        backend: this.backendKind,
        code: 'corrupted_data',
        messageVi: 'Đối tượng hình học không hợp lệ nên không được lưu.',
      };
    }
    return this.runWriteTransaction([GEOMETRIES_OBJECT_STORE], (tx) => {
      tx.objectStore(GEOMETRIES_OBJECT_STORE).put(geometry);
    });
  }

  async deleteGeometry(id: string): Promise<StorageWriteOutcome> {
    return this.runWriteTransaction([GEOMETRIES_OBJECT_STORE], (tx) => {
      tx.objectStore(GEOMETRIES_OBJECT_STORE).delete(id);
    });
  }

  async importBatchAtomic(
    points: readonly SurveyPointRecord[],
    geometries: readonly SurveyGeometryRecord[],
  ): Promise<StorageWriteOutcome> {
    for (const pt of points) {
      if (!isValidSurveyPointRecord(pt)) {
        return {
          ok: false,
          backend: this.backendKind,
          code: 'corrupted_data',
          messageVi:
            'Lô nhập chứa bản ghi điểm không hợp lệ — hủy giao dịch nguyên tử.',
        };
      }
    }
    for (const geom of geometries) {
      if (!isValidSurveyGeometryRecord(geom)) {
        return {
          ok: false,
          backend: this.backendKind,
          code: 'corrupted_data',
          messageVi:
            'Lô nhập chứa đối tượng hình học không hợp lệ — hủy giao dịch nguyên tử.',
        };
      }
    }

    return this.runWriteTransaction(
      [POINTS_OBJECT_STORE, GEOMETRIES_OBJECT_STORE],
      (tx) => {
        const ptStore = tx.objectStore(POINTS_OBJECT_STORE);
        const geomStore = tx.objectStore(GEOMETRIES_OBJECT_STORE);
        for (const pt of points) {
          ptStore.put(pt);
        }
        for (const geom of geometries) {
          geomStore.put(geom);
        }
      },
    );
  }

  async clearAll(): Promise<StorageWriteOutcome> {
    return this.runWriteTransaction(
      [POINTS_OBJECT_STORE, GEOMETRIES_OBJECT_STORE],
      (tx) => {
        tx.objectStore(POINTS_OBJECT_STORE).clear();
        tx.objectStore(GEOMETRIES_OBJECT_STORE).clear();
      },
    );
  }
}

/**
 * Resolves the browser default SurveyStoragePort:
 * uses native IndexedDB when available, falling back explicitly to MemorySurveyStorage
 * when IndexedDB is missing or disabled by browser privacy policies.
 */
export function createBrowserSurveyStorage(): SurveyStoragePort {
  const globalScope = globalThis as unknown as {
    readonly indexedDB?: IdbFactoryLike;
  };
  if (globalScope.indexedDB) {
    return new IndexedDbSurveyStorage(globalScope.indexedDB);
  }
  return new MemorySurveyStorage();
}
