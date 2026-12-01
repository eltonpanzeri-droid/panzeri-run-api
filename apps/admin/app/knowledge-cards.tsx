'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { BookOpen, Pencil, Plus, Trash2 } from 'lucide-react';

// Conteúdos do carrossel "Conhecimento para evoluir" da tela inicial da aluna (01/12/2026, pedido de Elton). O treinador cadastra, ordena e ativa; a aluna só lê e abre.
// Sem IA e sem dado por aluna: os cliques abaixo são CONTADORES AGREGADOS. A imagem é só uma URL que o próprio treinador informa (nunca banco de imagens externo).
interface Card {
  id: string; category: string; title: string; subtitle: string | null; imageUrl: string | null; instagramUrl: string | null; youtubeUrl: string | null; siteUrl: string | null;
  active: boolean; sortOrder: number; clicksInstagram: number; clicksYoutube: number; clicksSite: number;
}
type Draft = { category: string; title: string; subtitle: string; imageUrl: string; instagramUrl: string; youtubeUrl: string; siteUrl: string; active: boolean; sortOrder: string };
const empty = (): Draft => ({ category: '', title: '', subtitle: '', imageUrl: '', instagramUrl: '', youtubeUrl: '', siteUrl: '', active: true, sortOrder: '0' });
const toDraft = (card: Card): Draft => ({ category: card.category, title: card.title, subtitle: card.subtitle ?? '', imageUrl: card.imageUrl ?? '', instagramUrl: card.instagramUrl ?? '', youtubeUrl: card.youtubeUrl ?? '', siteUrl: card.siteUrl ?? '', active: card.active, sortOrder: String(card.sortOrder) });

