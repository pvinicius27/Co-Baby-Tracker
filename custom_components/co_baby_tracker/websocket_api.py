"""Canal do card com a integração (WebSocket do próprio HA, sem token).

O card chama estes comandos pela conexão que já está aberta no navegador ou no
app. Cada ação devolve o registro criado, para o "Desfazer" saber o que apagar,
e o estado novo, para a tela não esperar o próximo tique.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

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
    CONF_STOCK_SHARED,
    DOMAIN,
    EVENT_TYPES,
)
from .bebes import QUEM
from .fraldas import normalizar_modelos
from .importar import ler_exportacao
from .logic import InvalidValue


def _coord(hass: HomeAssistant, connection, msg: dict[str, Any], escrever: bool = True):
    """O bebê do comando (`baby` = id da entrada). Ler sem dizer: o primeiro (só mostra). Gravar sem dizer, com dois
    ou mais bebês: erro, para nunca registrar no bebê errado. Devolve None depois de responder o erro."""
    fam = hass.data.get(DOMAIN)
    if fam is None or not getattr(fam, "bebes", None):
        connection.send_error(msg["id"], "not_loaded", "Co-Baby Tracker não está configurado.")
        return None
    pedido = msg.get("baby")
    try:
        coord = fam.escolher(pedido)
    except InvalidValue as exc:
        if not escrever:  # só mostrar: sem bebê (ou bebê que não existe mais), mostra o primeiro e o card escolhe
            coord = fam.ordem()[0]
        else:
            connection.send_error(msg["id"], "escolha_bebe", str(exc))
            return None
    # Quem tocou: o usuário desta conexão (o HA garante quem está logado). Vale só para este comando.
    QUEM.set(connection.user.id if getattr(connection, "user", None) else None)
    return coord


async def _usuarios(hass: HomeAssistant) -> dict[str, str]:
    """Nomes dos usuários do HA, para mostrar quem registrou."""
    try:
        return {u.id: u.name for u in await hass.auth.async_get_users() if not u.system_generated and u.name}
    except Exception:  # noqa: BLE001 - sem nomes, a tela só não mostra "por"
        return {}


async def _snap(hass: HomeAssistant, coord) -> dict[str, Any]:
    s = coord.snapshot()
    s["baby_id"] = coord.entry.entry_id
    s["babies"] = coord.familia.lista()
    s["users"] = await _usuarios(hass)
    return s


@callback
def async_register(hass: HomeAssistant) -> None:
    if hass.data.get(f"{DOMAIN}_ws"):
        return
    hass.data[f"{DOMAIN}_ws"] = True
    websocket_api.async_register_command(hass, ws_snapshot)
    websocket_api.async_register_command(hass, ws_events)
    websocket_api.async_register_command(hass, ws_action)
    websocket_api.async_register_command(hass, ws_settings)
    websocket_api.async_register_command(hass, ws_reset)
    websocket_api.async_register_command(hass, ws_import)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/snapshot", vol.Optional("baby"): str})
@websocket_api.async_response
async def ws_snapshot(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    coord = _coord(hass, connection, msg, escrever=False)
    if coord is None:
        return
    connection.send_result(msg["id"], await _snap(hass, coord))


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/events",
        vol.Optional("baby"): str,
        vol.Optional("since"): vol.Coerce(int),
        vol.Optional("kinds"): [vol.In(EVENT_TYPES)],
    }
)
@websocket_api.async_response
async def ws_events(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    coord = _coord(hass, connection, msg, escrever=False)
    if coord is None:
        return
    connection.send_result(
        msg["id"], {"events": coord.events(msg.get("since"), msg.get("kinds"))}
    )


ACTIONS = {
    "feed_toggle": lambda c, d: c.feed_toggle(d["side"], d.get("method", "breast"), d.get("seen", "?")),
    "feed_stop": lambda c, d: c.feed_stop(),
    "log_feed": lambda c, d: c.log_feed(
        d.get("side"), d.get("method", "breast"), d.get("duration_seconds"), d.get("ml"), d.get("end")
    ),
    "log_sleep": lambda c, d: c.log_sleep(d.get("ts"), d.get("end")),
    "active_shift": lambda c, d: c.active_shift(d.get("kind"), d.get("minutes")),
    "sleep_toggle": lambda c, d: c.sleep_toggle(d.get("seen")),
    "sleep_start": lambda c, d: c.sleep_start(),
    "sleep_stop": lambda c, d: c.sleep_stop(),
    "log_diaper": lambda c, d: c.log_diaper(d["type"], d.get("diaper_id"), bool(d.get("leaked")), d.get("note"), d.get("ts")),
    "log_measure": lambda c, d: c.log_measure(d.get("weight"), d.get("height"), d.get("ts")),
    "pump": lambda c, d: c.pump_start(d["side"]),
    "log_med": lambda c, d: c.log_med(d.get("name"), d.get("dose"), d.get("unit"), d.get("ts")),
    "edit_event": lambda c, d: c.edit_event(d["id"], d.get("changes") or {}),
    "delete_event": lambda c, d: c.delete_event(d["id"]),
    "cancel_active": lambda c, d: c.cancel_active(d["kind"]),
    "restore": lambda c, d: c.restore(d["id"]),
    "undo_pair": lambda c, d: c.undo_pair(d["cancel"], d["id"]),
    "feed_pause": lambda c, d: c.feed_pause(),
    "feed_resume": lambda c, d: c.feed_resume(),
    "feed_complement": lambda c, d: c.feed_complement(d.get("ml"), d.get("id")),
    "feed_separate": lambda c, d: c.feed_separate(d["id"]),
    "question_add": lambda c, d: c.question_add(d.get("text")),
    "question_edit": lambda c, d: c.question_edit(d["id"], d.get("changes") or {}),
    "question_delete": lambda c, d: c.question_delete(d["id"]),
    "question_restore": lambda c, d: c.question_restore(d.get("item")),
    "vaccine_add": lambda c, d: c.vaccine_add(d.get("name"), d.get("date")),
    "vaccine_edit": lambda c, d: c.vaccine_edit(d["id"], d.get("changes") or {}),
    "vaccine_delete": lambda c, d: c.vaccine_delete(d["id"]),
    "vaccine_restore": lambda c, d: c.vaccine_restore(d.get("item")),
    "stock_add": lambda c, d: c.stock_add(d.get("diaper_id"), d.get("tipo"), d.get("qtd"), d.get("quando"), d.get("soma")),
    "stock_delete": lambda c, d: c.stock_delete(d["id"]),
    "purchase_accept": lambda c, d: c.purchase_accept(d["id"], d.get("pacotes")),
    "purchase_ignore": lambda c, d: c.purchase_ignore(d["id"]),
    "purchase_test": lambda c, d: c.purchase_test(),
    "purchase_import": lambda c, d: c.purchase_import(),
    "purchase_link": lambda c, d: c.purchase_link(d["id"], bool(d.get("mesma")), d.get("ids")),
    "purchase_remove": lambda c, d: c.purchase_remove(d["id"]),
    "stock_delete_manual": lambda c, d: c.stock_delete_manual(d.get("ids")),
    "purchase_check": lambda c, d: c.cofinance_verificar(),
}


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/action",
        vol.Optional("baby"): str,
        vol.Required("action"): vol.In(list(ACTIONS)),
        vol.Optional("data", default={}): dict,
    }
)
@websocket_api.async_response
async def ws_action(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    coord = _coord(hass, connection, msg, escrever=True)
    if coord is None:
        return
    try:
        result = await ACTIONS[msg["action"]](coord, msg["data"])
    except InvalidValue as exc:
        connection.send_error(msg["id"], "invalid", str(exc))
        return
    except (KeyError, TypeError, ValueError):
        connection.send_error(msg["id"], "invalid", "Dados incompletos para esta ação.")
        return
    connection.send_result(msg["id"], {"result": result, "snapshot": await _snap(hass, coord)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/reset",
        vol.Optional("baby"): str,
        vol.Required("mode"): vol.In(["events", "all"]),
        vol.Required("confirm"): str,
    }
)
@websocket_api.async_response
async def ws_reset(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Começar do zero. Só com a palavra de confirmação, para não apagar sem querer."""
    coord = _coord(hass, connection, msg, escrever=True)
    if coord is None:
        return
    if msg["confirm"].strip().upper() != "ZERAR":
        connection.send_error(msg["id"], "invalid", "Digite ZERAR para confirmar.")
        return
    await coord.reset(msg["mode"] == "all")
    connection.send_result(msg["id"], await _snap(hass, coord))


