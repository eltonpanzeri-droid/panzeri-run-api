import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Mapbox from '@rnmapbox/maps';
import Svg from 'react-native-svg';
import { RunnerFigureShape } from './RunnerFigureShape';
import { TerrainMapProps } from './terrainTypes';

// Replay com relevo 3D (13/12/2026, pedido de Elton): mapa do Mapbox com o terreno em volume. A chave publica vem das variaveis do build (EXPO_PUBLIC_MAPBOX_TOKEN);
// sem ela a opcao nao aparece e nada muda. A telemetria do Mapbox fica desligada.
const token = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';
export const terrainMapReady = token.length > 0;
if (terrainMapReady) {
  void Mapbox.setAccessToken(token);
  Mapbox.setTelemetryEnabled(false);
}

export function TerrainMap({ points, drawn, marker, camera, height, lineColor }: TerrainMapProps) {
  const ref = useRef<Mapbox.Camera>(null);
  const line = useMemo(() => ({ type: 'Feature' as const, properties: {}, geometry: { type: 'LineString' as const, coordinates: drawn.map((p) => [p.lon, p.lat]) } }), [drawn]);
  const lats = points.map((p) => p.lat);
  const lons = points.map((p) => p.lon);
  const bounds = { ne: [Math.max(...lons), Math.max(...lats)], sw: [Math.min(...lons), Math.min(...lats)], paddingTop: 40, paddingBottom: 40, paddingLeft: 40, paddingRight: 40 };

  useEffect(() => {
    if (camera) ref.current?.setCamera({ centerCoordinate: [camera.lon, camera.lat], heading: camera.heading, pitch: 70, zoomLevel: 15.5, animationDuration: 450, animationMode: 'linearTo' });
    else ref.current?.setCamera({ bounds, pitch: 45, heading: 0, animationDuration: 300 });
  }, [camera]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ height, borderRadius: 16, overflow: 'hidden' }} pointerEvents="none" collapsable={false}>
      <Mapbox.MapView style={StyleSheet.absoluteFill} styleURL="mapbox://styles/mapbox/satellite-streets-v12" scaleBarEnabled={false} compassEnabled={false}>
        <Mapbox.Camera ref={ref} defaultSettings={{ bounds, pitch: 45 }} />
        <Mapbox.RasterDemSource id="panzeri-dem" url="mapbox://mapbox.mapbox-terrain-dem-v1" tileSize={512} maxZoomLevel={14} />
        <Mapbox.Terrain sourceID="panzeri-dem" style={{ exaggeration: 1.6 }} />
        {drawn.length > 1 ? (
          <Mapbox.ShapeSource id="panzeri-route" shape={line}>
            <Mapbox.LineLayer id="panzeri-route-line" style={{ lineColor, lineWidth: 5, lineCap: 'round', lineJoin: 'round' }} />
          </Mapbox.ShapeSource>
        ) : null}
        {marker ? (
          <Mapbox.MarkerView coordinate={[marker.lon, marker.lat]} anchor={{ x: 0.5, y: 0.9 }} allowOverlap>
            <Svg width={44} height={44} viewBox="-4 -4 40 40"><RunnerFigureShape frame={marker.frame ?? 0} flip={marker.flip} /></Svg>
          </Mapbox.MarkerView>
        ) : null}
      </Mapbox.MapView>
    </View>
  );
}
