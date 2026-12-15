import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import { Text } from '../PtText';
import { fetchJsonAuth } from '../../home/homeApi';
import { IS_WEB, makeCardFile, shareCardFile, shareCardNative, useWebCardFile } from './shareImage';
import { WeekSticker } from './WeekStickers';
import { MAX_PERIOD_DAYS, PERIOD_OPTIONS, PeriodKind, STICKERS, StickerId, WeekShare, daysBetween, parseBrDate, periodCaption, periodRange } from './weekShareData';

// Tela "Compartilhar resumo de evolucao" (14/12/2026; periodos em 15/12/2026): escolhe o periodo (semana, mes, 3/6 meses, ano ou datas livres), a figurinha e se quer com ou sem fundo, e compartilha como imagem PNG.
// Cada figurinha leva o periodo escrito bem pequeno.
const EXPORT_WIDTH = 1080;
const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
// Dia local do aparelho (AAAA-MM-DD).
const localToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export function WeekShareScreen({ accessToken, onClose }: { accessToken: string; onClose: () => void }) {
  const [kind, setKind] = useState<PeriodKind>('thisWeek');
  const [chosen, setChosen] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState<{ key: string; data: WeekShare | null } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [sticker, setSticker] = useState<StickerId>('list');
  const [background, setBackground] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  const cardRef = useRef<View>(null);

  useEffect(() => { void Sharing.isAvailableAsync().then(setCanShare).catch(() => setCanShare(false)); }, []);
  const range = kind === 'custom' ? custom : periodRange(kind, localToday());
  const key = range ? `${range.from}|${range.to}` : '';
  useEffect(() => {
    if (!range) { setLoaded(null); return; }
    let alive = true;
    setLoaded(null);
    void fetchJsonAuth<WeekShare>(`/me/evolution/week-share?from=${range.from}&to=${range.to}`, accessToken).then((data) => {
      if (!alive) return;
      // Segunda-feira cedo: a semana em curso ainda está vazia; abre direto na semana passada, se a aluna não escolheu.
      if (data && data.workouts === 0 && kind === 'thisWeek' && !chosen) { setChosen(true); setKind('lastWeek'); return; }
      setLoaded({ key, data });
    });
    return () => { alive = false; };
  }, [accessToken, key, attempt]); // eslint-disable-line react-hooks/exhaustive-deps

  const data = loaded && loaded.key === key ? loaded.data : null;
  const caption = data && range ? periodCaption(data.weekStart, data.weekEnd) : undefined;
  const applyCustom = () => {
    const from = parseBrDate(customFrom);
    const to = parseBrDate(customTo);
    if (!from || !to) { setCustomError('Digite as duas datas no formato dd/mm/aaaa.'); return; }
    if (from > to) { setCustomError('A data inicial não pode ser depois da final.'); return; }
    if (daysBetween(from, to) > MAX_PERIOD_DAYS) { setCustomError('Escolha um período de até 13 meses.'); return; }
    setCustomError(null);
    setCustom({ from, to });
  };
  const available = data ? STICKERS.filter((item) => item.has(data)) : [];
  const current = available.some((item) => item.id === sticker) ? sticker : available[0]?.id;
  const index = available.findIndex((item) => item.id === current);
  const move = (by: number) => setSticker(available[(index + by + available.length) % available.length].id);

  const webCard = useWebCardFile(cardRef, Boolean(data && current), [current, background, key, data], EXPORT_WIDTH);
  const preparing = IS_WEB && !webCard.file && !webCard.failed;

  const share = async () => {
    setBusy(true);
    setMessage(null);
    try {
      if (IS_WEB) {
        const file = webCard.file ?? (await makeCardFile(cardRef.current, EXPORT_WIDTH));
        const outcome = await shareCardFile(file, 'Resumo de evolução');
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

  const Option = ({ active, label, onPress }: { active: boolean; label: string; onPress: () => void }) => (
    <Pressable onPress={onPress} style={[styles.option, active && styles.optionActive]} accessibilityRole="button" accessibilityState={{ selected: active }}>
      <Text style={[styles.optionText, active && styles.optionTextActive]}>{label}</Text>
    </Pressable>
  );

  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title}>Compartilhar resumo de evolução</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Fechar" hitSlop={12}><Ionicons name="close" size={28} color="#FFFFFF" /></Pressable>
        </View>
        <View style={styles.options}>
          {PERIOD_OPTIONS.map((item) => <Option key={item.kind} active={kind === item.kind} label={item.label} onPress={() => { setChosen(true); setKind(item.kind); }} />)}
        </View>
        {kind === 'custom' ? (
          <View style={styles.custom}>
            <TextInput value={customFrom} onChangeText={setCustomFrom} placeholder="dd/mm/aaaa" placeholderTextColor="#94A3B8" keyboardType="numbers-and-punctuation" maxLength={10} style={styles.input} accessibilityLabel="Data inicial" />
            <Text style={styles.text}>até</Text>
            <TextInput value={customTo} onChangeText={setCustomTo} placeholder="dd/mm/aaaa" placeholderTextColor="#94A3B8" keyboardType="numbers-and-punctuation" maxLength={10} style={styles.input} accessibilityLabel="Data final" />
            <Option active label="Ver" onPress={applyCustom} />
          </View>
        ) : null}
        {kind === 'custom' && customError ? <Text style={[styles.note, { color: '#FCA5A5' }]}>{customError}</Text> : null}

        {range && (!loaded || loaded.key !== key) ? <ActivityIndicator color="#B1F700" style={{ marginVertical: 40 }} /> : null}
        {range && loaded && loaded.key === key && !data ? (
          <View style={styles.center}>
            <Text style={styles.text}>Não foi possível carregar os seus treinos.</Text>
            <Option active label="Tentar de novo" onPress={() => setAttempt((n) => n + 1)} />
          </View>
        ) : null}
        {data && !current ? <Text style={styles.text}>Ainda não há treino registrado de {day(data.weekStart)} a {day(data.weekEnd)}. Quando houver, as figurinhas aparecem aqui.</Text> : null}

        {data && current ? (
          <>
            <Text style={styles.text}>Treinos de {day(data.weekStart)} a {day(data.weekEnd)}</Text>
            <View style={styles.options}>
              <Option active={background} label="Com fundo" onPress={() => setBackground(true)} />
              <Option active={!background} label="Sem fundo" onPress={() => setBackground(false)} />
            </View>
            {/* o quadriculado é só a pré-visualização da transparência: não entra na imagem */}
            <View style={[styles.preview, !background && styles.previewClear]}>
              <WeekSticker ref={cardRef} id={current} data={data} background={background} period={caption} />
            </View>
            <View style={styles.pager}>
              <Pressable onPress={() => move(-1)} accessibilityRole="button" accessibilityLabel="Figurinha anterior" hitSlop={10}><Ionicons name="chevron-back-circle" size={40} color="#B1F700" /></Pressable>
              <Text style={styles.pagerText}>{available[index].label} · {index + 1} de {available.length}</Text>
              <Pressable onPress={() => move(1)} accessibilityRole="button" accessibilityLabel="Próxima figurinha" hitSlop={10}><Ionicons name="chevron-forward-circle" size={40} color="#B1F700" /></Pressable>
            </View>
            <View style={styles.options}>
              {available.map((item) => <Option key={item.id} active={item.id === current} label={item.label} onPress={() => setSticker(item.id)} />)}
            </View>
            {canShare || IS_WEB ? (
              <Pressable onPress={share} disabled={busy || preparing} style={[styles.primary, (busy || preparing) && styles.disabled]} accessibilityRole="button">
                {busy || preparing ? <ActivityIndicator color="#06122B" /> : <Ionicons name="share-social" size={20} color="#06122B" />}
                <Text style={styles.primaryText}>{preparing ? 'Preparando a imagem…' : 'Compartilhar'}</Text>
              </Pressable>
            ) : null}
            {message ? <Text style={styles.text}>{message}</Text> : null}
            {data.kcal != null && data.warnings.withoutKcal > 0 ? <Text style={styles.note}>{data.warnings.withoutKcal} treino(s) sem calorias do relógio: o total de calorias soma só os que têm.</Text> : null}
            {data.warnings.withoutDuration > 0 ? <Text style={styles.note}>{data.warnings.withoutDuration} treino(s) sem tempo registrado: não entram no tempo total.</Text> : null}
          </>
        ) : null}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#06122B' },
  content: { padding: 16, paddingTop: 48, paddingBottom: 48, gap: 14, alignItems: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', gap: 12 },
  title: { flex: 1, color: '#FFFFFF', fontSize: 20, fontWeight: '900' },
  text: { color: '#FFFFFF', fontSize: 14, textAlign: 'center' },
  note: { color: '#CBD5E1', fontSize: 12, textAlign: 'center' },
  center: { alignItems: 'center', gap: 10 },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  option: { borderWidth: 1, borderColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  optionActive: { backgroundColor: '#B1F700', borderColor: '#B1F700' },
  optionText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  optionTextActive: { color: '#06122B' },
  preview: { borderRadius: 18 },
  previewClear: { backgroundColor: '#64748B' },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  pagerText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800', minWidth: 170, textAlign: 'center' },
  primary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#B1F700', borderRadius: 14, paddingVertical: 14, alignSelf: 'stretch' },
  primaryText: { color: '#06122B', fontSize: 16, fontWeight: '900' },
  disabled: { opacity: 0.6 },
  custom: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  input: { width: 120, borderWidth: 1, borderColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, color: '#FFFFFF', fontSize: 14, textAlign: 'center' },
});
