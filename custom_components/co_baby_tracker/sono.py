"""Janela de sono do Co-Baby Tracker (lógica pura, sem Home Assistant).

De onde vem cada ideia:

- Janela acordada por idade: faixas de uso corrente (as mesmas que apps como
  o Napper publicam). Servem de ponto de partida, não de regra.
- Modelo de dois processos (pressão de sono + relógio biológico), aplicado a
  bebês em PLOS Comp. Biology 2024: a pressão sobe e desce rápido e o relógio
  é fraco nos primeiros meses. Por isso a previsão aprende com o próprio bebê
  e antes de 8 semanas é só referência.
- Horas de sono em 24 h: NSF (0–3 meses: 14–17 h) e consenso da AASM 2016,
  endossado pela AAP (4–12 meses: 12–16 h; 1–2 anos: 11–14 h).
- Variação grande entre bebês (Iglowstein 2003, Galland 2012): comparar com
  ela mesma pesa mais que comparar com a tabela, e o tom é calmo (Basis/Durham).
- Consolidação da noite (Henderson 2010): o maior trecho da noite é o que se
  acompanha.

Tudo é recalculado a partir dos registros crus: corrigir um horário antigo
corrige a previsão. Nada aqui é orientação médica.
"""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, tzinfo
from typing import Any

MIN = 60_000
HORA = 60 * MIN
DIA = 24 * HORA

#: (idade em semanas até, janela mínima, janela máxima) em minutos.
JANELAS = (
    (4, 35, 60),
    (12, 60, 90),
    (17, 75, 120),
    (21, 90, 150),
    (30, 120, 180),
    (43, 150, 210),
    (61, 180, 240),
    (104, 240, 360),
)
JANELA_SEM_IDADE = (60, 120)

#: Onde cai cada janela dentro da faixa da idade: a primeira do dia é a mais
#: curta, a última (antes da noite) a mais longa.
FRACAO = {"primeira": 0.3, "meio": 0.55, "ultima": 0.85}

SONECA_CURTA = 40 * MIN          # menos que isso é "um ciclo só"
DIAS_APRENDIZADO = 14            # olha no máximo as últimas 2 semanas
MEIA_VIDA_DIAS = 4.0             # registro de 4 dias atrás vale metade
META_CALIBRACAO = 7              # dias com registro para "ajustado"
VIRADA_DO_DIA_H = 6              # o "dia do bebê" começa às 6h, não à meia-noite


# ----------------------------------------------------------------- idade
def idade_semanas(nascimento: str | None, gestacao: int | None, hoje: date) -> float | None:
    """Idade em semanas; corrigida se nasceu antes de 37 semanas (até 2 anos)."""
    if not nascimento:
        return None
    try:
        n = date.fromisoformat(nascimento)
    except ValueError:
        return None
    dias = (hoje - n).days
    if dias < 0:
        return None
    if gestacao and 22 <= gestacao < 37 and dias < 730:
        dias -= (40 - gestacao) * 7
    return max(0.0, dias / 7)


def janela_idade(semanas: float | None) -> tuple[int, int]:
    if semanas is None:
        return JANELA_SEM_IDADE
    for ate, lo, hi in JANELAS:
        if semanas < ate:
            return lo, hi
    return JANELAS[-1][1], JANELAS[-1][2]


def faixa_total_horas(semanas: float | None) -> tuple[int, int] | None:
    if semanas is None:
        return None
    if semanas < 17:
        return 14, 17
    if semanas < 52:
        return 12, 16
    if semanas < 104:
        return 11, 14
    return 10, 13


def soneca_tipica_idade(semanas: float | None) -> int:
    if semanas is None or semanas < 12:
        return 60
    if semanas < 30:
        return 75
    return 90


def limite_soneca(semanas: float | None) -> int:
    """Soneca aberta além disso quase sempre é "esqueceu de marcar"."""
    return 4 * HORA if semanas is None or semanas < 12 else 3 * HORA


LIMITE_NOITE = 14 * HORA


def soneca_max_idade(semanas: float | None) -> int:
    """Até quanto uma soneca do dia vai antes do aviso de acordar (min).

    Soneca longa demais rouba sono da noite e, no recém-nascido, atrasa a
    mamada. Consenso prático: ~2h30 até 3 meses, ~2 h depois.
    """
    return 150 if semanas is None or semanas < 12 else 120


