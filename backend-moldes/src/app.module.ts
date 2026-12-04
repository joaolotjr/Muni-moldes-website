import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './users/users.module';
import { AuthModule } from './auth/auth.module';
import { CollectionsModule } from './collections/collections.module';
import { ProductsModule } from './products/products.module';
import { StorageModule } from './storage/storage.module';
import { NewsModule } from './news/news.module';
import { SettingsModule } from './settings/settings.module';
import { AuditModule } from './audit/audit.module';
import { ClientsModule } from './clients/clients.module';
import { TranslationsModule } from './translations/translations.module';
import { AiModule } from './ai/ai.module';
import { SeoModule } from './seo/seo.module';
import { databaseOptions } from './database/database-options';
import { HealthController } from './health/health.controller';
import { LoggerModule } from 'nestjs-pino';
import { loggerParams } from './logging/logging';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // Depois do ConfigModule: lê NODE_ENV e LOG_LEVEL já com o .env carregado.
    LoggerModule.forRootAsync({ useFactory: () => loggerParams() }),
    TypeOrmModule.forRootAsync({
      // ConfigService garante que o .env já foi lido para process.env.
      inject: [ConfigService],
      useFactory: () => ({ ...databaseOptions(), autoLoadEntities: true }),
    }),
    // Limite geral por IP, contra abuso e robôs. O login tem um limite próprio,
    // bem mais apertado (ver AuthController).
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 600 }],
      errorMessage:
        'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
    }),
    AuditModule,
    UsersModule,
    AuthModule,
    CollectionsModule,
    ClientsModule,
    ProductsModule,
    NewsModule,
    SettingsModule,
    StorageModule,
    TranslationsModule,
    AiModule,
    SeoModule,
  ],
  controllers: [AppController, HealthController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
