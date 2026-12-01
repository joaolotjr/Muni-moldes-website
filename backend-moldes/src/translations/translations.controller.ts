import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { Auth, CurrentUser } from '../auth/auth.decorator';
import type { AuthUser } from '../auth/permissions';
import {
  ListTranslationsQuery,
  ReviewTranslationDto,
} from './dto/review-translation.dto';
import { TRANSLATABLE, type TranslatableTypeName } from './translatable';
import { TranslationsService } from './translations.service';

/** Tipos de conteúdo que a pessoa pode revisar, pelas permissões dela. */
function allowedTypes(user: AuthUser): TranslatableTypeName[] {
  return (Object.keys(TRANSLATABLE) as TranslatableTypeName[]).filter((type) =>
    user.permissions.includes(TRANSLATABLE[type].permission),
  );
}

/** Revisão das traduções no painel. Cada um vê as das áreas em que pode editar. */
@Controller('translations')
export class TranslationsController {
  constructor(private readonly translations: TranslationsService) {}

  @Auth()
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListTranslationsQuery) {
    const allowed = allowedTypes(user);
    const types = query.type
      ? allowed.filter((t) => t === query.type)
      : allowed;
    return this.translations.list({
      types,
      status: query.status,
      entityId: query.entity_id,
    });
  }

  /** Números para o aviso do painel e o consumo da cota. */
  @Auth()
  @Get('summary')
  async summary(@CurrentUser() user: AuthUser) {
    const [counts, usage] = await Promise.all([
      this.translations.counts(allowedTypes(user)),
      this.translations.usage(),
    ]);
    return { counts, ...usage };
  }

  /** Confere todo o conteúdo e põe na fila o que faltar traduzir. */
  @Auth('settings')
  @Post('backfill')
  backfill() {
    return this.translations.backfill();
  }

  @Auth()
  @Put(':id')
  async review(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: ReviewTranslationDto,
  ) {
    await this.assertCanEdit(user, id);
    return this.translations.review(id, body.text, user.name);
  }

  @Auth()
  @Post(':id/retranslate')
  async retranslate(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    await this.assertCanEdit(user, id);
    return this.translations.retranslate(id);
  }

  private async assertCanEdit(user: AuthUser, id: string) {
    const row = await this.translations.findOne(id);
    if (!allowedTypes(user).includes(row.entity_type as TranslatableTypeName)) {
      throw new ForbiddenException(
        'Você não tem permissão para revisar esta tradução.',
      );
    }
  }
}
