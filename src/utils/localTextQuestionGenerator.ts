export type LocalQuestionType =
  | 'mcq'
  | 'true_false'
  | 'fill_in_blank'
  | 'short_answer'
  | 'reading_comprehension'
  | 'vocabulary'
  | 'grammar'
  | 'long_answer';

export interface LocalGeneratedQuestion {
  id: string;
  type: LocalQuestionType;
  questionText: string;
  options: string[];
  correctAnswer: string;
  marks: number;
  difficulty: string;
  explanation: string;
  sourceSentence: string;
  requiresManualAnswer?: boolean;
  answerSource: 'extracted' | 'manual_required';
  rubric?: string;
}

export interface LocalQuestionGenResult {
  ok: boolean;
  errorCode?: 'empty' | 'insufficient';
  errorMessage?: string;
  questions: LocalGeneratedQuestion[];
  manualRequiredCount: number;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'where', 'while',
  'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does',
  'did', 'will', 'would', 'shall', 'should', 'can', 'could', 'may', 'might', 'must',
  'in', 'on', 'at', 'to', 'from', 'by', 'for', 'with', 'about', 'against', 'between',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'under', 'over',
  'of', 'as', 'that', 'this', 'these', 'those', 'it', 'its', 'they', 'their', 'them',
  'we', 'our', 'you', 'your', 'he', 'she', 'his', 'her', 'only', 'also', 'very', 'more',
  'most', 'some', 'such', 'no', 'not', 'than', 'too', 'so', 'each', 'every', 'all', 'any'
]);

const FALLBACK_SYMBOL_DISTRACTORS = ['@', '#', '&', '$', '%', '!', '~', '?'];
const FALLBACK_KEY_DISTRACTORS = ['Ctrl+C', 'Ctrl+V', 'Ctrl+X', 'Ctrl+Z', 'F1', 'F2', 'F7', 'F12', 'Esc'];

interface EntityPool {
  symbols: string[];
  identifiers: string[];
  numbers: string[];
  terms: string[];
}

function uniquePreserveOrder(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const clean = item.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

function countMeaningfulWords(text: string): number {
  const tokens = text.match(/[a-zA-Z0-9]+/g) || [];
  return tokens.filter((t) => t.length >= 2 && !STOPWORDS.has(t.toLowerCase())).length;
}

function splitSentences(text: string): string[] {
  const normalized = text
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n');

  const rawChunks = normalized.split(/(?<=[.!?])\s+|\n+/);
  const sentences: string[] = [];
  const seen = new Set<string>();

  for (const chunk of rawChunks) {
    const s = chunk.trim().replace(/^[-*•]\s*/, '');
    if (s.length < 22) continue;
    if (countMeaningfulWords(s) < 4) continue;
    // Skip standalone Answer:/Option lines
    if (/^(answer|correct answer)\s*:/i.test(s)) continue;
    if (/^[-*]?\s*[A-Da-d][).]\s+/.test(s)) continue;
    const key = s.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      sentences.push(s);
    }
  }
  return sentences;
}

