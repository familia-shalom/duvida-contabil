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

// Publicações: cada uma aparece a partir da sua data de saída.
(function () {
  var agora = new Date();
  var visiveis = 0;
  document.querySelectorAll(".posts [data-publica]").forEach(function (el) {
    if (new Date(el.getAttribute("data-publica")) <= agora) { el.hidden = false; visiveis++; }
  });
  var vazio = document.querySelector("[data-sem-posts]");
  if (vazio && visiveis === 0) vazio.hidden = false;
  var mostrados = 0;
  document.querySelectorAll(".recentes [data-publica]").forEach(function (el) {
    if (mostrados < 3 && new Date(el.getAttribute("data-publica")) <= agora) { el.hidden = false; mostrados++; }
  });
  var secao = document.querySelector("[data-recentes]");
  if (secao && mostrados > 0) secao.hidden = false;
})();
