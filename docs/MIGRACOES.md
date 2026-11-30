# Migrações do banco de dados

O banco muda **só por migração**: arquivos em `backend-moldes/src/database/migrations`,
versionados junto com o código. A API aplica as migrações pendentes sozinha quando sobe.

## Quando criar uma migração

Sempre que mudar uma entidade (`*.entity.ts`): coluna nova, tipo diferente, tabela nova,
índice, relação. A migração vai **no mesmo PR** da mudança. O CI (job `banco`) fica
vermelho se uma entidade mudar sem a migração correspondente.

## Passo a passo

Todos os comandos rodam dentro de `backend-moldes`, com o banco de desenvolvimento no ar.

1. Altere a entidade.
2. Gere a migração, com um nome que diga o que muda:

   ```bash
   npm run migration:generate -- src/database/migrations/AdicionaCodigoNoProduto
   ```

3. **Leia o SQL gerado** antes de seguir. O gerador não entende renomeação: para
   renomear uma coluna ele propõe apagar e criar de novo, o que perde os dados. Nesses
   casos, escreva a migração à mão (`ALTER TABLE ... RENAME COLUMN ...`), começando de
   `npm run migration:create -- src/database/migrations/NomeDaMudanca`.
4. Aplique no seu banco: `npm run migration:run` (ou só reinicie a API).
5. Confira: `npm run migration:check` deve dizer que não há mudanças pendentes.
6. Commite a entidade e a migração juntas.

## Outros comandos

| Comando | O que faz |
|---|---|
| `npm run migration:show` | Lista as migrações e quais já foram aplicadas |
| `npm run migration:revert` | Desfaz a última migração aplicada |
| `npm run migration:check` | Confere se as entidades batem com as migrações |

Para apontar para outro banco sem mexer no `.env`, defina a variável antes do comando,
por exemplo `DB_NAME=outro_banco npm run migration:show`.

## Cuidados

- **Faça backup antes de aplicar migrações em produção** (item 2.6 do plano).
- Nunca edite uma migração que já foi aplicada em algum banco: crie outra.
- `DB_SYNCHRONIZE=true` cria e altera tabelas direto das entidades, sem migração. Existe
  só para experimentos locais e **nunca** deve ser usado em produção: quando o tipo de
  uma coluna muda, ele apaga e recria a coluna, perdendo os dados.

## Banco que já existia antes das migrações

A primeira migração (`EsquemaInicial`) descreve todas as tabelas como estavam em
30/11/2026. Um banco criado antes disso, pelo `synchronize`, já tem essas tabelas: em vez
de executar a migração, ela é só registrada como aplicada:

```bash
npm run migration:check            # deve dizer que não há mudanças
npm run migration:run -- --fake    # registra a EsquemaInicial sem executar
```

Foi assim que o banco de desenvolvimento do Pi passou a usar migrações.