function extractEntitiesFromText(text: string): EntityPool {
  const symbols: string[] = [];
  const identifiers: string[] = [];
  const numbers: string[] = [];
  const terms: string[] = [];

  // Backticked / quoted symbols or short commands (e.g., `=`, "=", `COUNT`)
  const quotedOrTicked = text.matchAll(/[`"']([^`"'\n]{1,28})[`"']/g);
  for (const m of quotedOrTicked) {
    const val = m[1].trim();
    if (!val) continue;
    if (/^[^a-zA-Z0-9\s]{1,3}$/.test(val)) symbols.push(val);
    else if (/^[A-Z][A-Z0-9_]{1,15}$/.test(val)) identifiers.push(val);
    else terms.push(val);
  }

  // Parenthesized symbols like equals sign (=) or (@)
  const parenSymbols = text.matchAll(/\(\s*([=@#$%&*+/\\~^!]{1,3})\s*\)/g);
  for (const m of parenSymbols) {
    symbols.push(m[1].trim());
  }

  // Uppercase technical identifiers / Excel functions (COUNT, COUNTA, COUNTIF, SUM, HTML, SQL, DNA)
  const upperIds = text.matchAll(/\b([A-Z][A-Z0-9_]{1,15})\b/g);
  for (const m of upperIds) {
    const tok = m[1];
    if (!['IN', 'ON', 'AT', 'TO', 'OR', 'AN', 'AS', 'IS', 'IT', 'IF', 'OF', 'BY', 'NO', 'SO'].includes(tok)) {
      identifiers.push(tok);
    }
  }

  // Shortcuts like Ctrl+S, Alt+N, F12
  const shortcuts = text.matchAll(/\b(?:Ctrl|Alt|Shift|Windows)\s*\+\s*[A-Za-z0-9]+|\bF(?:1[0-2]|[1-9])\b/gi);
  for (const m of shortcuts) {
    identifiers.push(m[0].replace(/\s+/g, ''));
  }

  // Numbers, years, percentages, units
  const numMatches = text.matchAll(/\b\d+(?:\.\d+)?(?:\s*(?:%|°C|°F|kg|km|m\/s|minutes|hours|years|MB|GB))?\b/gi);
  for (const m of numMatches) {
    numbers.push(m[0].trim());
  }

  // Multi-word capitalized noun phrases (e.g., Microsoft Excel, Newton's Second Law)
  const capPhrases = text.matchAll(/\b([A-Z][a-zA-Z0-9'-]+(?:\s+[A-Z][a-zA-Z0-9'-]+){1,3})\b/g);
  for (const m of capPhrases) {
    terms.push(m[1].trim());
  }

  return {
    symbols: uniquePreserveOrder(symbols),
    identifiers: uniquePreserveOrder(identifiers),
    numbers: uniquePreserveOrder(numbers),
    terms: uniquePreserveOrder(terms)
  };
}

function buildMcqOptions(
  correct: string,
  candidatePool: string[],
  fallbackPool: string[] = []
): string[] {
  const cleanCorrect = correct.trim();
  const distractors: string[] = [];
  const used = new Set<string>([cleanCorrect.toLowerCase()]);

  for (const cand of [...candidatePool, ...fallbackPool]) {
    const c = cand.trim();
    if (!c) continue;
    const key = c.toLowerCase();
    if (used.has(key)) continue;
    // Avoid near-duplicate substring collisions for short identifiers unless distinct function names
    used.add(key);
    distractors.push(c);
    if (distractors.length >= 3) break;
  }

  if (distractors.length < 1) {
    return [];
  }

  // Deterministic placement varied by string hash so correct answer isn't always A)
  const allOpts = [cleanCorrect, ...distractors.slice(0, 3)];
  let hash = 0;
  for (let i = 0; i < cleanCorrect.length; i += 1) {
    hash = (hash * 31 + cleanCorrect.charCodeAt(i)) % 1000;
  }
  const targetSlot = hash % allOpts.length;
  if (targetSlot !== 0) {
    const tmp = allOpts[0];
    allOpts[0] = allOpts[targetSlot];
    allOpts[targetSlot] = tmp;
  }
  return allOpts;
}

function parsePreformattedQuestions(
  text: string,
  defaults: { marks: number; difficulty: string }
): LocalGeneratedQuestion[] | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n').map((l) => l.trim());
  const qHeaderRe = /^(?:Q?\s*\d+[.)]\s+|Question\s+\d+\s*[:.)]\s+)(.+)$/i;
  const optRe = /^(?:[-*•]\s*)?([A-Da-d])[).:]\s+(.+)$/;
  const ansRe = /^(?:Correct\s+)?Answer\s*[:\-]\s*(.+)$/i;

  const blocks: {
    stem: string;
    options: { letter: string; text: string }[];
    rawAnswer?: string;
    rawLines: string[];
  }[] = [];

  let current: (typeof blocks)[number] | null = null;
  for (const line of lines) {
    if (!line) continue;
    const qMatch = line.match(qHeaderRe);
    if (qMatch) {
      if (current) blocks.push(current);
      current = { stem: qMatch[1].trim(), options: [], rawLines: [line] };
      continue;
    }
    if (!current) continue;
    current.rawLines.push(line);

    const optMatch = line.match(optRe);
    if (optMatch) {
      current.options.push({
        letter: optMatch[1].toUpperCase(),
        text: optMatch[2].replace(/^[`"'*]+|[`"'*]+$/g, '').trim()
      });
      continue;
    }
    const aMatch = line.match(ansRe);
    if (aMatch) {
      current.rawAnswer = aMatch[1].replace(/\*\*/g, '').trim();
    }
  }
  if (current) blocks.push(current);

  if (blocks.length === 0) return null;

  return blocks.map((b, idx) => {
    const opts = b.options.map((o) => o.text);
    let resolvedAnswer = '';
    let requiresManual = true;

    if (b.rawAnswer) {
      const cleanAns = b.rawAnswer.replace(/^[`"'*]+|[`"'*]+$/g, '').trim();
      const letterOnly = cleanAns.match(/^([A-Da-d])(?:[).:\s]+(.*))?$/);
      if (opts.length >= 2 && letterOnly) {
        const idxByLetter = letterOnly[1].toUpperCase().charCodeAt(0) - 65;
        const remainder = (letterOnly[2] || '').replace(/^[`"'*]+|[`"'*]+$/g, '').trim();
        if (idxByLetter >= 0 && idxByLetter < opts.length) {
          if (!remainder || opts[idxByLetter].toLowerCase() === remainder.toLowerCase()) {
            resolvedAnswer = opts[idxByLetter];
            requiresManual = false;
          } else {
            const exactRem = opts.find((o) => o.toLowerCase() === remainder.toLowerCase());
            if (exactRem) {
              resolvedAnswer = exactRem;
              requiresManual = false;
            }
          }
        }
      } else if (opts.length >= 2) {
        const directOpt = opts.find((o) => o.toLowerCase() === cleanAns.toLowerCase());
        if (directOpt) {
          resolvedAnswer = directOpt;
          requiresManual = false;
        }
      } else if (opts.length === 0 && cleanAns && !/input required/i.test(cleanAns)) {
        resolvedAnswer = cleanAns;
        requiresManual = false;
      }
    }

    const qType: LocalQuestionType =
      opts.length >= 2
        ? opts.length === 2 &&
          opts.some((o) => o.toLowerCase() === 'true') &&
          opts.some((o) => o.toLowerCase() === 'false')
          ? 'true_false'
          : 'mcq'
        : b.stem.includes('____')
          ? 'fill_in_blank'
          : 'short_answer';

    return {
      id: `lqg_${Date.now()}_${idx + 1}`,
      type: qType,
      questionText: b.stem,
      options: opts,
      correctAnswer: resolvedAnswer,
      marks: defaults.marks,
      difficulty: defaults.difficulty,
      explanation: requiresManual
        ? 'Teacher/Parent input required to verify or provide the correct answer.'
        : `Extracted from provided question #${idx + 1}.`,
      sourceSentence: b.rawLines.join(' '),
      requiresManualAnswer: requiresManual,
      answerSource: requiresManual ? 'manual_required' : 'extracted'
    };
  });
}

function buildNumberDistractors(numStr: string, poolNumbers: string[]): string[] {
  const m = numStr.match(/^(\d+(?:\.\d+)?)(.*)$/);
  const otherFromPool = poolNumbers.filter((n) => n.toLowerCase() !== numStr.toLowerCase());
  if (!m) return otherFromPool;
  const val = Number(m[1]);
  const suffix = m[2] || '';
  const generated = [
    `${Math.max(0, Math.round(val * 0.5))}${suffix}`,
    `${Math.round(val + (val >= 100 ? 10 : 2))}${suffix}`,
    `${Math.round(val * 2)}${suffix}`
  ];
  return uniquePreserveOrder([...otherFromPool, ...generated]).filter(
    (x) => x.toLowerCase() !== numStr.toLowerCase()
  );
}

function scoreSentence(s: string): number {
  let score = 0;
  if (/\b(?:begins? with|starts? with|is used to|is used for|are used to)\b/i.test(s)) score += 4;
  if (/\b(?:is|are|means|refers to|defined as|known as)\b/i.test(s)) score += 3;
  if (/\b(?:counts?|calculates?|computes?|adds?|measures?|produces?|creates?|opens?|closes?|saves?|checks?)\b/i.test(s)) score += 3;
  if (/\b[A-Z][A-Z0-9_]{1,15}\b/.test(s)) score += 2;
  if (/\([=@#$%&*+/~^!]+\)|[`"'][^`"']{1,12}[`"']/.test(s)) score += 3;
  if (/\b\d+/.test(s)) score += 2;
  if (/\b(?:because|therefore|since|consequently|main reason|in order to)\b/i.test(s)) score += 2;
  return score;
}

function extractFactFromSentence(
  sentence: string,
  pool: EntityPool
): {
  stem: string;
  answer: string;
  blankTarget: string;
  distractorCandidates: string[];
  shortPrompt: string;
  confidence: 'high' | 'low';
} {
  const sPool = extractEntitiesFromText(sentence);

  // Pattern 1: Formula / symbol / shortcut prefix (e.g., "All Excel formulas must begin with an equals sign (=)")
  const beginWithMatch = sentence.match(
    /^(.{4,70}?)\s+(?:must\s+)?(?:begin|begins|start|starts)\s+with\s+(?:an?\s+)?(?:[^()]*?\(\s*([=@#$%&*+/~^!]+)\s*\)|[`"']([^`"']+)[`"'])/i
  );
  if (beginWithMatch) {
    const subj = beginWithMatch[1].trim().replace(/^all\s+/i, '');
    const sym = (beginWithMatch[2] || beginWithMatch[3]).trim();
    return {
      stem: `Which symbol must ${subj} begin with?`,
      answer: sym,
      blankTarget: sym,
      distractorCandidates: uniquePreserveOrder([
        ...pool.symbols.filter((x) => x !== sym),
        ...FALLBACK_SYMBOL_DISTRACTORS
      ]),
      shortPrompt: `Which symbol must ${subj} begin with according to the text?`,
      confidence: 'high'
    };
  }

  // Pattern 2: Function / Tool capability (e.g., "The COUNT function counts only cells in a range that contain numbers")
  const funcMatch = sentence.match(
    /\b(?:The\s+)?([A-Z][A-Z0-9_]{1,15})\s+(?:function|command|formula|tool|key)\s+(counts?|adds?|calculates?|finds?|returns?|checks?|opens?|closes?|creates?|displays?|computes?|averages?)\s+([^.;,]{8,110})/i
  );
  if (funcMatch) {
    const fnName = funcMatch[1].trim();
    const verb = funcMatch[2].trim().toLowerCase();
    const objectDesc = funcMatch[3].trim();
    return {
      stem: `Which function or command ${verb} ${objectDesc}?`,
      answer: fnName,
      blankTarget: fnName,
      distractorCandidates: uniquePreserveOrder([
        ...pool.identifiers.filter((x) => x.toLowerCase() !== fnName.toLowerCase()),
        'AVERAGE',
        'MAX',
        'MIN'
      ]),
      shortPrompt: `Identify the function or command that ${verb} ${objectDesc}.`,
      confidence: 'high'
    };
  }

  // Pattern 3: Keyboard shortcut key pattern (e.g., "F7 can be used ... to check spelling" or "Ctrl+W closes a workbook")
  const shortcutAction = sentence.match(
    /\b(Ctrl\+[A-Za-z0-9]+|Alt\+[A-Za-z0-9]+|Shift\+[A-Za-z0-9]+|F(?:1[0-2]|[1-9]))\b.{0,45}?\b(?:used\s+(?:to|for)|can\s+be\s+used\s+(?:to|for)|key\s+to|shortcut\s+(?:key\s+)?to)\s+([^.;]{5,90})/i
  );
  if (shortcutAction) {
    const keyName = shortcutAction[1].replace(/\s+/g, '');
    const purpose = shortcutAction[2].trim();
    return {
      stem: `Which keyboard shortcut is used to ${purpose.replace(/^to\s+/i, '')}?`,
      answer: keyName,
      blankTarget: keyName,
      distractorCandidates: uniquePreserveOrder([
        ...pool.identifiers.filter((x) => x.toLowerCase() !== keyName.toLowerCase()),
        ...FALLBACK_KEY_DISTRACTORS
      ]),
      shortPrompt: `Which keyboard shortcut is used to ${purpose.replace(/^to\s+/i, '')}?`,
      confidence: 'high'
    };
  }

  // Pattern 4: Explicit Definition ("<Term> is/means/refers to <Definition>")
  const defMatch = sentence.match(
    /^([A-Za-z0-9\s,'"-]{3,55}?)\s+(?:is defined as|refers to|means|is a|is an|is the|are the)\s+([^.;]{8,120})/i
  );
  if (defMatch) {
    const term = defMatch[1].trim().replace(/^the\s+/i, '');
    const defText = defMatch[2].trim();
    // If term is clean (<= 4 words), ask "Which concept/term is described as <defText>?" or "What is <term>?"
    if (term.split(/\s+/).length <= 4 && pool.terms.length + pool.identifiers.length >= 2) {
      return {
        stem: `Which term or concept is described as ${defText}?`,
        answer: term,
        blankTarget: term,
        distractorCandidates: uniquePreserveOrder([
          ...pool.identifiers,
          ...pool.terms
        ]).filter((x) => x.toLowerCase() !== term.toLowerCase()),
        shortPrompt: `What is ${term} according to the passage?`,
        confidence: 'high'
      };
    }
    return {
      stem: `According to the text, what is ${term}?`,
      answer: defText,
      blankTarget: defMatch[1].trim(),
      distractorCandidates: uniquePreserveOrder(pool.terms.filter((x) => x.toLowerCase() !== defText.toLowerCase())),
      shortPrompt: `Explain what ${term} refers to based on the text.`,
      confidence: 'high'
    };
  }

  // Pattern 5: Quantitative / Date fact
  if (sPool.numbers.length > 0) {
    const numVal = sPool.numbers[0];
    const masked = sentence.replace(numVal, '_____');
    return {
      stem: `Complete the fact from the passage: "${masked}"`,
      answer: numVal,
      blankTarget: numVal,
      distractorCandidates: buildNumberDistractors(numVal, pool.numbers),
      shortPrompt: `What value or figure is stated in: "${masked}"?`,
      confidence: 'high'
    };
  }

  // Pattern 6: Sentence contains a distinct identifier or term -> fill-in-the-blank style MCQ
  const chosenEntity = sPool.identifiers[0] || sPool.symbols[0] || sPool.terms[0];
  if (chosenEntity && sentence.includes(chosenEntity)) {
    const masked = sentence.replace(chosenEntity, '_____');
    const samePool = sPool.identifiers.includes(chosenEntity)
      ? pool.identifiers
      : sPool.symbols.includes(chosenEntity)
        ? [...pool.symbols, ...FALLBACK_SYMBOL_DISTRACTORS]
        : [...pool.terms, ...pool.identifiers];
    return {
      stem: `Which option correctly completes this statement from the text? "${masked}"`,
      answer: chosenEntity,
      blankTarget: chosenEntity,
      distractorCandidates: samePool.filter((x) => x.toLowerCase() !== chosenEntity.toLowerCase()),
      shortPrompt: `Provide the missing concept in: "${masked}"`,
      confidence: 'high'
    };
  }

  // Low-confidence / explanatory sentence (cannot extract discrete unambiguous answer)
  return {
    stem: `Based on the passage, explain the key idea in: "${sentence.slice(0, 110)}${sentence.length > 110 ? '...' : ''}"`,
    answer: '',
    blankTarget: '',
    distractorCandidates: [],
    shortPrompt: `Based on the supplied text, explain: "${sentence.slice(0, 110)}${sentence.length > 110 ? '...' : ''}"`,
    confidence: 'low'
  };
}

function buildFalseStatement(sentence: string, pool: EntityPool): { statement: string; changed: boolean } {
  const sEntities = extractEntitiesFromText(sentence);
  // Swap identifier
  if (sEntities.identifiers.length > 0) {
    const orig = sEntities.identifiers[0];
    const alt = pool.identifiers.find((x) => x.toLowerCase() !== orig.toLowerCase());
    if (alt) {
      return { statement: sentence.replace(orig, alt), changed: true };
    }
  }
  // Swap symbol
  if (sEntities.symbols.length > 0) {
    const orig = sEntities.symbols[0];
    const alt = [...pool.symbols, ...FALLBACK_SYMBOL_DISTRACTORS].find((x) => x !== orig);
    if (alt) {
      return { statement: sentence.replace(orig, alt), changed: true };
    }
  }
  // Negate modal / copula safely
  if (/\bmust\s+begin\b/i.test(sentence)) {
    return { statement: sentence.replace(/\bmust\s+begin\b/i, 'never needs to begin'), changed: true };
  }
  if (/\b(?:is|are)\s+(?:a|an|the|used)\b/i.test(sentence) && !/\bnot\b/i.test(sentence)) {
    return { statement: sentence.replace(/\b(is|are)\s+/i, '$1 not '), changed: true };
  }
  if (/\bcounts?\s+only\b/i.test(sentence)) {
    return { statement: sentence.replace(/\bcounts?\s+only\b/i, 'never counts'), changed: true };
  }
  return { statement: sentence, changed: false };
}

/**
 * Generates assessment questions purely locally from existing paragraph/text input
 * without invoking any external or paid AI service.
 */
export function generateQuestionsFromExistingText(params: {
  text: string;
  count: number;
  assessmentType: string;
  marksPerQuestion: number;
  difficulty: string;
  subject?: string;
  topic?: string;
}): LocalQuestionGenResult {
  const cleaned = String(params.text || '').trim();
  if (!cleaned) {
    return {
      ok: false,
      errorCode: 'empty',
      errorMessage: 'Please enter or generate paragraph content before creating questions.',
      questions: [],
      manualRequiredCount: 0
    };
  }

  const targetCount = Math.max(1, Math.min(30, Number(params.count || 5)));
  const marks = Math.max(1, Number(params.marksPerQuestion || 1));
  const difficulty = String(params.difficulty || 'Intermediate');

  // 1. Check if the user pasted structured/numbered Q&A blocks directly
  const preformatted = parsePreformattedQuestions(cleaned, { marks, difficulty });
  if (preformatted && preformatted.length > 0) {
    const sliced = preformatted.slice(0, targetCount);
    const manualCnt = sliced.filter((q) => q.requiresManualAnswer).length;
    return {
      ok: true,
      questions: sliced,
      manualRequiredCount: manualCnt
    };
  }

  // 2. Validate meaningful prose length
  const meaningfulWords = countMeaningfulWords(cleaned);
  const sentences = splitSentences(cleaned);
  if (meaningfulWords < 12 || sentences.length === 0) {
    return {
      ok: false,
      errorCode: 'insufficient',
      errorMessage:
        'The supplied text does not contain enough meaningful information to generate suitable questions. Please provide additional content.',
      questions: [],
      manualRequiredCount: 0
    };
  }

  const pool = extractEntitiesFromText(cleaned);

  // Rank sentences by educational richness while keeping stable ordering for ties
  const rankedSentences = [...sentences]
    .map((s, originalIdx) => ({ s, originalIdx, score: scoreSentence(s) }))
    .sort((a, b) => b.score - a.score || a.originalIdx - b.originalIdx);

  const requestedFormat = String(params.assessmentType || 'mcq').toLowerCase();
  const mixedCycle: LocalQuestionType[] = ['mcq', 'true_false', 'fill_in_blank', 'short_answer'];

  const generated: LocalGeneratedQuestion[] = [];
  const usedStems = new Set<string>();

  for (let i = 0; i < rankedSentences.length && generated.length < targetCount; i += 1) {
    const sentence = rankedSentences[i].s;
    const fact = extractFactFromSentence(sentence, pool);

    let qType: LocalQuestionType;
    if (requestedFormat === 'mixed') {
      qType = mixedCycle[generated.length % mixedCycle.length];
    } else if (
      ['mcq', 'true_false', 'fill_in_blank', 'short_answer', 'reading_comprehension', 'vocabulary', 'grammar', 'long_answer'].includes(
        requestedFormat
      )
    ) {
      qType = requestedFormat as LocalQuestionType;
    } else {
      qType = 'short_answer';
    }

    const qId = `lqg_${Date.now()}_${generated.length + 1}`;

    if (qType === 'true_false') {
      const makeFalse = generated.length % 2 === 1;
      const mutated = makeFalse ? buildFalseStatement(sentence, pool) : { statement: sentence, changed: false };
      const isTrueStatement = !mutated.changed;
      const tfStem = `True or False: ${mutated.statement}`;
      if (usedStems.has(tfStem.toLowerCase())) continue;
      usedStems.add(tfStem.toLowerCase());
      generated.push({
        id: qId,
        type: 'true_false',
        questionText: tfStem,
        options: ['True', 'False'],
        correctAnswer: isTrueStatement ? 'True' : 'False',
        marks,
        difficulty,
        explanation: `Source sentence: "${sentence}"`,
        sourceSentence: sentence,
        requiresManualAnswer: false,
        answerSource: 'extracted'
      });
      continue;
    }

    if (qType === 'fill_in_blank') {
      if (fact.confidence === 'high' && fact.blankTarget && sentence.includes(fact.blankTarget)) {
        const blankStem = `Fill in the blank: ${sentence.replace(fact.blankTarget, '_____')}`;
        if (usedStems.has(blankStem.toLowerCase())) continue;
        usedStems.add(blankStem.toLowerCase());
        generated.push({
          id: qId,
          type: 'fill_in_blank',
          questionText: blankStem,
          options: [],
          correctAnswer: fact.blankTarget,
          marks,
          difficulty,
          explanation: `Source sentence: "${sentence}"`,
          sourceSentence: sentence,
          requiresManualAnswer: false,
          answerSource: 'extracted'
        });
      } else {
        const manualStem = `Fill in the blank / complete from text: "${sentence.slice(0, 90)} _____."`;
        if (usedStems.has(manualStem.toLowerCase())) continue;
        usedStems.add(manualStem.toLowerCase());
        generated.push({
          id: qId,
          type: 'fill_in_blank',
          questionText: manualStem,
          options: [],
          correctAnswer: '',
          marks,
          difficulty,
          explanation: `Source sentence: "${sentence}" — [Teacher/Parent input required]`,
          sourceSentence: sentence,
          requiresManualAnswer: true,
          answerSource: 'manual_required'
        });
      }
      continue;
    }

    if (qType === 'short_answer' || qType === 'long_answer') {
      const stem = fact.shortPrompt;
      if (usedStems.has(stem.toLowerCase())) continue;
      usedStems.add(stem.toLowerCase());
      const hasExtracted = fact.confidence === 'high' && Boolean(fact.answer);
      generated.push({
        id: qId,
        type: qType,
        questionText: stem,
        options: [],
        correctAnswer: hasExtracted ? fact.answer : '',
        marks,
        difficulty,
        explanation: hasExtracted
          ? `Reference answer supported by: "${sentence}"`
          : `Source sentence: "${sentence}" — [Teacher/Parent input required]`,
        sourceSentence: sentence,
        requiresManualAnswer: !hasExtracted,
        answerSource: hasExtracted ? 'extracted' : 'manual_required',
        rubric: hasExtracted
          ? `Expected key point from text: ${fact.answer}`
          : 'Teacher/Parent input required: verify against the supplied paragraph.'
      });
      continue;
    }

    // MCQ / Reading Comprehension / Vocabulary / Grammar
    if (fact.confidence === 'high' && fact.answer) {
      const opts = buildMcqOptions(fact.answer, fact.distractorCandidates);
      if (opts.length >= 2) {
        if (usedStems.has(fact.stem.toLowerCase())) continue;
        usedStems.add(fact.stem.toLowerCase());
        generated.push({
          id: qId,
          type: qType,
          questionText: fact.stem,
          options: opts,
          correctAnswer: fact.answer,
          marks,
          difficulty,
          explanation: `Supported by source text: "${sentence}"`,
          sourceSentence: sentence,
          requiresManualAnswer: false,
          answerSource: 'extracted'
        });
        continue;
      }
    }

    // Fallback when discrete MCQ answer/distractors cannot be confidently verified -> require manual input
    const fallbackStem = fact.shortPrompt;
    if (usedStems.has(fallbackStem.toLowerCase())) continue;
    usedStems.add(fallbackStem.toLowerCase());
    generated.push({
      id: qId,
      type: 'short_answer',
      questionText: fallbackStem,
      options: [],
      correctAnswer: '',
      marks,
      difficulty,
      explanation: `Source sentence: "${sentence}" — [Teacher/Parent input required]`,
      sourceSentence: sentence,
      requiresManualAnswer: true,
      answerSource: 'manual_required',
      rubric: 'Teacher/Parent input required: enter the expected answer before publishing.'
    });
  }

  // If the user explicitly wanted more questions than high-density sentences provided (up to sentence count),
  // avoid returning 0 questions if sentences exist
  if (generated.length === 0) {
    return {
      ok: false,
      errorCode: 'insufficient',
      errorMessage:
        'The supplied text does not contain enough meaningful information to generate suitable questions. Please provide additional content.',
      questions: [],
      manualRequiredCount: 0
    };
  }

  const manualRequiredCount = generated.filter((q) => q.requiresManualAnswer).length;
  return {
    ok: true,
    questions: generated,
    manualRequiredCount
  };
}
