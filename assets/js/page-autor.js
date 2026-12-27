/* ============================================================
   MOORAL · comunidad y creadores (autor.html)
   ------------------------------------------------------------
   Muestra:
   1. Directorio vivo de artistas y diseñadores en Supabase.
   2. Cómo funciona el acceso por invitación (3 pasos).
   3. Ficha editorial del proyecto.
   4. Selección aleatoria de 6 obras comunitarias.
   5. Enlaces y contacto del equipo curador.
   ============================================================ */
(function () {
  "use strict";

  const CONFIG = window.MOORAL_CONFIG || window.GC_CONFIG || {};
  const SITE = CONFIG.site || {};
  const $ = (selector, root = document) => root.querySelector(selector);

  const SOCIAL_ICONS = {
    instagram: "ph:instagram-logo",
    linkedin: "ph:linkedin-logo",
    github: "ph:github-logo",
    dribbble: "ph:dribbble-logo",
    behance: "ph:behance-logo",
    website: "ph:globe"
  };
  const SOCIAL_ORDER = ["instagram", "behance", "github", "website"];

  function esc(value) {
    return window.GCGallery?.esc
      ? window.GCGallery.esc(value)
      : String(value ?? "").replace(/[&<>"']/g, (char) => {
          return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
        });
  }

  function safeUrl(value) {
    return window.GCSite?.safeUrl ? window.GCSite.safeUrl(value) : String(value || "");
  }

  function renderPractice() {
    const container = $("#author-practice");
    if (!container) return;
    const items = Array.isArray(SITE.practice) ? SITE.practice : [];
    if (!items.length) {
      container.closest(".practice")?.setAttribute("hidden", "");
      return;
    }
    container.innerHTML = items
      .map(
        (item, index) => `
        <article class="practice__item">
          <p class="mono practice__num">${String(index + 1).padStart(2, "0")}</p>
          <h3>${esc(item.title || "Paso")}</h3>
          <p>${esc(item.text || "")}</p>
        </article>`
      )
      .join("");
  }

  function renderFacts() {
    const list = $("#author-facts");
    if (!list) return;
    const facts = Array.isArray(SITE.facts) ? SITE.facts : [];
    if (!facts.length) {
      list.closest(".facts")?.setAttribute("hidden", "");
      return;
    }
    list.innerHTML = facts
      .map(
        (fact) => `
        <div class="facts__item">
          <dt>${esc(fact.label || "")}</dt>
          <dd>${esc(fact.value || "")}</dd>
        </div>`
      )
      .join("");
  }

  function renderLinks() {
    const container = $("#author-links");
    if (!container) return;
    const social = SITE.social || {};
    const rows = SOCIAL_ORDER.map((key) => {
      const url = safeUrl(social[key] || "");
      if (!url) return "";
      const label = window.GCSite?.socialLabels?.[key] || key;
      return `
        <a class="link-row" href="${esc(url)}" target="_blank" rel="noopener noreferrer">
          <span class="link-row__label">
            <iconify-icon icon="${SOCIAL_ICONS[key] || "ph:globe"}"></iconify-icon>
            ${esc(label)}
          </span>
          <iconify-icon class="link-row__arrow" icon="ph:arrow-up-right"></iconify-icon>
        </a>`;
    }).filter(Boolean);

    if (!rows.length) {
      container.closest(".author-contact__links")?.setAttribute("hidden", "");
      return;
    }
    container.innerHTML = rows.join("");
  }

  function renderCreators(creators, works) {
    const list = $("#community-creators");
    const count = $("#creators-count");
    if (!list) return;

    const workCounts = new Map();
    works.forEach((w) => {
      const key = w.creatorId || w.creatorSlug || "";
      workCounts.set(key, (workCounts.get(key) || 0) + 1);
    });

    if (count) {
      const n = creators.length;
      count.textContent = `${n} ${n === 1 ? "miembro activo" : "miembros activos"}`;
    }

    if (!creators.length) {
      list.innerHTML = `<p class="mono">Aún no hay miembros publicados.</p>`;
      return;
    }

    list.innerHTML = creators
      .map((creator, idx) => {
        const total = workCounts.get(creator.id) || workCounts.get(creator.slug) || 0;
        const ig = creator.instagram
          ? `<a class="link" href="https://instagram.com/${esc(creator.instagram)}" target="_blank" rel="noopener noreferrer">@${esc(creator.instagram)}</a>`
          : "";
        const web = safeUrl(creator.website || "")
          ? `<a class="link" href="${esc(safeUrl(creator.website))}" target="_blank" rel="noopener noreferrer">Web ↗</a>`
          : "";
        const bh = creator.behance
          ? `<a class="link" href="https://www.behance.net/${esc(creator.behance)}" target="_blank" rel="noopener noreferrer">Behance ↗</a>`
          : "";
        const links = [ig, bh, web].filter(Boolean).join(" · ");

        return `
          <article class="creator-card">
            <div class="creator-card__head">
              <span class="mono">${String(idx + 1).padStart(2, "0")}${creator.is_founder ? " · Fundador" : " · Invitado"}</span>
              <span class="mono">${total} ${total === 1 ? "obra" : "obras"}</span>
            </div>
            <h3 class="creator-card__name">${esc(creator.name)}${creator.alias ? ` <em>(${esc(creator.alias)})</em>` : ""}</h3>
            <p class="mono creator-card__role">${esc(creator.role || "Artista invitado")}${creator.location ? ` · ${esc(creator.location)}` : ""}</p>
            ${creator.bio ? `<p class="creator-card__bio">${esc(creator.bio)}</p>` : ""}
            <div class="creator-card__foot">
              <div class="mono creator-card__links">${links || "<span>Archivo Mooral</span>"}</div>
              <a class="btn btn--small" href="obra.html?autor=${encodeURIComponent(creator.slug)}">
                Ver obra
                <iconify-icon icon="ph:arrow-up-right"></iconify-icon>
              </a>
            </div>
          </article>`;
      })
      .join("");
  }

  async function renderCommunityAndWorks() {
    const grid = $("#author-grid");
    try {
      const { works, creators } = await window.GCGallery.load();
      renderCreators(creators, works);

      if (!grid) return;
      if (!works.length) {
        grid.closest(".author__works")?.setAttribute("hidden", "");
        return;
      }

      const sample = window.GCGallery.randomSample(works, 6);
      const count = $("#author-works-count");
      if (count) count.textContent = String(sample.length);

      window.GCGallery.renderGrid(grid, sample, {
        observe: true,
        palette: true,
        eager: 2
      });
    } catch (error) {
      console.error("Mooral · comunidad:", error);
      grid?.closest(".author__works")?.setAttribute("hidden", "");
    }
  }

  function init() {
    renderPractice();
    renderFacts();
    renderLinks();
    renderCommunityAndWorks();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
