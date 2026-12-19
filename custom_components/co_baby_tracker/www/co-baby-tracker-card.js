/**
 * Co-Baby Tracker — card "aplicativo" de tela cheia (JavaScript puro, sem build).
 *
 * Feito primeiro para o celular: menu embaixo (Início, Mamadas, Fraldas, Sono,
 * Saúde: remédios e crescimento), Ajustes na engrenagem, tudo de 1 toque com confirmação e "Desfazer".
 * Com 760 px ou mais de largura o menu vai para uma coluna à esquerda.
 * A lâmpada do topo troca claro/escuro só neste aparelho (fica no navegador).
 * Conversa com a integração pelo WebSocket do próprio HA (comandos
 * `co_baby_tracker/*`). Os dados ficam só no `.storage` do HA.
 */

const CARD_VERSION = "2026-12-14n";
const WS = "co_baby_tracker";

// ------------------------------------------------------------------ cores
const BASE = {
  claro: { fundo: "#FBF7F8", cartao: "#FFFFFF", cartao2: "#F4EDF0", linha: "#E8DDE2", texto: "#2A2125", texto2: "#6B5E64", erro: "#B3261E" },
  escuro: { fundo: "#141113", cartao: "#1E191C", cartao2: "#292226", linha: "#382F34", texto: "#EEE5E9", texto2: "#A99CA2", erro: "#F2B8B5" },
};
const ACENTOS = {
  rosa: { nome: "Rosa", claro: ["#A34969", "#F7E3EA"], escuro: ["#E79BB5", "#3A2630"] },
  azul: { nome: "Azul", claro: ["#3A68A3", "#E2EBF6"], escuro: ["#93B6E6", "#1F2A3A"] },
  lilas: { nome: "Lilás", claro: ["#7353AB", "#ECE5F6"], escuro: ["#BCA5E8", "#2B2438"] },
  menta: { nome: "Menta", claro: ["#2A7564", "#DDF0EB"], escuro: ["#88CFBB", "#1C302B"] },
};
const TIPOS = {
  claro: { mamada: ["#A15516", "#FBEAD7"], fralda: ["#876700", "#FAF0C8"], sono: ["#4554A0", "#E3E6F5"], cresc: ["#2C7648", "#DCEFE2"], remedio: ["#1F6F8B", "#DDEEF4"] },
  escuro: { mamada: ["#F0A866", "#3A2A1C"], fralda: ["#E3C45A", "#353018"], sono: ["#9EA9EA", "#232740"], cresc: ["#86C99C", "#1C3024"], remedio: ["#86C5DC", "#1A2C33"] },
};

// ------------------------------------------------------------------ ícones (traço)
const ICONES = {
  inicio: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  mamadas: "M9 3h6M10 3v3l-2 3v10a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2V9l-2-3V3M8 13h8",
  fraldas: "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
  sono: "M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z",
  crescer: "M4 20V11M10 20V5M16 20v-6M2 20h20",
  saude: "M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7z",
  remedio: "M10.5 20.5l10-10a5 5 0 1 0-7-7l-10 10a5 5 0 1 0 7 7zM8.5 8.5l7 7",
  ajustes: "M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  lampada: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.4 1.1 2.2h5c0-.8.4-1.6 1.1-2.2A6 6 0 0 0 12 3z",
  lapis: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  lixo: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  bomba: "M12 3v8M8 7l4 4 4-4M5 14h14v3a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4z",
  alerta: "M12 3 2 20h20zM12 10v4M12 17h.01",
  voltar: "M15 5l-7 7 7 7",
  mais: "M12 5v14M5 12h14",
  pausa: "M9 5v14M15 5v14",
  play: "M7 5v14l12-7z",
  bandeira: "M5 21V4M5 4h11l-2 4 2 4H5",
  desfazer: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-3",
  abre: "m6 9 6 6 6-6",
  medico: "M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-3M20 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  check: "M5 12.5l4.5 4.5L19 7",
  seta: "M9 5l7 7-7 7",
  menu: "M4 7h16M4 12h16M4 17h16",
};
const svg = (nome, tam = 20) =>
  `<svg width="${tam}" height="${tam}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONES[nome]}"></path></svg>`;

// ------------------------------------------------------------------ texto e tempo
const LADO = { left: "Esquerdo", right: "Direito" };
const LADO_CURTO = { left: "E", right: "D" };
const FRALDA = { pee: "Xixi", poop: "Cocô", both: "Ambos" };
const METODO = { breast: "Peito", bottle: "Mamadeira", mixed: "Peito + mamadeira" };
const JANELA_COMPL = 30 * 60000; // até 30 min depois do peito a mamadeira é complemento
const JANELA_ARROTO = 60 * 60000; // o contador de arroto some 1 h depois da mamada
const ML_RAPIDO = [10, 20, 30, 60, 90];
const TAMANHOS = ["RN", "RN+", "P", "M", "G", "XG", "XXG"];
const UNIDADES = { gotas: ["gota", "gotas"], ml: ["ml", "ml"], mg: ["mg", "mg"], comprimido: ["comprimido", "comprimidos"], "aplicação": ["aplicação", "aplicações"] };
const doseTxt = (e) => `${String(e.dose).replace(".", ",")} ${(UNIDADES[e.unit] || [e.unit, e.unit])[Number(e.dose) <= 1 ? 0 : 1]}`;
// Mamada com pausas: a duração é só o tempo mamando (as parciais somadas).
const durMam = (e) => (e.parts ? (e.duration || 0) * 1000 : e.end - e.ts);
// Quando terminou de verdade: o peito ou a mamadeira de complemento, o que vier depois.
const fimMam = (e) => Math.max(e.end || e.ts, e.ml_ts || 0);
// Voltou a mamar até 15 min depois do Parar (outro peito, mais um pouco): é a mesma mamada.
// Os registros ficam separados; só a conta e a lista juntam.
const JUNTAR_MAM = 15 * 60000;
function agruparMamadas(lista) {
  const grupos = [];
  for (const e of [...lista].sort((a, b) => a.ts - b.ts)) {
    const g = grupos[grupos.length - 1];
    if (g && e.ts - fimMam(g[g.length - 1]) <= JUNTAR_MAM) g.push(e); else grupos.push([e]);
  }
  return grupos.reverse(); // mais recente primeiro, como as listas
}
const ladosGrupo = (g) => g.filter((e) => e.method !== "bottle" && e.side)
  .reduce((a, e) => (a.length && a[a.length - 1].side === e.side ? (a[a.length - 1].ms += durMam(e), a) : [...a, { side: e.side, ms: durMam(e) }]), []);
const somaPartes = (a) => (a && a.parts ? a.parts.reduce((t, p) => t + (p.end - p.ts), 0) : 0);
const mamandoMs = (a, agora) => (!a ? 0 : !a.parts ? agora - a.start : somaPartes(a) + (a.cur != null ? agora - a.cur : 0));
const pausadaDesde = (a) => (a && a.parts && a.cur == null && a.parts.length ? a.parts[a.parts.length - 1].end : null);
const desdeTimer = (a) => (a.parts ? a.cur - somaPartes(a) : a.start);
const AUTO = { pausa: "pausa esquecida", sono: "terminou ao dormir", mamada: "acordou para mamar" };
const notaAuto = (e) => (e.auto && AUTO[e.auto] ? ` <span class="nota">${AUTO[e.auto]}</span>` : "");
const nomeFralda = (m) => (m ? `${m.brand || ""} ${m.size || ""}`.trim() : "");
const MIN = 60000, HORA = 3600000, DIA = 86400000;

// Tema escolhido neste aparelho. Fica no navegador; se o navegador não deixar
// guardar (aba anônima), vale só até fechar a tela.
const TEMA_CHAVE = "co-baby-tracker:tema";
const TEMAS = [["auto", "Automático", "Igual ao Home Assistant"], ["horario", "Pelo horário", "Escuro das 19h às 7h"], ["claro", "Sempre claro", ""], ["escuro", "Sempre escuro", ""]];
let temaMemoria = null;
const lerTema = () => { try { return localStorage.getItem(TEMA_CHAVE) || temaMemoria; } catch (_) { return temaMemoria; } };
const gravarTema = (v) => { temaMemoria = v; try { localStorage.setItem(TEMA_CHAVE, v); } catch (_) { /* sem armazenamento */ } };
const LARGO_PX = 760;
// Início em duas colunas só com espaço de sobra (menu à esquerda + duas colunas sem apertar os botões).
const DUAS_COL_PX = 1040;

