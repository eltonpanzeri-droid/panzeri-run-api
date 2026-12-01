import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { KNOWLEDGE_LIMITS, KNOWLEDGE_PLATFORMS, KnowledgePlatform, orderForStudent, sanitizeKnowledgeCard } from './knowledge-card-rules';

// Carrossel "Conhecimento para evoluir" (01/12/2026): leitura da aluna, cadastro do treinador e contagem AGREGADA de cliques (nenhum dado por aluna).
@Injectable()
export class KnowledgeCardsService {
  constructor(private readonly prisma: PrismaService) {}

  async forStudent() {
    const rows = await this.prisma.knowledgeCard.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }], take: 60 });
    return orderForStudent(rows).map((card) => ({
      id: card.id, category: card.category, title: card.title, subtitle: card.subtitle, imageUrl: card.imageUrl,
      links: { instagram: card.instagramUrl, youtube: card.youtubeUrl, site: card.siteUrl },
    }));
  }

  // Conta o clique na rede escolhida. Aceita so' redes que o cartao realmente tem; nada da aluna e' guardado.
  async registerClick(id: string, platformRaw: unknown): Promise<{ ok: true }> {
    const platform = KNOWLEDGE_PLATFORMS.find((item) => item === platformRaw) as KnowledgePlatform | undefined;
    if (!platform) throw new BadRequestException('Rede inválida.');
    const card = await this.prisma.knowledgeCard.findUnique({ where: { id } });
    if (!card || !card.active) throw new NotFoundException('Conteúdo não encontrado.');
    const url = platform === 'instagram' ? card.instagramUrl : platform === 'youtube' ? card.youtubeUrl : card.siteUrl;
    if (!url) throw new BadRequestException('Este conteúdo não tem esse link.');
    const field = platform === 'instagram' ? 'clicksInstagram' : platform === 'youtube' ? 'clicksYoutube' : 'clicksSite';
    await this.prisma.knowledgeCard.update({ where: { id }, data: { [field]: { increment: 1 } } });
    return { ok: true };
  }

  list() {
    return this.prisma.knowledgeCard.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'desc' }] });
  }

  async create(input: unknown) {
    const checked = sanitizeKnowledgeCard(input);
    if (!checked.ok) throw new BadRequestException(checked.message);
    await this.assertRoomFor(checked.value.active);
    return this.prisma.knowledgeCard.create({ data: checked.value });
  }

  async update(id: string, input: unknown) {
    const checked = sanitizeKnowledgeCard(input);
    if (!checked.ok) throw new BadRequestException(checked.message);
    const current = await this.prisma.knowledgeCard.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Conteúdo não encontrado.');
    if (checked.value.active && !current.active) await this.assertRoomFor(true);
    return this.prisma.knowledgeCard.update({ where: { id }, data: checked.value });
  }

  async remove(id: string) {
    const current = await this.prisma.knowledgeCard.findUnique({ where: { id } });
    if (!current) throw new NotFoundException('Conteúdo não encontrado.');
    await this.prisma.knowledgeCard.delete({ where: { id } });
    return { ok: true };
  }

  private async assertRoomFor(active: boolean) {
    if (!active) return;
    const count = await this.prisma.knowledgeCard.count({ where: { active: true } });
    if (count >= KNOWLEDGE_LIMITS.maxActive) throw new BadRequestException(`Há ${KNOWLEDGE_LIMITS.maxActive} conteúdos ativos. Desative algum antes de ativar outro.`);
  }
}
