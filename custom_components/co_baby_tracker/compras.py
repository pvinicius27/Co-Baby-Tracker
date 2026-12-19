"""Compras de fralda (lógica pura, sem Home Assistant).

Duas origens no mesmo histórico:
- "manual": o "+ Pacote" da tela (fica no estoque; aqui só aparece no histórico);
- "cofinance": a compra que o CoFinance registrou (nota fiscal ou pedido). Chega como "pendente"
  (aviso no celular + cartão na aba Fraldas) e só entra no estoque quando a pessoa aceita.
  As compras de antes (trazidas de uma vez) entram como "historico": aparecem no histórico, mas
  não mexem no estoque, que já foi contado.

O Co-Baby só lê o CoFinance (o serviço co_finance.pedido, ação "fraldas"); se ele não estiver
instalado, tudo continua como antes. A mesma compra (ref) nunca entra duas vezes. Quando a nota fiscal chega
depois do pedido da loja, o CoFinance encaixa uma na outra e a compra muda de ref: o número do pedido ("pedido")
mostra que é a mesma, e ela não entra de novo.
"""

from __future__ import annotations

import re
import unicodedata
import uuid
from typing import Any

ESTADOS = ("pendente", "teste", "aceita", "ignorada", "historico")
MAX_COMPRAS = 500
DIA = 86_400_000


def _norm(s: Any) -> str:
    s = unicodedata.normalize("NFD", str(s or "")).encode("ascii", "ignore").decode()
    return re.sub(r"\s+", " ", s.upper()).strip()


def casar_modelo(descricao: Any, modelos: list[dict[str, Any]]) -> dict[str, Any] | None:
    """O modelo do cadastro que o nome do item descreve: a marca e o tamanho (RN+ antes de RN).
    Sem casar, não é desta casa (o card nem mostra)."""
    d = _norm(descricao)
    d_tam = re.sub(r"RECEM[ -]?NASCID[OA]S?", "RN", d)
    melhor = None
    for m in modelos:
        marca = _norm(m.get("brand"))
        if not marca or marca not in d:
            continue
        tam = str(m.get("size") or "").upper()
        if tam == "RN+":
            ok = re.search(r"\bRN ?\+", d_tam) is not None
        elif tam == "RN":
            ok = re.search(r"\bRN\b(?! ?\+)", d_tam) is not None
        else:
            ok = re.search(rf"\b(TAM(ANHO)?\.? ?)?{re.escape(tam)}\b", d_tam) is not None
        if ok and (melhor is None or len(tam) > len(str(melhor.get("size") or ""))):
            melhor = m
    return melhor


def unidades(descricao: Any) -> int | None:
    """Quantas fraldas vêm num pacote, pelo nome ("34UN", "36 Unidades", "c/ 30")."""
    d = _norm(descricao)
    m = re.search(r"\b(\d{2,3}) ?(UN|UND|UNID|UNIDADES|U|FRALDAS)\b", d) or re.search(r"\bC/ ?(\d{2,3})\b", d)
    return int(m.group(1)) if m else None


def normalizar_lista(lista: Any) -> list[dict[str, Any]]:
    out, refs = [], set()
    for x in lista if isinstance(lista, list) else []:
        if not isinstance(x, dict) or x.get("estado") not in ESTADOS:
            continue
        ref = str(x.get("ref") or "")
        if ref and ref in refs:
            continue
        refs.add(ref)
        y = {k: x.get(k) for k in ("id", "ref", "compra", "data", "loja", "descricao", "diaper_id", "estado", "criado",
                                    "resolvido", "teste", "pedido")}
        try:
            y["pacotes"] = max(1, min(50, int(x.get("pacotes") or 1)))
            y["unidades"] = int(x["unidades"]) if x.get("unidades") else None
            y["valor"] = round(float(x["valor"]), 2) if x.get("valor") is not None else None
        except (TypeError, ValueError):
            continue
        y["id"] = str(y["id"] or uuid.uuid4().hex)
        y["talvez"] = [str(t) for t in x.get("talvez") or []][:20]
        y["ligadas"] = [str(t) for t in x.get("ligadas") or []][:50]
        out.append(y)
    return out[-MAX_COMPRAS:]


def de_cofinance(item: dict[str, Any], modelos: list[dict[str, Any]], estado: str, agora: int) -> dict[str, Any] | None:
    """Um item de fralda que o CoFinance mandou -> compra do Co-Baby (ou None se não é de um modelo cadastrado)."""
    m = casar_modelo(item.get("descricao"), modelos)
    if not m:
        return None
    try:
        pac = max(1, min(50, int(round(float(item.get("pacotes") or 1)))))
    except (TypeError, ValueError):
        pac = 1
    return {
        "id": uuid.uuid4().hex, "ref": str(item.get("ref") or ""), "compra": str(item.get("compra") or ""),
        "data": str(item.get("data") or "")[:10], "loja": str(item.get("loja") or "")[:40],
        "descricao": str(item.get("descricao") or "")[:120], "diaper_id": m["id"], "estado": estado,
        "pedido": str(item.get("pedido") or "")[:40] or None,
        "pacotes": pac, "unidades": unidades(item.get("descricao")) or item.get("unidades"),
        "valor": round(float(item["valor"]), 2) if item.get("valor") is not None else None,
        "criado": agora, "resolvido": None, "talvez": [], "ligadas": [],
    }