# ------------------------------------------------------------ hora local
def _local(ms: int, tz: tzinfo) -> datetime:
    return datetime.fromtimestamp(ms / 1000, tz)


def _hora_dec(ms: int, tz: tzinfo) -> float:
    d = _local(ms, tz)
    return d.hour + d.minute / 60


def dia_bebe(ms: int, tz: tzinfo) -> date:
    """O dia vai das 6h às 6h: a noite pertence ao dia em que começou."""
    return (_local(ms, tz) - timedelta(hours=VIRADA_DO_DIA_H)).date()


def _ms(d: datetime) -> int:
    return int(d.timestamp() * 1000)


def _min_desde_meio_dia(ms: int, tz: tzinfo) -> float:
    """Minutos desde 12h (20h → 480, 1h → 780): evita a virada da meia-noite."""
    h = _hora_dec(ms, tz)
    return ((h - 12) % 24) * 60


# --------------------------------------------------------- classificação
def segmentos(
    events: list[dict[str, Any]], active: dict[str, Any] | None, agora: int,
    tz: tzinfo, semanas: float | None,
) -> list[dict[str, Any]]:
    """Sonos em ordem, marcados como noite/soneca e suspeitos (esquecimento)."""
    segs = [
        {"ts": int(e["ts"]), "end": int(e["end"]), "aberto": False, "id": e.get("id")}
        for e in events
        if e.get("type") == "sleep" and e.get("end") is not None and e["end"] >= e["ts"]
    ]
    if active:
        ini = int(active["start"])
        segs.append({"ts": ini, "end": max(agora, ini), "aberto": True, "id": None})
    segs.sort(key=lambda s: s["ts"])

    for s in segs:
        h = _hora_dec(s["ts"], tz)
        dur = s["end"] - s["ts"]
        # Começou depois das 18h e passou das 22h: já é a noite (20:34 → 23:10).
        dez_da_noite = _ms(datetime.combine(_local(s["ts"], tz).date(), time(22, 0), tz))
        s["noite"] = h >= 22 or h < 6 or (h >= 17.5 and dur >= 3 * HORA) or (h >= 18 and s["end"] >= dez_da_noite)
    # Encadeia: quem começa depois das 18h e é seguido de perto por noite é
    # noite (ela dormiu às 19h30, acordou às 21h e voltou a dormir).
    for i in range(len(segs) - 2, -1, -1):
        s, prox = segs[i], segs[i + 1]
        if not s["noite"] and prox["noite"] and _hora_dec(s["ts"], tz) >= 18 and prox["ts"] - s["end"] <= 90 * MIN:
            s["noite"] = True
    # Volta a dormir logo cedo depois da noite: ainda é noite.
    for i in range(1, len(segs)):
        s, ant = segs[i], segs[i - 1]
        if not s["noite"] and ant["noite"] and 6 <= _hora_dec(s["ts"], tz) < 8 and s["ts"] - ant["end"] <= 45 * MIN:
            s["noite"] = True
    # Enquanto está aberto, o sono que começou à noite já conta como noite.
    for s in segs:
        if s["aberto"] and not s["noite"]:
            h = _hora_dec(s["ts"], tz)
            s["noite"] = h >= 18 or h < 6
        dur = s["end"] - s["ts"]
        s["suspeito"] = dur > (LIMITE_NOITE if s["noite"] else limite_soneca(semanas))
        s["dia"] = dia_bebe(s["ts"], tz)
    return segs


# --------------------------------------------------------------- medianas
def _mediana(pares: list[tuple[float, float]]) -> float | None:
    pares = sorted(p for p in pares if p[1] > 0)
    if not pares:
        return None
    total = sum(w for _, w in pares)
    acc = 0.0
    for v, w in pares:
        acc += w
        if acc >= total / 2:
            return v
    return pares[-1][0]


def _peso(ts: int, agora: int) -> float:
    return 0.5 ** (max(0, agora - ts) / DIA / MEIA_VIDA_DIAS)


