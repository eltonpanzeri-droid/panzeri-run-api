import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../PtText';
import { ALERT_MODE_HINT, ALERT_MODE_OPTIONS, alertFlagsOf, alertModeOf, type AlertFlags } from './alertMode';
import { loadRunSettings, saveRunSettings, type RunSettings } from './tracking';

// Escolha dos avisos do treino (28/12/2026). Completa na tela Iniciar treino e no menu; compacta (so os nomes) durante a gravacao.
export function RunAlertsPicker({ value, onChange, compact = false }: { value: AlertFlags; onChange: (flags: AlertFlags) => void; compact?: boolean }) {
  const current = alertModeOf(value);
  if (compact) {
    return (
      <View style={styles.compactWrap}>
        <Text style={styles.compactTitle}>Avisos</Text>
        <View style={styles.chips}>
          {ALERT_MODE_OPTIONS.map((option) => {
            const on = option.mode === current;
            return (
              <Pressable key={option.mode} style={[styles.chip, on && styles.chipOn]} onPress={() => onChange(alertFlagsOf(option.mode))} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={option.title}>
                <Text style={[styles.chipText, on && styles.chipTextOn]}>{option.short}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    );
  }
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Avisos durante o treino</Text>
      {ALERT_MODE_OPTIONS.map((option) => {
        const on = option.mode === current;
        return (
          <Pressable key={option.mode} style={[styles.option, on && styles.optionOn]} onPress={() => onChange(alertFlagsOf(option.mode))} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={`${option.title}. ${option.description}`}>
            <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
            <View style={styles.optionText}>
              <Text style={styles.optionTitle}>{option.title}</Text>
              <Text style={styles.optionDescription}>{option.description}</Text>
            </View>
          </Pressable>
        );
      })}
      <Text style={styles.hint}>{ALERT_MODE_HINT}</Text>
    </View>
  );
}

// Tela do menu "Avisos do treino": a aluna ajusta antes de sair para correr. Vale para os proximos treinos gravados.
export function RunAlertsScreen() {
  const [settings, setSettings] = useState<RunSettings | null>(null);
  useEffect(() => { void loadRunSettings().then(setSettings); }, []);
  if (!settings) return <View style={styles.center}><ActivityIndicator /></View>;
  const change = (flags: AlertFlags) => {
    const next = { ...settings, ...flags };
    setSettings(next);
    void saveRunSettings(next);
  };
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Text style={styles.h1}>Avisos do treino</Text>
      <Text style={styles.text}>Escolha como o Panzeri Run avisa durante um treino gravado. A escolha fica salva e vale para os próximos treinos.</Text>
      <RunAlertsPicker value={settings} onChange={change} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  page: { padding: 16, gap: 12 },
  h1: { fontSize: 22, fontWeight: '800', color: '#06122B' },
  text: { fontSize: 14, color: '#334155' },
  wrap: { gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: '#06122B' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 14, backgroundColor: '#FFFFFF' },
  optionOn: { borderWidth: 2, borderColor: '#06122B', backgroundColor: '#F1F5F9', padding: 13 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#94A3B8', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: '#06122B' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#06122B' },
  optionText: { flex: 1, gap: 2 },
  optionTitle: { fontSize: 15, fontWeight: '800', color: '#06122B' },
  optionDescription: { fontSize: 13, color: '#475569' },
  hint: { fontSize: 12, color: '#475569' },
  compactWrap: { gap: 6 },
  compactTitle: { fontSize: 14, color: '#334155' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#06122B', borderRadius: 16, paddingVertical: 6, paddingHorizontal: 12 },
  chipOn: { backgroundColor: '#06122B' },
  chipText: { color: '#06122B', fontWeight: '700', fontSize: 12 },
  chipTextOn: { color: '#FFFFFF' },
});
