import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { Auth, CurrentUser } from '../auth/auth.decorator';
import type { AuthUser } from '../auth/permissions';
import { AiTokensService } from './ai-tokens.service';
import { CreateAiTokenDto } from './dto/create-ai-token.dto';

/** Painel > Minha conta > Acesso por IA: cada um gerencia os próprios tokens. */
@Auth()
@Controller('ai-tokens')
export class AiTokensController {
  constructor(private readonly tokens: AiTokensService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.tokens.listOwn(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateAiTokenDto) {
    return this.tokens.create(user, dto);
  }

  @Delete(':id')
  revoke(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.tokens.revoke(user.userId, id);
  }
}
