/* ============================================================
   MOORAL · portada (index.html)
   ------------------------------------------------------------
   Muestra el nombre de la galería comunitaria y una selección
   aleatoria de obras publicadas desde Supabase (con respaldo
   local). El botón «Otra selección» baraja sin recargar.
   ============================================================ */
(function () {
  "use strict";

  const CONFIG = window.MOORAL_CONFIG || window.GC_CONFIG || {};
  const HOME_COUNT = Number(CONFIG.gallery?.homeCount) || 30;
  const $ = (selector) => document.querySelector(selector);

  const grid = $("#home-grid");
  const stateBox = $("#home-state");
  const countNode = $("#home-count");
  const artistsNode = $("#home-artists-count");
  const shuffleButton = $("#home-shuffle");

  let allWorks = [];

  function paintRandomSelection() {
    const sample = window.GCGallery.randomSample(allWorks, HOME_COUNT);
    if (countNode) countNode.textContent = String(sample.length);

    window.GCGallery.renderGrid(grid, sample, {
      observe: true,
      palette: true,
      eager: 4
    });

    if (stateBox) stateBox.hidden = true;
  }

  function showEmpty() {
    if (grid) grid.innerHTML = "";
    if (countNode) countNode.textContent = "0";
    if (!stateBox) return;

    stateBox.hidden = false;
    stateBox.innerHTML = `
      <p class="mono">Sala en preparación</p>
      <p class="state__title">La obra comunitaria se está colgando.</p>
      <p class="state__text">
        Todavía no hay piezas publicadas. Si recibiste un enlace de invitación,
        puedes enviar tu obra desde la página de invitación.
      </p>
      <div class="state__actions">
        <a class="btn" href="autor.html">Conocer la comunidad</a>
        <a class="btn btn--solid" href="invitacion.html">Tengo invitación</a>
      </div>`;
  }

  async function init() {
    if (!grid) return;

    try {
      const { works, creators } = await window.GCGallery.load();
      allWorks = works;

      if (artistsNode) {
        const n = creators.length;
        artistsNode.textContent = `${n} ${n === 1 ? "creador" : "creadores"}`;
      }

      if (!works.length) {
        showEmpty();
        return;
      }

      paintRandomSelection();
    } catch (error) {
      console.error("Mooral · portada:", error);
      if (stateBox) {
        stateBox.hidden = false;
        stateBox.innerHTML = `
          <p class="mono">Error de carga</p>
          <p class="state__title">No se pudo leer el archivo.</p>
          <p class="state__text">Revisa tu conexión y vuelve a intentarlo.</p>
          <div class="state__actions">
            <button class="btn" type="button" id="home-retry">Reintentar</button>
          </div>`;
        $("#home-retry")?.addEventListener("click", init);
      }
    }
  }

  shuffleButton?.addEventListener("click", () => {
    if (allWorks.length) paintRandomSelection();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
