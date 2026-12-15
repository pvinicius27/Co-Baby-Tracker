"""Modelos de fralda e comparação entre eles (lógica pura, sem Home Assistant).

Cada troca registra a fralda que saiu (a que estava no bebê) e guarda uma
cópia da marca e do tamanho, então arquivar ou
apagar um modelo do cadastro não muda o histórico. "Durou" é o tempo desde a
troca anterior; intervalos muito longos (registro esquecido) ficam de fora.
"""

from __future__ import annotations

import re
import uuid
from typing import Any

from .logic import InvalidValue

TAMANHOS = ["RN", "RN+", "P", "M", "G", "XG", "XXG"]
MAX_MODELOS = 20
INTERVALO_MAX = 8 * 3600_000
DIA = 86_400_000
SEMANA = 7 * DIA

#: Estoque: "pacote" = chegou em casa (pacote fechado, soma fraldas); "aberto" = começou a usar um
#: pacote naquele dia (tira um dos fechados; sem fechado registrado, o pacote entra e abre junto);
#: "contagem" diz quantas há de verdade (acerta a diferença).
ESTOQUE_TIPOS = ("pacote", "aberto", "contagem")
#: Pacotes usados na média de duração (os mais recentes).
PACOTES_MEDIA = 5
MAX_QTD = 2000
MAX_ENTRADAS = 2000
#: Aviso de fralda acabando: quando o estoque do modelo em uso dá para menos que isso.
DIAS_AVISO = 2
#: Modelo pedido na troca para "não gastou fralda" (xixi no banho, na hora da troca...).
SEM_FRALDA = "none"


def nome_modelo(m: dict[str, Any] | None) -> str:
    if not m:
        return ""
    return f"{m.get('brand') or ''} {m.get('size') or ''}".strip()


def normalizar_modelos(lista: Any) -> list[dict[str, Any]]:
    """Valida o cadastro vindo do card."""
    if not isinstance(lista, list):
        raise InvalidValue("Lista de fraldas inválida.")
    if len(lista) > MAX_MODELOS:
        raise InvalidValue(f"No máximo {MAX_MODELOS} modelos.")
    out, vistos = [], set()
    for m in lista:
        if not isinstance(m, dict):
            raise InvalidValue("Modelo de fralda inválido.")
        marca = re.sub(r"\s+", " ", str(m.get("brand") or "")).strip()[:30]
        tam = str(m.get("size") or "").strip().upper()
        if not marca:
            raise InvalidValue("Informe a marca da fralda.")
        if tam not in TAMANHOS:
            raise InvalidValue("Tamanho inválido (use RN, RN+, P, M, G, XG ou XXG).")
        mid = str(m.get("id") or uuid.uuid4().hex[:8])
        if not re.fullmatch(r"[a-z0-9]{1,32}", mid) or mid in vistos:
            mid = uuid.uuid4().hex[:8]
        vistos.add(mid)
        out.append({"id": mid, "brand": marca, "size": tam, "active": bool(m.get("active", True))})
    return out


def escolher_modelo(
    modelos: list[dict[str, Any]], pedido: str | None, ultimo_id: str | None
) -> dict[str, Any] | None:
    """O modelo da troca: o pedido; senão o último usado (se ativo); senão o primeiro ativo.
    "none" (SEM_FRALDA) = troca que não gastou fralda: nenhum modelo."""
    por_id = {m["id"]: m for m in modelos}
    if pedido == SEM_FRALDA:
        return None
    if pedido:
        if pedido not in por_id:
            raise InvalidValue("Modelo de fralda não encontrado.")
        return por_id[pedido]
    if ultimo_id in por_id and por_id[ultimo_id].get("active"):
        return por_id[ultimo_id]
    return next((m for m in modelos if m.get("active")), None)


def ultimo_modelo_id(events: list[dict[str, Any]]) -> str | None:
    trocas = sorted((e for e in events if e.get("type") == "diaper" and e.get("diaper_id")), key=lambda e: e["ts"])
    return trocas[-1]["diaper_id"] if trocas else None


