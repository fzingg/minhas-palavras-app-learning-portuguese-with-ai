import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { Word } from '../types';

// Firebase web configuration
const firebaseConfig = {
  apiKey: "AIzaSyByImHlC2TzKB-WpEEdR48mmqzsJyOAby8",
  authDomain: "vocabptfr.firebaseapp.com",
  projectId: "vocabptfr",
  storageBucket: "vocabptfr.firebasestorage.app",
  messagingSenderId: "836654491864",
  appId: "1:836654491864:web:d0861fce89474340fd4fad"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const COLLECTION_NAME = 'vocabularies';
const CONFIG_COLLECTION = 'config';
const wordsCollection = collection(db, COLLECTION_NAME);

// Read the runtime-configurable Gemini model name from config/gemini.
// Returns null when the doc/field is missing or the read fails, so the
// caller can fall back to a hardcoded default (no rebuild needed to swap models).
export async function getGeminiModel(): Promise<string | null> {
  try {
    const snapshot = await getDoc(doc(db, CONFIG_COLLECTION, 'gemini'));
    const model = snapshot.exists() ? snapshot.data()?.model : null;
    return typeof model === 'string' && model.trim().length > 0 ? model.trim() : null;
  } catch (error) {
    console.error('Failed to read Gemini config:', error);
    return null;
  }
}

// Subscribe to real-time updates
export function subscribeToWords(
  onUpdate: (words: Word[]) => void,
  onError: (error: Error) => void
): () => void {
  const q = query(wordsCollection, orderBy('createdAt', 'desc'));

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const words: Word[] = snapshot.docs.map((doc) => ({
        id: doc.id,
        portuguese: doc.data().portuguese,
        french: doc.data().french,
        examples: doc.data().examples || [],
        createdAt: doc.data().createdAt?.toMillis() || Date.now(),
        updatedAt: doc.data().updatedAt?.toMillis() || Date.now(),
      }));
      onUpdate(words);
    },
    (error) => {
      console.error('Firestore subscription error:', error);
      onError(error);
    }
  );

  return unsubscribe;
}

// Get all words (one-time fetch)
export async function getAllWords(): Promise<Word[]> {
  const q = query(wordsCollection, orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map((doc) => ({
    id: doc.id,
    portuguese: doc.data().portuguese,
    french: doc.data().french,
    examples: doc.data().examples || [],
    createdAt: doc.data().createdAt?.toMillis() || Date.now(),
    updatedAt: doc.data().updatedAt?.toMillis() || Date.now(),
  }));
}

// Add a new word
export async function addWord(word: Omit<Word, 'id'>): Promise<string> {
  const docRef = await addDoc(wordsCollection, {
    portuguese: word.portuguese,
    french: word.french,
    examples: word.examples,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
}

// Update an existing word
export async function updateWord(
  id: string,
  updates: Partial<Omit<Word, 'id' | 'createdAt'>>
): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await updateDoc(docRef, {
    ...updates,
    updatedAt: serverTimestamp(),
  });
}

// Delete a word
export async function deleteWord(id: string): Promise<void> {
  const docRef = doc(db, COLLECTION_NAME, id);
  await deleteDoc(docRef);
}

// Import words (batch write for efficiency)
export async function importWords(words: Word[]): Promise<void> {
  const batch = writeBatch(db);

  // First, delete all existing words
  const existingSnapshot = await getDocs(wordsCollection);
  existingSnapshot.docs.forEach((docSnap) => {
    batch.delete(docSnap.ref);
  });

  // Then add all new words
  words.forEach((word) => {
    const docRef = doc(db, COLLECTION_NAME, word.id);
    batch.set(docRef, {
      portuguese: word.portuguese,
      french: word.french,
      examples: word.examples,
      createdAt: Timestamp.fromMillis(word.createdAt),
      updatedAt: Timestamp.fromMillis(word.updatedAt),
    });
  });

  await batch.commit();
}

// Seed database with initial data (adds without clearing)
export async function seedWords(words: Omit<Word, 'id'>[]): Promise<number> {
  const batch = writeBatch(db);

  words.forEach((word) => {
    const docRef = doc(wordsCollection);
    batch.set(docRef, {
      portuguese: word.portuguese,
      french: word.french,
      examples: word.examples,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  });

  await batch.commit();
  return words.length;
}
