import React from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SentencePair } from '../../utils/writingExercise';

interface Props {
  index: number;
  pair: SentencePair;
  answer: string | null;
  isActive: boolean;
  draft: string;
  onPress: () => void;
  onChangeDraft: (text: string) => void;
  onSubmit: () => void;
}

export default function SentenceCard({
  index,
  pair,
  answer,
  isActive,
  draft,
  onPress,
  onChangeDraft,
  onSubmit,
}: Props) {
  const isDone = answer !== null;
  const canSubmit = draft.trim().length > 0;

  return (
    <TouchableOpacity
      style={[styles.card, isActive && styles.cardActive, isDone && styles.cardDone]}
      onPress={onPress}
      disabled={isDone || isActive}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <Text style={styles.number}>{index + 1}</Text>
        <Text style={styles.french}>{pair.fr}</Text>
      </View>

      {isDone && (
        <View style={styles.results}>
          <Text style={styles.label}>Votre version</Text>
          <Text style={styles.userText}>{answer}</Text>
          <Text style={[styles.label, styles.labelCorrect]}>Correction</Text>
          <Text style={styles.correctText}>{pair.pt}</Text>
        </View>
      )}

      {!isDone && isActive && (
        <View style={styles.inputArea}>
          <TextInput
            style={styles.input}
            value={draft}
            onChangeText={onChangeDraft}
            placeholder="Votre traduction en portugais…"
            placeholderTextColor="#999"
            multiline
            autoFocus
            autoCorrect={false}
            spellCheck={false}
            autoCapitalize="sentences"
          />
          <TouchableOpacity
            style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
            onPress={onSubmit}
            disabled={!canSubmit}
          >
            <Ionicons name="checkmark" size={18} color="#fff" />
            <Text style={styles.submitText}>Valider</Text>
          </TouchableOpacity>
        </View>
      )}

      {!isDone && !isActive && <Text style={styles.hint}>Appuyez pour traduire</Text>}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardActive: { borderColor: '#86af50' },
  cardDone: { backgroundColor: '#FAFBF7' },
  header: { flexDirection: 'row', alignItems: 'flex-start' },
  number: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#1e3d60',
    color: '#fff',
    textAlign: 'center',
    lineHeight: 26,
    fontSize: 13,
    fontWeight: '700',
    marginRight: 10,
  },
  french: { flex: 1, fontSize: 17, lineHeight: 25, color: '#1e3d60' },
  hint: { marginTop: 8, marginLeft: 36, fontSize: 13, color: '#999' },
  inputArea: { marginTop: 12 },
  input: {
    minHeight: 70,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#222',
    textAlignVertical: 'top',
    backgroundColor: '#fff',
  },
  submitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-end',
    marginTop: 10,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
    backgroundColor: '#86af50',
  },
  submitButtonDisabled: { opacity: 0.5 },
  submitText: { color: '#fff', fontWeight: '600', fontSize: 15, marginLeft: 6 },
  results: { marginTop: 12, marginLeft: 36 },
  label: { fontSize: 12, fontWeight: '600', color: '#888', textTransform: 'uppercase' },
  labelCorrect: { marginTop: 10, color: '#86af50' },
  userText: { fontSize: 16, lineHeight: 23, color: '#444', marginTop: 2 },
  correctText: { fontSize: 16, lineHeight: 23, color: '#1e3d60', fontWeight: '600', marginTop: 2 },
});
