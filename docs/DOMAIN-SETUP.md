# Domain, SSL & CDN Setup (produção)

Runbook para colocar o Agent Showcase atrás de um domínio customizado com HTTPS válido, CDN e headers de segurança.

- **Estratégia:** GitHub Pages continua sendo a origem do deploy (ver `.github/workflows/deploy.yml`). Cloudflare fica em **proxy mode** (orange cloud) na frente, entregando DNS, SSL, CDN, HSTS, Transform Rules (security headers) e Page Rule (www → apex).
- **Plano Cloudflare:** Free é suficiente para tudo abaixo.
- **Domínio aprovado pelo CEO:** ver approval vinculada à issue [AND-27](/AND/issues/AND-27). Este runbook assume `<DOMAIN>` como placeholder — substituir por `agents.starkmkt.com` (ou alternativa aprovada) antes de aplicar.

## Pré-requisitos

1. `starkmkt.com` registrado e com acesso ao registrar (para mudar NS se ainda não for Cloudflare).
2. Conta Cloudflare com permissão na zona `starkmkt.com`.
3. Acesso ao repositório GitHub do site (para configurar custom domain em Pages).

## Passo 1 — Adicionar a zona no Cloudflare (se já não for gerida)

1. Cloudflare Dashboard → **Add site** → digitar `starkmkt.com` → plano **Free**.
2. Cloudflare faz um import automático dos registros DNS atuais. Revise a lista e **mantenha** qualquer registro já em produção (MX, TXT de SPF/DKIM, etc.).
3. Cloudflare exibe 2 nameservers (ex.: `xxx.ns.cloudflare.com`). No registrar, trocar os NS de `starkmkt.com` para esses dois. Propagação em geral < 4h.
4. Aguardar status **Active** na zona.

> **Se a zona já está no Cloudflare** (outros serviços starkmkt.com já apontam para lá), pule direto para o Passo 2 — não precisa mexer no NS.

## Passo 2 — Criar o registro DNS do subdomínio

Adicionar um CNAME no Cloudflare para apontar o subdomínio para GitHub Pages:

| Tipo  | Nome                     | Destino                   | Proxy status          | TTL  |
| ----- | ------------------------ | ------------------------- | --------------------- | ---- |
| CNAME | `agents` (ou aprovado)   | `<github-org>.github.io`  | **Proxied** (laranja) | Auto |

Substituir `<github-org>.github.io` pelo host real do GitHub Pages do repositório (ex.: `starkmkt.github.io`). O caminho completo do site é detectado pelo Pages via arquivo `CNAME` (ver Passo 4).

## Passo 3 — SSL / TLS no Cloudflare

