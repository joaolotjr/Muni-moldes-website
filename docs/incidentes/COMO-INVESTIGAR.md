# Como investigar um problema em produção

Roteiro para quando algo der errado ("o catálogo não abre", "deu erro ao salvar").
Primeiro **mitigar** (o site volta a funcionar), depois **entender** (causa-raiz),
por fim **registrar** (postmortem, com o modelo desta pasta).

## 1. Confirmar o sintoma

- Abrir o site e o painel no celular e no computador. Acontece sempre ou só às vezes?
  Só uma página? Só um usuário?
- Verificação de saúde: `curl -s https://<endereço da API>/health`
  - `{"status":"ok","database":"ok"}`: API e banco respondem.
  - 503 com `"database":"unreachable"` ou `"timeout"`: o problema está no banco.
  - Sem resposta: a API está fora do ar.
- Anotar a hora em que começou: é o que liga o sintoma aos registros.

## 2. Mitigar

- **Mudou algo há pouco** (deploy, configuração)? Voltar a versão anterior
  resolve a maioria dos casos. Investigar depois, com o site no ar.
- API fora do ar: reiniciar. No ambiente de desenvolvimento,
  `deploy/dev/servicos.sh reiniciar api`; com Docker, `docker restart <container>`.
- Banco fora do ar: `docker ps` e `docker logs muni_moldes_db`.
- Disco cheio (`df -h`): apagar o que for temporário. Gravações falham, apagar funciona.

## 3. Achar o pedido nos registros

Cada pedido à API tem um **código** (`request_id`). Ele aparece:

- no cabeçalho `X-Request-Id` da resposta (ferramentas do navegador, aba Rede);
- na mensagem de erro do painel em erros do servidor: "informe o código 1a2b3c4d".

Com o código (os 8 primeiros caracteres bastam):

```bash
# Desenvolvimento (Raspberry)
journalctl _SYSTEMD_USER_UNIT=muni-api.service --since "1 hour ago" | grep 1a2b3c4d
# Docker
docker logs <container da API> --since 1h 2>&1 | grep 1a2b3c4d
```

Sem o código, pela hora e pela rota:

```bash
docker logs <container da API> --since 30m 2>&1 | grep '"level":50'   # erros (5xx)
docker logs <container da API> --since 30m 2>&1 | grep '/products'
```

Cada linha de pedido traz: `request_id`, método, rota, `status`,
`duration_ms` e `user_id` (quando a pessoa estava logada; o nome e o e-mail
ficam no banco). Senhas, códigos do 2FA, cookies e tokens aparecem como
`[apagado]`.

## 4. Olhar o que mudou

- **Registro de atividades** (Painel > Atividades): quem alterou o quê e quando.
  Um produto salvo com dado estranho, uma configuração trocada, um usuário desativado.
- **Deploys:** histórico do git (`git log --since`) e, com o ArgoCD (item 9.3),
  o histórico de sincronização.
- **Dependências externas:** DeepL (traduções pendentes no painel), armazenamento
  das fotos (Garage ou S3), certificado HTTPS.

## 5. Olhar o banco

```bash
docker exec -it muni_moldes_db psql -U <usuário> -d <banco>
```

```sql
-- O que está rodando agora, e há quanto tempo
SELECT pid, now() - query_start AS tempo, state, left(query, 80)
  FROM pg_stat_activity WHERE datname = current_database() ORDER BY tempo DESC;

-- Bloqueios
SELECT * FROM pg_locks WHERE NOT granted;

-- Migrações aplicadas (a última deve ser a do código no ar)
SELECT name FROM migrations ORDER BY id DESC LIMIT 3;
```

## 6. Causa-raiz

Perguntar "por quê?" até chegar em algo que dá para corrigir no processo, não
em uma pessoa. Exemplo:

1. O catálogo deu erro 500. **Por quê?** A consulta de produtos falhou.
2. **Por quê?** Uma coluna nova não existia no banco.
3. **Por quê?** A migração não rodou no deploy.
4. **Por quê?** `DB_MIGRATIONS_RUN` estava `false` no servidor.
5. **Por quê?** A variável foi copiada de um exemplo antigo e nada conferia.
   → Ação: a verificação de saúde passa a conferir migrações pendentes.

## 7. Registrar

Copiar `MODELO-POSTMORTEM.md` para `AAAA-MM-DD-titulo-curto.md` nesta pasta e
preencher em até dois dias, enquanto os detalhes estão frescos.
