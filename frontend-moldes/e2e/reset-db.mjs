// Apaga e recria o schema do banco de TESTES antes de a API subir (as migrações
// rodam na subida). Recusa qualquer banco cujo nome não tenha "e2e": é a trava
// para nunca apagar o banco de desenvolvimento ou de produção por engano.
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../backend-moldes/package.json', import.meta.url));
const { Client } = require('pg');

const name = process.env.DB_NAME ?? '';
if (!/e2e/i.test(name)) {
  console.error(`reset-db: recusado. O banco "${name}" não parece ser de testes (o nome precisa ter "e2e").`);
  process.exit(1);
}

const client = new Client({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: name,
});
await client.connect();
await client.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
await client.end();
console.log(`reset-db: banco "${name}" zerado.`);
