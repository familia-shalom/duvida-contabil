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
  // Destaque: o post mais recente já publicado; sem post, fica o manual de reserva.
  var destaques = document.querySelectorAll("[data-destaque]");
  for (var i = 0; i < destaques.length; i++) {
    if (new Date(destaques[i].getAttribute("data-publica")) <= agora) {
      destaques[i].hidden = false;
      var reserva = document.querySelector("[data-destaque-reserva]");
      if (reserva) reserva.hidden = true;
      break;
    }
  }
})();

// Publicações: filtro por tema, só com os temas que já têm publicação no ar.
(function () {
  var barra = document.querySelector("[data-filtro]");
  if (!barra) return;
  var posts = [].slice.call(document.querySelectorAll(".posts .post")).filter(function (p) { return !p.hidden; });
  var temas = [];
  posts.forEach(function (p) { var t = p.getAttribute("data-tema"); if (temas.indexOf(t) < 0) temas.push(t); });
  if (temas.length < 2) return;
  function botao(nome, tema) {
    var b = document.createElement("button");
    b.type = "button"; b.textContent = nome; b.setAttribute("aria-pressed", tema === null ? "true" : "false");
    b.addEventListener("click", function () {
      [].forEach.call(barra.children, function (x) { x.setAttribute("aria-pressed", "false"); });
      b.setAttribute("aria-pressed", "true");
      posts.forEach(function (p) { p.hidden = tema !== null && p.getAttribute("data-tema") !== tema; });
    });
    barra.appendChild(b);
  }
  botao("Todos", null);
  temas.forEach(function (t) { botao(t, t); });
  barra.hidden = false;
})();

// Notícias da Receita Federal: lista gravada pela rotina diária em noticias.json (mesmo site, sem serviço externo).
(function () {
  var secao = document.querySelector("[data-noticias]");
  if (!secao || !window.fetch) return;
  var meses = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  fetch("noticias.json", { cache: "no-cache" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !d.noticias || !d.noticias.length) return;
    var ul = secao.querySelector(".noticias");
    d.noticias.slice(0, 6).forEach(function (n) {
      var p = n.data.split("-");
      var li = document.createElement("li"), a = document.createElement("a"), f = document.createElement("span"), t = document.createElement("strong");
      a.href = n.link; a.target = "_blank"; a.rel = "noopener";
      f.className = "ficha"; f.textContent = Number(p[2]) + " de " + meses[Number(p[1]) - 1] + " de " + p[0] + " · Receita Federal";
      t.textContent = n.titulo;
      a.appendChild(f); a.appendChild(t); li.appendChild(a); ul.appendChild(li);
    });
    secao.hidden = false;
  }).catch(function () {});
})();
