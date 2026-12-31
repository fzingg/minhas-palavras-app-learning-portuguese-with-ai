import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useVocabulary } from '../../contexts/VocabularyContext';
import { generateWritingExercise } from '../../services/gemini';
import SentenceCard from '../../components/write/SentenceCard';
import { loadWriting, saveWriting, SavedWriting } from '../../utils/writeStorage';
import {
  clearAnswers,
  countAnswered,
  nextUnanswered,
  submitAnswer,
} from '../../utils/writingExercise';

const MIN_WORDS = 10;

export default function WriteScreen() {
  const { state } = useVocabulary();
  const [saved, setSaved] = useState<SavedWriting | null>(null);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [draft, setDraft] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const cardY = useRef<number[]>([]);

  useEffect(() => {
    loadWriting().then(result => result && setSaved(result));
  }, []);

  // Bring the sentence being translated into view above the keyboard.
  useEffect(() => {
    if (activeIndex === null) return;
    const timer = setTimeout(() => {
      const y = cardY.current[activeIndex];
      if (y !== undefined) scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [activeIndex]);

  const update = (next: SavedWriting) => {
    setSaved(next);
    saveWriting(next);
  };

  const openSentence = (index: number) => {
    setActiveIndex(index);
    setDraft('');
  };

  const handleSubmit = () => {
    if (!saved || activeIndex === null) return;
    const answers = submitAnswer(saved.answers, activeIndex, draft);
    update({ ...saved, answers });
    setDraft('');
    setActiveIndex(nextUnanswered(answers, activeIndex));
  };

  const resetAnswers = () => {
    if (!saved) return;
    update({ ...saved, answers: clearAnswers(saved.exercise.sentences.length) });
    openSentence(0);
  };

  const generate = async () => {
    setIsGenerating(true);
    setError(null);
    try {
      const exercise = await generateWritingExercise(
        state.words.map(w => ({ portuguese: w.portuguese, french: w.french }))
      );
      update({ exercise, answers: clearAnswers(exercise.sentences.length) });
      setActiveIndex(null);
      setDraft('');
      cardY.current = [];
    } catch (err: any) {
      setError(err.message || 'Échec de la génération du texte');
    } finally {
      setIsGenerating(false);
    }
  };

  const confirmReset = () =>
    Alert.alert('Recommencer', 'Effacer toutes vos traductions et les corrections ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Effacer', style: 'destructive', onPress: resetAnswers },
    ]);

  const confirmGenerate = () => {
    if (!saved || countAnswered(saved.answers) === 0) {
      generate();
      return;
    }
    Alert.alert('Nouveau texte', 'Vos traductions en cours seront perdues. Continuer ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Continuer', onPress: generate },
    ]);
  };

  if (state.isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#86af50" />
      </View>
    );
  }

  if (state.words.length < MIN_WORDS) {
    return (
      <View style={styles.center}>
        <Ionicons name="create-outline" size={64} color="#ccc" />
        <Text style={styles.title}>Pas assez de mots</Text>
        <Text style={styles.subtitle}>
          Ajoutez au moins {MIN_WORDS} mots à votre vocabulaire pour générer un texte.
        </Text>
      </View>
    );
  }

  const errorBox = error && (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle" size={20} color="#E74C3C" />
      <Text style={styles.errorText}>{error}</Text>
    </View>
  );

  const generateLabel = (text: string) =>
    isGenerating ? (
      <ActivityIndicator size="small" color="#fff" />
    ) : (
      <>
        <Ionicons name="sparkles" size={18} color="#fff" />
        <Text style={styles.primaryText}>{text}</Text>
      </>
    );

  if (!saved) {
    return (
      <View style={styles.center}>
        <Ionicons name="create" size={64} color="#1e3d60" />
        <Text style={styles.title}>Pratique d'écriture</Text>
        <Text style={styles.subtitle}>
          Traduisez en portugais, phrase par phrase, un texte français généré à partir de votre
          vocabulaire.
        </Text>
        {errorBox}
        <TouchableOpacity
          style={[styles.primaryButton, styles.startButton, isGenerating && styles.disabled]}
          onPress={generate}
          disabled={isGenerating}
        >
          {generateLabel('Générer un texte')}
        </TouchableOpacity>
      </View>
    );
  }

  const { sentences } = saved.exercise;
  const done = countAnswered(saved.answers);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.progress}>
          {done} / {sentences.length} phrases traduites
        </Text>
        {sentences.map((pair, i) => (
          <View key={i} onLayout={e => (cardY.current[i] = e.nativeEvent.layout.y)}>
            <SentenceCard
              index={i}
              pair={pair}
              answer={saved.answers[i]}
              isActive={activeIndex === i}
              draft={draft}
              onPress={() => openSentence(i)}
              onChangeDraft={setDraft}
              onSubmit={handleSubmit}
            />
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        {errorBox}
        <View style={styles.footerRow}>
          <TouchableOpacity
            style={[styles.secondaryButton, done === 0 && styles.disabled]}
            onPress={confirmReset}
            disabled={done === 0}
          >
            <Ionicons name="refresh" size={18} color="#1e3d60" />
            <Text style={styles.secondaryText}>Recommencer</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.primaryButton, styles.footerButton, isGenerating && styles.disabled]}
            onPress={confirmGenerate}
            disabled={isGenerating}
          >
            {generateLabel('Nouveau texte')}
          </TouchableOpacity>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F5F6FA' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#F5F6FA',
  },
  title: { fontSize: 24, fontWeight: '700', color: '#1e3d60', marginTop: 20, marginBottom: 12 },
  subtitle: { fontSize: 16, color: '#666', textAlign: 'center', lineHeight: 24 },
  list: { padding: 16, paddingBottom: 24 },
  progress: { fontSize: 14, fontWeight: '600', color: '#e57d3b', marginBottom: 12 },
  footer: {
    padding: 16,
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: '#eee',
  },
  footerRow: { flexDirection: 'row', gap: 12 },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#86af50',
    borderRadius: 10,
    paddingVertical: 14,
  },
  startButton: { marginTop: 28, paddingHorizontal: 28 },
  footerButton: { flex: 1 },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  secondaryButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 10,
    paddingVertical: 14,
    borderWidth: 2,
    borderColor: '#1e3d60',
  },
  secondaryText: { color: '#1e3d60', fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDEDEC',
    borderRadius: 8,
    padding: 12,
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: { flex: 1, color: '#E74C3C', fontSize: 14 },
});
