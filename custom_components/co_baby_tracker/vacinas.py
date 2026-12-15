"""Vacinas que o bebê já tomou (lógica pura, sem Home Assistant).

Uma lista simples, anotada pela família em Ajustes: o nome da vacina (com a
dose, se quiser: "Pentavalente 1ª dose") e o dia em que tomou.

Cada vacina: {"id", "name", "date"} com date em "AAAA-MM-DD".
"""

from __future__ import annotations

import re
import uuid
from datetime import date
from typing import Any

from .logic import InvalidValue

NOME_MAX = 80
LIMITE = 300

_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


def _nome(valor: Any) -> str:
    t = re.sub(r"\s+", " ", str(valor or "")).strip()
    if not t:
        raise InvalidValue("Escreva o nome da vacina.")
    if len(t) > NOME_MAX:
        raise InvalidValue(f"O nome da vacina pode ter até {NOME_MAX} letras.")
    return t


def _dia(valor: Any, hoje: date) -> str:
    try:
        d = date.fromisoformat(str(valor or "").strip()[:10])
    except ValueError:
        raise InvalidValue("Escolha o dia em que tomou.") from None
    if d.year < 2000 or d > hoje:
        raise InvalidValue("O dia da vacina não pode ser no futuro.")
    return d.isoformat()


def nova(nome: Any, dia: Any, hoje: date) -> dict[str, Any]:
    return {"id": uuid.uuid4().hex, "name": _nome(nome), "date": _dia(dia, hoje)}


def editar(item: dict[str, Any], mudancas: dict[str, Any], hoje: date) -> dict[str, Any]:
    novo = dict(item)
    for k, v in mudancas.items():
        if k == "name":
            novo["name"] = _nome(v)
        elif k == "date":
            novo["date"] = _dia(v, hoje)
        else:
            raise InvalidValue(f"Campo {k} não existe na vacina.")
    return novo


def ordenar(lista: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Da mais recente para a mais antiga; no mesmo dia, pelo nome."""
    return sorted(lista, key=lambda v: (v["date"], v["name"].lower()), reverse=True)


def normalizar_lista(brutos: Any) -> list[dict[str, Any]]:
    """Confere a lista vinda do disco ou de um arquivo importado: o que não
    parece vacina fica de fora."""
    if not isinstance(brutos, list):
        return []
    out: list[dict[str, Any]] = []
    vistos: set[str] = set()
    for v in brutos:
        if not isinstance(v, dict):
            continue
        nome = re.sub(r"\s+", " ", str(v.get("name") or "")).strip()[:NOME_MAX]
        try:
            dia = date.fromisoformat(str(v.get("date") or "")[:10]).isoformat()
        except ValueError:
            continue
        if not nome:
            continue
        vid = v.get("id")
        if not isinstance(vid, str) or not _ID.match(vid) or vid in vistos:
            vid = uuid.uuid4().hex
        vistos.add(vid)
        out.append({"id": vid, "name": nome, "date": dia})
    return ordenar(out)[:LIMITE]
