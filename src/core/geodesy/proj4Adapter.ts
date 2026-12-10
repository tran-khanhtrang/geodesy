import proj4 from 'proj4';
import type { CrsPreset } from './crsRegistry.ts';
import { normalizeHelmertToPositionVector } from './helmertKernel.ts';
import { EPSG_6960_OPERATION } from './operationRegistry.ts';

/**
 * Isolated projection/datum engine interface so domain/service logic
 * does not depend directly on Proj4js internals.
 */
export interface ProjEngineAdapter {
  readonly adapterId: string;
  transformPair(
    sourceProjDef: string,
    targetProjDef: string,
    xy: readonly [number, number],
  ): readonly [number, number];
}

const NORMALIZED_EPSG_6960 = normalizeHelmertToPositionVector(
  EPSG_6960_OPERATION.rawParameters,
  EPSG_6960_OPERATION.rotationConvention,
);

/**
 * Builds deterministic PROJ.4 definition strings compatible with Proj4js.
 *
 * - `includeDatumShift = true`: attaches the normalized EPSG:6960 Position Vector
 *   `+towgs84` to VN-2000 CRS and `+datum=WGS84` to WGS 84 CRS.
 * - `includeDatumShift = false`: emits ellipsoid-only (`+ellps=WGS84`) definitions
 *   for same-datum projection changes so Helmert is never double-applied or needlessly invoked.
 */
export function buildProj4Definition(
  crs: CrsPreset,
  includeDatumShift: boolean,
): string {
  const datumClause = !includeDatumShift
    ? '+ellps=WGS84'
    : crs.datumCode === 'WGS84'
      ? '+datum=WGS84'
      : `+ellps=WGS84 ${NORMALIZED_EPSG_6960.towgs84String}`;

  if (crs.kind === 'geographic' || !crs.projection) {
    return `+proj=longlat ${datumClause} +no_defs +type=crs`;
  }

  const p = crs.projection;
  if (p.utmZoneNumber !== undefined) {
    return `+proj=utm +zone=${p.utmZoneNumber} ${datumClause} +units=m +no_defs +type=crs`;
  }

  return (
    `+proj=tmerc +lat_0=${p.latitudeOfOriginDeg} +lon_0=${p.centralMeridianDeg}` +
    ` +k=${p.scaleFactor} +x_0=${p.falseEastingMeters} +y_0=${p.falseNorthingMeters}` +
    ` ${datumClause} +units=m +no_defs +type=crs`
  );
}

export class Proj4EngineAdapter implements ProjEngineAdapter {
  readonly adapterId = 'proj4js-2.23.0';

  transformPair(
    sourceProjDef: string,
    targetProjDef: string,
    xy: readonly [number, number],
  ): readonly [number, number] {
    const out = proj4(sourceProjDef, targetProjDef, [xy[0], xy[1]]);
    const x = out[0];
    const y = out[1];
    if (x === undefined || y === undefined) {
      throw new Error('Proj4js did not return a 2D coordinate pair.');
    }
    return [x, y];
  }
}

export const defaultProjEngineAdapter: ProjEngineAdapter =
  new Proj4EngineAdapter();
