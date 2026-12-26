import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline } from 'react-native-svg';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text } from '../PtText';
import { StickerId, WeekShare, durationClock, durationShort, durationText, kmText, plural, strengthWorkouts, thousands, topModalities } from './weekShareData';

// Figurinhas do resumo da semana (14/12/2026, modelos de Elton). Só o verde da logo, azul-marinho e branco. Símbolo e nome são recortes do ARQUIVO ORIGINAL da logo (nunca redesenhados).
// Cada figurinha tem a própria forma; o que está fora dela é transparente, para a aluna colar em cima de uma foto.
const LIME = '#B1F700';
const NAVY = '#06122B';
const PANEL = '#0C1D42';
const WHITE = '#FFFFFF';
export const STICKER_WIDTH = 340;

const SYMBOL = require('../../assets/brand/oficial/simbolo.png');
const NAME = require('../../assets/brand/oficial/nome.png');
const NAME_DARK = require('../../assets/brand/oficial/nome-fundo-claro.png');
const LOGO_VERTICAL = require('../../assets/brand/oficial/logo-vertical.png');

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
const SPORT_ICON: Record<string, IconName> = {
  run: 'run-fast', strength: 'dumbbell', conditioning: 'weight-lifter', bike: 'bike', swim: 'swim', walk: 'walk', tennis: 'tennis', crossfit: 'kettlebell', functional: 'kettlebell',
  soccer: 'soccer', volleyball: 'volleyball', basketball: 'basketball', martial: 'karate', pilates: 'yoga', yoga: 'yoga', dance: 'dance-ballroom', rowing: 'rowing', surf: 'surfing',
};
const sportIcon = (key: string): IconName => SPORT_ICON[key] ?? 'arm-flex';
// O halter da biblioteca vem inclinado; nos modelos de Elton ele fica deitado.
const Icon = ({ name, size, color = LIME }: { name: IconName; size: number; color?: string }) => <MaterialCommunityIcons name={name} size={size} color={color} style={name === 'dumbbell' ? { transform: [{ rotate: '-45deg' }] } : undefined} />;

const Symbol = ({ height }: { height: number }) => <Image source={SYMBOL} style={{ height, width: height * (266 / 240) }} resizeMode="contain" />;
const Name = ({ width, dark = false }: { width: number; dark?: boolean }) => <Image source={dark ? NAME_DARK : NAME} style={{ width, height: width * (117 / 900) }} resizeMode="contain" />;
const Brand = ({ symbol = 34, name = 150 }: { symbol?: number; name?: number }) => <View style={s.row}><Symbol height={symbol} /><Name width={name} /></View>;
const Title = ({ size = 24 }: { size?: number }) => <Text style={[s.title, { fontSize: size }]}>RESUMO <Text style={{ color: LIME }}>DE EVOLUÇÃO</Text></Text>;
const Underline = ({ width }: { width: number }) => <View style={{ width, height: 4, backgroundColor: LIME, borderRadius: 2, transform: [{ skewX: '-30deg' }] }} />;
const Num = ({ children, size, color = WHITE }: { children: React.ReactNode; size: number; color?: string }) => <Text style={[s.num, { fontSize: size, lineHeight: size * 1.12, color }]} numberOfLines={1}>{children}</Text>;
const Label = ({ children, size = 12, color = WHITE }: { children: React.ReactNode; size?: number; color?: string }) => <Text style={[s.label, { fontSize: size, color }]} numberOfLines={1}>{children}</Text>;
const Pill = ({ icon, label }: { icon: IconName; label: string }) => (
  <View style={[s.row, { width: 150 }]}>
    <Icon name={icon} size={20} />
    <View style={s.pill}><Text style={s.pillText} numberOfLines={1}>{label}</Text></View>
  </View>
);

/** Modo "sem fundo": painéis, etiquetas e a tabela perdem o preenchimento azul-marinho e ficam só com as bordas; o texto já tem sombra para ler sobre a foto. */
const BareCtx = React.createContext(false);
const useS = () => (React.useContext(BareCtx) ? sBare : s);

