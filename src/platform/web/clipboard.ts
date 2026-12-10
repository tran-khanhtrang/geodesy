export type ClipboardCopyResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: string };

/**
 * Local clipboard helper triggered ONLY by explicit user click.
 * Handles unsupported browsers and clipboard permission denial transparently.
 */
export async function copyTextToClipboard(
  text: string,
): Promise<ClipboardCopyResult> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.writeText !== 'function'
  ) {
    return {
      ok: false,
      reason: 'Trình duyệt hiện tại không hỗ trợ API sao chép trực tiếp.',
    };
  }

  try {
    await navigator.clipboard.writeText(text);
    return { ok: true };
  } catch {
    return {
      ok: false,
      reason:
        'Không thể sao chép tự động (trình duyệt từ chối quyền clipboard). Bạn có thể bôi đen và nhấn Ctrl+C.',
    };
  }
}
