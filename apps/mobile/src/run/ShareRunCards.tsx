import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Polyline } from 'react-native-svg';
import { Text } from '../PtText';
import { ROUTE_COLOR } from './RouteMap';
import { RouteData, cardStats } from './route';
import { bikeSpeed } from './bikeSpeed';
import { WatchNumbers, bodyEffortStats, elevationProfilePoints, heartRateSummary, paceShort, routeSketchPoints, startClock, weekdayLabel } from './shareCardData';
import { FRAME_PROFILE_BOX, FRAME_ROUTE_BOX, ShareFrame } from './ShareFrame';
import { SPORT_LABEL, sportArt, swimMeters, swimPace } from './sportArt';

// Modelos extras de cartao de corrida (01/12/2026, ordem de Elton: todos disponiveis, a aluna escolhe no dia). Layouts proprios do Panzeri Run, inspirados na IDEIA de cartoes de estatistica sobre foto; nada de marca de terceiros.
// COM FUNDO = cartao azul-marinho; SEM FUNDO = figurinha transparente com sombra nos textos, para por sobre foto ou video. So' mostra dado que o treino tem; ausente vira "--".
export type RunCardTemplate = 'stats' | 'seals' | 'routeNums' | 'bigDist' | 'routeOnly' | 'startTime' | 'weekday' | 'vertical' | 'photo' | 'treadmill' | 'grid' | 'effort' | 'photoEffort' | 'cycling' | 'bikeIndoor' | 'mountainBike' | 'swimming' | 'crossfit' | 'beachTennis' | 'athleteOnly' | 'sportSymbol' | 'sportSymbolNumbers';
// 'bikeIndoor' e 'mountainBike' (artes de Elton, 12/12/2026): so' para o tipo de bicicleta informado pelo relogio. A arte e' a imagem aprovada, sem alteracao;
// os numeros ficam numa faixa separada embaixo.
// 'treadmill' (arte de Elton, 02/12/2026): so' para treino sem percurso (esteira); os numeros vem numa faixa embaixo da arte.
export const RUN_CARD_TEMPLATES: Array<{ id: RunCardTemplate; label: string }> = [
  { id: 'cycling', label: 'CICLISMO' },
  { id: 'bikeIndoor', label: 'BIKE INDOOR' },
  { id: 'mountainBike', label: 'MOUNTAIN BIKE' },
  { id: 'swimming', label: 'NATAÇÃO' },
  { id: 'crossfit', label: 'CROSSFIT' },
  { id: 'beachTennis', label: 'BEACH TENNIS' },
  { id: 'athleteOnly', label: 'SÓ O ATLETA' },
  { id: 'sportSymbol', label: 'SÍMBOLO' },
  { id: 'sportSymbolNumbers', label: 'SÍMBOLO + NÚMEROS' },
  { id: 'treadmill', label: 'ESTEIRA' },
  { id: 'stats', label: 'LISTA' },
  { id: 'grid', label: 'PAINEL' },
  { id: 'effort', label: 'ESFORÇO' },
  { id: 'seals', label: 'SELOS' },
  { id: 'routeNums', label: 'TRAJETO + NÚMEROS' },
  { id: 'bigDist', label: 'DISTÂNCIA GRANDE' },
  { id: 'routeOnly', label: 'SÓ O TRAJETO' },
  { id: 'startTime', label: 'HORA DE INÍCIO' },
  { id: 'weekday', label: 'DIA DA SEMANA' },
  { id: 'vertical', label: 'VERTICAL' },
  { id: 'photo', label: 'FOTO + NÚMEROS' },
  { id: 'photoEffort', label: 'FOTO + ESFORÇO' },
];
// Modelos que SAO sobre calorias/FC (so' aparecem quando o treino tem esses dados) e os que aceitam a escolha "mostrar/esconder calorias e FC".
export const EFFORT_ONLY_TEMPLATES: RunCardTemplate[] = ['effort', 'photoEffort'];
export const EFFORT_OPTIONAL_TEMPLATES: RunCardTemplate[] = ['stats', 'grid', 'seals', 'routeNums', 'bigDist', 'treadmill', 'cycling', 'bikeIndoor', 'mountainBike', 'swimming', 'crossfit', 'beachTennis', 'sportSymbolNumbers'];
export const SPORT_ONLY_TEMPLATES: RunCardTemplate[] = ['cycling', 'bikeIndoor', 'mountainBike', 'swimming', 'crossfit', 'beachTennis', 'athleteOnly', 'sportSymbol', 'sportSymbolNumbers'];
// Artes aprovadas por Elton (12/12/2026). Em 14/12: simbolo do cabecalho trocado pelo da logo oficial e versoes sem fundo criadas.
const SPORT_ART = {
  bikeIndoor: { solid: require('../../assets/share/bike-indoor.webp'), clear: require('../../assets/share/bike-indoor-transparent.webp') },
  mountainBike: { solid: require('../../assets/share/mountain-bike.webp'), clear: require('../../assets/share/mountain-bike-transparent.webp') },
  swimming: { solid: require('../../assets/share/swimming.webp'), clear: require('../../assets/share/swimming-transparent.webp') },
};
const TREADMILL_ART = { solid: require('../../assets/share/esteira.webp'), clear: require('../../assets/share/esteira-transparent.webp') };
// Ciclismo por sexo, com o fundo original ou recortado (12 e 13/12/2026, artes de Elton).
const CYCLING_ART = {
  male: { solid: require('../../assets/share/cycling.webp'), clear: require('../../assets/share/cycling-transparent.webp') },
  female: { solid: require('../../assets/share/cycling-female.webp'), clear: require('../../assets/share/cycling-female-transparent.webp') },
};
const BIKE_SYMBOL = { source: require('../../assets/share/cycling-sticker-icon.webp'), ratio: 715 / 613 };
const CROSSFIT_SYMBOL = { source: require('../../assets/share/crossfit-sticker-icon.webp'), ratio: 983 / 711 };
// Atleta por sexo, com o fundo original ou recortado (transparente).
const CROSSFIT_ART = {
  male: { solid: require('../../assets/share/crossfit-male.webp'), clear: require('../../assets/share/crossfit-male-transparent.webp') },
  female: { solid: require('../../assets/share/crossfit-female.webp'), clear: require('../../assets/share/crossfit-female-transparent.webp') },
};
const BEACH_SYMBOL = { source: require('../../assets/share/beach-tennis-sticker-icon.webp'), ratio: 1090 / 925 };
const BEACH_ART = {
  male: { solid: require('../../assets/share/beach-tennis-male.webp'), clear: require('../../assets/share/beach-tennis-male-transparent.webp') },
  female: { solid: require('../../assets/share/beach-tennis-female.webp'), clear: require('../../assets/share/beach-tennis-female-transparent.webp') },
};
const SWIM_SYMBOL = { source: require('../../assets/share/swimming-sticker-icon.webp'), ratio: 774 / 448 };

