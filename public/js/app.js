// Nexora TI — interações da interface (menu lateral no celular e alternância de tema).
(function () {
  var app = document.querySelector(".app");
  var abrir = document.getElementById("abrirMenu");
  var fechar = document.getElementById("fecharMenu");
  var fundo = document.querySelector(".fundo-menu");
  var lateral = document.getElementById("menuLateral");

  function definirMenu(aberto) {
    if (!app) return;
    app.classList.toggle("menu-aberto", aberto);
    if (abrir) abrir.setAttribute("aria-expanded", aberto ? "true" : "false");
    if (aberto && lateral) {
      requestAnimationFrame(function () {
        var primeiro = lateral.querySelector("a[aria-current]") || lateral.querySelector("nav a");
        if (primeiro) primeiro.focus();
      });
    } else if (!aberto && abrir) {
      abrir.focus();
    }
  }
  if (abrir) abrir.addEventListener("click", function () { definirMenu(true); });
  if (fechar) fechar.addEventListener("click", function () { definirMenu(false); });
  if (fundo) fundo.addEventListener("click", function () { definirMenu(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && app && app.classList.contains("menu-aberto")) definirMenu(false);
  });

  // Tema: automático (sistema) → claro → escuro
  var botaoTema = document.getElementById("botaoTema");
  var ordem = ["auto", "claro", "escuro"];
  var nomes = { auto: "Tema: automático", claro: "Tema: claro", escuro: "Tema: escuro" };
  function temaAtual() {
    return document.documentElement.getAttribute("data-tema") || "auto";
  }
  function mostrar() {
    if (!botaoTema) return;
    var t = temaAtual();
    botaoTema.querySelector(".rotulo-tema").textContent = nomes[t];
    botaoTema.setAttribute("aria-label", nomes[t] + ". Clique para trocar.");
  }
  if (botaoTema) {
    botaoTema.hidden = false;
    mostrar();
    botaoTema.addEventListener("click", function () {
      var proximo = ordem[(ordem.indexOf(temaAtual()) + 1) % ordem.length];
      if (proximo === "auto") document.documentElement.removeAttribute("data-tema");
      else document.documentElement.setAttribute("data-tema", proximo);
      try {
        if (proximo === "auto") localStorage.removeItem("nexora-tema");
        else localStorage.setItem("nexora-tema", proximo);
      } catch (e) {}
      mostrar();
    });
  }
})();