def _amostras(segs: list[dict[str, Any]], agora: int) -> list[dict[str, Any]]:
    """Cada intervalo acordado entre dois sonos vira uma amostra de janela."""
    out = []
    corte = agora - DIAS_APRENDIZADO * DIA
    for ant, cur in zip(segs, segs[1:]):
        if cur["ts"] < corte or ant["aberto"]:
            continue
        gap = cur["ts"] - ant["end"]
        if not 10 * MIN <= gap <= 8 * HORA:
            continue
        if ant["suspeito"] or cur["suspeito"]:
            continue
        if ant["noite"] and cur["noite"]:
            continue  # despertar da madrugada não é janela
        cat = "primeira" if ant["noite"] else ("ultima" if cur["noite"] else "meio")
        boa = cur["noite"] or cur["aberto"] or (cur["end"] - cur["ts"]) >= SONECA_CURTA
        out.append({"cat": cat, "min": gap / MIN, "peso": _peso(cur["ts"], agora) * (1 if boa else 0.4)})
    return out


def _estimar(cat: str, amostras: list[dict[str, Any]], lo: int, hi: int) -> dict[str, float]:
    """Mistura a faixa da idade com o que ela tem mostrado (mais dados, mais ela)."""
    prior = lo + FRACAO[cat] * (hi - lo)
    proprias = [(a["min"], a["peso"]) for a in amostras if a["cat"] == cat]
    n = sum(w for _, w in proprias)
    pessoal = _mediana(proprias) if n >= 1.5 else None
    if pessoal is None and amostras:
        # Pouco desta categoria: usa todas, convertidas pela razão entre as
        # janelas típicas de cada tipo (ex.: a do meio ~1,15x a primeira).
        def tipica(c: str) -> float:
            return lo + FRACAO[c] * (hi - lo)
        todas = [(a["min"] * tipica(cat) / tipica(a["cat"]), a["peso"] * 0.5) for a in amostras]
        pessoal = _mediana(todas)
        n = sum(w for _, w in todas)
        proprias = todas
    if pessoal is None:
        return {"min": prior, "k": 0.0, "mad": 15.0}
    k = min(0.9, n / (n + 2.5))
    est = k * pessoal + (1 - k) * prior
    est = max(lo * 0.8, min(hi * 1.25, est))
    mad = _mediana([(abs(v - pessoal), w) for v, w in proprias]) or 10.0
    return {"min": est, "k": k, "mad": mad}


def _hora_tipica_noite(segs: list[dict[str, Any]], agora: int, tz: tzinfo, semanas: float | None) -> tuple[float, float]:
    """Hora em que a noite costuma começar (min desde 12h) e quanto confiar."""
    prior = (20.5 if semanas is not None and semanas < 12 else 19.5) * 60 - 12 * 60
    inicios = []
    corte = agora - DIAS_APRENDIZADO * DIA
    for i, s in enumerate(segs):
        if not s["noite"] or s["ts"] < corte or s["suspeito"]:
            continue
        ant = segs[i - 1] if i else None
        if ant is None or not ant["noite"] or s["ts"] - ant["end"] > 3 * HORA:
            inicios.append((_min_desde_meio_dia(s["ts"], tz), _peso(s["ts"], agora)))
    n = sum(w for _, w in inicios)
    if not inicios:
        return prior, 0.0
    k = min(0.9, n / (n + 2.5))
    return k * _mediana(inicios) + (1 - k) * prior, k


def _no_dia(dia: date, min_desde_meio_dia: float, tz: tzinfo) -> int:
    base = datetime.combine(dia, time(12, 0), tz)
    return _ms(base + timedelta(minutes=min_desde_meio_dia))


def _sobrepoe(a0: int, a1: int, b0: int, b1: int) -> int:
    return max(0, min(a1, b1) - max(a0, b0))


# --------------------------------------------------------------- avaliação
def _resumo_dias(segs: list[dict[str, Any]]) -> dict[date, dict[str, Any]]:
    dias: dict[date, dict[str, Any]] = {}
    for s in segs:
        if s["suspeito"]:
            continue
        d = dias.setdefault(s["dia"], {"total": 0, "sonecas": 0, "sonecas_ms": 0, "noite": [], "n": 0})
        dur = s["end"] - s["ts"]
        d["total"] += dur
        d["n"] += 1
        if s["noite"]:
            d["noite"].append(s)
        else:
            d["sonecas"] += 1
            d["sonecas_ms"] += dur
    for d in dias.values():
        n = d["noite"]
        d["noite_ms"] = sum(s["end"] - s["ts"] for s in n)
        d["despertares"] = max(0, len(n) - 1)
        d["maior_trecho"] = max((s["end"] - s["ts"] for s in n), default=0)
    return dias


