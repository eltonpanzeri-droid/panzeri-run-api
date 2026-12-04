import React, { useState } from 'react';
import { ScrollView, StyleProp, View, ViewStyle } from 'react-native';
import { scrollBarGeometry } from './scrollBarGeometry';

// Lista com barra de rolagem SEMPRE visivel quando ha mais conteudo (03/12/2026, pedido de Elton: no menu a aluna nao percebia as opcoes de baixo).
// A barra do sistema some sozinha no iPhone, no Android e no navegador do celular; por isso ela e' desenhada aqui, igual nas tres plataformas.
export function ScrollViewWithBar({ children, contentContainerStyle }: { children: React.ReactNode; contentContainerStyle?: StyleProp<ViewStyle> }) {
  const [viewHeight, setViewHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const [offset, setOffset] = useState(0);
  const bar = scrollBarGeometry(viewHeight, contentHeight, offset);

  return (
    <View style={{ flexShrink: 1 }}>
      <ScrollView
        contentContainerStyle={contentContainerStyle}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(event) => setViewHeight(event.nativeEvent.layout.height)}
        onContentSizeChange={(_width, height) => setContentHeight(height)}
        onScroll={(event) => setOffset(event.nativeEvent.contentOffset.y)}
      >
        {children}
      </ScrollView>
      {bar ? (
        <View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, right: 5, width: 6, borderRadius: 3, backgroundColor: '#e2e8f0' }}>
          <View style={{ position: 'absolute', left: 0, right: 0, top: bar.top, height: bar.height, borderRadius: 3, backgroundColor: '#64748b' }} />
        </View>
      ) : null}
    </View>
  );
}
