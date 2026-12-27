"use strict";

/* ============================================================
   MOORAL · Vercel Serverless Endpoint GET /api/catalog
   ------------------------------------------------------------
   Consulta el catálogo publicado desde la Edge Function aislada
   `mooral-api` de Supabase (esquema `mooral`, rol `app_mooral`)
   y devuelve las obras y creadores con caché corta en el borde.
   ============================================================ */

const SUPABASE_URL = (
  process.env.SUPABASE_URL || "https://llhtwmbtpuzjuzijufnl.supabase.co"
).replace(/\/$/, "");
const SUPABASE_PUBLISHABLE_KEY =
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_7VBedrNmI8DrqOO1xTmTVw_TY5KSx20";

function sendJson(res, status, data, cacheControl) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (cacheControl) {
    res.setHeader("Cache-Control", cacheControl);
  }
  res.end(JSON.stringify(data));
}

module.exports = async (req, res) => {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    res.end();
    return;
  }

  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD, OPTIONS");
    sendJson(res, 405, { ok: false, error: "Método no permitido." }, "no-store");
    return;
  }

  try {
    const upstream = await fetch(`${SUPABASE_URL}/functions/v1/mooral-api`, {
      method: "GET",
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        accept: "application/json"
      }
    });

    if (!upstream.ok) {
      throw new Error(`Supabase mooral-api error (${upstream.status})`);
    }

    const payload = await upstream.json();
    const works = Array.isArray(payload?.works) ? payload.works : [];
    const creators = Array.isArray(payload?.creators) ? payload.creators : [];

    res.setHeader("Cache-Control", "public, s-maxage=15, stale-while-revalidate=60");
    if (req.method === "HEAD") {
      res.statusCode = 200;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end();
      return;
    }

    sendJson(
      res,
      200,
      {
        ok: true,
        source: "vercel+supabase-isolated",
        works,
        creators
      },
      "public, s-maxage=15, stale-while-revalidate=60"
    );
  } catch (err) {
    sendJson(
      res,
      502,
      {
        ok: false,
        error: err instanceof Error ? err.message : "No se pudo cargar el catálogo desde Supabase."
      },
      "no-store"
    );
  }
};
