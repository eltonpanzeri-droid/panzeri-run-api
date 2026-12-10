// Teste de 3 km na semana (10/12/2026, desenho de Elton): a pergunta antes de gerar, o "Saiba mais" e o destaque do cartao do teste.
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from '../PtText';
import { TEST_LEARN_MORE } from './texts';

export const TEST_COLOR = '#6d28d9';

export interface TestOffer { ask: boolean; reason: 'sem_teste' | 'vencido' | null; lastTestDate: string | null }

const box = { borderWidth: 1, borderColor: '#d6dee6', borderRadius: 10, padding: 12 } as const;
const primary = { backgroundColor: TEST_COLOR, borderRadius: 10, paddingVertical: 12, alignItems: 'center' as const };
const secondary = { borderWidth: 1, borderColor: TEST_COLOR, borderRadius: 10, paddingVertical: 12, alignItems: 'center' as const };

export function TestLearnMore() {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <View style={{ gap: 8 }}>
      {TEST_LEARN_MORE.map((item) => (
        <Pressable key={item.title} style={box} onPress={() => setOpen(open === item.title ? null : item.title)} accessibilityRole="button" accessibilityState={{ expanded: open === item.title }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ flex: 1, fontWeight: '700', color: '#071827' }}>{item.title}</Text>
            <Ionicons name={open === item.title ? 'chevron-up' : 'chevron-down'} size={18} color={TEST_COLOR} />
          </View>
          {open === item.title ? <Text style={{ marginTop: 6, color: '#4a5560', lineHeight: 20 }}>{item.body}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}

export function TestOfferModal({ offer, onAnswer, onCancel }: { offer: TestOffer | null; onAnswer: (include: boolean) => void; onCancel: () => void }) {
  const [more, setMore] = useState(false);
  if (!offer) return null;
  const date = offer.lastTestDate ? offer.lastTestDate.split('-').reverse().join('/') : '';
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <View style={{ flex: 1, backgroundColor: 'rgba(7,24,39,0.55)', justifyContent: 'center', padding: 16 }}>
        <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 16, maxHeight: '90%' }}>
          <ScrollView contentContainerStyle={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Ionicons name="stopwatch-outline" size={24} color={TEST_COLOR} />
              <Text style={{ flex: 1, fontSize: 17, fontWeight: '800', color: '#071827' }}>Teste de 3 km</Text>
            </View>
            <Text style={{ color: '#071827', lineHeight: 21 }}>
              {offer.reason === 'vencido' ? `Seu teste físico de referência é de ${date}, há mais de 6 meses.` : 'Você ainda não tem um teste físico de referência.'}
              {' '}Quer que eu inclua um teste de 3 km na sua semana de treinos? Ele entra no lugar de um dos seus treinos de corrida.
            </Text>
            <Pressable style={primary} onPress={() => onAnswer(true)} accessibilityRole="button"><Text style={{ color: '#fff', fontWeight: '800' }}>Sim, pode adicionar</Text></Pressable>
            <Pressable style={secondary} onPress={() => onAnswer(false)} accessibilityRole="button"><Text style={{ color: TEST_COLOR, fontWeight: '800' }}>Não, prefiro esperar</Text></Pressable>
            <Pressable onPress={() => setMore((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: more }}>
              <Text style={{ color: TEST_COLOR, textDecorationLine: 'underline', textAlign: 'center', paddingVertical: 6 }}>Saiba mais</Text>
            </Pressable>
            {more ? <TestLearnMore /> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// Faixa do cartao do teste. "canAct" = ainda sem registro e sem atividade do relogio.
export function TestSessionBanner({ canAct, onCancel, onRegister }: { canAct: boolean; onCancel: () => void; onRegister: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <View style={{ gap: 8, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: TEST_COLOR, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 }}>
        <Ionicons name="stopwatch" size={20} color="#fff" />
        <Text style={{ flex: 1, color: '#fff', fontWeight: '800' }}>TESTE FÍSICO · 3 km</Text>
      </View>
      <Pressable onPress={onRegister} accessibilityRole="button" style={secondary}>
        <Text style={{ color: TEST_COLOR, fontWeight: '800' }}>Registrar o resultado do teste</Text>
      </Pressable>
      {canAct ? (
        confirming ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable style={[secondary, { flex: 1, borderColor: '#b91c1c' }]} onPress={onCancel} accessibilityRole="button"><Text style={{ color: '#b91c1c', fontWeight: '800' }}>Sim, cancelar</Text></Pressable>
            <Pressable style={[secondary, { flex: 1 }]} onPress={() => setConfirming(false)} accessibilityRole="button"><Text style={{ color: TEST_COLOR }}>Manter</Text></Pressable>
          </View>
        ) : (
          <Pressable onPress={() => setConfirming(true)} accessibilityRole="button"><Text style={{ color: '#b91c1c', textAlign: 'center', textDecorationLine: 'underline' }}>Cancelar o teste</Text></Pressable>
        )
      ) : null}
    </View>
  );
}
