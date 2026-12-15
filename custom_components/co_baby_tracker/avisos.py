"""Quais avisos o Co-Baby Tracker deve mandar e quando (lógica pura).

Cada aviso tem uma chave que muda a cada novo registro (ex.: "mamada:<fim da
última mamada>"). O coordenador guarda as chaves já enviadas no `.storage`,
então reiniciar o HA não repete aviso, e um registro novo libera o próximo.
"""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

MIN = 60_000
HORA = 60 * MIN

#: Até quanto tempo depois da hora um aviso de sono ainda faz sentido.
VALIDADE_SONO = 30 * MIN


def _h(v: float) -> str:
    return f"{v:g}".replace(".", ",")


def _dur(ms: float) -> str:
    m = int(round(ms / MIN))
    h, m = divmod(m, 60)
    if not h:
        return f"{m} min"
    return f"{h} h" if not m else f"{h}h{m:02d}"


def lista_avisos(
    state: dict[str, Any],
    plano: dict[str, Any],
    cfg: dict[str, Any],
    hora: Callable[[int], str],
) -> list[dict[str, Any]]:
    """Todos os avisos possíveis agora, com a hora em que cada um vence.

    `cfg`: nome, feed_alert_hours, diaper_alert_hours, pump_notify,
    sleep_notify, sleep_prep_minutes, night_feed_wake, night_feed_hours.
    A hora de acordar já vem calculada no plano (`dormindo.acordar_ate`).
    """
    nome = cfg.get("nome") or "Bebê"
    out: list[dict[str, Any]] = []

    def add(chave, quando, texto, validade=None, grupo="geral"):
        out.append({"chave": chave, "quando": int(quando), "texto": texto, "validade": validade, "grupo": grupo})

    d = plano.get("dormindo")

    # Mamada: dormindo, o aviso espera acordar (não se acorda bebê por um
    # lembrete). A exceção é a opção "acordar para mamar", do recém-nascido.
    lf = state.get("last_feed")
    if lf and not state.get("active_feed"):
        h = float(cfg["feed_alert_hours"])
        fim = int(state.get("last_feed_end") or lf["end"])
        vence = fim + h * HORA
        acordou = plano.get("acordou_em")
        if d:
            if cfg.get("night_feed_wake"):
                hn = float(cfg.get("night_feed_hours") or 4)
                add(f"mamar_acordar:{fim}", fim + hn * HORA,
                    f"{nome} está há {_h(hn)} h sem mamar e ainda dormindo. Nas primeiras semanas, a orientação "
                    f"comum é acordar para mamar. Siga o que o pediatra combinou com vocês.", grupo="mamada")
        elif acordou and acordou > vence:
            add(f"mamada:{fim}", acordou,
                f"{nome} acordou e está há {_dur(acordou - fim)} sem mamar.", grupo="mamada")
        else:
            add(f"mamada:{fim}", vence, f"{nome}: mais de {_h(h)} h sem mamar.", grupo="mamada")

    ld = state.get("last_diaper")
    if ld:
        h = float(cfg["diaper_alert_hours"])
        add(f"fralda:{ld['ts']}", ld["ts"] + h * HORA, f"{nome}: mais de {_h(h)} h sem trocar a fralda.", grupo="fralda")

    # Estoque do modelo em uso acabando: um aviso por entrada (um pacote novo libera o próximo).
    for m in (state.get("diaper_stock") or {}).get("modelos") or []:
        if m.get("baixo"):
            nm = f"{m.get('brand') or ''} {m.get('size') or ''}".strip()
            if m["estoque"] <= 0:
                texto = f"Pelas contas do app, acabaram as fraldas {nm}. Se ainda tem, confira o estoque no card."
            else:
                texto = (f"Fraldas acabando: {nm} dá para uns {_h(m['dias'])} dia{'s' if m['dias'] >= 2 else ''} "
                         f"({m['estoque']} fralda{'s' if m['estoque'] != 1 else ''}).")
            add(f"estoque:{m['id']}:{m['ultima_entrada']}", 0, texto, grupo="estoque")

    lp = state.get("last_pump")
    if cfg.get("pump_notify") and lp and state.get("pump_next"):
        add(f"bomba:{lp['ts']}", state["pump_next"], f"Hora de bombear (a última foi às {hora(lp['ts'])}).",
            validade=2 * HORA, grupo="bomba")

    if cfg.get("sleep_notify"):
        p = plano.get("proxima")
        acordou = plano.get("acordou_em")
        if p and acordou and plano.get("estado") == "acordada":
            faixa = f"{hora(p['inicio'])}–{hora(p['fim'])}"
            prep = int(cfg.get("sleep_prep_minutes") or 15)
            if p["tipo"] == "noite":
                add(f"preparar:{acordou}", p["preparar"],
                    f"Daqui a {prep} min é hora de dormir à noite (sugestão {hora(p['inicio'])}). Bom momento para começar a rotina.",
                    VALIDADE_SONO, "sono")
                add(f"janela:{acordou}", p["inicio"], f"Hora de dormir: janela da noite aberta ({faixa}).", VALIDADE_SONO, "sono")
            else:
                add(f"preparar:{acordou}", p["preparar"],
                    f"Daqui a {prep} min começa a janela de sono ({faixa}). Bom momento para começar a preparar {nome}.",
                    VALIDADE_SONO, "sono")
                add(f"janela:{acordou}", p["inicio"], f"Janela de sono aberta ({faixa}): bom momento para {nome} dormir.",
                    VALIDADE_SONO, "sono")
            add(f"passou:{acordou}", p["fim"] + 20 * MIN,
                f"Passou da janela de sono: pegar no sono pode ficar mais difícil agora.", VALIDADE_SONO, "sono")

    if d:
        ate = d.get("acordar_ate")
        if ate:
            motivo = d.get("acordar_motivo")
            if motivo == "manha":
                texto = f"Bom dia! {hora(ate)}: hora de acordar {nome} para manter a rotina."
            elif motivo == "noite":
                texto = (f"Hora de acordar {nome} da soneca: assim dá tempo da última janela acordada "
                         f"antes de dormir à noite, por volta das {hora(d['acordar_hora_dormir'])}.")
            else:
                texto = (f"{nome} está dormindo desde {hora(d['desde'])}: a soneca chegou a "
                         f"{_dur((d.get('acordar_cap_min') or 0) * MIN)}. Bom momento para acordar e proteger o sono da noite.")
            add(f"acordar:{d['desde']}", ate, texto, VALIDADE_SONO, "sono")
        add(f"esqueceu:{d['desde']}", d["desde"] + d["limite_ms"],
            f"O sono de {nome} está aberto desde {hora(d['desde'])}. Se já acordou, marque no app.",
            None, "sono")
    return out


def vencidos(avisos: list[dict[str, Any]], enviados: dict[str, int], agora: int) -> list[dict[str, Any]]:
    """Os que já passaram da hora, ainda valem e não foram enviados."""
    return [
        a for a in avisos
        if a["chave"] not in enviados
        and a["quando"] <= agora
        and (a["validade"] is None or agora - a["quando"] <= a["validade"])
    ]


def proximo(avisos: list[dict[str, Any]], enviados: dict[str, int], agora: int) -> int | None:
    futuros = [a["quando"] for a in avisos if a["chave"] not in enviados and a["quando"] > agora]
    return min(futuros) if futuros else None
