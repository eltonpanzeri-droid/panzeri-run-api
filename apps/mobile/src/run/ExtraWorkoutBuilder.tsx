import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '../PtText';
import { EXTRA_WORKOUT_DEFAULT_TITLE, EXTRA_WORKOUT_NOTICE, ExtraBlockDraft, blocksToStructure, newContinuousBlock, newIntervalBlock } from './extraWorkout';
import type { RunSessionInput } from './RunScreen';

// "Estruturar treino extra" (01/12/2026, pedido de Elton): a aluna monta o proprio treino (aquecimento, blocos, intervalos, desaquecimento) e depois o executa com o Iniciar treino guiado.
// Sem limite nem bloqueio; so' o aviso de que o treino nao foi gerado pela IA. A conversao e a validacao estao em extraWorkout.ts (pura e testada). Depende do aparelho: validar no iPhone.

export function ExtraWorkoutBuilder({ onStart, onClose }: { onStart: (session: NonNullable<RunSessionInput>) => void; onClose: () => void }) {
  const [title, setTitle] = useState(EXTRA_WORKOUT_DEFAULT_TITLE);
  const [blocks, setBlocks] = useState<ExtraBlockDraft[]>([newContinuousBlock('Aquecimento')]);
  const [error, setError] = useState<string | null>(null);

  const patch = (id: string, change: Partial<ExtraBlockDraft>) => setBlocks((current) => current.map((block) => (block.id === id ? ({ ...block, ...change } as ExtraBlockDraft) : block)));
  const remove = (id: string) => setBlocks((current) => current.filter((block) => block.id !== id));
  const start = () => {
    const { structure, error: problem } = blocksToStructure(blocks);
    if (!structure) { setError(problem); return; }
    setError(null);
    onStart({ id: 'extra-custom', title: title.trim() || EXTRA_WORKOUT_DEFAULT_TITLE, structure, custom: true });
  };

  return (
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <Text style={styles.h1}>Estruturar treino extra</Text>
      <Text style={styles.hint}>Monte o seu treino em blocos e execute com o Iniciar treino: o Panzeri Run guia cada etapa por voz e vibração.</Text>
      <Text style={styles.label}>Nome do treino</Text>
      <TextInput style={styles.input} value={title} onChangeText={setTitle} maxLength={60} />

      {blocks.map((block, index) => (
        <View key={block.id} style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.h2}>Bloco {index + 1} · {block.type === 'continuo' ? 'Contínuo' : 'Intervalado'}</Text>
            <Pressable onPress={() => remove(block.id)} accessibilityRole="button" accessibilityLabel={`Remover o bloco ${index + 1}`}><Text style={styles.remove}>Remover</Text></Pressable>
          </View>
          {block.type === 'continuo' ? (
            <>
              <Field label="Nome (ex.: Aquecimento, Principal, Desaquecimento)" value={block.label} onChange={(label) => patch(block.id, { label })} />
              <Field label="Distância (km)" value={block.km} onChange={(km) => patch(block.id, { km })} numeric placeholder="ex.: 2" />
              <PaceFields label="Faixa de ritmo (opcional)" min={block.paceMin} max={block.paceMax} onChange={(paceMin, paceMax) => patch(block.id, { paceMin, paceMax })} />
            </>
          ) : (
            <>
              <Field label="Repetições" value={block.repeat} onChange={(repeat) => patch(block.id, { repeat })} numeric placeholder="ex.: 5" />
              <Field label="Trecho forte: distância (m)" value={block.workM} onChange={(workM) => patch(block.id, { workM })} numeric placeholder="ex.: 400" />
              <PaceFields label="Trecho forte: faixa de ritmo (opcional)" min={block.workPaceMin} max={block.workPaceMax} onChange={(workPaceMin, workPaceMax) => patch(block.id, { workPaceMin, workPaceMax })} />
              <Field label="Recuperação: distância (m)" value={block.recoveryM} onChange={(recoveryM) => patch(block.id, { recoveryM })} numeric placeholder="ex.: 200" />
              <PaceFields label="Recuperação: faixa de ritmo (opcional)" min={block.recoveryPaceMin} max={block.recoveryPaceMax} onChange={(recoveryPaceMin, recoveryPaceMax) => patch(block.id, { recoveryPaceMin, recoveryPaceMax })} />
            </>
          )}
        </View>
      ))}

      <View style={styles.row}>
        <Pressable style={styles.secondary} onPress={() => setBlocks((current) => [...current, newContinuousBlock(current.length === 0 ? 'Aquecimento' : 'Principal')])} accessibilityRole="button"><Text style={styles.secondaryText}>＋ Bloco contínuo</Text></Pressable>
        <Pressable style={styles.secondary} onPress={() => setBlocks((current) => [...current, newIntervalBlock()])} accessibilityRole="button"><Text style={styles.secondaryText}>＋ Bloco intervalado</Text></Pressable>
      </View>

      <Text style={styles.hint}>{EXTRA_WORKOUT_NOTICE}</Text>
      {error ? <Text style={styles.warn}>{error}</Text> : null}
      <Pressable style={styles.primary} onPress={start} accessibilityRole="button"><Text style={styles.primaryText}>Continuar para iniciar o treino</Text></Pressable>
      <Pressable style={styles.link} onPress={onClose} accessibilityRole="button"><Text style={styles.linkText}>Voltar</Text></Pressable>
    </ScrollView>
  );
}

function Field({ label, value, onChange, numeric, placeholder }: { label: string; value: string; onChange: (value: string) => void; numeric?: boolean; placeholder?: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} value={value} onChangeText={onChange} keyboardType={numeric ? 'decimal-pad' : 'default'} placeholder={placeholder} maxLength={40} />
    </View>
  );
}

function PaceFields({ label, min, max, onChange }: { label: string; min: string; max: string; onChange: (min: string, max: string) => void }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <TextInput style={[styles.input, { flex: 1 }]} value={min} onChangeText={(text) => onChange(text, max)} placeholder="mais rápido, ex.: 5:30" maxLength={5} />
        <Text style={styles.label}> a </Text>
        <TextInput style={[styles.input, { flex: 1 }]} value={max} onChangeText={(text) => onChange(min, text)} placeholder="mais lento, ex.: 6:00" maxLength={5} />
        <Text style={styles.label}> /km</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 16, gap: 12 },
  h1: { fontSize: 22, fontWeight: '800', color: '#0F172A' },
  h2: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  label: { fontSize: 12, color: '#475569', fontWeight: '600' },
  hint: { fontSize: 12, color: '#475569' },
  warn: { fontSize: 13, color: '#B42318', fontWeight: '600' },
  input: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, backgroundColor: '#FFFFFF', color: '#0F172A' },
  card: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 14, gap: 10, backgroundColor: '#FFFFFF' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  remove: { color: '#B42318', fontWeight: '700', fontSize: 13 },
  primary: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B3D5C', borderRadius: 12, paddingVertical: 14 },
  primaryText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
  secondary: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#0B3D5C', borderRadius: 12, paddingVertical: 12 },
  secondaryText: { color: '#0B3D5C', fontWeight: '700', fontSize: 14 },
  link: { alignItems: 'center', paddingVertical: 8 },
  linkText: { color: '#0B3D5C', fontWeight: '700', fontSize: 15 },
});
