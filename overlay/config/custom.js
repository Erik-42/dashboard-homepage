/**
 * Vitrine — couleurs de cadres par catégorie + barres selon le niveau.
 */
(function vitrineEnhance() {
  const DOCKER_SUBTABS = ["CI/CD", "Projets", "Gestion", "Outils", "Infra", "IA", "Autre"];

  function ensureFavicon() {
    if (document.querySelector('link[data-vitrine-favicon]')) return;
    const icons = [
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
    ];
    icons.forEach((spec) => {
      const link = document.createElement("link");
      Object.entries(spec).forEach(([key, value]) => link.setAttribute(key, value));
      link.setAttribute("data-vitrine-favicon", "1");
      document.head.appendChild(link);
    });
  }
  ensureFavicon();

  const CAT_MAP = [
    { match: /scripts\s*ci\/?cd/i, cat: "scripts" },
    { match: /flux\s*ci\/?cd\s*·\s*chaîne/i, cat: "cicd" },
    { match: /flux\s*ci\/?cd/i, cat: "cicd" },
    { match: /^projets/i, cat: "projets" },
    { match: /^gestion/i, cat: "gestion" },
    { match: /^outils/i, cat: "outils" },
    { match: /^docker(\s*·|$)/i, cat: "docker" },
    { match: /infra|raccourcis/i, cat: "infra" },
    { match: /^hermes$/i, cat: "hermes" },
    { match: /^ia/i, cat: "ia" },
    { match: /scripts\s*infra/i, cat: "scripts" },
  ];

  function categoryForTitle(title) {
    const t = (title || "").trim();
    for (const row of CAT_MAP) {
      if (row.match.test(t)) return row.cat;
    }
    return null;
  }

  function tagGroups() {
    document.querySelectorAll(".service-group, .services-group, [class*='service-group']").forEach((group) => {
      const heading =
        group.querySelector(".service-group-name, h2, h3") ||
        group.querySelector("[class*='ServiceGroup']");
      const title = (heading ? heading.textContent : "").trim();
      const dockerMatch = title.match(/^Docker\s·\s*(.+)$/i);
      if (dockerMatch) {
        group.setAttribute("data-vitrine-cat", "docker");
        group.setAttribute("data-docker-subtab", dockerMatch[1].trim());
        return;
      }
      const cat = categoryForTitle(title);
      if (cat) group.setAttribute("data-vitrine-cat", cat);
      if (/flux\s*ci\/?cd\s*·\s*chaîne/i.test(title)) {
        group.setAttribute("data-vitrine-flux-chain", "true");
      }
    });
  }

  function findFluxChainGroup() {
    const tagged = document.querySelector("[data-vitrine-flux-chain]");
    if (tagged) return tagged;
    return [...document.querySelectorAll(".services-group, .service-group")].find((group) => {
      const title = (group.querySelector(".service-group-name, h2")?.textContent || "").trim();
      return /flux\s*ci\/?cd\s*·\s*chaîne/i.test(title);
    }) || null;
  }

  function lockFluxChainGroup() {
    const group = findFluxChainGroup();
    if (!group) return;

    group.setAttribute("data-vitrine-flux-chain", "true");

    const btn = group.querySelector("button");
    if (btn) {
      btn.disabled = true;
      btn.setAttribute("aria-expanded", "true");
      if (!btn.dataset.vitrineFluxLocked) {
        btn.dataset.vitrineFluxLocked = "1";
        btn.addEventListener(
          "click",
          (event) => {
            event.preventDefault();
            event.stopImmediatePropagation();
          },
          true
        );
      }
    }

    group.querySelectorAll(".overflow-hidden").forEach((panel) => {
      panel.style.height = "auto";
      panel.style.maxHeight = "none";
    });

    // Titres sans chiffre unicode (le n° est l’icône en haut à droite)
    group.querySelectorAll(".service-name").forEach((el) => {
      const raw = el.childNodes[0];
      if (raw && raw.nodeType === Node.TEXT_NODE) {
        const cleaned = raw.textContent.replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/u, "");
        if (cleaned !== raw.textContent) raw.textContent = cleaned;
      }
    });
  }

  function fluxCardStatusState(raw) {
    const t = (raw || "").trim().toUpperCase();
    if (!t || t === "—" || t === "-" || t === "…" || t === "...") return "unknown";
    if (/^(OK|SUCCESS|READY|ONLINE|HEALTHY)$/.test(t)) return "ok";
    if (/^(FAIL|FAILED|ERROR|OFF|OFFLINE|DOWN|CANC|CANCELED)$/.test(t)) return "danger";
    if (/^(RUN|RUNNING|WAIT|PENDING|PLAY|BUILDING|QUEUED|MANUAL|WARN)$/.test(t)) return "warn";
    if (/FAIL|ERROR|OFF|DOWN/.test(t)) return "danger";
    if (/RUN|WAIT|PEND|BUILD/.test(t)) return "warn";
    return "ok";
  }

  function readFluxCardStatus(card) {
    let statusValue = "";
    let statusLabel = "";
    card.querySelectorAll(".service-block").forEach((block) => {
      const kids = [...block.children].filter((el) => el.tagName === "DIV");
      if (kids.length < 2) return;
      const value = (kids[0].textContent || "").trim();
      const label = (kids[1].textContent || "").trim().toLowerCase();
      if (label === "status" || label === "runner") {
        statusValue = value;
        statusLabel = label === "runner" ? "Runner" : "Status";
      }
    });
    if (statusValue) {
      return { state: fluxCardStatusState(statusValue), detail: `${statusLabel} ${statusValue}` };
    }

    const values = [...card.querySelectorAll(".service-block > div:first-child")]
      .map((el) => (el.textContent || "").trim())
      .filter(Boolean);
    if (!values.length) return { state: "unknown", detail: "…" };
    if (values.some((v) => /error|fail|indisponible/i.test(v))) {
      return { state: "danger", detail: "Erreur" };
    }
    if (values.every((v) => v === "—" || /^veuillez patienter$/i.test(v))) {
      return { state: "unknown", detail: "…" };
    }
    return { state: "ok", detail: "OK" };
  }

  function layoutFluxChainCards() {
    const group = findFluxChainGroup();
    if (!group) return;

    group.querySelectorAll(".service-card").forEach((card) => {
      const title = card.querySelector(".service-title");
      if (!title) return;

      // Ne jamais déplacer les nœuds React (évite removeChild NotFoundError).
      // Voyant au-dessus des infos widget (service-container), pas en bas de carte.
      card.querySelectorAll(":scope > .vitrine-flux-chain__foot").forEach((foot) => {
        foot.remove();
      });

      const { state, detail } = readFluxCardStatus(card);
      let led = card.querySelector(":scope > .vitrine-card-status");
      if (!led) {
        led = document.createElement("div");
        led.className = "vitrine-card-status";
        led.dataset.vitrineOwned = "1";
        led.setAttribute("role", "status");
        const dot = document.createElement("span");
        dot.className = "vitrine-card-status__dot";
        dot.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.className = "vitrine-card-status__label";
        led.appendChild(dot);
        led.appendChild(label);
      }

      const firstWidget = card.querySelector(":scope > .service-container");
      if (firstWidget) {
        if (led.nextElementSibling !== firstWidget) {
          card.insertBefore(led, firstWidget);
        }
      } else if (led.parentElement !== card || led.previousElementSibling !== title) {
        title.insertAdjacentElement("afterend", led);
      }

      const dot = led.querySelector(".vitrine-card-status__dot");
      const label = led.querySelector(".vitrine-card-status__label");
      if (dot) {
        dot.className = `vitrine-card-status__dot vitrine-card-status__dot--${state}`;
      }
      if (label) {
        const text =
          state === "ok" ? "OK" : state === "warn" ? "En cours" : state === "danger" ? "Arrêté" : "…";
        if (label.textContent !== text) label.textContent = text;
      }
      led.title = detail;
      led.setAttribute("aria-label", detail);
    });
  }

  const PROJETS_FLOW_STEPS = ["ci", "build", "staging", "prod"];
  let projetsCicdCache = { at: 0, data: null };
  let projetsCicdInflight = null;
  const projetsPayloadByApp = Object.create(null);

  function findProjetsGroup() {
    return document.querySelector('[data-vitrine-cat="projets"]');
  }

  function appIdFromCard(card) {
    const href =
      card.querySelector("a[href*='basillecorp.dev']")?.href ||
      card.closest("a[href*='basillecorp.dev']")?.href ||
      "";
    if (!href) return "";
    try {
      const host = new URL(href).hostname.toLowerCase();
      if (host === "basillecorp.dev") return "";
      if (host.endsWith(".staging.basillecorp.dev")) {
        return host.slice(0, -".staging.basillecorp.dev".length);
      }
      if (host.endsWith(".basillecorp.dev")) {
        return host.slice(0, -".basillecorp.dev".length);
      }
    } catch {
      return "";
    }
    return "";
  }

  function stageStateLabel(state) {
    if (state === "done") return "OK";
    if (state === "active") return "En cours";
    if (state === "ready") return "Prêt (manuel)";
    if (state === "error") return "Erreur";
    if (state === "skipped") return "Ignoré";
    return "En attente";
  }

  function ensureProjetsStatusModal() {
    let modal = document.getElementById("vitrine-projets-status-modal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "vitrine-projets-status-modal";
    modal.className = "vitrine-projets-status-modal";
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "vitrine-projets-status-modal-title");
    modal.innerHTML = `
      <button type="button" class="vitrine-projets-status-modal__backdrop" aria-label="Fermer"></button>
      <div class="vitrine-projets-status-modal__dialog">
        <div class="vitrine-projets-status-modal__header">
          <h2 id="vitrine-projets-status-modal-title" class="vitrine-projets-status-modal__title">Statut CI/CD</h2>
          <button type="button" class="vitrine-projets-status-modal__close" aria-label="Fermer">×</button>
        </div>
        <div class="vitrine-projets-status-modal__body"></div>
      </div>
    `;
    document.body.appendChild(modal);

    const close = () => {
      modal.hidden = true;
      modal.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
    };
    modal.querySelector(".vitrine-projets-status-modal__backdrop")?.addEventListener("click", close);
    modal.querySelector(".vitrine-projets-status-modal__close")?.addEventListener("click", close);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) close();
    });
    modal._close = close;
    return modal;
  }

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatDuration(seconds) {
    const n = Number(seconds);
    if (!Number.isFinite(n) || n <= 0) return null;
    if (n < 60) return `${Math.round(n)} s`;
    const m = Math.floor(n / 60);
    const s = Math.round(n % 60);
    return `${m} min ${s} s`;
  }

  function openProjetsStatusModal(appId, payload) {
    const modal = ensureProjetsStatusModal();
    const title = modal.querySelector(".vitrine-projets-status-modal__title");
    const body = modal.querySelector(".vitrine-projets-status-modal__body");
    if (!body) return;

    const name = appId || "projet";
    if (title) title.textContent = `Statut CI/CD — ${name}`;

    if (!payload || payload.available === false) {
      body.innerHTML = `
        <p class="vitrine-projets-status-modal__alert vitrine-projets-status-modal__alert--idle">
          ${escapeHtml(payload?.reason || "Statut indisponible pour ce projet.")}
        </p>
        <p class="vitrine-projets-status-modal__hint">
          Seuls les projets du groupe GitLab <code>basille/apps</code> ont un flux CI/CD suivi ici.
        </p>
        <p class="vitrine-projets-status-modal__hint">
          Les apps Vercel / hors plateforme (ex. portfolio) n’ont pas de barre CI/CD Basille.
        </p>
      `;
    } else {
      const flow = payload.flow || {};
      const pipe = payload.pipeline || {};
      const stages = flow.stages || [];
      const failed = flow.failed_jobs || [];
      const jobs = flow.jobs || [];
      const summaryClass = flow.has_error
        ? "vitrine-projets-status-modal__summary--err"
        : flow.in_prod
          ? "vitrine-projets-status-modal__summary--ok"
          : flow.waiting_for_runner
            ? "vitrine-projets-status-modal__summary--warn"
            : "";

      const stagesHtml = stages
        .map(
          (s) => `
          <li class="vitrine-projets-status-modal__stage vitrine-projets-status-modal__stage--${escapeHtml(s.state || "pending")}">
            <div class="vitrine-projets-status-modal__stage-main">
              <span class="vitrine-projets-status-modal__stage-name">${escapeHtml(s.label || s.id)}</span>
              <span class="vitrine-projets-status-modal__stage-state">${escapeHtml(s.state_label || stageStateLabel(s.state))}</span>
            </div>
            <span class="vitrine-projets-status-modal__stage-status">Statut GitLab : ${escapeHtml(s.status_label || s.status || "pas encore démarré")}</span>
          </li>`
        )
        .join("");

      const failedHtml = failed.length
        ? `
        <section class="vitrine-projets-status-modal__section">
          <h3 class="vitrine-projets-status-modal__section-title">Pourquoi l’erreur</h3>
          <ul class="vitrine-projets-status-modal__errors">
            ${failed
              .map(
                (j) => `
              <li class="vitrine-projets-status-modal__error">
                <strong>Job « ${escapeHtml(j.name || "job")} » en échec</strong>
                <span>Étape GitLab : <code>${escapeHtml(j.stage || "—")}</code></span>
                <span>Cause : <strong>${escapeHtml(j.failure_reason_label || j.failure_reason || "non renseignée")}</strong></span>
                <span>Statut : ${escapeHtml(j.status_label || j.status || "—")}</span>
                ${j.web_url ? `<a href="${escapeHtml(j.web_url)}" target="_blank" rel="noopener">Ouvrir le log du job dans GitLab</a>` : ""}
              </li>`
              )
              .join("")}
          </ul>
        </section>`
        : flow.has_error
          ? `<p class="vitrine-projets-status-modal__alert vitrine-projets-status-modal__alert--err">${escapeHtml(flow.error_summary || "Pipeline en échec.")}</p>`
          : "";

      const jobsHtml = jobs.length
        ? `
        <section class="vitrine-projets-status-modal__section">
          <h3 class="vitrine-projets-status-modal__section-title">Jobs du pipeline (${jobs.length})</h3>
          <ul class="vitrine-projets-status-modal__jobs">
            ${jobs
              .map((j) => {
                const dur = formatDuration(j.duration);
                return `
              <li class="vitrine-projets-status-modal__job vitrine-projets-status-modal__job--${escapeHtml(j.status || "unknown")}">
                <div class="vitrine-projets-status-modal__job-main">
                  <strong>${escapeHtml(j.name || "—")}</strong>
                  <span>${escapeHtml(j.status_label || j.status || "—")}</span>
                </div>
                <span class="vitrine-projets-status-modal__job-meta">Étape ${escapeHtml(j.stage || "—")}${dur ? ` · ${dur}` : ""}${j.allow_failure ? " · allow_failure" : ""}</span>
                ${j.status === "failed" ? `<span class="vitrine-projets-status-modal__job-fail">Cause : ${escapeHtml(j.failure_reason_label || "non renseignée")}</span>` : ""}
                ${j.web_url ? `<a href="${escapeHtml(j.web_url)}" target="_blank" rel="noopener">Log</a>` : ""}
              </li>`;
              })
              .join("")}
          </ul>
        </section>`
        : "";

      body.innerHTML = `
        <p class="vitrine-projets-status-modal__summary ${summaryClass}">
          ${escapeHtml(flow.label || "—")} · ${escapeHtml(String(flow.percent || 0))}% (${escapeHtml(String(flow.done || 0))}/${escapeHtml(String(flow.total || 4))} étapes)
        </p>
        ${flow.detail ? `<p class="vitrine-projets-status-modal__detail">${escapeHtml(flow.detail)}</p>` : ""}
        ${flow.next_action ? `<p class="vitrine-projets-status-modal__next"><strong>Prochaine action :</strong> ${escapeHtml(flow.next_action)}</p>` : ""}
        ${flow.waiting_for_runner ? `<p class="vitrine-projets-status-modal__alert vitrine-projets-status-modal__alert--warn">Aucun runner n’exécute ce pipeline pour l’instant. Les jobs restent en file d’attente.</p>` : ""}
        ${flow.error_summary ? `<p class="vitrine-projets-status-modal__alert vitrine-projets-status-modal__alert--err">${escapeHtml(flow.error_summary)}</p>` : ""}
        <section class="vitrine-projets-status-modal__section">
          <h3 class="vitrine-projets-status-modal__section-title">Étapes du flux Basille</h3>
          <ul class="vitrine-projets-status-modal__stages">${stagesHtml}</ul>
        </section>
        ${failedHtml}
        <section class="vitrine-projets-status-modal__section">
          <h3 class="vitrine-projets-status-modal__section-title">Pipeline GitLab</h3>
          <p class="vitrine-projets-status-modal__meta">
            Branche / tag : <code>${escapeHtml(pipe.ref || "—")}</code>
          </p>
          <p class="vitrine-projets-status-modal__meta">
            Statut pipeline : <strong>${escapeHtml(flow.pipeline_status_label || pipe.status || "—")}</strong>
            ${pipe.id ? ` · #${escapeHtml(String(pipe.id))}` : ""}
          </p>
          <p class="vitrine-projets-status-modal__meta">
            Dossier prod château : <code>${escapeHtml(payload.www_path || `/var/www/${appId}`)}</code>
          </p>
          ${pipe.web_url ? `<p class="vitrine-projets-status-modal__meta"><a href="${escapeHtml(pipe.web_url)}" target="_blank" rel="noopener">Ouvrir le pipeline dans GitLab</a></p>` : ""}
          ${flow.ready_for_prod ? `<p class="vitrine-projets-status-modal__alert vitrine-projets-status-modal__alert--ok">Prêt pour la production — le bouton « Mettre en production » peut être utilisé (connexion admin).</p>` : ""}
          ${flow.in_prod ? `<p class="vitrine-projets-status-modal__alert vitrine-projets-status-modal__alert--ok">Déjà en production sur le château.</p>` : ""}
        </section>
        ${jobsHtml}
        <p class="vitrine-projets-status-modal__hint">Astuce : cliquez le bandeau coloré de la carte pour rouvrir ce détail.</p>
      `;
    }

    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function createProjetsProgressBar(appId) {
    const root = document.createElement("div");
    root.className = "vitrine-progress-bar";
    root.dataset.vitrineOwned = "1";
    root.setAttribute("role", "progressbar");
    root.setAttribute("aria-valuemin", "0");
    root.setAttribute("aria-valuemax", "4");

    const steps = document.createElement("div");
    steps.className = "vitrine-progress-bar__steps";
    PROJETS_FLOW_STEPS.forEach((id) => {
      const step = document.createElement("span");
      step.className = "vitrine-progress-bar__step";
      step.dataset.step = id;
      step.textContent = id === "ci" ? "CI" : id === "build" ? "Build" : id === "staging" ? "Staging" : "Prod";
      steps.appendChild(step);
    });

    const track = document.createElement("div");
    track.className = "vitrine-progress-bar__track";
    const fill = document.createElement("div");
    fill.className = "vitrine-progress-bar__fill";
    track.appendChild(fill);

    const label = document.createElement("button");
    label.type = "button";
    label.className = "vitrine-progress-bar__label";
    label.textContent = "Chargement du flux CI/CD…";
    label.title = "Voir le détail du statut CI/CD";
    label.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      const id = root.dataset.appId || appId;
      openProjetsStatusModal(id, projetsPayloadByApp[id] || { available: false, reason: "Statut non chargé" });
    });

    const detail = document.createElement("p");
    detail.className = "vitrine-progress-bar__detail";
    detail.textContent = "Cliquez pour le détail…";

    root.append(steps, track, label, detail);
    return root;
  }

  function updateProjetsProgressBar(root, payload) {
    if (!root) return;
    const fill = root.querySelector(".vitrine-progress-bar__fill");
    const label = root.querySelector(".vitrine-progress-bar__label");
    const detailEl = root.querySelector(".vitrine-progress-bar__detail");
    const flow = payload?.flow;
    const available = payload?.available !== false;
    const appId = payload?.app_id || root.dataset.appId;
    if (appId) {
      root.dataset.appId = appId;
      projetsPayloadByApp[appId] = payload;
    }

    root.classList.remove(
      "vitrine-progress-bar--ok",
      "vitrine-progress-bar--err",
      "vitrine-progress-bar--warn",
      "vitrine-progress-bar--idle",
      "vitrine-progress-bar--indeterminate"
    );

    if (!available) {
      root.classList.add("vitrine-progress-bar--idle");
      root.setAttribute("aria-valuenow", "0");
      if (fill) fill.style.width = "0%";
      if (label) label.textContent = payload?.reason || "Hors CI/CD Basille";
      if (detailEl) {
        detailEl.textContent = "Pas de pipeline suivi — hors groupe basille/apps.";
      }
      root.querySelectorAll(".vitrine-progress-bar__step").forEach((el) => {
        el.className = "vitrine-progress-bar__step";
      });
      return;
    }

    if (!flow) {
      root.classList.add("vitrine-progress-bar--indeterminate");
      if (label) label.textContent = "Pipeline en attente…";
      if (detailEl) detailEl.textContent = "En attente de données GitLab.";
      return;
    }

    const done = Number(flow.done) || 0;
    const total = Number(flow.total) || 4;
    const percent = Number(flow.percent) || Math.round((done / total) * 100);
    root.setAttribute("aria-valuenow", String(done));
    root.setAttribute("aria-valuemax", String(total));
    if (fill) fill.style.width = `${percent}%`;

    const hasActive = (flow.stages || []).some((s) => s.state === "active" || s.state === "ready");
    if (flow.has_error) root.classList.add("vitrine-progress-bar--err");
    else if (flow.in_prod || done >= total) root.classList.add("vitrine-progress-bar--ok");
    else if (flow.waiting_for_runner || hasActive || done > 0) root.classList.add("vitrine-progress-bar--warn");
    else root.classList.add("vitrine-progress-bar--idle");

    (flow.stages || []).forEach((stage) => {
      const el = root.querySelector(`.vitrine-progress-bar__step[data-step="${stage.id}"]`);
      if (!el) return;
      el.textContent = stage.label || el.textContent;
      el.title = `${stage.label}: ${stage.state_label || stage.state} (${stage.status_label || stage.status || "—"})`;
      el.className = `vitrine-progress-bar__step vitrine-progress-bar__step--${stage.state || "pending"}`;
    });

    if (label) {
      label.textContent = flow.label || `${done}/${total}`;
      label.title = "Cliquer pour voir le détail du statut CI/CD";
    }
    if (detailEl) {
      detailEl.textContent =
        flow.next_action ||
        flow.detail ||
        `${done}/${total} étapes · ${percent}% — cliquer pour détail`;
    }
  }

  function updateProjetsDeployButton(btn, payload, authed) {
    if (!btn) return;
    btn.hidden = true;
    btn.disabled = false;
    btn.classList.remove("vitrine-projets-deploy--busy", "vitrine-projets-deploy--done");
    btn.textContent = "Mettre en production";

    if (!payload?.available || !payload?.flow) return;

    const flow = payload.flow;
    if (flow.in_prod) {
      btn.hidden = false;
      btn.disabled = true;
      btn.classList.add("vitrine-projets-deploy--done");
      btn.textContent = `En production (${payload.www_path || "/var/www"})`;
      return;
    }

    if (flow.ready_for_prod) {
      btn.hidden = false;
      btn.disabled = !authed;
      btn.title = authed
        ? `Lancer deploy_prod → ${payload.www_path || "/var/www"}`
        : "Connexion admin requise";
    }
  }

  function layoutProjetsCards() {
    const group = findProjetsGroup();
    if (!group) return;

    group.querySelectorAll(".service-card").forEach((card) => {
      const appId = appIdFromCard(card);
      if (appId) card.dataset.vitrineAppId = appId;

      let foot = card.querySelector(":scope > .vitrine-projets__foot");
      if (!foot) {
        foot = document.createElement("div");
        foot.className = "vitrine-projets__foot";
        foot.dataset.vitrineOwned = "1";
        card.appendChild(foot);
      }

      let bar = foot.querySelector(":scope > .vitrine-progress-bar");
      if (!bar) {
        bar = createProjetsProgressBar(appId);
        if (appId) bar.dataset.appId = appId;
        foot.appendChild(bar);
      } else {
        if (appId && !bar.dataset.appId) bar.dataset.appId = appId;
        if (!bar.querySelector(".vitrine-progress-bar__detail")) {
          const detail = document.createElement("p");
          detail.className = "vitrine-progress-bar__detail";
          detail.textContent = "Cliquez le bandeau pour le détail…";
          bar.appendChild(detail);
        }
      }

      let deployBtn = foot.querySelector(":scope > .vitrine-projets-deploy");
      if (!deployBtn) {
        deployBtn = document.createElement("button");
        deployBtn.type = "button";
        deployBtn.className = "vitrine-projets-deploy";
        deployBtn.dataset.vitrineOwned = "1";
        deployBtn.hidden = true;
        deployBtn.textContent = "Mettre en production";
        deployBtn.addEventListener("click", async (event) => {
          event.preventDefault();
          event.stopPropagation();
          const id = card.dataset.vitrineAppId;
          if (!id) return;
          if (!(await isScriptAdmin())) {
            window.location.href = "/admin/login";
            return;
          }
          if (!window.confirm(`Mettre « ${id} » en production sur le château (/var/www/${id}) ?`)) {
            return;
          }
          deployBtn.disabled = true;
          deployBtn.classList.add("vitrine-projets-deploy--busy");
          deployBtn.textContent = "Déploiement…";
          try {
            const res = await fetch(`/admin/api/projects/${encodeURIComponent(id)}/deploy-prod`, {
              method: "POST",
              credentials: "include",
            });
            const body = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(body.detail || `Erreur ${res.status}`);
            window.alert(body.message || "Déploiement lancé");
            projetsCicdCache.at = 0;
            await refreshProjetsCicdStatus(true);
          } catch (err) {
            window.alert(String(err));
          } finally {
            deployBtn.classList.remove("vitrine-projets-deploy--busy");
          }
        });
        foot.appendChild(deployBtn);
      }
    });
  }

  async function refreshProjetsCicdStatus(force) {
    const group = findProjetsGroup();
    if (!group) return;

    const cards = [...group.querySelectorAll(".service-card")].filter((c) => c.dataset.vitrineAppId);
    if (!cards.length) return;

    const now = Date.now();
    if (!force && projetsCicdCache.data && now - projetsCicdCache.at < 45000) {
      applyProjetsCicdStatus(projetsCicdCache.data);
      return;
    }
    if (projetsCicdInflight) return projetsCicdInflight;

    const appIds = [...new Set(cards.map((c) => c.dataset.vitrineAppId).filter(Boolean))];
    projetsCicdInflight = fetch(
      `/admin/api/projects/cicd-flow?apps=${encodeURIComponent(appIds.join(","))}`,
      { credentials: "omit" }
    )
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => {
        projetsCicdCache = { at: Date.now(), data };
        applyProjetsCicdStatus(data);
      })
      .catch(() => {
        cards.forEach((card) => {
          const bar = card.querySelector(".vitrine-progress-bar");
          if (bar) {
            updateProjetsProgressBar(bar, {
              available: false,
              app_id: card.dataset.vitrineAppId,
              reason: "Statut indisponible",
            });
          }
        });
      })
      .finally(() => {
        projetsCicdInflight = null;
      });

    return projetsCicdInflight;
  }

  async function applyProjetsCicdStatus(batch) {
    const authed = await isScriptAdmin();
    const projects = batch?.projects || {};
    findProjetsGroup()?.querySelectorAll(".service-card").forEach((card) => {
      const appId = card.dataset.vitrineAppId;
      if (!appId) return;
      const payload = projects[appId];
      const bar = card.querySelector(".vitrine-progress-bar");
      const btn = card.querySelector(".vitrine-projets-deploy");
      if (bar && payload) updateProjetsProgressBar(bar, payload);
      if (btn && payload) updateProjetsDeployButton(btn, payload, authed);
    });
  }

  const APP_STATUS_GROUPS = [
    { cat: "gestion", groupName: "Gestion" },
    { cat: "outils", groupName: "Outils" },
    { cat: "infra", groupName: "Infra" },
    { cat: "hermes", groupName: "Hermes" },
    { cat: "ia", groupName: "IA & agents" },
  ];

  function findAppStatusGroup(cat, groupName) {
    const groups = [...document.querySelectorAll(`[data-vitrine-cat="${cat}"]`)];
    if (!groupName) return groups[0] || null;
    const wanted = groupName.trim().toLowerCase();
    return (
      groups.find((group) => {
        const heading = group.querySelector(".service-group-name, h2, h3");
        return (heading?.textContent || "").trim().toLowerCase() === wanted;
      }) || null
    );
  }

  function cardHref(card) {
    return (
      card.querySelector("a[href]")?.getAttribute("href") ||
      card.closest("a[href]")?.getAttribute("href") ||
      ""
    );
  }

  function isDocOrScriptCard(card) {
    const href = cardHref(card).toLowerCase();
    if (!href) return false;
    return (
      href.includes("gitlab.basillecorp.dev") ||
      href.includes("github.com/") ||
      href.includes("gitlab.com/")
    );
  }

  function serviceNameFromCard(card) {
    const nameEl = card.querySelector(".service-name");
    if (!nameEl) return "";
    return (nameEl.textContent || "").replace(/^[①②③④⑤⑥⑦⑧⑨⑩]\s*/u, "").trim();
  }

  function ensureCardStatusLed(card) {
    let led = card.querySelector(":scope > .vitrine-card-status");
    if (!led) {
      led = document.createElement("div");
      led.className = "vitrine-card-status";
      led.dataset.vitrineOwned = "1";
      led.setAttribute("role", "status");
      const dot = document.createElement("span");
      dot.className = "vitrine-card-status__dot";
      dot.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.className = "vitrine-card-status__label";
      led.appendChild(dot);
      led.appendChild(label);
    }

    const title = card.querySelector(".service-title");
    const firstWidget = card.querySelector(":scope > .service-container");
    if (firstWidget) {
      if (led.nextElementSibling !== firstWidget) {
        card.insertBefore(led, firstWidget);
      }
    } else if (title) {
      title.insertAdjacentElement("afterend", led);
    } else if (led.parentElement !== card) {
      card.appendChild(led);
    }
    return led;
  }

  function applyCardStatusLed(led, state, text, detail) {
    if (!led) return;
    const dot = led.querySelector(".vitrine-card-status__dot");
    const label = led.querySelector(".vitrine-card-status__label");
    if (dot) {
      dot.className = `vitrine-card-status__dot vitrine-card-status__dot--${state}`;
    }
    if (label && label.textContent !== text) {
      label.textContent = text;
    }
    led.title = detail || text;
    led.setAttribute("aria-label", detail || text);
  }

  function siteMonitorState(httpStatus) {
    const code = Number(httpStatus);
    if (!Number.isFinite(code) || code <= 0) return "danger";
    // Aligné Homepage : HEAD/GET, codes ≤ 403 = joignable
    if (code <= 403) return "ok";
    if (code < 500) return "warn";
    return "danger";
  }

  function siteMonitorLabel(state, httpStatus, latencyMs) {
    const latency =
      Number.isFinite(latencyMs) && latencyMs >= 0 ? ` · ${Math.round(latencyMs)} ms` : "";
    if (state === "ok") return `OK${latency}`;
    if (state === "warn") return `HTTP ${httpStatus}${latency}`;
    if (httpStatus) return `Down (${httpStatus})`;
    return "Down";
  }

  const appStatusCaches = Object.create(null);
  const appStatusInflight = Object.create(null);

  function layoutAppStatusCards() {
    APP_STATUS_GROUPS.forEach(({ cat, groupName }) => {
      const group = findAppStatusGroup(cat, groupName);
      if (!group) return;
      const cacheKey = groupName || cat;
      const cache = appStatusCaches[cacheKey] || { at: 0, byName: Object.create(null) };

      group.querySelectorAll(".service-card").forEach((card) => {
        if (isDocOrScriptCard(card)) return;
        const name = serviceNameFromCard(card);
        if (name) card.dataset.vitrineServiceName = name;
        const led = ensureCardStatusLed(card);
        const cached = name ? cache.byName[name] : null;
        if (cached) {
          applyCardStatusLed(led, cached.state, cached.text, cached.detail);
        } else if (!led.querySelector(".vitrine-card-status__label")?.textContent) {
          applyCardStatusLed(led, "unknown", "…", "Vérification…");
        }
      });
    });
  }

  async function refreshAppStatusGroup(cat, groupName, force) {
    const group = findAppStatusGroup(cat, groupName);
    if (!group) return;

    const cards = [...group.querySelectorAll(".service-card")].filter(
      (c) => c.dataset.vitrineServiceName && !isDocOrScriptCard(c)
    );
    if (!cards.length) return;

    const cacheKey = groupName || cat;
    const cache = appStatusCaches[cacheKey] || { at: 0, byName: Object.create(null) };
    const now = Date.now();
    if (!force && cache.at && now - cache.at < 45000) {
      cards.forEach((card) => {
        const cached = cache.byName[card.dataset.vitrineServiceName];
        if (cached) {
          applyCardStatusLed(
            ensureCardStatusLed(card),
            cached.state,
            cached.text,
            cached.detail
          );
        }
      });
      return;
    }
    if (appStatusInflight[cacheKey]) return appStatusInflight[cacheKey];

    const names = [...new Set(cards.map((c) => c.dataset.vitrineServiceName).filter(Boolean))];
    appStatusInflight[cacheKey] = Promise.all(
      names.map(async (serviceName) => {
        const url =
          `/api/siteMonitor?groupName=${encodeURIComponent(groupName)}` +
          `&serviceName=${encodeURIComponent(serviceName)}`;
        try {
          const res = await fetch(url, { credentials: "omit" });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) {
            const noMonitor = /no http monitor/i.test(body.error || "");
            return {
              serviceName,
              state: noMonitor ? "unknown" : "danger",
              text: noMonitor ? "—" : "Down",
              detail: body.error || `Erreur monitor ${res.status}`,
            };
          }
          const httpStatus = body.status;
          const latency = body.latency;
          const state = siteMonitorState(httpStatus);
          const text = siteMonitorLabel(state, httpStatus, latency);
          const detail = `HTTP ${httpStatus}${
            Number.isFinite(latency) ? ` · ${Math.round(latency)} ms` : ""
          }`;
          return { serviceName, state, text, detail };
        } catch (err) {
          return {
            serviceName,
            state: "danger",
            text: "Down",
            detail: String(err),
          };
        }
      })
    )
      .then((rows) => {
        const byName = Object.create(null);
        rows.forEach((row) => {
          byName[row.serviceName] = row;
        });
        appStatusCaches[cacheKey] = { at: Date.now(), byName };
        findAppStatusGroup(cat, groupName)?.querySelectorAll(".service-card").forEach((card) => {
          const name = card.dataset.vitrineServiceName;
          const cached = name ? byName[name] : null;
          if (!cached) return;
          applyCardStatusLed(ensureCardStatusLed(card), cached.state, cached.text, cached.detail);
        });
      })
      .finally(() => {
        appStatusInflight[cacheKey] = null;
      });

    return appStatusInflight[cacheKey];
  }

  function refreshAppStatuses(force) {
    return Promise.all(
      APP_STATUS_GROUPS.map(({ cat, groupName }) =>
        refreshAppStatusGroup(cat, groupName, force)
      )
    );
  }

  function getActiveMainTabLabel() {
    const selected = document.querySelector('#tabs [role="tab"][aria-selected="true"]');
    return selected ? selected.textContent.trim() : "";
  }

  function selectDockerSubtab(label) {
    document.querySelectorAll(".vitrine-docker-subtabs__btn").forEach((btn) => {
      const active = btn.dataset.subtab === label;
      btn.setAttribute("aria-selected", active ? "true" : "false");
      btn.classList.toggle("vitrine-docker-subtabs__btn--active", active);
    });
    document.querySelectorAll("[data-docker-subtab]").forEach((group) => {
      group.style.display = group.dataset.dockerSubtab === label ? "" : "none";
    });
  }

  function firstDockerSubtabWithContent() {
    for (const label of DOCKER_SUBTABS) {
      if (document.querySelector(`[data-docker-subtab="${label}"]`)) return label;
    }
    return DOCKER_SUBTABS[0];
  }

  function setupDockerSubtabs() {
    const tabsRoot = document.getElementById("tabs");
    if (!tabsRoot) return;

    let bar = document.getElementById("vitrine-docker-subtabs");
    if (!bar) {
      bar = document.createElement("nav");
      bar.id = "vitrine-docker-subtabs";
      bar.className = "vitrine-docker-subtabs";
      bar.setAttribute("role", "tablist");
      bar.setAttribute("aria-label", "Catégories Docker");
      bar.hidden = true;

      DOCKER_SUBTABS.forEach((label) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "vitrine-docker-subtabs__btn";
        btn.textContent = label;
        btn.dataset.subtab = label;
        btn.setAttribute("role", "tab");
        btn.addEventListener("click", () => selectDockerSubtab(label));
        bar.appendChild(btn);
      });

      tabsRoot.insertAdjacentElement("afterend", bar);
    }

    const isDocker = getActiveMainTabLabel() === "Docker";
    bar.hidden = !isDocker;

    if (isDocker) {
      const activeBtn = bar.querySelector('[aria-selected="true"]');
      const label = activeBtn?.dataset.subtab || firstDockerSubtabWithContent();
      selectDockerSubtab(label);
    } else {
      document.querySelectorAll("[data-docker-subtab]").forEach((group) => {
        group.style.display = "";
      });
    }
  }

  function levelFromPercent(pct) {
    if (pct >= 85) return "danger";
    if (pct >= 65) return "warn";
    return "ok";
  }

  function colorProgressBars(root) {
    const scope = root || document;
    const bars = scope.querySelectorAll(
      '[role="progressbar"], .bg-emerald-500, .bg-green-500, .bg-yellow-400, .bg-amber-400, .bg-red-500, .bg-rose-500, div[class*="h-"][class*="rounded"][style*="width"]'
    );

    bars.forEach((el) => {
      let pct = NaN;
      const aria = el.getAttribute("aria-valuenow");
      if (aria != null) pct = parseFloat(aria);

      if (Number.isNaN(pct) && el.style && el.style.width) {
        pct = parseFloat(el.style.width);
      }

      if (Number.isNaN(pct)) {
        const m = (el.getAttribute("style") || "").match(/width:\s*([\d.]+)%/i);
        if (m) pct = parseFloat(m[1]);
      }

      // Barre intérieure souvent sans aria : regarder la largeur calculée vs parent
      if (Number.isNaN(pct) && el.parentElement) {
        const pw = el.parentElement.getBoundingClientRect().width;
        const w = el.getBoundingClientRect().width;
        if (pw > 0) pct = (w / pw) * 100;
      }

      if (Number.isNaN(pct)) return;

      el.classList.remove("vitrine-bar--ok", "vitrine-bar--warn", "vitrine-bar--danger");
      el.classList.add(`vitrine-bar--${levelFromPercent(pct)}`);
    });
  }

  function isolateGreeting() {
    const greet = document.querySelector(".information-widget-greeting");
    if (!greet) return;
    greet.style.flexBasis = "100%";
    greet.style.width = "100%";
    greet.style.maxWidth = "100%";
  }

  /** Regroupe les moniteurs Glances (CSS grid ligne 3) — minimal, compatible React */
  function layoutHeaderWidgets() {
    const wrap = document.getElementById("widgets-wrap");
    if (!wrap) return;

    const glances = [
      ...wrap.querySelectorAll(
        ":scope > .widget-container.information-widget-glances, :scope > .information-widget-glances"
      ),
    ];
    if (!glances.length) return;

    let glancesRow = document.getElementById("vitrine-widgets-glances");
    if (!glancesRow) {
      glancesRow = document.createElement("div");
      glancesRow.id = "vitrine-widgets-glances";
      glancesRow.className = "vitrine-widgets-glances";
    }

    glances.forEach((widget) => {
      if (widget.parentElement !== glancesRow) glancesRow.appendChild(widget);
    });

    if (glancesRow.parentElement !== wrap) wrap.appendChild(glancesRow);
  }

  const LOGO_URL =
    "https://basillecorp.dev/assets/logo-basille_corp-full-DuUX3NcB.png";

  function ensureHeaderActions(header) {
    let right = header.querySelector(".vitrine-header__right");
    if (!right) {
      right = document.createElement("div");
      right.className = "vitrine-header__right";
      header.appendChild(right);
    }
    let actions = right.querySelector(".vitrine-header__actions");
    if (!actions) {
      actions = document.createElement("div");
      actions.className = "vitrine-header__actions";
      right.appendChild(actions);
    }
    // Anciens voyants de statut éventuels
    right.querySelectorAll(".vitrine-header-status").forEach((el) => el.remove());
    return actions;
  }

  function createAdminLink() {
    const link = document.createElement("a");
    link.className = "vitrine-header__admin";
    link.href = "/admin/";
    link.target = "_self";
    link.title = "Administration Vitrine";
    link.setAttribute("aria-label", "Administration Vitrine");
    link.innerHTML =
      '<svg class="vitrine-header__admin-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
      '<path fill="currentColor" d="M12 15.5A3.5 3.5 0 0 1 8.5 12 3.5 3.5 0 0 1 12 8.5a3.5 3.5 0 0 1 3.5 3.5 3.5 3.5 0 0 1-3.5 3.5m7.43-2.53c.04-.32.07-.64.07-.97s-.03-.66-.07-1l2.11-1.63c.19-.15.24-.42.12-.64l-2-3.46c-.12-.22-.39-.31-.61-.22l-2.49 1c-.52-.39-1.06-.73-1.69-.98l-.37-2.65A.506.506 0 0 0 14 2h-4c-.25 0-.46.18-.5.42l-.37 2.65c-.63.25-1.17.59-1.69.98l-2.49-1c-.22-.09-.49 0-.61.22l-2 3.46c-.13.22-.07.49.12.64L4.57 11c-.04.34-.07.67-.07 1s.03.65.07.97l-2.11 1.66c-.19.15-.25.42-.12.64l2 3.46c.12.22.39.3.61.22l2.49-1.01c.52.4 1.06.74 1.69.99l.37 2.65c.04.24.25.42.5.42h4c.25 0 .46-.18.5-.42l.37-2.65c.63-.26 1.17-.59 1.69-.99l2.49 1.01c.22.08.49 0 .61-.22l2-3.46c.12-.22.07-.49-.12-.64l-2.11-1.66Z"/>' +
      "</svg>";
    return link;
  }

  function ensureAdminLink(header) {
    if (!header) return;
    const actions = ensureHeaderActions(header);
    if (actions.querySelector(".vitrine-header__admin")) return;
    actions.appendChild(createAdminLink());
  }

  function pickWidget(wrap, className) {
    return (
      wrap.querySelector(`:scope > .widget-container.${className}`) ||
      wrap.querySelector(`:scope > .${className}`) ||
      document.querySelector(`.widget-container.${className}`) ||
      document.querySelector(`.${className}`)
    );
  }

  function placeMetaBetweenLogoAndTitle(header) {
    const wrap = document.getElementById("widgets-wrap");
    if (!wrap || !header) return;

    let left = header.querySelector(".vitrine-header__left");
    if (!left) {
      left = document.createElement("div");
      left.className = "vitrine-header__left";
    }

    const logo = header.querySelector(".vitrine-header__logo");
    const title = header.querySelector(".vitrine-header__title");
    if (!logo || !title) return;

    if (logo.parentElement !== left) left.appendChild(logo);

    let meta = header.querySelector(".vitrine-header__meta");
    if (!meta) {
      meta = document.createElement("div");
      meta.className = "vitrine-header__meta";
    }

    // Meta hors du left : zone centrée entre logo et titre
    if (meta.parentElement === left) left.removeChild(meta);

    const datetime = pickWidget(wrap, "information-widget-datetime");
    const weather = pickWidget(wrap, "information-widget-openmeteo");
    // Déplacer une seule fois hors de #widgets-wrap (évite removeChild React)
    if (datetime && datetime.parentElement !== meta && !datetime.dataset.vitrineHeaderPlaced) {
      meta.appendChild(datetime);
      datetime.dataset.vitrineHeaderPlaced = "1";
    }
    if (weather && weather.parentElement !== meta && !weather.dataset.vitrineHeaderPlaced) {
      meta.appendChild(weather);
      weather.dataset.vitrineHeaderPlaced = "1";
    }

    let searchSlot = header.querySelector(".vitrine-header__search");
    if (!searchSlot) {
      searchSlot = document.createElement("div");
      searchSlot.className = "vitrine-header__search";
    }

    const search = pickWidget(wrap, "information-widget-search");
    if (search && search.parentElement !== searchSlot && !search.dataset.vitrineHeaderPlaced) {
      searchSlot.appendChild(search);
      search.dataset.vitrineHeaderPlaced = "1";
    }

    if (left.parentElement !== header) {
      header.insertBefore(left, title);
    } else if (header.firstElementChild !== left) {
      header.insertBefore(left, title);
    }

    if (meta.parentElement !== header || meta.previousElementSibling !== left) {
      header.insertBefore(meta, title);
    }

    ensureAdminLink(header);

    const right = header.querySelector(".vitrine-header__right");
    if (searchSlot) {
      if (right) {
        header.insertBefore(searchSlot, right);
      } else if (searchSlot.parentElement !== header) {
        header.appendChild(searchSlot);
      }
    }
  }

  function injectGreetingLogo() {
    const greet = document.querySelector(".information-widget-greeting");
    if (!greet) return;

    const existingHeader = greet.querySelector(".vitrine-header");
    if (existingHeader) {
      placeMetaBetweenLogoAndTitle(existingHeader);
      ensureAdminLink(existingHeader);
      return;
    }

    const span = greet.querySelector("span");
    if (!span) return;

    const header = document.createElement("div");
    header.className = "vitrine-header";

    const title = document.createElement("span");
    title.className = "vitrine-header__title";
    title.textContent = span.textContent.trim();

    const logo = document.createElement("img");
    logo.className = "vitrine-header__logo";
    logo.src = LOGO_URL;
    logo.alt = "Basille Corp";
    logo.loading = "lazy";
    logo.decoding = "async";
    logo.width = 160;
    logo.height = 48;

    header.appendChild(logo);
    header.appendChild(title);
    placeMetaBetweenLogoAndTitle(header);
    ensureAdminLink(header);
    greet.replaceChildren(header);
  }

  function isGlancesUptimeRow(row) {
    return [...row.querySelectorAll(".pr-1")].some((el) => {
      const t = (el.textContent || "").trim().toLowerCase();
      return t === "démarré depuis" || t === "uptime" || t === "up";
    });
  }

  function hideGlancesUptimeBars(root) {
    const scope = root || document;
    scope.querySelectorAll(".information-widget-glances .information-widget-resource").forEach((row) => {
      if (!isGlancesUptimeRow(row)) return;
      row.classList.add("vitrine-glances-uptime");
      row.querySelectorAll(".resource-usage").forEach((bar) => {
        bar.style.display = "none";
      });
    });
  }

  function layoutGlancesUptime(root) {
    const scope = root || document;
    scope.querySelectorAll(".information-widget-glances.information-widget-link").forEach((card) => {
      const candidates = [...card.querySelectorAll(".information-widget-resource")];
      const uptime = candidates.find(isGlancesUptimeRow) || card.querySelector(".vitrine-glances-uptime");
      if (!uptime) return;

      uptime.classList.add("vitrine-glances-uptime");
      uptime.querySelectorAll(".resource-usage").forEach((bar) => {
        bar.style.display = "none";
      });

      if (card.lastElementChild !== uptime) {
        card.appendChild(uptime);
      }

      uptime.querySelector(".vitrine-glances-uptime__line")?.remove();

      // Jamais display:grid sur l’uptime (évite le sélecteur > .flex.flex-row)
      uptime.style.setProperty("display", "flex", "important");
      uptime.style.setProperty("flex-direction", "row", "important");
      uptime.style.setProperty("grid-template-columns", "none", "important");
      uptime.style.setProperty("justify-content", "flex-start", "important");
      uptime.style.setProperty("align-items", "center", "important");
      uptime.style.setProperty("gap", "0.25rem", "important");
      uptime.style.setProperty("text-align", "left", "important");
      uptime.style.setProperty("margin-left", "0", "important");
      uptime.style.setProperty("width", "100%", "important");

      const icon =
        uptime.querySelector(":scope > .resource-icon, :scope > svg.resource-icon") ||
        uptime.querySelector(".resource-icon");
      if (icon) {
        icon.style.setProperty("margin", "0", "important");
        icon.style.setProperty("flex-shrink", "0", "important");
      }

      uptime.querySelectorAll(":scope > .flex, :scope > .ml-3, :scope > [class*='min-w-']").forEach((el) => {
        el.style.setProperty("display", "flex", "important");
        el.style.setProperty("flex-direction", "row", "important");
        el.style.setProperty("flex-wrap", "nowrap", "important");
        el.style.setProperty("justify-content", "flex-start", "important");
        el.style.setProperty("align-items", "center", "important");
        el.style.setProperty("margin-left", "0", "important");
        el.style.setProperty("margin-right", "0", "important");
        el.style.setProperty("padding-left", "0", "important");
        el.style.setProperty("min-width", "0", "important");
        el.style.setProperty("width", "auto", "important");
        el.style.setProperty("text-align", "left", "important");
        el.classList.remove("ml-3");
      });

      uptime.querySelectorAll(".flex").forEach((el) => {
        el.style.setProperty("justify-content", "flex-start", "important");
        el.style.setProperty("margin-left", "0", "important");
        el.style.setProperty("text-align", "left", "important");
      });

      uptime.querySelectorAll(".pr-1, [class*='pl-0']").forEach((el) => {
        el.style.setProperty("text-align", "left", "important");
        el.style.setProperty("margin-left", "0", "important");
        el.style.setProperty("margin-right", "0", "important");
        el.style.setProperty("padding-left", "0", "important");
        el.style.setProperty("padding-right", "0", "important");
      });
    });
  }

  const APP_ID_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/;

  function ensureNewAppModal() {
    let modal = document.getElementById("vitrine-new-app-modal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "vitrine-new-app-modal";
    modal.className = "vitrine-new-app-modal";
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-labelledby", "vitrine-new-app-modal-title");
    modal.innerHTML = `
      <button type="button" class="vitrine-new-app-modal__backdrop" aria-label="Fermer"></button>
      <div class="vitrine-new-app-modal__dialog">
        <div class="vitrine-new-app-modal__header">
          <h2 id="vitrine-new-app-modal-title" class="vitrine-new-app-modal__title">Nouvelle app CI/CD</h2>
          <button type="button" class="vitrine-new-app-modal__close" aria-label="Fermer">×</button>
        </div>
        <p class="vitrine-new-app-modal__lead">
          Crée le projet GitLab self-host, les miroirs et le pipeline CI.
          URL : <code>https://[id].basillecorp.dev</code>
        </p>
        <form class="vitrine-new-app-modal__form" autocomplete="off">
          <label class="vitrine-new-app-modal__label">ID application
            <input class="vitrine-new-app-modal__input" name="app_id" required
              pattern="^[a-z0-9]([a-z0-9-]*[a-z0-9])?$" placeholder="mon-app" />
            <span class="vitrine-new-app-modal__hint">Minuscules, chiffres et tirets uniquement.</span>
          </label>
          <label class="vitrine-new-app-modal__label">Port staging (optionnel)
            <input class="vitrine-new-app-modal__input" name="port" type="number" min="1" max="65535" value="8090" placeholder="8090" />
          </label>
          <div class="vitrine-new-app-modal__actions">
            <button class="vitrine-new-app-modal__submit" type="submit">Créer l’app</button>
            <button class="vitrine-new-app-modal__cancel" type="button">Annuler</button>
          </div>
        </form>
        <p class="vitrine-new-app-modal__status" role="status"></p>
        <pre class="vitrine-new-app-modal__output" hidden></pre>
      </div>
    `;
    document.body.appendChild(modal);

    const setStatus = (message, kind) => {
      const el = modal.querySelector(".vitrine-new-app-modal__status");
      if (!el) return;
      el.textContent = message;
      el.className = "vitrine-new-app-modal__status";
      if (kind) el.classList.add(`vitrine-new-app-modal__status--${kind}`);
    };

    modal.querySelector(".vitrine-new-app-modal__backdrop")?.addEventListener("click", closeNewAppModal);
    modal.querySelector(".vitrine-new-app-modal__close")?.addEventListener("click", closeNewAppModal);
    modal.querySelector(".vitrine-new-app-modal__cancel")?.addEventListener("click", closeNewAppModal);
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && !modal.hidden) closeNewAppModal();
    });

    modal.querySelector(".vitrine-new-app-modal__form")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const appId = form.querySelector('[name="app_id"]')?.value.trim() || "";
      const port = form.querySelector('[name="port"]')?.value.trim() || "";
      const output = modal.querySelector(".vitrine-new-app-modal__output");
      const submit = modal.querySelector(".vitrine-new-app-modal__submit");

      if (!APP_ID_RE.test(appId)) {
        setStatus("ID invalide — ex: mon-app", "err");
        return;
      }
      if (!(await isScriptAdmin())) {
        window.location.href = "/admin/login";
        return;
      }
      if (!window.confirm(`Créer l'app « ${appId} » sur la plateforme CI/CD ?`)) return;

      const args = { app_id: appId };
      if (port) args.port = port;

      if (submit) submit.disabled = true;
      setStatus("Création en cours…", null);
      if (output) {
        output.hidden = false;
        output.textContent = "Exécution en cours…";
      }

      try {
        const res = await fetch("/admin/api/scripts/new-app/run", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ args }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(body.detail || `Erreur ${res.status}`);
        const chunks = [];
        if (body.stdout) chunks.push(body.stdout);
        if (body.stderr) chunks.push("\n--- stderr ---\n" + body.stderr);
        if (output) output.textContent = chunks.join("\n") || "(aucune sortie)";
        setStatus(
          `Nouvelle app — code ${body.exit_code}${body.ok ? " OK" : " ERREUR"}`,
          body.ok ? "ok" : "err"
        );
      } catch (err) {
        if (output) output.textContent = String(err);
        setStatus(String(err), "err");
      } finally {
        if (submit) submit.disabled = false;
      }
    });

    return modal;
  }

  function clearNewAppHash() {
    if (location.hash !== "#new-app") return;
    const url = `${location.pathname}${location.search}`;
    history.replaceState(null, "", url);
  }

  async function openNewAppModal() {
    if (!(await isScriptAdmin())) {
      window.location.href = "/admin/login";
      return;
    }
    const modal = ensureNewAppModal();
    modal.hidden = false;
    modal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    if (location.hash !== "#new-app") {
      history.replaceState(null, "", "#new-app");
    }
    const form = modal.querySelector(".vitrine-new-app-modal__form");
    form?.reset();
    const port = form?.querySelector('[name="port"]');
    if (port) port.value = "8090";
    const status = modal.querySelector(".vitrine-new-app-modal__status");
    if (status) {
      status.textContent = "";
      status.className = "vitrine-new-app-modal__status";
    }
    const output = modal.querySelector(".vitrine-new-app-modal__output");
    if (output) {
      output.hidden = true;
      output.textContent = "";
    }
    form?.querySelector('[name="app_id"]')?.focus();
  }

  function closeNewAppModal() {
    const modal = document.getElementById("vitrine-new-app-modal");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    clearNewAppHash();
  }

  function isCicdTabActive() {
    return /CI\s*\/\s*CD/i.test(getActiveMainTabLabel());
  }

  function cardNewAppHref(card) {
    const link = card.matches?.("a[href]") ? card : card.querySelector?.("a[href]");
    return (link?.getAttribute("href") || "").trim();
  }

  function isNewAppServiceCard(card) {
    if (!(card instanceof Element)) return false;
    if (card.classList.contains("vitrine-new-app-card")) return true;
    const href = cardNewAppHref(card);
    if (href === "#new-app" || /#new-app$/i.test(href)) return true;
    const text = card.textContent || "";
    return /\[action:new-app\]/i.test(text) || /créer\s*[—–-]?\s*nouvelle app/i.test(text);
  }

  function findNewAppGroup() {
    const card = [...document.querySelectorAll(".service-card, li.group, a.service")].find(
      isNewAppServiceCard
    );
    return card?.closest(".services-group, .service-group");
  }

  function repositionNewAppGroup() {
    if (!isCicdTabActive()) return;
    const fluxGroup = findFluxChainGroup();
    const newAppGroup = findNewAppGroup();
    if (!fluxGroup || !newAppGroup || newAppGroup === fluxGroup) return;
    if (newAppGroup.nextElementSibling === fluxGroup) return;
    fluxGroup.insertAdjacentElement("beforebegin", newAppGroup);
  }

  function ensureNewAppDelegatedOpen() {
    if (document.documentElement.dataset.vitrineNewAppDelegated === "1") return;
    document.documentElement.dataset.vitrineNewAppDelegated = "1";

    document.addEventListener(
      "click",
      (event) => {
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("#vitrine-new-app-modal, .vitrine-new-app-modal")) return;

        const hit =
          target.closest(".vitrine-new-app-card__badge") ||
          target.closest('a[href="#new-app"]') ||
          target.closest(".vitrine-new-app-card");
        if (!hit) return;

        event.preventDefault();
        event.stopPropagation();
        openNewAppModal();
      },
      true
    );

    document.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (!target.classList.contains("vitrine-new-app-card") && !target.closest(".vitrine-new-app-card")) {
        return;
      }
      if (target.closest("#vitrine-new-app-modal")) return;
      event.preventDefault();
      openNewAppModal();
    });

    window.addEventListener("hashchange", () => {
      if (location.hash === "#new-app") openNewAppModal();
    });

    if (location.hash === "#new-app") {
      openNewAppModal();
    }
  }

  function setupNewAppCard(root) {
    ensureNewAppDelegatedOpen();
    const scope = root || document;

    scope.querySelectorAll(".service-card, li.group, a.service").forEach((card) => {
      if (!isNewAppServiceCard(card)) return;

      const descEl = card.querySelector("p, .line-clamp-2, [class*='description']");
      const raw = descEl?.textContent || "";
      if (descEl && /\[action:new-app\]/i.test(raw)) {
        descEl.textContent = raw.replace(/\[action:new-app\]\s*/i, "").trim();
      }

      card.classList.add("vitrine-new-app-card");

      const link = card.matches("a[href]") ? card : card.querySelector("a[href]");
      if (link) {
        link.setAttribute("href", "#new-app");
      } else {
        card.setAttribute("role", "button");
        card.tabIndex = 0;
      }

      let badge = card.querySelector(".vitrine-new-app-card__badge");
      if (!badge) {
        badge = document.createElement("button");
        badge.type = "button";
        badge.className = "vitrine-new-app-card__badge";
        badge.textContent = "Créer";
        badge.setAttribute("aria-label", "Créer une nouvelle app CI/CD");
        card.appendChild(badge);
      } else if (badge.tagName !== "BUTTON") {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "vitrine-new-app-card__badge";
        btn.textContent = badge.textContent || "Créer";
        btn.setAttribute("aria-label", "Créer une nouvelle app CI/CD");
        badge.replaceWith(btn);
      }

      const row = card.closest("li") || card;
      const list = row.parentElement;
      if (isCicdTabActive() && list && list.firstElementChild !== row) {
        list.insertBefore(row, list.firstElementChild);
      }
    });
  }

  function removeCicdToolbar() {
    document.getElementById("vitrine-cicd-toolbar")?.remove();
  }

  const SCRIPT_TAG_RE = /\[script:([a-z0-9-]+)\]/i;
  let scriptSessionCache = { at: 0, authenticated: false };

  async function isScriptAdmin() {
    const now = Date.now();
    if (now - scriptSessionCache.at < 15000) return scriptSessionCache.authenticated;
    try {
      const res = await fetch("/admin/api/scripts/session", { credentials: "include" });
      const data = await res.json();
      scriptSessionCache = { at: now, authenticated: !!data.authenticated };
    } catch {
      scriptSessionCache = { at: now, authenticated: false };
    }
    return scriptSessionCache.authenticated;
  }

  function parseScriptId(card) {
    const desc = card.querySelector("p, .line-clamp-2, [class*='description']");
    const text = (desc?.textContent || card.textContent || "");
    const m = text.match(SCRIPT_TAG_RE);
    return m ? m[1] : null;
  }

  async function attachScriptButtons(root) {
    const scope = root || document;
    const authed = await isScriptAdmin();
    scope.querySelectorAll(".service-card, li.group").forEach((card) => {
      const scriptId = parseScriptId(card);
      if (!scriptId || card.querySelector(".vitrine-script-btn")) return;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "vitrine-script-btn";
      btn.title = authed ? `Lancer ${scriptId}` : "Connexion admin requise";
      btn.setAttribute("aria-label", btn.title);
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';

      btn.addEventListener("click", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (!(await isScriptAdmin())) {
          window.location.href = "/admin/login";
          return;
        }
        let args = {};
        if (!window.confirm(`Lancer le script « ${scriptId} » ?`)) {
          return;
        }

        btn.disabled = true;
        btn.classList.add("vitrine-script-btn--busy");
        try {
          const res = await fetch(`/admin/api/scripts/${scriptId}/run`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ args }),
          });
          const body = await res.json().catch(() => ({}));
          if (!res.ok) throw new Error(body.detail || `Erreur ${res.status}`);
          const tail = (body.stdout || body.stderr || "").slice(-1500);
          window.alert(
            `${body.label || scriptId} — code ${body.exit_code}${body.ok ? " OK" : " ERREUR"}` +
              (tail ? `\n\n${tail}` : "")
          );
        } catch (err) {
          window.alert(String(err));
        } finally {
          btn.disabled = false;
          btn.classList.remove("vitrine-script-btn--busy");
        }
      });

      card.style.position = "relative";
      card.appendChild(btn);
    });
  }

  function applyVitrineTheme() {
    const raw = getComputedStyle(document.documentElement)
      .getPropertyValue("--vitrine-dashboard-theme")
      .trim();
    const legacy = getComputedStyle(document.documentElement)
      .getPropertyValue("--vitrine-active-theme")
      .trim();
    let theme = raw || "dark";
    if (!raw && legacy === "wcag") theme = "wcag";
    if (!["dark", "light", "wcag"].includes(theme)) theme = "dark";

    document.documentElement.classList.add("vitrine-dashboard-theme");
    ["dark", "light", "wcag"].forEach((name) => {
      document.documentElement.classList.toggle(`vitrine-dashboard-theme--${name}`, theme === name);
    });
    document.documentElement.classList.toggle("vitrine-theme-wcag", theme === "wcag");
  }

  function run() {
    applyVitrineTheme();
    layoutHeaderWidgets();
    isolateGreeting();
    injectGreetingLogo();
    tagGroups();
    lockFluxChainGroup();
    layoutFluxChainCards();
    layoutProjetsCards();
    refreshProjetsCicdStatus(false);
    layoutAppStatusCards();
    refreshAppStatuses(false);
    setupDockerSubtabs();
    removeCicdToolbar();
    setupNewAppCard(document);
    repositionNewAppGroup();
    colorProgressBars(document);
    hideGlancesUptimeBars(document);
    layoutGlancesUptime(document);
    attachScriptButtons(document);
  }

  run();
  const obs = new MutationObserver(() => {
    window.clearTimeout(run._t);
    run._t = window.setTimeout(run, 200);
  });
  obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "aria-selected", "hidden"] });
  window.setInterval(run, 4000);
})();
