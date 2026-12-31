import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseWritingExercise,
  submitAnswer,
  clearAnswers,
  nextUnanswered,
  countAnswered,
} from './writingExercise.ts';

const words = [{ portuguese: 'a gorjeta', french: 'le pourboire' }];

const valid = JSON.stringify({
  sentences: [
    { fr: 'Je laisse un pourboire.', pt: 'Deixo uma gorjeta.' },
    { fr: 'Le café est chaud.', pt: 'O café está quente.' },
    { fr: 'Elle est pressée.', pt: 'Ela está com pressa.' },
  ],
});

test('parses valid JSON into sentence pairs and keeps used words', () => {
  const ex = parseWritingExercise(valid, words);
  assert.equal(ex.sentences.length, 3);
  assert.deepEqual(ex.sentences[0], { fr: 'Je laisse un pourboire.', pt: 'Deixo uma gorjeta.' });
  assert.deepEqual(ex.usedWords, words);
});

test('accepts JSON wrapped in a markdown code fence', () => {
  const ex = parseWritingExercise('```json\n' + valid + '\n```', words);
  assert.equal(ex.sentences.length, 3);
});

test('trims text and strips markdown emphasis', () => {
  const raw = JSON.stringify({
    sentences: [
      { fr: '  **Bonjour** !  ', pt: ' *Bom dia*! ' },
      { fr: 'a', pt: 'b' },
      { fr: 'c', pt: 'd' },
    ],
  });
  const ex = parseWritingExercise(raw, words);
  assert.deepEqual(ex.sentences[0], { fr: 'Bonjour !', pt: 'Bom dia!' });
});

test('rejects invalid JSON with a readable error', () => {
  assert.throws(() => parseWritingExercise('not json', words), /Réponse de l'IA illisible/);
});

test('rejects a sentence missing its French or Portuguese side', () => {
  const raw = JSON.stringify({
    sentences: [{ fr: 'a', pt: 'b' }, { fr: 'c' }, { fr: 'e', pt: 'f' }],
  });
  assert.throws(() => parseWritingExercise(raw, words), /Réponse de l'IA incomplète/);
});

test('rejects too few sentences', () => {
  const raw = JSON.stringify({ sentences: [{ fr: 'a', pt: 'b' }] });
  assert.throws(() => parseWritingExercise(raw, words), /Réponse de l'IA incomplète/);
});

test('submitAnswer returns a new array and does not mutate the input', () => {
  const answers = [null, null, null];
  const next = submitAnswer(answers, 1, '  Deixo  ');
  assert.deepEqual(next, [null, 'Deixo', null]);
  assert.deepEqual(answers, [null, null, null]);
});

test('submitAnswer ignores an empty answer and an out-of-range index', () => {
  const answers = [null, null];
  assert.equal(submitAnswer(answers, 0, '   '), answers);
  assert.equal(submitAnswer(answers, 5, 'x'), answers);
});

test('clearAnswers resets every sentence', () => {
  assert.deepEqual(clearAnswers(3), [null, null, null]);
});

test('nextUnanswered finds the next open sentence after the given one, wrapping around', () => {
  assert.equal(nextUnanswered(['a', null, 'b', null], 1), 3);
  assert.equal(nextUnanswered([null, 'a', 'b'], 1), 0);
  assert.equal(nextUnanswered(['a', 'b'], 0), null);
});

test('countAnswered counts submitted sentences', () => {
  assert.equal(countAnswered(['a', null, 'b']), 2);
});
