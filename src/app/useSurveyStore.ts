import { useCallback, useEffect, useRef, useState } from 'react';
import type { SurveyGeometryRecord } from '../domain/models/surveyGeometry.ts';
import type { SurveyPointRecord } from '../domain/models/surveyPoint.ts';
import type {
  StorageBackendKind,
  StorageWriteOutcome,
  SurveyStoragePort,
} from '../domain/ports/storage.ts';
import {
  createBrowserSurveyStorage,
  MemorySurveyStorage,
} from '../platform/storage/indexedDbStore.ts';

export interface SurveyStoreState {
  readonly points: readonly SurveyPointRecord[];
  readonly geometries: readonly SurveyGeometryRecord[];
  readonly loading: boolean;
  readonly backendKind: StorageBackendKind;
  readonly storageWarningsVi: readonly string[];
  readonly storageErrorVi: string | null;
  savePoint(point: SurveyPointRecord): Promise<StorageWriteOutcome>;
  deletePoint(id: string): Promise<StorageWriteOutcome>;
  saveGeometry(geometry: SurveyGeometryRecord): Promise<StorageWriteOutcome>;
  deleteGeometry(id: string): Promise<StorageWriteOutcome>;
  importBatchAtomic(
    points: readonly SurveyPointRecord[],
    geometries: readonly SurveyGeometryRecord[],
  ): Promise<StorageWriteOutcome>;
  clearAll(): Promise<StorageWriteOutcome>;
  reload(): Promise<void>;
}

function sortByUpdatedDesc<T extends { readonly updatedAtIso: string }>(
  items: readonly T[],
): T[] {
  return [...items].sort((a, b) =>
    b.updatedAtIso.localeCompare(a.updatedAtIso),
  );
}

/**
 * Shared local survey dataset hook used by both MapScreen (#/map) and PointsScreen (#/points).
 * Persists via IndexedDB with atomic commits and transparent fallback to memory-only mode
 * when IndexedDB is unavailable or fails to open.
 */
