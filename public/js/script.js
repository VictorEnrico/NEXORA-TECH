// Nexora Technologies — interações do site institucional
(function () {
  var menu = document.getElementById("nav");
  var menuBtn = document.getElementById("menuBtn");
  var topo = document.querySelector(".topo");

  function definirMenu(aberto) {
    if (!menu || !menuBtn) return;
    menu.classList.toggle("aberto", aberto);
    menuBtn.setAttribute("aria-expanded", aberto ? "true" : "false");
    menuBtn.querySelector(".sr-only").textContent = aberto ? "Fechar menu" : "Abrir menu";
    document.body.classList.toggle("sem-rolagem", aberto);
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      definirMenu(!menu.classList.contains("aberto"));
    });
  }
  if (menu) {
    menu.addEventListener("click", function (e) {
      if (e.target.tagName === "A") definirMenu(false);
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && menu && menu.classList.contains("aberto")) {
      definirMenu(false);
      menuBtn.focus();
    }
  });

  // Topo fica sólido ao rolar
  function aoRolar() {
    if (topo) topo.classList.toggle("rolado", window.scrollY > 10);
  }
  window.addEventListener("scroll", aoRolar, { passive: true });
  aoRolar();

  // Elementos aparecem ao entrar na tela
  var revelar = document.querySelectorAll(".revelar");
  if ("IntersectionObserver" in window) {
    var obs = new IntersectionObserver(
      function (entradas) {
        entradas.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add("visivel");
            obs.unobserve(en.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    revelar.forEach(function (el) { obs.observe(el); });
  } else {
    revelar.forEach(function (el) { el.classList.add("visivel"); });
  }

  // Formulário demonstrativo
  var form = document.getElementById("contactForm");
  var msg = document.getElementById("formMessage");
  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      if (msg) msg.textContent = "Recebido! (demonstração — nada foi enviado)";
      form.reset();
    });
  }
})();
