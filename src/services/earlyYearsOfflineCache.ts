import type { EarlyYearsDashboardData } from '../types/earlyYears';

const CACHE_KEY_PREFIX = 'edubridge_ey_dashboard_v1_';
const QUEUE_KEY_PREFIX = 'edubridge_ey_sync_queue_v1_';

export interface OfflineCompletionEvent {
  clientEventId: string;
  activityId: string;
  attempts: number;
  correctSelections: number;
  incorrectSelections: number;
  skillsPracticed: string[];
  createdAt: string;
}

export function saveEarlyYearsDashboardCache(userId: string, data: EarlyYearsDashboardData): void {
  try {
    if (typeof localStorage === 'undefined' || !userId) return;
    localStorage.setItem(`${CACHE_KEY_PREFIX}${userId}`, JSON.stringify(data));
  } catch {}
}

export function loadEarlyYearsDashboardCache(userId: string): EarlyYearsDashboardData | null {
  try {
    if (typeof localStorage === 'undefined' || !userId) return null;
    const raw = localStorage.getItem(`${CACHE_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as EarlyYearsDashboardData) : null;
  } catch {
    return null;
  }
}

export function enqueueEarlyYearsCompletion(userId: string, ev: OfflineCompletionEvent): void {
  try {
    if (typeof localStorage === 'undefined' || !userId) return;
    const q = getEarlyYearsSyncQueue(userId);
    if (!q.some((item) => item.clientEventId === ev.clientEventId)) {
      q.push(ev);
      localStorage.setItem(`${QUEUE_KEY_PREFIX}${userId}`, JSON.stringify(q));
    }
  } catch {}
}

export function getEarlyYearsSyncQueue(userId: string): OfflineCompletionEvent[] {
  try {
    if (typeof localStorage === 'undefined' || !userId) return [];
    const raw = localStorage.getItem(`${QUEUE_KEY_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as OfflineCompletionEvent[]) : [];
  } catch {
    return [];
  }
}

export function clearEarlyYearsSyncQueue(userId: string): void {
  try {
    if (typeof localStorage === 'undefined' || !userId) return;
    localStorage.removeItem(`${QUEUE_KEY_PREFIX}${userId}`);
  } catch {}
}
