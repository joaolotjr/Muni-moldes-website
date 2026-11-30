import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeepLProvider } from './deepl.provider';
import { ContentTranslation } from './entities/content-translation.entity';
import { TRANSLATION_PROVIDER } from './translation-provider';
import { TranslationsController } from './translations.controller';
import { TranslationsService } from './translations.service';

/** Global: os módulos de conteúdo avisam daqui quando algo é salvo. */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([ContentTranslation])],
  controllers: [TranslationsController],
  providers: [
    TranslationsService,
    { provide: TRANSLATION_PROVIDER, useClass: DeepLProvider },
  ],
  exports: [TranslationsService],
})
export class TranslationsModule {}
