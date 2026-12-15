// 15/12/2026: a biblioteca de mapa (Mapbox) traz a permissao ACCESS_WIFI_STATE, e o Android entao passa a EXIGIR Wi-Fi no aparelho: a Google Play tirou 653 aparelhos
// (celulares e tablets sem Wi-Fi) da 1.0.8. Declarar o recurso como NAO obrigatorio devolve esses aparelhos; o Panzeri Run nao depende de Wi-Fi (usa a rede movel normalmente).
const { withAndroidManifest } = require('expo/config-plugins');

module.exports = function withWifiOptional(config) {
  return withAndroidManifest(config, (c) => {
    const manifest = c.modResults.manifest;
    const features = manifest['uses-feature'] ?? [];
    const existing = features.find((f) => f.$['android:name'] === 'android.hardware.wifi');
    if (existing) existing.$['android:required'] = 'false';
    else features.push({ $: { 'android:name': 'android.hardware.wifi', 'android:required': 'false' } });
    manifest['uses-feature'] = features;
    return c;
  });
};
