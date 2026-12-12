import React from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Text } from './PtText';
import { OwnActivityDraft, ScheduleDraft, TrainingSlot, maskTime, newOwnActivity, timeKey } from './scheduleContext';

// Rotina (12/12/2026, Elton): o aluno confunde o que quer RECEBER com o que JA FAZ. Por isso este bloco tem desenho proprio (borda tracejada) e diz que nao prescrevemos.
const ACTIVITIES = ['CrossFit', 'Funcional', 'Musculação', 'Natação', 'Bike', 'Spinning', 'Beach tênis', 'Tênis', 'Futebol', 'Vôlei', 'Lutas', 'Pilates', 'Yoga', 'Dança', 'Outra'];
const DAYS: Array<[number, string]> = [[1, 'Seg'], [2, 'Ter'], [3, 'Qua'], [4, 'Qui'], [5, 'Sex'], [6, 'Sáb'], [0, 'Dom']];
const EFFORTS: Array<[string, string]> = [['leve', 'Leve'], ['moderado', 'Moderado'], ['forte', 'Forte']];

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.chip, on && styles.chipOn]} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}>
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function TrainingTimesForm({ slots, value, onChange }: { slots: TrainingSlot[]; value: ScheduleDraft; onChange: (next: ScheduleDraft) => void }) {
  if (slots.length === 0) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Horário dos treinos que você quer receber (opcional)</Text>
      <Text style={styles.text}>Informe o horário em que você mais costuma fazer cada um. Se varia, deixe em branco.</Text>
      {slots.map((slot) => (
        <View key={timeKey(slot)} style={styles.line}>
          <Text style={styles.lineLabel}>{slot.label}</Text>
          <TextInput style={styles.timeInput} value={value.times[timeKey(slot)] ?? ''} onChangeText={(text) => onChange({ ...value, times: { ...value.times, [timeKey(slot)]: maskTime(text) } })} keyboardType="number-pad" placeholder="07:00" placeholderTextColor="#A8AFB5" maxLength={5} accessibilityLabel={`Horário de ${slot.label}`} />
        </View>
      ))}
    </View>
  );
}

export function OwnActivitiesForm({ value, onChange }: { value: ScheduleDraft; onChange: (next: ScheduleDraft) => void }) {
  const update = (index: number, patch: Partial<OwnActivityDraft>) => onChange({ ...value, own: value.own.map((item, i) => (i === index ? { ...item, ...patch } : item)) });
  return (
    <View style={[styles.box, styles.ownBox]}>
      <Text style={styles.badge}>POR SUA CONTA</Text>
      <Text style={styles.title}>Atividades que você já faz por conta própria</Text>
      <Text style={styles.text}>Não prescrevemos estas atividades. Informe para ajustarmos o seu programa a elas, com o horário em que você mais costuma fazer.</Text>
      {value.own.map((item, index) => (
        <View key={index} style={styles.entry}>
          <View style={styles.row}>{ACTIVITIES.map((name) => <Chip key={name} label={name} on={item.activity === name} onPress={() => update(index, { activity: name })} />)}</View>
          <Text style={styles.label}>Dias</Text>
          <View style={styles.row}>{DAYS.map(([day, label]) => <Chip key={day} label={label} on={item.weekdays.includes(day)} onPress={() => update(index, { weekdays: item.weekdays.includes(day) ? item.weekdays.filter((d) => d !== day) : [...item.weekdays, day] })} />)}</View>
          <View style={styles.line}>
            <Text style={styles.lineLabel}>Horário que mais costuma fazer</Text>
            <TextInput style={styles.timeInput} value={item.time} onChangeText={(text) => update(index, { time: maskTime(text) })} keyboardType="number-pad" placeholder="19:00" placeholderTextColor="#A8AFB5" maxLength={5} accessibilityLabel="Horário da atividade" />
          </View>
          <View style={styles.line}>
            <Text style={styles.lineLabel}>Duração (minutos)</Text>
            <TextInput style={styles.timeInput} value={item.duration} onChangeText={(text) => update(index, { duration: text.replace(/\D/g, '').slice(0, 3) })} keyboardType="number-pad" placeholder="60" placeholderTextColor="#A8AFB5" maxLength={3} accessibilityLabel="Duração em minutos" />
          </View>
          <Text style={styles.label}>Esforço</Text>
          <View style={styles.row}>{EFFORTS.map(([key, label]) => <Chip key={key} label={label} on={item.effort === key} onPress={() => update(index, { effort: key })} />)}</View>
          <Pressable onPress={() => onChange({ ...value, own: value.own.filter((_, i) => i !== index) })} accessibilityRole="button"><Text style={styles.remove}>Remover</Text></Pressable>
        </View>
      ))}
      <Pressable style={styles.add} onPress={() => onChange({ ...value, own: [...value.own, newOwnActivity()] })} accessibilityRole="button">
        <Text style={styles.addText}>+ Adicionar atividade</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: '#D9D9D2', borderRadius: 8, backgroundColor: '#FAFAF8', padding: 12, marginTop: 12, gap: 8 },
  ownBox: { borderStyle: 'dashed', borderWidth: 2, borderColor: '#8A6D3B', backgroundColor: '#FFF8EC' },
  badge: { alignSelf: 'flex-start', backgroundColor: '#8A6D3B', color: '#FFFFFF', fontSize: 11, fontWeight: '800', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4 },
  title: { fontSize: 15, fontWeight: '800', color: '#10212B' },
  text: { fontSize: 13, color: '#3D4A52' },
  label: { fontSize: 12, fontWeight: '700', color: '#3D4A52' },
  entry: { borderTopWidth: 1, borderTopColor: '#E5D5B5', paddingTop: 10, gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderColor: '#B9B9B0', borderRadius: 16, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: '#FFFFFF' },
  chipOn: { backgroundColor: '#10212B', borderColor: '#10212B' },
  chipText: { fontSize: 13, color: '#10212B' },
  chipTextOn: { color: '#FFFFFF', fontWeight: '700' },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  lineLabel: { flex: 1, fontSize: 13, color: '#10212B' },
  timeInput: { width: 90, borderWidth: 1, borderColor: '#B9B9B0', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 8, backgroundColor: '#FFFFFF', fontSize: 15, textAlign: 'center' },
  remove: { color: '#B42318', fontSize: 13, fontWeight: '700' },
  add: { borderWidth: 1, borderColor: '#8A6D3B', borderRadius: 8, paddingVertical: 10, alignItems: 'center' },
  addText: { color: '#8A6D3B', fontWeight: '800' },
});
