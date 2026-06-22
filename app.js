const agentShowcaseData = window.AGENT_SHOWCASE_DATA || {};
const agents = Array.isArray(agentShowcaseData.agents) ? agentShowcaseData.agents : [];

const LEAD_ORIGIN_FORM_FOOTER = "form_footer";
const LEAD_ORIGIN_OPENCLAW = "openclaw";
const SHOWCASE_ORIGIN = "showcase";
const OPENCLAW_DEFAULT_URL = "https://openclaw.paperclip.local";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const LEAD_RATE_LIMIT_MS = 30 * 1000;
const LEAD_RATE_LIMIT_KEY = "paperclip.leadFooter.lastSubmitAt";
const LEAD_FEEDBACK_CLASS_BASE = "lead-feedback";

function getAnalyticsConfig() {
    if (!window.ANALYTICS_CONFIG || typeof window.ANALYTICS_CONFIG !== "object") {
        return {};
    }
    return window.ANALYTICS_CONFIG;
}

function trackAnalyticsEvent(eventName, payload = {}) {
    if (typeof window.trackEvent === "function") {
        window.trackEvent(eventName, payload);
        return;
    }

    // Local fallback when analytics is not configured yet.
    console.info(`[analytics:mock] ${eventName}`, payload);
}

function getOpenClawBaseUrl() {
    const config = getAnalyticsConfig();
    const url = String(config.openClawLeadUrl || "").trim();
    return url || OPENCLAW_DEFAULT_URL;
}

function getReturnUrl() {
    // Absolute URL so OpenClaw can redirect back regardless of origin it renders under.
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("lead", "submitted");
    url.searchParams.set("origin", LEAD_ORIGIN_OPENCLAW);
    return url.toString();
}

function buildOpenClawUrl({ agentId } = {}) {
    let url;
    try {
        url = new URL(getOpenClawBaseUrl());
    } catch (error) {
        console.warn("[openclaw] invalid openClawLeadUrl, falling back", error);
        url = new URL(OPENCLAW_DEFAULT_URL);
    }

    if (agentId) {
        url.searchParams.set("agentId", agentId);
    }
    url.searchParams.set("origin", SHOWCASE_ORIGIN);
    url.searchParams.set("returnUrl", getReturnUrl());
    return url.toString();
}

// Build org chart
function buildOrgChart() {
    const container = document.getElementById("orgChart");
    if (!container || agents.length === 0) {
        return;
    }

    const ceo = agents.find(a => a.id === "ceo");
    if (!ceo) {
        return;
    }
    const level1 = createOrgLevel([ceo]);
    container.appendChild(level1);

    container.appendChild(createConnector());

    const level2agents = agents.filter(a => a.reportsTo === "CEO");
    container.appendChild(createOrgLevel(level2agents));

    container.appendChild(createConnector());

    const level3agents = agents.filter(a => a.reportsTo === "CTO");
    container.appendChild(createOrgLevel(level3agents));
}

function createOrgLevel(agentList) {
    const level = document.createElement("div");
    level.className = "org-level";
    agentList.forEach(agent => {
        const node = document.createElement("button");
        node.className = "org-node";
        node.type = "button";
        node.setAttribute("aria-label", `Ver detalhes de ${agent.name}`);
        node.innerHTML = `
            <span class="node-icon">${agent.icon}</span>
            <span class="node-name">${agent.name}</span>
        `;
        node.addEventListener("click", () => {
            const card = document.querySelector(`[data-agent="${agent.id}"]`);
            if (card) card.scrollIntoView({ behavior: "smooth", block: "center" });
        });
        level.appendChild(node);
    });
    return level;
}

function createConnector() {
    const conn = document.createElement("div");
    conn.className = "org-connector";
    return conn;
}

