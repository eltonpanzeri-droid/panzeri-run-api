import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../src/PtText';
import { ZONE_CARD } from '../src/physicalTests/texts';
import { HomeBorder, HomeColors, HomeRadius, HomeSpace, HomeTypography } from './homeTheme';

// Atalho "Suas zonas de treino" (14/12/2026, pedido de Elton): o icone e' a propria escala das seis zonas.
export function ZonesShortcut({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.card, HomeBorder.card]} accessibilityRole="button" accessibilityLabel="Suas zonas de treino atuais">
      <View style={styles.icon}>
        {Object.entries(ZONE_CARD).map(([id, zone], i) => <View key={id} style={{ width: 5, height: 10 + i * 5, borderRadius: 2, backgroundColor: zone.color }} />)}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>Suas zonas de treino atuais</Text>
        <Text style={styles.subtitle}>Os ritmos de cada zona, da muito leve à severa</Text>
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
