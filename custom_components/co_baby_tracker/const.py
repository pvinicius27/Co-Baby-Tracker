"""Constantes da integração Co-Baby Tracker."""

from __future__ import annotations

DOMAIN = "co_baby_tracker"

# Versão usada no cache-busting do card e exibida nos diagnósticos.
VERSION = "0.1.1"

# Versão do card (AAAA-MM-DD + letra). Muda a cada mudança no JS do card, para o
# navegador largar a cópia antiga. Padrão de publicação da casa.
CARD_VERSION = "2026-12-14n"

# --- Chaves de configuração (config entry) ---
CONF_BABY_NAME = "baby_name"
CONF_BIRTH_DATE = "birth_date"
CONF_NOTIFY_SERVICE = "notify_service"
CONF_FEED_ALERT_HOURS = "feed_alert_hours"
CONF_DIAPER_ALERT_HOURS = "diaper_alert_hours"
CONF_PUMP_HOURS = "pump_hours"
CONF_ACCENT = "accent"
CONF_NOTIFY_SERVICES = "notify_services"      # lista: vários celulares
CONF_GESTATION_WEEKS = "gestation_weeks"      # idade corrigida (prematuro)
CONF_SLEEP_NOTIFY = "sleep_notify"            # avisos da janela de sono
CONF_SLEEP_PREP_MIN = "sleep_prep_minutes"    # "prepare" X min antes
CONF_NAP_CAP_MIN = "nap_cap_minutes"          # limite da soneca; 0 = pela idade
CONF_NAP_WAKE = "nap_wake"                    # avisar a hora de acordar da soneca
CONF_MORNING_WAKE = "morning_wake"            # "HH:MM" para acordar de manhã; "" = não
CONF_NIGHT_FEED_WAKE = "night_feed_wake"      # recém-nascido: acordar para mamar
CONF_NIGHT_FEED_HOURS = "night_feed_hours"    # ... depois de X h sem mamar
CONF_PUMP_NOTIFY = "pump_notify"              # lembrete de bombear
CONF_BURP_MIN = "burp_minutes"              # meta do arroto depois da mamada; 0 = sem meta
CONF_DIAPERS = "diapers"                      # modelos de fralda (marca + tamanho)
CONF_STOCK_SHARED = "stock_shared"            # usa o estoque da família (compartilhado) em vez do próprio

# --- Vários bebês (ficam em entry.data; a instalação antiga recebe os valores de sempre) ---
CONF_ENTITY_PREFIX = "entity_prefix"          # "baby" (o de sempre) ou "baby_<nome>"
CONF_STORAGE_KEY = "storage_key"              # arquivo do bebê em .storage
CONF_CREATED = "created"                      # quando o bebê foi adicionado (ordem do seletor)
ENTITY_PREFIX_BASE = "baby"

DEFAULT_BABY_NAME = "Bebê"
DEFAULT_FEED_ALERT_HOURS = 4.0
DEFAULT_DIAPER_ALERT_HOURS = 6.0
DEFAULT_PUMP_HOURS = 2.0
DEFAULT_ACCENT = "rosa"
DEFAULT_SLEEP_PREP_MIN = 15
DEFAULT_NIGHT_FEED_HOURS = 4.0
DEFAULT_BURP_MIN = 10
ACCENTS = ["rosa", "azul", "lilas", "menta"]

# --- Tipos de evento guardados no histórico ---
EVENT_FEED = "feed"
EVENT_DIAPER = "diaper"
EVENT_MEASURE = "measure"
EVENT_PUMP = "pump"
EVENT_SLEEP = "sleep"
EVENT_MED = "med"
EVENT_TYPES = [EVENT_FEED, EVENT_DIAPER, EVENT_MEASURE, EVENT_PUMP, EVENT_SLEEP, EVENT_MED]

# --- Valores de domínio ---
SIDE_LEFT = "left"
SIDE_RIGHT = "right"
SIDES = [SIDE_LEFT, SIDE_RIGHT]

METHOD_BREAST = "breast"
METHOD_BOTTLE = "bottle"
METHOD_MIXED = "mixed"
METHODS = [METHOD_BREAST, METHOD_BOTTLE, METHOD_MIXED]

#: Unidades da dose de remédio.
MED_UNITS = ["gotas", "ml", "mg", "comprimido", "aplicação"]

DIAPER_PEE = "pee"
DIAPER_POOP = "poop"
DIAPER_BOTH = "both"
DIAPER_TYPES = [DIAPER_PEE, DIAPER_POOP, DIAPER_BOTH]

# --- Serviços ---
SERVICE_FEED_START = "feed_start"
SERVICE_FEED_STOP = "feed_stop"
SERVICE_LOG_FEED = "log_feed"
SERVICE_LOG_DIAPER = "log_diaper"
SERVICE_LOG_MEASURE = "log_measure"
SERVICE_PUMP_START = "pump_start"
SERVICE_UNDO_LAST = "undo_last"
SERVICE_FEED_TOGGLE = "feed_toggle"
SERVICE_SLEEP_TOGGLE = "sleep_toggle"
SERVICE_SLEEP_START = "sleep_start"
SERVICE_SLEEP_STOP = "sleep_stop"

# --- Atributos de serviço ---
ATTR_SIDE = "side"
ATTR_METHOD = "method"
ATTR_DIAPER_TYPE = "type"
ATTR_WEIGHT = "weight"
ATTR_HEIGHT = "height"
ATTR_DURATION = "duration_seconds"
ATTR_ML = "ml"
ATTR_DIAPER_ID = "diaper_id"
ATTR_LEAKED = "leaked"
ATTR_BABY = "bebe"                           # nome ou id do bebê (obrigatório com dois ou mais)
ATTR_CONFIG_ENTRY = "config_entry_id"

# --- Ambiente ---
# True só no Co-Baby Tracker DEV (gerado por dev/gerar_dev.py): nenhum aviso sai para celulares e o CoFinance
# não é consultado. Na versão normal fica sempre False.
MODO_DEV = False

# --- Infra do card no frontend ---
CARD_FILENAME = "co-baby-tracker-card.js"
CARD_URL = f"/{DOMAIN}_static/{CARD_FILENAME}"
# Item na barra lateral do HA (abre o app em tela cheia, sem montar painel).
PAINEL_URL = "co-baby"
PAINEL_ICONE = "mdi:baby-carriage"
PAINEL_TITULO = "Bebê"

# Dispatcher: sinal enviado quando os dados mudam (usado pelos tiques de refresh).
SIGNAL_UPDATE = f"{DOMAIN}_update"

PLATFORMS = ["sensor", "binary_sensor"]

# Storage
STORAGE_KEY = DOMAIN
STORAGE_VERSION = 1
