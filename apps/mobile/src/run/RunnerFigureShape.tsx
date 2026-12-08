import React from 'react';
import { Circle, G, Polyline } from 'react-native-svg';

// Corredor do replay (08/12/2026, Elton): boneco sem bola, com as pernas em movimento. Quatro quadros de passada, vista de lado, numa caixa 32 x 32
// (pes na base). Membros do lado de la' em tom escuro, para a alternancia das pernas ser visivel; contorno branco para aparecer sobre qualquer mapa.
type Limbs = { nearLeg: string; farLeg: string; nearArm: string; farArm: string };
const FRAMES: Limbs[] = [
  { nearLeg: '14,18 20,21 23,29', farLeg: '14,18 10,23 4,24', nearArm: '17,11 12,13 10,17', farArm: '17,11 22,14 25,11' },
  { nearLeg: '14,18 16,24 14,30', farLeg: '14,18 19,21 15,25', nearArm: '17,11 15,15 18,17', farArm: '17,11 18,15 22,15' },
  { nearLeg: '14,18 10,23 4,24', farLeg: '14,18 20,21 23,29', nearArm: '17,11 22,14 25,11', farArm: '17,11 12,13 10,17' },
  { nearLeg: '14,18 19,21 15,25', farLeg: '14,18 16,24 14,30', nearArm: '17,11 18,15 22,15', farArm: '17,11 15,15 18,17' },
];
export const RUNNER_FRAMES = FRAMES.length;
const NEAR = '#0B3D5C';
const FAR = '#0F766E';

// `x`,`y` = ponto do chao onde o corredor esta'; `flip` = correndo para a esquerda.
export function RunnerFigureShape({ frame, flip = false, x = 16, y = 30, color = NEAR }: { frame: number; flip?: boolean; x?: number; y?: number; color?: string }) {
  const limbs = FRAMES[((Math.floor(frame) % FRAMES.length) + FRAMES.length) % FRAMES.length];
  const parts: Array<{ points: string; color: string }> = [
    { points: limbs.farArm, color: FAR }, { points: limbs.farLeg, color: FAR },
    { points: '17,10 14,18', color }, { points: limbs.nearLeg, color }, { points: limbs.nearArm, color },
  ];
  return (
    <G transform={`translate(${x} ${y - 30}) scale(${flip ? -1 : 1} 1) translate(-16 0)`}>
      {parts.map((part, index) => <Polyline key={`o${index}`} points={part.points} fill="none" stroke="#FFFFFF" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />)}
      <Circle cx={20} cy={5.5} r={4.6} fill="#FFFFFF" />
      {parts.map((part, index) => <Polyline key={index} points={part.points} fill="none" stroke={part.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />)}
      <Circle cx={20} cy={5.5} r={3.2} fill={color} />
    </G>
  );
}
