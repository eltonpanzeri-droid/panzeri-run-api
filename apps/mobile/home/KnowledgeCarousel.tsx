import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Image, Linking, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../src/PtText';
import { HOME_API_URL, fetchJsonAuth } from './homeApi';
import { HomeColors, HomeRadius, HomeShadow, HomeSpace } from './homeTheme';

// "Conhecimento para evoluir" (01/12/2026, pedido de Elton): carrossel de conteúdos do próprio treinador (Instagram, YouTube, site), logo abaixo do treino do dia e da semana. v1 SEM IA e SEM dado por aluna:
// a ordem vem do servidor (ordem manual do treinador) e o clique só soma um contador agregado. Deslizar à mão; avança sozinho devagar (6 s, nunca 3 s), pausa ao tocar e não avança se a aluna reduziu movimento
// nas configurações do aparelho. Sem conteúdo cadastrado, o bloco nem aparece. Botões com área de toque de pelo menos 44 px.
type Platform = 'instagram' | 'youtube' | 'site';
interface KnowledgeCard { id: string; category: string; title: string; subtitle: string | null; imageUrl: string | null; links: Record<Platform, string | null> }
const PLATFORM_LABEL: Record<Platform, string> = { instagram: 'Instagram', youtube: 'YouTube', site: 'Site' };
const AUTO_ADVANCE_MS = 6000;
const PAUSE_AFTER_TOUCH_MS = 15000;

export function KnowledgeCarousel({ accessToken }: { accessToken: string }) {
  const [cards, setCards] = useState<KnowledgeCard[]>([]);
  const [index, setIndex] = useState(0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const pausedUntil = useRef(0);
  const scroller = useRef<ScrollView>(null);
  const { width } = useWindowDimensions();
  const cardWidth = Math.max(240, width - 2 * HomeSpace.component - 8);

  useEffect(() => {
    let alive = true;
    void fetchJsonAuth<KnowledgeCard[]>('/me/knowledge-cards', accessToken).then((data) => { if (alive && Array.isArray(data)) setCards(data); });
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => { if (alive) setReduceMotion(value); }).catch(() => undefined);
    return () => { alive = false; };
  }, [accessToken]);

  // avanço automático lento; nunca com "reduzir movimento" ligado e nunca logo depois de a aluna mexer
  useEffect(() => {
    if (cards.length < 2 || reduceMotion) return undefined;
    const timer = setInterval(() => {
      if (Date.now() < pausedUntil.current) return;
      setIndex((current) => {
        const next = (current + 1) % cards.length;
        scroller.current?.scrollTo({ x: next * (cardWidth + 8), animated: true });
        return next;
      });
    }, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [cards.length, cardWidth, reduceMotion]);

  const onScrollEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.max(0, Math.min(cards.length - 1, Math.round(event.nativeEvent.contentOffset.x / (cardWidth + 8)))));
  }, [cards.length, cardWidth]);

  const open = (card: KnowledgeCard, platform: Platform) => {
    const url = card.links[platform];
    if (!url) return;
    pausedUntil.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
    // conta o clique (agregado, sem identificar a aluna) sem atrasar a abertura do link
    void fetch(`${HOME_API_URL}/me/knowledge-cards/${card.id}/click`, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ platform }) }).catch(() => undefined);
    void Linking.openURL(url).catch(() => undefined);
  };

  if (cards.length === 0) return null;
  return (
    <View style={styles.wrap} accessibilityLabel="Conhecimento para evoluir">
      <Text style={styles.heading}>Conhecimento para evoluir</Text>
      <ScrollView
        ref={scroller} horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth + 8} decelerationRate="fast" contentContainerStyle={{ gap: 8 }}
        onScrollBeginDrag={() => { pausedUntil.current = Date.now() + PAUSE_AFTER_TOUCH_MS; }} onMomentumScrollEnd={onScrollEnd} onScrollEndDrag={onScrollEnd}
      >
        {cards.map((card) => (
          <View key={card.id} style={[styles.card, { width: cardWidth }]}>
            {card.imageUrl ? <Image source={{ uri: card.imageUrl }} style={styles.image} accessibilityIgnoresInvertColors /> : null}
            <Text style={styles.category}>{card.category.toUpperCase()}</Text>
            <Text style={styles.title}>{card.title}</Text>
            {card.subtitle ? <Text style={styles.subtitle}>{card.subtitle}</Text> : null}
            <View style={styles.links}>
              {(Object.keys(PLATFORM_LABEL) as Platform[]).filter((platform) => card.links[platform]).map((platform) => (
                <Pressable key={platform} style={styles.link} onPress={() => open(card, platform)} accessibilityRole="link" accessibilityLabel={`Abrir ${card.title} no ${PLATFORM_LABEL[platform]}`}>
                  <Text style={styles.linkText}>{PLATFORM_LABEL[platform]}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
      {cards.length > 1 ? (
        <View style={styles.dots} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {cards.map((card, position) => <View key={card.id} style={[styles.dot, position === index && styles.dotOn]} />)}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  heading: { fontSize: 18, fontWeight: '800', color: HomeColors.textPrimary },
  card: { backgroundColor: HomeColors.surface, borderRadius: HomeRadius.cardMedium, padding: 14, gap: 6, borderWidth: 1, borderColor: HomeColors.divider, ...HomeShadow.card },
  image: { width: '100%', height: 120, borderRadius: HomeRadius.small, backgroundColor: HomeColors.surfaceSecondary },
  category: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: HomeColors.panzeriInteraction },
  title: { fontSize: 16, fontWeight: '800', color: HomeColors.textPrimary },
  subtitle: { fontSize: 13, color: HomeColors.textSecondary },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  link: { minHeight: 44, minWidth: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: HomeColors.panzeriInteraction },
  linkText: { fontSize: 13, fontWeight: '700', color: HomeColors.panzeriInteraction },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: HomeColors.divider },
  dotOn: { backgroundColor: HomeColors.panzeriInteraction },
});
