/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Timezone-aware date/time formatting helpers.
 * Server & database timestamps are stored in UTC ("YYYY-MM-DD HH:MM:SS" or ISO-8601).
 * These helpers convert UTC timestamps to the user's browser/device local timezone
 * (e.g., Asia/Bahrain UTC+3) for accurate monitoring and display.
 */

export function parseUtcAwareDate(input?: string | number | Date | null): Date | null {
  if (!input) return null;
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input;
  }
  if (typeof input === 'number') {
    const d = new Date(input);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const raw = String(input).trim();
  if (!raw) return null;

  // Server SQL/ISO-like UTC string without Z: "2026-12-03 21:10:20" or "2026-12-03T21:10:20"
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(raw)) {
    const isoUtc = raw.replace(' ', 'T') + (raw.length === 16 ? ':00Z' : 'Z');
    const d = new Date(isoUtc);
    if (!Number.isNaN(d.getTime())) return d;
  }

  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a UTC or ISO timestamp into the user's local timezone as "YYYY-MM-DD HH:MM:SS".
 */
export function formatLocalDateTime(input?: string | number | Date | null): string {
  const d = parseUtcAwareDate(input);
  if (!d) return typeof input === 'string' ? input : '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/**
 * Returns local calendar date key "YYYY-MM-DD" in the user's timezone.
 */
export function getLocalDateKey(input?: string | number | Date | null): string {
  const d = parseUtcAwareDate(input);
  if (!d) return typeof input === 'string' ? input.slice(0, 10) : '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