1. Dashboard → **SSL/TLS → Overview → Full (strict)**. Não use Flexible — quebra o handshake com GitHub Pages e expõe tráfego em claro no edge → origin.
2. **SSL/TLS → Edge Certificates**:
   - **Always Use HTTPS:** ON (redirect automático http → https, atende o DoD sem precisar regra custom).
   - **Automatic HTTPS Rewrites:** ON (protege contra mixed content).
   - **Minimum TLS Version:** 1.2 (1.3 é preferível, mas 1.2 é o baseline pedido pelo SSL Labs ≥ A).
   - **HSTS:** Enable. Configurações recomendadas:
     - Max Age: `6 months` (pode subir para 12m depois que estiver estável).
     - Include subdomains: **desabilitar** inicialmente para não impactar outros subdomínios.
     - Preload: só ligar se `starkmkt.com` estiver no [preload list](https://hstspreload.org/).
     - No-Sniff: já coberto pelo Transform Rule do Passo 5.

## Passo 4 — Custom domain no GitHub Pages

1. Repositório → **Settings → Secrets and variables → Actions → Variables** → criar/atualizar `CUSTOM_DOMAIN` com o valor aprovado (ex.: `agents.starkmkt.com`).
   - O workflow `.github/workflows/deploy.yml` já tem um step `Write CNAME for custom domain (AND-27)` que grava o arquivo `CNAME` na raiz do artefato Pages quando `vars.CUSTOM_DOMAIN` está setado — sem essa variável, o deploy continua funcionando sem custom domain (no-op).
   - Gravar o `CNAME` via pipeline evita o bug clássico em que cada `deploy-pages@v4` reescreve o artefato e apaga o `CNAME` configurado na UI.
2. Repositório → **Settings → Pages → Custom domain** → digitar o mesmo valor → **Save** (isso também triggera a emissão do certificado GitHub Pages do lado da origem, que coexiste com o Cloudflare edge).
3. **Settings → Pages** → marcar **Enforce HTTPS**. Pode levar alguns minutos após a primeira resolução DNS.

## Passo 5 — Transform Rules para security headers (Cloudflare)

Como o site é servido via GitHub Pages (sem controle direto dos response headers), usamos **Transform Rules → Modify Response Header** no Cloudflare. Criar uma única regra aplicada a todo o hostname:

- Dashboard → **Rules → Transform Rules → Modify Response Header → Create rule**.
- Nome: `Security headers — agent-showcase`.
- Filtro: `Hostname equals <DOMAIN>`.
- Ações (uma linha "Set" por header):

| Header                    | Valor                             |
| ------------------------- | --------------------------------- |
| `Strict-Transport-Security` | `max-age=15552000`                |
| `X-Content-Type-Options`    | `nosniff`                         |
| `Referrer-Policy`           | `strict-origin-when-cross-origin` |
| `Permissions-Policy`        | `interest-cohort=(), geolocation=(), camera=(), microphone=()` |
| `X-Frame-Options`           | `SAMEORIGIN`                      |

Deploy → aguardar ~30s e validar via `curl -I https://<DOMAIN>` (esperar todos os headers acima na resposta).

> Se HSTS já está ligado globalmente na seção Edge Certificates, o `Strict-Transport-Security` do Cloudflare cobre; incluir na Transform Rule é redundante mas inofensivo (Cloudflare consolida). Preferir a config em Edge Certificates para facilitar revogação.

## Passo 6 — Page Rule / Bulk Redirect `www → apex`

Se o domínio comprado/aprovado for o apex (`starkmkt.com`), criar um redirect `www.starkmkt.com → https://starkmkt.com/$1` (Bulk Redirect List no Cloudflare). Para subdomínio (`agents.starkmkt.com`), **não é necessária** Page Rule — GitHub Pages + Cloudflare já respondem só no hostname configurado. Este passo fica opcional / futuro.

Se precisar:

1. Dashboard → **Rules → Redirect Rules → Create rule**.
2. Filtro: `Hostname equals www.<DOMAIN>`.
3. Ação: **Dynamic** redirect → `concat("https://<DOMAIN>", http.request.uri.path)`, status 301, preserve query string.

## Passo 7 — CDN

Com o CNAME proxied (orange cloud) no Passo 2, todo tráfego HTTP/HTTPS já passa pelo edge Cloudflare — CDN está ativo por default. Para forçar cache de assets estáticos:

1. **Rules → Cache Rules → Create rule**.
2. Filtro: `URI Path matches ".+\\.(css|js|png|jpg|jpeg|svg|woff2?|ico)$"`.
3. Eligible for cache: **Yes**. Edge TTL: `1 month`. Browser TTL: `1 week`.

Confirmar resposta: `curl -I https://<DOMAIN>/styles.css` deve trazer `cf-cache-status: HIT` (após primeiro acesso que populou o cache).

## Passo 8 — Validação final (DoD)

Rodar os checks abaixo e anexar evidência em comentário na [AND-27](/AND/issues/AND-27).

**Atalho — script automatizado** (cobre itens 1–4 de uma vez):

```bash
./scripts/validate-domain.sh <DOMAIN>
# ex.: ./scripts/validate-domain.sh agents.starkmkt.com
```

Saída esperada: PASS para certificado, redirect http→https, 5 security headers e `cf-cache-status`. Exit code `0` = aprovado no DoD automatizado.

Checks manuais equivalentes (se preferir rodar um a um):

```bash
# 1. Certificado válido
curl -IsS https://<DOMAIN>/ | head -n 5

# 2. Redirect http → https
curl -IsS http://<DOMAIN>/ | head -n 5   # esperar 301 → https

# 3. Security headers presentes
curl -IsS https://<DOMAIN>/ | grep -Ei "^(strict-transport-security|x-content-type-options|referrer-policy|permissions-policy|x-frame-options):"

# 4. CDN hit
curl -IsS https://<DOMAIN>/styles.css | grep -i cf-cache-status
```

Scan externo (obrigatório para o DoD):

- **SSL Labs:** https://www.ssllabs.com/ssltest/analyze.html?d=<DOMAIN> → nota ≥ **A**.
- (Opcional) **securityheaders.com:** mínimo nota **A**.

## Renovação de certificado

**Totalmente automática.** Cloudflare Universal SSL renova Let's Encrypt / Google Trust Services a cada ~90 dias sem ação humana. Revisar **SSL/TLS → Edge Certificates** uma vez por trimestre para garantir que:

1. O Universal Certificate está **Active**.
2. A data de expiração está sempre > 30 dias no futuro.

Se por algum motivo o certificado falhar (ex.: CNAME removido), Cloudflare marca a zona com aviso no dashboard e envia e-mail para o contato técnico da conta.

## Rollback rápido

Se algo der errado e o site cair:

1. Pausar Cloudflare: **Overview → Advanced Actions → Pause Cloudflare on Site** — tráfego bypassa o proxy e vai direto no DNS original / GitHub Pages.
2. Ou: no DNS, trocar o proxy status do CNAME para **DNS only** (cinza) — mantém resolução mas remove CDN/TLS edge. GitHub Pages ainda responde em HTTPS para o custom domain, mas perde CDN e security headers até reativar.

## Referências

- [GitHub Pages custom domain + Cloudflare](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site)
- [Cloudflare SSL/TLS modes](https://developers.cloudflare.com/ssl/origin-configuration/ssl-modes/)
- [Cloudflare Transform Rules — Modify Response Header](https://developers.cloudflare.com/rules/transform/response-header-modification/)
- Source issue: [AND-27](/AND/issues/AND-27)