export function useSurveyStore(
  injectedStorage?: SurveyStoragePort,
): SurveyStoreState {
  const [storage, setStorage] = useState<SurveyStoragePort>(
    () => injectedStorage ?? createBrowserSurveyStorage(),
  );
  const storageRef = useRef<SurveyStoragePort>(storage);

  const [points, setPoints] = useState<readonly SurveyPointRecord[]>([]);
  const [geometries, setGeometries] = useState<readonly SurveyGeometryRecord[]>(
    [],
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [backendKind, setBackendKind] = useState<StorageBackendKind>(
    storage.backendKind,
  );
  const [storageWarningsVi, setStorageWarningsVi] = useState<readonly string[]>(
    [],
  );
  const [storageErrorVi, setStorageErrorVi] = useState<string | null>(null);

  useEffect(() => {
    storageRef.current = storage;
  }, [storage]);

  const executeLoad = useCallback(
    async (activeStorage: SurveyStoragePort): Promise<void> => {
      const result = await activeStorage.loadAll();
      if (result.ok) {
        setPoints(sortByUpdatedDesc(result.dataset.points));
        setGeometries(sortByUpdatedDesc(result.dataset.geometries));
        setBackendKind(result.backend);
        setStorageWarningsVi(result.warningsVi);
        setStorageErrorVi(null);
        setLoading(false);
        return;
      }

      // If persistent IndexedDB failed to open/read, switch explicitly to memory fallback with warning
      if (activeStorage.backendKind === 'persistent_local_db') {
        const reason =
          result.errorVi ??
          'Không thể mở cơ sở dữ liệu IndexedDB; ứng dụng tạm chuyển sang chế độ lưu trong bộ nhớ phiên.';
        const fallback = new MemorySurveyStorage(
          `${reason} Dữ liệu phiên này sẽ KHÔNG được lưu khi tải lại trang.`,
        );
        storageRef.current = fallback;
        setStorage(fallback);
        const memResult = await fallback.loadAll();
        setPoints(sortByUpdatedDesc(memResult.dataset.points));
        setGeometries(sortByUpdatedDesc(memResult.dataset.geometries));
        setBackendKind('memory_fallback');
        setStorageWarningsVi(memResult.warningsVi);
        setStorageErrorVi(reason);
        setLoading(false);
        return;
      }

      setStorageErrorVi(
        result.errorVi ?? 'Không thể tải dữ liệu điểm đo cục bộ.',
      );
      setLoading(false);
    },
    [],
  );

  const reload = useCallback(async () => {
    setLoading(true);
    setStorageErrorVi(null);
    await executeLoad(storageRef.current);
  }, [executeLoad]);

  useEffect(() => {
    let active = true;
    void storage.loadAll().then(async (result) => {
      if (!active) return;
      if (result.ok) {
        setPoints(sortByUpdatedDesc(result.dataset.points));
        setGeometries(sortByUpdatedDesc(result.dataset.geometries));
        setBackendKind(result.backend);
        setStorageWarningsVi(result.warningsVi);
        setLoading(false);
        return;
      }
      if (storage.backendKind === 'persistent_local_db') {
        const reason =
          result.errorVi ??
          'Không thể mở cơ sở dữ liệu IndexedDB; ứng dụng tạm chuyển sang chế độ lưu trong bộ nhớ phiên.';
        const fallback = new MemorySurveyStorage(
          `${reason} Dữ liệu phiên này sẽ KHÔNG được lưu khi tải lại trang.`,
        );
        storageRef.current = fallback;
        setStorage(fallback);
        const memResult = await fallback.loadAll();
        if (!active) return;
        setPoints(sortByUpdatedDesc(memResult.dataset.points));
        setGeometries(sortByUpdatedDesc(memResult.dataset.geometries));
        setBackendKind('memory_fallback');
        setStorageWarningsVi(memResult.warningsVi);
        setStorageErrorVi(reason);
        setLoading(false);
        return;
      }
      setStorageErrorVi(
        result.errorVi ?? 'Không thể tải dữ liệu điểm đo cục bộ.',
      );
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [storage]);

  const savePoint = useCallback(
    async (point: SurveyPointRecord): Promise<StorageWriteOutcome> => {
      const outcome = await storageRef.current.savePoint(point);
      if (outcome.ok) {
        setPoints((prev) =>
          sortByUpdatedDesc([...prev.filter((p) => p.id !== point.id), point]),
        );
        setStorageErrorVi(null);
      } else {
        setStorageErrorVi(outcome.messageVi);
      }
      return outcome;
    },
    [],
  );

  const deletePoint = useCallback(
    async (id: string): Promise<StorageWriteOutcome> => {
      const outcome = await storageRef.current.deletePoint(id);
      if (outcome.ok) {
        setPoints((prev) => prev.filter((p) => p.id !== id));
        setStorageErrorVi(null);
      } else {
        setStorageErrorVi(outcome.messageVi);
      }
      return outcome;
    },
    [],
  );

  const saveGeometry = useCallback(
    async (geometry: SurveyGeometryRecord): Promise<StorageWriteOutcome> => {
      const outcome = await storageRef.current.saveGeometry(geometry);
      if (outcome.ok) {
        setGeometries((prev) =>
          sortByUpdatedDesc([
            ...prev.filter((g) => g.id !== geometry.id),
            geometry,
          ]),
        );
        setStorageErrorVi(null);
      } else {
        setStorageErrorVi(outcome.messageVi);
      }
      return outcome;
    },
    [],
  );

  const deleteGeometry = useCallback(
    async (id: string): Promise<StorageWriteOutcome> => {
      const outcome = await storageRef.current.deleteGeometry(id);
      if (outcome.ok) {
        setGeometries((prev) => prev.filter((g) => g.id !== id));
        setStorageErrorVi(null);
      } else {
        setStorageErrorVi(outcome.messageVi);
      }
      return outcome;
    },
    [],
  );

  const importBatchAtomic = useCallback(
    async (
      incomingPoints: readonly SurveyPointRecord[],
      incomingGeometries: readonly SurveyGeometryRecord[],
    ): Promise<StorageWriteOutcome> => {
      const outcome = await storageRef.current.importBatchAtomic(
        incomingPoints,
        incomingGeometries,
      );
      if (outcome.ok) {
        if (incomingPoints.length > 0) {
          const incomingIds = new Set(incomingPoints.map((p) => p.id));
          setPoints((prev) =>
            sortByUpdatedDesc([
              ...prev.filter((p) => !incomingIds.has(p.id)),
              ...incomingPoints,
            ]),
          );
        }
        if (incomingGeometries.length > 0) {
          const incomingGeomIds = new Set(incomingGeometries.map((g) => g.id));
          setGeometries((prev) =>
            sortByUpdatedDesc([
              ...prev.filter((g) => !incomingGeomIds.has(g.id)),
              ...incomingGeometries,
            ]),
          );
        }
        setStorageErrorVi(null);
      } else {
        setStorageErrorVi(outcome.messageVi);
      }
      return outcome;
    },
    [],
  );

  const clearAll = useCallback(async (): Promise<StorageWriteOutcome> => {
    const outcome = await storageRef.current.clearAll();
    if (outcome.ok) {
      setPoints([]);
      setGeometries([]);
      setStorageErrorVi(null);
    } else {
      setStorageErrorVi(outcome.messageVi);
    }
    return outcome;
  }, []);

  return {
    points,
    geometries,
    loading,
    backendKind,
    storageWarningsVi,
    storageErrorVi,
    savePoint,
    deletePoint,
    saveGeometry,
    deleteGeometry,
    importBatchAtomic,
    clearAll,
    reload,
  };
}
