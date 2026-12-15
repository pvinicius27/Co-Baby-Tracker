"""A família: o que é da casa e não de um bebê.

Arquivo próprio (`.storage/co_baby_tracker.familia`), independente dos bebês: nenhum bebê depende do arquivo de
outro. Guarda o estoque compartilhado (pacotes e modelos de fralda), as compras de fralda e a conversa com o
CoFinance. Com um bebê só e sem estoque compartilhado, o arquivo nem é criado: tudo fica como sempre foi.
"""

from __future__ import annotations

import logging
from datetime import timedelta
from typing import TYPE_CHECKING, Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.event import async_call_later, async_track_time_interval
from homeassistant.helpers.storage import Store

from . import bebes as bebes_mod
from . import compras as compras_mod
from . import fraldas
from .const import DOMAIN, STORAGE_VERSION

if TYPE_CHECKING:
    from .coordinator import BabyCoordinator

_LOGGER = logging.getLogger(__name__)

CHAVE_FAMILIA = f"{DOMAIN}.familia"


class Familia:
    """Bebês ligados e o que eles dividem."""

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass
        self.bebes: dict[str, BabyCoordinator] = {}
        self._store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, CHAVE_FAMILIA)
        self.stock: list[dict[str, Any]] = []
        self.models: list[dict[str, Any]] = []
        self.compras: list[dict[str, Any]] = []
        self.cofinance_desde: int | None = None
        # Quem usou o estoque comum e quando: {entry_id: {"chave": arquivo, "faixas": [[início, fim|None]]}}.
        # Assim as trocas de um bebê arquivado (desativado) ou que voltou ao estoque próprio continuam descontadas.
        self.periodos: dict[str, dict[str, Any]] = {}
        self._trocas_guardadas: dict[str, list[dict[str, Any]]] = {}
        self._carregado = False
        self._parar_compras: list = []

    # ------------------------------------------------------------ arquivo
    async def carregar(self) -> None:
        if self._carregado:
            return
        dados = await self._store.async_load() or {}
        self.stock = fraldas.normalizar_estoque(dados.get("stock"))
        try:
            self.models = fraldas.normalizar_modelos(dados.get("models") or [])
        except Exception:  # noqa: BLE001 - modelo estragado não derruba a família
            self.models = []
        self.compras = compras_mod.normalizar_lista(dados.get("purchases"))
        self.cofinance_desde = dados.get("cofinance_since")
        self.periodos = {k: v for k, v in (dados.get("periods") or {}).items() if isinstance(v, dict)}
        for eid, info in self.periodos.items():  # trocas de quem não estiver ligado (lidas do arquivo do bebê)
            arq = await Store(self.hass, STORAGE_VERSION, info.get("chave") or "").async_load() if info.get("chave") else None
            self._trocas_guardadas[eid] = [e for e in (arq or {}).get("events", []) if e.get("type") == "diaper" and e.get("diaper_id")]
        self._carregado = True

    async def salvar(self) -> None:
        await self._store.async_save(
            {"stock": self.stock, "models": self.models, "purchases": self.compras, "cofinance_since": self.cofinance_desde,
             "periods": self.periodos}
        )

    # ------------------------------------------------------------ bebês
    @property
    def varios(self) -> bool:
        return len(self.bebes) > 1

    def ordem(self) -> list[BabyCoordinator]:
        """Bebês na ordem em que foram adicionados (o de sempre primeiro)."""
        return sorted(self.bebes.values(), key=lambda c: (not c.primeiro, c.criado_em))

    async def registrar(self, coord: BabyCoordinator) -> None:
        self.bebes[coord.entry.entry_id] = coord
        info = self.periodos.get(coord.entry.entry_id)
        if coord.estoque_compartilhado and not (info and info["faixas"] and info["faixas"][-1][1] is None):
            self.marcar(coord, True, desde=0)  # já nasceu usando o comum (ou versão anterior sem períodos)
            await self.salvar()
        if self.varios and not self.cofinance_desde and not self.compras:
            # Dois ou mais: as compras passam a ser da família. Copia (não move) as de cada bebê, para a mesma
            # compra não entrar de novo; o arquivo de cada bebê continua com a sua cópia.
            proprias = [c._compras_own for c in self.bebes.values()]
            desdes = [c._cofinance_desde_own for c in self.bebes.values() if c._cofinance_desde_own]
            if any(proprias) or desdes:
                self.compras = bebes_mod.compras_unidas(proprias)[-compras_mod.MAX_COMPRAS:]
                self.cofinance_desde = min(desdes) if desdes else None
                await self.salvar()
        self.atualizar()

    def marcar(self, coord: BabyCoordinator, sim: bool, desde: int | None = None) -> None:
        """Começa ou termina um período de uso do estoque comum."""
        import time

        agora = int(time.time() * 1000)
        info = self.periodos.setdefault(coord.entry.entry_id, {"chave": coord._storage_key, "faixas": []})
        info["chave"] = coord._storage_key
        aberta = info["faixas"] and info["faixas"][-1][1] is None
        if sim and not aberta:
            info["faixas"].append([agora if desde is None else desde, None])
        elif not sim and aberta:
            info["faixas"][-1][1] = agora

    def remover(self, entry_id: str) -> None:
        c = self.bebes.pop(entry_id, None)
        if c is not None:  # arquivado ou removido: as trocas dele continuam contando no estoque comum
            self._trocas_guardadas[entry_id] = [e for e in c._events if e.get("type") == "diaper" and e.get("diaper_id")]
        self.atualizar()

    def lista(self) -> list[dict[str, Any]]:
        """Para o seletor do card e para os atalhos."""
        return [
            {
                "id": c.entry.entry_id, "nome": c.baby_name, "prefixo": c.entity_prefix,
                "accent": c.settings().get("accent"), "birth_date": c.settings().get("birth_date"),
                "compartilha": c.estoque_compartilhado, "resumo": bebes_mod.resumo(c.data),
            }
            for c in self.ordem()
        ]

    def escolher(self, pedido: Any) -> BabyCoordinator:
        bid = bebes_mod.escolher([{"id": b["id"], "nome": b["nome"], "prefixo": b["prefixo"]} for b in self.lista()], pedido)
        return self.bebes[bid]

    # ------------------------------------------------------------ estoque compartilhado
    def compartilhando(self) -> list[BabyCoordinator]:
        return [c for c in self.ordem() if c.estoque_compartilhado]

    def fraldas_compartilhadas(self) -> list[dict[str, Any]]:
        """Trocas que gastaram o estoque comum: de cada bebê, só as do período em que ele o usava."""
        listas = []
        for eid, info in self.periodos.items():
            evs = self.bebes[eid]._events if eid in self.bebes else self._trocas_guardadas.get(eid, [])
            listas.append(bebes_mod.fraldas_no_periodo(evs, info.get("faixas") or []))
        return bebes_mod.fraldas_juntas(listas)

    def modelos_para_compras(self) -> list[dict[str, Any]]:
        """Modelos de todos os donos (família e cada bebê), para reconhecer a fralda de uma compra."""
        return bebes_mod.modelos_unidos([self.models] + [c._modelos_proprios for c in self.ordem()])

    def servicos_aviso(self) -> list[str]:
        return list(dict.fromkeys(s for c in self.ordem() for s in c.notify_services))

    @callback
    def atualizar(self, exceto: BabyCoordinator | None = None) -> None:
        """O que é da família mudou: os outros bebês recalculam (estoque, situação dos irmãos)."""
        for c in self.bebes.values():
            if c is not exceto and c.data is not None:
                c.async_set_updated_data(c._compute())

    # ------------------------------------------------------------ CoFinance (uma conversa só)
    @callback
    def iniciar_compras(self) -> None:
        if self._parar_compras:
            return

        async def _ver(_agora=None) -> None:
            bebes = self.ordem()
            if bebes:
                try:
                    await bebes[0].cofinance_verificar()
                except Exception:  # noqa: BLE001 - CoFinance fora do ar não derruba o bebê
                    _LOGGER.debug("Co-Baby: não deu para olhar as compras no CoFinance", exc_info=True)

        self._parar_compras = [
            async_track_time_interval(self.hass, _ver, timedelta(minutes=10)),
            async_call_later(self.hass, 90, _ver),
        ]

    @callback
    def parar(self) -> None:
        for p in self._parar_compras:
            p()
        self._parar_compras = []
