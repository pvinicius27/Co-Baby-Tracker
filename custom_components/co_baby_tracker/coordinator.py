"""Núcleo de dados do Co-Baby Tracker: guarda os eventos e deriva o estado atual.

Tudo fica em `.storage` (nativo do HA, entra no backup) — sem banco externo,
sem nuvem. A classe é um DataUpdateCoordinator sem polling: as ações alteram
o histórico e empurram o novo estado para os sensores via async_set_updated_data.
"""

from __future__ import annotations

import logging
import time
import uuid
from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_track_point_in_utc_time
from homeassistant.helpers.storage import Store
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt as dt_util

from .const import (
    ACCENTS,
    CONF_ACCENT,
    CONF_BABY_NAME,
    CONF_BIRTH_DATE,
    CONF_DIAPER_ALERT_HOURS,
    CONF_DIAPERS,
    CONF_FEED_ALERT_HOURS,
    CONF_GESTATION_WEEKS,
    CONF_MORNING_WAKE,
    CONF_NAP_CAP_MIN,
    CONF_NAP_WAKE,
    CONF_NIGHT_FEED_HOURS,
    CONF_NIGHT_FEED_WAKE,
    CONF_NOTIFY_SERVICE,
    CONF_NOTIFY_SERVICES,
    CONF_PUMP_HOURS,
    CONF_PUMP_NOTIFY,
    CONF_SLEEP_NOTIFY,
    CONF_SLEEP_PREP_MIN,
    CONF_BURP_MIN,
    CONF_CREATED,
    CONF_ENTITY_PREFIX,
    CONF_STOCK_SHARED,
    CONF_STORAGE_KEY,
    ENTITY_PREFIX_BASE,
    DEFAULT_ACCENT,
    DEFAULT_SLEEP_PREP_MIN,
    DEFAULT_BURP_MIN,
    DEFAULT_BABY_NAME,
    DEFAULT_DIAPER_ALERT_HOURS,
    DEFAULT_FEED_ALERT_HOURS,
    DEFAULT_NIGHT_FEED_HOURS,
    DEFAULT_PUMP_HOURS,
    DIAPER_TYPES,
    DOMAIN,
    EVENT_DIAPER,
    EVENT_FEED,
    EVENT_MEASURE,
    EVENT_MED,
    EVENT_PUMP,
    EVENT_SLEEP,
    METHOD_BOTTLE,
    METHOD_BREAST,
    METHODS,
    SIDES,
    MODO_DEV,
    STORAGE_KEY,
    STORAGE_VERSION,
)
from .logic import (
    InvalidValue,
    PAUSA_ESQUECIDA_MS,
    apply_changes,
    derive,
    feed_add_complement,
    feed_close_event,
    feed_fim,
    feed_split_complement,
    feed_pause,
    feed_paused_since,
    feed_reopen,
    feed_resume,
    norm_active_feed,
    normalize_dose,
    normalize_height,
    normalize_med_name,
    normalize_med_unit,
    normalize_ml,
    normalize_note,
    normalize_weight,
    plan_feed_toggle,
    recuar_inicio,
    separar_sono_mamada,
    validar_passado,
)
from . import avisos as avisos_mod
from . import bebes as bebes_mod
from . import compras as compras_mod
from . import fraldas
from . import perguntas as perguntas_mod
from . import vacinas as vacinas_mod
from .importar import ler_exportacao
from .sono import plano_sono

if TYPE_CHECKING:
    from .familia import Familia

_LOGGER = logging.getLogger(__name__)


def _now_ms() -> int:
    """Epoch em milissegundos (UTC)."""
    return int(time.time() * 1000)


def _is_today(ts_ms: int) -> bool:
    """True se o timestamp cai no dia de hoje, no fuso do Home Assistant."""
    local = dt_util.as_local(dt_util.utc_from_timestamp(ts_ms / 1000))
    return local.date() == dt_util.now().date()


def _day_start_ms() -> int:
    return int(dt_util.start_of_local_day().timestamp() * 1000)


def _tz():
    get = getattr(dt_util, "get_default_time_zone", None)
    return get() if get else dt_util.DEFAULT_TIME_ZONE


def _hora(ms: int) -> str:
    return dt_util.as_local(dt_util.utc_from_timestamp(ms / 1000)).strftime("%H:%M")


class BabyCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """Mantém o histórico de eventos e o estado derivado do bebê."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, familia: Familia) -> None:
        super().__init__(hass, _LOGGER, name=DOMAIN, update_interval=None)
        self.entry = entry
        self.familia = familia
        # Cada bebê no seu arquivo; o primeiro (e toda instalação antiga) no de sempre.
        self._storage_key = entry.data.get(CONF_STORAGE_KEY) or STORAGE_KEY
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, self._storage_key)
        self._events: list[dict[str, Any]] = []
        self._active_feed: dict[str, Any] | None = None
        self._active_sleep: dict[str, Any] | None = None
        # Avisos já enviados (chave -> quando). Fica no .storage: reiniciar o
        # HA não repete aviso.
        self._enviados: dict[str, int] = {}
        # Perguntas para o médico (lista própria, fora do histórico de registros).
        self._questions: list[dict[str, Any]] = []
        self._vaccines: list[dict[str, Any]] = []
        # Estoque de fraldas: pacotes que entraram e contagens (lista própria, fora dos registros).
        self._stock: list[dict[str, Any]] = []
        # Compras de fralda (CoFinance pendentes/aceitas/de antes); e desde quando avisar as novas.
        # Com dois ou mais bebês, as compras passam a ser da família (ver _compras); estas ficam como estavam.
        self._compras_own: list[dict[str, Any]] = []
        self._cofinance_desde_own: int | None = None
        self._cancelar_timer = None
        self._cancelar_pausa = None

    # ------------------------------------------------------------------ opções
    @property
    def _opts(self) -> dict[str, Any]:
        """Config atual (options sobrepõem data)."""
        return {**self.entry.data, **self.entry.options}

    # -------------------------------------------------------------- vários bebês
    @property
    def entity_prefix(self) -> str:
        return self.entry.data.get(CONF_ENTITY_PREFIX) or ENTITY_PREFIX_BASE

    @property
    def primeiro(self) -> bool:
        """O bebê de sempre (arquivo e entidades sem nome)."""
        return self._storage_key == STORAGE_KEY

    @property
    def criado_em(self) -> int:
        return int(self.entry.data.get(CONF_CREATED) or 0)

    @property
    def estoque_compartilhado(self) -> bool:
        return bool(self._opts.get(CONF_STOCK_SHARED, False))

    @property
    def _usa_familia(self) -> bool:
        return self.estoque_compartilhado or self.familia.varios

    @property
    def _estoque(self) -> list[dict[str, Any]]:
        """Pacotes que este bebê usa: os da família (compartilhado) ou os dele."""
        return self.familia.stock if self.estoque_compartilhado else self._stock

    @_estoque.setter
    def _estoque(self, valor: list[dict[str, Any]]) -> None:
        if self.estoque_compartilhado:
            self.familia.stock = valor
        else:
            self._stock = valor

    @property
    def _compras(self) -> list[dict[str, Any]]:
        """Compras de fralda: da família quando há dois ou mais bebês (uma compra entra uma vez só)."""
        return self.familia.compras if self.familia.varios else self._compras_own

    @_compras.setter
    def _compras(self, valor: list[dict[str, Any]]) -> None:
        if self.familia.varios:
            self.familia.compras = valor
        else:
            self._compras_own = valor

    @property
    def _cofinance_desde(self) -> int | None:
        return self.familia.cofinance_desde if self.familia.varios else self._cofinance_desde_own

    @_cofinance_desde.setter
    def _cofinance_desde(self, valor: int | None) -> None:
        if self.familia.varios:
            self.familia.cofinance_desde = valor
        else:
            self._cofinance_desde_own = valor

    @property
    def _modelos_proprios(self) -> list[dict[str, Any]]:
        try:
            return fraldas.normalizar_modelos(self._opts.get(CONF_DIAPERS) or [])
        except InvalidValue:
            return []

    def _modelos_compra(self) -> list[dict[str, Any]]:
        return self.familia.modelos_para_compras() if self.familia.varios else self.diaper_models

    @property
    def feed_alert_hours(self) -> float:
        return float(self._opts.get(CONF_FEED_ALERT_HOURS, DEFAULT_FEED_ALERT_HOURS))

    @property
    def diaper_alert_hours(self) -> float:
        return float(self._opts.get(CONF_DIAPER_ALERT_HOURS, DEFAULT_DIAPER_ALERT_HOURS))

    @property
    def pump_hours(self) -> float:
        return float(self._opts.get(CONF_PUMP_HOURS, DEFAULT_PUMP_HOURS))

    @property
    def notify_service(self) -> str | None:
        svc = self._opts.get(CONF_NOTIFY_SERVICE)
        return svc or None

    @property
    def notify_services(self) -> list[str]:
        """Celulares que recebem os avisos (a lista nova vale mais que o campo antigo)."""
        o = self._opts
        if CONF_NOTIFY_SERVICES in o:
            lista = o.get(CONF_NOTIFY_SERVICES) or []
        else:
            lista = [self.notify_service] if self.notify_service else []
        return [s for s in lista if isinstance(s, str) and s.startswith("notify.")]

    @property
    def gestation_weeks(self) -> int | None:
        v = self._opts.get(CONF_GESTATION_WEEKS)
        return int(v) if v else None

    @property
    def diaper_models(self) -> list[dict[str, Any]]:
        """Modelos de fralda que este bebê usa: os da família (estoque compartilhado) ou os dele."""
        return self.familia.models if self.estoque_compartilhado else self._modelos_proprios

    @property
    def sleep_prep_minutes(self) -> int:
        return int(self._opts.get(CONF_SLEEP_PREP_MIN, DEFAULT_SLEEP_PREP_MIN))

    @property
    def baby_name(self) -> str:
        return self._opts.get(CONF_BABY_NAME) or DEFAULT_BABY_NAME

    def settings(self) -> dict[str, Any]:
        o = self._opts
        accent = o.get(CONF_ACCENT, DEFAULT_ACCENT)
        return {
            CONF_BABY_NAME: self.baby_name,
            CONF_BIRTH_DATE: o.get(CONF_BIRTH_DATE) or None,
            CONF_ACCENT: accent if accent in ACCENTS else DEFAULT_ACCENT,
            CONF_FEED_ALERT_HOURS: self.feed_alert_hours,
            CONF_DIAPER_ALERT_HOURS: self.diaper_alert_hours,
            CONF_PUMP_HOURS: self.pump_hours,
            CONF_NOTIFY_SERVICE: self.notify_service or "",
            CONF_NOTIFY_SERVICES: self.notify_services,
            CONF_GESTATION_WEEKS: self.gestation_weeks,
            CONF_SLEEP_NOTIFY: bool(o.get(CONF_SLEEP_NOTIFY, True)),
            CONF_SLEEP_PREP_MIN: self.sleep_prep_minutes,
            CONF_BURP_MIN: int(o.get(CONF_BURP_MIN, DEFAULT_BURP_MIN)),
            CONF_NAP_CAP_MIN: int(o.get(CONF_NAP_CAP_MIN, 0) or 0),
            CONF_NAP_WAKE: bool(o.get(CONF_NAP_WAKE, True)),
            CONF_MORNING_WAKE: o.get(CONF_MORNING_WAKE) or "",
            CONF_NIGHT_FEED_WAKE: bool(o.get(CONF_NIGHT_FEED_WAKE, False)),
            CONF_NIGHT_FEED_HOURS: float(o.get(CONF_NIGHT_FEED_HOURS) or DEFAULT_NIGHT_FEED_HOURS),
            CONF_PUMP_NOTIFY: bool(o.get(CONF_PUMP_NOTIFY, False)),
            CONF_DIAPERS: self.diaper_models,
            CONF_STOCK_SHARED: self.estoque_compartilhado,
        }

    # --------------------------------------------------------------- ciclo de vida
    async def async_load(self) -> None:
        """Carrega o histórico do disco e publica o primeiro estado."""
        stored = await self._store.async_load() or {}
        self._events = stored.get("events", [])
        self._active_feed = norm_active_feed(stored.get("active_feed"))
        self._active_sleep = stored.get("active_sleep")
        self._enviados = dict(stored.get("notified") or {})
        self._questions = perguntas_mod.normalizar_lista(stored.get("questions"))
        self._vaccines = vacinas_mod.normalizar_lista(stored.get("vaccines"))
        self._stock = fraldas.normalizar_estoque(stored.get("stock"))
        self._compras_own = compras_mod.normalizar_lista(stored.get("purchases"))
        self._cofinance_desde_own = stored.get("cofinance_since")
        if self._separar_sono_mamada():
            await self._save()
        self.async_set_updated_data(self._compute())
        self._processar_avisos()
        self._agendar_pausa()

    async def _save(self) -> None:
        await self._store.async_save(
            {
                "events": self._events,
                "active_feed": self._active_feed,
                "active_sleep": self._active_sleep,
                "notified": self._enviados,
                "questions": self._questions,
                "vaccines": self._vaccines,
                "stock": self._stock,
                "purchases": self._compras_own,
                "cofinance_since": self._cofinance_desde_own,
            }
        )
        if self._usa_familia:
            await self.familia.salvar()

    async def _commit(self) -> None:
        """Persiste e republica o estado derivado."""
        self._separar_sono_mamada()
        await self._save()
        self.async_set_updated_data(self._compute())
        self._processar_avisos()
        self._agendar_pausa()
        self.familia.atualizar(exceto=self)  # estoque comum e a situação deste bebê na tela dos outros

    def _separar_sono_mamada(self) -> bool:
        """Rede de segurança: se sono e mamada ficaram ligados juntos (versão
        antiga, desfazer, atalho), o que começou primeiro termina no início do
        outro, marcado. Devolve True se corrigiu algo."""
        r = separar_sono_mamada(self._active_feed, self._active_sleep)
        if r is None:
            return False
        for ev in (r["feed_event"], r["sleep_event"]):
            if ev:
                self._add(ev)
        self._active_feed = r["active_feed"]
        self._active_sleep = r["active_sleep"]
        _LOGGER.info("Sono e mamada estavam ligados juntos; corrigido automaticamente")
        return True

    # -------------------------------------------------- pausa esquecida
    @callback
    def _agendar_pausa(self) -> None:
        """Mamada pausada: marca a hora em que ela termina sozinha."""
        if self._cancelar_pausa:
            self._cancelar_pausa()
            self._cancelar_pausa = None
        desde = feed_paused_since(self._active_feed)
        if desde is None:
            return
        vence = desde + PAUSA_ESQUECIDA_MS
        if vence <= _now_ms():
            self.hass.async_create_task(self._encerrar_pausa_esquecida())
            return
        self._cancelar_pausa = async_track_point_in_utc_time(
            self.hass, self._ao_vencer_pausa, dt_util.utc_from_timestamp(vence / 1000 + 1)
        )

    @callback
    def _ao_vencer_pausa(self, _quando) -> None:
        self._cancelar_pausa = None
        self.hass.async_create_task(self._encerrar_pausa_esquecida())

    async def _encerrar_pausa_esquecida(self) -> None:
        desde = feed_paused_since(self._active_feed)
        if desde is None or _now_ms() - desde < PAUSA_ESQUECIDA_MS:
            return
        ev = self._close_feed(auto="pausa")
        await self._commit()
        if ev:
            texto = (
                f"{self.baby_name}: a mamada ficou pausada {PAUSA_ESQUECIDA_MS // 60_000} min e foi "
                f"encerrada às {_hora(ev['end'])} ({ev['duration'] // 60} min mamando). "
                "Se ainda estava mamando, corrija no app."
            )
            for svc in self.notify_services:
                self._fire_notify(svc, {"texto": texto, "grupo": "mamada"})

    def async_tick(self) -> None:
        """Recalcula periodicamente (minutos-atrás, atrasos) e notifica se preciso."""
        self.async_set_updated_data(self._compute())
        self._processar_avisos()

    @callback
    def async_parar(self) -> None:
        """Ao descarregar: cancela o aviso agendado."""
        if self._cancelar_timer:
            self._cancelar_timer()
            self._cancelar_timer = None
        if self._cancelar_pausa:
            self._cancelar_pausa()
            self._cancelar_pausa = None

    def _add(self, event: dict[str, Any]) -> dict[str, Any]:
        event = {"id": uuid.uuid4().hex, **event}
        quem = bebes_mod.QUEM.get()
        if quem and "by" not in event:
            event["by"] = quem  # usuário do HA que tocou (quando o HA informa)
        self._events.append(event)
        return event

    def _find(self, event_id: str) -> int:
        for i, e in enumerate(self._events):
            if e.get("id") == event_id:
                return i
        raise InvalidValue("Registro não encontrado (talvez já apagado).")

    # ------------------------------------------------------------------- mamada
    def _close_feed(self, auto: str | None = None) -> dict[str, Any] | None:
        """Grava a mamada em curso. `auto`: por que terminou sem ninguém tocar
        em parar ("pausa" esquecida ou "sono" começou)."""
        if not self._active_feed:
            return None
        ev = feed_close_event(self._active_feed, _now_ms())
        if auto:
            ev["auto"] = auto
        ev = self._add(ev)
        self._active_feed = None
        return ev

    def _close_sleep(self, auto: str | None = None) -> dict[str, Any] | None:
        if not self._active_sleep:
            return None
        start = int(self._active_sleep["start"])
        ev = {"type": EVENT_SLEEP, "ts": start, "end": max(_now_ms(), start)}
        if auto:
            ev["auto"] = auto
        ev = self._add(ev)
        self._active_sleep = None
        return ev

    async def log_sleep(self, ts: Any, end: Any) -> dict[str, Any]:
        """Sono que já passou (esqueceu de tocar em Dormiu)."""
        ini, fim = validar_passado(ts, end, _now_ms())
        if fim is None:
            raise InvalidValue("Informe quando acordou.")
        ev = self._add({"type": EVENT_SLEEP, "ts": ini, "end": fim})
        await self._commit()
        return ev

    async def active_shift(self, kind: str, minutos: Any) -> dict[str, Any]:
        """"Começou antes": leva o início da mamada (ou do sono) em curso para trás, sem passar do registro anterior.
        Se o anterior foi encerrado por este começo (acordou para mamar / dormiu mamando), o fim dele vem junto."""
        if kind not in ("feed", "sleep"):
            raise InvalidValue("Tipo inválido.")
        ativo = self._active_feed if kind == "feed" else self._active_sleep
        if not ativo:
            raise InvalidValue("Nada em curso para corrigir.")
        inicio = int(ativo["start"])
        outro_tipo, motivo = (EVENT_SLEEP, "mamada") if kind == "feed" else (EVENT_FEED, "sono")
        piso, ligado = 0, None
        for i, e in enumerate(self._events):
            fim = feed_fim(e) if e["type"] == EVENT_FEED else int(e.get("end") or e["ts"])
            if e["type"] not in (EVENT_FEED, EVENT_SLEEP) or fim > inicio + 2000:
                continue
            if e["type"] == outro_tipo and e.get("auto") == motivo and abs(fim - inicio) <= 2000:
                ligado = i
                piso = max(piso, int(e["ts"]) + 60_000)
            else:
                piso = max(piso, fim)
        novo, recuo = recuar_inicio(ativo, minutos, piso)
        if ligado is not None:
            self._events[ligado] = apply_changes(self._events[ligado], {"end": int(novo["start"])})
        if kind == "feed":
            self._active_feed = novo
        else:
            self._active_sleep = novo
        await self._commit()
        return {"kind": kind, "start": int(novo["start"]), "recuo_ms": recuo, "ajustou_anterior": ligado is not None}

    def _open_feed(self, side: str, method: str) -> dict[str, Any] | None:
        """Começa a mamada. Mamada e sono nunca juntos: se estava dormindo,
        o sono termina agora (acordou para mamar). Devolve o sono encerrado."""
        sono = self._close_sleep(auto="mamada")
        agora = _now_ms()
        self._active_feed = {"side": side, "start": agora, "method": method, "parts": [], "cur": agora}
        return sono

    async def feed_start(self, side: str, method: str = METHOD_BREAST) -> None:
        """Inicia uma mamada ao vivo (cronômetro). No mesmo lado já em curso não
        faz nada (atalho apertado duas vezes) ou continua, se estava pausada;
        no outro lado, troca (cada lado é uma mamada)."""
        if side not in SIDES:
            raise InvalidValue("Lado inválido.")
        if self._active_feed and self._active_feed.get("side") == side:
            self._active_feed = feed_resume(self._active_feed, _now_ms())
            await self._commit()
            return
        self._close_feed()
        self._open_feed(side, method)
        await self._commit()

    async def feed_pause(self) -> dict[str, Any] | None:
        """Soltou o peito: o tempo para de contar até continuar."""
        if not self._active_feed:
            raise InvalidValue("Nenhuma mamada em curso.")
        self._active_feed = feed_pause(self._active_feed, _now_ms())
        await self._commit()
        return self._active_feed

    async def feed_resume(self) -> dict[str, Any] | None:
        if not self._active_feed:
            raise InvalidValue("Nenhuma mamada em curso.")
        self._active_feed = feed_resume(self._active_feed, _now_ms())
        await self._commit()
        return self._active_feed

    async def feed_stop(self) -> dict[str, Any] | None:
        """Encerra a mamada ativa e grava com a duração medida."""
        ev = self._close_feed()
        if ev is None:
            _LOGGER.debug("feed_stop chamado sem mamada ativa")
            return None
        await self._commit()
        return ev

    async def feed_toggle(self, side: str, method: str = METHOD_BREAST, visto: Any = "?") -> dict[str, Any]:
        """O botão único do lado: começa, para ou troca de lado.
        `visto`: o lado em curso que a tela mostrava ("" = nenhum). Se outro aparelho mudou a mamada nesse meio tempo,
        não faz nada (senão o toque de quem queria começar pararia a mamada que o outro começou)."""
        if side not in SIDES:
            raise InvalidValue("Lado inválido.")
        if visto != "?":
            agora_lado = (self._active_feed or {}).get("side") or ""
            if (visto or "") != agora_lado:
                return {"action": "mudou", "event": None, "active": self._active_feed, "sleep_closed": None}
        if method not in METHODS or method == METHOD_BOTTLE:
            method = METHOD_BREAST
        plano = plan_feed_toggle(self._active_feed, side)
        fechada = sono = None
        if plano == "resume":
            self._active_feed = feed_resume(self._active_feed, _now_ms())
        if plano in ("stop", "switch"):
            fechada = self._close_feed()
        if plano in ("start", "switch"):
            sono = self._open_feed(side, method)
        await self._commit()
        return {"action": plano, "event": fechada, "active": self._active_feed, "sleep_closed": sono}

    async def log_feed(
        self,
        side: str | None,
        method: str = METHOD_BREAST,
        duration_seconds: int | None = None,
        ml: Any = None,
        end_ms: Any = None,
    ) -> dict[str, Any]:
        """Registra uma mamada já concluída (sem cronômetro), ex.: mamadeira em ml.
        `end_ms`: quando terminou, para registrar o que já passou (sem ele, terminou agora)."""
        if method not in METHODS:
            raise InvalidValue("Tipo de mamada inválido.")
        if side is not None and side not in SIDES:
            raise InvalidValue("Lado inválido.")
        quantidade = normalize_ml(ml)
        dur = int(duration_seconds) if duration_seconds else 0
        if end_ms not in (None, ""):  # mamada que já passou: termina em end_ms (o começo é end_ms - duração)
            end = validar_passado(end_ms, None, _now_ms())[0]
            validar_passado(end - dur * 1000, None, _now_ms())
        else:
            if method == METHOD_BOTTLE:
                # Mamadeira e peito não correm juntos: o peito em curso termina agora.
                self._close_feed()
            end = _now_ms()
        ev = self._add(
            {
                "type": EVENT_FEED,
                "ts": end - dur * 1000,
                "end": end,
                "side": None if method == METHOD_BOTTLE else side,
                "method": method,
                "duration": dur,
                "ml": quantidade,
            }
        )
        await self._commit()
        return ev

    async def feed_complement(self, ml: Any, event_id: str | None = None) -> dict[str, Any]:
        """Mamadeira de complemento na mamada de peito. Com o peito ainda
        correndo, ele termina agora e o complemento vai nele."""
        if self._active_feed:
            alvo = self._close_feed()
            i = self._find(alvo["id"])
        elif event_id:
            i = self._find(event_id)
        else:
            raise InvalidValue("Qual mamada recebe o complemento?")
        self._events[i] = feed_add_complement(self._events[i], ml, _now_ms())
        await self._commit()
        return self._events[i]

    async def feed_separate(self, event_id: str) -> dict[str, Any]:
        """Separa a mamadeira que foi junto por engano."""
        i = self._find(event_id)
        peito, mamadeira = feed_split_complement(self._events[i])
        peito.pop("ml", None)
        self._events[i] = peito
        ev = self._add(mamadeira)
        await self._commit()
        return ev

    # -------------------------------------------------------------------- sono
    async def sleep_start(self) -> dict[str, Any] | None:
        """Dormiu. Se já está dormindo, não faz nada (seguro para atalho)."""
        if self._active_sleep:
            return None
        self._close_feed(auto="sono")
        self._active_sleep = {"start": _now_ms()}
        await self._commit()
        return self._active_sleep

    async def sleep_stop(self) -> dict[str, Any] | None:
        """Acordou. Se não está dormindo, não faz nada."""
        if not self._active_sleep:
            return None
        return (await self.sleep_toggle())["event"]

    async def sleep_toggle(self, visto: Any = None) -> dict[str, Any]:
        """`visto`: True se a tela mostrava dormindo. Se outro aparelho já mudou, não inverte."""
        if visto is not None and bool(visto) != bool(self._active_sleep):
            return {"action": "mudou", "event": None, "active": self._active_sleep}
        if self._active_sleep:
            ev = self._close_sleep()
            await self._commit()
            return {"action": "stop", "event": ev, "active": None}
        # Mamada e sono nunca juntos: dormiu, a mamada termina agora.
        mamada = self._close_feed(auto="sono")
        self._active_sleep = {"start": _now_ms()}
        await self._commit()
        return {"action": "start", "event": None, "active": self._active_sleep, "feed_closed": mamada}

    # ---------------------------------------------------------- fralda, medida
    async def log_diaper(
        self, diaper_type: str, diaper_id: str | None = None, leaked: bool = False, note: Any = None,
        ts: Any = None,
    ) -> dict[str, Any]:
        """Troca de fralda. Registra a fralda que saiu; sem modelo informado,
        usa o último usado (assim atalho e widget também anotam o modelo)."""
        if diaper_type not in DIAPER_TYPES:
            raise InvalidValue("Tipo de fralda inválido.")
        modelo = fraldas.escolher_modelo(
            self.diaper_models, diaper_id, fraldas.ultimo_modelo_id(self._events)
        )
        quando = _now_ms() if ts in (None, "") else validar_passado(ts, None, _now_ms())[0]
        recente = next((e for e in reversed(self._events) if e["type"] == EVENT_DIAPER and abs(int(e["ts"]) - quando) < 3 * 60_000), None)
        ev = {"type": EVENT_DIAPER, "ts": quando, "diaper_type": diaper_type}
        if modelo:
            ev.update({"diaper_id": modelo["id"], "brand": modelo["brand"], "size": modelo["size"]})
        elif diaper_id == fraldas.SEM_FRALDA:
            ev["no_diaper"] = True  # xixi/cocô sem gastar fralda (banho, na hora da troca)
        if leaked:
            ev["leaked"] = True
        nota = normalize_note(note)
        if nota:
            ev["note"] = nota
        ev = self._add(ev)
        await self._commit()
        # Outra troca quase na mesma hora (dois cuidadores?): grava, mas avisa a tela, que oferece desfazer.
        return {**ev, "parece_repetida": True} if recente else ev

    async def log_measure(
        self, weight: Any = None, height: Any = None, ts: int | None = None
    ) -> dict[str, Any] | None:
        peso = normalize_weight(weight)
        altura = normalize_height(height)
        if peso is None and altura is None:
            raise InvalidValue("Informe o peso ou a altura.")
        ev = self._add(
            {"type": EVENT_MEASURE, "ts": int(ts) if ts else _now_ms(), "weight": peso, "height": altura}
        )
        await self._commit()
        return ev

    async def log_med(
        self, name: Any, dose: Any, unit: Any, ts: int | None = None
    ) -> dict[str, Any]:
        """Remédio dado: nome, quantidade e unidade; a hora pode ser de antes."""
        agora = _now_ms()
        quando = int(ts) if ts else agora
        if quando > agora + 5 * 60_000:
            raise InvalidValue("O horário do remédio não pode ser no futuro.")
        ev = self._add({
            "type": EVENT_MED,
            "ts": quando,
            "name": normalize_med_name(name),
            "dose": normalize_dose(dose),
            "unit": normalize_med_unit(unit),
        })
        await self._commit()
        return ev

    async def pump_start(self, side: str) -> dict[str, Any]:
        if side not in SIDES:
            raise InvalidValue("Lado inválido.")
        ev = self._add({"type": EVENT_PUMP, "ts": _now_ms(), "side": side})
        await self._commit()
        return ev

    # ------------------------------------------------------- editar, desfazer
    async def edit_event(self, event_id: str, changes: dict[str, Any]) -> dict[str, Any]:
        i = self._find(event_id)
        novo = apply_changes(self._events[i], changes)
        if novo["type"] == EVENT_DIAPER and "diaper_id" in changes:
            modelo = next((m for m in self.diaper_models if m["id"] == novo.get("diaper_id")), None)
            if modelo:
                novo.update({"brand": modelo["brand"], "size": modelo["size"]})
                novo.pop("no_diaper", None)
            else:
                for k in ("diaper_id", "brand", "size"):
                    novo.pop(k, None)
                novo["no_diaper"] = True
        self._events[i] = novo
        await self._commit()
        return self._events[i]

    # ------------------------------------------------------- estoque de fraldas
    async def stock_add(self, diaper_id: Any, tipo: Any, qtd: Any, quando: Any = None, soma: Any = None) -> dict[str, Any]:
        """Pacote que chegou ("pacote"), pacote que começou a ser usado ("aberto", no dia escolhido)
        ou quantas fraldas há de verdade ("contagem")."""
        x = fraldas.nova_entrada(self.diaper_models, diaper_id, tipo, qtd, _now_ms(), quando, soma)
        self._estoque.append(x)
        self._estoque = self._estoque[-fraldas.MAX_ENTRADAS:]
        await self._commit()
        return x

    # ------------------------------------------------------- compras de fralda (CoFinance)
    def tem_cofinance(self) -> bool:
        if MODO_DEV:  # DEV: não conversa com o CoFinance
            return False
        return self.hass.services.has_service("co_finance", "pedido")

    async def _cofinance_fraldas(self) -> list[dict[str, Any]] | None:
        """As compras de fralda que o CoFinance registrou (None se ele não está instalado ou não respondeu)."""
        if not self.tem_cofinance():
            return None
        try:
            r = await self.hass.services.async_call("co_finance", "pedido", {"pedido": {"acao": "fraldas"}},
                                                    blocking=True, return_response=True)
        except Exception as e:  # noqa: BLE001 - o CoFinance fora do ar não pode atrapalhar o Co-Baby
            _LOGGER.debug("CoFinance não respondeu: %s", e)
            return None
        return [x for x in (r or {}).get("itens") or [] if isinstance(x, dict)]

    def _completar(self, c: dict[str, Any] | None) -> dict[str, Any] | None:
        """Sem "34UN" no nome: quantas vêm no pacote pelo último pacote desse modelo (estoque ou outra compra)."""
        if c and not c.get("unidades"):
            c["unidades"] = next((x["qtd"] for x in reversed(self._estoque) if x["tipo"] == "pacote" and x["diaper_id"] == c["diaper_id"]), None)                 or next((y["unidades"] for y in reversed(self._compras) if y["diaper_id"] == c["diaper_id"] and y.get("unidades")), None)
        return c

    def _avisar_compra(self, c: dict[str, Any]) -> None:
        m = next((x for x in self._modelos_compra() if x["id"] == c["diaper_id"]), None)
        fr = f" ({c['pacotes'] * c['unidades']} fraldas)" if c.get("unidades") else ""
        valor = f" · R$ {c['valor']:.2f}".replace(".", ",") if c.get("valor") is not None else ""
        texto = (f"{'Teste · ' if c['estado'] == 'teste' else ''}Compra de fralda: {fraldas.nome_modelo(m)} · {c['pacotes']} "
                 f"{'pacote' if c['pacotes'] == 1 else 'pacotes'}{fr} · {c['loja']}{valor}. Abra o Co-Baby para pôr no estoque.")
        for svc in (self.familia.servicos_aviso() if self.familia.varios else self.notify_services):
            self._fire_notify(svc, {"texto": texto, "grupo": "compra-fralda"})

    async def cofinance_verificar(self) -> int:
        """Compras de fralda novas no CoFinance (registradas depois que a ligação começou): viram pendentes e avisam."""
        itens = await self._cofinance_fraldas()
        if itens is None:
            return 0
        agora = _now_ms()
        if not self._cofinance_desde:
            self._cofinance_desde = agora  # começa agora: as de antes só entram pelo "Trazer do CoFinance"
            await self._save()
            return 0
        mudou = self._reencaixar(itens)
        refs, novas = {c["ref"] for c in self._compras}, []
        for it in itens:
            if str(it.get("ref") or "") in refs or int(it.get("registrado_ms") or 0) < self._cofinance_desde:
                continue
            c = self._completar(compras_mod.de_cofinance(it, self._modelos_compra(), "pendente", agora))
            if c:
                novas.append(c)
        if mudou and not novas:
            await self._save()
        if novas:
            self._compras = (self._compras + novas)[-compras_mod.MAX_COMPRAS:]
            await self._commit()
            for c in novas:
                self._avisar_compra(c)
        return len(novas)

    def _reencaixar(self, itens: list[dict[str, Any]]) -> bool:
        """A nota chegou depois do pedido e a compra mudou de ref no CoFinance: a já guardada fica com a ref nova
        (e o valor da nota), em vez de entrar de novo."""
        refs = {c["ref"] for c in self._compras}
        vivas = {str(it.get("ref") or "") for it in itens}
        mudou = False
        for it in itens:
            ref = str(it.get("ref") or "")
            if not ref or ref in refs:
                continue
            nova = compras_mod.de_cofinance(it, self._modelos_compra(), "pendente", 0)
            velha = compras_mod.mesma_do_pedido(nova, self._compras, vivas) if nova else None
            if velha:
                velha.update({"ref": ref, "compra": nova["compra"], "pedido": nova["pedido"]})
                if nova["valor"] is not None:
                    velha["valor"] = nova["valor"]
                refs.add(ref)
                mudou = True
        return mudou

    async def purchase_test(self) -> dict[str, Any]:
        """Aviso de teste com a última compra de fralda do CoFinance: aceitar não mexe no estoque."""
        itens = await self._cofinance_fraldas()
        if itens is None:
            raise InvalidValue("O CoFinance não está instalado (ou não respondeu) neste Home Assistant.")
        cands = [c for c in (self._completar(compras_mod.de_cofinance(it, self._modelos_compra(), "teste", _now_ms())) for it in itens) if c]
        if not cands:
            raise InvalidValue("O CoFinance não tem compra de uma fralda cadastrada aqui.")
        c = max(cands, key=lambda x: x["data"])
        c["ref"], c["teste"] = f"teste:{c['id']}", True
        self._compras = [x for x in self._compras if x["estado"] != "teste"] + [c]
        await self._commit()
        self._avisar_compra(c)
        return c

    def _compra(self, cid: str) -> dict[str, Any]:
        c = next((x for x in self._compras if x["id"] == cid), None)
        if not c:
            raise InvalidValue("Compra não encontrada.")
        return c

    async def purchase_accept(self, cid: str, pacotes: Any = None) -> dict[str, Any]:
        """Pôr no estoque: um "pacote" por pacote comprado, ligado à compra. No teste, só some."""
        c = self._compra(cid)
        if c["estado"] == "teste":
            self._compras = [x for x in self._compras if x["id"] != cid]
            await self._commit()
            return {"teste": True}
        if c["estado"] != "pendente":
            raise InvalidValue("Essa compra já foi resolvida.")
        try:
            pac = max(1, min(50, int(pacotes if pacotes not in (None, "") else c["pacotes"])))
        except (TypeError, ValueError):
            raise InvalidValue("Quantidade de pacotes inválida.") from None
        un = c.get("unidades") or next((x["qtd"] for x in reversed(self._estoque) if x["tipo"] == "pacote" and x["diaper_id"] == c["diaper_id"]), None)
        if not un:
            raise InvalidValue("Não sei quantas fraldas vêm no pacote: lance pelo + Pacote.")
        agora = _now_ms()
        for _ in range(pac):
            x = fraldas.nova_entrada(self.diaper_models, c["diaper_id"], "pacote", un, agora)
            x["compra"] = c["id"]
            self._estoque.append(x)
        c.update({"estado": "aceita", "pacotes": pac, "unidades": un, "resolvido": agora})
        await self._commit()
        return c

    async def purchase_ignore(self, cid: str) -> None:
        c = self._compra(cid)
        if c["estado"] == "teste":
            self._compras = [x for x in self._compras if x["id"] != cid]
        elif c["estado"] == "pendente":
            c.update({"estado": "ignorada", "resolvido": _now_ms()})
        else:
            raise InvalidValue("Essa compra já foi resolvida.")
        await self._commit()

    async def purchase_import(self) -> int:
        """Trazer do CoFinance as compras de antes: só para o histórico (o estoque já foi contado)."""
        itens = await self._cofinance_fraldas()
        if itens is None:
            raise InvalidValue("O CoFinance não está instalado (ou não respondeu) neste Home Assistant.")
        self._reencaixar(itens)
        refs, agora, novas = {c["ref"] for c in self._compras}, _now_ms(), []
        for it in itens:
            if str(it.get("ref") or "") in refs or (self._cofinance_desde and int(it.get("registrado_ms") or 0) >= self._cofinance_desde):
                continue
            c = self._completar(compras_mod.de_cofinance(it, self._modelos_compra(), "historico", agora))
            if not c:
                continue
            try:
                ts = int(dt_util.as_timestamp(dt_util.parse_datetime(f"{c['data']}T12:00:00") or dt_util.now()) * 1000)
            except (TypeError, ValueError):
                ts = agora
            c["talvez"] = compras_mod.talvez_mesma(c, self._estoque, ts)
            novas.append(c)
        if not self._cofinance_desde:
            self._cofinance_desde = agora
        self._compras = (self._compras + novas)[-compras_mod.MAX_COMPRAS:]
        await self._commit()
        return len(novas)

    async def purchase_link(self, cid: str, mesma: bool, ids_manuais: Any = None) -> None:
        """A compra de antes é (ou não) os pacotes que já tinham sido lançados à mão (os sugeridos, ou os escolhidos)."""
        c = self._compra(cid)
        ids = set(c.get("talvez") or []) if not ids_manuais else {str(i) for i in ids_manuais}
        if ids_manuais and not all(any(x["id"] == i and x["tipo"] == "pacote" and x["diaper_id"] == c["diaper_id"] for x in self._estoque) for i in ids):
            raise InvalidValue("Esses pacotes não são desta fralda.")
        if mesma:
            for x in self._estoque:
                if x["id"] in ids:
                    x["compra"] = c["id"]
            c["ligadas"] = sorted(set(c.get("ligadas") or []) | ids)
        c["talvez"] = []
        await self._commit()

    async def purchase_remove(self, cid: str) -> None:
        """Tirar do histórico uma compra do CoFinance contada duas vezes. Fica guardada como ignorada (o CoFinance
        não a manda de novo); os pacotes dela saem do estoque só se houve uma contagem depois (o número de hoje não muda)."""
        c = self._compra(cid)
        if c["estado"] not in ("aceita", "historico"):
            raise InvalidValue("Só dá para tirar uma compra que já está no histórico.")
        meus = [x for x in self._estoque if x.get("compra") == cid]
        if meus:
            fim = max(x["ts"] for x in meus)
            if not any(y["tipo"] == "contagem" and y["diaper_id"] == c["diaper_id"] and y["ts"] > fim for y in self._estoque):
                raise InvalidValue("Sem uma contagem depois, tirar mudaria o estoque. Confira o estoque antes.")
            ids = {x["id"] for x in meus}
            self._estoque = [x for x in self._estoque if x["id"] not in ids]
        c.update({"estado": "ignorada", "resolvido": _now_ms(), "ligadas": [], "talvez": []})
        await self._commit()

    async def stock_delete_manual(self, ids: Any) -> None:
        """Tirar do histórico pacotes lançados à mão que não são compra: só se houve uma contagem depois deles
        (a contagem acerta o número, então o estoque de hoje não muda)."""
        alvo = {str(i) for i in ids or []}
        xs = [x for x in self._estoque if x["id"] in alvo]
        if not xs or len(xs) != len(alvo) or any(x["tipo"] != "pacote" or x.get("compra") for x in xs):
            raise InvalidValue("Só dá para tirar pacote lançado à mão.")
        fim = max(x["ts"] for x in xs)
        if not any(y["tipo"] == "contagem" and y["diaper_id"] == xs[0]["diaper_id"] and y["ts"] > fim for y in self._estoque):
            raise InvalidValue("Sem uma contagem depois, tirar mudaria o estoque. Diga de que compra ele é.")
        self._estoque = [x for x in self._estoque if x["id"] not in alvo]
        await self._commit()

    async def stock_delete(self, entry_id: str) -> None:
        antes = len(self._estoque)
        self._estoque = [x for x in self._estoque if x["id"] != entry_id]
        if len(self._estoque) == antes:
            raise InvalidValue("Entrada de estoque não encontrada.")
        await self._commit()

    async def delete_event(self, event_id: str) -> None:
        self._events.pop(self._find(event_id))
        await self._commit()

    async def cancel_active(self, kind: str) -> None:
        """Desfaz um "começou": a mamada ou o sono em curso some sem registro."""
        if kind == EVENT_FEED:
            self._active_feed = None
        elif kind == EVENT_SLEEP:
            self._active_sleep = None
        await self._commit()

    async def restore(self, event_id: str) -> None:
        """Desfaz um "parou": apaga o registro e volta a contar de onde estava."""
        self._reabrir(event_id)
        await self._commit()

    def _reabrir(self, event_id: str) -> None:
        ev = self._events.pop(self._find(event_id))
        if ev["type"] == EVENT_FEED:
            self._active_feed = feed_reopen(ev)
        elif ev["type"] == EVENT_SLEEP:
            self._active_sleep = {"start": ev["ts"]}

    async def undo_pair(self, cancel: str, event_id: str) -> None:
        """Desfaz "começou X e por isso Y terminou": tira X e volta Y."""
        if cancel == EVENT_FEED:
            self._active_feed = None
        elif cancel == EVENT_SLEEP:
            self._active_sleep = None
        self._reabrir(event_id)
        await self._commit()

    # -------------------------------------------------- perguntas para o médico
    def _pergunta(self, qid: str) -> int:
        for i, p in enumerate(self._questions):
            if p["id"] == qid:
                return i
        raise InvalidValue("Pergunta não encontrada.")

    async def question_add(self, text: Any) -> dict[str, Any]:
        item = perguntas_mod.nova(text, _now_ms())
        self._questions = perguntas_mod.aparar([*self._questions, item])
        await self._save()
        return item

    async def question_edit(self, qid: str, changes: dict[str, Any]) -> dict[str, Any]:
        i = self._pergunta(qid)
        self._questions[i] = perguntas_mod.editar(self._questions[i], changes, _now_ms())
        await self._save()
        return self._questions[i]

    async def question_delete(self, qid: str) -> dict[str, Any]:
        item = self._questions.pop(self._pergunta(qid))
        await self._save()
        return item

    async def question_restore(self, item: Any) -> None:
        """Desfaz o apagar: a pergunta volta como estava."""
        volta = perguntas_mod.normalizar_lista([item])
        if volta and not any(p["id"] == volta[0]["id"] for p in self._questions):
            self._questions = perguntas_mod.aparar([*self._questions, volta[0]])
            await self._save()

    # -------------------------------------------------------------- vacinas
    def _vacina(self, vid: str) -> int:
        for i, v in enumerate(self._vaccines):
            if v["id"] == vid:
                return i
        raise InvalidValue("Vacina não encontrada.")

    async def vaccine_add(self, name: Any, day: Any) -> dict[str, Any]:
        item = vacinas_mod.nova(name, day, dt_util.now().date())
        self._vaccines = vacinas_mod.ordenar([*self._vaccines, item])[: vacinas_mod.LIMITE]
        await self._save()
        return item

    async def vaccine_edit(self, vid: str, changes: dict[str, Any]) -> dict[str, Any]:
        i = self._vacina(vid)
        item = vacinas_mod.editar(self._vaccines[i], changes, dt_util.now().date())
        self._vaccines[i] = item
        self._vaccines = vacinas_mod.ordenar(self._vaccines)
        await self._save()
        return item

    async def vaccine_delete(self, vid: str) -> dict[str, Any]:
        item = self._vaccines.pop(self._vacina(vid))
        await self._save()
        return item

    async def vaccine_restore(self, item: Any) -> None:
        """Desfaz o apagar: a vacina volta como estava."""
        volta = vacinas_mod.normalizar_lista([item])
        if volta and not any(v["id"] == volta[0]["id"] for v in self._vaccines):
            self._vaccines = vacinas_mod.ordenar([*self._vaccines, volta[0]])
            await self._save()

    async def definir_compartilhado(self, sim: bool) -> None:
        """Liga ou desliga o estoque da família para este bebê. Nada é apagado: o estoque próprio fica guardado e
        volta se desligar. Se a família ainda não tem estoque, começa com uma cópia do deste bebê."""
        if bool(sim) == self.estoque_compartilhado:
            return
        if sim and not self.familia.stock and not self.familia.models:
            self.familia.models = [dict(m) for m in self._modelos_proprios]
            self.familia.stock = [dict(x) for x in self._stock]
        self.familia.marcar(self, bool(sim))
        self.hass.config_entries.async_update_entry(self.entry, options={**self.entry.options, CONF_STOCK_SHARED: bool(sim)})
        await self.familia.salvar()
        await self._commit()

    async def salvar_modelos(self, modelos: list[dict[str, Any]]) -> bool:
        """Estoque compartilhado: os modelos são da família (devolve True). Senão, ficam nos ajustes do bebê."""
        if not self.estoque_compartilhado:
            return False
        self.familia.models = modelos
        await self.familia.salvar()
        self.familia.atualizar()
        return True

    async def ajustar_trocas(self, novos: list[dict[str, Any]]) -> None:
        """Cadastro de fraldas mudou: corrige o nome nas trocas ou tira a marca das excluídas."""
        if fraldas.ajustar_trocas(self._events, self.diaper_models, novos):
            await self._save()

    async def _arquivar(self, modo: str) -> None:
        """Guarda uma cópia do que existe (as 3 últimas) em
        `.storage/co_baby_tracker.arquivo`, para dar para recuperar."""
        arquivo: Store[dict[str, Any]] = Store(self.hass, STORAGE_VERSION, f"{self._storage_key}.arquivo")
        copias = list((await arquivo.async_load() or {}).get("copias", []))
        copias.append(
            {
                "quando": _now_ms(),
                "modo": modo,
                "events": self._events,
                "active_feed": self._active_feed,
                "active_sleep": self._active_sleep,
                "questions": self._questions,
                "vaccines": self._vaccines,
                "stock": self._stock,
                "settings": self.settings(),
            }
        )
        await arquivo.async_save({"copias": copias[-3:]})

    def previa_importacao(self, dados: Any) -> dict[str, Any]:
        """Confere o arquivo e diz o que entraria, sem mudar nada."""
        return ler_exportacao(dados)["resumo"]

    async def importar(self, dados: Any, ajustes_validos: dict[str, Any]) -> dict[str, Any]:
        """Troca o histórico pelo do arquivo. Guarda uma cópia antes."""
        lido = ler_exportacao(dados)
        await self._arquivar("antes de importar")
        self._events = lido["events"]
        if lido.get("questions") is not None:
            self._questions = lido["questions"]
        if lido.get("vaccines") is not None:
            self._vaccines = lido["vaccines"]
        if lido.get("stock") is not None:
            self._stock = lido["stock"]
        self._active_feed = None
        self._active_sleep = None
        self._enviados = {}
        if ajustes_validos:
            self.hass.config_entries.async_update_entry(
                self.entry, options={**self.entry.options, **ajustes_validos}
            )
        # O que já estava atrasado no histórico importado não vira aviso agora.
        self.async_set_updated_data(self._compute())
        agora = _now_ms()
        for a in avisos_mod.vencidos(self._lista_avisos(self.data), {}, agora):
            self._enviados[a["chave"]] = agora
        await self._commit()
        return lido["resumo"]

    async def reset(self, tudo: bool) -> None:
        """Começar do zero. Antes de apagar, guarda uma cópia."""
        await self._arquivar("tudo" if tudo else "registros")
        self._events = []
        self._stock = []
        self._compras_own = []
        self._active_feed = None
        self._active_sleep = None
        self._enviados = {}
        if tudo:
            self._questions = []
            self._vaccines = []
            self.hass.config_entries.async_update_entry(
                self.entry,
                options={
                    CONF_BABY_NAME: DEFAULT_BABY_NAME,
                    CONF_BIRTH_DATE: None,
                    CONF_ACCENT: DEFAULT_ACCENT,
                    CONF_FEED_ALERT_HOURS: DEFAULT_FEED_ALERT_HOURS,
                    CONF_DIAPER_ALERT_HOURS: DEFAULT_DIAPER_ALERT_HOURS,
                    CONF_PUMP_HOURS: DEFAULT_PUMP_HOURS,
                    CONF_NOTIFY_SERVICE: "",
                    CONF_NOTIFY_SERVICES: [],
                    CONF_GESTATION_WEEKS: None,
                    CONF_SLEEP_NOTIFY: True,
                    CONF_SLEEP_PREP_MIN: DEFAULT_SLEEP_PREP_MIN,
                    CONF_BURP_MIN: DEFAULT_BURP_MIN,
                    CONF_NAP_CAP_MIN: 0,
                    CONF_NAP_WAKE: True,
                    CONF_MORNING_WAKE: "",
                    CONF_NIGHT_FEED_WAKE: False,
                    CONF_NIGHT_FEED_HOURS: DEFAULT_NIGHT_FEED_HOURS,
                    CONF_PUMP_NOTIFY: False,
                    CONF_DIAPERS: [],
                },
            )
        await self._commit()

    async def undo_last(self) -> None:
        """Desfaz o último registro (ou cancela o que está em curso)."""
        if self._active_feed:
            self._active_feed = None
        elif self._active_sleep:
            self._active_sleep = None
        elif self._events:
            self._events.pop()
        await self._commit()

    # --------------------------------------------------------------- leitura
    def events(
        self, since_ms: int | None = None, kinds: list[str] | None = None
    ) -> list[dict[str, Any]]:
        out = [
            e
            for e in self._events
            if (since_ms is None or (e.get("end") or e["ts"]) >= since_ms)
            and (not kinds or e["type"] in kinds)
        ]
        return sorted(out, key=lambda e: e["ts"], reverse=True)

    def snapshot(self) -> dict[str, Any]:
        """Tudo que o card precisa para desenhar o Início."""
        return {
            "now": _now_ms(),
            "day_start": _day_start_ms(),
            "settings": self.settings(),
            "state": self._compute(),
            "questions": self._questions,
            "vaccines": self._vaccines,
            "stock": self._estoque,
            "stock_shared": self.estoque_compartilhado,
            "purchases": self._compras,
            "purchases_summary": compras_mod.resumo(self._compras, self._estoque, self._modelos_compra()),
            "cofinance": self.tem_cofinance(),
            "dev": MODO_DEV,
        }

    # -------------------------------------------------------------- derivações
    def _compute(self) -> dict[str, Any]:
        """Monta o estado que os sensores leem (lógica pura em logic.derive)."""
        data = derive(
            self._events,
            self._active_feed,
            _now_ms(),
            _is_today,
            int(self.feed_alert_hours * 3600_000),
            int(self.diaper_alert_hours * 3600_000),
            int(self.pump_hours * 3600_000),
            active_sleep=self._active_sleep,
            day_start_ms=_day_start_ms(),
        )
        o = self._opts
        s = self.settings()
        data["diaper_stats"] = fraldas.comparar(self._events, self.diaper_models, _now_ms())
        data["diaper_last_model"] = fraldas.ultimo_modelo_id(self._events)
        data["diaper_stock"] = fraldas.estoque(
            self._estoque, self.familia.fraldas_compartilhadas() if self.estoque_compartilhado else self._events, self.diaper_models, data["diaper_last_model"], _now_ms()
        )
        data["sleep_plan"] = plano_sono(
            self._events,
            self._active_sleep,
            _now_ms(),
            _tz(),
            o.get(CONF_BIRTH_DATE) or None,
            self.gestation_weeks,
            self.sleep_prep_minutes,
            s[CONF_NAP_CAP_MIN] if s[CONF_NAP_WAKE] else None,
            s[CONF_MORNING_WAKE] or None,
        )
        return data

    # ------------------------------------------------------------- notificações
    def _lista_avisos(self, data: dict[str, Any]) -> list[dict[str, Any]]:
        s = self.settings()
        cfg = {
            "nome": self.baby_name,
            "feed_alert_hours": self.feed_alert_hours,
            "diaper_alert_hours": self.diaper_alert_hours,
            "pump_notify": s[CONF_PUMP_NOTIFY],
            "sleep_notify": s[CONF_SLEEP_NOTIFY],
            "sleep_prep_minutes": s[CONF_SLEEP_PREP_MIN],
            "night_feed_wake": s[CONF_NIGHT_FEED_WAKE],
            "night_feed_hours": s[CONF_NIGHT_FEED_HOURS],
        }
        return avisos_mod.lista_avisos(data, data.get("sleep_plan") or {}, cfg, _hora)

    @callback
    def _processar_avisos(self) -> None:
        """Manda o que venceu e agenda o próximo no minuto exato."""
        if self._cancelar_timer:
            self._cancelar_timer()
            self._cancelar_timer = None
        destinos = self.notify_services
        if not destinos or self.data is None:
            return
        agora = _now_ms()
        lista = self._lista_avisos(self.data)
        mandou = False
        for a in avisos_mod.vencidos(lista, self._enviados, agora):
            self._enviados[a["chave"]] = agora
            mandou = True
            for svc in destinos:
                self._fire_notify(svc, a)
        # Esquece o que tem mais de 3 dias.
        velho = agora - 3 * 86_400_000
        self._enviados = {k: v for k, v in self._enviados.items() if v >= velho}
        if mandou:
            self.hass.async_create_task(self._save())
        prox = avisos_mod.proximo(lista, self._enviados, agora)
        if prox is not None:
            self._cancelar_timer = async_track_point_in_utc_time(
                self.hass, self._ao_vencer, dt_util.utc_from_timestamp(prox / 1000 + 1)
            )

    @callback
    def _ao_vencer(self, _quando) -> None:
        self._cancelar_timer = None
        self.async_set_updated_data(self._compute())
        self._processar_avisos()

    def _fire_notify(self, service: str, aviso: dict[str, Any]) -> None:
        if MODO_DEV:  # DEV: nenhum aviso sai para celulares; só fica no log
            _LOGGER.info("DEV: aviso não enviado para %s: %s", service, aviso.get("texto"))
            return
        domain, name = service.split(".", 1)
        dados: dict[str, Any] = {"message": aviso["texto"], "title": self.baby_name}
        if name.startswith("mobile_app_"):
            # Mesmo assunto substitui o aviso anterior na tela (ex.: "prepare" -> "janela aberta").
            dados["data"] = {
                "group": "co-baby-tracker", "tag": bebes_mod.tag_aviso(ENTITY_PREFIX_BASE, self.entity_prefix, aviso["grupo"]),
            }
        self.hass.async_create_task(
            self.hass.services.async_call(domain, name, dados, blocking=False)
        )
