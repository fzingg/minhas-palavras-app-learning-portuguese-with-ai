// Platform-specific Firebase exports
// Metro bundler will automatically resolve:
// - firebase.native.ts for iOS/Android
// - firebase.web.ts for web
//
// This file exists for TypeScript type checking and as a fallback

import { Platform } from 'react-native';
import { Word } from '../types';

// Re-export types for consumers
export type FirebaseService = {
  subscribeToWords: (
    onUpdate: (words: Word[]) => void,
    onError: (error: Error) => void
  ) => () => void;
  getAllWords: () => Promise<Word[]>;
  addWord: (word: Omit<Word, 'id'>) => Promise<string>;
  updateWord: (id: string, updates: Partial<Omit<Word, 'id' | 'createdAt'>>) => Promise<void>;
  deleteWord: (id: string) => Promise<void>;
  importWords: (words: Word[]) => Promise<void>;
  seedWords: (words: Omit<Word, 'id'>[]) => Promise<number>;
  getGeminiModel: () => Promise<string | null>;
};

// Dynamic import based on platform
let firebaseModule: FirebaseService;

if (Platform.OS === 'web') {
  firebaseModule = require('./firebase.web');
} else {
  firebaseModule = require('./firebase.native');
}

export const subscribeToWords = firebaseModule.subscribeToWords;
export const getAllWords = firebaseModule.getAllWords;
export const addWord = firebaseModule.addWord;
export const updateWord = firebaseModule.updateWord;
export const deleteWord = firebaseModule.deleteWord;
export const importWords = firebaseModule.importWords;
export const seedWords = firebaseModule.seedWords;
export const getGeminiModel = firebaseModule.getGeminiModel;
