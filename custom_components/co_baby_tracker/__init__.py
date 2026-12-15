"""Integração Co-Baby Tracker — acompanhamento de mamadas, fraldas e crescimento.

Tudo roda dentro do Home Assistant: cria os sensores sozinho, guarda o histórico
em `.storage` (entra no backup) e serve/registra o card do dashboard. Sem nuvem,
sem banco externo, sem nada pessoal no código.
"""

from __future__ import annotations

import logging
import os
from datetime import timedelta

import voluptuous as vol

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.event import async_track_time_interval

from .const import (
    ATTR_BABY,
    ATTR_CONFIG_ENTRY,
    ATTR_DIAPER_ID,
    ATTR_DIAPER_TYPE,
    ATTR_DURATION,
    ATTR_HEIGHT,
    ATTR_LEAKED,
    ATTR_METHOD,
    ATTR_ML,
    ATTR_SIDE,
    ATTR_WEIGHT,
    CARD_FILENAME,
    CARD_URL,
    CARD_VERSION,
    DIAPER_TYPES,
    ENTITY_PREFIX_BASE,
    DOMAIN,
    METHOD_BREAST,
    METHODS,
    PAINEL_ICONE,
    PAINEL_TITULO,
    PAINEL_URL,
    PLATFORMS,
    SERVICE_FEED_START,
    SERVICE_FEED_STOP,
    SERVICE_FEED_TOGGLE,
    SERVICE_LOG_DIAPER,
    SERVICE_LOG_FEED,
    SERVICE_LOG_MEASURE,
    SERVICE_PUMP_START,
    SERVICE_SLEEP_START,
    SERVICE_SLEEP_STOP,
    SERVICE_SLEEP_TOGGLE,
    SERVICE_UNDO_LAST,
    SIDES,
    STORAGE_KEY,
)
from .bebes import QUEM, dados_migrados
from .coordinator import BabyCoordinator
from .familia import Familia
from .logic import InvalidValue
from . import websocket_api as ws

_LOGGER = logging.getLogger(__name__)

# Recalcula "há quanto tempo" / atrasos a cada 5 min e dispara notificações.
TICK_INTERVAL = timedelta(minutes=5)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Registra o card no frontend e os serviços uma única vez (independem de config entries)."""
    await _async_register_frontend(hass)
    _register_services(hass)
    return True


type BabyConfigEntry = ConfigEntry[BabyCoordinator]


def _familia(hass: HomeAssistant) -> Familia:
    """A família (uma só no HA): bebês ligados e o que eles dividem."""
    fam = hass.data.get(DOMAIN)
    if not isinstance(fam, Familia):
        fam = hass.data[DOMAIN] = Familia(hass)
    return fam


async def async_migrate_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """1.1 -> 1.2: a instalação de sempre recebe o prefixo, o arquivo e a ordem de sempre. Nenhum dado muda de
    lugar (o arquivo continua `co_baby_tracker`, as entidades continuam `sensor.baby_*`)."""
    if entry.version > 1:
        return False  # versão mais nova que este código: não mexe
    if entry.version == 1 and entry.minor_version < 2:
        data = dados_migrados(dict(entry.data), STORAGE_KEY, ENTITY_PREFIX_BASE)
        hass.config_entries.async_update_entry(
            entry, data=data, minor_version=2, unique_id=entry.unique_id or entry.entry_id
        )
        _LOGGER.info("Co-Baby Tracker: instalação atualizada para vários bebês (nenhum dado mudou de lugar)")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: BabyConfigEntry) -> bool:
    """Configura um bebê."""
    familia = _familia(hass)
    await familia.carregar()
    coordinator = BabyCoordinator(hass, entry, familia)
    await coordinator.async_load()

    entry.runtime_data = coordinator
    await familia.registrar(coordinator)

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)

    ws.async_register(hass)

    # Tique periódico para refrescar tempos relativos e alertas.
    entry.async_on_unload(
        async_track_time_interval(
            hass, lambda _now: coordinator.async_tick(), TICK_INTERVAL
        )
    )
    # Compras de fralda no CoFinance (se estiver instalado): uma conversa só, da família, a cada 10 minutos.
    familia.iniciar_compras()
    # Reagir a mudanças nas opções (alertas, notify).
    entry.async_on_unload(entry.add_update_listener(_async_options_updated))

    await _async_registrar_painel(hass)
    return True


async def _async_registrar_painel(hass: HomeAssistant) -> None:
    """Item na barra lateral: abre o app em tela cheia, sem precisar montar um painel."""
    try:
        from homeassistant.components import panel_custom

        await panel_custom.async_register_panel(
            hass, frontend_url_path=PAINEL_URL, webcomponent_name="co-baby-tracker-panel",
            module_url=f"{CARD_URL}?v={CARD_VERSION}", sidebar_title=PAINEL_TITULO, sidebar_icon=PAINEL_ICONE,
            require_admin=False,
        )
    except ValueError:  # já registrado (recarga da integração)
        pass
    except Exception:  # pragma: no cover - o card no dashboard continua funcionando
        _LOGGER.warning("Não foi possível pôr o Co-Baby Tracker na barra lateral.")


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Descarrega a instância."""
    unloaded = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if unloaded:
        familia = _familia(hass)
        coord = familia.bebes.get(entry.entry_id)
        familia.remover(entry.entry_id)
        if coord is not None:
            coord.async_parar()
        # Sem bebês: tira o item da barra lateral. Os serviços ficam (registrados no início do HA) e
        # respondem "Nenhum bebê configurado".
        if not familia.bebes:
            familia.parar()
            from homeassistant.components.frontend import async_remove_panel

            async_remove_panel(hass, PAINEL_URL)
    return unloaded


