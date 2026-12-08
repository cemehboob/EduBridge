/**
 * EduBridge Centralized Question Normalization, Fingerprinting & Deduplication Engine
 *
 * Guarantees per-assessment uniqueness (by ID and normalized content fingerprint)
 * while preserving legitimate cross-assessment question reuse.
 */

export interface DeduplicationCandidate {
  id?: string;
  prompt?: string;
  questionText?: string;
  question?: string;
  options?: string[];
  correctAnswer?: string;
  correctIndex?: number;
  passage?: string;
  section?: string;
  [key: string]: any;
}

export interface DeduplicationResult<T> {
  uniqueItems: T[];
  rejectedCount: number;
  rejectedReasons: Array<{ index: number; id?: string; reason: 'duplicate_id' | 'duplicate_content' }>;
}

/**
 * Normalizes question text: NFKC unicode normalization, HTML tag removal,
 * whitespace collapsing, punctuation normalization, and lowercasing.
 */
export function normalizeQuestionText(raw?: string | null): string {
  return String(raw || '')
    .normalize('NFKC')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function fnv1a64Hex(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c ^ (i & 0xff);
    h2 = Math.imul(h2, 0x01000193);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Computes a deterministic content fingerprint for any question type (MCQ, T/F, Reading, Writing, Quiz).
 * For MCQs, includes sorted normalized options + normalized correct answer so shuffled copies match.
 */
export function computeQuestionFingerprint(q: DeduplicationCandidate): string {
  const stem = normalizeQuestionText(q.prompt || q.questionText || q.question || '');
  const opts = Array.isArray(q.options)
    ? q.options.map(o => normalizeQuestionText(String(o))).filter(Boolean).sort()
    : [];
  const resolvedCorrect =
    q.correctAnswer != null
      ? normalizeQuestionText(String(q.correctAnswer))
      : typeof q.correctIndex === 'number' && Array.isArray(q.options) && q.options[q.correctIndex]
      ? normalizeQuestionText(String(q.options[q.correctIndex]))
      : '';
  const passageHint = q.passage ? normalizeQuestionText(q.passage).slice(0, 120) : '';
  const canonical = `${stem}|opts:${opts.join('~')}|ans:${resolvedCorrect}|pas:${passageHint}`;
  return fnv1a64Hex(canonical);
}

/**
 * Deduplicates candidate questions within a single assessment.
 * Optionally seeds seen IDs and fingerprints from already-persisted questions in the same assessment.
 */
export function deduplicateQuestionList<T extends DeduplicationCandidate>(
  candidates: T[],
  existingInAssessment: DeduplicationCandidate[] = []
): DeduplicationResult<T> {
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();

  for (const ex of existingInAssessment) {
    if (ex.id) seenIds.add(String(ex.id).trim());
    seenFingerprints.add(computeQuestionFingerprint(ex));
  }

  const uniqueItems: T[] = [];
  const rejectedReasons: Array<{ index: number; id?: string; reason: 'duplicate_id' | 'duplicate_content' }> = [];

  candidates.forEach((item, index) => {
    const id = item?.id ? String(item.id).trim() : '';
    const fp = computeQuestionFingerprint(item);

    if (id && seenIds.has(id)) {
      rejectedReasons.push({ index, id, reason: 'duplicate_id' });
      return;
    }
    if (seenFingerprints.has(fp)) {
      rejectedReasons.push({ index, id: id || undefined, reason: 'duplicate_content' });
      return;
    }

    if (id) seenIds.add(id);
    seenFingerprints.add(fp);
    uniqueItems.push(item);
  });

  return {
    uniqueItems,
    rejectedCount: rejectedReasons.length,
    rejectedReasons
  };
}

/**
 * Conservative near-duplicate detector (Jaccard similarity >= 0.85) for Admin review flagging.
 * Never auto-deletes legitimate questions with similar phrasing.
 */
export function findNearDuplicatePairs<T extends DeduplicationCandidate>(
  items: T[],
  threshold = 0.85
): Array<{ indexA: number; indexB: number; similarity: number }> {
  const tokenSets = items.map(item => {
    const norm = normalizeQuestionText(item.prompt || item.questionText || item.question || '');
    return new Set(norm.split(' ').filter(w => w.length >= 3));
  });
  const flagged: Array<{ indexA: number; indexB: number; similarity: number }> = [];
  for (let i = 0; i < tokenSets.length; i++) {
    for (let j = i + 1; j < tokenSets.length; j++) {
      const a = tokenSets[i];
      const b = tokenSets[j];
      if (a.size < 4 || b.size < 4) continue;
      let inter = 0;
      for (const w of a) if (b.has(w)) inter++;
      const union = a.size + b.size - inter;
      const sim = union > 0 ? inter / union : 0;
      if (sim >= threshold && sim < 1) {
        flagged.push({ indexA: i, indexB: j, similarity: Number(sim.toFixed(3)) });
      }
    }
  }
  return flagged;
}
