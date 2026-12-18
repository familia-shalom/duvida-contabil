(function () {
  var links = (window.DC && window.DC.hotmart) || {};
  document.querySelectorAll("[data-hotmart]").forEach(function (el) {
    var url = links[el.getAttribute("data-hotmart")];
    if (url) {
      el.setAttribute("href", url);
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener");
    } else {
      el.removeAttribute("href");
      el.setAttribute("aria-disabled", "true");
      el.classList.add("btn--espera");
      el.textContent = "Compra pelo Hotmart em breve";
    }
  });
})();