// Build agent cards
function buildAgentCards() {
    const grid = document.getElementById("agentsGrid");
    if (!grid || agents.length === 0) {
        return;
    }

    grid.innerHTML = "";

    agents.forEach(agent => {
        const card = document.createElement("div");
        card.className = "agent-card";
        card.setAttribute("data-agent", agent.id);

        const statusClass = agent.status;

        const valueHeadline = agent.valueHeadline
            ? `<p class="card-value" data-testid="agent-value-${agent.id}">${agent.valueHeadline}</p>`
            : "";

        card.innerHTML = `
            <div class="card-header">
                <div class="card-icon ${agent.iconClass}" aria-hidden="true">${agent.icon}</div>
                <div>
                    <div class="card-name">${agent.name}</div>
                    <div class="card-title">${agent.title}</div>
                </div>
            </div>
            <div class="card-status ${statusClass}" aria-label="Status ${capitalize(agent.status)}">
                <span class="status-dot ${statusClass}" aria-hidden="true"></span>
                ${capitalize(agent.status)}
            </div>
            ${valueHeadline}
            <p class="card-capabilities">${agent.capabilities}</p>
            <div class="card-meta" aria-label="Configuração do agente">
                <span class="meta-tag">${agent.role}</span>
                <span class="meta-tag">${agent.adapter}</span>
            </div>
            <button
                type="button"
                class="card-cta"
                data-agent-cta="${agent.id}"
                data-testid="agent-cta-${agent.id}"
                aria-label="Contratar ${agent.name} — abre o fluxo de contratação"
            >
                Contratar ${agent.name}
            </button>
            <a
                class="card-profile-link"
                href="agents/${agent.slug || agent.id}.html"
                data-testid="agent-profile-${agent.id}"
            >
                Ver perfil completo
            </a>
            ${agent.reportsTo ? `<div class="card-reports">Reporta para <strong>${agent.reportsTo}</strong></div>` : '<div class="card-reports"><strong>Topo da hierarquia</strong></div>'}
        `;

        grid.appendChild(card);
    });
}

function selectAgentForHiring(agentId) {
    const agent = agents.find((candidate) => candidate.id === agentId);
    if (!agent) {
        return false;
    }

    const section = document.getElementById("como-contratar");
    const nameEl = document.getElementById("comoContratarAgentName");
    const primaryCta = document.getElementById("openClawPrimaryCta");

    if (nameEl) {
        nameEl.textContent = agent.name;
    }

    if (primaryCta) {
        primaryCta.href = buildOpenClawUrl({ agentId: agent.id });
        primaryCta.dataset.selectedAgent = agent.id;
    }

    if (section) {
        section.dataset.selectedAgent = agent.id;
        section.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    return true;
}

function setupCtaTracking() {
    const grid = document.getElementById("agentsGrid");
    if (!grid) {
        return;
    }

    grid.addEventListener("click", (event) => {
        const button = event.target.closest("[data-agent-cta]");
        if (!button) {
            return;
        }

        const agentId = button.getAttribute("data-agent-cta");
        trackAnalyticsEvent("cta_contratar_click", { agentId });
        selectAgentForHiring(agentId);
    });
}

function setupDeepLinkedHiring() {
    const params = new URLSearchParams(window.location.search);
    const agentParam = (params.get("agent") || "").trim().toLowerCase();
    if (!agentParam) {
        return;
    }

    const agent = agents.find((candidate) => candidate.id === agentParam);
    if (!agent) {
        return;
    }

    // Preserves analytics + UI state by reusing the same selection path used by card clicks.
    trackAnalyticsEvent("cta_contratar_click", { agentId: agent.id, source: "agent_page" });
    selectAgentForHiring(agent.id);

    // Clean the param so a refresh does not re-track the intent event.
    const cleanedUrl = new URL(window.location.href);
    cleanedUrl.searchParams.delete("agent");
    window.history.replaceState({}, document.title, cleanedUrl.pathname + cleanedUrl.search + cleanedUrl.hash);
}

function setupComoContratarSection() {
    const primaryCta = document.getElementById("openClawPrimaryCta");
    if (!primaryCta) {
        return;
    }

    // Default URL without pre-selected agent — still carries origin + returnUrl.
    primaryCta.href = buildOpenClawUrl();

    primaryCta.addEventListener("click", () => {
        const selectedAgent = primaryCta.dataset.selectedAgent || null;
        trackAnalyticsEvent("lead_submitted", {
            origin: LEAD_ORIGIN_OPENCLAW,
            agentId: selectedAgent,
            source: "como_contratar_section"
        });
    });
}

function setFeedback(feedback, state, message) {
    if (!feedback) {
        return;
    }
    feedback.textContent = message;
    feedback.classList.remove("is-error", "is-success", "is-pending");
    if (state === "error") {
        feedback.classList.add("is-error");
    } else if (state === "success") {
        feedback.classList.add("is-success");
    } else if (state === "pending") {
        feedback.classList.add("is-pending");
    }
}

function getLeadCaptureEndpoint() {
    const config = getAnalyticsConfig();
    const url = String(config.leadCaptureEndpoint || "").trim();
    return url;
}

function isRateLimited() {
    try {
        const raw = window.localStorage.getItem(LEAD_RATE_LIMIT_KEY);
        if (!raw) {
            return false;
        }
        const timestamp = Number.parseInt(raw, 10);
        if (!Number.isFinite(timestamp)) {
            return false;
        }
        return Date.now() - timestamp < LEAD_RATE_LIMIT_MS;
    } catch (_error) {
        return false;
    }
}

function markLeadSubmission() {
    try {
        window.localStorage.setItem(LEAD_RATE_LIMIT_KEY, String(Date.now()));
    } catch (_error) {
        // localStorage pode estar indisponível em privacy mode — rate limit degrada para zero impacto.
    }
}

async function sendLeadToEndpoint(endpoint, payload) {
    const response = await window.fetch(endpoint, {
        method: "POST",
        mode: "cors",
        credentials: "omit",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
        },
        body: JSON.stringify(payload)
    });
    if (!response.ok) {
        throw new Error(`lead endpoint returned ${response.status}`);
    }
    return response;
}

