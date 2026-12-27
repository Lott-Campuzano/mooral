# Mooral — Documentación completa (Getting Started → Problemas y soluciones)

> Manual de autoservicio para ejecutar **Mooral** en local, conectar **Vercel + Supabase** (esquema aislado `mooral_*`), gestionar invitaciones y curaduría, y resolver fallos comunes sin soporte externo.

- **Sitio web (Vercel):** <https://galeria-campuzano.vercel.app/>
- **Página de ayuda interactiva:** <https://galeria-campuzano.vercel.app/ayuda.html>
- **Guía editorial previa:** [`GUIA.md`](../GUIA.md)
- **Repositorio:** <https://github.com/Lott-Campuzano/mooral>

---

## 1. Descripción y arquitectura

**Mooral** es una galería comunitaria de arte y diseño por invitación desplegada en **Vercel** con **Supabase** como backend (tablas aisladas con prefijo `mooral_*`). Si las variables públicas de Supabase aún no están conectadas, opera de forma segura con colecciones demo auto-retirables que se reemplazan automáticamente cuando existen obras reales aprobadas.

```text
galeria-campuzano (mooral)/
├── index.html              # Portada / archivo destacado
├── obra.html               # Catálogo general de obras
├── autor.html              # Comunidad y autores
├── invitacion.html         # Envío de obra con código de invitación
├── admin.html              # Panel de curaduría y gestión de invitaciones
├── ayuda.html              # Centro de ayuda interactivo (autoservicio)
├── assets/
│   ├── css/base.css        # Variables base y tipografía (IBM Plex Sans + JetBrains Mono)
│   ├── css/site.css        # Layout del sitio y estilos de ayuda
│   └── js/                 # config.js, supabase-client.js, seed.js, common.js, help.js
├── GUIA.md                 # Guía editorial del archivo
└── docs/
    └── DOCUMENTACION.md    # Este manual completo
```

---

## 2. Getting Started (Inicio rápido)

### Requisitos

- Navegador moderno.
- Para desarrollo local: Python 3 (`http.server`) o cualquier servidor estático (`npx serve`).
- Para producción con datos reales: cuenta de **Vercel** y proyecto en **Supabase** con las migraciones `mooral_*` aplicadas.

### Ejecutar localmente

```bash
# 1. Clonar el repositorio
git clone https://github.com/Lott-Campuzano/mooral.git
cd mooral

# 2. Levantar servidor local
python3 -m http.server 4173
```

Abre `http://localhost:4173/index.html` (y `http://localhost:4173/ayuda.html`).

---

## 3. Configuración (Vercel + Supabase)

- **Despliegue:** usa **Vercel**, nunca GitHub Pages.
- **Variables de entorno (en Vercel → Project Settings → Environment Variables):** define únicamente los valores de tu proyecto Supabase siguiendo `README.md` y `assets/js/config.js`. **Nunca** subas claves `service_role` ni `.env` al repositorio.
- **Aislamiento:** todas las tablas y políticas RLS de Mooral están aisladas de otros proyectos del mismo Supabase mediante su propio prefijo/esquema.

---

## 4. Guía de uso diario

1. **Explorar archivo:** usa `obra.html` y `autor.html` para filtrar por obra o autor.
2. **Publicar con invitación:** abre `invitacion.html`, introduce un código válido de un solo uso y completa la ficha.
3. **Curaduría (`admin.html`):** inicia sesión con tu cuenta de administrador de Supabase para aprobar obras, emitir/revocar invitaciones y administrar colecciones.

---

## 5. Problemas comunes y soluciones (sin necesidad de soporte)

### 1. Siguen apareciendo colecciones o piezas demo
- **Causa:** Supabase aún no está conectado o todavía no hay obras reales aprobadas.
- **Solución:** Verifica la configuración en Vercel/Supabase y aprueba la primera obra real desde `admin.html`; el modo demo se retira automáticamente.

### 2. Un código de invitación aparece como inválido o ya usado
- **Causa:** Los códigos son de uso único, expiraron o fueron revocados.
- **Solución:** Solicita un nuevo código desde `admin.html` o mediante los canales oficiales si eres colaborador invitado.

### 3. No puedo acceder al panel de curaduría (`admin.html`)
- **Causa:** Sesión expirada, usuario sin rol de administrador en Supabase o variables de conexión faltantes.
- **Solución:**
  1. Cierra sesión e inicia de nuevo con tu correo de administrador.
  2. Verifica en Supabase Auth + políticas RLS que tu usuario tenga permisos de curaduría.
  3. Revisa la consola del navegador (`F12`) por errores `401` / `403`.

### 4. Error de CORS o carga fallida al abrir con `file://`
- **Causa:** El navegador bloquea peticiones y recursos relativos bajo `file://`.
- **Solución:** Ejecuta siempre `python3 -m http.server 4173` y abre `http://localhost:4173`.

### 5. Imágenes externas o vistas previas de Drive no cargan
- **Causa:** El archivo no tiene permiso público de lectura o la URL está bloqueada.
- **Solución:** Asegura enlace público HTTPS directo o súbelo al bucket correspondiente de Supabase Storage.

### 6. Los cambios en Vercel Environment Variables no surten efecto
- **Causa:** Vercel solo aplica variables nuevas en un despliegue nuevo.
- **Solución:** Haz **Redeploy** en Vercel después de guardar variables.

### Checklist de autodiagnóstico (5 pasos)
1. ¿Abriste el sitio desde `http://localhost:4173` o `https://galeria-campuzano.vercel.app/`?
2. ¿Confirmaste en DevTools → Console que no hay errores `401`/`403`/CORS?
3. ¿Hiciste **Redeploy** en Vercel si cambiaste variables de entorno?
4. ¿Verificaste que el código de invitación no haya expirado ni sido usado?
5. ¿Comprobaste que no existan claves `service_role` expuestas en el frontend?

---

## 6. Contacto oficial (únicos medios)

| Canal | Enlace / Dirección | Qué incluir |
| --- | --- | --- |
| **GitHub Issue** | <https://github.com/Lott-Campuzano/mooral/issues/new> | Página afectada (`obra.html`, `invitacion.html`, `admin.html`), navegador y error de consola |
| **Correo electrónico** | [lott-campuzano@proton.me](mailto:lott-campuzano@proton.me) | Asunto `[mooral] ...` (nunca envíes contraseñas ni claves privadas) |

---

Hecho con <3 por [Lott Campuzano](https://lott-campuzano.vercel.app/)