async def _async_options_updated(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Opções novas (alertas, nome, cor) valem na hora, sem recarregar a integração."""
    coordinator = getattr(entry, "runtime_data", None)
    if isinstance(coordinator, BabyCoordinator):
        coordinator.async_tick()
        _familia(hass).atualizar(exceto=coordinator)  # nome e cor no seletor dos outros


async def _async_register_frontend(hass: HomeAssistant) -> None:
    """Serve o arquivo do card e o injeta como módulo JS em todos os dashboards."""
    card_path = os.path.join(os.path.dirname(__file__), "www", CARD_FILENAME)

    try:
        from homeassistant.components.http import StaticPathConfig

        await hass.http.async_register_static_paths(
            [StaticPathConfig(CARD_URL, card_path, False)]
        )
    except ImportError:  # pragma: no cover - HA antigo
        hass.http.register_static_path(CARD_URL, card_path, False)

    # Injeta o card para o frontend carregá-lo sem passo manual em "Resources".
    try:
        from homeassistant.components.frontend import add_extra_js_url

        add_extra_js_url(hass, f"{CARD_URL}?v={CARD_VERSION}")
    except Exception:  # pragma: no cover
        _LOGGER.warning(
            "Não foi possível registrar o card automaticamente; "
            "adicione %s em Settings > Dashboards > Resources.",
            CARD_URL,
        )


def _register_services(hass: HomeAssistant) -> None:
    """Registra os serviços chamados pelo card e pelos atalhos do celular.

    Cada chamada vai para UM bebê: com um bebê só, ele; com dois ou mais, o que o atalho disser (campo `bebe`,
    nome ou aparelho, ou `config_entry_id`). Sem dizer, dá erro com os nomes: nunca grava em todos nem escolhe
    o primeiro por conta própria."""
    if hass.services.has_service(DOMAIN, SERVICE_FEED_START):
        return

    async def _for_each(handler, call: ServiceCall) -> None:  # nome antigo; agora é sempre um bebê só
        try:
            coord = _familia(hass).escolher(call.data.get(ATTR_CONFIG_ENTRY) or call.data.get(ATTR_BABY))
            token = QUEM.set(call.context.user_id)  # quem tocou no atalho, se o HA souber
            try:
                await handler(coord)
            finally:
                QUEM.reset(token)
        except InvalidValue as exc:  # pedido do atalho errado (bebê não dito, não achado, valor inválido)
            raise ServiceValidationError(str(exc)) from exc

    async def feed_start(call: ServiceCall) -> None:
        side = call.data[ATTR_SIDE]
        await _for_each(lambda c: c.feed_start(side), call)

    async def feed_stop(call: ServiceCall) -> None:
        await _for_each(lambda c: c.feed_stop(), call)

    async def log_feed(call: ServiceCall) -> None:
        side = call.data.get(ATTR_SIDE)
        method = call.data.get(ATTR_METHOD, METHOD_BREAST)
        duration = call.data.get(ATTR_DURATION)
        ml = call.data.get(ATTR_ML)
        await _for_each(lambda c: c.log_feed(side, method, duration, ml), call)

    async def log_diaper(call: ServiceCall) -> None:
        dtype = call.data[ATTR_DIAPER_TYPE]
        modelo = call.data.get(ATTR_DIAPER_ID)
        vazou = call.data.get(ATTR_LEAKED, False)
        await _for_each(lambda c: c.log_diaper(dtype, modelo, vazou), call)

    async def log_measure(call: ServiceCall) -> None:
        weight = call.data.get(ATTR_WEIGHT)
        height = call.data.get(ATTR_HEIGHT)
        await _for_each(lambda c: c.log_measure(weight, height), call)

    async def pump_start(call: ServiceCall) -> None:
        side = call.data[ATTR_SIDE]
        await _for_each(lambda c: c.pump_start(side), call)

    async def undo_last(call: ServiceCall) -> None:
        await _for_each(lambda c: c.undo_last(), call)

    async def feed_toggle(call: ServiceCall) -> None:
        side = call.data[ATTR_SIDE]
        await _for_each(lambda c: c.feed_toggle(side), call)

    async def sleep_toggle(call: ServiceCall) -> None:
        await _for_each(lambda c: c.sleep_toggle(), call)

    async def sleep_start(call: ServiceCall) -> None:
        await _for_each(lambda c: c.sleep_start(), call)

    async def sleep_stop(call: ServiceCall) -> None:
        await _for_each(lambda c: c.sleep_stop(), call)

    _BEBE = {vol.Optional(ATTR_BABY): cv.string, vol.Optional(ATTR_CONFIG_ENTRY): cv.string}

    hass.services.async_register(
        DOMAIN, SERVICE_FEED_START, feed_start,
        schema=vol.Schema({**_BEBE, vol.Required(ATTR_SIDE): vol.In(SIDES)}),
    )
    hass.services.async_register(DOMAIN, SERVICE_FEED_STOP, feed_stop, schema=vol.Schema(_BEBE))
    hass.services.async_register(
        DOMAIN, SERVICE_LOG_FEED, log_feed,
        schema=vol.Schema(
            {
                **_BEBE,
                vol.Optional(ATTR_SIDE): vol.In(SIDES),
                vol.Optional(ATTR_METHOD, default=METHOD_BREAST): vol.In(METHODS),
                vol.Optional(ATTR_DURATION): vol.Coerce(int),
                vol.Optional(ATTR_ML): vol.Coerce(float),
            }
        ),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_LOG_DIAPER, log_diaper,
        schema=vol.Schema(
            {
                **_BEBE,
                vol.Required(ATTR_DIAPER_TYPE): vol.In(DIAPER_TYPES),
                vol.Optional(ATTR_DIAPER_ID): str,
                vol.Optional(ATTR_LEAKED, default=False): bool,
            }
        ),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_LOG_MEASURE, log_measure,
        schema=vol.Schema(
            {
                **_BEBE,
                vol.Optional(ATTR_WEIGHT): vol.Coerce(float),
                vol.Optional(ATTR_HEIGHT): vol.Coerce(float),
            }
        ),
    )
    hass.services.async_register(
        DOMAIN, SERVICE_PUMP_START, pump_start,
        schema=vol.Schema({**_BEBE, vol.Required(ATTR_SIDE): vol.In(SIDES)}),
    )
    hass.services.async_register(DOMAIN, SERVICE_UNDO_LAST, undo_last, schema=vol.Schema(_BEBE))
    hass.services.async_register(
        DOMAIN, SERVICE_FEED_TOGGLE, feed_toggle,
        schema=vol.Schema({**_BEBE, vol.Required(ATTR_SIDE): vol.In(SIDES)}),
    )
    hass.services.async_register(DOMAIN, SERVICE_SLEEP_TOGGLE, sleep_toggle, schema=vol.Schema(_BEBE))
    hass.services.async_register(DOMAIN, SERVICE_SLEEP_START, sleep_start, schema=vol.Schema(_BEBE))
    hass.services.async_register(DOMAIN, SERVICE_SLEEP_STOP, sleep_stop, schema=vol.Schema(_BEBE))
