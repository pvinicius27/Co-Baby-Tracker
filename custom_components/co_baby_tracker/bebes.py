"""Vários bebês: regras puras (sem Home Assistant), testáveis sozinhas.

Com um bebê só, tudo fica como sempre foi: arquivo `co_baby_tracker`, entidades `sensor.baby_*`, atalhos sem
escolher bebê. Cada bebê novo ganha arquivo e entidades próprios. Nada aqui escolhe "o primeiro" por conta
própria: com dois ou mais, quem chama tem de dizer qual.
"""

from __future__ import annotations

from contextvars import ContextVar
import re
import unicodedata
from typing import Any

from .logic import InvalidValue

#: Quem fez o registro (usuário do HA), quando o HA informa de forma confiável. Cada comando roda na sua própria
#: tarefa, então o valor de um não vaza para o outro.
QUEM: ContextVar[str | None] = ContextVar("co_baby_quem", default=None)


def slug(nome: Any) -> str:
    """Nome do bebê em letras simples para nomes de entidade: "João Pedro" -> "joao_pedro"."""
    t = unicodedata.normalize("NFKD", str(nome or "")).encode("ascii", "ignore").decode().lower()
    t = re.sub(r"[^a-z0-9]+", "_", t).strip("_")[:20].strip("_")
    return t or "bebe"


def _comparavel(t: Any) -> str:
    return slug(t)


def prefixo_novo(base: str, nome: Any, usados: set[str]) -> str:
    """Prefixo das entidades de um bebê novo (`baby_theo`); nunca repete um que já existe nem o do primeiro."""
    p = f"{base}_{slug(nome)}"
    cand, n = p, 2
    while cand in usados or cand == base:
        cand, n = f"{p}_{n}", n + 1
    return cand


def chave_arquivo(dominio: str, primeiro: bool, bebe_id: str) -> str:
    """O primeiro bebê usa o arquivo de sempre (instalações antigas e novas com um bebê só); os outros, o seu."""
    return dominio if primeiro else f"{dominio}.{bebe_id}"


def dados_migrados(data: dict[str, Any], chave_padrao: str, prefixo_padrao: str) -> dict[str, Any]:
    """Instalação de antes de vários bebês: ganha o arquivo e o prefixo de sempre. Nada muda de lugar; o que já
    estiver preenchido fica como está."""
    novo = dict(data)
    novo.setdefault("entity_prefix", prefixo_padrao)
    novo.setdefault("storage_key", chave_padrao)
    novo.setdefault("created", 0)
    return novo


def escolher(bebes: list[dict[str, Any]], pedido: Any) -> str:
    """Id do bebê pedido (id, nome ou prefixo). Sem pedido, só vale com um bebê; com mais, é erro (nunca todos,
    nunca o primeiro por conta própria)."""
    if not bebes:
        raise InvalidValue("Nenhum bebê configurado.")
    nomes = ", ".join(b["nome"] for b in bebes)
    if pedido in (None, ""):
        if len(bebes) == 1:
            return bebes[0]["id"]
        raise InvalidValue(f"Escolha o bebê ({nomes}).")
    alvo = str(pedido).strip()
    for b in bebes:
        if alvo == b["id"]:
            return b["id"]
    c = _comparavel(alvo)
    achados = [b for b in bebes if c in (_comparavel(b["nome"]), _comparavel(b.get("prefixo")))]
    if len(achados) == 1:
        return achados[0]["id"]
    if len(achados) > 1:
        raise InvalidValue(f"Há mais de um bebê chamado {alvo}: use o nome do aparelho ({nomes}).")
    raise InvalidValue(f"Bebê não encontrado: {alvo}. Bebês: {nomes}.")


def tag_aviso(base: str, prefixo: str, grupo: str) -> str:
    """Etiqueta do aviso no celular: o mesmo assunto troca o anterior, mas só do mesmo bebê."""
    if prefixo == base or not prefixo.startswith(base + "_"):
        return f"co-baby-{grupo}"
    return f"co-baby-{prefixo[len(base) + 1:]}-{grupo}"


def fraldas_juntas(listas: list[list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Trocas de fralda de vários bebês numa lista só (para o estoque compartilhado), em ordem de hora."""
    juntas = [e for evs in listas for e in evs if e.get("type") == "diaper"]
    return sorted(juntas, key=lambda e: int(e.get("ts") or 0))


def fraldas_no_periodo(evs: list[dict[str, Any]], faixas: list[list[Any]]) -> list[dict[str, Any]]:
    """Trocas com modelo feitas enquanto o bebê usava o estoque comum (faixas [início, fim ou None])."""
    def dentro(ts: int) -> bool:
        return any(int(a or 0) <= ts and (b is None or ts < int(b)) for a, b in faixas)
    return [e for e in evs if e.get("type") == "diaper" and e.get("diaper_id") and dentro(int(e.get("ts") or 0))]


def modelos_unidos(listas: list[list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Modelos de fralda de vários donos, sem repetir o mesmo id."""
    vistos: set[str] = set()
    out: list[dict[str, Any]] = []
    for lista in listas:
        for m in lista:
            if m.get("id") and m["id"] not in vistos:
                vistos.add(m["id"])
                out.append(m)
    return out


def compras_unidas(listas: list[list[dict[str, Any]]]) -> list[dict[str, Any]]:
    """Compras do CoFinance de cada bebê viram a lista da família, sem repetir a mesma compra (ref)."""
    vistas: set[str] = set()
    out: list[dict[str, Any]] = []
    for lista in listas:
        for c in lista:
            ref = str(c.get("ref") or c.get("id") or "")
            if ref and ref not in vistas:
                vistas.add(ref)
                out.append(dict(c))
    return sorted(out, key=lambda c: int(c.get("ts") or c.get("registrado_ms") or 0))


def resumo(dados: dict[str, Any] | None) -> dict[str, Any]:
    """Situação curta de um bebê, para mostrar a dos outros sem trocar de bebê."""
    d = dados or {}
    af, asl, ld = d.get("active_feed"), d.get("active_sleep"), d.get("last_diaper")
    return {
        "mamando": (af or {}).get("side") if af else None,
        "mamando_desde": int(af["start"]) if af and af.get("start") else None,
        "mamou": d.get("last_feed_end"),
        "dormindo_desde": int(asl["start"]) if asl and asl.get("start") else None,
        "fralda": int(ld["ts"]) if ld and ld.get("ts") else None,
    }
