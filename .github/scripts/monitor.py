"""Monitor semanal do site Dúvida Contábil.

Confere: páginas no ar, botões de compra ligados, páginas de pagamento do Hotmart
(nome e preço), idade da última notícia da Receita, certificado https e vencimento
do domínio. Também testa os links úteis (falha deles vira só aviso).
Sai com código 1 se houver falha ou aviso; o relatório vai para relatorio.md.
"""
import json
import re
import socket
import ssl
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone, date

SITE = "https://duvidacontabil.com.br/"
UA = {"User-Agent": "Mozilla/5.0 (DuvidaContabil monitor)", "Accept-Language": "pt-BR,pt;q=0.9"}
PAGINAS = ["", "manuais.html", "publicacoes.html", "duvidas.html", "links.html", "sobre.html",
           "contato.html", "area-do-cliente.html", "privacidade.html", "sitemap.xml", "robots.txt",
           "noticias.json", "google15d209a02f15431a.html"]
CHECKOUT = {
    "https://pay.hotmart.com/O109060157O": "Manual Técnico do CNPJ da Pessoa Física",
    "https://pay.hotmart.com/W109064386A": "Manual Técnico do Imposto de Renda da Pessoa Física 2027",
    "https://pay.hotmart.com/J109082554O": "Manual Prático do Dentista Autônomo 2027",
    "https://pay.hotmart.com/O109083658Y": "Manual Prático do Médico Autônomo 2027",
    "https://pay.hotmart.com/Y109087036S": "Manual Prático do Advogado Autônomo 2027",
    "https://pay.hotmart.com/T109094816J": "Manual Prático do Contador Autônomo 2027",
}
PRECO = "9,90"
NOTICIA_MAX_DIAS = 10
CERT_MIN_DIAS = 20
DOMINIO_MIN_DIAS = 60

falhas, avisos, ok = [], [], []


