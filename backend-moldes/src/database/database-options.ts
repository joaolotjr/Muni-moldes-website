import { join } from 'path';
import type { DataSourceOptions } from 'typeorm';

type Env = Record<string, string | undefined>;

function required(env: Env, key: string): string {
  const value = env[key];
  if (!value) {
    throw new Error(`${key} é obrigatório (veja o .env.example).`);
  }
  return value;
}

/**
 * Conexão com o banco, usada pela API e pela linha de comando de migrações
 * (data-source.ts), para as duas nunca divergirem.
 *
 * As tabelas mudam só por migração (src/database/migrations), aplicadas
 * automaticamente quando a API sobe. DB_SYNCHRONIZE=true existe só para
 * experimentos locais e nunca deve ser ligado em produção: o synchronize
 * apaga e recria colunas quando o tipo muda, perdendo os dados.
 */
export function databaseOptions(env: Env = process.env): DataSourceOptions {
  return {
    type: 'postgres',
    host: env.DB_HOST || '127.0.0.1',
    port: Number(env.DB_PORT || 5433),
    username: required(env, 'DB_USER'),
    password: required(env, 'DB_PASSWORD'),
    database: required(env, 'DB_NAME'),
    synchronize: env.DB_SYNCHRONIZE === 'true',
    migrations: [join(__dirname, 'migrations', '*.js')],
    migrationsTableName: 'migrations',
    migrationsRun: env.DB_MIGRATIONS_RUN !== 'false',
  };
}
