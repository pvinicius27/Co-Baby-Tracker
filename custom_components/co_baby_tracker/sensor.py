"""Sensores do Co-Baby Tracker (derivados do histórico)."""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from homeassistant.components.sensor import (
    ENTITY_ID_FORMAT,
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.util import dt as dt_util

from .coordinator import BabyCoordinator
from .entity import BabyBaseEntity


def _ms_to_dt(ms: int | None) -> datetime | None:
    if ms is None:
        return None
    return dt_util.utc_from_timestamp(ms / 1000)


def _minutes_ago(ms: int | None) -> int | None:
    if ms is None:
        return None
    return int((dt_util.utcnow().timestamp() * 1000 - ms) / 60000)


def _attrs_sono(p: dict[str, Any]) -> dict[str, Any]:
    prox = p.get("proxima") or {}
    return {
        "type": prox.get("tipo"),
        "window_end": _ms_to_dt(prox.get("fim")),
        "prepare_at": _ms_to_dt(prox.get("preparar")),
        "wake_window_minutes": prox.get("janela_min"),
        "bedtime": _ms_to_dt(p.get("hora_dormir")),
        "awake_since": _ms_to_dt(p.get("acordou_em")),
        "learning": (p.get("calibracao") or {}).get("estado"),
    }


@dataclass(frozen=True, kw_only=True)
class BabySensorSpec:
    """Descrição de um sensor e como extrair o valor do estado derivado."""

    key: str
    name: str
    icon: str
    value: Callable[[dict[str, Any]], Any]
    device_class: SensorDeviceClass | None = None
    state_class: SensorStateClass | None = None
    unit: str | None = None
    attrs: Callable[[dict[str, Any]], dict[str, Any]] | None = None


SENSORS: tuple[BabySensorSpec, ...] = (
    BabySensorSpec(
        key="last_feed",
        name="Última mamada",
        icon="mdi:baby-bottle-outline",
        device_class=SensorDeviceClass.TIMESTAMP,
        value=lambda d: _ms_to_dt(d.get("last_feed_end") or d["last_feed"]["end"]) if d["last_feed"] else None,
        attrs=lambda d: {
            "side": d["last_feed"]["side"],
            "method": d["last_feed"]["method"],
            "ml": d["last_feed"].get("ml"),
            "minutes_ago": _minutes_ago(d.get("last_feed_end") or d["last_feed"]["end"]),
        }
        if d["last_feed"]
        else {},
    ),
    BabySensorSpec(
        key="feeds_today",
        name="Mamadas hoje",
        icon="mdi:counter",
        state_class=SensorStateClass.MEASUREMENT,
        value=lambda d: d["feeds_today"],
    ),
    BabySensorSpec(
        key="next_side",
        name="Próximo lado",
        icon="mdi:arrow-left-right",
        value=lambda d: d["next_side"],
    ),
    BabySensorSpec(
        key="active_feeding",
        name="Mamada em curso",
        icon="mdi:timer-outline",
        value=lambda d: (d["active_feed"]["side"] if d["active_feed"] else "none"),
        attrs=lambda d: {
            "start": _ms_to_dt(d["active_feed"]["start"]),
            "elapsed_seconds": int(
                dt_util.utcnow().timestamp() - d["active_feed"]["start"] / 1000
            ),
        }
        if d["active_feed"]
        else {},
    ),
    BabySensorSpec(
        key="last_diaper",
        name="Última fralda",
        icon="mdi:baby",
        device_class=SensorDeviceClass.TIMESTAMP,
        value=lambda d: _ms_to_dt(d["last_diaper"]["ts"]) if d["last_diaper"] else None,
        attrs=lambda d: {
            "type": d["last_diaper"]["diaper_type"],
            "minutes_ago": _minutes_ago(d["last_diaper"]["ts"]),
            "model": f"{d['last_diaper'].get('brand') or ''} {d['last_diaper'].get('size') or ''}".strip() or None,
            "leaked": bool(d["last_diaper"].get("leaked")),
        }
        if d["last_diaper"]
        else {},
    ),
    BabySensorSpec(
        key="diapers_today",
        name="Fraldas hoje",
        icon="mdi:counter",
        state_class=SensorStateClass.MEASUREMENT,
        value=lambda d: d["diapers_today"],
    ),
    BabySensorSpec(
        key="weight",
        name="Peso",
        icon="mdi:scale-bathroom",
        device_class=SensorDeviceClass.WEIGHT,
        state_class=SensorStateClass.MEASUREMENT,
        unit="kg",
        value=lambda d: d["weight"],
    ),
    BabySensorSpec(
        key="height",
        name="Altura",
        icon="mdi:human-male-height",
        device_class=SensorDeviceClass.DISTANCE,
        state_class=SensorStateClass.MEASUREMENT,
        unit="cm",
        value=lambda d: d["height"],
    ),
    BabySensorSpec(
        key="pump_next",
        name="Próximo bombeamento",
        icon="mdi:timer-sand",
        device_class=SensorDeviceClass.TIMESTAMP,
        value=lambda d: _ms_to_dt(d["pump_next"]),
    ),
    BabySensorSpec(
        key="sleep_status",
        name="Sono",
        icon="mdi:sleep",
        value=lambda d: "sleeping" if d.get("active_sleep") else "awake",
        attrs=lambda d: {
            "start": _ms_to_dt(d["active_sleep"]["start"]),
            "wake_by": _ms_to_dt(((d.get("sleep_plan") or {}).get("dormindo") or {}).get("acordar_ate")),
        }
        if d.get("active_sleep")
        else {},
    ),
    BabySensorSpec(
        key="next_sleep",
        name="Próximo sono",
        icon="mdi:sleep",
        device_class=SensorDeviceClass.TIMESTAMP,
        value=lambda d: _ms_to_dt((d.get("sleep_plan") or {}).get("proxima", {}).get("inicio"))
        if (d.get("sleep_plan") or {}).get("proxima")
        else None,
        attrs=lambda d: _attrs_sono(d.get("sleep_plan") or {}),
    ),
    BabySensorSpec(
        key="sleep_today",
        name="Sono hoje",
        icon="mdi:sleep",
        state_class=SensorStateClass.MEASUREMENT,
        unit="min",
        value=lambda d: int(d.get("sleep_today_ms", 0) // 60000),
    ),
)


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: BabyCoordinator = entry.runtime_data
    async_add_entities(BabySensor(coordinator, spec) for spec in SENSORS)


class BabySensor(BabyBaseEntity, SensorEntity):
    """Um sensor derivado do estado do coordenador."""

    def __init__(self, coordinator: BabyCoordinator, spec: BabySensorSpec) -> None:
        super().__init__(coordinator, spec.key, ENTITY_ID_FORMAT)
        self._spec = spec
        self._attr_name = spec.name
        self._attr_icon = spec.icon
        self._attr_device_class = spec.device_class
        self._attr_state_class = spec.state_class
        self._attr_native_unit_of_measurement = spec.unit

    @property
    def native_value(self) -> Any:
        return self._spec.value(self.coordinator.data)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        if self._spec.attrs is None:
            return None
        return self._spec.attrs(self.coordinator.data)