def baixar(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read().decode("utf-8", "replace")


def checar_paginas():
    textos = {}
    for p in PAGINAS:
        try:
            st, txt = baixar(SITE + p)
            textos[p] = txt
            (ok if st == 200 else falhas).append(f"Página /{p}: HTTP {st}")
        except Exception as e:
            falhas.append(f"Página /{p}: {e}")
    return textos


def checar_compra(textos):
    cfg = ""
    try:
        _, cfg = baixar(SITE + "js/config.js")
    except Exception as e:
        falhas.append(f"config.js: {e}")
    for url, nome in CHECKOUT.items():
        if url not in cfg:
            falhas.append(f"Link de compra fora do site: {url}")
        try:
            st, txt = baixar(url)
            if st != 200:
                falhas.append(f"Hotmart {url}: HTTP {st}")
            elif nome not in txt:
                tit = re.search(r"<title>(.*?)</title>", txt, re.S)
                falhas.append(f"Hotmart {url}: página sem o nome do manual "
                              f"(título: {tit.group(1).strip()[:80] if tit else '-'})")
            else:
                # O servidor do GitHub fica fora do Brasil e o Hotmart pode mostrar o preço
                # convertido. Só é falha se a página mostrar reais com outro valor.
                m = re.search(r'data-testid="product-price"[^>]*>([^<]+)<', txt)
                preco = m.group(1).strip() if m else ""
                if not preco:
                    falhas.append(f"Hotmart {url}: preço não encontrado na página")
                elif "R$" in preco and PRECO not in preco:
                    falhas.append(f"Hotmart {url}: preço mudou para {preco} (esperado R$ {PRECO})")
                elif "R$" in preco:
                    ok.append(f"Hotmart: {nome}, {preco}")
                else:
                    ok.append(f"Hotmart: {nome}, à venda (preço mostrado ao servidor no exterior: {preco})")
        except Exception as e:
            falhas.append(f"Hotmart {url}: {e}")


def checar_noticias(textos):
    try:
        dados = json.loads(textos.get("noticias.json", "{}"))
        datas = [n["data"] for n in dados.get("noticias", [])]
        ultima = max(datas)
        dias = (date.today() - date.fromisoformat(ultima)).days
        msg = f"Última notícia da Receita: {ultima} ({dias} dias)"
        (ok if dias <= NOTICIA_MAX_DIAS else avisos).append(msg)
    except Exception as e:
        falhas.append(f"noticias.json ilegível: {e}")


def checar_certificado():
    try:
        ctx = ssl.create_default_context()
        with socket.create_connection(("duvidacontabil.com.br", 443), timeout=20) as s:
            with ctx.wrap_socket(s, server_hostname="duvidacontabil.com.br") as t:
                fim = t.getpeercert()["notAfter"]
        vence = datetime.strptime(fim, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
        dias = (vence - datetime.now(timezone.utc)).days
        msg = f"Certificado https vence em {vence:%d/%m/%Y} ({dias} dias)"
        (ok if dias >= CERT_MIN_DIAS else falhas).append(msg)
    except Exception as e:
        falhas.append(f"Certificado: {e}")


def checar_dominio():
    try:
        _, txt = baixar("https://rdap.registro.br/domain/duvidacontabil.com.br")
        ev = {e["eventAction"]: e["eventDate"] for e in json.loads(txt).get("events", [])}
        vence = datetime.fromisoformat(ev["expiration"].replace("Z", "+00:00"))
        dias = (vence - datetime.now(timezone.utc)).days
        msg = f"Domínio vence em {vence:%d/%m/%Y} ({dias} dias)"
        (ok if dias >= DOMINIO_MIN_DIAS else avisos).append(msg)
    except Exception as e:
        avisos.append(f"Vencimento do domínio não conferido: {e}")


def checar_links_uteis(textos):
    links = sorted(set(re.findall(r'href="(https?://[^"]+)"', textos.get("links.html", ""))))
    links = [l for l in links if "duvidacontabil" not in l and "hotmart" not in l]
    # Só vira aviso o que indica link morto: página inexistente (404/410) ou endereço
    # que não existe mais (DNS). Bloqueio a robô (403), certificado do governo que o
    # Python não reconhece e instabilidade momentânea não abrem aviso.
    mortos, instaveis = [], []
    for l in links:
        try:
            st, _ = baixar(l, timeout=25)
        except urllib.error.HTTPError as e:
            st = e.code
        except urllib.error.URLError as e:
            r = e.reason
            if isinstance(r, ssl.SSLCertVerificationError):
                st = 200
            elif isinstance(r, socket.gaierror):
                mortos.append(f"{l} (endereço não existe)")
                continue
            else:
                instaveis.append(l)
                continue
        except Exception:
            instaveis.append(l)
            continue
        if st in (404, 410):
            mortos.append(f"{l} (HTTP {st})")
    if mortos:
        avisos.append(f"Links úteis quebrados ({len(mortos)} de {len(links)}): " + "; ".join(mortos))
    msg = f"Links úteis: {len(links) - len(mortos) - len(instaveis)} de {len(links)} respondendo"
    if instaveis:
        msg += "; sem resposta momentânea (não abre aviso): " + ", ".join(instaveis)
    ok.append(msg)


textos = checar_paginas()
checar_compra(textos)
checar_noticias(textos)
checar_certificado()
checar_dominio()
checar_links_uteis(textos)

linhas = [f"Conferência de {datetime.now(timezone.utc):%d/%m/%Y %H:%M} UTC", ""]
for titulo, itens in (("Falhas", falhas), ("Avisos", avisos), ("Em ordem", ok)):
    if itens:
        linhas += [f"## {titulo}", ""] + [f"- {i}" for i in itens] + [""]
rel = "\n".join(linhas)
open("relatorio.md", "w").write(rel)
print(rel)
sys.exit(1 if (falhas or avisos) else 0)
