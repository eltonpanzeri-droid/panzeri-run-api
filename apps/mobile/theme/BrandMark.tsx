import React from 'react';
import { Image } from 'react-native';

// Simbolo oficial (14/12/2026), recortado do arquivo original: identidade-visual-panzeri-run/00-logo-oficial/.
// Imagem, nunca redesenhada nem recolorida; usar sobre fundo escuro.
export function BrandMark({
  size = 32,
  decorative = true,
  accessibilityLabel,
}: {
  size?: number;
  /** true (padrao) esconde do leitor de tela. */
  decorative?: boolean;
  accessibilityLabel?: string;
}) {
  return (
    <Image
      source={require('../assets/brand/oficial/simbolo.png')}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessible={!decorative}
      accessibilityLabel={decorative ? undefined : accessibilityLabel}
    />
  );
}
