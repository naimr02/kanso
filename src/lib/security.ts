// src/lib/security.ts — Security utilities, input sanitizers, and safe URL helpers for Project Kanso

/**
 * Maximum permitted size for backup JSON imports (10 MB).
 */
export const MAX_IMPORT_FILE_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

/**
 * Safe URI protocols permitted for hyperlinks and external resources.
 */
export const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

/**
 * Validates if a URL string uses a safe, approved protocol.
 * Rejects javascript:, data:, vbscript:, and relative or malformed protocols.
 */
export function isSafeUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()

  // Reject javascript: or data: URIs with obfuscated casing/spaces
  if (/^(javascript|data|vbscript|file):/i.test(trimmed.replace(/\s+/g, ''))) {
    return false
  }

  try {
    const parsed = new URL(trimmed)
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase())
  } catch {
    return false
  }
}

/**
 * Sanitizes a URL string. Returns the original URL if safe, or null if potentially malicious.
 */
export function sanitizeUrl(url: string | null | undefined): string | null {
  if (!url) return null
  return isSafeUrl(url) ? url.trim() : null
}

/**
 * Regex for valid alphanumeric/UUID/slug identifiers.
 */
export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,100}$/

/**
 * Validates an ID string against permitted character sets.
 */
export function isValidIdentifier(id: string): boolean {
  if (!id || typeof id !== 'string') return false
  return SAFE_ID_REGEX.test(id)
}

/**
 * Check if the browser has sufficient IndexedDB storage capacity.
 */
export async function checkStorageCapacity(requiredBytes: number = 1024 * 1024): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
      const estimate = await navigator.storage.estimate()
      if (estimate.quota !== undefined && estimate.usage !== undefined) {
        const remaining = estimate.quota - estimate.usage
        return remaining >= requiredBytes
      }
    }
  } catch {
    // If storage estimation API fails, allow operation to proceed to Dexie error handling
  }
  return true
}

/**
 * Props to enforce safe external link navigation preventing tab-nabbing.
 */
export const SAFE_EXTERNAL_LINK_PROPS = {
  target: '_blank',
  rel: 'noopener noreferrer',
} as const
