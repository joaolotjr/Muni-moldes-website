import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SiteSettings } from './entities/site-settings.entity';
import { TranslationsService } from '../translations/translations.service';
import { SETTINGS_ENTITY_ID } from '../translations/translatable';
import { StorageService } from '../storage/storage.service';

const SETTINGS_ID = 1;

/**
 * Foto da página "Sobre nós". Fica junto com as configurações, mas só muda
 * pelas rotas de foto (setAboutImage/removeAboutImage): o formulário de textos
 * (UpdateSettingsDto) não aceita este campo.
 */
export const ABOUT_IMAGE_KEY = 'aboutImageUrl';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SiteSettings)
    private settingsRepository: Repository<SiteSettings>,
    private translations: TranslationsService,
    private storage: StorageService,
  ) {}

  /** Troca a foto da página "Sobre nós" e apaga a anterior do armazenamento. */
  async setAboutImage(url: string): Promise<Record<string, string>> {
    const current = await this.get();
    const previous = current[ABOUT_IMAGE_KEY];
    const data = { ...current, [ABOUT_IMAGE_KEY]: url };
    await this.settingsRepository.save({ id: SETTINGS_ID, data });
    if (previous && previous !== url) await this.storage.removeByUrl(previous);
    return data;
  }

  /** Remove a foto: o site volta a mostrar a logo. */
  async removeAboutImage(): Promise<Record<string, string>> {
    const current = await this.get();
    const previous = current[ABOUT_IMAGE_KEY];
    const data = { ...current };
    delete data[ABOUT_IMAGE_KEY];
    await this.settingsRepository.save({ id: SETTINGS_ID, data });
    await this.storage.removeByUrl(previous);
    return data;
  }

  /** O que foi alterado no painel. Objeto vazio enquanto ninguém salvou nada. */
  async get(): Promise<Record<string, string>> {
    const row = await this.settingsRepository.findOne({
      where: { id: SETTINGS_ID },
    });
    return row?.data ?? {};
  }

  /** Grava só os campos enviados; os demais continuam como estavam. */
  async update(dto: UpdateSettingsDto): Promise<Record<string, string>> {
    const current = await this.get();
    const changes: Record<string, string> = {};
    for (const [key, value] of Object.entries(dto)) {
      if (typeof value === 'string') changes[key] = value;
    }
    const data = { ...current, ...changes };
    await this.settingsRepository.save({ id: SETTINGS_ID, data });
    await this.translations.sync('settings', SETTINGS_ENTITY_ID, data);
    return data;
  }
}