// Modo madrugada (opcional, por aparelho): tela quase preta, tons quentes sem azul, nada de bloco claro.
// modo: "off" (padrão), "horario" (entre de e ate) ou "lampada" (só quando a lâmpada escolher).
const MADR_CHAVE = "co-baby-tracker:madrugada";
// Bebê escolhido neste aparelho (vários bebês). O card fixo num bebê usa `bebe:` na configuração.
const BEBE_CHAVE = "co-baby-tracker:bebe";
const situacaoCurta = (r, agora) => {
  if (!r) return "";
  if (r.mamando) return "mamando agora";
  if (r.dormindo_desde) return `dormindo ${ha(agora - r.dormindo_desde)}`;
  if (r.mamou) return `mamou ${ha(agora - r.mamou)}`;
  return "sem registros";
};
const MADR_FORCA = "co-baby-tracker:madrugada-forca";  // lâmpada: { v: "on" | "off", ate: ms }
const NOITE = { fundo: "#0A0807", cartao: "#15110F", cartao2: "#1D1815", linha: "#2E2621", texto: "#EBCBA8", texto2: "#AD8E73", erro: "#E8907E" };
const NOITE_ACENTO = ["#E2A372", "#2B1E16"];
const NOITE_TIPOS = { mamada: ["#E2A372", "#2B1E16"], fralda: ["#D8B774", "#272010"], sono: ["#CDA88A", "#251C16"], cresc: ["#BDB385", "#201F15"], remedio: ["#C7AC92", "#221C17"] };
const memJSON = {};
const lerJSON = (k) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : memJSON[k] ?? null; } catch (_) { return memJSON[k] ?? null; } };
const gravarJSON = (k, v) => { memJSON[k] = v; try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* sem armazenamento */ } };
const minDoDia = (hhmm) => { const [h, m] = String(hhmm || "0:0").split(":").map(Number); return (h || 0) * 60 + (m || 0); };
const ANTES_MIN = [5, 10, 15, 30];
const MUDOU = "Outra pessoa mudou isso agora há pouco. A tela foi atualizada: confira e toque de novo, se precisar.";
const BOAS_VINDAS = "co-baby-tracker:primeiros-passos";  // "ok" = dispensado neste aparelho

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");
const hora = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// Quanto o estoque ainda dura, no ritmo de uso (estimativa): "dura menos de 1 dia", "dura uns 3 dias".
const duraEstoque = (d) => (d < 1 ? "dura menos de 1 dia" : `dura uns ${Math.round(d)} dia${Math.round(d) === 1 ? "" : "s"}`);
const dataCurta = (ms) => { const d = new Date(ms); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`; };
const duracao = (ms) => { const m = Math.round(Math.max(0, ms) / MIN); if (m < 60) return `${m} min`; return `${Math.floor(m / 60)}h${pad(m % 60)}`; };
const ha = (ms) => { if (ms < MIN) return "agora"; return `há ${duracao(ms)}`; };
const num = (v, casas = 1) => Number(v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const paraInput = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const deInput = (v) => (v ? new Date(v).getTime() : null);
const inicioDoDia = (ms) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const lerNumero = (v) => { if (v == null || String(v).trim() === "") return null; const n = parseFloat(String(v).replace(",", ".")); return isNaN(n) ? NaN : n; };

// Calendário Nacional de Vacinação (SUS), do nascimento aos 4 anos, para marcar em vez de escrever.
// [idade em meses, rótulo, vacinas]; -1 = as da clínica particular. O calendário muda: vale a caderneta.
const CALENDARIO = [
  [0, "Ao nascer", ["Vitamina K"]],
  [0, "Primeiras vacinas", ["BCG", "Hepatite B"]],
  [2, "2 meses", ["Pentavalente 1ª dose", "VIP (pólio) 1ª dose", "Pneumocócica 10 1ª dose", "Rotavírus 1ª dose"]],
  [3, "3 meses", ["Meningocócica C 1ª dose"]],
  [4, "4 meses", ["Pentavalente 2ª dose", "VIP (pólio) 2ª dose", "Pneumocócica 10 2ª dose", "Rotavírus 2ª dose"]],
  [5, "5 meses", ["Meningocócica C 2ª dose"]],
  [6, "6 meses", ["Pentavalente 3ª dose", "VIP (pólio) 3ª dose", "Covid-19 1ª dose", "Gripe 1ª dose"]],
  [7, "7 meses", ["Covid-19 2ª dose", "Gripe 2ª dose"]],
  [9, "9 meses", ["Febre amarela", "Covid-19 3ª dose"]],
  [12, "12 meses", ["Tríplice viral 1ª dose", "Pneumocócica 10 reforço", "Meningocócica ACWY"]],
  [15, "15 meses", ["DTP 1º reforço", "VIP (pólio) reforço", "Tetra viral", "Hepatite A"]],
  [48, "4 anos", ["DTP 2º reforço", "Febre amarela reforço", "Varicela 2ª dose"]],
  [-1, "Clínica particular", ["Hexavalente", "Meningocócica B 1ª dose", "Meningocócica B 2ª dose", "Meningocócica B reforço", "Pneumocócica 13/15/20", "VSR (nirsevimabe)"]],
];
const nomeVacina = (t) => String(t || "").toLowerCase().replace(/\(ao nascer\)/g, "").replace(/\s+/g, " ").trim();

function idade(nasc, ate) {
  if (!nasc) return "";
  const n = new Date(nasc + "T00:00:00"), h = ate ? new Date(ate + "T12:00:00") : new Date();
  if (isNaN(n) || n > h) return "";
  let meses = (h.getFullYear() - n.getFullYear()) * 12 + (h.getMonth() - n.getMonth());
  let ref = new Date(n); ref.setMonth(n.getMonth() + meses);
  if (ref > h) { meses -= 1; ref = new Date(n); ref.setMonth(n.getMonth() + meses); }
  const dias = Math.floor((h - ref) / DIA);
  if (meses <= 0) return dias === 1 ? "1 dia" : `${dias} dias`;
  const m = meses === 1 ? "1 mês" : `${meses} meses`;
  return dias ? `${m} e ${dias === 1 ? "1 dia" : dias + " dias"}` : m;
}

const PERIODOS = [
  ["hoje", "Hoje"], ["ontem", "Ontem"], ["7d", "7 dias"], ["30d", "30 dias"],
];
// Período escolhido no calendário do card: "dia:AAAA-MM-DD", "int:AAAA-MM-DD:AAAA-MM-DD" (os dois dias entram)
// ou "tudo". Os dias vão de meia-noite a meia-noite, na hora local.
const diaIso = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const inicioDiaIso = (iso) => { const [a, m, d] = iso.split("-").map(Number); return new Date(a, m - 1, d).getTime(); };
const somaDias = (iso, n) => { const [a, m, d] = iso.split("-").map(Number); return diaIso(new Date(a, m - 1, d + n).getTime()); };
const diasEntre = (a, b) => Math.round((inicioDiaIso(b) - inicioDiaIso(a)) / DIA);  // arredonda: horário de verão
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

// [primeiro dia, último dia] de um período escolhido no calendário; null para Hoje, Ontem, 7 e 30 dias e Tudo.
function intervaloEscolhido(chave) {
  if (!chave) return null;
  if (chave.startsWith("dia:")) { const x = chave.slice(4); return [x, x]; }
  if (chave.startsWith("int:")) { const [a, b] = chave.slice(4).split(":"); return a && b ? [a, b] : null; }
  return null;
}
const chaveIntervalo = (a, b) => (a === b ? `dia:${a}` : `int:${a}:${b}`);

// O período depois de ‹ (n = -1) ou › (n = 1), sem passar de hoje; null se já está em hoje.
// Um mês (do dia 1 ao último, ou até hoje) passa para o mês vizinho inteiro; uma semana de domingo (7 dias, ou até
// hoje) passa para a semana vizinha inteira; qualquer outro período anda o próprio tamanho.
function moverIntervalo(a, b, n, hoje) {
  const fimMes = (iso) => somaDias(diaIso(new Date(+iso.slice(0, 4), +iso.slice(5, 7), 1).getTime()), -1);
  let na, nb;
  if (a !== b && a.endsWith("-01") && b.slice(0, 7) === a.slice(0, 7) && (b === fimMes(a) || b === hoje)) {
    na = diaIso(new Date(+a.slice(0, 4), +a.slice(5, 7) - 1 + n, 1).getTime());
    nb = fimMes(na);
  } else if (a !== b && new Date(inicioDiaIso(a)).getDay() === 0 && (diasEntre(a, b) === 6 || (b === hoje && diasEntre(a, b) < 6))) {
    na = somaDias(a, 7 * n);
    nb = somaDias(na, 6);
  } else {
    const passo = (diasEntre(a, b) + 1) * n;
    na = somaDias(a, passo);
    nb = somaDias(b, passo);
  }
  if (na > hoje) return null;
  return [na, nb > hoje ? hoje : nb];
}

// [início, fim, dias] do período. "primeiro" (hora do 1º registro) só serve para contar os dias de "Tudo".
// [início, fim, dias]. Com hoje no período, "dias" conta só a parte de hoje que já passou (às 8h, 7 dias = 6,33):
// assim a média "por dia" não cai só porque o dia de hoje ainda não terminou.
function faixa(chave, agora, primeiro) {
  const [a, b, d] = faixaDias(chave, agora, primeiro);
  return [a, Math.min(b, agora), d > 1 && b >= agora ? Math.max(1, (agora - a) / DIA) : d];
}

function faixaDias(chave, agora, primeiro) {
  const hoje = inicioDoDia(agora);
  if (chave === "ontem") return [hoje - DIA, hoje, 1];
  if (chave === "7d") return [hoje - 6 * DIA, agora, 7];
  if (chave === "30d") return [hoje - 29 * DIA, agora, 30];
  if (chave === "tudo") return [0, agora, Math.max(1, Math.round((hoje - inicioDoDia(primeiro || agora)) / DIA) + 1)];
  const iv = intervaloEscolhido(chave);
  if (iv) return [inicioDiaIso(iv[0]), inicioDiaIso(somaDias(iv[1], 1)), diasEntre(iv[0], iv[1]) + 1];
  return [hoje, agora, 1];
}

function diaPorExtenso(iso) {
  const txt = new Date(inicioDiaIso(iso)).toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" });
  return txt.charAt(0).toUpperCase() + txt.slice(1);
}

// "12/11" (com o ano só se não for o deste ano).
function diaCurto(iso) {
  const [a, m, d] = iso.split("-");
  return `${d}/${m}${Number(a) === new Date().getFullYear() ? "" : "/" + a}`;
}

// Texto da linha embaixo dos botões de período.
function rotuloPeriodo(chave, primeiro) {
  if (chave === "tudo") return primeiro ? `Tudo · desde ${diaCurto(diaIso(primeiro))}` : "Tudo";
  const iv = intervaloEscolhido(chave);
  if (!iv) return "";
  if (iv[0] === iv[1]) return diaPorExtenso(iv[0]);
  return `${diaCurto(iv[0])} a ${diaCurto(iv[1])} · ${diasEntre(iv[0], iv[1]) + 1} dias`;
}

// =================================================================== o card
class CoBabyTrackerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._hass = null;
    this._config = {};
    this._s = {
      aba: (() => { try { return localStorage.getItem("co-baby-aba") || "inicio"; } catch (_) { return "inicio"; } })(), snap: null, eventos: [], medidas: [], carregando: true, erro: null,
      periodo: { mamadas: "hoje", fraldas: "hoje", sono: "hoje" }, metodo: "breast",
      toast: null, edit: null, apagar: null, ml: "", fralda: null, vazou: false, comentario: "", mamadeira: null, complFechado: null, verUma: false, pergNova: "", pergEd: null, pergEdTxt: null, pergEdResp: null, pergApagar: null, pergHist: false, consulta: false, respostas: {}, ultFralda: null, comentUlt: false, verNota: null, filtroF: { tipo: null, vazou: false, coment: false, semmodelo: false, semfralda: false, modelo: null },
    };
    this._ocupado = new Set();
    this._assinatura = "";
    this._tick = null;
    this.shadowRoot.addEventListener("click", (ev) => this._clique(ev));
    this.shadowRoot.addEventListener("input", (ev) => this._digitou(ev));
    // Esc fecha a folha aberta (teclado e leitores de tela).
    this.shadowRoot.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      const s = this._s, k = ["edit", "passado", "ver", "verNota", "mamadeira", "cal", "bebesAberto"].find((x) => s[x]);
      if (!k) return;
      s[k] = null; ev.stopPropagation(); this._render();
    });
    this.shadowRoot.addEventListener("toggle", (ev) => {
      const id = ev.target?.dataset?.grupo;
      if (!id) return;
      const a = this._s.ajAberto || (this._s.ajAberto = new Set());
      if (ev.target.open) a.add(id); else a.delete(id);
    }, true);
    this.shadowRoot.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" && ev.target.id === "p-nova") { ev.preventDefault(); this._addPergunta(); }
    });
    this.shadowRoot.addEventListener("focusout", () => { if (this._renderPendente) setTimeout(() => this._renderSeLivre(), 0); });
  }

  // Ao escolher o card no seletor do dashboard, ele entra sem configuração.
  static getStubConfig() { return {}; }

  setConfig(config) {
    this._config = config || {};
    // `bebe: Lia` (nome ou id): o card fica sempre nesse bebê, sem seletor (ex.: tablet do quarto).
    this._bebeFixo = this._config.bebe ? String(this._config.bebe) : null;
  }

  getCardSize() { return 12; }

  set hass(hass) {
    const primeira = !this._hass;
    const escuroAntes = this._escuro;
    this._hass = hass;
    if (primeira) { this._atualizar(); return; }
    // Outro aparelho registrou algo: os sensores mudam e o card busca de novo.
    const assin = Object.keys(hass.states).filter((k) => k.startsWith("sensor.baby_") || k.startsWith("binary_sensor.baby_"))
      .map((k) => hass.states[k].last_updated).join("|");
    if (assin !== this._assinatura) {
      const mudou = this._assinatura !== "";
      this._assinatura = assin;
      if (mudou) { clearTimeout(this._debounce); this._debounce = setTimeout(() => this._atualizar(true), 500); }
    }
    if (escuroAntes !== undefined && escuroAntes !== this._escuroAgora()) this._renderSeLivre();
  }

  connectedCallback() {
    this._tick = setInterval(() => this._relogios(), 1000);
    // Largura do próprio card (não da janela): no computador com a barra do HA
    // aberta, o que importa é o espaço que sobrou para ele.
    if (window.ResizeObserver && !this._medidor) {
      this._medidor = new ResizeObserver((ents) => {
        const w = ents[0]?.contentRect?.width || 0;
        if (w) { this.toggleAttribute("largo", w >= LARGO_PX); this.toggleAttribute("duas", w >= DUAS_COL_PX); }
      });
    }
    this._medidor?.observe(this);
  }

  disconnectedCallback() {
    clearInterval(this._tick);
    this._tick = null;
    this._medidor?.disconnect();
  }

  // ---------------------------------------------------------------- dados
  async _ws(msg) {
    // Cada comando diz de qual bebê é. Com um bebê só o servidor aceita sem; com dois ou mais, gravar sem dizer
    // é recusado (nunca cai no bebê errado).
    const b = this._bebeFixo || this._bebe || lerJSON(BEBE_CHAVE);
    return this._hass.callWS(b && !msg.baby ? { ...msg, baby: b } : msg);
  }

  _bebes() { return this._s.snap?.babies || []; }
  _varios() { return !this._bebeFixo && this._bebes().length > 1; }

  _lembrarBebe(snap) {
    if (this._bebeFixo || !snap?.baby_id) return;
    this._bebe = snap.baby_id;
    if (lerJSON(BEBE_CHAVE) !== snap.baby_id) gravarJSON(BEBE_CHAVE, snap.baby_id);
  }

  _trocarBebe(id) {
    const s = this._s;
    s.bebesAberto = false;
    if (!id || id === s.snap?.baby_id) { this._render(); return; }
    if (s.ajSujo) { this._aviso("Salve ou descarte os ajustes antes de trocar de bebê.", null, true); return; }
    const b = this._bebes().find((x) => x.id === id);
    this._bebe = id;
    gravarJSON(BEBE_CHAVE, id);
    // Nada do bebê anterior fica aberto na tela do novo.
    Object.assign(s, { snap: null, carregando: true, edit: null, ver: null, verNota: null, passado: null, mamadeira: null, apagar: null,
      toast: null, acentoEscolhido: null, rascAj: null, ultFralda: null, comentUlt: false });
    this._render();
    this._atualizar().then(() => { if (b) this._aviso(`Agora: ${b.nome}`); });
  }

  async _atualizar(deFundo = false) {
    if (!this._hass) return;
    try {
      const agora = Date.now();
      const [snap, ev, med, rem] = await Promise.all([
        this._ws({ type: `${WS}/snapshot` }),
        this._ws({ type: `${WS}/events`, since: Math.min(inicioDoDia(agora) - 40 * DIA, this._s.desde || Infinity) }),
        this._ws({ type: `${WS}/events`, kinds: ["measure"] }),
        this._ws({ type: `${WS}/events`, kinds: ["med"] }),
      ]);
      this._s.snap = snap;
      this._lembrarBebe(snap);
      this._s.eventos = ev.events;
      this._s.medidas = med.events;
      this._s.remedios = rem.events;
      this._s.erro = null;
    } catch (e) {
      this._s.erro = e?.code === "not_loaded" || e?.code === "unknown_command"
        ? "A integração Co-Baby Tracker não está carregada. Confira em Configurações › Dispositivos e serviços."
        : `Não consegui ler os dados (${esc(e?.message || e)}).`;
    }
    this._s.carregando = false;
    if (deFundo) this._renderSeLivre(); else this._render();
  }

  async _acao(chave, action, data, depois) {
    if (this._ocupado.has(chave)) return;
    this._ocupado.add(chave);
    try {
      const res = await this._ws({ type: `${WS}/action`, action, data: data || {} });
      this._s.snap = res.snapshot;
      if (navigator.vibrate) navigator.vibrate(15);
      if (depois) depois(res.result);
      await this._atualizar();
      if (this._aposAtualizar) { const f = this._aposAtualizar; this._aposAtualizar = null; f(); }
    } catch (e) {
      const msg = (e?.message || "Não deu certo.").trim();
      this._aviso(/salv|registr/i.test(msg) ? msg : `${msg.replace(/\.?$/, ".")} Não foi salvo: tente de novo.`, null, true);
    } finally {
      // Segura o mesmo botão por 1,5 s: toque duplo não vira dois registros.
      setTimeout(() => this._ocupado.delete(chave), 1500);
    }
  }

  // antes: oferece "Foi antes?" ({ kind: "feed" | "sleep" } para o que começou agora; { id, ts } para um registro).
  _aviso(texto, desfazer, erro = false, antes = null) {
    clearTimeout(this._toastTimer);
    const nome = this._bebes().length > 1 ? this._s.snap?.settings?.baby_name : null;
    if (nome && !String(texto).startsWith("Agora:") && !String(texto).includes(nome)) {
      texto = String(texto).startsWith("✓ ") ? `✓ ${nome} · ${texto.slice(2)}` : `${nome} · ${texto}`;
    }
    this._s.toast = { texto, desfazer, erro, antes };
    this._render();
    this._toastTimer = setTimeout(() => { this._s.toast = null; this._renderSeLivre(); }, antes ? 12000 : desfazer ? 8000 : 4000);
  }

  _antes(min) {
    const a = this._s.toast?.antes, m = Number(min);
    if (!a || !m) return;
    this._s.toast = null;
    if (a.kind) {
      this._acao("antes", "active_shift", { kind: a.kind, minutes: m }, (r) =>
        this._aviso(`✓ ${a.kind === "feed" ? "Começou" : "Dormiu"} às ${hora(r.start)}${r.ajustou_anterior ? (a.kind === "feed" ? " · sono ajustado" : " · mamada ajustada") : ""}`));
    } else {
      const ts = a.ts - m * MIN;
      this._acao("antes", "edit_event", { id: a.id, changes: { ts } }, () => this._aviso(`✓ Registro às ${hora(ts)}`, { action: "edit_event", data: { id: a.id, changes: { ts: a.ts } } }));
    }
  }

  // ---------------------------------------------------------------- ações
  _mamar(lado) {
    const metodo = "breast";
    const visto = this._s.snap?.state?.active_feed?.side || "";
    this._acao(`mamar`, "feed_toggle", { side: lado, method: metodo, seen: visto }, (r) => {
      if (r.action === "mudou") { this._aviso(MUDOU, null, true); return; }
      const sono = r.sleep_closed;
      if (r.action === "start" && sono) this._aviso(`✓ Começou ${LADO[lado]} · sono encerrado (${duracao(sono.end - sono.ts)})`, { action: "undo_pair", data: { cancel: "feed", id: sono.id } });
      else if (r.action === "start") this._aviso(`✓ Começou ${LADO[lado]} às ${hora(Date.now())}`, { action: "cancel_active", data: { kind: "feed" } }, false, { kind: "feed" });
      else if (r.action === "resume") this._aviso(`✓ Continuou no ${LADO[lado]}`);
      else if (r.action === "stop") this._aviso(`✓ Mamada ${LADO[lado]} · ${duracao(durMam(r.event))}`, { action: "restore", data: { id: r.event.id } });
      else this._aviso(`✓ ${LADO[r.event.side]} ${duracao(durMam(r.event))} · começou ${LADO[lado]}`, { action: "restore", data: { id: r.event.id } });
    });
  }

  _pausar() {
    this._acao("mamar", "feed_pause", {}, () => this._aviso("Pausada: o tempo parou. Toque em Continuar quando voltar."));
  }

  _continuar() {
    this._acao("mamar", "feed_resume", {}, () => this._aviso("✓ Continuou"));
  }

  _terminar() {
    this._acao("mamar", "feed_stop", {}, (ev) => {
      if (ev) this._aviso(`✓ Mamada ${LADO[ev.side] || ""} · ${duracao(durMam(ev))}`, { action: "restore", data: { id: ev.id } });
    });
  }

  _dormir() {
    this._acao("sono", "sleep_toggle", { seen: !!this._s.snap?.state?.active_sleep }, (r) => {
      if (r.action === "mudou") { this._aviso(MUDOU, null, true); return; }
      const fc = r.feed_closed;
      if (r.action === "start" && fc) this._aviso(`✓ Dormiu às ${hora(Date.now())} · mamada encerrada (${duracao(durMam(fc))})`, { action: "undo_pair", data: { cancel: "sleep", id: fc.id } });
      else if (r.action === "start") this._aviso(`✓ Dormiu às ${hora(Date.now())}`, { action: "cancel_active", data: { kind: "sleep" } }, false, { kind: "sleep" });
      else this._aviso(`✓ Sono de ${duracao(r.event.end - r.event.ts)}`, { action: "restore", data: { id: r.event.id } });
    });
  }

  // Soneca esquecida aberta: encerra agora e já abre a correção do horário.
  _acordouCorrigir() {
    this._acao("sono", "sleep_toggle", {}, (r) => {
      if (r?.event) this._aposAtualizar = () => this._abrirEdicao(r.event.id);
    });
  }

  _modelos() { return this._s.snap?.settings?.diapers || []; }

  // Modelo marcado agora: o que a pessoa tocou, senão o último usado, senão o primeiro ativo.
  _fraldaAtual() {
    const ativos = this._modelos().filter((m) => m.active);
    const ids = new Set(ativos.map((m) => m.id));
    const quer = this._s.fralda, ult = this._s.snap?.state?.diaper_last_model;
    if (quer === "none") return "none";  // sem fralda: não gasta do estoque
    return ids.has(quer) ? quer : ids.has(ult) ? ult : (ativos[0]?.id || null);
  }

  _fralda(tipo) {
    const s = this._s;
    const data = { type: tipo };
    const id = this._fraldaAtual();
    if (id) data.diaper_id = id;
    this._acao(`fralda-${tipo}`, "log_diaper", data, (r) => {
      s.comentUlt = false; s.comentario = "";
      if (id === "none") s.fralda = null;  // "sem fralda" vale só para este registro
      if (r.parece_repetida) {  // outra troca há menos de 3 min (dois cuidadores?): fica, mas avisa
        this._aviso("Já havia uma troca registrada há menos de 3 minutos. Se foi a mesma, toque em Desfazer.", { action: "delete_event", data: { id: r.id } });
        return;
      }
      // Na aba Fraldas a faixa logo abaixo já mostra o registro (Vazou, Comentário, Desfazer).
      if (s.aba === "fraldas") { s.ultFralda = r.id; return; }
      const modelo = r.brand ? ` · ${nomeFralda(r)}` : r.no_diaper ? " · sem fralda" : "";
      this._aviso(`✓ ${FRALDA[tipo]}${modelo}${r.leaked ? " · vazou" : ""}${r.note ? " · com comentário" : ""} às ${hora(r.ts)}`, { action: "delete_event", data: { id: r.id } }, false, { id: r.id, ts: r.ts });
    });
  }

  // ---------------------------------------------------------------- perguntas para o médico
  _perguntas() { return this._s.snap?.questions || []; }

  _colherRascunhos() {
    const r = this.shadowRoot, s = this._s;
    if (s.ajSujo && r.getElementById("a-nome")) {
      const d = {};
      r.querySelectorAll(".ajustes-grupos input[id^='a-'], .ajustes-grupos select[id^='a-']").forEach((el) => { d[el.id] = el.type === "checkbox" ? el.checked : el.value; });
      r.querySelectorAll("input[data-notif]").forEach((el) => { d["n:" + el.dataset.notif] = el.checked; });
      s.rascAj = d;
    }
    const nova = r.getElementById("p-nova");
    if (nova) s.pergNova = nova.value;
    const et = r.getElementById("p-ed-txt");
    if (et) s.pergEdTxt = et.value;
    const er = r.getElementById("p-ed-resp");
    if (er) s.pergEdResp = er.value;
    r.querySelectorAll("textarea[data-resp]").forEach((t) => { s.respostas[t.dataset.resp] = t.value; });
    for (const [id, k] of [["v-nome", "vacNome"], ["v-dia", "vacDia"], ["v-dia-sel", "vacDiaSel"], ["v-ed-nome", "vacEdNome"], ["v-ed-dia", "vacEdDia"]]) {
      const el = r.getElementById(id);
      if (el) s[k] = el.value;
    }
  }

  _reporRascunhoAjustes() {
    const r = this.shadowRoot;
    for (const [k, v] of Object.entries(this._s.rascAj || {})) {
      const el = k.startsWith("n:") ? r.querySelector(`input[data-notif="${k.slice(2)}"]`) : r.getElementById(k);
      if (!el) continue;
      if (el.type === "checkbox") el.checked = !!v; else el.value = v;
    }
  }

  _sujarAjustes() {
    if (this._s.ajSujo) return;
    this._s.ajSujo = true;
    this.shadowRoot.querySelector(".barra-salvar")?.classList.add("sujo");
  }

  _limparRascunhoAjustes() { Object.assign(this._s, { ajSujo: false, rascAj: null, acentoEscolhido: null }); }

  // ---------------------------------------------------------------- vacinas
  _vacinas() { return this._s.snap?.vaccines || []; }

  async _addVacina(marcadas) {
    const r = this.shadowRoot, s = this._s;
    const escrita = (r.getElementById("v-nome")?.value || "").trim();
    const date = r.getElementById(marcadas ? "v-dia-sel" : "v-dia")?.value || "";
    const nomes = marcadas ? [...(s.vacSel || [])] : (escrita ? [escrita] : []);
    if (!nomes.length) { this._aviso(marcadas ? "Toque nas vacinas que ela tomou." : "Escreva o nome da vacina.", null, true); return; }
    if (!date) { this._aviso("Escolha o dia em que tomou.", null, true); return; }
    if (this._ocupado.has("vacina")) return;
    this._ocupado.add("vacina");
    let feitas = 0;
    try {
      for (const name of nomes) {
        const res = await this._ws({ type: `${WS}/action`, action: "vaccine_add", data: { name, date } });
        s.snap = res.snapshot;
        feitas += 1;
      }
      if (marcadas) { s.vacSel = []; s.vacGrupo = null; s.vacDiaSel = date; }  // o dia fica para a próxima
      else { const campo = r.getElementById("v-nome"); if (campo) campo.value = ""; s.vacNome = ""; s.vacDia = date; }
      if (navigator.vibrate) navigator.vibrate(15);
      this._aviso(feitas === 1 ? `✓ ${nomes[0]} anotada` : `✓ ${feitas} vacinas anotadas`);
      await this._atualizar();
    } catch (e) {
      this._aviso(e?.message || "Não consegui anotar.", null, true);
      this._render();
    } finally {
      setTimeout(() => this._ocupado.delete("vacina"), 1500);
    }
  }

  _salvarVacinaEd(id) {
    const r = this.shadowRoot;
    const ch = { name: (r.getElementById("v-ed-nome")?.value || "").trim(), date: r.getElementById("v-ed-dia")?.value || "" };
    if (!ch.name) { this._aviso("Escreva o nome da vacina.", null, true); return; }
    if (!ch.date) { this._aviso("Escolha o dia em que tomou.", null, true); return; }
    this._acao("vacina", "vaccine_edit", { id, changes: ch }, () => {
      Object.assign(this._s, { vacEd: null, vacEdNome: null, vacEdDia: null });
      this._aviso("✓ Vacina corrigida");
    });
  }

  _ajustesVacinas() {
    const s = this._s, cfg = s.snap.settings, hoje = diaIso(Date.now());
    const dataBr = (iso) => iso.split("-").reverse().join("/");
    const linha = (v) => {
      if (s.vacApagar === v.id) {
        return `<li class="reg confirmar"><span>Apagar ${esc(v.name)}?</span>
          <div class="acoes"><button class="btn-sec" data-act="vacina-nao-apagar">Não</button><button class="btn-perigo" data-act="vacina-apagar" data-v="${v.id}">Apagar</button></div></li>`;
      }
      if (s.vacEd === v.id) {
        return `<li class="reg editando"><div class="form form2">
            <label class="campo"><span>Vacina</span><input id="v-ed-nome" type="text" maxlength="80" value="${esc(s.vacEdNome ?? v.name)}" /></label>
            <label class="campo"><span>Dia</span><input id="v-ed-dia" type="date" max="${hoje}" value="${esc(s.vacEdDia ?? v.date)}" /></label></div>
          <div class="folha-acoes"><button class="btn-sec" data-act="vacina-cancelar">Cancelar</button><button class="btn" data-act="vacina-salvar" data-v="${v.id}">Salvar</button></div></li>`;
      }
      const com = idade(cfg.birth_date, v.date);
      return `<li class="reg vacina">
        <span class="bola ok" aria-hidden="true">✓</span>
        <div class="txt"><b>${esc(v.name)}</b><span>${dataBr(v.date)}${com ? ` · com ${com}` : ""}</span></div>
        <div class="acoes"><button class="icone" data-act="vacina-editar" data-v="${v.id}" aria-label="Corrigir ${esc(v.name)}">${svg("lapis", 18)}</button>
          <button class="icone" data-act="vacina-pedir-apagar" data-v="${v.id}" aria-label="Apagar ${esc(v.name)}">${svg("lixo", 18)}</button></div></li>`;
    };
    const vs = this._vacinas();
    const tomadas = new Map(vs.map((v) => [nomeVacina(v.name), v]));
    const sel = new Set(s.vacSel || []);
    // idade de agora em meses: mostra até o próximo mês; o resto fica em "ver as próximas"
    let meses = 999;
    if (cfg.birth_date) {
      const n = new Date(cfg.birth_date + "T00:00:00"), h = new Date();
      meses = (h.getFullYear() - n.getFullYear()) * 12 + (h.getMonth() - n.getMonth()) - (h.getDate() < n.getDate() ? 1 : 0);
    }
    const visiveis = CALENDARIO.filter(([m]) => s.vacTodas || m < 0 || m <= meses + 1);
    const escondidas = CALENDARIO.length - visiveis.length;
    const chip = (n, g) => {
      const t = tomadas.get(nomeVacina(n));
      if (t) return `<button class="chip vac-feita" disabled>✓ ${esc(n)}<small>${diaCurto(t.date)}</small></button>`;
      const on = sel.has(n);
      return `<button class="chip ${on ? "on" : ""}" data-act="vacina-sel" data-v="${esc(n)}" data-g="${g}" aria-pressed="${on}">${esc(n)}</button>`;
    };
    const n = sel.size;
    const painel = n ? `<div class="vac-anotar" role="group" aria-label="Anotar vacinas">
        <b>Anotar ${n > 1 ? `${n} vacinas` : esc([...sel][0])}?</b>
        ${n > 1 ? `<span class="detalhe sem-topo">${[...sel].map(esc).join(" · ")}</span>` : ""}
        <label class="campo"><span>Dia em que tomou</span><input id="v-dia-sel" type="date" max="${hoje}" value="${esc(s.vacDiaSel || hoje)}" /></label>
        <div class="folha-acoes"><button class="btn-sec" data-act="vacina-sel-limpar">Cancelar</button><button class="btn" data-act="vacina-add-sel">Anotar</button></div>
      </div>` : "";
    const grupoPainel = visiveis.some(([, rot]) => rot === s.vacGrupo) ? s.vacGrupo : visiveis[0]?.[1];
    const grupos = visiveis.map(([, rot, ns]) => `<div class="vac-grupo"><h4>${rot}</h4><div class="chips quebra">${ns.map((x) => chip(x, rot)).join("")}</div></div>
      ${rot === grupoPainel ? painel : ""}`).join("");
    const mais = escondidas ? `<button class="link mais" data-act="vacina-todas">Ver as próximas idades (${escondidas})</button>`
      : (s.vacTodas && cfg.birth_date ? `<button class="link mais" data-act="vacina-todas">Esconder as próximas idades</button>` : "");
    const lista = vs.length ? `<h4 class="vac-titulo">Já tomou (${vs.length})</h4><ul class="regs vacinas">${vs.map(linha).join("")}</ul>`
      : `<p class="detalhe">Nenhuma vacina anotada ainda.</p>`;
    return `<section class="caixa" id="vacinas"><h3>Vacinas</h3>
      <p class="detalhe">Toque na vacina que ela tomou e confirme o dia. Calendário do SUS; confira com a caderneta.</p>
      ${grupos}${mais}
      <div class="form form2">
        <label class="campo"><span>Outra vacina</span><input id="v-nome" type="text" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="escreva o nome" value="${esc(s.vacNome || "")}" /></label>
        <label class="campo"><span>Dia em que tomou</span><input id="v-dia" type="date" max="${hoje}" value="${esc(s.vacDia || hoje)}" /></label>
      </div>
      <button class="btn-sec largo com-icone" data-act="vacina-add">${svg("mais", 18)}Anotar outra vacina</button>
      ${lista}
      <p class="detalhe">Salva na hora, não precisa de “Salvar ajustes”. Vai junto no “Exportar tudo”.</p></section>`;
  }

  _addPergunta() {
    const el = this.shadowRoot.getElementById("p-nova");
    const text = (el?.value || "").trim();
    if (!text) { this._aviso("Escreva a pergunta.", null, true); el?.focus(); return; }
    this._acao("pergunta", "question_add", { text }, () => {
      // Limpa o campo de verdade: o redesenho relê o que está digitado nele.
      const campo = this.shadowRoot.getElementById("p-nova");
      if (campo) campo.value = "";
      this._s.pergNova = "";
      this._aviso("✓ Pergunta anotada");
    });
  }

  _salvarPerguntaEd(id) {
    const r = this.shadowRoot;
    const ch = { text: (r.getElementById("p-ed-txt")?.value || "").trim() };
    const resp = r.getElementById("p-ed-resp");
    if (resp) ch.answer = resp.value.trim();
    if (!ch.text) { this._aviso("Escreva a pergunta.", null, true); return; }
    this._acao("pergunta", "question_edit", { id, changes: ch }, () => {
      Object.assign(this._s, { pergEd: null, pergEdTxt: null, pergEdResp: null });
      this._aviso(resp && !ch.answer ? "Pergunta reaberta para a próxima consulta" : "✓ Pergunta corrigida");
    });
  }

  _responder(id) {
    this._colherRascunhos();
    const val = (this._s.respostas[id] || "").trim();
    if (!val) { this._aviso("Escreva a resposta.", null, true); return; }
    this._acao(`resp-${id}`, "question_edit", { id, changes: { answer: val } }, () => {
      const campo = this.shadowRoot.querySelector(`textarea[data-resp="${id}"]`);
      if (campo) campo.value = "";
      delete this._s.respostas[id];
      this._aviso("✓ Resposta salva");
    });
  }

  // Resposta salva na consulta de hoje volta para o campo, para corrigir.
  _reabrirResposta(id) {
    const p = this._perguntas().find((x) => x.id === id);
    if (!p) return;
    this._acao(`resp-${id}`, "question_edit", { id, changes: { answer: "" } }, () => { this._s.respostas[id] = p.answer || ""; });
  }

  async _terminarConsulta() {
    const s = this._s;
    this._colherRascunhos();
    if (this._ocupado.has("consulta")) return;
    this._ocupado.add("consulta");
    try {
      // O que ficou escrito sem tocar em "Salvar resposta" também vale.
      const abertas = new Set(this._perguntas().filter((p) => !p.answer).map((p) => p.id));
      for (const [id, t] of Object.entries(s.respostas)) {
        if (!t.trim() || !abertas.has(id)) continue;
        const res = await this._ws({ type: `${WS}/action`, action: "question_edit", data: { id, changes: { answer: t.trim() } } });
        s.snap = res.snapshot;
      }
      s.respostas = {}; s.consulta = false;
      const n = this._perguntas().filter((p) => !p.answer).length;
      this._aviso(n ? `Consulta encerrada · ${n} pergunta${n > 1 ? "s ficam" : " fica"} para a próxima` : "✓ Consulta encerrada");
      this._paraTopo();
    } catch (e) {
      this._aviso(e?.message || "Não consegui salvar as respostas.", null, true);
    } finally {
      setTimeout(() => this._ocupado.delete("consulta"), 1500);
    }
  }

  _ultFralda() {
    const id = this._s.ultFralda;
    return id ? this._s.eventos.find((e) => e.id === id) || null : null;
  }

  // Ajuste na troca que acabou de ser registrada (faixa da aba Fraldas).
  _mudarUlt(changes, texto) {
    const e = this._ultFralda();
    if (!e) return;
    this._acao("ult-fralda", "edit_event", { id: e.id, changes }, () => {
      if ("note" in changes) { this._s.comentUlt = false; this._s.comentario = ""; }
      if (texto) this._aviso(texto);
    });
  }

  async _salvarModelos(lista, texto) {
    try {
      this._s.snap = await this._ws({ type: `${WS}/settings`, diapers: lista });
      this._aviso(texto);
    } catch (e) {
      this._aviso(e?.message || "Não consegui salvar as fraldas.", null, true);
    }
  }

  _addModelo() {
    const r = this.shadowRoot;
    const marca = (r.getElementById("f-marca")?.value || "").trim();
    const tam = r.getElementById("f-tam")?.value;
    if (!marca) { this._aviso("Escreva a marca da fralda.", null, true); return; }
    const lista = this._modelos().map((m) => ({ ...m }));
    if (lista.some((m) => m.active && m.brand.toLowerCase() === marca.toLowerCase() && m.size === tam)) { this._aviso("Esse modelo já está na lista.", null, true); return; }
    lista.push({ brand: marca, size: tam, active: true });
    this._salvarModelos(lista, `✓ ${marca} ${tam} cadastrada`);
  }

  _arquivarModelo(id, ativo) {
    const lista = this._modelos().map((m) => (m.id === id ? { ...m, active: ativo } : { ...m }));
    const m = lista.find((x) => x.id === id);
    this._s.fraldaEd = null; this._s.fraldaExcluir = null;
    this._salvarModelos(lista, ativo ? `✓ ${nomeFralda(m)} de volta à lista` : `✓ ${nomeFralda(m)} arquivada (o histórico fica)`);
  }

  _trocasDoModelo(id) {
    const r = (this._s.snap?.state?.diaper_stats?.modelos || []).find((x) => x.id === id);
    return r ? r.trocas : 0;
  }

  _salvarEdicaoModelo(id) {
    const r = this.shadowRoot;
    const marca = (r.getElementById("fe-marca")?.value || "").trim();
    const tam = r.getElementById("fe-tam")?.value;
    if (!marca) { this._aviso("Escreva a marca da fralda.", null, true); return; }
    const lista = this._modelos().map((m) => ({ ...m }));
    if (lista.some((m) => m.id !== id && m.active && m.brand.toLowerCase() === marca.toLowerCase() && m.size === tam)) { this._aviso("Já existe uma fralda com esse nome e tamanho.", null, true); return; }
    const m = lista.find((x) => x.id === id);
    if (!m) return;
    m.brand = marca; m.size = tam;
    this._s.fraldaEd = null;
    this._salvarModelos(lista, `✓ Corrigido: ${marca} ${tam}`);
  }

  _excluirModelo(id, confirmado) {
    const m = this._modelos().find((x) => x.id === id);
    if (!m) return;
    if (!confirmado && this._trocasDoModelo(id) > 0) { this._s.fraldaExcluir = id; this._render(); return; }
    this._s.fraldaEd = null; this._s.fraldaExcluir = null;
    if (this._s.fralda === id) this._s.fralda = null;
    this._salvarModelos(this._modelos().filter((x) => x.id !== id).map((x) => ({ ...x })), `✓ ${nomeFralda(m)} excluída`);
  }

  // Mamada de peito que pode receber a mamadeira como complemento: a que está
  // correndo, ou a que terminou há até 30 min.
  _alvoComplemento() {
    const st = this._s.snap?.state;
    if (!st) return null;
    if (st.active_feed) return { ativa: true, lado: st.active_feed.side };
    const lf = st.last_feed;
    if (!lf || lf.method === "bottle" || Date.now() - fimMam(lf) > JANELA_COMPL) return null;
    return { ativa: false, ev: lf, lado: lf.side };
  }

  _abrirMamadeira(ml = "") {
    this._s.mamadeira = { ml: String(ml) };
    this._render();
  }

  _salvarMamadeira(junto) {
    const s = this._s;
    const campo = this.shadowRoot.getElementById("mm-ml");
    const ml = lerNumero(campo ? campo.value : s.mamadeira?.ml);
    if (!ml || isNaN(ml)) { this._aviso("Escolha ou digite a quantidade em ml.", null, true); return; }
    const alvo = this._alvoComplemento();
    if (junto && alvo) {
      this._acao("mamadeira", "feed_complement", { ml, id: alvo.ev?.id }, (r) => {
        s.mamadeira = null;
        this._aviso(`✓ +${ml} ml na mamada das ${hora(r.ts)}`, { action: "edit_event", data: { id: r.id, changes: { ml: (r.ml - ml) || null } } });
      });
    } else {
      this._acao("mamadeira", "log_feed", { method: "bottle", ml }, (r) => {
        s.mamadeira = null;
        this._aviso(`✓ Mamadeira ${r.ml} ml às ${hora(r.ts)}`, { action: "delete_event", data: { id: r.id } });
      });
    }
  }

  // Toque direto nos ml da faixa "Teve mamadeira depois?".
  _complementoRapido(ml) {
    const alvo = this._alvoComplemento();
    if (!alvo || alvo.ativa) return;
    this._acao("mamadeira", "feed_complement", { ml, id: alvo.ev.id }, (r) => {
      this._aviso(`✓ +${ml} ml na mamada das ${hora(r.ts)}`, { action: "edit_event", data: { id: r.id, changes: { ml: (r.ml - ml) || null } } });
    });
  }

  _bombear(lado) {
    this._acao(`bomba-${lado}`, "pump", { side: lado }, (r) => {
      const prox = this._s.snap?.state?.pump_next;
      this._aviso(`✓ Bombeou ${LADO[lado]}${prox ? " · lembrete às " + hora(prox) : ""}`, { action: "delete_event", data: { id: r.id } });
    });
  }

  // Remédios agrupados pelo nome, o usado por último primeiro, com todas as doses.
  _gruposRemedio() {
    const grupos = new Map();
    for (const e of [...(this._s.remedios || [])].sort((a, b) => b.ts - a.ts)) {
      const k = e.name.toLowerCase();
      if (!grupos.has(k)) grupos.set(k, { k, nome: e.name, ultimo: e, doses: [] });
      grupos.get(k).doses.push(e);
    }
    return [...grupos.values()];
  }

  _registrarRemedio(k) {
    const r = this.shadowRoot, s = this._s;
    let d;
    if (k) {
      const g = this._gruposRemedio().find((x) => x.k === k);
      if (!g) return;
      const dose = lerNumero(r.getElementById("rd-dose")?.value);
      if (dose === null || Number.isNaN(dose) || dose <= 0) { this._aviso("Informe a quantidade com número (ex.: 2 ou 2,5).", null, true); return; }
      d = { name: g.nome, dose, unit: g.ultimo.unit };
    } else {
      const name = (r.getElementById("r-nome")?.value || "").trim();
      const dose = lerNumero(r.getElementById("r-dose")?.value);
      const unit = r.getElementById("r-un")?.value;
      if (!name) { this._aviso("Escreva o nome do remédio.", null, true); return; }
      if (dose === null || Number.isNaN(dose) || dose <= 0) { this._aviso("Informe a quantidade com número (ex.: 2 ou 2,5).", null, true); return; }
      d = { name, dose, unit };
      if (s.remedioOutro) {
        const ts = deInput(r.getElementById("r-quando")?.value);
        if (!ts) { this._aviso("Informe quando foi dado.", null, true); return; }
        if (ts > Date.now() + 5 * MIN) { this._aviso("O horário não pode ser no futuro.", null, true); return; }
        d.ts = ts;
      }
    }
    this._acao(k ? `remedio-${k}` : "remedio", "log_med", d, (ev) => {
      for (const id of ["r-nome", "r-dose", "rd-dose"]) { const el = r.getElementById(id); if (el) el.value = ""; }
      s.remedio = null; s.remedioOutro = false; s.remNovo = false; s.remDar = null; s.remDose = null;
      this._aviso(`✓ ${ev.name} ${doseTxt(ev)} às ${hora(ev.ts)}`, { action: "delete_event", data: { id: ev.id } });
    });
  }

  // Abre a quantidade do remédio e leva a tela até ela (vindo do Resumo, a aba Saúde abre já no remédio).
  _abrirDar(k, pular = false) {
    const s = this._s;
    s.remDar = k; s.remAberto = null; s.remDose = null; s.remNovo = false;
    this._render();
    const el = this.shadowRoot.getElementById("rd-dose");
    if (!el) return;
    el.closest(".rem")?.scrollIntoView({ block: "center", behavior: pular ? "auto" : "smooth" });
    el.focus({ preventScroll: true }); el.select();
  }

  _salvarMedida() {
    const r = this.shadowRoot;
    const peso = lerNumero(r.getElementById("m-peso")?.value);
    const alt = lerNumero(r.getElementById("m-alt")?.value);
    const dia = r.getElementById("m-dia")?.value;
    if ((peso === null && alt === null) || Number.isNaN(peso) || Number.isNaN(alt)) { this._aviso("Informe o peso e/ou a altura com números.", null, true); return; }
    const ts = dia ? new Date(dia + "T12:00:00").getTime() : Date.now();
    this._acao("medida", "log_measure", { weight: peso, height: alt, ts }, (ev) => {
      const partes = [];
      if (ev.weight != null) partes.push(`${num(ev.weight, 2)} kg`);
      if (ev.height != null) partes.push(`${num(ev.height, 1)} cm`);
      this._s.medNova = false;
      this._aviso(`✓ Salvo: ${partes.join(" · ")}`, { action: "delete_event", data: { id: ev.id } });
    });
  }

  async _salvarAjustes() {
    const r = this.shadowRoot;
    const v = (id) => r.getElementById(id)?.value;
    const dados = {
      type: `${WS}/settings`,
      baby_name: (v("a-nome") || "").trim() || "Bebê",
      birth_date: v("a-nasc") || null,
      accent: this._s.acentoEscolhido || this._s.snap?.settings?.accent || "rosa",
      feed_alert_hours: lerNumero(v("a-mamada")),
      diaper_alert_hours: lerNumero(v("a-fralda")),
      pump_hours: lerNumero(v("a-bomba")),
      notify_services: [...r.querySelectorAll("input[data-notif]:checked")].map((el) => el.dataset.notif),
      gestation_weeks: v("a-gest") ? Math.round(lerNumero(v("a-gest"))) : null,
      sleep_notify: !!r.getElementById("a-sono-av")?.checked,
      sleep_prep_minutes: Math.round(lerNumero(v("a-prep")) ?? 15),
      nap_cap_minutes: Math.round(lerNumero(v("a-cap")) ?? 0),
      nap_wake: !!r.getElementById("a-acordar")?.checked,
      morning_wake: v("a-manha") || "",
      night_feed_wake: !!r.getElementById("a-mamar-noite")?.checked,
      night_feed_hours: lerNumero(v("a-mamar-h")) ?? 4,
      pump_notify: !!r.getElementById("a-bomba-av")?.checked,
      burp_minutes: v("a-arroto") ? Math.round(lerNumero(v("a-arroto"))) : 0,
    };
    if (dados.gestation_weeks !== null && !(dados.gestation_weeks >= 22 && dados.gestation_weeks <= 42)) { this._aviso("Semanas de gestação: de 22 a 42 (ou deixe em branco).", null, true); return; }
    if (!(dados.burp_minutes >= 0 && dados.burp_minutes <= 60)) { this._aviso("Arroto: de 0 a 60 minutos (ou em branco, sem meta).", null, true); return; }
    if (!(dados.sleep_prep_minutes >= 0 && dados.sleep_prep_minutes <= 60)) { this._aviso("Avisar antes: de 0 a 60 minutos.", null, true); return; }
    if (!(dados.nap_cap_minutes === 0 || (dados.nap_cap_minutes >= 30 && dados.nap_cap_minutes <= 300))) { this._aviso("Limite da soneca: de 30 a 300 minutos (ou em branco, pela idade).", null, true); return; }
    if (!(dados.night_feed_hours >= 2 && dados.night_feed_hours <= 6)) { this._aviso("Acordar para mamar: de 2 a 6 horas.", null, true); return; }
    for (const k of ["feed_alert_hours", "diaper_alert_hours", "pump_hours"]) {
      if (!(dados[k] >= 0.5 && dados[k] <= 24)) { this._aviso("Os tempos de alerta vão de 0,5 a 24 horas.", null, true); return; }
    }
    try {
      this._s.snap = await this._ws(dados);
      this._limparRascunhoAjustes();
      this._aviso("✓ Ajustes salvos");
    } catch (e) {
      this._aviso(e?.message || "Não consegui salvar os ajustes.", null, true);
    }
  }

  async _exportar() {
    try {
      const tudo = await this._ws({ type: `${WS}/events` });
      const blob = new Blob([JSON.stringify({ formato: "co-baby-tracker", versao: 1, exportado: new Date().toISOString(), ajustes: this._s.snap?.settings, eventos: tudo.events, perguntas: this._perguntas(), vacinas: this._vacinas(), estoque: this._s.snap?.stock || [] }, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `co-baby-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (e) {
      this._aviso("Não consegui exportar.", null, true);
    }
  }

  _escolherArquivo() {
    // Input criado fora do card: um redesenho no meio da escolha não perde o arquivo.
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = ".json,application/json";
    inp.style.display = "none";
    inp.addEventListener("change", () => { this._lerArquivo(inp.files?.[0]); inp.remove(); });
    document.body.appendChild(inp);
    inp.click();
  }

  async _lerArquivo(arq) {
    if (!arq) return;
    if (arq.size > 3.5 * 1024 * 1024) { this._aviso("Arquivo grande demais (máximo 3,5 MB).", null, true); return; }
    let dados;
    try { dados = JSON.parse(await arq.text()); } catch (e) { this._aviso("Este arquivo não é um JSON válido.", null, true); return; }
    try {
      const r = await this._ws({ type: `${WS}/import`, data: dados, preview: true });
      this._s.importar = { dados, resumo: r.resumo, nome: arq.name };
      this._render();
    } catch (e) {
      this._aviso(e?.message || "Não consegui ler este arquivo.", null, true);
    }
  }

  async _importar() {
    const s = this._s;
    const conf = (this.shadowRoot.getElementById("i-conf")?.value || "").trim().toUpperCase();
    if (conf !== "ZERAR") { this._aviso("Digite ZERAR para confirmar.", null, true); return; }
    if (!s.importar || this._ocupado.has("importar")) return;
    this._ocupado.add("importar");
    try {
      const r = await this._ws({ type: `${WS}/import`, data: s.importar.dados, confirm: conf });
      s.snap = r.snapshot;
      s.importar = null; s.fralda = null; s.vazou = false; s.acentoEscolhido = null; s.edit = null;
      await this._atualizar();
      this._aviso(`✓ Importados ${r.resumo.total} registros. Marque de novo os celulares dos avisos.`);
    } catch (e) {
      this._aviso(e?.message || "Não consegui importar.", null, true);
    } finally {
      setTimeout(() => this._ocupado.delete("importar"), 1500);
    }
  }

  _painelImportar() {
    const { resumo: r, nome } = this._s.importar;
    const t = r.por_tipo || {};
    const linha = (a, b) => `<div class="linha"><span>${a}</span><b>${b}</b></div>`;
    const linhas = [
      linha("Registros", r.total),
      linha("Mamadas", t.feed || 0),
      linha("Fraldas", t.diaper || 0),
      linha("Sonos", t.sleep || 0),
      linha("Remédios", t.med || 0),
      linha("Medidas · bombeamentos", `${t.measure || 0} · ${t.pump || 0}`),
      r.de ? linha("Período", `${new Date(r.de).toLocaleDateString("pt-BR")} a ${new Date(r.ate).toLocaleDateString("pt-BR")}`) : "",
      r.nome ? linha("Bebê", esc(r.nome)) : "",
      r.vacinas != null ? linha("Vacinas", r.vacinas) : "",
      r.ignorados ? linha("Ignorados (com defeito)", r.ignorados) : "",
    ].join("");
    return `<div class="zerar" role="group" aria-label="Importar">
      <b>Importar “${esc(nome)}”</b>
      <div class="lista-resumo">${linhas}</div>
      <p class="detalhe">Os registros deste Home Assistant serão trocados pelos do arquivo. Nome, nascimento, fraldas, vacinas e avisos também vêm junto. Os celulares que recebem avisos não vêm: marque de novo depois. Antes de trocar, o app guarda uma cópia do que existe hoje.</p>
      <label class="campo"><span>Para confirmar, digite ZERAR</span><input id="i-conf" type="text" autocomplete="off" autocapitalize="characters" /></label>
      <div class="folha-acoes"><button class="btn-sec" data-act="importar-cancelar">Cancelar</button><button class="btn-perigo" data-act="importar">Importar</button></div>
    </div>`;
  }

  _abrirEdicao(id) {
    const ev = [...this._s.eventos, ...this._s.medidas, ...(this._s.remedios || [])].find((e) => e.id === id);
    if (ev) { this._s.edit = { ...ev }; this._s.apagar = null; this._render(); }
  }

  _salvarEdicao() {
    const e = this._s.edit, r = this.shadowRoot, v = (id) => r.getElementById(id)?.value;
    const ch = {};
    const ts = deInput(v("e-ini"));
    if (!ts) { this._aviso("Informe a data e a hora.", null, true); return; }
    ch.ts = ts;
    if (e.type === "feed") {
      const min = lerNumero(v("e-dur")) || 0;
      // Com parciais e os mesmos minutos: não manda o fim (a hora leva as parciais junto).
      if (!(e.parts && Math.round(min) === Math.round(durMam(e) / MIN))) ch.end = ts + Math.round(min * MIN);
      ch.method = v("e-met");
      ch.side = ch.method === "bottle" ? null : (v("e-lado") || null);
      const ml = lerNumero(v("e-ml"));
      ch.ml = ml === null ? null : ml;
      // Hora da mamadeira só vai se foi mexida; senão o servidor a leva junto com o fim.
      const mlts = r.getElementById("e-mlts") ? v("e-mlts") : null;
      if (mlts && mlts !== paraInput(e.ml_ts) && ch.ml) {
        const q = deInput(mlts);
        if (!q || q < ts) { this._aviso("A mamadeira não pode ser antes do começo da mamada.", null, true); return; }
        ch.ml_ts = q;
      }
    } else if (e.type === "sleep") {
      const fim = deInput(v("e-fim"));
      if (!fim) { this._aviso("Informe quando acordou.", null, true); return; }
      ch.end = fim;
    } else if (e.type === "diaper") {
      ch.diaper_type = v("e-tipo");
      if (r.getElementById("e-modelo")) {  // "none" = — (não gastou fralda); "" = ainda não marcada (não muda nada)
        const atualM = e.diaper_id || (e.no_diaper ? "none" : ""), novoM = v("e-modelo");
        if (novoM && novoM !== atualM) ch.diaper_id = novoM;
      }
      ch.leaked = !!r.getElementById("e-vazou")?.checked;
      ch.note = (v("e-coment") || "").trim();
    } else if (e.type === "measure") {
      ch.weight = lerNumero(v("e-peso"));
      ch.height = lerNumero(v("e-alt"));
    } else if (e.type === "pump") {
      ch.side = v("e-lado");
    } else if (e.type === "med") {
      ch.name = (v("e-nome") || "").trim();
      ch.dose = lerNumero(v("e-dose"));
      ch.unit = v("e-un");
      if (!ch.name) { this._aviso("Escreva o nome do remédio.", null, true); return; }
      if (ch.dose === null || Number.isNaN(ch.dose) || ch.dose <= 0) { this._aviso("Informe a quantidade com número.", null, true); return; }
    }
    this._acao("editar", "edit_event", { id: e.id, changes: ch }, () => { this._s.edit = null; this._aviso("✓ Registro corrigido"); });
  }

  // ---------------------------------------------------------------- cliques
  _clique(ev) {
    const alvo = ev.target.closest("[data-act]");
    if (!alvo) return;
    const { act, v } = alvo.dataset;
    const s = this._s;
    switch (act) {
      case "menu-ha": this.dispatchEvent(new Event("hass-toggle-menu", { bubbles: true, composed: true })); break;
      case "bebe": this._trocarBebe(v); break;
      case "bebes-abrir": s.bebesAberto = true; this._render(); break;
      case "bebes-fechar": s.bebesAberto = false; this._render(); break;
      case "estoque-familia": this._estoqueFamilia(v === "1"); break;
      case "add-bebe": {
        history.pushState(null, "", `/config/integrations/integration/${WS}`);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        break;
      }
      case "aba": if (s.aba === "ajustes" && v !== "ajustes" && s.ajSujo) { this._colherRascunhos(); setTimeout(() => this._aviso("Ajustes não salvos ficam guardados até você salvar ou descartar."), 0); }
        s.aba = v; s.apagar = null; s.ultFralda = null; s.comentUlt = false; this._render(); this._paraTopo(); break;
      case "lampada": {
        const p = this._lampadaProx(), ate = Date.now() + 8 * HORA, ligada = this._madr().modo !== "off";
        if (p === "madrugada") gravarJSON(MADR_FORCA, { v: "on", ate });
        else { gravarJSON(MADR_FORCA, ligada ? { v: "off", ate } : null); gravarTema(p); }
        this._render();
        break;
      }
      case "madr-modo": gravarJSON(MADR_CHAVE, { ...this._madr(), modo: v }); gravarJSON(MADR_FORCA, null); this._render(); break;
      case "madr-mais": s.madrMais = !s.madrMais; this._render(); break;
      case "madr-ligar": gravarJSON(MADR_CHAVE, { ...this._madr(), modo: "horario" }); gravarJSON(MADR_FORCA, null); this._aviso("✓ Modo madrugada das 22h às 6h. Muda em Ajustes."); break;
      case "passos-ok": gravarJSON(BOAS_VINDAS, "ok"); this._render(); break;
      case "ir-ajuste": {
        const grupo = { "aj-bebe": "bebe", "estoque-fraldas": "fraldas", "aj-avisos": "avisos", vacinas: "vacinas" }[v];
        s.aba = "ajustes"; s.apagar = null;
        if (grupo) (s.ajAberto || (s.ajAberto = new Set())).add(grupo);
        this._render();
        requestAnimationFrame(() => this.shadowRoot.getElementById(grupo ? "g-" + grupo : v)?.scrollIntoView({ block: "start" }));
        break;
      }
      case "antes": this._antes(v); break;
      case "antes-outra": { const a = s.toast?.antes; s.toast = null; if (a?.id) this._abrirEdicao(a.id); else this._render(); break; }
      case "passado-abrir": s.passado = { tipo: v, lado: v === "feed" ? (s.snap?.state?.next_side || "left") : null, fralda: "pee" }; this._render(); break;
      case "passado-fechar": s.passado = null; this._render(); break;
      case "passado-op": { const [k, val] = v.split(":"); s.passado[k] = val; this._render(); break; }
      case "passado-salvar": this._salvarPassado(); break;
      case "tema": gravarTema(v); this._render(); break;
      case "mamar": this._mamar(v); break;
      case "pausar": this._pausar(); break;
      case "continuar": this._continuar(); break;
      case "terminar": this._terminar(); break;
      case "ver-mamada": s.ver = v; s.verUma = false; s.apagar = null; this._render(); break;
      case "ver-uma": s.ver = v; s.verUma = true; this._render(); break;
      case "fechar-ver": s.ver = null; this._render(); break;
      case "corrigir-mamada": s.ver = null; this._abrirEdicao(v); break;
      case "dormir": this._dormir(); break;
      case "acordou-corrigir": this._acordouCorrigir(); break;
      case "fralda": this._fralda(v); break;
      case "modelo": s.fralda = v; this._render(); break;
      case "estoque-abrir": {
        const [id, tipo] = v.split(":");
        s.estoqueEd = { id, tipo }; s.estoqueQtd = null; this._render();
        const el = this.shadowRoot.getElementById("est-qtd");
        if (el) { el.closest(".est")?.scrollIntoView({ block: "center", behavior: "smooth" }); el.focus({ preventScroll: true }); el.select(); }
        break;
      }
      case "estoque-fechar": s.estoqueEd = null; s.estoqueQtd = null; this._render(); break;
      case "estoque-salvar": this._salvarEstoque(v); break;
      case "compra-qtd": {
        const c = (s.snap?.purchases || []).find((x) => x.id === v);
        if (!c) break;
        const q = { ...(s.compraQtd || {}) };
        q[v] = Math.max(1, Math.min(50, (q[v] ?? c.pacotes) + Number(alvo.dataset.d)));
        s.compraQtd = q; this._render(); break;
      }
      case "compra-aceitar": {
        const c = (s.snap?.purchases || []).find((x) => x.id === v), n = (s.compraQtd || {})[v] ?? c?.pacotes;
        this._acao("compra", "purchase_accept", { id: v, pacotes: n }, (r) => this._aviso(r?.teste ? "Teste ok: nada entrou no estoque." : `✓ ${n} ${n === 1 ? "pacote" : "pacotes"} no estoque`));
        break;
      }
      case "compra-ignorar": this._acao("compra", "purchase_ignore", { id: v }, () => this._aviso("Compra ignorada: não entrou no estoque.")); break;
      case "compras-trazer": this._acao("compra", "purchase_import", {}, (n) => this._aviso(n ? `✓ ${n} ${n === 1 ? "compra trazida" : "compras trazidas"} para o histórico` : "Nenhuma compra de fralda nova no CoFinance.")); break;
      case "compra-testar": this._acao("compra", "purchase_test", {}, () => this._aviso("Aviso de teste enviado: veja o celular e a aba Fraldas.")); break;
      case "compra-tirar": this._acao("compra", "purchase_remove", { id: v }, () => this._aviso("Compra repetida tirada do histórico.")); break;
      case "manual-tirar": this._acao("compra", "stock_delete_manual", { ids: v.split(",") }, () => this._aviso("Lançamento manual tirado do histórico.")); break;
      case "manual-ligar": this._acao("compra", "purchase_link", { id: alvo.dataset.c, mesma: true, ids: v.split(",") }, () => this._aviso("✓ Ligado à compra: não conta mais duas vezes.")); break;
      case "compra-mesma": this._acao("compra", "purchase_link", { id: v, mesma: alvo.dataset.m === "1" }); break;
      case "estoque-apagar": this._acao("estoque", "stock_delete", { id: v }, () => this._aviso("Pacote aberto apagado.")); break;
      case "estoque-ver": {  // da tela de Fraldas para Ajustes › Fraldas, já no modelo
        s.aba = "ajustes"; s.apagar = null; s.ultFralda = null; s.comentUlt = false; this._render();
        const el = this.shadowRoot.getElementById(`est-${v}`) || this.shadowRoot.getElementById("estoque-fraldas");
        el?.scrollIntoView({ behavior: "smooth", block: "center" });
        break;
      }
      case "pergunta-add": this._addPergunta(); break;
      case "vacina-add": this._addVacina(false); break;
      case "vacina-add-sel": this._addVacina(true); break;
      case "vacina-sel": {
        const l = new Set(s.vacSel || []);
        l.has(v) ? l.delete(v) : l.add(v);
        s.vacSel = [...l]; s.vacGrupo = l.size ? alvo.dataset.g : null; this._render();
        if (l.size) this.shadowRoot.querySelector(".vac-anotar")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        break;
      }
      case "vacina-sel-limpar": s.vacSel = []; s.vacGrupo = null; this._render(); break;
      case "vacina-todas": s.vacTodas = !s.vacTodas; this._render(); break;
      case "vacina-editar": Object.assign(s, { vacEd: v, vacEdNome: null, vacEdDia: null, vacApagar: null }); this._render();
        this.shadowRoot.getElementById("v-ed-nome")?.focus(); break;
      case "vacina-cancelar": s.vacEd = null; this._render(); break;
      case "vacina-salvar": this._salvarVacinaEd(v); break;
      case "vacina-pedir-apagar": s.vacApagar = v; s.vacEd = null; this._render(); break;
      case "vacina-nao-apagar": s.vacApagar = null; this._render(); break;
      case "vacina-apagar": this._acao("vacina", "vaccine_delete", { id: v }, (r) => {
        s.vacApagar = null; this._aviso(`${r?.name || "Vacina"} apagada`, { action: "vaccine_restore", data: { item: r } }); }); break;
      case "pergunta-editar": Object.assign(s, { pergEd: v, pergEdTxt: null, pergEdResp: null, pergApagar: null }); this._render();
        this.shadowRoot.getElementById("p-ed-txt")?.focus(); break;
      case "pergunta-cancelar": s.pergEd = null; this._render(); break;
      case "pergunta-salvar": this._salvarPerguntaEd(v); break;
      case "pergunta-pedir-apagar": s.pergApagar = v; s.pergEd = null; this._render(); break;
      case "pergunta-nao-apagar": s.pergApagar = null; this._render(); break;
      case "pergunta-apagar": this._acao("pergunta", "question_delete", { id: v }, (r) => {
        s.pergApagar = null; this._aviso("Pergunta apagada", { action: "question_restore", data: { item: r } }); }); break;
      case "pergunta-hist": s.pergHist = !s.pergHist; this._render(); break;
      case "consulta": s.consulta = true; s.pergEd = null; s.pergApagar = null; this._render(); this._paraTopo(); break;
      case "responder": this._responder(v); break;
      case "reabrir-resposta": this._reabrirResposta(v); break;
      case "terminar-consulta": this._terminarConsulta(); break;
      case "ult-vazou": { const e = this._ultFralda(); if (e) this._mudarUlt({ leaked: !e.leaked }); break; }
      case "ult-coment": {
        const e = this._ultFralda(); if (!e) break;
        s.comentUlt = !s.comentUlt; s.comentario = s.comentUlt ? e.note || "" : ""; this._render();
        if (s.comentUlt) this.shadowRoot.getElementById("f-coment")?.focus(); break;
      }
      case "ult-salvar": {
        const nota = (this.shadowRoot.getElementById("f-coment")?.value || "").trim();
        this._mudarUlt({ note: nota }, nota ? "✓ Comentário salvo" : "Comentário apagado"); break;
      }
      case "ult-desfazer": {
        const e = this._ultFralda(); if (!e) break;
        this._acao("ult-fralda", "delete_event", { id: e.id }, () => { s.ultFralda = null; s.comentUlt = false; this._aviso("Desfeito"); }); break;
      }
      case "ult-fechar": s.ultFralda = null; s.comentUlt = false; s.comentario = ""; this._render(); break;
      case "filtro-f": {
        const f = s.filtroF;
        if (v === "todos") { f.tipo = null; f.vazou = false; f.coment = false; f.semmodelo = false; f.semfralda = false; }
        else if (v === "semmodelo") f.semmodelo = !f.semmodelo;
        else if (v === "semfralda") f.semfralda = !f.semfralda;
        else if (v === "pee" || v === "poop") f.tipo = f.tipo === v ? null : v;
        else if (v === "vazou") f.vazou = !f.vazou;
        else if (v === "coment") f.coment = !f.coment;
        this._render(); break;
      }
      case "filtro-modelo": {
        s.filtroF.modelo = s.filtroF.modelo === v ? null : v; this._render();
        if (alvo.closest(".comparar")) this.shadowRoot.getElementById("hist-fraldas")?.scrollIntoView({ behavior: "smooth", block: "start" });
        break;
      }
      case "filtro-limpar": s.filtroF = { tipo: null, vazou: false, coment: false, semmodelo: false, semfralda: false, modelo: null }; this._render(); break;
      case "dia-abrir": { const a = new Set(s.diasAbertos || []); if (a.has(v)) a.delete(v); else a.add(v); s.diasAbertos = [...a]; this._render(); break; }
      case "lista-mais": s.limLista = (s.limLista || 80) + 200; this._render(); break;
      case "ver-nota": s.verNota = v; s.apagar = null; this._render(); break;
      case "fechar-nota": s.verNota = null; this._render(); break;
      case "corrigir-nota": s.verNota = null; this._abrirEdicao(v); break;
      case "add-modelo": this._addModelo(); break;
      case "zerar-abrir": s.zerar = true; s.zerarModo = "events"; this._render(); break;
      case "zerar-modo": s.zerarModo = v; this._render(); break;
      case "zerar-cancelar": s.zerar = false; this._render(); break;
      case "zerar": this._zerar(); break;
      case "arquivar-modelo": this._arquivarModelo(v, false); break;
      case "editar-modelo": s.fraldaEd = v; s.fraldaExcluir = null; this._render(); break;
      case "cancelar-modelo": s.fraldaEd = null; s.fraldaExcluir = null; this._render(); break;
      case "salvar-modelo": this._salvarEdicaoModelo(v); break;
      case "excluir-modelo": this._excluirModelo(v, false); break;
      case "excluir-modelo-mesmo": this._excluirModelo(v, true); break;
      case "reativar-modelo": this._arquivarModelo(v, true); break;
      case "metodo": s.metodo = v; this._render(); break;
      case "ml": s.ml = v; this._render(); break;
      case "mamadeira-abrir": this._abrirMamadeira(); break;
      case "mamadeira-ml": if (s.mamadeira) { s.mamadeira.ml = v; this._render(); } break;
      case "mamadeira-junto": this._salvarMamadeira(true); break;
      case "mamadeira-separada": this._salvarMamadeira(false); break;
      case "mamadeira-fechar": s.mamadeira = null; this._render(); break;
      case "compl-ml": this._complementoRapido(Number(v)); break;
      case "compl-outra": this._abrirMamadeira(); break;
      case "compl-fechar": s.complFechado = v; this._render(); break;
      case "separar-mamada": this._acao("separar", "feed_separate", { id: v }, () => { s.ver = null; this._aviso("✓ Separada: a mamadeira virou registro próprio"); }); break;
      case "bombear": this._bombear(v); break;
      case "periodo": s.periodo[s.aba] = v; this._render(); break;
      case "periodo-mover": this._moverPeriodo(Number(v)); break;
      case "cal-abrir": this._abrirCalendario(); break;
      case "cal-fechar": s.cal = null; this._render(); break;
      case "cal-dia": this._tocarDia(v); break;
      case "cal-mes": this._mudarMes(Number(v)); break;
      case "cal-atalho": this._atalhoCalendario(v); break;
      case "cal-ver": if (s.cal?.a) this._aplicarPeriodo(chaveIntervalo(s.cal.a, s.cal.b || s.cal.a)); break;
      case "medida": this._salvarMedida(); break;
      case "medida-nova": s.medNova = true; this._render(); requestAnimationFrame(() => this.shadowRoot.getElementById("m-peso")?.focus()); break;
      case "medida-fechar": s.medNova = false; this._render(); break;
      case "remedio": this._registrarRemedio(null); break;
      case "remedio-dar": this._registrarRemedio(v); break;
      case "remedio-quando": s.remedioOutro = v === "outro"; this._render(); break;
      case "remedio-abrir": s.remAberto = s.remAberto === v ? null : v; s.remDar = null; s.remTodos = false; this._render(); break;
      case "remedio-abrir-dar": this._abrirDar(v); break;
      case "remedio-ir": s.aba = "crescer"; s.apagar = null; this._abrirDar(v, true); break;
      case "remedio-fechar": s.remDar = null; s.remNovo = false; s.remedio = null; s.remDose = null; this._render(); break;
      case "remedio-novo": s.remNovo = true; s.remDar = null; this._render(); this.shadowRoot.getElementById("r-nome")?.focus(); break;
      case "remedio-todos": s.remTodos = true; this._render(); break;
      case "editar": this._abrirEdicao(v); break;
      case "fechar-edicao": s.edit = null; this._render(); break;
      case "salvar-edicao": this._salvarEdicao(); break;
      case "pedir-apagar": s.apagar = v; this._render(); break;
      case "nao-apagar": s.apagar = null; this._render(); break;
      case "apagar": this._acao("apagar", "delete_event", { id: v }, () => { s.apagar = null; s.edit = null; this._aviso("✓ Registro apagado"); }); break;
      case "desfazer": {
        const d = s.toast?.desfazer; s.toast = null; this._render();
        if (d) this._acao("desfazer", d.action, d.data, () => this._aviso("Desfeito"));
        break;
      }
      case "acento": s.acentoEscolhido = v; s.ajSujo = true; this._render(); break;
      case "descartar-ajustes": this._limparRascunhoAjustes(); this._render(); this._aviso("Alterações descartadas"); break;
      case "salvar-ajustes": this._salvarAjustes(); break;
      case "exportar": this._exportar(); break;
      case "importar-abrir": this._escolherArquivo(); break;
      case "importar-cancelar": s.importar = null; this._render(); break;
      case "importar": this._importar(); break;
      case "recarregar": s.carregando = true; this._render(); this._atualizar(); break;
    }
  }

  _digitou(ev) {
    const id = ev.target.id;
    if (/^a-/.test(id) || ev.target.dataset?.notif) this._sujarAjustes();
    if (id === "f-ml") this._s.ml = ev.target.value;
    if (id === "mm-ml" && this._s.mamadeira) this._s.mamadeira.ml = ev.target.value;
    if (id === "f-coment") this._s.comentario = ev.target.value;
    if ((id === "md-de" || id === "md-ate") && /^\d{2}:\d{2}$/.test(ev.target.value)) {
      gravarJSON(MADR_CHAVE, { ...this._madr(), [id === "md-de" ? "de" : "ate"]: ev.target.value });
    }
    if (id === "est-qtd") this._s.estoqueQtd = ev.target.value;
    if (id === "m-peso" || id === "m-alt") {
      // Mostra na hora como vai ficar (3000 vira 3,0 kg), sem redesenhar a tela.
      const dica = this.shadowRoot.getElementById("m-dica");
      if (!dica) return;
      const p = lerNumero(this.shadowRoot.getElementById("m-peso").value);
      const a = lerNumero(this.shadowRoot.getElementById("m-alt").value);
      const partes = [];
      if (p != null && !isNaN(p)) partes.push(p > 30 ? `${num(p, 0)} g = ${num(p / 1000, 2)} kg` : `${num(p, 2)} kg`);
      if (a != null && !isNaN(a)) partes.push(a < 2 ? `${num(a, 2)} m = ${num(a * 100, 1)} cm` : `${num(a, 1)} cm`);
      dica.textContent = partes.length ? `Vai salvar: ${partes.join(" · ")}` : "";
    }
  }

  // ---------------------------------------------------------------- tema
  _modoTema() {
    const m = lerTema() || this._config.tema || "auto";
    return TEMAS.some(([k]) => k === m) ? m : "auto";
  }

  _madr() {
    const m = lerJSON(MADR_CHAVE) || {};
    return { modo: ["off", "horario", "lampada"].includes(m.modo) ? m.modo : "off", de: m.de || "22:00", ate: m.ate || "06:00" };
  }

  _naJanelaMadr(m) {
    const d = new Date(), agora = d.getHours() * 60 + d.getMinutes(), a = minDoDia(m.de), b = minDoDia(m.ate);
    return a <= b ? agora >= a && agora < b : agora >= a || agora < b;
  }

  _madrugadaAgora() {
    const m = this._madr();
    if (m.modo === "off") return false;
    const f = lerJSON(MADR_FORCA);
    if (f && f.ate > Date.now()) return f.v === "on";
    return m.modo === "horario" && this._naJanelaMadr(m);
  }

  // Lâmpada: claro → escuro → madrugada (se ligada nos Ajustes) → claro. A escolha da madrugada vale por 8 h.
  _lampadaProx() {
    const estados = ["claro", "escuro", ...(this._madr().modo !== "off" ? ["madrugada"] : [])];
    const atual = this._madrugada ? "madrugada" : this._escuro ? "escuro" : "claro";
    return estados[(estados.indexOf(atual) + 1) % estados.length];
  }

  _escuroAgora() {
    if (this._madrugadaAgora()) return true;
    const m = this._modoTema();
    if (m === "claro") return false;
    if (m === "escuro") return true;
    if (m === "horario") { const h = new Date().getHours(); return h >= 19 || h < 7; }
    return !!this._hass?.themes?.darkMode;
  }

  // Quem rola a página é um contêiner do HA acima do card (ou a janela). Sobe
  // a árvore atravessando as shadow roots e volta cada um para o topo.
  _paraTopo() {
    let no = this;
    while (no) {
      const raiz = no.getRootNode?.();
      const pai = no.parentElement ?? (raiz instanceof ShadowRoot ? raiz.host : null);
      if (!pai) break;
      if (pai.scrollTop > 0) pai.scrollTop = 0;
      no = pai;
    }
    if (document.scrollingElement) document.scrollingElement.scrollTop = 0;
    try { window.scrollTo(0, 0); } catch (_) { /* nada */ }
  }

  _aplicarTema() {
    this._escuro = this._escuroAgora();
    this._madrugada = this._madrugadaAgora();
    this.toggleAttribute("madrugada", this._madrugada);
    const modo = this._escuro ? "escuro" : "claro";
    const b = this._madrugada ? NOITE : BASE[modo];
    const chave = this._s.acentoEscolhido || this._s.snap?.settings?.accent || "rosa";
    const a = this._madrugada ? NOITE_ACENTO : (ACENTOS[chave] || ACENTOS.rosa)[modo];
    const t = this._madrugada ? NOITE_TIPOS : TIPOS[modo];
    const st = this.style;
    for (const [k, v] of Object.entries(b)) st.setProperty(`--cb-${k}`, v);
    st.setProperty("--cb-acento", a[0]);
    st.setProperty("--cb-acento-suave", a[1]);
    st.setProperty("--cb-sobre-acento", this._madrugada ? "#120D0A" : this._escuro ? "#1A1316" : "#FFFFFF");
    for (const [k, v] of Object.entries(t)) { st.setProperty(`--cb-${k}`, v[0]); st.setProperty(`--cb-${k}-suave`, v[1]); }
  }

  // ---------------------------------------------------------------- desenho
  _renderSeLivre() {
    const foco = this.shadowRoot.activeElement;
    if (foco && /INPUT|SELECT|TEXTAREA/.test(foco.tagName)) { this._renderPendente = true; return; }
    this._render();
  }

  _render() {
    this._renderPendente = false;
    if (!this._hass) return;
    try { localStorage.setItem("co-baby-aba", this._s.aba); } catch (_) { /* sem armazenamento: volta no Início */ }
    const rn = this.shadowRoot.getElementById("r-nome");
    if (rn) {
      const v = (id) => this.shadowRoot.getElementById(id)?.value;
      this._s.remedio = { name: rn.value, dose: v("r-dose"), unit: v("r-un"), quando: v("r-quando") };
    }
    const rd = this.shadowRoot.getElementById("rd-dose");
    if (rd) this._s.remDose = rd.value;
    const fc = this.shadowRoot.getElementById("f-coment");
    if (fc) this._s.comentario = fc.value;
    this._colherRascunhos();
    this._aplicarTema();
    const s = this._s;
    let corpo;
    if (s.carregando && !s.snap) corpo = `<p class="vazio">Carregando…</p>`;
    else if (s.erro && !s.snap) corpo = `<div class="erro-box"><p>${s.erro}</p><button class="btn-sec" data-act="recarregar">Tentar de novo</button></div>`;
    else corpo = ({ inicio: () => this._inicio(), mamadas: () => this._mamadas(), fraldas: () => this._fraldas(), sono: () => this._sono(), crescer: () => this._crescer(), ajustes: () => this._ajustes() }[s.aba] || (() => this._inicio()))();

    const abas = [["inicio", "Início"], ["mamadas", "Mamadas"], ["fraldas", "Fraldas"], ["sono", "Sono"], ["crescer", "Saúde"]];
    const icone = { crescer: "saude" };
    const nav = abas.map(([k, nome]) => `
      <button class="aba ${s.aba === k ? "ativa" : ""}" data-act="aba" data-v="${k}" aria-label="${nome}" ${s.aba === k ? 'aria-current="page"' : ""}>
        <span class="pilula">${svg(icone[k] || k)}</span>${nome}
      </button>`).join("");

    const t = s.toast;
    const antes = t?.antes ? `<div class="antes" role="group" aria-label="Foi antes?"><span>Foi antes?</span>${(t.antes.kind ? ANTES_MIN : [5, 15, 30]).map((m) =>
        `<button data-act="antes" data-v="${m}" aria-label="${m} minutos antes">${m} min</button>`).join("")}${t.antes.id ? `<button data-act="antes-outra">Outra hora</button>` : ""}</div>` : "";
    const toast = t ? `<div class="toast ${t.erro ? "erro" : ""} ${antes ? "com-antes" : ""}" role="status"><div class="toast-linha"><span>${esc(t.texto)}</span>${t.desfazer ? `<button data-act="desfazer">Desfazer</button>` : ""}</div>${antes}</div>` : "";
    const nome = s.snap?.settings?.baby_name || "Bebê";
    const sub = idade(s.snap?.settings?.birth_date);

    const altura = this._config.tela_cheia === false ? "" : "tela-cheia";
    this.shadowRoot.innerHTML = `<style>${ESTILO}</style>
      ${s.snap?.dev ? `<div class="faixa-dev" role="note">DEV · ambiente de teste, dados fictícios · avisos e CoFinance desligados</div>` : ""}
      <div class="app ${altura}">
        <nav aria-label="Seções">
          <div class="marca-app so-largo"><b>${esc(nome)}</b><span>${esc(sub || "Co-Baby Tracker")}</span></div>
          <div class="abas">${nav}</div>
          <button class="aba aba-ajustes so-largo ${s.aba === "ajustes" ? "ativa" : ""}" data-act="aba" data-v="ajustes" ${s.aba === "ajustes" ? 'aria-current="page"' : ""}>
            <span class="pilula">${svg("ajustes")}</span>Ajustes</button>
        </nav>
        <main class="conteudo ${s.aba === "inicio" ? "larga" : ""}">${corpo}</main>
      </div>
      ${toast}
      ${s.edit ? this._folhaEdicao() : ""}
      ${s.ver && !s.edit ? this._folhaMamada() : ""}
      ${s.verNota && !s.edit ? this._folhaNota() : ""}
      ${s.mamadeira && !s.edit ? this._folhaMamadeira() : ""}
      ${s.cal && !s.edit ? this._folhaCalendario() : ""}
      ${s.passado && !s.edit ? this._folhaPassado() : ""}
      ${s.bebesAberto && this._varios() ? this._folhaBebes() : ""}`;
    if (s.aba === "ajustes" && s.rascAj) this._reporRascunhoAjustes();
    // Janela aberta: o foco vai para dentro dela (Esc fecha, leitor de tela anuncia).
    const folha = this.shadowRoot.querySelector(".folha");
    if (folha && !folha.contains(this.shadowRoot.activeElement)) folha.querySelector(".folha-topo .redondo")?.focus({ preventScroll: true });
    this._relogios();
  }

  _relogios() {
    if (!this.shadowRoot) return;
    const dia = inicioDoDia(Date.now());
    if (this._diaVisto && this._diaVisto !== dia && this._hass) { this._diaVisto = dia; this._atualizar(); return; }
    this._diaVisto = dia;
    // "Pelo horário": às 19h e às 7h a tela troca sozinha.
    if (this._escuro !== undefined && this._hass && (this._escuro !== this._escuroAgora() || this._madrugada !== this._madrugadaAgora())) { this._renderSeLivre(); return; }
    const agora = Date.now();
    const jn = this.shadowRoot.querySelector("[data-janela]");
    const pj = this._plano()?.proxima;
    if (jn && pj && jn.dataset.janela !== this._statusJanela(pj, agora)) { this._renderSeLivre(); return; }
    this.shadowRoot.querySelectorAll("[data-barra]").forEach((el) => {
      const ini = Number(el.dataset.barra), fim = Number(el.dataset.barraFim);
      el.style.width = `${Math.max(0, Math.min(100, ((agora - ini) / Math.max(1, fim - ini)) * 100)).toFixed(1)}%`;
    });
    const vira = this.shadowRoot.querySelector("[data-vira]"), arr = this.shadowRoot.querySelector("[data-arroto]");
    if ((vira && agora >= Number(vira.dataset.vira)) || (arr && agora >= Number(arr.dataset.some))) { this._renderSeLivre(); return; }
    if (arr && Number(arr.dataset.meta)) arr.classList.toggle("ok", agora - Number(arr.dataset.arroto) >= Number(arr.dataset.meta));
    this.shadowRoot.querySelectorAll("[data-desde]").forEach((el) => {
      const desde = Number(el.dataset.desde);
      el.textContent = el.dataset.fmt === "hm" ? duracao(agora - desde) : mmss(agora - desde);
    });
  }

  _lampada() {
    const claro = !this._escuro, prox = this._lampadaProx();
    const nome = { claro: "claro", escuro: "escuro", madrugada: "modo madrugada" }[prox];
    const atual = this._madrugada ? "Modo madrugada" : claro ? "Claro" : "Escuro";
    return `<button class="redondo lampada ${claro ? "acesa" : ""} ${this._madrugada ? "noite" : ""}" data-act="lampada"
      aria-label="Mudar para ${nome}" title="${atual} (toque para ${nome})">${svg(this._madrugada ? "sono" : "lampada", 22)}</button>`;
  }

  _menuHA() {
    return this._narrow ? `<button class="redondo menu-ha" data-act="menu-ha" aria-label="Abrir o menu do Home Assistant">${svg("menu", 22)}</button>` : "";
  }

  _seletorBebes() {
    if (!this._varios()) return "";
    const lista = this._bebes(), atual = this._s.snap?.baby_id, agora = Date.now();
    if (lista.length === 2) {
      return `<div class="bebes" role="group" aria-label="Escolher o bebê">${lista.map((b) => this._botaoBebe(b, b.id === atual, agora)).join("")}</div>`;
    }
    const a = lista.find((b) => b.id === atual) || lista[0];
    return `<div class="bebes"><button class="bebe on bebe-trocar" data-act="bebes-abrir" aria-haspopup="dialog">
      <span class="ponto" style="background:${this._corBebe(a)}"></span>
      <span class="txt"><b>${esc(a.nome)}</b><span>Trocar de bebê · ${lista.length} bebês</span></span>${svg("abre", 18)}</button></div>`;
  }

  _corBebe(b) {
    return ((ACENTOS[b?.accent] || ACENTOS.rosa)[this._escuro || this._madrugada ? "escuro" : "claro"])[0];
  }

  _botaoBebe(b, on, agora) {
    return `<button class="bebe ${on ? "on" : ""}" data-act="bebe" data-v="${esc(b.id)}" aria-pressed="${on}">
      <span class="ponto" style="background:${this._corBebe(b)}"></span>
      <span class="txt"><b>${esc(b.nome)}</b><span>${esc(situacaoCurta(b.resumo, agora))}</span></span></button>`;
  }

  _folhaBebes() {
    const atual = this._s.snap?.baby_id, agora = Date.now();
    return `<div class="veu" data-act="bebes-fechar"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Escolher o bebê">
        <div class="folha-topo"><h2>Escolher o bebê</h2><button class="redondo" data-act="bebes-fechar" aria-label="Fechar">✕</button></div>
        <div class="lista-bebes">${this._bebes().map((b) => this._botaoBebe(b, b.id === atual, agora)).join("")}</div>
      </div>`;
  }

  _cabecalho(titulo, sub) {
    return `${this._seletorBebes()}<header class="topo">${this._menuHA()}
      <div class="topo-txt"><h1>${esc(titulo)}</h1>${sub ? `<p class="sub">${esc(sub)}</p>` : ""}</div>
      <div class="botoes-topo">${this._lampada()}
        <button class="redondo so-celular ${this._s.aba === "ajustes" ? "ativo" : ""}" data-act="aba" data-v="ajustes" aria-label="Ajustes">${svg("ajustes", 22)}</button></div>
    </header>`;
  }

  _botoesMamar() {
    const st = this._s.snap.state;
    const ativa = st.active_feed;
    const pausa = pausadaDesde(ativa);
    const sug = !ativa ? st.next_side : null;
    const grade = `<div class="grade3 mamar3">${["left", "right"].map((lado) => {
      const on = ativa && ativa.side === lado;
      if (on && pausa) {
        return `<button class="grande pausada" data-act="mamar" data-v="${lado}" aria-label="Continuar no ${LADO[lado]}">
          <span class="rot">Pausada · ${LADO[lado]}</span><span class="valor">${mmss(mamandoMs(ativa, Date.now()))}</span></button>`;
      }
      return `<button class="grande ${on ? "on" : ""} ${sug === lado ? "sug" : ""}" data-act="mamar" data-v="${lado}">
        ${sug === lado ? `<span class="selo">sugerido</span>` : ""}
        <span class="rot">${on ? `Parar · ${LADO[lado]}` : "Mamar"}</span>
        <span class="valor">${on ? `<span data-desde="${desdeTimer(ativa)}">00:00</span>` : LADO[lado]}</span>
      </button>`;
    }).join("")}<button class="grande mamadeira" data-act="mamadeira-abrir">
        <span class="rot">${svg("mamadas", 18)}</span><span class="valor">Mamadeira</span></button></div>`;
    if (ativa && pausa) {
      return `${grade}<div class="parada"><span>Parada há</span><b data-desde="${pausa}" data-fmt="hm">—</b></div>
        <div class="barra-pausa"><button class="btn" data-act="continuar">${svg("play", 18)}Continuar</button><button class="btn-sec" data-act="terminar">Terminar</button></div>
        <p class="detalhe sem-topo">Parada por 20 min, ela termina sozinha na hora em que pausou.</p>`;
    }
    if (ativa) return `${grade}<button class="btn-sec pausar" data-act="pausar">${svg("pausa", 18)}Pausar</button>`;
    const faixa = this._faixaComplemento();
    return grade + (faixa || this._arroto(false));
  }

  // Depois do peito: "Teve mamadeira depois?" por 30 min.
  _faixaComplemento() {
    const alvo = this._alvoComplemento();
    if (!alvo || alvo.ativa) return "";
    const e = alvo.ev;
    if (e.ml || this._s.complFechado === e.id) return "";
    return `<div class="faixa-compl" role="status">
        <div class="faixa-topo"><span class="ok-bola">✓</span>
          <span class="faixa-txt"><b>${LADO[e.side] || "Peito"} · ${duracao(durMam(e))}</b><small>${hora(e.ts)} → ${hora(e.end)}</small></span>
          <button class="redondo" data-act="compl-fechar" data-v="${e.id}" aria-label="Não teve mamadeira">✕</button></div>
        ${this._arroto(true)}
        <b class="pq">Teve mamadeira depois?</b>
        <div class="chips quebra">${ML_RAPIDO.map((v) => `<button class="chip" data-act="compl-ml" data-v="${v}">${v} ml</button>`).join("")}
          <button class="chip" data-act="compl-outra">Outra</button></div>
        <small class="dica">Toque na quantidade quando ela terminar a mamadeira.</small>
      </div>`;
  }

  // Tempo desde o fim da mamada (o Parar, ou o toque nos ml), até o Dormiu.
  // Enquanto a faixa da mamadeira está aberta, ainda pode vir mamadeira: "Desde o peito".
  _arroto(naFaixa) {
    const { state: st, settings: cfg } = this._s.snap;
    const lf = st.last_feed;
    if (!lf || st.active_feed || st.active_sleep) return "";
    const fim = fimMam(lf), agora = Date.now();
    if (agora - fim > JANELA_ARROTO || (st.last_sleep && st.last_sleep.ts >= fim)) return "";
    const meta = Math.max(0, Number(cfg.burp_minutes ?? 10)) * MIN;
    const relogio = `<b class="arroto-tempo"><span data-desde="${fim}">${mmss(agora - fim)}</span>${meta && !naFaixa ? `<small> / ${meta / MIN} min</small>` : ""}</b>`;
    if (naFaixa) {
      return `<div class="arroto-linha" data-vira="${fim + JANELA_COMPL}"><span>Desde o peito</span>${relogio}</div>`;
    }
    const ok = meta && agora - fim >= meta;
    return `<div class="arroto ${ok ? "ok" : ""}" role="timer" data-arroto="${fim}" data-meta="${meta}" data-some="${fim + JANELA_ARROTO}">
        <div class="arroto-topo"><span>${svg("check", 16)}Arroto</span>${relogio}</div>
        ${meta ? `<div class="arroto-barra"><i data-barra="${fim}" data-barra-fim="${fim + meta}"></i></div>` : ""}
        <small class="dica">Desde ${lf.ml ? `a mamadeira das ${hora(fim)}` : `o fim da mamada, ${hora(fim)}`} · some ao tocar em Dormiu</small>
      </div>`;
  }

  _folhaMamadeira() {
    const s = this._s, alvo = this._alvoComplemento();
    const atual = String(s.mamadeira?.ml ?? "");
    const chips = ML_RAPIDO.map((v) => `<button class="chip ${atual === String(v) ? "on" : ""}" data-act="mamadeira-ml" data-v="${v}" aria-pressed="${atual === String(v)}">${v} ml</button>`).join("");
    let pergunta;
    if (alvo) {
      const quem = alvo.ativa ? `${LADO[alvo.lado] || "Peito"} ainda contando: termina agora`
        : `${LADO[alvo.lado] || "Peito"} ${duracao(durMam(alvo.ev))} · terminou há ${duracao(Date.now() - fimMam(alvo.ev))}`;
      const titulo = alvo.ativa ? "É complemento desta mamada?" : `É complemento da mamada das ${hora(alvo.ev.end)}?`;
      pergunta = `<div class="pergunta-junto"><b>${titulo}</b><small>${quem}</small>
          <div class="folha-acoes"><button class="btn-sec" data-act="mamadeira-separada">Não, separada</button><button class="btn" data-act="mamadeira-junto">Sim, junto</button></div></div>`;
    } else {
      pergunta = `<div class="folha-acoes"><button class="btn-sec" data-act="mamadeira-fechar">Cancelar</button><button class="btn" data-act="mamadeira-separada">Registrar</button></div>`;
    }
    return `<div class="veu" data-act="mamadeira-fechar"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Mamadeira">
        <div class="folha-topo"><h2>Mamadeira · ${hora(Date.now())}</h2><button class="redondo" data-act="mamadeira-fechar" aria-label="Fechar">✕</button></div>
        <div class="chips quebra">${chips}</div>
        <label class="campo"><span>Outra quantidade (ml)</span><input id="mm-ml" type="number" inputmode="numeric" min="1" max="500" value="${esc(atual)}" /></label>
        ${pergunta}
        ${alvo ? "" : `<p class="detalhe">Mais de 30 min depois do peito, ela entra como mamada separada.</p>`}
      </div>`;
  }

  _botoesFralda(grande = false) {
    return `<div class="grade3${grande ? " fralda-grande" : ""}">${["pee", "poop", "both"].map((t) => `
      <button class="medio fralda" data-act="fralda" data-v="${t}">${svg("fraldas", grande ? 26 : 18)}${FRALDA[t]}</button>`).join("")}</div>`;
  }

  _botaoSono() {
    const ativo = this._s.snap.state.active_sleep;
    return `<button class="sono-btn ${ativo ? "on" : ""}" data-act="dormir">${svg("sono", 22)}
      <span>${ativo ? `Acordou · dormindo há <span data-desde="${ativo.start}" data-fmt="hm">—</span>` : "Dormiu"}</span></button>`;
  }

  // Primeira vez: o que falta para começar, sem obrigar nada. Some sozinho quando o básico está feito e já há
  // registro, ou quando alguém toca em "Pronto" (vale para este aparelho).
  _primeirosPassos() {
    const { settings: cfg, state: st } = this._s.snap;
    const temRegistro = !!(st.last_feed || st.last_diaper || st.last_sleep || st.active_feed || st.active_sleep);
    if (lerJSON(BOAS_VINDAS) === "ok" || (temRegistro && cfg.birth_date)) return "";
    const madr = this._madr().modo !== "off";
    const passos = [
      [!!cfg.birth_date, "Nome e nascimento", "A janela de sono e as vacinas usam a idade.", "aj-bebe", "Informar"],
      [(cfg.diapers || []).length > 0, "Fraldas que vocês usam", "Opcional: conta o estoque e compara marcas.", "estoque-fraldas", "Cadastrar"],
      [(cfg.notify_services || []).length > 0, "Quem recebe avisos", "Opcional: celulares avisados de mamada e fralda.", "aj-avisos", "Escolher"],
      [madr, "Modo madrugada", "Opcional: tela escura e enxuta das 22h às 6h.", "madr-ligar", "Ligar"],
    ];
    const itens = passos.map(([feito, tit, desc, alvo, rot]) => `<li class="passo ${feito ? "feito" : ""}">
        <span class="passo-marca" aria-hidden="true">${feito ? "✓" : ""}</span>
        <span class="passo-txt"><b>${tit}</b><small>${feito ? "Pronto" : desc}</small></span>
        ${feito ? "" : alvo === "madr-ligar"
          ? `<button class="btn-sec passo-btn" data-act="madr-ligar">${rot}</button>`
          : `<button class="btn-sec passo-btn" data-act="ir-ajuste" data-v="${alvo}">${rot}</button>`}</li>`).join("");
    return `<section class="caixa primeiros" aria-label="Primeiros passos">
        <h3>Primeiros passos</h3>
        <ol class="passos">${itens}</ol>
        <p class="detalhe">Para registrar, é só tocar nos botões abaixo. Errou? Todo registro tem Desfazer.</p>
        <button class="link" data-act="passos-ok">Pronto, esconder isto</button>
      </section>`;
  }

  // Uma linha que responde "quando foi?" sem rolar: mamada (lado, há quanto tempo), fralda e sono.
  _situacao() {
    const st = this._s.snap.state, agora = Date.now();
    const lf = st.last_feed, ld = st.last_diaper, af = st.active_feed, as = st.active_sleep;
    let mam;
    if (af) {
      const p = pausadaDesde(af);
      mam = `<span class="sit-rot">${p ? "Pausada" : "Mamando"}</span><b>${LADO[af.side] || ""}</b><small>${p ? "parada há " : "desde "}${p ? `<span data-desde="${p}" data-fmt="hm">—</span>` : hora(Number(af.start))}</small>`;
    } else if (lf) {
      const g = this._grupoDe(lf.id) || [lf], lados = ladosGrupo(g), ml = g.reduce((t, e) => t + (e.ml || 0), 0);
      const qual = lados.length > 1 ? lados.map((l) => LADO_CURTO[l.side]).join(" + ") : lados.length ? LADO[lados[0].side] : `Mamadeira${ml ? " " + ml + " ml" : ""}`;
      mam = `<span class="sit-rot">Mamou</span><b>${qual}${lados.length && ml ? ` <span class="tag-ml">+${ml} ml</span>` : ""}</b><small>${ha(agora - fimMam(lf))} · ${hora(fimMam(lf))}</small>`;
    } else mam = `<span class="sit-rot">Mamada</span><b>—</b><small>nenhuma ainda</small>`;
    const fr = ld ? `<span class="sit-rot">Fralda</span><b>${FRALDA[ld.diaper_type]}</b><small>${ha(agora - ld.ts)} · ${hora(ld.ts)}</small>`
      : `<span class="sit-rot">Fralda</span><b>—</b><small>nenhuma ainda</small>`;
    const so = as ? `<span class="sit-rot">Sono</span><b>Dormindo</b><small>há <span data-desde="${as.start}" data-fmt="hm">—</span></small>`
      : st.last_sleep ? `<span class="sit-rot">Sono</span><b>Acordado</b><small>${ha(agora - (st.last_sleep.end || st.last_sleep.ts))}</small>` : "";
    const mamBtn = lf && !af ? `<button class="sit-item sit-mam" data-act="ver-mamada" data-v="${lf.id}">${mam}</button>` : `<div class="sit-item sit-mam">${mam}</div>`;
    return `<div class="situacao" role="status" aria-label="Situação agora">${mamBtn}<div class="sit-item">${fr}</div>${so ? `<div class="sit-item">${so}</div>` : ""}</div>`;
  }

  _inicio() {
    const { settings: cfg, state: st } = this._s.snap;
    const agora = Date.now();
    const lf = st.last_feed, ld = st.last_diaper;
    const alertas = [];
    if (st.feed_overdue) alertas.push(`Mais de ${num(cfg.feed_alert_hours, 1).replace(",0", "")}h sem mamar`);
    if (st.diaper_overdue) alertas.push(`Mais de ${num(cfg.diaper_alert_hours, 1).replace(",0", "")}h sem trocar a fralda`);
    const gl = lf ? (this._grupoDe(lf.id) || [lf]) : null;
    const mlG = gl ? gl.reduce((t, e) => t + (e.ml || 0), 0) : 0;
    const ladosG = gl ? ladosGrupo(gl) : [];
    const linhaMamada = lf
      ? `${hora(fimMam(lf))} · ${!ladosG.length ? `Mamadeira${mlG ? " " + mlG + " ml" : ""}` : `${ladosG.map((l) => LADO[l.side]).join(" + ")}${mlG ? ` + ${mlG} ml` : ""}`} · ${ha(agora - fimMam(lf))}`
      : "—";
    const tempoG = gl ? gl.filter((e) => e.method !== "bottle").reduce((t, e) => t + durMam(e), 0) : 0;
    const linhaFralda = ld ? `${hora(ld.ts)} · ${FRALDA[ld.diaper_type]} · ${ha(agora - ld.ts)}` : "—";
    const d0 = inicioDoDia(agora);
    const longosHoje = [...this._longos().values()].filter((x) => x.ate >= d0).length;
    const hoje = `${st.feeds_today} mamada${st.feeds_today === 1 ? "" : "s"}${longosHoje ? ` (${longosHoje} com mais de ${num(cfg.feed_alert_hours, 1).replace(",0", "")} h de intervalo)` : ""} · ${st.diapers_today} fralda${st.diapers_today === 1 ? "" : "s"} · ${duracao(st.sleep_today_ms)} de sono`;
    const noite = this._madrugada && !this._s.madrMais;
    const mais = this._madrugada ? `<button class="btn-sec largo madr-mais" data-act="madr-mais" aria-expanded="${!!this._s.madrMais}">${this._s.madrMais ? "Mostrar menos" : "Mais: janela de sono, remédios e resumo"}</button>` : "";
    return `${this._cabecalho(cfg.baby_name, idade(cfg.birth_date))}
      ${this._situacao()}
      ${alertas.length ? `<div class="alerta" role="alert">${svg("alerta", 18)}<span>${alertas.join(" · ")}</span></div>` : ""}
      <div class="duas-col">
        <div class="col">
          <section><h2>Mamada</h2>${this._botoesMamar()}</section>
          <section><h2>Fralda</h2>${this._botoesFralda()}</section>
          <section><h2>Sono</h2>${this._botaoSono()}${noite ? "" : this._cartaoJanela(true)}</section>
          ${noite ? "" : this._primeirosPassos()}
          ${noite ? "" : this._atalhosRemedio()}
          ${mais}
        </div>
        ${noite ? "" : `<section class="col"><h2>Resumo</h2>
          <div class="lista-resumo">
            ${lf && (lf.method !== "bottle" || gl.length > 1)
              ? `<button class="linha linha-btn" data-act="ver-mamada" data-v="${lf.id}"><span>Última mamada</span><b>${linhaMamada}<small>${duracao(tempoG)} mamando${gl.length > 1 ? ` · ${gl.length} partes` : lf.parts ? ` · ${lf.parts.length} parciais` : ""}</small></b></button>`
              : `<div class="linha"><span>Última mamada</span><b>${linhaMamada}</b></div>`}
            <div class="linha"><span>Última fralda</span><b>${linhaFralda}</b></div>
            <div class="linha"><span>Hoje, desde 0h</span><b>${hoje}</b></div>
            ${st.last_med ? `<div class="linha"><span>Último remédio</span><b>${esc(st.last_med.name)} · ${hora(st.last_med.ts)} · ${ha(agora - st.last_med.ts)}</b></div>` : ""}
            ${st.weight != null ? `<div class="linha"><span>Peso</span><b>${num(st.weight, 2)} kg${st.height != null ? " · " + num(st.height, 1) + " cm" : ""}</b></div>` : ""}
          </div>
        </section>`}
      </div>`;
  }

  _atalhosRemedio() {
    const lim = Date.now() - 7 * DIA;
    const g = this._gruposRemedio().filter((x) => x.ultimo.ts >= lim).slice(0, 6);
    if (!g.length) return "";
    return `<section><h2>Remédio</h2><div class="chips quebra" role="group" aria-label="Dar remédio">${g.map((x) =>
      `<button class="chip remedio" data-act="remedio-ir" data-v="${esc(x.k)}">${svg("remedio", 16)}${esc(x.nome)}</button>`).join("")}</div></section>`;
  }

  _chipsPeriodo(aba) {
    const atual = this._s.periodo[aba];
    const proprio = atual === "tudo" || !!intervaloEscolhido(atual);  // escolhido no 📅
    const botoes = PERIODOS.map(([k, nome]) =>
      `<button class="chip ${atual === k ? "on" : ""}" data-act="periodo" data-v="${k}" aria-pressed="${atual === k}">${nome}</button>`).join("");
    const cal = `<button class="chip chip-cal ${proprio ? "on" : ""}" data-act="cal-abrir" aria-label="Escolher dia ou intervalo" aria-pressed="${proprio}">📅</button>`;
    let linha = "";
    if (proprio) {
      const iv = intervaloEscolhido(atual);
      const rot = `<button class="periodo-rotulo" data-act="cal-abrir">${esc(rotuloPeriodo(atual, this._primeiro()))}</button>`;
      linha = iv
        ? `<div class="periodo-nav"><button class="redondo" data-act="periodo-mover" data-v="-1" aria-label="Período anterior">${svg("seta", 18)}</button>${rot}
            <button class="redondo" data-act="periodo-mover" data-v="1" aria-label="Próximo período" ${iv[1] >= diaIso(Date.now()) ? "disabled" : ""}>${svg("seta", 18)}</button></div>`
        : `<div class="periodo-nav so-rotulo">${rot}</div>`;
    }
    return `<div class="chips" role="group" aria-label="Período">${botoes}${cal}</div>${linha}`;
  }

  // Hora do 1º registro carregado (para "Tudo · desde …").
  _primeiro() {
    const ev = this._s.eventos || [];
    return ev.length ? ev.reduce((m, e) => Math.min(m, e.ts), Infinity) : null;
  }

  // Aplica o período na aba aberta. Antes dos 40 dias que o card já tem, busca a partir do 1º dia (e da véspera:
  // sono que começou na noite anterior); "Tudo" busca desde o começo.
  _aplicarPeriodo(chave) {
    const s = this._s;
    s.periodo[s.aba] = chave;
    s.cal = null;
    const iv = intervaloEscolhido(chave);
    const precisa = chave === "tudo" ? 1 : iv ? inicioDiaIso(iv[0]) - DIA : null;
    if (precisa != null && precisa < inicioDoDia(Date.now()) - 40 * DIA && precisa < (s.desde || Infinity)) {
      s.desde = precisa;
      this._atualizar();
      return;
    }
    this._render();
  }

  // ‹ › passam o período inteiro (um dia, uma semana…), sem passar de hoje.
  _moverPeriodo(n) {
    const iv = intervaloEscolhido(this._s.periodo[this._s.aba]);
    if (!iv) return;
    const nv = moverIntervalo(iv[0], iv[1], n, diaIso(Date.now()));
    if (nv) this._aplicarPeriodo(chaveIntervalo(nv[0], nv[1]));
  }

  // ---------------------------------------------------------------- calendário (um dia ou um intervalo)
  _abrirCalendario() {
    const s = this._s;
    const iv = intervaloEscolhido(s.periodo[s.aba]);
    const ref = iv ? iv[1] : diaIso(Date.now());
    s.cal = { mes: ref.slice(0, 7), a: iv ? iv[0] : null, b: iv && iv[0] !== iv[1] ? iv[1] : null };
    this._render();
  }

  // 1º toque: um dia. 2º toque noutro dia: o intervalo entre os dois. 3º toque: recomeça.
  _tocarDia(iso) {
    const c = this._s.cal;
    if (!c.a || c.b) { c.a = iso; c.b = null; }
    else if (iso !== c.a) { [c.a, c.b] = iso < c.a ? [iso, c.a] : [c.a, iso]; }
    this._render();
  }

  _mudarMes(n) {
    const s = this._s, [a, m] = s.cal.mes.split("-").map(Number);
    const d = new Date(a, m - 1 + n, 1);
    s.cal.mes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const precisa = d.getTime() - DIA;  // as bolinhas do mês: busca o que ainda não veio
    if (precisa < inicioDoDia(Date.now()) - 40 * DIA && precisa < (s.desde || Infinity)) { s.desde = precisa; this._atualizar(); return; }
    this._render();
  }

  _atalhoCalendario(k) {
    const hoje = diaIso(Date.now()), d = new Date();
    const dom = somaDias(hoje, -d.getDay());  // semana de domingo a sábado, como no calendário
    const mes1 = hoje.slice(0, 8) + "01";
    const mesAnt1 = diaIso(new Date(d.getFullYear(), d.getMonth() - 1, 1).getTime());
    const iv = {
      semana: [dom, hoje], semana_ant: [somaDias(dom, -7), somaDias(dom, -1)],
      mes: [mes1, hoje], mes_ant: [mesAnt1, somaDias(mes1, -1)],
    }[k];
    this._aplicarPeriodo(k === "tudo" ? "tudo" : chaveIntervalo(iv[0], iv[1]));
  }

  _folhaCalendario() {
    const s = this._s, c = s.cal;
    const tipo = { mamadas: "feed", fraldas: "diaper", sono: "sleep" }[s.aba];
    const comRegistro = new Set((s.eventos || []).filter((e) => e.type === tipo).map((e) => diaIso(e.ts)));
    const hoje = diaIso(Date.now());
    const [ano, mes] = c.mes.split("-").map(Number);
    const vazios = new Date(ano, mes - 1, 1).getDay();
    const ultimo = new Date(ano, mes, 0).getDate();
    const ate = c.b || c.a;
    let dias = "<span></span>".repeat(vazios);
    for (let n = 1; n <= ultimo; n++) {
      const iso = `${c.mes}-${String(n).padStart(2, "0")}`;
      const cls = [
        iso === hoje ? "hoje" : "", comRegistro.has(iso) ? "tem" : "",
        c.a && iso >= c.a && iso <= ate ? "sel" : "", iso === c.a ? "ini" : "", iso === ate ? "fim" : "",
      ].filter(Boolean).join(" ");
      dias += `<button class="cal-dia ${cls}" data-act="cal-dia" data-v="${iso}" ${iso > hoje ? "disabled" : ""} aria-pressed="${cls.includes("sel")}">${n}</button>`;
    }
    const atalhos = [["semana", "Esta semana"], ["semana_ant", "Semana passada"], ["mes", "Este mês"], ["mes_ant", "Mês passado"], ["tudo", "Tudo"]]
      .map(([k, nome]) => `<button class="chip" data-act="cal-atalho" data-v="${k}">${nome}</button>`).join("");
    const escolha = !c.a ? "Toque num dia, ou em dois para um intervalo."
      : !c.b ? `${diaPorExtenso(c.a)}<small>Toque em outro dia para escolher um intervalo.</small>`
        : `${diaCurto(c.a)} a ${diaCurto(c.b)} · ${diasEntre(c.a, c.b) + 1} dias`;
    return `<div class="veu" data-act="cal-fechar"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Escolher período">
        <div class="folha-topo"><h2>Escolher período</h2><button class="redondo" data-act="cal-fechar" aria-label="Fechar">✕</button></div>
        <div class="chips quebra">${atalhos}</div>
        <div class="cal">
          <div class="cal-topo"><button class="redondo" data-act="cal-mes" data-v="-1" aria-label="Mês anterior">${svg("seta", 18)}</button>
            <b>${MESES[mes - 1].charAt(0).toUpperCase() + MESES[mes - 1].slice(1)} de ${ano}</b>
            <button class="redondo" data-act="cal-mes" data-v="1" aria-label="Próximo mês" ${c.mes >= hoje.slice(0, 7) ? "disabled" : ""}>${svg("seta", 18)}</button></div>
          <div class="cal-grade">${["D", "S", "T", "Q", "Q", "S", "S"].map((x) => `<i>${x}</i>`).join("")}${dias}</div>
        </div>
        <p class="cal-escolha">${escolha}</p>
        <div class="folha-acoes"><button class="btn-sec" data-act="cal-fechar">Cancelar</button>
          <button class="btn" data-act="cal-ver" ${c.a ? "" : "disabled"}>Ver</button></div>
      </div>`;
  }

  _filtrar(tipo, aba) {
    const [ini, fim, dias] = faixa(this._s.periodo[aba], Date.now(), this._primeiro());
    const lista = this._s.eventos.filter((e) => e.type === tipo && e.ts >= ini && e.ts < fim);
    return { lista, dias };
  }

  _por(e) {
    const u = this._s.snap?.users || {}, nome = e?.by && u[e.by];
    return nome && Object.keys(u).length > 1 ? String(nome).split(" ")[0] : "";
  }

  _linhaRegistro(e, principal, detalhe, marca, cor, ver = false, extra = "") {
    const s = this._s;
    const por = this._por(e);
    if (por) detalhe = `${detalhe} · por ${esc(por)}`;
    if (s.apagar === e.id) {
      return `<li class="reg confirmar"><span>Apagar este registro?</span>
        <div class="acoes"><button class="btn-sec" data-act="nao-apagar">Não</button><button class="btn-perigo" data-act="apagar" data-v="${e.id}">Apagar</button></div></li>`;
    }
    return `<li class="reg">
      <span class="marca" style="color: var(--cb-${cor}); background: var(--cb-${cor}-suave);">${marca}</span>
      ${ver
        ? `<button class="txt txt-btn" data-act="ver-mamada" data-v="${e.id}"><b>${principal}</b><span>${detalhe}</span></button>`
        : `<div class="txt"><b>${principal}</b><span>${detalhe}</span></div>`}
      <div class="acoes">${extra}
        <button class="icone" data-act="editar" data-v="${e.id}" aria-label="Editar">${svg("lapis", 18)}</button>
        <button class="icone" data-act="pedir-apagar" data-v="${e.id}" aria-label="Apagar">${svg("lixo", 18)}</button>
      </div></li>`;
  }

  // Uma mamada feita de vários registros (troca de peito): abre a folha com cada parte.
  _linhaGrupo(g) {
    const ini = g[0], ult = g[g.length - 1];
    const peito = g.filter((e) => e.method !== "bottle").reduce((t, e) => t + durMam(e), 0);
    const ml = g.reduce((t, e) => t + (e.ml || 0), 0);
    const lados = ladosGrupo(g);
    const marca = lados.map((l) => LADO_CURTO[l.side]).join("+") || "Mam";
    const princ = `${peito ? duracao(peito) : `${ml} ml`}${peito && ml ? ` <span class="tag-ml">+${ml} ml</span>` : ""}`;
    const det = `${dataCurta(ini.ts)} · ${hora(ini.ts)} → ${hora(fimMam(ult))} · ${lados.map((l) => `${LADO[l.side]} ${duracao(l.ms)}`).join(" + ")}`;
    return `<li class="reg">
      <span class="marca marca-dupla" style="color: var(--cb-mamada); background: var(--cb-mamada-suave);">${marca}</span>
      <button class="txt txt-btn" data-act="ver-mamada" data-v="${ult.id}"><b>${princ}</b><span>${det}</span></button>
      <div class="acoes"><button class="icone" data-act="ver-mamada" data-v="${ult.id}" aria-label="Ver as partes">${svg("seta", 18)}</button></div></li>`;
  }

  _grupoDe(id) {
    const e = this._s.eventos.find((x) => x.id === id);
    if (!e || e.type !== "feed") return null;
    const perto = this._s.eventos.filter((x) => x.type === "feed" && Math.abs(x.ts - e.ts) < 6 * HORA);
    return agruparMamadas(perto).find((g) => g.some((x) => x.id === id)) || [e];
  }

  // Vários dias: hoje registro por registro; cada dia anterior numa linha com o resumo, que abre (como nas Fraldas).
  // pares: [{ ts, html, item }] na ordem da lista; resumo(itens) -> [título, detalhe].
  _porDia(aba, pares, resumo) {
    const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
    const abertos = new Set(this._s.diasAbertos || []), dias = new Map(), hojeK = diaIso(Date.now());
    pares.forEach((p) => { const k = diaIso(p.ts); if (!dias.has(k)) dias.set(k, []); dias.get(k).push(p); });
    const out = [];
    for (const [k, l] of dias) {
      if (k === hojeK) { out.push(...l.map((p) => p.html)); continue; }
      const chave = `${aba}:${k}`, ab = abertos.has(chave), d = new Date(inicioDiaIso(k)), [tit, det] = resumo(l.map((p) => p.item));
      out.push(`<li class="dia-res${ab ? " aberto" : ""}"><button data-act="dia-abrir" data-v="${chave}" aria-expanded="${ab}"><span class="dia-d"><b>${dataCurta(d.getTime())}</b><small>${SEM[d.getDay()]}</small></span>
        <span class="dia-n"><b>${tit}</b><small>${det}</small></span><span class="dia-s" aria-hidden="true">${ab ? "▾" : "›"}</span></button></li>`);
      if (ab) out.push(...l.map((p) => p.html));
    }
    return out;
  }

  _lista(itens, vazio = "Nada registrado neste período.") {
    if (!itens.length) return `<p class="vazio">${vazio}</p>`;
    const lim = this._s.limLista || 80, resto = itens.length - lim;  // antes cortava em 80 sem avisar
    return `<ul class="regs">${itens.slice(0, lim).join("")}</ul>${resto > 0 ? `<button class="link mais-lista" data-act="lista-mais">Mostrar mais (${resto})</button>` : ""}`;
  }

  // Intervalos acima do "Sem mamar há (horas)" dos Ajustes, do fim de uma
  // mamada ao começo da seguinte. Chave: id do primeiro registro da mamada que veio depois.
  _longos() {
    const lim = Number(this._s.snap.settings.feed_alert_hours || 0) * HORA;
    const out = new Map();
    if (!lim) return out;
    const g = agruparMamadas((this._s.eventos || []).filter((e) => e.type === "feed"));
    for (let i = 0; i < g.length - 1; i++) {
      const gap = g[i][0].ts - Math.max(...g[i + 1].map(fimMam));
      if (gap > lim) out.set(g[i][0].id, { ms: gap, de: Math.max(...g[i + 1].map(fimMam)), ate: g[i][0].ts });
    }
    return out;
  }

  _mamadas() {
    const s = this._s, st = s.snap.state;
    const acima = this._botoesMamar();

    const { lista, dias } = this._filtrar("feed", "mamadas");
    const grupos = agruparMamadas(lista);
    const peito = lista.filter((e) => e.method !== "bottle");
    const tempo = peito.reduce((t, e) => t + durMam(e), 0);
    const ml = lista.reduce((t, e) => t + (e.ml || 0), 0);
    const tE = peito.filter((e) => e.side === "left").reduce((t, e) => t + durMam(e), 0);
    const tD = peito.filter((e) => e.side === "right").reduce((t, e) => t + durMam(e), 0);
    const comPeito = grupos.filter((g) => g.some((e) => e.method !== "bottle"));
    const nCompl = comPeito.filter((g) => g.some((e) => e.ml)).length, nMam = grupos.length - comPeito.length;
    const nAmbos = comPeito.filter((g) => new Set(g.map((e) => e.side).filter(Boolean)).size > 1).length;
    const longos = this._longos(), limH = num(s.snap.settings.feed_alert_hours, 1).replace(",0", "");
    const acimaLim = grupos.map((g) => longos.get(g[0].id)).filter(Boolean);
    const maior = acimaLim.reduce((m, x) => (!m || x.ms > m.ms ? x : m), null);
    const det0 = [`esquerdo ${duracao(tE)}`, `direito ${duracao(tD)}`];
    if (nAmbos) det0.push(`${nAmbos} nos dois peitos`);
    if (nCompl) det0.push(`${nCompl} com complemento`);
    if (nMam) det0.push(`${nMam} só mamadeira`);
    if (comPeito.length) det0.push(`média ${duracao(tempo / comPeito.length)} no peito`);
    if (dias > 1) det0.push(`${num(grupos.length / dias, 1)} por dia`);
    const resumo = `<div class="numeros">
        <div><b>${grupos.length}</b><span>mamadas</span></div>
        <div><b>${duracao(tempo)}</b><span>no peito</span></div>
        <div><b>${ml ? ml + " ml" : "—"}</b><span>mamadeira</span></div>
      </div>
      <p class="detalhe">${det0.join(" · ")}</p>
      ${!longos.size && !acimaLim.length ? "" : acimaLim.length
        ? `<div class="longos">${svg("alerta", 18)}<span><b>${acimaLim.length} ${acimaLim.length === 1 ? "vez" : "vezes"} mais de ${limH} h sem mamar</b>
            <small>maior: ${duracao(maior.ms)}, das ${hora(maior.de)} às ${hora(maior.ate)}${dias > 1 ? ` · ${num(acimaLim.length / dias, 1)} por dia` : ""}</small></span></div>`
        : `<p class="detalhe">Nenhum intervalo acima de ${limH} h neste período.</p>`}`;
    const itens = grupos.map((g) => {
      if (g.length > 1) return this._linhaGrupo(g);
      const e = g[0];
      if (e.method === "bottle") {
        return this._linhaRegistro(e, `${e.ml || "?"} ml`, `${dataCurta(e.ts)} · ${hora(e.ts)} · só mamadeira${notaAuto(e)}`, "Mam", "mamada");
      }
      const princ = `${duracao(durMam(e))}${e.ml ? ` <span class="tag-ml">+${e.ml} ml</span>` : ""}`;
      const det = `${dataCurta(e.ts)} · ${hora(e.ts)} → ${hora(fimMam(e))}${e.parts ? ` · ${e.parts.length} parciais` : ""}${notaAuto(e)}`;
      return this._linhaRegistro(e, princ, det, LADO_CURTO[e.side] || "—", "mamada", true);
    }).map((html, i) => {
      const x = longos.get(grupos[i][0].id);
      return x ? html + `<li class="sep-longo"><span>${duracao(x.ms)} sem mamar</span></li>` : html;
    });
    const itensDia = dias > 1 ? this._porDia("mam", grupos.map((g, i) => ({ ts: g[0].ts, html: itens[i], item: g })), (gs) => {
      const pe = gs.flat().filter((e) => e.method !== "bottle").reduce((t, e) => t + durMam(e), 0), mlD = gs.flat().reduce((t, e) => t + (e.ml || 0), 0);
      return [`${gs.length} mamada${gs.length === 1 ? "" : "s"}`, `${duracao(pe)} no peito${mlD ? ` · ${mlD} ml` : ""}`];
    }) : itens;
    const prox = st.pump_next;
    return `${this._cabecalho("Mamadas")}
      <section>${acima}${this._botaoPassado("feed")}</section>
      <section><h2>Bombear</h2><div class="grade2">
        <button class="medio" data-act="bombear" data-v="left">${svg("bomba", 18)}Esquerdo</button>
        <button class="medio" data-act="bombear" data-v="right">${svg("bomba", 18)}Direito</button></div>
        ${prox ? `<p class="detalhe">Próximo lembrete às ${hora(prox)}${prox < Date.now() ? " (já passou)" : ""}</p>` : ""}</section>
      <section><h2>Histórico</h2>${this._chipsPeriodo("mamadas")}<div class="caixa">${resumo}</div>${this._lista(itensDia)}</section>`;
  }

  _fraldas() {
    const s = this._s, f = s.filtroF;
    const { lista: noPeriodo, dias } = this._filtrar("diaper", "fraldas");
    // Fralda escolhida filtra tudo (números e lista); tipo, vazou e comentário filtram a lista.
    const lista = f.modelo ? noPeriodo.filter((e) => e.diaper_id === f.modelo) : noPeriodo;
    const temXixi = (e) => e.diaper_type === "pee" || e.diaper_type === "both";
    const temCoco = (e) => e.diaper_type === "poop" || e.diaper_type === "both";
    const n = { xixi: lista.filter(temXixi).length, coco: lista.filter(temCoco).length,
      vazou: lista.filter((e) => e.leaked).length, coment: lista.filter((e) => e.note).length };
    const filtrada = lista.filter((e) => (!f.tipo || (f.tipo === "pee" ? temXixi(e) : temCoco(e)))
      && (!f.vazou || e.leaked) && (!f.coment || e.note) && (!f.semmodelo || (!e.diaper_id && !e.brand && !e.no_diaper)) && (!f.semfralda || e.no_diaper));
    const algum = f.tipo || f.vazou || f.coment || f.semmodelo || f.semfralda;
    const num1 = (v, qtd, rot, on, extra = "") => `<button class="num-btn ${on ? "on" : ""}" data-act="filtro-f" data-v="${v}" aria-pressed="${on}">
        <b>${extra}${qtd}</b><span>${rot}</span></button>`;
    const resumo = `<div class="numeros num-filtro" role="group" aria-label="Filtrar a lista">
        ${num1("todos", lista.length, "trocas", !algum)}
        ${num1("pee", n.xixi, "xixi", f.tipo === "pee")}
        ${num1("poop", n.coco, "cocô", f.tipo === "poop")}
        ${num1("vazou", n.vazou, "vazou", f.vazou)}
        ${num1("coment", n.coment, "comentário", f.coment, svg("bandeira", 16))}
      </div><p class="detalhe">Toque num número para filtrar a lista${dias > 1 ? ` · ${num(lista.length / dias, 1)} trocas por dia` : ""}</p>${this._usadas(lista)}`;

    // Fraldas que aparecem no período (para filtrar por modelo).
    const modelos = [];
    noPeriodo.forEach((e) => { if (e.diaper_id && !modelos.some((m) => m.id === e.diaper_id)) modelos.push({ id: e.diaper_id, brand: e.brand, size: e.size }); });
    if (f.modelo && !modelos.some((m) => m.id === f.modelo)) {
      const m = this._modelos().find((x) => x.id === f.modelo);
      if (m) modelos.push(m);
    }
    const chipsModelo = modelos.length > 1 || f.modelo ? `<div class="chips" role="group" aria-label="Filtrar por fralda">
        <button class="chip ${!f.modelo ? "on" : ""}" data-act="filtro-modelo" data-v="${f.modelo || ""}" aria-pressed="${!f.modelo}">Todas</button>
        ${modelos.map((m) => `<button class="chip ${f.modelo === m.id ? "on" : ""}" data-act="filtro-modelo" data-v="${m.id}" aria-pressed="${f.modelo === m.id}">${esc(nomeFralda(m))}</button>`).join("")}</div>` : "";

    const partes = [];
    if (f.tipo) partes.push(f.tipo === "pee" ? "xixi" : "cocô");
    if (f.vazou) partes.push("vazou");
    if (f.coment) partes.push("com comentário");
    if (f.semmodelo) partes.push("sem fralda marcada");
    if (f.semfralda) partes.push("sem fralda");
    if (f.modelo) partes.push(esc(nomeFralda(modelos.find((m) => m.id === f.modelo) || this._modelos().find((m) => m.id === f.modelo))) || "fralda");
    const barra = partes.length ? `<div class="filtrando" role="status"><span>Filtrando: <b>${partes.join(" · ")}</b> · ${filtrada.length} de ${noPeriodo.length}</span>
        <button class="link" data-act="filtro-limpar">Limpar</button></div>` : "";

    const linhaF = (e) => this._linhaRegistro(e,
      `${FRALDA[e.diaper_type]}${e.leaked ? ` <span class="tag-vazou">vazou</span>` : ""}`,
      `${dataCurta(e.ts)} · ${hora(e.ts)}${e.brand ? ` · ${esc(nomeFralda(e))}` : e.no_diaper ? ` · <span class="tag-sem">sem fralda</span>` : ""}`, FRALDA[e.diaper_type][0], "fralda", false,
      e.note ? `<button class="icone bandeira-btn" data-act="ver-nota" data-v="${e.id}" aria-label="Ver comentário">${svg("bandeira", 20)}</button>` : "");
    const hojeD = (() => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
    const diaDe = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
    const SEM = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
    let itens;
    if (algum) itens = filtrada.map(linhaF);  // filtrando: cada troca na lista (são poucas)
    else {  // hoje, troca por troca; os dias anteriores numa linha que abre (antes era uma lista enorme)
      const abertos = new Set(s.diasAbertos || []), dias = new Map();
      filtrada.forEach((e) => { const k = diaDe(e.ts); if (!dias.has(k)) dias.set(k, []); dias.get(k).push(e); });
      itens = [];
      for (const [k, l] of dias) {
        if (k === hojeD) { itens.push(...l.map(linhaF)); continue; }
        const fr = l.filter((e) => !e.no_diaper).length, xi = l.filter(temXixi).length, co = l.filter(temCoco).length, d = new Date(inicioDiaIso(k)), ab = abertos.has(k);
        itens.push(`<li class="dia-res${ab ? " aberto" : ""}"><button data-act="dia-abrir" data-v="${k}" aria-expanded="${ab}"><span class="dia-d"><b>${dataCurta(d.getTime())}</b><small>${SEM[d.getDay()]}</small></span>
          <span class="dia-n"><b>${fr} fralda${fr === 1 ? "" : "s"}</b><small>${xi} xixi · ${co} cocô</small>${l.length - fr ? `<span class="tag-sem">${l.length - fr} sem fralda</span>` : ""}</span><span class="dia-s" aria-hidden="true">${ab ? "▾" : "›"}</span></button></li>`);
        if (ab) itens.push(...l.map(linhaF));
      }
    }

    const ativos = this._modelos().filter((m) => m.active);
    const atual = this._fraldaAtual();
    const escolha = ativos.length
      ? `<div class="fralda-linha"><span>Fralda</span><div class="chips" role="group" aria-label="Qual fralda estava">${ativos.map((m) =>
          `<button class="chip ${m.id === atual ? "on" : ""}" data-act="modelo" data-v="${m.id}" aria-pressed="${m.id === atual}">${esc(nomeFralda(m))}</button>`).join("")}<button class="chip chip-sem ${atual === "none" ? "on" : ""}" data-act="modelo" data-v="none" aria-pressed="${atual === "none"}" aria-label="Sem fralda: não gastou fralda">Sem fralda</button></div></div>${this._linhaEstoque(atual)}`
      : `<p class="detalhe">Cadastre as fraldas em <button class="link" data-act="aba" data-v="ajustes">Ajustes › Fraldas</button> para comparar marcas e tamanhos.</p>`;
    return `${this._cabecalho("Fraldas")}
      <section><h2>Trocou a fralda</h2>${this._botoesFralda(true)}${escolha}${this._faixaFralda()}${this._botaoPassado("diaper")}</section>${this._comprasPendentes()}
      <section id="hist-fraldas"><h2>Histórico</h2>${this._chipsPeriodo("fraldas")}${chipsModelo}<div class="caixa">${resumo}</div>${barra}
        ${this._lista(itens, algum || f.modelo ? "Nenhuma troca com esse filtro neste período." : "Nada registrado neste período.")}</section>
      ${this._compararFraldas()}`;
  }

  // Confirmação da troca que acabou de ser registrada, com os ajustes dela.
  _faixaFralda() {
    const s = this._s, e = this._ultFralda();
    if (!e) return "";
    const comNota = !!e.note;
    return `<div class="faixa-ok" role="status">
        <div class="faixa-topo"><span class="ok-bola">✓</span>
          <span class="faixa-txt"><b>${FRALDA[e.diaper_type]} às ${hora(e.ts)}</b>${e.brand ? `<small>${esc(nomeFralda(e))}</small>` : e.no_diaper ? "<small>Sem fralda · não gastou do estoque</small>" : ""}</span>
          <button class="link desfazer" data-act="ult-desfazer">${svg("desfazer", 16)}Desfazer</button>
          <button class="redondo" data-act="ult-fechar" aria-label="Fechar">✕</button></div>
        <div class="linha-opcoes duas">
          <button class="vazou-btn ${e.leaked ? "on" : ""}" data-act="ult-vazou" aria-pressed="${!!e.leaked}"><span class="caixinha">${e.leaked ? "✓" : ""}</span>Vazou</button>
          <button class="vazou-btn coment ${comNota || s.comentUlt ? "on" : ""}" data-act="ult-coment" aria-expanded="${s.comentUlt}">${svg("bandeira", 16)}${comNota ? "Comentário ✓" : "Comentário"}</button>
        </div>
        ${s.comentUlt ? `<label class="campo"><span>Comentário desta troca</span>
          <textarea id="f-coment" maxlength="300" rows="3" placeholder="Ex.: cocô esverdeado, assadura, sangue…">${esc(s.comentario || "")}</textarea></label>
          <div class="folha-acoes"><button class="btn-sec" data-act="ult-coment">Cancelar</button><button class="btn" data-act="ult-salvar">Salvar comentário</button></div>` : ""}
      </div>`;
  }

  // ---------------------------------------------------------------- estoque de fraldas
  _estoque() { return this._s.snap?.state?.diaper_stock || { modelos: [] }; }

  // Embaixo da escolha da fralda: quanto tem da marcada, só para ler. O toque leva a Ajustes › Fraldas, nesse modelo
  // (pacote novo e conferência ficam lá, junto com o cadastro).
  _linhaEstoque(atual) {
    if (atual === "none") return `<p class="estoque-linha">Sem fralda: registra o xixi ou o cocô sem gastar do estoque. Vale só para este registro.</p>`;
    const x = this._estoque().modelos.find((m) => m.id === atual);
    if (!x) return "";
    const n = Math.max(x.estoque, 0);
    const dura = x.dias != null && n > 0 ? ` · ${duraEstoque(x.dias)}` : "";
    const txt = n > 0 ? `Estoque: <b>${n}</b> fralda${n === 1 ? "" : "s"}${dura}` : "Estoque: <b>acabou</b>";
    return `<button class="estoque-linha ${x.baixo ? "baixo" : ""}" data-act="estoque-ver" data-v="${esc(atual)}">${x.baixo ? svg("alerta", 16) : ""}
      <span>${txt}${x.baixo ? " · hora de comprar" : ""}</span></button>`;
  }

  _usadas(lista) {
    const gastas = lista.filter((e) => !e.no_diaper);
    const sem = lista.length - gastas.length;
    if (!lista.length) return "";
    const contar = (f) => {
      const m = new Map();
      gastas.forEach((e) => { const k = f(e); if (k) m.set(k, (m.get(k) || 0) + 1); });
      return [...m].sort((a, b) => b[1] - a[1]);
    };
    const porFralda = contar((e) => (e.brand ? nomeFralda(e) : null));
    const porMarca = contar((e) => e.brand), porTam = contar((e) => e.size);
    const txt = (l) => l.map(([k, n]) => `${esc(k)} <b>${n}</b>`).join(" · ");
    const semMarca = gastas.filter((e) => !e.brand && !e.diaper_id).length;  // usadas, mas sem dizer qual fralda: entram no total e em nenhuma fralda
    const marcar = semMarca ? `<button class="link" data-act="filtro-f" data-v="semmodelo">${semMarca} sem fralda marcada ›</button>` : "";
    return `<div class="usadas"><p><b>${gastas.length}</b> fralda${gastas.length === 1 ? "" : "s"} usada${gastas.length === 1 ? "" : "s"}${sem ? ` · <button class="link" data-act="filtro-f" data-v="semfralda">${sem} sem fralda ›</button>` : ""}</p>
      ${porFralda.length || marcar ? `<p>${txt(porFralda)}${porFralda.length && marcar ? " · " : ""}${marcar}</p>` : ""}
      ${porMarca.length > 1 && porFralda.length > porMarca.length ? `<p>Por marca: ${txt(porMarca)}</p>` : ""}
      ${porTam.length > 1 && porFralda.length > porTam.length ? `<p>Por tamanho: ${txt(porTam)}</p>` : ""}</div>`;
  }

  // ------------------------------------------------------- compras de fralda (CoFinance)
  // Compra nova que o CoFinance registrou: a pessoa confere a quantidade e põe no estoque (ou ignora).
  _comprasPendentes() {
    const s = this._s, ps = (s.snap?.purchases || []).filter((c) => c.estado === "pendente" || c.estado === "teste");
    if (!ps.length) return "";
    const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const dd = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;
    return `<section><h2>Compra de fralda</h2>${ps.map((c) => {
      const n = (s.compraQtd || {})[c.id] ?? c.pacotes, un = c.unidades, m = this._modelos().find((x) => x.id === c.diaper_id);
      return `<div class="compra-cf"><div class="cf-etqs"><span class="etq-cf">CoFinance</span>${c.estado === "teste" ? '<span class="etq-teste">teste</span>' : ""}</div>
        <b class="cf-tit">${esc(nomeFralda(m || {}))}</b>
        <span class="cf-sub">${esc(c.loja || "")} · ${dd(c.data)}${c.valor != null ? ` · ${brl(c.valor)}` : ""}</span>
        <div class="cf-qtd"><button class="cf-mm" data-act="compra-qtd" data-v="${c.id}" data-d="-1" aria-label="Menos um pacote">−</button><b>${n}</b>
          <span>${n === 1 ? "pacote" : "pacotes"}${un ? ` × ${un} = <b>${n * un}</b> fraldas` : ""}</span><button class="cf-mm" data-act="compra-qtd" data-v="${c.id}" data-d="1" aria-label="Mais um pacote">+</button></div>
        <div class="folha-acoes"><button class="btn-sec" data-act="compra-ignorar" data-v="${c.id}">Ignorar</button><button class="btn" data-act="compra-aceitar" data-v="${c.id}">Pôr no estoque</button></div>
        ${c.estado === "teste" ? `<p class="detalhe">É um teste: aceitar ou ignorar só mostra como fica. Nada entra no estoque.</p>` : ""}</div>`;
    }).join("")}</section>`;
  }

  // Ajustes › Fraldas e estoque: as compras (do CoFinance e lançadas à mão), por fralda, com o total e o preço por fralda.
  _historicoCompras() {
    const sn = this._s.snap || {}, res = sn.purchases_summary || [], cf = !!sn.cofinance;
    const trouxe = (sn.purchases || []).some((c) => c.estado === "historico");
    const brl = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const dd = (iso) => `${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}`;
    const iso = (l) => l.data || (() => { const d = new Date(l.ts); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
    const trazer = cf && !trouxe ? `<div class="cf-trazer"><b>Trazer do CoFinance</b><span class="detalhe">As compras de fralda de antes entram só no histórico: o estoque não muda.</span>
        <button class="btn largo" data-act="compras-trazer">Trazer</button></div>` : "";
    const blocos = res.map((r) => {
      const linhas = [...r.linhas].sort((a, b) => (iso(a) < iso(b) ? 1 : -1)).map((l) => {
        const talvez = l.talvez?.length ? `<div class="cf-talvez">Já tem ${l.talvez.length} ${l.talvez.length === 1 ? "pacote lançado" : "pacotes lançados"} à mão perto desta data. É esta compra?
            <div class="folha-acoes"><button class="btn-sec" data-act="compra-mesma" data-v="${l.id}" data-m="0">Não, são outros</button><button class="btn" data-act="compra-mesma" data-v="${l.id}" data-m="1">Sim, é a mesma</button></div></div>` : "";
        return `<li class="cf-li"><span class="cf-d">${dd(iso(l))}</span><span class="cf-m"><b>${l.pacotes} ${l.pacotes === 1 ? "pacote" : "pacotes"}${l.unidades ? ` · ${l.pacotes * l.unidades} fraldas` : ""}</b>
          <small>${l.origem === "cofinance" ? `${esc(l.loja || "")} <span class="etq-cf">CoFinance</span>` : '<span class="etq-man">manual</span>'}</small></span>
          <span class="cf-v">${l.valor != null ? brl(l.valor) : "—"}</span>${talvez}${l.origem === "manual" ? `<div class="cf-man">${l.apagavel
            ? `<button class="link" data-act="manual-tirar" data-v="${l.ids.join(",")}">Tirar do histórico</button><small>não muda o estoque (houve contagem depois)</small>`
            : (l.compras || []).map((c) => `<button class="link" data-act="manual-ligar" data-v="${l.ids.join(",")}" data-c="${c.id}">É a compra de ${dd(c.data)}</button>`).join("")}</div>` : ""}${l.origem === "cofinance" && l.repetida
            ? `<div class="cf-man">${l.apagavel ? `<button class="link" data-act="compra-tirar" data-v="${l.id}">Tirar do histórico</button><small>repetida? não muda o estoque</small>`
              : "<small>Parece repetida. Para tirar, confira o estoque antes.</small>"}</div>` : ""}</li>`;
      }).join("");
      return `<div class="cf-bloco"><h4>${esc(r.brand)} ${esc(r.size)}</h4><ul class="cf-lista">${linhas}</ul>
        <p class="cf-tot"><b>${r.pacotes} ${r.pacotes === 1 ? "pacote" : "pacotes"} · ${r.fraldas} fraldas</b>${r.gasto ? ` · ${brl(r.gasto)}` : ""}${r.por_fralda ? ` · ${brl(r.por_fralda)} por fralda` : ""}</p></div>`;
    }).join("");
    const teste = cf ? `<button class="link cf-testar" data-act="compra-testar">Testar aviso de compra</button>` : "";
    if (!blocos && !trazer && !teste) return "";
    return `<div class="cf-hist"><h4 class="cf-h">Compras de fralda</h4>${trazer}${blocos}${teste}</div>`;
  }

  // Ajustes › Fraldas: cada fralda em uso é um cartão com o estoque (+ Pacote, Conferir), o lápis e Arquivar.
  _estoqueModelo(m) {
    const s = this._s, ed = s.estoqueEd;
    const x = this._estoque().modelos.find((y) => y.id === m.id), aberto = ed && ed.id === m.id;
      const numero = x ? `<b class="est-num ${x.baixo ? "baixo" : ""}">${Math.max(x.estoque, 0)}</b>` : `<b class="est-num vazio">—</b>`;
      const sub = !x ? "Ainda sem estoque: toque em + Pacote."
        : [x.estoque < 0 ? `usou ${-x.estoque} a mais do que entrou: confira` : null,
          x.dias != null && x.estoque > 0 ? duraEstoque(x.dias) : x.em_uso ? null : "não está em uso agora",
          x.baixo ? "hora de comprar" : null].filter(Boolean).join(" · ");
      let baixo = "";
      if (aberto) {
        const pac = ed.tipo === "pacote", abriu = ed.tipo === "aberto";
        const val = s.estoqueQtd ?? (pac || abriu ? (x?.ultimo_pacote ?? "") : (x ? Math.max(x.estoque, 0) : ""));
        const hojeIso = (() => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; })();
        baixo = `<div class="est-form">
          ${abriu ? `<label class="campo"><span>Começou a usar o pacote em</span>
            <input id="est-data" type="date" value="${hojeIso}" max="${hojeIso}" /></label>` : ""}
          <label class="campo"><span>${pac ? "Quantas fraldas vieram no pacote" : abriu ? "Quantas fraldas tem o pacote" : "Quantas fraldas tem agora (contadas)"}</span>
            <input id="est-qtd" type="text" inputmode="numeric" autocomplete="off" value="${esc(String(val))}" /></label>
          ${pac ? `<p class="detalhe sem-topo">Fica como pacote fechado até você tocar em Abri um pacote.</p>`
            : abriu ? (x?.fechados ? `<p class="detalhe sem-topo">Sai um dos pacotes fechados que estão em casa.</p>`
              : `<fieldset class="est-soma"><legend>Este pacote já estava contado no estoque?</legend>
                  <label><input type="radio" name="est-soma" value="nao" ${(s.estoqueSoma ?? (x && x.estoque > 0 ? "nao" : "sim")) === "nao" ? "checked" : ""}> Sim, já estava (só marca o dia)</label>
                  <label><input type="radio" name="est-soma" value="sim" ${(s.estoqueSoma ?? (x && x.estoque > 0 ? "nao" : "sim")) === "sim" ? "checked" : ""}> Não, chegou agora (soma ao estoque)</label></fieldset>`)
            : `<p class="detalhe sem-topo">O app acerta a diferença (fralda perdida, troca não registrada).</p>`}
          <div class="folha-acoes"><button class="btn-sec" data-act="estoque-fechar">Cancelar</button>
            <button class="btn" data-act="estoque-salvar" data-v="${m.id}">${pac ? "Somar ao estoque" : abriu ? "Marcar como aberto" : "Acertar estoque"}</button></div></div>`;
      } else {
        baixo = `<button class="btn-sec est-abrir" data-act="estoque-abrir" data-v="${m.id}:aberto">${svg("mais", 16)}Abri um pacote</button>
          <div class="est-acoes"><button class="btn-sec mini" data-act="estoque-abrir" data-v="${m.id}:pacote">${svg("mais", 16)}Pacote</button>
          ${x ? `<button class="btn-sec mini" data-act="estoque-abrir" data-v="${m.id}:contagem">Conferir</button>` : ""}
          <button class="icone" data-act="editar-modelo" data-v="${m.id}" aria-label="Corrigir, arquivar ou excluir ${esc(nomeFralda(m))}">${svg("lapis", 18)}</button></div>`;
      }
      return `<li class="est ${aberto ? "aberto" : ""}" id="est-${esc(m.id)}"><div class="est-topo"><span class="est-txt"><b>${esc(nomeFralda(m))}</b>${sub ? `<small>${sub}</small>` : ""}</span>${numero}</div>${this._pacotesAbertos(x)}${baixo}</li>`;
  }

  // Pacotes fechados em casa, o pacote em uso (aberto em…, deve acabar…) e quanto durou cada um.
  _pacotesAbertos(x) {
    if (!x) return "";
    const dias = (n) => `${Number.isInteger(n) ? n : num(n, 1)} dia${n >= 2 ? "s" : ""}`;
    const linhas = [];
    if (x.fechados) linhas.push(`<p><b>Em casa:</b> ${x.fechados} pacote${x.fechados === 1 ? "" : "s"} fechado${x.fechados === 1 ? "" : "s"} (${x.fechadas}) + ${Math.max(x.estoque - x.fechadas, 0)} no aberto</p>`);
    const a = x.pacote_atual;
    if (a) {
      const ha = Math.floor((Date.now() - a.ts) / 86_400_000);
      linhas.push(`<p><b>Pacote atual:</b> aberto em ${dataCurta(a.ts)} (${ha <= 0 ? "hoje" : ha === 1 ? "ontem" : `há ${ha} dias`})${a.previsto_fim ? ` · deve acabar por volta de <b>${dataCurta(a.previsto_fim)}</b>` : ""}</p>`);
    }
    if (x.media_dias) linhas.push(`<p>Um pacote dura ~${dias(x.media_dias)}${x.por_dia_pacote ? ` (~${num(x.por_dia_pacote, 1)} fraldas por dia)` : ""}</p>`);
    const hist = (x.pacotes_abertos || []).map((h) => {
      const sem = h.fim ? h.qtd - h.trocas : 0;
      return `<li><span>${dataCurta(h.ts)} → ${h.fim ? dataCurta(h.fim) : "em uso"}${h.dias != null ? ` · ${dias(h.dias)}` : ""} · ${h.qtd} fraldas · ${h.trocas} troca${h.trocas === 1 ? "" : "s"} registrada${h.trocas === 1 ? "" : "s"}${sem > 0 ? ` (${sem} sem registro)` : ""}</span>
        <button class="icone mini-x" data-act="estoque-apagar" data-v="${esc(h.id)}" aria-label="Apagar o pacote aberto em ${dataCurta(h.ts)}">✕</button></li>`;
    }).join("");
    if (!linhas.length && !hist) return "";
    return `<div class="est-pac">${linhas.join("")}${hist ? `<details class="est-hist"><summary>Pacotes abertos (${x.pacotes_abertos.length})</summary><ul>${hist}</ul></details>` : ""}</div>`;
  }

  // Totais do estoque, embaixo das fraldas em Ajustes.
  _rodapeEstoque() {
    const est = this._estoque();
    if (!est.modelos.length) return "";
    const soma = (k) => est.modelos.reduce((t, x) => t + (x[k] || 0), 0);
    const aj = soma("ajuste"), pac = soma("pacotes");
    return `<p class="rodape esq">Desde o 1º pacote: ${soma("entrou")} fraldas em ${pac} pacote${pac === 1 ? "" : "s"} · ${soma("usadas")} usadas nas trocas${aj > 0 ? ` · faltaram ${aj} na conferência` : aj < 0 ? ` · sobraram ${-aj} na conferência` : ""}${est.por_dia ? ` · média de ${num(est.por_dia, 1)} por dia` : ""}. Troca com “—” (sem fralda) não gasta do estoque.</p>`;
  }

  _salvarEstoque(id) {
    const s = this._s, tipo = s.estoqueEd?.tipo;
    const txt = (this.shadowRoot.getElementById("est-qtd")?.value || "").trim();
    const q = Number(txt);
    if (!txt || !Number.isInteger(q) || q < (tipo === "contagem" ? 0 : 1)) {
      this._aviso(tipo === "contagem" ? "Quantas fraldas tem? Só o número." : "Quantas fraldas vieram? Só o número.", null, true);
      return;
    }
    const dados = { diaper_id: id, tipo, qtd: q };
    const somaEl = this.shadowRoot.querySelector('input[name="est-soma"]:checked');
    if (tipo === "aberto" && somaEl) dados.soma = somaEl.value === "sim";
    if (tipo === "aberto") {  // o dia em que começou a usar: hoje = agora; outro dia = meio-dia dele
      const v = this.shadowRoot.getElementById("est-data")?.value || "";
      const [y, mo, d] = v.split("-").map(Number), hoje = new Date();
      if (y && !(y === hoje.getFullYear() && mo === hoje.getMonth() + 1 && d === hoje.getDate())) dados.quando = new Date(y, mo - 1, d, 12).getTime();
    }
    this._acao("estoque", "stock_add", dados, (r) => {
      s.estoqueEd = null; s.estoqueQtd = null;
      const nome = nomeFralda(this._modelos().find((m) => m.id === id));
      this._aviso(tipo === "pacote" ? `✓ +${q} ${nome} no estoque (fechado)` : tipo === "aberto" ? `✓ Pacote de ${nome} aberto em ${dataCurta(r.ts)}` : `✓ Estoque de ${nome} acertado: ${q}`, { action: "stock_delete", data: { id: r.id } });
    });
  }

  _compararFraldas() {
    const st = this._s.snap?.state?.diaper_stats;
    if (!st || !st.modelos.length) return "";
    const fm = this._s.filtroF.modelo;
    const linhas = st.modelos.map((r) => `<button class="linha comp linha-btn ${r.id && fm === r.id ? "on" : ""}" ${r.id ? `data-act="filtro-modelo" data-v="${r.id}"` : "disabled"}>
        <span><b>${esc(nomeFralda(r))}</b>${r.ativo ? "" : " <small>(arquivada)</small>"}</span>
        <span class="comp-num">${r.trocas} troca${r.trocas === 1 ? "" : "s"} · durou ${r.media_ms ? "~" + duracao(r.media_ms) : "—"} · vazou ${r.vazou}${r.trocas ? ` (${r.pct_vazou}%)` : ""}</span>
      </button>`).join("");
    const dica = st.dica ? `<p class="msg atencao">${svg("alerta", 16)}<span>${esc(st.dica.texto)}</span></p>` : "";
    return `<section class="comparar"><h2>Comparar fraldas</h2>${dica}<div class="lista-resumo">${linhas}</div>
      <p class="rodape esq">Toque numa fralda para ver só as trocas dela. “Durou” é o tempo entre a troca anterior e esta; intervalos de mais de 8 h ficam de fora.</p></section>`;
  }

  _sono() {
    // Sono que passa da meia-noite conta em cada dia só a parte daquele dia.
    const [ini, fim, dias] = faixa(this._s.periodo.sono, Date.now(), this._primeiro());
    const dentro = (a, b) => Math.max(0, Math.min(b, fim) - Math.max(a, ini));
    const lista = this._s.eventos.filter((e) => e.type === "sleep" && e.end > ini && e.ts < fim);
    const ativo = this._s.snap.state.active_sleep;
    const agoraAtivo = ativo ? dentro(Number(ativo.start), Date.now()) : 0;
    const total = lista.reduce((t, e) => t + dentro(e.ts, e.end), 0) + agoraAtivo;
    const maior = lista.reduce((m, e) => Math.max(m, e.end - e.ts), 0);
    const ondeParte = dias > 1 ? "no período" : "neste dia";
    const parte = (e) => { const p = dentro(e.ts, e.end); return p < e.end - e.ts ? ` <span class="nota">${duracao(p)} ${ondeParte}</span>` : ""; };
    // Noite ou soneca: a regra é a do servidor (sono.py), que manda os ids da noite; sem ela, pela hora de começar.
    const idsNoite = this._plano()?.noite_ids ? new Set(this._plano().noite_ids) : null;
    const ehNoite = (e) => { if (idsNoite && e.id) return idsNoite.has(e.id); const h = new Date(e.ts).getHours(); return h >= 20 || h < 6; };
    const ativoNoite = ativo ? (() => { const h = new Date(Number(ativo.start)).getHours(); return h >= 18 || h < 6; })() : false;
    const noiteMs = lista.filter(ehNoite).reduce((t, e) => t + dentro(e.ts, e.end), 0) + (ativoNoite ? agoraAtivo : 0);
    const sonecas = lista.filter((e) => !ehNoite(e)), nSon = sonecas.length + (agoraAtivo && !ativoNoite ? 1 : 0);
    const porDia = dias > 1;
    const resumo = `<div class="numeros">
        <div><b>${duracao(porDia ? total / dias : total)}</b><span>${porDia ? "de sono por dia" : "de sono no dia"}</span></div>
        <div><b>${duracao(porDia ? noiteMs / dias : noiteMs)}</b><span>${porDia ? "à noite, por dia" : "à noite"}</span></div>
        <div><b>${porDia ? num(nSon / dias, 1) : nSon}</b><span>${porDia ? "sonecas por dia" : nSon === 1 ? "soneca" : "sonecas"}</span></div>
      </div>
      <p class="detalhe">${porDia ? "Médias por dia, de meia-noite a meia-noite." : "De meia-noite a meia-noite: o sono que atravessa a meia-noite conta em cada dia só a parte dele."} Noite e soneca seguem a mesma regra da janela de sono.</p>`;
    const linhaS = (e) => this._linhaRegistro(e, duracao(e.end - e.ts), `${dataCurta(e.ts)} · ${hora(e.ts)} → ${hora(e.end)} · ${ehNoite(e) ? "noite" : "soneca"}${notaAuto(e)}${parte(e)}`, svg("sono", 16), "sono");
    const itens = dias > 1
      ? this._porDia("sono", lista.map((e) => ({ ts: e.end, html: linhaS(e), item: e })), (l) => {
          const tot = l.reduce((t, e) => t + (e.end - e.ts), 0);
          const nt = l.filter(ehNoite).reduce((s, e) => s + (e.end - e.ts), 0), ns = l.filter((e) => !ehNoite(e)).length;
          return [`${duracao(tot)} de sono`, `${nt ? `noite ${duracao(nt)} · ` : ""}${ns} soneca${ns === 1 ? "" : "s"}`];
        })
      : lista.map(linhaS);
    return `${this._cabecalho("Sono")}
      <section>${this._botaoSono()}${this._botaoPassado("sleep")}${this._cartaoJanela(false)}</section>
      ${this._comoEstaOSono()}
      <section><h2>Histórico</h2>${this._chipsPeriodo("sono")}<div class="caixa">${resumo}</div>${this._lista(itens)}</section>`;
  }

  // ------------------------------------------------------------ janela de sono
  _plano() { return this._s.snap?.state?.sleep_plan || null; }

  _statusJanela(p, agora = Date.now()) {
    if (!p) return null;
    return agora < p.preparar ? "cedo" : agora < p.inicio ? "preparar" : agora <= p.fim ? "janela" : "passou";
  }

  _cartaoJanela(compacto) {
    const pl = this._plano();
    if (!pl) return "";
    const nome = esc(this._s.snap.settings.baby_name);
    const cal = pl.calibracao || {};
    const aprendendo = cal.estado !== "ajustado"
      ? `<p class="jn-nota">Aprendendo o ritmo de ${nome}: ${cal.dias} de ${cal.meta} dias.${cal.estado === "calibrando" ? " Por enquanto vale a média da idade." : ""}</p>` : "";
    if (pl.estado === "dormindo_soneca" || pl.estado === "dormindo_noite") {
      const d = pl.dormindo;
      if (d.suspeito) {
        return `<div class="jn jn-alerta" role="alert">
          <b>Ainda dormindo?</b>
          <span>O sono está aberto desde ${hora(d.desde)}. Se ${nome} já acordou, encerre e corrija o horário.</span>
          <div class="jn-acoes"><button class="btn" data-act="acordou-corrigir">Acordou: corrigir horário</button></div></div>`;
      }
      const cap = d.acordar_cap_min || 0;
      const motivo = { limite: `para a soneca não passar de ${cap % 60 ? duracao(cap * MIN) : (cap / 60) + " h"}`,
        noite: d.acordar_hora_dormir ? `para dormir à noite por volta das ${hora(d.acordar_hora_dormir)}` : "",
        manha: "hora de acordar de manhã" }[d.acordar_motivo] || "";
      const acordar = d.acordar_ate ? `<span class="jn-sub"><b>Acordar até ${hora(d.acordar_ate)}</b>${motivo ? ` · ${motivo}` : ""}</span>` : "";
      if (compacto) {
        return d.acordar_ate ? `<div class="jn"><span class="jn-rot">${d.tipo === "noite" ? "Noite" : "Soneca"}</span>
          <b class="jn-hora">Acordar até ${hora(d.acordar_ate)}</b>${motivo ? `<span class="jn-sub">${motivo}</span>` : ""}</div>` : "";
      }
      return `<div class="jn"><span class="jn-rot">${d.tipo === "noite" ? "Noite" : "Soneca"}</span>
        <b class="jn-hora">Dormindo há <span data-desde="${d.desde}" data-fmt="hm">—</span></b>
        ${acordar}
        ${d.tipo === "soneca" ? `<span class="jn-sub">As sonecas de ${nome} costumam durar ~${duracao(pl.soneca_tipica_min * MIN)}.</span>` : ""}
        ${aprendendo}</div>`;
    }
    const p = pl.proxima;
    if (!p) {
      return compacto ? "" : `<div class="jn"><span class="jn-rot">Janela de sono</span>
        <span class="jn-sub">Marque “Dormiu” e “Acordou” nos sonos para aparecer a próxima janela.</span>${aprendendo}</div>`;
    }
    const st = this._statusJanela(p);
    const rotulo = { cedo: `Preparar às ${hora(p.preparar)}`, preparar: "Hora de preparar", janela: "Janela aberta", passou: "Passou da janela" }[st];
    const total = Math.max(1, p.fim - pl.acordou_em);
    const pc = (ms) => Math.max(0, Math.min(100, ((ms - pl.acordou_em) / total) * 100)).toFixed(1);
    return `<div class="jn st-${st}" data-janela="${st}">
      <div class="jn-topo"><span class="jn-rot">${p.tipo === "noite" ? "Hora de dormir à noite" : p.noturna ? "Voltar a dormir" : "Próxima soneca"}</span><span class="jn-status">${rotulo}</span></div>
      <b class="jn-hora">${hora(p.inicio)} – ${hora(p.fim)}</b>
      <div class="jn-barra" aria-hidden="true">
        <span class="jn-prep" style="left:${pc(p.preparar)}%"></span><span class="jn-abre" style="left:${pc(p.inicio)}%"></span>
        <span class="jn-enche" data-barra="${pl.acordou_em}" data-barra-fim="${p.fim}" style="width:${pc(Date.now())}%"></span>
      </div>
      <span class="jn-sub">Acordou há <span data-desde="${pl.acordou_em}" data-fmt="hm">—</span> · janela de ~${duracao(p.janela_min * MIN)}</span>
      ${!compacto && p.tipo !== "noite" && !p.noturna && pl.hora_dormir ? `<span class="jn-sub">Noite: por volta das ${hora(pl.hora_dormir)}</span>` : ""}
      ${aprendendo}</div>`;
  }

  _comoEstaOSono() {
    const pl = this._plano();
    if (!pl) return "";
    const av = pl.avaliacao, nome = esc(this._s.snap.settings.baby_name);
    const linhas = [];
    const fx = av.faixa_horas;
    linhas.push(`<div class="linha"><span>Últimas 24 horas</span><b>${duracao(av.total_24h_ms)}${fx ? ` <small>· referência ${fx[0]}–${fx[1]} h</small>` : ""}</b></div>`);
    if (av.media_7d_ms) linhas.push(`<div class="linha"><span>Média dos últimos 7 dias</span><b>${duracao(av.media_7d_ms)} por dia</b></div>`);
    const n = av.ultima_noite;
    if (n) {
      const comp = n.media_despertares != null ? ` <small>· costuma ser ${num(n.media_despertares, 0)}</small>` : "";
      linhas.push(`<div class="linha"><span>Noite passada</span><b>${duracao(n.total_ms)} · acordou ${n.despertares} ${n.despertares === 1 ? "vez" : "vezes"}${comp}</b></div>`);
      linhas.push(`<div class="linha"><span>Maior sono seguido à noite</span><b>${duracao(n.maior_trecho_ms)}${n.media_maior_trecho_ms ? ` <small>· costuma ser ${duracao(n.media_maior_trecho_ms)}</small>` : ""}</b></div>`);
    }
    linhas.push(`<div class="linha"><span>Sonecas desde as 6h</span><b>${av.hoje.sonecas} · ${duracao(av.hoje.sonecas_ms)}</b></div>`);
    const msgs = av.mensagens.map((m) => `<p class="msg ${m.nivel === "atencao" ? "atencao" : ""}">${svg(m.nivel === "atencao" ? "alerta" : "sono", 16)}<span>${esc(m.texto)}</span></p>`).join("");
    return `<section><h2>Como está o sono</h2>
      <div class="lista-resumo">${linhas.join("")}</div>${msgs}
      <p class="rodape esq">Aqui o dia do sono vai das 6h às 6h: a noite conta no dia em que começou. As referências vêm de estudos de sono infantil e dos registros de ${nome}; são estimativas, não diagnóstico. Dúvidas, converse com o pediatra.</p></section>`;
  }

  _grafico(pontos) {
    if (pontos.length < 2) return `<p class="detalhe">O gráfico aparece a partir de duas medidas de peso.</p>`;
    const W = 320, H = 140, P = 20;
    const xs = pontos.map((p) => p.ts), ys = pontos.map((p) => p.weight);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const X = (x) => P + ((x - x0) / Math.max(1, x1 - x0)) * (W - 2 * P);
    const Y = (y) => H - P - ((y - y0) / Math.max(0.01, y1 - y0)) * (H - 2 * P);
    const linha = pontos.map((p) => `${X(p.ts).toFixed(1)},${Y(p.weight).toFixed(1)}`).join(" ");
    const marcas = pontos.map((p) => `<circle cx="${X(p.ts).toFixed(1)}" cy="${Y(p.weight).toFixed(1)}" r="3.5"></circle>`).join("");
    return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Peso de ${num(y0, 2)} a ${num(y1, 2)} kg">
      <polyline points="${linha}" fill="none" stroke="var(--cb-cresc)" stroke-width="2.5" stroke-linejoin="round"></polyline>
      <g fill="var(--cb-cresc)">${marcas}</g>
      <text x="${P}" y="14" class="eixo">${num(y1, 2)} kg</text><text x="${P}" y="${H - 4}" class="eixo">${num(y0, 2)} kg</text>
    </svg>`;
  }

  _crescer() {
    if (this._s.consulta) return this._consulta();
    const med = this._s.medidas;
    const st = this._s.snap.state;
    const pontos = med.filter((m) => m.weight != null).slice().sort((a, b) => a.ts - b.ts);
    const hoje = new Date(); const dia = `${hoje.getFullYear()}-${pad(hoje.getMonth() + 1)}-${pad(hoje.getDate())}`;
    const itens = med.map((e) => {
      const p = [];
      if (e.weight != null) p.push(`${num(e.weight, 2)} kg`);
      if (e.height != null) p.push(`${num(e.height, 1)} cm`);
      return this._linhaRegistro(e, p.join(" · "), new Date(e.ts).toLocaleDateString("pt-BR"), svg("crescer", 16), "cresc");
    });
    return `${this._cabecalho("Saúde")}
      ${this._remedios()}
      <div class="topo-bloco titulo-bloco"><h2>Crescimento</h2>
        ${this._s.medNova ? "" : `<button class="btn-sec mini novo" data-act="medida-nova">${svg("mais", 18)}Nova medida</button>`}</div>
      ${this._s.medNova ? `<section class="caixa"><h3>Nova medida</h3>
        <div class="form form2">
          <label class="campo inteiro"><span>Dia</span><input id="m-dia" type="date" value="${dia}" max="${dia}" /></label>
          <label class="campo"><span>Peso (kg)</span><input id="m-peso" type="text" inputmode="decimal" placeholder="ex.: 4,2" /></label>
          <label class="campo"><span>Altura (cm)</span><input id="m-alt" type="text" inputmode="decimal" placeholder="ex.: 55" /></label>
        </div>
        <p class="detalhe" id="m-dica" aria-live="polite"></p>
        <div class="folha-acoes"><button class="btn-sec" data-act="medida-fechar">Cancelar</button><button class="btn" data-act="medida">Salvar medida</button></div>
      </section>` : ""}
      <div class="caixa">
        <div class="numeros">
          <div><b>${st.weight != null ? num(st.weight, 2) + " kg" : "—"}</b><span>peso atual</span></div>
          <div><b>${st.height != null ? num(st.height, 1) + " cm" : "—"}</b><span>altura atual</span></div>
        </div>
        ${this._grafico(pontos)}
      </div>
      <section><h2>Medidas anteriores</h2>${this._lista(itens)}</section>
      ${this._secaoPerguntas()}`;
  }

  _secaoPerguntas() {
    const s = this._s, todas = this._perguntas();
    const abertas = todas.filter((p) => !p.answer).sort((a, b) => a.created - b.created);
    const resp = todas.filter((p) => p.answer).sort((a, b) => b.answered_at - a.answered_at);
    const lista = abertas.length
      ? `<ul class="regs perguntas">${abertas.map((p) => this._linhaPergunta(p)).join("")}</ul>`
      : `<p class="detalhe">Nenhuma pergunta aberta. Anote aqui qualquer dúvida, na hora que ela aparecer, para lembrar na consulta.</p>`;
    const consulta = abertas.length
      ? `<button class="btn largo com-icone" data-act="consulta">${svg("medico", 20)}Estou na consulta</button>` : "";
    const hist = resp.length
      ? `<button class="link mais" data-act="pergunta-hist" aria-expanded="${s.pergHist}">${s.pergHist ? "Esconder as respondidas" : `${resp.length} respondida${resp.length > 1 ? "s" : ""} · ver`}</button>
        ${s.pergHist ? this._respondidas(resp) : ""}` : "";
    return `<section><h2>Perguntas para o médico</h2>
      <div class="caixa">${this._campoPergunta("Nova dúvida")}</div>
      ${lista}${consulta}${hist}</section>`;
  }

  _campoPergunta(rotulo) {
    return `<div class="linha-form"><label class="campo"><span>${rotulo}</span>
        <input id="p-nova" type="text" maxlength="300" enterkeyhint="done" autocomplete="off" placeholder="Ex.: Pode tomar banho de sol?" value="${esc(this._s.pergNova || "")}" /></label>
        <button class="btn com-icone" data-act="pergunta-add">${svg("mais", 18)}Anotar</button></div>`;
  }

  _linhaPergunta(p) {
    const s = this._s;
    if (s.pergApagar === p.id) {
      return `<li class="reg confirmar"><span>Apagar esta pergunta?</span>
        <div class="acoes"><button class="btn-sec" data-act="pergunta-nao-apagar">Não</button><button class="btn-perigo" data-act="pergunta-apagar" data-v="${p.id}">Apagar</button></div></li>`;
    }
    if (s.pergEd === p.id) {
      return `<li class="reg editando"><div class="form-pergunta">
        <label class="campo"><span>Pergunta</span><textarea id="p-ed-txt" maxlength="300" rows="2">${esc(s.pergEdTxt ?? p.text)}</textarea></label>
        ${p.answer ? `<label class="campo"><span>Resposta (apague para a pergunta voltar para a próxima consulta)</span>
          <textarea id="p-ed-resp" maxlength="1000" rows="3">${esc(s.pergEdResp ?? p.answer)}</textarea></label>` : ""}
        <div class="folha-acoes"><button class="btn-sec" data-act="pergunta-cancelar">Cancelar</button><button class="btn" data-act="pergunta-salvar" data-v="${p.id}">Salvar</button></div></div></li>`;
    }
    return `<li class="reg pergunta">
      <span class="bola ${p.answer ? "ok" : ""}" aria-hidden="true">${p.answer ? "✓" : ""}</span>
      <div class="txt"><b>${esc(p.text)}</b>${p.answer ? `<span class="resp">${esc(p.answer)}</span>` : ""}<span>anotada ${dataCurta(p.created)}</span></div>
      <div class="acoes"><button class="icone" data-act="pergunta-editar" data-v="${p.id}" aria-label="Corrigir pergunta">${svg("lapis", 18)}</button>
        <button class="icone" data-act="pergunta-pedir-apagar" data-v="${p.id}" aria-label="Apagar pergunta">${svg("lixo", 18)}</button></div></li>`;
  }

  _respondidas(resp) {
    const grupos = new Map();
    resp.forEach((p) => {
      const dia = new Date(p.answered_at).toLocaleDateString("pt-BR");
      if (!grupos.has(dia)) grupos.set(dia, []);
      grupos.get(dia).push(p);
    });
    return [...grupos].map(([dia, ps]) => `<h3 class="consulta-dia">Consulta de ${dia}</h3>
      <ul class="regs perguntas">${ps.map((p) => this._linhaPergunta(p)).join("")}</ul>`).join("");
  }

  // Média por dia dos últimos dias completos (até 7), só com dias que têm registro.
  _medias7() {
    const ev = this._s.eventos, fim = inicioDoDia(Date.now()), ini = fim - 7 * DIA;
    const primeiro = ev.reduce((m, e) => Math.min(m, e.ts), Infinity);
    if (primeiro >= fim) return null;
    const desde = Math.max(ini, inicioDoDia(primeiro));
    const dias = Math.max(1, Math.round((fim - desde) / DIA));
    const no = (t) => ev.filter((e) => e.type === t && e.ts >= desde && e.ts < fim);
    const sono = ev.filter((e) => e.type === "sleep" && e.end > desde && e.ts < fim)
      .reduce((t, e) => t + Math.max(0, Math.min(e.end, fim) - Math.max(e.ts, desde)), 0);
    return { dias, mamadas: agruparMamadas(no("feed")).length / dias, fraldas: no("diaper").length / dias, sono: sono / dias };
  }

  _consulta() {
    const s = this._s, cfg = s.snap.settings, agora = Date.now();
    const todas = this._perguntas();
    const abertas = todas.filter((p) => !p.answer).sort((a, b) => a.created - b.created);
    const deHoje = todas.filter((p) => p.answer && p.answered_at >= inicioDoDia(agora)).sort((a, b) => a.answered_at - b.answered_at);
    const aberta = (p) => `<li class="q-cartao"><b>${esc(p.text)}</b>
        <label class="campo"><span>Resposta</span><textarea data-resp="${p.id}" rows="3" maxlength="1000" placeholder="O que o médico respondeu…">${esc(s.respostas[p.id] || "")}</textarea></label>
        <button class="btn-sec" data-act="responder" data-v="${p.id}">Salvar resposta</button></li>`;
    const feita = (p) => `<li class="q-cartao feita"><div class="q-topo"><span class="bola ok" aria-hidden="true">✓</span><b>${esc(p.text)}</b></div>
        <p class="resp">${esc(p.answer)}</p><button class="link" data-act="reabrir-resposta" data-v="${p.id}">Corrigir resposta</button></li>`;
    const perguntas = abertas.length || deHoje.length
      ? `<ul class="q-lista">${abertas.map(aberta).join("")}${deHoje.map(feita).join("")}</ul>`
      : `<p class="detalhe">Nenhuma pergunta anotada. Se surgir alguma agora, anote abaixo.</p>`;

    // Resumo para mostrar ao médico.
    const linhas = [];
    const id = idade(cfg.birth_date);
    if (id) linhas.push(["Idade", esc(id)]);
    const peso = s.medidas.find((m) => m.weight != null), alt = s.medidas.find((m) => m.height != null);
    if (peso) linhas.push(["Peso", `${num(peso.weight, 2)} kg <small>em ${dataCurta(peso.ts)}</small>`]);
    if (alt) linhas.push(["Altura", `${num(alt.height, 1)} cm <small>em ${dataCurta(alt.ts)}</small>`]);
    const m = this._medias7();
    if (m) {
      linhas.push(["Mamadas", `${num(m.mamadas, 1)} por dia`]);
      linhas.push(["Sono", `${duracao(m.sono)} por dia`]);
      linhas.push(["Fraldas", `${num(m.fraldas, 1)} por dia`]);
    }
    const rem = [...new Set((s.remedios || []).filter((e) => agora - e.ts < 7 * DIA).map((e) => e.name))];
    if (rem.length) linhas.push(["Remédios (7 dias)", esc(rem.join(", "))]);
    const resumo = linhas.length
      ? `<div class="lista-resumo">${linhas.map(([k, v]) => `<div class="linha"><span>${k}</span><b>${v}</b></div>`).join("")}</div>
         ${m ? `<p class="rodape esq">Médias dos últimos ${m.dias === 1 ? "1 dia completo" : m.dias + " dias completos"} (hoje fica de fora).</p>` : ""}`
      : `<p class="detalhe">Ainda sem registros para resumir.</p>`;

    const notas = s.eventos.filter((e) => e.type === "diaper" && e.note && agora - e.ts < 30 * DIA).sort((a, b) => b.ts - a.ts);
    const fraldas = notas.length ? `<section><h2>Fraldas com comentário · 30 dias</h2><ul class="q-lista">${notas.map((e) => `<li class="q-cartao q-nota">
        <div class="q-topo">${svg("bandeira", 16)}<b>${FRALDA[e.diaper_type]}${e.leaked ? " · vazou" : ""}</b><small>${dataCurta(e.ts)} às ${hora(e.ts)}</small></div>
        <p class="resp">${esc(e.note)}</p></li>`).join("")}</ul></section>` : "";

    return `${this._cabecalho("Consulta", new Date(agora).toLocaleDateString("pt-BR", { day: "numeric", month: "long" }))}
      <section><h2>Perguntas</h2>${perguntas}<div class="caixa outra">${this._campoPergunta("Outra pergunta")}</div></section>
      <section><h2>Resumo para o médico</h2>${resumo}</section>
      ${fraldas}
      <button class="btn largo com-icone" data-act="terminar-consulta">${svg("check", 18)}Terminar consulta</button>
      <p class="rodape">As que ficarem sem resposta continuam abertas para a próxima consulta.</p>`;
  }

  _remedios() {
    const s = this._s, agora = Date.now();
    const grupos = this._gruposRemedio();
    const plural = (u) => (UNIDADES[u] || [u, u])[1];
    const linha = (g) => {
      const u = g.ultimo;
      const n24 = g.doses.filter((e) => agora - e.ts < DIA).length;
      const aberto = s.remAberto === g.k, dando = s.remDar === g.k;
      const quando = `${inicioDoDia(u.ts) !== inicioDoDia(agora) ? dataCurta(u.ts) + " " : ""}${hora(u.ts)} · ${ha(agora - u.ts)}`;
      let extra = "";
      if (dando) {
        const val = s.remDose ?? String(u.dose).replace(".", ",");
        extra = `<div class="rem-dar">
          <label class="campo"><span>Quantidade (${esc(plural(u.unit))}) · agora, ${hora(agora)}</span>
            <input id="rd-dose" type="text" inputmode="decimal" value="${esc(val)}" /></label>
          <div class="folha-acoes"><button class="btn-sec" data-act="remedio-fechar">Cancelar</button><button class="btn" data-act="remedio-dar" data-v="${esc(g.k)}">Registrar</button></div></div>`;
      } else if (aberto) {
        const mostrar = s.remTodos ? g.doses : g.doses.slice(0, 10);
        extra = `<ul class="rem-hist">${mostrar.map((e) => `<li><span>${dataCurta(e.ts)} · ${hora(e.ts)}</span><b>${esc(doseTxt(e))}</b>
            <button class="icone" data-act="editar" data-v="${e.id}" aria-label="Corrigir a dose de ${dataCurta(e.ts)} às ${hora(e.ts)}">${svg("lapis", 18)}</button></li>`).join("")}</ul>
          ${g.doses.length > mostrar.length ? `<button class="link mais" data-act="remedio-todos">Mostrar todas (${g.doses.length})</button>` : ""}`;
      }
      return `<li class="rem ${aberto || dando ? "aberto" : ""}">
        <div class="rem-topo">
          <button class="rem-nome" data-act="remedio-abrir" data-v="${esc(g.k)}" aria-expanded="${aberto}">
            <span class="marca" style="color: var(--cb-remedio); background: var(--cb-remedio-suave);">${svg("remedio", 16)}</span>
            <span class="txt"><b>${esc(g.nome)}</b><span>${quando} · ${esc(doseTxt(u))}</span>${n24 > 1 ? `<span>${n24} vezes nas últimas 24 h</span>` : ""}</span>
          </button>
          ${dando ? "" : `<button class="btn mini" data-act="remedio-abrir-dar" data-v="${esc(g.k)}">Dar</button>`}
        </div>${extra}</li>`;
    };

    let novo = "";
    if (s.remNovo) {
      const rasc = s.remedio || {};
      const unid = rasc.unit || "gotas";
      const quando = s.remedioOutro;
      novo = `<section class="caixa" aria-label="Novo remédio"><h3>Novo remédio</h3>
        <div class="form form2">
          <label class="campo inteiro"><span>Remédio</span><input id="r-nome" type="text" maxlength="40" autocomplete="off" placeholder="ex.: Vitamina D" value="${esc(rasc.name || "")}" /></label>
          <label class="campo"><span>Quantidade</span><input id="r-dose" type="text" inputmode="decimal" placeholder="ex.: 2" value="${esc(rasc.dose || "")}" /></label>
          <label class="campo"><span>Unidade</span><select id="r-un">${Object.keys(UNIDADES).map((u) => `<option value="${u}" ${u === unid ? "selected" : ""}>${u}</option>`).join("")}</select></label>
        </div>
        <div class="segmentos dois" role="group" aria-label="Quando">
          <button class="seg ${quando ? "" : "on"}" data-act="remedio-quando" data-v="agora" aria-pressed="${!quando}">Agora</button>
          <button class="seg ${quando ? "on" : ""}" data-act="remedio-quando" data-v="outro" aria-pressed="${!!quando}">Outro horário</button>
        </div>
        ${quando ? `<label class="campo"><span>Quando foi dado</span><input id="r-quando" type="datetime-local" max="${paraInput(agora)}" value="${esc(rasc.quando || paraInput(agora))}" /></label>` : ""}
        <div class="folha-acoes"><button class="btn-sec" data-act="remedio-fechar">Cancelar</button><button class="btn" data-act="remedio">Registrar</button></div>
        <p class="detalhe">Depois da primeira vez, ele fica na lista: é só tocar em “Dar”.</p>
      </section>`;
    }
    const lista = grupos.length
      ? `<ul class="rems">${grupos.map(linha).join("")}</ul>
         <p class="detalhe sem-topo">Toque no nome para ver as doses. “Dar” usa a hora de agora: só confira a quantidade. Dose e intervalo são os da receita do pediatra.</p>`
      : (s.remNovo ? "" : `<p class="vazio">Nenhum remédio ainda. Toque em “Novo”.</p>`);
    return `<div class="topo-bloco"><h2>Remédios</h2>
        ${s.remNovo ? "" : `<button class="btn-sec mini novo" data-act="remedio-novo">${svg("mais", 18)}Novo</button>`}</div>
      ${novo}${lista}`;
  }

  _ajustes() {
    const cfg = this._s.snap.settings;
    const escolhido = this._s.acentoEscolhido || cfg.accent;
    const modo = this._escuro ? "escuro" : "claro";
    const cores = Object.entries(ACENTOS).map(([k, a]) => `
      <button class="cor ${escolhido === k ? "on" : ""}" data-act="acento" data-v="${k}" aria-pressed="${escolhido === k}">
        <span class="bola" style="background:${a[modo][0]}"></span>${a.nome}</button>`).join("");
    const notifs = Object.keys(this._hass.services?.notify || {}).filter((n) => n !== "notify" && n !== "send_message" && n !== "persistent_notification").sort();
    const marcados = new Set(cfg.notify_services || (cfg.notify_service ? [cfg.notify_service] : []));
    const aparelhos = notifs.length
      ? notifs.map((n) => `<label class="check"><input type="checkbox" data-notif="notify.${n}" ${marcados.has("notify." + n) ? "checked" : ""} />
          <span class="cap">${esc(n.replace(/^mobile_app_/, "").replace(/_/g, " "))}</span></label>`).join("")
      : `<p class="detalhe">Nenhum celular com o app do Home Assistant foi encontrado.</p>`;
    const modoTema = this._modoTema();
    const aberto = this._s.ajAberto || (this._s.ajAberto = new Set());
    const g = (id, titulo, resumo, corpo) => `<details class="caixa grupo" id="g-${id}" data-grupo="${id}" ${aberto.has(id) ? "open" : ""}>
        <summary><span class="grupo-txt"><b>${titulo}</b><small>${esc(resumo)}</small></span>${svg("abre", 18)}</summary>
        <div class="grupo-corpo">${corpo}</div></details>`;
    const resumoBebe = `${cfg.baby_name || "Bebê"}${cfg.birth_date ? " · " + idade(cfg.birth_date) : " · falta o nascimento"}`;
    const madrM = this._madr().modo;
    const resumoAparencia = `${(ACENTOS[escolhido] || ACENTOS.rosa).nome} · ${(TEMAS.find(([k]) => k === modoTema) || TEMAS[0])[1]}${madrM === "off" ? "" : " · madrugada " + (madrM === "horario" ? "pelo horário" : "pela lâmpada")}`;
    const nCel = marcados.size;
    const resumoAvisos = `${nCel ? nCel + (nCel > 1 ? " celulares" : " celular") : "Ninguém recebe"} · mamada ${num(cfg.feed_alert_hours, 1)} h · fralda ${num(cfg.diaper_alert_hours, 1)} h`;
    const resumoSono = cfg.sleep_notify !== false ? `Avisa ${cfg.sleep_prep_minutes ?? 15} min antes de dormir` : "Sem avisos de sono";
    const nMod = (cfg.diapers || []).filter((m) => m.active !== false).length;
    const resumoFraldas = nMod ? `${nMod} ${nMod > 1 ? "fraldas cadastradas" : "fralda cadastrada"}` : "Nenhuma fralda cadastrada";
    const nVac = this._vacinas().length;
    const resumoVacinas = nVac ? `${nVac} ${nVac > 1 ? "registradas" : "registrada"}` : "Nenhuma registrada";
    const temas = TEMAS.map(([k, n, d]) => `
      <button class="cor tema-op ${modoTema === k ? "on" : ""}" data-act="tema" data-v="${k}" aria-pressed="${modoTema === k}">
        <span class="txt"><b>${n}</b>${d ? `<span>${d}</span>` : ""}</span></button>`).join("");
    return `${this._seletorBebes()}<header class="topo">${this._menuHA()}<div class="topo-txt"><h1>Ajustes</h1></div>
        <div class="botoes-topo">${this._lampada()}
        <button class="redondo so-celular" data-act="aba" data-v="inicio" aria-label="Voltar ao início">${svg("voltar", 22)}</button></div></header>
      <div class="ajustes-grupos">
      ${g("bebe", "Bebê", resumoBebe, `<section class="caixa" id="aj-bebe"><h3>Bebê</h3><div class="form">
        <label class="campo inteiro"><span>Nome</span><input id="a-nome" type="text" maxlength="60" value="${esc(cfg.baby_name)}" /></label>
        <label class="campo inteiro"><span>Nascimento</span><input id="a-nasc" type="date" value="${esc(cfg.birth_date || "")}" /></label>
        <label class="campo inteiro"><span>Nasceu com quantas semanas? (opcional)</span><input id="a-gest" type="text" inputmode="numeric" placeholder="ex.: 39" value="${cfg.gestation_weeks ?? ""}" /></label>
      </div><p class="detalhe">Se nasceu antes de 37 semanas, a janela de sono usa a idade corrigida.</p></section>
      <section class="caixa"><h3>Outro bebê</h3><p class="detalhe">Cada bebê tem histórico, ajustes e avisos próprios. Abre a tela da integração no Home Assistant: toque em “Adicionar entrada”.</p>
        <button class="btn-sec" data-act="add-bebe">Adicionar outro bebê</button></section>`)}
      ${g("aparencia", "Aparência", resumoAparencia, `<section class="caixa"><h3>Cor</h3><div class="cores">${cores}</div>
        <p class="detalhe">A cor vale para todos depois de “Salvar ajustes”.</p></section>
      <section class="caixa"><h3>Claro ou escuro</h3><div class="cores">${temas}</div>
        <p class="detalhe">Vale só para este aparelho e muda na hora. A lâmpada no topo troca rápido entre claro e escuro.</p>
        <div id="aj-madrugada">${this._ajusteMadrugada()}</div></section>`)}
      ${g("avisos", "Avisos", resumoAvisos, `<section class="caixa" id="aj-avisos"><h3>Quem recebe os avisos</h3><div class="checks">${aparelhos}</div>
        <p class="detalhe">Marque um ou mais celulares. Sem nenhum marcado, ninguém é avisado.</p></section>
      <section class="caixa"><h3>Quando avisar</h3><div class="form">
        <label class="campo"><span>Sem mamar há (horas)</span><input id="a-mamada" type="text" inputmode="decimal" value="${num(cfg.feed_alert_hours, 1)}" /></label>
        <label class="campo"><span>Sem trocar fralda há (horas)</span><input id="a-fralda" type="text" inputmode="decimal" value="${num(cfg.diaper_alert_hours, 1)}" /></label>
        <label class="campo"><span>Bombear a cada (horas)</span><input id="a-bomba" type="text" inputmode="decimal" value="${num(cfg.pump_hours, 1)}" /></label>
        <label class="campo"><span>Arroto: esperar (min)</span><input id="a-arroto" type="text" inputmode="numeric" placeholder="sem meta" value="${(cfg.burp_minutes ?? 10) || ""}" /></label>
      </div>
      <p class="detalhe">"Sem mamar há" também conta, na aba Mamadas, quantas vezes o intervalo passou disso.</p>
        <label class="check"><input type="checkbox" id="a-bomba-av" ${cfg.pump_notify ? "checked" : ""} /><span>Lembrar na hora de bombear</span></label></section>
      <section class="caixa"><h3>Recém-nascido</h3>
        <label class="check"><input type="checkbox" id="a-mamar-noite" ${cfg.night_feed_wake ? "checked" : ""} /><span>Avisar para acordar e mamar</span></label>
        <div class="form">
          <label class="campo"><span>Depois de (horas sem mamar)</span><input id="a-mamar-h" type="text" inputmode="decimal" value="${num(cfg.night_feed_hours ?? 4, 1)}" /></label>
        </div>
        <p class="detalhe">Dormindo, o aviso de mamada espera o bebê acordar. Nas primeiras semanas, muitos pediatras pedem para não passar de 3 a 4 h sem mamar, inclusive à noite. Ligue só se for a orientação que vocês receberam.</p></section>`)}
      ${g("sono", "Janela de sono", resumoSono, `<section class="caixa"><h3>Janela de sono</h3>
        <label class="check"><input type="checkbox" id="a-sono-av" ${cfg.sleep_notify !== false ? "checked" : ""} /><span>Avisar a hora de preparar e de dormir</span></label>
        <label class="check"><input type="checkbox" id="a-acordar" ${cfg.nap_wake !== false ? "checked" : ""} /><span>Avisar a hora de acordar da soneca</span></label>
        <div class="form">
          <label class="campo"><span>Avisar antes (min)</span><input id="a-prep" type="text" inputmode="numeric" value="${cfg.sleep_prep_minutes ?? 15}" /></label>
          <label class="campo"><span>Limite da soneca (min)</span><input id="a-cap" type="text" inputmode="numeric" placeholder="pela idade" value="${cfg.nap_cap_minutes || ""}" /></label>
          <label class="campo inteiro"><span>Acordar de manhã às (opcional)</span><input id="a-manha" type="time" value="${esc(cfg.morning_wake || "")}" /></label>
        </div>
        <p class="detalhe">“Avisar antes” é o tempo da rotina (fralda, luz baixa, colo). Sem limite escolhido, a soneca vai até ~2h30 nos primeiros 3 meses e ~2 h depois, e a última do dia termina a tempo da noite. À noite o app não acorda ninguém: só avisa na hora de acordar de manhã, se você escolher uma.</p></section>`)}
      ${g("fraldas", "Fraldas e estoque", resumoFraldas, this._ajusteEstoqueFamilia() + this._ajustesFraldas())}
      ${g("vacinas", "Vacinas", resumoVacinas, this._ajustesVacinas())}
      ${g("dados", "Dados", "Exportar, importar ou começar do zero", `<section class="caixa"><h3>Dados</h3>
        <p class="detalhe">Tudo fica só no seu Home Assistant e entra no backup dele.</p>
        <button class="btn-sec largo" data-act="exportar">Exportar tudo (JSON)</button>
        ${this._s.importar ? this._painelImportar() : `<button class="btn-sec largo" data-act="importar-abrir">Importar de um arquivo…</button>`}
        ${this._s.zerar ? this._painelZerar() : `<button class="btn-sec largo perigo-txt" data-act="zerar-abrir">Começar do zero…</button>`}</section>`)}
      </div>
      <div class="barra-salvar ${this._s.ajSujo ? "sujo" : ""}" role="region" aria-label="Salvar ajustes">
        <span class="sujo-txt">Alterações não salvas</span>
        <button class="btn-sec" data-act="descartar-ajustes">Descartar</button>
        <button class="btn" data-act="salvar-ajustes">Salvar ajustes</button>
      </div>
      <p class="rodape">Co-Baby Tracker · card ${CARD_VERSION}</p>`;
  }

  _ajusteEstoqueFamilia() {
    const snap = this._s.snap || {}, sh = !!snap.stock_shared, nome = snap.settings?.baby_name || "Este bebê";
    if (this._bebes().length < 2 && !sh) return "";
    const outros = this._bebes().filter((b) => b.id !== snap.baby_id && b.compartilha).map((b) => b.nome);
    const juntos = outros.length ? outros.join(" e ") : "";
    const texto = sh
      ? `${nome} usa o estoque da família${juntos ? ` junto com ${juntos}` : ""}: as trocas de todos descontam dos mesmos pacotes.`
      : `${nome} tem estoque próprio. Ligue se usa as mesmas fraldas ${juntos ? `de ${juntos}` : "dos outros bebês"}.`;
    return `<section class="caixa" id="aj-estoque-familia"><h3>Estoque da família</h3><p class="detalhe">${esc(texto)} Nada é apagado: dá para voltar quando quiser.</p>
      <button class="btn-sec" data-act="estoque-familia" data-v="${sh ? "0" : "1"}">${sh ? "Voltar ao estoque próprio" : "Usar o estoque da família"}</button></section>`;
  }

  async _estoqueFamilia(sim) {
    if (this._ocupado.has("estoque-familia")) return;
    this._ocupado.add("estoque-familia");
    try {
      await this._ws({ type: `${WS}/settings`, stock_shared: !!sim });
      await this._atualizar();
      this._aviso(sim ? "✓ Usando o estoque da família" : "✓ De volta ao estoque próprio");
    } catch (e) {
      this._aviso(`${(e?.message || "Não deu certo.").replace(/\.?$/, ".")} Nada mudou.`, null, true);
    } finally {
      setTimeout(() => this._ocupado.delete("estoque-familia"), 1500);
    }
  }

  _ajusteMadrugada() {
    const m = this._madr();
    const op = (k, n, d) => `<button class="cor tema-op ${m.modo === k ? "on" : ""}" data-act="madr-modo" data-v="${k}" aria-pressed="${m.modo === k}">
        <span class="txt"><b>${n}</b><span>${d}</span></span></button>`;
    return `<h3 class="sub-h">Modo madrugada</h3>
      <div class="cores um">${op("off", "Desligado", "")}
        ${op("horario", "Pelo horário", `Liga sozinho das ${m.de} às ${m.ate}`)}
        ${op("lampada", "Só pela lâmpada", "Liga e desliga no topo da tela")}</div>
      ${m.modo === "horario" ? `<div class="form form2"><label class="campo"><span>Das</span><input id="md-de" type="time" value="${esc(m.de)}" /></label>
        <label class="campo"><span>Até</span><input id="md-ate" type="time" value="${esc(m.ate)}" /></label></div>` : ""}
      <p class="detalhe">Tela quase preta, tons quentes e letras maiores, mostrando só o essencial. Vale só para este aparelho; a lâmpada desliga por 8 horas.</p>`;
  }

  _painelZerar() {
    const modo = this._s.zerarModo || "events";
    const op = (k, n, d) => `<button class="cor tema-op ${modo === k ? "on" : ""}" data-act="zerar-modo" data-v="${k}" aria-pressed="${modo === k}">
        <span class="txt"><b>${n}</b><span>${d}</span></span></button>`;
    return `<div class="zerar" role="group" aria-label="Começar do zero">
      <b>Começar do zero</b>
      <div class="cores um">${op("events", "Só os registros", "Apaga mamadas, fraldas, sono, remédios, medidas e bombeamentos. Mantém nome, fraldas cadastradas, celulares e avisos.")}
        ${op("all", "Tudo", "Apaga os registros e volta todos os ajustes ao padrão, como recém-instalado.")}</div>
      <p class="detalhe">Antes de apagar, o app guarda uma cópia escondida no Home Assistant (dá para recuperar). Se quiser uma cópia no celular, toque antes em “Exportar tudo”.</p>
      <label class="campo"><span>Para confirmar, digite ZERAR</span><input id="z-conf" type="text" autocomplete="off" autocapitalize="characters" /></label>
      <div class="folha-acoes"><button class="btn-sec" data-act="zerar-cancelar">Cancelar</button><button class="btn-perigo" data-act="zerar">Apagar</button></div>
    </div>`;
  }

  async _zerar() {
    const s = this._s;
    const conf = (this.shadowRoot.getElementById("z-conf")?.value || "").trim().toUpperCase();
    if (conf !== "ZERAR") { this._aviso("Digite ZERAR para confirmar.", null, true); return; }
    if (this._ocupado.has("zerar")) return;
    this._ocupado.add("zerar");
    try {
      s.snap = await this._ws({ type: `${WS}/reset`, mode: s.zerarModo || "events", confirm: conf });
      s.zerar = false; s.zerarModo = null; s.fralda = null; s.vazou = false; s.acentoEscolhido = null; s.edit = null;
      await this._atualizar();
      this._aviso("✓ Zerado. A partir de agora, só dados reais.");
    } catch (e) {
      this._aviso(e?.message || "Não consegui zerar.", null, true);
    } finally {
      setTimeout(() => this._ocupado.delete("zerar"), 1500);
    }
  }

  _ajustesFraldas() {
    const modelos = this._modelos();
    const s = this._s;
    const linha = (m) => {
      if (s.fraldaExcluir === m.id) {
        const n = this._trocasDoModelo(m.id);
        return `<li class="modelo-ed perigo" role="group" aria-label="Excluir ${esc(nomeFralda(m))}">
          <b>Excluir ${esc(nomeFralda(m))}?</b>
          <p class="detalhe">Esta fralda tem ${n} troca${n === 1 ? "" : "s"} registrada${n === 1 ? "" : "s"}. Arquivar tira da lista e guarda o histórico. Excluir mantém as trocas (xixi, cocô), mas sem a marca, e elas saem da comparação.</p>
          <div class="folha-acoes tres"><button class="btn-sec" data-act="cancelar-modelo">Cancelar</button>
            ${m.active ? `<button class="btn" data-act="arquivar-modelo" data-v="${m.id}">Arquivar</button>` : ""}
            <button class="btn-perigo" data-act="excluir-modelo-mesmo" data-v="${m.id}">Excluir mesmo</button></div></li>`;
      }
      if (s.fraldaEd === m.id) {
        return `<li class="modelo-ed" role="group" aria-label="Corrigir ${esc(nomeFralda(m))}">
          <div class="form form2">
            <label class="campo"><span>Marca</span><input id="fe-marca" type="text" maxlength="30" value="${esc(m.brand)}" /></label>
            <label class="campo"><span>Tamanho</span><select id="fe-tam">${TAMANHOS.map((t) => `<option value="${t}" ${t === m.size ? "selected" : ""}>${t}</option>`).join("")}</select></label>
          </div>
          <p class="detalhe">As trocas já feitas com esta fralda passam a mostrar o nome novo.</p>
          <div class="folha-acoes"><button class="btn-sec" data-act="cancelar-modelo">Cancelar</button><button class="btn" data-act="salvar-modelo" data-v="${m.id}">Salvar</button></div>
          ${m.active ? `<button class="btn-sec largo" data-act="arquivar-modelo" data-v="${m.id}">Arquivar esta fralda</button>` : ""}
          <button class="link-perigo" data-act="excluir-modelo" data-v="${m.id}">Excluir esta fralda</button></li>`;
      }
      if (m.active) return this._estoqueModelo(m);  // em uso: cartão com o estoque
      return `<li class="modelo ${m.active ? "" : "arquivado"}"><span class="modelo-nome"><b>${esc(m.brand)}</b> ${esc(m.size)}${m.active ? "" : " <small>(arquivada)</small>"}</span>
        <span class="modelo-acoes"><button class="icone" data-act="editar-modelo" data-v="${m.id}" aria-label="Corrigir ${esc(nomeFralda(m))}">${svg("lapis", 18)}</button>
        ${m.active
          ? `<button class="btn-sec mini" data-act="arquivar-modelo" data-v="${m.id}">Arquivar</button>`
          : `<button class="btn-sec mini" data-act="reativar-modelo" data-v="${m.id}">Usar de novo</button>`}</span></li>`;
    };
    const ativos = modelos.filter((m) => m.active), arquivados = modelos.filter((m) => !m.active);
    const lista = (ativos.length ? `<ul class="lista-est">${ativos.map(linha).join("")}</ul>${this._rodapeEstoque()}` : "")
      + (arquivados.length ? `<ul class="modelos">${arquivados.map(linha).join("")}</ul>` : "");
    return `<section class="caixa" id="estoque-fraldas"><h3>Fraldas e estoque</h3>${lista}${this._historicoCompras()}
      <div class="form form2">
        <label class="campo"><span>Marca</span><input id="f-marca" type="text" maxlength="30" placeholder="ex.: Marca X" /></label>
        <label class="campo"><span>Tamanho</span><select id="f-tam">${TAMANHOS.map((t) => `<option value="${t}" ${t === "P" ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      </div>
      <button class="btn-sec largo" data-act="add-modelo">Adicionar fralda</button>
      <p class="detalhe">Pode ter várias ao mesmo tempo. + Pacote soma o que chegou (fica fechado); Abri um pacote marca o dia em que começou a usar um, e com isso o app mostra quanto dura cada pacote e quando o atual deve acabar; Conferir acerta pela contagem. O lápis corrige o nome, arquiva ou exclui. Arquivar tira da lista de escolha (para o tamanho que ficou pequeno), mas o histórico e a comparação continuam. A escolha da fralda de cada troca fica na tela de Fraldas.</p></section>`;
  }

  _folhaMamada() {
    const e = this._s.eventos.find((x) => x.id === this._s.ver);
    if (!e) return "";
    const g = this._s.verUma ? [e] : (this._grupoDe(e.id) || [e]);
    if (g.length > 1) return this._folhaGrupo(g);
    const partes = e.parts || [{ ts: e.ts, end: e.end }];
    const mam = durMam(e), total = fimMam(e) - e.ts;
    const itens = [];
    partes.forEach((p, i) => {
      if (i) itens.push(`<li class="pausa">pausa · ${duracao(p.ts - partes[i - 1].end)}</li>`);
      itens.push(`<li><span class="lado">${LADO_CURTO[e.side] || "—"}</span><span class="h">${hora(p.ts)} – ${hora(p.end)}</span><b>${duracao(p.end - p.ts)}</b></li>`);
    });
    if (e.ml) {
      const qd = e.ml_ts ? hora(e.ml_ts) : "—";
      itens.push(`<li><span class="lado mam">Mam</span><span class="h">${e.ml_ts ? qd : "junto"}</span><b>${e.ml} ml</b></li>`);
      itens.push(`<li class="fim"><span class="h">Terminou</span><b>${hora(fimMam(e))}</b></li>`);
    }
    const fimE = fimMam(e);
    const sono = (this._s.eventos || []).filter((x) => x.type === "sleep" && x.ts >= fimE && x.ts - fimE <= JANELA_ARROTO)
      .sort((a, b) => a.ts - b.ts)[0];
    const outra = sono && this._s.eventos.some((x) => x.type === "feed" && x.ts > e.ts && x.ts < sono.ts);
    if (sono && !outra) itens.push(`<li class="fim"><span class="h">Até dormir (${hora(sono.ts)})</span><b>${duracao(sono.ts - fimE)}</b></li>`);
    const terceiro = e.ml ? `<div><b>${e.ml} ml</b><span>mamadeira</span></div>` : `<div><b>${duracao(Math.max(0, e.end - e.ts - mam))}</b><span>em pausa</span></div>`;
    return `<div class="veu" data-act="fechar-ver"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Mamada de ${hora(e.ts)}">
        <div class="folha-topo"><h2>Mamada de ${hora(e.ts)}${notaAuto(e)}</h2>
          <button class="redondo" data-act="fechar-ver" aria-label="Fechar">✕</button></div>
        <div class="numeros"><div><b>${duracao(mam)}</b><span>no peito</span></div>
          ${terceiro}
          <div><b>${duracao(total)}</b><span>do início ao fim</span></div></div>
        <ul class="parciais">${itens.join("")}</ul>
        ${e.ml ? `<p class="detalhe">“Última mamada” e o aviso de ${num(this._s.snap.settings.feed_alert_hours, 1).replace(",0", "")} h contam a partir das ${hora(fimMam(e))}.</p>` : ""}
        <div class="folha-acoes">${e.ml ? `<button class="btn-sec" data-act="separar-mamada" data-v="${e.id}">Separar</button>` : `<button class="btn-sec" data-act="fechar-ver">Fechar</button>`}
          <button class="btn" data-act="corrigir-mamada" data-v="${e.id}">Corrigir</button></div>
      </div>`;
  }

  _folhaGrupo(g) {
    const ini = g[0], ult = g[g.length - 1];
    const peito = g.filter((e) => e.method !== "bottle").reduce((t, e) => t + durMam(e), 0);
    const ml = g.reduce((t, e) => t + (e.ml || 0), 0);
    const linhas = g.map((e, i) => {
      const pausa = i ? `<li class="pausa">intervalo · ${duracao(Math.max(0, e.ts - fimMam(g[i - 1])))}</li>` : "";
      const lado = e.method === "bottle" ? `<span class="lado mam">Mam</span>` : `<span class="lado">${LADO_CURTO[e.side] || "—"}</span>`;
      const quanto = e.method === "bottle" ? `${e.ml || "?"} ml` : `${duracao(durMam(e))}${e.ml ? ` + ${e.ml} ml` : ""}`;
      return `${pausa}<li class="parte-btn"><button data-act="ver-uma" data-v="${e.id}">${lado}<span class="h">${hora(e.ts)} – ${hora(fimMam(e))}</span><b>${quanto}</b>${svg("seta", 16)}</button></li>`;
    }).join("");
    return `<div class="veu" data-act="fechar-ver"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Mamada de ${hora(ini.ts)}">
        <div class="folha-topo"><h2>Mamada de ${hora(ini.ts)}</h2>
          <button class="redondo" data-act="fechar-ver" aria-label="Fechar">✕</button></div>
        <div class="numeros"><div><b>${duracao(peito)}</b><span>no peito</span></div>
          <div><b>${ml ? ml + " ml" : "—"}</b><span>mamadeira</span></div>
          <div><b>${duracao(fimMam(ult) - ini.ts)}</b><span>do início ao fim</span></div></div>
        <ul class="parciais">${linhas}</ul>
        <p class="detalhe">Voltou a mamar até 15 min depois: conta como uma mamada só. Toque numa parte para corrigir ou apagar.</p>
        <div class="folha-acoes"><button class="btn-sec" data-act="fechar-ver">Fechar</button></div>
      </div>`;
  }

  _folhaNota() {
    const e = this._s.eventos.find((x) => x.id === this._s.verNota);
    if (!e) return "";
    return `<div class="veu" data-act="fechar-nota"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Comentário da fralda">
        <div class="folha-topo"><h2>${FRALDA[e.diaper_type]} · ${dataCurta(e.ts)} às ${hora(e.ts)}</h2>
          <button class="redondo" data-act="fechar-nota" aria-label="Fechar">✕</button></div>
        <div class="lista-resumo">
          ${e.brand ? `<div class="linha"><span>Fralda</span><b>${esc(nomeFralda(e))}</b></div>` : ""}
          <div class="linha"><span>Vazou</span><b>${e.leaked ? "Sim" : "Não"}</b></div>
        </div>
        <blockquote class="nota-cheia">${svg("bandeira", 18)}<span>${esc(e.note || "")}</span></blockquote>
        <div class="folha-acoes"><button class="btn-sec" data-act="fechar-nota">Fechar</button><button class="btn" data-act="corrigir-nota" data-v="${e.id}">Corrigir</button></div>
      </div>`;
  }

  _botaoPassado(tipo) {
    return `<button class="link passado-link" data-act="passado-abrir" data-v="${tipo}">${svg("desfazer", 16)}Registrar o que já passou</button>`;
  }

  _folhaPassado() {
    const p = this._s.passado, agora = Date.now();
    const seg = (k, ops) => `<div class="segmentos" style="grid-template-columns: repeat(${ops.length}, minmax(0, 1fr))" role="group">${ops.map(([v, n]) =>
      `<button class="seg ${p[k] === v ? "on" : ""}" data-act="passado-op" data-v="${k}:${v}" aria-pressed="${p[k] === v}">${n}</button>`).join("")}</div>`;
    const max = paraInput(agora);
    let campos = "", titulo = "";
    if (p.tipo === "feed") {
      titulo = "Mamada que já passou";
      const mam = p.lado === "bottle";
      campos = `${seg("lado", [["left", "Esquerdo"], ["right", "Direito"], ["bottle", "Mamadeira"]])}
        <div class="form form2">
          <label class="campo inteiro"><span>Terminou às</span><input id="ps-fim" type="datetime-local" max="${max}" value="${paraInput(agora - 10 * MIN)}" /></label>
          <label class="campo"><span>Durou (min)</span><input id="ps-dur" type="text" inputmode="numeric" value="${mam ? "" : "15"}" placeholder="${mam ? "opcional" : ""}" /></label>
          <label class="campo"><span>Mamadeira (ml)</span><input id="ps-ml" type="text" inputmode="numeric" placeholder="${mam ? "ex.: 90" : "se teve"}" /></label>
        </div>`;
    } else if (p.tipo === "diaper") {
      titulo = "Troca que já passou";
      const ativos = this._modelos().filter((m) => m.active), atual = this._fraldaAtual();
      campos = `${seg("fralda", [["pee", "Xixi"], ["poop", "Cocô"], ["both", "Ambos"]])}
        <div class="form form2">
          <label class="campo inteiro"><span>Quando</span><input id="ps-ts" type="datetime-local" max="${max}" value="${paraInput(agora - 15 * MIN)}" /></label>
          ${ativos.length ? `<label class="campo inteiro"><span>Fralda</span><select id="ps-mod">${ativos.map((m) => `<option value="${m.id}" ${m.id === atual ? "selected" : ""}>${esc(nomeFralda(m))}</option>`).join("")}<option value="none" ${atual === "none" ? "selected" : ""}>Sem fralda</option></select></label>` : ""}
        </div>`;
    } else {
      titulo = "Sono que já passou";
      campos = `<div class="form form2">
          <label class="campo inteiro"><span>Dormiu</span><input id="ps-ts" type="datetime-local" max="${max}" value="${paraInput(agora - 90 * MIN)}" /></label>
          <label class="campo inteiro"><span>Acordou</span><input id="ps-fim" type="datetime-local" max="${max}" value="${paraInput(agora - 10 * MIN)}" /></label>
        </div>`;
    }
    return `<div class="veu" data-act="passado-fechar"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="${titulo}">
        <div class="folha-topo"><h2>${titulo}</h2><button class="redondo" data-act="passado-fechar" aria-label="Fechar">✕</button></div>
        ${campos}
        <p class="detalhe sem-topo">Para quando esqueceu de tocar na hora. Dá para corrigir ou apagar depois no histórico.</p>
        <div class="folha-acoes"><button class="btn-sec" data-act="passado-fechar">Cancelar</button><button class="btn" data-act="passado-salvar">Registrar</button></div>
      </div>`;
  }

  _salvarPassado() {
    const p = this._s.passado, v = (id) => this.shadowRoot.getElementById(id)?.value;
    const erro = (txt) => this._aviso(txt, null, true);
    const feito = (txt) => (r) => { this._s.passado = null; this._aviso(txt, { action: "delete_event", data: { id: r.id } }); };
    if (p.tipo === "feed") {
      const fim = deInput(v("ps-fim")), dur = lerNumero(v("ps-dur")), ml = lerNumero(v("ps-ml"));
      const mam = p.lado === "bottle";
      if (!fim) return erro("Informe quando terminou.");
      if (!mam && !(dur > 0)) return erro("Quantos minutos durou? Só o número.");
      if (mam && !(ml > 0)) return erro("Quantos ml de mamadeira?");
      if (Number.isNaN(ml) || Number.isNaN(dur)) return erro("Use só números.");
      const data = { method: mam ? "bottle" : "breast", side: mam ? null : p.lado, duration_seconds: Math.round((dur || 0) * 60), ml: ml || null, end: fim };
      this._acao("passado", "log_feed", data, feito(`✓ Mamada registrada às ${hora(fim)}`));
    } else if (p.tipo === "diaper") {
      const ts = deInput(v("ps-ts"));
      if (!ts) return erro("Informe quando foi a troca.");
      const data = { type: p.fralda, ts };
      if (v("ps-mod")) data.diaper_id = v("ps-mod");
      this._acao("passado", "log_diaper", data, feito(`✓ ${FRALDA[p.fralda]} registrado às ${hora(ts)}`));
    } else {
      const ts = deInput(v("ps-ts")), fim = deInput(v("ps-fim"));
      if (!ts || !fim) return erro("Informe quando dormiu e quando acordou.");
      if (fim <= ts) return erro("Acordou precisa ser depois de dormiu.");
      this._acao("passado", "log_sleep", { ts, end: fim }, feito(`✓ Sono de ${duracao(fim - ts)} registrado`));
    }
  }

  _folhaEdicao() {
    const e = this._s.edit;
    const titulo = { feed: "Mamada", diaper: "Fralda", sleep: "Sono", measure: "Medida", pump: "Bombeamento", med: "Remédio" }[e.type] || "Registro";
    const sel = (id, opcoes, atual) => `<select id="${id}">${opcoes.map(([v, n]) => `<option value="${v}" ${String(atual) === String(v) ? "selected" : ""}>${n}</option>`).join("")}</select>`;
    let campos = `<label class="campo inteiro"><span>${e.type === "sleep" ? "Dormiu" : e.type === "feed" ? "Começou" : "Quando"}</span><input id="e-ini" type="datetime-local" value="${paraInput(e.ts)}" /></label>`;
    if (e.type === "feed") {
      campos += `<label class="campo"><span>${e.parts ? "Mamando (min)" : "Duração (min)"}</span><input id="e-dur" type="text" inputmode="decimal" value="${num(durMam(e) / MIN, 0)}" /></label>
        <label class="campo"><span>Tipo</span>${sel("e-met", [["breast", "Peito"], ["bottle", "Mamadeira"], ["mixed", "Misto"]], e.method || "breast")}</label>
        <label class="campo"><span>Lado</span>${sel("e-lado", [["left", "Esquerdo"], ["right", "Direito"], ["", "—"]], e.side || "")}</label>
        <label class="campo"><span>Mamadeira (ml)</span><input id="e-ml" type="text" inputmode="numeric" value="${e.ml ?? ""}" /></label>
        ${e.ml_ts && e.method !== "bottle" ? `<label class="campo inteiro"><span>Mamadeira às</span><input id="e-mlts" type="datetime-local" value="${paraInput(e.ml_ts)}" /></label>
        <p class="detalhe inteiro sem-topo">A próxima mamada conta a partir do que terminou por último: o peito ou a mamadeira. Se mudar só a duração, a mamadeira anda junto.</p>` : ""}
        ${e.parts ? `<p class="detalhe inteiro sem-topo">Tem ${e.parts.length} parciais. Mudar a hora leva todas junto; mudar os minutos junta tudo num bloco só.</p>` : ""}`;
    } else if (e.type === "sleep") {
      campos += `<label class="campo inteiro"><span>Acordou</span><input id="e-fim" type="datetime-local" value="${paraInput(e.end)}" /></label>`;
    } else if (e.type === "diaper") {
      campos += `<label class="campo"><span>Tipo</span>${sel("e-tipo", [["pee", "Xixi"], ["poop", "Cocô"], ["both", "Ambos"]], e.diaper_type)}</label>`;
      const ops = this._modelos().filter((m) => m.active || m.id === e.diaper_id).map((m) => [m.id, nomeFralda(m)]);
      const atualM = e.diaper_id || (e.no_diaper ? "none" : "");  // antes o "—" tinha valor vazio: numa troca sem marcação, escolher "—" não mudava nada
      if (ops.length || e.diaper_id || e.no_diaper) campos += `<label class="campo"><span>Fralda</span>${sel("e-modelo", [...(atualM ? [] : [["", "Escolha…"]]), ["none", "Sem fralda"], ...ops], atualM)}</label>`;
      campos += `<label class="check inteiro"><input type="checkbox" id="e-vazou" ${e.leaked ? "checked" : ""} /><span>Vazou</span></label>
        <label class="campo inteiro"><span>Comentário</span><textarea id="e-coment" maxlength="300" rows="3" placeholder="Algo para lembrar ou mostrar ao pediatra">${esc(e.note || "")}</textarea></label>`;
    } else if (e.type === "measure") {
      campos += `<label class="campo"><span>Peso (kg)</span><input id="e-peso" type="text" inputmode="decimal" value="${e.weight != null ? num(e.weight, 2) : ""}" /></label>
        <label class="campo"><span>Altura (cm)</span><input id="e-alt" type="text" inputmode="decimal" value="${e.height != null ? num(e.height, 1) : ""}" /></label>`;
    } else if (e.type === "med") {
      campos += `<label class="campo inteiro"><span>Remédio</span><input id="e-nome" type="text" maxlength="40" value="${esc(e.name)}" /></label>
        <label class="campo"><span>Quantidade</span><input id="e-dose" type="text" inputmode="decimal" value="${esc(String(e.dose).replace(".", ","))}" /></label>
        <label class="campo"><span>Unidade</span>${sel("e-un", Object.keys(UNIDADES).map((u) => [u, u]), e.unit)}</label>`;
    } else if (e.type === "pump") {
      campos += `<label class="campo"><span>Lado</span>${sel("e-lado", [["left", "Esquerdo"], ["right", "Direito"]], e.side)}</label>`;
    }
    const apagando = this._s.apagar === e.id;
    return `<div class="veu" data-act="fechar-edicao"></div>
      <div class="folha" role="dialog" aria-modal="true" aria-label="Corrigir ${titulo}">
        <div class="folha-topo"><h2>Corrigir ${titulo.toLowerCase()}</h2>
          <button class="redondo" data-act="fechar-edicao" aria-label="Fechar">✕</button></div>
        <div class="form">${campos}</div>
        <div class="folha-acoes">
          ${apagando
            ? `<button class="btn-sec" data-act="nao-apagar">Não apagar</button><button class="btn-perigo" data-act="apagar" data-v="${e.id}">Confirmar apagar</button>`
            : `<button class="btn-sec perigo-txt" data-act="pedir-apagar" data-v="${e.id}">Apagar</button><button class="btn" data-act="salvar-edicao">Salvar</button>`}
        </div>
      </div>`;
  }
}

const ESTILO = `
  :host { display: block; }
  * { box-sizing: border-box; }
  button { font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
  button:focus-visible, input:focus-visible, select:focus-visible { outline: 3px solid var(--cb-acento); outline-offset: 2px; }
  .app { position: relative; background: var(--cb-fundo); color: var(--cb-texto); display: flex; flex-direction: column;
         font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, system-ui, -apple-system, Roboto, sans-serif)); }
  .app.tela-cheia { min-height: calc(100vh - var(--header-height, 56px)); }
  :host([painel]) .app.tela-cheia { min-height: 100vh; min-height: 100dvh; }
  :host([painel][largo]) .app > nav { top: 0; height: 100vh; height: 100dvh; }
  .topo-txt { flex: 1; min-width: 0; }
  .menu-ha { margin-right: -4px; }
  .faixa-dev { padding: 6px 12px; text-align: center; font-size: 13px; font-weight: 700; letter-spacing: .2px;
               background: repeating-linear-gradient(135deg, #7a4f00 0 12px, #6a4400 12px 24px); color: #fff; }
  .conteudo { flex: 1; width: 100%; max-width: 680px; margin: 0 auto; padding: 16px 16px 24px; display: flex; flex-direction: column; gap: 16px; }
  .topo { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 48px; }
  h1 { margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.3px; }
  .sub { margin: 2px 0 0; font-size: 14px; color: var(--cb-texto2); }
  h2 { margin: 0; font-size: 13px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; color: var(--cb-texto2); }
  h3 { margin: 0 0 10px; font-size: 16px; font-weight: 700; }
  section { display: flex; flex-direction: column; gap: 10px; }
  .redondo { width: 44px; height: 44px; flex: none; border-radius: 22px; border: 1px solid var(--cb-linha); background: var(--cb-cartao);
             color: var(--cb-texto2); display: flex; align-items: center; justify-content: center; font-size: 18px; }
  .redondo.ativo { color: var(--cb-acento); border-color: var(--cb-acento); }
  .botoes-topo { display: flex; gap: 8px; flex: none; }
  .lampada.acesa { color: var(--cb-fralda); }  /* acesa = ícone mostarda; sem bloco amarelo no topo */
  .so-largo, nav .so-largo { display: none; }
  .grade2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .grade3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }
  .grande { position: relative; min-height: 112px; border-radius: 22px; border: 1px solid var(--cb-linha); background: var(--cb-cartao);
            color: var(--cb-texto); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; }
  .grande.sug { border: 2px solid var(--cb-acento); }
  .grande.on { border: 0; background: var(--cb-acento); color: var(--cb-sobre-acento); }
  .grande .rot { font-size: 13px; font-weight: 600; opacity: 0.85; }
  .grande .valor { font-size: 26px; font-weight: 700; font-variant-numeric: tabular-nums; }
  /* Selo em cima da borda do botão: não cobre o "Mamar". */
  .selo { position: absolute; top: -11px; left: 50%; transform: translateX(-50%); white-space: nowrap; font-size: 11px; font-weight: 700;
          padding: 3px 10px; border-radius: 10px; background: var(--cb-acento); color: var(--cb-sobre-acento); }
  .medio { min-height: 64px; border-radius: 18px; border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-texto);
           display: flex; align-items: center; justify-content: center; gap: 6px; font-size: 16px; font-weight: 700; }
  .medio svg { color: var(--cb-mamada); }
  .fralda svg { color: var(--cb-fralda); }
  .medio:active, .grande:active, .sono-btn:active { transform: scale(0.98); }
  .sono-btn { min-height: 60px; width: 100%; border-radius: 18px; border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-sono);
              display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .sono-btn.on { border: 0; background: var(--cb-sono); color: var(--cb-fundo); }
  .alerta { display: flex; gap: 10px; align-items: center; padding: 12px 14px; border-radius: 16px; background: var(--cb-mamada-suave);
            color: var(--cb-texto); font-size: 15px; font-weight: 600; }
  .alerta svg { color: var(--cb-mamada); flex: none; }
  .lista-resumo, .caixa { border-radius: 20px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); }
  .lista-resumo { padding: 4px 16px; }
  .caixa { padding: 16px; }
  .linha { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: 44px; border-bottom: 1px solid var(--cb-linha); font-size: 15px; }
  .linha:last-child { border-bottom: 0; }
  .linha span { color: var(--cb-texto2); flex: none; }
  .linha b { text-align: right; }
  .segmentos { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; padding: 4px; border-radius: 16px; background: var(--cb-cartao2); }
  .seg { min-height: 44px; border: 0; border-radius: 12px; background: transparent; color: var(--cb-texto2); font-size: 15px; font-weight: 700; }
  .seg.on { background: var(--cb-cartao); color: var(--cb-acento); box-shadow: 0 1px 2px rgba(0,0,0,0.08); }
  .chips { display: flex; gap: 8px; overflow-x: auto; padding: 2px 0; scrollbar-width: none; }
  .chips::-webkit-scrollbar { display: none; }
  .chips.quebra { flex-wrap: wrap; overflow: visible; }
  .chip.remedio { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; color: var(--cb-remedio); background: var(--cb-remedio-suave); border-color: transparent; font-weight: 600; }
  .titulo-bloco { margin-top: 8px; }
  .grande.pausada { border: 2px dashed var(--cb-acento); background: var(--cb-acento-suave); color: var(--cb-acento); }
  .grande.pausada .valor { opacity: .8; }
  .btn-sec.pausar, .barra-pausa .btn, .barra-pausa .btn-sec { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
  .barra-pausa { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .parada { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-radius: 16px; background: var(--cb-cartao2); font-size: 15px; }
  .parada b { font-variant-numeric: tabular-nums; }
  .parciais { list-style: none; margin: 0; padding: 0; }
  .parciais li { display: flex; align-items: center; gap: 12px; min-height: 48px; border-bottom: 1px solid var(--cb-linha); font-size: 15px; font-variant-numeric: tabular-nums; }
  .parciais li:last-child { border-bottom: 0; }
  .parciais .lado { width: 30px; height: 30px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 800; color: var(--cb-mamada); background: var(--cb-mamada-suave); flex: none; }
  .parciais .h { flex: 1; }
  .parciais li.pausa { min-height: 34px; color: var(--cb-texto2); font-size: 13px; font-style: italic; padding-left: 42px; }
  .nota { display: inline-block; font-size: 12px; font-weight: 700; font-style: normal; color: var(--cb-mamada); background: var(--cb-mamada-suave); border-radius: 8px; padding: 1px 6px; white-space: nowrap; }
  .txt-btn { border: 0; background: transparent; color: inherit; text-align: left; padding: 6px 0; min-height: 44px; cursor: pointer; }
  .linha-btn { width: 100%; border: 0; border-bottom: 1px solid var(--cb-linha); background: transparent; color: inherit; font: inherit; font-size: 15px; padding: 0; text-align: left; cursor: pointer; }
  .linha-btn { min-height: 56px; }
  .linha-btn b small { display: block; margin-top: 2px; font-size: 13px; font-weight: 500; color: var(--cb-texto2); }
  .topo-bloco { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .btn-sec.mini.novo { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; }
  .rems { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .rem { border-radius: 16px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); padding: 6px 8px 6px 12px; }
  .rem.aberto { border-color: var(--cb-remedio); }
  .rem-topo { display: flex; align-items: center; gap: 8px; }
  .rem-nome { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; border: 0; background: transparent; color: inherit; text-align: left; padding: 4px 0; min-height: 52px; }
  .rem .btn.mini { flex: none; min-height: 44px; padding: 0 18px; font-size: 15px; background: transparent; color: var(--cb-acento); border: 1.5px solid var(--cb-acento); }
  .rem-hist { list-style: none; margin: 6px 0 0; padding: 0; border-top: 1px solid var(--cb-linha); }
  .rem-hist li { display: flex; align-items: center; gap: 12px; min-height: 48px; border-bottom: 1px solid var(--cb-linha); font-size: 15px; font-variant-numeric: tabular-nums; }
  .rem-hist li:last-child { border-bottom: 0; }
  .rem-hist li span { flex: 1; color: var(--cb-texto2); }
  .link.mais { min-height: 44px; padding: 0 0 4px; }
  .rem-dar { display: flex; flex-direction: column; gap: 10px; padding: 8px 4px 6px 0; }
  .linha .duas { display: flex; flex-direction: column; gap: 2px; }
  .linha .duas small { font-size: 13px; color: var(--cb-texto2); }
  .detalhe.sem-topo { margin-top: 0; }
  .segmentos.dois { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .chip { flex: none; min-height: 44px; padding: 0 14px; border-radius: 20px; border: 1px solid var(--cb-linha); background: var(--cb-cartao);
          color: var(--cb-texto); font-size: 14px; font-weight: 600; }
  .chip-cal { min-width: 48px; padding: 0 12px; font-size: 18px; }
  .periodo-nav { display: flex; align-items: center; gap: 8px; margin-top: 10px; }
  .periodo-nav .redondo:first-child svg { transform: rotate(180deg); }
  .periodo-nav .redondo:disabled { opacity: 0.35; }
  .periodo-rotulo { flex: 1; min-width: 0; min-height: 44px; border: 0; background: none; padding: 0 4px; font: inherit; font-weight: 600;
           color: var(--cb-acento); text-align: center; }
  .periodo-nav.so-rotulo .periodo-rotulo { text-align: left; }
  .cal-topo { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .cal-topo b { font-size: 16px; }
  .cal-topo .redondo:first-child svg { transform: rotate(180deg); }
  .cal-topo .redondo:disabled { opacity: 0.35; }
  .cal-grade { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); row-gap: 4px; margin-top: 10px; text-align: center; }
  .cal-grade i { font-style: normal; font-size: 12px; font-weight: 600; color: var(--cb-texto-2, var(--cb-texto)); opacity: 0.7; padding: 4px 0; }
  .cal-dia { position: relative; min-height: 44px; border: 0; background: none; font: inherit; font-size: 15px; color: var(--cb-texto); }
  .cal-dia:disabled { opacity: 0.3; }
  .cal-dia.hoje { font-weight: 800; color: var(--cb-acento); }
  .cal-dia.tem::after { content: ""; position: absolute; left: 50%; bottom: 6px; width: 5px; height: 5px; margin-left: -2.5px; border-radius: 50%; background: var(--cb-acento); opacity: 0.6; }
  .cal-dia.sel { background: var(--cb-acento-suave); }
  .cal-dia.ini { border-radius: 22px 0 0 22px; }
  .cal-dia.fim { border-radius: 0 22px 22px 0; }
  .cal-dia.ini.fim { border-radius: 22px; }
  .cal-dia.ini, .cal-dia.fim { background: var(--cb-acento); color: var(--cb-sobre-acento); font-weight: 700; }
  .cal-dia.ini::after, .cal-dia.fim::after { background: var(--cb-sobre-acento); }
  .cal-escolha { margin: 0; text-align: center; font-weight: 600; }
  .cal-escolha small { display: block; font-weight: 400; opacity: 0.75; margin-top: 2px; }
  .chip.on { background: var(--cb-acento); border-color: var(--cb-acento); color: var(--cb-sobre-acento); }
  .numeros { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 8px; }
  .numeros div { display: flex; flex-direction: column; gap: 2px; }
  .numeros b { font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .numeros span { font-size: 13px; color: var(--cb-texto2); }
  .detalhe { margin: 10px 0 0; font-size: 14px; color: var(--cb-texto2); }
  .regs { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .reg { display: flex; align-items: center; gap: 12px; padding: 8px 8px 8px 12px; border-radius: 16px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); min-height: 60px; }
  .reg.confirmar { justify-content: space-between; font-weight: 600; }
  .regs { gap: 0; border: 1px solid var(--cb-linha); border-radius: 16px; background: var(--cb-cartao); overflow: hidden; }
  .regs > .reg { border: 0; border-radius: 0; background: transparent; }
  .regs > li:not(:first-child) { border-top: 1px solid var(--cb-linha); }
  .regs > .sep-longo { padding: 6px 12px; background: var(--cb-mamada-suave); }
  .regs > .dia-res > button { border: 0; border-radius: 0; background: transparent; min-height: 60px; }
  .regs > .dia-res.aberto > button { background: var(--cb-cartao2); box-shadow: inset 3px 0 0 var(--cb-acento); }
  .modelo .btn-sec.mini { min-height: 44px; }
  .marca { flex: none; width: 40px; height: 40px; border-radius: 12px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .txt b { font-size: 16px; font-variant-numeric: tabular-nums; }
  .txt span { font-size: 13px; color: var(--cb-texto2); }
  .acoes { display: flex; gap: 4px; flex: none; }
  .icone { width: 44px; height: 44px; border: 0; border-radius: 12px; background: transparent; color: var(--cb-texto2); display: flex; align-items: center; justify-content: center; }
  .form { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; align-items: end; }
  .form2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .inteiro { grid-column: 1 / -1; }
  .linha-form { display: flex; gap: 10px; align-items: flex-end; }
  .linha-form .campo { flex: 1; }
  .campo { display: flex; flex-direction: column; gap: 6px; min-width: 0; font-size: 13px; font-weight: 600; color: var(--cb-texto2); }
  textarea { width: 100%; min-width: 0; padding: 10px 12px; border-radius: 12px; border: 1px solid var(--cb-linha); background: var(--cb-cartao2);
             color: var(--cb-texto); font: inherit; font-size: 16px; resize: vertical; }
  .linha-opcoes { display: flex; flex-wrap: wrap; gap: 8px; }
  .perguntas .txt b { font-variant-numeric: normal; white-space: normal; overflow-wrap: anywhere; line-height: 1.35; }
  .perguntas .txt .resp { color: var(--cb-texto); font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .perguntas, .q-lista { margin-top: 10px; }
  .vacinas { margin-top: 8px; }
  .vac-grupo { margin: 10px 0 4px; }
  .vac-grupo h4, .vac-titulo { margin: 0 0 6px; font-size: 13px; font-weight: 600; color: var(--cb-texto2); }
  .vac-titulo { margin-top: 16px; }
  .chip.vac-feita { opacity: .75; cursor: default; }
  .chip.vac-feita small { font-size: 11px; margin-left: 4px; }
  #vacinas .form { margin-top: 12px; }
  .vac-anotar { margin: 10px 0 6px; padding: 12px; border-radius: 14px; background: var(--cb-acento-suave); display: grid; gap: 8px; }
  .vac-anotar .folha-acoes { margin-top: 2px; }
  .vacinas .reg.editando .form { margin-bottom: 8px; }
  .reg.pergunta { align-items: flex-start; padding-top: 12px; padding-bottom: 12px; }
  .reg.pergunta .acoes { margin-top: -6px; }
  .bola { flex: none; width: 24px; height: 24px; margin-top: 1px; border-radius: 12px; border: 2px solid var(--cb-acento);
          display: inline-flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 800; }
  .bola.ok { background: var(--cb-acento); color: var(--cb-sobre-acento); }
  .reg.editando { display: block; padding: 12px; }
  .form-pergunta { display: flex; flex-direction: column; gap: 10px; }
  .form-pergunta .folha-acoes { margin-top: 0; }
  .consulta-dia { margin: 16px 0 0; font-size: 14px; color: var(--cb-texto2); }
  .q-lista { list-style: none; padding: 0; margin: 10px 0 0; display: flex; flex-direction: column; gap: 10px; }
  .q-cartao { padding: 14px; border-radius: 18px; background: var(--cb-cartao); border: 1px solid var(--cb-linha);
              display: flex; flex-direction: column; gap: 10px; }
  .q-cartao > b, .q-topo b { font-size: 17px; line-height: 1.35; overflow-wrap: anywhere; }
  .q-cartao .btn-sec { align-self: flex-start; }
  .q-cartao.feita { background: var(--cb-acento-suave); border-color: transparent; }
  .q-cartao .link { align-self: flex-start; min-height: 36px; }
  .q-topo { display: flex; align-items: center; gap: 10px; }
  .q-topo small { margin-left: auto; font-size: 13px; color: var(--cb-texto2); flex: none; }
  .q-topo svg { flex: none; color: var(--cb-acento); }
  .q-cartao .resp { margin: 0; font-size: 15px; line-height: 1.45; white-space: pre-wrap; overflow-wrap: anywhere; }
  .q-cartao.q-nota b { font-size: 15px; }
  .caixa.outra { margin-top: 12px; }
  .btn svg { flex: none; }
  .btn.com-icone { display: inline-flex; align-items: center; justify-content: center; gap: 8px; }
  .mamar3 .grande { min-height: 104px; padding: 0 6px; }
  .mamar3 .grande .valor { font-size: clamp(16px, 4.9vw, 19px); }
  .grande.mamadeira .rot svg { color: var(--cb-mamada); }
  .faixa-compl { margin-top: 12px; padding: 12px; border-radius: 20px; background: var(--cb-mamada-suave); border: 1px solid var(--cb-linha);
                 display: flex; flex-direction: column; gap: 10px; color: var(--cb-texto); }
  .faixa-compl .ok-bola { background: var(--cb-mamada); }
  .faixa-compl .pq { font-size: 15px; }
  .faixa-compl .chip { background: var(--cb-cartao); }
  .faixa-compl .dica { font-size: 13px; color: var(--cb-texto2); }
  .marca-dupla { font-size: 12px; letter-spacing: -0.02em; }
  .parciais .parte-btn { padding: 0; }
  .parciais .parte-btn button { all: unset; box-sizing: border-box; width: 100%; min-height: 48px; display: flex; align-items: center; gap: 10px; cursor: pointer; }
  .parciais .parte-btn button .h { flex: 1; }
  .parciais .parte-btn button svg { color: var(--cb-texto2); }
  .parciais .parte-btn button:focus-visible { outline: 2px solid var(--cb-acento); outline-offset: 2px; border-radius: 8px; }
  .arroto-linha { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; color: var(--cb-texto2); }
  .arroto-tempo { font-size: 20px; font-weight: 700; color: var(--cb-texto); font-variant-numeric: tabular-nums; }
  .arroto-tempo small { font-size: 13px; font-weight: 600; color: var(--cb-texto2); }
  .arroto { margin-top: 12px; padding: 12px 14px; border-radius: 20px; background: var(--cb-mamada-suave); border: 1px solid var(--cb-linha);
            display: flex; flex-direction: column; gap: 8px; }
  .arroto-topo { display: flex; justify-content: space-between; align-items: center; font-size: 15px; font-weight: 700; }
  .arroto-topo > span { display: flex; align-items: center; gap: 6px; }
  .arroto-topo > span svg { display: none; color: var(--cb-mamada); }
  .arroto.ok .arroto-topo > span svg { display: inline; }
  .arroto-barra { height: 8px; border-radius: 4px; background: var(--cb-cartao); overflow: hidden; }
  .arroto-barra i { display: block; height: 100%; width: 0; border-radius: 4px; background: var(--cb-mamada); transition: width .9s linear; }
  .arroto .dica { font-size: 13px; color: var(--cb-texto2); }
  /* Meta do arroto cumprida: o cartão sai do caminho (fundo neutro, barra discreta). */
  .arroto.ok { background: var(--cb-cartao); }
  .arroto.ok .arroto-barra { background: var(--cb-cartao2); }
  .arroto.ok .arroto-barra i { background: var(--cb-texto2); opacity: .45; }
  .pergunta-junto { margin-top: 14px; padding: 14px; border-radius: 16px; background: var(--cb-acento-suave); display: flex; flex-direction: column; gap: 8px; font-size: 15px; color: var(--cb-texto); }
  .pergunta-junto small { font-size: 13px; color: var(--cb-texto2); }
  .pergunta-junto .folha-acoes { margin-top: 4px; }
  .longos { display: flex; gap: 10px; align-items: flex-start; margin-top: 12px; padding: 10px 12px; border-radius: 14px;
            background: var(--cb-mamada-suave); color: var(--cb-texto); }
  .longos svg { color: var(--cb-mamada); flex: none; margin-top: 2px; }
  .longos span { display: flex; flex-direction: column; gap: 2px; }
  .longos b { font-size: 15px; }
  .longos small { font-size: 13px; color: var(--cb-texto2); }
  .sep-longo { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 700; color: var(--cb-mamada); padding: 0 8px; }
  .sep-longo::before, .sep-longo::after { content: ""; flex: 1; border-top: 2px dashed var(--cb-mamada); opacity: .45; }
  .tag-ml { font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: var(--cb-acento-suave); color: var(--cb-acento); vertical-align: 2px; margin-left: 4px; }
  .parciais .lado.mam { width: auto; padding: 0 6px; }
  .parciais li.fim { font-weight: 700; padding-left: 42px; }
  .fralda-grande .medio { min-height: 96px; flex-direction: column; gap: 6px; font-size: 17px; border-radius: 22px; }
  .chip-sem { min-width: 48px; font-weight: 700; }
  .estoque-linha { display: flex; align-items: center; gap: 8px; width: 100%; margin: 10px 0 0; padding: 10px 12px; border-radius: 14px;
    border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-texto2); font: inherit; font-size: 14px; text-align: left; }
  button.estoque-linha { cursor: pointer; min-height: 44px; }
  .estoque-linha b { color: var(--cb-texto); font-variant-numeric: tabular-nums; }
  .estoque-linha.baixo { background: var(--cb-mamada-suave); border-color: transparent; color: var(--cb-texto); font-weight: 600; }
  .estoque-linha.baixo svg { flex: none; color: var(--cb-mamada); }
  .lista-est { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; }
  .est { padding: 14px 16px; border-radius: 20px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); }
  .est.aberto { border-color: var(--cb-fralda); }
  .est-topo { display: flex; align-items: center; gap: 12px; }
  .est-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .est-txt small { font-size: 13px; color: var(--cb-texto2); }
  .est-num { flex: none; font-size: 30px; line-height: 1; font-variant-numeric: tabular-nums; color: var(--cb-texto); }
  .est-num.baixo { color: var(--cb-mamada); }
  .est-num.vazio { color: var(--cb-texto2); }
  .est-acoes { display: flex; gap: 8px; margin-top: 8px; }
  .est-abrir { width: 100%; margin-top: 12px; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .est-pac { margin-top: 10px; font-size: 13.5px; line-height: 1.45; }
  .est-soma { border: 0; margin: 0; padding: 0; display: grid; gap: 6px; font-size: 13.5px; }
  .est-soma legend { padding: 0; margin-bottom: 4px; font-weight: 600; }
  .est-soma label { display: flex; align-items: center; gap: 8px; min-height: 36px; }
  .est-pac p { margin: 2px 0; }
  .est-hist summary { cursor: pointer; margin-top: 6px; color: var(--cb-acc, inherit); min-height: 44px; display: flex; align-items: center; }
  .est-hist ul { list-style: none; margin: 4px 0 0; padding: 0; }
  .est-hist li { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 4px 0; border-top: 1px solid rgba(127, 127, 127, .2); font-size: 12.5px; }
  .est-hist .mini-x { width: 44px; height: 44px; flex: none; font-size: 12px; }
  .est-acoes .btn-sec { flex: 1; min-height: 44px; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
  .est-acoes .icone { flex: none; }
  .lista-est + .rodape { margin: 10px 0 14px; }
  .est-form { margin-top: 12px; display: grid; gap: 10px; }
  .est-form .folha-acoes { margin-top: 0; }
  .usadas { margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--cb-linha); font-size: 14px; color: var(--cb-texto2); }
  .usadas p { margin: 0 0 4px; }
  .usadas .link, .mais-lista { font-size: 14px; }
  .dia-res { list-style: none; }
  .dia-res > button { width: 100%; display: grid; grid-template-columns: 64px 1fr auto; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 16px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); color: inherit; font: inherit; text-align: left; cursor: pointer; min-height: 56px; }
  .dia-res.aberto > button { border-color: var(--cb-acento); }
  .dia-d, .dia-n { display: flex; flex-direction: column; line-height: 1.25; }
  .dia-d b { font-variant-numeric: tabular-nums; }
  .dia-d small, .dia-n small { color: var(--cb-texto2); font-size: 12.5px; }
  .dia-s { color: var(--cb-texto2); font-size: 18px; }
  .mais-lista { display: block; margin: 10px auto 0; }
  .usadas b { color: var(--cb-texto); font-variant-numeric: tabular-nums; }
  .fralda-linha { display: flex; align-items: center; gap: 10px; margin-top: 12px; min-width: 0; }
  .fralda-linha > span { flex: none; font-size: 13px; font-weight: 600; color: var(--cb-texto2); }
  .fralda-linha .chips { flex: 1; min-width: 0; }
  .faixa-ok { margin-top: 12px; padding: 12px; border-radius: 20px; background: var(--cb-fralda-suave); border: 1px solid var(--cb-linha);
              display: flex; flex-direction: column; gap: 10px; color: var(--cb-texto); }
  .faixa-topo { display: flex; align-items: center; gap: 10px; }
  .ok-bola { flex: none; width: 32px; height: 32px; border-radius: 16px; background: var(--cb-fralda); color: var(--cb-fundo);
             display: flex; align-items: center; justify-content: center; font-weight: 800; }
  .faixa-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .faixa-txt small { font-size: 13px; color: var(--cb-texto2); }
  .faixa-ok .vazou-btn { background: var(--cb-cartao); }
  .faixa-ok .vazou-btn.coment.on { background: var(--cb-acento-suave); border-color: var(--cb-acento); color: var(--cb-acento); }
  .faixa-ok .folha-acoes { margin-top: 0; }
  .linha-opcoes.duas { display: grid; grid-template-columns: 1fr 1fr; }
  .linha-opcoes.duas .vazou-btn { justify-content: center; padding: 0 10px; }
  .link.desfazer { flex: none; display: inline-flex; align-items: center; gap: 4px; min-height: 44px; padding: 0 6px; text-decoration: none; }
  .num-filtro { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .num-btn { min-width: 0; min-height: 64px; padding: 8px 4px; border-radius: 14px; border: 1px solid transparent; background: transparent; color: var(--cb-texto);
             display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; font: inherit; }
  .num-btn b { display: inline-flex; align-items: center; gap: 3px; font-size: 22px; font-weight: 700; font-variant-numeric: tabular-nums; }
  .num-btn b svg { color: var(--cb-acento); }
  .num-btn span { font-size: 12px; color: var(--cb-texto2); text-align: center; }
  .num-btn.on { background: var(--cb-acento-suave); border-color: var(--cb-acento); }
  .num-btn.on span, .num-btn.on b { color: var(--cb-acento); }
  .filtrando { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 10px 0 0; padding: 8px 14px; border-radius: 14px;
               background: var(--cb-acento-suave); color: var(--cb-texto); font-size: 14px; }
  .filtrando .link { min-height: 36px; flex: none; }
  #hist-fraldas .chips + .chips { margin-top: 8px; }
  #hist-fraldas .caixa { margin-top: 10px; }
  #hist-fraldas .regs { margin-top: 10px; }
  .bandeira-btn { color: var(--cb-acento); background: var(--cb-acento-suave); }
  button.linha.comp { width: 100%; border: 0; border-bottom: 1px solid var(--cb-linha); background: transparent; color: inherit; font: inherit; text-align: left; }
  button.linha.comp:last-child { border-bottom: 0; }
  button.linha.comp.on b { color: var(--cb-acento); }
  .nota-cheia { margin: 14px 0 0; padding: 14px; border-radius: 16px; background: var(--cb-acento-suave); display: flex; gap: 10px; align-items: flex-start;
                font-size: 16px; line-height: 1.45; overflow-wrap: anywhere; white-space: pre-wrap; }
  .nota-cheia svg { flex: none; color: var(--cb-acento); margin-top: 2px; }
  input, select { min-height: 48px; width: 100%; min-width: 0; max-width: 100%; padding: 0 12px; border-radius: 12px; border: 1px solid var(--cb-linha); background: var(--cb-cartao2);
                  color: var(--cb-texto); font: inherit; font-size: 16px; }
  /* iPhone: data e hora vêm com largura e centralização próprias; aqui ficam
     iguais aos outros campos (mesma altura, texto à esquerda, sem transbordar). */
  input[type="date"], input[type="datetime-local"] { -webkit-appearance: none; appearance: none; display: block; height: 48px; line-height: 46px; text-align: left; }
  input::-webkit-date-and-time-value { text-align: left; margin: 0; }
  input::-webkit-datetime-edit { padding: 0; }
  .btn, .btn-sec, .btn-perigo { min-height: 48px; padding: 0 18px; border-radius: 14px; font-size: 16px; font-weight: 700; }
  .btn { border: 0; background: var(--cb-acento); color: var(--cb-sobre-acento); }
  .btn-sec { border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-texto); }
  .btn-perigo { border: 0; background: var(--cb-erro); color: var(--cb-fundo); }
  .largo { width: 100%; margin-top: 12px; }
  .cores { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .cor { min-height: 52px; border-radius: 14px; border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-texto);
         display: flex; align-items: center; gap: 10px; padding: 0 14px; font-size: 15px; font-weight: 700; }
  .cor.on { border: 2px solid var(--cb-texto); }
  .tema-op { min-height: 60px; padding: 8px 14px; text-align: left; }
  .tema-op .txt b { font-size: 15px; }
  .tema-op .txt span { font-weight: 500; }
  .duas-col, .col { display: flex; flex-direction: column; gap: 16px; }
  section.col { gap: 10px; }
  .bola { width: 22px; height: 22px; border-radius: 11px; flex: none; }
  .grafico { width: 100%; height: auto; margin-top: 12px; }
  .eixo { font-size: 11px; fill: var(--cb-texto2); }
  .vazio { margin: 12px 0; color: var(--cb-texto2); font-size: 15px; text-align: center; }
  .erro-box { padding: 20px; border-radius: 20px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); display: flex; flex-direction: column; gap: 12px; }
  .rodape { margin: 4px 0 0; text-align: center; font-size: 12px; color: var(--cb-texto2); }
  .rodape.esq { text-align: left; }
  .chips.quebra { flex-wrap: wrap; overflow: visible; }
  .vazou-btn { align-self: flex-start; min-height: 44px; display: inline-flex; align-items: center; gap: 10px; padding: 0 16px 0 10px; border-radius: 22px;
               border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-texto); font-size: 15px; font-weight: 700; }
  .vazou-btn .caixinha { width: 22px; height: 22px; border-radius: 7px; border: 2px solid var(--cb-texto2); display: inline-flex; align-items: center; justify-content: center; font-size: 14px; }
  .vazou-btn.on { background: var(--cb-mamada-suave); border-color: var(--cb-mamada); }
  .vazou-btn.on .caixinha { background: var(--cb-mamada); border-color: var(--cb-mamada); color: var(--cb-fundo); }
  .compra-cf { border: 1.5px solid var(--cb-acento); border-radius: 18px; padding: 14px; background: var(--cb-cartao); display: grid; gap: 6px; }
  .cf-etqs { display: flex; gap: 6px; }
  .etq-cf, .etq-teste, .etq-man { display: inline-block; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 8px; vertical-align: 1px; }
  .etq-cf { background: #e0f1e9; color: #0d6b4f; } .etq-teste { background: #f6efd9; color: #8a6a12; } .etq-man { background: var(--cb-linha); color: var(--cb-texto2); }
  .cf-tit { font-size: 17px; } .cf-sub { color: var(--cb-texto2); font-size: 13.5px; }
  .cf-qtd { display: flex; align-items: center; gap: 10px; background: var(--cb-fundo, transparent); border: 1px solid var(--cb-linha); border-radius: 14px; padding: 8px 10px; margin: 4px 0; }
  .cf-qtd > b { font-size: 18px; min-width: 22px; text-align: center; } .cf-qtd > span { flex: 1; color: var(--cb-texto2); font-size: 13.5px; }
  .cf-mm { width: 36px; height: 36px; border-radius: 50%; border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-acento); font-size: 20px; cursor: pointer; }
  .cf-hist { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--cb-linha); }
  .cf-h { margin: 0 0 8px; } .cf-bloco h4 { margin: 10px 0 4px; font-size: 14px; }
  .cf-trazer { border: 1px dashed #0d6b4f; border-radius: 14px; padding: 12px; display: grid; gap: 6px; margin-bottom: 8px; }
  .cf-lista { list-style: none; margin: 0; padding: 0; }
  .cf-li { display: grid; grid-template-columns: 52px 1fr auto; gap: 10px; align-items: center; padding: 8px 0; border-top: 1px solid var(--cb-linha); }
  .cf-li:first-child { border-top: 0; }
  .cf-d { font-weight: 700; font-variant-numeric: tabular-nums; } .cf-m { display: flex; flex-direction: column; } .cf-m small { color: var(--cb-texto2); font-size: 12.5px; }
  .cf-v { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .cf-talvez { grid-column: 1 / -1; background: #f6efd9; color: #6b5310; border-radius: 12px; padding: 8px 10px; font-size: 13px; }
  .cf-tot { margin: 6px 0 0; padding-top: 8px; border-top: 2px solid var(--cb-linha); font-size: 13.5px; color: var(--cb-texto2); } .cf-tot b { color: var(--cb-texto); }
  .cf-man { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: 4px 14px; align-items: center; font-size: 13px; margin-top: -2px; }
  .cf-man small { color: var(--cb-texto2); }
  .cf-testar { margin-top: 10px; font-size: 14px; }
  .tag-sem { display: inline-block; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: var(--cb-linha); color: var(--cb-texto2); vertical-align: 1px; white-space: nowrap; }
  .dia-n .tag-sem { align-self: flex-start; margin-top: 3px; }
  .tag-vazou { font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 8px; background: var(--cb-mamada-suave); color: var(--cb-mamada); vertical-align: 2px; }
  .linha.comp { flex-direction: column; align-items: flex-start; gap: 2px; padding: 10px 0; }
  .linha.comp span { color: var(--cb-texto); }
  .linha.comp .comp-num { font-size: 13px; color: var(--cb-texto2); font-variant-numeric: tabular-nums; }
  .modelos { list-style: none; margin: 0 0 12px; padding: 0; display: flex; flex-direction: column; }
  .modelo { display: flex; justify-content: space-between; align-items: center; gap: 10px; min-height: 52px; border-bottom: 1px solid var(--cb-linha); font-size: 15px; }
  .modelo.arquivado { color: var(--cb-texto2); }
  .btn-sec.mini { min-height: 40px; padding: 0 14px; font-size: 14px; }
  .modelo-acoes { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
  .modelo-ed { display: flex; flex-direction: column; gap: 10px; padding: 12px 0 14px; border-bottom: 1px solid var(--cb-linha); }
  .modelo-ed .detalhe { margin: 0; }
  .modelo-ed.perigo > b { color: var(--cb-erro); font-size: 15px; }
  .folha-acoes.tres > :last-child { grid-column: 1 / -1; }
  .link-perigo { align-self: flex-start; background: none; border: 0; padding: 8px 0; min-height: 44px; color: var(--cb-erro); font: inherit; font-size: 14px; font-weight: 600; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
  .perigo-txt { color: var(--cb-erro); }
  .zerar { margin-top: 12px; padding: 14px; border-radius: 16px; border: 2px solid var(--cb-erro); display: flex; flex-direction: column; gap: 12px; }
  .zerar > b { font-size: 16px; color: var(--cb-erro); }
  .zerar .detalhe { margin: 0; }
  .cores.um { grid-template-columns: 1fr; }
  .link { border: 0; background: none; padding: 0; color: var(--cb-acento); font-weight: 700; font-size: inherit; text-decoration: underline; }
  .linha small { font-weight: 500; color: var(--cb-texto2); }
  .jn { display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; border-radius: 18px; background: var(--cb-sono-suave); color: var(--cb-texto); }
  .jn-topo { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
  .jn-rot { font-size: 13px; font-weight: 700; color: var(--cb-sono); }
  .jn-status { font-size: 12px; font-weight: 700; padding: 3px 10px; border-radius: 10px; background: var(--cb-cartao); color: var(--cb-texto2); white-space: nowrap; }
  .st-preparar .jn-status, .st-janela .jn-status { background: var(--cb-sono); color: var(--cb-fundo); }
  .st-passou .jn-status { background: var(--cb-mamada-suave); color: var(--cb-mamada); }
  .jn-hora { font-size: 24px; font-weight: 800; font-variant-numeric: tabular-nums; letter-spacing: -0.3px; }
  .jn-sub { font-size: 14px; color: var(--cb-texto2); font-variant-numeric: tabular-nums; }
  .jn-nota { margin: 2px 0 0; font-size: 13px; color: var(--cb-texto2); }
  .jn-barra { position: relative; height: 8px; border-radius: 4px; background: var(--cb-cartao); overflow: hidden; margin: 2px 0; }
  .jn-enche { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 4px; background: var(--cb-sono); opacity: 0.85; }
  .jn-prep, .jn-abre { position: absolute; top: 0; bottom: 0; width: 2px; background: var(--cb-texto2); opacity: 0.5; z-index: 1; }
  .jn-abre { background: var(--cb-sono); opacity: 1; width: 3px; }
  .jn-alerta { background: var(--cb-mamada-suave); }
  .jn-alerta b { font-size: 16px; }
  .jn-acoes { display: flex; gap: 8px; margin-top: 4px; }
  .jn-acoes .btn { flex: 1; }
  .msg { display: flex; gap: 10px; align-items: flex-start; margin: 0; padding: 12px 14px; border-radius: 14px; background: var(--cb-cartao); border: 1px solid var(--cb-linha); font-size: 14px; }
  .msg svg { flex: none; margin-top: 1px; color: var(--cb-sono); }
  .msg.atencao { background: var(--cb-mamada-suave); border-color: transparent; }
  .msg.atencao svg { color: var(--cb-mamada); }
  .checks { display: flex; flex-direction: column; }
  .check { display: flex; align-items: center; gap: 12px; min-height: 48px; font-size: 15px; font-weight: 600; color: var(--cb-texto); cursor: pointer; }
  .check input { flex: none; width: 22px; height: 22px; min-height: 0; padding: 0; margin: 0; accent-color: var(--cb-acento); }
  .check .cap { text-transform: capitalize; }
  .app { flex-direction: column-reverse; }
  .app > nav { position: sticky; bottom: 0; z-index: 2; padding: 6px 6px calc(8px + env(safe-area-inset-bottom, 0px)); border-top: 1px solid var(--cb-linha); background: var(--cb-cartao); }
  .abas { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .aba { min-height: 52px; border: 0; background: transparent; display: flex; flex-direction: column; align-items: center; justify-content: center;
         gap: 3px; color: var(--cb-texto2); font-size: 11.5px; font-weight: 600; }
  .aba .pilula { width: 48px; height: 28px; border-radius: 14px; display: flex; align-items: center; justify-content: center; }
  .aba.ativa { color: var(--cb-acento); font-weight: 700; }
  .aba.ativa .pilula { background: var(--cb-acento-suave); }
  .toast { position: fixed; bottom: calc(76px + env(safe-area-inset-bottom, 0px)); left: 50%; transform: translateX(-50%); z-index: 3; width: calc(100% - 32px); max-width: 640px;
           min-height: 48px; border-radius: 14px; background: var(--cb-texto); color: var(--cb-fundo); display: flex; align-items: center; justify-content: space-between;
           gap: 8px; padding: 0 6px 0 16px; font-size: 15px; font-weight: 600; box-shadow: 0 4px 16px rgba(0,0,0,0.18); }
  .toast.erro { background: var(--cb-erro); }
  .toast button { min-height: 40px; padding: 0 12px; border: 0; border-radius: 10px; background: transparent; color: var(--cb-acento-suave); font-weight: 700; font-size: 15px; }
  .bebes { display: flex; gap: 8px; margin: 0 0 12px; }
  .bebe { flex: 1 1 0; min-width: 0; min-height: 56px; display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 16px;
          border: 1px solid var(--cb-linha); background: var(--cb-cartao); color: var(--cb-texto); font: inherit; text-align: left; cursor: pointer; }
  .bebe.on { border: 2px solid var(--cb-acento); background: var(--cb-acento-suave); padding: 7px 11px; }
  .bebe .ponto { width: 12px; height: 12px; border-radius: 50%; flex: none; }
  .bebe .txt { display: flex; flex-direction: column; min-width: 0; flex: 1; }
  .bebe .txt b { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bebe.on .txt b { color: var(--cb-acento); }
  .bebe .txt > span { font-size: 12.5px; color: var(--cb-texto2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .bebe-trocar svg { flex: none; color: var(--cb-acento); }
  .lista-bebes { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }
  .veu { position: fixed; inset: 0; z-index: 10; background: rgba(0,0,0,0.4); }
  .folha { position: fixed; z-index: 11; left: 0; right: 0; bottom: 0; margin: 0 auto; max-width: 560px; max-height: 88vh; overflow-y: auto;
           background: var(--cb-fundo); color: var(--cb-texto); border-radius: 24px 24px 0 0; padding: 16px 16px calc(20px + env(safe-area-inset-bottom, 0px));
           display: flex; flex-direction: column; gap: 14px; }
  .folha-topo { display: flex; align-items: center; justify-content: space-between; }
  .folha-topo h2 { margin: 0; font-size: 18px; text-transform: none; letter-spacing: 0; color: var(--cb-texto); }
  .folha-acoes { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  /* ---------- computador / tablet deitado: menu na coluna da esquerda ---------- */
  :host([largo]) .app { display: grid; grid-template-columns: 232px minmax(0, 1fr); align-items: start; }
  :host([largo]) .app > nav { grid-column: 1; grid-row: 1; position: sticky; top: var(--header-height, 56px); bottom: auto;
        height: calc(100vh - var(--header-height, 56px)); display: flex; flex-direction: column; gap: 4px; padding: 0 0 16px;
        border-top: 0; border-right: 1px solid var(--cb-linha); }
  :host([largo]) .conteudo { grid-column: 2; grid-row: 1; max-width: 800px; margin: 0; padding: 24px 32px 40px; }
  :host([largo]) .conteudo.larga { max-width: 1080px; }
  :host([largo]) .so-largo, :host([largo]) nav .so-largo { display: flex; }
  :host([largo]) .so-celular { display: none; }
  :host([largo]) .marca-app { flex-direction: column; gap: 4px; padding: 22px 20px 18px; border-bottom: 1px solid var(--cb-linha); }
  :host([largo]) .marca-app b { font-size: 17px; }
  :host([largo]) .marca-app span { font-size: 13px; color: var(--cb-texto2); }
  :host([largo]) .abas { display: flex; flex-direction: column; gap: 2px; padding: 10px 10px 0; flex: 1; }
  :host([largo]) .aba { flex-direction: row; justify-content: flex-start; gap: 10px; min-height: 48px; padding: 0 8px; border-radius: 14px; font-size: 15px; }
  :host([largo]) .aba-ajustes { margin: 0 10px; }
  :host([largo]) .aba .pilula { width: 32px; }
  :host([largo]) .aba:hover { background: var(--cb-cartao2); color: var(--cb-texto); }
  :host([largo]) .aba.ativa, :host([largo]) .aba.ativa:hover { background: var(--cb-acento-suave); color: var(--cb-acento); }
  :host([largo]) .aba.ativa .pilula { background: transparent; }
  :host([largo][duas]) .duas-col { display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 28px; align-items: start; }
  :host([largo]) .toast { bottom: 24px; }
  /* ---------- linha de situação ---------- */
  .situacao { display: grid; grid-template-columns: repeat(auto-fit, minmax(0, 1fr)); grid-auto-flow: column; gap: 1px; border-radius: 18px; overflow: hidden;
              background: var(--cb-linha); border: 1px solid var(--cb-linha); }
  .sit-item { min-width: 0; display: flex; flex-direction: column; gap: 1px; padding: 10px 12px; background: var(--cb-cartao); color: var(--cb-texto);
              border: 0; font: inherit; text-align: left; }
  button.sit-item { cursor: pointer; min-height: 64px; }
  .sit-rot { font-size: 12.5px; font-weight: 700; color: var(--cb-texto2); }
  .sit-item b { font-size: 16px; font-weight: 700; overflow-wrap: anywhere; }
  .sit-item small { font-size: 13px; color: var(--cb-texto2); font-variant-numeric: tabular-nums; }
  .sit-mam b { color: var(--cb-mamada); }
  .sit-item .tag-ml { white-space: nowrap; display: inline-block; font-size: 13px; vertical-align: 2px; }
  .passado-link { align-self: flex-start; display: inline-flex; align-items: center; gap: 6px; min-height: 44px; font-size: 14px; text-decoration: none; }
  .sub-h { margin-top: 18px; }
  /* ---------- Ajustes em grupos ---------- */
  .ajustes-grupos { display: flex; flex-direction: column; gap: 10px; }
  .grupo { padding: 0; }
  .grupo > summary { list-style: none; display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 10px 16px; cursor: pointer; }
  .grupo > summary::-webkit-details-marker { display: none; }
  .grupo > summary svg { flex: none; color: var(--cb-texto2); transition: transform .2s; }
  .grupo[open] > summary svg { transform: rotate(180deg); }
  .grupo > summary:focus-visible { outline: 3px solid var(--cb-acento); outline-offset: -3px; border-radius: 20px; }
  .grupo-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .grupo-txt b { font-size: 16px; }
  .grupo-txt small { font-size: 13.5px; color: var(--cb-texto2); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .grupo-corpo { padding: 0 16px 16px; display: flex; flex-direction: column; gap: 16px; }
  .grupo-corpo > .caixa { border: 0; padding: 0; background: none; border-radius: 0; }
  .grupo-corpo > .caixa + .caixa { border-top: 1px solid var(--cb-linha); padding-top: 16px; }
  .grupo-corpo > .caixa:first-child > h3:first-child { display: none; }
  .barra-salvar { display: grid; grid-template-columns: 1fr auto auto; align-items: center; gap: 8px; margin-top: 12px; }
  .barra-salvar .sujo-txt, .barra-salvar [data-act="descartar-ajustes"] { display: none; }
  .barra-salvar:not(.sujo) { grid-template-columns: 1fr; }
  .barra-salvar .btn, .barra-salvar .btn-sec { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; margin: 0; }
  .barra-salvar.sujo { position: sticky; bottom: calc(80px + env(safe-area-inset-bottom, 0px)); z-index: 2; padding: 10px 12px; border-radius: 18px;
                       background: var(--cb-cartao); border: 2px solid var(--cb-acento); }
  :host([largo]) .barra-salvar.sujo { bottom: 16px; }
  .barra-salvar.sujo { grid-template-columns: 1fr 1fr; }
  .barra-salvar.sujo .sujo-txt { display: block; grid-column: 1 / -1; font-weight: 700; font-size: 14px; }
  :host([largo]) .barra-salvar.sujo { grid-template-columns: 1fr auto auto; }
  :host([largo]) .barra-salvar.sujo .sujo-txt { grid-column: auto; }
  .barra-salvar.sujo [data-act="descartar-ajustes"] { display: inline-flex; }
  .topo-txt h1 { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; }
  /* ---------- primeiros passos ---------- */
  .primeiros h3 { margin-bottom: 4px; }
  .passos { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
  .passo { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-top: 1px solid var(--cb-linha); }
  .passo:first-child { border-top: 0; }
  .passo-marca { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--cb-linha); display: grid; place-items: center;
                 font-size: 15px; font-weight: 700; }
  .passo.feito .passo-marca { background: var(--cb-acento-suave); border-color: var(--cb-acento); color: var(--cb-acento); }
  .passo-txt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .passo-txt b { font-size: 15px; }
  .passo-txt small { font-size: 13px; color: var(--cb-texto2); }
  .passo.feito .passo-txt b { color: var(--cb-texto2); }
  .passo-btn { flex: none; min-height: 44px; padding: 0 14px; }
  .primeiros .link { min-height: 44px; }
  /* ---------- aviso com "Foi antes?" ---------- */
  .toast { flex-direction: column; align-items: stretch; padding: 4px 6px 4px 16px; }
  .toast-linha { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 44px; }
  .antes { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 2px 0 6px; font-size: 14px; }
  .antes span { margin-right: 2px; opacity: .85; }
  .toast .antes button { min-height: 44px; padding: 0 12px; border: 1px solid currentColor; border-radius: 22px; color: inherit; font-size: 14px; }
  /* ---------- modo madrugada: sem bloco claro, letras maiores ---------- */
  :host([madrugada]) .grande.on, :host([madrugada]) .sono-btn.on { background: var(--cb-cartao); color: var(--cb-acento); border: 2px solid var(--cb-acento); }
  :host([madrugada]) .grande .valor { font-size: clamp(17px, 5.4vw, 22px); }
  :host([madrugada]) .mamar3 .grande .valor { font-size: clamp(16px, 5vw, 21px); }
  :host([madrugada]) .grande .rot { font-size: 15px; }
  :host([madrugada]) .selo { background: var(--cb-fundo); color: var(--cb-acento); border: 1px solid var(--cb-acento); font-size: 12px; }
  :host([madrugada]) .medio { font-size: 18px; min-height: 72px; }
  :host([madrugada]) .sono-btn { font-size: 19px; min-height: 68px; }
  :host([madrugada]) .toast { background: var(--cb-cartao2); color: var(--cb-texto); border: 1px solid var(--cb-linha); box-shadow: none; }
  :host([madrugada]) .toast button { color: var(--cb-acento); }
  :host([madrugada]) .sit-item b { font-size: 18px; }
  :host([madrugada]) .sit-item small, :host([madrugada]) .sit-rot { font-size: 14px; }
  :host([madrugada]) h2 { font-size: 14px; }
  :host([madrugada]) .aba { font-size: 13px; }
  :host([madrugada]) .arroto { background: var(--cb-cartao); }
  :host([madrugada]) .btn { background: transparent; color: var(--cb-acento); border: 2px solid var(--cb-acento); }
  .lampada.noite { color: var(--cb-acento); border-color: var(--cb-acento); }
  .madr-mais { margin-top: 0; }
  @media (prefers-reduced-motion: reduce) {
    .medio:active, .grande:active, .sono-btn:active { transform: none; }
    .arroto-barra i, .grupo > summary svg { transition: none; }
  }
`;

if (!customElements.get("co-baby-tracker-card")) customElements.define("co-baby-tracker-card", CoBabyTrackerCard);

// Item da barra lateral: o mesmo app em tela cheia. No celular, o menu do HA abre pelo botão do topo.
class CoBabyTrackerPanel extends HTMLElement {
  set hass(h) { this._card().hass = h; }
  set narrow(n) { const c = this._card(); c._narrow = !!n; if (c._hass) c._render(); }
  set panel(_p) { this._card(); }
  _card() {
    if (!this._c) {
      this._c = document.createElement("co-baby-tracker-card");
      this._c.setConfig({});
      this._c.setAttribute("painel", "");
      this.style.display = "block";
      this.appendChild(this._c);
    }
    return this._c;
  }
}
if (!customElements.get("co-baby-tracker-panel")) customElements.define("co-baby-tracker-panel", CoBabyTrackerPanel);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "co-baby-tracker-card",
  name: "Co-Baby Tracker",
  description: "Diário do bebê: mamadas, fraldas, sono e crescimento em 1 toque.",
  preview: false,
});

console.info(`%c CO-BABY-TRACKER %c ${CARD_VERSION} `, "background:#B04F71;color:#fff;border-radius:4px 0 0 4px", "background:#2A2125;color:#fff;border-radius:0 4px 4px 0");
