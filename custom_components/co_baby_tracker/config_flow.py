"""Config flow do Co-Baby Tracker: tela de configuração ao adicionar a integração.

A instalação pede só o essencial (nome e nascimento). O resto — celulares
que recebem avisos, fraldas, janela de sono, cor — se ajusta no próprio card,
em Ajustes. As opções do HA repetem os avisos para quem preferir por lá.
"""

from __future__ import annotations

import time
import uuid
from typing import Any

import voluptuous as vol

from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    OptionsFlow,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import selector

from .const import (
    CONF_BABY_NAME,
    CONF_BIRTH_DATE,
    CONF_CREATED,
    CONF_DIAPER_ALERT_HOURS,
    CONF_ENTITY_PREFIX,
    CONF_STOCK_SHARED,
    CONF_STORAGE_KEY,
    ENTITY_PREFIX_BASE,
    CONF_FEED_ALERT_HOURS,
    CONF_NOTIFY_SERVICE,
    CONF_NOTIFY_SERVICES,
    CONF_PUMP_HOURS,
    DEFAULT_BABY_NAME,
    DEFAULT_DIAPER_ALERT_HOURS,
    DEFAULT_FEED_ALERT_HOURS,
    DEFAULT_PUMP_HOURS,
    DOMAIN,
    STORAGE_KEY,
)
from .bebes import chave_arquivo, prefixo_novo

#: Serviços notify que não são um aparelho de verdade.
_NAO_APARELHO = {"notify", "send_message", "persistent_notification"}


def _hours_selector() -> selector.NumberSelector:
    return selector.NumberSelector(
        selector.NumberSelectorConfig(
            min=0.5, max=24, step=0.5, mode=selector.NumberSelectorMode.BOX, unit_of_measurement="h"
        )
    )


def _aparelhos(hass: HomeAssistant) -> list[selector.SelectOptionDict]:
    nomes = sorted(n for n in hass.services.async_services().get("notify", {}) if n not in _NAO_APARELHO)
    return [
        selector.SelectOptionDict(
            value=f"notify.{n}", label=n.removeprefix("mobile_app_").replace("_", " ")
        )
        for n in nomes
    ]


class BabyTrackerConfigFlow(ConfigFlow, domain=DOMAIN):
    """Fluxo de criação da integração: uma entrada por bebê.

    O primeiro bebê usa o arquivo e as entidades de sempre (`sensor.baby_*`); cada bebê novo ganha arquivo e
    entidades com o nome dele (`sensor.baby_theo_*`). Nenhum bebê depende do arquivo de outro."""

    VERSION = 1
    MINOR_VERSION = 2  # 1.2: prefixo, arquivo e ordem no entry.data (compatível: a versão anterior ainda abre)

    async def async_step_user(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        outros = self._async_current_entries(include_ignore=False)

        if user_input is not None:
            nome = (user_input.get(CONF_BABY_NAME) or "").strip() or DEFAULT_BABY_NAME
            bebe_id = uuid.uuid4().hex
            await self.async_set_unique_id(bebe_id)
            self._abort_if_unique_id_configured()
            usados = {e.data.get(CONF_ENTITY_PREFIX) or ENTITY_PREFIX_BASE for e in outros}
            primeiro = not outros
            return self.async_create_entry(
                title=nome,
                data={
                    CONF_BABY_NAME: nome,
                    CONF_BIRTH_DATE: user_input.get(CONF_BIRTH_DATE),
                    CONF_ENTITY_PREFIX: ENTITY_PREFIX_BASE if primeiro else prefixo_novo(ENTITY_PREFIX_BASE, nome, usados),
                    CONF_STORAGE_KEY: chave_arquivo(STORAGE_KEY, primeiro, bebe_id),
                    CONF_CREATED: int(time.time() * 1000),
                },
                options={
                    CONF_BABY_NAME: nome,
                    CONF_BIRTH_DATE: user_input.get(CONF_BIRTH_DATE),
                    CONF_FEED_ALERT_HOURS: DEFAULT_FEED_ALERT_HOURS,
                    CONF_DIAPER_ALERT_HOURS: DEFAULT_DIAPER_ALERT_HOURS,
                    CONF_PUMP_HOURS: DEFAULT_PUMP_HOURS,
                    CONF_STOCK_SHARED: bool(outros) and bool(user_input.get(CONF_STOCK_SHARED, False)),
                },
            )

        campos: dict[Any, Any] = {
            vol.Required(CONF_BABY_NAME, default=DEFAULT_BABY_NAME): str,
            vol.Optional(CONF_BIRTH_DATE): selector.DateSelector(),
        }
        if outros:  # segundo bebê em diante: as fraldas são as mesmas?
            campos[vol.Optional(CONF_STOCK_SHARED, default=False)] = selector.BooleanSelector()
        return self.async_show_form(step_id="user", data_schema=vol.Schema(campos))

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return BabyTrackerOptionsFlow()


class BabyTrackerOptionsFlow(OptionsFlow):
    """Avisos pelas opções do HA (o card em Ajustes mostra o mesmo)."""

    async def async_step_init(
        self, user_input: dict[str, Any] | None = None
    ) -> ConfigFlowResult:
        opts = self.config_entry.options
        if user_input is not None:
            lista = list(dict.fromkeys(user_input.get(CONF_NOTIFY_SERVICES) or []))
            # Mantém o que o card guardou (nome, cor, fraldas, sono...).
            return self.async_create_entry(
                title="",
                data={
                    **opts,
                    **user_input,
                    CONF_NOTIFY_SERVICES: lista,
                    CONF_NOTIFY_SERVICE: lista[0] if lista else "",
                },
            )

        atuais = opts.get(CONF_NOTIFY_SERVICES)
        if atuais is None:
            atuais = [opts[CONF_NOTIFY_SERVICE]] if opts.get(CONF_NOTIFY_SERVICE) else []
        aparelhos = _aparelhos(self.hass)
        validos = {a["value"] for a in aparelhos}
        schema = vol.Schema(
            {
                vol.Optional(
                    CONF_NOTIFY_SERVICES, default=[a for a in atuais if a in validos]
                ): selector.SelectSelector(
                    selector.SelectSelectorConfig(
                        options=aparelhos, multiple=True, mode=selector.SelectSelectorMode.LIST
                    )
                ),
                vol.Optional(
                    CONF_FEED_ALERT_HOURS,
                    default=opts.get(CONF_FEED_ALERT_HOURS, DEFAULT_FEED_ALERT_HOURS),
                ): _hours_selector(),
                vol.Optional(
                    CONF_DIAPER_ALERT_HOURS,
                    default=opts.get(CONF_DIAPER_ALERT_HOURS, DEFAULT_DIAPER_ALERT_HOURS),
                ): _hours_selector(),
                vol.Optional(
                    CONF_PUMP_HOURS,
                    default=opts.get(CONF_PUMP_HOURS, DEFAULT_PUMP_HOURS),
                ): _hours_selector(),
            }
        )
        return self.async_show_form(step_id="init", data_schema=schema)
