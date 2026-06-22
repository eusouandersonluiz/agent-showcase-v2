import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const scriptDirectory = dirname(fileURLToPath(import.meta.url));
const rootDirectory = resolve(scriptDirectory, "..");

const { site, agents } = require("../agents-data.js");

function normalizeBaseUrl(rawUrl) {
    const fallback = String(site.baseUrlFallback || "http://127.0.0.1:4173").trim();
    const candidate = String(rawUrl || "").trim() || fallback;

    try {
        const normalized = new URL(candidate);
        normalized.pathname = "/";
        normalized.search = "";
        normalized.hash = "";
        return normalized.toString().replace(/\/$/, "");
    } catch {
        return fallback.replace(/\/$/, "");
    }
}

function absoluteUrl(baseUrl, pathname) {
    return new URL(pathname, `${baseUrl}/`).toString();
}

function escapeHtml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

function escapeXml(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&apos;");
}

function truncate(value, maxLength) {
    const text = String(value || "").trim();
    if (text.length <= maxLength) {
        return text;
    }
    return `${text.slice(0, Math.max(0, maxLength - 1)).trimEnd()}…`;
}

function buildMetaTags({
    title,
    description,
    canonicalUrl,
    imageUrl
}) {
    const safeTitle = escapeHtml(title);
    const safeDescription = escapeHtml(description);
    const safeCanonical = escapeHtml(canonicalUrl);
    const safeImage = escapeHtml(imageUrl);

    return [
        `<meta name="description" content="${safeDescription}">`,
        `<link rel="canonical" href="${safeCanonical}">`,
        `<meta property="og:type" content="website">`,
        `<meta property="og:locale" content="${escapeHtml(site.locale || "pt_BR")}">`,
        `<meta property="og:site_name" content="${escapeHtml(site.title)}">`,
        `<meta property="og:title" content="${safeTitle}">`,
        `<meta property="og:description" content="${safeDescription}">`,
        `<meta property="og:image" content="${safeImage}">`,
        `<meta property="og:url" content="${safeCanonical}">`,
        `<meta name="twitter:card" content="summary_large_image">`,
        `<meta name="twitter:title" content="${safeTitle}">`,
        `<meta name="twitter:description" content="${safeDescription}">`,
        `<meta name="twitter:image" content="${safeImage}">`
    ].join("\n    ");
}

