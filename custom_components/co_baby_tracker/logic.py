"""Núcleo puro de derivação do Co-Baby Tracker (sem dependências do Home Assistant).

Fica isolado aqui para poder ser testado com Python puro. O coordenador injeta
o "agora", o início do dia e a função `is_today`, então este módulo não precisa
saber de fusos nem do HA.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from .const import (
    DIAPER_TYPES,
    EVENT_DIAPER,
    EVENT_FEED,
    EVENT_MEASURE,
    EVENT_MED,
    EVENT_PUMP,
    EVENT_SLEEP,
    MED_UNITS,
    METHOD_BOTTLE,
    METHOD_BREAST,
    METHOD_MIXED,
    METHODS,
    SIDE_LEFT,
    SIDE_RIGHT,
    SIDES,
)

#: Faixas aceitas. Fora delas é quase certo erro de digitação.
WEIGHT_MIN_KG, WEIGHT_MAX_KG = 0.3, 30.0
HEIGHT_MIN_CM, HEIGHT_MAX_CM = 20.0, 130.0
ML_MAX = 500
#: Mamada pausada há mais que isso termina sozinha (no momento em que pausou).
PAUSA_ESQUECIDA_MS = 20 * 60_000
MED_NOME_MAX = 40
DOSE_MAX = 1000


class InvalidValue(ValueError):
    """Valor que não faz sentido para um bebê (o card mostra a mensagem)."""


def normalize_weight(value: Any) -> float | None:
    """Peso em kg. Quem digita 3000 quis dizer 3000 g: vira 3,0 kg."""
    if value is None or value == "":
        return None
    v = float(value)
    if v > WEIGHT_MAX_KG:
        v = v / 1000
    if not WEIGHT_MIN_KG <= v <= WEIGHT_MAX_KG:
        raise InvalidValue("Peso fora do normal: use kg (ex.: 4,2) ou gramas (ex.: 4200).")
    return round(v, 3)


def normalize_height(value: Any) -> float | None:
    """Altura em cm. Quem digita 0,55 quis dizer metros: vira 55 cm."""
    if value is None or value == "":
        return None
    v = float(value)
    if v < 2:
        v = v * 100
    if not HEIGHT_MIN_CM <= v <= HEIGHT_MAX_CM:
        raise InvalidValue("Altura fora do normal: use cm (ex.: 55).")
    return round(v, 1)


def normalize_ml(value: Any) -> int | None:
    if value is None or value == "":
        return None
    v = int(round(float(value)))
    if not 0 < v <= ML_MAX:
        raise InvalidValue(f"Quantidade fora do normal: de 1 a {ML_MAX} ml.")
    return v


def feed_fim(ev: dict[str, Any]) -> int:
    """Quando a mamada terminou de verdade: o fim do peito ou a mamadeira de
    complemento, o que vier depois."""
    return max(int(ev.get("end") or ev["ts"]), int(ev.get("ml_ts") or 0))


def feed_add_complement(ev: dict[str, Any], ml: Any, agora: int) -> dict[str, Any]:
    """Mamadeira de complemento entra na mesma mamada de peito, com a hora dela."""
    if ev.get("type") != EVENT_FEED or ev.get("method") == METHOD_BOTTLE:
        raise InvalidValue("O complemento vai numa mamada de peito.")
    qtd = normalize_ml(ml)
    if not qtd:
        raise InvalidValue("Escolha a quantidade em ml.")
    total = normalize_ml((ev.get("ml") or 0) + qtd)
    return {**ev, "ml": total, "ml_ts": max(int(agora), int(ev["end"])), "method": METHOD_MIXED}


def feed_split_complement(ev: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any]]:
    """Desfaz o "junto": a mamada fica só de peito e a mamadeira vira registro
    próprio, na hora em que foi dada."""
    if ev.get("type") != EVENT_FEED or ev.get("method") == METHOD_BOTTLE or not ev.get("ml"):
        raise InvalidValue("Esta mamada não tem mamadeira junto.")
    quando = int(ev.get("ml_ts") or ev["end"])
    peito = {k: v for k, v in ev.items() if k not in ("ml", "ml_ts")}
    peito["ml"] = None
    peito["method"] = METHOD_BREAST
    mamadeira = {"type": EVENT_FEED, "ts": quando, "end": quando, "side": None,
                 "method": METHOD_BOTTLE, "duration": 0, "ml": ev["ml"]}
    return peito, mamadeira


JUNTAR_MAMADAS_MS = 15 * 60_000


def agrupar_mamadas(feeds: list[dict[str, Any]], gap_ms: int = JUNTAR_MAMADAS_MS) -> list[list[dict[str, Any]]]:
    """Mamadas que começam até 15 min depois da anterior terminar contam como
    uma só (troca de peito, volta a mamar). Os registros não mudam: é só a conta."""
    grupos: list[list[dict[str, Any]]] = []
    for e in sorted(feeds, key=lambda x: x["ts"]):
        if grupos and e["ts"] - feed_fim(grupos[-1][-1]) <= gap_ms:
            grupos[-1].append(e)
        else:
            grupos.append([e])
    return grupos


def normalize_med_name(value: Any) -> str:
    """Nome do remédio, sem espaços sobrando."""
    nome = " ".join(str(value or "").split())
    if not nome:
        raise InvalidValue("Escreva o nome do remédio.")
    if len(nome) > MED_NOME_MAX:
        raise InvalidValue(f"Nome do remédio: até {MED_NOME_MAX} letras.")
    return nome


NOTA_MAX = 300


def normalize_note(value: Any) -> str | None:
    """Comentário livre do registro (ex.: fralda para mostrar ao pediatra).
    Vazio vira None (sem comentário)."""
    texto = str(value or "").strip()
    if not texto:
        return None
    if len(texto) > NOTA_MAX:
        raise InvalidValue(f"Comentário: até {NOTA_MAX} letras.")
    return texto


def normalize_dose(value: Any) -> float | int:
    """Quantidade da dose (aceita vírgula). Inteiro fica inteiro: 2 gotas, não 2.0."""
    if value is None or str(value).strip() == "":
        raise InvalidValue("Informe a quantidade.")
    try:
        v = round(float(str(value).replace(",", ".")), 2)
    except ValueError as exc:
        raise InvalidValue("Quantidade: use um número (ex.: 2 ou 2,5).") from exc
    if not 0 < v <= DOSE_MAX:
        raise InvalidValue(f"Quantidade fora do normal: de 0,1 a {DOSE_MAX}.")
    return int(v) if v == int(v) else v


def normalize_med_unit(value: Any) -> str:
    if value not in MED_UNITS:
        raise InvalidValue("Unidade inválida.")
    return value


def plan_feed_toggle(active: dict[str, Any] | None, side: str) -> str:
    """O que um toque no botão de um lado faz: começar, parar, continuar
    (estava pausada) ou trocar de lado (cada lado é uma mamada)."""
    if not active:
        return "start"
    if active.get("side") == side:
        return "resume" if feed_paused(active) else "stop"
    return "switch"


# --- Mamada ao vivo com pausas -------------------------------------------
# A mamada em curso guarda as parciais já fechadas (`parts`) e o início da
# parcial atual (`cur`). Pausada: `cur` é None. O formato antigo
# ({side, start, method}) vale como uma parcial correndo desde `start`.

def norm_active_feed(active: dict[str, Any] | None) -> dict[str, Any] | None:
    if not active:
        return None
    if "parts" in active:
        return active
    return {**active, "parts": [], "cur": int(active["start"])}


def feed_paused(active: dict[str, Any] | None) -> bool:
    a = norm_active_feed(active)
    return bool(a and a.get("cur") is None and a.get("parts"))


def feed_paused_since(active: dict[str, Any] | None) -> int | None:
    a = norm_active_feed(active)
    if a and a.get("cur") is None and a.get("parts"):
        return int(a["parts"][-1]["end"])
    return None


def feed_pause(active: dict[str, Any], now: int) -> dict[str, Any]:
    a = norm_active_feed(active)
    if a.get("cur") is None:
        return a
    cur = int(a["cur"])
    return {**a, "parts": [*a["parts"], {"ts": cur, "end": max(now, cur)}], "cur": None}


def feed_resume(active: dict[str, Any], now: int) -> dict[str, Any]:
    a = norm_active_feed(active)
    if a.get("cur") is not None:
        return a
    return {**a, "cur": now}


def feed_close_event(active: dict[str, Any], now: int) -> dict[str, Any]:
    """O registro da mamada que termina agora. Pausada, termina onde pausou:
    o tempo parado não conta."""
    a = norm_active_feed(active)
    partes = [dict(p) for p in a["parts"]]
    pausada = a.get("cur") is None
    if not pausada:
        cur = int(a["cur"])
        partes.append({"ts": cur, "end": max(now, cur)})
    ev = {
        "type": EVENT_FEED,
        "ts": partes[0]["ts"],
        "end": partes[-1]["end"],
        "side": a.get("side"),
        "method": a.get("method") or "breast",
        "duration": sum(p["end"] - p["ts"] for p in partes) // 1000,
    }
    if len(partes) > 1:
        ev["parts"] = partes
    if pausada:
        ev["closed_paused"] = True
    return ev


def separar_sono_mamada(
    active_feed: dict[str, Any] | None, active_sleep: dict[str, Any] | None
) -> dict[str, Any] | None:
    """Mamada e sono nunca juntos. Se os dois estão ligados, o que começou
    primeiro termina no início do outro. Devolve None se não há conflito, ou
    {"feed_event", "sleep_event", "active_feed", "active_sleep"}."""
    a = norm_active_feed(active_feed)
    if not a or not active_sleep:
        return None
    sono_ini = int(active_sleep["start"])
    mam_ini = int(a["parts"][0]["ts"] if a.get("parts") else a.get("start", a.get("cur") or 0))
    if sono_ini < mam_ini or (sono_ini == mam_ini):
        # Estava dormindo e começou a mamar: acordou para mamar.
        ev = {"type": EVENT_SLEEP, "ts": sono_ini, "end": mam_ini, "auto": "mamada"}
        return {"feed_event": None, "sleep_event": ev, "active_feed": a, "active_sleep": None}
    # Mamando e dormiu: a mamada termina quando o sono começou.
    lim = sono_ini
    partes = [{"ts": p["ts"], "end": min(p["end"], lim)} for p in a["parts"] if p["ts"] < lim]
    cur = a.get("cur")
    if cur is not None and int(cur) < lim:
        cortada = {**a, "parts": partes, "cur": int(cur)}
    else:
        if not partes:
            partes = [{"ts": mam_ini, "end": mam_ini}]
        cortada = {**a, "parts": partes, "cur": None}
    ev = feed_close_event(cortada, lim)
    correndo = (cur is not None and int(cur) < lim) or any(p["ts"] < lim < p["end"] for p in a["parts"])
    if correndo:
        ev.pop("closed_paused", None)
    ev["auto"] = "sono"
    return {"feed_event": ev, "sleep_event": None, "active_feed": None, "active_sleep": active_sleep}


def feed_reopen(ev: dict[str, Any]) -> dict[str, Any]:
    """Desfazer um "terminou": volta a mamada como estava (correndo ou pausada)."""
    partes = [dict(p) for p in (ev.get("parts") or [{"ts": ev["ts"], "end": ev["end"]}])]
    base = {"side": ev.get("side"), "start": partes[0]["ts"], "method": ev.get("method") or "breast"}
    if ev.get("closed_paused"):
        return {**base, "parts": partes, "cur": None}
    return {**base, "parts": partes[:-1], "cur": partes[-1]["ts"]}


def next_side(feeds: list[dict[str, Any]]) -> str | None:
    """Sugere o próximo seio alternando a partir da última mamada no peito.

    Mamadeira não conta para a alternância.
    """
    for e in reversed(feeds):
        if e.get("method") == METHOD_BOTTLE:
            continue
        side = e.get("side")
        if side == SIDE_LEFT:
            return SIDE_RIGHT
        if side == SIDE_RIGHT:
            return SIDE_LEFT
    return None


def _ajustar_hora_mamadeira(event: dict[str, Any], novo: dict[str, Any], changes: dict[str, Any]) -> None:
    """Hora da mamadeira de complemento numa mamada editada.

    Corrigida à mão: vale a nova, desde que não seja antes do começo. Sem isso,
    ela mantém a mesma distância do fim do peito: se o fim foi corrigido (ex.:
    esqueceu de parar o cronômetro), a mamadeira anda junto e a conta da
    próxima mamada passa a sair da hora certa.
    """
    if novo.get("ml_ts") is None:
        return
    if novo.get("method") == METHOD_BOTTLE or not novo.get("ml"):
        novo.pop("ml_ts")
        return
    if "ml_ts" in changes:
        if novo["ml_ts"] < novo["ts"]:
            raise InvalidValue("A mamadeira não pode ser antes do começo da mamada.")
        return
    antes_fim = int(event.get("end") or event["ts"])
    distancia = int(event["ml_ts"]) - antes_fim
    if distancia >= 0:
        novo["ml_ts"] = int(novo.get("end") or novo["ts"]) + distancia
    else:
        novo["ml_ts"] = int(event["ml_ts"]) + (novo["ts"] - event["ts"])


def apply_changes(event: dict[str, Any], changes: dict[str, Any]) -> dict[str, Any]:
    """Devolve o evento editado, validando cada campo pelo tipo do evento."""
    kind = event["type"]
    allowed = {
        EVENT_FEED: {"ts", "end", "side", "method", "ml", "ml_ts"},
        EVENT_DIAPER: {"ts", "diaper_type", "diaper_id", "leaked", "note"},
        EVENT_SLEEP: {"ts", "end"},
        EVENT_MEASURE: {"ts", "weight", "height"},
        EVENT_PUMP: {"ts", "side"},
        EVENT_MED: {"ts", "name", "dose", "unit"},
    }.get(kind, {"ts"})
    novo = dict(event)
    for key, value in changes.items():
        if key not in allowed:
            raise InvalidValue(f"Campo {key} não existe neste registro.")
        if key in ("ts", "end", "ml_ts"):
            novo[key] = int(value)
        elif key == "side":
            if value not in (*SIDES, None):
                raise InvalidValue("Lado inválido.")
            novo[key] = value
        elif key == "method":
            if value not in METHODS:
                raise InvalidValue("Tipo de mamada inválido.")
            novo[key] = value
        elif key == "diaper_type":
            if value not in DIAPER_TYPES:
                raise InvalidValue("Tipo de fralda inválido.")
            novo[key] = value
        elif key == "leaked":
            novo[key] = bool(value)
        elif key == "diaper_id":
            novo[key] = str(value) if value and value != "none" else None
        elif key == "ml":
            novo[key] = normalize_ml(value)
            if novo[key] is None:
                novo.pop("ml_ts", None)
                if novo.get("method") == METHOD_MIXED and "method" not in changes:
                    novo["method"] = METHOD_BREAST
        elif key == "weight":
            novo[key] = normalize_weight(value)
        elif key == "height":
            novo[key] = normalize_height(value)
        elif key == "name":
            novo[key] = normalize_med_name(value)
        elif key == "dose":
            novo[key] = normalize_dose(value)
        elif key == "unit":
            novo[key] = normalize_med_unit(value)
        elif key == "note":
            nota = normalize_note(value)
            if nota:
                novo[key] = nota
            else:
                novo.pop(key, None)
    partes = novo.get("parts") if kind == EVENT_FEED else None
    if partes and "end" in changes:
        # Duração mudada à mão: as parciais viram um bloco só.
        novo.pop("parts", None)
        partes = None
    elif partes and "ts" in changes:
        # Só a hora mudou: as parciais andam junto.
        delta = novo["ts"] - event["ts"]
        novo["parts"] = [{"ts": p["ts"] + delta, "end": p["end"] + delta} for p in partes]
        novo["end"] = event["end"] + delta
    if novo.get("end") is not None and novo["end"] < novo["ts"]:
        raise InvalidValue("O fim não pode ser antes do início.")
    if kind == EVENT_FEED:
        _ajustar_hora_mamadeira(event, novo, changes)
        if partes:
            novo["duration"] = sum(p["end"] - p["ts"] for p in novo["parts"]) // 1000
        else:
            novo["duration"] = max(0, (novo["end"] - novo["ts"]) // 1000)
    if kind == EVENT_MEASURE and novo.get("weight") is None and novo.get("height") is None:
        raise InvalidValue("Informe o peso ou a altura.")
    return novo


def _overlap(a0: int, a1: int, b0: int, b1: int) -> int:
    return max(0, min(a1, b1) - max(a0, b0))


def derive(
    events: list[dict[str, Any]],
    active_feed: dict[str, Any] | None,
    now_ms: int,
    is_today: Callable[[int], bool],
    feed_alert_ms: int,
    diaper_alert_ms: int,
    pump_ms: int,
    active_sleep: dict[str, Any] | None = None,
    day_start_ms: int | None = None,
) -> dict[str, Any]:
    """Monta o estado que os sensores e o card leem a partir do histórico cru."""
    ordered = sorted(events, key=lambda e: e["ts"])
    feeds = [e for e in ordered if e["type"] == EVENT_FEED]
    diapers = [e for e in ordered if e["type"] == EVENT_DIAPER]
    measures = [e for e in ordered if e["type"] == EVENT_MEASURE]
    pumps = [e for e in ordered if e["type"] == EVENT_PUMP]
    sleeps = [e for e in ordered if e["type"] == EVENT_SLEEP]
    meds = [e for e in ordered if e["type"] == EVENT_MED]

    last_feed = max(feeds, key=feed_fim) if feeds else None
    last_feed_end = feed_fim(last_feed) if last_feed else None
    last_diaper = diapers[-1] if diapers else None
    last_pump = pumps[-1] if pumps else None
    last_sleep = max(sleeps, key=lambda e: e.get("end") or e["ts"]) if sleeps else None

    last_weight = next(
        (m["weight"] for m in reversed(measures) if m.get("weight") is not None), None
    )
    last_height = next(
        (m["height"] for m in reversed(measures) if m.get("height") is not None), None
    )

    # Mamando agora não conta como atraso.
    feed_overdue = bool(
        not active_feed and last_feed and (now_ms - last_feed_end) > feed_alert_ms
    )
    diaper_overdue = bool(last_diaper and (now_ms - last_diaper["ts"]) > diaper_alert_ms)

    if day_start_ms is not None:
        sleep_today = sum(_overlap(e["ts"], e["end"], day_start_ms, now_ms) for e in sleeps)
        if active_sleep:
            sleep_today += _overlap(int(active_sleep["start"]), now_ms, day_start_ms, now_ms)
    else:
        sleep_today = sum(e["end"] - e["ts"] for e in sleeps if is_today(e["end"]))

    return {
        "last_feed": last_feed,
        "last_feed_end": last_feed_end,
        "feeds_today": sum(1 for g in agrupar_mamadas(feeds) if is_today(g[0]["ts"])),
        "bottle_ml_today": sum(int(e.get("ml") or 0) for e in feeds if is_today(e["ts"])),
        "next_side": next_side(feeds),
        "active_feed": active_feed,
        "last_diaper": last_diaper,
        "diapers_today": sum(1 for e in diapers if is_today(e["ts"])),
        "weight": last_weight,
        "height": last_height,
        "last_pump": last_pump,
        "pump_next": (last_pump["ts"] + pump_ms) if last_pump else None,
        "feed_overdue": feed_overdue,
        "diaper_overdue": diaper_overdue,
        "active_sleep": active_sleep,
        "last_sleep": last_sleep,
        "sleep_today_ms": sleep_today,
        "last_med": meds[-1] if meds else None,
        "meds_today": sum(1 for e in meds if is_today(e["ts"])),
    }


# --------------------------------------------------------------- registro retroativo
#: Até quantos dias para trás um registro "que já passou" é aceito.
RETRO_MAX_DIAS = 30
#: Maior recuo de "começou antes" para o que está correndo (mamada ou sono).
RECUO_MAX_MIN = 180


def validar_passado(ts: Any, end: Any, now_ms: int) -> tuple[int, int | None]:
    """Hora de início (e fim, se houver) de um registro que já passou. Recusa futuro, fim antes do começo e coisa
    de mais de RETRO_MAX_DIAS dias."""
    try:
        t = int(ts)
        e = None if end in (None, "") else int(end)
    except (TypeError, ValueError):
        raise InvalidValue("Hora inválida.") from None
    if t > now_ms + 60_000 or (e is not None and e > now_ms + 60_000):
        raise InvalidValue("A hora não pode ser no futuro.")
    if t < now_ms - RETRO_MAX_DIAS * 86_400_000:
        raise InvalidValue(f"Só dá para registrar até {RETRO_MAX_DIAS} dias atrás.")
    if e is not None and e <= t:
        raise InvalidValue("O fim precisa ser depois do começo.")
    return t, (min(e, now_ms) if e is not None else None)


def recuar_inicio(
    active: dict[str, Any], minutos: Any, piso_ms: int
) -> tuple[dict[str, Any], int]:
    """"Começou antes": leva o início do que está correndo (mamada sem pausa ou sono) `minutos` para trás, sem
    passar de `piso_ms` (o fim do registro anterior). Devolve (novo ativo, quantos ms recuou de fato)."""
    try:
        m = int(minutos)
    except (TypeError, ValueError):
        raise InvalidValue("Minutos inválidos.") from None
    if m <= 0 or m > RECUO_MAX_MIN:
        raise InvalidValue(f"Escolha entre 1 e {RECUO_MAX_MIN} minutos.")
    if active.get("parts"):
        raise InvalidValue("Esta mamada já teve pausa: corrija o horário depois de terminar.")
    inicio = int(active["start"])
    novo_inicio = max(inicio - m * 60_000, int(piso_ms))
    recuo = inicio - novo_inicio
    if recuo <= 0:
        raise InvalidValue("Não dá para recuar: o registro anterior terminou nessa hora.")
    novo = {**active, "start": novo_inicio}
    if "cur" in active and active.get("cur") is not None:
        novo["cur"] = int(active["cur"]) - recuo
    return novo, recuo
