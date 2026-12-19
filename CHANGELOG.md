# Novidades

Cada versão sai como **Release** no GitHub; o HACS mostra o número e avisa da atualização.

## 0.1.1

- **Compra de fralda do CoFinance repetida:** quando a nota fiscal chega depois do pedido da loja, o CoFinance junta as
  duas e a compra muda de identificação. O Co-Baby agora reconhece pelo número do pedido que é a mesma compra: não avisa
  de novo e fica com o valor da nota. Precisa do CoFinance 1.2.8 ou mais novo.
- **Tirar compra repetida do histórico:** em Ajustes › Compras de fralda, uma compra igual a outra (mesma fralda, dia e
  pacotes) mostra "Tirar do histórico". Só aparece quando tirar não muda o estoque (houve uma contagem depois).

## 0.1.0

Primeira versão pública.

- Mamadas (peito esquerdo/direito com pausa, mamadeira e complemento), fraldas (xixi/cocô, modelo, estoque por pacote,
  "sem fralda", vazou, comentário), sono (janela por idade e aprendizado, sonecas e noite), crescimento, remédios, vacinas,
  perguntas para o médico e avisos.
- Card próprio, registrado pela integração. Tudo local no Home Assistant, sem nuvem.
- Vários bebês: um por entrada da integração, cada um com histórico, ajustes e avisos próprios; estoque de fraldas
  próprio ou da família; atalhos com o campo `bebe`; o histórico mostra quem registrou.
