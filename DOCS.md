# Co-Baby Tracker — guia de uso

## Primeiros passos

1. Instale e adicione a integração (veja o [README](README.md)).
2. Crie uma aba **Painel** no dashboard com o card `custom:co-baby-tracker-card`.
3. No card, toque na **engrenagem (Ajustes)** e faça o seguinte:
   - **Bebê:** confira o nome e o nascimento. Se nasceu antes de 37 semanas,
     informe as semanas de gestação, porque a janela de sono usa a idade corrigida.
   - **Fraldas:** cadastre as marcas e tamanhos em uso. Pode haver várias.
   - **Quem recebe os avisos:** marque um ou mais celulares com o app do HA.
   - **Janela de sono:** ligue ou desligue os avisos e escolha quantos minutos
     antes eles chegam. O padrão é 15 min, o tempo da rotina de dormir.
   - Toque em **Salvar ajustes**.
4. Começou a usar de verdade depois de testar? Use **Ajustes → Dados → Começar
   do zero** (veja abaixo).

## Como cada parte funciona

### Mamada
- Há um botão por lado. **Um toque começa, outro toque no mesmo lado para, e
  tocar no outro lado troca** (a mamada anterior é gravada).
- O lado sugerido é o oposto do último peito.
- Na aba Mamadas dá para registrar **Mamadeira** (em ml) e **Misto** (peito mais
  complemento).
- Também ficam ali os botões de **bombear**, com lembrete opcional.

### Fralda
- A troca registra **a fralda que saiu**, ou seja, a que estava no bebê.
- Na aba Fraldas, toque no modelo que estava. O último usado já vem marcado.
- Se vazou para a roupa, ligue **Vazou**. Depois toque em Xixi, Cocô ou Ambos.
- **Comparar fraldas** mostra, por modelo, quantas trocas, quanto durou em média
  (o tempo desde a troca anterior) e quantas vezes vazou.
- Se um modelo vazar 3 vezes ou mais, em pelo menos 1 de cada 4 trocas da
  semana, aparece a dica de que pode ser hora do próximo tamanho.
- **Arquivar** um modelo tira ele da escolha, mas o histórico continua.

### Sono e janela de sono
- **Dormiu** e **Acordou** marcam o sono. O app separa sozinho **soneca** (o
  sono do dia) de **noite** (o sono grande, mesmo com despertares para mamar):
  - começou entre 22h e 6h: é noite;
  - começou depois das 17h30 e durou 3 h ou mais: é noite;
  - voltou a dormir até 1h30 depois de um sono que começou depois das 18h:
    continua sendo noite;
  - voltou a dormir entre 6h e 8h, até 45 min depois de acordar da noite:
    ainda é noite;
  - o resto é soneca.
- **O “dia do bebê” vai das 6h às 6h:** a noite pertence ao dia em que começou.
- **A janela acordada** é quanto tempo o bebê aguenta acordado antes de precisar
  dormir de novo. O app usa três tipos:
  - a primeira do dia, que é a mais curta;
  - as do meio;
  - a última, antes da noite, que é a mais longa.
- **Como aprende:**
  1. Começa pela faixa típica da idade.
  2. A cada sono registrado, mistura essa faixa com o que o bebê tem mostrado.
     Os dias recentes e as sonecas boas (de 40 min ou mais) pesam mais.
  3. Em poucos dias (de 3 a 7), a previsão passa a ser principalmente do bebê.

  Soneca curta encurta a próxima janela. Dia com pouca soneca adianta a hora
  da noite.
- **Hora de acordar:**
  - **Soneca:** até ~2h30 nos primeiros 3 meses e ~2 h depois (ou o limite que
    você escolher). A partir de 8 semanas, a última soneca do dia termina a
    tempo de caber a janela acordada antes da noite. O card mostra
    "Acordar até HH:MM".
  - **Noite:** o app não acorda ninguém. Só avisa numa hora de acordar de manhã,
    se você escolher uma em Ajustes.
- **Mamada e sono:** dormindo, o aviso de mamada espera. Quando o bebê acorda,
  avisa "acordou e está há 3h40 sem mamar". Para recém-nascido há a opção
  **Acordar para mamar** (desligada; ligue se for a orientação do pediatra).
- **Sono esquecido:** soneca aberta há tempo demais aparece como “Ainda
  dormindo?”. Um toque encerra o sono e abre a correção do horário. Registros
  assim não entram no aprendizado.
- **Como está o sono:** mostra o total de 24 h contra o comum para a idade e a
  média da semana. Mostra também a última noite (despertares e maior trecho
  seguido) e as sonecas de hoje.

