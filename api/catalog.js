"use strict";

/* ============================================================
   MOORAL · Vercel Serverless Endpoint GET /api/catalog
   ------------------------------------------------------------
   Consulta en paralelo `mooral_works` (publicadas) y
   `mooral_creators` (activos) desde Supabase REST y devuelve
   el catálogo combinado con caché corta en el borde de Vercel.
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

async function restGet(path) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: {
      apikey: SUPABASE_PUBLISHABLE_KEY,
      authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
      accept: "application/json"
    }
  });
  if (!response.ok) {
    throw new Error(`Supabase REST error (${response.status})`);
  }
  return response.json();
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
    const [worksRows, creatorRows] = await Promise.all([
      restGet("mooral_works?select=*&is_published=eq.true&order=sort_order.asc,created_at.desc"),
      restGet("mooral_creators?select=*&is_active=eq.true&order=is_founder.desc,name.asc")
    ]);

    const works = Array.isArray(worksRows) ? worksRows : [];
    const creators = Array.isArray(creatorRows) ? creatorRows : [];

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
        source: "vercel+supabase",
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
