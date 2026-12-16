import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../src/PtText';
import { ZONE_CARD } from '../src/physicalTests/texts';
import { fetchJsonAuth } from './homeApi';
import { HomeBorder, HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';

// Atalho "Suas zonas de treino" (14/12/2026, pedido de Elton): o icone e' a propria escala das seis zonas.
export function ZonesShortcut({ accessToken, onPress }: { accessToken: string; onPress: () => void }) {
  // 16/12/2026 (pedido de Elton): sem avaliacao registrada o cartao nao pode prometer ritmos. Enquanto carrega, ou se a consulta falhar, fica o texto geral.
  const [noTest, setNoTest] = useState(false);
  useEffect(() => {
    let alive = true;
    void fetchJsonAuth<{ reference: unknown }>('/physiology/profile?zonas=6', accessToken).then((p) => { if (alive && p) setNoTest(!p.reference); });
    return () => { alive = false; };
  }, [accessToken]);
  const title = noTest ? 'Descubra suas zonas de treino' : 'Suas zonas de treino atuais';
  const subtitle = noTest ? 'Faça o teste de 3 km ou informe o resultado de outro teste' : 'Os ritmos de cada zona, da muito leve à severa';
  return (
    <Pressable onPress={onPress} style={[styles.card, HomeBorder.card]} accessibilityRole="button" accessibilityLabel={title}>
      <View style={styles.icon}>
        {Object.entries(ZONE_CARD).map(([id, zone], i) => <View key={id} style={{ width: 5, height: 10 + i * 5, borderRadius: 2, backgroundColor: zone.color }} />)}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={HomeColors.textTertiary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: HomeSpace.component, backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardLarge, padding: HomeSpace.component },
  icon: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 36 },
  title: { ...HomeTypography.bodyMedium, color: HomeColors.textPrimary },
  subtitle: { ...HomeTypography.tertiary, color: HomeColors.textSecondary },
});
