/* ============================================================
   MOORAL · configuración general y conexión Supabase
   ------------------------------------------------------------
   Identidad editorial de Mooral (galería comunitaria por
   invitación de arte y diseño) y credenciales públicas de
   Supabase (`Bakend de sideprojects`).

   Nota de seguridad: solo se incluye la Publishable Key pública
   de Supabase. Todas las consultas, escrituras, validaciones de
   invitación y operaciones del panel pasan por la Edge Function
   aislada `mooral-api` (esquema dedicado `mooral`, rol `app_mooral`).
   ============================================================ */

window.MOORAL_CONFIG = {
  supabase: {
    url: "https://llhtwmbtpuzjuzijufnl.supabase.co",
    publishableKey: "sb_publishable_7VBedrNmI8DrqOO1xTmTVw_TY5KSx20",
    apiPath: "/functions/v1/mooral-api",
    app: "mooral"
  },

  gallery: {
    homeCount: 30
  },

  site: {
    name: "Mooral",
    founder: "Lott Campuzano",
    role: "Galería comunitaria por invitación de arte y diseño",
    tagline: "Arte, diseño, dibujo y obra visual por invitación",
    location: "Comunidad independiente · México",
    since: "2026",
    email: "",

    social: {
      instagram: "https://www.instagram.com/lotto_hc/",
      behance: "https://www.behance.net/lottocampuzano",
      github: "https://github.com/Lott-Campuzano/mooral",
      website: "https://lott-campuzano.vercel.app/"
    },

    intro:
      "Mooral es un archivo comunitario por invitación para obra gráfica, diseño, dibujo, ilustración y arte visual. Sin algoritmos ni muro de ruido: cada pieza se publica con nombre propio, técnica y contexto.",

    statement: [
      "Mooral nació como un archivo personal y hoy abre sus paredes a artistas, diseñadores e ilustradores independientes mediante invitación directa.",
      "Creemos en mostrar obra sin competir contra un algoritmo: cada pieza conserva sus materiales, sus medidas, su proceso y el color ambiental que le pertenece.",
      "Nadie publica por su cuenta; cada miembro entra con un enlace único y su obra pasa por curaduría antes de sumarse al archivo vivo."
    ],

    quote:
      "Un archivo cuidado vale más que mil publicaciones pasajeras.",
    quoteAuthor: "Manifiesto Mooral, 2026",

    availability:
      "¿Quieres proponer tu trabajo o recomendar a otro creador para recibir una invitación? Escríbenos por Instagram o consulta el repositorio del proyecto.",

    portrait: "assets/img/retrato.svg",

    facts: [
      { label: "Formato", value: "Galería comunitaria curada por invitación" },
      { label: "Disciplinas", value: "Diseño, dibujo, ilustración, pintura, fotografía y técnica mixta" },
      { label: "Publicación", value: "Enlace único de invitación + revisión curatorial en vivo" },
      { label: "Infraestructura", value: "Vercel + Supabase (PostgreSQL, Storage y Edge Functions)" }
    ],

    practice: [
      {
        title: "Invitación directa",
        text: "El equipo curador genera un enlace personal de un solo uso para cada artista o diseñador invitado."
      },
      {
        title: "Obra con contexto",
        text: "Cada entrega reúne ficha técnica, año, medidas, narrativa de proceso e imágenes almacenadas en alta calidad."
      },
      {
        title: "Archivo vivo",
        text: "Una vez aprobada en el panel de curaduría, la obra aparece al instante en la portada, el archivo filtrable y el directorio de creadores."
      }
    ]
  }
};

// Compatibilidad hacia atrás con módulos que leen GC_CONFIG
window.GC_CONFIG = window.MOORAL_CONFIG;
