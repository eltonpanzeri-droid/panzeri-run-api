import React, { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../src/PtText';
import { HomeColors, HomeRadius, HomeSpace } from './homeTheme';
import { fetchJsonAuth } from './homeApi';
import type { CurrentWeekDto } from './summaryPanelLogic';
import { PopupContent, PopupMedal, pickPopup } from './openPopupLogic';

// Pop-up de abertura (25/12/2026, pedido de Elton): um pop-up por abertura do Panzeri Run, com tema em ciclo. Ver openPopupLogic.ts. O contador fica so' no aparelho (AsyncStorage): sem tabela nova e
// sem dado novo da aluna. Falha de leitura nunca trava a tela inicial: se algo falhar, o pop-up simplesmente nao aparece.
const COUNTER_KEY = 'panz:openPopup:counter:v1';
let shownThisOpening = false;

export function AppOpenPopup({ accessToken, medalsReady, medals }: { accessToken: string; medalsReady: boolean; medals: PopupMedal[] }) {
  const [content, setContent] = useState<PopupContent | null>(null);
  const medalsRef = useRef(medals);
  medalsRef.current = medals;
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  // So' reage a "medalhas prontas" (e nao ao array, que muda de identidade a cada renderizacao e cancelaria a leitura em andamento).
  useEffect(() => {
    if (!medalsReady || shownThisOpening) return;
    shownThisOpening = true;
    (async () => {
      try {
        const panel = await fetchJsonAuth<{ semanaAtual?: CurrentWeekDto }>('/me/evolution/panel', accessToken);
        const raw = await AsyncStorage.getItem(COUNTER_KEY);
        const picked = pickPopup(Number(raw ?? 0), { week: panel?.semanaAtual ?? null, medals: medalsRef.current });
        if (!picked || !mounted.current) return;
        await AsyncStorage.setItem(COUNTER_KEY, String(picked.nextCounter));
        setContent(picked.content);
      } catch {
        // sem pop-up nesta abertura
      }
    })();
  }, [accessToken, medalsReady]);

  if (!content) return null;
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => setContent(null)}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}><Ionicons name={content.icon} size={26} color={HomeColors.panzeriPrimary} /></View>
          <Text style={styles.title}>{content.title}</Text>
          <Text style={styles.body}>{content.body}</Text>
          <Pressable style={styles.button} onPress={() => setContent(null)} accessibilityRole="button" accessibilityLabel="Fechar">
            <Text style={styles.buttonText}>Entendi</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(6,18,43,0.6)', justifyContent: 'center', padding: HomeSpace.component },
  card: { backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardLarge, padding: 22, gap: 12, alignItems: 'center' },
  iconWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: HomeColors.panzeriAccent, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '800', color: HomeColors.textPrimary, textAlign: 'center' },
  body: { fontSize: 15, lineHeight: 22, color: HomeColors.textSecondary, textAlign: 'center' },
  button: { alignSelf: 'stretch', minHeight: 48, borderRadius: HomeRadius.small, backgroundColor: HomeColors.panzeriPrimary, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 16 },
});
