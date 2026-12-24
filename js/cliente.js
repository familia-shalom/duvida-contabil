// Área do cliente do Dúvida Contábil (versão 2, 21/12/2026).
// Entrada com CPF/CNPJ e senha; senha provisória trocada no primeiro acesso.
// Fala direto com o Supabase, sem biblioteca de terceiros. A sessão fica só nesta aba (sessionStorage) e some ao fechá-la.
(function () {
  // A página de entrada não pode ser exibida dentro de outro site.
  if (window.top !== window.self) { try { window.top.location = window.self.location.href; } catch (e) {} document.documentElement.hidden = true; return; }
  var cfg = window.DC_CLIENTE || {};
  var $ = function (s) { return document.querySelector(s); };
  var telas = ["entrar", "trocar", "liberado", "bloqueado", "admin"];
  function mostrar(n) { telas.forEach(function (t) { var e = $("#tela-" + t); if (e) e.hidden = t !== n; }); var c = $("#caixa"); if (c) c.classList.toggle("caixa--larga", n === "admin"); }
  function aviso(id, texto, erro) { var e = $(id); if (!e) return; e.textContent = texto || ""; e.hidden = !texto; e.className = "retorno" + (erro ? " retorno--erro" : ""); }
  function limpar(v) { return (v || "").toUpperCase().replace(/[^0-9A-Z]/g, ""); }
  function formatar(v) {
    var d = limpar(v);
    if (d.length <= 11 && /^\d*$/.test(d)) return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
    d = d.slice(0, 14);
    return d.replace(/^(\w{2})(\w)/, "$1.$2").replace(/^(\w{2})\.(\w{3})(\w)/, "$1.$2.$3").replace(/\.(\w{3})(\w)/, ".$1/$2").replace(/(\w{4})(\w{1,2})$/, "$1-$2");
  }
  var S = { get: function () { try { return JSON.parse(sessionStorage.getItem("dc_sessao")); } catch (e) { return null; } },
            set: function (v) { if (v) sessionStorage.setItem("dc_sessao", JSON.stringify(v)); else sessionStorage.removeItem("dc_sessao"); } };

  async function api(caminho, opcoes) {
    opcoes = opcoes || {};
    var h = { apikey: cfg.chave, "Content-Type": "application/json" };
    var s = S.get(); if (s && !opcoes.semToken) h.Authorization = "Bearer " + s.access_token;
    var r = await fetch(cfg.url + caminho, { method: opcoes.metodo || "GET", headers: h, body: opcoes.corpo ? JSON.stringify(opcoes.corpo) : undefined });
    var t = await r.text(), d = null; try { d = t ? JSON.parse(t) : null; } catch (e) { d = t; }
    if (r.status === 401) { S.set(null); mostrar("entrar"); throw new Error("sessao"); }
    return { ok: r.ok, status: r.status, dados: d };
  }

  var campo = $("#ent-documento");
  campo.addEventListener("input", function () { campo.value = formatar(campo.value); });

  if (!cfg.url || !cfg.chave) { aviso("#aviso-geral", "A área do cliente ainda não está ligada."); return; }

  async function estado() {
    if (!S.get()) { mostrar("entrar"); return; }
    try {
      var adm = await api("/rest/v1/rpc/sou_admin", { metodo: "POST", corpo: {} });
      if (adm.dados === true) { await painel(); mostrar("admin"); return; }
      var r = await api("/rest/v1/clientes?select=nome,status,trocar_senha");
      var c = (r.dados || [])[0];
      if (!c) { S.set(null); aviso("#ret-entrar", "Cadastro não encontrado. Fale com o escritório.", true); mostrar("entrar"); return; }
      document.querySelectorAll("[data-nome]").forEach(function (e) { e.textContent = c.nome; });
      if (c.status !== "liberado") { mostrar("bloqueado"); return; }
      if (c.trocar_senha) { mostrar("trocar"); return; }
      await manuais(); mostrar("liberado");
    } catch (e) { if (e.message !== "sessao") aviso("#ret-entrar", "Não foi possível carregar. Tente de novo em instantes.", true); }
  }

  async function manuais() {
    var ul = $("#lista-manuais"); ul.innerHTML = "";
    for (var i = 0; i < cfg.manuais.length; i++) {
      var m = cfg.manuais[i], li = document.createElement("li"), img = document.createElement("img"), div = document.createElement("div"),
          h = document.createElement("h3"), f = document.createElement("p"), a = document.createElement("a");
      img.src = m.capa; img.alt = "Capa do " + m.titulo; h.textContent = m.titulo; f.className = "ficha"; f.textContent = m.ficha;
      var r = await api("/storage/v1/object/sign/manuais/" + m.arquivo, { metodo: "POST", corpo: { expiresIn: 600 } });
      if (r.ok && r.dados && r.dados.signedURL) { a.href = cfg.url + "/storage/v1" + r.dados.signedURL + "&download=" + encodeURIComponent(m.titulo + ".pdf"); a.className = "btn"; a.textContent = "Baixar o manual"; }
      else { a.className = "btn btn--espera"; a.textContent = "Indisponível no momento"; }
      div.appendChild(h); div.appendChild(f); div.appendChild(a); li.appendChild(img); li.appendChild(div); ul.appendChild(li);
    }
  }

  async function painel() {
    var r = await api("/rest/v1/clientes?select=id,nome,documento,tipo_documento,status,trocar_senha,senha_trocada_em&order=nome");
    var corpo = $("#linhas-clientes"); corpo.innerHTML = "";
    var lista = r.dados || [], trocaram = 0;
    lista.forEach(function (c) {
      if (!c.trocar_senha) trocaram++;
      var tr = document.createElement("tr");
      [c.nome, formatar(c.documento), c.trocar_senha ? "Ainda não entrou" : "Entrou em " + new Date(c.senha_trocada_em).toLocaleDateString("pt-BR"), c.status === "liberado" ? "Liberado" : "Bloqueado"]
        .forEach(function (v) { var td = document.createElement("td"); td.textContent = v; tr.appendChild(td); });
      var td = document.createElement("td"), b = document.createElement("button");
      var novo = c.status === "liberado" ? "bloqueado" : "liberado";
      b.type = "button"; b.className = "btn btn--claro btn--mini"; b.textContent = novo === "bloqueado" ? "Bloquear" : "Liberar";
      b.addEventListener("click", async function () { b.disabled = true; await api("/rest/v1/clientes?id=eq." + c.id, { metodo: "PATCH", corpo: { status: novo } }); await painel(); });
      td.appendChild(b); tr.appendChild(td); corpo.appendChild(tr);
    });
    $("#resumo-admin").textContent = lista.length + " clientes cadastrados · " + trocaram + " já entraram e trocaram a senha.";
  }

  $("#form-entrar").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var doc = limpar(campo.value), senha = $("#ent-senha").value;
    if (doc.length !== 11 && doc.length !== 14) return aviso("#ret-entrar", "Digite o CPF (11 números) ou o CNPJ (14 posições).", true);
    aviso("#ret-entrar", "Entrando...");
    var r = await api("/auth/v1/token?grant_type=password", { metodo: "POST", semToken: true, corpo: { email: doc.toLowerCase() + "@cliente.duvidacontabil.com.br", password: senha } });
    if (!r.ok) return aviso("#ret-entrar", "CPF/CNPJ ou senha incorretos. Confira e tente de novo.", true);
    S.set({ access_token: r.dados.access_token }); $("#ent-senha").value = ""; aviso("#ret-entrar", ""); estado();
  });

  $("#form-trocar").addEventListener("submit", async function (ev) {
    ev.preventDefault();
    var s1 = $("#nova-senha").value, s2 = $("#nova-senha2").value;
    if (s1.length < 10 || !/[A-Za-z]/.test(s1) || !/[0-9]/.test(s1)) return aviso("#ret-trocar", "A nova senha precisa ter pelo menos 10 caracteres, com letra e número.", true);
    if (s1 !== s2) return aviso("#ret-trocar", "As duas senhas não são iguais.", true);
    aviso("#ret-trocar", "Salvando...");
    var r = await api("/auth/v1/user", { metodo: "PUT", corpo: { password: s1 } });
    if (!r.ok) return aviso("#ret-trocar", "Não foi possível trocar a senha. Use pelo menos 10 caracteres, com letra e número, e uma senha diferente da provisória.", true);
    await api("/rest/v1/rpc/senha_trocada", { metodo: "POST", corpo: {} });
    $("#nova-senha").value = $("#nova-senha2").value = ""; aviso("#ret-trocar", ""); estado();
  });

  document.querySelectorAll("[data-sair]").forEach(function (b) { b.addEventListener("click", async function () {
    try { await api("/auth/v1/logout", { metodo: "POST" }); } catch (e) {}
    S.set(null); mostrar("entrar"); }); });
  estado();
})();
