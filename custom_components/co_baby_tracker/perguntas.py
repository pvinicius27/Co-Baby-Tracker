"""Perguntas para o médico (lógica pura, sem Home Assistant).

A família anota as dúvidas no dia a dia; na consulta, abre a lista e escreve a
resposta. Pergunta sem resposta continua aberta para a próxima consulta.

Cada pergunta: {"id", "text", "created"} e, depois de respondida,
{"answer", "answered_at"} (o dia da consulta).
"""

from __future__ import annotations

import re
import uuid
from typing import Any

from .logic import InvalidValue

PERGUNTA_MAX = 300
RESPOSTA_MAX = 1000
LIMITE = 500  # perguntas guardadas (as respondidas mais antigas saem primeiro)

_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_MS_MIN = 946_684_800_000      # 2000-01-01
_MS_MAX = 4_102_444_800_000    # 2100-01-01


def _texto(valor: Any, maximo: int, nome: str) -> str:
    t = str(valor or "").strip()
    if not t:
        raise InvalidValue(f"Escreva a {nome}.")
    if len(t) > maximo:
        raise InvalidValue(f"A {nome} pode ter até {maximo} letras.")
    return t


def nova(texto: Any, agora: int) -> dict[str, Any]:
    return {"id": uuid.uuid4().hex, "text": _texto(texto, PERGUNTA_MAX, "pergunta"), "created": int(agora)}


def editar(item: dict[str, Any], mudancas: dict[str, Any], agora: int) -> dict[str, Any]:
    """Muda o texto e/ou a resposta. Resposta vazia reabre a pergunta."""
    novo = dict(item)
    for k, v in mudancas.items():
        if k == "text":
            novo["text"] = _texto(v, PERGUNTA_MAX, "pergunta")
        elif k == "answer":
            r = str(v or "").strip()
            if len(r) > RESPOSTA_MAX:
                raise InvalidValue(f"A resposta pode ter até {RESPOSTA_MAX} letras.")
            if r:
                novo["answer"] = r
                novo.setdefault("answered_at", int(agora))
            else:
                novo.pop("answer", None)
                novo.pop("answered_at", None)
        else:
            raise InvalidValue(f"Campo {k} não existe na pergunta.")
    return novo


def _ms(v: Any) -> int | None:
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    v = int(v)
    return v if _MS_MIN <= v <= _MS_MAX else None


def normalizar_lista(brutos: Any) -> list[dict[str, Any]]:
    """Confere a lista vinda do disco ou de um arquivo importado: o que não
    parece pergunta fica de fora; texto longo demais é cortado."""
    if not isinstance(brutos, list):
        return []
    out: list[dict[str, Any]] = []
    vistos: set[str] = set()
    for p in brutos:
        if not isinstance(p, dict):
            continue
        texto = str(p.get("text") or "").strip()[:PERGUNTA_MAX]
        criada = _ms(p.get("created"))
        if not texto or criada is None:
            continue
        pid = p.get("id")
        if not isinstance(pid, str) or not _ID.match(pid) or pid in vistos:
            pid = uuid.uuid4().hex
        vistos.add(pid)
        item: dict[str, Any] = {"id": pid, "text": texto, "created": criada}
        resp = str(p.get("answer") or "").strip()[:RESPOSTA_MAX]
        quando = _ms(p.get("answered_at"))
        if resp:
            item["answer"] = resp
            item["answered_at"] = quando if quando is not None else criada
        out.append(item)
    return aparar(out)


def aparar(lista: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Mantém no máximo LIMITE perguntas; as abertas nunca saem."""
    if len(lista) <= LIMITE:
        return lista
    respondidas = sorted((p for p in lista if p.get("answer")), key=lambda p: p["answered_at"])
    sobra = len(lista) - LIMITE
    fora = {p["id"] for p in respondidas[:sobra]}
    return [p for p in lista if p["id"] not in fora]
