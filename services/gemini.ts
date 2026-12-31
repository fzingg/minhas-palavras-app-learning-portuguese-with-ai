// Gemini AI service for generating example sentences
// API key is loaded from environment variable EXPO_PUBLIC_GEMINI_API_KEY
// The model name is read at runtime from Firestore (config/gemini.model) so it
// can be swapped when Google retires a model — no app rebuild/reinstall needed.

import { getGeminiModel } from './firebase';
import {
  parseWritingExercise,
  VocabWord,
  WritingExercise,
} from '../utils/writingExercise';

const GEMINI_API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY || '';
const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-flash-latest';

// Cache the resolved model for the app session (one Firestore read per launch).
let cachedModel: string | null = null;

async function resolveModel(): Promise<string> {
  if (cachedModel) {
    return cachedModel;
  }
  const remoteModel = await getGeminiModel();
  cachedModel = remoteModel ?? DEFAULT_MODEL;
  return cachedModel;
}

function buildGeminiUrl(model: string): string {
  return `${GEMINI_API_BASE}/${model}:generateContent?key=${GEMINI_API_KEY}`;
}

interface GeminiResponse {
  candidates: {
    content: {
      parts: { text: string }[];
    };
    // "STOP" = complete. "MAX_TOKENS" = output hit the budget mid-generation and
    // is truncated — the text is partial, not a valid result, so we treat it as
    // a failure rather than silently showing a cut-off sentence/story.
    finishReason?: string;
  }[];
}

export async function generateExampleSentences(
  portugueseWord: string,
  frenchTranslation: string,
  count: number = 4
): Promise<string[]> {
  if (!GEMINI_API_KEY) {
    throw new Error('Please configure EXPO_PUBLIC_GEMINI_API_KEY in your .env file');
  }

  const prompt = `Generate ${count} different example sentences in Portuguese using the word or expression "${portugueseWord}" (which means "${frenchTranslation}" in French).

Requirements:
- Each sentence should be simple and useful for a language learner
- Use everyday vocabulary
- Make each sentence unique and different from the others
- Return ONLY the Portuguese sentences, one per line, numbered 1-${count}
- Do not include translations or explanations
- Format:
1. [sentence]
2. [sentence]
...`;

  try {
    const model = await resolveModel();
    const response = await fetch(buildGeminiUrl(model), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.7,
          // maxOutputTokens covers BOTH reasoning ("thinking") tokens and the
          // actual sentences. Gemini 3 can't disable thinking (thinkingBudget:0
          // -> 400 INVALID_ARGUMENT), so we cap it with thinkingLevel:"low"
          // (~360 thinking tokens observed) and leave headroom for the output.
          maxOutputTokens: 1000,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data: GeminiResponse = await response.json();
    const candidate = data.candidates?.[0];
    const generatedText = candidate?.content?.parts?.[0]?.text?.trim();

    if (candidate?.finishReason === 'MAX_TOKENS') {
      throw new Error('Réponse tronquée (budget de tokens dépassé). Réessayez.');
    }

    if (!generatedText) {
      throw new Error('No response from Gemini');
    }

    // Parse numbered sentences (e.g., "1. sentence" or "1) sentence")
    const sentences = generatedText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0)
      .map(line => line.replace(/^\d+[\.\)]\s*/, '').trim())
      .filter(line => line.length > 0);

    return sentences;
  } catch (error: any) {
    console.error('Gemini error:', error);
    throw new Error(error.message || 'Failed to generate example sentences');
  }
}

const WRITING_SENTENCE_COUNT = 10;
const WRITING_WORD_COUNT = 12;

