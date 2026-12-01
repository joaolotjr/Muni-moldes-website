// Cria (ou recria) o glossário da DeepL a partir de glossario-deepl.tsv e grava
// o id em DEEPL_GLOSSARY_ID no .env. A DeepL não permite editar um glossário:
// cada mudança gera um novo, e o anterior é apagado.
// Uso: npm run glossary:sync
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const envPath = join(root, '.env');
const key = process.env.DEEPL_API_KEY;
if (!key) {
  console.error('DEEPL_API_KEY não definida no .env.');
  process.exit(1);
}
const base = key.endsWith(':fx') ? 'https://api-free.deepl.com' : 'https://api.deepl.com';
const headers = { Authorization: `DeepL-Auth-Key ${key}` };

// Termos: sem comentários, sem linhas vazias, sem repetição.
const seen = new Set();
const entries = [];
for (const [index, raw] of readFileSync(join(root, 'glossario-deepl.tsv'), 'utf8').split('\n').entries()) {
  const line = raw.trimEnd();
  if (!line.trim() || line.trimStart().startsWith('#')) continue;
  const [source, target, ...rest] = line.split('\t');
  if (!source?.trim() || !target?.trim() || rest.length) {
    console.error(`Linha ${index + 1} inválida (use português, TAB, inglês): ${line}`);
    process.exit(1);
  }
  if (seen.has(source.trim())) continue;
  seen.add(source.trim());
  entries.push(`${source.trim()}\t${target.trim()}`);
}

const res = await fetch(`${base}/v2/glossaries`, {
  method: 'POST',
  headers: { ...headers, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    name: `Muni Moldes pt-en ${new Date().toISOString().slice(0, 10)}`,
    source_lang: 'pt',
    target_lang: 'en',
    entries: entries.join('\n'),
    entries_format: 'tsv',
  }),
});
if (!res.ok) {
  console.error(`A DeepL recusou o glossário: ${res.status} ${await res.text()}`);
  process.exit(1);
}
const glossary = await res.json();
console.log(`Glossário criado com ${glossary.entry_count} termos.`);

// Grava o id novo no .env.
const env = readFileSync(envPath, 'utf8');
const line = `DEEPL_GLOSSARY_ID=${glossary.glossary_id}`;
writeFileSync(
  envPath,
  /^DEEPL_GLOSSARY_ID=.*$/m.test(env)
    ? env.replace(/^DEEPL_GLOSSARY_ID=.*$/m, line)
    : `${env.replace(/\n*$/, '\n')}${line}\n`,
);
console.log('DEEPL_GLOSSARY_ID atualizado no .env.');

// Apaga o glossário anterior, se havia.
const previous = process.env.DEEPL_GLOSSARY_ID;
if (previous && previous !== glossary.glossary_id) {
  const del = await fetch(`${base}/v2/glossaries/${previous}`, { method: 'DELETE', headers });
  console.log(del.ok || del.status === 404 ? 'Glossário anterior apagado.' : `Não consegui apagar o anterior (${del.status}).`);
}
console.log('Reinicie a API para usar o glossário novo.');