De onde vêm as faixas:
- **Horas de sono por idade:** NSF (0–3 meses: 14–17 h) e consenso da AASM 2016,
  endossado pela AAP (4–12 meses: 12–16 h; 1–2 anos: 11–14 h).
- **Variação entre bebês:** Iglowstein et al., *Pediatrics* 2003, e Galland et
  al., *Sleep Med Rev* 2012.
- **Consolidação da noite:** Henderson et al., *Pediatrics* 2010.
- **Modelo de dois processos aplicado a bebês:** *PLOS Comput Biol* 2024.
- **Tom dos textos:** Basis, da Universidade de Durham.

As faixas exatas de janela por idade são consenso prático, não regra
científica. Por isso o app aprende com o bebê. **Não é orientação médica.**

### Avisos

Os avisos vão para os celulares marcados em Ajustes.

| Aviso | Quando |
|---|---|
| Prepare para dormir | X min antes da janela (padrão 15) |
| Janela de sono aberta / hora de dormir à noite | quando a janela abre |
| Passou da janela | 20 min depois do fim da janela, uma vez |
| Hora de acordar da soneca | no limite da soneca (pela idade ou o escolhido) ou a tempo da noite |
| Hora de acordar de manhã | só se você escolher uma hora (desligado por padrão) |
| Sono aberto há muito tempo | soneca aberta há mais de 3 a 4 h ou noite há mais de 14 h (esqueceram de marcar "Acordou") |
| Mamada atrasada | X h depois do fim da última mamada (não enquanto mama). Dormindo, espera acordar |
| Acordar para mamar | recém-nascido, se ligado: X h sem mamar mesmo dormindo |
| Fralda atrasada | X h depois da última troca |
| Bombear | na hora do próximo bombeamento (se ligado) |

- Cada aviso sai **uma vez por ocasião** e no minuto certo.
- Reiniciar o HA não repete aviso.
- Aviso de sono atrasado por mais de 30 min (o HA estava desligado, por
  exemplo) é descartado.
- No iPhone, o aviso novo do mesmo assunto substitui o anterior.

### Claro ou escuro
- A lâmpada no topo troca **só neste aparelho**.
- Em Ajustes dá para escolher Automático (igual ao HA), Pelo horário (escuro
  das 19h às 7h), Sempre claro ou Sempre escuro.

### Começar do zero
Fica em **Ajustes → Dados → Começar do zero…**. Para confirmar, digite **ZERAR**.
- **Só os registros:** apaga mamadas, fraldas, sono, medidas e bombeamentos, e
  mantém os ajustes.
- **Tudo:** apaga os registros e volta todos os ajustes ao padrão.

Antes de apagar, o app guarda uma cópia ao lado do arquivo do bebê (`.storage/co_baby_tracker.arquivo` no
primeiro bebê; `co_baby_tracker.<código>.arquivo` nos outros).
São guardadas as 3 últimas vezes que alguém zerou.

## Atalhos e widgets (1 toque, sem abrir o app)

Cada ação é um **serviço** do HA. Os serviços abaixo são **seguros para repetir**:
apertar duas vezes não desfaz nada.

| Botão | Serviço | Dados |
|---|---|---|
| Mamar esquerdo | `co_baby_tracker.feed_start` | `side: left` |
| Mamar direito | `co_baby_tracker.feed_start` | `side: right` |
| Parou de mamar | `co_baby_tracker.feed_stop` | — |
| Dormiu | `co_baby_tracker.sleep_start` | — |
| Acordou | `co_baby_tracker.sleep_stop` | — |
| Xixi / Cocô / Ambos | `co_baby_tracker.log_diaper` | `type: pee` / `poop` / `both` (usa o último modelo de fralda) |
| Desfazer | `co_baby_tracker.undo_last` | — |

O jeito mais simples é criar um **script** no HA para cada botão e depois:
- **iPhone, widget:** no app do HA, **Configurações → Widgets** (ou segure a tela
  inicial → **+** → Home Assistant) e escolha os scripts.
- **iPhone, Central de Controle (iOS 18):** adicione o controle do Home
  Assistant e escolha o script.
- **iPhone, Botão de Ação ou Siri:** no app **Atalhos**, crie um atalho com a
  ação **Home Assistant → Executar script** e associe ao Botão de Ação, ou dê um
  nome e fale “E aí Siri, …”.
- **Android:** use o widget de **ação** do app Home Assistant apontando para o
  script.

### Mais de um bebê

