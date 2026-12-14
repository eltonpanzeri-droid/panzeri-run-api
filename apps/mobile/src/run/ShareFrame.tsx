import React from 'react';
import { Image, ImageBackground, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Polygon, Polyline } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../PtText';
import { BRAND_SYMBOL } from './bodyMap';

// Moldura "foto da aluna + numeros" (02/12/2026, arte de Elton): a FOTO e' da aluna (galeria); o Panzeri Run so' coloca por cima a marca, o selo da modalidade, os numeros do treino, o trajeto e o perfil de elevacao (quando existem) e os cantos verdes.
// Serve para corrida, musculacao e fortalecimento: cada tela monta os seus numeros. Nada e' inventado: dado que o treino nao tem simplesmente nao aparece (sem cidade, sem trajeto, sem elevacao).
const LIME = '#B1F700';
export const FRAME_SIZE = 340;
export const FRAME_ROUTE_BOX = { width: 150, height: 130 };
export const FRAME_PROFILE_BOX = { width: 130, height: 46 };

export type FrameStat = { icon: React.ComponentProps<typeof Ionicons>['name']; value: string; unit?: string; caption: string };
type Props = {
  photoUri: string | null;
  label: string;
  labelIcon: React.ComponentProps<typeof Ionicons>['name'];
  stats: FrameStat[];
  route?: Array<{ x: number; y: number }> | null; // ja na caixa FRAME_ROUTE_BOX
  profile?: Array<{ x: number; y: number }> | null; // ja na caixa FRAME_PROFILE_BOX
  gainText?: string | null; // "154 m"
  footer?: string | null; // musculacao: grupos trabalhados
  symbol?: number | null; // simbolo de ciclismo no canto (a aluna pode tirar)
  place?: string | null; // "Contagem – MG" (cidade do inicio do percurso, quando a aluna deixa ligado)
  source?: string | null; // credito do fabricante ("FONTE: GARMIN ..."): obrigatorio em toda imagem quando existe
};

