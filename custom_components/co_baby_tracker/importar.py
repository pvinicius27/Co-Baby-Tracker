"""Importar o JSON que o card exporta (lógica pura, sem Home Assistant).

Serve para levar o histórico de um Home Assistant para outro (ou recuperar
uma exportação). Confere tudo antes: o que não parece um registro do
Co-Baby Tracker fica de fora e entra na contagem de "ignorados".
"""

from __future__ import annotations

import re
import uuid
from typing import Any

from .fraldas import normalizar_estoque
from .logic import InvalidValue, normalize_dose, normalize_med_name, normalize_med_unit, normalize_note
from .perguntas import normalizar_lista as normalizar_perguntas
from .vacinas import normalizar_lista as normalizar_vacinas

TIPOS = ("feed", "diaper", "measure", "pump", "sleep", "med")

#: Ajustes que vêm junto. Celulares não: cada Home Assistant tem os seus.
AJUSTES_IMPORTADOS = (
    "baby_name", "birth_date", "accent", "feed_alert_hours", "diaper_alert_hours",
    "pump_hours", "gestation_weeks", "sleep_notify", "sleep_prep_minutes",
    "nap_cap_minutes", "nap_wake", "morning_wake", "night_feed_wake",
    "night_feed_hours", "pump_notify", "diapers",
)

#: Campos aceitos em cada registro (o resto é descartado).
_CAMPOS = {
    "id", "type", "ts", "end", "side", "method", "duration", "ml", "diaper_type",
    "diaper_id", "brand", "size", "leaked", "note", "weight", "height", "name", "dose", "unit",
    "parts", "auto", "closed_paused", "ml_ts", "no_diaper",
}

_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")
_MS_MIN = 946_684_800_000      # 2000-01-01
_MS_MAX = 4_102_444_800_000    # 2100-01-01


def _ms(v: Any) -> int | None:
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    v = int(v)
    return v if _MS_MIN <= v <= _MS_MAX else None


def ler_exportacao(dados: Any) -> dict[str, Any]:
    """Valida o arquivo e devolve {events, ajustes, resumo}.

    Aceita o formato do "Exportar tudo" ({eventos, ajustes}) e também o do
    `.storage` ({data: {events}} ou {events}).
    """
    if not isinstance(dados, dict):
        raise InvalidValue("Este arquivo não é uma exportação do Co-Baby Tracker.")
    brutos = dados.get("eventos")
    if brutos is None:
        brutos = dados.get("events")
    if brutos is None and isinstance(dados.get("data"), dict):
        brutos = dados["data"].get("events")
    if not isinstance(brutos, list):
        raise InvalidValue("Este arquivo não é uma exportação do Co-Baby Tracker.")

    eventos: list[dict[str, Any]] = []
    vistos: set[str] = set()
    ignorados = 0
    for e in brutos:
        if not isinstance(e, dict) or e.get("type") not in TIPOS:
            ignorados += 1
            continue
        ts = _ms(e.get("ts"))
        if ts is None:
            ignorados += 1
            continue
        ev = {k: v for k, v in e.items() if k in _CAMPOS}
        ev["ts"] = ts
        if "end" in ev:
            fim = _ms(ev["end"])
            if fim is None or fim < ts:
                ignorados += 1
                continue
            ev["end"] = fim
        if e["type"] in ("feed", "sleep") and "end" not in ev:
            ignorados += 1  # mamada ou sono sem fim não é registro fechado
            continue
        if "parts" in ev:
            ok = isinstance(ev["parts"], list) and len(ev["parts"]) > 1 and all(
                isinstance(p, dict) and _ms(p.get("ts")) is not None and _ms(p.get("end")) is not None
                and ts <= p["ts"] <= p["end"] <= ev.get("end", 0) for p in ev["parts"]
            )
            if ok and e["type"] == "feed":
                ev["parts"] = [{"ts": int(p["ts"]), "end": int(p["end"])} for p in ev["parts"]]
            else:
                ev.pop("parts")  # parciais com defeito: fica a mamada inteira
        if ev.get("auto") not in (None, "pausa", "sono", "mamada"):
            ev.pop("auto")
        if "note" in ev:
            try:
                nota = normalize_note(ev["note"]) if e["type"] == "diaper" else None
            except InvalidValue:
                nota = str(ev["note"]).strip()[:300]
            if nota:
                ev["note"] = nota
            else:
                ev.pop("note")
        if "ml_ts" in ev:
            quando = _ms(ev["ml_ts"])
            if e["type"] == "feed" and ev.get("ml") and quando is not None and quando >= ts:
                ev["ml_ts"] = quando
            else:
                ev.pop("ml_ts")
        if "no_diaper" in ev:
            if ev["no_diaper"] and e["type"] == "diaper" and not ev.get("diaper_id"):
                ev["no_diaper"] = True
            else:
                ev.pop("no_diaper")
        if "closed_paused" in ev:
            ev["closed_paused"] = bool(ev["closed_paused"])
        if e["type"] == "med":
            try:
                ev["name"] = normalize_med_name(ev.get("name"))
                ev["dose"] = normalize_dose(ev.get("dose"))
                ev["unit"] = normalize_med_unit(ev.get("unit"))
            except (InvalidValue, TypeError):
                ignorados += 1  # remédio sem nome, dose ou unidade
                continue
        eid = ev.get("id")
        if not isinstance(eid, str) or not _ID.match(eid) or eid in vistos:
            eid = uuid.uuid4().hex
        ev["id"] = eid
        vistos.add(eid)
        eventos.append(ev)
    if brutos and not eventos:
        raise InvalidValue("Nenhum registro válido neste arquivo.")
    eventos.sort(key=lambda x: x["ts"])

    aj = dados.get("ajustes") if isinstance(dados.get("ajustes"), dict) else {}
    ajustes = {k: aj[k] for k in AJUSTES_IMPORTADOS if k in aj and aj[k] is not None}

    # Perguntas para o médico: só trocam se o arquivo trouxer a lista.
    perguntas = normalizar_perguntas(dados["perguntas"]) if isinstance(dados.get("perguntas"), list) else None
    vacinas = normalizar_vacinas(dados["vacinas"]) if isinstance(dados.get("vacinas"), list) else None
    # Estoque de fraldas: idem (só troca se o arquivo trouxer).
    bruto_est = dados.get("estoque")
    if bruto_est is None and isinstance(dados.get("data"), dict):
        bruto_est = dados["data"].get("stock")
    estoque = normalizar_estoque(bruto_est) if isinstance(bruto_est, list) else None

    contagem = {t: sum(1 for e in eventos if e["type"] == t) for t in TIPOS}
    return {
        "events": eventos,
        "ajustes": ajustes,
        "questions": perguntas,
        "vaccines": vacinas,
        "stock": estoque,
        "resumo": {
            "total": len(eventos),
            "por_tipo": contagem,
            "de": eventos[0]["ts"] if eventos else None,
            "ate": max((e.get("end") or e["ts"]) for e in eventos) if eventos else None,
            "ignorados": ignorados,
            "nome": ajustes.get("baby_name"),
            "perguntas": len(perguntas) if perguntas is not None else None,
            "vacinas": len(vacinas) if vacinas is not None else None,
            "estoque": len(estoque) if estoque is not None else None,
        },
    }