type StatRow = { icon: IconName; value: string; label: string };
function baseStats(d: WeekShare, withHeartRate = false): StatRow[] {
  return [
    { icon: 'calendar-check', value: String(d.workouts), label: plural(d.workouts, 'treino', 'treinos') },
    ...(d.minutes > 0 ? [{ icon: 'timer-outline' as IconName, value: durationText(d.minutes), label: 'tempo total' }] : []),
    ...(d.kcal != null ? [{ icon: 'fire' as IconName, value: thousands(d.kcal), label: 'kcal' }] : []),
    ...(d.runKm > 0 ? [{ icon: 'run-fast' as IconName, value: kmText(d.runKm), label: 'km' }] : []),
    // FC do relogio (15/12/2026): media do periodo e a maior maxima; so' nos modelos que comportam as linhas a mais.
    ...(withHeartRate && d.heartRate?.avg != null ? [{ icon: 'heart-pulse' as IconName, value: String(d.heartRate.avg), label: 'bpm média' }] : []),
    ...(withHeartRate && d.heartRate?.max != null ? [{ icon: 'heart-pulse' as IconName, value: String(d.heartRate.max), label: 'bpm máx' }] : []),
  ];
}

function Header({ title }: { title: string }) {
  const S = useS();
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={[S.tag, s.row]}><Symbol height={28} /><Name width={130} /></View>
      <View style={S.tag}><Text style={s.tagText}>{title}</Text></View>
    </View>
  );
}

function TotalAndSplit({ title, icon, total, unit, caption, rows }: { title: string; icon: IconName; total: string; unit: string; caption: string; rows: Array<{ key: string; label: string; value: string }> }) {
  const S = useS();
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <Header title={title} />
      <View style={[S.panel, { width: STICKER_WIDTH - 8, gap: 8 }]}>
        <View style={[s.row, { justifyContent: 'center' }]}>
          <Icon name={icon} size={38} />
          <Num size={40}>{total}{unit ? <Text style={{ color: LIME, fontSize: 24 }}> {unit}</Text> : null}</Num>
          <Text style={s.small}>{caption}</Text>
        </View>
        <View style={s.divider} />
        {rows.map((row) => (
          <View key={row.key} style={[s.row, { justifyContent: 'space-between' }]}>
            <Pill icon={sportIcon(row.key)} label={row.label} />
            <Num size={22}>{row.value}</Num>
          </View>
        ))}
      </View>
    </View>
  );
}

