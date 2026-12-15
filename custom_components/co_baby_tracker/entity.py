"""Base comum das entidades do Co-Baby Tracker."""

from __future__ import annotations

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.entity import async_generate_entity_id
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN, VERSION
from .coordinator import BabyCoordinator


class BabyBaseEntity(CoordinatorEntity[BabyCoordinator]):
    """Agrupa todas as entidades sob um único dispositivo 'Co-Baby Tracker'."""

    _attr_has_entity_name = True

    def __init__(
        self, coordinator: BabyCoordinator, key: str, entity_id_format: str
    ) -> None:
        super().__init__(coordinator)
        self._key = key
        self._attr_unique_id = f"{coordinator.entry.entry_id}_{key}"
        # entity_id estável, independente do idioma: sensor.baby_last_feed (o bebê de sempre) ou
        # sensor.baby_<nome>_last_feed (cada bebê novo). O registro do HA mantém o que já existe.
        self.entity_id = async_generate_entity_id(
            entity_id_format, f"{coordinator.entity_prefix}_{key}", hass=coordinator.hass
        )

    @property
    def device_info(self) -> DeviceInfo:
        baby = self.coordinator.baby_name
        return DeviceInfo(
            identifiers={(DOMAIN, self.coordinator.entry.entry_id)},
            name=f"Co-Baby Tracker — {baby}",
            manufacturer="Co-Baby Tracker",
            model="Diário do bebê",
            sw_version=VERSION,
        )
