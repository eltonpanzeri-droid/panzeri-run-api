import React, { useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import { IS_WEB, makeCardFile, shareCardFile, shareCardNative, useWebCardFile } from './shareImage';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../PtText';
import { BodySexContext } from './bodySex';
import { LayerBodyMap, LayerRunner } from './MuscleLayerMap';
import { ShareExercise, strengthShareData } from './strengthShare';
import { WatchNumbers, bodyEffortStats, exerciseLine, heartRateSummary, watchNumbers } from './shareCardData';
import { sourceLine } from './ShareActivityScreen';
import { ShareFrame } from './ShareFrame';

// Cartao de compartilhar da MUSCULACAO (01/12/2026, ordem de Elton): corpo (frente e costas, arte original do Panzeri Run) com os musculos trabalhados em verde-limao, vindos da biblioteca de exercicios do proprio treino.
// COM FUNDO (azul-marinho) e SEM FUNDO (figurinha, contorno forte para ler sobre foto). Compartilhar e' um ato da aluna; nada e' publicado pelo Panzeri Run.
const LIME = '#B1F700';
const NAVY = '#071827';
const CARD_WIDTH = 340;
type Variant = 'dark' | 'clear';
// Modelos do cartao de forca (01/12/2026, ordem de Elton: todos disponiveis, a aluna escolhe): corpo + dados; lista de exercicios; series em destaque; so' o corpo.
type Template = 'body' | 'list' | 'sets' | 'bodyOnly' | 'photo' | 'symbol' | 'miniRow' | 'miniStack' | 'miniPills' | 'miniBig';
const TEMPLATES: Array<{ id: Template; label: string }> = [{ id: 'body', label: 'CORPO + DADOS' }, { id: 'symbol', label: 'SÓ O SÍMBOLO' }, { id: 'list', label: 'LISTA DE EXERCÍCIOS' }, { id: 'sets', label: 'SÉRIES EM DESTAQUE' }, { id: 'bodyOnly', label: 'SÓ O CORPO' }, { id: 'photo', label: 'FOTO + NÚMEROS' }, { id: 'miniRow', label: 'MINI EM LINHA' }, { id: 'miniStack', label: 'MINI EM LISTA' }, { id: 'miniPills', label: 'MINI EM PÍLULAS' }, { id: 'miniBig', label: 'MINI NÚMEROS GRANDES' }];
// 22/12/2026 (Elton): figurinhas pequenas e discretas para musculação (modelo dos exemplos que ele mandou), com a marca do Panzeri Run, para pôr sobre a foto sem ocupar a tela.
type MiniTemplate = 'miniRow' | 'miniStack' | 'miniPills' | 'miniBig';
const isMini = (value: Template): value is MiniTemplate => value === 'miniRow' || value === 'miniStack' || value === 'miniPills' || value === 'miniBig';
type MiniStat = { label: string; value: string };
const minutesLabel = (minutes: number) => (minutes >= 60 ? `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')} min` : `${minutes} min`);

// kind 'gym' = musculacao (corpo com os musculos do treino); 'runner' = Fortalecimento para corredores (silhueta de um corredor e a lista dos exercicios).
// activityLogId = treino do relogio ligado a este treino (null quando ainda nao sincronizou). durationMin = tempo do PROGRAMA; informedMin = tempo que a aluna informou no registro.
// Ordem do tempo no cartao (10/12/2026, Elton): relogio; sem ele, o informado; o programado so' quando nenhum dos dois existe.
export function StrengthShareScreen({ title, dateLabel, exercises, durationMin: plannedMin, informedMin, kind = 'gym', activityLogId, apiUrl, accessToken, onClose }: { title: string; dateLabel: string; exercises: ShareExercise[]; durationMin?: number | null; informedMin?: number | null; kind?: 'gym' | 'runner'; activityLogId: string | null; apiUrl: string; accessToken: string; onClose: () => void }) {
  const [variant, setVariant] = useState<Variant>('dark');
  const [template, setTemplate] = useState<Template>(exercises.length > 0 ? 'body' : 'miniRow'); // sem exercicios (atividade importada ou digitada a mao) o corpo nao tem o que mostrar: abre pela figurinha pequena
  const [canShare, setCanShare] = useState(false);
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const cardRef = useRef<View>(null);
  const insets = useSafeAreaInsets();
  const sex = useContext(BodySexContext); // versao da figura: feminina ou masculina, conforme o que a pessoa informou
  const data = strengthShareData(exercises);
  useEffect(() => { void Sharing.isAvailableAsync().then(setCanShare).catch(() => setCanShare(false)); }, []);

  // Dados do relogio (duracao, calorias, FC) e a fonte que o cartao precisa creditar. Enquanto carrega, o botao Compartilhar espera: evita publicar o programado achando que e' o feito.
  const [watch, setWatch] = useState<{ numbers: WatchNumbers; source: string | null } | null>(null);
  const [watchState, setWatchState] = useState<'loading' | 'ready' | 'failed' | 'none'>(activityLogId ? 'loading' : 'none');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!activityLogId) return undefined;
    let alive = true;
    setWatchState('loading');
    void (async () => {
      try {
        const headers = { Authorization: `Bearer ${accessToken}` };
        const base = `${apiUrl}/me/activity-reconciliation/${activityLogId}`;
        const [detail, route] = await Promise.all([fetch(`${base}/detail`, { headers }), fetch(`${base}/route`, { headers })]);
        if (!detail.ok || !route.ok) throw new Error('falha');
        const numbers = watchNumbers((await detail.json()).summary);
        const source = sourceLine(await route.json());
        if (!alive) return;
        setWatch(numbers ? { numbers, source } : null);
        setWatchState('ready');
      } catch { if (alive) setWatchState('failed'); }
    })();
    return () => { alive = false; };
  }, [accessToken, activityLogId, apiUrl, attempt]);
  const device = watch ? watch.numbers : null;
  const doneMin = device?.durationMin ?? (informedMin ? Math.round(informedMin) : null);
  const durationMin = doneMin ?? plannedMin;
  const durationLabel = doneMin ? 'DURAÇÃO' : 'PROGRAMADO';
  const effort = bodyEffortStats(device);
  const heart = heartRateSummary(device);
  const source = device ? watch?.source ?? null : null;
  // Numeros da figurinha pequena: so' o que existe. Com relogio entram FC e calorias; sem ele, exercicios e series do programa.
  const miniStats: MiniStat[] = [
    ...(durationMin ? [{ label: doneMin ? 'Tempo' : 'Programado', value: minutesLabel(durationMin) }] : []),
    ...(device?.avgHeartRateBpm != null ? [{ label: 'FC méd', value: `${device.avgHeartRateBpm} bpm` }] : []),
    ...(device?.caloriesKcal != null ? [{ label: 'Cal', value: `${device.caloriesKcal} kcal` }] : []),
    ...(device?.maxHeartRateBpm != null ? [{ label: 'FC máx.', value: `${device.maxHeartRateBpm} bpm` }] : []),
    ...(!device && data.exerciseCount > 0 ? [{ label: 'Exercícios', value: String(data.exerciseCount) }] : []),
    ...(!device && data.totalSets > 0 ? [{ label: 'Séries', value: String(data.totalSets) }] : []),
  ];

  // Modelo "Foto + numeros" (arte de Elton, 02/12/2026): a foto e' da aluna, escolhida na galeria (seletor do sistema; nada e' enviado a lugar nenhum).
  const pickPhoto = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1, exif: false });
      if (!picked.canceled && picked.assets[0]?.uri) setPhotoUri(picked.assets[0].uri);
    } catch { setMessage('Não consegui abrir suas fotos agora.'); }
  };
  const share = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true); setMessage(null);
    try {
      if (IS_WEB) {
        // Navegador (PWA do iPhone): usa o arquivo ja' preparado; sem ele, tenta gerar na hora.
        const file = webCard.file ?? await makeCardFile(cardRef.current);
        const outcome = await shareCardFile(file, 'Compartilhar treino');
        if (outcome === 'downloaded') setMessage('A imagem foi baixada. Procure em Arquivos / Fotos e compartilhe de lá.');
      } else {
        await shareCardNative(cardRef.current);
      }
    } catch { setMessage('Não consegui gerar a imagem agora. Tente de novo.'); } finally { setBusy(false); }
  };

  const webCard = useWebCardFile(cardRef, !(watchState === 'loading' && template !== 'bodyOnly'), [template, variant, photoUri, watch]);
  const clear = variant === 'clear';
  const shadow = clear ? styles.onClearShadow : undefined;
  const waiting = watchState === 'loading' && template !== 'bodyOnly';
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.pageContent, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.row}>
        <Pressable style={[styles.chip, variant === 'dark' && styles.chipOn]} onPress={() => setVariant('dark')}><Text style={[styles.chipText, variant === 'dark' && styles.chipTextOn]}>COM FUNDO</Text></Pressable>
        <Pressable style={[styles.chip, variant === 'clear' && styles.chipOn]} onPress={() => setVariant('clear')}><Text style={[styles.chipText, variant === 'clear' && styles.chipTextOn]}>SEM FUNDO</Text></Pressable>
      </View>
      <View style={[styles.row, { flexWrap: 'wrap', gap: 8, alignSelf: 'stretch' }]}>
        {/* Atividade importada/extra nao tem lista de exercicios: some a lista e as series em destaque (18/12/2026). */}
        {TEMPLATES.filter((item) => exercises.length > 0 || (item.id !== 'list' && item.id !== 'sets' && item.id !== 'bodyOnly')).map((item) => (
          <Pressable key={item.id} style={[styles.chip, template === item.id && styles.chipOn]} onPress={() => setTemplate(item.id)}><Text style={[styles.chipText, template === item.id && styles.chipTextOn]}>{item.label}</Text></Pressable>
        ))}
      </View>
      <View style={clear ? styles.checker : undefined}>
        {template === 'photo' ? (
          <ShareFrame
            ref={cardRef}
            photoUri={photoUri}
            label={kind === 'runner' ? 'Fortalecimento' : 'Musculação'}
            labelIcon={kind === 'runner' ? 'fitness-outline' : 'barbell-outline'}
            stats={[
              { icon: 'stopwatch-outline', value: durationMin ? String(durationMin) : '--', unit: durationMin ? 'min' : undefined, caption: doneMin ? 'Tempo' : 'Tempo programado' },
              // Com relogio: calorias e FC no lugar de exercicios/series (a moldura so' comporta tres linhas). Sem eles, ficam exercicios e series.
              ...(device && (device.caloriesKcal != null || heart)
                ? [
                    ...(device.caloriesKcal != null ? [{ icon: 'flame-outline' as const, value: String(device.caloriesKcal), unit: 'kcal', caption: 'Calorias' }] : []),
                    ...(heart ? [{ icon: 'heart-outline' as const, value: heart.value, unit: 'bpm', caption: heart.caption }] : []),
                  ]
                : [
                    { icon: 'list-outline' as const, value: String(data.exerciseCount), caption: 'Exercícios' },
                    { icon: 'layers-outline' as const, value: data.totalSets > 0 ? String(data.totalSets) : '--', caption: 'Séries' },
                  ]),
            ]}
            source={source}
            footer={kind === 'runner' ? exercises.slice(0, 3).map((exercise) => exercise.name).join(' · ').toUpperCase() : data.labels.join(' · ').toUpperCase()}
          />
        ) : isMini(template) ? (
          <MiniStrengthCard ref={cardRef} template={template} clear={clear} stats={miniStats} kind={kind} dateLabel={dateLabel} />
        ) : (
        <View ref={cardRef} collapsable={false} style={[styles.card, clear ? styles.cardClear : styles.cardDark]}>
          <View style={styles.cardHead}>
            <View style={styles.brand}>
              <Image source={require('../../assets/brand/oficial/simbolo.png')} style={{ width: 29, height: 26 }} resizeMode="contain" />
              <Text style={[styles.brandText, shadow]}>PANZERI <Text style={styles.brandLime}>RUN</Text></Text>
            </View>
            <Text style={[styles.cardDate, clear && styles.onClearMuted]}>{dateLabel}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={kind === 'runner' ? 'fitness' : 'barbell'} size={30} color={LIME} />
            <Text style={[styles.kind, shadow, { flexShrink: 1 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{kind === 'runner' ? 'FORTALECIMENTO' : 'MUSCULAÇÃO'}</Text>
          </View>
          <Text style={[styles.title, clear && styles.onClearMuted]} numberOfLines={2}>{title}</Text>
          {template === 'list' ? (
            <View style={{ gap: 8 }}>
              {exercises.length === 0 ? <Text style={[styles.groups, shadow]}>SEM EXERCÍCIOS NESTE TREINO</Text> : exercises.slice(0, 12).map((exercise, index) => (
                <Text key={`${exercise.name}-${index}`} style={[styles.listLine, clear && styles.onClearShadow]} numberOfLines={1}>{exerciseLine(exercise)}</Text>
              ))}
              {exercises.length > 12 ? <Text style={[styles.groups, shadow]}>+{exercises.length - 12} EXERCÍCIOS</Text> : null}
            </View>
          ) : null}
          {template === 'sets' ? (
            <View style={{ alignItems: 'center', gap: 4, paddingVertical: 12 }}>
              <Text style={[styles.hugeNumber, shadow]}>{data.totalSets > 0 ? data.totalSets : '--'}</Text>
              <Text style={[styles.statLabel, clear && styles.onClearMuted]}>SÉRIES</Text>
              <View style={[styles.stats, { gap: 28, marginTop: 10 }]}>
                <View style={{ alignItems: 'center' }}><Text style={[styles.statValue, shadow]}>{data.exerciseCount}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>EXERCÍCIOS</Text></View>
                <View style={{ alignItems: 'center' }}><Text style={[styles.statValue, shadow]}>{durationMin ? `${durationMin} min` : '--'}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>{durationLabel}</Text></View>
              </View>
            </View>
          ) : null}
          {template === 'symbol' ? <View style={{ alignItems: 'center', paddingVertical: 28 }}><Ionicons name="barbell" size={110} color={LIME} /></View> : null}
          <View style={[styles.bodyWrap, (template === 'list' || template === 'sets' || template === 'symbol') && { display: 'none' }]}>{kind === 'runner' ? <LayerRunner width={240} sex={sex} /> : <LayerBodyMap counts={data.counts} width={CARD_WIDTH - 44} sex={sex} />}</View>
          {template === 'bodyOnly' || template === 'list' || template === 'sets' || template === 'symbol' ? null : kind === 'runner'
            ? <Text style={[styles.groups, shadow]}>{exercises.slice(0, 4).map((exercise) => exercise.name).join(' · ').toUpperCase()}{exercises.length > 4 ? ` · +${exercises.length - 4}` : ''}</Text>
            : data.labels.length > 0 ? <Text style={[styles.groups, shadow]}>{data.labels.join(' · ').toUpperCase()}</Text> : null}
          {template === 'body' ? <View style={styles.stats}>
            <View><Text style={[styles.statValue, shadow]}>{data.exerciseCount}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>EXERCÍCIOS</Text></View>
            <View><Text style={[styles.statValue, shadow]}>{data.totalSets > 0 ? data.totalSets : '--'}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>SÉRIES</Text></View>
            <View><Text style={[styles.statValue, shadow]}>{durationMin ? `${durationMin} min` : '--'}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>{durationLabel}</Text></View>
          </View> : null}
          {template === 'symbol' ? (
            <Text style={[styles.statLabel, { textAlign: 'center' }, clear && styles.onClearMuted]}>{[durationMin ? `${durationMin} MIN` : null, data.exerciseCount > 0 ? `${data.exerciseCount} EXERCÍCIOS` : null, data.totalSets > 0 ? `${data.totalSets} SÉRIES` : null].filter(Boolean).join(' · ')}</Text>
          ) : null}
          {template === 'list' && doneMin ? (
            <Text style={[styles.groups, shadow]}>DURAÇÃO {durationMin} MIN</Text>
          ) : null}
          {template !== 'bodyOnly' && template !== 'symbol' && effort.length > 0 ? (
            <View style={[styles.stats, { justifyContent: 'space-around' }]}>
              {effort.map((stat) => (
                <View key={stat.key} style={{ alignItems: 'center' }}><Text style={[styles.statValue, shadow]}>{stat.value}</Text><Text style={[styles.statLabel, clear && styles.onClearMuted]}>{stat.label}</Text></View>
              ))}
            </View>
          ) : null}
          {template !== 'bodyOnly' && source ? <Text style={[styles.source, clear && styles.onClearMuted]}>{source}</Text> : null}
        </View>
        )}
      </View>
      {template === 'photo' ? <Pressable style={styles.chip} onPress={() => void pickPhoto()} accessibilityRole="button"><Text style={styles.chipText}>{photoUri ? 'TROCAR A FOTO' : 'ESCOLHER FOTO DA GALERIA (OPCIONAL)'}</Text></Pressable> : null}
      {canShare || IS_WEB ? (
        <Pressable style={[styles.primary, (busy || waiting || (IS_WEB && !webCard.file && !webCard.failed)) && styles.disabled]} disabled={busy || waiting || (IS_WEB && !webCard.file && !webCard.failed) } onPress={() => void share()} accessibilityRole="button">
          {busy || (IS_WEB && !webCard.file && !webCard.failed && !waiting) ? <ActivityIndicator color="#0B3D5C" /> : null}
          <Text style={styles.primaryText}>{IS_WEB && !webCard.file && !webCard.failed && !waiting ? 'Preparando a imagem…' : 'Compartilhar'}</Text>
        </Pressable>
      ) : null}
      {message ? <Text style={styles.hint}>{message}</Text> : null}
      {waiting ? <Text style={styles.hint}>Buscando os dados do relógio...</Text> : null}
      {watchState === 'none' ? <Text style={styles.hint}>Este cartão usa o tempo programado. Se você treinou com relógio, sincronize antes: aí aparecem o tempo feito, as calorias e a frequência cardíaca que ele registrar.</Text> : null}
      {watchState === 'failed' ? (
        <Pressable style={styles.link} onPress={() => setAttempt((value) => value + 1)}><Text style={styles.linkText}>Não consegui buscar os dados do relógio. Tentar de novo</Text></Pressable>
      ) : null}
      <Pressable style={styles.link} onPress={onClose}><Text style={styles.linkText}>Fechar</Text></Pressable>
    </ScrollView>
  );
}

// Figurinhas pequenas da musculacao: quatro jeitos de mostrar os mesmos numeros, todos curtos e sem a figura do corpo.
const MiniStrengthCard = React.forwardRef<View, { template: MiniTemplate; clear: boolean; stats: MiniStat[]; kind: 'gym' | 'runner'; dateLabel: string }>(function MiniStrengthCard({ template, clear, stats, kind, dateLabel }, ref) {
  const shadow = clear ? styles.onClearShadow : undefined;
  const muted = clear ? styles.onClearMuted : undefined;
  const icon = kind === 'runner' ? 'fitness' : 'barbell';
  const brand = (
    <View style={styles.miniBrand}>
      <Image source={require('../../assets/brand/oficial/simbolo.png')} style={{ width: 22, height: 20 }} resizeMode="contain" />
      <Text style={[styles.miniBrandText, shadow]}>PANZERI <Text style={styles.brandLime}>RUN</Text></Text>
    </View>
  );
  const frame = [styles.miniCard, clear ? styles.miniClear : styles.miniDark];
  if (template === 'miniRow') {
    return (
      <View ref={ref} collapsable={false} style={frame}>
        <View style={styles.miniHeadRow}><Ionicons name={icon} size={26} color="#FFFFFF" />{brand}</View>
        <View style={styles.miniWrapRow}>
          {stats.map((stat) => <View key={stat.label}><Text style={[styles.miniLabel, muted]}>{stat.label}</Text><Text style={[styles.miniValue, shadow]}>{stat.value}</Text></View>)}
        </View>
      </View>
    );
  }
  if (template === 'miniStack') {
    return (
      <View ref={ref} collapsable={false} style={[frame, { alignItems: 'center', gap: 12 }]}>
        <View style={styles.miniHeadRow}><Ionicons name={icon} size={26} color="#FFFFFF" />{brand}</View>
        {stats.map((stat) => <View key={stat.label} style={{ alignItems: 'center' }}><Text style={[styles.miniLabel, muted]}>{stat.label}</Text><Text style={[styles.miniValueBig, shadow]}>{stat.value}</Text></View>)}
      </View>
    );
  }
  if (template === 'miniPills') {
    const pills = [dateLabel, ...stats.map((stat) => `${stat.label} ${stat.value}`)];
    return (
      <View ref={ref} collapsable={false} style={[styles.miniPillsBox]}>
        <View style={styles.miniPillsRow}>
          <View style={[styles.miniPill, clear ? styles.miniPillClear : styles.miniPillDark]}>{brand}</View>
          <View style={[styles.miniPill, clear ? styles.miniPillClear : styles.miniPillDark]}><Ionicons name={icon} size={18} color="#FFFFFF" /></View>
          {pills.map((text) => <View key={text} style={[styles.miniPill, clear ? styles.miniPillClear : styles.miniPillDark]}><Text style={[styles.miniPillText, shadow]}>{text.toUpperCase()}</Text></View>)}
        </View>
      </View>
    );
  }
  // miniBig: ate tres numeros grandes, o halter em verde-limao e a marca
  return (
    <View ref={ref} collapsable={false} style={[frame, { alignItems: 'center', gap: 6, paddingVertical: 22, paddingHorizontal: 30 }]}>
      {stats.slice(0, 3).map((stat) => <View key={stat.label} style={{ alignItems: 'center' }}><Text style={[styles.miniLabelBig, muted]}>{stat.label}</Text><Text style={[styles.miniValueHuge, shadow]}>{stat.value}</Text></View>)}
      <Ionicons name={icon} size={54} color={LIME} style={{ marginTop: 8 }} />
      {brand}
    </View>
  );
});

const styles = StyleSheet.create({
  miniCard: { alignSelf: 'center', borderRadius: 18, paddingVertical: 14, paddingHorizontal: 18, gap: 8, maxWidth: CARD_WIDTH },
  miniDark: { backgroundColor: NAVY, borderWidth: 1, borderColor: '#1E3A5F' },
  miniClear: { backgroundColor: 'transparent' },
  miniBrand: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  miniBrandText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', fontStyle: 'italic', letterSpacing: 1 },
  miniHeadRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  miniWrapRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 8 },
  miniLabel: { color: '#CBD5E1', fontSize: 11, fontWeight: '700' },
  miniLabelBig: { color: '#E2E8F0', fontSize: 15, fontWeight: '700' },
  miniValue: { color: '#FFFFFF', fontSize: 17, fontWeight: '800' },
  miniValueBig: { color: '#FFFFFF', fontSize: 24, fontWeight: '800' },
  miniValueHuge: { color: '#FFFFFF', fontSize: 40, fontWeight: '800' },
  miniPillsBox: { alignSelf: 'center', maxWidth: CARD_WIDTH, padding: 4 },
  miniPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  miniPill: { borderRadius: 20, paddingVertical: 6, paddingHorizontal: 12, borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  miniPillDark: { backgroundColor: NAVY },
  miniPillClear: { backgroundColor: 'rgba(6,18,43,0.55)' },
  miniPillText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  page: { flex: 1, backgroundColor: NAVY },
  pageContent: { padding: 16, gap: 14, alignItems: 'center' },
  hint: { color: '#94A3B8', fontSize: 12, textAlign: 'center' },
  row: { flexDirection: 'row', gap: 10, justifyContent: 'center' },
  chip: { borderWidth: 1, borderColor: '#475569', borderRadius: 20, paddingVertical: 8, paddingHorizontal: 16 },
  chipOn: { backgroundColor: LIME, borderColor: LIME },
  chipText: { color: '#CBD5E1', fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  chipTextOn: { color: '#06122B' },
  primary: { flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: LIME, borderRadius: 14, paddingVertical: 14, paddingHorizontal: 32, alignSelf: 'stretch' },
  primaryText: { color: '#06122B', fontWeight: '800', fontSize: 16 },
  link: { paddingVertical: 8 },
  linkText: { color: '#93C5FD', fontWeight: '700', fontSize: 15 },
  disabled: { opacity: 0.5 },
  checker: { backgroundColor: '#475569', borderRadius: 24, padding: 6 },
  card: { width: CARD_WIDTH, borderRadius: 24, padding: 22, gap: 10 },
  cardDark: { backgroundColor: NAVY, borderWidth: 1, borderColor: '#1E3A5F' },
  cardClear: { backgroundColor: 'transparent' },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', fontStyle: 'italic', letterSpacing: 1 },
  brandLime: { color: LIME },
  cardDate: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  kind: { color: LIME, fontSize: 26, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#E2E8F0', fontSize: 15, fontWeight: '700' },
  bodyWrap: { alignItems: 'center' },
  listLine: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', borderBottomWidth: 1, borderBottomColor: 'rgba(203,213,225,0.35)', paddingBottom: 5 },
  hugeNumber: { color: '#FFFFFF', fontSize: 96, fontWeight: '800' },
  source: { color: '#CBD5E1', fontSize: 9, fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  groups: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 1.5, textAlign: 'center' },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  statValue: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  statLabel: { color: '#CBD5E1', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  onClearMuted: { color: '#F1F5F9', textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  onClearShadow: { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
});
