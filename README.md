# Agent Showcase v2 - Analytics + SEO

Este projeto usa **GA4** para rastreamento de visitas e conversões e gera automaticamente os artefatos de SEO tecnico.

## Configurar variaveis de ambiente

1. Exporte as variaveis:

```bash
export GA4_MEASUREMENT_ID="G-XXXXXXXXXX"
export OPENCLAW_LEAD_URL="https://openclaw.seudominio.com/new-lead"
export LEAD_CAPTURE_ENDPOINT="https://formspree.io/f/XXXXXXXX"
export ANALYTICS_DEBUG="true"
export SITE_URL="https://seu-dominio.com"
```

2. Gere o arquivo de configuracao consumido no frontend:

```bash
npm run build
```

O build gera:

- `analytics-config.js` (config GA4/OpenClaw/lead capture)
- `sitemap.xml`
- `robots.txt`
- paginas por agente em `agents/*.html`
- imagens Open Graph em `assets/og/*.svg`

## SEO basico (AND-21)

- `sitemap.xml` cobre home (`/`) + uma rota por agente (`/agents/<slug>.html`).
- `robots.txt` permite indexacao e aponta para o sitemap.
- Home e paginas de agente recebem:
  - `title` unico
  - `meta description` unica
  - `link rel="canonical"`
  - Open Graph (`og:title`, `og:description`, `og:image`, `og:url`)
  - Twitter (`twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`)
- As rotas e metadados sao gerados com base em `agents-data.js`; ao adicionar um agente ali e rodar `npm run build`, sitemap/paginas OG sao atualizados sem edicao manual adicional.

### Variavel obrigatoria para canonical/sitemap em producao

Defina `SITE_URL` (ex.: `https://seu-dominio.com`) no ambiente de build para que canonical, `og:url`, `og:image` e `robots.txt` usem o dominio final correto.

## Eventos implementados

- `page_view`: automatico via `gtag('config', ...)`.
- `cta_contratar_click`: disparado ao clicar no botao "Contratar <agente>".
  - payload: `{ agentId }`
- `lead_submitted`: disparado em dois fluxos.
  - payload `{ origin: "form_footer" }` ao enviar formulario do footer
  - payload `{ origin: "openclaw" }` ao clicar no link OpenClaw

## Captura de e-mail no rodapé (AND-24)

O formulário do rodapé (`#footerLeadForm`) captura e-mails para o PM acompanhar leads fora do fluxo OpenClaw.

### Decisão de persistência

Escolhemos um **endpoint webhook configurável** (`LEAD_CAPTURE_ENDPOINT`) em vez de um backend próprio. Motivos:

- O site é estático (servido em GitHub Pages / Cloudflare Pages); manter zero operação reduz superfície.
- O endpoint é público por design nos provedores suportados — não há credencial sensível no cliente.
- O PM pode trocar o provedor sem alterar código, só trocando a env var no deploy.

### Provedor recomendado e alternativas

- **Formspree** (`https://formspree.io/f/<form-id>`) — zero setup, painel com todos os envios, notificação por e-mail para o PM. Ver `https://formspree.io/`.
- **Buttondown** / **ConvertKit** / **Mailchimp** — assinaturas de newsletter (custom URL por conta).
- **Google Apps Script Web App** — mantém leads em uma planilha do Google Sheets (ideal quando o PM quer manipular os dados em planilha).
- **Zapier / Make Catch Hook** — se o PM já roteia leads via automação existente.
- **Cloudflare Worker + KV** ou **Supabase Edge Function** — usar quando precisar de rate-limit server-side ou lógica custom (ex.: dedupe por domínio).

Qualquer um dos provedores acima aceita `POST application/json` com o payload abaixo.

### Payload enviado

```json
{
  "email": "voce@empresa.com",
  "origin": "form_footer",
  "source": "agent_showcase_footer",
  "submittedAt": "2026-04-16T20:00:00.000Z",
  "pageUrl": "https://agents.paperclip.local/"
}
```

### Anti-spam

- **Honeypot** (`input[name="company"]`) posicionado off-screen via CSS. Se um bot preencher, o submit é descartado e o formulário mostra confirmação falsa (não vaza o trap).
- **Rate limit client-side** em `localStorage` (`paperclip.leadFooter.lastSubmitAt`): 30 segundos entre envios no mesmo navegador. Mostra mensagem de erro caso reenviado antes.
- Para rate-limit adicional server-side, configure no provedor escolhido (Formspree tem proteção anti-spam nativa — hCaptcha opcional na conta gratuita).

### Onde o PM lê os leads

Depende do provedor configurado:

- Formspree → painel em `https://formspree.io/forms/<form-id>/submissions` + e-mail de notificação.
- Buttondown → lista de assinantes no painel Buttondown.
- Google Apps Script → planilha Google Sheets ligada ao script.
- Cloudflare Worker / Supabase → painel próprio (KV keys / tabela `leads`).

### Degradação quando endpoint não está configurado

Se `LEAD_CAPTURE_ENDPOINT` estiver vazio (ex.: rodando `npm run build` local sem a env var), o formulário:

