import { existsSync } from 'fs';
import { join } from 'path';
import { DataSource } from 'typeorm';
import { databaseOptions } from './database-options';

// Usado só pela linha de comando de migrações (scripts migration:* do
// package.json), que não passa pelo Nest: por isso lê o .env por conta própria.
// Variáveis já definidas no ambiente têm prioridade sobre o arquivo.
const envFile = join(__dirname, '..', '..', '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default new DataSource({
  ...databaseOptions(),
  entities: [join(__dirname, '..', '**', '*.entity.js')],
  // Na linha de comando, quem decide rodar é o próprio comando.
  migrationsRun: false,
});
