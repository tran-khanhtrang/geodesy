import { describe, expect, it } from 'vitest';
import { buildSyntheticDemoDataset } from '../src/core/gis/index.ts';
import type { SurveyPointRecord } from '../src/domain/models/surveyPoint.ts';
import {
  applySurveyDbSchemaMigration,
  GEOMETRIES_OBJECT_STORE,
  IndexedDbSurveyStorage,
  isValidSurveyGeometryRecord,
  isValidSurveyPointRecord,
  MemorySurveyStorage,
  POINTS_OBJECT_STORE,
  type IdbFactoryLike,
  type IdbOpenDbRequestLike,
} from '../src/platform/storage/indexedDbStore.ts';

describe('Phase 04 Storage Adapter — Unit & Mocked Storage Contracts (Distinct from Real-Browser IndexedDB QA)', () => {
  it('supports CRUD, atomic batch import, rollback on corrupted data, and clearAll in MemorySurveyStorage fallback', async () => {
    const store = new MemorySurveyStorage();
    expect(store.backendKind).toBe('memory_fallback');

    const initial = await store.loadAll();
    expect(initial.ok).toBe(true);
    expect(initial.warningsVi.length).toBeGreaterThan(0);

    const demo = buildSyntheticDemoDataset();
    const saveRes = await store.savePoint(demo.points[0]!);
    expect(saveRes.ok).toBe(true);

    const afterSave = await store.loadAll();
    expect(afterSave.dataset.points).toHaveLength(1);

    // Atomic import rejects corrupted record without mutating store
    const corrupted = {
      ...demo.points[1]!,
      wgs84: { ...demo.points[1]!.wgs84, latitudeDeg: Number.NaN },
    } as SurveyPointRecord;

    const badBatch = await store.importBatchAtomic(
      [demo.points[2]!, corrupted],
      [demo.geometries[0]!],
    );
    expect(badBatch.ok).toBe(false);
    const afterBadBatch = await store.loadAll();
    expect(afterBadBatch.dataset.points).toHaveLength(1);
    expect(afterBadBatch.dataset.geometries).toHaveLength(0);

    // Valid atomic batch commits all items
    const goodBatch = await store.importBatchAtomic(
      demo.points.slice(1),
      demo.geometries,
    );
    expect(goodBatch.ok).toBe(true);
    const afterGood = await store.loadAll();
    expect(afterGood.dataset.points).toHaveLength(4);
    expect(afterGood.dataset.geometries).toHaveLength(2);

    await store.deletePoint(demo.points[0]!.id);
    await store.deleteGeometry(demo.geometries[0]!.id);
    const afterDeletes = await store.loadAll();
    expect(afterDeletes.dataset.points).toHaveLength(3);
    expect(afterDeletes.dataset.geometries).toHaveLength(1);

    await store.clearAll();
    const afterClear = await store.loadAll();
    expect(afterClear.dataset.points).toHaveLength(0);
    expect(afterClear.dataset.geometries).toHaveLength(0);
  });

  it('performs deterministic non-destructive schema migration across v0 -> v1 -> v2 without wiping existing stores', () => {
    const existingStores = new Set<string>();
    const createdCalls: string[] = [];
    const fakeDb = {
      objectStoreNames: {
        contains: (name: string) => existingStores.has(name),
      },
      createObjectStore: (name: string) => {
        existingStores.add(name);
        createdCalls.push(name);
        return {};
      },
    };

    // Initial install v0 -> v1
    applySurveyDbSchemaMigration(fakeDb, 0, 1);
    expect(existingStores.has(POINTS_OBJECT_STORE)).toBe(true);
    expect(existingStores.has(GEOMETRIES_OBJECT_STORE)).toBe(true);
    expect(createdCalls).toEqual([
      POINTS_OBJECT_STORE,
      GEOMETRIES_OBJECT_STORE,
    ]);

    // Subsequent upgrade v1 -> v2 must NOT recreate/wipe existing stores
    applySurveyDbSchemaMigration(fakeDb, 1, 2);
    expect(createdCalls).toEqual([
      POINTS_OBJECT_STORE,
      GEOMETRIES_OBJECT_STORE,
    ]);
  });

  it('validates persisted records and rejects corrupted items cleanly', () => {
    const demo = buildSyntheticDemoDataset();
    expect(isValidSurveyPointRecord(demo.points[0])).toBe(true);
    expect(isValidSurveyGeometryRecord(demo.geometries[0])).toBe(true);

    expect(isValidSurveyPointRecord(null)).toBe(false);
    expect(
      isValidSurveyPointRecord({ ...demo.points[0], schemaVersion: 999 }),
    ).toBe(false);
    expect(
      isValidSurveyGeometryRecord({
        ...demo.geometries[0],
        verticesWgs84: [[105, 21]], // LineString needs >= 2
      }),
    ).toBe(false);
  });

  it('maps IndexedDB blocked upgrades and open errors into typed failure outcomes', async () => {
    const blockedFactory: IdbFactoryLike = {
      open: () => {
        const req: Partial<IdbOpenDbRequestLike> = {};
        queueMicrotask(() => {
          req.onblocked?.({});
        });
        return req as IdbOpenDbRequestLike;
      },
    };

    const storage = new IndexedDbSurveyStorage(blockedFactory);
    const demo = buildSyntheticDemoDataset();
    const res = await storage.savePoint(demo.points[0]!);
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.code).toBe('blocked');
    }
  });
});
