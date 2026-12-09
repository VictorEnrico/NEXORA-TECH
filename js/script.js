// Nexora Technologies — interações demonstrativas
(function () {
  var menu = document.getElementById("nav");
  var menuBtn = document.getElementById("menuBtn");
  var themeBtn = document.getElementById("themeBtn");
  var navLinks = document.querySelectorAll("#nav a");
  var form = document.getElementById("contactForm");
  var formMessage = document.getElementById("formMessage");

  if (menuBtn && menu) {
    menuBtn.addEventListener("click", function () {
      var open = menu.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.textContent = open ? "✕" : "☰";
    });
  }

  for (var i = 0; i < navLinks.length; i++) {
    navLinks[i].addEventListener("click", function () {
      for (var j = 0; j < navLinks.length; j++) navLinks[j].classList.remove("active");
      this.classList.add("active");
      if (menu) menu.classList.remove("open");
      if (menuBtn) {
        menuBtn.setAttribute("aria-expanded", "false");
        menuBtn.textContent = "☰";
      }
    });
  }

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      document.body.classList.toggle("light-mode");
      themeBtn.textContent = document.body.classList.contains("light-mode") ? "☀" : "◐";
    });
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      if (formMessage) formMessage.textContent = "Solicitação validada! Esta é uma demonstração; nenhum dado foi enviado.";
      form.reset();
    });
  }
})();