const EFFORT_UNIT = { kcal: 'kcal', avg: 'bpm', max: 'bpm' } as const;

// Linha de calorias e FC usada por varios cartoes: so' o que o treino tem; sem nada, nao ocupa espaco.
export function EffortRow({ effort, clear }: { effort: WatchNumbers | null; clear: boolean }) {
  const items = bodyEffortStats(effort);
  if (items.length === 0) return null;
  return (
    <View style={styles.statsRow}>
      {items.map((item) => <Stat key={item.key} label={item.label} value={`${item.value} ${EFFORT_UNIT[item.key]}`} clear={clear} />)}
    </View>
  );
}

const NAVY = '#071827';
const CARD_WIDTH = 340;
const LIME = '#B1F700';

// effort = calorias e FC (null quando a aluna escolheu esconder ou o treino nao tem).
type Props = { route: RouteData; clear: boolean; photoUri?: string | null; place?: string | null; effort?: WatchNumbers | null; symbol?: boolean; athlete?: 'male' | 'female' };

function useFacts(route: RouteData) {
  const s = cardStats(route);
  return {
    date: s.date,
    distance: route.distanceKm !== null ? `${s.distance} km` : '--',
    distanceNumber: s.distance,
    pace: route.avgPaceSecondsKm !== null ? `${paceShort(route.avgPaceSecondsKm)} /km` : '--',
    time: s.time,
    elevation: s.elevation,
  };
}

