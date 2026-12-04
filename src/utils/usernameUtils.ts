import { UserAccount } from '../types';
import { apiService } from '../services/apiService';

/**
 * Converts a full name into a valid base username (3-32 chars, [a-z0-9._-]).
 */
export function buildBaseUsernameFromName(fullName: string): string {
  const cleaned = String(fullName || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._-]+|[._-]+$/g, '');
  if (!cleaned) return '';
  return cleaned.length < 3 ? cleaned.padEnd(3, '0') : cleaned.slice(0, 32);
}

/**
 * Generates up to `limit` locally-available username suggestions using birth year (if provided) and numeric suffixes (1, 2, ...).
 */
export function buildLocalUsernameSuggestions(
  baseRaw: string,
  dob: string | undefined,
  existingUsers: UserAccount[],
  limit = 4
): string[] {
  const base = buildBaseUsernameFromName(baseRaw) || 'user';
  const yearMatch = String(dob || '').match(/\b((?:19|20)\d{2})\b/);
  const birthYear = yearMatch ? yearMatch[1] : '';
  const takenSet = new Set(
    existingUsers.map((u) => (u.username || u.email.split('@')[0] || '').trim().toLowerCase()).filter(Boolean)
  );

  const candidates: string[] = [];
  const pushCandidate = (suffix: string) => {
    const maxPrefixLen = Math.max(1, 32 - suffix.length);
    const trimmedPrefix = base.slice(0, maxPrefixLen).replace(/[._-]+$/g, '') || 'u';
    const candidate = `${trimmedPrefix}${suffix}`;
    if (
      candidate.length >= 3 &&
      candidate.length <= 32 &&
      /^[a-z0-9._-]+$/.test(candidate) &&
      !takenSet.has(candidate) &&
      !candidates.includes(candidate)
    ) {
      candidates.push(candidate);
    }
  };

  if (birthYear) {
    pushCandidate(birthYear);
    pushCandidate(`.${birthYear}`);
  }
  for (let i = 1; i <= 12; i += 1) {
    pushCandidate(String(i));
  }
  if (birthYear) {
    pushCandidate(`${birthYear}1`);
    pushCandidate(`${birthYear}2`);
  }

  return candidates.slice(0, limit);
}

/**
 * Suggests a unique available username for a new user based on full name and optional date of birth.
 */
export async function suggestUniqueUsername(
  fullName: string,
  dob: string | undefined,
  existingUsers: UserAccount[]
): Promise<string> {
  const base = buildBaseUsernameFromName(fullName);
  if (!base) return '';

  const localTaken = existingUsers.some(
    (u) => (u.username || u.email.split('@')[0] || '').trim().toLowerCase() === base
  );

  if (!localTaken) {
    try {
      const res = await apiService.auth.checkUsername(base, dob);
      if (res.available) return base;
      if (res.suggestions && res.suggestions.length > 0) {
        return res.suggestions[0];
      }
    } catch {
      return base;
    }
  }

  const localSuggestions = buildLocalUsernameSuggestions(base, dob, existingUsers, 6);
  for (const candidate of localSuggestions) {
    try {
      const res = await apiService.auth.checkUsername(candidate, dob);
      if (res.available) return candidate;
      if (res.suggestions && res.suggestions.length > 0) return res.suggestions[0];
    } catch {
      return candidate;
    }
  }

  return localSuggestions[0] || `${base.slice(0, 30)}1`;
}