def comparar(events: list[dict[str, Any]], modelos: list[dict[str, Any]], agora: int) -> dict[str, Any]:
    """Números por modelo e a dica de tamanho."""
    # "Sem fralda" não entra: não gastou fralda e não encerra a que estava no bebê.
    trocas = sorted((e for e in events if e.get("type") == "diaper" and not e.get("no_diaper")), key=lambda e: e["ts"])
    por: dict[str, dict[str, Any]] = {}
    for ant, cur in zip([None, *trocas], trocas):
        chave = cur.get("diaper_id") or (f"{cur.get('brand')}|{cur.get('size')}" if cur.get("brand") else None)
        if not chave:
            continue
        r = por.setdefault(chave, {
            "id": cur.get("diaper_id"), "brand": cur.get("brand"), "size": cur.get("size"),
            "trocas": 0, "vazou": 0, "duracoes": [], "trocas_7d": 0, "vazou_7d": 0, "ultima": 0,
        })
        r["trocas"] += 1
        r["ultima"] = cur["ts"]
        vaz = bool(cur.get("leaked"))
        r["vazou"] += vaz
        if agora - cur["ts"] <= SEMANA:
            r["trocas_7d"] += 1
            r["vazou_7d"] += vaz
        # A troca registra a fralda que saiu (a que vazou ou não). Ela foi
        # posta na troca anterior: o intervalo é quanto ela durou.
        if ant is not None:
            gap = cur["ts"] - ant["ts"]
            if 0 < gap <= INTERVALO_MAX:
                r["duracoes"].append(gap)
    ativos = {m["id"]: m for m in modelos}
    lista = []
    for r in por.values():
        m = ativos.get(r["id"]) if r["id"] else None
        if m:  # nome atual do cadastro, se ainda existe
            r["brand"], r["size"] = m["brand"], m["size"]
        d = r.pop("duracoes")
        r["media_ms"] = int(sum(d) / len(d)) if d else None
        r["pct_vazou"] = round(100 * r["vazou"] / r["trocas"]) if r["trocas"] else 0
        r["ativo"] = bool(m and m.get("active"))
        lista.append(r)
    lista.sort(key=lambda r: (not r["ativo"], -r["ultima"]))

    dica = None
    for r in lista:
        if r["ativo"] and r["trocas_7d"] >= 6 and r["vazou_7d"] >= 3 and r["vazou_7d"] / r["trocas_7d"] >= 0.25:
            i = TAMANHOS.index(r["size"]) if r["size"] in TAMANHOS else -1
            prox = TAMANHOS[i + 1] if 0 <= i < len(TAMANHOS) - 1 else None
            dica = {
                "modelo": nome_modelo(r),
                "texto": f"{nome_modelo(r)} vazou {r['vazou_7d']} vezes em {r['trocas_7d']} trocas nesta semana."
                + (f" Se também está marcando a perna ou a cintura, pode ser hora do {prox}." if prox else ""),
            }
            break
    return {"modelos": lista, "dica": dica}


def ajustar_trocas(
    events: list[dict[str, Any]], antigos: list[dict[str, Any]], novos: list[dict[str, Any]]
) -> int:
    """Leva ao histórico o que mudou no cadastro. Devolve quantas trocas mudaram.

    - Nome corrigido: as trocas daquela fralda passam a ter a marca e o tamanho novos.
    - Fralda excluída: as trocas ficam (xixi, cocô, vazou), mas sem a marca.
    """
    novos_por_id = {m["id"]: m for m in novos}
    excluidos = {m["id"] for m in antigos} - set(novos_por_id)
    mudou = 0
    for e in events:
        did = e.get("diaper_id")
        if e.get("type") != "diaper" or not did:
            continue
        if did in excluidos:
            for k in ("diaper_id", "brand", "size"):
                e.pop(k, None)
            mudou += 1
        elif did in novos_por_id:
            m = novos_por_id[did]
            if e.get("brand") != m["brand"] or e.get("size") != m["size"]:
                e["brand"], e["size"] = m["brand"], m["size"]
                mudou += 1
    return mudou


# ------------------------------------------------------------------ estoque
def _qtd(valor: Any, minimo: int) -> int:
    try:
        q = float(str(valor).replace(",", "."))
    except (TypeError, ValueError):
        raise InvalidValue("Quantidade inválida.") from None
    if q != int(q) or not minimo <= q <= MAX_QTD:
        raise InvalidValue(f"Quantidade de {minimo} a {MAX_QTD}, sem vírgula.")
    return int(q)