def _avaliar(segs, agora, tz, semanas, hoje_bebe) -> dict[str, Any]:
    faixa = faixa_total_horas(semanas)
    total_24h = sum(_sobrepoe(s["ts"], s["end"], agora - DIA, agora) for s in segs if not s["suspeito"])
    dias = _resumo_dias(segs)
    completos = sorted(
        (d for d in dias if d < hoje_bebe and d >= hoje_bebe - timedelta(days=7) and dias[d]["n"] >= 2),
        reverse=True,
    )
    media = (sum(dias[d]["total"] for d in completos) / len(completos)) if len(completos) >= 3 else None
    ontem = hoje_bebe - timedelta(days=1)
    noite = dias.get(ontem)
    anteriores = [dias[d] for d in completos if d != ontem and dias[d]["noite"]]
    media_desp = (sum(d["despertares"] for d in anteriores) / len(anteriores)) if len(anteriores) >= 3 else None
    media_trecho = (sum(d["maior_trecho"] for d in anteriores) / len(anteriores)) if len(anteriores) >= 3 else None
    hoje = dias.get(hoje_bebe, {"sonecas": 0, "sonecas_ms": 0})
    media_sonecas = (sum(dias[d]["sonecas_ms"] for d in completos) / len(completos)) if len(completos) >= 3 else None

    msgs: list[dict[str, str]] = []
    if semanas is not None and semanas < 8:
        msgs.append({"nivel": "info", "texto": "Até 8 semanas o ritmo ainda está se formando: as janelas são só uma referência."})
    if faixa and len(completos) >= 3:
        ult3 = [dias[d]["total"] / HORA for d in completos[:3]]
        if all(t < faixa[0] - 0.5 for t in ult3):
            msgs.append({"nivel": "atencao", "texto": f"Nos últimos 3 dias o sono ficou abaixo da referência para a idade ({faixa[0]}–{faixa[1]} h). Cada bebê é diferente; se continuar, vale comentar com o pediatra."})
        elif all(t > faixa[1] + 0.5 for t in ult3):
            msgs.append({"nivel": "atencao", "texto": f"Nos últimos 3 dias o sono ficou acima da referência para a idade ({faixa[0]}–{faixa[1]} h). Cada bebê é diferente; se continuar, vale comentar com o pediatra."})
    if media and total_24h:
        dif = (total_24h - media) / media
        if abs(dif) >= 0.2:
            msgs.append({"nivel": "info", "texto": f"Nas últimas 24 horas dormiu {abs(dif) * 100:.0f}% {'menos' if dif < 0 else 'mais'} que a média dos últimos 7 dias."})
    if noite and noite["noite"] and media_desp is not None and noite["despertares"] >= media_desp + 1.5:
        msgs.append({"nivel": "info", "texto": f"Noite mais agitada que de costume ({noite['despertares']} despertares; costuma ser {media_desp:.0f})."})

    return {
        "total_24h_ms": total_24h,
        "faixa_horas": list(faixa) if faixa else None,
        "media_7d_ms": media,
        "dias_completos": len(completos),
        "ultima_noite": {
            "total_ms": noite["noite_ms"],
            "despertares": noite["despertares"],
            "maior_trecho_ms": noite["maior_trecho"],
            "media_despertares": media_desp,
            "media_maior_trecho_ms": media_trecho,
        } if noite and noite["noite"] else None,
        "hoje": {"sonecas": hoje["sonecas"], "sonecas_ms": hoje["sonecas_ms"]},
        "media_sonecas_ms": media_sonecas,
        "mensagens": msgs,
    }


# ------------------------------------------------------- hora de acordar
def _hhmm(v: str | None) -> time | None:
    try:
        h, m = (int(x) for x in (v or "").split(":"))
        return time(h, m)
    except (ValueError, TypeError):
        return None


