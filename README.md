<div align="center">

<p align="center"><img src="assets/img/favicon.svg" width="84" height="84" alt="Mooral" /></p>

# Mooral

**An invite-only community gallery for independent design, drawing, illustration, photography, and visual art.**  
Formerly *Galería Campuzano* — running on **Vercel + Supabase** (PostgreSQL, Storage, Edge Functions, and zero-dependency Vercel Serverless API routes).

[![Live Site](https://img.shields.io/badge/Live-Mooral%20(Vercel)-e2542f?style=flat-square)](https://galeria-campuzano.vercel.app/)
[![Hosting](https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)
[![Backend](https://img.shields.io/badge/Backend-Supabase-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)

**[English](#english)** · **[Español](#español)**

</div>

---

<a id="english"></a>
## English

**Mooral** is an invite-only community visual archive. There is no algorithm, no open public upload wall, and no social noise: each artist or designer receives a single-use invitation link, submits their pieces with full context (discipline, technique, dimensions, process notes), and once approved by the curator, their work and creator profile go live across the gallery.

**Live URL:** [https://galeria-campuzano.vercel.app/](https://galeria-campuzano.vercel.app/) (or `https://mooral.vercel.app/` when linked as a custom Vercel domain).

### Pages & Clean Routes (Vercel)

| Route | File | Purpose |
| --- | --- | --- |
| `/` | `index.html` | Editorial cover with a randomized selection of published community works and dynamic dominant-color ambient lighting. |
| `/archivo` | `obra.html` | Full searchable archive filterable by discipline (`Design`, `Drawing`, `Illustration`, `Photography`, `Painting`, `Mixed media`) and creator (`?autor=slug`), plus deep links (`?obra=slug`). |
| `/comunidad` | `autor.html` | Community directory of active artists and designers, curatorial manifesto, and 3-step invite flow. |
| `/invitacion` | `invitacion.html` | Invite-only submission page (`?token=MOORAL-XXXX-XXXX`). Validates tokens server-side, optimizes and uploads images to Supabase Storage, and atomically consumes the token upon submission. |
| `/admin` | `admin.html` | Live curator panel (`noindex, nofollow`) protected by server-verified PBKDF2-SHA256 passcode + HMAC-SHA256 session tokens: review submissions, generate/revoke invitations, publish/edit/reorder works, manage creators, inspect audit logs, and rotate the admin password. |

### Architecture & Security (Vercel + Supabase)

- **Frontend:** Zero-build vanilla HTML, CSS (sharp zero-radius editorial grid, Times New Roman + IBM Plex Sans + JetBrains Mono), and modular JavaScript (`assets/js/supabase-client.js`).
- **Vercel Serverless Layer (`api/*.js`):** Zero-dependency CommonJS Node.js functions running natively on Vercel:
  - `GET /api/catalog` — Fetches published works and active creators from the isolated `mooral-api` Supabase Edge Function in one edge-cached response (`s-maxage=15, stale-while-revalidate=60`).
  - `POST /api/community` — Same-origin proxy to the isolated `mooral-api` Edge Function while forwarding `x-admin-token` and real client IP (`x-forwarded-for`).
  - `GET /api/health` — Verifies Vercel serverless runtime and `mooral-api` isolated schema reachability.
- **Database Isolation (`Supabase`):** Physically isolated inside dedicated PostgreSQL schema `mooral` (`creators`, `works`, `invites`, `submissions`, `audit_logs`, `admin_config`, `rate_limits`) with least-privilege role `app_mooral` (`SET LOCAL ROLE app_mooral`) and strict RLS — zero PostgREST exposure and zero cross-access to sibling projects.
- **Storage:** Public read-only `mooral` bucket; all uploads are authenticated server-side through `mooral-api` with strict MIME and 10 MB size checks.
- **Graceful Fallback:** When previewed locally without Vercel serverless routes, `supabase-client.js` transparently falls back to direct `mooral-api` calls (and to `assets/js/seed.js` if completely offline).

### Deployment (Vercel + Supabase)

1. Connect `Lott-Campuzano/mooral` in the **Vercel Dashboard** (Framework Preset: *Other*, no build command, Output Directory: `.`).
2. Optionally configure environment variables in Vercel Project Settings (see `.env.example`):
   - `SUPABASE_URL`
   - `SUPABASE_PUBLISHABLE_KEY`
3. Link `galeria-campuzano.vercel.app` or custom domain `mooral.vercel.app`. Pushes to `main` deploy automatically.

### Local Development

```bash
# With Vercel serverless routes (/api/*)
vercel dev

# Or static preview (automatically falls back to direct Supabase)
python3 -m http.server 8000
```

---

<a id="español"></a>
### Documentation & Help

- **Full manual (Getting Started → Troubleshooting):** [`docs/DOCUMENTACION.md`](docs/DOCUMENTACION.md)
- **Interactive Help page:** <https://galeria-campuzano.vercel.app/ayuda.html>
- **Contact (only official channels):**
  - Open a GitHub Issue: <https://github.com/Lott-Campuzano/mooral/issues/new>
  - Email: <mailto:lott-campuzano@proton.me> (`lott-campuzano@proton.me`)

## Español

**Mooral** (anteriormente *Galería Campuzano*) es una galería comunitaria por invitación dedicada al diseño, dibujo, ilustración, fotografía, pintura y arte visual independiente, desplegada sobre **Vercel + Supabase**. Sin algoritmos ni muro de ruido: cada creador entra mediante un enlace personal de un solo uso y su obra se publica con ficha técnica, autoría y contexto tras revisión curatorial.

**Sitio en vivo:** [https://galeria-campuzano.vercel.app/](https://galeria-campuzano.vercel.app/) (o `https://mooral.vercel.app/` al vincular el dominio en Vercel).

### Páginas y rutas limpias (Vercel)

| Ruta | Archivo | Qué hace |
| --- | --- | --- |
| `/` | `index.html` | Portada editorial con selección aleatoria de obra comunitaria publicada y color ambiental dinámico extraído de cada pieza. |
| `/archivo` | `obra.html` | Archivo completo con filtros por disciplina (`Diseño`, `Dibujo`, `Ilustración`, `Fotografía`, `Pintura`, `Técnica mixta`), filtro por creador (`?autor=slug`), búsqueda y enlaces profundos (`?obra=slug`). |
| `/comunidad` | `autor.html` | Directorio vivo de creadores activos en la comunidad, manifiesto editorial y explicación del flujo por invitación. |
| `/invitacion` | `invitacion.html` | Formulario de entrega por invitación (`?token=MOORAL-XXXX-XXXX`). Verifica el código en el servidor, comprime y sube las imágenes a Supabase Storage y consume el token de forma atómica al enviar. |
| `/admin` | `admin.html` | Panel de curaduría en vivo (`noindex, nofollow`) protegido con clave verificada server-side (PBKDF2-SHA256 + tokens de sesión HMAC-SHA256): revisar y aprobar/rechazar entregas, generar y revocar invitaciones, subir/editar/reordenar obras, gestionar creadores, consultar auditoría y cambiar la clave. |

### Arquitectura y seguridad (Vercel + Supabase)

- **Frontend:** HTML, CSS y JavaScript vainilla sin paso de compilación, manteniendo el sistema visual editorial de esquinas rectas (Times New Roman + IBM Plex Sans + JetBrains Mono) y paletas dinámicas por obra.
- **Capa Serverless en Vercel (`api/*.js`):** Funciones CommonJS de Node.js sin dependencias externas:
  - `GET /api/catalog` — Obtiene obras publicadas y creadores activos desde la Edge Function aislada `mooral-api` con caché en el borde (`s-maxage=15, stale-while-revalidate=60`).
  - `POST /api/community` — Proxy de mismo origen hacia la Edge Function aislada `mooral-api`, reenviando `x-admin-token` y la IP real del cliente.
  - `GET /api/health` — Verifica el estado del runtime serverless de Vercel y la conectividad aislada hacia `mooral-api`.
- **Aislamiento en base de datos (`Supabase`):** Esquema PostgreSQL dedicado `mooral` (`creators`, `works`, `invites`, `submissions`, `audit_logs`, `admin_config`, `rate_limits`) con rol de privilegio mínimo `app_mooral` (`SET LOCAL ROLE app_mooral`) y RLS estricto — sin exposición en `public` y completamente aislado de otros proyectos.
- **Almacenamiento:** Bucket `mooral` en Supabase Storage con lectura pública; todas las subidas pasan por `mooral-api` validando token de invitación o sesión firmada de administrador, tipo MIME y límite de 10 MB.
- **Respaldo automático:** En servidores estáticos locales sin `vercel dev`, el cliente cambia de forma automática a `mooral-api` directo (y a `assets/js/seed.js` si no hay red).

### Despliegue (Vercel + Supabase)

1. Importa el repositorio en **Vercel** (Framework Preset: *Other*, sin comando de build, directorio raíz `.`).
2. Opcionalmente configura las variables de `.env.example` (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) en Vercel Project Settings.
3. Asigna `galeria-campuzano.vercel.app` o el dominio personalizado `mooral.vercel.app`. Cada push a `main` se despliega automáticamente.

### Desarrollo local

```bash
# Con endpoints serverless (/api/*)
vercel dev

# O servidor estático local (con respaldo automático a Supabase directo)
python3 -m http.server 8000
```

Licencia [MIT](LICENSE) · Impulsado por [Lott Campuzano](https://lott-campuzano.vercel.app/).

### Documentación y Ayuda

- **Manual completo (Getting Started → Problemas y soluciones):** [`docs/DOCUMENTACION.md`](docs/DOCUMENTACION.md)
- **Página de ayuda interactiva:** <https://galeria-campuzano.vercel.app/ayuda.html>
- **Contacto (únicos medios oficiales):**
  - Abrir un Issue en GitHub: <https://github.com/Lott-Campuzano/mooral/issues/new>
  - Correo electrónico: <mailto:lott-campuzano@proton.me> (`lott-campuzano@proton.me`)