function renderOgImageSvg({ title, subtitle, accentStart, accentEnd }) {
    const safeTitle = escapeXml(truncate(title, 42));
    const safeSubtitle = escapeXml(truncate(subtitle, 92));
    const safeAccentStart = escapeXml(accentStart);
    const safeAccentEnd = escapeXml(accentEnd);

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1200" y2="630" gradientUnits="userSpaceOnUse">
      <stop stop-color="#0F1117"/>
      <stop offset="1" stop-color="#1B1F2C"/>
    </linearGradient>
    <linearGradient id="accent" x1="120" y1="120" x2="1080" y2="510" gradientUnits="userSpaceOnUse">
      <stop stop-color="${safeAccentStart}"/>
      <stop offset="1" stop-color="${safeAccentEnd}"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#bg)"/>
  <rect x="72" y="72" width="1056" height="486" rx="28" fill="url(#accent)" opacity="0.16"/>
  <rect x="72" y="72" width="1056" height="486" rx="28" stroke="rgba(255,255,255,0.18)"/>
  <text x="120" y="230" fill="#F8FAFC" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="68" font-weight="700">${safeTitle}</text>
  <text x="120" y="306" fill="#D7DBE8" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="36" font-weight="500">${safeSubtitle}</text>
  <text x="120" y="512" fill="#9AA3BA" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="28">paperclip.ai · Agent Showcase</text>
</svg>
`;
}

function updateIndexSeoBlock({ baseUrl }) {
    const indexPath = resolve(rootDirectory, "index.html");
    const indexHtml = readFileSync(indexPath, "utf8");
    const canonicalUrl = absoluteUrl(baseUrl, "/");
    const imageUrl = absoluteUrl(baseUrl, site.defaultOgImagePath);
    const seoBlock = `<!-- SEO_META_START -->
    ${buildMetaTags({
        title: site.title,
        description: site.description,
        canonicalUrl,
        imageUrl
    })}
    <!-- SEO_META_END -->`;

    const updatedHtml = indexHtml.replace(
        /<!-- SEO_META_START -->[\s\S]*?<!-- SEO_META_END -->/,
        seoBlock
    );

    writeFileSync(indexPath, updatedHtml, "utf8");
}

function renderAgentPage({ agent, baseUrl }) {
    const pagePath = `/agents/${agent.slug}.html`;
    const canonicalUrl = absoluteUrl(baseUrl, pagePath);
    const ogImagePath = `/assets/og/agent-${agent.slug}.svg`;
    const ogImageUrl = absoluteUrl(baseUrl, ogImagePath);
    const pageTitle = String(agent.seoTitle || `${agent.name} | ${site.title}`);
    const pageDescription = String(
        agent.seoDescription || `Conheça o agente ${agent.name} da Paperclip e contrate este perfil pelo fluxo OpenClaw.`
    );

    return `<!DOCTYPE html>
<html lang="${escapeHtml(site.language || "pt-BR")}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    ${buildMetaTags({
        title: pageTitle,
        description: pageDescription,
        canonicalUrl,
        imageUrl: ogImageUrl
    })}
    <title>${escapeHtml(pageTitle)}</title>
    <link rel="stylesheet" href="../styles.css">
    <style>
        .agent-page-main {
            max-width: 900px;
            margin: 0 auto;
            padding: 48px 24px 72px;
        }
        .agent-breadcrumb {
            display: inline-flex;
            color: var(--text-muted);
            text-decoration: none;
            margin-bottom: 28px;
        }
        .agent-breadcrumb:hover {
            color: var(--text);
        }
        .agent-profile-card {
            background: var(--surface);
            border: 1px solid var(--border);
            border-radius: var(--radius);
            padding: 28px;
        }
        .agent-page-head {
            display: flex;
            align-items: center;
            gap: 16px;
            margin-bottom: 16px;
        }
        .agent-page-icon {
            width: 56px;
            height: 56px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            border-radius: 14px;
            font-size: 1.65rem;
            background: rgba(108, 99, 255, 0.18);
        }
        .agent-page-title {
            font-size: 1.8rem;
            margin: 0;
        }
        .agent-page-subtitle {
            color: var(--text-muted);
            margin: 4px 0 0;
        }
        .agent-page-meta {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin: 18px 0 22px;
        }
        .agent-page-value {
            font-size: 1.1rem;
            line-height: 1.45;
            color: var(--text);
            font-weight: 600;
            margin: 0 0 14px;
        }
        .agent-page-capabilities {
            color: var(--text-muted);
            line-height: 1.65;
            margin-bottom: 24px;
        }
        .agent-page-actions {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
        }
        .agent-openclaw-cta {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            text-decoration: none;
            border: 1px solid var(--accent);
            background: linear-gradient(135deg, var(--accent), #5c57d9);
            color: #fff;
            border-radius: 8px;
            padding: 10px 16px;
            font-weight: 600;
        }
        .agent-openclaw-cta:hover {
            transform: translateY(-1px);
            box-shadow: 0 8px 16px rgba(108, 99, 255, 0.2);
        }
        .agent-openclaw-cta:focus-visible {
            outline: 2px solid var(--text);
            outline-offset: 2px;
        }
    </style>
</head>
<body>
    <main class="agent-page-main">
        <a class="agent-breadcrumb" href="../index.html">← Voltar para o showcase</a>
        <article class="agent-profile-card">
            <header class="agent-page-head">
                <span class="agent-page-icon" aria-hidden="true">${escapeHtml(agent.icon)}</span>
                <div>
                    <h1 class="agent-page-title">${escapeHtml(agent.name)}</h1>
                    <p class="agent-page-subtitle">${escapeHtml(agent.title)}</p>
                </div>
            </header>

            ${agent.valueHeadline ? `<p class="agent-page-value" data-testid="agent-page-value">${escapeHtml(agent.valueHeadline)}</p>` : ""}

            <p class="agent-page-capabilities">${escapeHtml(agent.capabilities)}</p>

            <div class="agent-page-meta" aria-label="Configuração do agente">
                <span class="meta-tag">${escapeHtml(agent.role)}</span>
                <span class="meta-tag">${escapeHtml(agent.adapter)}</span>
                ${agent.reportsTo ? `<span class="meta-tag">reporta para ${escapeHtml(agent.reportsTo)}</span>` : `<span class="meta-tag">topo da hierarquia</span>`}
            </div>

            <div class="agent-page-actions">
                <a
                    id="agentHireLink"
                    class="agent-openclaw-cta"
                    href="../index.html?agent=${escapeHtml(agent.id)}#como-contratar"
                    data-agent-id="${escapeHtml(agent.id)}"
                    data-testid="agent-page-hire"
                >
                    Contratar ${escapeHtml(agent.name)}
                </a>
            </div>
        </article>
    </main>

    <script src="../analytics-config.js"></script>
    <script src="../analytics.js"></script>
</body>
</html>
`;
}

function generateSitemapXml({ baseUrl, agentList }) {
    const urls = ["/", ...agentList.map((agent) => `/agents/${agent.slug}.html`)];
    const body = urls
        .map((routePath) => `  <url>\n    <loc>${escapeXml(absoluteUrl(baseUrl, routePath))}</loc>\n  </url>`)
        .join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

function generateRobotsTxt({ baseUrl }) {
    return `User-agent: *
Allow: /

Sitemap: ${absoluteUrl(baseUrl, "/sitemap.xml")}
`;
}

function generateSeoAssets() {
    const configuredBaseUrl = process.env.SITE_URL || process.env.PUBLIC_SITE_URL || "";
    const baseUrl = normalizeBaseUrl(configuredBaseUrl);
    const agentsDirectory = resolve(rootDirectory, "agents");
    const ogDirectory = resolve(rootDirectory, "assets", "og");

    mkdirSync(agentsDirectory, { recursive: true });
    mkdirSync(ogDirectory, { recursive: true });

    updateIndexSeoBlock({ baseUrl });

    const palette = [
        ["#6C63FF", "#4F46E5"],
        ["#34D399", "#059669"],
        ["#60A5FA", "#2563EB"],
        ["#FBBF24", "#F59E0B"],
        ["#F87171", "#EF4444"],
        ["#A78BFA", "#7C3AED"]
    ];

    writeFileSync(
        resolve(ogDirectory, "home.svg"),
        renderOgImageSvg({
            title: "Agent Showcase",
            subtitle: "Conheca o time de agentes da Paperclip",
            accentStart: "#6C63FF",
            accentEnd: "#4F46E5"
        }),
        "utf8"
    );

    agents.forEach((agent, index) => {
        const [accentStart, accentEnd] = palette[index % palette.length];
        writeFileSync(
            resolve(ogDirectory, `agent-${agent.slug}.svg`),
            renderOgImageSvg({
                title: agent.name,
                subtitle: agent.title,
                accentStart,
                accentEnd
            }),
            "utf8"
        );

        writeFileSync(
            resolve(agentsDirectory, `${agent.slug}.html`),
            renderAgentPage({ agent, baseUrl }),
            "utf8"
        );
    });

    writeFileSync(
        resolve(rootDirectory, "sitemap.xml"),
        generateSitemapXml({ baseUrl, agentList: agents }),
        "utf8"
    );

    writeFileSync(
        resolve(rootDirectory, "robots.txt"),
        generateRobotsTxt({ baseUrl }),
        "utf8"
    );

    console.log(`SEO assets generated for ${agents.length} agent routes with base URL: ${baseUrl}`);
}

generateSeoAssets();
