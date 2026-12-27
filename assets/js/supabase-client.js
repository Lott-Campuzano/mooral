/* ============================================================
   MOORAL · cliente ligero de Vercel API + Supabase
   ------------------------------------------------------------
   Sin dependencias externas ni SDK pesado: usa fetch nativo.
   - En producción sobre Vercel: usa endpoints de mismo origen
     `/api/catalog` (GET cacheado en borde) y `/api/community`
     (POST proxy hacia la Edge Function `community-api`).
   - En vistas estáticas locales sin `vercel dev`: cae de forma
     transparente a Supabase REST y Edge Function directos.
   ============================================================ */
(function () {
  "use strict";

  const CFG = (window.MOORAL_CONFIG || window.GC_CONFIG || {}).supabase || {};
  const SUPABASE_URL = String(CFG.url || "").replace(/\/$/, "");
  const PUBLISHABLE_KEY = String(CFG.publishableKey || "");
  const API_URL = `${SUPABASE_URL}${CFG.apiPath || "/functions/v1/community-api"}`;
  const APP = CFG.app || "mooral";
  const TOKEN_KEY = "mooral.admin.session.v1";

  const CAN_USE_SAME_ORIGIN =
    typeof window !== "undefined" &&
    (window.location.protocol === "http:" || window.location.protocol === "https:");

  let preferDirectCommunity = !CAN_USE_SAME_ORIGIN;
  let preferDirectCatalog = !CAN_USE_SAME_ORIGIN;

  const CATALOG_TTL_MS = 5000;
  let catalogCache = { data: null, expiresAt: 0, inflight: null };

  function getAdminToken() {
    try {
      const raw = sessionStorage.getItem(TOKEN_KEY);
      if (!raw) return "";
      const parsed = JSON.parse(raw);
      if (!parsed?.token || (parsed.expiresAt && new Date(parsed.expiresAt).getTime() <= Date.now())) {
        sessionStorage.removeItem(TOKEN_KEY);
        return "";
      }
      return parsed.token;
    } catch {
      return "";
    }
  }

  function setAdminSession(token, expiresAt) {
    try {
      sessionStorage.setItem(TOKEN_KEY, JSON.stringify({ token, expiresAt }));
    } catch {
      /* sessionStorage bloqueado */
    }
  }

  function clearAdminSession() {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  }

  function normalizeWorkRow(row) {
    return {
      id: row.id || row.slug,
      slug: row.slug || row.id,
      creatorId: row.creator_id || null,
      creatorName: row.creator_name || "Lott Campuzano",
      title: row.title || "Sin título",
      date: row.date_label || "",
      technique: row.technique || "",
      dimensions: row.dimensions || "",
      category: row.category || "dibujo",
      description: row.description || "",
      imageUrl: row.image_url || "",
      storagePath: row.storage_path || "",
      width: Number(row.width) || 0,
      height: Number(row.height) || 0,
      featured: Boolean(row.featured),
      published: row.is_published !== false,
      sortOrder: Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : 0,
      addedAt: row.created_at || ""
    };
  }

  async function restGet(path) {
    if (!SUPABASE_URL || !PUBLISHABLE_KEY) {
      throw new Error("Configuración de Supabase incompleta.");
    }
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: {
        apikey: PUBLISHABLE_KEY,
        authorization: `Bearer ${PUBLISHABLE_KEY}`,
        accept: "application/json"
      },
      cache: "no-store"
    });
    if (!res.ok) {
      throw new Error(`Supabase REST error (${res.status})`);
    }
    return res.json();
  }

  async function loadCatalogCombined() {
    if (!preferDirectCatalog) {
      try {
        const res = await fetch("/api/catalog", {
          headers: { accept: "application/json" }
        });
        const contentType = res.headers.get("content-type") || "";
        if (res.ok && contentType.includes("application/json")) {
          const data = await res.json();
          if (data && data.ok !== false && Array.isArray(data.works) && Array.isArray(data.creators)) {
            return {
              works: data.works.map(normalizeWorkRow),
              creators: data.creators,
              source: data.source || "vercel+supabase"
            };
          }
        }
        if (res.status === 404 || res.status === 405 || res.status === 501 || !contentType.includes("application/json")) {
          preferDirectCatalog = true;
        }
      } catch {
        preferDirectCatalog = true;
      }
    }

    const [worksRows, creatorRows] = await Promise.all([
      restGet("mooral_works?select=*&is_published=eq.true&order=sort_order.asc,created_at.desc"),
      restGet("mooral_creators?select=*&is_active=eq.true&order=is_founder.desc,name.asc")
    ]);
    return {
      works: Array.isArray(worksRows) ? worksRows.map(normalizeWorkRow) : [],
      creators: Array.isArray(creatorRows) ? creatorRows : [],
      source: "supabase"
    };
  }

  async function fetchCatalog(options = {}) {
    if (!options.force && catalogCache.data && Date.now() < catalogCache.expiresAt) {
      return catalogCache.data;
    }
    if (!options.force && catalogCache.inflight) {
      return catalogCache.inflight;
    }
    const pending = loadCatalogCombined()
      .then((result) => {
        catalogCache = {
          data: result,
          expiresAt: Date.now() + CATALOG_TTL_MS,
          inflight: null
        };
        return result;
      })
      .catch((err) => {
        catalogCache.inflight = null;
        throw err;
      });
    catalogCache.inflight = pending;
    return pending;
  }

  async function fetchPublishedWorks() {
    const catalog = await fetchCatalog();
    return catalog.works;
  }

  async function fetchActiveCreators() {
    const catalog = await fetchCatalog();
    return catalog.creators;
  }

  async function callApi(action, payload = {}, options = {}) {
    const token = options.adminToken ?? getAdminToken();
    const body = JSON.stringify({ app: APP, action, ...payload });

    let res = null;
    if (!preferDirectCommunity) {
      const sameOriginHeaders = {
        "content-type": "application/json",
        accept: "application/json"
      };
      if (token && !options.publicOnly) {
        sameOriginHeaders["x-admin-token"] = token;
      }
      try {
        const probe = await fetch("/api/community", {
          method: "POST",
          headers: sameOriginHeaders,
          body
        });
        const contentType = probe.headers.get("content-type") || "";
        if (
          probe.status === 404 ||
          probe.status === 405 ||
          probe.status === 501 ||
          (!probe.ok && !contentType.includes("application/json"))
        ) {
          preferDirectCommunity = true;
        } else {
          res = probe;
        }
      } catch {
        preferDirectCommunity = true;
      }
    }

    if (!res) {
      const directHeaders = {
        "content-type": "application/json",
        apikey: PUBLISHABLE_KEY
      };
      if (token && !options.publicOnly) {
        directHeaders["x-admin-token"] = token;
      }
      res = await fetch(API_URL, {
        method: "POST",
        headers: directHeaders,
        body
      });
    }

    const data = await res.json().catch(() => ({ ok: false, error: "Respuesta inválida del servidor." }));
    if (!res.ok || data.ok === false) {
      if (res.status === 401 && !options.publicOnly && action !== "admin.login") {
        clearAdminSession();
      }
      const err = new Error(data.error || `Error del servidor (${res.status})`);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    // Invalida el caché local tras mutaciones de catálogo
    if (
      action.startsWith("works.") ||
      action.startsWith("creators.") ||
      action.startsWith("submissions.")
    ) {
      catalogCache = { data: null, expiresAt: 0, inflight: null };
    }

    return data;
  }

  /* Comprime imágenes en el navegador antes de subirlas a Storage
     (máx. 1800px por lado, calidad 0.86) y devuelve dimensiones reales. */
  function fileToOptimizedUpload(file, maxEdge = 1800) {
    return new Promise((resolve, reject) => {
      if (file.type === "image/svg+xml") {
        const reader = new FileReader();
        reader.onload = () =>
          resolve({
            filename: file.name,
            contentType: "image/svg+xml",
            base64: String(reader.result || ""),
            width: 1200,
            height: 1200
          });
        reader.onerror = () => reject(new Error("No se pudo leer el archivo SVG."));
        reader.readAsDataURL(file);
        return;
      }

      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        const outMime = file.type === "image/png" ? "image/png" : "image/jpeg";
        const base64 = canvas.toDataURL(outMime, outMime === "image/jpeg" ? 0.86 : undefined);
        resolve({ filename: file.name, contentType: outMime, base64, width, height });
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("No se pudo decodificar la imagen. Usa JPG, PNG o WebP."));
      };
      img.src = url;
    });
  }

  window.MooralAPI = {
    getAdminToken,
    setAdminSession,
    clearAdminSession,
    normalizeWorkRow,
    fetchCatalog,
    fetchPublishedWorks,
    fetchActiveCreators,
    callApi,
    fileToOptimizedUpload,

    // Flujo de invitación
    verifyInvite: (token) => callApi("invite.verify", { token }, { publicOnly: true }),
    uploadInviteImage: async (token, file) => {
      const prepared = await fileToOptimizedUpload(file);
      const res = await callApi("invite.upload", { token, ...prepared }, { publicOnly: true });
      return { ...res, width: prepared.width, height: prepared.height };
    },
    submitInvite: (token, payload) =>
      callApi("invite.submit", { token, payload }, { publicOnly: true }),

    // Flujo de administración
    adminLogin: async (password) => {
      const res = await callApi("admin.login", { password }, { publicOnly: true });
      setAdminSession(res.token, res.expiresAt);
      return res;
    },
    adminSession: () => callApi("admin.session"),
    adminDashboard: () => callApi("admin.dashboard"),
    adminChangePassword: (currentPassword, newPassword) =>
      callApi("admin.change_password", { currentPassword, newPassword }),
    adminUpload: async (file) => {
      const prepared = await fileToOptimizedUpload(file);
      const res = await callApi("admin.upload", prepared);
      return { ...res, width: prepared.width, height: prepared.height };
    },
    createInvite: (opts) => callApi("invites.create", opts),
    revokeInvite: (id) => callApi("invites.revoke", { id }),
    approveSubmission: (id, reviewerNote = "") =>
      callApi("submissions.approve", { id, reviewerNote }),
    rejectSubmission: (id, reviewerNote = "") =>
      callApi("submissions.reject", { id, reviewerNote }),
    saveWork: (work) => callApi("works.save", { work }),
    deleteWork: (id) => callApi("works.delete", { id }),
    reorderWorks: (items) => callApi("works.reorder", { items }),
    saveCreator: (creator) => callApi("creators.save", { creator }),
    deleteCreator: (id) => callApi("creators.delete", { id })
  };
})();