def numero_pedido(c: dict[str, Any]) -> str:
    """O número do pedido da loja: o que o CoFinance mandou, ou (compras de antes) o que está no nome da compra."""
    if c.get("pedido"):
        return str(c["pedido"])
    compra = str(c.get("compra") or "")
    return compra[len("pedido-"):] if compra.startswith("pedido-") else ""


def mesma_do_pedido(nova: dict[str, Any], compras: list[dict[str, Any]], refs_vivas: set[str]) -> dict[str, Any] | None:
    """A compra já guardada que é esta mesma, só com outra ref: o mesmo pedido da loja e a mesma fralda, e a ref
    antiga não existe mais no CoFinance (a nota foi encaixada no pedido)."""
    num = numero_pedido(nova)
    if not num:
        return None
    return next((c for c in compras if c["diaper_id"] == nova["diaper_id"] and c["estado"] != "teste"
                 and c["ref"] not in refs_vivas and numero_pedido(c) == num), None)


def talvez_mesma(compra: dict[str, Any], estoque: list[dict[str, Any]], ts_data: int) -> list[str]:
    """Pacotes lançados à mão que podem ser esta compra: mesmo modelo, de 1 dia antes a 5 dias depois,
    a mesma quantidade de pacotes e ainda sem compra ligada."""
    cand = [x for x in estoque if x.get("tipo") == "pacote" and x.get("diaper_id") == compra["diaper_id"] and not x.get("compra")
            and ts_data - DIA <= x["ts"] <= ts_data + 5 * DIA]
    # pacotes do mesmo minuto contam como um lançamento ("+ Pacote" 3 vezes seguidas)
    grupos: dict[int, list[dict[str, Any]]] = {}
    for x in cand:
        grupos.setdefault(x["ts"] // 600_000, []).append(x)
    for g in grupos.values():
        if len(g) == compra["pacotes"]:
            return [x["id"] for x in g]
    return []


def resumo(compras: list[dict[str, Any]], estoque: list[dict[str, Any]], modelos: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Histórico de compras por modelo: as do CoFinance (aceitas e de antes) e os pacotes lançados à mão
    que não são de nenhuma delas. Para a tela de Ajustes."""
    out = []
    for m in modelos:
        linhas = []
        contagens = [x["ts"] for x in estoque if x.get("tipo") == "contagem" and x.get("diaper_id") == m["id"]]
        ligados = {i for c in compras for i in c.get("ligadas") or []}
        for c in compras:
            if c["diaper_id"] == m["id"] and c["estado"] in ("aceita", "historico"):
                meus = [x["ts"] for x in estoque if x.get("compra") == c["id"]]
                repetida = any(o is not c and o["diaper_id"] == c["diaper_id"] and o["estado"] in ("aceita", "historico")
                               and o["data"] == c["data"] and o["pacotes"] == c["pacotes"] for o in compras)
                linhas.append({"origem": "cofinance", "id": c["id"], "data": c["data"], "loja": c["loja"], "pacotes": c["pacotes"],
                               "unidades": c["unidades"], "valor": c["valor"], "talvez": c.get("talvez") or [],
                               # outra linha igual (mesma fralda, dia e pacotes): pode ser a mesma compra contada duas vezes
                               "repetida": repetida,
                               # tirar não muda o estoque: não pôs nada nele, ou houve uma contagem depois
                               "apagavel": not meus or any(ts > max(meus) for ts in contagens)})
        manuais: dict[int, list[dict[str, Any]]] = {}
        for x in estoque:
            if x.get("tipo") == "pacote" and x.get("diaper_id") == m["id"] and not x.get("compra") and x["id"] not in ligados:
                manuais.setdefault(x["ts"] // 600_000, []).append(x)
        livres = [{"id": c["id"], "data": c["data"]} for c in compras
                  if c["diaper_id"] == m["id"] and c["estado"] in ("aceita", "historico") and not c.get("ligadas")]
        for g in manuais.values():
            fim = max(x["ts"] for x in g)
            linhas.append({"origem": "manual", "id": g[0]["id"], "ts": g[0]["ts"], "pacotes": len(g), "unidades": g[0]["qtd"], "valor": None,
                           "ids": [x["id"] for x in g],
                           # apagar não muda o estoque quando houve uma contagem depois (ela acerta o número)
                           "apagavel": any(ts > fim for ts in contagens),
                           "compras": livres[:3]})
        if not linhas:
            continue
        fr = sum(l["pacotes"] * (l["unidades"] or 0) for l in linhas)
        com_valor = [l for l in linhas if l["valor"] is not None and l["unidades"]]
        gasto = round(sum(l["valor"] for l in com_valor), 2)
        fr_valor = sum(l["pacotes"] * l["unidades"] for l in com_valor)
        out.append({"id": m["id"], "brand": m.get("brand"), "size": m.get("size"), "linhas": linhas,
                    "pacotes": sum(l["pacotes"] for l in linhas), "fraldas": fr, "gasto": gasto,
                    "por_fralda": round(gasto / fr_valor, 2) if fr_valor else None})
    return out
