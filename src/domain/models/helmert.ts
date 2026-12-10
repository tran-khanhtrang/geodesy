import type {
  AngularUnit,
  LinearUnit,
  ParameterProvenance,
  ScaleUnit,
} from './crs.ts';

/**
 * 3D Helmert rotation sign convention.
 * Mixing position-vector (EPSG:9606) and coordinate-frame (EPSG:9607) flips rotation signs.
 */
export type RotationConvention = 'position_vector' | 'coordinate_frame';

export type TransformationDirection = 'forward' | 'inverse';

export interface Helmert7Parameters {
  readonly sourceDatumCode: string;
  readonly targetDatumCode: string;
  readonly direction: TransformationDirection;
  readonly rotationConvention: RotationConvention;
  readonly tx: number;
  readonly ty: number;
  readonly tz: number;
  readonly translationUnit: LinearUnit;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
  readonly rotationUnit: AngularUnit;
  readonly scale: number;
  readonly scaleUnit: ScaleUnit;
  readonly provenance: ParameterProvenance;
}
