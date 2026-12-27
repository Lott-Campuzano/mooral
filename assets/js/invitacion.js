/* ============================================================
   MOORAL · envío por invitación (invitacion.html)
   ------------------------------------------------------------
   Valida ?token=... contra Supabase `community-api`, sube
   imágenes al bucket `mooral` y envía la entrega para revisión
   curatorial consumiendo el token de forma atómica.
   ============================================================ */
(function () {
  "use strict";

  const $ = (sel, root = document) => root.querySelector(sel);

  const CATEGORIES = [
    { value: "diseno", label: "Diseño" },
    { value: "dibujo", label: "Dibujo" },
    { value: "ilustracion", label: "Ilustración" },
    { value: "fotografia", label: "Fotografía" },
    { value: "pintura", label: "Pintura" },
    { value: "mixta", label: "Técnica mixta" }
  ];

  const state = {
    token: "",
    invite: null,
    works: [],
    uploading: false,
    submitting: false
  };

  function esc(val) {
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function showSection(name) {
    ["loading", "gate", "form", "done"].forEach((key) => {
      const el = $(`#inv-${key}`);
      if (el) el.hidden = key !== name;
    });
  }

  function setStatus(msg, isError = false) {
    const el = $("#inv-status");
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg;
    el.className = `admin-note${isError ? " admin-note--error" : ""}`;
  }

  async function verifyToken(token) {
    const clean = String(token || "").trim();
    if (!clean) {
      showSection("gate");
      return;
    }
    showSection("loading");
    try {
      const res = await window.MooralAPI.verifyInvite(clean);
      if (!res.valid) {
        showSection("gate");
        const gateErr = $("#gate-error");
        if (gateErr) {
          gateErr.hidden = false;
          gateErr.textContent = res.error || "Invitación no válida, usada o expirada.";
        }
        return;
      }
      state.token = clean;
      state.invite = res.invite;
      const badge = $("#inv-token-label");
      if (badge) {
        badge.textContent = `${res.invite.token}${res.invite.label ? ` · ${res.invite.label}` : ""} · hasta ${res.invite.maxItems} obras`;
      }
      const maxSpan = $("#inv-max-works");
      if (maxSpan) maxSpan.textContent = String(res.invite.maxItems || 6);
      showSection("form");
      renderWorksList();
    } catch (err) {
      showSection("gate");
      const gateErr = $("#gate-error");
      if (gateErr) {
        gateErr.hidden = false;
        gateErr.textContent = err.message || "No se pudo verificar la invitación.";
      }
    }
  }

  function renderWorksList() {
    const container = $("#inv-works-list");
    if (!container) return;
    if (!state.works.length) {
      container.innerHTML = `<p class="mono" style="color:var(--muted)">Sube entre 1 y ${state.invite?.maxItems || 6} imágenes para completar su ficha.</p>`;
      return;
    }

    container.innerHTML = state.works
      .map(
        (w, i) => `
      <article class="panel" style="margin-top:0.75rem" data-work-idx="${i}">
        <div class="panel__head">
          <span class="mono">Obra ${String(i + 1).padStart(2, "0")} · ${w.width}×${w.height}px</span>
          <button class="btn btn--small btn--danger" type="button" data-remove-work="${i}">Quitar</button>
        </div>
        <div class="panel__body">
          <div class="inv-work-grid">
            <img src="${esc(w.imageUrl)}" alt="" class="inv-work-preview">
            <div class="admin-form">
              <label class="field">
                <span>Título *</span>
                <input type="text" required data-idx="${i}" data-f="title" value="${esc(w.title)}" placeholder="Título de la pieza">
              </label>
              <label class="field">
                <span>Disciplina *</span>
                <select data-idx="${i}" data-f="category">
                  ${CATEGORIES.map(
                    (c) => `<option value="${c.value}" ${c.value === w.category ? "selected" : ""}>${c.label}</option>`
                  ).join("")}
                </select>
              </label>
              <label class="field">
                <span>Año</span>
                <input type="text" data-idx="${i}" data-f="date_label" value="${esc(w.date_label)}" placeholder="2026">
              </label>
              <label class="field">
                <span>Técnica *</span>
                <input type="text" required data-idx="${i}" data-f="technique" value="${esc(w.technique)}" placeholder="Digital, tinta, grafito, óleo…">
              </label>
              <label class="field">
                <span>Medidas (opcional)</span>
                <input type="text" data-idx="${i}" data-f="dimensions" value="${esc(w.dimensions)}" placeholder="80 × 100 cm o 2400 × 3000 px">
              </label>
              <label class="field field--wide">
                <span>Notas / contexto</span>
                <textarea class="textarea" rows="2" data-idx="${i}" data-f="description" placeholder="Proceso, intención o serie a la que pertenece">${esc(w.description)}</textarea>
              </label>
            </div>
          </div>
        </div>
      </article>`
      )
      .join("");
  }

  async function handleFiles(files) {
    const list = Array.from(files || []);
    if (!list.length) return;
    const maxItems = state.invite?.maxItems || 6;
    if (state.works.length + list.length > maxItems) {
      setStatus(`Tu invitación permite un máximo de ${maxItems} obras.`, true);
      return;
    }

    state.uploading = true;
    setStatus(`Subiendo ${list.length} ${list.length === 1 ? "imagen" : "imágenes"} a Supabase Storage…`);
    const fileInput = $("#inv-files");
    if (fileInput) fileInput.disabled = true;

    for (const file of list) {
      try {
        const up = await window.MooralAPI.uploadInviteImage(state.token, file);
        const cleanTitle = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        state.works.push({
          title: cleanTitle || `Obra ${state.works.length + 1}`,
          category: "diseno",
          date_label: String(new Date().getFullYear()),
          technique: "",
          dimensions: "",
          description: "",
          imageUrl: up.publicUrl,
          storagePath: up.path,
          width: up.width,
          height: up.height
        });
        renderWorksList();
      } catch (err) {
        setStatus(`Error subiendo ${file.name}: ${err.message}`, true);
      }
    }

    state.uploading = false;
    if (fileInput) {
      fileInput.disabled = false;
      fileInput.value = "";
    }
    if (state.works.length) setStatus("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (state.uploading || state.submitting) return;
    const form = event.target;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    if (!state.works.length) {
      setStatus("Sube al menos una obra antes de enviar tu entrega.", true);
      return;
    }

    state.submitting = true;
    const submitBtn = $("#inv-submit-btn");
    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = "Enviando obra…";
    }
    setStatus("");

    try {
      const payload = {
        name: form.name.value.trim(),
        alias: form.alias.value.trim(),
        role: form.role.value.trim() || "Artista invitado",
        email: form.email.value.trim(),
        location: form.location.value.trim(),
        instagram: form.instagram.value.trim().replace(/^@/, ""),
        behance: form.behance.value.trim(),
        website: form.website.value.trim(),
        bio: form.bio.value.trim(),
        works: state.works.map((w) => ({
          title: w.title,
          category: w.category,
          date_label: w.date_label,
          technique: w.technique,
          dimensions: w.dimensions,
          description: w.description,
          image_url: w.imageUrl,
          storage_path: w.storagePath,
          width: w.width,
          height: w.height
        }))
      };

      await window.MooralAPI.submitInvite(state.token, payload);
      showSection("done");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStatus(err.message || "No se pudo completar el envío.", true);
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Enviar obra para revisión";
      }
    } finally {
      state.submitting = false;
    }
  }

  function init() {
    $("#gate-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const code = $("#gate-token")?.value.trim() || "";
      if (code) {
        const url = new URL(window.location.href);
        url.searchParams.set("token", code);
        history.replaceState({}, "", url);
        verifyToken(code);
      }
    });

    $("#inv-files")?.addEventListener("change", (e) => handleFiles(e.target.files));

    $("#inv-works-list")?.addEventListener("input", (e) => {
      const el = e.target;
      const idx = Number(el.dataset.idx);
      const field = el.dataset.f;
      if (Number.isInteger(idx) && field && state.works[idx]) {
        state.works[idx][field] = el.value;
      }
    });

    $("#inv-works-list")?.addEventListener("change", (e) => {
      const el = e.target;
      const idx = Number(el.dataset.idx);
      const field = el.dataset.f;
      if (Number.isInteger(idx) && field && state.works[idx]) {
        state.works[idx][field] = el.value;
      }
    });

    $("#inv-works-list")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remove-work]");
      if (!btn) return;
      const idx = Number(btn.dataset.removeWork);
      state.works.splice(idx, 1);
      renderWorksList();
    });

    $("#inv-form")?.addEventListener("submit", handleSubmit);

    const params = new URLSearchParams(window.location.search);
    const token = params.get("token") || params.get("t") || "";
    verifyToken(token);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