def _hora_de_acordar(aberto, segs, amostras, agora, tz, semanas, lo, hi, soneca_max_min, manha) -> dict[str, Any]:
    """Até quando deixar dormir.

    - Noite: não acorda. Só se houver uma hora de acordar de manhã escolhida.
    - Soneca: limite pela idade (ou o escolhido) e, a partir de 8 semanas,
      a tempo de caber a última janela acordada antes da hora da noite.
    """
    vazio = {"acordar_ate": None, "acordar_motivo": None, "acordar_cap_min": None, "acordar_hora_dormir": None}
    desde = aberto["ts"]
    if aberto["noite"]:
        t = _hhmm(manha)
        if t is None:
            return vazio
        alvo = datetime.combine(_local(desde, tz).date(), t, tz)
        if _ms(alvo) <= desde + 30 * MIN:
            alvo += timedelta(days=1)
        if _ms(alvo) - desde > LIMITE_NOITE:
            return vazio
        return {**vazio, "acordar_ate": _ms(alvo), "acordar_motivo": "manha"}
    if soneca_max_min is None:
        return vazio
    cap = int(soneca_max_min) or soneca_max_idade(semanas)
    ate, motivo, dormir = desde + cap * MIN, "limite", None
    if semanas is not None and semanas >= 8:
        noite_tip, _k = _hora_tipica_noite(segs, agora, tz, semanas)
        noite = _no_dia(dia_bebe(desde, tz), noite_tip, tz)
        por_noite = int(noite - _estimar("ultima", amostras, lo, hi)["min"] * MIN)
        if desde + 20 * MIN <= por_noite < ate:
            ate, motivo, dormir = por_noite, "noite", noite
    return {"acordar_ate": int(ate), "acordar_motivo": motivo, "acordar_cap_min": cap, "acordar_hora_dormir": dormir}


