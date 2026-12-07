import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { mainKeyOf } from './image-processing';
import { StorageService, type StoredFile } from './storage.service';

// Nome gerado no upload: letras, números, hífen e uma extensão. Nada de barras ou "..".
const KEY_PATTERN = /^[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/;

/** Entrega as fotos em /uploads/<arquivo>, buscando no armazenamento configurado. */
// Fotos não contam no limite de requisições: uma página do catálogo carrega dezenas.
@SkipThrottle()
@Controller('uploads')
export class UploadsController {
  constructor(private readonly storage: StorageService) {}

  @Get(':key')
  async serve(
    @Param('key') key: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    if (!KEY_PATTERN.test(key)) throw new NotFoundException();
    const { file, fallback } = await this.find(key);
    res.set({
      'Content-Type': file.contentType ?? 'application/octet-stream',
      // O nome do arquivo nunca é reaproveitado, então o navegador pode guardar
      // por muito tempo. Quando entregamos a principal no lugar de uma versão
      // menor que ainda não existe, o cache é curto: a versão pode ser gerada
      // depois (script images:variants).
      'Cache-Control': fallback
        ? 'public, max-age=86400'
        : 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    });
    return new StreamableFile(file.stream, { length: file.contentLength });
  }

  /**
   * Busca o arquivo. Se for uma versão menor (`<uuid>-sm.webp`) que não existe
   * (foto antiga, ou logo pequeno demais para ter essa versão), entrega a
   * principal: o site nunca mostra imagem quebrada por causa disso.
   */
  private async find(
    key: string,
  ): Promise<{ file: StoredFile; fallback: boolean }> {
    try {
      return { file: await this.storage.get(key), fallback: false };
    } catch (error) {
      const main = mainKeyOf(key);
      if (!(error instanceof NotFoundException) || !main) throw error;
      return { file: await this.storage.get(main), fallback: true };
    }
  }
}
