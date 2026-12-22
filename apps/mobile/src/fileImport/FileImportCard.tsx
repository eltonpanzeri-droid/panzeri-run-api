import React, { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../PtText';
import { RunConsentCard } from '../run/RunConsentCard';
import { InputFile, MAX_INNER_ZIP_BYTES, confirmDestructive, pickFiles } from './pickFiles';
import { PickedFile, isActivityName, isSummaryName, listZipActivities } from './zip';

// Importar historico (13/12/2026; no aplicativo das lojas desde a 1.0.8, 14/12/2026). Um arquivo por requisicao, em sequencia.
const FALLBACKS = [
  { id: 'corrida', label: 'Corrida' },
  { id: 'caminhada', label: 'Caminhada' },
  { id: 'bike', label: 'Bicicleta' },
  { id: 'outra', label: 'Outra atividade' },
];

// 14/12/2026 (Elton): a sincronizacao traz o que a empresa permite; o periodo anterior o aluno pede a empresa e envia aqui. So' o formato importa (FIT, GPX, TCX, ZIP).
const HOW_TO_ASK = [
  { company: 'Strava', steps: 'No site strava.com: Configurações → Minha conta → Baixar sua conta → Solicitar. O Strava envia um ZIP por e-mail. Envie o ZIP inteiro.' },
  { company: 'Garmin', steps: 'No site da sua conta Garmin: Gerenciamento de dados → Exportar seus dados. A Garmin envia um ZIP por e-mail. Se for muito grande, envie pelo navegador de um computador.' },
  { company: 'COROS', steps: 'No computador, no COROS Training Hub: Lista de atividades → Exportar dados → FIT ou TCX. O arquivo chega por e-mail.' },
  { company: 'Polar', steps: 'No site Polar Flow, abra cada treino e use Exportar (FIT, TCX ou GPX).' },
  { company: 'Suunto', steps: 'No aplicativo Suunto, abra o treino, toque nos três pontos e exporte em FIT (o mais completo).' },
  { company: 'Outros', steps: 'Procure no aplicativo ou no site a opção de exportar os treinos em FIT, TCX ou GPX.' },
];

interface Summary { total: number; done: number; imported: number; already: number; notWorkout: number; failed: string[]; finished: boolean; stopped: string | null; sheet?: string; returned: string[] }

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function FileImportCard({ accessToken, apiUrl }: { accessToken: string; apiUrl: string }) {
  const [open, setOpen] = useState(false);
  // 22/12/2026 (Elton): o passo a passo de como pedir o arquivo fica ABERTO, e antes de enviar o aluno confere quantos treinos foram encontrados.
  const [help, setHelp] = useState(true);
  const [pending, setPending] = useState<{ files: InputFile[]; picked: PickedFile[]; rejected: string[] } | null>(null);
  const [allowed, setAllowed] = useState(false);
  const [fallback, setFallback] = useState('corrida');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteMessage, setDeleteMessage] = useState<string | null>(null);
  const cancel = useRef(false);
  const auth = { Authorization: `Bearer ${accessToken}` };

  const send = async (files: InputFile[], picked: PickedFile[], rejected: string[]) => {
    cancel.current = false;
    setBusy(true);
    const state: Summary = { total: 0, done: 0, imported: 0, already: 0, notWorkout: 0, failed: [...rejected], finished: false, stopped: null, returned: [] };
    const dates: string[] = [];
    const publish = () => setSummary({ ...state, failed: [...state.failed] });
    try {
      // a planilha do Strava vai por ultimo: ela completa os treinos que os arquivos acabaram de criar
      const sheets = picked.filter((item) => isSummaryName(item.name));
      const activities = picked.filter((item) => !isSummaryName(item.name));
      state.total = activities.length;
      publish();
      const tz = -new Date().getTimezoneOffset();
      for (const item of activities) {
        if (cancel.current) { state.stopped = 'Envio interrompido por você.'; break; }
        try {
          const body = await item.read();
          let response: Response | null = null;
          for (let attempt = 0; attempt < 4; attempt += 1) {
            try {
              response = await fetch(`${apiUrl}/me/file-import/activities?tz=${tz}&fallback=${fallback}`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/octet-stream' }, body: body as BodyInit });
            } catch {
              response = null;
            }
            if (response && response.status !== 429 && response.status < 500) break;
            await wait(response?.status === 429 ? 20_000 : 3_000);
          }
          if (!response) { state.stopped = 'A conexão caiu. Envie os mesmos arquivos de novo: o que já entrou não se repete.'; break; }
          if (response.status === 401) { state.stopped = 'Sua sessão expirou. Entre de novo e envie os mesmos arquivos: o que já entrou não se repete.'; break; }
          if (response.status === 403) { state.stopped = 'A importação não está autorizada.'; break; }
          const result = response.ok ? ((await response.json()) as { status: string; date?: string; code?: string; message?: string; returnedAfterExclusion?: boolean }) : null;
          if (result?.status === 'imported') { state.imported += 1; if (result.date) dates.push(result.date); if (result.returnedAfterExclusion && result.date) state.returned.push(result.date); }
          else if (result?.status === 'already_there') state.already += 1;
          // exportacoes trazem muitos arquivos que nao sao treinos (monitoramento diario): so' contamos
          else if (result?.code === 'no_activity') state.notWorkout += 1;
          else state.failed.push(`${item.name}: ${result?.message ?? 'não foi possível enviar.'}`);
        } catch (error) {
          state.failed.push(`${item.name}: ${(error as Error).message || 'não foi possível ler o arquivo.'}`);
        }
        state.done += 1;
        publish();
      }
      for (const sheet of sheets) {
        if (cancel.current || state.stopped) break;
        try {
          const response = await fetch(`${apiUrl}/me/file-import/strava-summary`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/octet-stream' }, body: (await sheet.read()) as BodyInit });
          const result = (await response.json().catch(() => null)) as { status?: string; completed?: number; created?: number; unmatched?: number; dates?: string[]; returned?: string[]; message?: string } | null;
          if (response.ok && result?.status === 'done') {
            state.sheet = `Planilha do Strava: ${result.completed} treinos completados, ${result.created} registrados à mão adicionados, ${result.unmatched} sem treino correspondente.`;
            dates.push(...(result.dates ?? []));
            state.returned.push(...(result.returned ?? []));
          } else state.sheet = `Planilha do Strava não entrou: ${result?.message ?? 'não foi possível enviar.'}`;
        } catch {
          state.sheet = 'Planilha do Strava não entrou: a conexão caiu. Envie de novo.';
        }
        publish();
      }
      if (dates.length > 0) {
        await fetch(`${apiUrl}/me/file-import/finish`, { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: JSON.stringify({ dates }) }).catch(() => null);
      }
    } finally {
      for (const file of files) file.release();
      state.finished = true;
      publish();
      setBusy(false);
    }
  };

  // Le os arquivos (e os ZIPs por dentro) SEM enviar nada; o envio so' comeca quando a pessoa confirma a conferencia.
  const choose = async () => {
    try {
      const files = await pickFiles();
      if (files.length === 0) return;
      setBusy(true);
      const picked: PickedFile[] = [];
      const rejected: string[] = [];
      for (const file of files) {
        if (/\.zip$/i.test(file.name)) {
          try { picked.push(...(await listZipActivities(file.source, MAX_INNER_ZIP_BYTES))); } catch (error) { rejected.push(`${file.name}: ${(error as Error).message}`); }
        } else if (isActivityName(file.name) || isSummaryName(file.name)) picked.push({ name: file.name, read: file.source.whole });
        else rejected.push(`${file.name}: formato não aceito.`);
      }
      setBusy(false);
      if (picked.length === 0) {
        for (const file of files) file.release();
        setSummary({ total: 0, done: 0, imported: 0, already: 0, notWorkout: 0, failed: rejected, returned: [], finished: true, stopped: 'Não encontrei nenhum treino nesses arquivos.' });
        return;
      }
      setSummary(null);
      setPending({ files, picked, rejected });
    } catch {
      setBusy(false);
      setSummary({ total: 0, done: 0, imported: 0, already: 0, notWorkout: 0, failed: [], returned: [], finished: true, stopped: 'Não foi possível abrir os arquivos. Tente de novo.' });
    }
  };
  const confirmSend = async () => {
    if (!pending) return;
    const { files, picked, rejected } = pending;
    setPending(null);
    await send(files, picked, rejected);
  };
  const cancelSend = () => {
    if (pending) for (const file of pending.files) file.release();
    setPending(null);
  };

  const remove = async () => {
    if (!(await confirmDestructive('Excluir todos os treinos importados por arquivo? Não dá para desfazer.'))) return;
    const response = await fetch(`${apiUrl}/me/file-import/data`, { method: 'DELETE', headers: auth }).catch(() => null);
    if (response?.ok) setDeleteMessage('Treinos importados excluídos.');
    else {
      const data = response ? ((await response.json().catch(() => ({}))) as { message?: string }) : {};
      setDeleteMessage(data.message ?? 'Não foi possível excluir agora.');
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Importar histórico de treinos</Text>
      <Text style={styles.text}>Traga seus treinos antigos para o Panzeri Run por arquivo (FIT, GPX, TCX, o ZIP exportado pelo aplicativo do seu relógio ou o ZIP do Strava, com a planilha).</Text>
      <Text style={styles.text}>A sincronização do relógio traz o período que cada empresa permite. O que for mais antigo, peça o arquivo à empresa e envie aqui. Faça o pedido sempre pelo computador, no navegador: é lá que as empresas liberam a exportação completa. Vale arquivo de qualquer empresa, mesmo sem ligação com o Panzeri Run.</Text>
      <Pressable onPress={() => setHelp((v) => !v)} accessibilityRole="button"><Text style={styles.link}>{help ? 'Fechar o passo a passo' : 'Como pedir o arquivo'}</Text></Pressable>
      {help ? HOW_TO_ASK.map((item) => (
        <Text key={item.company} style={styles.hint}>{item.company}: {item.steps}</Text>
      )) : null}
      <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button"><Text style={styles.link}>{open ? 'Fechar' : 'Enviar arquivos'}</Text></Pressable>
      {open ? (
        <View style={styles.body}>
          <RunConsentCard accessToken={accessToken} apiUrl={apiUrl} consentPath="/me/file-import" withdrawnMessage="Autorização retirada. Os arquivos originais guardados foram apagados; os treinos já importados continuam até você excluir." onChange={(granted) => setAllowed(granted.activity && !granted.needsReview)} />
          {allowed ? (
            <View style={styles.body}>
              <Text style={styles.text}>Quando o arquivo não disser qual foi a atividade, considerar:</Text>
              <View style={styles.chips}>
                {FALLBACKS.map((option) => (
                  <Pressable key={option.id} onPress={() => setFallback(option.id)} disabled={busy} style={[styles.chip, fallback === option.id && styles.chipOn]} accessibilityRole="button">
                    <Text style={[styles.chipText, fallback === option.id && styles.chipTextOn]}>{option.label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.hint}>Se a empresa mandar um arquivo ZIP, não descompacte: escolha o próprio ZIP.</Text>
              <Text style={styles.hint}>Prefira o arquivo FIT quando puder escolher: é o mais completo. Treinos que já estão no Panzeri Run não entram de novo.</Text>
              <Pressable style={[styles.button, (busy || pending != null) && styles.disabled]} disabled={busy || pending != null} onPress={() => void choose()} accessibilityRole="button">
                {busy ? <ActivityIndicator size="small" color="#06122B" /> : null}
                <Text style={styles.buttonText}>{busy ? (summary && !summary.finished ? 'Enviando…' : 'Lendo os arquivos…') : 'Escolher arquivos'}</Text>
              </Pressable>
              {busy ? (
                <Pressable onPress={() => { cancel.current = true; }} accessibilityRole="button"><Text style={styles.link}>Interromper</Text></Pressable>
              ) : null}
              {pending ? (
                <View style={styles.body}>
                  <Text style={styles.text}>
                    Encontrei {pending.picked.filter((item) => !isSummaryName(item.name)).length} {pending.picked.filter((item) => !isSummaryName(item.name)).length === 1 ? 'arquivo de atividade' : 'arquivos de atividade'}
                    {pending.picked.some((item) => isSummaryName(item.name)) ? ' e a planilha do Strava' : ''}. Alguns arquivos de uma exportação podem não ser treinos; esses são ignorados no envio. Enviar para o Panzeri Run?
                  </Text>
                  {pending.rejected.slice(0, 5).map((line, index) => <Text key={index} style={styles.hint}>{line}</Text>)}
                  <Pressable style={styles.button} onPress={() => void confirmSend()} accessibilityRole="button"><Text style={styles.buttonText}>Enviar</Text></Pressable>
                  <Pressable onPress={cancelSend} accessibilityRole="button"><Text style={styles.link}>Cancelar</Text></Pressable>
                </View>
              ) : null}
            </View>
          ) : null}
          {summary ? (
            <View style={styles.body}>
              <Text style={styles.text}>{summary.finished ? 'Concluído. ' : 'Mantenha esta tela aberta. '}{summary.done} de {summary.total} arquivos: {summary.imported} treinos novos, {summary.already} já estavam no Panzeri Run, {summary.notWorkout} não eram treinos, {summary.failed.length} não entraram.</Text>
              {summary.sheet ? <Text style={styles.text}>{summary.sheet}</Text> : null}
              {summary.finished && summary.imported > 0 ? <Text style={styles.warn}>Em alguns casos, uma atividade que já estava no Panzeri Run pode aparecer duplicada. O Panzeri Run tem uma proteção para evitar isso, mas vale a pena conferir.</Text> : null}
              {summary.returned.length > 0 ? (
                <Text style={styles.warn}>
                  {summary.returned.length === 1 ? 'Um treino que você tinha excluído voltou porque você enviou o arquivo dele' : `${summary.returned.length} treinos que você tinha excluído voltaram porque você enviou os arquivos deles`}: {[...summary.returned].sort().slice(0, 15).map((d) => d.split('-').reverse().join('/')).join(', ')}{summary.returned.length > 15 ? ` e mais ${summary.returned.length - 15}` : ''}. Se algum não era para voltar, exclua-o de novo.
                </Text>
              ) : null}
              {summary.stopped ? <Text style={styles.warn}>{summary.stopped}</Text> : null}
              {summary.failed.slice(0, 8).map((line, index) => <Text key={index} style={styles.hint}>{line}</Text>)}
              {summary.failed.length > 8 ? <Text style={styles.hint}>E mais {summary.failed.length - 8}.</Text> : null}
            </View>
          ) : null}
          <Pressable onPress={() => void remove()} disabled={busy} accessibilityRole="button"><Text style={styles.hint}>Excluir os treinos importados (retire a autorização antes)</Text></Pressable>
          {deleteMessage ? <Text style={styles.hint}>{deleteMessage}</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 12, padding: 14, gap: 8, backgroundColor: '#FFFFFF', marginBottom: 12 },
  body: { gap: 8 },
  title: { fontSize: 16, fontWeight: '700', color: '#06122B' },
  text: { fontSize: 13, color: '#475569' },
  hint: { fontSize: 12, color: '#475569' },
  warn: { fontSize: 13, color: '#B42318', fontWeight: '600' },
  link: { fontSize: 13, color: '#06122B', fontWeight: '700', textDecorationLine: 'underline' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  chipOn: { backgroundColor: '#06122B', borderColor: '#06122B' },
  chipText: { fontSize: 13, color: '#06122B' },
  chipTextOn: { color: '#FFFFFF', fontWeight: '700' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderColor: '#06122B', borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14 },
  disabled: { opacity: 0.5 },
  buttonText: { color: '#06122B', fontWeight: '700', fontSize: 14 },
});