def nova_entrada(
    modelos: list[dict[str, Any]], diaper_id: Any, tipo: Any, qtd: Any, ts: int, quando: Any = None,
    soma: Any = None,
) -> dict[str, Any]:
    """Pacote que chegou, pacote aberto ou contagem do que há, de um modelo do cadastro.
    quando: hora escolhida (ms) para o pacote aberto (o dia em que começou a usar); até 60 dias atrás."""
    if not any(m["id"] == diaper_id for m in modelos):
        raise InvalidValue("Modelo de fralda não encontrado.")
    if tipo not in ESTOQUE_TIPOS:
        raise InvalidValue("Tipo de entrada inválido.")
    if quando not in (None, ""):
        try:
            q = int(quando)
        except (TypeError, ValueError):
            raise InvalidValue("Data inválida.") from None
        if q > ts + 60_000 or q < ts - 60 * DIA:
            raise InvalidValue("A data precisa ser de hoje ou dos últimos 60 dias.")
        ts = q
    x = {"id": uuid.uuid4().hex, "ts": int(ts), "diaper_id": diaper_id, "tipo": tipo,
         "qtd": _qtd(qtd, 0 if tipo == "contagem" else 1)}
    if tipo == "aberto" and soma is not None:
        x["soma"] = bool(soma)  # sem pacote fechado registrado: True = chegou agora; False = já estava no estoque
    return x


def normalizar_estoque(lista: Any) -> list[dict[str, Any]]:
    """Entradas guardadas ou importadas: só as válidas."""
    out, vistos = [], set()
    for x in lista if isinstance(lista, list) else []:
        try:
            if not isinstance(x, dict) or x.get("tipo") not in ESTOQUE_TIPOS:
                continue
            did, xid = str(x.get("diaper_id") or ""), str(x.get("id") or "")
            if not re.fullmatch(r"[a-z0-9]{1,32}", did):
                continue
            if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", xid) or xid in vistos:
                xid = uuid.uuid4().hex
            vistos.add(xid)
            y = {"id": xid, "ts": int(x["ts"]), "diaper_id": did, "tipo": x["tipo"],
                 "qtd": _qtd(x.get("qtd"), 0 if x["tipo"] == "contagem" else 1)}
            if x["tipo"] == "aberto" and isinstance(x.get("soma"), bool):
                y["soma"] = x["soma"]
            if x.get("compra") and re.fullmatch(r"[A-Za-z0-9_-]{1,64}", str(x["compra"])):
                y["compra"] = str(x["compra"])  # o pacote é desta compra (CoFinance): não aparece de novo como "manual"
            out.append(y)
        except (InvalidValue, KeyError, TypeError, ValueError):
            continue
    out.sort(key=lambda x: x["ts"])
    return out[-MAX_ENTRADAS:]


def consumo_por_dia(events: list[dict[str, Any]], agora: int) -> float | None:
    """Fraldas gastas por dia (trocas com modelo), pela última semana ou desde a 1ª troca."""
    gastas = [e["ts"] for e in events if e.get("type") == "diaper" and e.get("diaper_id") and e["ts"] <= agora]
    if not gastas:
        return None
    dias = min(7.0, max(1.0, (agora - min(gastas)) / DIA))
    n = sum(1 for ts in gastas if agora - ts <= dias * DIA)
    return n / dias if n else None