# --------------------------------------------------------------- o plano
def plano_sono(
    events: list[dict[str, Any]],
    active_sleep: dict[str, Any] | None,
    agora: int,
    tz: tzinfo,
    nascimento: str | None = None,
    gestacao: int | None = None,
    preparar_min: int = 15,
    soneca_max_min: int | None = 0,
    manha: str | None = None,
) -> dict[str, Any]:
    """Tudo que o card e os avisos precisam saber sobre o sono agora.

    `soneca_max_min`: limite da soneca para o aviso de acordar (0 = pela
    idade; None = não avisar). `manha`: "HH:MM" para acordar de manhã.
    """
    hoje_local = _local(agora, tz).date()
    semanas = idade_semanas(nascimento, gestacao, hoje_local)
    lo, hi = janela_idade(semanas)
    segs = segmentos(events, active_sleep, agora, tz, semanas)
    amostras = _amostras(segs, agora)
    hoje_bebe = dia_bebe(agora, tz)

    dias_com_registro = {
        s["dia"] for s in segs
        if not s["aberto"] and s["dia"] >= hoje_bebe - timedelta(days=META_CALIBRACAO)
    }
    contagem = {d: 0 for d in dias_com_registro}
    for s in segs:
        if not s["aberto"] and s["dia"] in contagem:
            contagem[s["dia"]] += 1
    dias_ok = min(META_CALIBRACAO, sum(1 for n in contagem.values() if n >= 2))
    estado_cal = "calibrando" if dias_ok < 3 else ("aprendendo" if dias_ok < META_CALIBRACAO else "ajustado")
    if estado_cal == "calibrando":
        amostras = []  # menos de 3 dias: vale só a idade (é o que o card diz)

    noite_tip, k_noite = _hora_tipica_noite(segs, agora, tz, semanas)
    sonecas = [(s["end"] - s["ts"], _peso(s["ts"], agora)) for s in segs
               if not s["noite"] and not s["aberto"] and not s["suspeito"] and s["ts"] >= agora - DIAS_APRENDIZADO * DIA]
    sonecas_boas = [(d, w) for d, w in sonecas if d >= SONECA_CURTA]
    soneca_tip = (_mediana(sonecas_boas) / MIN) if len(sonecas_boas) >= 3 else soneca_tipica_idade(semanas)

    plano: dict[str, Any] = {
        "idade_semanas": round(semanas, 1) if semanas is not None else None,
        "janela_idade_min": [lo, hi],
        "jovem": semanas is not None and semanas < 8,
        "calibracao": {"dias": dias_ok, "meta": META_CALIBRACAO, "estado": estado_cal},
        "soneca_tipica_min": round(soneca_tip),
        "estado": "sem_dados",
        "acordou_em": None,
        "proxima": None,
        "hora_dormir": None,
        "dormindo": None,
        "avaliacao": _avaliar(segs, agora, tz, semanas, hoje_bebe),
        # Quais registros contam como noite (o resto é soneca), para o histórico do card usar a mesma regra.
        "noite_ids": [s["id"] for s in segs if s["noite"] and s["id"] and s["ts"] >= agora - 35 * DIA],
    }

    aberto = segs[-1] if segs and segs[-1]["aberto"] else None
    if aberto:
        plano["estado"] = "dormindo_noite" if aberto["noite"] else "dormindo_soneca"
        plano["dormindo"] = {
            "desde": aberto["ts"],
            "tipo": "noite" if aberto["noite"] else "soneca",
            "suspeito": aberto["suspeito"],
            "limite_ms": LIMITE_NOITE if aberto["noite"] else limite_soneca(semanas),
            **_hora_de_acordar(aberto, segs, amostras, agora, tz, semanas, lo, hi, soneca_max_min, manha),
        }
        return plano

    fechados = [s for s in segs if not s["aberto"]]
    if not fechados:
        return plano
    ultimo = fechados[-1]
    acordou = ultimo["end"]
    if agora - acordou > 8 * HORA:
        return plano  # faltou registrar algum sono: melhor não chutar
    plano["estado"] = "acordada"
    plano["acordou_em"] = acordou

    # Hora típica da noite no dia de hoje do bebê.
    dia_ref = dia_bebe(acordou, tz)
    noite_hoje = _no_dia(dia_ref, noite_tip, tz)

    # Acordou depois da hora em que a noite costuma começar: é a noite, mesmo
    # que o sono anterior tenha sido curto. Nunca mostrar janela que já passou.
    noturna = ultimo["noite"] and (_hora_dec(acordou, tz) >= 18 or _hora_dec(acordou, tz) < 6)
    if not ultimo["noite"] and _hora_dec(acordou, tz) >= 18 and acordou >= noite_hoje:
        noturna = True
    if ultimo["noite"] or noturna:
        cat = "primeira"
    else:
        e_ult = _estimar("ultima", amostras, lo, hi)
        cat = "ultima" if acordou + e_ult["min"] * MIN >= noite_hoje - 40 * MIN else "meio"
    est = _estimar(cat, amostras, lo, hi)
    minutos = est["min"]
    if not ultimo["noite"] and (ultimo["end"] - ultimo["ts"]) < SONECA_CURTA:
        minutos *= 0.85  # soneca curta: o cansaço volta mais cedo
    centro = acordou + minutos * MIN
    tipo = "noite" if cat == "ultima" else "soneca"
    if tipo == "noite":
        # Pouco sono de dia: a noite pode começar mais cedo.
        av = plano["avaliacao"]
        if av["media_sonecas_ms"] and av["hoje"]["sonecas_ms"] < 0.7 * av["media_sonecas_ms"]:
            centro -= 20 * MIN
        centro = max(noite_hoje - 45 * MIN, min(noite_hoje + 30 * MIN, centro))
    meia = 15.0 if est["k"] < 0.5 else max(8.0, min(20.0, 5 + 0.5 * est["mad"]))
    inicio = int(centro - meia * MIN)
    fim = int(centro + meia * MIN)
    preparar = inicio - int(preparar_min) * MIN
    status = "cedo" if agora < preparar else "preparar" if agora < inicio else "janela" if agora <= fim else "passou"
    plano["proxima"] = {
        "tipo": tipo,
        "categoria": cat,
        "inicio": inicio,
        "fim": fim,
        "preparar": preparar,
        "janela_min": round(minutos),
        "confianca": round(est["k"], 2),
        "status": status,
        "noturna": noturna,
    }
    plano["hora_dormir"] = int(centro) if tipo == "noite" else noite_hoje
    return plano
