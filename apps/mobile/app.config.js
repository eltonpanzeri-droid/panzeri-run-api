// Configuracao dinamica (01/12/2026). Parte do app.json e SO' acrescenta a chave do Google Maps (Maps SDK for Android) quando a variavel GOOGLE_MAPS_ANDROID_API_KEY existe no build (segredo do EAS).
// A chave NUNCA fica escrita no repositorio. Sem a variavel, nada muda: o Android continua desenhando so' o trajeto, sem mapa de fundo.
module.exports = ({ config }) => {
  const key = (process.env.GOOGLE_MAPS_ANDROID_API_KEY || '').trim();
  if (!key) return { ...config, extra: { ...config.extra, googleMapsAndroid: false } };
  return {
    ...config,
    android: { ...config.android, config: { ...(config.android && config.android.config), googleMaps: { apiKey: key } } },
    extra: { ...config.extra, googleMapsAndroid: true },
  };
};
