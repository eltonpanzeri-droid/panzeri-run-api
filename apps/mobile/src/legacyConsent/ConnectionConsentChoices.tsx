import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../PtText';
import { PRColors } from '../../theme/tokens';
import { savePendingPurposeGrants, takePendingPurposeGrants } from '../integrations/pendingPurposeGrants';

// 15/12/2026 (decisao de Elton de 31/10, "faz logo"): na Wahoo as autorizacoes do Atlas e do percurso GPS tambem sao pedidas NA TELA DA CONEXAO, desmarcadas, cada uma com o texto e a versao proprios
// (os mesmos que o cartao pos-conexao mostra). O servidor so' aceita a decisao depois de conectada a conta, entao a escolha fica guardada no aparelho e e' enviada, uma por vez, quando a conexao fica ativa.
// Nada e' concedido sem o aceite marcado; quem nao marcar continua vendo os cartoes de antes, abaixo da conexao.
interface Screen { version: string; title: string; paragraphs: string[]; checkboxText: string; buttonLabel: string }
interface Doc { purposeHashes: Record<string, string>; optionalPurposes: Array<{ id: string; screen?: Screen }> }
export const WAHOO_CONNECTION_CHOICES = ['ai_external', 'route_gps'] as const;
type ChoiceId = (typeof WAHOO_CONNECTION_CHOICES)[number];

export function useLegacyDocument(provider: string, apiUrl: string, accessToken: string): Doc | null {
  const [doc, setDoc] = useState<Doc | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`${apiUrl}/legacy-consent/${provider}`, { headers: { Authorization: `Bearer ${accessToken}` } })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { document?: Doc } | null) => { if (alive && body?.document) setDoc(body.document); })
      .catch(() => { /* sem o texto na tela, a conexao segue sem as caixas e os cartoes de depois continuam */ });
    return () => { alive = false; };
  }, [provider, apiUrl, accessToken]);
  return doc;
}

export function ConnectionConsentChoices({ doc, wanted, onChange }: { doc: Doc | null; wanted: Record<string, boolean>; onChange: (next: Record<string, boolean>) => void }) {
  if (!doc) return null;
  const items = WAHOO_CONNECTION_CHOICES.map((id) => ({ id, screen: doc.optionalPurposes.find((option) => option.id === id)?.screen })).filter((item): item is { id: ChoiceId; screen: Screen } => Boolean(item.screen));
  if (items.length === 0) return null;
  return (
    <View style={styles.wrap}>
      <Text style={styles.title}>Autorizações opcionais (você pode mudar depois)</Text>
      {items.map(({ id, screen }) => (
        <View key={id} style={{ gap: 6 }}>
          <Text style={styles.label}>{screen.title}</Text>
          {screen.paragraphs.map((paragraph, index) => <Text key={index} style={styles.hint}>{paragraph}</Text>)}
          <Pressable style={styles.check} onPress={() => onChange({ ...wanted, [id]: !wanted[id] })} accessibilityRole="checkbox" accessibilityState={{ checked: wanted[id] === true }}>
            <View style={[styles.box, wanted[id] === true && styles.boxOn]}>{wanted[id] === true ? <Text style={styles.tick}>✓</Text> : null}</View>
            <Text style={[styles.checkLabel, { flex: 1 }]}>{screen.checkboxText}</Text>
          </Pressable>
        </View>
      ))}
    </View>
  );
}

export const saveWantedLegacyChoices = (provider: string, wanted: Record<string, boolean>) => savePendingPurposeGrants(provider, WAHOO_CONNECTION_CHOICES.filter((id) => wanted[id] === true));

// Conexao ativa: envia o que a aluna marcou na tela da conexao. Devolve quantas autorizacoes foram registradas.
export async function grantPendingLegacyChoices(provider: 'wahoo', apiUrl: string, accessToken: string): Promise<number> {
  const pending = await takePendingPurposeGrants(provider);
  if (pending.length === 0) return 0;
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` };
  let doc: Doc | undefined;
  try {
    const response = await fetch(`${apiUrl}/legacy-consent/${provider}`, { headers });
    if (response.ok) doc = ((await response.json()) as { document: Doc }).document;
  } catch { /* a aluna autoriza depois, no cartao */ }
  if (!doc) return 0;
  let granted = 0;
  for (const id of pending) {
    const screen = doc.optionalPurposes.find((option) => option.id === id)?.screen;
    if (!screen || !(WAHOO_CONNECTION_CHOICES as readonly string[]).includes(id)) continue;
    try {
      const response = await fetch(`${apiUrl}/legacy-consent/${provider}/${id === 'route_gps' ? 'route' : 'atlas'}`, {
        method: 'POST', headers, body: JSON.stringify({ grant: true, acknowledged: true, consentVersion: screen.version, consentTextHash: doc.purposeHashes[id] }),
      });
      if (response.ok) granted += 1;
    } catch { /* idem */ }
  }
  return granted;
}

const styles = StyleSheet.create({
  wrap: { gap: 12, paddingVertical: 4 },
  title: { color: '#06122B', fontSize: 15, fontWeight: '800' },
  label: { color: '#06122B', fontSize: 14, fontWeight: '800' },
  hint: { color: '#475569', fontSize: 13, lineHeight: 18 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 4 },
  checkLabel: { color: '#06122B', fontSize: 13, fontWeight: '600' },
  box: { width: 22, height: 22, borderRadius: 5, borderWidth: 2, borderColor: PRColors.slate, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  boxOn: { backgroundColor: PRColors.ocean, borderColor: PRColors.ocean },
  tick: { color: '#ffffff', fontWeight: '900', fontSize: 14 },
});
