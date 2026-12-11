/**
 * Browser-only helper for user-initiated local text file downloads.
 * Sanitizes filename, creates a UTF-8 Blob with explicit MIME type, triggers download,
 * and revokes the temporary object URL cleanly.
 */
export function sanitizeDownloadFilename(rawName: string, fallback: string): string {
  const cleaned = rawName
    .trim()
    .replaceAll(/[^a-zA-Z0-9._-]/g, '_')
    .replaceAll(/_{2,}/g, '_')
    .replace(/^\.+/, '');
  return cleaned.length > 0 ? cleaned : fallback;
}

export function triggerLocalTextDownload(
  filename: string,
  content: string,
  mimeType: string,
): { readonly ok: true; readonly filename: string } | { readonly ok: false; readonly messageVi: string } {
  if (
    typeof window === 'undefined' ||
    typeof document === 'undefined' ||
    typeof URL === 'undefined' ||
    typeof URL.createObjectURL !== 'function'
  ) {
    return {
      ok: false,
      messageVi: 'Môi trường hiện tại không hỗ trợ tải tệp cục bộ.',
    };
  }

  const safeName = sanitizeDownloadFilename(filename, 'tlu-geodesy-export.txt');
  const blob = new Blob([content], { type: mimeType });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = safeName;
    anchor.rel = 'noopener noreferrer';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    return { ok: true, filename: safeName };
  } catch (error) {
    return {
      ok: false,
      messageVi:
        error instanceof Error
          ? `Không thể tải tệp xuống: ${error.message}`
          : 'Không thể tạo tệp tải xuống cục bộ.',
    };
  } finally {
    window.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }
}