export default function KnowledgeCards({ accessToken, apiUrl }: { accessToken: string; apiUrl: string }) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };

  const load = useCallback(async () => {
    try {
      const response = await fetch(`${apiUrl}/coach/knowledge-cards`, { headers: { Authorization: `Bearer ${accessToken}` } });
      if (!response.ok) throw new Error('falhou');
      setCards((await response.json()) as Card[]);
    } catch { setMessage('Não consegui carregar os conteúdos agora.'); }
  }, [accessToken, apiUrl]);
  useEffect(() => { void load(); }, [load]);

  const save = async () => {
    if (!draft) return;
    setSaving(true); setMessage('');
    try {
      const body = JSON.stringify({ ...draft, sortOrder: Number(draft.sortOrder) || 0 });
      const response = await fetch(editingId ? `${apiUrl}/coach/knowledge-cards/${editingId}` : `${apiUrl}/coach/knowledge-cards`, { method: editingId ? 'PATCH' : 'POST', headers, body });
      const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
      if (!response.ok) { setMessage(Array.isArray(data.message) ? data.message.join(' ') : data.message ?? 'Não foi possível salvar.'); return; }
      setDraft(null); setEditingId(null); setMessage('Conteúdo salvo.');
      await load();
    } catch { setMessage('Não consegui conectar com a API.'); } finally { setSaving(false); }
  };
  const toggle = async (card: Card) => {
    const response = await fetch(`${apiUrl}/coach/knowledge-cards/${card.id}`, { method: 'PATCH', headers, body: JSON.stringify({ ...toDraft(card), active: !card.active, sortOrder: card.sortOrder }) });
    const data = (await response.json().catch(() => ({}))) as { message?: string | string[] };
    if (!response.ok) setMessage(Array.isArray(data.message) ? data.message.join(' ') : data.message ?? 'Não foi possível alterar.');
    await load();
  };
  const remove = async (card: Card) => {
    if (!window.confirm(`Apagar o conteúdo "${card.title}"? Isso não pode ser desfeito.`)) return;
    await fetch(`${apiUrl}/coach/knowledge-cards/${card.id}`, { method: 'DELETE', headers });
    await load();
  };
  const field = (key: keyof Draft, label: string, placeholder?: string) => (
    <label>{label}<input value={String(draft?.[key] ?? '')} placeholder={placeholder} onChange={(event) => setDraft((current) => (current ? { ...current, [key]: event.target.value } : current))} /></label>
  );

  return (
    <section className="adminForm" aria-label="Conteúdos do carrossel Conhecimento para evoluir">
      <header className="eqTop"><div className="eqTitle"><h2><BookOpen size={18} aria-hidden="true" /> Conhecimento para evoluir</h2><p>Os cartões do carrossel da tela inicial da aluna. Só aparecem os ativos (até 12, na ordem abaixo). Os cliques são contadores agregados: nada da aluna é guardado.</p></div></header>
      {message ? <p className="hrNotice" role="status"><span>{message}</span></p> : null}
      {draft ? (
        <div className="adminForm">
          <h3>{editingId ? 'Editar conteúdo' : 'Novo conteúdo'}</h3>
          {field('category', 'Categoria', 'ex.: Treino, Nutrição, Prova')}
          {field('title', 'Título')}
          {field('subtitle', 'Subtítulo (opcional)')}
          {field('imageUrl', 'Imagem (endereço de uma imagem sua, opcional)', 'https://...')}
          {field('instagramUrl', 'Link do Instagram', 'https://www.instagram.com/...')}
          {field('youtubeUrl', 'Link do YouTube', 'https://www.youtube.com/... ou https://youtu.be/...')}
          {field('siteUrl', 'Link do site/blog', 'https://...')}
          {field('sortOrder', 'Ordem (menor aparece primeiro)')}
          <label><input type="checkbox" checked={draft.active} onChange={(event) => setDraft((current) => (current ? { ...current, active: event.target.checked } : current))} /> Ativo (aparece para as alunas)</label>
          <p className="eqFine">Precisa de pelo menos um link. Use só imagens e textos seus (ou com licença). Títulos com recomendação de saúde pedem revisão antes de publicar.</p>
          <div className="eqActions"><button type="button" className="primaryButton" disabled={saving} onClick={() => void save()}>{saving ? 'Salvando...' : 'Salvar'}</button><button type="button" className="secondaryButton" onClick={() => { setDraft(null); setEditingId(null); }}>Cancelar</button></div>
        </div>
      ) : <button type="button" className="primaryButton" onClick={() => { setDraft(empty()); setEditingId(null); setMessage(''); }}><Plus size={16} /> Novo conteúdo</button>}
      {cards === null ? <p>Carregando…</p> : cards.length === 0 ? <p>Nenhum conteúdo cadastrado ainda.</p> : (
        <table className="obsTable"><thead><tr><th>Ordem</th><th>Categoria</th><th>Título</th><th>Links</th><th>Cliques (Insta · YouTube · Site)</th><th>Ativo</th><th /></tr></thead>
          <tbody>{cards.map((card) => (
            <tr key={card.id} style={card.active ? undefined : { opacity: 0.55 }}>
              <td>{card.sortOrder}</td><td>{card.category}</td><td><b>{card.title}</b>{card.subtitle ? <><br /><small>{card.subtitle}</small></> : null}</td>
              <td>{[card.instagramUrl ? 'Instagram' : null, card.youtubeUrl ? 'YouTube' : null, card.siteUrl ? 'Site' : null].filter(Boolean).join(' · ')}</td>
              <td>{card.clicksInstagram} · {card.clicksYoutube} · {card.clicksSite}</td>
              <td><input type="checkbox" checked={card.active} onChange={() => void toggle(card)} aria-label={`Ativar ou desativar ${card.title}`} /></td>
              <td><button type="button" className="secondaryButton" onClick={() => { setDraft(toDraft(card)); setEditingId(card.id); setMessage(''); }}><Pencil size={14} /> Editar</button> <button type="button" className="secondaryButton" onClick={() => void remove(card)}><Trash2 size={14} /> Apagar</button></td>
            </tr>
          ))}</tbody></table>
      )}
    </section>
  );
}