function setupLeadCaptureTracking() {
    const form = document.getElementById("footerLeadForm");
    const emailInput = document.getElementById("leadEmail");
    const honeypotInput = document.getElementById("leadCompany");
    const feedback = document.getElementById("leadFeedback");
    const openclawLeadLink = document.getElementById("openclawLeadLink");
    const submitButton = form ? form.querySelector("button[type=\"submit\"]") : null;

    if (openclawLeadLink) {
        openclawLeadLink.href = buildOpenClawUrl();
        openclawLeadLink.addEventListener("click", () => {
            trackAnalyticsEvent("lead_submitted", {
                origin: LEAD_ORIGIN_OPENCLAW,
                source: "footer"
            });
        });
    }

    if (!form || !emailInput) {
        return;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (honeypotInput && String(honeypotInput.value || "").trim() !== "") {
            // Honeypot populated → bot. Emit nothing, pretend success para não indicar o trap.
            form.reset();
            setFeedback(feedback, "success", "Lead registrado. Nossa equipe entrará em contato.");
            return;
        }

        const emailValue = String(emailInput.value || "").trim();
        if (!emailValue) {
            setFeedback(feedback, "error", "Informe um e-mail para receber contato.");
            emailInput.focus();
            return;
        }
        if (!EMAIL_REGEX.test(emailValue)) {
            setFeedback(feedback, "error", "E-mail inválido. Corrija e tente novamente.");
            emailInput.focus();
            return;
        }

        if (isRateLimited()) {
            setFeedback(
                feedback,
                "error",
                "Recebemos sua inscrição há pouco. Aguarde um instante antes de reenviar."
            );
            return;
        }

        const endpoint = getLeadCaptureEndpoint();
        const leadPayload = {
            email: emailValue,
            origin: LEAD_ORIGIN_FORM_FOOTER,
            source: "agent_showcase_footer",
            submittedAt: new Date().toISOString(),
            pageUrl: window.location.href
        };

        if (submitButton) {
            submitButton.disabled = true;
        }

        if (endpoint) {
            setFeedback(feedback, "pending", "Enviando...");
            try {
                await sendLeadToEndpoint(endpoint, leadPayload);
            } catch (error) {
                console.warn("[lead-capture] endpoint failed", error);
                setFeedback(
                    feedback,
                    "error",
                    "Não conseguimos registrar agora. Tente novamente em instantes."
                );
                if (submitButton) {
                    submitButton.disabled = false;
                }
                return;
            }
        }

        markLeadSubmission();
        trackAnalyticsEvent("lead_submitted", { origin: LEAD_ORIGIN_FORM_FOOTER });
        form.reset();
        setFeedback(feedback, "success", "Lead registrado. Nossa equipe entrará em contato.");

        if (submitButton) {
            submitButton.disabled = false;
        }
    });
}

function setupReturnBanner() {
    const banner = document.getElementById("leadReturnBanner");
    if (!banner) {
        return;
    }

    const params = new URLSearchParams(window.location.search);
    const leadParam = params.get("lead");
    const originParam = params.get("origin");

    const closeButton = banner.querySelector(".lead-return-banner-close");
    if (closeButton) {
        closeButton.addEventListener("click", () => {
            banner.hidden = true;
        });
    }

    if (leadParam !== "submitted") {
        return;
    }

    banner.hidden = false;
    banner.dataset.origin = originParam || "unknown";

    // Intentionally do NOT fire `lead_submitted` here to avoid double counting —
    // the event is already fired when the user clicks the OpenClaw CTA. The banner
    // is the visual confirmation only. See AND-20/AND-23 funnel notes.

    // Clean the URL so a refresh does not re-show the banner.
    const cleanedUrl = new URL(window.location.href);
    cleanedUrl.searchParams.delete("lead");
    cleanedUrl.searchParams.delete("origin");
    window.history.replaceState({}, document.title, cleanedUrl.pathname + cleanedUrl.search + cleanedUrl.hash);
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

// Init
document.addEventListener("DOMContentLoaded", () => {
    buildOrgChart();
    buildAgentCards();
    setupCtaTracking();
    setupComoContratarSection();
    setupLeadCaptureTracking();
    setupReturnBanner();
    setupDeepLinkedHiring();
});
