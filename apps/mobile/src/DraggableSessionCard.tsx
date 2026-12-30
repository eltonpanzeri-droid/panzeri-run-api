import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Text, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { dayAtY } from './weekDrag';
import { setAppScrollLocked } from './appScroll';

type Measurable = { measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void };

// 14/12/2026: so' arrasta depois de segurar HOLD_MS parado (antes, rolar a tela com o dedo sobre o botao ja' movia o treino).
const HOLD_MS = 350;
const HOLD_TOLERANCE = 10;

// Arrastar de verdade (04/12/2026, ordem de Elton): a aluna segura o botao "Arrastar" do cartao e leva o treino ate' o dia. Vale no PWA (dedo ou mouse) e no aplicativo.
export function DraggableSessionCard({ enabled, color, dayRefs, canDrop, onDragState, onDrop, children }: {
  enabled: boolean;
  color: string;
  dayRefs: React.MutableRefObject<Record<string, unknown>>;
  canDrop: (iso: string) => boolean;
  onDragState: (state: { overIso: string | null } | null) => void;
  onDrop: (iso: string) => void;
  children: (handle: React.ReactNode) => React.ReactNode;
}) {
  const translateY = useRef(new Animated.Value(0)).current;
  const rects = useRef<Array<{ iso: string; top: number; height: number }>>([]);
  const [dragging, setDragging] = useState(false);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout> | null; armed: boolean }>({ timer: null, armed: false });
  // O PanResponder e' criado uma vez; as propriedades mais novas chegam por esta referencia.
  const latest = useRef({ canDrop, onDragState, onDrop });
  latest.current = { canDrop, onDragState, onDrop };

  const responder = useMemo(() => {
    const target = (y: number) => {
      const iso = dayAtY(rects.current, y);
      return iso && latest.current.canDrop(iso) ? iso : null;
    };
    const cancelHold = () => {
      if (hold.current.timer) clearTimeout(hold.current.timer);
      hold.current.timer = null;
    };
    const finish = () => {
      cancelHold();
      hold.current.armed = false;
      translateY.setValue(0);
      setDragging(false);
      latest.current.onDragState(null);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onShouldBlockNativeResponder: () => true,
      onPanResponderGrant: () => {
        cancelHold();
        hold.current.armed = false;
        hold.current.timer = setTimeout(() => {
          hold.current.timer = null;
          hold.current.armed = true;
          rects.current = [];
          for (const [iso, node] of Object.entries(dayRefs.current)) {
            (node as Measurable | null)?.measureInWindow((_x, top, _width, height) => rects.current.push({ iso, top, height }));
          }
          setDragging(true);
          latest.current.onDragState({ overIso: null });
        }, HOLD_MS);
      },
      onPanResponderMove: (_, g) => {
        if (!hold.current.armed) {
          if (Math.abs(g.dy) > HOLD_TOLERANCE || Math.abs(g.dx) > HOLD_TOLERANCE) cancelHold();
          return;
        }
        translateY.setValue(g.dy);
        latest.current.onDragState({ overIso: target(g.moveY) });
      },
      onPanResponderRelease: (_, g) => {
        const iso = hold.current.armed && Math.abs(g.dy) > 8 ? target(g.moveY) : null;
        finish();
        if (iso) latest.current.onDrop(iso);
      },
      onPanResponderTerminate: finish,
    });
  }, [dayRefs, translateY]);

  // Enquanto o treino esta preso ao dedo, a tela principal nao rola (30/12/2026): era isso que fazia a tela "fugir" durante o arrasto.
  useEffect(() => {
    if (!dragging) return undefined;
    setAppScrollLocked(true);
    return () => setAppScrollLocked(false);
  }, [dragging]);

  // Cartao desmontado ou que deixou de poder mover durante a espera: o temporizador nao pode disparar depois (o destaque ficaria preso).
  useEffect(() => () => {
    if (hold.current.timer) clearTimeout(hold.current.timer);
    hold.current = { timer: null, armed: false };
  }, [enabled]);

  const webHandle = Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', cursor: 'grab' } as unknown as ViewStyle) : null;
  const handle = enabled ? (
    <View {...responder.panHandlers} style={[{ minWidth: 56, minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }, webHandle]} accessibilityLabel="Segure e arraste o treino para outro dia">
      <Ionicons name="move" size={22} color={color} />
      <Text selectable={false} style={{ fontSize: 11, color, fontWeight: '700' }}>{dragging ? 'Solte no dia' : 'Segure'}</Text>
    </View>
  ) : null;

  return (
    <Animated.View style={{ transform: [{ translateY }], zIndex: dragging ? 20 : 0, elevation: dragging ? 8 : 0, opacity: dragging ? 0.9 : 1 }}>
      {children(handle)}
    </Animated.View>
  );
}
