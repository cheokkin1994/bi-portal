/**
 * Stable codes (business group, domain, sub-module) match server rules:
 * trim, lowercase, spaces → underscores, then pattern [a-z0-9][a-z0-9_-]{0,62}.
 */

export const CODE_FIELD_HINT =
  '1–63 characters. Start with a letter or number; then lowercase letters, digits, hyphen (-), or underscore (_). Regular spaces become underscores. Examples: acme_corp, finance, ar_ap.'

export const CODE_VALIDATION_MESSAGE =
  'Invalid code: 1–63 chars, start with a letter or digit, then letters, digits, - or _. Spaces become underscores.'

const CODE_REGEX = /^[a-z0-9][a-z0-9_-]{0,62}$/

/** Mirrors server normalization before the pattern check. */
export function normalizeStableCodeInput(raw: string): string {
  return raw.trim().toLowerCase().replace(/ /g, '_')
}

export function isValidStableCode(raw: string): boolean {
  return CODE_REGEX.test(normalizeStableCodeInput(raw))
}

/**
 * Produces a code-shaped string from a display name. May be empty if the label has no valid characters.
 * Not identical to server validation on arbitrary input, but suitable as a starting point for users.
 */
export function suggestStableCodeFromLabel(label: string): string {
  let t = label.trim().toLowerCase().replace(/ /g, '_')
  t = t.replace(/[^a-z0-9_-]/g, '')
  t = t.replace(/^[_-]+/, '')
  if (!t) return ''
  let i = 0
  while (i < t.length && !/[a-z0-9]/.test(t.charAt(i))) i++
  t = t.slice(i)
  if (!t) return ''
  return t.length > 63 ? t.slice(0, 63) : t
}
