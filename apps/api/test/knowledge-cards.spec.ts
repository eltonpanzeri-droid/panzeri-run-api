import { BadRequestException, NotFoundException } from '@nestjs/common';
import { checkUrl, orderForStudent, sanitizeKnowledgeCard } from '../src/knowledge/knowledge-card-rules';
import { KnowledgeCardsService } from '../src/knowledge/knowledge-cards.service';

// 01/12/2026 — carrossel "Conhecimento para evoluir": cadastro validado, ordem simples (sem IA) e cliques so' como contador agregado.
const valid = (over: Record<string, unknown> = {}) => ({ category: 'Treino', title: 'Como montar o seu longão', subtitle: 'Três erros comuns', instagramUrl: 'https://www.instagram.com/p/abc', youtubeUrl: '', siteUrl: '', ...over });

describe('sanitizeKnowledgeCard', () => {
  it('aceita um conteudo com ao menos um link e normaliza os campos', () => {
    const r = sanitizeKnowledgeCard(valid({ category: '  Treino ', title: ' Como montar o seu longão ' }));
    expect(r).toMatchObject({ ok: true, value: { category: 'Treino', title: 'Como montar o seu longão', instagramUrl: 'https://www.instagram.com/p/abc', youtubeUrl: null, siteUrl: null, active: true, sortOrder: 0 } });
  });
  it('recusa com mensagem clara: sem categoria, sem titulo, sem nenhum link', () => {
    const msg = (input: unknown) => { const r = sanitizeKnowledgeCard(input); return r.ok ? '' : r.message; };
    expect(msg(valid({ category: '' }))).toMatch(/categoria/);
    expect(msg(valid({ title: '   ' }))).toMatch(/título/);
    expect(msg(valid({ instagramUrl: '' }))).toMatch(/pelo menos um link/);
    expect(msg(null)).toMatch(/categoria/);
  });
  it('links: so http(s); Instagram so de instagram.com; YouTube so de youtube.com/youtu.be; javascript:, data: e dominio errado sao recusados', () => {
    expect(checkUrl('javascript:alert(1)', 'site').error).toBe(true);
    expect(checkUrl('data:text/html,<b>x</b>', 'image').error).toBe(true);
    expect(checkUrl('ftp://exemplo.com/a', 'site').error).toBe(true);
    expect(checkUrl('https://exemplo.com/post', 'instagram').error).toBe(true);
    expect(checkUrl('https://instagram.com.malicioso.com/p/1', 'instagram').error).toBe(true);
    expect(checkUrl('https://youtu.be/xyz', 'youtube').error).toBe(false);
    expect(checkUrl('https://www.youtube.com/watch?v=1', 'youtube').error).toBe(false);
    expect(checkUrl('https://meusite.com.br/blog', 'site').url).toBe('https://meusite.com.br/blog');
    expect(checkUrl('localhost', 'site').error).toBe(true);
    expect(checkUrl('  ', 'site')).toEqual({ url: null, error: false });
  });
  it('a ordem manual limita-se a +-9999 e o ativo e padrao', () => {
    expect(sanitizeKnowledgeCard(valid({ sortOrder: 99999 }))).toMatchObject({ ok: true, value: { sortOrder: 9999 } });
    expect(sanitizeKnowledgeCard(valid({ active: false }))).toMatchObject({ ok: true, value: { active: false } });
  });
});

describe('orderForStudent', () => {
  const card = (id: string, sortOrder: number, day: number, active = true) => ({ id, sortOrder, active, createdAt: new Date(Date.UTC(2026, 10, day)) });
  it('so os ativos, ordem manual primeiro e o mais recente em empate, no maximo 12', () => {
    const out = orderForStudent([card('b', 1, 1), card('a', 0, 1), card('c', 1, 5), card('off', 0, 9, false)]);
    expect(out.map((c) => c.id)).toEqual(['a', 'c', 'b']);
    expect(orderForStudent(Array.from({ length: 20 }, (_, i) => card(`x${i}`, i, 1)))).toHaveLength(12);
  });
});

describe('KnowledgeCardsService', () => {
  const build = (prisma: unknown) => new KnowledgeCardsService(prisma as never);
  const row = (over: Record<string, unknown> = {}) => ({ id: 'k1', category: 'Treino', title: 'T', subtitle: null, imageUrl: null, instagramUrl: 'https://www.instagram.com/p/abc', youtubeUrl: null, siteUrl: null, active: true, sortOrder: 0, createdAt: new Date(), ...over });

  it('a aluna recebe so os campos publicos (sem contadores) e so de conteudos ativos', async () => {
    const prisma = { knowledgeCard: { findMany: jest.fn(async () => [row(), row({ id: 'k2', active: false })]) } };
    const out = await build(prisma).forStudent();
    expect(out).toHaveLength(1);
    expect(Object.keys(out[0]).sort()).toEqual(['category', 'id', 'imageUrl', 'links', 'subtitle', 'title']);
    expect(JSON.stringify(out)).not.toMatch(/clicks/);
  });

  it('o clique soma 1 no contador da rede escolhida e nao guarda nada da aluna', async () => {
    const update = jest.fn(async () => ({}));
    const prisma = { knowledgeCard: { findUnique: jest.fn(async () => row()), update } };
    await expect(build(prisma).registerClick('k1', 'instagram')).resolves.toEqual({ ok: true });
    expect(update).toHaveBeenCalledWith({ where: { id: 'k1' }, data: { clicksInstagram: { increment: 1 } } });
  });

  it('clique recusado: rede invalida, rede que o conteudo nao tem, conteudo inativo ou inexistente', async () => {
    const prisma = { knowledgeCard: { findUnique: jest.fn(async ({ where }: { where: { id: string } }) => (where.id === 'off' ? row({ active: false }) : where.id === 'k1' ? row() : null)), update: jest.fn() } };
    const service = build(prisma);
    await expect(service.registerClick('k1', 'tiktok')).rejects.toThrow(BadRequestException);
    await expect(service.registerClick('k1', 'youtube')).rejects.toThrow(/não tem esse link/);
    await expect(service.registerClick('off', 'instagram')).rejects.toThrow(NotFoundException);
    await expect(service.registerClick('nada', 'instagram')).rejects.toThrow(NotFoundException);
    expect(prisma.knowledgeCard.update).not.toHaveBeenCalled();
  });

  it('cadastro: recusa o invalido; ativar alem de 30 conteudos ativos e recusado; desativado nao conta', async () => {
    const create = jest.fn(async ({ data }: { data: unknown }) => data);
    const prisma = { knowledgeCard: { create, count: jest.fn(async () => 30) } };
    const service = build(prisma);
    await expect(service.create({ category: '', title: 'x' })).rejects.toThrow(BadRequestException);
    await expect(service.create(valid())).rejects.toThrow(/30 conteúdos ativos/);
    await expect(service.create(valid({ active: false }))).resolves.toMatchObject({ active: false });
    expect(create).toHaveBeenCalledTimes(1);
  });
});
