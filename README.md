<div align="center">

# Mooral

**An invite-only community gallery for independent design, drawing, illustration, photography, and visual art.**  
Formerly *Galería Campuzano* — re-architected with a live Supabase backend, single-use invitation links, direct image storage, and a curated admin cockpit.

[![Live Site](https://img.shields.io/badge/Live-Mooral-e2542f?style=flat-square)](https://galeria-campuzano.vercel.app)
[![Backend](https://img.shields.io/badge/Backend-Supabase-3ecf8e?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Stack](https://img.shields.io/badge/Stack-Vanilla%20HTML%20%2F%20CSS%20%2F%20JS-1e1e21?style=flat-square)](#)
[![License](https://img.shields.io/badge/License-MIT-22c55e?style=flat-square)](LICENSE)

**[English](#english)** · **[Español](#español)**

</div>

---

<a id="english"></a>
## English

**Mooral** is an invite-only community visual archive. There is no algorithm, no open public upload wall, and no social noise: each artist or designer receives a single-use invitation link, submits their pieces with full context (discipline, technique, dimensions, process notes), and once approved by the curator, their work and creator profile go live across the gallery.

### Pages

| Page | Purpose |
| --- | --- |
| `index.html` | Editorial cover with a randomized selection of published community works and dynamic dominant-color ambient lighting. |
| `obra.html` | Full searchable archive filterable by discipline (`Design`, `Drawing`, `Illustration`, `Photography`, `Painting`, `Mixed media`) and creator (`?autor=slug`), plus deep links (`?obra=slug`). |
| `autor.html` | Community directory of active artists and designers, curatorial manifesto, and 3-step invite flow. |
| `invitacion.html` | Invite-only submission page (`?token=MOORAL-XXXX-XXXX`). Validates tokens server-side, optimizes and uploads images directly to Supabase Storage, and atomically consumes the token upon submission. |
| `admin.html` | Live Supabase curator panel protected by server-verified PBKDF2-SHA256 passcode + HMAC-SHA256 session tokens: review & approve/reject community submissions, generate/revoke invitations, publish/edit/reorder works, manage creators, inspect audit logs, and rotate the admin password. |

### Architecture & Security

- **Frontend:** Zero-build vanilla HTML, CSS (sharp zero-radius editorial grid, Times New Roman + IBM Plex Sans + JetBrains Mono), and modular ES JavaScript (`assets/js/supabase-client.js`).
- **Database (`Supabase`):** Dedicated `mooral_creators`, `mooral_works`, `mooral_invites`, `mooral_submissions`, and `mooral_audit_logs` tables with Row-Level Security (RLS). Public clients only hold read-only `SELECT` access on published works and active creators; invites, submissions, credentials, and audit logs deny all direct public access.
- **Storage:** Public read-only `mooral` bucket; all uploads are authenticated server-side through the `community-api` Supabase Edge Function (validating either an active unused invite token or a signed admin session token, plus strict MIME and 10 MB size checks).
- **Offline fallback:** If Supabase is unreachable, the gallery gracefully falls back to local seed pieces in `assets/js/seed.js`.

### Local Development

```bash
python3 -m http.server 8000
# Open http://localhost:8000
```

---

<a id="español"></a>
## Español

**Mooral** (anteriormente *Galería Campuzano*) es una galería comunitaria por invitación dedicada al diseño, dibujo, ilustración, fotografía, pintura y arte visual independiente. Sin algoritmos ni muro de ruido: cada creador entra mediante un enlace personal de un solo uso y su obra se publica con ficha técnica, autoría y contexto tras revisión curatorial.

### Páginas

| Página | Qué hace |
| --- | --- |
| `index.html` | Portada editorial con selección aleatoria de obra comunitaria publicada y color ambiental dinámico extraído de cada pieza. |
| `obra.html` | Archivo completo con filtros por disciplina (`Diseño`, `Dibujo`, `Ilustración`, `Fotografía`, `Pintura`, `Técnica mixta`), filtro por creador (`?autor=slug`), búsqueda y enlaces profundos (`?obra=slug`). |
| `autor.html` | Directorio vivo de creadores activos en la comunidad, manifiesto editorial y explicación del flujo por invitación. |
| `invitacion.html` | Formulario de entrega por invitación (`?token=MOORAL-XXXX-XXXX`). Verifica el código en el servidor, comprime y sube las imágenes a Supabase Storage y consume el token de forma atómica al enviar. |
| `admin.html` | Panel de curaduría en vivo conectado a Supabase, protegido con clave verificada server-side (PBKDF2-SHA256 + tokens de sesión HMAC-SHA256): revisar y aprobar/rechazar entregas, generar y revocar invitaciones, subir/editar/reordenar obras, gestionar creadores, consultar auditoría y cambiar la clave de administrador. |

### Arquitectura y seguridad

- **Frontend:** HTML, CSS y JavaScript vainilla sin paso de compilación, manteniendo el sistema visual editorial de esquinas rectas (Times New Roman + IBM Plex Sans + JetBrains Mono) y paletas dinámicas por obra.
- **Base de datos (`Supabase`):** Tablas `mooral_creators`, `mooral_works`, `mooral_invites`, `mooral_submissions` y `mooral_audit_logs` con Row-Level Security (RLS) activo. El cliente público solo puede leer obras publicadas y creadores activos; invitaciones, entregas, credenciales y auditoría bloquean todo acceso público directo.
- **Almacenamiento:** Bucket `mooral` en Supabase Storage con lectura pública; todas las subidas pasan por la Edge Function `community-api` validando token de invitación activo o sesión firmada de administrador, tipo MIME y límite de 10 MB.
- **Respaldo sin conexión:** Si no hay red, la galería muestra las piezas de demostración en `assets/js/seed.js`.

### Desarrollo local

```bash
python3 -m http.server 8000
# Abre http://localhost:8000
```

Licencia [MIT](LICENSE) · Impulsado por [Lott Campuzano](https://github.com/Lott-Campuzano).