Com **dois ou mais bebês**, todo atalho precisa dizer de qual bebê é: acrescente `bebe: Lia` (o nome) aos dados,
ou escolha o bebê no campo **Bebê (pela integração)**. Sem isso, o HA responde um erro com os nomes, e nada é
registrado: o atalho nunca grava em todos nem escolhe um bebê sozinho. Com **um bebê só**, os atalhos de sempre
continuam iguais.

Exemplo de script (Configurações → Automações e cenas → Scripts → ⋮ → Editar em YAML):

```yaml
alias: Xixi da Lia
icon: mdi:baby-face-outline
sequence:
  - action: co_baby_tracker.log_diaper
    data:
      type: pee
      bebe: Lia
mode: single
```

## Todos os serviços

Todos aceitam `bebe` (nome) ou `config_entry_id`: obrigatório com dois ou mais bebês.

| Serviço | Dados | Efeito |
|---|---|---|
| `feed_start` | `side` | Começa a mamada. No mesmo lado já em curso, não faz nada; no outro, troca |
| `feed_stop` | — | Encerra e grava a duração |
| `feed_toggle` | `side` | Um botão por lado: começa, para ou troca |
| `log_feed` | `side?`, `method?`, `duration_seconds?`, `ml?` | Mamada já concluída (ex.: mamadeira) |
| `log_diaper` | `type`, `diaper_id?`, `leaked?` | Troca de fralda (sem `diaper_id`, usa o último modelo) |
| `log_measure` | `weight?` (kg ou g), `height?` (cm ou m) | Medida |
| `pump_start` | `side` | Bombeamento |
| `sleep_start` / `sleep_stop` | — | Dormiu / acordou (seguros para repetir) |
| `sleep_toggle` | — | Alterna dormiu/acordou |
| `undo_last` | — | Desfaz o último registro, ou cancela o que está em curso |

## Onde ficam os dados

- **Registros:** em `.storage/co_baby_tracker` (o primeiro bebê). Cada bebê adicionado depois tem o seu:
  `.storage/co_baby_tracker.<código>`.
- **Família** (só com dois ou mais bebês ou com estoque compartilhado): `.storage/co_baby_tracker.familia`, com o
  estoque compartilhado, os modelos de fralda dele e as compras vindas do CoFinance.
- **Ajustes:** na configuração da integração (um por bebê).

### Vários bebês

- **Adicionar:** Configurações → Dispositivos e serviços → Co-Baby Tracker → **Adicionar entrada** (ou, no app,
  Ajustes → Bebê → "Adicionar outro bebê"). O primeiro bebê continua com as entidades `sensor.baby_*`; os novos
  ganham o nome: `sensor.baby_theo_*`.
- **Escolher no app:** com dois bebês, os nomes ficam lado a lado no topo; com três ou mais, um botão abre a lista.
  O bebê escolhido fica lembrado no aparelho, e a cor do app é a dele.
- **Card fixo num bebê** (ex.: tablet do quarto): `bebe: Theo` na configuração do card.
- **Estoque:** cada bebê tem o seu, ou usa o da família (Ajustes → Fraldas e estoque → "Usar o estoque da
  família"). Nada é apagado ao trocar: o estoque próprio fica guardado e volta se desligar.
- **Quem registrou:** cada registro feito pelo app ou por atalho de um usuário guarda o usuário do HA; com mais de
  um usuário, o histórico mostra "por Ana".

Os dois entram nos **backups** do HA e nada é enviado para fora.

### Levar os dados para outro Home Assistant
1. No HA de origem: **Ajustes → Dados → Exportar tudo (JSON)**. Baixa um arquivo.
2. No HA novo, com a integração instalada: **Ajustes → Dados → Importar de um
   arquivo…** e escolha o arquivo.
3. Confira o resumo (quantos registros, período) e digite **ZERAR**.

Os registros do HA novo são trocados pelos do arquivo, e os ajustes vêm junto,
menos os celulares dos avisos (marque de novo). Antes de trocar, o app guarda
uma cópia em `.storage/co_baby_tracker.arquivo`.

## Checklist depois de instalar

1. O card abre e mostra o nome do bebê. No pé dos Ajustes aparece a versão do card.
2. **Mamar esquerdo:** o cronômetro corre e `sensor.baby_active_feeding` fica `left`.
3. Tocar de novo grava a mamada, e “Última mamada” atualiza **nos dois celulares**.
4. **Xixi**, com uma fralda cadastrada, aparece no histórico com o modelo.
5. **Dormiu** e depois **Acordou:** aparece o cartão “Próxima soneca”, e
   `sensor.baby_next_sleep` ganha um horário.
6. Com um celular marcado, chega o aviso “Daqui a 15 min começa a janela de sono”.
