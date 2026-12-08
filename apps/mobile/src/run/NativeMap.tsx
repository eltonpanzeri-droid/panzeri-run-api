import React from 'react';
import { RoutePoint } from './route';

// Versao web: o mapa nativo nao existe no navegador (RouteMap desenha o trajeto sem fundo). Ver NativeMap.native.tsx.
export function NativeMap(_props: { points: RoutePoint[]; drawn: RoutePoint[]; marker: { lat: number; lon: number; frame?: number; flip?: boolean } | null; height: number; lineColor: string; onReady?: () => void; camera3d?: { lat: number; lon: number; heading: number; altitude: number } | null; satellite?: boolean }): React.ReactElement | null {
  return null;
}