function VolumeChart({ d }: { d: WeekShare }) {
  const weeks = d.volume.weeks;
  const width = STICKER_WIDTH - 36;
  const height = 130;
  const max = Math.max(...weeks.map((w) => w.km), 1);
  const step = width / weeks.length;
  const points = weeks.map((w, i) => ({ x: step * i + step / 2, y: height - 14 - (w.km / max) * (height - 34), km: w.km, start: w.weekStart }));
  return (
    <View style={{ width, height: height + 16 }}>
      <Svg width={width} height={height}>
        {[0.25, 0.5, 0.75, 1].map((f) => <Line key={f} x1={0} x2={width} y1={height - 14 - f * (height - 34)} y2={height - 14 - f * (height - 34)} stroke="rgba(255,255,255,0.18)" strokeWidth={1} />)}
        <Line x1={0} x2={width} y1={height - 14} y2={height - 14} stroke="rgba(255,255,255,0.5)" strokeWidth={1} />
        <Polygon points={`${points[0].x},${height - 14} ${points.map((p) => `${p.x},${p.y}`).join(' ')} ${points[points.length - 1].x},${height - 14}`} fill={LIME} opacity={0.22} />
        <Polyline points={points.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke={LIME} strokeWidth={3} strokeLinejoin="round" />
        {points.map((p) => <Circle key={p.start} cx={p.x} cy={p.y} r={4} fill={NAVY} stroke={LIME} strokeWidth={2.5} />)}
      </Svg>
      {points.map((p) => (
        <React.Fragment key={p.start}>
          <Text style={[s.chartValue, { left: p.x - 18, top: p.y - 18 }]}>{Math.round(p.km)}</Text>
          <Text style={[s.chartAxis, { left: p.x - 20 }]}>{d.volume.unit === 'month' ? `${p.start.slice(5, 7)}/${p.start.slice(2, 4)}` : `${p.start.slice(8, 10)}/${p.start.slice(5, 7)}`}</Text>
        </React.Fragment>
      ))}
    </View>
  );
}

function Chip({ icon, value, label }: { icon: IconName; value: string; label: string }) {
  const S = useS();
  return (
    <View style={[S.panel, s.row, { gap: 14, paddingVertical: 12 }]}>
      <View style={{ alignItems: 'center', gap: 4 }}>
        <Symbol height={40} />
        <Text style={s.chipTitle}>{'RESUMO DE\nEVOLUÇÃO'}</Text>
        <Underline width={84} />
      </View>
      <View style={s.vertical} />
      <View style={{ alignItems: 'center', minWidth: 120 }}>
        <View style={s.row}><Icon name={icon} size={26} /><Num size={30}>{value}</Num></View>
        <Text style={s.chipLabel}>{label}</Text>
      </View>
    </View>
  );
}

function Body({ id, d }: { id: StickerId; d: WeekShare }) {
  const S = useS();
  switch (id) {
    case 'timeHero':
      return (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Image source={LOGO_VERTICAL} style={{ width: 170, height: 170 * (550 / 720) }} resizeMode="contain" />
          <Title size={26} />
          <Underline width={230} />
          <View style={s.row}><Icon name="timer-outline" size={88} /><Num size={76}>{durationClock(d.minutes)}</Num></View>
          <Text style={[s.title, { fontSize: 24 }]}>TEMPO DE TREINO</Text>
          <Underline width={180} />
        </View>
      );
    case 'kcalHero':
      return (
        <View style={{ alignItems: 'center' }}>
          <View style={[S.tag, s.row]}><Symbol height={34} /><Name width={150} /></View>
          <View style={s.ribbon}><Text style={s.ribbonText}>RESUMO DE EVOLUÇÃO</Text></View>
          <View style={[S.panel, s.limeBorder, { width: STICKER_WIDTH - 10, alignItems: 'center', marginTop: -6 }]}>
            <View style={s.row}><Icon name="fire" size={70} /><Num size={66}>{thousands(d.kcal ?? 0)}</Num></View>
            <Text style={[s.title, { fontSize: 19 }]}>CALORIAS NO PERÍODO</Text>
          </View>
        </View>
      );
    case 'list':
      return (
        <View style={{ alignItems: 'center', gap: 12 }}>
          <Brand symbol={46} name={190} />
          <Title size={28} />
          <Underline width={200} />
          <View style={{ gap: 10, alignSelf: 'flex-start', paddingLeft: 56 }}>
            {baseStats(d, true).map((row) => (
              <View key={row.label} style={[s.row, { gap: 14 }]}>
                <Icon name={row.icon} size={36} />
                <View style={s.vertical} />
                <Num size={34}>{row.value}{row.label === 'tempo total' ? '' : <Text style={{ fontSize: 24 }}> {row.label}</Text>}</Num>
              </View>
            ))}
          </View>
        </View>
      );
    case 'full':
      return (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <View style={[S.tag, s.row]}><Symbol height={26} /><Name width={108} /><View style={s.slash} /><Text style={s.tagText}>RESUMO DE EVOLUÇÃO</Text></View>
          <View style={[S.panel, s.whiteBorder, s.row, { width: STICKER_WIDTH - 4, justifyContent: 'space-around', gap: 2, paddingHorizontal: 6 }]}>
            {baseStats(d).map((row) => (
              <View key={row.label} style={{ alignItems: 'center' }}>
                <Icon name={row.icon} size={22} />
                <Num size={17}>{row.value}</Num>
                <Text style={s.small}>{row.label === 'km' ? 'km de corrida' : row.label}</Text>
                {row.label === 'kcal' && d.kcalPerHour ? <Text style={s.small}>{thousands(d.kcalPerHour)} kcal/h</Text> : null}
              </View>
            ))}
          </View>
          {d.heartRate?.avg != null ? (
            <View style={[s.row, { gap: 6 }]}><Icon name="heart-pulse" size={18} /><Text style={s.small}>FC média {d.heartRate.avg} bpm{d.heartRate.max != null ? ` · máx ${d.heartRate.max} bpm` : ''}</Text></View>
          ) : null}
          {topModalities(d.modalities).map((m) => (
            <View key={m.key} style={[S.panel, s.limeBorder, s.row, { width: STICKER_WIDTH - 4, justifyContent: 'space-between', paddingVertical: 6, paddingHorizontal: 10, gap: 4 }]}>
              <Pill icon={sportIcon(m.key)} label={m.label} />
              <Label>{m.workouts} {plural(m.workouts, 'treino', 'treinos')}</Label>
              {m.minutes > 0 ? <Label>{durationShort(m.minutes)}</Label> : null}
              {m.kcal != null ? <Label>{thousands(m.kcal)} kcal</Label> : null}
            </View>
          ))}
        </View>
      );
    case 'planned': {
      const planned = d.planned!;
      return (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <View style={[S.tag, s.row]}><Symbol height={26} /><Name width={108} /><View style={s.slash} /><Text style={s.tagText}>RESUMO DE EVOLUÇÃO</Text></View>
          <View style={[S.panel, s.whiteBorder, { width: STICKER_WIDTH - 4, gap: 10 }]}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <View style={s.row}><Icon name="calendar-check" size={30} /><Label size={15}>Treinos</Label></View>
              <View style={{ alignItems: 'flex-end' }}>
                <Num size={38}>{planned.done} / <Text style={{ color: LIME }}>{planned.total}</Text></Num>
                <Text style={s.small}>Realizados / Prescritos</Text>
              </View>
            </View>
            <View style={s.divider} />
            {planned.byModality.slice(0, 4).map((m) => (
              <View key={m.key} style={[s.row, { justifyContent: 'space-between' }]}>
                <Pill icon={sportIcon(m.key)} label={m.label} />
                <Num size={28}>{m.done} / <Text style={{ color: LIME }}>{m.total}</Text></Num>
              </View>
            ))}
            {planned.runKm != null && planned.runKm > 0 ? (
              <>
                <View style={s.divider} />
                <View style={[s.row, { justifyContent: 'space-between' }]}>
                  <View style={[s.row, { gap: 4 }]}><Icon name="map-marker-distance" size={24} /><Label size={12}>Quilometragem</Label></View>
                  <Num size={20}>{kmText(d.runKm)} / <Text style={{ color: LIME }}>{kmText(planned.runKm)} km</Text></Num>
                </View>
              </>
            ) : null}
          </View>
        </View>
      );
    }
    case 'table':
      return (
        <View style={S.tableBox}>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Brand symbol={34} name={150} />
            <Title size={24} />
            <Underline width={180} />
          </View>
          <View style={[S.panel, s.limeBorder, s.row, { justifyContent: 'space-between' }]}>
            <View style={s.row}><Icon name="calendar-month" size={30} /><Label size={14}>TOTAL DE TREINOS</Label></View>
            <Num size={28}>{d.workouts}</Num>
          </View>
          <View style={[s.row, { paddingHorizontal: 8 }]}>
            <Text style={[s.th, { flex: 1 }]}>MODALIDADE</Text>
            <Text style={[s.th, s.col]}>TEMPO</Text>
            {d.kcal != null ? <Text style={[s.th, s.col]}>CALORIAS</Text> : null}
          </View>
          {topModalities(d.modalities).map((m) => (
            <View key={m.key} style={[S.tr, s.row]}>
              <Icon name={sportIcon(m.key)} size={22} />
              <Text style={[s.th, { flex: 1 }]} numberOfLines={1}>{m.label.toUpperCase()}</Text>
              <Text style={[s.td, s.col]}>{m.minutes > 0 ? durationShort(m.minutes) : '-'}</Text>
              {d.kcal != null ? <Text style={[s.td, s.col]}>{m.kcal != null ? thousands(m.kcal) : '-'}</Text> : null}
            </View>
          ))}
          <View style={[S.panel, s.limeBorder, s.row, { justifyContent: 'space-around' }]}>
            {d.runKm > 0 ? <Total icon="map-marker" label="CORRIDA" value={`${kmText(d.runKm)} km`} /> : null}
            {d.kcal != null ? <Total icon="fire" label="CALORIAS" value={thousands(d.kcal)} /> : null}
            {d.minutes > 0 ? <Total icon="timer-outline" label="TEMPO" value={durationShort(d.minutes)} /> : null}
          </View>
        </View>
      );
    case 'volume':
      return (
        <View style={{ alignItems: 'center', gap: 6 }}>
          <View style={[S.tag, s.row]}><Symbol height={26} /><Name width={112} /><View style={s.slash} /><Text style={s.tagText}>VOLUME</Text></View>
          <View style={[S.panel, s.whiteBorder, { width: STICKER_WIDTH - 4, gap: 8, paddingHorizontal: 14 }]}>
            <View style={[s.row, { justifyContent: 'space-between' }]}>
              <View style={s.row}>
                <Icon name="run-fast" size={32} />
                <View><Label size={13}>Evolução do volume</Label><Text style={s.small}>{d.volume.weeks.length} {d.volume.unit === 'month' ? 'meses' : 'semanas'}</Text></View>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Num size={26} color={LIME}>{kmText(d.volume.totalKm)} km</Num>
                <Text style={s.small}>total no período</Text>
              </View>
            </View>
            <VolumeChart d={d} />
          </View>
        </View>
      );
    case 'timeSplit':
      return <TotalAndSplit title="TEMPO TOTAL DE TREINO" icon="timer-outline" total={durationText(d.minutes)} unit="" caption={'tempo total\ndo período'} rows={topModalities(d.modalities.filter((m) => m.minutes > 0)).map((m) => ({ key: m.key, label: m.label, value: durationText(m.minutes) }))} />;
    case 'kcalSplit':
      return <TotalAndSplit title="GASTO CALÓRICO" icon="fire" total={thousands(d.kcal ?? 0)} unit="kcal" caption={'gasto total\ndo período'} rows={topModalities(d.modalities.filter((m) => m.kcal != null)).map((m) => ({ key: m.key, label: m.label, value: `${thousands(m.kcal ?? 0)} kcal` }))} />;
    case 'timePill':
      return (
        <View style={[S.panel, s.whiteBorder, s.row, { padding: 6, gap: 12, borderRadius: 24 }]}>
          <View style={s.whiteCard}><Symbol height={46} /><Name width={84} dark /></View>
          <View style={{ paddingRight: 10 }}>
            <View style={s.row}><Icon name="timer-outline" size={34} color={WHITE} /><Num size={36}>{durationText(d.minutes)}</Num></View>
            <Label size={10}>TEMPO TOTAL DE TREINOS</Label>
            <Underline width={90} />
          </View>
        </View>
      );
    case 'kmBadge':
      return (
        <View style={[S.panel, s.whiteBorder, s.row, { gap: 12 }]}>
          <View style={{ alignItems: 'center', gap: 4 }}><Symbol height={54} /><Name width={92} /></View>
          <View style={s.vertical} />
          <View style={{ gap: 2 }}>
            <Title size={14} />
            <Underline width={100} />
            <View style={s.row}><Icon name="run-fast" size={34} /><Num size={38}>{kmText(d.runKm)} <Text style={{ color: LIME, fontSize: 26 }}>km</Text></Num></View>
          </View>
        </View>
      );
    case 'strip':
      return (
        <View style={[S.panel, s.whiteBorder, s.row, { width: STICKER_WIDTH - 4, gap: 8, paddingHorizontal: 10 }]}>
          <View style={{ alignItems: 'center', gap: 3 }}><Symbol height={34} /><Name width={62} /></View>
          <View style={s.vertical} />
          <View style={{ flex: 1, gap: 4 }}>
            <Title size={12} />
            <View style={[s.row, { justifyContent: 'space-between', gap: 2 }]}>
              {baseStats(d).filter((row) => row.label !== 'treinos' && row.label !== 'treino').map((row) => (
                <View key={row.label} style={[s.row, { gap: 2 }]}>
                  <Icon name={row.icon} size={16} />
                  <Num size={15}>{row.label === 'tempo total' ? durationShort(d.minutes) : row.value}{row.label === 'tempo total' ? '' : <Text style={{ fontSize: 10, color: LIME }}> {row.label}</Text>}</Num>
                </View>
              ))}
            </View>
          </View>
        </View>
      );
    case 'cardThree':
      return (
        <View style={[S.panel, s.whiteBorder, s.row, { gap: 12 }]}>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <Symbol height={48} />
            <Name width={96} />
            <Text style={s.chipTitle}>{'RESUMO DE\nEVOLUÇÃO'}</Text>
            <Underline width={84} />
          </View>
          <View style={s.vertical} />
          <View style={{ minWidth: 150 }}>
            {baseStats(d).filter((row) => row.label !== 'tempo total').map((row, index) => (
              <View key={row.label} style={[s.row, { paddingVertical: 4 }, index > 0 && s.topLine]}>
                <Icon name={row.label === 'km' ? 'map-marker' : row.label === 'kcal' ? 'fire' : 'run-fast'} size={24} />
                <Num size={26}>{row.value} <Text style={{ fontSize: 15 }}>{row.label}</Text></Num>
              </View>
            ))}
          </View>
        </View>
      );
    case 'chipKm':
      return <Chip icon="run-fast" value={`${kmText(d.runKm)} km`} label="Corrida" />;
    case 'chipStrength':
      return <Chip icon="dumbbell" value={String(strengthWorkouts(d))} label={plural(strengthWorkouts(d), 'Treino de força', 'Treinos de força')} />;
    case 'chipTime':
      return <Chip icon="timer-outline" value={durationShort(d.minutes)} label="Tempo total" />;
    case 'chipKcal':
      return <Chip icon="fire" value={thousands(d.kcal ?? 0)} label="kcal" />;
    case 'chipHr':
      return <Chip icon="heart-pulse" value={`${d.heartRate?.avg ?? 0} bpm`} label={d.heartRate?.max != null ? `FC média · máx ${d.heartRate.max}` : 'FC média'} />;
  }
}

function Total({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 2 }}>
      <Icon name={icon} size={20} />
      <Text style={s.th}>{label}</Text>
      <Num size={19}>{value}</Num>
    </View>
  );
}

