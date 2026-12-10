export type VerticalReferenceKind =
  | 'same_local_benchmark'
  | 'same_orthometric_datum'
  | 'same_ellipsoidal_reference'
  | 'mixed_or_unknown';

export const VERTICAL_REFERENCE_OPTIONS: readonly {
  readonly id: VerticalReferenceKind;
  readonly labelVi: string;
}[] = [
  {
    id: 'same_local_benchmark',
    labelVi: 'Cùng hệ mốc cao độ cục bộ (mốc thủy chuẩn công trình)',
  },
  {
    id: 'same_orthometric_datum',
    labelVi: 'Cùng hệ độ cao chính xác / thủy chuẩn quốc gia',
  },
  {
    id: 'same_ellipsoidal_reference',
    labelVi: 'Cùng mặt ellipsoid quy chiếu (độ cao ellipsoid h)',
  },
  {
    id: 'mixed_or_unknown',
    labelVi: 'Khác hệ độ cao hoặc không xác định (từ chối tính)',
  },
];

export interface ElevationDifferenceInput {
  readonly heightAMeters: number;
  readonly heightBMeters: number;
  readonly verticalReference: VerticalReferenceKind;
  readonly confirmedSameVerticalReference: boolean;
}

export interface ElevationDifferenceOutput {
  readonly heightAMeters: number;
  readonly heightBMeters: number;
  readonly deltaHMeters: number;
  readonly relation: 'b_higher' | 'b_lower' | 'equal';
  readonly relationLabelVi: string;
  readonly verticalReference: Exclude<VerticalReferenceKind, 'mixed_or_unknown'>;
  readonly verticalReferenceLabelVi: string;
  readonly noteVi: string;
}

export type ElevationDifferenceOutcome =
  | { readonly ok: true; readonly value: ElevationDifferenceOutput }
  | {
      readonly ok: false;
      readonly code:
        | 'invalid_input'
        | 'mixed_or_unknown_reference'
        | 'confirmation_required';
      readonly messageVi: string;
    };

/**
 * Calculator D: arithmetic elevation difference ΔH = H_B − H_A requiring
 * an explicitly selected and confirmed shared vertical reference.
 */
export function computeElevationDifference(
  input: ElevationDifferenceInput,
): ElevationDifferenceOutcome {
  if (
    !Number.isFinite(input.heightAMeters) ||
    !Number.isFinite(input.heightBMeters)
  ) {
    return {
      ok: false,
      code: 'invalid_input',
      messageVi: 'Cao độ H_A và H_B phải là các số hữu hạn (mét).',
    };
  }

  if (input.verticalReference === 'mixed_or_unknown') {
    return {
      ok: false,
      code: 'mixed_or_unknown_reference',
      messageVi:
        'Không thể tính chênh cao giữa hai điểm khác hệ quy chiếu đứng hoặc chưa rõ hệ độ cao. Không tự quy đổi giữa độ cao GNSS/ellipsoid và độ cao thủy chuẩn.',
    };
  }

  if (!input.confirmedSameVerticalReference) {
    return {
      ok: false,
      code: 'confirmation_required',
      messageVi:
        'Vui lòng xác nhận rằng H_A và H_B thuộc cùng một hệ quy chiếu độ cao trước khi tính chênh cao.',
    };
  }

  const rawDelta = input.heightBMeters - input.heightAMeters;
  const deltaHMeters = Object.is(rawDelta, -0) || rawDelta === 0 ? 0 : rawDelta;

  const relation =
    deltaHMeters > 0 ? 'b_higher' : deltaHMeters < 0 ? 'b_lower' : 'equal';
  const relationLabelVi =
    relation === 'b_higher'
      ? 'Điểm B cao hơn điểm A'
      : relation === 'b_lower'
        ? 'Điểm B thấp hơn điểm A'
        : 'Điểm A và điểm B có cùng cao độ';

  const opt = VERTICAL_REFERENCE_OPTIONS.find(
    (o) => o.id === input.verticalReference,
  );

  return {
    ok: true,
    value: {
      heightAMeters: Object.is(input.heightAMeters, -0)
        ? 0
        : input.heightAMeters,
      heightBMeters: Object.is(input.heightBMeters, -0)
        ? 0
        : input.heightBMeters,
      deltaHMeters,
      relation,
      relationLabelVi,
      verticalReference: input.verticalReference,
      verticalReferenceLabelVi: opt?.labelVi ?? input.verticalReference,
      noteVi:
        'Đây là hiệu số học thuần túy ΔH = H_B − H_A trong cùng hệ độ cao; không bao gồm mô hình geoid, cải chính thủy chuẩn hay chứng nhận kết quả đo cao.',
    },
  };
}
