// 14/12/2026 (ordem de Elton): na sincronizacao usar o MAXIMO que cada empresa permite; o que for mais antigo o aluno envia por arquivo. Textos de autorizacao, periodos e o aviso
// "revise sua autorizacao" mudam JUNTOS por esta chave, ligada depois que as lojas aprovarem o build (antes disso ninguem para de sincronizar). Trocar a chave exige reiniciar a API.
export const extendedHistory = (): boolean => process.env.EXTENDED_HISTORY_ENABLED === 'true';
export const appleHistoryDays = (): number => (extendedHistory() ? 7300 : 1095);
export const hubHistoryDays = (provider: string): number => (!extendedHistory() ? 30 : provider === 'coros' ? 90 : provider === 'zepp' ? 1080 : 30);
export const ZEPP_HISTORY_WINDOWS = 36; // 36 janelas de 30 dias (o limite por pedido da Zepp)