export async function generateWritingExercise(
  words: VocabWord[]
): Promise<WritingExercise> {
  if (!GEMINI_API_KEY) {
    throw new Error('Please configure EXPO_PUBLIC_GEMINI_API_KEY in your .env file');
  }

  const selectedWords = [...words]
    .sort(() => Math.random() - 0.5)
    .slice(0, WRITING_WORD_COUNT);
  const wordList = selectedWords.map(w => `${w.portuguese} (${w.french})`).join(', ');

  const prompt = `You are creating a translation exercise for a French speaker learning European Portuguese (Portugal), level B1.

Write a short coherent story of exactly ${WRITING_SENTENCE_COUNT} sentences in European Portuguese that naturally uses as many of these vocabulary words as possible:

${wordList}

Then give the French translation of each sentence.

Requirements:
- European Portuguese only, never Brazilian: use "estar a + infinitive" (never the gerund), "tu" between friends, Portugal vocabulary (pequeno-almoço, autocarro, comboio, telemóvel, casa de banho), enclitic pronouns (diz-me, levo-lhe)
- B1 level: everyday situations, sentences of 8 to 18 words, a mix of present and past tenses
- One sentence per item: the French and the Portuguese must say the same thing
- Natural, idiomatic French
- No markdown, no title, no explanations`;

  try {
    const model = await resolveModel();
    const response = await fetch(buildGeminiUrl(model), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.8,
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              sentences: {
                type: 'ARRAY',
                items: {
                  type: 'OBJECT',
                  properties: { pt: { type: 'STRING' }, fr: { type: 'STRING' } },
                  required: ['pt', 'fr'],
                  // Gemini writes the fields in this order: the Portuguese (built
                  // from the vocabulary) comes first and the French translates it.
                  // Without this, keys are emitted alphabetically (fr before pt).
                  propertyOrdering: ['pt', 'fr'],
                },
              },
            },
            required: ['sentences'],
          },
          // ~10 sentence pairs need ~1500 output tokens, plus ~1500 thinking
          // tokens (thinkingLevel:"low"); 5000 leaves margin to finish with STOP.
          maxOutputTokens: 5000,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data: GeminiResponse = await response.json();
    const candidate = data.candidates?.[0];
    const generatedText = candidate?.content?.parts?.[0]?.text;

    if (candidate?.finishReason === 'MAX_TOKENS') {
      throw new Error('Texte tronqué (budget de tokens dépassé). Réessayez.');
    }
    if (!generatedText) {
      throw new Error('No response from Gemini');
    }

    return parseWritingExercise(generatedText, selectedWords);
  } catch (error: any) {
    console.error('Gemini error:', error);
    throw new Error(error.message || 'Failed to generate writing exercise');
  }
}

export interface StoryResult {
  story: string;
  usedWords: { portuguese: string; french: string }[];
}

export async function generateStory(
  words: { portuguese: string; french: string }[]
): Promise<StoryResult> {
  if (!GEMINI_API_KEY) {
    throw new Error('Please configure EXPO_PUBLIC_GEMINI_API_KEY in your .env file');
  }

  // Select a random subset of words (15-25 words) to include in the story
  const shuffled = [...words].sort(() => Math.random() - 0.5);
  const selectedWords = shuffled.slice(0, Math.min(25, Math.max(15, Math.floor(words.length * 0.3))));

  const wordList = selectedWords.map(w => `${w.portuguese} (${w.french})`).join(', ');

  const prompt = `Write a short story in Portuguese (around 4000 characters) that incorporates the following vocabulary words naturally:

${wordList}

Requirements:
- Write ONLY in Portuguese
- The story should be simple enough for a language learner (B1-B2 level)
- Use everyday situations and simple sentence structures
- You can use other common Portuguese words to make the story flow naturally
- Make the story engaging and interesting (could be about daily life, a trip, a meeting, etc.)
- The story should be around 4000 characters long
- Do NOT include any translations or explanations
- Do NOT include a title, just start directly with the story
- Use paragraph breaks to make it readable
- Do NOT use any markdown formatting (no bold, no italics, no asterisks)`;

  try {
    const model = await resolveModel();
    const response = await fetch(buildGeminiUrl(model), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.8,
          // ~4000-character story needs ~2500 output tokens, plus ~1500 thinking
          // tokens (Gemini 3 can't disable thinking; thinkingLevel:"low" caps it).
          // 6000 leaves margin so the story finishes with STOP, not MAX_TOKENS.
          maxOutputTokens: 6000,
          thinkingConfig: { thinkingLevel: 'low' },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error: ${response.status} - ${errorText}`);
    }

    const data: GeminiResponse = await response.json();
    const candidate = data.candidates?.[0];
    const generatedText = candidate?.content?.parts?.[0]?.text?.trim();

    if (candidate?.finishReason === 'MAX_TOKENS') {
      throw new Error('Histoire tronquée (budget de tokens dépassé). Réessayez.');
    }

    if (!generatedText) {
      throw new Error('No response from Gemini');
    }

    // Remove any markdown formatting (asterisks, underscores for bold/italic)
    const cleanedText = generatedText
      .replace(/\*\*/g, '') // Remove bold markers
      .replace(/\*/g, '')   // Remove italic markers
      .replace(/__/g, '')   // Remove underscore bold
      .replace(/_/g, ' ');  // Replace underscore italic with space

    return {
      story: cleanedText,
      usedWords: selectedWords,
    };
  } catch (error: any) {
    console.error('Gemini error:', error);
    throw new Error(error.message || 'Failed to generate story');
  }
}
