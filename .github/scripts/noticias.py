"""Lê as últimas notícias da Receita Federal (RSS oficial) e grava noticias.json.
Só título, data e link: o texto fica no site da Receita. Roda pelo GitHub Actions."""
import json, re, sys, urllib.request
from html import unescape

FONTE = "https://www.gov.br/receitafederal/pt-br/assuntos/noticias/ultimas-noticias/RSS"
PREFIXO = "https://www.gov.br/receitafederal/pt-br/assuntos/noticias/20"
# Fora: notícias de aduana e polícia, que não interessam ao contribuinte comum.
FORA = re.compile(r"apreen|alf[âa]ndega|opera[çc][ãa]o|contrabando|falsific|aduan|\bOMA\b|axolote|drogas|coca[íi]na|descaminho|leil[ãa]o", re.I)
MAXIMO = 8

req = urllib.request.Request(FONTE, headers={"User-Agent": "Mozilla/5.0 (DuvidaContabil noticias)"})
xml = urllib.request.urlopen(req, timeout=60).read().decode("utf-8", "replace")
itens = []
for bloco in re.findall(r"<item .*?</item>", xml, re.S):
    def campo(n):
        m = re.search(rf"<{n}>(.*?)</{n}>", bloco, re.S)
        return unescape(m.group(1).strip()) if m else ""
    titulo, link, data = re.sub(r"\s+", " ", campo("title")), campo("link"), campo("dc:date")
    if not (titulo and link.startswith(PREFIXO) and re.match(r"\d{4}-\d{2}-\d{2}", data)):
        continue
    if FORA.search(titulo):
        continue
    if any(i["link"] == link for i in itens):
        continue
    itens.append({"titulo": titulo, "link": link, "data": data[:10]})
itens.sort(key=lambda i: i["data"], reverse=True)
itens = itens[:MAXIMO]
if not itens:
    sys.exit("nenhuma notícia encontrada: arquivo mantido")
destino = sys.argv[1] if len(sys.argv) > 1 else "noticias.json"
novo = json.dumps({"fonte": "Receita Federal", "noticias": itens}, ensure_ascii=False, indent=1) + "\n"
try:
    velho = open(destino, encoding="utf-8").read()
except FileNotFoundError:
    velho = ""
if novo != velho:
    open(destino, "w", encoding="utf-8").write(novo)
    print("atualizado:", len(itens), "notícias")
else:
    print("sem mudança")