def estoque(
    entradas: list[dict[str, Any]], events: list[dict[str, Any]], modelos: list[dict[str, Any]],
    ultimo_id: str | None, agora: int,
) -> dict[str, Any]:
    """Quantas fraldas há de cada modelo controlado e para quantos dias dá o que está em uso.

    O controle de um modelo começa na 1ª entrada (pacote ou contagem); cada troca com ele
    depois disso gasta 1. Contagem acerta o número e guarda a diferença (perdida, esquecida).
    """
    por_dia = consumo_por_dia(events, agora)
    gastas: dict[str, list[int]] = {}
    for e in events:
        if e.get("type") == "diaper" and e.get("diaper_id"):
            gastas.setdefault(e["diaper_id"], []).append(e["ts"])
    out = []
    for m in modelos:
        ents = sorted((x for x in entradas if x["diaper_id"] == m["id"]), key=lambda x: x["ts"])
        if not ents:
            continue
        linha = [(x["ts"], 0, x) for x in ents] + [(ts, 1, None) for ts in gastas.get(m["id"], []) if ts >= ents[0]["ts"]]
        linha.sort(key=lambda z: (z[0], z[1]))
        cur = usadas = pacotes = entrou = ajuste = 0
        ult_pacote = None
        fechados: list[int] = []  # pacotes que chegaram e ainda não foram abertos (qtd de cada)
        abertos: list[dict[str, Any]] = []
        for _ts, k, x in linha:
            if k:
                cur -= 1
                usadas += 1
                while fechados and sum(fechados) > max(cur, 0):  # gastou mais que o aberto: abriu um fechado sem registrar
                    fechados.pop(0)
            elif x["tipo"] == "pacote":
                cur += x["qtd"]
                pacotes += 1
                entrou += x["qtd"]
                ult_pacote = x["qtd"]
                fechados.append(x["qtd"])
            elif x["tipo"] == "aberto":
                if fechados:
                    fechados.pop(0)  # o mais antigo que chegou
                elif x.get("soma", True):  # abriu um pacote que não tinha sido registrado: entra e abre junto
                    cur += x["qtd"]
                    pacotes += 1
                    entrou += x["qtd"]
                # soma False: o pacote já estava contado no estoque (só marca o dia em que começou)
                ult_pacote = x["qtd"]
                abertos.append(x)
            else:
                ajuste += cur - x["qtd"]  # positivo: sumiram fraldas sem troca registrada
                cur = x["qtd"]
                while fechados and sum(fechados) > max(cur, 0):  # a contagem achou menos que os fechados
                    fechados.pop()
        # pacotes abertos: cada um vai do dia em que abriu até o próximo ser aberto
        hist = []
        for i, a in enumerate(abertos):
            fim = abertos[i + 1]["ts"] if i + 1 < len(abertos) else None
            trocas = sum(1 for ts in gastas.get(m["id"], []) if a["ts"] <= ts < (fim or agora + 1))
            hist.append({"id": a["id"], "ts": a["ts"], "fim": fim, "qtd": a["qtd"], "trocas": trocas,
                         "dias": round((fim - a["ts"]) / DIA, 1) if fim else None})
        feitos = [h for h in hist if h["fim"] and h["dias"] and h["dias"] >= 0.5][-PACOTES_MEDIA:]
        media_dias = round(sum(h["dias"] for h in feitos) / len(feitos), 1) if feitos else None
        por_dia_pac = sum(h["qtd"] for h in feitos) / sum(h["dias"] for h in feitos) if feitos else None
        ritmo = por_dia_pac or por_dia  # pelos pacotes abertos (não depende de registrar cada troca)
        atual = hist[-1] if hist else None
        if atual:
            atual["previsto_fim"] = int(atual["ts"] + atual["qtd"] / ritmo * DIA) if ritmo else None
        ult_aberto = max((x["ts"] for x in entradas if x["tipo"] == "aberto"), default=None)
        em_uso = m["id"] == ultimo_id or (atual is not None and atual["ts"] == ult_aberto)
        dias = round(max(cur, 0) / ritmo, 1) if em_uso and ritmo else None
        out.append({
            "id": m["id"], "brand": m["brand"], "size": m["size"], "ativo": bool(m.get("active")),
            "estoque": cur, "usadas": usadas, "pacotes": pacotes, "entrou": entrou, "ajuste": ajuste,
            "ultimo_pacote": ult_pacote, "em_uso": em_uso, "dias": dias,
            "baixo": dias is not None and dias < DIAS_AVISO,
            "desde": ents[0]["ts"], "ultima_entrada": ents[-1]["id"],
            "fechados": len(fechados), "fechadas": sum(fechados), "pacote_atual": atual,
            "pacotes_abertos": hist[::-1][:12], "media_dias": media_dias,
            "por_dia_pacote": round(por_dia_pac, 1) if por_dia_pac else None,
        })
    return {"modelos": out, "por_dia": round(por_dia, 1) if por_dia else None, "dias_aviso": DIAS_AVISO}
