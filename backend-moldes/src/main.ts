import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { corsOptions, trustProxySetting } from './security';

async function bootstrap() {
  // bufferLogs: as mensagens do início esperam o logger estruturado ficar pronto.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });
  app.useLogger(app.get(Logger));

  app.set('trust proxy', trustProxySetting());
  app.disable('x-powered-by');

  // Cabeçalhos de segurança. As fotos em /uploads são carregadas pelo site, que
  // fica em outra origem, por isso a política de recursos é "cross-origin".
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.enableCors(corsOptions());

  app.useGlobalPipes(
    // whitelist + forbidNonWhitelisted: campo que não está no DTO é recusado.
    // transform: aplica os ajustes dos DTOs (tirar espaços, vazio vira null).
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.listen(process.env.PORT ?? 3333);
}
bootstrap();