function Brand({ clear }: { clear: boolean }) {
  return (
    <View style={styles.brand}>
      <Image source={require('../../assets/brand/icone-panzeri-run-para-cartao.webp')} style={styles.logo} />
      <Text style={[styles.brandText, clear && styles.shadow]}>PANZERI RUN</Text>
    </View>
  );
}

function Stat({ label, value, clear, big = false }: { label: string; value: string; clear: boolean; big?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.label, clear && styles.mutedShadow]}>{label}</Text>
      <Text style={[big ? styles.valueBig : styles.value, clear && styles.shadow]}>{value}</Text>
    </View>
  );
}

// Trajeto desenhado sem mapa (proporcao real do percurso). Sem pontos suficientes, mostra um aviso curto em vez de um desenho inventado.
function RouteLine({ route, width, height, color, strokeWidth = 5, clear }: { route: RouteData; width: number; height: number; color: string; strokeWidth?: number; clear: boolean }) {
  const pts = routeSketchPoints(route.points, width, height);
  if (!pts) return <Text style={[styles.label, clear && styles.mutedShadow]}>Sem percurso para desenhar.</Text>;
  const first = pts[0];
  return (
    <Svg width={width} height={height}>
      {clear ? <Polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="rgba(0,0,0,0.55)" strokeWidth={strokeWidth + 3} strokeLinecap="round" strokeLinejoin="round" /> : null}
      <Polyline points={pts.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={first.x} cy={first.y} r={strokeWidth + 1} fill="#FFFFFF" />
    </Svg>
  );
}

export const ExtraRunCard = React.forwardRef<View, Props & { template: RunCardTemplate }>(function ExtraRunCard({ template, route, clear, photoUri, place, effort = null, symbol = false, athlete = 'male' }, ref) {
  const f = useFacts(route);
  const frame = [styles.card, clear ? styles.cardClear : styles.cardDark];
  const attribution = route.sourceLabel?.trim() || route.attribution?.trim();
  const source = attribution ? <Text style={[styles.attribution, clear && styles.mutedShadow]}>{`FONTE: ${attribution.toUpperCase()}`}</Text> : null;

  if (template === 'stats') {
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <Brand clear={clear} />
        <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
        <Stat label="DISTÂNCIA" value={f.distance} clear={clear} big />
        <Stat label="RITMO" value={f.pace} clear={clear} big />
        <Stat label="TEMPO" value={f.time} clear={clear} big />
        <Stat label="ELEVAÇÃO" value={f.elevation} clear={clear} big />
        {bodyEffortStats(effort).map((item) => <Stat key={item.key} label={item.label} value={`${item.value} ${EFFORT_UNIT[item.key]}`} clear={clear} big />)}
        {source}
      </View>
    );
  }
  if (template === 'seals') {
    const seals = [`DISTÂNCIA ${f.distance}`, `RITMO ${f.pace}`, `TEMPO ${f.time}`, `ELEVAÇÃO ${f.elevation}`, ...bodyEffortStats(effort).map((item) => `${item.label} ${item.value} ${EFFORT_UNIT[item.key]}`)].map((text) => text.toUpperCase());
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <Brand clear={clear} />
        <View style={styles.sealRow}>
          <View style={[styles.seal, clear && styles.sealShadow]}><Text style={[styles.sealText, clear && styles.shadow]}>{f.date}</Text></View>
          {seals.map((text) => <View key={text} style={[styles.seal, clear && styles.sealShadow]}><Text style={[styles.sealText, clear && styles.shadow]}>{text}</Text></View>)}
        </View>
        {source}
      </View>
    );
  }
  if (template === 'routeNums') {
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <RouteLine route={route} width={CARD_WIDTH - 60} height={210} color={ROUTE_COLOR} strokeWidth={6} clear={clear} />
        <View style={styles.statsRow}>
          <Stat label="DIST." value={f.distance} clear={clear} />
          <Stat label="RITMO" value={paceShort(route.avgPaceSecondsKm)} clear={clear} />
          <Stat label="TEMPO" value={f.time} clear={clear} />
        </View>
        <EffortRow effort={effort} clear={clear} />
        <Brand clear={clear} />
        {source}
      </View>
    );
  }
  if (template === 'bigDist') {
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <Brand clear={clear} />
        <Text style={[styles.huge, clear && styles.shadow]}>{f.distanceNumber}<Text style={[styles.hugeUnit, clear && styles.mutedShadow]}> km</Text></Text>
        <RouteLine route={route} width={170} height={120} color={LIME} strokeWidth={5} clear={clear} />
        <View style={styles.statsRow}>
          <Stat label="RITMO" value={f.pace} clear={clear} />
          <Stat label="TEMPO" value={f.time} clear={clear} />
        </View>
        <EffortRow effort={effort} clear={clear} />
        <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
        {source}
      </View>
    );
  }
  if (template === 'routeOnly') {
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <RouteLine route={route} width={CARD_WIDTH - 50} height={280} color={ROUTE_COLOR} strokeWidth={8} clear={clear} />
        <Brand clear={clear} />
        {source}
      </View>
    );
  }
  if (template === 'startTime') {
    const clock = startClock(route);
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered, { paddingVertical: 48 }]}>
        <Text style={[styles.label, clear && styles.mutedShadow]}>HORA DE INÍCIO</Text>
        <View style={[styles.clockPill, clear && styles.sealShadow]}><Text style={[styles.clock, clear && styles.shadow]}>{clock ?? '--:--'}</Text></View>
        <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
        <Brand clear={clear} />
        {source}
      </View>
    );
  }
  if (template === 'weekday') {
    const day = weekdayLabel(route);
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered, { paddingVertical: 48 }]}>
        <View style={[styles.ticket, clear && styles.sealShadow]}>
          <Image source={require('../../assets/brand/icone-panzeri-run-para-cartao.webp')} style={styles.logo} />
          <Text style={[styles.weekday, clear && styles.shadow]}>{day?.weekday ?? '--'}</Text>
          <Text style={[styles.date, clear && styles.mutedShadow]}>{day?.dayMonth ?? ''}</Text>
        </View>
        <Text style={[styles.brandText, clear && styles.shadow]}>PANZERI RUN</Text>
        {source}
      </View>
    );
  }
  if (template === 'vertical') {
    return (
      <View ref={ref} collapsable={false} style={[...frame, { height: 360, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
        <View style={{ flex: 1, gap: 14 }}>
          <Brand clear={clear} />
          <RouteLine route={route} width={CARD_WIDTH - 130} height={220} color={ROUTE_COLOR} strokeWidth={6} clear={clear} />
          <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
        </View>
        <View style={styles.verticalCol}>
          {[['DISTÂNCIA', f.distance], ['TEMPO', f.time], ['RITMO', paceShort(route.avgPaceSecondsKm)]].map(([label, value]) => (
            <View key={label} style={styles.verticalItem}>
              <Text style={[styles.verticalText, clear && styles.shadow]} numberOfLines={1}><Text style={[styles.label, clear && styles.mutedShadow]}>{label}  </Text>{value}</Text>
            </View>
          ))}
        </View>
      </View>
    );
  }
  if (template === 'grid') {
    // PAINEL: todos os numeros que o treino tem, em duas colunas (o que nao existe nao vira caixa).
    const cells: Array<[string, string]> = [['DISTÂNCIA', f.distance], ['TEMPO', f.time], ['RITMO', f.pace]];
    if (route.elevationGainMeters !== null) cells.push(['ELEVAÇÃO', f.elevation]);
    for (const item of bodyEffortStats(effort)) cells.push([item.label, `${item.value} ${EFFORT_UNIT[item.key]}`]);
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <Brand clear={clear} />
        <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
        <View style={styles.grid}>
          {cells.map(([label, value]) => (
            <View key={label} style={[styles.cell, clear && styles.sealShadow]}><Stat label={label} value={value} clear={clear} /></View>
          ))}
        </View>
        {source}
      </View>
    );
  }
  if (template === 'effort') {
    // ESFORCO: o destaque sao as calorias (ou a FC media quando o relogio nao mandou calorias).
    const items = bodyEffortStats(effort);
    const main = items[0] ?? null;
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <Brand clear={clear} />
        <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
        {main ? (
          <View style={styles.stat}>
            <Text style={[styles.huge, clear && styles.shadow]}>{main.value}<Text style={[styles.hugeUnit, clear && styles.mutedShadow]}> {EFFORT_UNIT[main.key]}</Text></Text>
            <Text style={[styles.label, clear && styles.mutedShadow]}>{main.label}</Text>
          </View>
        ) : null}
        <View style={styles.statsRow}>
          {items.slice(1).map((item) => <Stat key={item.key} label={item.label} value={`${item.value} bpm`} clear={clear} />)}
        </View>
        <View style={styles.statsRow}>
          <Stat label="DISTÂNCIA" value={f.distance} clear={clear} />
          <Stat label="TEMPO" value={f.time} clear={clear} />
          <Stat label="RITMO" value={paceShort(route.avgPaceSecondsKm)} clear={clear} />
        </View>
        {source}
      </View>
    );
  }
  const art = sportArt(route);
  const sportSymbol = art === 'swim' ? SWIM_SYMBOL : art === 'crossfit' ? CROSSFIT_SYMBOL : art === 'beach' ? BEACH_SYMBOL : BIKE_SYMBOL;
  const athleteArt = (art === 'beach' ? BEACH_ART : CROSSFIT_ART)[athlete][clear ? 'clear' : 'solid'];
  // CrossFit e beach tennis: cartao do atleta (com versao sem fundo), sem distancia, velocidade, potencia ou cadencia.
  const athleteSport = art === 'crossfit' || art === 'beach';
  const athleteCard = template === 'crossfit' || template === 'beachTennis';
  const seeThrough = clear;
  if (template === 'athleteOnly') {
    return (
      <View ref={ref} collapsable={false} style={[styles.bikeCard, clear && styles.cardClear]}>
        <Image source={athleteArt} style={styles.bikeArt} resizeMode="contain" />
      </View>
    );
  }
  if (template === 'sportSymbol') {
    // Figurinha independente: so' o simbolo.
    return (
      <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
        <Image source={sportSymbol.source} style={{ width: 260, height: Math.round(260 / sportSymbol.ratio) }} resizeMode="contain" />
      </View>
    );
  }
  if (template === 'cycling' || template === 'bikeIndoor' || template === 'mountainBike' || template === 'swimming' || athleteCard || template === 'sportSymbolNumbers') {
    const items: Array<[string, string, string?]> = [['TEMPO', f.time]];
    if (athleteSport) {
      // CrossFit e beach tennis: so' tempo, frequencia cardiaca e calorias (sem distancia).
    } else if (art === 'swim') {
      const meters = swimMeters(route.distanceKm);
      const pace = swimPace(route.distanceKm, route.durationSec);
      if (meters) items.push(['DISTÂNCIA', meters, 'm']);
      if (pace) items.push(['RITMO MÉDIO', pace, '/100 m']);
    } else if (route.distanceKm !== null && route.distanceKm > 0) {
      items.push(['DISTÂNCIA', f.distanceNumber, 'km']);
      if (route.durationSec) { const speed = bikeSpeed(route.distanceKm, route.durationSec); items.push(['VEL. MÉDIA', speed.value, speed.unit]); }
    }
    if (art !== 'indoor' && art !== 'swim' && !athleteSport && route.elevationGainMeters !== null) items.push(['ELEVAÇÃO', String(Math.round(route.elevationGainMeters)), 'm']);
    for (const item of bodyEffortStats(effort)) items.push([item.label, item.value, EFFORT_UNIT[item.key]]);
    // Potencia e cadencia so' na bicicleta.
    if (art !== 'swim' && !athleteSport && route.powerAvgWatts) items.push(['POTÊNCIA', String(route.powerAvgWatts), 'W']);
    if (art !== 'swim' && !athleteSport && route.cadenceAvg) items.push(['CADÊNCIA', String(route.cadenceAvg), 'rpm']);
    if (template === 'sportSymbolNumbers') {
      return (
        <View ref={ref} collapsable={false} style={[...frame, styles.centered]}>
          <Image source={sportSymbol.source} style={{ width: 170, height: Math.round(170 / sportSymbol.ratio) }} resizeMode="contain" />
          <Brand clear={clear} />
          <View style={styles.bikeRow}>
            {items.map(([label, value, unit]) => <View key={label} style={styles.bikeItem}><Stat label={label} value={unit ? `${value} ${unit}` : value} clear={clear} /></View>)}
          </View>
          <Text style={[styles.date, clear && styles.mutedShadow]}>{f.date}</Text>
          {source}
        </View>
      );
    }
    return (
      <View ref={ref} collapsable={false} style={[styles.bikeCard, seeThrough && styles.cardClear]}>
        <Image source={athleteCard ? athleteArt : template === 'cycling' ? CYCLING_ART[athlete][clear ? 'clear' : 'solid'] : SPORT_ART[template as keyof typeof SPORT_ART][clear ? 'clear' : 'solid']} style={styles.bikeArt} resizeMode="contain" />
        <View style={styles.bikeStrip}>
          <View style={styles.bikeRow}>
            {items.map(([label, value, unit]) => (
              <View key={label} style={styles.bikeItem}>
                <Text style={[styles.treadmillValue, seeThrough && styles.shadow]}>{value}{unit ? <Text style={styles.treadmillUnit}> {unit}</Text> : null}</Text>
                <Text style={[styles.label, seeThrough && styles.mutedShadow]}>{label}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.date, seeThrough && styles.mutedShadow]}>{f.date}</Text>
          {source}
        </View>
      </View>
    );
  }
  if (template === 'treadmill') {
    const items: Array<[string, string, string?]> = [['DISTÂNCIA', f.distanceNumber, 'km'], ['TEMPO', f.time], ['RITMO', paceShort(route.avgPaceSecondsKm), '/km']];
    const extra = bodyEffortStats(effort);
    return (
      <View ref={ref} collapsable={false} style={[styles.treadmillCard, clear && styles.cardClear]}>
        <Image source={TREADMILL_ART[clear ? 'clear' : 'solid']} style={styles.treadmillArt} resizeMode="cover" />
        <View style={styles.treadmillStrip}>
          <Text style={[styles.treadmillTitle, clear && styles.shadow]}>CORRIDA</Text>
          <View style={styles.treadmillRow}>
            {items.map(([label, value, unit]) => (
              <View key={label} style={styles.stat}>
                <Text style={[styles.treadmillValue, clear && styles.shadow]}>{value}{unit ? <Text style={styles.treadmillUnit}> {unit}</Text> : null}</Text>
                <Text style={[styles.label, clear && styles.mutedShadow]}>{label}</Text>
              </View>
            ))}
          </View>
          {extra.length > 0 ? (
            <View style={styles.treadmillRow}>
              {extra.map((item) => (
                <View key={item.key} style={styles.stat}>
                  <Text style={[styles.treadmillValue, clear && styles.shadow]}>{item.value}<Text style={styles.treadmillUnit}> {EFFORT_UNIT[item.key]}</Text></Text>
                  <Text style={[styles.label, clear && styles.mutedShadow]}>{item.label}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {source}
        </View>
      </View>
    );
  }
  // photo (arte de Elton, 02/12/2026): a foto da aluna ao fundo, com a moldura do Panzeri Run por cima (numeros, trajeto e elevacao quando o treino tem).
  // photoEffort: a mesma moldura, com distancia, calorias e FC (a moldura comporta tres linhas; o que faltar e' completado com o tempo).
  const heart = heartRateSummary(effort);
  const distanceStat = art === 'swim'
    ? { icon: 'speedometer-outline' as const, value: swimMeters(route.distanceKm) ?? '--', unit: swimMeters(route.distanceKm) ? 'm' : undefined, caption: 'Distância' }
    : { icon: 'speedometer-outline' as const, value: f.distanceNumber, unit: route.distanceKm !== null ? 'km' : undefined, caption: 'Distância' };
  const effortStats: React.ComponentProps<typeof ShareFrame>['stats'] = [
    distanceStat,
    ...(effort?.caloriesKcal != null ? [{ icon: 'flame-outline' as const, value: String(effort.caloriesKcal), unit: 'kcal', caption: 'Calorias' }] : []),
    ...(heart ? [{ icon: 'heart-outline' as const, value: heart.value, unit: 'bpm', caption: heart.caption }] : []),
  ];
  if (effortStats.length < 3) effortStats.push({ icon: 'stopwatch-outline', value: f.time, caption: 'Tempo' });
  const profile = elevationProfilePoints(route.points, FRAME_PROFILE_BOX.width, FRAME_PROFILE_BOX.height);
  // Foto de pedal ou natacao: nome da modalidade, velocidade ou ritmo por 100 m (nunca "Corrida" nem ritmo por km).
  const bike = art && art !== 'swim' && art !== 'crossfit' && art !== 'beach' ? art : null;
  const crossfitStats: React.ComponentProps<typeof ShareFrame>['stats'] = [
    { icon: 'stopwatch-outline', value: f.time, caption: 'Tempo' },
    ...(effort?.caloriesKcal != null ? [{ icon: 'flame-outline' as const, value: String(effort.caloriesKcal), unit: 'kcal', caption: 'Calorias' }] : []),
    ...(heartRateSummary(effort) ? [{ icon: 'heart-outline' as const, value: heartRateSummary(effort)!.value, unit: 'bpm', caption: heartRateSummary(effort)!.caption }] : []),
  ];
  const speed = bike && route.distanceKm && route.durationSec ? bikeSpeed(route.distanceKm, route.durationSec) : null;
  return (
    <ShareFrame
      ref={ref}
      photoUri={photoUri ?? null}
      label={art ? SPORT_LABEL[art] : 'Corrida'}
      labelIcon={art === 'swim' ? 'water' : art === 'crossfit' ? 'barbell' : art === 'beach' ? 'tennisball' : art ? 'bicycle' : 'walk'}
      symbol={art && symbol ? sportSymbol.source : null}
      stats={athleteSport ? crossfitStats : template === 'photoEffort' ? effortStats : [
        distanceStat,
        { icon: 'stopwatch-outline', value: f.time, caption: 'Tempo' },
        art === 'swim' ? { icon: 'timer-outline' as const, value: swimPace(route.distanceKm, route.durationSec) ?? '--', unit: '/100 m', caption: 'Ritmo médio' } : bike
          ? { icon: 'timer-outline' as const, value: speed?.value ?? '--', unit: speed?.unit, caption: 'Vel. média' }
          : { icon: 'timer-outline' as const, value: paceShort(route.avgPaceSecondsKm), unit: '/km', caption: 'Ritmo médio' },
      ]}
      route={routeSketchPoints(route.points, FRAME_ROUTE_BOX.width, FRAME_ROUTE_BOX.height)}
      profile={art === 'swim' ? null : profile}
      gainText={profile && route.elevationGainMeters !== null ? `${Math.round(route.elevationGainMeters)} m` : null}
      place={place ?? null}
      source={attribution ? `FONTE: ${attribution.toUpperCase()}` : null}
    />
  );
});

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.85)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 } as const;
const styles = StyleSheet.create({
  card: { width: CARD_WIDTH, borderRadius: 24, padding: 22, gap: 14 },
  cardDark: { backgroundColor: NAVY, borderWidth: 1, borderColor: '#1E3A5F' },
  cardClear: { backgroundColor: 'transparent' },
  centered: { alignItems: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logo: { width: 26, height: 26, borderRadius: 7 },
  brandText: { color: ROUTE_COLOR, fontSize: 14, fontWeight: '800', letterSpacing: 3 },
  date: { color: '#CBD5E1', fontSize: 13, fontWeight: '700' },
  label: { color: '#CBD5E1', fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  value: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  valueBig: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  stat: { alignItems: 'center' },
  statsRow: { flexDirection: 'row', gap: 22, justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', alignSelf: 'stretch' },
  cell: { width: 140, borderWidth: 1, borderColor: 'rgba(255,255,255,0.35)', borderRadius: 14, paddingVertical: 10 },
  huge: { color: '#FFFFFF', fontSize: 72, fontWeight: '800' },
  hugeUnit: { fontSize: 28, color: '#CBD5E1' },
  sealRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  seal: { borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 18, paddingVertical: 6, paddingHorizontal: 12 },
  sealShadow: { backgroundColor: 'rgba(0,0,0,0.25)' },
  sealText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },
  clockPill: { borderWidth: 1.5, borderColor: '#FFFFFF', borderRadius: 40, paddingVertical: 10, paddingHorizontal: 28 },
  clock: { color: '#FFFFFF', fontSize: 44, fontWeight: '800', fontVariant: ['tabular-nums'] },
  ticket: { alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: '#FFFFFF', paddingVertical: 22, paddingHorizontal: 30, minWidth: 190 },
  weekday: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  verticalCol: { width: 90, height: 316, justifyContent: 'space-around', alignItems: 'center' },
  verticalItem: { width: 30, height: 100, alignItems: 'center', justifyContent: 'center' },
  verticalText: { width: 160, textAlign: 'center', color: '#FFFFFF', fontSize: 15, fontWeight: '800', transform: [{ rotate: '-90deg' }] },
  bikeCard: { width: CARD_WIDTH, overflow: 'hidden', backgroundColor: '#00122F' },
  bikeArt: { width: CARD_WIDTH, height: CARD_WIDTH },
  bikeStrip: { paddingHorizontal: 12, paddingTop: 4, paddingBottom: 14, gap: 8, alignItems: 'center' },
  bikeRow: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch', justifyContent: 'center', rowGap: 8 },
  bikeItem: { width: '33%', alignItems: 'center' },
  treadmillCard: { width: CARD_WIDTH, borderRadius: 24, overflow: 'hidden', backgroundColor: '#00173F' },
  treadmillArt: { width: CARD_WIDTH, height: Math.round((CARD_WIDTH * 985) / 900) },
  treadmillStrip: { marginTop: -30, paddingHorizontal: 16, paddingBottom: 16, gap: 8, alignItems: 'center' },
  treadmillTitle: { color: LIME, fontSize: 10, fontWeight: '800', letterSpacing: 2 },
  treadmillRow: { flexDirection: 'row', alignSelf: 'stretch', justifyContent: 'space-around' },
  treadmillValue: { color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  treadmillUnit: { fontSize: 11, color: '#CBD5E1' },
  attribution: { color: '#E2E8F0', fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  shadow: SHADOW,
  mutedShadow: { color: '#F1F5F9', ...SHADOW },
});
