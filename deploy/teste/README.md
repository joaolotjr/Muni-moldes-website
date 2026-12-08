# Ambiente de teste no Pi

Publicado em **https://munimoldes.katzlot.com** pelo Cloudflare Tunnel, para
mostrar o site antes do domínio definitivo. Roda as mesmas imagens Docker de
produção, em modo produção, com **banco, fotos e portas separados** do ambiente
de desenvolvimento.

```
visitante → Cloudflare (HTTPS) → túnel (tunnel) → proxy (Caddy) ─┬─ /api/* → api
                                                                   └─ resto  → web
```

- Nenhuma porta aberta no roteador: o túnel sai do Pi até a Cloudflare.
- O proxy responde `robots.txt` bloqueando tudo e manda `X-Robots-Tag: noindex`
  em todas as respostas: o teste não entra no Google.
- A API recebe o IP real do visitante pelo cabeçalho `CF-Connecting-IP`
  (`TRUST_PROXY=1`), para o limite de tentativas de login valer por pessoa.
- O painel em modo produção exige a verificação em duas etapas dos admins.

## O que fica fora do git (nesta pasta)

| Caminho | O que é |
|---|---|
| `.env` | segredos (banco, JWT, chave do 2FA); modelo em `.env.example` |
| `cloudflared/` | certificado da conta Cloudflare e credenciais do túnel `muni-teste` |
| `dados/postgres` | banco do teste |
| `dados/uploads` | fotos do teste |
| `dados/acesso-admin.txt` | login do admin do teste |

## Atualizar o teste com o código novo

```bash
cd muni-moldes-website && git checkout main && git pull
cd deploy/teste && docker compose up -d --build
docker compose ps        # api, db e web "healthy"; proxy e tunnel "Up"
```

As migrações rodam sozinhas quando a API sobe. Banco e fotos continuam.

## Comandos úteis

```bash
docker compose logs -f api          # registros da API
docker compose logs tunnel          # conexão com a Cloudflare
curl -s http://127.0.0.1:8090/api/health   # conferir sem passar pela internet
docker compose down                 # tira o teste do ar (dados ficam em dados/)
```

## Como foi montado (para refazer em outro lugar)

1. `cp .env.example .env` e preencher (segredos com `openssl rand -base64 32`).
2. Autorizar o túnel na conta Cloudflare e criá-lo:

   ```bash
   CF="docker run --rm --user $(id -u):$(id -g) -e HOME=/cf -v $PWD/cloudflared:/cf/.cloudflared cloudflare/cloudflared:2026.12.0"
   $CF tunnel login                       # abre um link para autorizar o domínio
   $CF tunnel create muni-teste
   $CF tunnel route dns muni-teste munimoldes.katzlot.com
   ```

   e escrever `cloudflared/config.yml`:

   ```yaml
   tunnel: <id do túnel>
   credentials-file: /cf/.cloudflared/<id do túnel>.json
   ingress:
     - hostname: munimoldes.katzlot.com
       service: http://proxy:80
     - service: http_status:404
   ```

3. `docker compose up -d --build`.
4. Dados iniciais: o teste começou com uma cópia do banco de desenvolvimento
   (`pg_dump` → `psql`), sem os tokens de acesso por IA e com uma senha nova
   para o admin, e uma cópia das fotos do Garage para `dados/uploads`.
