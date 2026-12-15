# Co-Baby Tracker 🍼

Diário do bebê **dentro do Home Assistant**: mamadas, fraldas, sono e
crescimento em 1 toque, com uma **janela de sono que aprende o ritmo do bebê**.
Sem nuvem, sem conta, sem banco externo. Os dados ficam no `.storage` do seu HA
(entram no backup) e nunca saem da sua casa.

> Não é dispositivo médico. As estimativas de sono seguem estudos de sono
> infantil e os registros do próprio bebê, e não substituem o pediatra.

## O que faz

- **Um app no dashboard.** Um card de tela cheia, feito primeiro para o celular:
  menu embaixo no celular e na lateral no computador. O card se registra
  sozinho, sem mexer em *Resources*.
- **Mamada.** Um botão por lado: um toque começa, outro para e tocar no outro
  lado troca. Sugere o próximo lado e registra mamadeira e misto em ml.
  Também registra bombeamento.
- **Fralda.** Xixi, cocô ou ambos. Cadastre **várias marcas e tamanhos** ao mesmo
  tempo (RN a XXG), marque **“vazou”** e compare qual segura mais. O card avisa
  quando um tamanho começa a vazar demais.
- **Sono com janela que aprende.** Começa pela janela acordada típica da idade
  (corrigida para prematuros) e se ajusta aos registros do bebê:
  - **Previsão:** “próxima soneca entre 15h10 e 15h30” e a hora de dormir à noite.
  - **Leitura:** separa soneca e noite, conta os despertares e o maior trecho seguido.
  - **Comparação:** o total de 24 h contra o comum para a idade e contra a própria semana.
- **Crescimento.** Peso e altura com gráfico. Digitou 3000? O card entende 3,0 kg.
- **Avisos no celular,** para **um ou vários aparelhos**:
  - “prepare para dormir” 15 min antes, “janela aberta” e “passou da janela”;
  - hora de acordar da soneca (a última termina a tempo da noite);
  - mamada e fralda atrasadas (a mamada espera o bebê acordar);
  - hora de bombear.

  Os avisos saem no minuto certo e não se repetem depois de reiniciar o HA.
- **Todos veem o mesmo.** O que um registra aparece na hora no celular do outro.
  Cada aparelho escolhe só o claro ou escuro (há uma lâmpada no topo).
- **Corrigir e desfazer.** Todo registro tem “Desfazer”, editar e apagar. Há
  também “Começar do zero”, que guarda uma cópia antes de apagar.
- **Levar para outro HA.** Exporte o JSON num e importe no outro, pelo card.
- **Atalhos e widgets.** Cada ação é um serviço do HA, então vira botão no
  widget, na Central de Controle, no Botão de Ação ou na Siri. Veja o [DOCS.md](DOCS.md).

## Instalação (pelo Marketplace, antigo HACS)

Requer Home Assistant 2024.11 ou mais novo (testado no 2026.12).

1. **Marketplace (antigo HACS) → ⋮ → Repositórios personalizados.** Cole a URL deste repositório,
   escolha a categoria **Integração** e toque em **Adicionar**.
2. Procure **Co-Baby Tracker** no Marketplace e toque em **Baixar**.
3. Reinicie o HA em **Configurações → Sistema → Reiniciar**.
4. Em **Configurações → Dispositivos e serviços → Adicionar integração**, escolha
   **Co-Baby Tracker** e informe o nome e o nascimento.
5. Coloque o card num dashboard:
   1. Abra o dashboard e toque no **lápis (Editar)**.
   2. Toque em **+** para criar uma aba e dê um nome, por exemplo “Bebê”.
   3. Escolha o tipo de visão **Painel (um card só)** e salve.
   4. Na aba nova, toque em **Adicionar card**, procure **Co-Baby Tracker** e
      escolha. Ele entra sem configuração. Toque em **Salvar** e depois em
      **Concluído**.

   Prefere YAML? Há um exemplo pronto em
   [`dashboards/co-baby-tracker.yaml`](dashboards/co-baby-tracker.yaml).
6. No card, abra **Ajustes** (a engrenagem) e marque os celulares que recebem
   avisos. Cadastre também as fraldas.

**Mais de um bebê?** Repita o passo 4 (**Adicionar entrada**) para cada um. Cada
bebê tem o seu histórico, os seus ajustes e os seus avisos; o estoque de fraldas
pode ser de cada um ou da família. Veja o [DOCS.md](DOCS.md).

## Remover

1. Em **Configurações → Dispositivos e serviços → Co-Baby Tracker**, toque nos
   **⋮** do bebê e escolha **Excluir** (um bebê de cada vez). Para só guardar o
   histórico sem usar, escolha **Desativar**.
2. Tire o card dos dashboards.
3. No Marketplace (antigo HACS), abra **Co-Baby Tracker → ⋮ → Remover** e
   reinicie o HA.

Excluir não apaga o histórico: o arquivo do bebê continua em `.storage/` e volta
se você instalar de novo. Para guardar uma cópia, use **Ajustes → Dados →
Exportar tudo (JSON)** no app. Para apagar os registros, use **Ajustes → Dados →
Começar do zero** antes de excluir (o app guarda as 3 últimas cópias apagadas em
`.storage/co_baby_tracker*.arquivo`; apague esses arquivos à mão se quiser
remover tudo).

## Entidades

Do primeiro bebê. Cada bebê adicionado depois ganha o nome no meio
(`sensor.baby_theo_last_feed`).

| Entidade | O que mostra |
|---|---|
| `sensor.baby_last_feed` | Última mamada (lado, tipo e minutos atrás) |
| `sensor.baby_feeds_today` | Mamadas hoje |
| `sensor.baby_next_side` | Próximo lado sugerido |
| `sensor.baby_active_feeding` | Mamada em curso (`left`, `right` ou `none`) |
| `sensor.baby_last_diaper` | Última fralda (tipo, modelo e se vazou) |
| `sensor.baby_diapers_today` | Fraldas hoje |
| `sensor.baby_weight` / `sensor.baby_height` | Peso (kg) e altura (cm) |
| `sensor.baby_pump_next` | Próximo bombeamento |
| `sensor.baby_sleep_status` | `sleeping` ou `awake` |
| `sensor.baby_next_sleep` | Início da próxima janela de sono (atributos: fim, “prepare às”, hora da noite, aprendizado) |
| `sensor.baby_sleep_today` | Minutos de sono hoje |
| `binary_sensor.baby_feed_overdue` / `baby_diaper_overdue` | Mamada ou fralda atrasada |

## Serviços

`co_baby_tracker.feed_start` · `feed_stop` · `feed_toggle` · `log_feed` ·
`log_diaper` · `log_measure` · `pump_start` · `sleep_start` · `sleep_stop` ·
`sleep_toggle` · `undo_last`. Com dois ou mais bebês, todo serviço pede o campo
`bebe` (o nome). Os detalhes estão no [DOCS.md](DOCS.md).

## Privacidade

Tudo é local. A integração não chama nada fora do seu Home Assistant. O
histórico fica em `.storage/co_baby_tracker` (um arquivo por bebê), e os avisos vão só para os
aparelhos que **você** marcar. Nenhum dado do bebê fica no código.

## Licença

Software proprietário. © 2026 pvinicius27. Todos os direitos reservados. O uso
depende de licença concedida pelo autor. Veja [LICENSE](LICENSE).
