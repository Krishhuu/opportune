/**
 * Validates that an external URL uses a safe scheme (https: only) and is well-formed.
 * Rejects javascript:, data:, file:, http:, and malformed URLs.
 */
export function isSafeExternalUrl(url: string | null | undefined): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extracts a safe display hostname from an external URL, or null if invalid/unsafe.
 */
export function getSafeHostname(url: string | null | undefined): string | null {
  if (!isSafeExternalUrl(url)) return null;
  try {
    return new URL(url.trim()).hostname;
  } catch {
    return null;
  }
}