/** A figurinha pronta para capturar. `background` = cartão azul-marinho com os cantos verdes; sem ele, o que está fora da figurinha fica transparente. */
export const WeekSticker = React.forwardRef<View, { id: StickerId; data: WeekShare; background: boolean; period?: string }>(function WeekSticker({ id, data, background, period }, ref) {
  return (
    <BareCtx.Provider value={!background}>
    <View ref={ref} collapsable={false} style={[s.root, background && s.background]}>
      {background ? (
        <Svg width={STICKER_WIDTH + 20} height={60} style={s.corner} pointerEvents="none">
          <Polygon points="0,0 30,0 0,40" fill={LIME} />
          <Polygon points="37,0 45,0 0,60 0,50" fill={LIME} opacity={0.55} />
        </Svg>
      ) : null}
      <Body id={id} d={data} />
      {period ? <Text style={s.period}>{period}</Text> : null}
      {data.source ? <Text style={s.source} numberOfLines={2}>FONTE: {data.source.toUpperCase()}</Text> : null}
    </View>
    </BareCtx.Provider>
  );
});

const SHADOW = { textShadowColor: 'rgba(0,0,0,0.75)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 } as const;
const s = StyleSheet.create({
  root: { width: STICKER_WIDTH + 20, padding: 10, alignItems: 'center', gap: 8 },
  background: { backgroundColor: NAVY, paddingVertical: 34, borderRadius: 18, overflow: 'hidden' },
  corner: { position: 'absolute', left: 0, top: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { color: WHITE, fontWeight: '900', fontStyle: 'italic', ...SHADOW },
  num: { fontWeight: '900', fontStyle: 'italic', paddingRight: 3, ...SHADOW },
  label: { fontWeight: '800', fontStyle: 'italic', paddingRight: 2, ...SHADOW },
  small: { color: WHITE, fontSize: 9.5, fontWeight: '600', ...SHADOW },
  panel: { backgroundColor: PANEL, borderRadius: 16, padding: 10 },
  whiteBorder: { borderWidth: 3, borderColor: WHITE },
  limeBorder: { borderWidth: 2, borderColor: LIME },
  tag: { backgroundColor: PANEL, borderWidth: 2, borderColor: WHITE, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  tagText: { color: WHITE, fontSize: 13, fontWeight: '900', fontStyle: 'italic', paddingRight: 2, ...SHADOW },
  slash: { width: 4, height: 24, backgroundColor: LIME, borderRadius: 2, transform: [{ skewX: '-20deg' }] },
  ribbon: { backgroundColor: LIME, borderRadius: 10, paddingHorizontal: 20, paddingVertical: 4, marginTop: -4, zIndex: 2 },
  ribbonText: { color: NAVY, fontSize: 18, fontWeight: '900', fontStyle: 'italic', paddingRight: 2 },
  pill: { backgroundColor: LIME, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2, flexShrink: 1, transform: [{ skewX: '-12deg' }] },
  pillText: { color: NAVY, fontSize: 13, fontWeight: '900', fontStyle: 'italic', paddingRight: 2 },
  divider: { height: 1.5, backgroundColor: 'rgba(255,255,255,0.7)' },
  vertical: { width: 2, alignSelf: 'stretch', minHeight: 28, backgroundColor: LIME },
  topLine: { borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.45)' },
  chipTitle: { color: WHITE, fontSize: 13, lineHeight: 15, textAlign: 'center', fontWeight: '900', fontStyle: 'italic', ...SHADOW },
  chipLabel: { color: WHITE, fontSize: 14, fontWeight: '600', ...SHADOW },
  whiteCard: { backgroundColor: WHITE, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 10, alignItems: 'center', gap: 4 },
  tableBox: { width: STICKER_WIDTH - 4, backgroundColor: NAVY, borderRadius: 18, padding: 10, gap: 7 },
  th: { color: WHITE, fontSize: 11, fontWeight: '900', ...SHADOW },
  td: { color: WHITE, fontSize: 15, fontWeight: '900', fontStyle: 'italic', ...SHADOW },
  col: { width: 74, textAlign: 'center' },
  tr: { backgroundColor: PANEL, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 7 },
  chartValue: { position: 'absolute', width: 36, textAlign: 'center', color: WHITE, fontSize: 11, fontWeight: '900', ...SHADOW },
  chartAxis: { position: 'absolute', bottom: 0, width: 40, textAlign: 'center', color: WHITE, fontSize: 8.5, fontWeight: '600', ...SHADOW },
  period: { color: '#FFFFFF', fontSize: 8.5, fontWeight: '700', letterSpacing: 0.6, textAlign: 'center', ...SHADOW },
  source: { color: '#DBDFE6', fontSize: 9, fontWeight: '700', letterSpacing: 0.6, textAlign: 'center', ...SHADOW },
});
const sBare = StyleSheet.create({
  panel: { backgroundColor: 'transparent', borderRadius: 16, padding: 10 },
  tag: { backgroundColor: 'transparent', borderWidth: 2, borderColor: WHITE, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 5 },
  tableBox: { width: STICKER_WIDTH - 4, backgroundColor: 'transparent', borderRadius: 18, padding: 10, gap: 7 },
  tr: { backgroundColor: 'transparent', borderBottomWidth: 1, borderBottomColor: 'rgba(255,255,255,0.45)', paddingHorizontal: 8, paddingVertical: 7 },
});