def _hours(value: Any) -> float:
    v = float(value)
    if not 0.5 <= v <= 24:
        raise vol.Invalid("de 0,5 a 24 h")
    return v


#: Cada ajuste e o que ele aceita (vale para "Salvar ajustes" e para importar).
CAMPOS_AJUSTES = {
    CONF_BABY_NAME: vol.All(str, vol.Length(max=60)),
    CONF_BIRTH_DATE: vol.Any(None, vol.Match(r"^\d{4}-\d{2}-\d{2}$")),
    CONF_ACCENT: vol.In(ACCENTS),
    CONF_FEED_ALERT_HOURS: _hours,
    CONF_DIAPER_ALERT_HOURS: _hours,
    CONF_PUMP_HOURS: _hours,
    CONF_NOTIFY_SERVICE: vol.Any("", vol.Match(r"^notify\.[a-z0-9_]+$")),
    CONF_NOTIFY_SERVICES: [vol.Match(r"^notify\.[a-z0-9_]+$")],
    CONF_GESTATION_WEEKS: vol.Any(None, vol.All(vol.Coerce(int), vol.Range(min=22, max=42))),
    CONF_SLEEP_NOTIFY: bool,
    CONF_SLEEP_PREP_MIN: vol.All(vol.Coerce(int), vol.Range(min=0, max=60)),
    CONF_BURP_MIN: vol.All(vol.Coerce(int), vol.Range(min=0, max=60)),
    CONF_NAP_CAP_MIN: vol.All(vol.Coerce(int), vol.Range(min=0, max=300)),
    CONF_NAP_WAKE: bool,
    CONF_MORNING_WAKE: vol.Any("", vol.Match(r"^([01]\d|2[0-3]):[0-5]\d$")),
    CONF_NIGHT_FEED_WAKE: bool,
    CONF_NIGHT_FEED_HOURS: vol.All(vol.Coerce(float), vol.Range(min=2, max=6)),
    CONF_PUMP_NOTIFY: bool,
    CONF_DIAPERS: list,
}


