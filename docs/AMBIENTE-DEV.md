# Ambiente de desenvolvimento no Raspberry Pi

A API e o site rodam como serviços do systemd do usuário: sobem sozinhos quando
o Pi liga e voltam se caírem. O banco (Postgres) e o armazenamento de fotos
(Garage) continuam no Docker.

| Serviço | Porta | Como roda |
|---|---|---|
| `muni-site` | 3000 | Vite, com recarga instantânea a cada mudança |
| `muni-api` | 3333 | Compila ao subir e roda a versão compilada |

A API não usa o modo com recarga automática (`npm run start:dev`) porque ele
consome cerca de 500 MB, contra 160 MB da versão compilada, e o Pi tem 4 GB.

## Comandos

```bash
deploy/dev/servicos.sh instalar          # instala (ou atualiza) e inicia os dois
deploy/dev/servicos.sh status            # situação dos dois
deploy/dev/servicos.sh reiniciar api     # depois de mudar o código da API
deploy/dev/servicos.sh logs api          # registros da API ao vivo (Ctrl+C sai)
deploy/dev/servicos.sh logs site         # registros do site
deploy/dev/servicos.sh remover           # para e remove os serviços
```

Os modelos dos serviços estão em `deploy/dev/systemd/`. O script troca `@REPO@`
pelo caminho do repositório e copia para `~/.config/systemd/user/`.

## Requisitos

- Node pelo nvm, com a versão padrão definida (`nvm alias default 26`).
- "Linger" ligado para o usuário, para os serviços rodarem sem ninguém logado
  (uma vez só): `sudo loginctl enable-linger $USER`.
- Banco e Garage no Docker (`docker ps` mostra `muni_moldes_db` e `muni_moldes_garage`).

## Quando algo não abre

1. `deploy/dev/servicos.sh status`: os dois devem estar `active (running)`.
2. `deploy/dev/servicos.sh logs api`: erro de banco costuma ser o container
   parado; a API tenta de novo a cada 10 segundos.
3. Porta ocupada: o site usa `--strictPort` e não muda de porta sozinho. Veja
   quem está usando com `ss -ltnp | grep 3000`.

## Testes do frontend

**Testes de unidade** (Vitest, segundos, sem API nem banco):

```bash
cd frontend-moldes
npm test              # uma vez
npm run test:watch    # de novo a cada alteração
```

**Testes de ponta a ponta** (Playwright, cerca de 2 minutos no Pi): um navegador
de verdade usa o site e o painel. O Playwright sobe sozinho uma API na porta
3334 e o site na 3100, com um banco só de testes (`muni_e2e`) que é zerado a
cada rodada. O banco, as fotos e as portas do ambiente de desenvolvimento não
são tocados.

Uma vez só, criar o banco de testes no mesmo Postgres:

```bash
docker exec muni_moldes_db createdb -U <DB_USER do backend-moldes/.env> muni_e2e
```

Depois, a cada rodada:

```bash
cd backend-moldes && npm run build    # os testes usam a API compilada
cd ../frontend-moldes && npm run e2e
```

- No Pi, o navegador usado é o Brave (`/usr/bin/brave-browser`). Para outro,
  defina `E2E_BROWSER_PATH`.
- O script que zera o banco recusa qualquer banco cujo nome não tenha `e2e`.
- Quando um teste falha, a captura de tela e o rastro ficam em
  `frontend-moldes/test-results/`: `npx playwright show-trace <arquivo>.zip`.
- No CI, o job "ponta a ponta" faz o mesmo com um Postgres vazio, e o
  relatório fica como artefato quando algo falha.
