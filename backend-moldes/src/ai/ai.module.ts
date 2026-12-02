import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity';
import { AiTokensController } from './ai-tokens.controller';
import { AiTokensService } from './ai-tokens.service';
import { AiAccessToken } from './entities/ai-token.entity';

/**
 * Painel pela IA (item 9.2 do plano).
 * Etapa 1: tokens de acesso pessoais, que identificam o assistente de IA.
 */
@Module({
  imports: [TypeOrmModule.forFeature([AiAccessToken, User])],
  controllers: [AiTokensController],
  providers: [AiTokensService],
  exports: [AiTokensService],
})
export class AiModule {}
