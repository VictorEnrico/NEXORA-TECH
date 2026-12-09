// Aplica o tema salvo antes da pintura (evita piscar) e marca que há JavaScript.
(function () {
  var d = document.documentElement;
  d.classList.add("js");
  try {
    var t = localStorage.getItem("nexora-tema");
    if (t === "claro" || t === "escuro") d.setAttribute("data-tema", t);
  } catch (e) {}
})();
