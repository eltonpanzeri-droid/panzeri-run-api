import { Module } from '@nestjs/common';
import { CoachKnowledgeCardsController, MeKnowledgeCardsController } from './knowledge-cards.controller';
import { KnowledgeCardsService } from './knowledge-cards.service';

@Module({ controllers: [MeKnowledgeCardsController, CoachKnowledgeCardsController], providers: [KnowledgeCardsService] })
export class KnowledgeCardsModule {}
