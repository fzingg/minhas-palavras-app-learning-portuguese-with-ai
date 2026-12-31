// Pure logic for the "Écrire" exercise: parsing the AI response and
// managing the user's answers. No React Native imports, so it runs under
// `node --test`.

export interface SentencePair {
  fr: string;
  pt: string;
}

export interface VocabWord {
  portuguese: string;
  french: string;
}

export interface WritingExercise {
  sentences: SentencePair[];
  usedWords: VocabWord[];
}

// One entry per sentence: the user's submitted Portuguese, or null if not done yet.
export type Answers = ReadonlyArray<string | null>;

const MIN_SENTENCES = 3;

function cleanText(text: string): string {
  return text.replace(/\*\*|\*|__/g, '').replace(/\s+/g, ' ').trim();
}

function stripCodeFence(raw: string): string {
  return raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
}

function toSentencePair(item: unknown): SentencePair | null {
  if (typeof item !== 'object' || item === null) return null;
  const { fr, pt } = item as Record<string, unknown>;
  if (typeof fr !== 'string' || typeof pt !== 'string') return null;
  const pair = { fr: cleanText(fr), pt: cleanText(pt) };
  return pair.fr && pair.pt ? pair : null;
}

export function parseWritingExercise(raw: string, usedWords: VocabWord[]): WritingExercise {
  let data: unknown;
  try {
    data = JSON.parse(stripCodeFence(raw));
  } catch {
    throw new Error("Réponse de l'IA illisible. Réessayez.");
  }

  const items = (data as { sentences?: unknown })?.sentences;
  const sentences = Array.isArray(items) ? items.map(toSentencePair) : [];

  if (sentences.length < MIN_SENTENCES || sentences.some(s => s === null)) {
    throw new Error("Réponse de l'IA incomplète. Réessayez.");
  }

  return { sentences: sentences as SentencePair[], usedWords };
}

export function submitAnswer(answers: Answers, index: number, text: string): Answers {
  const trimmed = text.trim();
  if (!trimmed || index < 0 || index >= answers.length) return answers;
  return answers.map((a, i) => (i === index ? trimmed : a));
}

export function clearAnswers(count: number): Answers {
  return Array.from({ length: count }, () => null);
}

// Next sentence without an answer after `from`, wrapping around; null when all are done.
export function nextUnanswered(answers: Answers, from: number): number | null {
  const n = answers.length;
  for (let step = 1; step <= n; step++) {
    const i = (from + step) % n;
    if (answers[i] === null) return i;
  }
  return null;
}

export function countAnswered(answers: Answers): number {
  return answers.filter(a => a !== null).length;
}
