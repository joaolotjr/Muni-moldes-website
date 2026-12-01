import { Body, Controller, Get, Put, Query } from '@nestjs/common';
import { Auth } from '../auth/auth.decorator';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';
import { requestedLang } from '../translations/lang';
import { TranslationsService } from '../translations/translations.service';

@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settingsService: SettingsService,
    private readonly translations: TranslationsService,
  ) {}

  // Público: o site lê contato e textos daqui. Não há segredos nestes dados.
  @Get()
  async get(@Query('lang') langParam?: string) {
    const settings = await this.settingsService.get();
    const lang = requestedLang(langParam);
    return lang ? this.translations.overlaySettings(settings, lang) : settings;
  }

  @Auth('settings')
  @Put()
  update(@Body() dto: UpdateSettingsDto) {
    return this.settingsService.update(dto);
  }
}
