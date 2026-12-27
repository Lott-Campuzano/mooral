/* ============================================================
   MOORAL · panel de administración conectado a Supabase
   ------------------------------------------------------------
   Opera contra la Edge Function `community-api` de
   `Bakend de sideprojects`:
   1. Acceso protegido con clave verificada server-side (PBKDF2).
   2. Envíos comunitarios pendientes -> Aprobar y publicar / Rechazar.
   3. Invitaciones de un solo uso -> Generar, copiar enlace y revocar.
   4. Catálogo vivo de obras -> Subir a Storage, editar, ordenar, borrar.
   5. Directorio de creadores -> Crear, editar y activar/ocultar.
   6. Registro de auditoría y cambio de clave de administrador.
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
    authenticated: false,
    loading: false,
    stats: {},
    invites: [],
    submissions: [],
    creators: [],
    works: [],
    auditLogs: [],
    workFilter: "",
    openWorkId: null,
    subFilter: "pending"
  };

  function esc(v) {
    return String(v ?? "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString("es-MX", {
      day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
    });
  }

  function catLabel(key) {
    return CATEGORIES.find((c) => c.value === key)?.label || key || "Obra";
  }

  function toast(message, type = "info") {
    const host = $("#toasts");
    if (!host) return;
    const icons = { info: "ph:info", ok: "ph:check-circle", error: "ph:warning-circle", warn: "ph:warning" };
    const node = document.createElement("div");
    node.className = `toast toast--${type}`;
    node.innerHTML = `<iconify-icon icon="${icons[type] || icons.info}"></iconify-icon><span class="toast__text">${esc(message)}</span>`;
    host.appendChild(node);
    setTimeout(() => {
      node.style.opacity = "0";
      node.style.transition = "opacity .25s ease";
      setTimeout(() => node.remove(), 260);
    }, 4200);
  }

  function inviteUrlFor(token) {
    const base = new URL("invitacion.html", window.location.href).href;
    return `${base}?token=${encodeURIComponent(token)}`;
  }

  async function copyText(text, okMsg = "Enlace copiado.") {
    try {
      await navigator.clipboard.writeText(text);
      toast(okMsg, "ok");
    } catch {
      window.prompt("Copia este texto:", text);
    }
  }

  function setAuthView(authed) {
    state.authenticated = authed;
    const gate = $("#admin-gate");
    const app = $("#admin-app");
    const logoutBtn = $("#admin-logout");
    if (gate) gate.hidden = authed;
    if (app) app.hidden = !authed;
    if (logoutBtn) logoutBtn.hidden = !authed;
  }

  async function refreshDashboard(silent = false) {
    if (state.loading) return;
    state.loading = true;
    const syncLabel = $("#admin-updated");
    if (syncLabel && !silent) syncLabel.textContent = "Sincronizando con Supabase…";

    try {
      const data = await window.MooralAPI.adminDashboard();
      state.stats = data.stats || {};
      state.invites = data.invites || [];
      state.submissions = data.submissions || [];
      state.creators = data.creators || [];
      state.works = data.works || [];
      state.auditLogs = data.auditLogs || [];
      if (syncLabel) syncLabel.textContent = `Supabase conectado · ${fmtDate(new Date().toISOString())}`;
      renderAll();
    } catch (err) {
      if (err.status === 401) {
        setAuthView(false);
        toast("Sesión expirada. Vuelve a iniciar sesión.", "warn");
      } else {
        toast(err.message || "Error cargando el panel.", "error");
      }
    } finally {
      state.loading = false;
    }
  }

  function renderAll() {
    renderStats();
    renderSubmissions();
    renderInvites();
    renderNewWorkCreators();
    renderWorks();
    renderCreators();
    renderAudit();
  }

  function renderStats() {
    const s = state.stats;
    if ($("#stat-total")) $("#stat-total").textContent = String(s.totalWorks ?? 0);
    if ($("#stat-published")) $("#stat-published").textContent = String(s.publishedWorks ?? 0);
    if ($("#stat-pending")) $("#stat-pending").textContent = String(s.pendingSubmissions ?? 0);
    if ($("#stat-invites")) $("#stat-invites").textContent = String(s.activeInvites ?? 0);
    if ($("#stat-creators")) $("#stat-creators").textContent = String(s.totalCreators ?? 0);
    if ($("#subs-badge")) $("#subs-badge").textContent = `${s.pendingSubmissions ?? 0} pendientes`;
    if ($("#invites-badge")) $("#invites-badge").textContent = `${s.activeInvites ?? 0} activas`;
    if ($("#works-badge")) $("#works-badge").textContent = `${s.totalWorks ?? 0} obras`;
    if ($("#creators-badge")) $("#creators-badge").textContent = `${state.creators.length} creadores`;
  }

  function renderSubmissions() {
    const host = $("#submissions-list");
    if (!host) return;
    const list = state.submissions.filter((s) => state.subFilter === "all" || s.status === state.subFilter);

    if (!list.length) {
      host.innerHTML = `<div class="admin-empty"><p class="mono">Sin envíos en esta vista</p><p>Cuando un artista use su enlace de invitación, su entrega aparecerá aquí para curaduría.</p></div>`;
      return;
    }

    host.innerHTML = list
      .map((sub) => {
        const works = Array.isArray(sub.works) ? sub.works : [];
        const badgeClass =
          sub.status === "approved" ? "badge--ok" : sub.status === "rejected" ? "badge--warn" : "badge--accent";
        const statusText =
          sub.status === "approved" ? "Aprobado" : sub.status === "rejected" ? "Rechazado" : "Pendiente";

        return `
          <article class="sub-card" data-sub-id="${esc(sub.id)}">
            <div class="sub-card__head">
              <div>
                <h3 class="sub-card__title">${esc(sub.creator_name)}${sub.creator_alias ? ` <em>(${esc(sub.creator_alias)})</em>` : ""}</h3>
                <p class="mono">${esc(sub.creator_role || "Artista invitado")} · ${esc(sub.creator_email)}${sub.creator_location ? ` · ${esc(sub.creator_location)}` : ""}</p>
                <p class="mono" style="margin-top:0.25rem;color:var(--muted)">Token: ${esc(sub.invite_token)} · ${fmtDate(sub.created_at)}</p>
              </div>
              <span class="badge ${badgeClass}">${statusText}</span>
            </div>
            ${sub.creator_bio ? `<p class="sub-card__bio">${esc(sub.creator_bio)}</p>` : ""}
            <div class="sub-works-grid">
              ${works
                .map(
                  (w) => `
                <figure class="sub-work-item">
                  <a href="${esc(w.image_url)}" target="_blank" rel="noopener noreferrer">
                    <img src="${esc(w.image_url)}" alt="${esc(w.title)}" loading="lazy">
                  </a>
                  <figcaption>
                    <strong>${esc(w.title)}</strong>
                    <span class="mono">${esc(catLabel(w.category))} · ${esc(w.date_label || "")}</span>
                    ${w.technique ? `<span class="mono">${esc(w.technique)}</span>` : ""}
                    ${w.description ? `<p>${esc(w.description)}</p>` : ""}
                  </figcaption>
                </figure>`
                )
                .join("")}
            </div>
            ${
              sub.status === "pending"
                ? `<div class="sub-card__actions">
                     <input type="text" class="sub-note-input" placeholder="Nota curatorial opcional…" data-note-for="${esc(sub.id)}">
                     <button class="btn btn--solid" type="button" data-sub-approve="${esc(sub.id)}">
                       <iconify-icon icon="ph:check"></iconify-icon> Aprobar y publicar (${works.length})
                     </button>
                     <button class="btn btn--danger" type="button" data-sub-reject="${esc(sub.id)}">
                       <iconify-icon icon="ph:x"></iconify-icon> Rechazar
                     </button>
                   </div>`
                : sub.reviewer_note
                ? `<p class="mono" style="margin-top:0.75rem">Nota: ${esc(sub.reviewer_note)}</p>`
                : ""
            }
          </article>`;
      })
      .join("");
  }

  function renderInvites() {
    const host = $("#invites-list");
    if (!host) return;
    if (!state.invites.length) {
      host.innerHTML = `<div class="admin-empty"><p class="mono">Sin invitaciones generadas todavía.</p></div>`;
      return;
    }

    host.innerHTML = state.invites
      .map((inv) => {
        const expired = inv.expires_at && new Date(inv.expires_at).getTime() <= Date.now();
        const status = expired && inv.status === "active" ? "expired" : inv.status;
        const badgeCls =
          status === "active" ? "badge--ok" : status === "used" ? "badge--draft" : "badge--warn";
        const labelMap = { active: "Activa", used: "Usada", revoked: "Revocada", expired: "Expirada" };
        const url = inviteUrlFor(inv.token);

        return `
          <div class="source-row" data-invite-id="${esc(inv.id)}">
            <span class="badge ${badgeCls}">${labelMap[status] || status}</span>
            <span class="source-row__title">
              <code>${esc(inv.token)}</code>
              ${inv.label ? ` · ${esc(inv.label)}` : ""}
              <span class="mono" style="display:block;color:var(--muted)">Máx. ${inv.max_works} obras · creada ${fmtDate(inv.created_at)}${inv.expires_at ? ` · vence ${fmtDate(inv.expires_at)}` : ""}</span>
            </span>
            <div class="admin-actions">
              ${
                status === "active"
                  ? `<button class="btn btn--small" type="button" data-copy-invite="${esc(url)}">Copiar enlace</button>
                     <button class="btn btn--small btn--danger" type="button" data-revoke-invite="${esc(inv.id)}">Revocar</button>`
                  : ""
              }
            </div>
          </div>`;
      })
      .join("");
  }

  function renderNewWorkCreators() {
    const sel = $("#new-work-creator");
    if (!sel) return;
    sel.innerHTML = state.creators
      .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
      .join("");
  }

  function renderWorks() {
    const host = $("#works-list");
    const empty = $("#works-empty");
    if (!host) return;
    const q = state.workFilter.trim().toLowerCase();
    const list = state.works.filter((w) => {
      if (!q) return true;
      return `${w.title} ${w.creator_name} ${w.technique} ${w.date_label} ${w.category}`.toLowerCase().includes(q);
    });

    if (!list.length) {
      host.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;

    host.innerHTML = list
      .map((w) => {
        const open = state.openWorkId === w.id ? "open" : "";
        return `
          <details class="admin-work ${w.is_published ? "" : "is-draft"}" data-work-id="${esc(w.id)}" ${open}>
            <summary class="admin-work__summary">
              <span class="admin-thumb">${w.image_url ? `<img src="${esc(w.image_url)}" alt="" loading="lazy">` : ""}</span>
              <span class="admin-work__id">
                <span class="admin-work__title">${esc(w.title)}</span>
                <span class="admin-work__meta">${esc([w.creator_name, w.date_label, w.technique, catLabel(w.category)].filter(Boolean).join(" · "))}</span>
              </span>
              <span class="admin-work__flags">
                <span class="badge ${w.is_published ? "badge--ok" : "badge--draft"}">${w.is_published ? "Publicada" : "Oculta"}</span>
                ${w.featured ? `<span class="badge badge--accent">Destacada</span>` : ""}
              </span>
              <span class="admin-work__tools">
                <button class="btn btn--small" type="button" data-work-move="up" data-id="${esc(w.id)}" title="Subir"><iconify-icon icon="ph:arrow-up"></iconify-icon></button>
                <button class="btn btn--small" type="button" data-work-move="down" data-id="${esc(w.id)}" title="Bajar"><iconify-icon icon="ph:arrow-down"></iconify-icon></button>
              </span>
            </summary>
            <div class="admin-work__body">
              <form class="admin-form" data-work-form="${esc(w.id)}">
                <label class="field">
                  <span>Título</span>
                  <input type="text" name="title" value="${esc(w.title)}" required>
                </label>
                <label class="field">
                  <span>Creador</span>
                  <select name="creator_id">
                    ${state.creators
                      .map((c) => `<option value="${esc(c.id)}" ${c.id === w.creator_id ? "selected" : ""}>${esc(c.name)}</option>`)
                      .join("")}
                  </select>
                </label>
                <label class="field">
                  <span>Año / fecha</span>
                  <input type="text" name="date_label" value="${esc(w.date_label)}">
                </label>
                <label class="field">
                  <span>Disciplina</span>
                  <select name="category">
                    ${CATEGORIES.map((c) => `<option value="${c.value}" ${c.value === w.category ? "selected" : ""}>${c.label}</option>`).join("")}
                  </select>
                </label>
                <label class="field">
                  <span>Técnica</span>
                  <input type="text" name="technique" value="${esc(w.technique)}">
                </label>
                <label class="field">
                  <span>Medidas</span>
                  <input type="text" name="dimensions" value="${esc(w.dimensions)}">
                </label>
                <label class="field field--wide">
                  <span>URL de imagen</span>
                  <input type="text" name="image_url" value="${esc(w.image_url)}" required>
                </label>
                <label class="field field--wide">
                  <span>Descripción</span>
                  <textarea class="textarea" name="description" rows="2">${esc(w.description)}</textarea>
                </label>
                <div class="admin-work__foot field--wide">
                  <div class="admin-checks">
                    <label class="check"><input type="checkbox" name="is_published" ${w.is_published ? "checked" : ""}> Publicada</label>
                    <label class="check"><input type="checkbox" name="featured" ${w.featured ? "checked" : ""}> Destacada</label>
                  </div>
                  <div class="admin-actions">
                    <button class="btn btn--solid btn--small" type="submit">Guardar cambios</button>
                    <button class="btn btn--small btn--danger" type="button" data-work-delete="${esc(w.id)}">Eliminar</button>
                  </div>
                </div>
              </form>
            </div>
          </details>`;
      })
      .join("");
  }

  function renderCreators() {
    const host = $("#creators-list");
    if (!host) return;
    if (!state.creators.length) {
      host.innerHTML = `<p class="mono">No hay creadores registrados.</p>`;
      return;
    }

    host.innerHTML = state.creators
      .map(
        (c) => `
      <details class="admin-work">
        <summary class="admin-work__summary">
          <span class="admin-work__id" style="grid-column: 1 / 3">
            <span class="admin-work__title">${esc(c.name)}${c.alias ? ` (${esc(c.alias)})` : ""}</span>
            <span class="admin-work__meta">${esc([c.role, c.location, c.email].filter(Boolean).join(" · "))}</span>
          </span>
          <span class="admin-work__flags">
            <span class="badge ${c.is_active ? "badge--ok" : "badge--draft"}">${c.is_active ? "Activo" : "Oculto"}</span>
            ${c.is_founder ? `<span class="badge badge--accent">Fundador</span>` : ""}
          </span>
          <span></span>
        </summary>
        <div class="admin-work__body">
          <form class="admin-form" data-creator-form="${esc(c.id)}">
            <label class="field"><span>Nombre</span><input type="text" name="name" value="${esc(c.name)}" required></label>
            <label class="field"><span>Alias</span><input type="text" name="alias" value="${esc(c.alias)}"></label>
            <label class="field"><span>Rol / disciplina</span><input type="text" name="role" value="${esc(c.role)}"></label>
            <label class="field"><span>Ubicación</span><input type="text" name="location" value="${esc(c.location)}"></label>
            <label class="field"><span>Email</span><input type="email" name="email" value="${esc(c.email)}"></label>
            <label class="field"><span>Instagram (sin @)</span><input type="text" name="instagram" value="${esc(c.instagram)}"></label>
            <label class="field"><span>Behance (usuario)</span><input type="text" name="behance" value="${esc(c.behance)}"></label>
            <label class="field"><span>Sitio web</span><input type="url" name="website" value="${esc(c.website)}"></label>
            <label class="field field--wide"><span>Biografía</span><textarea class="textarea" name="bio" rows="2">${esc(c.bio)}</textarea></label>
            <div class="admin-work__foot field--wide">
              <label class="check"><input type="checkbox" name="is_active" ${c.is_active ? "checked" : ""}> Visible en Comunidad</label>
              <div class="admin-actions">
                <button class="btn btn--solid btn--small" type="submit">Guardar creador</button>
                ${!c.is_founder ? `<button class="btn btn--small btn--danger" type="button" data-creator-delete="${esc(c.id)}">Eliminar</button>` : ""}
              </div>
            </div>
          </form>
        </div>
      </details>`
      )
      .join("");
  }

  function renderAudit() {
    const host = $("#audit-list");
    if (!host) return;
    if (!state.auditLogs.length) {
      host.innerHTML = `<p class="mono">Sin registros aún.</p>`;
      return;
    }
    host.innerHTML = `
      <table class="audit-table">
        <thead>
          <tr><th>Fecha</th><th>Acción</th><th>Entidad</th><th>Detalle</th></tr>
        </thead>
        <tbody>
          ${state.auditLogs
            .map(
              (row) => `
            <tr>
              <td class="mono">${fmtDate(row.created_at)}</td>
              <td><span class="badge">${esc(row.action)}</span></td>
              <td class="mono">${esc(row.entity)}</td>
              <td>${esc(row.detail)}</td>
            </tr>`
            )
            .join("")}
        </tbody>
      </table>`;
  }

  function bindEvents() {
    // Login form
    $("#login-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const pwInput = $("#login-password");
      const errBox = $("#login-error");
      const btn = $("#login-submit");
      if (!pwInput?.value) return;
      if (errBox) errBox.hidden = true;
      if (btn) btn.disabled = true;
      try {
        await window.MooralAPI.adminLogin(pwInput.value);
        pwInput.value = "";
        setAuthView(true);
        await refreshDashboard();
        toast("Bienvenido al panel de Mooral.", "ok");
      } catch (err) {
        if (errBox) {
          errBox.textContent = err.message || "Clave incorrecta.";
          errBox.hidden = false;
        }
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    $("#admin-logout")?.addEventListener("click", () => {
      window.MooralAPI.clearAdminSession();
      setAuthView(false);
      toast("Sesión cerrada.", "info");
    });

    $("#admin-refresh")?.addEventListener("click", () => refreshDashboard());

    // Submission status filter
    $("#sub-filter")?.addEventListener("change", (e) => {
      state.subFilter = e.target.value;
      renderSubmissions();
    });

    // Submission approve / reject
    $("#submissions-list")?.addEventListener("click", async (e) => {
      const approveBtn = e.target.closest("[data-sub-approve]");
      const rejectBtn = e.target.closest("[data-sub-reject]");
      if (approveBtn) {
        const id = approveBtn.dataset.subApprove;
        const note = $(`[data-note-for="${CSS.escape(id)}"]`)?.value.trim() || "";
        approveBtn.disabled = true;
        try {
          await window.MooralAPI.approveSubmission(id, note);
          toast("Entrega aprobada y publicada en vivo.", "ok");
          await refreshDashboard(true);
        } catch (err) {
          toast(err.message, "error");
          approveBtn.disabled = false;
        }
      }
      if (rejectBtn) {
        const id = rejectBtn.dataset.subReject;
        const note = $(`[data-note-for="${CSS.escape(id)}"]`)?.value.trim() || "";
        if (!window.confirm("¿Rechazar este envío?")) return;
        rejectBtn.disabled = true;
        try {
          await window.MooralAPI.rejectSubmission(id, note);
          toast("Envío marcado como rechazado.", "info");
          await refreshDashboard(true);
        } catch (err) {
          toast(err.message, "error");
          rejectBtn.disabled = false;
        }
      }
    });

    // Create invite
    $("#invite-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const btn = form.querySelector("button[type=submit]");
      if (btn) btn.disabled = true;
      try {
        const res = await window.MooralAPI.createInvite({
          label: form.label.value.trim(),
          maxItems: Number(form.maxItems.value) || 6,
          expiresDays: Number(form.expiresDays.value) || 0
        });
        const url = inviteUrlFor(res.invite.token);
        const box = $("#new-invite-box");
        const input = $("#new-invite-url");
        if (input) input.value = url;
        if (box) box.hidden = false;
        form.label.value = "";
        toast("Invitación creada en Supabase.", "ok");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    $("#copy-new-invite")?.addEventListener("click", () => {
      const val = $("#new-invite-url")?.value;
      if (val) copyText(val, "Enlace de invitación copiado.");
    });

    // Invites list actions
    $("#invites-list")?.addEventListener("click", async (e) => {
      const copyBtn = e.target.closest("[data-copy-invite]");
      const revBtn = e.target.closest("[data-revoke-invite]");
      if (copyBtn) copyText(copyBtn.dataset.copyInvite, "Enlace de invitación copiado.");
      if (revBtn) {
        if (!window.confirm("¿Revocar esta invitación? Dejará de funcionar inmediatamente.")) return;
        try {
          await window.MooralAPI.revokeInvite(revBtn.dataset.revokeInvite);
          toast("Invitación revocada.", "info");
          await refreshDashboard(true);
        } catch (err) {
          toast(err.message, "error");
        }
      }
    });

    // Direct upload + create work
    $("#new-work-file")?.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const status = $("#new-work-upload-status");
      if (status) status.textContent = "Subiendo imagen a Supabase Storage…";
      try {
        const up = await window.MooralAPI.adminUpload(file);
        const form = $("#new-work-form");
        if (form) {
          form.image_url.value = up.publicUrl;
          form.dataset.storagePath = up.path;
          form.dataset.width = String(up.width);
          form.dataset.height = String(up.height);
        }
        if (status) status.textContent = `Lista (${up.width}×${up.height}px)`;
        toast("Imagen subida a Storage.", "ok");
      } catch (err) {
        if (status) status.textContent = err.message;
        toast(err.message, "error");
      }
    });

    $("#new-work-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const creatorId = form.creator_id.value || null;
      const creator = state.creators.find((c) => c.id === creatorId);
      try {
        await window.MooralAPI.saveWork({
          title: form.title.value.trim(),
          creator_id: creatorId,
          creator_name: creator?.name || "Lott Campuzano",
          category: form.category.value,
          date_label: form.date_label.value.trim(),
          technique: form.technique.value.trim(),
          dimensions: form.dimensions.value.trim(),
          image_url: form.image_url.value.trim(),
          storage_path: form.dataset.storagePath || "",
          width: Number(form.dataset.width) || 0,
          height: Number(form.dataset.height) || 0,
          description: form.description.value.trim(),
          is_published: true,
          sort_order: 0
        });
        form.reset();
        delete form.dataset.storagePath;
        if ($("#new-work-upload-status")) $("#new-work-upload-status").textContent = "";
        toast("Obra publicada en Supabase.", "ok");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      }
    });

    // Search works
    $("#work-search")?.addEventListener("input", (e) => {
      state.workFilter = e.target.value;
      renderWorks();
    });

    // Edit/delete/reorder works
    $("#works-list")?.addEventListener("submit", async (e) => {
      const form = e.target.closest("[data-work-form]");
      if (!form) return;
      e.preventDefault();
      const id = form.dataset.workForm;
      const existing = state.works.find((w) => w.id === id);
      const creatorId = form.creator_id.value || null;
      const creator = state.creators.find((c) => c.id === creatorId);
      try {
        await window.MooralAPI.saveWork({
          id,
          title: form.title.value.trim(),
          creator_id: creatorId,
          creator_name: creator?.name || existing?.creator_name || "Lott Campuzano",
          date_label: form.date_label.value.trim(),
          category: form.category.value,
          technique: form.technique.value.trim(),
          dimensions: form.dimensions.value.trim(),
          image_url: form.image_url.value.trim(),
          description: form.description.value.trim(),
          is_published: form.is_published.checked,
          featured: form.featured.checked,
          sort_order: existing?.sort_order ?? 0,
          width: existing?.width ?? 0,
          height: existing?.height ?? 0
        });
        state.openWorkId = id;
        toast("Obra actualizada.", "ok");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      }
    });

    $("#works-list")?.addEventListener("click", async (e) => {
      const delBtn = e.target.closest("[data-work-delete]");
      const moveBtn = e.target.closest("[data-work-move]");
      if (delBtn) {
        if (!window.confirm("¿Eliminar esta obra permanentemente de Supabase?")) return;
        try {
          await window.MooralAPI.deleteWork(delBtn.dataset.workDelete);
          toast("Obra eliminada.", "info");
          await refreshDashboard(true);
        } catch (err) {
          toast(err.message, "error");
        }
      }
      if (moveBtn) {
        e.preventDefault();
        e.stopPropagation();
        const id = moveBtn.dataset.id;
        const dir = moveBtn.dataset.workMove === "up" ? -1 : 1;
        const idx = state.works.findIndex((w) => w.id === id);
        const target = idx + dir;
        if (idx < 0 || target < 0 || target >= state.works.length) return;
        const ordered = [...state.works];
        [ordered[idx], ordered[target]] = [ordered[target], ordered[idx]];
        try {
          await window.MooralAPI.reorderWorks(
            ordered.map((w, pos) => ({ id: w.id, sort_order: pos }))
          );
          await refreshDashboard(true);
        } catch (err) {
          toast(err.message, "error");
        }
      }
    });

    // Creators CRUD
    $("#new-creator-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      try {
        await window.MooralAPI.saveCreator({
          name: form.name.value.trim(),
          alias: form.alias.value.trim(),
          role: form.role.value.trim() || "Artista invitado",
          location: form.location.value.trim(),
          email: form.email.value.trim(),
          instagram: form.instagram.value.trim().replace(/^@/, ""),
          website: form.website.value.trim(),
          bio: form.bio.value.trim(),
          is_active: true
        });
        form.reset();
        toast("Creador añadido.", "ok");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      }
    });

    $("#creators-list")?.addEventListener("submit", async (e) => {
      const form = e.target.closest("[data-creator-form]");
      if (!form) return;
      e.preventDefault();
      try {
        await window.MooralAPI.saveCreator({
          id: form.dataset.creatorForm,
          name: form.name.value.trim(),
          alias: form.alias.value.trim(),
          role: form.role.value.trim(),
          location: form.location.value.trim(),
          email: form.email.value.trim(),
          instagram: form.instagram.value.trim().replace(/^@/, ""),
          behance: form.behance.value.trim(),
          website: form.website.value.trim(),
          bio: form.bio.value.trim(),
          is_active: form.is_active.checked
        });
        toast("Creador actualizado.", "ok");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      }
    });

    $("#creators-list")?.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-creator-delete]");
      if (!btn) return;
      if (!window.confirm("¿Eliminar este creador? Sus obras quedarán sin asignar.")) return;
      try {
        await window.MooralAPI.deleteCreator(btn.dataset.creatorDelete);
        toast("Creador eliminado.", "info");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      }
    });

    // Change admin password
    $("#password-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = e.target;
      const cur = form.currentPassword.value;
      const next = form.newPassword.value;
      const conf = form.confirmPassword.value;
      if (next !== conf) {
        toast("Las claves nuevas no coinciden.", "error");
        return;
      }
      try {
        await window.MooralAPI.adminChangePassword(cur, next);
        form.reset();
        toast("Clave de administrador actualizada correctamente.", "ok");
        await refreshDashboard(true);
      } catch (err) {
        toast(err.message, "error");
      }
    });
  }

  async function init() {
    bindEvents();
    const token = window.MooralAPI?.getAdminToken?.();
    if (!token) {
      setAuthView(false);
      return;
    }
    try {
      await window.MooralAPI.adminSession();
      setAuthView(true);
      await refreshDashboard();
    } catch {
      setAuthView(false);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