- ainda valida o e-mail client-side
- ainda dispara o evento `lead_submitted` com `origin: "form_footer"` (captado pelo GA4)
- mostra a confirmação visual normalmente
- **não persiste** o e-mail — apenas instrumentação

Isso é intencional para não quebrar dev/CI. Configure a env var no ambiente de produção para ativar a persistência.

## Como validar localmente

1. Sirva a pasta com um servidor estatico (exemplo: `npx serve .`).
2. Abra o site no navegador e execute:
   - clique em "Contratar <agente>"
   - envio do formulario do footer
   - clique no link OpenClaw
3. Verifique no DevTools:
   - requisicoes para `https://www.googletagmanager.com/gtag/js`
   - eventos enviados para endpoints do GA4

## Painel para PM

No GA4:

1. Acesse **Reports > Realtime** para validar disparos imediatos.
2. Acesse **Explore** para montar painel com:
   - usuarios/visitas unicas
   - taxa de `cta_contratar_click`
   - total de `lead_submitted` por `origin`

## Pipeline de deploy e Lighthouse CI

Nenhum deploy em produção sai com Lighthouse abaixo de **95** em Performance, Accessibility, Best Practices ou SEO. O gate está em `.github/workflows/ci.yml` (rodado em todo PR/push) e replicado em `.github/workflows/deploy.yml` (pré-flight antes de promover para produção).

### Arquivos relevantes

- `.lighthouserc.json` — lista de rotas testadas, thresholds e preset (`desktop` por padrão).
- `.github/workflows/ci.yml` — build → lint → Lighthouse ≥ 95 em PRs.
- `.github/workflows/e2e.yml` — Playwright E2E (owned pela [AND-28](/AND/issues/AND-28), rodado em paralelo).
- `.github/workflows/deploy.yml` — pré-flight (lint + E2E + Lighthouse) e só promove para produção quando revisor aprova o environment `production` no GitHub.

Configure **Settings → Branches → main → Require status checks** para exigir `CI / quality-gate` e `E2E / and-28-e2e` antes de merge.

### Rodar o Lighthouse CI localmente

```bash
# 1. Instale as dependências
npm ci

# 2. Gere o analytics-config.js
npm run build

# 3. Rode o gate desktop (sobe um http-server em :4173, executa 3 runs e avalia os assertions)
npm run lh:local

# 4. Rode o gate mobile com os mesmos thresholds
npm run lh:local:mobile

# 5. (Opcional) rode desktop + mobile em sequencia
npm run lh:local:all
```

Os relatórios desktop ficam em `.lighthouseci/` e os mobile em `.lighthouseci-mobile/` (HTML + JSON). Abra `*.report.html` para inspecionar falhas. Cada assertion violada aparece no console com o caminho exato (`categories:performance`, `audits:unused-javascript`, etc).

### Adicionar novas rotas ao gate

Quando surgirem páginas por agente (issue [AND-21](/AND/issues/AND-21)), acrescente cada URL em `ci.collect.url` dentro de `.lighthouserc.json`:

```json
"url": [
  "http://127.0.0.1:4173/",
  "http://127.0.0.1:4173/agents/claudecoder.html",
  "http://127.0.0.1:4173/agents/codexcoder.html"
]
```

### Reproduzir uma falha de regressão

Para validar que o gate rejeita um PR ruim, introduza manualmente algo que puxa o score para baixo (ex.: adicionar `<img>` sem `alt`, remover `lang` do `<html>`, servir um PNG enorme) e rode `npm run lh:local`. O exit code do comando será diferente de zero e o workflow falha.

### Promover para produção

1. Merge na `main` dispara `deploy.yml`.
2. O job `verify` re-executa lint + E2E + Lighthouse.
3. Se tudo passa, o job `deploy` fica em "waiting" aguardando aprovação do environment `production` (configurado em **Settings → Environments → production** do repositório com revisores obrigatórios).
4. Aprovador clica **Review deployments** no GitHub; o site é publicado (GitHub Pages por padrão — trocar por Cloudflare/Vercel em [AND-27](/AND/issues/AND-27)).

### Variáveis do repositório necessárias

- `vars.GA4_MEASUREMENT_ID`
- `vars.OPENCLAW_LEAD_URL`

Configurar em **Settings → Secrets and variables → Actions → Variables**.

## Domínio, SSL e CDN (produção)

Produção é servida via GitHub Pages com **Cloudflare em proxy mode** à frente (DNS, SSL, CDN, HSTS e Transform Rules para security headers). O runbook completo está em [`docs/DOMAIN-SETUP.md`](docs/DOMAIN-SETUP.md) — inclui:

- Configurar zona + CNAME apontando para GitHub Pages.
- SSL/TLS em **Full (strict)**, **Always Use HTTPS** e **HSTS** (max-age 6 meses).
- Transform Rule com `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e `X-Frame-Options`.
- Cache Rule para assets estáticos (`cf-cache-status: HIT`).
- Checklist de validação (`curl`, SSL Labs ≥ A).
- Renovação de certificado: automática via Cloudflare Universal SSL — nenhuma ação manual.

Domínio oficial aguardando aprovação do CEO (ver [AND-27](/AND/issues/AND-27)). Candidato default: `agents.starkmkt.com`.
