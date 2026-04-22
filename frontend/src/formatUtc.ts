/** Shared display for API ISO-8601 instants (UTC label). */

export const EM_DASH = '—'

export function formatUtcLabel(iso?: string | null): string {
  if (iso == null || iso === '') return EM_DASH
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return String(iso)
  return d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC'
}
