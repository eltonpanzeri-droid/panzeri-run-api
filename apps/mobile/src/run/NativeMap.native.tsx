import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import Svg from 'react-native-svg';
import { RoutePoint } from './route';
import { RunnerFigureShape } from './RunnerFigureShape';

// Mapa nativo (Apple Mapas no iPhone). 22/11/2026: separado em arquivo `.native` porque `react-native-maps` nao existe na web e quebrava a compilacao do PWA (deploys do panzeri-run-app falharam). Na web vale NativeMap.tsx (nunca usado).
export function NativeMap({ points, drawn, marker, height, lineColor, onReady, camera3d = null, satellite = false }: { points: RoutePoint[]; drawn: RoutePoint[]; marker: { lat: number; lon: number; frame?: number; flip?: boolean } | null; height: number; lineColor: string; onReady?: () => void; camera3d?: { lat: number; lon: number; heading: number; altitude: number } | null; satellite?: boolean }) {
  const ref = useRef<MapView>(null);
  const coordinates = useMemo(() => points.map((p) => ({ latitude: p.lat, longitude: p.lon })), [points]);
  const drawnCoordinates = useMemo(() => drawn.map((p) => ({ latitude: p.lat, longitude: p.lon })), [drawn]);
  const fit = useCallback(() => {
    ref.current?.fitToCoordinates(coordinates, { edgePadding: { top: 40, right: 40, bottom: 40, left: 40 }, animated: false });
  }, [coordinates]);
  useEffect(() => { fit(); }, [fit]);
  // Replay em 3D (01/12/2026): camera inclinada seguindo o corredor (altitude para o Apple Maps, zoom para o Google Maps). Ao sair do 3D (ou ao fim do replay), volta ao enquadramento do percurso inteiro.
  const was3d = useRef(false);
  useEffect(() => {
    if (camera3d) {
      was3d.current = true;
      ref.current?.animateCamera({ center: { latitude: camera3d.lat, longitude: camera3d.lon }, heading: camera3d.heading, pitch: 55, altitude: camera3d.altitude, zoom: 16 }, { duration: 450 });
    } else if (was3d.current) {
      was3d.current = false;
      ref.current?.animateCamera({ pitch: 0, heading: 0 }, { duration: 300 });
      setTimeout(fit, 350);
    }
  }, [camera3d, fit]);
  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden' }} pointerEvents="none" collapsable={false}>
      <MapView
        ref={ref} style={StyleSheet.absoluteFill} mapType={satellite && Platform.OS === 'ios' ? 'hybridFlyover' : 'standard'} userInterfaceStyle="dark" scrollEnabled={false} zoomEnabled={false} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}
        showsUserLocation={false} onMapReady={() => { fit(); setTimeout(() => onReady?.(), 1500); }} onMapLoaded={() => { fit(); setTimeout(() => onReady?.(), 500); }}
        initialRegion={{ latitude: coordinates[0].latitude, longitude: coordinates[0].longitude, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
      >
        <Polyline coordinates={drawnCoordinates} strokeColor={lineColor} strokeWidth={5} lineCap="round" lineJoin="round" />
        {marker ? (
          <Marker coordinate={{ latitude: marker.lat, longitude: marker.lon }} anchor={{ x: 0.5, y: 0.9 }}>
            <Svg width={44} height={44} viewBox="-4 -4 40 40"><RunnerFigureShape frame={marker.frame ?? 0} flip={marker.flip} /></Svg>
          </Marker>
        ) : null}
      </MapView>
    </View>
  );
}
