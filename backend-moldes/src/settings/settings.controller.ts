import {
  Body,
  Controller,
  Delete,
  Get,
  Post,
  Put,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { imageUploadOptions } from '../storage/image-upload';
import { StorageService } from '../storage/storage.service';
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
    private readonly storage: StorageService,
  ) {}

  /** Foto da página "Sobre nós": reduzida e convertida como as demais fotos do site. */
  @Auth('settings')
  @Post('about-image')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  async uploadAboutImage(
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    const url = await this.storage.saveImage(file);
    return this.settingsService.setAboutImage(url);
  }

  @Auth('settings')
  @Delete('about-image')
  removeAboutImage() {
    return this.settingsService.removeAboutImage();
  }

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
