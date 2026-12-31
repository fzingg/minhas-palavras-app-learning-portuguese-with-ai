import { Platform } from 'react-native';
import { Answers, WritingExercise } from './writingExercise';

// Persists the current "Écrire" exercise and the user's answers on the device,
// so progress survives closing the app. Mobile only (the app is not used on web).

export interface SavedWriting {
  exercise: WritingExercise;
  answers: Answers;
}

const FILE_NAME = 'lastWriting.json';

let FileSystem: { Paths: any; File: any } | null = null;
if (Platform.OS !== 'web') {
  FileSystem = require('expo-file-system');
}

function getFile() {
  return FileSystem ? new FileSystem.File(FileSystem.Paths.document, FILE_NAME) : null;
}

function isSavedWriting(data: any): data is SavedWriting {
  return (
    Array.isArray(data?.exercise?.sentences) &&
    Array.isArray(data?.answers) &&
    data.answers.length === data.exercise.sentences.length
  );
}

export async function loadWriting(): Promise<SavedWriting | null> {
  try {
    const file = getFile();
    if (!file || !file.exists) return null;
    const data = JSON.parse(await file.text());
    return isSavedWriting(data) ? data : null;
  } catch (error) {
    console.error('Failed to load writing exercise:', error);
    return null;
  }
}

export function saveWriting(saved: SavedWriting): void {
  try {
    getFile()?.write(JSON.stringify(saved));
  } catch (error) {
    console.error('Failed to save writing exercise:', error);
  }
}
