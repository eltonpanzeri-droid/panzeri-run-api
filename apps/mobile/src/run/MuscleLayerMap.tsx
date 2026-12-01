import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import type { BodyGroup } from './bodyMap';
import { BODY_VIEW_ASPECT, RUNNER_ASPECT, layerOpacities } from './muscleLayers';
import { MUSCLE_LAYER_ASSETS, LayerSex, LayerView } from './muscleMapAssets';

// Mapa muscular em camadas (01/12/2026): a imagem-base (corpo translucido) e, por cima, a camada transparente de cada musculo trabalhado, com a opacidade da intensidade.
// Todas as camadas de uma vista tem o mesmo tamanho da base e ficam empilhadas no mesmo lugar. Imagens feitas por Elton a partir das ilustracoes aprovadas; nada e' redesenhado no app.
function Stack({ sex, view, opacities, width, aspect }: { sex: LayerSex; view: LayerView; opacities: Record<string, number>; width: number; aspect: number }) {
  const assets = MUSCLE_LAYER_ASSETS[sex][view];
  const height = width / aspect;
  return (
    <View style={{ width, height }}>
      <Image source={assets.base} style={[styles.layer, { width, height }]} resizeMode="contain" />
      {Object.entries(opacities).map(([id, opacity]) => (assets[id] && opacity > 0 ? <Image key={id} source={assets[id]} style={[styles.layer, { width, height, opacity }]} resizeMode="contain" /> : null))}
    </View>
  );
}

// Frente e costas lado a lado. `counts` = exercicios por grupo (strengthShareData); `width` = largura total das duas vistas.
export function LayerBodyMap({ counts, sex, width }: { counts: Partial<Record<BodyGroup, number>>; sex: LayerSex; width: number }) {
  const opacities = layerOpacities(counts);
  const each = Math.floor((width - 8) / 2);
  return (
    <View style={styles.pair} accessibilityLabel="Corpo de frente e de costas com os músculos trabalhados em destaque">
      <Stack sex={sex} view="front" opacities={opacities.front} width={each} aspect={BODY_VIEW_ASPECT} />
      <Stack sex={sex} view="back" opacities={opacities.back} width={each} aspect={BODY_VIEW_ASPECT} />
    </View>
  );
}

// Corredor/corredora (Fortalecimento para corredores): base + camada com os musculos da corrida acesos.
export function LayerRunner({ sex, width }: { sex: LayerSex; width: number }) {
  return (
    <View accessibilityLabel="Corredor com os músculos da corrida em destaque">
      <Stack sex={sex} view="running" opacities={{ active: 1 }} width={width} aspect={RUNNER_ASPECT} />
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  pair: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
});