def _ajustes_validos(ajustes: dict[str, Any]) -> dict[str, Any]:
    """Do arquivo importado, só o que passa na mesma régua da tela de Ajustes."""
    out: dict[str, Any] = {}
    for k, v in ajustes.items():
        regra = CAMPOS_AJUSTES.get(k)
        if regra is None or k in (CONF_NOTIFY_SERVICE, CONF_NOTIFY_SERVICES):
            continue
        try:
            out[k] = vol.Schema(regra)(v)
            if k == CONF_DIAPERS:
                out[k] = normalizar_modelos(out[k])
            if k == CONF_BABY_NAME:
                out[k] = out[k].strip() or "Bebê"
        except (vol.Invalid, InvalidValue):
            continue
    return out


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/import",
        vol.Optional("baby"): str,
        vol.Required("data"): dict,
        vol.Optional("confirm", default=""): str,
        vol.Optional("preview", default=False): bool,
    }
)
@websocket_api.async_response
async def ws_import(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    """Importar um JSON exportado. Com preview: só confere e resume."""
    coord = _coord(hass, connection, msg, escrever=True)
    if coord is None:
        return
    try:
        if msg["preview"]:
            connection.send_result(msg["id"], {"resumo": coord.previa_importacao(msg["data"])})
            return
        if msg["confirm"].strip().upper() != "ZERAR":
            connection.send_error(msg["id"], "invalid", "Digite ZERAR para confirmar.")
            return
        ajustes = _ajustes_validos(ler_exportacao(msg["data"])["ajustes"])
        resumo = await coord.importar(msg["data"], ajustes)
    except InvalidValue as exc:
        connection.send_error(msg["id"], "invalid", str(exc))
        return
    connection.send_result(msg["id"], {"resumo": resumo, "snapshot": await _snap(hass, coord)})


@websocket_api.websocket_command(
    {
        vol.Required("type"): f"{DOMAIN}/settings",
        vol.Optional("baby"): str,
        **{vol.Optional(k): v for k, v in CAMPOS_AJUSTES.items()},
        vol.Optional(CONF_STOCK_SHARED): bool,
    }
)
@websocket_api.async_response
async def ws_settings(hass: HomeAssistant, connection, msg: dict[str, Any]) -> None:
    coord = _coord(hass, connection, msg, escrever=True)
    if coord is None:
        return
    novos = {k: v for k, v in msg.items() if k not in ("id", "type", "baby")}
    compartilhar = novos.pop(CONF_STOCK_SHARED, None)
    if compartilhar is not None:
        await coord.definir_compartilhado(compartilhar)
    if CONF_BABY_NAME in novos:
        novos[CONF_BABY_NAME] = novos[CONF_BABY_NAME].strip()
    if CONF_DIAPERS in novos:
        try:
            novos[CONF_DIAPERS] = normalizar_modelos(novos[CONF_DIAPERS])
        except InvalidValue as exc:
            connection.send_error(msg["id"], "invalid", str(exc))
            return
        await coord.ajustar_trocas(novos[CONF_DIAPERS])
        if await coord.salvar_modelos(novos[CONF_DIAPERS]):
            novos.pop(CONF_DIAPERS)  # estoque da família: os modelos ficam no arquivo da família
    if CONF_NOTIFY_SERVICES in novos:
        # O campo antigo (um celular só) acompanha a lista, para a tela de
        # opções do HA não mostrar outra coisa.
        lista = list(dict.fromkeys(novos[CONF_NOTIFY_SERVICES]))
        novos[CONF_NOTIFY_SERVICES] = lista
        novos[CONF_NOTIFY_SERVICE] = lista[0] if lista else ""
    hass.config_entries.async_update_entry(
        coord.entry, options={**coord.entry.options, **novos}
    )
    connection.send_result(msg["id"], await _snap(hass, coord))
