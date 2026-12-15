"""Sensores binários de alerta (atraso de mamada / fralda)."""

from __future__ import annotations

from homeassistant.components.binary_sensor import (
    ENTITY_ID_FORMAT,
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .coordinator import BabyCoordinator
from .entity import BabyBaseEntity

ALERTS = (
    ("feed_overdue", "Mamada atrasada", "mdi:baby-bottle-outline", "feed_overdue"),
    ("diaper_overdue", "Fralda atrasada", "mdi:alert-circle-outline", "diaper_overdue"),
)


async def async_setup_entry(
    hass: HomeAssistant, entry: ConfigEntry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: BabyCoordinator = entry.runtime_data
    async_add_entities(
        BabyBinarySensor(coordinator, key, name, icon, data_key)
        for key, name, icon, data_key in ALERTS
    )


class BabyBinarySensor(BabyBaseEntity, BinarySensorEntity):
    """Liga quando o tempo desde o último evento passa do limite configurado."""

    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    def __init__(
        self,
        coordinator: BabyCoordinator,
        key: str,
        name: str,
        icon: str,
        data_key: str,
    ) -> None:
        super().__init__(coordinator, key, ENTITY_ID_FORMAT)
        self._data_key = data_key
        self._attr_name = name
        self._attr_icon = icon

    @property
    def is_on(self) -> bool:
        return bool(self.coordinator.data.get(self._data_key))
