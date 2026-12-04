// Tema claro u oscuro. Sigue al del teléfono o la compu hasta que se elige uno con el botón, y lo recuerda.
// Va en el <head> para pintar con el tema elegido desde el primer cuadro.
(function () {
  "use strict";
  var raiz = document.documentElement;
  var sistema = window.matchMedia("(prefers-color-scheme: dark)");
  var FONDO = { claro: "#f5f1e8", oscuro: "#14130f" };

  var guardado = null;
  try {
    guardado = window.localStorage.getItem("tema");
  } catch (e) {
    // Sin almacenamiento (modo privado estricto): se sigue al sistema.
  }
  if (guardado === "claro" || guardado === "oscuro") raiz.setAttribute("data-tema", guardado);

  function actual() {
    return raiz.getAttribute("data-tema") || (sistema.matches ? "oscuro" : "claro");
  }

  function pintar(boton) {
    var tema = actual();
    boton.setAttribute("aria-label", tema === "oscuro" ? "Usar tema claro" : "Usar tema oscuro");
    if (raiz.hasAttribute("data-tema")) {
      var metas = document.querySelectorAll('meta[name="theme-color"]');
      for (var i = 0; i < metas.length; i++) metas[i].setAttribute("content", FONDO[tema]);
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var boton = document.querySelector(".tema");
    if (!boton) return;
    boton.hidden = false;
    pintar(boton);
    boton.addEventListener("click", function () {
      var nuevo = actual() === "oscuro" ? "claro" : "oscuro";
      raiz.setAttribute("data-tema", nuevo);
      try {
        window.localStorage.setItem("tema", nuevo);
      } catch (e) {
        // No se pudo guardar: vale para esta visita.
      }
      pintar(boton);
    });
    if (sistema.addEventListener) {
      sistema.addEventListener("change", function () {
        pintar(boton);
      });
    }
  });
})();
