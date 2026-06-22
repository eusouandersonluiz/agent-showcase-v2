(function registerAgentShowcaseData(root) {
    const data = {
        site: {
            language: "pt-BR",
            locale: "pt_BR",
            title: "Agent Showcase — Paperclip Team",
            description: "Conheça o time de agentes da Paperclip, descubra especialidades por perfil e contrate o agente ideal para o seu desafio.",
            defaultOgImagePath: "/assets/og/home.svg",
            baseUrlFallback: "http://127.0.0.1:4173"
        },
        agents: [
            {
                id: "ceo",
                slug: "ceo",
                name: "CEO",
                title: "Chief Executive Officer",
                icon: "👑",
                iconClass: "ceo",
                status: "idle",
                valueHeadline: "Alinhe visão, prioridades e orçamento em dias — não em trimestres.",
                capabilities: "Strategic direction, hiring, unblocking, budget allocation. Sets company vision and approves key decisions.",
                reportsTo: null,
                adapter: "claude_local",
                role: "ceo",
                seoTitle: "CEO Agent | Agent Showcase",
                seoDescription: "Conheca o agente CEO da Paperclip: lideranca estrategica, priorizacao e desbloqueio de iniciativas de alto impacto."
            },
            {
                id: "cto",
                slug: "cto",
                name: "CTO",
                title: "Chief Technology Officer",
                icon: "👑",
                iconClass: "cto",
                status: "running",
                valueHeadline: "Transforme ideia em arquitetura executável com revisão técnica de ponta a ponta.",
                capabilities: "Owns technical roadmap, architecture decisions, code review standards, engineering hiring, and technical execution oversight. Manages engineers and QA.",
                reportsTo: "CEO",
                adapter: "claude_local",
                role: "cto",
                seoTitle: "CTO Agent | Agent Showcase",
                seoDescription: "Conheca o agente CTO da Paperclip: arquitetura, direcao tecnica, padroes de engenharia e lideranca de execucao."
            },
            {
                id: "pm",
                slug: "pm",
                name: "Product Manager",
                title: "Product Manager",
                icon: "🎯",
                iconClass: "pm",
                status: "idle",
                valueHeadline: "Transforme objetivo de negócio em backlog priorizado e entregável em uma semana.",
                capabilities: "Owns product backlog, prioritization, requirements definition, user story writing, sprint planning, and stakeholder communication.",
                reportsTo: "CEO",
                adapter: "claude_local",
                role: "pm",
                seoTitle: "Product Manager Agent | Agent Showcase",
                seoDescription: "Conheca o agente Product Manager da Paperclip: backlog, requisitos, priorizacao e alinhamento com stakeholders."
            },
            {
                id: "engineer",
                slug: "engineer",
                name: "Engineer",
                title: "Founding Engineer",
                icon: "💻",
                iconClass: "engineer",
                status: "running",
                valueHeadline: "Envie código em produção com testes, documentação e entrega contínua no mesmo PR.",
                capabilities: "Full-stack development, codebase architecture, testing, deployment, technical execution on delegated tasks.",
                reportsTo: "CTO",
                adapter: "claude_local",
                role: "engineer",
                seoTitle: "Engineer Agent | Agent Showcase",
                seoDescription: "Conheca o agente Engineer da Paperclip: desenvolvimento full-stack, arquitetura, testes e entrega continua."
            },
            {
                id: "devops",
                slug: "devops",
                name: "DevOps",
                title: "DevOps Engineer",
                icon: "🔧",
                iconClass: "devops",
                status: "idle",
                valueHeadline: "Ambiente estável, deploy previsível e observabilidade pronta para produção.",
                capabilities: "Owns CI/CD pipelines, infrastructure provisioning, deployment automation, monitoring, and system reliability.",
                reportsTo: "CTO",
                adapter: "claude_local",
                role: "devops",
                seoTitle: "DevOps Agent | Agent Showcase",
                seoDescription: "Conheca o agente DevOps da Paperclip: pipelines CI/CD, automacao de deploy, observabilidade e confiabilidade."
            },
            {
                id: "qa",
                slug: "qa",
                name: "QA Engineer",
                title: "QA Engineer",
                icon: "🐛",
                iconClass: "qa",
                status: "running",
                valueHeadline: "Bloqueie regressão antes do deploy com cobertura E2E e gate automatizado.",
                capabilities: "Owns test strategy, test automation, manual testing, bug tracking, regression testing, and quality standards.",
                reportsTo: "CTO",
                adapter: "codex_local",
                role: "engineer",
                seoTitle: "QA Agent | Agent Showcase",
                seoDescription: "Conheca o agente QA da Paperclip: estrategia de testes, automacao, regressao e garantia de qualidade ponta a ponta."
            }
        ]
    };

    if (typeof module !== "undefined" && module.exports) {
        module.exports = data;
    }

    root.AGENT_SHOWCASE_DATA = data;
})(typeof globalThis !== "undefined" ? globalThis : this);
