import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Roles } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { KnowledgeCardsService } from './knowledge-cards.service';

// Aluna: le os conteudos ativos e registra o clique (so' contador agregado).
@UseGuards(AuthGuard('jwt'))
@Controller('me/knowledge-cards')
export class MeKnowledgeCardsController {
  constructor(private readonly cards: KnowledgeCardsService) {}

  @Get()
  list() { return this.cards.forStudent(); }

  @Post(':id/click')
  click(@Param('id') id: string, @Body() body: { platform?: unknown }) { return this.cards.registerClick(id, body?.platform); }
}

// Treinador/administrador: cadastra e organiza os conteudos.
@UseGuards(AuthGuard('jwt'), RolesGuard)
@Roles('coach', 'admin')
@Controller('coach/knowledge-cards')
export class CoachKnowledgeCardsController {
  constructor(private readonly cards: KnowledgeCardsService) {}

  @Get()
  list() { return this.cards.list(); }

  @Post()
  create(@Body() body: unknown) { return this.cards.create(body); }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown) { return this.cards.update(id, body); }

  @Delete(':id')
  remove(@Param('id') id: string) { return this.cards.remove(id); }
}