export const ShareFrame = React.forwardRef<View, Props>(function ShareFrame({ photoUri, label, labelIcon, stats, route, profile, gainText, footer, place, source, symbol }, ref) {
  const body = (
    <View style={styles.fill}>
      <View style={styles.shade} />
      <Svg width={FRAME_SIZE} height={FRAME_SIZE} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Polygon points="0,0 30,0 0,40" fill={LIME} />
        <Polygon points="37,0 45,0 0,60 0,50" fill={LIME} opacity={0.55} />
        <Polygon points={`${FRAME_SIZE},${FRAME_SIZE} ${FRAME_SIZE - 52},${FRAME_SIZE} ${FRAME_SIZE},${FRAME_SIZE - 68}`} fill={LIME} />
        <Polygon points={`${FRAME_SIZE - 62},${FRAME_SIZE} ${FRAME_SIZE - 74},${FRAME_SIZE} ${FRAME_SIZE},${FRAME_SIZE - 98} ${FRAME_SIZE},${FRAME_SIZE - 84}`} fill={LIME} opacity={0.55} />
      </Svg>
      <View style={styles.brand}>
        <Svg width={26} height={26} viewBox="20 20 200 200">{BRAND_SYMBOL.map((d) => <Path key={d} d={d} fill={LIME} />)}</Svg>
        <Text style={styles.brandText}>PANZERI <Text style={styles.brandLime}>RUN</Text></Text>
      </View>
      {symbol ? <Image source={symbol} style={styles.symbol} resizeMode="contain" /> : null}
      <View style={styles.labelRow}>
        <Ionicons name={labelIcon} size={22} color="#FFFFFF" />
        <View><Text style={styles.label}>{label}</Text><View style={styles.labelLine} /></View>
      </View>
      <View style={styles.stats}>
        {stats.map((stat) => (
          <View key={stat.caption} style={styles.statRow}>
            <Ionicons name={stat.icon} size={22} color="#FFFFFF" style={styles.statIcon} />
            <View>
              <Text style={styles.statValue}>{stat.value}{stat.unit ? <Text style={styles.statUnit}> {stat.unit}</Text> : null}</Text>
              <Text style={styles.statCaption}>{stat.caption}</Text>
            </View>
          </View>
        ))}
      </View>
      {route && route.length >= 2 ? (
        <View style={styles.route}>
          <Svg width={FRAME_ROUTE_BOX.width} height={FRAME_ROUTE_BOX.height}>
            <Polyline points={route.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="rgba(0,0,0,0.5)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
            <Polyline points={route.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={LIME} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
            <Circle cx={route[0].x} cy={route[0].y} r={5} fill="#FFFFFF" stroke="#000000" strokeWidth={1} />
          </Svg>
        </View>
      ) : null}
      {profile && profile.length >= 2 ? (
        <View style={styles.profileRow}>
          <Svg width={FRAME_PROFILE_BOX.width} height={FRAME_PROFILE_BOX.height}>
            <Polygon points={`0,${FRAME_PROFILE_BOX.height} ${profile.map((p) => `${p.x},${p.y}`).join(' ')} ${FRAME_PROFILE_BOX.width},${FRAME_PROFILE_BOX.height}`} fill={LIME} opacity={0.55} />
            <Polyline points={profile.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={LIME} strokeWidth={2} strokeLinejoin="round" />
          </Svg>
          {gainText ? (
            <View style={styles.gain}>
              <Ionicons name="trending-up" size={18} color="#FFFFFF" />
              <Text style={[styles.statValue, { fontSize: 20 }]} numberOfLines={1}>{gainText}</Text>
              <Text style={styles.statCaption} numberOfLines={1}>Ganho de elevação</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {footer ? <Text style={styles.footer} numberOfLines={2}>{footer}</Text> : null}
      {place ? (
        <View style={styles.place}>
          <Ionicons name="location-outline" size={18} color="#FFFFFF" />
          <Text style={styles.placeText} numberOfLines={1}>{place}</Text>
        </View>
      ) : null}
      {source ? <Text style={styles.source}>{source}</Text> : null}
    </View>
  );
  return (
    <View ref={ref} collapsable={false} style={styles.card}>
      {photoUri ? (
        <ImageBackground source={{ uri: photoUri }} resizeMode="cover" style={styles.fill}>{body}</ImageBackground>
      ) : (
        <View style={[styles.fill, styles.empty]}>{body}<Text style={styles.emptyText}>ESCOLHA UMA FOTO ABAIXO</Text></View>
      )}
    </View>
  );
});

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 } as const;
const styles = StyleSheet.create({
  card: { width: FRAME_SIZE, height: FRAME_SIZE, borderRadius: 18, overflow: 'hidden', backgroundColor: '#1E293B' },
  fill: { width: FRAME_SIZE, height: FRAME_SIZE },
  empty: { backgroundColor: '#1E293B' },
  emptyText: { position: 'absolute', alignSelf: 'center', top: 160, color: '#CBD5E1', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  shade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(3,10,22,0.28)' },
  symbol: { position: 'absolute', right: 16, top: 12, width: 84, height: 72 },
  brand: { position: 'absolute', left: 40, top: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', fontStyle: 'italic', letterSpacing: 1, ...SHADOW },
  brandLime: { color: LIME },
  labelRow: { position: 'absolute', left: 20, top: 62, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { color: '#FFFFFF', fontSize: 19, fontWeight: '800', fontStyle: 'italic', ...SHADOW },
  labelLine: { height: 2, backgroundColor: LIME, marginTop: 2 },
  stats: { position: 'absolute', left: 20, top: 98, gap: 5 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statIcon: { width: 26, ...SHADOW },
  statValue: { color: '#FFFFFF', fontSize: 23, fontWeight: '800', ...SHADOW },
  statUnit: { fontSize: 15 },
  statCaption: { color: '#DBDFE6', fontSize: 11, fontWeight: '700', ...SHADOW },
  route: { position: 'absolute', right: 18, top: 100 },
  profileRow: { position: 'absolute', left: 20, bottom: 56, flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  gain: { width: 122, paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.55)', gap: 1 },
  footer: { position: 'absolute', left: 20, right: 80, bottom: 58, color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 1.2, ...SHADOW },
  place: { position: 'absolute', left: 20, right: 84, bottom: 28, flexDirection: 'row', alignItems: 'center', gap: 6 },
  placeText: { flexShrink: 1, color: '#FFFFFF', fontSize: 16, fontWeight: '800', ...SHADOW },
  source: { position: 'absolute', left: 20, bottom: 12, color: '#DBDFE6', fontSize: 9, fontWeight: '700', letterSpacing: 1, ...SHADOW },
});
