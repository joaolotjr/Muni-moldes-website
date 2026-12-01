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
