import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { Text } from '../PtText';
import { IS_WEB, makeCardFile, shareCardFile, shareCardNative, useWebCardFile } from './shareImage';
import { BRAND_SYMBOL_RATIO, BRAND_SYMBOL_URI } from './brandSymbol';
import { AchievementCard } from './achievementCard';
import { MedalGrauColors } from '../../home/homeTheme';

// Cartao compartilhavel de CONQUISTAS DO PERIODO e de RECORDE PESSOAL (18/12/2026, pedido de Elton: facilitar o compartilhamento, que divulga o Panzeri Run).
// Mesmo caminho dos outros cartoes (imagem PNG pela folha de compartilhar do aparelho). Cores e simbolo oficiais: azul-marinho, verde-limao, simbolo original.
const EXPORT_WIDTH = 1080;
const CARD_WIDTH = 320;
const NAVY = '#06122B';
const LIME = '#B1F700';

function Badge({ grau, size = 40 }: { grau: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: MedalGrauColors[grau] ?? MedalGrauColors.bronze, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="ribbon" size={size * 0.52} color="#FFFFFF" />
    </View>
  );
}

const Footer = () => (
  <View style={styles.footer}>
    <Image source={{ uri: BRAND_SYMBOL_URI }} style={{ width: 22 * BRAND_SYMBOL_RATIO, height: 22 }} resizeMode="contain" />
    <Text style={styles.footerText}>PANZERI <Text style={{ color: LIME }}>RUN</Text></Text>
  </View>
);

export const AchievementSticker = React.forwardRef<View, { card: AchievementCard }>(function AchievementSticker({ card }, ref) {
  if (card.kind === 'record') {
    return (
      <View ref={ref} collapsable={false} style={styles.card}>
        <View style={styles.rpBadge}><Ionicons name="trophy" size={30} color={NAVY} /></View>
        <Text style={styles.kicker}>RECORDE PESSOAL</Text>
        <Text style={styles.distance}>{card.distanceLabel}</Text>
        <Text style={styles.time}>{card.time}</Text>
        <Text style={styles.sub}>{card.pace} · {card.dateLabel}</Text>
        <Text style={styles.source}>{card.sourceLabel}</Text>
        <Footer />
      </View>
    );
  }
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      <Text style={styles.kicker}>{card.heading.toUpperCase()}</Text>
      <Text style={styles.caption}>{card.caption}</Text>
      <View style={styles.grid}>
        {card.medals.map((medal, index) => (
          <View key={`${medal.name}-${index}`} style={styles.cell}>
            <Badge grau={medal.grau} />
            <Text style={styles.medalName} numberOfLines={3}>{medal.name}</Text>
            <Text style={styles.medalDate}>{medal.dateLabel}</Text>
          </View>
        ))}
      </View>
      {card.extraCount > 0 ? <Text style={styles.more}>+{card.extraCount} {card.extraCount === 1 ? 'conquista' : 'conquistas'}</Text> : null}
      <Footer />
    </View>
  );
});

export function AchievementShareScreen({ card, title, onClose }: { card: AchievementCard; title: string; onClose: () => void }) {
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => { void Sharing.isAvailableAsync().then(setCanShare).catch(() => setCanShare(false)); }, []);
  const webCard = useWebCardFile(cardRef, true, [card], EXPORT_WIDTH);
  const preparing = IS_WEB && !webCard.file && !webCard.failed;

  const share = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (IS_WEB) {
        const file = webCard.file ?? (await makeCardFile(cardRef.current, EXPORT_WIDTH));
        const outcome = await shareCardFile(file, title);
        if (outcome === 'downloaded') setMessage('A imagem foi salva nos seus downloads.');
      } else {
        await shareCardNative(cardRef.current, EXPORT_WIDTH);
      }
    } catch {
      setMessage('Não foi possível compartilhar agora. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={12}><Ionicons name="close" size={28} color="#FFFFFF" /></Pressable>
        </View>
        <AchievementSticker ref={cardRef} card={card} />
        {canShare || IS_WEB ? (
          <Pressable onPress={share} disabled={busy || preparing} style={[styles.primary, (busy || preparing) && styles.disabled]} accessibilityRole="button">
            {busy || preparing ? <ActivityIndicator color={NAVY} /> : <Ionicons name="share-social" size={20} color={NAVY} />}
            <Text style={styles.primaryText}>{preparing ? 'Preparando a imagem…' : 'Compartilhar'}</Text>
          </Pressable>
        ) : null}
        {message ? <Text style={styles.text}>{message}</Text> : null}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: NAVY },
  content: { padding: 16, paddingTop: 48, paddingBottom: 48, gap: 16, alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', gap: 12 },
  title: { flex: 1, color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  text: { color: '#FFFFFF', fontSize: 14, textAlign: 'center' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: LIME, borderRadius: 14, paddingVertical: 14, alignSelf: 'stretch' },
  primaryText: { color: NAVY, fontSize: 16, fontWeight: '900' },
  disabled: { opacity: 0.6 },
  card: { width: CARD_WIDTH, backgroundColor: NAVY, borderRadius: 22, borderWidth: 2, borderColor: LIME, padding: 22, alignItems: 'center', gap: 6 },
  kicker: { color: LIME, fontSize: 13, fontWeight: '900', letterSpacing: 2, textAlign: 'center' },
  caption: { color: '#CBD5E1', fontSize: 12, textAlign: 'center', marginBottom: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, alignSelf: 'stretch' },
  cell: { width: 82, alignItems: 'center', gap: 4 },
  medalName: { color: '#FFFFFF', fontSize: 11, fontWeight: '800', textAlign: 'center' },
  medalDate: { color: '#94A3B8', fontSize: 10, textAlign: 'center' },
  more: { color: LIME, fontSize: 13, fontWeight: '800', marginTop: 6 },
  rpBadge: { width: 64, height: 64, borderRadius: 32, backgroundColor: LIME, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  distance: { color: '#FFFFFF', fontSize: 22, fontWeight: '900' },
  time: { color: LIME, fontSize: 56, fontWeight: '900', letterSpacing: -1 },
  sub: { color: '#E2E8F0', fontSize: 14, fontWeight: '700' },
  source: { color: '#94A3B8', fontSize: 11 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 14 },
  footerText: { color: '#FFFFFF', fontSize: 14, fontWeight: '900', letterSpacing: 1 },
});
